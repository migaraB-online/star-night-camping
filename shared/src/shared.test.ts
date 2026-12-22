import { describe, expect, it } from 'vitest';
import {
  accessScope,
  bookableRequestSchema,
  formatMoney,
  moneySchema,
  paginationQuerySchema,
} from './index.js';

describe('access matrix', () => {
  it('limits customers to their own bookings', () => {
    expect(accessScope('CUSTOMER', 'booking:view')).toBe('own');
    expect(accessScope('CUSTOMER', 'payment:review')).toBe('none');
  });

  it('lets staff review payments but not see revenue', () => {
    expect(accessScope('STAFF', 'payment:review')).toBe('any');
    expect(accessScope('STAFF', 'report:view')).toBe('none');
  });
});

describe('bookable request', () => {
  const request = {
    type: 'EQUIPMENT',
    id: 'tent-1',
    start: '2027-01-10T00:00:00Z',
    end: '2027-01-12T00:00:00Z',
    qty: 1,
  };

  it('accepts a valid range', () => {
    expect(bookableRequestSchema.safeParse(request).success).toBe(true);
  });

  it('rejects an empty or reversed range', () => {
    expect(bookableRequestSchema.safeParse({ ...request, end: request.start }).success).toBe(false);
  });
});

describe('money', () => {
  it('only allows whole rupees', () => {
    expect(moneySchema.safeParse(1500).success).toBe(true);
    expect(moneySchema.safeParse(1500.5).success).toBe(false);
  });

  it('formats with separators', () => {
    expect(formatMoney(12000)).toBe('Rs. 12,000');
  });
});

describe('pagination', () => {
  it('applies defaults and caps the page size', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(paginationQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
