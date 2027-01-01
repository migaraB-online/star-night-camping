import { z } from 'zod';
import { paginatedSchema, paginationQuerySchema } from './api.js';
import { moneySchema } from './money.js';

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
