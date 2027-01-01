import { randomUUID } from 'node:crypto';
import { type CheckedCart, checkedCartSchema } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, origin } from '../../../test/app.js';
import { getSettings } from '../platform/settings/settings.service.js';

const app = buildApp();

const clearBookings = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
const clear = async () => {
  await clearBookings();
  await db.equipmentItem.deleteMany();
  await db.category.deleteMany();
  await db.safariSlot.deleteMany();
  await db.safariRoute.deleteMany();
  await db.campingPackage.deleteMany();
  await db.extraService.deleteMany();
};

// One rental day each: picked up in the morning, back the next night.
const first = { start: '2099-02-10T03:00:00.000Z', end: '2099-02-11T14:00:00.000Z' };
const second = { start: '2099-02-12T03:00:00.000Z', end: '2099-02-13T14:00:00.000Z' };
const both = { start: first.start, end: second.end };
const safariTime = { start: '2099-02-10T01:00:00.000Z', end: '2099-02-10T04:00:00.000Z' };
// A whole day in Sri Lanka
const packageDay = { start: '2099-02-09T18:30:00.000Z', end: '2099-02-10T18:30:00.000Z' };

let ids: Record<'tent' | 'slot' | 'package' | 'extra', string>;

beforeAll(async () => {
  await clear();
  const tent = await db.equipmentItem.create({
    data: {
      name: 'Tent',
      description: 'For two people',
      condition: 'Like new',
      rentPricePerDay: 1500,
      salePrice: 20_000,
      stockQty: 3,
      category: { create: { name: 'Tents' } },
    },
  });
  const slot = await db.safariSlot.create({
    data: {
      startsAt: safariTime.start,
      endsAt: safariTime.end,
      seats: 12,
      price: 4000,
      route: { create: { name: 'Lake route', details: 'Around the lake' } },
    },
  });
  const camp = await db.campingPackage.create({
    data: { name: 'Night by the lake', location: 'Lake', pricePerPerson: 9000, minGuests: 2 },
  });
  const extra = await db.extraService.create({ data: { name: 'Campfire', price: 1000 } });
  ids = { tent: tent.id, slot: slot.id, package: camp.id, extra: extra.id };
});
beforeEach(clearBookings);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const rent = (qty = 1, dates = first) => ({
  type: 'EQUIPMENT_RENTAL',
  id: ids.tent,
  qty,
  ...dates,
});
const buy = (qty = 1) => ({ type: 'EQUIPMENT_SALE', id: ids.tent, qty });
const safari = (qty = 2) => ({ type: 'SAFARI_SLOT', id: ids.slot, qty, ...safariTime });
const camping = (qty = 2) => ({ type: 'PACKAGE', id: ids.package, qty, ...packageDay });
const extra = (qty = 1) => ({ type: 'EXTRA', id: ids.extra, qty, ...safariTime });

const send = (items: object[]) =>
  request(app).post('/api/v1/cart/check').set('Origin', origin).send({ items });
const check = async (...items: object[]): Promise<CheckedCart> =>
  checkedCartSchema.parse((await send(items).expect(200)).body);
const problems = async (...items: object[]) =>
  (await check(...items)).items.map(({ problem }) => problem);

describe('POST /cart/check', () => {
  it('gives the price and what is left for gear, a safari, a package and an extra together', async () => {
    const cart = await check(rent(2), safari(), camping(), extra(3), buy());
    expect(cart.items.map(({ problem, quote }) => [problem, quote?.name, quote?.total])).toEqual([
      [null, 'Tent', 3000],
      [null, 'Lake route', 8000],
      [null, 'Night by the lake', 18_000],
      [null, 'Campfire', 3000],
      [null, 'Tent', 20_000],
    ]);
    expect(cart.items[0]?.remaining).toBe(3);
    expect(cart.total).toBe(52_000);
  });

  it('ignores a price from the browser', async () => {
    const cart = await check({ ...rent(), unitPrice: 1, total: 1, quote: { total: 1 } });
    expect(cart.total).toBe(1500);
  });

  it('warns when someone else booked it, and leaves it out of the total', async () => {
    await db.booking.create({
      data: {
        reference: randomUUID(),
        checkoutKey: randomUUID(),
        customerName: 'Nimal Perera',
        customerEmail: 'nimal@example.com',
        paymentMethod: 'CASH',
        total: 3000,
        deposit: 300,
        settingsId: (await getSettings(db)).id,
        lines: {
          create: {
            type: 'EQUIPMENT_RENTAL',
            refId: ids.tent,
            nameAtBooking: 'Tent',
            ...first,
            qty: 2,
            unitPrice: 1500,
            total: 3000,
          },
        },
      },
    });
    const cart = await check(rent(2), safari());
    expect(cart.items[0]).toMatchObject({ problem: 'Only 1 left', remaining: 1 });
    expect(cart.items[0]?.quote?.name).toBe('Tent');
    expect(cart.total).toBe(8000);
    expect(await problems(rent(1))).toEqual([null]);
    expect(await problems(rent(2, second))).toEqual([null]);
  });

  it('warns when the same gear is in the cart too often', async () => {
    const warning = 'Only 3 left, but your cart has 4';
    expect(await problems(rent(2), rent(2))).toEqual([warning, warning]);
    expect(await problems(rent(2), buy(2))).toEqual([warning, warning]);
    expect(await problems(camping(5), camping(5))).toEqual([
      'Only 8 left, but your cart has 10',
      'Only 8 left, but your cart has 10',
    ]);
  });

  it('lets the same gear be used twice on different days', async () => {
    expect(await problems(rent(3), rent(3, second))).toEqual([null, null]);
    expect(await problems(rent(2), rent(2, second), rent(1, both))).toEqual([null, null, null]);
  });

  it('warns about an extra without anything else', async () => {
    const warning = 'An extra is only sold together with another item';
    expect(await problems(extra())).toEqual([warning]);
    expect(await problems(extra(), rent())).toEqual([null, null]);
  });

  it('does not count an item that cannot be booked against the others', async () => {
    const rentOnly = await db.equipmentItem.create({
      data: {
        name: 'Big tent',
        description: 'Only for rent',
        condition: 'Good',
        rentPricePerDay: 2500,
        stockQty: 3,
        category: { connect: { name: 'Tents' } },
      },
    });
    const sale = { ...buy(2), id: rentOnly.id };
    const rental = { ...rent(2), id: rentOnly.id };
    expect(await problems(sale, rental)).toEqual(['This item is not available', null]);
    expect(await problems(rent(4), rent(1))).toEqual(['Only 3 left', null]);
  });

  it('needs another item that can be booked before it sells an extra', async () => {
    const warning = 'An extra is only sold together with another item';
    const gone = { ...rent(), id: randomUUID() };
    const cart = await check(extra(), gone, rent(4));
    expect(cart.items[0]?.problem).toBe(warning);
    expect(cart.total).toBe(0);
    expect(await problems(extra(), gone, rent())).toEqual([
      null,
      'This item is not available',
      null,
    ]);
  });

  it('explains what is wrong with one item, and still checks the others', async () => {
    const gone = { ...rent(), id: randomUUID() };
    const past = rent(1, { start: '2020-02-10T03:00:00.000Z', end: '2020-02-11T14:00:00.000Z' });
    const otherTime = { ...safari(), end: '2099-02-10T05:00:00.000Z' };
    const cart = await check(gone, { ...gone, id: 'abc' }, camping(1), past, otherTime, rent());
    expect(cart.items.map(({ problem }) => problem)).toEqual([
      'This item is not available',
      'This item is not available',
      'This package is for 2 to 8 guests',
      'This is not available on these dates any more',
      'This is not available on these dates any more',
      null,
    ]);
    expect(cart.items[0]?.quote).toBeNull();
    expect(cart.total).toBe(1500);
  });

  it('refuses wrong values', async () => {
    await send([]).expect(400);
    await send([rent(0)]).expect(400);
    await send([rent(1.5)]).expect(400);
    await send([rent(1000)]).expect(400);
    await send([{ ...rent(), end: first.start }]).expect(400);
    await send([{ type: 'EQUIPMENT_RENTAL', id: ids.tent, qty: 1 }]).expect(400);
    await send(Array.from({ length: 31 }, () => rent())).expect(400);
  });
});
