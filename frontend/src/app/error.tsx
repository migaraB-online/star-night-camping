'use client';

import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-8 px-4 text-center">
      <PageTitle>Something went wrong</PageTitle>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
