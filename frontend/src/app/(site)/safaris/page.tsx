import type { Metadata } from 'next';
import { PageTitle } from '@/components/layout/page-title';
import { SafariList } from '@/features/experiences/safari-list';

export const metadata: Metadata = { title: 'Tuk tuk safaris' };

export default function SafarisPage() {
  return (
    <section className="wrap py-16">
      <PageTitle>Tuk tuk safaris</PageTitle>
      <div className="mt-8">
        <SafariList />
      </div>
    </section>
  );
}
