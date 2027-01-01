'use client';

import { okSchema, sendBookingLinkSchema, type SendBookingLinkInput } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { useText } from '@/lib/language';
import { guestBookingTexts } from '@/texts/guest-booking';

/** Sends the private link again. The answer never says whether the booking exists. */
export function AskForLink({ text }: { text: string }) {
  const t = useText(guestBookingTexts);
  const send = useMutation({
    mutationFn: (body: SendBookingLinkInput) =>
      api('/guest/booking/link', okSchema, { method: 'POST', body }),
  });

  if (send.isSuccess) {
    return (
      <p role="status" className="max-w-prose wrap-anywhere text-muted-foreground">
        {t('linkSent', { email: send.variables.email })}
      </p>
    );
  }
  return (
    <div className="max-w-sm">
      <p className="mb-6 text-muted-foreground">{text}</p>
      <SimpleForm
        schema={sendBookingLinkSchema}
        fields={[
          { name: 'reference', label: t('number'), type: 'text', autoComplete: 'off' },
          { name: 'email', label: t('email'), type: 'email', autoComplete: 'email' },
        ]}
        submitLabel={t('sendLink')}
        busy={send.isPending}
        error={send.error?.message}
        onSubmit={(values) => send.mutate(values)}
      />
    </div>
  );
}
