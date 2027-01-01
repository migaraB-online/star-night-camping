import { z } from 'zod';
import { paginatedSchema, paginationQuerySchema } from './api.js';
import { moneySchema } from './money.js';
import { uploadedPhotoSchema } from './upload.js';

export const gearCategorySchema = z.object({ id: z.string(), name: z.string() });
export type GearCategory = z.infer<typeof gearCategorySchema>;

export const gearCategoriesSchema = z.array(gearCategorySchema);

/** Gear as customers see it in the list. */
export const gearSchema = z.object({
  id: z.string(),
  name: z.string(),
  condition: z.string(),
  category: gearCategorySchema,
  /** Empty when it is not for rent */
  rentPricePerDay: moneySchema.nullable(),
  /** Empty when it is not for sale */
  salePrice: moneySchema.nullable(),
  /** The first photo, if there is one */
  photoUrl: z.url().nullable(),
});
export type Gear = z.infer<typeof gearSchema>;

/** One item on its own page, with every photo. */
export const gearDetailsSchema = gearSchema.omit({ photoUrl: true }).extend({
  description: z.string(),
  photoUrls: z.array(z.url()),
});
export type GearDetails = z.infer<typeof gearDetailsSchema>;

/** Query string of the gear list: ?category=&offer=&page=&limit= */
export const gearQuerySchema = paginationQuerySchema.extend({
  category: z.uuid().optional(),
  offer: z.enum(['rent', 'buy']).optional(),
});
export type GearQuery = z.infer<typeof gearQuerySchema>;

export const gearListSchema = paginatedSchema(gearSchema);
export type GearList = z.infer<typeof gearListSchema>;

/** Gear as staff see it. The first photo is the one in the list. */
export const managedGearSchema = gearSchema.omit({ photoUrl: true }).extend({
  description: z.string(),
  stockQty: z.number().int(),
  photos: z.array(uploadedPhotoSchema),
});
export type ManagedGear = z.infer<typeof managedGearSchema>;

/** Query string of the staff list: ?search=&page=&limit= */
export const managedGearQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).default(''),
});
export type ManagedGearQuery = z.infer<typeof managedGearQuerySchema>;

export const managedGearListSchema = paginatedSchema(managedGearSchema);
export type ManagedGearList = z.infer<typeof managedGearListSchema>;

export const MAX_GEAR_PHOTOS = 10;

const textSchema = (max: number) =>
  z.string().trim().min(1, 'Fill this in').max(max, `Use at most ${max} letters`);

// The highest numbers only catch typing mistakes, and keep a bill small enough for the database.
const wholeNumberSchema = (max: number) =>
  z
    .number('Enter a number')
    .int('Use a whole number')
    .min(0, 'Use 0 or more')
    .max(max, `Use ${max} or less`);
const priceSchema = wholeNumberSchema(1_000_000).nullable();

const gearFields = z.object({
  name: textSchema(100),
  /** The name of the category. A new name makes a new category. */
  category: textSchema(50),
  description: textSchema(2000),
  condition: textSchema(50),
  rentPricePerDay: priceSchema,
  salePrice: priceSchema,
  /** The `fileId` of each photo, in the order customers see them. */
  photos: z
    .array(z.string().regex(/^photos\/[\w-]+$/, 'This is not a product photo'))
    .max(MAX_GEAR_PHOTOS, `Use at most ${MAX_GEAR_PHOTOS} photos`)
    .refine((ids) => new Set(ids).size === ids.length, 'A photo is in the list twice'),
});

const hasPrice = ({ rentPricePerDay, salePrice }: z.infer<typeof gearFields>) =>
  rentPricePerDay !== null || salePrice !== null;
const noPrice = { path: ['rentPricePerDay'], message: 'Enter a price for renting or buying' };

/** Changes everything except the stock. */
export const gearChangeSchema = gearFields.refine(hasPrice, noPrice);
export type GearChange = z.infer<typeof gearChangeSchema>;

/** Only the total. Booked and damaged gear is counted, not typed. */
export const stockChangeSchema = z.object({ stockQty: wholeNumberSchema(10_000) });
export type StockChange = z.infer<typeof stockChangeSchema>;

export const newGearSchema = gearFields.extend(stockChangeSchema.shape).refine(hasPrice, noPrice);
export type NewGear = z.infer<typeof newGearSchema>;

/** The stock of one item on one day. */
export const gearStockSchema = gearSchema.pick({ id: true, name: true, category: true }).extend({
  /** Everything we own, including damaged gear */
  stockQty: z.number().int(),
  damagedQty: z.number().int(),
  /** Rented at the busiest moment of the day, and sold but not picked up yet */
  bookedQty: z.number().int(),
  /** Below 0 when more is booked than we can give, such as after damage */
  availableQty: z.number().int(),
});
export type GearStock = z.infer<typeof gearStockSchema>;

/** Query string of the stock list: ?date=2027-01-31&search=&page=&limit= The day is in Sri Lanka. */
export const gearStockQuerySchema = managedGearQuerySchema.extend({ date: z.iso.date() });
export type GearStockQuery = z.infer<typeof gearStockQuerySchema>;

export const gearStockListSchema = paginatedSchema(gearStockSchema);
export type GearStockList = z.infer<typeof gearStockListSchema>;
