import { CURRENCY, type Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';

type PackagePricing = {
  name: string;
  pricePerPerson: number;
  minGuests: number;
  maxGuests: number;
};

export function packageQuote(pkg: PackagePricing, guests: number): Quote {
  if (guests < pkg.minGuests || guests > pkg.maxGuests) {
    throw new AppError(
      'BAD_REQUEST',
      `This package is for ${pkg.minGuests} to ${pkg.maxGuests} guests`,
    );
  }
  return {
    unitPrice: pkg.pricePerPerson,
    name: pkg.name,
    total: pkg.pricePerPerson * guests,
    currency: CURRENCY,
  };
}
