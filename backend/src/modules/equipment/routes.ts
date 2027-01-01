import { Router } from 'express';
import type { Database } from '../../lib/prisma.js';
import type { FileStorage } from '../contracts.js';
import { gearRouter } from './gear/routes.js';
import { uploadsRouter } from './uploads/routes.js';

/** Gear, inventory, returns, reviews and image upload. */
export function equipmentRouter(options: { db: Database; files: FileStorage }) {
  const router = Router();
  router.use(gearRouter(options), uploadsRouter(options));
  return router;
}
