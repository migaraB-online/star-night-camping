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

const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');
const matches = (secret: string, expected: string | null) =>
  expected !== null && timingSafeEqual(Buffer.from(hash(secret)), Buffer.from(expected));
const newSecret = () => randomBytes(32).toString('base64url');

/** A token is "<session id>.<secret>". */
const parseToken = (token: unknown) => {
  if (typeof token !== 'string') return null;
  const [, id, secret] = /^([0-9a-f-]{36})\.([\w-]{43})$/.exec(token) ?? [];
  return id && secret ? { id, secret } : null;
};

const newAccess = () => {
  const secret = newSecret();
  return {
    secret,
    accessHash: hash(secret),
    accessExpiresAt: new Date(Date.now() + ACCESS_LIFETIME),
  };
};

export async function createSession(db: Transaction, user: User): Promise<SignedIn> {
  const { secret, ...access } = newAccess();
  const refresh = newSecret();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME);
  const { id } = await db.session.create({
    data: { userId: user.id, ...access, refreshHash: hash(refresh), expiresAt },
  });
  return {
    user: toCurrentUser(user),
    tokens: { access: `${id}.${secret}`, refresh: `${id}.${refresh}`, expiresAt },
  };
}

/** Returns the user behind an access token, or null when it is not valid any more. */
export async function findSessionUser(
  db: Transaction,
  token: unknown,
): Promise<CurrentUser | null> {
  const parsed = parseToken(token);
  if (!parsed) return null;
  const session = await db.session.findUnique({
    where: { id: parsed.id },
    include: { user: true },
  });
  const now = new Date();
  const valid =
    session &&
    !session.revokedAt &&
    session.accessExpiresAt > now &&
    session.expiresAt > now &&
    session.user.isActive &&
    matches(parsed.secret, session.accessHash);
  return valid ? toCurrentUser(session.user) : null;
}

/** Replaces both tokens. An old refresh token means a copy is in use, so every session ends. */
export async function refreshSession(db: Database, token: unknown): Promise<SignedIn | null> {
  const parsed = parseToken(token);
  if (!parsed) return null;

  return db.$transaction(async (tx) => {
    // Wait here if the same session is being refreshed right now.
    await tx.$queryRaw`SELECT 1 FROM "Session" WHERE "id" = ${parsed.id}::uuid FOR UPDATE`;
    const session = await tx.session.findUnique({
      where: { id: parsed.id },
      include: { user: true },
    });
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now || !session.user.isActive) {
      return null;
    }

    const justReplaced =
      matches(parsed.secret, session.previousRefreshHash) &&
      now.getTime() - session.refreshedAt.getTime() < REUSE_GRACE;
    if (!matches(parsed.secret, session.refreshHash) && !justReplaced) {
      await endAllSessions(tx, session.userId);
      return null;
    }

    const { secret, ...access } = newAccess();
    const refresh = newSecret();
    await tx.session.update({
      where: { id: session.id },
      data: {
        ...access,
        refreshHash: hash(refresh),
        previousRefreshHash: session.refreshHash,
        refreshedAt: now,
      },
    });
    return {
      user: toCurrentUser(session.user),
      tokens: {
        access: `${session.id}.${secret}`,
        refresh: `${session.id}.${refresh}`,
        expiresAt: session.expiresAt,
      },
    };
  });
}

/** Ends the session a refresh token belongs to. */
export async function endSession(db: Transaction, token: unknown): Promise<void> {
  const parsed = parseToken(token);
  if (!parsed) return;
  const session = await db.session.findUnique({ where: { id: parsed.id } });
  const known =
    session &&
    (matches(parsed.secret, session.refreshHash) ||
      matches(parsed.secret, session.previousRefreshHash));
  if (known) {
    await db.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

/** Call this after a password change, or when an account is disabled. */
export async function endAllSessions(db: Transaction, userId: string): Promise<void> {
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
