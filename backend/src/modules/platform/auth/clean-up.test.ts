import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, logger } from '../../../../test/app.js';
import { deleteOldSignInData, startCleanUp } from './clean-up.js';

const DAY = 24 * 60 * 60_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

const clear = async () => {
  await db.user.deleteMany({ where: { email: { endsWith: '@clean-up.example.com' } } });
  await db.signInAttempt.deleteMany();
  await db.queuedEmail.deleteMany();
};
let userId = '';
beforeEach(async () => {
  await clear();
  const user = await db.user.create({
    data: { name: 'Nimal', email: `${randomUUID()}@clean-up.example.com`, passwordHash: 'x' },
  });
  userId = user.id;
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const addSession = (name: string, expiresAt: Date, revokedAt?: Date) =>
  db.session.create({
    data: {
      userId,
      addressKey: name,
      expiresAt,
      revokedAt,
      tokens: {
        create: { accessHash: 'a', refreshHash: 'r', accessExpiresAt: expiresAt },
      },
    },
  });

describe('old sign-in data', () => {
  it('deletes ended sessions with their tokens and keeps the others', async () => {
    await addSession('ended', daysFromNow(-1));
    await addSession('open', daysFromNow(5));
    await addSession('signed out', daysFromNow(5), new Date());

    await deleteOldSignInData(db);

    const left = await db.session.findMany({ where: { userId }, include: { tokens: true } });
    expect(left.map(({ addressKey }) => addressKey).sort()).toEqual(['open', 'signed out']);
    expect(await db.sessionToken.count({ where: { session: { userId } } })).toBe(2);
    expect(await db.user.count({ where: { id: userId } })).toBe(1);
  });

  it('deletes email links a day after they ended', async () => {
    for (const [tokenHash, days] of [
      ['old', -2],
      ['just ended', -0.5],
      ['works', 1],
    ] as const) {
      await db.emailToken.create({
        data: {
          userId,
          purpose: 'VERIFY_EMAIL',
          tokenHash: `${userId} ${tokenHash}`,
          expiresAt: daysFromNow(days),
        },
      });
    }
    await deleteOldSignInData(db);
    const left = await db.emailToken.findMany({ where: { userId }, orderBy: { expiresAt: 'asc' } });
    expect(left.map(({ tokenHash }) => tokenHash)).toEqual([
      `${userId} just ended`,
      `${userId} works`,
    ]);
  });

  it('deletes old attempts, but keeps a lock that still counts', async () => {
    await db.signInAttempt.createMany({
      data: [
        { key: 'old', count: 3, lastAt: daysFromNow(-2) },
        { key: 'locked', count: 10, lastAt: new Date(), lockedUntil: daysFromNow(0.01) },
      ],
    });
    await deleteOldSignInData(db);
    expect(await db.signInAttempt.findMany({ select: { key: true } })).toEqual([{ key: 'locked' }]);
  });

  it('deletes only emails we gave up on 90 days ago', async () => {
    const old = { to: 'nimal@example.com', text: 'Hello', createdAt: daysFromNow(-120) };
    await db.queuedEmail.createMany({
      data: [
        { ...old, subject: 'gave up long ago', nextTryAt: null, lastTryAt: daysFromNow(-91) },
        { ...old, subject: 'gave up', nextTryAt: null, lastTryAt: daysFromNow(-2) },
        { ...old, subject: 'waiting', lastTryAt: daysFromNow(-91) },
      ],
    });
    await deleteOldSignInData(db);
    const left = await db.queuedEmail.findMany({ orderBy: { subject: 'asc' } });
    expect(left.map(({ subject }) => subject)).toEqual(['gave up', 'waiting']);
  });
});

it('cleans up when the server starts, and a problem does not stop the server', async () => {
  await addSession('ended', daysFromNow(-1));
  await startCleanUp({ db, logger })();
  expect(await db.session.count({ where: { userId } })).toBe(0);

  const error = vi.spyOn(logger, 'error');
  vi.spyOn(db.session, 'deleteMany').mockRejectedValue(new Error('no database'));
  await startCleanUp({ db, logger })();
  expect(error).toHaveBeenCalledOnce();
});
