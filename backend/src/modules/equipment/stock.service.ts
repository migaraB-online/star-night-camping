import { type Availability, type BookableRequest, CURRENCY, type Quote } from '@star-night/shared';
import { z } from 'zod';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import { getReservedQuantity } from '../booking/reserved-quantity.service.js';
import type { BookableProvider } from '../contracts.js';
import { rentalDays } from './rental-days.js';

const FAR_FUTURE = '9999-12-31T00:00:00.000Z';

/** Finds the gear with its price, or nothing if it is not offered this way. */
async function findGear(db: Transaction, { type, id }: BookableRequest) {
  if (type !== 'EQUIPMENT_RENTAL' && type !== 'EQUIPMENT_SALE') {
    throw new AppError('BAD_REQUEST', 'This is not camping gear');
  }
  // Ids come from the browser, and the database fails on text that is not a UUID.
  if (!z.uuid().safeParse(id).success) return null;
  const item = await db.equipmentItem.findFirst({ where: { id, archivedAt: null } });
  const price = type === 'EQUIPMENT_SALE' ? item?.salePrice : item?.rentPricePerDay;
  return item && price != null ? { ...item, price } : null;
}

async function checkAvailability(db: Transaction, request: BookableRequest): Promise<Availability> {
  const item = await findGear(db, request);
  const now = new Date();
  const isPast = request.type !== 'EQUIPMENT_SALE' && new Date(request.start) < now;
  if (!item || isPast) return { available: false, remaining: 0 };

  // Sold gear never comes back, so a sale must leave enough for every later rental.
  const dates =
    request.type === 'EQUIPMENT_SALE'
      ? { start: now.toISOString(), end: FAR_FUTURE }
      : { start: request.start, end: request.end };
  const { id } = item;
  const rented = await getReservedQuantity(db, { type: 'EQUIPMENT_RENTAL', id, ...dates });
  const sold = await getReservedQuantity(db, { type: 'EQUIPMENT_SALE', id });

  const remaining = Math.max(item.stockQty - item.damagedQty - rented - sold, 0);
  return { available: request.qty <= remaining, remaining };
}

async function getQuote(db: Transaction, request: BookableRequest): Promise<Quote> {
  const item = await findGear(db, request);
  if (!item) throw new AppError('NOT_FOUND', 'This item is not available');
  const days = request.type === 'EQUIPMENT_SALE' ? 1 : rentalDays(request.start, request.end);
  return {
    name: item.name,
    unitPrice: item.price,
    total: item.price * days * request.qty,
    currency: CURRENCY,
  };
}

export const equipmentProvider: BookableProvider = { checkAvailability, getQuote };
