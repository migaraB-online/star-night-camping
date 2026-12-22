import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">We could not find that page</h1>
      <Button asChild>
        <Link href="/">Go to the homepage</Link>
      </Button>
    </main>
  );
}
