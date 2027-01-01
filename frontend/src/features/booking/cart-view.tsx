'use client';

import {
  type BookableType,
  type CartEntry,
  cartItemKey,
  type CheckedItem,
  formatMoney,
  MAX_CART_QTY,
} from '@star-night/shared';
import { MinusIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/format-date';
import { changeQty, removeEntry, useCart, useCheckedCart } from './use-cart';

const typeLabels: Record<BookableType, string> = {
  EQUIPMENT_RENTAL: 'Rent',
  EQUIPMENT_SALE: 'Buy',
  SAFARI_SLOT: 'Safari',
  PACKAGE: 'Package',
  EXTRA: 'Extra',
};

export function CartView() {
  const cart = useCart();
  return (
    <section className="wrap py-12">
      <PageTitle>Your cart</PageTitle>
      <div className="mt-8">
        {!cart ? (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        ) : cart.length ? (
          <Items cart={cart} />
        ) : (
          <EmptyCart />
        )}
      </div>
    </section>
  );
}

function EmptyCart() {
  return (
    <div className="grid gap-5">
      <p role="status" className="text-muted-foreground">
        Your cart is empty.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/equipment">Camping gear</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/safaris">Tuk tuk safaris</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/packages">Packages</Link>
        </Button>
      </div>
    </div>
  );
}

function Items({ cart }: { cart: CartEntry[] }) {
  const { data, error, isFetching, isPlaceholderData, refetch } = useCheckedCart(cart);
  const hasProblem = cart.some(({ item }) => data?.byKey.get(cartItemKey(item))?.problem);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12">
      <ul className="border-t">
        {cart.map((entry) => {
          const key = cartItemKey(entry.item);
          return <Item key={key} entry={entry} checked={data?.byKey.get(key)} />;
        })}
      </ul>
      <div className="grid content-start gap-3 lg:border-t lg:pt-6" aria-busy={isFetching}>
        {error ? (
          <>
            <FieldError>{error.message}</FieldError>
            <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
              Try again
            </Button>
          </>
        ) : (
          <>
            <p className="flex items-baseline justify-between gap-4 text-lg font-semibold">
              <span>Total</span>
              <span>{data && !isPlaceholderData ? formatMoney(data.total) : 'Checking'}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {hasProblem && 'Items with a problem are not counted. '}
              The deposit is not included.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Item({ entry: { name, item }, checked }: { entry: CartEntry; checked?: CheckedItem }) {
  const key = cartItemKey(item);
  const title = checked?.quote?.name ?? name;
  return (
    <li className="grid gap-4 border-b py-6 sm:grid-cols-[1fr_auto] sm:gap-x-8">
      <div className="grid content-start gap-1">
        <p className="text-sm text-muted-foreground">{typeLabels[item.type]}</p>
        <h2 className="text-lg font-semibold wrap-anywhere">{title}</h2>
        {item.type !== 'EQUIPMENT_SALE' && (
          <p className="text-sm text-muted-foreground">
            {formatDateTime(item.start)} to {formatDateTime(item.end)}
          </p>
        )}
        {checked?.problem && <FieldError className="mt-1">{checked.problem}</FieldError>}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 sm:grid sm:content-start sm:justify-items-end">
        <Quantity
          label={item.type === 'SAFARI_SLOT' || item.type === 'PACKAGE' ? 'Guests' : 'Quantity'}
          name={title}
          qty={item.qty}
          onChange={(qty) => changeQty(key, qty)}
        />
        <p className="font-semibold">{checked?.quote && formatMoney(checked.quote.total)}</p>
        <Button
          variant="link"
          className="h-auto p-0 text-sm underline"
          aria-label={`Remove ${title}`}
          onClick={() => removeEntry(key)}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

interface QuantityProps {
  label: string;
  name: string;
  qty: number;
  onChange: (qty: number) => void;
}

function Quantity({ label, name, qty, onChange }: QuantityProps) {
  const id = useId();
  // What is typed, as long as it is not a number we can use, such as an empty field.
  const [draft, setDraft] = useState<string>();

  const type = (text: string) => {
    const next = Number(text);
    const valid = Number.isInteger(next) && next >= 1 && next <= MAX_CART_QTY;
    setDraft(valid ? undefined : text);
    if (valid) onChange(next);
  };

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
        <span className="sr-only"> for {name}</span>
      </label>
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label={`One less of ${name}`}
          disabled={qty <= 1}
          onClick={() => type(String(qty - 1))}
        >
          <MinusIcon />
        </Button>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          className="w-16 text-center"
          value={draft ?? qty}
          onChange={(event) => type(event.target.value)}
          onBlur={() => setDraft(undefined)}
        />
        <Button
          variant="outline"
          size="icon"
          aria-label={`One more of ${name}`}
          disabled={qty >= MAX_CART_QTY}
          onClick={() => type(String(qty + 1))}
        >
          <PlusIcon />
        </Button>
      </div>
    </div>
  );
}
