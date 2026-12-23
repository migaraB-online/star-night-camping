import { randomUUID } from 'node:crypto';
import type { Role, SettingsInput } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { getSettings } from './settings.service.js';

const app = buildApp();
const agreed: SettingsInput = {
  holdHours: 48,
  advancePercent: 30,
  depositPercent: 10,
  refundRules: [],
};
const refundRules = [
  { days: 7, percent: 100 },
  { days: 2, percent: 50 },
];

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
beforeAll(async () => {
  owner = await register('OWNER');
});
beforeEach(() => save(agreed).expect(200));
afterAll(async () => {
  // Other tests count on the agreed rules.
  await save(agreed).expect(200);
  await db.$disconnect();
});

const save = (body: object, browser: Pick<request.Agent, 'put'> = owner.browser) =>
  browser.put('/api/v1/admin/settings').send(body);
const read = async () => (await request(app).get('/api/v1/settings').expect(200)).body;
const history = () =>
  db.auditLog.findMany({ where: { userId: owner.id }, orderBy: { id: 'desc' } });

it('starts with the rules agreed with the client', async () => {
  const first = await db.settings.findFirstOrThrow({ orderBy: { id: 'asc' } });
  expect(first).toMatchObject(agreed);
});

describe('access', () => {
  it('lets everyone read, and only the owner change', async () => {
    expect(await read()).toMatchObject(agreed);
    await save({ ...agreed, holdHours: 1 }, request(app)).expect(401);
    for (const role of ['CUSTOMER', 'STAFF'] as const) {
      await save({ ...agreed, holdHours: 1 }, (await register(role)).browser).expect(403);
    }
    expect((await read()).holdHours).toBe(48);
  });
});

describe('a change', () => {
  it('is saved and shows in the history, with only what is different', async () => {
    const saved = await save({ ...agreed, holdHours: 24, refundRules }).expect(200);
    expect(saved.body).toMatchObject({ holdHours: 24, refundRules });
    expect(await read()).toEqual(saved.body);
    expect((await history())[0]).toMatchObject({
      action: 'settings.update',
      before: { holdHours: 48, refundRules: null },
      after: { holdHours: 24, refundRules: '7 days before: 100%, 2 days before: 50%' },
    });
  });

  it('does not touch the rules an older booking was made with', async () => {
    const before = await getSettings(db);
    await save({ ...agreed, advancePercent: 50, refundRules }).expect(200);
    const after = await getSettings(db);
    expect(after.id).toBeGreaterThan(before.id);
    expect(await db.settings.findUniqueOrThrow({ where: { id: before.id } })).toMatchObject(agreed);
  });

  it('is not saved again when nothing is different', async () => {
    const { id } = await getSettings(db);
    const entries = (await history()).length;
    await save(agreed).expect(200);
    expect((await getSettings(db)).id).toBe(id);
    expect(await history()).toHaveLength(entries);
  });

  it('is refused when a value is wrong', async () => {
    await save({ ...agreed, holdHours: 0 }).expect(400);
    await save({ ...agreed, advancePercent: 101 }).expect(400);
    await save({ ...agreed, refundRules: [...refundRules, { days: 1, percent: 80 }] }).expect(400);
    expect(await read()).toMatchObject(agreed);
  });

  it('keeps a clean history when two are saved at the same moment', async () => {
    await Promise.all([20, 21, 22, 23].map((holdHours) => save({ ...agreed, holdHours })));
    const last = (await history()).slice(0, 4).reverse();
    // Each one starts where the one before it ended.
    let hours = 48;
    for (const { before, after } of last) {
      expect(before).toEqual({ holdHours: hours });
      hours = (after as { holdHours: number }).holdHours;
    }
    expect((await read()).holdHours).toBe(hours);
  });
});
