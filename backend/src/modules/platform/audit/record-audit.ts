import type { AuditAction, AuditValues } from '@star-night/shared';
import type { Transaction } from '../../../lib/prisma.js';

interface AuditRecord {
  /** `currentUser(req).id`, or null for a command on the server. */
  userId: string | null;
  action: AuditAction;
  /** `name` is what the owner reads, such as "Nimal Perera" or a booking reference. */
  entity: { type: string; id: string; name: string };
  /** Use {} for something new. */
  before: AuditValues;
  /** Use {} for something deleted. */
  after: AuditValues;
}

/**
 * Writes down who changed what. Only the values that differ are saved, and nothing at all when
 * they are the same. Call it in the transaction that makes the change, so that both are saved or
 * neither is. Never pass passwords, tokens or links.
 */
export async function recordAudit(
  tx: Transaction,
  { userId, action, entity, before, after }: AuditRecord,
): Promise<void> {
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => before[key] !== after[key],
  );
  if (!changed.length) return;

  const pick = (values: AuditValues) =>
    Object.fromEntries(Object.entries(values).filter(([key]) => changed.includes(key)));
  await tx.auditLog.create({
    data: {
      userId,
      action,
      entity: entity.type,
      entityId: entity.id,
      entityName: entity.name,
      before: pick(before),
      after: pick(after),
    },
  });
}
