import type { Metadata } from 'next';
import { GearItem } from '@/features/equipment/gear-item';

export const metadata: Metadata = { title: 'Camping gear' };

export default async function GearPage({ params }: PageProps<'/equipment/[id]'>) {
  const { id } = await params;
  return <GearItem key={id} id={id} />;
}
