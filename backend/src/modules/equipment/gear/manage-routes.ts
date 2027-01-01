import {
  gearChangeSchema,
  type ManagedGear,
  type ManagedGearList,
  managedGearQuerySchema,
  newGearSchema,
  type Ok,
} from '@star-night/shared';
import { type Request, Router } from 'express';
import { z } from 'zod';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import type { FileStorage } from '../../contracts.js';
import { allow, currentUser } from '../../platform/access.js';
import {
  addGear,
  archiveGear,
  changeGear,
  getManagedGear,
  listManagedGear,
} from './manage-gear.service.js';

const gearId = (req: Request) => parseRequest(z.object({ id: z.uuid() }), req.params).id;

/** Staff add and change gear. Only the owner can delete it. */
export function manageGearRouter({ db, files }: { db: Database; files: FileStorage }) {
  const router = Router();
  router.use('/admin/equipment', allow('catalogue:write'));

  router.get('/admin/equipment', async (req, res) => {
    const query = parseRequest(managedGearQuerySchema, req.query);
    res.json((await listManagedGear(db, files, query)) satisfies ManagedGearList);
  });

  router.post('/admin/equipment', async (req, res) => {
    const gear = await addGear(db, files, parseRequest(newGearSchema, req.body));
    res.status(201).json(gear satisfies ManagedGear);
  });

  router.get('/admin/equipment/:id', async (req, res) => {
    res.json((await getManagedGear(db, files, gearId(req))) satisfies ManagedGear);
  });

  router.put('/admin/equipment/:id', async (req, res) => {
    const change = parseRequest(gearChangeSchema, req.body);
    const gear = await changeGear(db, files, gearId(req), change, currentUser(req).id);
    res.json(gear satisfies ManagedGear);
  });

  router.delete('/admin/equipment/:id', allow('catalogue:delete'), async (req, res) => {
    await archiveGear(db, gearId(req), currentUser(req).id);
    res.json({ ok: true } satisfies Ok);
  });

  return router;
}
