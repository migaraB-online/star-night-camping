import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../test/app.js';
import { checkExtraAvailability, getExtraQuote } from './extras.service.js';

const clear = async () => {
  await db.extraService.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const addExtra = (values: { archivedAt?: Date } = {}) =>
  db.extraService.create({ data: { name: 'BBQ dinner', price: 2500, ...values } });

describe('extras', () => {
  it('prices an extra by quantity', async () => {
    const { id } = await addExtra();
    expect((await getExtraQuote(db, id, 2)).total).toBe(5000);
    expect((await checkExtraAvailability(db, id)).available).toBe(true);
  });

  it('refuses an archived extra', async () => {
    const { id } = await addExtra({ archivedAt: new Date() });
    await expect(getExtraQuote(db, id, 1)).rejects.toThrow('not available');
    expect((await checkExtraAvailability(db, id)).available).toBe(false);
  });
});

describe('extra name', () => {
  it('returns the name from the table', async () => {
    const { id } = await addExtra();
    expect((await getExtraQuote(db, id, 1)).name).toBe('BBQ dinner');
  });
});
