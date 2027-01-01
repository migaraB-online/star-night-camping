import type { SafariList } from '@star-night/shared';
import type { Transaction } from '../../lib/prisma.js';
import type { GetReservedQuantity } from '../contracts.js';
import { seatAvailability } from './availability.service.js';

export async function listSafaris(
  db: Transaction,
  getReservedQuantity: GetReservedQuantity,
): Promise<SafariList> {
  const routes = await db.safariRoute.findMany({
    where: { archivedAt: null },
    orderBy: { name: 'asc' },
    include: {
      slots: {
        where: { archivedAt: null, startsAt: { gt: new Date() } },
        orderBy: { startsAt: 'asc' },
      },
    },
  });

  const result: SafariList = { routes: [] };
  for (const route of routes) {
    const slots: SafariList['routes'][number]['slots'] = [];
    for (const slot of route.slots) {
      const startsAt = slot.startsAt.toISOString();
      const endsAt = slot.endsAt.toISOString();
      const reserved = await getReservedQuantity(db, {
        type: 'SAFARI_SLOT',
        id: slot.id,
        start: startsAt,
        end: endsAt,
      });
      slots.push({
        id: slot.id,
        startsAt,
        endsAt,
        price: slot.price,
        seatsLeft: seatAvailability(slot.seats, reserved, 1).remaining,
      });
    }
    result.routes.push({
      id: route.id,
      name: route.name,
      details: route.details,
      pickupPoints: route.pickupPoints,
      slots,
    });
  }
  return result;
}
