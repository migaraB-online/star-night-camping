import type { GuestBooking, SendBookingLinkInput } from '@star-night/shared';
import { AppError } from '../../../lib/app-error.js';
import type { SendEmail } from '../../../lib/mailer.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { hash, newSecret } from '../../platform/auth/sessions.js';

const MINUTE = 60_000;
/** People book weeks ahead. After this they can ask for a new link. */
const LINK_LIFETIME = 90 * 24 * 60 * MINUTE;
/** So nobody can fill someone's inbox */
const MAX_LINKS = 3;
const LINK_WINDOW = 15 * MINUTE;

export interface GuestLinkOptions {
  db: Database;
  sendEmail: SendEmail;
  /** Address of the website, for the links */
  webUrl: string;
}

/**
 * Emails the private link of a booking. Older links keep working. Call it after the transaction
 * that makes the booking, inside `inBackground`, because a secret link may not go in the queue.
 */
export async function sendBookingLink(
  { db, sendEmail, webUrl }: GuestLinkOptions,
  bookingId: string,
): Promise<void> {
  const token = newSecret();
  const booking = await db.$transaction(async (tx) => {
    // Requests sent at the same moment wait here, so the count is right.
    await tx.$queryRaw`SELECT 1 FROM "Booking" WHERE "id" = ${bookingId}::uuid FOR NO KEY UPDATE`;
    const now = Date.now();
    const recent = await tx.bookingLink.count({
      where: { bookingId, createdAt: { gt: new Date(now - LINK_WINDOW) } },
    });
    if (recent >= MAX_LINKS) return null;
    const expiresAt = new Date(now + LINK_LIFETIME);
    await tx.bookingLink.create({ data: { bookingId, tokenHash: hash(token), expiresAt } });
    return tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: { reference: true, customerEmail: true },
    });
  });
  if (!booking) return;

  // The token goes after "#", which browsers never send to a server, so it stays out of all logs.
  await sendEmail({
    to: booking.customerEmail,
    subject: `Your booking ${booking.reference}`,
    text: `Hello,

Open this link to see your booking ${booking.reference} at Star Night Camping, and what to do next:

${webUrl}/booking#${token}

Anyone with this link can open your booking, so please do not share it.

For refunds and to follow all your bookings you need an account. Sign up with this email address and confirm it, and this booking will be there.`,
  });
}

/** Does nothing when there is no such booking. The caller must give the same answer either way. */
export async function resendBookingLink(
  options: GuestLinkOptions,
  { reference, email }: SendBookingLinkInput,
): Promise<void> {
  const booking = await options.db.booking.findUnique({
    where: { reference, customerEmail: email },
    select: { id: true },
  });
  if (booking) await sendBookingLink(options, booking.id);
}

/** Returns the id of the booking a private link belongs to. Use it before taking a slip as well. */
export async function findBookingByLink(db: Transaction, token: string): Promise<string> {
  const link = await db.bookingLink.findFirst({
    where: { tokenHash: hash(token), expiresAt: { gt: new Date() } },
    select: { bookingId: true },
  });
  if (!link) {
    throw new AppError('NOT_FOUND', 'This link does not work any more. Please ask for a new one.');
  }
  return link.bookingId;
}

export async function getGuestBooking(db: Database, token: string): Promise<GuestBooking> {
  const booking = await db.booking.findUniqueOrThrow({
    where: { id: await findBookingByLink(db, token) },
    include: { lines: { orderBy: { id: 'asc' } } },
  });
  const { reference, status, customerName, paymentMethod, total, deposit, holdExpiresAt } = booking;
  return {
    reference,
    status,
    customerName,
    paymentMethod,
    total,
    deposit,
    holdExpiresAt: holdExpiresAt?.toISOString() ?? null,
    lines: booking.lines.map((line) => ({
      id: line.id,
      type: line.type,
      name: line.nameAtBooking,
      start: line.start?.toISOString() ?? null,
      end: line.end?.toISOString() ?? null,
      qty: line.qty,
      total: line.total,
    })),
  };
}

/**
 * Gives an account the bookings that were made with its email before. Only call it when the person
 * has just shown that the email is theirs. Otherwise they could take someone else's bookings.
 */
export async function joinGuestBookings(tx: Transaction, userId: string): Promise<void> {
  const { email } = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  await tx.booking.updateMany({
    where: { userId: null, customerEmail: email },
    data: { userId },
  });
}
