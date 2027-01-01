import { describe, expect, it } from 'vitest';
import { chartTop, partLabel, reportFileName, reportQuerySchema, reportTitle } from './index.js';

describe('report', () => {
  it.each([
    [{ year: 2027, month: 2 }, 'February 2027', '12 Feb', 'report-2027-02'],
    [{ year: 2027 }, '2027', 'Dec', 'report-2027'],
  ])('names a report and its parts: %o', (query, title, part, file) => {
    expect(reportTitle(query)).toBe(title);
    expect(partLabel(query, 12)).toBe(part);
    expect(reportFileName(query, 'pdf')).toBe(`${file}.pdf`);
    expect(reportFileName(query, 'xlsx')).toBe(`${file}.xlsx`);
  });

  it.each([{}, { year: 'x' }, { year: 2025 }, { year: 2027, month: 0 }, { year: 2027, month: 13 }])(
    'refuses %o',
    (query) => {
      expect(reportQuerySchema.safeParse(query).success).toBe(false);
    },
  );

  it.each([
    [0, 10],
    [10, 10],
    [11, 20],
    [45_000, 50_000],
    [50_001, 100_000],
    [1_234_567, 2_000_000],
  ])('ends a chart with a highest value of %i at %i', (highest, top) => {
    expect(chartTop([0, highest])).toBe(top);
  });
});
