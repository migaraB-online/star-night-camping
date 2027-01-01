import { randomUUID } from 'node:crypto';
import { type BookingStatus, dashboardSchema, type Role } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { getSettings } from '../settings/settings.service.js';
import { getDashboard } from './dashboard.service.js';

const clear = async () => {
  await db.payment.deleteMany();
  await db.bookingEvent.deleteMany();
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

// 14 February 2027, 15:30 in Sri Lanka
const now = new Date('2027-02-14T10:00:00Z');

const addBooking = async (status: BookingStatus, createdAt: string | Date = now, total = 1000) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Nimal Perera',
      customerEmail: 'nimal@example.com',
      paymentMethod: 'BANK_TRANSFER',
      holdExpiresAt: new Date('2027-03-01T00:00:00Z'),
      settingsId: (await getSettings(db)).id,
      deposit: 100,
      status,
      createdAt,
      total,
    },
  });

const addSlip = (bookingId: string, reviewed = {}) =>
  db.payment.create({
    data: {
      bookingId,
      method: 'BANK_TRANSFER',
      amount: 300,
      slipFileId: randomUUID(),
      ...reviewed,
    },
  });

describe('bookings and revenue', () => {
  it('shows zeros when there are no bookings', async () => {
    expect(await getDashboard(db, now)).toEqual({
      today: { bookings: 0, revenue: 0 },
      month: { bookings: 0, revenue: 0 },
      paymentsToReview: 0,
    });
  });

  it('counts only confirmed and completed bookings as revenue, without the deposit', async () => {
    await addBooking('CONFIRMED', now, 5000);
    await addBooking('COMPLETED', now, 700);
    await addBooking('PENDING');
    await addBooking('PAYMENT_UPLOADED');
    expect((await getDashboard(db, now)).today).toEqual({ bookings: 4, revenue: 5700 });
  });

  it('leaves out cancelled and expired bookings', async () => {
    await addBooking('CANCELLED');
    await addBooking('EXPIRED');
    expect((await getDashboard(db, now)).today).toEqual({ bookings: 0, revenue: 0 });
  });

  it('starts the day at midnight in Sri Lanka', async () => {
    await addBooking('CONFIRMED', '2027-02-13T18:29:59.999Z', 1);
    await addBooking('CONFIRMED', '2027-02-13T18:30:00Z', 20);
    const { today, month } = await getDashboard(db, now);
    expect(today).toEqual({ bookings: 1, revenue: 20 });
    expect(month).toEqual({ bookings: 2, revenue: 21 });
  });

  it('starts the month at midnight in Sri Lanka', async () => {
    await addBooking('CONFIRMED', '2027-01-31T18:29:59.999Z', 1);
    await addBooking('CONFIRMED', '2027-01-31T18:30:00Z', 20);
    expect((await getDashboard(db, now)).month).toEqual({ bookings: 1, revenue: 20 });
  });

  it('is already the new year in Sri Lanka while it is still December in UTC', async () => {
    await addBooking('CONFIRMED', '2026-12-31T18:00:00Z', 1);
    await addBooking('CONFIRMED', '2026-12-31T18:45:00Z', 20);
    const { today, month } = await getDashboard(db, new Date('2026-12-31T19:00:00Z'));
    expect(today).toEqual({ bookings: 1, revenue: 20 });
    expect(month).toEqual({ bookings: 1, revenue: 20 });
  });
});

describe('payments to review', () => {
  it('counts the slips that wait, also from an earlier month', async () => {
    await addSlip((await addBooking('PAYMENT_UPLOADED', '2027-01-05T00:00:00Z')).id);
    await addSlip((await addBooking('PAYMENT_UPLOADED')).id);
    const reviewedAt = now;
    await addSlip((await addBooking('CONFIRMED')).id, { status: 'APPROVED', reviewedAt });
    await addSlip((await addBooking('PENDING')).id, { status: 'REJECTED', reviewedAt });
    expect((await getDashboard(db, now)).paymentsToReview).toBe(2);
  });

  it('leaves out a slip of a cancelled booking', async () => {
    await addSlip((await addBooking('CANCELLED')).id);
    expect((await getDashboard(db, now)).paymentsToReview).toBe(0);
  });
});

describe('GET /admin/dashboard', () => {
  const app = buildApp();
  const url = '/api/v1/admin/dashboard';
  const signIn = async (role: Role) => {
    const browser = request.agent(app);
    const email = `${randomUUID()}@example.com`;
    await browser
      .post('/api/v1/auth/register')
      .send({ name: 'Kamala', email, password: 'Night-sky-42' })
      .expect(201);
    await db.user.update({ where: { email }, data: { role } });
    return browser;
  };

  it('shows the owner the numbers of right now', async () => {
    await addBooking('CONFIRMED', new Date(), 2500);
    const res = await (await signIn('OWNER')).get(url).expect(200);
    expect(dashboardSchema.parse(res.body)).toEqual({
      today: { bookings: 1, revenue: 2500 },
      month: { bookings: 1, revenue: 2500 },
      paymentsToReview: 0,
    });
  });

  it('is only for the owner', async () => {
    await request(app).get(url).expect(401);
    await (await signIn('CUSTOMER')).get(url).expect(403);
    await (await signIn('STAFF')).get(url).expect(403);
  });
});
