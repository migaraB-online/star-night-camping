'use client';

import { useCurrentUser } from '@/components/auth/require-user';
import { ResendVerifyEmail } from '@/components/auth/resend-verify-email';
import { PageTitle } from '@/components/layout/page-title';
import { useText } from '@/lib/language';
import { accountTexts } from '@/texts/account';

export function AccountDetails() {
  const t = useText(accountTexts);
  const { name, email, emailVerified } = useCurrentUser();
  return (
    <section className="wrap py-16">
      <PageTitle>{t('account')}</PageTitle>
      {!emailVerified && (
        <div className="mt-8 grid max-w-md gap-3 rounded-lg bg-accent p-4 text-sm text-accent-foreground">
          <p>{t('pleaseConfirm')}</p>
          <ResendVerifyEmail />
        </div>
      )}
      <dl className="mt-8 grid max-w-md grid-cols-[6rem_1fr] gap-y-3 text-sm">
        <dt className="text-muted-foreground">{t('name')}</dt>
        <dd className="break-words">{name}</dd>
        <dt className="text-muted-foreground">{t('email')}</dt>
        <dd className="break-all">{email}</dd>
      </dl>
    </section>
  );
}
