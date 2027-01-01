import { z } from 'zod';
import { bookableRequestSchema, quoteSchema } from './bookable.js';
import { moneySchema } from './money.js';

/** What the browser sends. It never sends a price, because the API works that out. */
export const cartSchema = z.object({
  items: z
    .array(
      bookableRequestSchema.refine(({ qty }) => qty <= 999, {
        path: ['qty'],
        message: 'Use 999 or less',
      }),
    )
    .min(1)
    .max(30, 'Use at most 30 items'),
});
export type Cart = z.infer<typeof cartSchema>;

export const checkedItemSchema = z.object({
  /** Why it cannot be booked like this, to show to the customer. Empty when all is fine. */
  problem: z.string().nullable(),
  /** How many are left for these dates, without counting this cart */
  remaining: z.number().int().nonnegative(),
  /** Empty when the item is gone or the number of guests is not allowed */
  quote: quoteSchema.nullable(),
});
export type CheckedItem = z.infer<typeof checkedItemSchema>;

export const checkedCartSchema = z.object({
  /** In the same order as the items that were sent */
  items: z.array(checkedItemSchema),
  /** Only the items without a problem, and without the deposit */
  total: moneySchema,
});
export type CheckedCart = z.infer<typeof checkedCartSchema>;
