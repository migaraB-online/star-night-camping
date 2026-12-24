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

export const paymentMethodSchema = z.enum(['BANK_TRANSFER', 'CASH']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

type NextStatuses = Record<BookingStatus, readonly BookingStatus[]>;

const afterConfirming = {
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
} as const;

/** Cash is paid at the location, so it has no slip and never expires. */
const NEXT_STATUSES: Record<PaymentMethod, NextStatuses> = {
  BANK_TRANSFER: {
    PENDING: ['PAYMENT_UPLOADED', 'CANCELLED', 'EXPIRED'],
    PAYMENT_UPLOADED: ['CONFIRMED', 'PENDING', 'CANCELLED'],
    ...afterConfirming,
  },
  CASH: {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    PAYMENT_UPLOADED: [],
    ...afterConfirming,
  },
};

/** Whether a booking may go from one status to the other. */
export const canChangeStatus = (method: PaymentMethod, from: BookingStatus, to: BookingStatus) =>
  NEXT_STATUSES[method][from].includes(to);
