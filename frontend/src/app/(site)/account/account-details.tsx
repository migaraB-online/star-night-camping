'use client';

import { useCurrentUser } from '@/components/auth/require-user';

export function AccountDetails() {
  const { name, email } = useCurrentUser();
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Your account</h1>
      <dl className="mt-8 grid max-w-md grid-cols-[6rem_1fr] gap-y-3 text-sm">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="break-words">{name}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="break-all">{email}</dd>
      </dl>
    </section>
  );
}
