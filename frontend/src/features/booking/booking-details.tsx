'use client';

import { formatMoney, type GuestBooking } from '@star-night/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatDate, formatDateTime } from '@/lib/format-date';
import { useLanguage, useText } from '@/lib/language';
import { guestBookingTexts } from '@/texts/guest-booking';

const LONGEST_TIMER = 2 ** 31 - 1;

/** True once the time to pay is over, also while the page stays open. */
function useHoldEnded(holdExpiresAt: string | null) {
  const end = holdExpiresAt ? Date.parse(holdExpiresAt) : Infinity;
  const [ended, setEnded] = useState(() => end <= Date.now());
  useEffect(() => {
    const left = end - Date.now();
    if (left > LONGEST_TIMER) return;
    const timer = setTimeout(() => setEnded(true), Math.max(left, 0));
    return () => clearTimeout(timer);
  }, [end]);
  return ended;
}

export function BookingDetails({ booking }: { booking: GuestBooking }) {
  const t = useText(guestBookingTexts);
  const { reference, customerName, paymentMethod, total, deposit, holdExpiresAt, lines } = booking;
  const language = useLanguage();
  // The job that ends holds runs only every few minutes, so look at the time here as well.
  const holdEnded = useHoldEnded(holdExpiresAt);
  const status = booking.status === 'PENDING' && holdEnded ? 'EXPIRED' : booking.status;

  return (
    <div className="grid max-w-2xl gap-10">
      <div>
        <p role="status" className="text-2xl font-bold">
          {t(status === 'PENDING' ? `PENDING_${paymentMethod}` : status)}
        </p>
        <div className="mt-2 grid gap-1 text-muted-foreground">
          {status === 'PENDING' && holdExpiresAt && (
            <p>{t('holdUntil', { date: formatDateTime(holdExpiresAt, language) })}</p>
          )}
          {(status === 'PENDING' || status === 'CONFIRMED') && paymentMethod === 'CASH' && (
            <p>{t('cashText')}</p>
          )}
          {status === 'EXPIRED' && <p>{t('expiredText')}</p>}
        </div>
        <dl className="mt-6 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
          <dt className="text-muted-foreground">{t('number')}</dt>
          <dd className="font-semibold wrap-anywhere">{reference}</dd>
          <dt className="text-muted-foreground">{t('bookedBy')}</dt>
          <dd className="wrap-anywhere">{customerName}</dd>
        </dl>
      </div>

      <div>
        <h2 className="text-xl font-bold">{t('items')}</h2>
        <ul className="mt-4 divide-y border-y">
          {lines.map((line) => (
            <li key={line.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-4">
              <div>
                <p className="font-semibold wrap-anywhere">
                  {t('times', { qty: line.qty, name: line.name })}
                </p>
                <Dates line={line} />
              </div>
              <p>{formatMoney(line.total)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
          <dt>{t('total')}</dt>
          <dd className="text-right">{formatMoney(total)}</dd>
          {deposit > 0 && (
            <>
              <dt>{t('deposit')}</dt>
              <dd className="text-right">{formatMoney(deposit)}</dd>
              <dt className="font-bold">{t('toPay')}</dt>
              <dd className="text-right font-bold">{formatMoney(total + deposit)}</dd>
            </>
          )}
        </dl>
      </div>

      <div className="grid justify-items-start gap-2 text-sm text-muted-foreground">
        <p>{t('account')}</p>
        <Link href="/register" className="font-medium text-foreground underline underline-offset-4">
          {t('register')}
        </Link>
      </div>
    </div>
  );
}

function Dates({ line: { type, start, end } }: { line: GuestBooking['lines'][number] }) {
  const t = useText(guestBookingTexts);
  const language = useLanguage();
  // Something they bought has no dates.
  if (!start || !end) return null;
  return (
    <div className="text-sm text-muted-foreground">
      {type === 'PACKAGE' ? (
        // A package is one whole day, and its end is already the next midnight.
        <p>{formatDate(start, language)}</p>
      ) : (
        <>
          <p>{t('from', { date: formatDateTime(start, language) })}</p>
          <p>{t('until', { date: formatDateTime(end, language) })}</p>
        </>
      )}
    </div>
  );
}
