import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { getSettings } from '../platform/settings/settings.service.js';
import { experiencesProvider } from './provider.js';

const clear = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
  await db.safariSlot.deleteMany();
  await db.safariRoute.deleteMany();
  await db.campingPackage.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

type Line = { type: 'SAFARI_SLOT' | 'PACKAGE'; refId: string; start: Date; end: Date; qty: number };

const book = async (line: Line) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Test',
      customerEmail: 'test@example.com',
      paymentMethod: 'CASH',
      total: 0,
      deposit: 0,
      settingsId: (await getSettings(db)).id,
      lines: { create: { ...line, nameAtBooking: 'Test', unitPrice: 0, total: 0 } },
    },
  });

describe('free seats with real bookings', () => {
  it('takes booked seats off a safari', async () => {
    const start = new Date('2099-01-01T03:00:00.000Z');
    const end = new Date('2099-01-01T05:00:00.000Z');
    const { id } = await db.safariSlot.create({
      data: {
        startsAt: start,
        endsAt: end,
        seats: 12,
        price: 4000,
        route: { create: { name: 'Test route', details: 'Lagoon', pickupPoints: ['Beach'] } },
      },
    });
    await book({ type: 'SAFARI_SLOT', refId: id, start, end, qty: 5 });

    const request = { type: 'SAFARI_SLOT' as const, id, qty: 3 };
    const dates = { start: start.toISOString(), end: end.toISOString() };
    const result = await experiencesProvider.checkAvailability(db, { ...request, ...dates });
    expect(result).toEqual({ available: true, remaining: 7 });
  });

  it('takes booked guests off a package date', async () => {
    const start = new Date('2098-12-31T18:30:00.000Z');
    const end = new Date('2099-01-01T18:30:00.000Z');
    const { id } = await db.campingPackage.create({
      data: { name: 'Test camp', location: 'Ella', included: ['Tent'], pricePerPerson: 7500 },
    });
    await book({ type: 'PACKAGE', refId: id, start, end, qty: 5 });

    const request = { type: 'PACKAGE' as const, id, qty: 4 };
    const dates = { start: start.toISOString(), end: end.toISOString() };
    const result = await experiencesProvider.checkAvailability(db, { ...request, ...dates });
    expect(result).toEqual({ available: false, remaining: 3 });
  });
});
