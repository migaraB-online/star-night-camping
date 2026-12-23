import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, origin } from '../../../../test/app.js';
import { disableAccount, REUSE_GRACE } from './sessions.js';

const app = buildApp();
const password = 'Night-sky-42';
const person = { name: 'Test Person', email: 'person@example.com', password };

// Other tests leave people in the audit log, and those can never be deleted.
const nobodyInTheLog = { where: { auditLogs: { none: {} } } };

beforeEach(async () => {
  await db.user.deleteMany(nobodyInTheLog);
  await db.session.deleteMany();
  await db.signInAttempt.deleteMany();
});
afterAll(() => db.$disconnect());

const newBrowser = () => request.agent(app);
const cookiesOf = (res: request.Response) => {
  const header: unknown = res.headers['set-cookie'];
  return Array.isArray(header) ? header.map(String) : [];
};
const cookieValue = (res: request.Response, name: string) =>
  cookiesOf(res)
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(';')[0] ?? '';

const register = async (browser = newBrowser()) => {
  const res = await browser.post('/api/v1/auth/register').send(person).expect(201);
  return { browser, res };
};
const signIn = (body: object, browser = newBrowser()) =>
  browser.post('/api/v1/auth/sign-in').send(body);
const refreshWith = (cookie: string) =>
  request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);

const openSessions = () => db.session.count({ where: { revokedAt: null } });
/** Moves every refresh so far past the time in which a second use is allowed. */
const longAgo = () =>
  db.sessionToken.updateMany({
    where: { usedAt: { not: null } },
    data: { usedAt: new Date(Date.now() - REUSE_GRACE - 1000) },
  });

describe('register', () => {
  it('creates a customer and signs them in', async () => {
    const { browser, res } = await register();
    expect(res.body.user).toMatchObject({ email: person.email, role: 'CUSTOMER' });
    expect(res.text).not.toContain('assword');

    const me = await browser.get('/api/v1/me').expect(200);
    expect(me.body.user.name).toBe(person.name);
  });

  it('ignores a role sent by the browser', async () => {
    const res = await newBrowser()
      .post('/api/v1/auth/register')
      .send({ ...person, role: 'OWNER' })
      .expect(201);
    expect(res.body.user.role).toBe('CUSTOMER');
  });

  it('refuses the same email with other capital letters', async () => {
    await register();
    await newBrowser()
      .post('/api/v1/auth/register')
      .send({ ...person, email: 'PERSON@Example.com' })
      .expect(409);
    expect(await db.user.count({ where: { email: person.email } })).toBe(1);
  });

  it.each(['Short-1', 'no-numbers-here', '12345678-', 'NoSymbol123'])(
    'refuses the weak password %s',
    async (weak) => {
      const res = await newBrowser()
        .post('/api/v1/auth/register')
        .send({ ...person, password: weak })
        .expect(400);
      expect(res.body.error.details[0].path).toBe('password');
    },
  );

  it('stores neither the password nor the tokens', async () => {
    const { res } = await register();
    const saved = JSON.stringify([
      await db.user.findMany(),
      await db.session.findMany(),
      await db.sessionToken.findMany(),
    ]);
    expect(saved).not.toContain(password);
    for (const name of ['snc_access', 'snc_refresh']) {
      const secret = cookieValue(res, name).split('.')[1];
      expect(secret).toHaveLength(43);
      expect(saved).not.toContain(secret);
    }
  });
});

describe('cookies', () => {
  it('cannot be read by page scripts', async () => {
    const { res } = await register();
    expect(cookiesOf(res)).toHaveLength(2);
    for (const cookie of cookiesOf(res)) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
    }
  });

  it('are only sent over https in production', async () => {
    const live = buildApp({ env: { NODE_ENV: 'production', WEB_ORIGINS: [origin] } });
    const res = await request(live).post('/api/v1/auth/register').send(person).expect(201);
    for (const cookie of cookiesOf(res)) expect(cookie).toMatch(/Secure/);
  });
});

describe('sign in', () => {
  it('accepts the right password with any capital letters in the email', async () => {
    await register();
    const res = await signIn({ email: 'Person@Example.com', password }).expect(200);
    expect(res.body.user.email).toBe(person.email);
  });

  it('gives the same answer for a wrong email and a wrong password', async () => {
    await register();
    const wrongPassword = await signIn({ email: person.email, password: 'wrong' }).expect(401);
    const wrongEmail = await signIn({ email: 'nobody@example.com', password }).expect(401);
    expect(wrongPassword.body).toEqual(wrongEmail.body);
  });

  it('refuses a disabled account, and turning it on again does not bring back old sessions', async () => {
    const { browser, res } = await register();
    await db.$transaction((tx) => disableAccount(tx, res.body.user.id));
    await signIn({ email: person.email, password }).expect(403);
    await browser.get('/api/v1/me').expect(401);

    await db.user.updateMany({ data: { isActive: true } });
    await browser.get('/api/v1/me').expect(401);
    await refreshWith(cookieValue(res, 'snc_refresh')).expect(401);
    await signIn({ email: person.email, password }).expect(200);
  });

  it('ends the session this browser had before', async () => {
    const { browser } = await register();
    await signIn({ email: person.email, password }, browser).expect(200);
    expect(await db.session.count({ where: { revokedAt: null } })).toBe(1);
  });
});

describe('failed attempts', () => {
  const wrong = { email: person.email, password: 'wrong' };
  const wait = () => db.signInAttempt.updateMany({ data: { lockedUntil: new Date(0) } });

  it('are slowed down and then locked, even for the right password', async () => {
    await register();
    for (let i = 0; i < 5; i++) await signIn(wrong).expect(401);
    const slowed = await signIn(wrong).expect(429);
    expect(slowed.body.error.details.retryAfter).toBeLessThanOrEqual(5);

    for (let i = 5; i < 10; i++) {
      await wait();
      await signIn(wrong).expect(401);
    }
    const locked = await signIn({ email: person.email, password }).expect(429);
    expect(locked.body.error.message).toContain('15 minutes');
  });

  it('are counted one by one when sent at the same time', async () => {
    await register();
    const results = await Promise.all(Array.from({ length: 15 }, () => signIn(wrong)));
    expect(results.filter((res) => res.status === 401)).toHaveLength(5);
    expect(results.filter((res) => res.status === 429)).toHaveLength(10);
  });

  describe('from different addresses', () => {
    // Only in production does the app read the address that the proxy reports.
    const live = buildApp({ env: { NODE_ENV: 'production', WEB_ORIGINS: [origin] } });
    const from = (ip: string, path: string, body: object) =>
      request(live).post(`/api/v1/auth/${path}`).set('X-Forwarded-For', ip).send(body);

    it('cannot lock someone out where they signed in before', async () => {
      await from('203.0.113.1', 'register', person).expect(201);
      for (let i = 0; i < 99; i += 4) {
        const tries = [0, 1, 2, 3].map((n) => from(`198.51.100.${i + n}`, 'sign-in', wrong));
        await Promise.all(tries);
      }
      const right = { email: person.email, password };
      await from('192.0.2.1', 'sign-in', right).expect(429);
      await from('203.0.113.1', 'sign-in', right).expect(200);
    });

    it('count as one for an IPv6 user', async () => {
      for (let i = 1; i <= 5; i++) await from(`2001:db8:1:1::${i}`, 'sign-in', wrong).expect(401);
      await from('2001:db8:1:1::6', 'sign-in', wrong).expect(429);
      await from('2001:db8:2:1::1', 'sign-in', wrong).expect(401);
    });
  });

  it('look the same when the account does not exist', async () => {
    for (let i = 0; i < 5; i++) await signIn(wrong).expect(401);
    await signIn(wrong).expect(429);
  });

  it('are forgotten after the right password', async () => {
    await register();
    for (let i = 0; i < 4; i++) await signIn(wrong).expect(401);
    await signIn({ email: person.email, password }).expect(200);
    for (let i = 0; i < 4; i++) await signIn(wrong).expect(401);
  });
});

describe('staying signed in', () => {
  it('refreshes after the short token runs out', async () => {
    const { browser } = await register();
    await db.sessionToken.updateMany({ data: { accessExpiresAt: new Date(0) } });
    await browser.get('/api/v1/me').expect(401);
    await browser.post('/api/v1/auth/refresh').expect(200);
    const me = await browser.get('/api/v1/me').expect(200);
    expect(me.body.user.email).toBe(person.email);
  });

  it('allows two tabs to refresh at the same moment, whichever answer arrives last', async () => {
    for (const last of [0, 1]) {
      await db.user.deleteMany(nobodyInTheLog);
      const { res } = await register();
      const cookie = cookieValue(res, 'snc_refresh');
      const answers = [await refreshWith(cookie), await refreshWith(cookie)];
      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      await longAgo();

      // The browser keeps the cookies of the last answer and goes on with those.
      const kept = answers[last] as request.Response;
      await request(app)
        .get('/api/v1/me')
        .set('Cookie', cookieValue(kept, 'snc_access'))
        .expect(200);
      const next = await refreshWith(cookieValue(kept, 'snc_refresh')).expect(200);
      await longAgo();
      await refreshWith(cookieValue(next, 'snc_refresh')).expect(200);

      // The pair that was thrown away counts as stolen if someone uses it later.
      await longAgo();
      await refreshWith(cookieValue(answers[1 - last] as request.Response, 'snc_refresh')).expect(
        401,
      );
      expect(await openSessions()).toBe(0);
    }
  });

  it('allows two refreshes in parallel', async () => {
    const { res } = await register();
    const cookie = cookieValue(res, 'snc_refresh');
    const answers = await Promise.all([refreshWith(cookie), refreshWith(cookie)]);
    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
  });

  it('ends every session when an old refresh token is used again', async () => {
    const { res } = await register();
    const old = cookieValue(res, 'snc_refresh');
    const next = cookieValue(await refreshWith(old).expect(200), 'snc_refresh');
    await signIn({ email: person.email, password }).expect(200);
    await longAgo();

    await refreshWith(old).expect(401);
    await refreshWith(next).expect(401);
    expect(await openSessions()).toBe(0);
  });

  it('treats a broken cookie as signed out and leaves real sessions alone', async () => {
    const { res } = await register();
    const [id] = cookieValue(res, 'snc_access').replace('snc_access=', '').split('.');
    const secret = 'x'.repeat(43);
    for (const token of ['rubbish', `${'-'.repeat(36)}.${secret}`, `${id}.${secret}`]) {
      const me = await request(app).get('/api/v1/me').set('Cookie', `snc_access=${token}`);
      expect(me.body).toEqual({ user: null });
      await refreshWith(`snc_refresh=${token}`).expect(401);
      await request(app)
        .post('/api/v1/auth/sign-out')
        .set('Cookie', `snc_refresh=${token}`)
        .expect(200);
    }
    expect(await openSessions()).toBe(1);
  });

  it('stops after 30 days', async () => {
    const { browser } = await register();
    await db.session.updateMany({ data: { expiresAt: new Date(0) } });
    await browser.post('/api/v1/auth/refresh').expect(401);
  });
});

describe('sign out', () => {
  it('ends the session on the server', async () => {
    const { browser, res } = await register();
    await browser.post('/api/v1/auth/sign-out').expect(200);
    const me = await browser.get('/api/v1/me').expect(200);
    expect(me.body).toEqual({ user: null });

    // Copies of the old cookies do not work either.
    await refreshWith(cookieValue(res, 'snc_refresh')).expect(401);
    await request(app)
      .get('/api/v1/me')
      .set('Cookie', `${cookieValue(res, 'snc_access')}; ${cookieValue(res, 'snc_refresh')}`)
      .expect(401);
  });

  it('works with an older cookie too', async () => {
    const { res } = await register();
    const first = cookieValue(res, 'snc_refresh');
    const second = cookieValue(await refreshWith(first).expect(200), 'snc_refresh');
    await refreshWith(second).expect(200);
    await request(app).post('/api/v1/auth/sign-out').set('Cookie', first).expect(200);
    expect(await openSessions()).toBe(0);
  });

  it('works when nobody is signed in', async () => {
    await newBrowser().post('/api/v1/auth/sign-out').expect(200);
  });
});

describe('requests from other websites', () => {
  it('cannot change anything', async () => {
    for (const other of ['https://evil.example', 'null']) {
      await newBrowser()
        .post('/api/v1/auth/register')
        .set('Origin', other)
        .send(person)
        .expect(403);
    }
    await newBrowser().post('/api/v1/auth/register').set('Origin', origin).send(person).expect(201);
  });
});
