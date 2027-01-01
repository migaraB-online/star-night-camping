import { Router } from 'express';
import type { GuestLinkOptions } from './guest/guest-links.service.js';
import { guestRouter } from './guest/routes.js';

/** Cart, bookings, payments and cancellations. */
export function bookingRouter(options: GuestLinkOptions) {
  const router = Router();
  router.use(guestRouter(options));
  return router;
}
