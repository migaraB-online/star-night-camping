import {
  type GearStockList,
  gearStockQuerySchema,
  type Ok,
  stockChangeSchema,
} from '@star-night/shared';
import { Router } from 'express';
import { z } from 'zod';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import { allow } from '../../platform/access.js';
import { listStock, setStock } from './inventory.service.js';

/** In small letters, like our own ids, because the stock lock is made from the text. */
const params = z.object({ id: z.uuid().toLowerCase() });

/** Staff see what is out and what is left, and change how many we own. */
export function inventoryRouter({ db }: { db: Database }) {
  const router = Router();
  router.use('/admin/stock', allow('catalogue:write'));

  router.get('/admin/stock', async (req, res) => {
    const query = parseRequest(gearStockQuerySchema, req.query);
    res.json((await listStock(db, query)) satisfies GearStockList);
  });

  router.put('/admin/stock/:id', async (req, res) => {
    const { stockQty } = parseRequest(stockChangeSchema, req.body);
    await setStock(db, parseRequest(params, req.params).id, stockQty);
    res.json({ ok: true } satisfies Ok);
  });

  return router;
}
