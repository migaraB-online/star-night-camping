import { z } from 'zod';

export const bookingStatusSchema = z.enum([
  'PENDING',
  'PAYMENT_UPLOADED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
]);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

/**
 * Bookings in these statuses hold stock. A PENDING booking only counts until
 * its hold expires, so callers must check the expiry time as well. Paying at
 * the location has no expiry time. A rejected slip moves the booking back to
 * PENDING, so the customer can upload another.
 */
export const STOCK_HOLDING_STATUSES = [
  'PENDING',
  'PAYMENT_UPLOADED',
  'CONFIRMED',
] as const satisfies readonly BookingStatus[];
