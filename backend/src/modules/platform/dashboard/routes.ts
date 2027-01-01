import { Router } from 'express';
import type { Database } from '../../../lib/prisma.js';
import { allow } from '../access.js';
import { getDashboard } from './dashboard.service.js';

export function dashboardRouter({ db }: { db: Database }) {
  const router = Router();
  router.get('/admin/dashboard', allow('report:view'), async (_req, res) => {
    res.json(await getDashboard(db));
  });
  return router;
}
