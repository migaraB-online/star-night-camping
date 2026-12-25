import { randomUUID } from 'node:crypto';
import type { Role, SettingsInput } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { getSettings, getSettingsById } from './settings.service.js';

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
beforeEach(() => save(agreed));
afterAll(async () => {
  // Other tests count on the agreed rules.
  await save(agreed);
  await db.$disconnect();
});

const send = (body: object, browser: Pick<request.Agent, 'put'> = owner.browser) =>
  browser.put('/api/v1/admin/settings').send(body);
/** Saves like a page that was opened just now. */
const save = async (body: object, status = 200, browser?: Pick<request.Agent, 'put'>) =>
  send({ id: (await getSettings(db)).id, ...body }, browser).expect(status);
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
    await save({ ...agreed, holdHours: 1 }, 401, request(app));
    for (const role of ['CUSTOMER', 'STAFF'] as const) {
      await save({ ...agreed, holdHours: 1 }, 403, (await register(role)).browser);
    }
    expect((await read()).holdHours).toBe(48);
  });
});

describe('a change', () => {
  it('is saved and shows in the history, with only what is different', async () => {
    const saved = await save({ ...agreed, holdHours: 24, refundRules });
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
    await save({ ...agreed, advancePercent: 50, refundRules });
    const after = await getSettings(db);
    expect(after.id).toBeGreaterThan(before.id);
    expect(await getSettingsById(db, before.id)).toEqual(before);
    expect(await getSettingsById(db, after.id)).toEqual(after);
  });

  it('is not saved again when nothing is different', async () => {
    const { id } = await getSettings(db);
    const entries = (await history()).length;
    await save(agreed);
    expect((await getSettings(db)).id).toBe(id);
    expect(await history()).toHaveLength(entries);
  });

  it('is refused when a value is wrong', async () => {
    await save({ ...agreed, holdHours: 0 }, 400);
    await save({ ...agreed, advancePercent: 101 }, 400);
    await save({ ...agreed, refundRules: [...refundRules, { days: 1, percent: 80 }] }, 400);
    await send(agreed).expect(400);
    expect(await read()).toMatchObject(agreed);
  });

  it('is refused from a page that was opened before the last change', async () => {
    const opened = await read();
    await save({ ...agreed, refundRules });
    const entries = (await history()).length;

    const res = await send({ ...agreed, id: opened.id, holdHours: 24 }).expect(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT' });
    expect(await read()).toMatchObject({ ...agreed, refundRules });
    expect(await history()).toHaveLength(entries);
  });

  it('can be sent again when the answer got lost', async () => {
    const { id } = await read();
    const change = { ...agreed, id, holdHours: 24 };
    const first = await send(change).expect(200);
    const again = await send(change).expect(200);
    expect(again.body).toEqual(first.body);
  });

  it('is saved once when several are sent at the same moment', async () => {
    const { id } = await read();
    const entries = (await history()).length;
    const answers = await Promise.all(
      [20, 21, 22, 23].map((holdHours) => send({ ...agreed, id, holdHours })),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409]);
    const saved = answers.find(({ status }) => status === 200);
    expect(await read()).toEqual(saved?.body);
    expect(await history()).toHaveLength(entries + 1);
  });
});

describe('older rules', () => {
  it('cannot be changed or deleted, not even in the database', async () => {
    const { id } = await getSettings(db);
    const refused = /settings cannot be changed/;
    await expect(
      db.settings.update({ where: { id }, data: { advancePercent: 1 } }),
    ).rejects.toThrow(refused);
    await expect(db.settings.delete({ where: { id } })).rejects.toThrow(refused);
    await expect(db.$executeRaw`TRUNCATE "Settings" CASCADE`).rejects.toThrow(refused);
    expect(await getSettingsById(db, id)).toMatchObject(agreed);
  });

  it('are not mixed up with rules that do not exist', async () => {
    await expect(getSettingsById(db, 2_000_000_000)).rejects.toThrow();
  });
});
