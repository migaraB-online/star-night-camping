import { type BookingStatus, canChangeStatus } from '@star-night/shared';
import type { Booking } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';

interface StatusChange {
  bookingId: string;
  to: BookingStatus;
  /** Who did it, or null for a scheduled job or someone without an account. */
  userId: string | null;
  reason?: string;
}

/**
 * The only way to change the status of a booking. It refuses a change that is not allowed and
 * writes the history. Call it in the transaction that saves the rest, such as the payment.
 */
export async function changeBookingStatus(
  tx: Transaction,
  { bookingId, to, userId, reason }: StatusChange,
): Promise<Booking> {
  // Two changes at the same moment take turns, so the second one sees the new status.
  // NO KEY, because saving a payment first already locks the booking a little. With a plain
  // FOR UPDATE, two uploads would block each other and one would fail with a deadlock.
  await tx.$queryRaw`SELECT 1 FROM "Booking" WHERE "id" = ${bookingId}::uuid FOR NO KEY UPDATE`;
  const booking = await tx.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw new AppError('NOT_FOUND', 'This booking was not found');
  const { status: from, paymentMethod } = booking;
  if (!canChangeStatus(paymentMethod, from, to)) {
    throw new AppError('CONFLICT', 'This is not possible any more. Please reload the page.');
  }
  await tx.bookingEvent.create({
    data: { bookingId, fromStatus: from, toStatus: to, userId, reason },
  });
  return tx.booking.update({ where: { id: bookingId }, data: { status: to } });
}
