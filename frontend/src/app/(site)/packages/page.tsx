import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata: Metadata = { title: 'Camping packages' };

export default function PackagesPage() {
  return (
    <PagePlaceholder title="Camping packages" text="Camping packages will be listed here soon." />
  );
}
