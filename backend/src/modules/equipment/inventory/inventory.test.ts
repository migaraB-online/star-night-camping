import { randomUUID } from 'node:crypto';
import {
  type BookingStatus,
  type GearStock,
  gearStockListSchema,
  type Role,
} from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { lockStock } from '../../contracts.js';
import { getSettings } from '../../platform/settings/settings.service.js';

const app = buildApp();
const url = '/api/v1/admin/stock';

const clear = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
  await db.equipmentItem.deleteMany();
  await db.category.deleteMany();
};

const register = async (role: Role) => {
  const browser = request.agent(app);
  const email = `${randomUUID()}@example.com`;
  const res = await browser
    .post('/api/v1/auth/register')
    .send({ name: role, email, password: 'Night-sky-42' })
    .expect(201);
  await db.user.update({ where: { id: res.body.user.id }, data: { role } });
  return browser;
};

let staff: request.Agent;
beforeAll(async () => {
  staff = await register('STAFF');
});
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

/** 5 tents, 1 of them damaged */
const addTent = async (values: object = {}) => {
  const { id } = await db.equipmentItem.create({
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
  return id;
};

const book = async (
  refId: string,
  qty: number,
  dates?: [start: string, end: string],
  status: BookingStatus = 'CONFIRMED',
) => {
  const line = dates
    ? { type: 'EQUIPMENT_RENTAL' as const, start: dates[0], end: dates[1] }
    : { type: 'EQUIPMENT_SALE' as const };
  await db.booking.create({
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
      lines: { create: { ...line, qty, refId, nameAtBooking: 'Tent', unitPrice: 0, total: 0 } },
    },
  });
};

const stock = async (date: string, query = {}): Promise<GearStock[]> => {
  const res = await staff
    .get(url)
    .query({ date, ...query })
    .expect(200);
  return gearStockListSchema.parse(res.body).items;
};
const setTotal = (id: string, stockQty: unknown) => staff.put(`${url}/${id}`).send({ stockQty });
const total = async (id: string) =>
  (await db.equipmentItem.findUniqueOrThrow({ where: { id } })).stockQty;

// From the morning of the 10th to the night of the 12th in Sri Lanka
const trip: [string, string] = ['2099-01-10T02:30:00.000Z', '2099-01-12T14:30:00.000Z'];

it('is only for staff and owners', async () => {
  const id = await addTent();
  const customer = await register('CUSTOMER');
  const calls = (browser: Pick<request.Agent, 'get' | 'put'>) => [
    browser.get(url).query({ date: '2099-01-10' }),
    browser.put(`${url}/${id}`).send({ stockQty: 9 }),
  ];
  for (const call of calls(request(app))) await call.expect(401);
  for (const call of calls(customer)) await call.expect(403);
  expect(await total(id)).toBe(5);
});

describe('stock on a day', () => {
  it('shows total, booked, damaged and available', async () => {
    const id = await addTent();
    await book(id, 2, trip);
    await book(id, 1);
    await book(id, 1, trip, 'CANCELLED');

    const numbers = { stockQty: 5, damagedQty: 1, bookedQty: 3, availableQty: 1 };
    expect(await stock('2099-01-10')).toMatchObject([{ name: 'Tent', ...numbers }]);
    expect(await stock('2099-01-12')).toMatchObject([numbers]);
    // Only the sold one is gone on other days.
    for (const day of ['2099-01-09', '2099-01-13']) {
      expect(await stock(day)).toMatchObject([{ bookedQty: 1, availableQty: 3 }]);
    }
  });

  it('starts the day at midnight in Sri Lanka', async () => {
    const id = await addTent();
    // 00:30 to 05:00 on the 10th in Sri Lanka, which is still the 9th in UTC
    await book(id, 1, ['2099-01-09T19:00:00.000Z', '2099-01-09T23:30:00.000Z']);
    expect(await stock('2099-01-09')).toMatchObject([{ bookedQty: 0 }]);
    expect(await stock('2099-01-10')).toMatchObject([{ bookedQty: 1 }]);
  });

  it('shows when more is booked than there is', async () => {
    const id = await addTent({ damagedQty: 4 });
    await book(id, 3, trip);
    expect(await stock('2099-01-10')).toMatchObject([{ availableQty: -2 }]);
  });

  it('finds gear by name and leaves out archived gear', async () => {
    await addTent();
    await addTent({ name: 'Old tent', archivedAt: new Date() });
    await addTent({ name: 'Stove' });
    expect((await stock('2099-01-10')).map(({ name }) => name)).toEqual(['Stove', 'Tent']);
    expect(await stock('2099-01-10', { search: 'tent', limit: 1 })).toHaveLength(1);
  });

  it.each(['2020-01-01', '2099-02-30', 'today', undefined])('refuses the date %s', async (date) => {
    await staff.get(url).query({ date }).expect(400);
  });
});

describe('changing the total', () => {
  it('goes up and down', async () => {
    const id = await addTent();
    await setTotal(id, 8).expect(200);
    expect(await total(id)).toBe(8);
    await setTotal(id, 1).expect(200);
    expect(await total(id)).toBe(1);
  });

  it('does not go below what is booked later and damaged', async () => {
    const id = await addTent();
    await book(id, 2, trip);
    await book(id, 1);
    const res = await setTotal(id, 3).expect(409);
    expect(res.body.error.message).toBe('The total cannot go below 4: 3 booked and 1 damaged');
    expect(await total(id)).toBe(5);
    await setTotal(id, 4).expect(200);
  });

  it('can go up even when it is still too low', async () => {
    const id = await addTent({ damagedQty: 4 });
    await book(id, 4, trip);
    await setTotal(id, 6).expect(200);
  });

  it('waits for a checkout that is counting the same gear', async () => {
    const id = await addTent();
    let change: Promise<{ status: number }> | undefined;
    await db.$transaction(async (tx) => {
      await lockStock(tx, [{ type: 'EQUIPMENT_SALE', id }]);
      change = setTotal(id, 1).then((res) => res);
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect((await tx.equipmentItem.findUniqueOrThrow({ where: { id } })).stockQty).toBe(5);
      await book(id, 4, trip);
    });
    expect((await change)?.status).toBe(409);
    expect(await total(id)).toBe(5);
  });

  it.each([-1, 1.5, '5', null])('refuses %s', async (value) => {
    await setTotal(await addTent(), value).expect(400);
  });

  it('does not find archived or unknown gear', async () => {
    await setTotal(await addTent({ archivedAt: new Date() }), 9).expect(404);
    await setTotal(randomUUID(), 9).expect(404);
  });
});
