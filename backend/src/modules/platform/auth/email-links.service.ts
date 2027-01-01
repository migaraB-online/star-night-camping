import { hash } from '@node-rs/argon2';
import type { CurrentUser, ResetPasswordInput } from '@star-night/shared';
import { AppError } from '../../../lib/app-error.js';
import type { SendEmail } from '../../../lib/mailer.js';
import type { Database } from '../../../lib/prisma.js';
import { joinGuestBookings } from '../../booking/guest/guest-links.service.js';
import { clearAttempts } from './attempts.js';
import { claimLink, createLinkToken, findLinkOwner, STAFF_LINK_LIFETIME } from './email-links.js';
import { endAllSessions } from './sessions.js';

export interface EmailLinkOptions {
  db: Database;
  sendEmail: SendEmail;
  /** Address of the website, for the links. */
  webUrl: string;
}

// No names in these emails: anyone can register with a stranger's address and type a message as
// the name, and we would send it for them.

// The token goes after "#", which browsers never send to a server, so it stays out of all logs.
const link = (webUrl: string, page: string, token: string) => `${webUrl}/${page}#${token}`;

export async function sendVerifyEmail(
  { db, sendEmail, webUrl }: EmailLinkOptions,
  user: CurrentUser,
): Promise<void> {
  if (user.emailVerified) return;
  const token = await createLinkToken(db, user, 'VERIFY_EMAIL');
  if (!token) {
    throw new AppError(
      'RATE_LIMITED',
      'We already sent a few emails. Please check your spam folder, or try again in 15 minutes.',
    );
  }
  await sendEmail({
    to: user.email,
    subject: 'Confirm your email',
    text: `Hello,

Open this link to confirm your email for Star Night Camping:

${link(webUrl, 'verify-email', token)}

It works once, for 24 hours. If you did not create this account, you can ignore this email.`,
  });
}

/**
 * Only works for the signed-in owner of the link. Otherwise someone could register with a
 * stranger's email and wait for that stranger to confirm it.
 */
export async function verifyEmail(db: Database, user: CurrentUser, token: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await claimLink(tx, token, 'VERIFY_EMAIL', user.id);
    await tx.user.updateMany({
      where: { id: user.id, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    await joinGuestBookings(tx, user.id);
  });
}

/** Does nothing when there is no such account. The caller must give the same answer either way. */
export async function sendResetLink(
  { db, sendEmail, webUrl }: EmailLinkOptions,
  email: string,
): Promise<void> {
  const user = await db.user.findUnique({ where: { email } });
  if (!user?.isActive) return;
  const token = await createLinkToken(db, user, 'RESET_PASSWORD');
  if (!token) return;
  await sendEmail({
    to: user.email,
    subject: 'Reset your password',
    text: `Hello,

Open this link to choose a new password for Star Night Camping:

${link(webUrl, 'reset-password', token)}

It works once, for 1 hour. If you did not ask for this, you can ignore this email.`,
  });
}

/** Lets new staff choose their password. Returns false when they were sent too many links already. */
export async function sendStaffLink(
  { db, sendEmail, webUrl }: EmailLinkOptions,
  member: { id: string; email: string },
): Promise<boolean> {
  const token = await createLinkToken(db, member, 'RESET_PASSWORD', STAFF_LINK_LIFETIME);
  if (!token) return false;
  await sendEmail({
    to: member.email,
    subject: 'You were added to the team',
    text: `Hello,

You now have a staff account for Star Night Camping. Open this link to choose your password:

${link(webUrl, 'reset-password', token)}

It works once, for 3 days. After that, use "Forgot your password?" on the sign-in page. If you had a customer account with this email, its old password no longer works.

If you do not work with us, you can ignore this email.`,
  });
  return true;
}

export async function resetPassword(
  db: Database,
  { token, password }: ResetPasswordInput,
  ip: string,
): Promise<void> {
  const userId = await findLinkOwner(db, token, 'RESET_PASSWORD');
  const passwordHash = await hash(password);

  // All or nothing: if one part fails, the old password stays and the link still works.
  await db.$transaction(async (tx) => {
    await claimLink(tx, token, 'RESET_PASSWORD', userId);
    const user = await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    if (!user.isActive) {
      throw new AppError('FORBIDDEN', 'This account is disabled. Please contact us.');
    }
    // The link came by email, so the address is theirs.
    await tx.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    await joinGuestBookings(tx, userId);
    await endAllSessions(tx, userId);
    // Wrong guesses made before the reset should not keep them waiting.
    await clearAttempts(tx, user.email, ip);
  });
}
