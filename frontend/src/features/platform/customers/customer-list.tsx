'use client';

import type { Customer, CustomerQuery } from '@star-night/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Pagination } from '@/components/layout/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate } from '@/lib/format-date';
import { CustomerStatus } from './customer-status';
import { EditCustomer } from './edit-customer';
import { useCustomers } from './use-customers';

/** The search and the page are in the address, so the back button works. */
const hrefFor = (search: string, page = 1) => {
  const query = new URLSearchParams();
  if (search) query.set('search', search);
  if (page > 1) query.set('page', String(page));
  return `/admin/customers${query.size ? `?${query}` : ''}`;
};

export function CustomerList({ query }: { query: CustomerQuery }) {
  const { data, error, isPlaceholderData } = useCustomers(query);
  return (
    <section className="wrap py-12">
      <PageTitle>Customers</PageTitle>
      <CustomerSearch key={query.search} search={query.search} />
      <div className="mt-8 grid gap-6" aria-busy={isPlaceholderData}>
        {error ? (
          <FieldError>{error.message}</FieldError>
        ) : !data ? (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        ) : data.items.length ? (
          <>
            <CustomerTable customers={data.items} />
            <Pagination {...data} hrefFor={(page) => hrefFor(query.search, page)} />
          </>
        ) : (
          <p role="status" className="text-muted-foreground">
            {data.total ? (
              <>
                This page is empty.{' '}
                <Link href={hrefFor(query.search)} className="underline underline-offset-4">
                  Go to the first page
                </Link>
              </>
            ) : query.search ? (
              `No customer matches "${query.search}".`
            ) : (
              'Nobody has registered yet.'
            )}
          </p>
        )}
      </div>
    </section>
  );
}

function CustomerSearch({ search }: { search: string }) {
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
        aria-label="Name, email or phone"
        placeholder="Name, email or phone"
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

function CustomerTable({ customers }: { customers: Customer[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Customer</TableHead>
          <TableHead className="hidden md:table-cell">Phone</TableHead>
          <TableHead className="hidden md:table-cell">Joined</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {customers.map((customer) => (
          <TableRow key={customer.id}>
            <TableCell className="py-3 whitespace-normal">
              <p className="font-semibold wrap-anywhere">{customer.name}</p>
              <p className="wrap-anywhere text-muted-foreground">{customer.email}</p>
              <p className="text-muted-foreground md:hidden">{customer.phone}</p>
              <p className="mt-1 flex flex-wrap gap-1 empty:hidden">
                {!customer.isActive && <Badge variant="destructive">Disabled</Badge>}
                {!customer.emailVerified && <Badge variant="outline">Email not confirmed</Badge>}
              </p>
            </TableCell>
            <TableCell className="hidden md:table-cell">{customer.phone ?? 'None'}</TableCell>
            <TableCell className="hidden md:table-cell">{formatDate(customer.createdAt)}</TableCell>
            <TableCell>
              <div className="flex flex-col justify-end gap-2 sm:flex-row">
                <EditCustomer customer={customer} />
                <CustomerStatus customer={customer} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
