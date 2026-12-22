import { z } from 'zod';

export const roleSchema = z.enum(['CUSTOMER', 'STAFF', 'OWNER']);
export type Role = z.infer<typeof roleSchema>;

/** `own` means the user may only act on their own records. */
export type AccessScope = 'any' | 'own' | 'none';

const ownerOnly = { OWNER: 'any', STAFF: 'none', CUSTOMER: 'none' } as const;
const ownerAndStaff = { OWNER: 'any', STAFF: 'any', CUSTOMER: 'none' } as const;
const everyoneOwnForCustomer = { OWNER: 'any', STAFF: 'any', CUSTOMER: 'own' } as const;

/** The access matrix from the team plan. The API must enforce it, not only the UI. */
export const ACCESS_MATRIX = {
  'booking:view': everyoneOwnForCustomer,
  'booking:cancel': everyoneOwnForCustomer,
  'payment:review': ownerAndStaff,
  'catalogue:write': ownerAndStaff,
  'catalogue:delete': ownerOnly,
  'return:manage': ownerAndStaff,
  'driver:assign': ownerAndStaff,
  'review:hide': ownerOnly,
  'customer:manage': ownerOnly,
  'report:view': ownerOnly,
  'settings:manage': ownerOnly,
  'bank-details:manage': ownerOnly,
  'promo-code:manage': ownerOnly,
  'staff:manage': ownerOnly,
  'audit-log:view': ownerOnly,
} as const satisfies Record<string, Record<Role, AccessScope>>;

export type Permission = keyof typeof ACCESS_MATRIX;

export const accessScope = (role: Role, permission: Permission): AccessScope =>
  ACCESS_MATRIX[permission][role];
