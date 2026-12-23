import { staffQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { StaffList } from '@/features/platform/staff/staff-list';

export const metadata: Metadata = { title: 'Staff' };

export default async function StaffPage({ searchParams }: PageProps<'/admin/staff'>) {
  const { search, page } = await searchParams;
  const query = staffQuerySchema.safeParse({ search, page });
  return (
    <RequireUser roles={['OWNER']}>
      <StaffList query={query.data ?? staffQuerySchema.parse({})} />
    </RequireUser>
  );
}
