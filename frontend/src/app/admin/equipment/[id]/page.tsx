import type { Metadata } from 'next';
import { EditGear } from '@/features/equipment/gear-form';

export const metadata: Metadata = { title: 'Edit gear' };

export default async function EditGearPage({ params }: PageProps<'/admin/equipment/[id]'>) {
  const { id } = await params;
  return <EditGear key={id} id={id} />;
}
