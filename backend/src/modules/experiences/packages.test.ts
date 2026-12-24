import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { checkPackageAvailability, getPackageQuote } from './packages.service.js';

const clear = () => db.campingPackage.deleteMany();
beforeEach(async () => {
  await clear();
});
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const addPackage = (values: { archivedAt?: Date } = {}) =>
  db.campingPackage.create({
    data: {
      name: 'Test camp',
      location: 'Ella',
      included: ['Tent'],
      pricePerPerson: 7500,
      ...values,
    },
  });

describe('getPackageQuote', () => {
  it('uses the price saved in the table', async () => {
    const { id } = await addPackage();
    expect((await getPackageQuote(db, id, 3)).total).toBe(22500);
  });

  it('refuses an archived package', async () => {
    const { id } = await addPackage({ archivedAt: new Date() });
    await expect(getPackageQuote(db, id, 3)).rejects.toThrow('not available');
  });
});

describe('checkPackageAvailability', () => {
  const request = (id: string) => ({
    type: 'PACKAGE' as const,
    id,
    start: '2099-01-01T00:00:00.000Z',
    end: '2099-01-02T00:00:00.000Z',
    qty: 3,
  });

  it('shows the places left on that date', async () => {
    const { id } = await addPackage();
    const result = await checkPackageAvailability(db, request(id), async () => 5);
    expect(result).toEqual({ available: true, remaining: 3 });
  });

  it('refuses a full date', async () => {
    const { id } = await addPackage();
    const result = await checkPackageAvailability(db, request(id), async () => 8);
    expect(result).toEqual({ available: false, remaining: 0 });
  });
});
