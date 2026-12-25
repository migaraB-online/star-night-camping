import { randomUUID } from 'node:crypto';
import type { Role, StaffMember } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, origin, outbox } from '../../../../test/app.js';
import { backgroundDone } from '../../../lib/background.js';
import { createLinkToken } from '../auth/email-links.js';
import { setStaffActive, setStaffRole } from './staff.service.js';

const app = buildApp();
const password = 'Night-sky-42';
const newPassword = 'Morning-sun-43';
const staffUrl = '/api/v1/admin/staff';

const register = async (name: string, role?: Role, email = `${randomUUID()}@example.com`) => {
  // Their own app, so the limit for new accounts is not used up by the other tests.
  const browser = request.agent(buildApp());
  const res = await browser
    .post('/api/v1/auth/register')
    .send({ name, email, password })
    .expect(201);
  const id: string = res.body.user.id;
  if (role) {
    await db.user.update({ where: { id }, data: { role, emailVerifiedAt: new Date() } });
  }
  return { browser, id, email, name };
};

let owner: Awaited<ReturnType<typeof register>>;
let word = '';
let email = '';
beforeAll(async () => {
  owner = await register('Main owner', 'OWNER');
});
beforeEach(() => {
  word = randomUUID().slice(0, 8);
  email = `${word}@example.com`;
});
afterAll(() => db.$disconnect());

const add = (name = word, address = email) =>
  owner.browser.post(staffUrl).send({ name, email: address });
const addCustomer = (name = word, address = email) =>
  owner.browser.post(staffUrl).send({ name, email: address, confirmCustomer: true });
const added = async () => (await add().expect(201)).body.member as StaffMember;
const setRole = (id: string, role: string, browser = owner.browser) =>
  browser.put(`${staffUrl}/${id}/role`).send({ role });
const setActive = (id: string, isActive: boolean, browser = owner.browser) =>
  browser.put(`${staffUrl}/${id}/status`).send({ isActive });
const sendLink = (id: string) => owner.browser.post(`${staffUrl}/${id}/link`);
const signIn = (secret: string, address = email) =>
  request(app).post('/api/v1/auth/sign-in').send({ email: address, password: secret });
const search = async (text: string) =>
  (await owner.browser.get(staffUrl).query({ search: text }).expect(200)).body
    .items as StaffMember[];

const links = (address = email) =>
  outbox
    .filter(({ to, subject }) => to === address && subject === 'You were added to the team')
    .map(({ text }) => text.split(`${origin}/reset-password#`)[1]?.split('\n')[0] ?? '');
const choosePassword = (token = links().at(-1)) =>
  request(app).post('/api/v1/auth/reset-password').send({ token, password: newPassword });
/** Waits for the link too, which is made after the answer. */
const askForReset = async () => {
  await request(app).post('/api/v1/auth/forgot-password').send({ email }).expect(200);
  await backgroundDone();
};
const history = (id: string) =>
  db.auditLog.findMany({ where: { entityId: id }, orderBy: { id: 'asc' } });

describe('access', () => {
  it('is only for the owner', async () => {
    const staff = await register('Staff', 'STAFF');
    const customer = await register('Customer');
    const calls = (browser: Pick<request.Agent, 'get' | 'put' | 'post'>) => [
      browser.get(staffUrl),
      browser.post(staffUrl).send({ name: word, email }),
      browser.post(`${staffUrl}/${staff.id}/link`),
      browser.put(`${staffUrl}/${staff.id}/role`).send({ role: 'OWNER' }),
      browser.put(`${staffUrl}/${staff.id}/status`).send({ isActive: false }),
    ];
    for (const call of calls(request(app))) await call.expect(401);
    for (const call of calls(customer.browser)) await call.expect(403);
    for (const call of calls(staff.browser)) await call.expect(403);
    expect(await db.user.count({ where: { email } })).toBe(0);
  });

  it('does not list or change customers', async () => {
    const { id } = await register(word);
    expect(await search(word)).toEqual([]);
    await setRole(id, 'OWNER').expect(404);
    await setActive(id, false).expect(404);
    await sendLink(id).expect(404);
  });
});

describe('add', () => {
  it('sends a link, and they get in after choosing a password', async () => {
    const res = await add().expect(201);
    expect(res.body).toMatchObject({
      member: { name: word, email, role: 'STAFF', invited: true, isActive: true },
      linkSent: true,
    });
    expect(links()).toHaveLength(1);

    await choosePassword().expect(200);
    const session = await signIn(newPassword).expect(200);
    expect(session.body.user).toMatchObject({ role: 'STAFF', emailVerified: true });
    expect(await search(word)).toMatchObject([{ invited: false }]);
    await choosePassword().expect(400);
  });

  it('gives them 3 days', async () => {
    const { id } = await added();
    const link = await db.emailToken.findFirstOrThrow({ where: { userId: id } });
    expect(link.expiresAt.getTime() - link.createdAt.getTime()).toBeCloseTo(3 * 86_400_000, -4);
  });

  it('asks first when the email belongs to a customer, and changes nothing', async () => {
    const customer = await register(word, undefined, email);
    await askForReset();
    const account = () =>
      db.user.findUniqueOrThrow({
        where: { id: customer.id },
        include: { sessions: true, emailTokens: true },
      });
    const before = await account();
    expect(before.sessions).toHaveLength(1);
    expect(before.emailTokens.map(({ usedAt }) => usedAt)).toEqual([null, null]);

    for (const body of [{}, { confirmCustomer: false }]) {
      const res = await owner.browser
        .post(staffUrl)
        .send({ name: 'Someone new', email, ...body })
        .expect(409);
      expect(res.body.error).toMatchObject({
        code: 'CONFLICT',
        details: { reason: 'IS_CUSTOMER', customerName: word },
      });
    }

    expect(await account()).toEqual(before);
    expect(await history(customer.id)).toEqual([]);
    expect(links()).toHaveLength(0);
    await customer.browser.get('/api/v1/me').expect(200);
    await signIn(password).expect(200);
  });

  it('never changes a customer who registers at the same moment', async () => {
    const other = buildApp();
    for (let round = 0; round < 10; round++) {
      const address = `${round}-${email}`;
      const [res, registered] = await Promise.all([
        add('New staff', address),
        request(other).post('/api/v1/auth/register').send({ name: word, email: address, password }),
      ]);
      expect([res.status, registered.status].sort()).toEqual([201, 409]);
      const user = await db.user.findUniqueOrThrow({ where: { email: address } });
      expect(user).toMatchObject(
        registered.status === 201
          ? { role: 'CUSTOMER', name: word }
          : { role: 'STAFF', name: 'New staff' },
      );
    }
  });

  it('turns a customer into staff after a yes, and the old password and sessions stop working', async () => {
    const customer = await register(word, undefined, email);
    await askForReset();
    const res = await addCustomer().expect(201);
    expect(res.body.linkSent).toBe(true);
    const id: string = res.body.member.id;
    expect(id).toBe(customer.id);
    expect(await db.emailToken.count({ where: { userId: id, usedAt: null } })).toBe(1);

    // Someone else may have registered this email first and know the password.
    await customer.browser.get('/api/v1/me').expect(401);
    await customer.browser.post('/api/v1/auth/refresh').expect(401);
    await signIn(password).expect(401);
    await choosePassword().expect(200);
    expect((await signIn(newPassword).expect(200)).body.user.role).toBe('STAFF');
    expect(await history(id)).toMatchObject([
      { action: 'staff.add', before: { role: 'CUSTOMER' }, after: { role: 'STAFF' } },
    ]);
  });

  it('refuses someone who is already on the team, a disabled customer and wrong values', async () => {
    await added();
    await add().expect(409);
    await addCustomer().expect(409);
    await add('Owner again', owner.email).expect(409);
    await addCustomer('Owner again', owner.email).expect(409);

    const disabled = await register('Disabled');
    await db.user.update({ where: { id: disabled.id }, data: { isActive: false } });
    for (const send of [add, addCustomer]) {
      const res = await send('X', disabled.email).expect(409);
      expect(res.body.error.message).toContain('disabled');
      expect(res.body.error.details).toBeUndefined();
    }
    expect(links(disabled.email)).toHaveLength(0);

    await add(' ').expect(400);
    await add(word, 'not-an-email').expect(400);
  });

  it('adds one account when it is sent twice at the same moment', async () => {
    const results = await Promise.all([add(), add()]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it('cannot make an owner directly', async () => {
    await owner.browser.post(staffUrl).send({ name: word, email, role: 'OWNER' }).expect(201);
    expect(await search(word)).toMatchObject([{ role: 'STAFF' }]);
  });

  it('says so when the email fails, and the link can be sent again', async () => {
    const broken = buildApp({
      sendEmail: async () => {
        throw new Error('email service is down');
      },
    });
    const browser = request.agent(broken);
    await browser.post('/api/v1/auth/sign-in').send({ email: owner.email, password }).expect(200);
    const res = await browser.post(staffUrl).send({ name: word, email }).expect(201);
    expect(res.body.linkSent).toBe(false);
    const failed = await browser.post(`${staffUrl}/${res.body.member.id}/link`).expect(500);
    expect(failed.body.error.message).toContain('could not be sent');

    await sendLink(res.body.member.id).expect(200);
    await choosePassword().expect(200);
  });
});

describe('send the link again', () => {
  it('stops after a few, and is not for people who have a password', async () => {
    const { id } = await added();
    await sendLink(id).expect(200);
    await sendLink(id).expect(200);
    await sendLink(id).expect(429);
    expect(links()).toHaveLength(3);
    await choosePassword().expect(200);
    await sendLink(id).expect(409);
  });

  it('is not for disabled accounts, and an open link stops working', async () => {
    const { id } = await added();
    await setActive(id, false).expect(200);
    await sendLink(id).expect(409);
    await choosePassword().expect(403);
  });
});

describe('role', () => {
  it('can be changed both ways, and works at once', async () => {
    const { browser, id } = await register(word, 'STAFF');
    await browser.get(staffUrl).expect(403);
    expect((await setRole(id, 'OWNER').expect(200)).body.role).toBe('OWNER');
    await browser.get(staffUrl).expect(200);
    await setRole(id, 'STAFF').expect(200);
    await browser.get(staffUrl).expect(403);
    expect(await history(id)).toMatchObject([
      { userId: owner.id, before: { role: 'STAFF' }, after: { role: 'OWNER' } },
      { userId: owner.id, before: { role: 'OWNER' }, after: { role: 'STAFF' } },
    ]);
  });

  it('cannot become owner before choosing a password, or customer', async () => {
    const { id } = await added();
    await setRole(id, 'OWNER').expect(409);
    await setRole(id, 'CUSTOMER').expect(400);
    expect(await search(word)).toMatchObject([{ role: 'STAFF' }]);
  });
});

describe('disable', () => {
  it('signs them out, keeps their role and can be undone', async () => {
    const { browser, id, email } = await register(word, 'STAFF');
    await setActive(id, false).expect(200);
    await browser.get('/api/v1/me').expect(401);
    await signIn(password, email).expect(403);
    await setActive(id, true).expect(200);
    expect((await signIn(password, email).expect(200)).body.user.role).toBe('STAFF');
    expect((await history(id)).map(({ action }) => action)).toEqual([
      'staff.disable',
      'staff.enable',
    ]);
  });
});

describe('there is always an owner', () => {
  it('nobody can change themselves by writing their id in capitals', async () => {
    const other = await register('Other owner', 'OWNER');
    const id = other.id.toUpperCase();
    await setRole(id, 'STAFF', other.browser).expect(409);
    await setActive(id, false, other.browser).expect(409);
    const user = await db.user.findUniqueOrThrow({ where: { id: other.id } });
    expect(user).toMatchObject({ role: 'OWNER', isActive: true });
    // So it does not count as an active owner in the other tests.
    await setActive(other.id, false).expect(200);
  });

  it('nobody can disable themselves or change their own role', async () => {
    await setActive(owner.id, false).expect(409);
    await setRole(owner.id, 'STAFF').expect(409);
    await setRole(owner.id.toUpperCase(), 'STAFF').expect(409);
    await setActive(owner.id.toUpperCase(), false).expect(409);
    await owner.browser.get(staffUrl).expect(200);
  });

  it('also when two owners remove each other at the same moment', async () => {
    const changes = [
      (id: string, by: string) => setStaffActive(db, id, false, by),
      (id: string, by: string) => setStaffRole(db, id, 'STAFF', by),
    ];
    for (let round = 0; round < 10; round++) {
      const first = await register('First', 'OWNER');
      const second = await register('Second', 'OWNER');
      const change = changes[round % 2]!;
      const results = await Promise.allSettled([
        change(second.id, first.id),
        change(first.id, second.id),
      ]);
      const failed = results.filter(({ status }) => status === 'rejected');
      expect(failed).toMatchObject([{ reason: { code: 'FORBIDDEN' } }]);
      const left = await db.user.count({
        where: { id: { in: [first.id, second.id] }, role: 'OWNER', isActive: true },
      });
      expect(left).toBe(1);
    }
  });
});

it('makes no link for an email the account does not have any more', async () => {
  const { id } = await register(word, undefined, email);
  expect(await createLinkToken(db, { id, email: `old-${email}` }, 'RESET_PASSWORD')).toBeNull();
  expect(await createLinkToken(db, { id, email }, 'RESET_PASSWORD')).toBeTruthy();
});
