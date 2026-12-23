import { customerQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { CustomerList } from '@/features/platform/customers/customer-list';

export const metadata: Metadata = { title: 'Customers' };

export default async function CustomersPage({ searchParams }: PageProps<'/admin/customers'>) {
  const { search, page } = await searchParams;
  const query = customerQuerySchema.safeParse({ search, page });
  return (
    <RequireUser roles={['OWNER']}>
      <CustomerList query={query.data ?? customerQuerySchema.parse({})} />
    </RequireUser>
  );
}
