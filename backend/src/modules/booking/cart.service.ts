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

async function checkItem(
  db: Transaction,
  items: BookableRequest[],
  item: BookableRequest,
): Promise<CheckedItem> {
  const quote = await findQuote(db, item);
  const { available, remaining } = await providerFor(item.type).checkAvailability(db, item);
  if (typeof quote === 'string') return { problem: quote, remaining, quote: null };

  const needed = neededByCart(items, item);
  const problem = () => {
    if (item.type === 'EXTRA' && items.every(({ type }) => type === 'EXTRA')) {
      return 'An extra is only sold together with another item';
    }
    if (remaining === 0 || (!available && item.qty <= remaining)) {
      return item.type === 'EQUIPMENT_SALE'
        ? 'This is sold out'
        : 'This is not available on these dates any more';
    }
    if (item.qty > remaining) return `Only ${remaining} left`;
    if (needed > remaining) return `Only ${remaining} left, but your cart has ${needed}`;
    return null;
  };
  return { problem: problem(), remaining, quote };
}

/**
 * Works out the prices and what is left, so the cart can warn early. It holds nothing: someone else
 * can still be faster, so placing the booking checks everything again under a lock.
 */
export async function checkCart(db: Transaction, { items }: Cart): Promise<CheckedCart> {
  const checked: CheckedItem[] = [];
  // One after the other, so a big cart does not take all the database connections.
  for (const item of items) checked.push(await checkItem(db, items, item));
  const total = checked.reduce(
    (sum, { problem, quote }) => sum + (problem === null && quote ? quote.total : 0),
    0,
  );
  return { items: checked, total };
}
