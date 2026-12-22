import { accessScope, type CurrentUser, type Permission } from '@star-night/shared';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../../lib/app-error.js';

/** The signed-in user. Answers 401 when there is none. */
export const currentUser = (req: Request): CurrentUser => {
  if (!req.user) throw new AppError('UNAUTHENTICATED', 'Please sign in');
  return req.user;
};

/** Only lets in roles that the access table allows: `router.post('/x', allow('catalogue:write'), ...)` */
export const allow =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (accessScope(currentUser(req).role, permission) === 'none') {
      throw new AppError('FORBIDDEN', 'You do not have access to this');
    }
    next();
  };

/**
 * Add this to the query on routes where customers only see their own records:
 * `where: { reference, ...ownOnly(req, 'booking:view') }`. Someone else's record is
 * then simply not found.
 */
export const ownOnly = (req: Request, permission: Permission): { userId?: string } => {
  const user = currentUser(req);
  const scope = accessScope(user.role, permission);
  if (scope === 'none') throw new AppError('FORBIDDEN', 'You do not have access to this');
  return scope === 'own' ? { userId: user.id } : {};
};

/** Guards everything under /admin. Each route still checks its own permission. */
export const staffOnly: RequestHandler = (req, _res, next) => {
  if (currentUser(req).role === 'CUSTOMER') {
    throw new AppError('FORBIDDEN', 'You do not have access to this');
  }
  next();
};
