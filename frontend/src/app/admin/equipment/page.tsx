import { managedGearQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { ManagedGearList } from '@/features/equipment/managed-gear-list';

export const metadata: Metadata = { title: 'Camping gear' };

export default async function ManageGearPage({ searchParams }: PageProps<'/admin/equipment'>) {
  const { search, page } = await searchParams;
  const query = managedGearQuerySchema.safeParse({ search, page });
  return <ManagedGearList query={query.data ?? managedGearQuerySchema.parse({})} />;
}
