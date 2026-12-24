import { describe, expect, it } from 'vitest';
import { bookingStatusSchema, canChangeStatus, paymentMethodSchema } from './index.js';

describe('canChangeStatus', () => {
  // Written out again on purpose, so nobody allows a new change by accident.
  const allowed = [
    'BANK_TRANSFER PENDING PAYMENT_UPLOADED',
    'BANK_TRANSFER PENDING CANCELLED',
    'BANK_TRANSFER PENDING EXPIRED',
    'BANK_TRANSFER PAYMENT_UPLOADED PENDING',
    'BANK_TRANSFER PAYMENT_UPLOADED CONFIRMED',
    'BANK_TRANSFER PAYMENT_UPLOADED CANCELLED',
    'BANK_TRANSFER CONFIRMED COMPLETED',
    'BANK_TRANSFER CONFIRMED CANCELLED',
    'CASH PENDING CONFIRMED',
    'CASH PENDING CANCELLED',
    'CASH CONFIRMED COMPLETED',
    'CASH CONFIRMED CANCELLED',
  ];

  it('allows these changes and no others', () => {
    const statuses = bookingStatusSchema.options;
    const found = paymentMethodSchema.options.flatMap((method) =>
      statuses.flatMap((from) =>
        statuses
          .filter((to) => canChangeStatus(method, from, to))
          .map((to) => `${method} ${from} ${to}`),
      ),
    );
    expect(found.sort()).toEqual([...allowed].sort());
  });
});
