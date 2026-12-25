import type { Availability, BookableRequest, Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import type { GetReservedQuantity } from '../contracts.js';
import { seatAvailability } from './availability.service.js';
import { packageQuote } from './pricing.service.js';

type DatedRequest = Exclude<BookableRequest, { type: 'EQUIPMENT_SALE' }>;

const ONE_DAY = 24 * 60 * 60 * 1000;
// Sri Lanka is 5 hours 30 minutes ahead of UTC all year
const SRI_LANKA_OFFSET = 5.5 * 60 * 60 * 1000;

const isOneSriLankaDay = (start: string, end: string) => {
  const from = Date.parse(start);
  return (from + SRI_LANKA_OFFSET) % ONE_DAY === 0 && Date.parse(end) - from === ONE_DAY;
};

const findPackage = (db: Transaction, id: string) =>
  db.campingPackage.findFirst({ where: { id, archivedAt: null } });

export async function getPackageQuote(db: Transaction, id: string, guests: number): Promise<Quote> {
  const pkg = await findPackage(db, id);
  if (!pkg) throw new AppError('NOT_FOUND', 'This package is not available');
  return packageQuote(pkg, guests);
}

export async function checkPackageAvailability(
  db: Transaction,
  request: DatedRequest,
  getReservedQuantity: GetReservedQuantity,
): Promise<Availability> {
  const pkg = await findPackage(db, request.id);
  const validDate =
    isOneSriLankaDay(request.start, request.end) && Date.parse(request.start) > Date.now();
  if (!pkg || !validDate) return { available: false, remaining: 0 };

  const reserved = await getReservedQuantity(db, {
    type: 'PACKAGE',
    id: pkg.id,
    start: request.start,
    end: request.end,
  });
  const seats = seatAvailability(pkg.capacityPerDate, reserved, request.qty);
  const withinLimits = request.qty >= pkg.minGuests && request.qty <= pkg.maxGuests;
  return { ...seats, available: seats.available && withinLimits };
}
