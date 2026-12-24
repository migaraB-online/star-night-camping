import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { getSettings } from '../platform/settings/settings.service.js';
import { changeBookingStatus } from './booking-status.service.js';

const clear = async () => {
  await db.payment.deleteMany();
  await db.bookingEvent.deleteMany();
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const start = new Date('2027-02-10T03:00:00Z');
const end = new Date('2027-02-11T14:00:00Z');
const tent = {
  type: 'EQUIPMENT_RENTAL',
  refId: randomUUID(),
  nameAtBooking: 'Tent',
  start,
  end,
  qty: 1,
  unitPrice: 1500,
  total: 1500,
} as const;

const addBooking = async (values: object = {}) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Nimal Perera',
      customerEmail: 'nimal@example.com',
      paymentMethod: 'BANK_TRANSFER',
      holdExpiresAt: start,
      total: 1500,
      deposit: 150,
      settingsId: (await getSettings(db)).id,
      lines: { create: tent },
      ...values,
    },
    include: { lines: true },
  });
const addCashBooking = () => addBooking({ paymentMethod: 'CASH', holdExpiresAt: null });

describe('booking tables', () => {
  it('saves a booking with its lines', async () => {
    expect(await addBooking()).toMatchObject({ status: 'PENDING', userId: null, lines: [tent] });
  });

  it('saves a sale without dates', async () => {
    const sale = { ...tent, type: 'EQUIPMENT_SALE', start: null, end: null };
    expect((await addBooking({ lines: { create: sale } })).lines).toMatchObject([sale]);
  });

  it.each([
    ['a negative total', { total: -1 }],
    ['a negative deposit', { deposit: -1 }],
    ['a bank transfer without an end time', { holdExpiresAt: null }],
    ['cash with an end time', { paymentMethod: 'CASH' }],
    ['a line without a quantity', { lines: { create: { ...tent, qty: 0 } } }],
    ['a negative price', { lines: { create: { ...tent, unitPrice: -1 } } }],
    ['a line that ends before it starts', { lines: { create: { ...tent, end: start } } }],
    ['a rental without dates', { lines: { create: { ...tent, start: null, end: null } } }],
    ['a rental without an end', { lines: { create: { ...tent, end: null } } }],
    ['a sale with dates', { lines: { create: { ...tent, type: 'EQUIPMENT_SALE' } } }],
  ])('refuses %s', async (_name, values) => {
    await expect(addBooking(values)).rejects.toThrow(/Booking(Line)?_/);
    expect(await db.booking.count()).toBe(0);
  });

  it('makes one booking for each checkout', async () => {
    const { checkoutKey } = await addBooking();
    await expect(addBooking({ checkoutKey })).rejects.toThrow(/checkoutKey/);
  });
});

describe('payments', () => {
  const addPayment = async (values: object) =>
    db.payment.create({
      data: {
        bookingId: (await addBooking()).id,
        method: 'BANK_TRANSFER',
        amount: 1650,
        slipFileId: randomUUID(),
        ...values,
      },
    });
  const reviewed = { status: 'APPROVED', reviewedAt: new Date() };

  it('lets a slip wait, and saves cash as approved', async () => {
    expect(await addPayment({})).toMatchObject({ status: 'WAITING', reviewedAt: null });
    await addPayment({ method: 'CASH', slipFileId: null, ...reviewed });
  });

  it.each([
    ['an amount of nothing', { amount: 0 }],
    ['a bank transfer without a slip', { slipFileId: null }],
    ['cash with a slip', { method: 'CASH', ...reviewed }],
    ['cash that waits', { method: 'CASH', slipFileId: null }],
    ['an approved slip without a time', { status: 'APPROVED' }],
    ['a waiting slip that was reviewed', { reviewedAt: new Date() }],
  ])('refuses %s', async (_name, values) => {
    await expect(addPayment(values)).rejects.toThrow(/Payment_/);
  });
});

describe('changeBookingStatus', () => {
  const change = (bookingId: string, to: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED') =>
    db.$transaction((tx) =>
      changeBookingStatus(tx, { bookingId, to, userId: null, reason: 'Test' }),
    );
  const history = (bookingId: string) => db.bookingEvent.findMany({ where: { bookingId } });

  it('changes the status and writes the history', async () => {
    const { id } = await addCashBooking();
    expect((await change(id, 'CONFIRMED')).status).toBe('CONFIRMED');
    expect(await history(id)).toMatchObject([
      { fromStatus: 'PENDING', toStatus: 'CONFIRMED', reason: 'Test' },
    ]);
  });

  it('refuses a change that is not allowed, and saves nothing', async () => {
    const { id } = await addBooking();
    await expect(change(id, 'CONFIRMED')).rejects.toMatchObject({ code: 'CONFLICT' });
    expect((await db.booking.findUniqueOrThrow({ where: { id } })).status).toBe('PENDING');
    expect(await history(id)).toEqual([]);
  });

  it('refuses a booking that does not exist', async () => {
    await expect(change(randomUUID(), 'CANCELLED')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('counts only the first when two people do the same at the same moment', async () => {
    for (let round = 0; round < 5; round++) {
      const { id } = await addCashBooking();
      const results = await Promise.allSettled([change(id, 'CONFIRMED'), change(id, 'CONFIRMED')]);
      const failed = results.filter(({ status }) => status === 'rejected');
      expect(failed).toMatchObject([{ reason: { code: 'CONFLICT' } }]);
      expect(await history(id)).toHaveLength(1);
    }
  });

  it('counts only the first when a slip is uploaded twice at the same moment', async () => {
    const { id: bookingId } = await addBooking();
    // Both save their payment before either changes the status, so they really meet.
    let saved = 0;
    let release = () => {};
    const bothSaved = new Promise<void>((resolve) => (release = resolve));
    const upload = () =>
      db.$transaction(async (tx) => {
        await tx.payment.create({
          data: { bookingId, method: 'BANK_TRANSFER', amount: 1650, slipFileId: randomUUID() },
        });
        if (++saved === 2) release();
        await bothSaved;
        await changeBookingStatus(tx, { bookingId, to: 'PAYMENT_UPLOADED', userId: null });
      });
    const results = await Promise.allSettled([upload(), upload()]);
    const failed = results.filter(({ status }) => status === 'rejected');
    expect(failed).toMatchObject([{ reason: { code: 'CONFLICT' } }]);
    expect(await db.payment.count({ where: { bookingId } })).toBe(1);
    expect(await history(bookingId)).toHaveLength(1);
  });
});
