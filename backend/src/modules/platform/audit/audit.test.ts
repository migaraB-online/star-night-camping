import { randomUUID } from 'node:crypto';
import type { AuditEntry, Role } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { recordAudit } from './record-audit.js';

const app = buildApp();
const log = '/api/v1/admin/audit-log';

const register = async (name: string, role?: Role) => {
  const browser = request.agent(app);
  const email = `${randomUUID()}@example.com`;
  const res = await browser
    .post('/api/v1/auth/register')
    .send({ name, email, password: 'Night-sky-42' })
    .expect(201);
  const id: string = res.body.user.id;
  if (role) await db.user.update({ where: { id }, data: { role } });
  return { browser, id, email, name };
};

const ownerName = `Owner ${randomUUID().slice(0, 8)}`;
let owner: Awaited<ReturnType<typeof register>>;
let word = '';
beforeAll(async () => {
  owner = await register(ownerName, 'OWNER');
});
beforeEach(() => {
  word = randomUUID().slice(0, 8);
});
afterAll(() => db.$disconnect());

const search = async (text: string, query = {}) =>
  (
    await owner.browser
      .get(log)
      .query({ search: text, ...query })
      .expect(200)
  ).body as { items: AuditEntry[]; total: number };
const editCustomer = (id: string, body: object) =>
  owner.browser.put(`/api/v1/admin/customers/${id}`).send(body);
const setActive = (id: string, isActive: boolean) =>
  owner.browser.put(`/api/v1/admin/customers/${id}/status`).send({ isActive }).expect(200);

const record = (name: string, before = {}, after = {}) =>
  recordAudit(db, {
    userId: owner.id,
    action: 'customer.update',
    entity: { type: 'Customer', id: randomUUID(), name },
    before,
    after,
  });

describe('access', () => {
  it('is only for the owner', async () => {
    const staff = await register('Staff', 'STAFF');
    const customer = await register('Customer');
    await request(app).get(log).expect(401);
    await customer.browser.get(log).expect(403);
    await staff.browser.get(log).expect(403);
  });

  it('has no way to change or delete an entry', async () => {
    await record(word, { phone: null }, { phone: '1' });
    const [entry] = (await search(word)).items;
    await owner.browser.put(`${log}/${entry?.id}`).send({}).expect(404);
    await owner.browser.delete(`${log}/${entry?.id}`).expect(404);
    await owner.browser.delete(log).expect(404);
  });
});

describe('customer changes', () => {
  it('shows who changed what, with only the old and new values that differ', async () => {
    const { id, email } = await register(word);
    await editCustomer(id, { name: word, email, phone: '0771234567' }).expect(200);

    const { items, total } = await search(word);
    expect(total).toBe(1);
    expect(items[0]).toMatchObject({
      person: ownerName,
      action: 'customer.update',
      entityName: word,
      before: { phone: null },
      after: { phone: '+94771234567' },
    });
    expect(Object.keys(items[0]?.after ?? {})).toEqual(['phone']);
    expect(Date.now() - Date.parse(items[0]?.createdAt ?? '')).toBeLessThan(60_000);
  });

  it('records disabling and enabling', async () => {
    const { id } = await register(word);
    await setActive(id, false);
    await setActive(id, true);
    expect((await search(word)).items).toMatchObject([
      { action: 'customer.enable', before: { active: false }, after: { active: true } },
      { action: 'customer.disable', before: { active: true }, after: { active: false } },
    ]);
  });

  it('records nothing when nothing changed or the change was refused', async () => {
    const { id, email } = await register(word);
    const other = await register('Someone else');
    await editCustomer(id, { name: word, email, phone: null }).expect(200);
    await editCustomer(id, { name: word, email: other.email, phone: null }).expect(409);
    await setActive(id, true);
    expect((await search(word)).total).toBe(0);
  });
});

describe('recordAudit', () => {
  it('is undone together with the change', async () => {
    const failed = db.$transaction(async (tx) => {
      await recordAudit(tx, {
        userId: owner.id,
        action: 'customer.update',
        entity: { type: 'Customer', id: randomUUID(), name: word },
        before: { name: 'a' },
        after: { name: 'b' },
      });
      throw new Error('the change failed');
    });
    await expect(failed).rejects.toThrow('the change failed');
    expect((await search(word)).total).toBe(0);
  });

  it('keeps every value of something new or deleted', async () => {
    await record(word, {}, { price: 1500, note: null });
    await record(word, { price: 1500 }, {});
    expect((await search(word)).items).toMatchObject([
      { before: { price: 1500 }, after: {} },
      { before: {}, after: { price: 1500, note: null } },
    ]);
  });
});

describe('the database', () => {
  it('refuses to change, delete or empty the log', async () => {
    await record(word, { phone: null }, { phone: '1' });
    const where = { entityName: word };
    const refused = /audit log cannot be changed/;
    await expect(db.auditLog.updateMany({ where, data: { userId: null } })).rejects.toThrow(
      refused,
    );
    await expect(db.auditLog.deleteMany({ where })).rejects.toThrow(refused);
    await expect(db.$executeRaw`TRUNCATE "AuditLog"`).rejects.toThrow(refused);
    expect((await search(word)).items).toMatchObject([{ person: ownerName }]);
  });

  it('keeps a person who made changes', async () => {
    await record(word, { phone: null }, { phone: '1' });
    await expect(db.user.delete({ where: { id: owner.id } })).rejects.toMatchObject({
      code: 'P2003',
    });
  });
});

describe('list', () => {
  it('finds entries by the person or by what was changed', async () => {
    await record(`${word} 50%`, { phone: null }, { phone: '1' });
    expect((await search(word.toUpperCase())).total).toBe(1);
    expect((await search(`${word} 50%`)).total).toBe(1);
    expect((await search(`${word}_50`)).total).toBe(0);
    expect((await search(ownerName, { limit: 1 })).total).toBeGreaterThan(0);
  });

  it('comes in pages, newest first', async () => {
    for (const number of [1, 2, 3]) await record(`${word} ${number}`, { n: 0 }, { n: number });
    const names = async (page: number) =>
      (await search(word, { limit: 2, page })).items.map(({ entityName }) => entityName);
    expect(await names(1)).toEqual([`${word} 3`, `${word} 2`]);
    expect(await names(2)).toEqual([`${word} 1`]);
    await owner.browser.get(log).query({ page: 0 }).expect(400);
  });

  it('shows commands on the server without a person', async () => {
    await recordAudit(db, {
      userId: null,
      action: 'account.make-owner',
      entity: { type: 'Account', id: randomUUID(), name: word },
      before: { role: 'CUSTOMER' },
      after: { role: 'OWNER' },
    });
    expect((await search(word)).items).toMatchObject([{ person: null, after: { role: 'OWNER' } }]);
  });
});
