import {
  type BookingTotals,
  partLabel,
  type Report,
  REPORT_NOTE,
  reportTitle,
  TYPE_LABELS,
} from '@star-night/shared';
import writeExcelFile from 'write-excel-file/node';

type Row = BookingTotals & { label: string };

/** One table on its own sheet. Amounts are numbers, so the owner can add and sort them. */
function tableSheet(sheet: string, first: string, rows: Row[], total: BookingTotals) {
  const bold = { fontWeight: 'bold' } as const;
  const money = { format: '#,##0' };
  return {
    sheet,
    columns: [{ width: 20 }, { width: 12 }, { width: 16 }],
    stickyRowsCount: 1,
    data: [
      [
        { value: first, ...bold },
        { value: 'Bookings', align: 'right' as const, ...bold },
        { value: 'Revenue (Rs.)', align: 'right' as const, ...bold },
      ],
      ...rows.map(({ label, bookings, revenue }) => [
        label,
        bookings,
        { value: revenue, ...money },
      ]),
      [
        { value: 'Total', ...bold },
        { value: total.bookings, ...bold },
        { value: total.revenue, ...money, ...bold },
      ],
    ],
  };
}

/** The same numbers as the PDF, as an Excel file. */
export function createReportExcel(report: Report): Promise<Buffer> {
  const { month, types, parts, total } = report;
  const byType = types.map((row) => ({ ...row, label: TYPE_LABELS[row.type] }));
  const byPart = parts.map((row) => ({ ...row, label: partLabel(report, row.number) }));
  return writeExcelFile([
    tableSheet('By type', 'Type', byType, total),
    tableSheet(month ? 'By day' : 'By month', month ? 'Day' : 'Month', byPart, total),
    {
      sheet: 'About',
      columns: [{ width: 80 }],
      data: [
        [{ value: reportTitle(report), fontWeight: 'bold' }],
        [{ value: REPORT_NOTE, wrap: true }],
      ],
    },
  ]).toBuffer();
}
