import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { listSafaris } from './safaris.service.js';

const clear = async () => {
  await db.safariSlot.deleteMany();
  await db.safariRoute.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const slot = (startsAt: string) => ({
  startsAt: new Date(startsAt),
  endsAt: new Date(Date.parse(startsAt) + 2 * 60 * 60 * 1000),
  seats: 12,
  price: 4000,
});

const addRoute = (...times: string[]) =>
  db.safariRoute.create({
    data: {
      name: 'Test route',
      details: 'Lagoon',
      pickupPoints: ['Beach'],
      slots: { create: times.map(slot) },
    },
  });

describe('listSafaris', () => {
  it('hides past times and sorts the rest', async () => {
    await addRoute('2099-01-02T03:00:00Z', '2020-01-01T03:00:00Z', '2099-01-01T03:00:00Z');

    const { routes } = await listSafaris(db, async () => 0);

    expect(routes[0]?.slots.map((s) => s.startsAt)).toEqual([
      '2099-01-01T03:00:00.000Z',
      '2099-01-02T03:00:00.000Z',
    ]);
  });

  it('shows the seats left', async () => {
    await addRoute('2099-01-01T03:00:00Z');

    const { routes } = await listSafaris(db, async () => 5);

    expect(routes[0]?.slots[0]?.seatsLeft).toBe(7);
  });

  it('keeps a full time with no seats left', async () => {
    await addRoute('2099-01-01T03:00:00Z');

    const { routes } = await listSafaris(db, async () => 12);

    expect(routes[0]?.slots[0]?.seatsLeft).toBe(0);
  });
});
