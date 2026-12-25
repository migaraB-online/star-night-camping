import { STOCK_HOLDING_STATUSES } from '@star-night/shared';
import type { GetReservedQuantity } from '../contracts.js';

/** See GetReservedQuantity in contracts.ts for what counts. */
export const getReservedQuantity: GetReservedQuantity = async (db, request) => {
  const now = new Date();
  const { _sum } = await db.bookingLine.aggregate({
    _sum: { qty: true },
    where: {
      type: request.type,
      refId: request.id,
      booking: {
        status: { in: [...STOCK_HOLDING_STATUSES] },
        // The job that marks holds as expired runs only every few minutes, so check the time here.
        OR: [
          { status: { not: 'PENDING' } },
          { holdExpiresAt: null },
          { holdExpiresAt: { gt: now } },
        ],
      },
      ...(request.type !== 'EQUIPMENT_SALE' && {
        start: { lt: new Date(request.end) },
        OR: [
          { end: { gt: new Date(request.start) } },
          // Overdue gear is still with the customer. Completing the booking frees it.
          { type: 'EQUIPMENT_RENTAL', end: { lte: now }, booking: { status: 'CONFIRMED' } },
        ],
      }),
    },
  });
  return _sum.qty ?? 0;
};
