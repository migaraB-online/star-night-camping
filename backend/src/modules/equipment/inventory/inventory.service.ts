import type { GearStock, GearStockList, GearStockQuery } from '@star-night/shared';
import { AppError } from '../../../lib/app-error.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { sriLankaDate, sriLankaMidnight } from '../../../lib/sri-lanka-time.js';
import { lockStock } from '../../contracts.js';
import type { Item } from '../gear/gear.service.js';
import { lockGear, matchingGear } from '../gear/manage-gear.service.js';
import { countBooked, fromNowOn } from '../stock.service.js';

/** The whole day in Sri Lanka. Past days are refused, because finished bookings do not count. */
function dayRange(date: string) {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  const now = sriLankaDate(new Date());
  const start = sriLankaMidnight(year, month, day);
  if (start < sriLankaMidnight(now.year, now.month, now.day)) {
    throw new AppError('BAD_REQUEST', 'Choose today or a later date');
  }
  return {
    start: start.toISOString(),
    end: sriLankaMidnight(year, month, day + 1).toISOString(),
  };
}

type StockItem = Pick<Item, 'id' | 'name' | 'category' | 'stockQty' | 'damagedQty'>;

async function toStock(
  db: Transaction,
  { id, name, category, stockQty, damagedQty }: StockItem,
  dates: { start: string; end: string },
): Promise<GearStock> {
  const bookedQty = await countBooked(db, id, dates);
  const availableQty = stockQty - damagedQty - bookedQty;
  return { id, name, category, stockQty, damagedQty, bookedQty, availableQty };
}

export async function listStock(
  db: Database,
  { date, search, page, limit }: GearStockQuery,
): Promise<GearStockList> {
  const dates = dayRange(date);
  const where = matchingGear(search);
  const [found, total] = await db.$transaction([
    db.equipmentItem.findMany({
      where,
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.equipmentItem.count({ where }),
  ]);
  const items: GearStock[] = [];
  // One after the other, so this page does not take all the database connections.
  for (const item of found) items.push(await toStock(db, item, dates));
  return { items, page, limit, total };
}

/** Changes how many we own. It can always go up, but not below what customers already booked. */
export const setStock = (db: Database, id: string, stockQty: number): Promise<void> =>
  db.$transaction(async (tx) => {
    // The same lock as the checkout, so nobody books while we count.
    await lockStock(tx, [{ type: 'EQUIPMENT_RENTAL', id }]);
    const item = await lockGear(tx, id);
    if (stockQty < item.stockQty) {
      const booked = await countBooked(tx, item.id, fromNowOn());
      if (stockQty < booked + item.damagedQty) {
        throw new AppError(
          'CONFLICT',
          `The total cannot go below ${booked + item.damagedQty}: ${booked} booked and ${item.damagedQty} damaged`,
        );
      }
    }
    await tx.equipmentItem.update({ where: { id }, data: { stockQty } });
  });
