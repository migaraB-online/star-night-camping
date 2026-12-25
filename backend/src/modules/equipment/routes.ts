import { Router } from 'express';
import type { FileStorage } from '../contracts.js';
import { uploadsRouter } from './uploads/routes.js';

/** Gear, inventory, returns, reviews and image upload. */
export function equipmentRouter(options: { files: FileStorage }) {
  const router = Router();
  router.use(uploadsRouter(options));
  return router;
}
