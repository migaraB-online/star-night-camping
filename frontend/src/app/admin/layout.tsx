import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { AdminNav } from '@/components/layout/admin-nav';
import { SiteHeader } from '@/components/layout/site-header';
import { LanguageProvider } from '@/lib/language';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: { default: 'Admin', template: `%s | Admin | ${site.name}` },
  robots: { index: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      {/* The admin pages are only in English, also the parts they share with other pages. */}
      <main lang="en">
        <LanguageProvider value="en">
          <RequireUser roles={['STAFF', 'OWNER']}>
            <AdminNav />
            {children}
          </RequireUser>
        </LanguageProvider>
      </main>
    </>
  );
}
