import { z } from 'zod';
import { CURRENCY, moneySchema } from './money.js';

const datedTypeSchema = z.enum(['EQUIPMENT_RENTAL', 'SAFARI_SLOT', 'PACKAGE', 'EXTRA']);

export const bookableTypeSchema = z.enum([...datedTypeSchema.options, 'EQUIPMENT_SALE']);
export type BookableType = z.infer<typeof bookableTypeSchema>;

export const bookableRefSchema = z.object({
  type: bookableTypeSchema,
  id: z.string().min(1),
});
export type BookableRef = z.infer<typeof bookableRefSchema>;

const qtySchema = z.number().int().min(1);

/** Dates are UTC ISO strings. `end` is exclusive, so back-to-back bookings do not overlap. */
const datedRequestSchema = bookableRefSchema
  .extend({
    type: datedTypeSchema,
    start: z.iso.datetime(),
    end: z.iso.datetime(),
    qty: qtySchema,
  })
  .refine(({ start, end }) => Date.parse(end) > Date.parse(start), {
    path: ['end'],
    message: 'End must be after start',
  });

/** Bought gear does not come back, so a sale has no dates. */
const saleRequestSchema = bookableRefSchema.extend({
  type: z.literal('EQUIPMENT_SALE'),
  qty: qtySchema,
});

export const bookableRequestSchema = z.discriminatedUnion('type', [
  datedRequestSchema,
  saleRequestSchema,
]);
export type BookableRequest = z.infer<typeof bookableRequestSchema>;

export const availabilitySchema = z.object({
  available: z.boolean(),
  remaining: z.number().int().nonnegative(),
});
export type Availability = z.infer<typeof availabilitySchema>;

/** No deposit here: it is a share of the whole bill, so the booking module works it out. */
export const quoteSchema = z.object({
  name: z.string().min(1),
  unitPrice: moneySchema,
  total: moneySchema,
  currency: z.literal(CURRENCY),
});
export type Quote = z.infer<typeof quoteSchema>;
