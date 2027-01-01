'use client';

import { type BookableRequest, cartItemKey } from '@star-night/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { addEntry } from './use-cart';

interface AddToCartProps {
  /** What to book. Null as long as something is missing, such as the dates. */
  item: BookableRequest | null;
  name: string;
}

/** The button for the pages of gear, safaris, packages and extras. */
export function AddToCart({ item, name }: AddToCartProps) {
  const [result, setResult] = useState<{ key: string; added: boolean }>();
  // The message goes away when other dates are chosen.
  const shown = item && result?.key === cartItemKey(item) ? result : undefined;

  const add = () => {
    if (item) setResult({ key: cartItemKey(item), added: addEntry({ name, item }) });
  };

  return (
    <div className="grid justify-items-start gap-2">
      <Button size="lg" disabled={!item} onClick={add}>
        Add to cart
      </Button>
      <p role="status" className="text-sm">
        {shown?.added && (
          <>
            Added.{' '}
            <Link href="/cart" className="font-medium underline underline-offset-4">
              Open your cart
            </Link>
          </>
        )}
      </p>
      {shown && !shown.added && (
        <FieldError>Your cart is full. Please remove something first.</FieldError>
      )}
    </div>
  );
}
