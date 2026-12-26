import type { BookingTotals, Dashboard } from '@star-night/shared';
import type { Database } from '../../../lib/prisma.js';
import { sriLankaDate, sriLankaMidnight } from '../../../lib/sri-lanka-time.js';
import { addBooking, countedBookings } from '../booking-totals.js';

async function countSince(db: Database, from: Date): Promise<BookingTotals> {
  const groups = await db.booking.groupBy({
    by: ['status'],
    where: countedBookings(from),
    _count: true,
    _sum: { total: true },
  });
  const totals = { bookings: 0, revenue: 0 };
  for (const { status, _count: count, _sum } of groups) {
    addBooking(totals, { status, count, amount: _sum.total ?? 0 });
  }
  return totals;
}

export async function getDashboard(db: Database, now = new Date()): Promise<Dashboard> {
  const { year, month: thisMonth, day } = sriLankaDate(now);
  const [today, month, paymentsToReview] = await Promise.all([
    countSince(db, sriLankaMidnight(year, thisMonth, day)),
    countSince(db, sriLankaMidnight(year, thisMonth)),
    // A cancelled booking can still have a slip that nobody needs to check.
    db.payment.count({ where: { status: 'WAITING', booking: { status: 'PAYMENT_UPLOADED' } } }),
  ]);
  return { today, month, paymentsToReview };
}
