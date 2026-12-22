import { createHash } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { AppError } from '../../../lib/app-error.js';
import type { Database, Transaction } from '../../../lib/prisma.js';

const WINDOW = 15 * 60_000;

interface Limit {
  /** From this attempt on, each one makes the next wait longer. */
  slowFrom: number;
  /** From this attempt on, the wait is 15 minutes. */
  lockFrom: number;
}

/** One person guessing one account. */
const PER_ADDRESS: Limit = { slowFrom: 5, lockFrom: 10 };
/**
 * Many addresses guessing one account. It does not apply where this person signed in before,
 * so strangers cannot lock them out of their own account.
 */
const PER_ACCOUNT: Limit = { slowFrom: 100, lockFrom: 100 };

const waitAfter = (count: number, { slowFrom, lockFrom }: Limit) => {
  if (count >= lockFrom) return WINDOW;
  return count < slowFrom ? 0 : 5_000 * 2 ** (count - slowFrom);
};

const keyOf = (...parts: string[]) => createHash('sha256').update(parts.join('|')).digest('hex');
/** One IPv6 user has many addresses, so those count as one. */
export const addressKey = (email: string, ip: string) => keyOf(email, ipKeyGenerator(ip));
const keysFor = (email: string, ip: string) => ({
  address: addressKey(email, ip),
  account: keyOf(email),
});

const tooMany = (until: Date) => {
  const seconds = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));
  const wait = seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
  return new AppError('RATE_LIMITED', `Too many attempts. Please try again in ${wait}.`, {
    retryAfter: seconds,
  });
};

async function count(tx: Transaction, key: string, limit: Limit) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - WINDOW);
  // One statement, so attempts sent at the same moment are still counted one by one.
  const [row] = await tx.$queryRaw<{ count: number }[]>`
    INSERT INTO "SignInAttempt" ("key", "count", "lastAt") VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "SignInAttempt"."lastAt" < ${windowStart} THEN 1
                     ELSE "SignInAttempt"."count" + 1 END,
      "lastAt" = ${now}
    WHERE "SignInAttempt"."lockedUntil" IS NULL OR "SignInAttempt"."lockedUntil" <= ${now}
    RETURNING "count"`;
  if (!row) {
    const { lockedUntil } = await tx.signInAttempt.findUniqueOrThrow({ where: { key } });
    throw tooMany(lockedUntil ?? now);
  }
  const wait = waitAfter(row.count, limit);
  await tx.signInAttempt.update({
    where: { key },
    data: { lockedUntil: wait ? new Date(now.getTime() + wait) : null },
  });
}

/** Counts the attempt before the password is checked. Throws when it is too soon to try again. */
export async function countAttempt(db: Database, email: string, ip: string): Promise<void> {
  const keys = keysFor(email, ip);
  await db.$transaction(async (tx) => {
    await count(tx, keys.address, PER_ADDRESS);
    const known = await tx.session.findFirst({
      where: { addressKey: keys.address, user: { email } },
      select: { id: true },
    });
    if (!known) await count(tx, keys.account, PER_ACCOUNT);
  });
}

/** The password was right, so start again from zero. Old rows go at the same time. */
export async function clearAttempts(tx: Transaction, email: string, ip: string): Promise<void> {
  const { address, account } = keysFor(email, ip);
  await tx.signInAttempt.deleteMany({
    where: {
      OR: [
        { key: { in: [address, account] } },
        { lastAt: { lt: new Date(Date.now() - 2 * WINDOW) } },
      ],
    },
  });
}
