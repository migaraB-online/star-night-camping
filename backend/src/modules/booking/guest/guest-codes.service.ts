import { randomInt } from 'node:crypto';
import type { CheckGuestCodeInput } from '@star-night/shared';
import { AppError } from '../../../lib/app-error.js';
import type { SendEmail } from '../../../lib/mailer.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { hash, newSecret } from '../../platform/auth/sessions.js';

const MINUTE = 60_000;
const CODE_LIFETIME = 10 * MINUTE;
/** Enough to finish the checkout after typing the code */
const PROOF_LIFETIME = 60 * MINUTE;
/** With 3 codes in 15 minutes, a guess is right about once in 70,000 times. */
const MAX_TRIES = 5;
const MAX_CODES = 3;
const CODE_WINDOW = 15 * MINUTE;
const KEEP = 24 * 60 * MINUTE;

const codeHash = (email: string, code: string) => hash(`${email}:${code}`);

/** Sends a new code. Only the newest one works. */
export async function sendGuestCode(
  { db, sendEmail }: { db: Database; sendEmail: SendEmail },
  email: string,
): Promise<void> {
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  const now = Date.now();
  await db.$transaction(async (tx) => {
    // Requests sent at the same moment wait here, so the count is right.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`guest-code:${email}`}, 0))`;
    const recent = await tx.guestCode.count({
      where: { email, createdAt: { gt: new Date(now - CODE_WINDOW) } },
    });
    if (recent >= MAX_CODES) {
      throw new AppError(
        'RATE_LIMITED',
        'We already sent a few codes. Please check your spam folder, or try again in 15 minutes.',
      );
    }
    await tx.guestCode.deleteMany({ where: { createdAt: { lt: new Date(now - KEEP) } } });
    await tx.guestCode.create({
      data: {
        email,
        codeHash: codeHash(email, code),
        expiresAt: new Date(now + CODE_LIFETIME),
      },
    });
  });
  // Not through the queue, which would save the code as text.
  await sendEmail({
    to: email,
    subject: 'Your code for Star Night Camping',
    text: `Hello,

Your code is ${code}

Type it on the checkout page within 10 minutes. If you did not ask for this, you can ignore this email.`,
  });
}

const deadCode = () =>
  new AppError('BAD_REQUEST', 'This code does not work any more. Please ask for a new one.');

/** Returns a proof for claimGuestProof when the code is right. */
export async function checkGuestCode(
  db: Database,
  { email, code }: CheckGuestCodeInput,
): Promise<string> {
  const newest = await db.guestCode.findFirst({ where: { email }, orderBy: { createdAt: 'desc' } });
  if (!newest) throw deadCode();
  // Count first, in one statement, so guesses sent at the same moment are all counted.
  const { count } = await db.guestCode.updateMany({
    where: {
      id: newest.id,
      proofHash: null,
      tries: { lt: MAX_TRIES },
      expiresAt: { gt: new Date() },
    },
    data: { tries: { increment: 1 } },
  });
  if (!count) throw deadCode();
  if (newest.codeHash !== codeHash(email, code)) {
    throw new AppError('BAD_REQUEST', 'This code is not correct. Please check the email.');
  }

  const proof = newSecret();
  const saved = await db.guestCode.updateMany({
    where: { id: newest.id, proofHash: null },
    data: { proofHash: hash(proof), expiresAt: new Date(Date.now() + PROOF_LIFETIME) },
  });
  if (!saved.count) throw deadCode();
  return proof;
}

/**
 * Call this in the transaction that makes a booking without an account. It throws unless this
 * email was confirmed with a code. Each proof makes one booking, so look for the `checkoutKey`
 * first: a second click must get the booking that is already there.
 *
 * Returns the `userId` to save with the booking. That is the account with this email, or null.
 */
export async function claimGuestProof(
  tx: Transaction,
  { email, proof }: { email: string; proof: string },
): Promise<string | null> {
  const now = new Date();
  const { count } = await tx.guestCode.updateMany({
    where: { email, proofHash: hash(proof), usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  if (!count) {
    throw new AppError('BAD_REQUEST', 'Please confirm your email again with a new code.');
  }
  // An account that never confirmed this email may belong to someone else.
  const account = await tx.user.findFirst({
    where: { email, emailVerifiedAt: { not: null } },
    select: { id: true },
  });
  return account?.id ?? null;
}
