import { Router } from 'express';
import { auditRouter } from './audit/routes.js';
import { type AuthOptions, authRouter } from './auth/routes.js';
import { customersRouter } from './customers/routes.js';

/** Auth, customers, staff, audit log, dashboard and reports. */
export function platformRouter(options: AuthOptions) {
  const router = Router();
  router.use(authRouter(options), customersRouter(options), auditRouter(options));
  return router;
}
