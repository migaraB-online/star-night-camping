import {
  type GearCategory,
  type GearDetails,
  type GearList,
  gearQuerySchema,
} from '@star-night/shared';
import { Router } from 'express';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import type { FileStorage } from '../../contracts.js';
import { getGear, listCategories, listGear } from './gear.service.js';

/** Everyone can browse, also without an account. */
export function gearRouter({ db, files }: { db: Database; files: FileStorage }) {
  const router = Router();

  router.get('/equipment', async (req, res) => {
    const query = parseRequest(gearQuerySchema, req.query);
    res.json((await listGear(db, files, query)) satisfies GearList);
  });

  router.get('/equipment/categories', async (_req, res) => {
    res.json((await listCategories(db)) satisfies GearCategory[]);
  });

  router.get('/equipment/:id', async (req, res) => {
    res.json((await getGear(db, files, req.params.id)) satisfies GearDetails);
  });

  return router;
}
