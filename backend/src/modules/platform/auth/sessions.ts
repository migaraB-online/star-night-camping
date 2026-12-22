import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CurrentUser } from '@star-night/shared';
import type { User } from '../../../generated/prisma/client.js';
import type { Database, Transaction } from '../../../lib/prisma.js';

const MINUTE = 60_000;
export const ACCESS_LIFETIME = 15 * MINUTE;
export const SESSION_LIFETIME = 30 * 24 * 60 * MINUTE;
/** Two tabs, or a lost answer, can send the same refresh token twice. That is not theft. */
export const REUSE_GRACE = 30_000;

export interface SessionTokens {
  access: string;
  refresh: string;
  expiresAt: Date;
}

export interface SignedIn {
  user: CurrentUser;
  tokens: SessionTokens;
}

export const toCurrentUser = (user: User): CurrentUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerified: user.emailVerifiedAt !== null,
});

export const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');
const matches = (secret: string, expected: string) =>
  timingSafeEqual(Buffer.from(hash(secret)), Buffer.from(expected));
export const newSecret = () => randomBytes(32).toString('base64url');

/** A token is "<id of the token pair>.<secret>". */
const parseToken = (token: unknown) => {
  if (typeof token !== 'string') return null;
  const [, id, secret] =
    /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([\w-]{43})$/.exec(token) ?? [];
  return id && secret ? { id, secret } : null;
};

async function addTokens(
  db: Transaction,
  session: { id: string; expiresAt: Date },
): Promise<SessionTokens> {
  const access = newSecret();
  const refresh = newSecret();
  const { id } = await db.sessionToken.create({
    data: {
      sessionId: session.id,
      accessHash: hash(access),
      accessExpiresAt: new Date(Date.now() + ACCESS_LIFETIME),
      refreshHash: hash(refresh),
    },
  });
  return {
    access: `${id}.${access}`,
    refresh: `${id}.${refresh}`,
    expiresAt: session.expiresAt,
  };
}

/** Get `addressKey` from attempts.ts. */
export async function createSession(
  db: Transaction,
  user: User,
  addressKey: string,
): Promise<SignedIn> {
  const session = await db.session.create({
    data: { userId: user.id, addressKey, expiresAt: new Date(Date.now() + SESSION_LIFETIME) },
  });
  return { user: toCurrentUser(user), tokens: await addTokens(db, session) };
}

/** Finds the pair a token belongs to, with its session and user. */
async function findTokens(db: Transaction, token: unknown, kind: 'accessHash' | 'refreshHash') {
  const parsed = parseToken(token);
  if (!parsed) return null;
  const found = await db.sessionToken.findUnique({
    where: { id: parsed.id },
    include: { session: { include: { user: true } } },
  });
  return found && matches(parsed.secret, found[kind]) ? found : null;
}

const isOpen = (session: { revokedAt: Date | null; expiresAt: Date; user: User }) =>
  !session.revokedAt && session.expiresAt > new Date() && session.user.isActive;

/** Returns the user behind an access token, or null when it is not valid any more. */
export async function findSessionUser(
  db: Transaction,
  token: unknown,
): Promise<CurrentUser | null> {
  const found = await findTokens(db, token, 'accessHash');
  const valid = found && found.accessExpiresAt > new Date() && isOpen(found.session);
  return valid ? toCurrentUser(found.session.user) : null;
}

/** Gives new tokens for a refresh token. An old one means a copy is in use, so every session ends. */
export async function refreshSession(db: Database, token: unknown): Promise<SignedIn | null> {
  const sessionId = (await findTokens(db, token, 'refreshHash'))?.sessionId;
  if (!sessionId) return null;

  return db.$transaction(async (tx) => {
    // Wait here if the same session is being refreshed right now, then look again.
    await tx.$queryRaw`SELECT 1 FROM "Session" WHERE "id" = ${sessionId}::uuid FOR UPDATE`;
    const found = await findTokens(tx, token, 'refreshHash');
    if (!found || !isOpen(found.session)) return null;

    const now = new Date();
    if (!found.usedAt) {
      // Also closes a second pair that two tabs may have made, since the browser keeps only one.
      await tx.sessionToken.updateMany({
        where: { sessionId, usedAt: null },
        data: { usedAt: now },
      });
    } else if (now.getTime() - found.usedAt.getTime() >= REUSE_GRACE) {
      await endAllSessions(tx, found.session.userId);
      return null;
    }
    // Used a moment ago: this answer gets its own pair, so it does not matter which one arrives last.
    return {
      user: toCurrentUser(found.session.user),
      tokens: await addTokens(tx, found.session),
    };
  });
}

/** Ends the session a refresh token belongs to, even if that token was already replaced. */
export async function endSession(db: Transaction, token: unknown): Promise<void> {
  const found = await findTokens(db, token, 'refreshHash');
  if (!found) return;
  await db.session.updateMany({
    where: { id: found.sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Call this after a password change. */
export async function endAllSessions(db: Transaction, userId: string): Promise<void> {
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Turns an account off. Its sessions end for good, also if it is turned on again later. */
export async function disableAccount(tx: Transaction, userId: string): Promise<void> {
  await tx.user.update({ where: { id: userId }, data: { isActive: false } });
  await endAllSessions(tx, userId);
}
