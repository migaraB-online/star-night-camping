import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata: Metadata = { title: 'Camping gear' };

export default function EquipmentPage() {
  return (
    <PagePlaceholder title="Camping gear" text="Gear to rent and buy will be listed here soon." />
  );
}
