import type { BookingStatus, BookingTotals } from '@star-night/shared';

const NOT_COUNTED: readonly BookingStatus[] = ['CANCELLED', 'EXPIRED'];
const EARNING: readonly BookingStatus[] = ['CONFIRMED', 'COMPLETED'];

/**
 * The bookings that the dashboard and the reports count. They belong to the day they were made
 * (`createdAt`), not to the day of the trip or the payment.
 */
export const countedBookings = (from: Date, to?: Date) => ({
  createdAt: { gte: from, lt: to },
  status: { notIn: [...NOT_COUNTED] },
});

/** Adds a booking to the totals. Only confirmed and completed bookings bring in money. */
export function addBooking(
  totals: BookingTotals,
  { status, amount, count = 1 }: { status: BookingStatus; amount: number; count?: number },
) {
  totals.bookings += count;
  if (EARNING.includes(status)) totals.revenue += amount;
}
