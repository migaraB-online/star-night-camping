import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';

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

const addTent = (values: object = {}) =>
  db.equipmentItem.create({
    data: {
      name: 'Tent',
      description: 'For two people',
      condition: 'Good',
      stockQty: 3,
      category: { connectOrCreate: { where: { name: 'Tents' }, create: { name: 'Tents' } } },
      ...values,
    },
  });

describe('gear tables', () => {
  it('saves gear that is only for rent', async () => {
    const tent = await addTent({ rentPricePerDay: 1500 });
    expect(tent).toMatchObject({ rentPricePerDay: 1500, salePrice: null, damagedQty: 0 });
  });

  it.each([
    ['a negative rent price', { rentPricePerDay: -1 }],
    ['a negative sale price', { salePrice: -1 }],
    ['negative stock', { stockQty: -1 }],
    ['negative damaged gear', { damagedQty: -1 }],
    ['more damaged gear than stock', { stockQty: 2, damagedQty: 3 }],
  ])('refuses %s', async (_name, values) => {
    await expect(addTent(values)).rejects.toThrow(/EquipmentItem_/);
    expect(await db.equipmentItem.count()).toBe(0);
  });

  it('keeps a category that still has gear', async () => {
    const { categoryId } = await addTent();
    await expect(db.category.delete({ where: { id: categoryId } })).rejects.toThrow();
  });
});
