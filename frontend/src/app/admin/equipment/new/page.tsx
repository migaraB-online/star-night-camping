import type { Metadata } from 'next';
import { AddGear } from '@/features/equipment/gear-form';

export const metadata: Metadata = { title: 'Add gear' };

export default function AddGearPage() {
  return <AddGear />;
}
