import { randomUUID } from 'node:crypto';
import { type ManagedGear, managedGearSchema, type Role } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { createFileStorage } from '../uploads/file-storage.js';

const app = buildApp({ files: createFileStorage({ CLOUDINARY_URL: 'cloudinary://1:test@camp' }) });
const url = '/api/v1/admin/equipment';

const clear = async () => {
  await db.equipmentPhoto.deleteMany();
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
  const id: string = res.body.user.id;
  await db.user.update({ where: { id }, data: { role } });
  return { browser, id };
};

let owner: Awaited<ReturnType<typeof register>>;
let staff: Awaited<ReturnType<typeof register>>;
beforeAll(async () => {
  owner = await register('OWNER');
  staff = await register('STAFF');
});
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const tent = {
  name: 'Tent',
  category: 'Tents',
  description: 'For two people',
  condition: 'Good',
  rentPricePerDay: 1500 as number | null,
  salePrice: null as number | null,
  photos: [] as string[],
};
const add = async (values: object = {}): Promise<ManagedGear> => {
  const res = await staff.browser
    .post(url)
    .send({ ...tent, stockQty: 3, ...values })
    .expect(201);
  return managedGearSchema.parse(res.body);
};
const change = (id: string, values: object = {}) =>
  staff.browser.put(`${url}/${id}`).send({ ...tent, ...values });
const history = (entityId: string) =>
  db.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: 'asc' } });

describe('access', () => {
  it('is only for staff and owners', async () => {
    const { id } = await add();
    const customer = await register('CUSTOMER');
    const calls = (browser: Pick<request.Agent, 'get' | 'post' | 'put' | 'delete'>) => [
      browser.get(url),
      browser.post(url).send({ ...tent, stockQty: 1 }),
      browser.get(`${url}/${id}`),
      browser.put(`${url}/${id}`).send(tent),
      browser.delete(`${url}/${id}`),
    ];
    for (const call of calls(request(app))) await call.expect(401);
    for (const call of calls(customer.browser)) await call.expect(403);
    expect(await db.equipmentItem.count()).toBe(1);
  });

  it('does not let staff delete gear', async () => {
    const { id } = await add();
    await staff.browser.delete(`${url}/${id}`).expect(403);
    await staff.browser.get(`${url}/${id}`).expect(200);
  });
});

describe('adding gear', () => {
  it('shows it to customers with its photos in order', async () => {
    const gear = await add({ salePrice: 18000, photos: ['photos/b', 'photos/a'] });
    expect(gear).toMatchObject({ stockQty: 3, category: { name: 'Tents' }, salePrice: 18000 });
    expect(gear.photos.map(({ fileId }) => fileId)).toEqual(['photos/b', 'photos/a']);
    const shown = await request(app).get(`/api/v1/equipment/${gear.id}`).expect(200);
    expect(shown.body).toMatchObject({ name: 'Tent', rentPricePerDay: 1500 });
    expect(shown.body.photoUrls[0]).toMatch(/photos\/b$/);
  });

  it('uses a category that already exists, also in small letters', async () => {
    const first = await add();
    expect((await add({ category: ' tents ' })).category).toEqual(first.category);
    // "_" is a normal letter here, not "any letter".
    expect((await add({ category: 'T_nts' })).category.name).toBe('T_nts');
  });

  it.each([
    ['a negative rent price', { rentPricePerDay: -1 }],
    ['a negative sale price', { salePrice: -1 }],
    ['half a rupee', { rentPricePerDay: 99.5 }],
    ['a price as text', { rentPricePerDay: '1500' }],
    ['no price at all', { rentPricePerDay: null, salePrice: null }],
    ['an empty name', { name: '  ' }],
    ['negative stock', { stockQty: -1 }],
    ['no stock number', { stockQty: undefined }],
    ['a payment slip as a photo', { photos: ['slips/a.jpg'] }],
    ['the same photo twice', { photos: ['photos/a', 'photos/a'] }],
  ])('refuses %s', async (_name, values) => {
    await staff.browser
      .post(url)
      .send({ ...tent, stockQty: 3, ...values })
      .expect(400);
    expect(await db.equipmentItem.count()).toBe(0);
  });
});

describe('changing gear', () => {
  it('saves the new details and photos', async () => {
    const { id } = await add({ photos: ['photos/a', 'photos/b'] });
    const res = await change(id, {
      name: 'Big tent',
      category: 'Family',
      photos: ['photos/c', 'photos/a'],
    }).expect(200);
    expect(res.body).toMatchObject({ name: 'Big tent', category: { name: 'Family' } });
    expect(res.body.photos.map(({ fileId }: { fileId: string }) => fileId)).toEqual([
      'photos/c',
      'photos/a',
    ]);
    expect(await history(id)).toEqual([]);
  });

  it('writes a price change in the history', async () => {
    const { id } = await add();
    await change(id, { rentPricePerDay: 1800, name: 'Big tent' }).expect(200);
    expect(await history(id)).toMatchObject([
      {
        userId: staff.id,
        action: 'gear.price',
        entityName: 'Big tent',
        before: { rentPricePerDay: 1500 },
        after: { rentPricePerDay: 1800 },
      },
    ]);
  });

  it('does not change the stock', async () => {
    const { id } = await add();
    const res = await change(id, { stockQty: 0 }).expect(200);
    expect(res.body.stockQty).toBe(3);
  });

  it('keeps the old values when a photo belongs to other gear', async () => {
    await add({ photos: ['photos/a'] });
    const { id } = await add({ photos: ['photos/b'] });
    await change(id, { rentPricePerDay: 1, photos: ['photos/a'] }).expect(409);
    const { body } = await staff.browser.get(`${url}/${id}`).expect(200);
    expect(body).toMatchObject({ rentPricePerDay: 1500, photos: [{ fileId: 'photos/b' }] });
    expect(await history(id)).toEqual([]);
  });

  it('refuses gear without a price', async () => {
    const { id } = await add();
    await change(id, { rentPricePerDay: null }).expect(400);
  });
});

it('hides deleted gear but keeps it for old bookings', async () => {
  const { id } = await add();
  await owner.browser.delete(`${url}/${id}`).expect(200);

  await request(app).get(`/api/v1/equipment/${id}`).expect(404);
  await staff.browser.get(`${url}/${id}`).expect(404);
  await change(id).expect(404);
  await owner.browser.delete(`${url}/${id}`).expect(404);
  expect((await staff.browser.get(url).expect(200)).body.total).toBe(0);

  const saved = await db.equipmentItem.findUniqueOrThrow({ where: { id } });
  expect(saved).toMatchObject({ name: 'Tent', rentPricePerDay: 1500 });
  expect(saved.archivedAt).not.toBeNull();
  expect(await history(id)).toMatchObject([
    { userId: owner.id, action: 'gear.delete', before: { rentPricePerDay: 1500 }, after: {} },
  ]);
});

it('finds gear by name or category', async () => {
  await add();
  await add({ name: 'Stove', category: 'Cooking' });
  const names = async (search: string) =>
    (await staff.browser.get(url).query({ search }).expect(200)).body.items.map(
      ({ name }: ManagedGear) => name,
    );
  expect(await names('')).toEqual(['Stove', 'Tent']);
  expect(await names('TEN')).toEqual(['Tent']);
  expect(await names('cook')).toEqual(['Stove']);
  expect(await names('%')).toEqual([]);
});
