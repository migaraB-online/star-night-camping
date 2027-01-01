import type { Gear, GearCategory, GearDetails, GearList, GearQuery } from '@star-night/shared';
import { z } from 'zod';
import type { Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import type { Database } from '../../../lib/prisma.js';
import type { FileStorage } from '../../contracts.js';

const LIST_PHOTO_WIDTH = 600;

export const withPhotos = {
  category: { select: { id: true, name: true } },
  photos: { select: { fileId: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.EquipmentItemInclude;
export type Item = Prisma.EquipmentItemGetPayload<{ include: typeof withPhotos }>;

// Customers do not see how many we own or how many are damaged.
const publicFields = ({ id, name, condition, category, rentPricePerDay, salePrice }: Item) => ({
  id,
  name,
  condition,
  category,
  rentPricePerDay,
  salePrice,
});

export async function listGear(
  db: Database,
  files: FileStorage,
  { category, offer, page, limit }: GearQuery,
): Promise<GearList> {
  const where: Prisma.EquipmentItemWhereInput = {
    archivedAt: null,
    categoryId: category,
    ...(offer === 'rent' && { rentPricePerDay: { not: null } }),
    ...(offer === 'buy' && { salePrice: { not: null } }),
  };
  const [items, total] = await db.$transaction([
    db.equipmentItem.findMany({
      where,
      include: { ...withPhotos, photos: { ...withPhotos.photos, take: 1 } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.equipmentItem.count({ where }),
  ]);
  const toGear = (item: Item): Gear => {
    const [photo] = item.photos;
    return {
      ...publicFields(item),
      photoUrl: photo ? files.photoUrl(photo.fileId, LIST_PHOTO_WIDTH) : null,
    };
  };
  return { items: items.map(toGear), page, limit, total };
}

/** Only categories that have something to show. */
export const listCategories = (db: Database): Promise<GearCategory[]> =>
  db.category.findMany({
    where: { items: { some: { archivedAt: null } } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

export async function getGear(db: Database, files: FileStorage, id: string): Promise<GearDetails> {
  // The id comes from the address, and the database fails on text that is not a UUID.
  const item = z.uuid().safeParse(id).success
    ? await db.equipmentItem.findFirst({ where: { id, archivedAt: null }, include: withPhotos })
    : null;
  if (!item) throw new AppError('NOT_FOUND', 'This item is not available');
  return {
    ...publicFields(item),
    description: item.description,
    photoUrls: item.photos.map(({ fileId }) => files.photoUrl(fileId)),
  };
}
