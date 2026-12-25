import {
  chartTop,
  formatMoney,
  partLabel,
  type Report,
  REPORT_NOTE,
  reportTitle,
  TYPE_LABELS,
} from '@star-night/shared';
import PDFDocument from 'pdfkit';

const INK = '#031019';
const GREY = '#4a6272';
const LINE = '#cfd8db';
const BLUE = '#316d92';

// An A4 page, in points
const LEFT = 50;
const WIDTH = 495;
const RIGHT = LEFT + WIDTH;
const ROW = 21;

type Doc = InstanceType<typeof PDFDocument>;
type Row = [label: string, bookings: string, revenue: string];

function heading(doc: Doc, text: string, y: number) {
  doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text(text, LEFT, y);
}

/** Three columns with the numbers on the right. Returns where the table ends. */
function table(doc: Doc, rows: Row[], top: number): number {
  let y = top;
  rows.forEach(([label, bookings, revenue], index) => {
    const isHead = index === 0;
    const isTotal = index === rows.length - 1;
    doc
      .font(isHead || isTotal ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(10)
      .fillColor(isHead ? GREY : INK)
      .text(label, LEFT, y + 6, { lineBreak: false })
      .text(bookings, LEFT + 200, y + 6, { width: 100, align: 'right', lineBreak: false })
      .text(revenue, LEFT + 320, y + 6, { width: WIDTH - 320, align: 'right', lineBreak: false });
    y += ROW;
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(0.5).strokeColor(LINE).stroke();
  });
  return y;
}

function chart(doc: Doc, report: Report, top: number) {
  const height = 150;
  const left = LEFT + 66;
  const bottom = top + height;
  const highest = chartTop(report.parts.map(({ revenue }) => revenue));
  doc.font('Helvetica').fontSize(8);
  for (const value of [0, highest / 2, highest]) {
    const y = bottom - (value / highest) * height;
    doc.moveTo(left, y).lineTo(RIGHT, y).lineWidth(0.5).strokeColor(LINE).stroke();
    doc
      .fillColor(GREY)
      .text(formatMoney(value), LEFT, y - 4, { width: 60, align: 'right', lineBreak: false });
  }
  const step = (RIGHT - left) / report.parts.length;
  for (const { number, revenue } of report.parts) {
    const x = left + (number - 1) * step;
    const size = (revenue / highest) * height;
    if (size) doc.rect(x + step * 0.12, bottom - size, step * 0.76, size).fill(BLUE);
    const label = report.month ? String(number) : partLabel(report, number);
    doc
      .fillColor(GREY)
      .text(label, x - 5, bottom + 5, { width: step + 10, align: 'center', lineBreak: false });
  }
}

/** The report as an A4 file: the totals and a chart first, then every day or month. */
export function createReportPdf(report: Report): Promise<Buffer> {
  const title = reportTitle(report);
  const doc = new PDFDocument({
    size: 'A4',
    margin: LEFT,
    info: { Title: `Star Night Camping report ${title}` },
  });
  const file = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const { bookings, revenue } = report.total;
  const total: Row = ['Total', String(bookings), formatMoney(revenue)];

  doc.font('Helvetica').fontSize(11).fillColor(GREY).text('Star Night Camping report', LEFT, 50);
  doc.font('Helvetica-Bold').fontSize(26).fillColor(INK).text(title, LEFT, 66);

  doc.font('Helvetica').fontSize(10).fillColor(GREY);
  doc.text('Bookings', LEFT, 115).text('Revenue', LEFT + 160, 115);
  doc.font('Helvetica-Bold').fontSize(20).fillColor(INK);
  doc.text(String(bookings), LEFT, 130).text(formatMoney(revenue), LEFT + 160, 130);

  heading(doc, report.month ? 'Revenue by day' : 'Revenue by month', 180);
  chart(doc, report, 212);

  heading(doc, 'By type', 405);
  const types = report.types.map((row): Row => [
    TYPE_LABELS[row.type],
    String(row.bookings),
    formatMoney(row.revenue),
  ]);
  const end = table(doc, [['Type', 'Bookings', 'Revenue'], ...types, total], 424);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GREY)
    .text(REPORT_NOTE, LEFT, end + 16, { width: WIDTH });

  doc.addPage();
  heading(doc, report.month ? `${title}, by day` : `${title}, by month`, 40);
  const parts = report.parts.map((row): Row => [
    partLabel(report, row.number),
    String(row.bookings),
    formatMoney(row.revenue),
  ]);
  table(doc, [[report.month ? 'Day' : 'Month', 'Bookings', 'Revenue'], ...parts, total], 60);

  doc.end();
  return file;
}
