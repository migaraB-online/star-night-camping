import { z } from 'zod';

export const bookingStatusSchema = z.enum([
  'PENDING',
  'PAYMENT_UPLOADED',
  'CONFIRMED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
]);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

/**
 * Bookings in these statuses hold stock. A PENDING booking only counts until
 * its hold expires, so callers must check the expiry time as well.
 */
export const STOCK_HOLDING_STATUSES = [
  'PENDING',
  'PAYMENT_UPLOADED',
  'CONFIRMED',
] as const satisfies readonly BookingStatus[];
