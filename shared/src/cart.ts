import { z } from 'zod';
import { type BookableRequest, bookableRequestSchema, quoteSchema } from './bookable.js';
import { moneySchema } from './money.js';

export const MAX_CART_ITEMS = 30;
export const MAX_CART_QTY = 999;

const cartItemSchema = bookableRequestSchema.refine(({ qty }) => qty <= MAX_CART_QTY, {
  path: ['qty'],
  message: `Use ${MAX_CART_QTY} or less`,
});

/** What the browser sends. It never sends a price, because the API works that out. */
export const cartSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(MAX_CART_ITEMS, `Use at most ${MAX_CART_ITEMS} items`),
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

/**
 * One line of the cart in the browser. The name is only there to show when the item is gone. Prices
 * are never saved, because they can change.
 */
export const cartEntrySchema = z.object({ name: z.string(), item: cartItemSchema });
export type CartEntry = z.infer<typeof cartEntrySchema>;

/** The same for the same thing on the same dates, whatever the quantity. */
export const cartItemKey = (item: BookableRequest) =>
  JSON.stringify([item.type, item.id, 'start' in item && [item.start, item.end]]);

/** Reads what the browser saved. Anything it does not understand gives an empty cart. */
export function parseCart(text: string | null): CartEntry[] {
  try {
    return z
      .array(cartEntrySchema)
      .max(MAX_CART_ITEMS)
      .parse(JSON.parse(text ?? '[]'));
  } catch {
    return [];
  }
}

/** Adds to the quantity when it is in the cart already. Returns null when the cart is full. */
export function addToCart(cart: CartEntry[], added: CartEntry): CartEntry[] | null {
  const key = cartItemKey(added.item);
  const same = cart.find(({ item }) => cartItemKey(item) === key);
  if (!same) return cart.length < MAX_CART_ITEMS ? [...cart, added] : null;
  const qty = Math.min(same.item.qty + added.item.qty, MAX_CART_QTY);
  return cart.map((entry) => (entry === same ? { ...added, item: { ...added.item, qty } } : entry));
}
