import { randomUUID } from 'node:crypto';
import type { BookableType, BookingStatus } from '@star-night/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { getSettings } from '../platform/settings/settings.service.js';
import { getReservedQuantity } from './reserved-quantity.service.js';

const clear = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const fromNow = (ms: number) => new Date(Date.now() + ms);

const id = randomUUID();
// Everyone wants the same tent from day 10 to day 12, unless a test says something else.
const start = fromNow(10 * DAY);
const end = fromNow(12 * DAY);

interface Values {
  status?: BookingStatus;
  /** Empty for cash */
  holdExpiresAt?: Date | null;
  type?: BookableType;
  refId?: string;
  start?: Date | null;
  end?: Date | null;
  qty?: number;
}

const book = async ({ status, holdExpiresAt = fromNow(HOUR), ...line }: Values = {}) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Nimal Perera',
      customerEmail: 'nimal@example.com',
      paymentMethod: holdExpiresAt ? 'BANK_TRANSFER' : 'CASH',
      status,
      holdExpiresAt,
      total: 1500,
      deposit: 150,
      settingsId: (await getSettings(db)).id,
      lines: {
        create: {
          type: 'EQUIPMENT_RENTAL',
          refId: id,
          nameAtBooking: 'Tent',
          start,
          end,
          qty: 1,
          unitPrice: 1500,
          total: 1500,
          ...line,
        },
      },
    },
  });

type DatedType = Exclude<BookableType, 'EQUIPMENT_SALE'>;
const reserved = (from = start, to = end, type: DatedType = 'EQUIPMENT_RENTAL') =>
  getReservedQuantity(db, { type, id, start: from.toISOString(), end: to.toISOString() });

describe('getReservedQuantity', () => {
  it('is 0 when nothing is booked', async () => {
    expect(await reserved()).toBe(0);
  });

  it('adds the quantities of bookings on the same dates', async () => {
    await book({ qty: 2 });
    await book({ qty: 3 });
    expect(await reserved()).toBe(5);
  });

  it.each<[string, number, Values]>([
    ['counts a hold that is still open', 1, { holdExpiresAt: fromNow(HOUR) }],
    ['skips a hold that ended, even before the job runs', 0, { holdExpiresAt: fromNow(-1000) }],
    ['counts cash, which has no end time', 1, { holdExpiresAt: null }],
    [
      'counts a slip that waits, even after the hold',
      1,
      { status: 'PAYMENT_UPLOADED', holdExpiresAt: fromNow(-HOUR) },
    ],
    [
      'counts a confirmed booking after the hold',
      1,
      { status: 'CONFIRMED', holdExpiresAt: fromNow(-HOUR) },
    ],
    ['skips a completed booking', 0, { status: 'COMPLETED' }],
    ['skips a cancelled booking', 0, { status: 'CANCELLED' }],
    ['skips an expired booking', 0, { status: 'EXPIRED' }],
    ['skips another item', 0, { refId: randomUUID() }],
    ['skips another type', 0, { type: 'PACKAGE' }],
  ])('%s', async (_name, expected, values) => {
    await book(values);
    expect(await reserved()).toBe(expected);
  });

  it.each<[string, number, number, number]>([
    ['the same dates', 10, 12, 1],
    ['dates inside the booking', 10.5, 11, 1],
    ['dates around the booking', 9, 13, 1],
    ['an overlap at the start', 9, 10.5, 1],
    ['an overlap at the end', 11.5, 13, 1],
    ['dates that end when it starts', 8, 10, 0],
    ['dates that start when it ends', 12, 14, 0],
    ['separate dates', 20, 22, 0],
  ])('checks %s', async (_name, from, to, expected) => {
    const base = start.getTime() - 10 * DAY;
    await book();
    expect(await reserved(new Date(base + from * DAY), new Date(base + to * DAY))).toBe(expected);
  });

  describe('after the end date', () => {
    const past = { start: fromNow(-3 * DAY), end: fromNow(-DAY) };

    it('counts confirmed gear until the booking is completed', async () => {
      const { id: bookingId } = await book({ ...past, status: 'CONFIRMED' });
      expect(await reserved()).toBe(1);
      await db.booking.update({ where: { id: bookingId }, data: { status: 'COMPLETED' } });
      expect(await reserved()).toBe(0);
    });

    it('skips gear that was never confirmed', async () => {
      await book({ ...past, holdExpiresAt: null });
      expect(await reserved()).toBe(0);
    });

    it('skips a safari, because nothing has to come back', async () => {
      await book({ ...past, type: 'SAFARI_SLOT', status: 'CONFIRMED' });
      expect(await reserved(start, end, 'SAFARI_SLOT')).toBe(0);
    });
  });

  describe('bookings on different days', () => {
    const now = Date.now();
    const at = (number: number) => new Date(now + number * DAY);
    const days = (from: number, to: number) => ({ start: at(from), end: at(to) });

    it('counts one item when the bookings follow each other', async () => {
      await book(days(10, 11));
      await book(days(11, 12));
      expect(await reserved(at(10), at(12))).toBe(1);
    });

    it('is 2 when 2 are out on each of 5 days', async () => {
      for (let number = 10; number < 15; number++)
        await book({ ...days(number, number + 1), qty: 2 });
      expect(await reserved(at(10), at(15))).toBe(2);
    });

    it('adds bookings that overlap for only a part', async () => {
      await book({ ...days(10, 13), qty: 2 });
      await book({ ...days(12, 15), qty: 3 });
      expect(await reserved(at(10), at(15))).toBe(5);
      // Only one of them is out on these days.
      expect(await reserved(at(10), at(12))).toBe(2);
      expect(await reserved(at(13), at(15))).toBe(3);
    });

    it('finds the busiest moment, wherever it is', async () => {
      await book({ ...days(10, 12), qty: 4 });
      await book({ ...days(12, 14), qty: 1 });
      await book({ ...days(13, 16), qty: 2 });
      expect(await reserved(at(9), at(17))).toBe(4);
      expect(await reserved(at(12), at(17))).toBe(3);
    });

    it('adds late gear to bookings that follow each other', async () => {
      await book({ ...days(-3, -1), qty: 4, status: 'CONFIRMED' });
      await book({ ...days(10, 11), qty: 2 });
      await book({ ...days(11, 12), qty: 1 });
      expect(await reserved(at(10), at(12))).toBe(6);
      expect(await reserved(at(11), at(12))).toBe(5);
      // It never came back, so it is still out later, even when the dates start before its end.
      expect(await reserved(at(-2), at(12))).toBe(6);
    });

    it.each(['SAFARI_SLOT', 'PACKAGE'] as const)('works the same for %s', async (type) => {
      await book({ ...days(10, 11), type, qty: 3 });
      await book({ ...days(10, 11), type, qty: 2 });
      await book({ ...days(11, 12), type, qty: 4 });
      expect(await reserved(at(10), at(11), type)).toBe(5);
      expect(await reserved(at(10), at(12), type)).toBe(5);
    });
  });

  it('counts every active sale, apart from the rentals', async () => {
    const sale = { type: 'EQUIPMENT_SALE', start: null, end: null } as const;
    await book({ ...sale, qty: 2 });
    await book({ ...sale, qty: 4, status: 'CONFIRMED' });
    await book({ ...sale, qty: 8, holdExpiresAt: fromNow(-1000) });
    await book({ ...sale, qty: 16, status: 'COMPLETED' });
    await book();
    expect(await getReservedQuantity(db, { type: 'EQUIPMENT_SALE', id })).toBe(6);
    expect(await reserved()).toBe(1);
  });

  it('sees a booking made earlier in the same transaction', async () => {
    const { id: bookingId } = await book({ status: 'CANCELLED' });
    await db.$transaction(async (tx) => {
      await tx.booking.update({ where: { id: bookingId }, data: { status: 'CONFIRMED' } });
      const request = { type: 'EQUIPMENT_RENTAL', id } as const;
      const dates = { start: start.toISOString(), end: end.toISOString() };
      expect(await getReservedQuantity(tx, { ...request, ...dates })).toBe(1);
      expect(await getReservedQuantity(db, { ...request, ...dates })).toBe(0);
    });
  });
});
