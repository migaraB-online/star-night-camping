import type { Metadata } from 'next';
import { PageTitle } from '@/components/layout/page-title';
import { SystemStatus } from './system-status';

export const metadata: Metadata = { title: 'System status', robots: { index: false } };

/** Shows the team whether the website, API and database are connected. */
export default function StatusPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <PageTitle>System status</PageTitle>
      <div className="mt-8">
        <SystemStatus />
      </div>
    </main>
  );
}
