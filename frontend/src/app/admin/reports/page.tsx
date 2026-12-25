import { reportQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { Reports } from '@/features/platform/reports/reports';
import { thisMonth } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Reports' };

export default async function ReportsPage({ searchParams }: PageProps<'/admin/reports'>) {
  const { year, month } = await searchParams;
  const query = reportQuerySchema.safeParse({ year, month });
  const now = thisMonth();
  return (
    <RequireUser roles={['OWNER']}>
      <Reports query={query.data ?? now} thisYear={now.year} />
    </RequireUser>
  );
}
