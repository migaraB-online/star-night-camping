import { randomUUID } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import {
  type BookableType,
  type BookingStatus,
  type Report,
  reportSchema,
  type Role,
} from '@star-night/shared';
import readExcelFile from 'read-excel-file/node';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { getSettings } from '../settings/settings.service.js';
import { createReportExcel } from './report-excel.js';
import { createReportPdf } from './report-pdf.js';
import { getReport } from './reports.service.js';

const clear = async () => {
  await db.bookingLine.deleteMany();
  await db.booking.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

const february = { year: 2027, month: 2 };
type Line = [BookableType, number];

const addBooking = async (
  status: BookingStatus,
  createdAt: string,
  lines: Line[] = [['EQUIPMENT_RENTAL', 1000]],
) =>
  db.booking.create({
    data: {
      reference: randomUUID(),
      checkoutKey: randomUUID(),
      customerName: 'Nimal Perera',
      customerEmail: 'nimal@example.com',
      paymentMethod: 'BANK_TRANSFER',
      holdExpiresAt: new Date('2028-01-01T00:00:00Z'),
      settingsId: (await getSettings(db)).id,
      deposit: 100,
      status,
      createdAt,
      total: lines.reduce((sum, [, total]) => sum + total, 0),
      lines: {
        create: lines.map(([type, total]) => ({
          type,
          refId: randomUUID(),
          nameAtBooking: 'Something',
          ...(type !== 'EQUIPMENT_SALE' && {
            start: new Date('2027-06-01T00:00:00Z'),
            end: new Date('2027-06-02T00:00:00Z'),
          }),
          qty: 1,
          unitPrice: total,
          total,
        })),
      },
    },
  });

const typeOf = ({ types }: Report, type: BookableType) => types.find((row) => row.type === type);
const add = (rows: { bookings: number; revenue: number }[]) => ({
  bookings: rows.reduce((sum, { bookings }) => sum + bookings, 0),
  revenue: rows.reduce((sum, { revenue }) => sum + revenue, 0),
});

describe('getReport', () => {
  it('shows every day and every type, also without bookings', async () => {
    const report = await getReport(db, february);
    expect(report.total).toEqual({ bookings: 0, revenue: 0 });
    expect(report.parts.map(({ number }) => number)).toEqual(
      Array.from({ length: 28 }, (_, index) => index + 1),
    );
    expect(report.types).toHaveLength(5);
    expect((await getReport(db, { year: 2028, month: 2 })).parts).toHaveLength(29);
    expect((await getReport(db, { year: 2027 })).parts).toHaveLength(12);
  });

  it('counts only confirmed and completed bookings as revenue, without the deposit', async () => {
    await addBooking('CONFIRMED', '2027-02-10T06:00:00Z', [['PACKAGE', 5000]]);
    await addBooking('COMPLETED', '2027-02-10T06:00:00Z', [['PACKAGE', 700]]);
    await addBooking('PENDING', '2027-02-10T06:00:00Z', [['PACKAGE', 10]]);
    await addBooking('PAYMENT_UPLOADED', '2027-02-10T06:00:00Z', [['PACKAGE', 20]]);
    await addBooking('CANCELLED', '2027-02-10T06:00:00Z', [['PACKAGE', 40]]);
    await addBooking('EXPIRED', '2027-02-10T06:00:00Z', [['PACKAGE', 80]]);
    const report = await getReport(db, february);
    const expected = { bookings: 4, revenue: 5700 };
    expect(report.total).toEqual(expected);
    expect(report.parts[9]).toEqual({ number: 10, ...expected });
    expect(typeOf(report, 'PACKAGE')).toEqual({ type: 'PACKAGE', ...expected });
  });

  it('splits a mixed booking by type and counts it once in each', async () => {
    await addBooking('CONFIRMED', '2027-02-10T06:00:00Z', [
      ['EQUIPMENT_RENTAL', 1000],
      ['EQUIPMENT_RENTAL', 500],
      ['SAFARI_SLOT', 3000],
      ['EQUIPMENT_SALE', 200],
    ]);
    const report = await getReport(db, february);
    expect(report.total).toEqual({ bookings: 1, revenue: 4700 });
    expect(typeOf(report, 'EQUIPMENT_RENTAL')).toMatchObject({ bookings: 1, revenue: 1500 });
    expect(typeOf(report, 'SAFARI_SLOT')).toMatchObject({ bookings: 1, revenue: 3000 });
    expect(typeOf(report, 'EQUIPMENT_SALE')).toMatchObject({ bookings: 1, revenue: 200 });
    expect(typeOf(report, 'PACKAGE')).toMatchObject({ bookings: 0, revenue: 0 });
  });

  it('starts and ends the month at midnight in Sri Lanka', async () => {
    await addBooking('CONFIRMED', '2027-01-31T18:29:59.999Z', [['PACKAGE', 1]]);
    await addBooking('CONFIRMED', '2027-01-31T18:30:00Z', [['PACKAGE', 20]]);
    await addBooking('CONFIRMED', '2027-02-28T18:29:59.999Z', [['PACKAGE', 300]]);
    await addBooking('CONFIRMED', '2027-02-28T18:30:00Z', [['PACKAGE', 4000]]);
    const { total, parts } = await getReport(db, february);
    expect(total).toEqual({ bookings: 2, revenue: 320 });
    expect(parts[0]).toEqual({ number: 1, bookings: 1, revenue: 20 });
    expect(parts[27]).toEqual({ number: 28, bookings: 1, revenue: 300 });
  });

  it('starts and ends the year at midnight in Sri Lanka', async () => {
    await addBooking('CONFIRMED', '2026-12-31T18:29:59.999Z', [['PACKAGE', 1]]);
    await addBooking('CONFIRMED', '2026-12-31T18:30:00Z', [['PACKAGE', 20]]);
    await addBooking('CONFIRMED', '2027-12-31T18:29:59.999Z', [['PACKAGE', 300]]);
    await addBooking('CONFIRMED', '2027-12-31T18:30:00Z', [['PACKAGE', 4000]]);
    const { total, parts } = await getReport(db, { year: 2027 });
    expect(total).toEqual({ bookings: 2, revenue: 320 });
    expect(parts[0]).toEqual({ number: 1, bookings: 1, revenue: 20 });
    expect(parts[11]).toEqual({ number: 12, bookings: 1, revenue: 300 });
  });

  it('gives the same totals for a year as for its months, days and types', async () => {
    await addBooking('CONFIRMED', '2027-01-05T06:00:00Z', [['PACKAGE', 100]]);
    await addBooking('COMPLETED', '2027-02-10T06:00:00Z', [['EXTRA', 2000]]);
    await addBooking('CONFIRMED', '2027-02-28T20:00:00Z', [['SAFARI_SLOT', 30_000]]);
    await addBooking('PENDING', '2027-11-01T06:00:00Z');
    const year = await getReport(db, { year: 2027 });
    expect(year.total).toEqual({ bookings: 4, revenue: 32_100 });
    expect(add(year.parts)).toEqual(year.total);
    expect(add(year.types)).toEqual(year.total);
    for (const { number, ...totals } of year.parts) {
      const month = await getReport(db, { year: 2027, month: number });
      expect(month.total).toEqual(totals);
      expect(add(month.parts)).toEqual(totals);
    }
  });
});

/** The words in a PDF. Its pages are compressed, and each piece of text is written as hex. */
const textOf = (pdf: Buffer) => {
  const raw = pdf.toString('latin1');
  return [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map(([, data = '']) => inflateSync(Buffer.from(data, 'latin1')).toString('latin1'))
    .flatMap((page) => [...page.matchAll(/\[(.*?)\] TJ/g)])
    .map(([, line = '']) =>
      [...line.matchAll(/<([0-9a-f]+)>/g)]
        .map(([, hex = '']) => Buffer.from(hex, 'hex').toString('latin1'))
        .join(''),
    );
};

describe('createReportPdf', () => {
  it('shows the same numbers as the report', async () => {
    await addBooking('CONFIRMED', '2027-02-10T06:00:00Z', [
      ['PACKAGE', 45_000],
      ['EXTRA', 1234],
    ]);
    const text = textOf(await createReportPdf(await getReport(db, february)));
    expect(text).toEqual(
      expect.arrayContaining([
        'February 2027',
        'Rs. 46,234',
        'Packages',
        'Rs. 45,000',
        'Rs. 1,234',
      ]),
    );
    // Every day is in the table.
    expect(text).toEqual(expect.arrayContaining(['1 Feb', '10 Feb', '28 Feb']));
  });

  it('works without any bookings', async () => {
    const text = textOf(await createReportPdf(await getReport(db, { year: 2027 })));
    expect(text).toEqual(expect.arrayContaining(['2027', 'Rs. 0', 'Jan', 'Dec']));
  });
});

describe('createReportExcel', () => {
  it('has the numbers of the report as real numbers', async () => {
    await addBooking('CONFIRMED', '2027-02-10T06:00:00Z', [
      ['PACKAGE', 45_000],
      ['EXTRA', 1234],
    ]);
    const report = await getReport(db, february);
    const [types, parts, about] = await readExcelFile(await createReportExcel(report));

    expect(types?.sheet).toBe('By type');
    expect(types?.data).toEqual([
      ['Type', 'Bookings', 'Revenue (Rs.)'],
      ['Gear rental', 0, 0],
      ['Gear sales', 0, 0],
      ['Tuk tuk safaris', 0, 0],
      ['Packages', 1, 45_000],
      ['Extras', 1, 1234],
      ['Total', 1, 46_234],
    ]);
    expect(parts?.sheet).toBe('By day');
    expect(parts?.data).toHaveLength(30);
    expect(parts?.data[10]).toEqual(['10 Feb', 1, 46_234]);
    expect(parts?.data[29]).toEqual(['Total', 1, 46_234]);
    expect(about?.data[0]).toEqual(['February 2027']);
  });

  it('shows the months of a year', async () => {
    const file = await createReportExcel(await getReport(db, { year: 2027 }));
    const parts = (await readExcelFile(file))[1];
    expect(parts?.sheet).toBe('By month');
    expect(parts?.data[0]?.[0]).toBe('Month');
    expect(parts?.data[12]).toEqual(['Dec', 0, 0]);
  });
});

describe('the report pages of the API', () => {
  const app = buildApp();
  const url = '/api/v1/admin/reports';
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

  it('gives the owner a report and its files', async () => {
    await addBooking('CONFIRMED', '2027-02-10T06:00:00Z');
    const owner = await signIn('OWNER');
    const res = await owner.get(url).query(february).expect(200);
    expect(reportSchema.parse(res.body)).toEqual(await getReport(db, february));

    const pdf = await owner.get(`${url}/pdf`).query(february).expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toBe('attachment; filename=report-2027-02.pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');

    const excel = await owner.get(`${url}/excel`).query(february).responseType('blob').expect(200);
    expect(excel.headers['content-disposition']).toBe('attachment; filename=report-2027-02.xlsx');
    expect(await readExcelFile(excel.body)).toHaveLength(3);
    await owner.get(url).query({ year: 2027, month: 13 }).expect(400);
  });

  it('is only for the owner', async () => {
    const staff = await signIn('STAFF');
    const customer = await signIn('CUSTOMER');
    for (const path of [url, `${url}/pdf`, `${url}/excel`]) {
      await request(app).get(path).query(february).expect(401);
      await customer.get(path).query(february).expect(403);
      await staff.get(path).query(february).expect(403);
    }
  });
});
