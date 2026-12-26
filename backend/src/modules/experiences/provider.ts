import { z } from 'zod';
import { AppError } from '../../lib/app-error.js';
import type { BookableProvider, GetReservedQuantity } from '../contracts.js';
import { checkExtraAvailability, getExtraQuote } from './extras.service.js';
import { checkPackageAvailability, getPackageQuote } from './packages.service.js';
import { checkSlotAvailability, getSlotQuote } from './slots.service.js';
import { getReservedQuantity } from '../booking/reserved-quantity.service.js';

// Ids come from the browser, and the database fails on text that is not a UUID
const isId = (id: string) => z.uuid().safeParse(id).success;
const wrongType = () => new AppError('BAD_REQUEST', 'This is not a safari, package or extra');

export function createExperiencesProvider(
  getReservedQuantity: GetReservedQuantity,
): BookableProvider {
  return {
    async checkAvailability(db, request) {
      if (!isId(request.id)) return { available: false, remaining: 0 };
      switch (request.type) {
        case 'SAFARI_SLOT':
          return checkSlotAvailability(db, request, getReservedQuantity);
        case 'PACKAGE':
          return checkPackageAvailability(db, request, getReservedQuantity);
        case 'EXTRA':
          return checkExtraAvailability(db, request.id);
        default:
          throw wrongType();
      }
    },

    async getQuote(db, request) {
      if (!isId(request.id)) throw new AppError('NOT_FOUND', 'This item is not available');
      switch (request.type) {
        case 'SAFARI_SLOT':
          return getSlotQuote(db, request.id, request.qty);
        case 'PACKAGE':
          return getPackageQuote(db, request.id, request.qty);
        case 'EXTRA':
          return getExtraQuote(db, request.id, request.qty);
        default:
          throw wrongType();
      }
    },
  };
}

export const experiencesProvider = createExperiencesProvider(getReservedQuantity);
