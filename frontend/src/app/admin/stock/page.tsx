import { gearStockQuerySchema } from '@star-night/shared';
import type { Metadata } from 'next';
import { GearStockPage } from '@/features/equipment/gear-stock';
import { today } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Gear stock' };

export default async function StockPage({ searchParams }: PageProps<'/admin/stock'>) {
  const { date, search, page } = await searchParams;
  const now = today();
  const query = gearStockQuerySchema.safeParse({ date: date ?? now, search, page });
  return (
    <GearStockPage query={query.data ?? gearStockQuerySchema.parse({ date: now })} today={now} />
  );
}
