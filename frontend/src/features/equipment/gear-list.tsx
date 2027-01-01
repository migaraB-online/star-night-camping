'use client';

import type { Gear, GearQuery } from '@star-night/shared';
import Link from 'next/link';
import { PageTitle } from '@/components/layout/page-title';
import { Pagination } from '@/components/layout/pagination';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { GearPhoto } from './gear-photo';
import { GearPrices } from './gear-prices';
import { useGearCategories, useGearList } from './use-gear';

type Filters = Pick<GearQuery, 'category' | 'offer'>;

// The filters are in the address, so the back button works and a link can be shared.
const hrefFor = ({ category, offer }: Filters, page = 1) => {
  const query = new URLSearchParams();
  if (offer) query.set('offer', offer);
  if (category) query.set('category', category);
  if (page > 1) query.set('page', String(page));
  return `/equipment${query.size ? `?${query}` : ''}`;
};

export function GearList({ query }: { query: GearQuery }) {
  const { data, error, isPlaceholderData } = useGearList(query);
  const { category, offer } = query;

  return (
    <section className="wrap py-12">
      <PageTitle>Camping gear</PageTitle>
      <GearFilters category={category} offer={offer} />
      <div className="mt-8 grid gap-8" aria-busy={isPlaceholderData}>
        {error ? (
          <FieldError>{error.message}</FieldError>
        ) : !data ? (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        ) : data.items.length ? (
          <>
            <ul className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
              {data.items.map((gear, index) => (
                <GearCard key={gear.id} gear={gear} eager={index < 4} />
              ))}
            </ul>
            <Pagination {...data} hrefFor={(page) => hrefFor(query, page)} />
          </>
        ) : (
          <p role="status" className="text-muted-foreground">
            {data.total ? 'This page is empty.' : 'There is no gear to show here.'}{' '}
            {(data.total > 0 || category || offer) && (
              <Link href="/equipment" className="underline underline-offset-4">
                Show all gear
              </Link>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

function GearFilters({ category, offer }: Filters) {
  const { data: categories = [] } = useGearCategories();
  return (
    <div className="mt-8 grid gap-4">
      <FilterRow
        label="Rent or buy"
        options={[
          { name: 'Rent or buy', href: hrefFor({ category }), active: !offer },
          { name: 'Rent', href: hrefFor({ category, offer: 'rent' }), active: offer === 'rent' },
          { name: 'Buy', href: hrefFor({ category, offer: 'buy' }), active: offer === 'buy' },
        ]}
      />
      {categories.length > 1 && (
        <FilterRow
          label="Category"
          options={[
            { name: 'All gear', href: hrefFor({ offer }), active: !category },
            ...categories.map(({ id, name }) => ({
              name,
              href: hrefFor({ offer, category: id }),
              active: category === id,
            })),
          ]}
        />
      )}
    </div>
  );
}

interface FilterRowProps {
  label: string;
  options: { name: string; href: string; active: boolean }[];
}

function FilterRow({ label, options }: FilterRowProps) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {options.map(({ name, href, active }) => (
          <li key={href}>
            <Button asChild variant={active ? 'default' : 'outline'}>
              <Link href={href} scroll={false} aria-current={active ? 'true' : undefined}>
                {name}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function GearCard({ gear, eager }: { gear: Gear; eager: boolean }) {
  return (
    <li className="group relative grid content-start gap-3">
      <div className="relative aspect-4/3 overflow-hidden rounded-lg">
        <GearPhoto url={gear.photoUrl} alt="" eager={eager} />
      </div>
      <div>
        <h2 className="text-lg font-semibold wrap-anywhere">
          {/* The link covers the whole card. */}
          <Link
            href={`/equipment/${gear.id}`}
            className="underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >
            {gear.name}
          </Link>
        </h2>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {gear.category.name}, {gear.condition.toLowerCase()}
        </p>
      </div>
      <GearPrices {...gear} />
    </li>
  );
}
