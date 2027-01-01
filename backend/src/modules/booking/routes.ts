import { type CheckedCart, cartSchema } from '@star-night/shared';
import { Router } from 'express';
import { parseRequest } from '../../lib/parse-request.js';
import type { Database } from '../../lib/prisma.js';
import { checkCart } from './cart.service.js';

/** Cart, bookings, payments and cancellations. */
export function bookingRouter({ db }: { db: Database }) {
  const router = Router();

  // Open to everyone: visitors can fill a cart before they sign in.
  router.post('/cart/check', async (req, res) => {
    res.json((await checkCart(db, parseRequest(cartSchema, req.body))) satisfies CheckedCart);
  });

  return router;
}
