import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  /** The address of another page of the same list. */
  hrefFor: (page: number) => string;
}

/** "21 to 40 of 63", with links to the previous and next page. */
export function Pagination({ page, limit, total, hrefFor }: PaginationProps) {
  const last = Math.max(1, Math.ceil(total / limit));
  const link = (label: string, target: number) =>
    target >= 1 && target <= last ? (
      <Button asChild variant="outline">
        <Link href={hrefFor(target)}>{label}</Link>
      </Button>
    ) : (
      <Button variant="outline" disabled>
        {label}
      </Button>
    );

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-4">
      <p role="status" className="text-sm text-muted-foreground">
        {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total}
      </p>
      {last > 1 && (
        <div className="flex gap-2">
          {link('Previous', page - 1)}
          {link('Next', page + 1)}
        </div>
      )}
    </nav>
  );
}
