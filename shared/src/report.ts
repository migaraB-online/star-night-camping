import { z } from 'zod';
import { type BookableType, bookableTypeSchema } from './bookable.js';
import { bookingTotalsSchema } from './dashboard.js';

/** The first year with bookings */
export const FIRST_REPORT_YEAR = 2026;

/** Query string of a report: ?year=2027&month=2, or only the year for a yearly report */
export const reportQuerySchema = z.object({
  year: z.coerce.number().int().min(FIRST_REPORT_YEAR).max(2100),
  month: z.coerce.number().int().min(1).max(12).optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;

export const reportSchema = reportQuerySchema.extend({
  total: bookingTotalsSchema,
  /**
   * A booking with a tent and a safari counts once in each type, so these bookings can add up to
   * more than the total.
   */
  types: z.array(bookingTotalsSchema.extend({ type: bookableTypeSchema })),
  /** Every day of the month, or every month of the year. `number` starts at 1. */
  parts: z.array(bookingTotalsSchema.extend({ number: z.number().int().positive() })),
});
export type Report = z.infer<typeof reportSchema>;

export const TYPE_LABELS: Record<BookableType, string> = {
  EQUIPMENT_RENTAL: 'Gear rental',
  EQUIPMENT_SALE: 'Gear sales',
  SAFARI_SLOT: 'Tuk tuk safaris',
  PACKAGE: 'Packages',
  EXTRA: 'Extras',
};

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** "February 2027", or "2027" for a whole year */
export const reportTitle = ({ year, month }: ReportQuery) =>
  month ? `${MONTHS[month - 1]} ${year}` : String(year);

/** "report-2027-02.pdf", or "report-2027.pdf" for a whole year */
export const reportFileName = ({ year, month }: ReportQuery, type: 'pdf' | 'xlsx') =>
  `report-${year}${month ? `-${String(month).padStart(2, '0')}` : ''}.${type}`;

/** Shown under every report */
export const REPORT_NOTE =
  'A booking counts on the day it was made, in Sri Lanka time. Cancelled and expired bookings are ' +
  'left out. Revenue is the full price of confirmed and completed bookings, without deposits. A ' +
  'booking with more than one type counts once in each type.';

/** "12 Feb" in a monthly report, "Feb" in a yearly one */
export const partLabel = ({ month }: ReportQuery, number: number) =>
  month ? `${number} ${MONTHS[month - 1]?.slice(0, 3)}` : (MONTHS[number - 1]?.slice(0, 3) ?? '');

/** A round number for the top of a chart: 1, 2 or 5 with zeros, and never below the highest value. */
export function chartTop(values: number[]): number {
  const highest = Math.max(10, ...values);
  const zeros = 10 ** Math.floor(Math.log10(highest));
  return ([1, 2, 5, 10].find((step) => step * zeros >= highest) ?? 10) * zeros;
}
