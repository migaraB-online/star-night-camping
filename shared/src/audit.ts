import { z } from 'zod';
import { paginatedSchema, paginationQuerySchema } from './api.js';

/** Everything the audit log can record, in the words the owner reads. Add your own actions here. */
export const AUDIT_ACTIONS = {
  'account.make-owner': 'Made an owner',
  'customer.update': 'Changed customer details',
  'customer.disable': 'Disabled customer',
  'customer.enable': 'Enabled customer',
  'staff.add': 'Added to the team',
  'staff.role': 'Changed role',
  'staff.disable': 'Disabled staff',
  'staff.enable': 'Enabled staff',
  'settings.update': 'Changed settings',
  'gear.price': 'Changed gear price',
  'gear.delete': 'Deleted gear',
} as const;
export type AuditAction = keyof typeof AUDIT_ACTIONS;

/** Simple values only, so nobody saves a whole record with its password by accident. */
export const auditValuesSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);
export type AuditValues = z.infer<typeof auditValuesSchema>;

export const auditEntrySchema = z.object({
  id: z.string(),
  createdAt: z.iso.datetime(),
  /** Empty when a command on the server did it. */
  person: z.string().nullable(),
  /** Not checked against the list above, so old entries still open after an action is renamed. */
  action: z.string(),
  /** What was changed, such as a customer's name or a booking reference. */
  entityName: z.string(),
  before: auditValuesSchema,
  after: auditValuesSchema,
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

/** Query string of the audit log: ?search=&page=&limit= */
export const auditQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).default(''),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

export const auditListSchema = paginatedSchema(auditEntrySchema);
export type AuditList = z.infer<typeof auditListSchema>;
