import { z } from 'zod';
import { moneySchema } from './money.js';

/** One departure that has not started yet. Full ones are sent too, with 0 seats left. */
export const safariSlotSchema = z.object({
  id: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  price: moneySchema,
  seatsLeft: z.number().int().nonnegative(),
});
export type SafariSlot = z.infer<typeof safariSlotSchema>;

export const safariRouteSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  details: z.string(),
  pickupPoints: z.array(z.string()),
  slots: z.array(safariSlotSchema),
});
export type SafariRoute = z.infer<typeof safariRouteSchema>;

export const safariListSchema = z.object({
  routes: z.array(safariRouteSchema),
});
export type SafariList = z.infer<typeof safariListSchema>;
