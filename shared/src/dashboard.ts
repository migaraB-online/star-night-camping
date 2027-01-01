import { z } from 'zod';
import { moneySchema } from './money.js';

const count = z.number().int().nonnegative();

export const bookingTotalsSchema = z.object({
  /** Bookings made in this time. Cancelled and expired ones are left out. */
  bookings: count,
  /** Only from confirmed and completed bookings, without the deposit */
  revenue: moneySchema,
});
export type BookingTotals = z.infer<typeof bookingTotalsSchema>;

/** The owner's numbers. A day and a month start at midnight in Sri Lanka. */
export const dashboardSchema = z.object({
  today: bookingTotalsSchema,
  month: bookingTotalsSchema,
  paymentsToReview: count,
});
export type Dashboard = z.infer<typeof dashboardSchema>;
