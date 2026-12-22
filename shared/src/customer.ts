import { z } from 'zod';
import { paginatedSchema, paginationQuerySchema } from './api.js';
import { nameSchema } from './auth.js';
import { emailSchema } from './email.js';
import { phoneSchema } from './phone.js';

/** A customer as the owner sees them. */
export const customerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  emailVerified: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type Customer = z.infer<typeof customerSchema>;

/** Query string of the customer list: ?search=&page=&limit= */
export const customerQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).default(''),
});
export type CustomerQuery = z.infer<typeof customerQuerySchema>;

export const customerListSchema = paginatedSchema(customerSchema);
export type CustomerList = z.infer<typeof customerListSchema>;

/** An empty phone field removes the number. */
export const customerDetailsSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: z
    .string()
    .nullable()
    .transform((value) => value?.trim() || null)
    .pipe(phoneSchema.nullable()),
});
export type CustomerDetails = z.infer<typeof customerDetailsSchema>;

export const customerStatusSchema = z.object({ isActive: z.boolean() });
