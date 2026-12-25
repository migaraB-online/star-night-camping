import { type Availability, type BookableRequest, CURRENCY, type Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import type { GetReservedQuantity } from '../contracts.js';
import { seatAvailability } from './availability.service.js';

type DatedRequest = Exclude<BookableRequest, { type: 'EQUIPMENT_SALE' }>;

const findOpenSlot = (db: Transaction, id: string) =>
  db.safariSlot.findFirst({
    where: { id, archivedAt: null, startsAt: { gt: new Date() }, route: { archivedAt: null } },
    include: { route: { select: { name: true } } },
  });

export async function getSlotQuote(db: Transaction, id: string, guests: number): Promise<Quote> {
  const slot = await findOpenSlot(db, id);
  if (!slot) throw new AppError('NOT_FOUND', 'This safari time is not available');
  return {
    name: slot.route.name,
    unitPrice: slot.price,
    total: slot.price * guests,
    currency: CURRENCY,
  };
}

export async function checkSlotAvailability(
  db: Transaction,
  request: DatedRequest,
  getReservedQuantity: GetReservedQuantity,
): Promise<Availability> {
  const slot = await findOpenSlot(db, request.id);
  if (!slot) return { available: false, remaining: 0 };
  const sameTimes =
    Date.parse(request.start) === slot.startsAt.getTime() &&
    Date.parse(request.end) === slot.endsAt.getTime();
  if (!sameTimes) return { available: false, remaining: 0 };

  const reserved = await getReservedQuantity(db, {
    type: 'SAFARI_SLOT',
    id: slot.id,
    start: slot.startsAt.toISOString(),
    end: slot.endsAt.toISOString(),
  });
  return seatAvailability(slot.seats, reserved, request.qty);
}
