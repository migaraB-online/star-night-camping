import {
  forgotPasswordSchema,
  type Ok,
  registerSchema,
  resetPasswordSchema,
  type Session,
  signInSchema,
  verifyEmailSchema,
} from '@star-night/shared';
import { type Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../../../lib/app-error.js';
import { inBackground } from '../../../lib/background.js';
import { parseRequest } from '../../../lib/parse-request.js';
import { currentUser } from '../access.js';
import { register, signIn } from './auth.service.js';
import { REFRESH_COOKIE, sessionCookies } from './cookies.js';
import {
  type EmailLinkOptions,
  resetPassword,
  sendResetLink,
  sendVerifyEmail,
  verifyEmail,
} from './email-links.service.js';
import { endSession, refreshSession, type SignedIn } from './sessions.js';

export interface AuthOptions extends EmailLinkOptions {
  secureCookies: boolean;
}

/** High limits: many customers can share one address on a mobile network. */
const perAddress = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many attempts. Please try again in 15 minutes.')),
  });

export function authRouter({ secureCookies, ...options }: AuthOptions) {
  const { db } = options;
  const router = Router();
  const cookies = sessionCookies(secureCookies);

  const start = (res: Response, { user, tokens }: SignedIn) => {
    cookies.set(res, tokens);
    res.json({ user } satisfies Session);
  };

  router.post('/auth/register', perAddress(30), async (req, res) => {
    const signedIn = await register(db, parseRequest(registerSchema, req.body), req.ip ?? '');
    await endSession(db, req.cookies[REFRESH_COOKIE]);
    res.status(201);
    start(res, signedIn);
    // The account exists now. If this email fails, they can ask for another one.
    inBackground(sendVerifyEmail(options, signedIn.user), (error) =>
      req.log.error({ err: error }, 'Could not send the confirm email'),
    );
  });

  router.post('/auth/sign-in', perAddress(100), async (req, res) => {
    const signedIn = await signIn(db, parseRequest(signInSchema, req.body), req.ip ?? '');
    await endSession(db, req.cookies[REFRESH_COOKIE]);
    start(res, signedIn);
  });

  router.post('/auth/refresh', async (req, res) => {
    const signedIn = await refreshSession(db, req.cookies[REFRESH_COOKIE]);
    if (!signedIn) {
      cookies.clear(res);
      throw new AppError('UNAUTHENTICATED', 'Please sign in again');
    }
    start(res, signedIn);
  });

  router.post('/auth/sign-out', async (req, res) => {
    await endSession(db, req.cookies[REFRESH_COOKIE]);
    cookies.clear(res);
    res.json({ user: null } satisfies Session);
  });

  router.post('/auth/forgot-password', perAddress(30), (req, res) => {
    const { email } = parseRequest(forgotPasswordSchema, req.body);
    // Answer first, so neither the text nor the time shows whether the account exists.
    res.json({ ok: true } satisfies Ok);
    inBackground(sendResetLink(options, email), (error) =>
      req.log.error({ err: error }, 'Could not send the reset email'),
    );
  });

  router.post('/auth/reset-password', perAddress(30), async (req, res) => {
    await resetPassword(db, parseRequest(resetPasswordSchema, req.body), req.ip ?? '');
    cookies.clear(res);
    res.json({ ok: true } satisfies Ok);
  });

  router.post('/me/verify-email', async (req, res) => {
    await verifyEmail(db, currentUser(req), parseRequest(verifyEmailSchema, req.body).token);
    res.json({ ok: true } satisfies Ok);
  });

  router.post('/me/verify-email/resend', async (req, res) => {
    await sendVerifyEmail(options, currentUser(req));
    res.json({ ok: true } satisfies Ok);
  });

  router.get('/me', (req, res) => {
    // Signed in before, but the short token ran out: the website should refresh and ask again.
    if (!req.user && req.cookies[REFRESH_COOKIE]) {
      throw new AppError('UNAUTHENTICATED', 'Please sign in again');
    }
    res.json({ user: req.user ?? null } satisfies Session);
  });

  return router;
}
