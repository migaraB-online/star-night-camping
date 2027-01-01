import { describe, expect, it } from 'vitest';
import type { BookableRequest } from './bookable.js';
import { addToCart, type CartEntry, parseCart } from './cart.js';

const day = { start: '2099-02-10T03:00:00.000Z', end: '2099-02-11T14:00:00.000Z' };
const nextDay = { start: '2099-02-12T03:00:00.000Z', end: '2099-02-13T14:00:00.000Z' };
const rent = (qty = 1, dates = day): CartEntry => ({
  name: 'Tent',
  item: { type: 'EQUIPMENT_RENTAL', id: 'tent', qty, ...dates },
});
const buy = (qty = 1, id = 'tent'): CartEntry => ({
  name: 'Tent',
  item: { type: 'EQUIPMENT_SALE', id, qty },
});
const quantities = (cart: CartEntry[] | null) => cart?.map(({ item }) => item.qty);

describe('addToCart', () => {
  it('adds to the quantity of the same thing on the same dates', () => {
    expect(quantities(addToCart([rent(2), buy()], rent(3)))).toEqual([5, 1]);
    expect(quantities(addToCart([buy(2)], buy()))).toEqual([3]);
  });

  it('keeps other dates, and renting and buying, apart', () => {
    expect(quantities(addToCart([rent(2)], rent(1, nextDay)))).toEqual([2, 1]);
    expect(quantities(addToCart([rent(2)], buy()))).toEqual([2, 1]);
  });

  it('stays inside the limits', () => {
    expect(quantities(addToCart([rent(998)], rent(5)))).toEqual([999]);
    const full = Array.from({ length: 30 }, (_, index) => buy(1, String(index)));
    expect(addToCart(full, rent())).toBeNull();
    expect(addToCart(full, buy(1, '3'))).toHaveLength(30);
  });
});

describe('parseCart', () => {
  it('reads what was saved, and drops a price', () => {
    const cart = [rent(2), buy()];
    expect(parseCart(JSON.stringify(cart))).toEqual(cart);
    const item = { ...buy().item, unitPrice: 1 } as BookableRequest;
    expect(parseCart(JSON.stringify([{ name: 'Tent', item, total: 1 }]))).toEqual([buy()]);
  });

  it('gives an empty cart for anything else', () => {
    for (const text of [null, '', 'x', '{}', '[1]', JSON.stringify([rent(0)])]) {
      expect(parseCart(text)).toEqual([]);
    }
  });
});
