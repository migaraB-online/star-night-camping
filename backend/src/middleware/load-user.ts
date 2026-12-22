import type { CurrentUser } from '@star-night/shared';
import type { RequestHandler } from 'express';
import type { Database } from '../lib/prisma.js';
import { ACCESS_COOKIE } from '../modules/platform/auth/cookies.js';
import { findSessionUser } from '../modules/platform/auth/sessions.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set when someone is signed in. Use `currentUser(req)` where it is required. */
    user?: CurrentUser;
  }
}

/** Finds out who is asking. It looks at the database every time, so signing out works at once. */
export const loadUser =
  (db: Database): RequestHandler =>
  async (req, _res, next) => {
    const token: unknown = req.cookies[ACCESS_COOKIE];
    if (token) req.user = (await findSessionUser(db, token)) ?? undefined;
    next();
  };
