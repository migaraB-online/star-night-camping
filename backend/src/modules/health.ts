import type { Readiness } from '@star-night/shared';
import { Router } from 'express';

export function healthRouter(checkDatabase: () => Promise<unknown>) {
  const router = Router();

  // The process is running. Used by the hosting platform.
  router.get('/', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // The process can reach the database.
  router.get('/ready', async (req, res) => {
    try {
      await checkDatabase();
      res.json({ status: 'ok', database: 'up' } satisfies Readiness);
    } catch (error) {
      req.log.error({ err: error }, 'Database check failed');
      res.status(503).json({ status: 'unavailable', database: 'down' } satisfies Readiness);
    }
  });

  return router;
}
