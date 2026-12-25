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
    start: '2098-12-31T18:30:00.000Z',
    end: '2099-01-01T18:30:00.000Z',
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

describe('package dates', () => {
  const dayStart = '2098-12-31T18:30:00.000Z';
  const dayEnd = '2099-01-01T18:30:00.000Z';

  const check = async (start: string, end: string, reserved: number) => {
    const { id } = await addPackage();
    const request = { type: 'PACKAGE' as const, id, start, end, qty: 3 };
    return checkPackageAvailability(db, request, async () => reserved);
  };

  it('counts an earlier booking on the same day', async () => {
    expect(await check(dayStart, dayEnd, 6)).toEqual({ available: false, remaining: 2 });
  });

  it('refuses other hours on the same day', async () => {
    const result = await check('2099-01-01T02:00:00.000Z', '2099-01-01T10:00:00.000Z', 0);
    expect(result).toEqual({ available: false, remaining: 0 });
  });

  it('refuses a long period', async () => {
    const result = await check(dayStart, '2099-12-31T18:30:00.000Z', 0);
    expect(result).toEqual({ available: false, remaining: 0 });
  });
});

describe('package name', () => {
  it('returns the name from the table', async () => {
    const { id } = await addPackage();
    expect((await getPackageQuote(db, id, 3)).name).toBe('Test camp');
  });
});
