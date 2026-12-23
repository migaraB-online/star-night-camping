import { type RefundRule, type SettingsInput, settingsInputSchema } from '@star-night/shared';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { recordAudit } from '../audit/record-audit.js';

export interface SavedSettings extends SettingsInput {
  id: number;
  createdAt: Date;
}

/**
 * The rules for a new booking. Save the `id` with the booking, and read the rules back through it
 * later. The owner's next change makes a new row, so it never touches a booking that already exists.
 */
export async function getSettings(tx: Transaction): Promise<SavedSettings> {
  const { id, createdAt, ...values } = await tx.settings.findFirstOrThrow({
    orderBy: { id: 'desc' },
  });
  return { id, createdAt, ...settingsInputSchema.parse(values) };
}

const describeRules = (rules: RefundRule[]) =>
  rules.map(({ days, percent }) => `${days} days before: ${percent}%`).join(', ') || null;

export async function saveSettings(
  db: Database,
  input: SettingsInput,
  ownerId: string,
): Promise<SavedSettings> {
  return db.$transaction(async (tx) => {
    // Two changes at the same moment take turns. Reading the settings does not wait.
    await tx.$executeRaw`LOCK TABLE "Settings" IN SHARE ROW EXCLUSIVE MODE`;
    const before = await getSettings(tx);
    const values = ({ holdHours, advancePercent, depositPercent, refundRules }: SettingsInput) => ({
      holdHours,
      advancePercent,
      depositPercent,
      refundRules: describeRules(refundRules),
    });
    if (JSON.stringify(values(before)) === JSON.stringify(values(input))) return before;

    const { id } = await tx.settings.create({ data: input });
    await recordAudit(tx, {
      userId: ownerId,
      action: 'settings.update',
      entity: { type: 'Settings', id: String(id), name: 'Booking rules' },
      before: values(before),
      after: values(input),
    });
    return getSettings(tx);
  });
}
