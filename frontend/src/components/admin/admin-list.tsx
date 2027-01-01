'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent, ReactNode } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Pagination } from '@/components/layout/pagination';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface AdminListProps<T> {
  title: string;
  /** The address of this page, such as /admin/customers. */
  path: string;
  /** Other values to keep in the address, such as a chosen date. */
  params?: Record<string, string>;
  search: string;
  /** What people can search for, such as "Name, email or phone". */
  searchLabel: string;
  /** What `useQuery` returns for a paginated list. */
  result: {
    data?: { items: T[]; page: number; limit: number; total: number };
    error: Error | null;
    isPlaceholderData: boolean;
  };
  /** A button beside the title, such as one to add something. */
  action?: ReactNode;
  /** Shown when there is nothing at all yet. */
  empty: string;
  children: (items: T[]) => ReactNode;
}

/** An admin page with a search, a list and its pages. Used for customers, staff and the change history. */
export function AdminList<T>({
  title,
  path,
  params,
  search,
  searchLabel,
  result: { data, error, isPlaceholderData },
  action,
  empty,
  children,
}: AdminListProps<T>) {
  // The search and the page are in the address, so the back button works.
  const hrefFor = (search: string, page = 1) => {
    const query = new URLSearchParams(params);
    if (search) query.set('search', search);
    if (page > 1) query.set('page', String(page));
    return `${path}${query.size ? `?${query}` : ''}`;
  };

  return (
    <section className="wrap py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{title}</PageTitle>
        {action}
      </div>
      <SearchForm key={search} search={search} label={searchLabel} hrefFor={hrefFor} />
      <div className="mt-8 grid gap-6" aria-busy={isPlaceholderData}>
        {error ? (
          <FieldError>{error.message}</FieldError>
        ) : !data ? (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        ) : data.items.length ? (
          <>
            {children(data.items)}
            <Pagination {...data} hrefFor={(page) => hrefFor(search, page)} />
          </>
        ) : (
          <p role="status" className="text-muted-foreground">
            {data.total ? (
              <>
                This page is empty.{' '}
                <Link href={hrefFor(search)} className="underline underline-offset-4">
                  Go to the first page
                </Link>
              </>
            ) : search ? (
              `Nothing matches "${search}".`
            ) : (
              empty
            )}
          </p>
        )}
      </div>
    </section>
  );
}

interface SearchFormProps {
  search: string;
  label: string;
  hrefFor: (search: string) => string;
}

function SearchForm({ search, label, hrefFor }: SearchFormProps) {
  const router = useRouter();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = new FormData(event.currentTarget).get('search');
    router.push(hrefFor(String(typed).trim()));
  };
  return (
    <form role="search" onSubmit={submit} className="mt-8 flex max-w-lg flex-wrap gap-2">
      <Input
        type="search"
        name="search"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        defaultValue={search}
        className="w-auto flex-1"
      />
      <Button type="submit">Search</Button>
      {search && (
        <Button asChild variant="ghost">
          <Link href={hrefFor('')}>Show all</Link>
        </Button>
      )}
    </form>
  );
}
