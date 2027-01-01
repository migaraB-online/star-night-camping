import { z } from 'zod';
import { nameSchema } from './auth.js';
import { bookableTypeSchema } from './bookable.js';
import { bookingStatusSchema, paymentMethodSchema } from './booking.js';
import { emailSchema } from './email.js';
import { moneySchema } from './money.js';
import { phoneSchema } from './phone.js';

/** What someone without an account fills in at checkout. */
export const guestDetailsSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
});
export type GuestDetails = z.infer<typeof guestDetailsSchema>;

export const sendGuestCodeSchema = z.object({ email: emailSchema });
export type SendGuestCodeInput = z.infer<typeof sendGuestCodeSchema>;

export const checkGuestCodeSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6 numbers from the email'),
});
export type CheckGuestCodeInput = z.infer<typeof checkGuestCodeSchema>;

/** Send `proof` with the booking. It shows that the email is theirs, and works for one booking. */
export const guestProofSchema = z.object({ proof: z.string().min(1).max(100) });
export type GuestProof = z.infer<typeof guestProofSchema>;

/** The secret part of the private link to a booking. */
export const openGuestBookingSchema = z.object({
  token: z.string().min(1, 'The link is not complete').max(100),
});
export type OpenGuestBookingInput = z.infer<typeof openGuestBookingSchema>;

export const sendBookingLinkSchema = z.object({
  reference: z.string().trim().min(1, 'Enter your booking number').max(50),
  email: emailSchema,
});
export type SendBookingLinkInput = z.infer<typeof sendBookingLinkSchema>;

/** What the private link shows. No email or phone, in case the link is passed on. */
export const guestBookingSchema = z.object({
  reference: z.string(),
  status: bookingStatusSchema,
  customerName: z.string(),
  paymentMethod: paymentMethodSchema,
  /** The customer pays total + deposit */
  total: moneySchema,
  deposit: moneySchema,
  holdExpiresAt: z.iso.datetime().nullable(),
  lines: z.array(
    z.object({
      id: z.string(),
      type: bookableTypeSchema,
      name: z.string(),
      start: z.iso.datetime().nullable(),
      end: z.iso.datetime().nullable(),
      qty: z.number().int(),
      total: moneySchema,
    }),
  ),
});
export type GuestBooking = z.infer<typeof guestBookingSchema>;
