import type { Quote } from '@star-night/shared';
import { AppError } from '../../lib/app-error.js';
import type { Transaction } from '../../lib/prisma.js';
import { packageQuote } from './pricing.service.js';

export async function getPackageQuote(db: Transaction, id: string, guests: number): Promise<Quote> {
  const pkg = await db.campingPackage.findFirst({ where: { id, archivedAt: null } });
  if (!pkg) throw new AppError('NOT_FOUND', 'This package is not available');
  return packageQuote(pkg, guests);
}
