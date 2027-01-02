import { Prisma, type QueuedEmail } from '../generated/prisma/client.js';
import type { Logger } from './logger.js';
import { type Email, EmailError, type SendEmail } from './mailer.js';
import type { Database, Transaction } from './prisma.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Minutes to wait after each failed try. Ends within 24 hours, while a key still stops doubles. */
const RETRY_AFTER = [1, 5, 15, 60, 180, 360, 720];

/** Longer than a transaction may take, so we also see an email that is saved a little later. */
const WATCH = 6 * SECOND;
/** Rarely, so that a small database can sleep when nothing happens. */
const LONGEST_SLEEP = 30 * MINUTE;

let wake = () => {};

/**
 * Saves an email to send. Call it in the transaction that makes the change: the email goes out a
 * moment after that is saved, and not at all if it fails. It is tried again for almost a day, also
 * after a restart, so a problem with emails never breaks a booking.
 *
 * Never put a secret link or code in it, because the text is saved until it is sent.
 */
export async function queueEmail(
  tx: Transaction,
  { to, subject, text, html }: Email,
): Promise<void> {
  await tx.queuedEmail.create({ data: { to, subject, text, html } });
  wake();
}

interface QueueOptions {
  db: Database;
  sendEmail: SendEmail;
  logger: Logger;
}

/**
 * Takes the next email that is due, and sets its next try before sending. So two servers never take
 * the same one, and it is not lost when a server stops halfway. No next try means this is the last.
 */
async function takeNext(db: Database): Promise<QueuedEmail | undefined> {
  const [email] = await db.$queryRaw<QueuedEmail[]>`
    UPDATE "QueuedEmail"
    SET "tries" = "tries" + 1,
        "lastTryAt" = now(),
        "nextTryAt" = now() + (ARRAY[${Prisma.join(RETRY_AFTER)}]::int[])["tries" + 1] * interval '1 minute'
    WHERE "id" = (
      SELECT "id" FROM "QueuedEmail" WHERE "nextTryAt" <= now()
      ORDER BY "nextTryAt" LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING *`;
  return email;
}

/** Sends everything that is due, one at a time. */
export async function sendDueEmails(
  { db, sendEmail, logger }: QueueOptions,
  stopped = () => false,
): Promise<void> {
  while (!stopped()) {
    const email = await takeNext(db);
    if (!email) return;
    const { id, to, subject, text, html, tries } = email;
    try {
      await sendEmail({ to, subject, text, ...(html && { html }) }, id);
    } catch (error) {
      const neverWorks = error instanceof EmailError && !error.canRetry;
      const givenUp = neverWorks || !email.nextTryAt;
      // Emails we gave up on stay in the table, so we can see who did not get one.
      await db.queuedEmail.update({
        where: { id },
        data: { lastError: String(error), ...(givenUp && { nextTryAt: null }) },
      });
      logger[givenUp ? 'error' : 'warn'](
        { err: error, emailId: id, tries },
        givenUp ? 'Gave up on an email' : 'Could not send an email, will try again',
      );
      continue;
    }
    await db.queuedEmail.delete({ where: { id } });
  }
}

/** Starts sending queued emails in the background. Returns a function that stops it. */
export function startEmailQueue(options: QueueOptions): () => Promise<void> {
  const { db, logger } = options;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void> | undefined;
  let stopped = false;
  let watchUntil = 0;

  const checkIn = (ms: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => (running = check()), ms);
  };

  const check = async () => {
    let next = MINUTE;
    try {
      await sendDueEmails(options, () => stopped);
      const { _min } = await db.queuedEmail.aggregate({ _min: { nextTryAt: true } });
      const due = _min.nextTryAt ? _min.nextTryAt.getTime() - Date.now() : LONGEST_SLEEP;
      next = Math.min(Math.max(due, SECOND), LONGEST_SLEEP);
    } catch (error) {
      logger.error({ err: error }, 'Could not check the email queue');
    }
    running = undefined;
    checkIn(Date.now() < watchUntil ? SECOND : next);
  };

  wake = () => {
    watchUntil = Date.now() + WATCH;
    // A check that is running now plans the next one itself.
    if (!running) checkIn(SECOND);
  };
  checkIn(0);

  return async () => {
    stopped = true;
    wake = () => {};
    clearTimeout(timer);
    await running;
  };
}
