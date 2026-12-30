import { describe, expect, it } from 'vitest';
import { rentalDays } from './rental-days.js';

const HOUR = 60 * 60 * 1000;
const start = '2099-01-10T02:30:00.000Z';
const after = (ms: number) => new Date(Date.parse(start) + ms).toISOString();

describe('rentalDays', () => {
  it.each([
    [1, 1],
    [24, 1],
    [36, 1],
    [37, 2],
    [60, 2],
    [61, 3],
    [84, 3],
  ])('%i hours is %i day(s)', (hours, days) => {
    expect(rentalDays(start, after(hours * HOUR))).toBe(days);
  });

  it('starts a new day right after 36 hours', () => {
    expect(rentalDays(start, after(36 * HOUR + 1))).toBe(2);
  });
});
