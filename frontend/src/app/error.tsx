'use client';

import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { useText } from '@/lib/language';
import { layoutTexts } from '@/texts/layout';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useText(layoutTexts);
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-8 px-4 text-center">
      <PageTitle>{t('error')}</PageTitle>
      <Button onClick={reset}>{t('tryAgain')}</Button>
    </main>
  );
}
