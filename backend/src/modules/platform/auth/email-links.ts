import { AppError } from '../../../lib/app-error.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import type { EmailTokenPurpose } from '../../../generated/prisma/client.js';
import { hash, newSecret } from './sessions.js';

const HOUR = 60 * 60_000;
export const LINK_LIFETIME: Record<EmailTokenPurpose, number> = {
  VERIFY_EMAIL: 24 * HOUR,
  RESET_PASSWORD: HOUR,
};
/** New staff may not read their email the same day. */
export const STAFF_LINK_LIFETIME = 72 * HOUR;

/** So nobody can fill someone's inbox. */
const MAX_LINKS = 3;
const LINK_WINDOW = 15 * 60_000;

/**
 * Makes a token for an email link, or returns null when this user was sent too many already. Send it
 * to exactly the email given here: when the account has a new one by now, there is no token either.
 */
export async function createLinkToken(
  db: Database,
  { id: userId, email }: { id: string; email: string },
  purpose: EmailTokenPurpose,
  lifetime = LINK_LIFETIME[purpose],
): Promise<string | null> {
  return db.$transaction(async (tx) => {
    // Requests sent at the same moment wait here, so the count is right.
    const [same] = await tx.$queryRaw<unknown[]>`
      SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid AND "email" = ${email} FOR UPDATE`;
    if (!same) return null;
    const now = Date.now();
    const recent = await tx.emailToken.count({
      where: { userId, purpose, createdAt: { gt: new Date(now - LINK_WINDOW) } },
    });
    if (recent >= MAX_LINKS) return null;

    await tx.emailToken.deleteMany({
      where: { userId, purpose, expiresAt: { lt: new Date(now) } },
    });
    const token = newSecret();
    await tx.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hash(token),
        expiresAt: new Date(now + lifetime),
      },
    });
    return token;
  });
}

export const deadLink = () =>
  new AppError(
    'BAD_REQUEST',
    'This link has expired or was already used. Please ask for a new one.',
  );

const usable = (token: string, purpose: EmailTokenPurpose) => ({
  tokenHash: hash(token),
  purpose,
  usedAt: null,
  expiresAt: { gt: new Date() },
});

/** Returns whose link this is, without using it up. */
export async function findLinkOwner(db: Transaction, token: string, purpose: EmailTokenPurpose) {
  const found = await db.emailToken.findFirst({ where: usable(token, purpose) });
  if (!found) throw deadLink();
  return found.userId;
}

/** Uses up the link, and any other open link of the same kind. Only one caller can succeed. */
export async function claimLink(
  tx: Transaction,
  token: string,
  purpose: EmailTokenPurpose,
  userId: string,
): Promise<void> {
  // Two links of one person used at the same moment wait for each other here.
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
  const usedAt = new Date();
  const { count } = await tx.emailToken.updateMany({
    where: { ...usable(token, purpose), userId },
    data: { usedAt },
  });
  if (!count) throw deadLink();
  await tx.emailToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt } });
}
