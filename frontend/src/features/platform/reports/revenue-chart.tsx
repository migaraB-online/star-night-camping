'use client';

import { chartTop, formatMoney, partLabel, type Report } from '@star-night/shared';
import { useState } from 'react';

const short = new Intl.NumberFormat('en', { notation: 'compact' });

/** Revenue for each day or month. The same numbers are in the table below it, for screen readers. */
export function RevenueChart({ report }: { report: Report }) {
  const { parts, month } = report;
  const [active, setActive] = useState<number>();
  const top = chartTop(parts.map(({ revenue }) => revenue));
  const shown = parts.find(({ number }) => number === active);

  return (
    <div aria-hidden>
      <p className="min-h-6 text-sm text-muted-foreground">
        {shown ? (
          <>
            {partLabel(report, shown.number)}:{' '}
            <span className="font-semibold text-foreground">{formatMoney(shown.revenue)}</span>,{' '}
            {shown.bookings} {shown.bookings === 1 ? 'booking' : 'bookings'}
          </>
        ) : (
          'In rupees. Tap or point at a bar for details.'
        )}
      </p>
      <div className="mt-6 flex gap-2 text-xs text-muted-foreground tabular-nums">
        <div className="flex h-56 w-9 flex-col justify-between text-right">
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="-my-2 leading-4">
              {short.format(value)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56" onPointerLeave={() => setActive(undefined)}>
            <div className="absolute inset-0 flex flex-col justify-between">
              {[0, 1, 2].map((line) => (
                <div key={line} className="border-t" />
              ))}
            </div>
            <div className="absolute inset-0 flex">
              {parts.map(({ number, revenue }) => (
                <div
                  key={number}
                  onPointerEnter={() => setActive(number)}
                  onPointerDown={() => setActive(number)}
                  className="flex flex-1 items-end px-px hover:bg-muted sm:px-0.5"
                >
                  <div
                    className="mx-auto w-full max-w-10 rounded-t-sm bg-lake dark:bg-ice"
                    style={{ height: `${(revenue / top) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex">
            {parts.map(({ number }) => (
              <span key={number} className="flex w-0 flex-1 justify-center whitespace-nowrap">
                {/* All the days do not fit on a phone. */}
                <span className={month && number !== 1 && number % 5 ? 'hidden lg:inline' : ''}>
                  {month ? number : partLabel(report, number)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
