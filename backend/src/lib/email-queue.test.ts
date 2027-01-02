import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, logger } from '../../test/app.js';
import { queueEmail, sendDueEmails, startEmailQueue } from './email-queue.js';
import { type Email, EmailError, type SendEmail } from './mailer.js';

let to = '';
let email: Email;
let sent: { email: Email; key?: string }[] = [];
/** Fails only for this test's address, so other emails in the table do not matter. */
let problem: Error | undefined;
const sendEmail: SendEmail = async (email, key) => {
  if (email.to !== to) return;
  sent.push({ email, key });
  if (problem) throw problem;
};
const options = { db, logger, sendEmail };

beforeEach(() => {
  to = `${randomUUID()}@example.com`;
  email = { to, subject: 'Booking received', text: 'Thank you' };
  sent = [];
  problem = undefined;
});
afterAll(() => db.$disconnect());

const saved = () => db.queuedEmail.findFirst({ where: { to } });
const minutesLeft = async () =>
  Math.round((((await saved())?.nextTryAt?.getTime() ?? NaN) - Date.now()) / 60_000);
const makeDue = () =>
  db.queuedEmail.updateMany({
    where: { to, nextTryAt: { not: null } },
    data: { nextTryAt: new Date(0) },
  });

describe('queued emails', () => {
  it('are sent once and then deleted', async () => {
    await queueEmail(db, { ...email, html: '<p>Thank you</p>' });
    const id = (await saved())?.id;
    await sendDueEmails(options);
    await sendDueEmails(options);
    expect(sent).toEqual([{ email: { ...email, html: '<p>Thank you</p>' }, key: id }]);
    expect(await saved()).toBeNull();
  });

  it('are not sent when the change is undone', async () => {
    const failed = db.$transaction(async (tx) => {
      await queueEmail(tx, email);
      throw new Error('the booking failed');
    });
    await expect(failed).rejects.toThrow('the booking failed');
    await sendDueEmails(options);
    expect(sent).toHaveLength(0);
  });

  it('are sent once when two servers look at the same moment', async () => {
    for (let i = 0; i < 10; i++) await queueEmail(db, { ...email, subject: `Email ${i}` });
    await Promise.all([1, 2, 3, 4].map(() => sendDueEmails(options)));
    expect(sent.map(({ email }) => email.subject).sort()).toEqual(
      Array.from({ length: 10 }, (_, i) => `Email ${i}`),
    );
  });
});

describe('a failed email', () => {
  it('is tried again later, with the same key', async () => {
    problem = new Error('email service is down');
    await queueEmail(db, email);
    await sendDueEmails(options);
    await sendDueEmails(options);
    expect(sent).toHaveLength(1);
    expect(await saved()).toMatchObject({ tries: 1, lastError: 'Error: email service is down' });
    expect(await minutesLeft()).toBe(1);

    problem = undefined;
    await makeDue();
    await sendDueEmails(options);
    expect(sent).toHaveLength(2);
    expect(sent[1]?.key).toBe(sent[0]?.key);
    expect(await saved()).toBeNull();
  });

  it('waits longer each time and stops within a day', async () => {
    problem = new Error('email service is down');
    await queueEmail(db, email);
    const waits: number[] = [];
    for (let i = 0; i < 9; i++) {
      await sendDueEmails(options);
      waits.push(await minutesLeft());
      await makeDue();
    }
    expect(waits).toEqual([1, 5, 15, 60, 180, 360, 720, NaN, NaN]);
    expect(waits.slice(0, 7).reduce((a, b) => a + b)).toBeLessThan(24 * 60);
    expect(sent).toHaveLength(8);
    expect(await saved()).toMatchObject({
      tries: 8,
      nextTryAt: null,
      lastTryAt: expect.any(Date) as Date,
    });
  });

  it('is not repeated when it can never work, and does not block the next one', async () => {
    problem = new EmailError('422 wrong address', false);
    await queueEmail(db, email);
    await sendDueEmails(options);
    expect(await saved()).toMatchObject({ nextTryAt: null, lastError: 'Error: 422 wrong address' });

    problem = undefined;
    await queueEmail(db, { ...email, subject: 'Next' });
    await sendDueEmails(options);
    expect(sent.map(({ email }) => email.subject)).toEqual(['Booking received', 'Next']);
  });
});

describe('the background job', () => {
  it('sends what was waiting, then new emails shortly after they are saved', async () => {
    await queueEmail(db, { ...email, subject: 'Before the start' });
    const stop = startEmailQueue(options);
    try {
      await vi.waitFor(() => expect(sent).toHaveLength(1), 3000);
      await db.$transaction(async (tx) => {
        await queueEmail(tx, { ...email, subject: 'Slow booking' });
        // The first look comes too early here, so it must look again.
        await new Promise((resolve) => setTimeout(resolve, 1500));
        expect(sent).toHaveLength(1);
      });
      await vi.waitFor(() => expect(sent).toHaveLength(2), 3000);
    } finally {
      await stop();
    }
    await queueEmail(db, { ...email, subject: 'After the stop' });
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(sent.map(({ email }) => email.subject)).toEqual(['Before the start', 'Slow booking']);
  });

  it('finishes the email it is sending before it stops', async () => {
    let finish = () => {};
    const slow: SendEmail = async (email, key) => {
      await sendEmail(email, key);
      if (email.to === to) await new Promise<void>((resolve) => (finish = resolve));
    };
    await queueEmail(db, email);
    await queueEmail(db, { ...email, subject: 'Next' });
    const stop = startEmailQueue({ ...options, sendEmail: slow });
    await vi.waitFor(() => expect(sent).toHaveLength(1), 3000);
    const stopping = stop();
    finish();
    await stopping;
    expect(sent).toHaveLength(1);
    expect(await db.queuedEmail.findMany({ where: { to } })).toMatchObject([{ subject: 'Next' }]);
  });

  it('keeps going after the database had a problem', async () => {
    const stop = startEmailQueue(options);
    const broken = vi.spyOn(db, '$queryRaw').mockRejectedValue(new Error('no connection'));
    try {
      await queueEmail(db, email);
      await vi.waitFor(() => expect(broken).toHaveBeenCalled(), 3000);
      broken.mockRestore();
      await vi.waitFor(() => expect(sent).toHaveLength(1), 5000);
    } finally {
      broken.mockRestore();
      await stop();
    }
  });
});
