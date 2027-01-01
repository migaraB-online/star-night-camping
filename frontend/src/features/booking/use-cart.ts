import {
  addToCart,
  type CartEntry,
  cartItemKey,
  checkedCartSchema,
  parseCart,
} from '@star-night/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

const storageKey = 'cart';
const listeners = new Set<() => void>();
let savedText: string | null | undefined;
let entries: CartEntry[] = [];
let blocked = false;

/** React needs the same array back as long as nothing changed. */
function read(): CartEntry[] {
  if (blocked) return entries;
  try {
    const text = localStorage.getItem(storageKey);
    if (text !== savedText) {
      savedText = text;
      entries = parseCart(text);
    }
  } catch {
    blocked = true;
  }
  return entries;
}

function save(next: CartEntry[]) {
  entries = next;
  savedText = JSON.stringify(next);
  try {
    localStorage.setItem(storageKey, savedText);
  } catch {
    // The browser blocks storage. The cart still works until the page is closed.
    blocked = true;
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the cart.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** The cart in this browser. Null until the page is ready, because the server cannot see it. */
export const useCart = () => useSyncExternalStore(subscribe, read, () => null);

/** Returns false when the cart is full. */
export function addEntry(entry: CartEntry): boolean {
  const next = addToCart(read(), entry);
  if (next) save(next);
  return next !== null;
}

export const removeEntry = (key: string) =>
  save(read().filter(({ item }) => cartItemKey(item) !== key));

export const changeQty = (key: string, qty: number) =>
  save(
    read().map((entry) =>
      cartItemKey(entry.item) === key ? { ...entry, item: { ...entry.item, qty } } : entry,
    ),
  );

/** Asks the API for the prices and what is left. */
export function useCheckedCart(cart: CartEntry[]) {
  const items = cart.map(({ item }) => item);
  return useQuery({
    queryKey: ['cart', items],
    queryFn: async () => {
      const checked = await api('/cart/check', checkedCartSchema, {
        method: 'POST',
        body: { items },
      });
      // By key, so the old answer still fits while a changed cart is checked.
      const byKey = new Map(
        items.map((item, index) => [cartItemKey(item), checked.items[index]] as const),
      );
      return { byKey, total: checked.total };
    },
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
    // Someone else can book it at any moment, so look again on every visit.
    staleTime: 0,
  });
}
