import { z } from 'zod';
import { moneySchema } from './money.js';

const count = z.number().int().nonnegative();

const periodSchema = z.object({
  /** Bookings made in this time. Cancelled and expired ones are left out. */
  bookings: count,
  /** Only from confirmed and completed bookings, without the deposit */
  revenue: moneySchema,
});
export type DashboardPeriod = z.infer<typeof periodSchema>;

/** The owner's numbers. A day and a month start at midnight in Sri Lanka. */
export const dashboardSchema = z.object({
  today: periodSchema,
  month: periodSchema,
  paymentsToReview: count,
});
export type Dashboard = z.infer<typeof dashboardSchema>;
