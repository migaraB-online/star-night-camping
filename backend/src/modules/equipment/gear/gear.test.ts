import { randomUUID } from 'node:crypto';
import {
  type Gear,
  gearCategoriesSchema,
  gearDetailsSchema,
  gearListSchema,
} from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { createFileStorage } from '../uploads/file-storage.js';

const app = buildApp({ files: createFileStorage({ CLOUDINARY_URL: 'cloudinary://1:test@camp' }) });
const url = '/api/v1/equipment';

const clear = async () => {
  await db.equipmentPhoto.deleteMany();
  await db.equipmentItem.deleteMany();
  await db.category.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const add = (name: string, category: string, values: object = {}) =>
  db.equipmentItem.create({
    data: {
      name,
      description: 'For the test',
      condition: 'Good',
      rentPricePerDay: 1500,
      stockQty: 3,
      category: { connectOrCreate: { where: { name: category }, create: { name: category } } },
      ...values,
    },
  });

const list = async (query = {}) =>
  gearListSchema.parse((await request(app).get(url).query(query).expect(200)).body);
const names = async (query = {}) => (await list(query)).items.map(({ name }: Gear) => name);

describe('gear list', () => {
  it('shows prices and the first photo without signing in', async () => {
    await add('Tent', 'Tents', {
      salePrice: 18000,
      photos: {
        create: [
          { fileId: 'photos/second', position: 1 },
          { fileId: 'photos/first', position: 0 },
        ],
      },
    });
    const { items, total } = await list();
    expect(total).toBe(1);
    expect(items[0]).toMatchObject({
      name: 'Tent',
      category: { name: 'Tents' },
      rentPricePerDay: 1500,
      salePrice: 18000,
    });
    expect(items[0]?.photoUrl).toMatch(/w_600.*photos\/first$/);
  });

  it('works without a photo', async () => {
    await add('Tent', 'Tents');
    expect((await list()).items[0]?.photoUrl).toBeNull();
  });

  it('filters by category and by rent or buy', async () => {
    const { categoryId } = await add('Tent', 'Tents');
    await add('Old tent', 'Tents', { rentPricePerDay: null, salePrice: 9000 });
    await add('Stove', 'Cooking', { salePrice: 4500 });

    expect(await names()).toEqual(['Old tent', 'Stove', 'Tent']);
    expect(await names({ category: categoryId })).toEqual(['Old tent', 'Tent']);
    expect(await names({ offer: 'rent' })).toEqual(['Stove', 'Tent']);
    expect(await names({ offer: 'buy' })).toEqual(['Old tent', 'Stove']);
    expect(await names({ category: categoryId, offer: 'buy' })).toEqual(['Old tent']);
    expect(await names({ category: randomUUID() })).toEqual([]);
  });

  it('gives one page at a time', async () => {
    for (const name of ['A', 'B', 'C']) await add(name, 'Tents');
    expect(await list({ page: 2, limit: 2 })).toMatchObject({ items: [{ name: 'C' }], total: 3 });
  });

  it.each([{ category: 'tents' }, { offer: 'steal' }, { page: 0 }])(
    'refuses the filter %o',
    async (query) => {
      await request(app).get(url).query(query).expect(400);
    },
  );
});

describe('one item', () => {
  it('shows the description and all photos in order', async () => {
    const { id } = await add('Tent', 'Tents', {
      photos: {
        create: [
          { fileId: 'photos/second', position: 1 },
          { fileId: 'photos/first', position: 0 },
        ],
      },
    });
    const gear = gearDetailsSchema.parse((await request(app).get(`${url}/${id}`).expect(200)).body);
    expect(gear).toMatchObject({ name: 'Tent', description: 'For the test', salePrice: null });
    expect(gear.photoUrls.map((photo) => photo.split('/').at(-1))).toEqual(['first', 'second']);
  });

  it.each([randomUUID(), 'abc'])('does not find the unknown id %s', async (id) => {
    await request(app).get(`${url}/${id}`).expect(404);
  });
});

it('hides archived gear everywhere', async () => {
  const { id } = await add('Old tent', 'Tents', { archivedAt: new Date() });
  await add('Stove', 'Cooking');
  expect(await names()).toEqual(['Stove']);
  await request(app).get(`${url}/${id}`).expect(404);
  const categories = await request(app).get(`${url}/categories`).expect(200);
  expect(gearCategoriesSchema.parse(categories.body)).toMatchObject([{ name: 'Cooking' }]);
});

it('does not tell customers how much stock we have', async () => {
  const { id } = await add('Tent', 'Tents', { damagedQty: 1 });
  const answers = [await request(app).get(url), await request(app).get(`${url}/${id}`)];
  for (const { text } of answers) expect(text).not.toMatch(/stockQty|damagedQty|archivedAt/);
});
