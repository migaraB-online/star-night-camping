import type { BookingStatus, Dashboard, DashboardPeriod } from '@star-night/shared';
import type { Database } from '../../../lib/prisma.js';
import { startOf } from '../../../lib/sri-lanka-time.js';

const EARNING_STATUSES: readonly BookingStatus[] = ['CONFIRMED', 'COMPLETED'];

/** A booking counts on the day it was made, not on the day of the trip or the payment. */
async function countSince(db: Database, from: Date): Promise<DashboardPeriod> {
  const groups = await db.booking.groupBy({
    by: ['status'],
    where: { createdAt: { gte: from }, status: { notIn: ['CANCELLED', 'EXPIRED'] } },
    _count: true,
    _sum: { total: true },
  });
  const earning = groups.filter(({ status }) => EARNING_STATUSES.includes(status));
  return {
    bookings: groups.reduce((sum, { _count }) => sum + _count, 0),
    revenue: earning.reduce((sum, { _sum }) => sum + (_sum.total ?? 0), 0),
  };
}

export async function getDashboard(db: Database, now = new Date()): Promise<Dashboard> {
  const [today, month, paymentsToReview] = await Promise.all([
    countSince(db, startOf('day', now)),
    countSince(db, startOf('month', now)),
    // A cancelled booking can still have a slip that nobody needs to check.
    db.payment.count({ where: { status: 'WAITING', booking: { status: 'PAYMENT_UPLOADED' } } }),
  ]);
  return { today, month, paymentsToReview };
}
