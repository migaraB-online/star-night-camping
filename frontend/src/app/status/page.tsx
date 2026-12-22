import type { Metadata } from 'next';
import { SystemStatus } from './system-status';

export const metadata: Metadata = { title: 'System status', robots: { index: false } };

/** Shows the team whether the website, API and database are connected. */
export default function StatusPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-2xl font-semibold">System status</h1>
      <SystemStatus />
    </main>
  );
}
