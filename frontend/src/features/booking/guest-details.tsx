'use client';

import {
  checkGuestCodeSchema,
  type GuestDetails,
  guestDetailsSchema,
  guestProofSchema,
  okSchema,
} from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { SimpleForm } from '@/components/form/simple-form';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { useText } from '@/lib/language';
import { guestDetailsTexts } from '@/texts/guest-details';

/** Send this with the booking. The proof works for one booking, for one hour. */
export type ConfirmedGuest = GuestDetails & { proof: string };

const codeOnly = checkGuestCodeSchema.pick({ code: true });

const useSendCode = () =>
  useMutation({
    mutationFn: ({ email }: GuestDetails) =>
      api('/guest/code', okSchema, { method: 'POST', body: { email } }),
  });

/**
 * The checkout step for someone without an account: their details, and then the code we email them.
 * Do not show it to people who are signed in.
 */
export function GuestDetailsStep({
  onConfirmed,
}: {
  onConfirmed: (guest: ConfirmedGuest) => void;
}) {
  const [details, setDetails] = useState<GuestDetails>();
  const [codeSent, setCodeSent] = useState(false);

  if (details && codeSent) {
    return (
      <EmailCode
        details={details}
        onConfirmed={(proof) => onConfirmed({ ...details, proof })}
        onBack={() => setCodeSent(false)}
      />
    );
  }
  return (
    <DetailsForm
      details={details}
      onSent={(sent) => {
        setDetails(sent);
        setCodeSent(true);
      }}
    />
  );
}

interface DetailsFormProps {
  /** What they typed before, when they come back to change it. */
  details?: GuestDetails;
  onSent: (details: GuestDetails) => void;
}

function DetailsForm({ details, onSent }: DetailsFormProps) {
  const t = useText(guestDetailsTexts);
  const next = encodeURIComponent(usePathname());
  const send = useSendCode();
  const linkStyle = 'font-medium text-foreground underline underline-offset-4';

  return (
    <div className="max-w-sm">
      <div className="mb-6 text-sm text-muted-foreground">
        <p>{t('account')}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Link href={`/sign-in?next=${next}`} className={linkStyle}>
            {t('signIn')}
          </Link>
          <Link href={`/register?next=${next}`} className={linkStyle}>
            {t('register')}
          </Link>
        </p>
      </div>
      <SimpleForm
        schema={guestDetailsSchema}
        fields={[
          {
            name: 'name',
            label: t('name'),
            type: 'text',
            autoComplete: 'name',
            defaultValue: details?.name,
          },
          {
            name: 'email',
            label: t('email'),
            type: 'email',
            autoComplete: 'email',
            hint: t('emailHint'),
            defaultValue: details?.email,
          },
          {
            name: 'phone',
            label: t('phone'),
            type: 'tel',
            autoComplete: 'tel',
            defaultValue: details?.phone,
          },
        ]}
        submitLabel={t('sendCode')}
        busy={send.isPending}
        error={send.error?.message}
        onSubmit={(values) => {
          // The code they have still works when only the name or phone is different.
          if (values.email === details?.email) onSent(values);
          else send.mutate(values, { onSuccess: () => onSent(values) });
        }}
      />
    </div>
  );
}

interface EmailCodeProps {
  details: GuestDetails;
  onConfirmed: (proof: string) => void;
  onBack: () => void;
}

export function EmailCode({ details, onConfirmed, onBack }: EmailCodeProps) {
  const t = useText(guestDetailsTexts);
  const { email } = details;
  const again = useSendCode();
  const check = useMutation({
    mutationFn: ({ code }: { code: string }) =>
      api('/guest/code/check', guestProofSchema, { method: 'POST', body: { email, code } }),
    onSuccess: ({ proof }) => onConfirmed(proof),
  });
  // A code works once, so the button stays off after the right one.
  const busy = check.isPending || check.isSuccess || again.isPending;

  return (
    <div className="max-w-sm">
      <p role="status" className="mb-6 wrap-anywhere text-muted-foreground">
        {again.isSuccess ? t('newCodeSent') : t('codeSent', { email })}
      </p>
      <SimpleForm
        schema={codeOnly}
        fields={[
          {
            name: 'code',
            label: t('code'),
            type: 'text',
            inputMode: 'numeric',
            autoComplete: 'one-time-code',
            hint: t('codeHint'),
          },
        ]}
        submitLabel={t('confirm')}
        busy={busy}
        error={check.error?.message}
        onSubmit={(values) => check.mutate(values)}
      />
      <div className="mt-6 grid justify-items-start gap-3">
        {again.error && <FieldError>{again.error.message}</FieldError>}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              check.reset();
              again.mutate(details);
            }}
          >
            {t('newCode')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onBack}>
            {t('change')}
          </Button>
        </div>
      </div>
    </div>
  );
}
