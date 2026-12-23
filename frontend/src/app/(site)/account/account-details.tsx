'use client';

import { useCurrentUser } from '@/components/auth/require-user';
import { ResendVerifyEmail } from '@/components/auth/resend-verify-email';
import { PageTitle } from '@/components/layout/page-title';

export function AccountDetails() {
  const { name, email, emailVerified } = useCurrentUser();
  return (
    <section className="wrap py-16">
      <PageTitle>Your account</PageTitle>
      {!emailVerified && (
        <div className="mt-8 grid max-w-md gap-3 rounded-lg bg-accent p-4 text-sm text-accent-foreground">
          <p>
            Please confirm your email so your booking messages reach you. We sent you a link when
            you registered.
          </p>
          <ResendVerifyEmail />
        </div>
      )}
      <dl className="mt-8 grid max-w-md grid-cols-[6rem_1fr] gap-y-3 text-sm">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="break-words">{name}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="break-all">{email}</dd>
      </dl>
    </section>
  );
}
