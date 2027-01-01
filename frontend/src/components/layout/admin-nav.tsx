'use client';

import { accessScope } from '@star-night/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCurrentUser } from '@/components/auth/require-user';
import { adminNav } from '@/lib/site';

export function AdminNav() {
  const { role } = useCurrentUser();
  const pathname = usePathname();
  const links = adminNav.filter(({ permission }) => accessScope(role, permission) !== 'none');
  if (!links.length) return null;
  // Every admin address starts with /admin, so the dashboard only matches exactly.
  const isCurrent = (href: string) =>
    href === '/admin' ? pathname === href : pathname.startsWith(href);

  return (
    <nav aria-label="Admin" className="border-b">
      <ul className="wrap flex gap-6 overflow-x-auto">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent(href) ? 'page' : undefined}
              className="block border-b-2 border-transparent py-3 whitespace-nowrap -outline-offset-3! hover:border-border aria-[current=page]:border-primary aria-[current=page]:font-semibold"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
