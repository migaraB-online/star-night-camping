import type { Availability, BookableRef, BookableRequest, Quote } from '@star-night/shared';

/**
 * Implemented by the equipment and experiences modules.
 * The booking module only uses this interface and never reads their tables.
 */
export interface BookableProvider {
  checkAvailability(request: BookableRequest): Promise<Availability>;
  getQuote(request: BookableRequest): Promise<Quote>;
}

/**
 * Implemented by the booking module. Returns the quantity held by active
 * bookings that overlap the given dates.
 */
export type GetReservedQuantity = (
  request: BookableRef & Pick<BookableRequest, 'start' | 'end'>,
) => Promise<number>;
