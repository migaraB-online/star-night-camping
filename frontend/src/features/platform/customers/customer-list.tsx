'use client';

import type { Customer, CustomerQuery } from '@star-night/shared';
import { AdminList } from '@/components/admin/admin-list';
import { Badge } from '@/components/ui/badge';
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

export function CustomerList({ query }: { query: CustomerQuery }) {
  return (
    <AdminList
      title="Customers"
      path="/admin/customers"
      search={query.search}
      searchLabel="Name, email or phone"
      result={useCustomers(query)}
      empty="Nobody has registered yet."
    >
      {(customers) => <CustomerTable customers={customers} />}
    </AdminList>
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
