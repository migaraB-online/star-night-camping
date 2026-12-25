import { afterAll, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { createExperiencesProvider } from './provider.js';

const provider = createExperiencesProvider(async () => 0);

afterAll(async () => {
  await db.extraService.deleteMany();
  await db.$disconnect();
});

const request = (id: string) => ({
  type: 'EXTRA' as const,
  id,
  start: '2099-01-01T00:00:00.000Z',
  end: '2099-01-02T00:00:00.000Z',
  qty: 2,
});

describe('experiences provider', () => {
  it('sends a request to the right function', async () => {
    const { id } = await db.extraService.create({ data: { name: 'Campfire', price: 1500 } });
    expect((await provider.getQuote(db, request(id))).total).toBe(3000);
  });

  it('refuses an id that is not a UUID', async () => {
    await expect(provider.getQuote(db, request('abc'))).rejects.toThrow('not available');
    expect((await provider.checkAvailability(db, request('abc'))).available).toBe(false);
  });
});
