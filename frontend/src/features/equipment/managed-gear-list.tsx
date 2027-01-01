'use client';

import { accessScope, type ManagedGear, type ManagedGearQuery } from '@star-night/shared';
import Link from 'next/link';
import { AdminList } from '@/components/admin/admin-list';
import { ConfirmButton } from '@/components/admin/confirm-button';
import { useCurrentUser } from '@/components/auth/require-user';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GearPhoto } from './gear-photo';
import { GearPrices } from './gear-prices';
import { useDeleteGear, useManagedGearList } from './use-managed-gear';

export function ManagedGearList({ query }: { query: ManagedGearQuery }) {
  return (
    <AdminList
      title="Camping gear"
      path="/admin/equipment"
      search={query.search}
      searchLabel="Name or category"
      result={useManagedGearList(query)}
      action={
        <Button asChild>
          <Link href="/admin/equipment/new">Add gear</Link>
        </Button>
      }
      empty="No gear was added yet."
    >
      {(items) => <GearTable items={items} />}
    </AdminList>
  );
}

function GearTable({ items }: { items: ManagedGear[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Gear</TableHead>
          <TableHead className="hidden md:table-cell">Prices</TableHead>
          <TableHead className="hidden md:table-cell">Total stock</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((gear) => (
          <TableRow key={gear.id}>
            <TableCell className="py-3 whitespace-normal">
              <div className="flex items-start gap-4">
                <div className="relative hidden aspect-4/3 w-20 shrink-0 overflow-hidden rounded-lg sm:block">
                  <GearPhoto url={gear.photos[0]?.url} alt="" />
                </div>
                <div>
                  <p className="font-semibold wrap-anywhere">{gear.name}</p>
                  <p className="wrap-anywhere text-muted-foreground">{gear.category.name}</p>
                  <div className="mt-1 md:hidden">
                    <GearPrices {...gear} />
                    <p className="text-muted-foreground">Total stock: {gear.stockQty}</p>
                  </div>
                </div>
              </div>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <GearPrices {...gear} />
            </TableCell>
            <TableCell className="hidden md:table-cell">{gear.stockQty}</TableCell>
            <TableCell>
              <Actions gear={gear} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Actions({ gear: { id, name } }: { gear: ManagedGear }) {
  const { role } = useCurrentUser();
  const remove = useDeleteGear(id);
  return (
    <div className="flex flex-col justify-end gap-2 sm:flex-row">
      <Button asChild variant="outline" size="sm">
        <Link href={`/admin/equipment/${id}`}>
          Edit<span className="sr-only"> {name}</span>
        </Link>
      </Button>
      {accessScope(role, 'catalogue:delete') !== 'none' && (
        <ConfirmButton
          label="Delete"
          name={name}
          description="Customers cannot see or book it any more. Bookings that already exist stay, with their name and price. You cannot undo this."
          destructive
          mutation={remove}
          value={undefined}
        />
      )}
    </div>
  );
}
