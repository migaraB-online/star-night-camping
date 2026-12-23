'use client';

import { okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { ResendVerifyEmail } from '@/components/auth/resend-verify-email';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { linkToken } from '@/lib/link-token';
import { useRefetchSession, useSession } from '@/lib/session';

/** Needs a click, because some email apps open links by themselves to check them. */
export function VerifyEmail() {
  const { data, isPending, isError } = useSession();
  const refetchSession = useRefetchSession();
  const verify = useMutation({
    mutationFn: () =>
      api('/me/verify-email', okSchema, { method: 'POST', body: { token: linkToken() } }),
    onSuccess: refetchSession,
  });
  const user = data?.user;

  if (isPending) {
    return (
      <AuthPage title="Confirm your email">
        <p role="status" className="text-muted-foreground">
          Loading
        </p>
      </AuthPage>
    );
  }
  if (isError) {
    return (
      <AuthPage title="Confirm your email">
        <FieldError>We could not reach the website. Please try again in a moment.</FieldError>
      </AuthPage>
    );
  }
  if (!user) {
    return (
      <AuthPage title="Confirm your email">
        <p className="text-muted-foreground">
          Please <TextLink href={`/sign-in?next=/verify-email#${linkToken()}`}>sign in</TextLink>{' '}
          first. Then you come back here to confirm your email.
        </p>
      </AuthPage>
    );
  }
  if (user.emailVerified) {
    return (
      <AuthPage title="Email confirmed">
        <p role="status" className="break-words text-muted-foreground">
          Thank you. We will send your booking messages to {user.email}.
        </p>
        <p className="mt-6 text-sm">
          <TextLink href="/account">Go to your account</TextLink>
        </p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Confirm your email">
      <p className="mb-6 break-words text-muted-foreground">
        Is {user.email} your email? We will send your booking messages there.
      </p>
      <div className="grid gap-4">
        {verify.isError && <FieldError>{verify.error.message}</FieldError>}
        <Button
          size="lg"
          className="h-10"
          disabled={verify.isPending}
          onClick={() => verify.mutate()}
        >
          {verify.isPending ? 'Please wait' : 'Yes, confirm it'}
        </Button>
        {verify.isError && <ResendVerifyEmail />}
      </div>
    </AuthPage>
  );
}
