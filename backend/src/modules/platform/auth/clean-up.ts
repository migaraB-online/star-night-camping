import type { Logger } from '../../../lib/logger.js';
import type { Database } from '../../../lib/prisma.js';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** Long enough to see who did not get an email, and to call them. */
const KEEP_FAILED_EMAILS = 90 * DAY;

/**
 * Deletes what nobody can use any more: ended sessions, old email links, old sign-in attempts and
 * emails we gave up on long ago. Safe to run at any time, also twice at once.
 */
export async function deleteOldSignInData(db: Database, now = new Date()): Promise<void> {
  const ago = (ms: number) => new Date(now.getTime() - ms);
  // A session that was signed out stays until its end, so a stolen token is still noticed.
  await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
  // Links also count how many we sent in the last minutes, so keep them a little longer.
  await db.emailToken.deleteMany({ where: { expiresAt: { lt: ago(DAY) } } });
  await db.signInAttempt.deleteMany({ where: { lastAt: { lt: ago(DAY) } } });
  await db.queuedEmail.deleteMany({
    where: { nextTryAt: null, createdAt: { lt: ago(KEEP_FAILED_EMAILS) } },
  });
}

/** Cleans up now and then once a day. Returns a function that stops it. */
export function startCleanUp({ db, logger }: { db: Database; logger: Logger }) {
  let running: Promise<void> | undefined;
  const run = () => {
    running ??= deleteOldSignInData(db)
      .catch((error: unknown) => logger.error({ err: error }, 'Could not delete old sign-in data'))
      .finally(() => {
        running = undefined;
      });
  };
  run();
  const timer = setInterval(run, DAY);
  return async () => {
    clearInterval(timer);
    await running;
  };
}
