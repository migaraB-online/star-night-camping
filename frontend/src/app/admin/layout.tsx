import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { AdminNav } from '@/components/layout/admin-nav';
import { SiteHeader } from '@/components/layout/site-header';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: { default: 'Admin', template: `%s | Admin | ${site.name}` },
  robots: { index: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>
        <RequireUser roles={['STAFF', 'OWNER']}>
          <AdminNav />
          {children}
        </RequireUser>
      </main>
    </>
  );
}
