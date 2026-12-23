import { auditQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { AuditLog } from '@/features/platform/audit/audit-log';

export const metadata: Metadata = { title: 'Change history' };

export default async function AuditLogPage({ searchParams }: PageProps<'/admin/audit-log'>) {
  const { search, page } = await searchParams;
  const query = auditQuerySchema.safeParse({ search, page });
  return (
    <RequireUser roles={['OWNER']}>
      <AuditLog query={query.data ?? auditQuerySchema.parse({})} />
    </RequireUser>
  );
}
