'use client';

import {
  type GearStock,
  gearStockListSchema,
  type GearStockQuery,
  okSchema,
  type StockChange,
  stockChangeSchema,
} from '@star-night/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { z } from 'zod';
import { AdminList } from '@/components/admin/admin-list';
import { SimpleForm } from '@/components/form/simple-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { gearKey } from './use-gear';
import { useGearMutation } from './use-managed-gear';

const path = '/admin/stock';

const useGearStock = ({ date, search, page, limit }: GearStockQuery) =>
  useQuery({
    queryKey: [gearKey, 'stock', date, search, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ date, search, page: String(page), limit: String(limit) });
      return api(`${path}?${query}`, gearStockListSchema);
    },
    placeholderData: keepPreviousData,
    // Always look again, because customers book all the time.
    staleTime: 0,
  });

export function GearStockPage({ query, today }: { query: GearStockQuery; today: string }) {
  const { date, search } = query;
  return (
    <AdminList
      title="Gear stock"
      path={path}
      params={{ date }}
      search={search}
      searchLabel="Name or category"
      result={useGearStock(query)}
      action={<DayPicker key={date} date={date} search={search} today={today} />}
      empty="No gear was added yet."
    >
      {(items) => <StockTable items={items} />}
    </AdminList>
  );
}

interface DayPickerProps {
  date: string;
  search: string;
  today: string;
}

function DayPicker({ date, search, today }: DayPickerProps) {
  const router = useRouter();
  const id = useId();
  // The day is in the address, so the back button works.
  const show = (next: string) => {
    // While someone types a year, the field has dates such as 0002-01-31.
    if (next < today) return;
    router.push(`${path}?${new URLSearchParams({ date: next, ...(search && { search }) })}`);
  };
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Day</Label>
      <Input
        id={id}
        type="date"
        min={today}
        defaultValue={date}
        onChange={({ target }) => show(target.value)}
        className="w-auto"
      />
    </div>
  );
}

function StockTable({ items }: { items: GearStock[] }) {
  return (
    <>
      <p className="max-w-prose text-muted-foreground">
        Booked is the busiest moment of the day. It also counts gear that is late, and gear that is
        sold but not picked up yet.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Gear</TableHead>
            <TableHead className="hidden text-right md:table-cell">Total</TableHead>
            <TableHead className="hidden text-right md:table-cell">Booked</TableHead>
            <TableHead className="hidden text-right md:table-cell">Damaged</TableHead>
            <TableHead className="text-right">Available</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="py-3 whitespace-normal">
                <p className="font-semibold wrap-anywhere">{item.name}</p>
                <p className="wrap-anywhere text-muted-foreground">{item.category.name}</p>
                <p className="mt-1 md:hidden">
                  Total {item.stockQty}, booked {item.bookedQty}, damaged {item.damagedQty}
                </p>
                {item.availableQty < 0 && (
                  <Badge variant="destructive" className="mt-1">
                    {-item.availableQty} too few
                  </Badge>
                )}
              </TableCell>
              <TableCell className="hidden text-right md:table-cell">{item.stockQty}</TableCell>
              <TableCell className="hidden text-right md:table-cell">{item.bookedQty}</TableCell>
              <TableCell className="hidden text-right md:table-cell">{item.damagedQty}</TableCell>
              <TableCell className="text-right font-semibold">
                {Math.max(item.availableQty, 0)}
              </TableCell>
              <TableCell className="text-right">
                <ChangeTotal item={item} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/** A field gives text, and an empty one is not 0. */
const typedStockSchema = z.object({
  stockQty: z.preprocess(
    (typed) => (typeof typed === 'string' && typed.trim() ? Number(typed) : undefined),
    stockChangeSchema.shape.stockQty,
  ),
});

function ChangeTotal({ item: { id, name, stockQty } }: { item: GearStock }) {
  const [open, setOpen] = useState(false);
  const save = useGearMutation((body: StockChange) =>
    api(`${path}/${id}`, okSchema, { method: 'PUT', body }),
  );
  const change = (next: boolean) => {
    save.reset();
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Change<span className="sr-only"> the total of {name}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug wrap-anywhere">Total stock: {name}</DialogTitle>
          <DialogDescription>
            How many you own, with the damaged ones. It cannot go below what is already booked.
          </DialogDescription>
        </DialogHeader>
        <SimpleForm
          schema={typedStockSchema}
          fields={[
            {
              name: 'stockQty',
              label: 'Total',
              type: 'text',
              autoComplete: 'off',
              defaultValue: String(stockQty),
            },
          ]}
          submitLabel="Save"
          busy={save.isPending}
          error={save.error?.message}
          onSubmit={(values) => save.mutate(values, { onSuccess: () => setOpen(false) })}
        />
      </DialogContent>
    </Dialog>
  );
}
