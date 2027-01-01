import type {
  GearChange,
  ManagedGear,
  ManagedGearList,
  ManagedGearQuery,
  NewGear,
} from '@star-night/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import { contains } from '../../../lib/contains.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import type { FileStorage } from '../../contracts.js';
import { recordAudit } from '../../platform/audit/record-audit.js';
import { type Item, withPhotos } from './gear.service.js';

const PHOTO_WIDTH = 600;

const toManaged = (files: FileStorage, item: Item): ManagedGear => ({
  id: item.id,
  name: item.name,
  description: item.description,
  condition: item.condition,
  category: item.category,
  rentPricePerDay: item.rentPricePerDay,
  salePrice: item.salePrice,
  stockQty: item.stockQty,
  photos: item.photos.map(({ fileId }) => ({ fileId, url: files.photoUrl(fileId, PHOTO_WIDTH) })),
});

/** Finds gear by its name or category. Archived gear is left out. */
export const matchingGear = (search: string): Prisma.EquipmentItemWhereInput => ({
  archivedAt: null,
  ...(search && {
    OR: [{ name: contains(search) }, { category: { name: contains(search) } }],
  }),
});

export async function listManagedGear(
  db: Database,
  files: FileStorage,
  { search, page, limit }: ManagedGearQuery,
): Promise<ManagedGearList> {
  const where = matchingGear(search);
  const [items, total] = await db.$transaction([
    db.equipmentItem.findMany({
      where,
      include: withPhotos,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.equipmentItem.count({ where }),
  ]);
  return { items: items.map((item) => toManaged(files, item)), page, limit, total };
}

async function findGear(db: Transaction, id: string): Promise<Item> {
  const item = await db.equipmentItem.findFirst({
    where: { id, archivedAt: null },
    include: withPhotos,
  });
  if (!item) throw new AppError('NOT_FOUND', 'This gear does not exist');
  return item;
}

export const getManagedGear = async (db: Database, files: FileStorage, id: string) =>
  toManaged(files, await findGear(db, id));

/** Holds the gear until the transaction ends, so two changes take turns. */
export async function lockGear(tx: Transaction, id: string): Promise<Item> {
  await tx.$queryRaw`SELECT 1 FROM "EquipmentItem" WHERE "id" = ${id}::uuid FOR NO KEY UPDATE`;
  return findGear(tx, id);
}

/** Finds the category in capital or small letters, so "tents" does not become a second "Tents". */
async function categoryIdFor(tx: Transaction, name: string): Promise<string> {
  const { contains: text, mode } = contains(name);
  const found = await tx.category.findFirst({ where: { name: { equals: text, mode } } });
  const category =
    found ?? (await tx.category.upsert({ where: { name }, update: {}, create: { name } }));
  return category.id;
}

const photoRows = (fileIds: string[]) => fileIds.map((fileId, position) => ({ fileId, position }));

/** A photo belongs to one item only, and the database checks it. */
async function withPhotoCheck<T>(save: () => Promise<T>): Promise<T> {
  try {
    return await save();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('CONFLICT', 'Other gear already uses this photo. Please upload it again.');
    }
    throw error;
  }
}

export const addGear = (
  db: Database,
  files: FileStorage,
  { category, photos, ...values }: NewGear,
): Promise<ManagedGear> =>
  withPhotoCheck(() =>
    db.$transaction(async (tx) => {
      const item = await tx.equipmentItem.create({
        data: {
          ...values,
          categoryId: await categoryIdFor(tx, category),
          photos: { create: photoRows(photos) },
        },
        include: withPhotos,
      });
      return toManaged(files, item);
    }),
  );

const prices = ({ rentPricePerDay, salePrice }: Item) => ({ rentPricePerDay, salePrice });

export const changeGear = (
  db: Database,
  files: FileStorage,
  id: string,
  { category, photos, ...values }: GearChange,
  userId: string,
): Promise<ManagedGear> =>
  withPhotoCheck(() =>
    db.$transaction(async (tx) => {
      const before = await lockGear(tx, id);
      await tx.equipmentPhoto.deleteMany({ where: { itemId: id } });
      const item = await tx.equipmentItem.update({
        where: { id },
        data: {
          ...values,
          categoryId: await categoryIdFor(tx, category),
          photos: { create: photoRows(photos) },
        },
        include: withPhotos,
      });
      await recordAudit(tx, {
        userId,
        action: 'gear.price',
        entity: { type: 'Equipment', id, name: item.name },
        before: prices(before),
        after: prices(item),
      });
      return toManaged(files, item);
    }),
  );

/** Hides the gear. It stays in the database, because old bookings point to it. */
export const archiveGear = (db: Database, id: string, userId: string): Promise<void> =>
  db.$transaction(async (tx) => {
    const item = await lockGear(tx, id);
    await tx.equipmentItem.update({ where: { id }, data: { archivedAt: new Date() } });
    await recordAudit(tx, {
      userId,
      action: 'gear.delete',
      entity: { type: 'Equipment', id, name: item.name },
      before: prices(item),
      after: {},
    });
  });
