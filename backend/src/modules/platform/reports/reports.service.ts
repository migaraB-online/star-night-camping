import {
  type BookableType,
  type BookingTotals,
  type Report,
  type ReportQuery,
  TYPE_LABELS,
} from '@star-night/shared';
import type { Transaction } from '../../../lib/prisma.js';
import { sriLankaDate, sriLankaMidnight } from '../../../lib/sri-lanka-time.js';
import { addBooking, countedBookings } from '../booking-totals.js';

const nothing = (): BookingTotals => ({ bookings: 0, revenue: 0 });

/** The numbers of one month, by day, or of one year, by month. */
export async function getReport(db: Transaction, { year, month }: ReportQuery): Promise<Report> {
  const from = sriLankaMidnight(year, month ?? 1);
  const to = month ? sriLankaMidnight(year, month + 1) : sriLankaMidnight(year + 1, 1);
  // Everything comes from one query, so a booking that is saved meanwhile cannot make the parts
  // differ from the total.
  const bookings = await db.booking.findMany({
    where: countedBookings(from, to),
    select: {
      status: true,
      total: true,
      createdAt: true,
      lines: { select: { type: true, total: true } },
    },
  });

  const total = nothing();
  const types = (Object.keys(TYPE_LABELS) as BookableType[]).map((type) => ({
    type,
    ...nothing(),
  }));
  const daysInMonth = Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60_000));
  const parts = Array.from({ length: month ? daysInMonth : 12 }, (_, index) => ({
    number: index + 1,
    ...nothing(),
  }));

  for (const { status, total: amount, createdAt, lines } of bookings) {
    addBooking(total, { status, amount });
    const date = sriLankaDate(createdAt);
    const part = parts[(month ? date.day : date.month) - 1];
    if (part) addBooking(part, { status, amount });
    for (const row of types) {
      const ofType = lines.filter(({ type }) => type === row.type);
      if (!ofType.length) continue;
      addBooking(row, { status, amount: ofType.reduce((sum, line) => sum + line.total, 0) });
    }
  }
  return { year, month, total, types, parts };
}
