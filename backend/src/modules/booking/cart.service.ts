import type { BookableRequest, Cart, CheckedCart, CheckedItem, Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import { stockKey } from '../contracts.js';
import { providerFor } from './providers.js';
import { busiestMoment } from './reserved-quantity.service.js';

/** A sale takes the item for good, so it overlaps with everything. */
const span = (item: BookableRequest) =>
  item.type === 'EQUIPMENT_SALE'
    ? { from: 0, to: Number.MAX_SAFE_INTEGER }
    : { from: Date.parse(item.start), to: Date.parse(item.end) };

/** How many of this item the whole cart needs at one moment. It can be in the cart more than once. */
function neededByCart(items: BookableRequest[], item: BookableRequest): number {
  const { from, to } = span(item);
  return busiestMoment(
    items
      .filter((other) => stockKey(other) === stockKey(item))
      .map((other) => ({ ...span(other), qty: other.qty }))
      .filter((other) => other.from < to && other.to > from)
      .flatMap((other) => [
        { at: Math.max(other.from, from), qty: other.qty },
        { at: other.to, qty: -other.qty },
      ]),
  );
}

/** The price, or the reason why there is none, such as too many guests. */
async function findQuote(db: Transaction, item: BookableRequest): Promise<Quote | string> {
  try {
    return await providerFor(item.type).getQuote(db, item);
  } catch (error) {
    if (error instanceof AppError) return error.message;
    throw error;
  }
}

/** Looks at one item as if it were alone in the cart. */
async function checkItem(db: Transaction, item: BookableRequest): Promise<CheckedItem> {
  const quote = await findQuote(db, item);
  const { available, remaining } = await providerFor(item.type).checkAvailability(db, item);
  if (typeof quote === 'string') return { problem: quote, remaining, quote: null };

  const problem = () => {
    if (remaining === 0 || (!available && item.qty <= remaining)) {
      return item.type === 'EQUIPMENT_SALE'
        ? 'This is sold out'
        : 'This is not available on these dates any more';
    }
    return item.qty > remaining ? `Only ${remaining} left` : null;
  };
  return { problem: problem(), remaining, quote };
}

type Line = CheckedItem & { item: BookableRequest };

/** Warns when the items are fine alone, but need too many of the same thing together. */
function checkTogether(lines: Line[]): Line[] {
  // An item that cannot be booked anyway takes nothing away from the others.
  const items = lines.filter(({ problem }) => problem === null).map(({ item }) => item);
  return lines.map((line) => {
    if (line.problem !== null) return line;
    const needed = neededByCart(items, line.item);
    if (needed <= line.remaining) return line;
    return { ...line, problem: `Only ${line.remaining} left, but your cart has ${needed}` };
  });
}

/** An extra needs at least one other item that can be booked. */
function checkExtras(lines: Line[]): Line[] {
  if (lines.some(({ item, problem }) => item.type !== 'EXTRA' && problem === null)) return lines;
  const problem = 'An extra is only sold together with another item';
  return lines.map((line) =>
    line.item.type === 'EXTRA' && line.problem === null ? { ...line, problem } : line,
  );
}

/**
 * Works out the prices and what is left, so the cart can warn early. It holds nothing: someone else
 * can still be faster, so placing the booking checks everything again under a lock.
 */
export async function checkCart(db: Transaction, { items }: Cart): Promise<CheckedCart> {
  const alone: Line[] = [];
  // One after the other, so a big cart does not take all the database connections.
  for (const item of items) alone.push({ item, ...(await checkItem(db, item)) });
  const checked = checkExtras(checkTogether(alone));
  const total = checked.reduce(
    (sum, { problem, quote }) => sum + (problem === null && quote ? quote.total : 0),
    0,
  );
  return {
    items: checked.map(({ problem, remaining, quote }) => ({ problem, remaining, quote })),
    total,
  };
}
