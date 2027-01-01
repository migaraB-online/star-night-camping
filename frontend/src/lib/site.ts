import type { Permission } from '@star-night/shared';

export const site = {
  name: 'Star Night Camping',
  description: 'Camping gear rental, camping packages and tuk tuk safari bookings.',
};

export const mainNav = [
  { href: '/equipment', label: 'Camping gear' },
  { href: '/safaris', label: 'Tuk tuk safaris' },
  { href: '/packages', label: 'Packages' },
] as const;

/** Add your admin pages here. Each person only sees the links their role may open. */
export const adminNav: { href: string; label: string; permission: Permission }[] = [
  { href: '/admin', label: 'Dashboard', permission: 'report:view' },
  { href: '/admin/reports', label: 'Reports', permission: 'report:view' },
  { href: '/admin/equipment', label: 'Camping gear', permission: 'catalogue:write' },
  { href: '/admin/stock', label: 'Gear stock', permission: 'catalogue:write' },
  { href: '/admin/customers', label: 'Customers', permission: 'customer:manage' },
  { href: '/admin/staff', label: 'Staff', permission: 'staff:manage' },
  { href: '/admin/audit-log', label: 'Change history', permission: 'audit-log:view' },
  { href: '/admin/settings', label: 'Settings', permission: 'settings:manage' },
];
