import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata: Metadata = { title: 'Tuk tuk safaris' };

export default function SafarisPage() {
  return (
    <PagePlaceholder
      title="Tuk tuk safaris"
      text="Safari routes and times will be listed here soon."
    />
  );
}
