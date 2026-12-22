import { Router } from 'express';
import { type AuthOptions, authRouter } from './auth/routes.js';

/** Auth, customers, staff, audit log, dashboard and reports. */
export function platformRouter(options: AuthOptions) {
  const router = Router();
  router.use(authRouter(options));
  return router;
}
