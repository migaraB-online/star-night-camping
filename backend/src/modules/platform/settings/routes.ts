import { type Settings, settingsChangeSchema } from '@star-night/shared';
import { Router } from 'express';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import { allow, currentUser } from '../access.js';
import { getSettings, type SavedSettings, saveSettings } from './settings.service.js';

const toSettings = (saved: SavedSettings): Settings => ({
  id: saved.id,
  holdHours: saved.holdHours,
  advancePercent: saved.advancePercent,
  depositPercent: saved.depositPercent,
  refundRules: saved.refundRules,
  updatedAt: saved.createdAt.toISOString(),
});

export function settingsRouter({ db }: { db: Database }) {
  const router = Router();

  // Open to everyone: customers have to know these rules before they pay.
  router.get('/settings', async (_req, res) => {
    res.json(toSettings(await getSettings(db)));
  });

  router.put('/admin/settings', allow('settings:manage'), async (req, res) => {
    const change = parseRequest(settingsChangeSchema, req.body);
    res.json(toSettings(await saveSettings(db, change, currentUser(req).id)));
  });

  return router;
}
