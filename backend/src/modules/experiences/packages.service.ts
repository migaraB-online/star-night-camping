import type { Availability, BookableRequest, Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import type { GetReservedQuantity } from '../contracts.js';
import { seatAvailability } from './availability.service.js';
import { packageQuote } from './pricing.service.js';

type DatedRequest = Exclude<BookableRequest, { type: 'EQUIPMENT_SALE' }>;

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
  if (!pkg || Date.parse(request.start) <= Date.now()) return { available: false, remaining: 0 };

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
