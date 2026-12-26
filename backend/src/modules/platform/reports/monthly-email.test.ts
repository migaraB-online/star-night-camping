import { randomUUID } from 'node:crypto';
import type { Role } from '@star-night/shared';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, logger } from '../../../../test/app.js';
import { sriLankaDate } from '../../../lib/sri-lanka-time.js';
import { getSettings } from '../settings/settings.service.js';
import { sendMonthlyReport, startMonthlyReports } from './monthly-email.js';

const options = { db, webUrl: 'https://example.com' };
let owner = '';

const clear = async () => {
  await db.sentReport.deleteMany();
  await db.queuedEmail.deleteMany();
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
beforeEach(async () => {
  await clear();
  // Owners from other test files get no email here.
  await db.user.updateMany({ where: { role: 'OWNER' }, data: { isActive: false } });
  owner = await addUser('OWNER');
});
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const addUser = async (role: Role, data: { isActive?: boolean; emailVerifiedAt?: null } = {}) => {
  const email = `${randomUUID()}@example.com`;
  await db.user.create({
    data: { email, name: 'Kamala', passwordHash: 'x', role, emailVerifiedAt: new Date(), ...data },
  });
  return email;
};

const addBooking = async (createdAt: string | Date, total = 5000) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Nimal Perera',
      customerEmail: 'nimal@example.com',
      paymentMethod: 'CASH',
      settingsId: (await getSettings(db)).id,
      deposit: 100,
      status: 'CONFIRMED',
      createdAt,
      total,
      lines: {
        create: {
          type: 'EQUIPMENT_SALE',
          refId: randomUUID(),
          nameAtBooking: 'Tent',
          qty: 1,
          unitPrice: total,
          total,
        },
      },
    },
  });

const emails = () => db.queuedEmail.findMany({ orderBy: { createdAt: 'asc' } });
// 06:00 in Sri Lanka on 1 February 2027
const due = new Date('2027-02-01T00:30:00Z');

describe('sendMonthlyReport', () => {
  it('sends the numbers of last month and a link to its page', async () => {
    await addBooking('2027-01-10T06:00:00Z', 45_000);
    await addBooking('2027-02-01T00:10:00Z', 7);
    await sendMonthlyReport(options, due);
    const [email, ...others] = await emails();
    expect(others).toHaveLength(0);
    expect(email).toMatchObject({ to: owner, subject: 'Report for January 2027' });
    expect(email?.text).toContain('Bookings: 1\nRevenue: Rs. 45,000');
    expect(email?.text).toContain('Gear sales: Rs. 45,000 (1 booking)');
    expect(email?.text).toContain('Packages: Rs. 0 (0 bookings)');
    expect(email?.text).toContain('https://example.com/admin/reports?year=2027&month=1');
  });

  it('waits until 6 in the morning in Sri Lanka', async () => {
    await addBooking('2027-01-10T06:00:00Z');
    await sendMonthlyReport(options, new Date(due.getTime() - 1));
    expect(await emails()).toHaveLength(0);
    await sendMonthlyReport(options, due);
    expect(await emails()).toHaveLength(1);
  });

  it('sends each month once, also when two servers look at the same moment', async () => {
    await addBooking('2026-12-31T06:00:00Z');
    const later = new Date('2027-01-20T06:00:00Z');
    await Promise.all([1, 2, 3, 4].map(() => sendMonthlyReport(options, later)));
    await sendMonthlyReport(options, later);
    await sendMonthlyReport(options, due);
    await sendMonthlyReport(options, due);
    expect((await emails()).map(({ subject }) => subject)).toEqual([
      'Report for December 2026',
      'Report for January 2027',
    ]);
  });

  it('goes to every active owner with a confirmed email, and nobody else', async () => {
    const second = await addUser('OWNER');
    await addUser('OWNER', { isActive: false });
    await addUser('OWNER', { emailVerifiedAt: null });
    await addUser('STAFF');
    await addUser('CUSTOMER');
    await addBooking('2027-01-10T06:00:00Z');
    await sendMonthlyReport(options, due);
    expect((await emails()).map(({ to }) => to).sort()).toEqual([owner, second].sort());
  });

  it('sends nothing about the time before the first booking', async () => {
    await addBooking('2027-02-01T00:10:00Z');
    await sendMonthlyReport(options, due);
    expect(await emails()).toHaveLength(0);
  });

  it('does not count a month as sent when there is no owner yet', async () => {
    await addBooking('2027-01-10T06:00:00Z');
    await db.user.updateMany({ where: { email: owner }, data: { isActive: false } });
    await sendMonthlyReport(options, due);
    await db.user.updateMany({ where: { email: owner }, data: { isActive: true } });
    await sendMonthlyReport(options, due);
    expect(await emails()).toHaveLength(1);
  });
});

describe('startMonthlyReports', () => {
  it('catches up after a start and does not send it again after a restart', async () => {
    // Long enough ago for last month's report, also when today is the 1st.
    const { year, month } = sriLankaDate(new Date());
    await addBooking(new Date(Date.UTC(year, month - 3, 15)));
    const stop = startMonthlyReports({ ...options, logger });
    await vi.waitFor(async () => expect(await emails()).toHaveLength(1), { timeout: 5000 });
    await stop();

    const stopAgain = startMonthlyReports({ ...options, logger });
    await new Promise((resolve) => setTimeout(resolve, 500));
    await stopAgain();
    expect(await emails()).toHaveLength(1);
  });

  it('tries again when something goes wrong', async () => {
    const error = vi.fn();
    const broken = { $transaction: async () => Promise.reject(new Error('no database')) };
    const stop = startMonthlyReports({
      ...options,
      db: { ...broken } as unknown as typeof db,
      logger: { error } as unknown as typeof logger,
    });
    await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    await stop();
  });
});
