import { registerSchema, type Session, signInSchema } from '@star-night/shared';
import { type Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../../../lib/app-error.js';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import { register, signIn } from './auth.service.js';
import { REFRESH_COOKIE, sessionCookies } from './cookies.js';
import { endSession, refreshSession, type SignedIn } from './sessions.js';

export interface AuthOptions {
  db: Database;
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

export function authRouter({ db, secureCookies }: AuthOptions) {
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

  router.get('/me', (req, res) => {
    // Signed in before, but the short token ran out: the website should refresh and ask again.
    if (!req.user && req.cookies[REFRESH_COOKIE]) {
      throw new AppError('UNAUTHENTICATED', 'Please sign in again');
    }
    res.json({ user: req.user ?? null } satisfies Session);
  });

  return router;
}
