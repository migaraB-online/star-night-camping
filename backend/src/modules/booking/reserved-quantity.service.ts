import { STOCK_HOLDING_STATUSES } from '@star-night/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import type { GetReservedQuantity } from '../contracts.js';

interface Change {
  at: number;
  qty: number;
}

/** The largest quantity that is out at one moment. */
export function busiestMoment(changes: Change[]): number {
  // What comes back goes first, so a booking that starts when another ends can use the same item.
  changes.sort((a, b) => a.at - b.at || a.qty - b.qty);
  let out = 0;
  let most = 0;
  for (const { qty } of changes) {
    out += qty;
    most = Math.max(most, out);
  }
  return most;
}

/** See GetReservedQuantity in contracts.ts for what counts. */
export const getReservedQuantity: GetReservedQuantity = async (db, request) => {
  const now = new Date();
  const active = {
    type: request.type,
    refId: request.id,
    booking: {
      status: { in: [...STOCK_HOLDING_STATUSES] },
      // The job that marks holds as expired runs only every few minutes, so check the time here.
      OR: [{ status: { not: 'PENDING' } }, { holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
    },
  } satisfies Prisma.BookingLineWhereInput;

  if (request.type === 'EQUIPMENT_SALE') {
    const { _sum } = await db.bookingLine.aggregate({ _sum: { qty: true }, where: active });
    return _sum.qty ?? 0;
  }

  const from = new Date(request.start);
  // Overdue gear is still with the customer. Completing the booking frees it.
  const overdue = {
    type: 'EQUIPMENT_RENTAL',
    end: { lte: now },
    booking: { status: 'CONFIRMED' },
  } satisfies Prisma.BookingLineWhereInput;
  const lines = await db.bookingLine.findMany({
    where: {
      ...active,
      start: { lt: new Date(request.end) },
      OR: [{ end: { gt: from } }, overdue],
    },
    select: {
      type: true,
      start: true,
      end: true,
      qty: true,
      booking: { select: { status: true } },
    },
  });

  return busiestMoment(
    lines.flatMap(({ type, start, end, qty, booking }) => {
      const taken = { at: Math.max(Number(start), from.getTime()), qty };
      const isOverdue =
        type === 'EQUIPMENT_RENTAL' &&
        booking.status === 'CONFIRMED' &&
        Number(end) <= now.getTime();
      return isOverdue ? [taken] : [taken, { at: Number(end), qty: -qty }];
    }),
  );
};
