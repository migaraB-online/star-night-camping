import { z } from 'zod';
import { CURRENCY, moneySchema } from './money.js';

export const bookableTypeSchema = z.enum(['EQUIPMENT', 'SAFARI_SLOT', 'PACKAGE', 'EXTRA']);
export type BookableType = z.infer<typeof bookableTypeSchema>;

export const bookableRefSchema = z.object({
  type: bookableTypeSchema,
  id: z.string().min(1),
});
export type BookableRef = z.infer<typeof bookableRefSchema>;

/** Dates are UTC ISO strings. `end` is exclusive, so back-to-back bookings do not overlap. */
export const bookableRequestSchema = bookableRefSchema
  .extend({
    start: z.iso.datetime(),
    end: z.iso.datetime(),
    qty: z.number().int().min(1),
  })
  .refine(({ start, end }) => Date.parse(end) > Date.parse(start), {
    path: ['end'],
    message: 'End must be after start',
  });
export type BookableRequest = z.infer<typeof bookableRequestSchema>;

export const availabilitySchema = z.object({
  available: z.boolean(),
  remaining: z.number().int().nonnegative(),
});
export type Availability = z.infer<typeof availabilitySchema>;

export const quoteSchema = z.object({
  unitPrice: moneySchema,
  total: moneySchema,
  deposit: moneySchema,
  currency: z.literal(CURRENCY),
});
export type Quote = z.infer<typeof quoteSchema>;
