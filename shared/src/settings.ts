import { z } from 'zod';

const wholeNumber = (min: number, max: number) =>
  z
    .number('Enter a number')
    .int('Use a whole number')
    .min(min, `Use ${min} or more`)
    .max(max, `Use ${max} or less`);

/** "Cancel at least 7 days before the start and get 50% back" is `{ days: 7, percent: 50 }`. */
export const refundRuleSchema = z.object({
  days: wholeNumber(0, 365),
  percent: wholeNumber(1, 100),
});
export type RefundRule = z.infer<typeof refundRuleSchema>;

/** Saved with the most days first. No rules means that nothing is given back. */
const refundRulesSchema = z
  .array(refundRuleSchema)
  .max(10, 'Use at most 10 rules')
  .superRefine((rules, context) => {
    rules.forEach(({ days, percent }, index) => {
      if (rules.findIndex((rule) => rule.days === days) < index) {
        context.addIssue({
          code: 'custom',
          path: [index, 'days'],
          message: 'There is already a rule for these days',
        });
      }
      if (rules.some((rule) => rule.days > days && rule.percent < percent)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'percent'],
          message: 'Cancelling later cannot give more back',
        });
      }
    });
  })
  .transform((rules) => [...rules].sort((a, b) => b.days - a.days));

/** The business rules the owner can change. Percentages are whole numbers, so 30 means 30%. */
export const settingsInputSchema = z.object({
  /** How long a booking waits for a bank transfer */
  holdHours: wholeNumber(1, 720),
  /** The smallest part of the bill that must be paid by bank transfer */
  advancePercent: wholeNumber(1, 100),
  /** Added to a bill with rented gear, and given back later */
  depositPercent: wholeNumber(0, 100),
  refundRules: refundRulesSchema,
});
export type SettingsInput = z.infer<typeof settingsInputSchema>;

const settingsId = z.number().int().positive();

export const settingsSchema = settingsInputSchema.extend({
  /** Every change gets a higher one */
  id: settingsId,
  updatedAt: z.iso.datetime(),
});
export type Settings = z.infer<typeof settingsSchema>;

/** `id` is from the settings the owner was looking at, so an old page cannot undo a newer change. */
export const settingsChangeSchema = settingsInputSchema.extend({ id: settingsId });
export type SettingsChange = z.infer<typeof settingsChangeSchema>;

const DAY = 24 * 60 * 60_000;

/** How many percent a customer gets back for cancelling at `now`. */
export function refundPercent(rules: readonly RefundRule[], start: Date, now = new Date()): number {
  const daysLeft = (start.getTime() - now.getTime()) / DAY;
  const matching = rules.filter(({ days }) => daysLeft >= days);
  return Math.max(0, ...matching.map(({ percent }) => percent));
}
