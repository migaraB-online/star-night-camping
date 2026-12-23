import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, db, origin, outbox } from '../../../../test/app.js';
import { claimLink, createLinkToken } from './email-links.js';
import { disableAccount } from './sessions.js';

const app = buildApp();
const oldPassword = 'Night-sky-42';
const newPassword = 'Morning-sun-43';
let email = '';

beforeEach(() => {
  // A new address each time, so a late email from another test cannot be mixed up with this one.
  email = `${randomUUID()}@example.com`;
});
afterAll(() => db.$disconnect());

const emails = (subject: string, to = email) =>
  outbox.filter((sent) => sent.to === to && sent.subject === subject);
/** Waits for the given number of emails and returns the token from the last one. */
const tokenFrom = async (subject: string, page: string, count = 1) => {
  await vi.waitFor(() => expect(emails(subject)).toHaveLength(count), 5000);
  const text = emails(subject).at(-1)?.text ?? '';
  const token = text.split(`${origin}/${page}#`)[1]?.split('\n')[0] ?? '';
  expect(token).toHaveLength(43);
  return token;
};
const verifyToken = (count = 1) => tokenFrom('Confirm your email', 'verify-email', count);
const resetToken = (count = 1) => tokenFrom('Reset your password', 'reset-password', count);

const register = async (address = email) => {
  const browser = request.agent(app);
  await browser
    .post('/api/v1/auth/register')
    .send({ name: 'Test Person', email: address, password: oldPassword })
    .expect(201);
  return browser;
};
const signIn = (password: string) =>
  request(app).post('/api/v1/auth/sign-in').send({ email, password });
const forgot = (address = email) =>
  request(app).post('/api/v1/auth/forgot-password').send({ email: address });
const reset = (token: string, password = newPassword) =>
  request(app).post('/api/v1/auth/reset-password').send({ token, password });
const verify = (browser: request.Agent, token: string) =>
  browser.post('/api/v1/me/verify-email').send({ token });
const isVerified = async (browser: request.Agent) =>
  (await browser.get('/api/v1/me').expect(200)).body.user.emailVerified;

describe('confirm email', () => {
  it('works once with the link from the email', async () => {
    const browser = await register();
    expect(await isVerified(browser)).toBe(false);
    const token = await verifyToken();
    await verify(browser, token).expect(200);
    expect(await isVerified(browser)).toBe(true);
    await verify(browser, token).expect(400);
  });

  it('expires after 24 hours', async () => {
    const browser = await register();
    const token = await verifyToken();
    const saved = await db.emailToken.findFirstOrThrow({ where: { user: { email } } });
    expect(saved.expiresAt.getTime() - saved.createdAt.getTime()).toBeCloseTo(86_400_000, -4);
    await db.emailToken.update({ where: { id: saved.id }, data: { expiresAt: new Date() } });
    await verify(browser, token).expect(400);
    expect(await isVerified(browser)).toBe(false);
  });

  it('only works for the account it was made for', async () => {
    await register();
    const token = await verifyToken();
    await request(app).post('/api/v1/me/verify-email').send({ token }).expect(401);

    const someoneElse = await register(`other-${email}`);
    await verify(someoneElse, token).expect(400);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).emailVerifiedAt).toBeNull();
  });

  it('can be sent again, but not without end', async () => {
    const browser = await register();
    await verifyToken();
    const again = () => browser.post('/api/v1/me/verify-email/resend');
    await again().expect(200);
    await again().expect(200);
    await again().expect(429);
    await verify(browser, await verifyToken(3)).expect(200);

    // Nothing left to confirm, so nothing is sent.
    await again().expect(200);
    expect(emails('Confirm your email')).toHaveLength(3);
  });

  it('does not stop someone from registering when the email fails', async () => {
    const broken = buildApp({
      sendEmail: async () => {
        throw new Error('email service is down');
      },
    });
    await request(broken)
      .post('/api/v1/auth/register')
      .send({ name: 'Test Person', email, password: oldPassword })
      .expect(201);
  });
});

describe('reset password', () => {
  it('sets the new password and signs out everywhere', async () => {
    const browser = await register();
    await forgot().expect(200);
    await reset(await resetToken()).expect(200);

    await browser.get('/api/v1/me').expect(401);
    await browser.post('/api/v1/auth/refresh').expect(401);
    await signIn(oldPassword).expect(401);
    const signedIn = await signIn(newPassword).expect(200);
    // The link came by email, so that proves the address too.
    expect(signedIn.body.user.emailVerified).toBe(true);
  });

  it('gives the same answer when there is no such account, and sends nothing', async () => {
    await register();
    const known = await forgot().expect(200);
    const unknown = await forgot(`nobody-${email}`).expect(200);
    expect(unknown.body).toEqual(known.body);
    await resetToken();
    expect(emails('Reset your password', `nobody-${email}`)).toHaveLength(0);
  });

  it('works once, even for two requests at the same moment', async () => {
    await register();
    await forgot().expect(200);
    const token = await resetToken();
    const results = await Promise.all([reset(token), reset(token, 'Other-pass-44')]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
    await reset(token).expect(400);
  });

  it('accepts only one of two different links used at the same moment', async () => {
    await register();
    const { id } = await db.user.findUniqueOrThrow({ where: { email } });
    for (let round = 0; round < 10; round++) {
      await db.emailToken.deleteMany({ where: { userId: id } });
      const tokens = [
        await createLinkToken(db, { id, email }, 'RESET_PASSWORD'),
        await createLinkToken(db, { id, email }, 'RESET_PASSWORD'),
      ];
      const results = await Promise.allSettled(
        tokens.map((token) =>
          db.$transaction((tx) => claimLink(tx, token ?? '', 'RESET_PASSWORD', id)),
        ),
      );
      const failed = results.filter((result) => result.status === 'rejected');
      expect(failed).toMatchObject([{ reason: { code: 'BAD_REQUEST' } }]);
    }
  });

  it('closes older links that were not used', async () => {
    await register();
    await forgot().expect(200);
    const first = await resetToken();
    await forgot().expect(200);
    await reset(await resetToken(2)).expect(200);
    await reset(first).expect(400);
  });

  it('expires after 1 hour', async () => {
    await register();
    await forgot().expect(200);
    const token = await resetToken();
    const where = { purpose: 'RESET_PASSWORD', user: { email } } as const;
    const saved = await db.emailToken.findFirstOrThrow({ where });
    expect(saved.expiresAt.getTime() - saved.createdAt.getTime()).toBeCloseTo(3_600_000, -4);
    await db.emailToken.updateMany({ where, data: { expiresAt: new Date() } });
    await reset(token).expect(400);
    await signIn(oldPassword).expect(200);
  });

  it('keeps the link when the new password is too weak', async () => {
    await register();
    await forgot().expect(200);
    const token = await resetToken();
    await reset(token, 'weak').expect(400);
    await reset(token).expect(200);
  });

  it('changes nothing when one part fails, so the link still works', async () => {
    await register();
    await forgot().expect(200);
    const token = await resetToken();
    await db.$executeRaw`
      CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$`;
    await db.$executeRaw`
      CREATE TRIGGER refuse BEFORE DELETE ON "SignInAttempt" EXECUTE FUNCTION refuse()`;
    try {
      await reset(token).expect(500);
    } finally {
      await db.$executeRaw`DROP FUNCTION refuse CASCADE`;
    }
    await signIn(oldPassword).expect(200);
    await reset(token).expect(200);
    await signIn(newPassword).expect(200);
  });

  it('does not accept a confirm link', async () => {
    await register();
    await reset(await verifyToken()).expect(400);
  });

  it('lets someone back in after too many wrong passwords', async () => {
    await register();
    for (let i = 0; i < 5; i++) await signIn('wrong').expect(401);
    await signIn(oldPassword).expect(429);
    await forgot().expect(200);
    await reset(await resetToken()).expect(200);
    await signIn(newPassword).expect(200);
  });

  it('does not work after the account was disabled', async () => {
    await register();
    await forgot().expect(200);
    const token = await resetToken();
    const before = await db.user.findUniqueOrThrow({ where: { email } });
    await db.$transaction((tx) => disableAccount(tx, before.id));
    await reset(token).expect(403);
    const after = await db.user.findUniqueOrThrow({ where: { email } });
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.emailVerifiedAt).toBeNull();
  });

  it('is not sent to a disabled account', async () => {
    await register();
    await db.user.update({ where: { email }, data: { isActive: false } });
    await forgot().expect(200);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(emails('Reset your password')).toHaveLength(0);
  });

  it('sends at most three emails in 15 minutes', async () => {
    await register();
    await Promise.all(Array.from({ length: 6 }, () => forgot().expect(200)));
    await resetToken(3);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(emails('Reset your password')).toHaveLength(3);
  });
});

it('leaves the name out of emails, because a stranger may have typed it', async () => {
  await register();
  await forgot().expect(200);
  await verifyToken();
  await resetToken();
  const sent = outbox.filter(({ to }) => to === email);
  expect(sent).toHaveLength(2);
  for (const { subject, text } of sent) expect(subject + text).not.toContain('Test Person');
});

it('saves only the hash of a link', async () => {
  await register();
  const token = await verifyToken();
  expect(JSON.stringify(await db.emailToken.findMany())).not.toContain(token);
});
