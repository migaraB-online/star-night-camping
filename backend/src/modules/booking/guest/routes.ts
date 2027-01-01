import {
  checkGuestCodeSchema,
  type GuestBooking,
  type GuestProof,
  type Ok,
  openGuestBookingSchema,
  sendBookingLinkSchema,
  sendGuestCodeSchema,
} from '@star-night/shared';
import { Router } from 'express';
import { inBackground } from '../../../lib/background.js';
import { parseRequest } from '../../../lib/parse-request.js';
import { perAddress } from '../../../middleware/rate-limit.js';
import { checkGuestCode, sendGuestCode } from './guest-codes.service.js';
import {
  getGuestBooking,
  type GuestLinkOptions,
  resendBookingLink,
} from './guest-links.service.js';

/** For people who book without an account. */
export function guestRouter(options: GuestLinkOptions) {
  const { db } = options;
  const router = Router();

  router.post('/guest/code', perAddress(30), async (req, res) => {
    await sendGuestCode(options, parseRequest(sendGuestCodeSchema, req.body).email);
    res.json({ ok: true } satisfies Ok);
  });

  router.post('/guest/code/check', perAddress(100), async (req, res) => {
    const proof = await checkGuestCode(db, parseRequest(checkGuestCodeSchema, req.body));
    res.json({ proof } satisfies GuestProof);
  });

  // A POST, so the secret token is not in an address that ends up in a log
  router.post('/guest/booking', perAddress(300), async (req, res) => {
    const { token } = parseRequest(openGuestBookingSchema, req.body);
    res.json((await getGuestBooking(db, token)) satisfies GuestBooking);
  });

  router.post('/guest/booking/link', perAddress(30), (req, res) => {
    const input = parseRequest(sendBookingLinkSchema, req.body);
    // Answer first, so neither the text nor the time shows whether the booking exists.
    res.json({ ok: true } satisfies Ok);
    inBackground(resendBookingLink(options, input), (error) =>
      req.log.error({ err: error }, 'Could not send the booking link'),
    );
  });

  return router;
}
