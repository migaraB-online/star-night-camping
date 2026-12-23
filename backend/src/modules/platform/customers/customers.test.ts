import { randomUUID } from 'node:crypto';
import type { Customer, Role } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, db, origin, outbox } from '../../../../test/app.js';

const app = buildApp();
const password = 'Night-sky-42';
const list = '/api/v1/admin/customers';

/** Registers someone and returns their browser. Each test uses its own word in the names. */
const register = async (name: string, email = `${randomUUID()}@example.com`, role?: Role) => {
  const browser = request.agent(app);
  const res = await browser
    .post('/api/v1/auth/register')
    .send({ name, email, password })
    .expect(201);
  const id: string = res.body.user.id;
  if (role) await db.user.update({ where: { id }, data: { role } });
  return { browser, id, email, name };
};

let owner: request.Agent;
let word = '';
beforeAll(async () => {
  owner = (await register('Owner', undefined, 'OWNER')).browser;
});
beforeEach(() => {
  word = randomUUID().slice(0, 8);
});
afterAll(() => db.$disconnect());

const search = async (text: string, query = {}) =>
  (
    await owner
      .get(list)
      .query({ search: text, ...query })
      .expect(200)
  ).body;
const names = async (text: string) =>
  (await search(text)).items.map(({ name }: Customer) => name) as string[];
const save = (id: string, details: object) => owner.put(`${list}/${id}`).send(details);
const setActive = (id: string, isActive: boolean) =>
  owner.put(`${list}/${id}/status`).send({ isActive });

describe('access', () => {
  it('is only for the owner', async () => {
    const customer = await register('Customer');
    const staff = await register('Staff', undefined, 'STAFF');
    const calls = (browser: Pick<request.Agent, 'get' | 'put'>) => [
      browser.get(list),
      browser.put(`${list}/${customer.id}`).send({}),
      browser.put(`${list}/${customer.id}/status`).send({ isActive: false }),
    ];
    for (const call of calls(request(app))) await call.expect(401);
    for (const call of calls(customer.browser)) await call.expect(403);
    for (const call of calls(staff.browser)) await call.expect(403);
  });

  it('does not list or change staff and owners', async () => {
    const staff = await register(`Staff ${word}`, undefined, 'STAFF');
    expect(await names(word)).toEqual([]);
    await setActive(staff.id, false).expect(404);
    await save(staff.id, { name: 'X', email: staff.email, phone: null }).expect(404);
    await staff.browser.get('/api/v1/me').expect(200);
  });
});

describe('list', () => {
  it('finds people by part of the name, email or phone', async () => {
    const { id, email } = await register(`Nimal ${word}`, `${word}.mail@example.com`);
    const phone = `07${Math.floor(Math.random() * 1e8)
      .toString()
      .padStart(8, '0')}`;
    await save(id, { name: `Nimal ${word}`, email, phone }).expect(200);

    const local = `${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6)}`;
    for (const text of [
      `nimal ${word}`.toUpperCase(),
      `${word}.MAIL`,
      phone,
      local,
      `+94 ${phone.slice(1)}`,
    ]) {
      expect(await names(text)).toEqual([`Nimal ${word}`]);
    }
  });

  it('reads signs such as _ and % as normal letters', async () => {
    await register(`${word} a_b`);
    await register(`${word} axb`);
    expect(await names(`${word} a_b`)).toEqual([`${word} a_b`]);
    expect(await names(`${word}%`)).toEqual([]);
    expect(await names(`${word}\\`)).toEqual([]);
  });

  it('comes in pages, newest first', async () => {
    for (const number of [1, 2, 3]) await register(`${word} ${number}`);
    const first = await search(word, { limit: 2 });
    expect(first).toMatchObject({ page: 1, limit: 2, total: 3 });
    expect(first.items.map(({ name }: Customer) => name)).toEqual([`${word} 3`, `${word} 2`]);
    const second = await search(word, { limit: 2, page: 2 });
    expect(second.items.map(({ name }: Customer) => name)).toEqual([`${word} 1`]);
    await owner.get(list).query({ page: 0 }).expect(400);
  });

  it('never shows the password hash', async () => {
    await register(word);
    expect(Object.keys((await search(word)).items[0]).sort()).toEqual(
      ['createdAt', 'email', 'emailVerified', 'id', 'isActive', 'name', 'phone'].sort(),
    );
  });
});

describe('edit', () => {
  const emailsTo = (address: string, subject: string) =>
    outbox.filter((sent) => sent.to === address && sent.subject === subject);
  const tokenTo = async (address: string, subject: string) => {
    await vi.waitFor(() => expect(emailsTo(address, subject)).toHaveLength(1), 5000);
    return emailsTo(address, subject)[0]
      ?.text.split(`${origin}/`)[1]
      ?.split('#')[1]
      ?.split('\n')[0];
  };

  it('saves the name and phone, and keeps a confirmed email confirmed', async () => {
    const { id, email } = await register(word);
    await db.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
    const details = { name: `${word} new`, email: email.toUpperCase(), phone: '077 123 4567' };
    const saved = await save(id, details).expect(200);
    expect(saved.body).toMatchObject({
      name: `${word} new`,
      email,
      phone: '+94771234567',
      emailVerified: true,
    });
    const cleared = await save(id, { ...details, phone: '' }).expect(200);
    expect(cleared.body.phone).toBeNull();
  });

  it('asks to confirm a new email, and links sent to the old one stop working', async () => {
    const { browser, id, email, name } = await register(word);
    const oldVerify = await tokenTo(email, 'Confirm your email');
    await request(app).post('/api/v1/auth/forgot-password').send({ email }).expect(200);
    const oldReset = await tokenTo(email, 'Reset your password');
    await db.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });

    const newEmail = `new-${email}`;
    const saved = await save(id, { name, email: newEmail, phone: null }).expect(200);
    expect(saved.body).toMatchObject({ email: newEmail, emailVerified: false });

    await browser.post('/api/v1/me/verify-email').send({ token: oldVerify }).expect(400);
    await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: oldReset, password: 'Morning-sun-43' })
      .expect(400);
    const token = await tokenTo(newEmail, 'Confirm your email');
    await browser.post('/api/v1/me/verify-email').send({ token }).expect(200);
  });

  it('refuses an email that is already used, and wrong values', async () => {
    const first = await register(word);
    const { id, email, name } = await register(word);
    await save(id, { name, email: first.email, phone: null }).expect(409);
    await save(id, { name: ' ', email, phone: null }).expect(400);
    await save(id, { name, email, phone: '123' }).expect(400);
    expect((await db.user.findUniqueOrThrow({ where: { id } })).email).toBe(email);
  });

  it('cannot change anything else, such as the role', async () => {
    const { id, email, name } = await register(word);
    await save(id, { name, email, phone: null, role: 'OWNER', isActive: false }).expect(200);
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
      role: 'CUSTOMER',
      isActive: true,
    });
  });

  it('answers "not found" for an unknown customer', async () => {
    const details = { name: 'X', email: `${word}@example.com`, phone: null };
    await save(randomUUID(), details).expect(404);
    await save('not-an-id', details).expect(400);
  });
});

describe('disable', () => {
  it('signs the person out and keeps the account', async () => {
    const { browser, id, email } = await register(word);
    const signIn = () => request(app).post('/api/v1/auth/sign-in').send({ email, password });

    expect((await setActive(id, false).expect(200)).body.isActive).toBe(false);
    await browser.get('/api/v1/me').expect(401);
    await signIn().expect(403);
    expect((await search(word)).items).toMatchObject([{ id, isActive: false }]);

    expect((await setActive(id, true).expect(200)).body.isActive).toBe(true);
    await browser.get('/api/v1/me').expect(401);
    await signIn().expect(200);
  });
});
