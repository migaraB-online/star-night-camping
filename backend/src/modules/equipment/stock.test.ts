import { randomUUID } from 'node:crypto';
import type { BookingStatus } from '@star-night/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { getSettings } from '../platform/settings/settings.service.js';
import { equipmentProvider } from './stock.service.js';

const { checkAvailability, getQuote } = equipmentProvider;

const clear = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
  await db.equipmentItem.deleteMany();
  await db.category.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

/** 5 tents, 1 of them damaged */
const addTent = (values: object = {}) =>
  db.equipmentItem.create({
    data: {
      name: 'Tent',
      description: 'For two people',
      condition: 'Good',
      rentPricePerDay: 1500,
      salePrice: 18000,
      stockQty: 5,
      damagedQty: 1,
      category: { connectOrCreate: { where: { name: 'Tents' }, create: { name: 'Tents' } } },
      ...values,
    },
  });

// Sri Lanka time: morning is 8:00, night is 20:00
const date = (day: number) => `2099-01-${String(day).padStart(2, '0')}`;
const morning = (day: number) => `${date(day)}T02:30:00.000Z`;
const night = (day: number) => `${date(day)}T14:30:00.000Z`;

const rent = (id: string, start: string, end: string, qty = 1) => ({
  type: 'EQUIPMENT_RENTAL' as const,
  id,
  start,
  end,
  qty,
});
const buy = (id: string, qty = 1) => ({ type: 'EQUIPMENT_SALE' as const, id, qty });

const book = async (
  { id: refId, ...line }: ReturnType<typeof rent> | ReturnType<typeof buy>,
  status: BookingStatus = 'CONFIRMED',
) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Test',
      customerEmail: 'test@example.com',
      paymentMethod: 'CASH',
      status,
      total: 0,
      deposit: 0,
      settingsId: (await getSettings(db)).id,
      lines: { create: { ...line, refId, nameAtBooking: 'Tent', unitPrice: 0, total: 0 } },
    },
  });

describe('gear stock', () => {
  it('leaves out damaged gear', async () => {
    const { id } = await addTent();
    const dates = [morning(10), night(12)] as const;
    expect(await checkAvailability(db, rent(id, ...dates, 4))).toEqual({
      available: true,
      remaining: 4,
    });
    expect(await checkAvailability(db, rent(id, ...dates, 5))).toEqual({
      available: false,
      remaining: 4,
    });
    expect((await checkAvailability(db, buy(id))).remaining).toBe(4);
  });

  // 3 of the 4 good tents are out from the morning of the 10th to the night of the 12th.
  it.each([
    ['the same dates', morning(10), night(12), 1],
    ['an overlap at the start', morning(9), night(10), 1],
    ['an overlap at the end', morning(12), night(13), 1],
    ['dates around the booking', morning(8), night(15), 1],
    ['the morning after it is due back', morning(13), night(14), 4],
    ['dates that start when it ends', night(12), night(14), 4],
    ['dates that end when it starts', morning(9), morning(10), 4],
    ['separate dates', morning(20), night(21), 4],
  ])('checks %s', async (_name, start, end, remaining) => {
    const { id } = await addTent();
    await book(rent(id, morning(10), night(12), 3));
    expect((await checkAvailability(db, rent(id, start, end))).remaining).toBe(remaining);
  });

  it('takes sold gear off the rentals', async () => {
    const { id } = await addTent();
    await book(rent(id, morning(10), night(12), 1));
    await book(buy(id, 2));
    expect((await checkAvailability(db, rent(id, morning(10), night(12)))).remaining).toBe(1);
    expect((await checkAvailability(db, rent(id, morning(20), night(21)))).remaining).toBe(2);
  });

  it('does not sell gear that is booked for a later rental', async () => {
    const { id } = await addTent();
    await book(rent(id, morning(10), night(12), 3));
    await book(rent(id, morning(20), night(21), 2));
    expect(await checkAvailability(db, buy(id, 2))).toEqual({ available: false, remaining: 1 });
  });

  it('frees gear when the booking is cancelled', async () => {
    const { id } = await addTent();
    await book(rent(id, morning(10), night(12), 4), 'CANCELLED');
    expect((await checkAvailability(db, rent(id, morning(10), night(12)))).remaining).toBe(4);
  });

  it('never goes below 0', async () => {
    const { id } = await addTent({ stockQty: 2 });
    await book(rent(id, morning(10), night(12), 3));
    expect(await checkAvailability(db, rent(id, morning(10), night(12)))).toEqual({
      available: false,
      remaining: 0,
    });
  });

  it('refuses a rental that starts in the past', async () => {
    const { id } = await addTent();
    const request = rent(id, '2020-01-10T02:30:00.000Z', morning(10));
    expect(await checkAvailability(db, request)).toEqual({ available: false, remaining: 0 });
  });
});

describe('gear prices', () => {
  it('gives the name and price for renting', async () => {
    const { id } = await addTent();
    // 60 hours is 2 days
    expect(await getQuote(db, rent(id, morning(10), night(12), 3))).toEqual({
      name: 'Tent',
      unitPrice: 1500,
      total: 9000,
      currency: 'LKR',
    });
  });

  it('gives the name and price for buying', async () => {
    const { id } = await addTent();
    expect(await getQuote(db, buy(id, 2))).toEqual({
      name: 'Tent',
      unitPrice: 18000,
      total: 36000,
      currency: 'LKR',
    });
  });

  it('ignores a name and price from the browser', async () => {
    const { id } = await addTent();
    const request = { ...buy(id), name: 'Free tent', unitPrice: 0, total: 0 };
    expect(await getQuote(db, request)).toMatchObject({ name: 'Tent', total: 18000 });
  });
});

describe('gear that is not offered', () => {
  it.each([
    ['archived gear', { archivedAt: new Date() }, 'rent'],
    ['renting gear that is only for sale', { rentPricePerDay: null }, 'rent'],
    ['buying gear that is only for rent', { salePrice: null }, 'buy'],
  ])('refuses %s', async (_name, values, way) => {
    const { id } = await addTent(values);
    const request = way === 'buy' ? buy(id) : rent(id, morning(10), night(12));
    expect(await checkAvailability(db, request)).toEqual({ available: false, remaining: 0 });
    await expect(getQuote(db, request)).rejects.toThrow('not available');
  });

  it.each([randomUUID(), 'abc'])('refuses the unknown id %s', async (id) => {
    expect(await checkAvailability(db, buy(id))).toEqual({ available: false, remaining: 0 });
    await expect(getQuote(db, buy(id))).rejects.toThrow('not available');
  });

  it('refuses another type', async () => {
    const request = { ...rent(randomUUID(), morning(10), night(12)), type: 'PACKAGE' as const };
    await expect(checkAvailability(db, request)).rejects.toThrow('not camping gear');
    await expect(getQuote(db, request)).rejects.toThrow('not camping gear');
  });
});
