import { describe, expect, it } from 'vitest';
import { seatAvailability } from './availability.service.js';

describe('seatAvailability', () => {
  it('takes the reserved seats from the capacity', () => {
    expect(seatAvailability(12, 5, 3)).toEqual({ available: true, remaining: 7 });
  });

  it('allows taking the last seats', () => {
    expect(seatAvailability(12, 9, 3).available).toBe(true);
  });

  it('refuses more than what is left', () => {
    expect(seatAvailability(12, 10, 3)).toEqual({ available: false, remaining: 2 });
  });

  it('never goes below zero', () => {
    expect(seatAvailability(8, 10, 1)).toEqual({ available: false, remaining: 0 });
  });
});
