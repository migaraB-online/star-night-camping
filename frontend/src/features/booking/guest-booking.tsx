'use client';

import { guestBookingSchema } from '@star-night/shared';
import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { useText } from '@/lib/language';
import { linkToken } from '@/lib/link-token';
import { guestBookingTexts } from '@/texts/guest-booking';
import { AskForLink } from './ask-for-link';
import { BookingDetails } from './booking-details';

const onHashChange = (changed: () => void) => {
  addEventListener('hashchange', changed);
  return () => removeEventListener('hashchange', changed);
};

/** The secret from the address, or null on the server, which never sees it. */
const useLinkToken = () => useSyncExternalStore(onHashChange, linkToken, () => null);

const isEnded = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);

export function GuestBookingPage() {
  const t = useText(guestBookingTexts);
  return (
    <section className="wrap py-12">
      <PageTitle>{t('title')}</PageTitle>
      <div className="mt-8">
        <Content />
      </div>
    </section>
  );
}

function Content() {
  const t = useText(guestBookingTexts);
  const token = useLinkToken();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['guest-booking', token],
    queryFn: () =>
      api('/guest/booking', guestBookingSchema, { method: 'POST', body: { token: token ?? '' } }),
    enabled: Boolean(token),
    retry: (count, problem) => count < 1 && !isEnded(problem),
  });

  if (token === '') return <AskForLink text={t('askText')} />;
  if (isEnded(error)) return <AskForLink text={t('linkEnded')} />;
  if (data) return <BookingDetails key={data.holdExpiresAt} booking={data} />;
  if (error) {
    return (
      <div className="grid justify-items-start gap-4">
        <FieldError>{t('failed')}</FieldError>
        <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
          {t('tryAgain')}
        </Button>
      </div>
    );
  }
  return (
    <p role="status" className="text-muted-foreground">
      {t('loading')}
    </p>
  );
}
