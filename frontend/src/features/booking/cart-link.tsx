'use client';

import { ShoppingCartIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useCart } from './use-cart';

/** The cart in the header, with the number of items in it. */
export function CartLink() {
  const count = useCart()?.length ?? 0;
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href="/cart">
        <ShoppingCartIcon className="size-5" />
        <span className="sr-only">{count ? `Cart, items: ${count}` : 'Cart'}</span>
        {count > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs text-primary-foreground"
          >
            {count}
          </span>
        )}
      </Link>
    </Button>
  );
}
