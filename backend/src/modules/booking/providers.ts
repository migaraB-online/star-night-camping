import type { BookableType } from '@star-night/shared';
import type { BookableProvider } from '../contracts.js';
import { equipmentProvider } from '../equipment/stock.service.js';
import { experiencesProvider } from '../experiences/provider.js';

const PROVIDERS: Record<BookableType, BookableProvider> = {
  EQUIPMENT_RENTAL: equipmentProvider,
  EQUIPMENT_SALE: equipmentProvider,
  SAFARI_SLOT: experiencesProvider,
  PACKAGE: experiencesProvider,
  EXTRA: experiencesProvider,
};

/** The module that knows the stock and the price of this type. */
export const providerFor = (type: BookableType) => PROVIDERS[type];
