import { describe, expect, it } from 'vitest';
import { packageQuote } from './pricing.service.js';

const pkg = { name: 'Lake camp', pricePerPerson: 7500, minGuests: 2, maxGuests: 8 };

describe('packageQuote', () => {
  it('multiplies the price per person by the guests', () => {
    expect(packageQuote(pkg, 3)).toEqual({
      name: 'Lake camp',
      unitPrice: 7500,
      total: 22500,
      currency: 'LKR',
    });
  });

  it('accepts the smallest and largest group', () => {
    expect(packageQuote(pkg, 2).total).toBe(15000);
    expect(packageQuote(pkg, 8).total).toBe(60000);
  });

  it('refuses guests outside the limits', () => {
    expect(() => packageQuote(pkg, 1)).toThrow('2 to 8 guests');
    expect(() => packageQuote(pkg, 9)).toThrow('2 to 8 guests');
  });
});
