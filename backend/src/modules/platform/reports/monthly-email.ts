import { formatMoney, type Report, reportTitle, TYPE_LABELS } from '@star-night/shared';
import { queueEmail } from '../../../lib/email-queue.js';
import type { Logger } from '../../../lib/logger.js';
import type { Database } from '../../../lib/prisma.js';
import { sriLankaDate, sriLankaMidnight } from '../../../lib/sri-lanka-time.js';
import { getReport } from './reports.service.js';

const HOUR = 60 * 60_000;
/** The email goes out at 6 in the morning in Sri Lanka, on the first day of the month. */
const SEND_AT = 6 * HOUR;
/** Timers cannot wait a whole month, so look at least once a day. */
const LONGEST_SLEEP = 24 * HOUR;

interface Options {
  db: Database;
  /** The address of the website, for the link in the email */
  webUrl: string;
  logger: Logger;
}

const count = (bookings: number) => `${bookings} ${bookings === 1 ? 'booking' : 'bookings'}`;

function reportEmail(report: Report, webUrl: string) {
  const { year, month, total, types } = report;
  const title = reportTitle(report);
  const byType = types.map(
    ({ type, bookings, revenue }) =>
      `${TYPE_LABELS[type]}: ${formatMoney(revenue)} (${count(bookings)})`,
  );
  return {
    subject: `Report for ${title}`,
    text: [
      `Your report for ${title}`,
      `Bookings: ${total.bookings}\nRevenue: ${formatMoney(total.revenue)}`,
      byType.join('\n'),
      `See the charts or download the PDF:\n${webUrl}/admin/reports?year=${year}&month=${month}`,
      'Bookings that are confirmed or cancelled later still change these numbers. The page always shows the latest.',
    ].join('\n\n'),
  };
}

/** The first day of the month in which the last email was due */
const lastDue = (now: Date) => sriLankaDate(new Date(now.getTime() - SEND_AT));

/**
 * Queues the report of last month for every owner, unless that was done already. Safe to call at
 * any time and from two servers at once. When the server was off on the first, it still goes out.
 */
export async function sendMonthlyReport(
  { db, webUrl }: Omit<Options, 'logger'>,
  now = new Date(),
): Promise<void> {
  const due = lastDue(now);
  const year = due.month === 1 ? due.year - 1 : due.year;
  const month = due.month === 1 ? 12 : due.month - 1;

  await db.$transaction(async (tx) => {
    const owners = await tx.user.findMany({
      where: { role: 'OWNER', isActive: true, emailVerifiedAt: { not: null } },
      select: { email: true },
    });
    // Nothing to tell about the time before the site was used.
    const used = await tx.booking.findFirst({
      where: { createdAt: { lt: sriLankaMidnight(year, month + 1) } },
      select: { id: true },
    });
    if (!owners.length || !used) return;

    // Another server that does the same waits here, and then finds the month taken.
    const taken = await tx.sentReport.createMany({ data: { year, month }, skipDuplicates: true });
    if (!taken.count) return;

    const email = reportEmail(await getReport(tx, { year, month }), webUrl);
    for (const { email: to } of owners) await queueEmail(tx, { to, ...email });
  });
}

/** Sends the report every month in the background. Returns a function that stops it. */
export function startMonthlyReports({ logger, ...options }: Options): () => Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;

  const check = async () => {
    let next = LONGEST_SLEEP;
    try {
      await sendMonthlyReport(options);
      const now = new Date();
      const { year, month } = lastDue(now);
      const due = sriLankaMidnight(year, month + 1).getTime() + SEND_AT;
      next = Math.min(due - now.getTime(), LONGEST_SLEEP);
    } catch (error) {
      logger.error({ err: error }, 'Could not make the monthly report email');
      next = HOUR;
    }
    if (!stopped) timer = setTimeout(() => (running = check()), next);
  };
  let running = check();

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}
