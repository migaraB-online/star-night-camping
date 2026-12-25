import { Router } from 'express';
import { auditRouter } from './audit/routes.js';
import { type AuthOptions, authRouter } from './auth/routes.js';
import { customersRouter } from './customers/routes.js';
import { dashboardRouter } from './dashboard/routes.js';
import { reportsRouter } from './reports/routes.js';
import { settingsRouter } from './settings/routes.js';
import { staffRouter } from './staff/routes.js';

/** Auth, customers, staff, audit log, dashboard and reports. */
export function platformRouter(options: AuthOptions) {
  const router = Router();
  router.use(
    authRouter(options),
    customersRouter(options),
    staffRouter(options),
    auditRouter(options),
    settingsRouter(options),
    dashboardRouter(options),
    reportsRouter(options),
  );
  return router;
}
