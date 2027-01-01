import { gearQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { GearList } from '@/features/equipment/gear-list';

export const metadata: Metadata = { title: 'Camping gear' };

// Fills the last row with 2, 3 or 4 items beside each other
const limit = 24;

export default async function EquipmentPage({ searchParams }: PageProps<'/equipment'>) {
  const { category, offer, page } = await searchParams;
  const query = gearQuerySchema.safeParse({ category, offer, page, limit });
  return <GearList query={query.data ?? gearQuerySchema.parse({ limit })} />;
}
