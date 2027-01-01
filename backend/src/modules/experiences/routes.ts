import { Router } from 'express';
import type { Database } from '../../lib/prisma.js';
import { getReservedQuantity } from '../booking/reserved-quantity.service.js';
import { listSafaris } from './safaris.service.js';

/** Safaris, slots, drivers, packages and extra services. */
export function experiencesRouter({ db }: { db: Database }) {
  const router = Router();

  router.get('/safaris', async (_req, res) => {
    res.json(await listSafaris(db, getReservedQuantity));
  });

  return router;
}
