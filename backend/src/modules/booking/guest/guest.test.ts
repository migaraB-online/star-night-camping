import { randomUUID } from 'node:crypto';
import { guestBookingSchema, guestDetailsSchema } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, db, origin, outbox } from '../../../../test/app.js';
import { getSettings } from '../../platform/settings/settings.service.js';
import { checkGuestCode, claimGuestProof } from './guest-codes.service.js';
import { sendBookingLink } from './guest-links.service.js';

const app = buildApp();
const options = {
  db,
  webUrl: origin,
  sendEmail: async (email: (typeof outbox)[number]) => void outbox.push(email),
};
let email = '';

beforeEach(() => {
  email = `${randomUUID()}@example.com`;
});
afterAll(async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
  await db.$disconnect();
});

const post = (path: string, body: object) => request(app).post(`/api/v1${path}`).send(body);
const sent = (to = email) => outbox.filter((mail) => mail.to === to);
const lastCode = () => /code is (\d{6})/.exec(sent().at(-1)?.text ?? '')?.[1] ?? '';
const lastToken = () => sent().at(-1)?.text.split(`${origin}/booking#`)[1]?.split('\n')[0] ?? '';
const wrong = (code: string) => (code === '111111' ? '222222' : '111111');

const askCode = async () => {
  await post('/guest/code', { email }).expect(200);
  return lastCode();
};
const getProof = async () => {
  const res = await post('/guest/code/check', { email, code: await askCode() }).expect(200);
  return res.body.proof as string;
};
const expire = () => db.guestCode.updateMany({ where: { email }, data: { expiresAt: new Date() } });

const book = async (data: { userId?: string; customerEmail?: string } = {}) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Test Person',
      customerEmail: email,
      paymentMethod: 'BANK_TRANSFER',
      total: 9000,
      deposit: 900,
      settingsId: (await getSettings(db)).id,
      holdExpiresAt: new Date('2099-01-01T00:00:00Z'),
      lines: {
        create: {
          type: 'EQUIPMENT_SALE',
          refId: randomUUID(),
          nameAtBooking: 'Lamp',
          qty: 2,
          unitPrice: 4500,
          total: 9000,
        },
      },
      ...data,
    },
  });

describe('the code by email', () => {
  it('gives a proof that makes one booking', async () => {
    const proof = await getProof();
    expect(await claimGuestProof(db, { email, proof })).toBeNull();
    await expect(claimGuestProof(db, { email, proof })).rejects.toThrow('confirm your email');
  });

  it('keeps the proof when the booking fails', async () => {
    const proof = await getProof();
    const failed = db.$transaction(async (tx) => {
      await claimGuestProof(tx, { email, proof });
      throw new Error('Sold out');
    });
    await expect(failed).rejects.toThrow('Sold out');
    await expect(claimGuestProof(db, { email, proof })).resolves.toBeNull();
  });

  it('makes one booking when two are sent at once', async () => {
    const proof = await getProof();
    const claims = [1, 2].map(() => db.$transaction((tx) => claimGuestProof(tx, { email, proof })));
    const results = await Promise.allSettled(claims);
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('is only good for its own email and for one hour', async () => {
    const proof = await getProof();
    const other = `other-${email}`;
    await expect(claimGuestProof(db, { email: other, proof })).rejects.toThrow();
    await expect(claimGuestProof(db, { email, proof: 'made-up' })).rejects.toThrow();
    await expire();
    await expect(claimGuestProof(db, { email, proof })).rejects.toThrow();
  });

  it('works once, and only the newest', async () => {
    const first = await askCode();
    const second = await askCode();
    if (first !== second) await post('/guest/code/check', { email, code: first }).expect(400);
    await post('/guest/code/check', { email, code: second }).expect(200);
    await post('/guest/code/check', { email, code: second }).expect(400);
  });

  it('stops after 5 wrong tries, also when they come at once', async () => {
    const code = await askCode();
    const guess = () => checkGuestCode(db, { email, code: wrong(code) }).catch(String);
    const answers = await Promise.all(Array.from({ length: 8 }, guess));
    expect(answers.filter((answer) => answer.includes('not correct'))).toHaveLength(5);
    await post('/guest/code/check', { email, code }).expect(400);
  });

  it('expires', async () => {
    const code = await askCode();
    await expire();
    await post('/guest/code/check', { email, code }).expect(400);
  });

  it('is sent at most 3 times in 15 minutes', async () => {
    const answers = await Promise.all([1, 2, 3, 4].map(() => post('/guest/code', { email })));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 200, 200, 429]);
    expect(sent()).toHaveLength(3);
  });

  it('is never saved as text', async () => {
    const code = await askCode();
    const saved = await db.guestCode.findFirstOrThrow({ where: { email } });
    expect(saved.codeHash).not.toContain(code);
    expect(await db.queuedEmail.count({ where: { to: email } })).toBe(0);
  });

  it('deletes old codes', async () => {
    const old = await db.guestCode.create({
      data: {
        email: `old-${email}`,
        codeHash: 'x',
        expiresAt: new Date(),
        createdAt: new Date(Date.now() - 25 * 3_600_000),
      },
    });
    await askCode();
    expect(await db.guestCode.findUnique({ where: { id: old.id } })).toBeNull();
  });
});

describe('the private link', () => {
  it('opens the booking without the email or phone', async () => {
    const { id, reference } = await book();
    await sendBookingLink(options, id);
    const { body } = await post('/guest/booking', { token: lastToken() }).expect(200);
    expect(guestBookingSchema.strict().parse(body)).toMatchObject({
      reference,
      status: 'PENDING',
      total: 9000,
      holdExpiresAt: '2099-01-01T00:00:00.000Z',
      lines: [{ name: 'Lamp', start: null, qty: 2, total: 9000 }],
    });
    expect(JSON.stringify(body)).not.toContain(email);
  });

  it('opens only its own booking, until it expires', async () => {
    const [mine, other] = [await book(), await book({ customerEmail: `other-${email}` })];
    await sendBookingLink(options, mine.id);
    const token = lastToken();
    const { body } = await post('/guest/booking', { token }).expect(200);
    expect(body.reference).toBe(mine.reference);
    for (const bad of [other.id, mine.id, mine.reference, 'x'.repeat(43)]) {
      await post('/guest/booking', { token: bad }).expect(404);
    }
    await db.bookingLink.updateMany({
      where: { bookingId: mine.id },
      data: { expiresAt: new Date() },
    });
    await post('/guest/booking', { token }).expect(404);
  });

  it('can be asked for again, but not without end', async () => {
    const { id, reference } = await book();
    await sendBookingLink(options, id);
    const first = lastToken();
    await post('/guest/booking/link', { reference, email }).expect(200);
    await vi.waitFor(() => expect(sent()).toHaveLength(2), 5000);
    for (const token of [first, lastToken()]) {
      await post('/guest/booking', { token }).expect(200);
    }
    await sendBookingLink(options, id);
    await sendBookingLink(options, id);
    expect(sent()).toHaveLength(3);
  });

  it('does not show whether a booking exists', async () => {
    const { reference } = await book();
    const stranger = `stranger-${email}`;
    const wrongEmail = await post('/guest/booking/link', { reference, email: stranger });
    const unknown = await post('/guest/booking/link', { reference: 'no-such', email });
    expect([wrongEmail.status, unknown.status]).toEqual([200, 200]);
    expect(wrongEmail.body).toEqual(unknown.body);
    expect([...sent(stranger), ...sent()]).toHaveLength(0);
  });
});

describe('an account with the same email', () => {
  const signUp = async () => {
    const browser = request.agent(app);
    const input = { name: 'Test Person', email, password: 'Night-sky-42' };
    const { body } = await browser.post('/api/v1/auth/register').send(input).expect(201);
    await vi.waitFor(() => expect(sent().at(-1)?.subject).toBe('Confirm your email'), 5000);
    const token = sent().at(-1)?.text.split('#')[1]?.split('\n')[0];
    const confirm = () => browser.post('/api/v1/me/verify-email').send({ token }).expect(200);
    return { userId: body.user.id as string, confirm };
  };
  const ownerOf = async (id: string) =>
    (await db.booking.findUniqueOrThrow({ where: { id } })).userId;

  it('gets the bookings after the email is confirmed, and not before', async () => {
    const mine = await book();
    const other = await book({ customerEmail: `other-${email}` });
    const { userId, confirm } = await signUp();
    expect(await ownerOf(mine.id)).toBeNull();
    await confirm();
    expect(await ownerOf(mine.id)).toBe(userId);
    expect(await ownerOf(other.id)).toBeNull();
  });

  it('gets them after a password reset too, which also proves the email', async () => {
    const mine = await book();
    const { userId } = await signUp();
    await post('/auth/forgot-password', { email }).expect(200);
    await vi.waitFor(() => expect(sent().at(-1)?.subject).toBe('Reset your password'), 5000);
    const token = sent().at(-1)?.text.split('#')[1]?.split('\n')[0];
    await post('/auth/reset-password', { token, password: 'Morning-sun-43' }).expect(200);
    expect(await ownerOf(mine.id)).toBe(userId);
  });

  it('gets later bookings too, but only when the email was confirmed', async () => {
    const { userId, confirm } = await signUp();
    expect(await claimGuestProof(db, { email, proof: await getProof() })).toBeNull();
    await confirm();
    expect(await claimGuestProof(db, { email, proof: await getProof() })).toBe(userId);
  });
});

it('saves the email and phone in one format', () => {
  const details = { name: ' Nimal ', email: ' Nimal@Example.com', phone: '077 123 4567' };
  expect(guestDetailsSchema.parse(details)).toEqual({
    name: 'Nimal',
    email: 'nimal@example.com',
    phone: '+94771234567',
  });
  expect(guestDetailsSchema.safeParse({ ...details, phone: '' }).success).toBe(false);
});
