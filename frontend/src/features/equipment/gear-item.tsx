'use client';

import type { GearDetails } from '@star-night/shared';
import { cn } from 'cn';
import Link from 'next/link';
import { useState } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { FieldError } from '@/components/ui/field';
import { GearPhoto } from './gear-photo';
import { GearPrices } from './gear-prices';
import { useGear } from './use-gear';

export function GearItem({ id }: { id: string }) {
  const { data, error } = useGear(id);
  return (
    <section className="wrap py-12">
      <Link href="/equipment" className="underline underline-offset-4">
        All camping gear
      </Link>
      <div className="mt-6">
        {error ? (
          <FieldError>{error.message}</FieldError>
        ) : data ? (
          <Details gear={data} />
        ) : (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        )}
      </div>
    </section>
  );
}

function Details({ gear }: { gear: GearDetails }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
      <Photos urls={gear.photoUrls} name={gear.name} />
      <div className="grid content-start gap-6">
        <div>
          <div className="wrap-anywhere">
            <PageTitle>{gear.name}</PageTitle>
          </div>
          <p className="mt-3 wrap-anywhere text-muted-foreground">{gear.category.name}</p>
        </div>
        <div className="text-lg">
          <GearPrices {...gear} />
        </div>
        {gear.rentPricePerDay !== null && (
          <p className="max-w-prose text-sm text-muted-foreground">
            One rental day is up to 36 hours: pick up in the morning and return by the next night.
            Each extra day adds 24 hours.
          </p>
        )}
        <p className="max-w-prose wrap-anywhere whitespace-pre-line">{gear.description}</p>
        <p className="wrap-anywhere">
          <span className="text-muted-foreground">Condition:</span> {gear.condition}
        </p>
      </div>
    </div>
  );
}

function Photos({ urls, name }: { urls: string[]; name: string }) {
  const [chosen, setChosen] = useState(0);
  return (
    <div className="grid content-start gap-3">
      <div className="relative aspect-4/3 overflow-hidden rounded-lg">
        <GearPhoto url={urls[chosen]} alt={name} eager />
      </div>
      {urls.length > 1 && (
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6">
          {urls.map((url, index) => (
            <li key={url}>
              <button
                type="button"
                aria-label={`Photo ${index + 1} of ${urls.length}`}
                aria-pressed={index === chosen}
                onClick={() => setChosen(index)}
                className={cn(
                  'relative block aspect-square w-full overflow-hidden rounded-lg outline-offset-2 focus-visible:outline-3',
                  index === chosen && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                )}
              >
                <GearPhoto url={url} alt="" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
