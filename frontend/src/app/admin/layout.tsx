import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { SiteHeader } from '@/components/layout/site-header';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>
        <RequireUser roles={['STAFF', 'OWNER']}>{children}</RequireUser>
      </main>
    </>
  );
}
