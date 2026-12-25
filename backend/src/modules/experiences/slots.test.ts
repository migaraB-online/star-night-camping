import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { checkSlotAvailability, getSlotQuote } from './slots.service.js';

const clear = async () => {
  await db.safariSlot.deleteMany();
  await db.safariRoute.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const addSlot = (startsAt: string) =>
  db.safariSlot.create({
    data: {
      startsAt: new Date(startsAt),
      endsAt: new Date(Date.parse(startsAt) + 2 * 60 * 60 * 1000),
      seats: 12,
      price: 4000,
      route: { create: { name: 'Test route', details: 'Lagoon', pickupPoints: ['Beach'] } },
    },
  });

describe('getSlotQuote', () => {
  it('multiplies the slot price by the guests', async () => {
    const { id } = await addSlot('2099-01-01T03:00:00Z');
    expect((await getSlotQuote(db, id, 3)).total).toBe(12000);
  });

  it('refuses a slot in the past', async () => {
    const { id } = await addSlot('2020-01-01T03:00:00Z');
    await expect(getSlotQuote(db, id, 3)).rejects.toThrow('not available');
  });
});

describe('checkSlotAvailability', () => {
  const request = (id: string) => ({
    type: 'SAFARI_SLOT' as const,
    id,
    start: '2099-01-01T03:00:00.000Z',
    end: '2099-01-01T05:00:00.000Z',
    qty: 3,
  });

  it('shows the seats left', async () => {
    const { id } = await addSlot('2099-01-01T03:00:00Z');
    const result = await checkSlotAvailability(db, request(id), async () => 5);
    expect(result).toEqual({ available: true, remaining: 7 });
  });

  it('refuses a full slot', async () => {
    const { id } = await addSlot('2099-01-01T03:00:00Z');
    const result = await checkSlotAvailability(db, request(id), async () => 12);
    expect(result).toEqual({ available: false, remaining: 0 });
  });
});

describe('safari dates', () => {
  it('refuses dates that are not the slot’s own', async () => {
    const { id } = await addSlot('2099-01-01T03:00:00Z');
    const wrongDate = {
      type: 'SAFARI_SLOT' as const,
      id,
      start: '2099-02-01T03:00:00.000Z',
      end: '2099-02-01T05:00:00.000Z',
      qty: 3,
    };
    const result = await checkSlotAvailability(db, wrongDate, async () => 0);
    expect(result).toEqual({ available: false, remaining: 0 });
  });
});

describe('safari name', () => {
  it('returns the route’s name', async () => {
    const { id } = await addSlot('2099-01-01T03:00:00Z');
    expect((await getSlotQuote(db, id, 3)).name).toBe('Test route');
  });
});
