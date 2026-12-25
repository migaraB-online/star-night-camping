import {
  type RefundRule,
  type SettingsChange,
  type SettingsInput,
  settingsInputSchema,
} from '@star-night/shared';
import type { Settings as SettingsRow } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { recordAudit } from '../audit/record-audit.js';

export interface SavedSettings extends SettingsInput {
  id: number;
  createdAt: Date;
}

const toSaved = ({ id, createdAt, ...values }: SettingsRow): SavedSettings => ({
  id,
  createdAt,
  ...settingsInputSchema.parse(values),
});

/**
 * The rules for a new booking. Save the `id` with the booking, and read the rules back with
 * `getSettingsById` later. The owner's next change makes a new row, so it never touches a booking
 * that already exists.
 */
export const getSettings = async (tx: Transaction): Promise<SavedSettings> =>
  toSaved(await tx.settings.findFirstOrThrow({ orderBy: { id: 'desc' } }));

/** The rules a booking was made with. */
export const getSettingsById = async (tx: Transaction, id: number): Promise<SavedSettings> =>
  toSaved(await tx.settings.findUniqueOrThrow({ where: { id } }));

const describeRules = (rules: RefundRule[]) =>
  rules.map(({ days, percent }) => `${days} days before: ${percent}%`).join(', ') || null;

/** `basedOn` is the id of the settings the owner was looking at. */
export async function saveSettings(
  db: Database,
  { id: basedOn, ...input }: SettingsChange,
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
    if (before.id !== basedOn) {
      throw new AppError(
        'CONFLICT',
        'The settings were changed after you opened this page. Reload it to see them.',
      );
    }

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
