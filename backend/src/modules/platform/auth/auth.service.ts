import { hash, verify } from '@node-rs/argon2';
import type { RegisterInput, SignInInput } from '@star-night/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import type { Database } from '../../../lib/prisma.js';
import { addressKey, clearAttempts, countAttempt } from './attempts.js';
import { createSession, type SignedIn } from './sessions.js';

// Checked when the email is unknown, so both cases take the same time.
let unknownUserHash: Promise<string> | undefined;

export async function register(
  db: Database,
  { name, email, password }: RegisterInput,
  ip: string,
): Promise<SignedIn> {
  const passwordHash = await hash(password);
  try {
    return await db.$transaction(async (tx) =>
      createSession(
        tx,
        await tx.user.create({ data: { name, email, passwordHash } }),
        addressKey(email, ip),
      ),
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        'CONFLICT',
        'There is already an account with this email. Please sign in.',
      );
    }
    throw error;
  }
}

export async function signIn(
  db: Database,
  { email, password }: SignInInput,
  ip: string,
): Promise<SignedIn> {
  await countAttempt(db, email, ip);

  const user = await db.user.findUnique({ where: { email } });
  unknownUserHash ??= hash('no such user');
  const correct = await verify(user?.passwordHash ?? (await unknownUserHash), password);
  if (!user || !correct) {
    throw new AppError('UNAUTHENTICATED', 'The email or password is not correct');
  }
  await clearAttempts(db, email, ip);
  if (!user.isActive) {
    throw new AppError('FORBIDDEN', 'This account is disabled. Please contact us.');
  }

  await db.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
  return db.$transaction(async (tx) => {
    // A password reset may have finished while this one was being checked.
    const [same] = await tx.$queryRaw<unknown[]>`
      SELECT 1 FROM "User"
      WHERE "id" = ${user.id}::uuid AND "passwordHash" = ${user.passwordHash} AND "isActive"
      FOR SHARE`;
    if (!same) throw new AppError('UNAUTHENTICATED', 'The email or password is not correct');
    return createSession(tx, user, addressKey(email, ip));
  });
}
