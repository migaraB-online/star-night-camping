import { describe, expect, it } from 'vitest';
import { refundPercent, settingsInputSchema } from './settings.js';

const base = { holdHours: 48, advancePercent: 30, depositPercent: 10 };
const check = (refundRules: object[], other = {}) =>
  settingsInputSchema.safeParse({ ...base, ...other, refundRules });
const problems = (result: ReturnType<typeof check>) =>
  result.error?.issues.map(({ path }) => path.join('.'));

describe('settings', () => {
  it('sorts the refund rules, most days first', () => {
    const rules = [
      { days: 2, percent: 50 },
      { days: 7, percent: 100 },
    ];
    expect(check(rules).data?.refundRules).toEqual([rules[1], rules[0]]);
  });

  it('refuses the same days twice, and more money for cancelling later', () => {
    const twice = check([
      { days: 7, percent: 50 },
      { days: 7, percent: 50 },
    ]);
    expect(problems(twice)).toEqual(['refundRules.1.days']);
    const upsideDown = check([
      { days: 2, percent: 100 },
      { days: 7, percent: 50 },
    ]);
    expect(problems(upsideDown)).toEqual(['refundRules.0.percent']);
  });

  it.each([
    { holdHours: 0 },
    { holdHours: 1.5 },
    { holdHours: undefined },
    { advancePercent: 0 },
    { advancePercent: 101 },
    { depositPercent: -1 },
    { depositPercent: '10' },
  ])('refuses %o', (wrong) => {
    expect(problems(check([], wrong))).toEqual(Object.keys(wrong));
  });
});

describe('refundPercent', () => {
  const now = new Date('2027-01-20T08:00:00Z');
  const rules = [
    { days: 7, percent: 100 },
    { days: 2, percent: 50 },
  ];
  it.each([
    ['2027-02-20T08:00:00Z', 100],
    ['2027-01-27T08:00:00Z', 100],
    ['2027-01-27T07:59:59Z', 50],
    ['2027-01-22T08:00:00Z', 50],
    ['2027-01-22T07:59:59Z', 0],
    ['2027-01-19T08:00:00Z', 0],
  ])('for a start at %s is %i%', (start, percent) => {
    expect(refundPercent(rules, new Date(start), now)).toBe(percent);
  });

  it('is nothing without rules, and never works after the start', () => {
    expect(refundPercent([], new Date('2027-03-01'), now)).toBe(0);
    const always = [{ days: 0, percent: 20 }];
    expect(refundPercent(always, new Date('2027-01-20T09:00:00Z'), now)).toBe(20);
    expect(refundPercent(always, new Date('2027-01-20T07:00:00Z'), now)).toBe(0);
  });
});
