import { type Availability, CURRENCY, type Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';

const findExtra = (db: Transaction, id: string) =>
  db.extraService.findFirst({ where: { id, archivedAt: null } });

export async function getExtraQuote(db: Transaction, id: string, qty: number): Promise<Quote> {
  const extra = await findExtra(db, id);
  if (!extra) throw new AppError('NOT_FOUND', 'This extra is not available');
  return {
    name: extra.name,
    unitPrice: extra.price,
    total: extra.price * qty,
    currency: CURRENCY,
  };
}

export async function checkExtraAvailability(db: Transaction, id: string): Promise<Availability> {
  const extra = await findExtra(db, id);
  // Extras have no stock limit
  return extra
    ? { available: true, remaining: Number.MAX_SAFE_INTEGER }
    : { available: false, remaining: 0 };
}
