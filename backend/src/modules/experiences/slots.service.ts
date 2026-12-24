import { CURRENCY, type Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';

export async function getSlotQuote(db: Transaction, id: string, guests: number): Promise<Quote> {
  const slot = await db.safariSlot.findFirst({
    where: { id, archivedAt: null, startsAt: { gt: new Date() }, route: { archivedAt: null } },
  });
  if (!slot) throw new AppError('NOT_FOUND', 'This safari time is not available');
  return { unitPrice: slot.price, total: slot.price * guests, currency: CURRENCY };
}
