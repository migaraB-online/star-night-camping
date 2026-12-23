import {
  type AuditList,
  type AuditQuery,
  auditQuerySchema,
  auditValuesSchema,
} from '@star-night/shared';
import { Router } from 'express';
import { contains } from '../../../lib/contains.js';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import { allow } from '../access.js';

async function listAudit(db: Database, { search, page, limit }: AuditQuery): Promise<AuditList> {
  const where = search
    ? { OR: [{ entityName: contains(search) }, { user: { name: contains(search) } }] }
    : {};
  const [entries, total] = await db.$transaction([
    db.auditLog.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.auditLog.count({ where }),
  ]);
  const items = entries.map(({ id, createdAt, user, action, entityName, before, after }) => ({
    id,
    createdAt: createdAt.toISOString(),
    person: user?.name ?? null,
    action,
    entityName,
    before: auditValuesSchema.parse(before),
    after: auditValuesSchema.parse(after),
  }));
  return { items, page, limit, total };
}

/** Reading only. Entries are added with recordAudit, and nothing can change or delete them. */
export function auditRouter({ db }: { db: Database }) {
  const router = Router();
  router.get('/admin/audit-log', allow('audit-log:view'), async (req, res) => {
    res.json(await listAudit(db, parseRequest(auditQuerySchema, req.query)));
  });
  return router;
}
