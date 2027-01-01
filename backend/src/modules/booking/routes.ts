import { type CheckedCart, cartSchema } from '@star-night/shared';
import { Router } from 'express';
import { parseRequest } from '../../lib/parse-request.js';
import { checkCart } from './cart.service.js';
import type { GuestLinkOptions } from './guest/guest-links.service.js';
import { guestRouter } from './guest/routes.js';

/** Cart, bookings, payments and cancellations. */
export function bookingRouter(options: GuestLinkOptions) {
  const router = Router();
  router.use(guestRouter(options));

  // Open to everyone: visitors can fill a cart before they sign in.
  router.post('/cart/check', async (req, res) => {
    const cart = parseRequest(cartSchema, req.body);
    res.json((await checkCart(options.db, cart)) satisfies CheckedCart);
  });

  return router;
}
