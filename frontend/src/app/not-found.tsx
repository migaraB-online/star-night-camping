import Link from 'next/link';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-8 px-4 text-center">
      <PageTitle>We could not find that page</PageTitle>
      <Button asChild>
        <Link href="/">Go to the homepage</Link>
      </Button>
    </main>
  );
}
