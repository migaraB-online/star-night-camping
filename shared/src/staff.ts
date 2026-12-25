import { z } from 'zod';
import { paginatedSchema, paginationQuerySchema } from './api.js';
import { nameSchema } from './auth.js';
import { emailSchema } from './email.js';
import { roleSchema } from './permissions.js';

export const teamRoleSchema = roleSchema.exclude(['CUSTOMER']);
export type TeamRole = z.infer<typeof teamRoleSchema>;

/** Someone who works here, as the owner sees them. */
export const staffMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: teamRoleSchema,
  /** They got a link, but did not choose a password yet. */
  invited: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;

/** Query string of the staff list: ?search=&page=&limit= */
export const staffQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).default(''),
});
export type StaffQuery = z.infer<typeof staffQuerySchema>;

export const staffListSchema = paginatedSchema(staffMemberSchema);
export type StaffList = z.infer<typeof staffListSchema>;

/** There is no role here on purpose. Someone new starts as staff. */
export const addStaffSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  /** The owner agreed that a customer with this email becomes staff. */
  confirmCustomer: z.boolean().optional(),
});
export type AddStaffInput = z.infer<typeof addStaffSchema>;

/** The error details when the email belongs to a customer and the owner did not agree yet. */
export const customerFoundSchema = z.object({
  reason: z.literal('IS_CUSTOMER'),
  customerName: z.string(),
});
export type CustomerFound = z.infer<typeof customerFoundSchema>;

/** `linkSent` is false when the person was added but the email failed. */
export const addedStaffSchema = z.object({ member: staffMemberSchema, linkSent: z.boolean() });
export type AddedStaff = z.infer<typeof addedStaffSchema>;

export const staffRoleSchema = z.object({ role: teamRoleSchema });
export const staffStatusSchema = z.object({ isActive: z.boolean() });
