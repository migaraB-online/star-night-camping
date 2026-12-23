import { describe, expect, it } from 'vitest';
import {
  ACCESS_MATRIX,
  accessScope,
  bookableRequestSchema,
  customerDetailsSchema,
  emailSchema,
  formatMoney,
  moneySchema,
  paginationQuerySchema,
  phoneSchema,
} from './index.js';

describe('access matrix', () => {
  // Written out again on purpose, so nobody opens up access by accident.
  const rows = [
    ['booking:view', 'any', 'any', 'own'],
    ['booking:cancel', 'any', 'any', 'own'],
    ['payment:review', 'any', 'any', 'none'],
    ['catalogue:write', 'any', 'any', 'none'],
    ['catalogue:delete', 'any', 'none', 'none'],
    ['return:manage', 'any', 'any', 'none'],
    ['driver:assign', 'any', 'any', 'none'],
    ['review:hide', 'any', 'none', 'none'],
    ['customer:manage', 'any', 'none', 'none'],
    ['report:view', 'any', 'none', 'none'],
    ['settings:manage', 'any', 'none', 'none'],
    ['bank-details:manage', 'any', 'none', 'none'],
    ['promo-code:manage', 'any', 'none', 'none'],
    ['staff:manage', 'any', 'none', 'none'],
    ['audit-log:view', 'any', 'none', 'none'],
  ] as const;

  it.each(rows)('%s is %s for owners, %s for staff and %s for customers', (name, ...scopes) => {
    expect([
      accessScope('OWNER', name),
      accessScope('STAFF', name),
      accessScope('CUSTOMER', name),
    ]).toEqual(scopes);
  });

  it('has every permission in the list above', () => {
    expect(rows.map(([name]) => name)).toEqual(Object.keys(ACCESS_MATRIX));
  });
});

describe('bookable request', () => {
  const request = {
    type: 'EQUIPMENT_RENTAL',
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

  it('needs dates for a rental but not for a sale', () => {
    const { type, id, qty } = request;
    expect(bookableRequestSchema.safeParse({ type, id, qty }).success).toBe(false);
    expect(bookableRequestSchema.parse({ ...request, type: 'EQUIPMENT_SALE' })).toEqual({
      type: 'EQUIPMENT_SALE',
      id,
      qty,
    });
  });
});

describe('email', () => {
  it('trims and lower-cases, so one address is one account', () => {
    expect(emailSchema.parse('  Kamala@Example.com ')).toBe('kamala@example.com');
    expect(emailSchema.safeParse('kamala').success).toBe(false);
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

describe('phone', () => {
  it.each([
    ['077 123 4567', '+94771234567'],
    ['+94 77-123-4567', '+94771234567'],
    ['0094771234567', '+94771234567'],
    ['+44 (20) 7946 0958', '+442079460958'],
  ])('saves %s as %s', (typed, saved) => {
    expect(phoneSchema.parse(typed)).toBe(saved);
    expect(phoneSchema.parse(saved)).toBe(saved);
  });

  it.each(['', '12345', '771234567', 'call me', '+94 77 123 4567 ext 9'])('refuses "%s"', (typed) =>
    expect(phoneSchema.safeParse(typed).success).toBe(false),
  );

  it('can be left empty for a customer', () => {
    const details = { name: 'Nimal', email: 'nimal@example.com' };
    for (const phone of ['', '  ', null]) {
      expect(customerDetailsSchema.parse({ ...details, phone }).phone).toBeNull();
    }
    expect(customerDetailsSchema.safeParse(details).success).toBe(false);
  });
});
