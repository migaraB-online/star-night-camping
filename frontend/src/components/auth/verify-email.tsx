'use client';

import { okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { ResendVerifyEmail } from '@/components/auth/resend-verify-email';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { useMessage, useText } from '@/lib/language';
import { linkToken } from '@/lib/link-token';
import { useRefetchSession, useSession } from '@/lib/session';
import { accountTexts } from '@/texts/account';

/** Needs a click, because some email apps open links by themselves to check them. */
export function VerifyEmail() {
  const t = useText(accountTexts);
  const message = useMessage();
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
      <AuthPage title={t('confirmEmail')}>
        <p role="status" className="text-muted-foreground">
          {t('loading')}
        </p>
      </AuthPage>
    );
  }
  if (isError) {
    return (
      <AuthPage title={t('confirmEmail')}>
        <FieldError>{t('noConnection')}</FieldError>
      </AuthPage>
    );
  }
  if (!user) {
    return (
      <AuthPage title={t('confirmEmail')}>
        <p className="text-muted-foreground">{t('signInFirst')}</p>
        <p className="mt-6 text-sm">
          <TextLink href={`/sign-in?next=/verify-email#${linkToken()}`}>{t('signIn')}</TextLink>
        </p>
      </AuthPage>
    );
  }
  if (user.emailVerified) {
    return (
      <AuthPage title={t('emailConfirmed')}>
        <p role="status" className="break-words text-muted-foreground">
          {t('emailConfirmedText', { email: user.email })}
        </p>
        <p className="mt-6 text-sm">
          <TextLink href="/account">{t('goToAccount')}</TextLink>
        </p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title={t('confirmEmail')}>
      <p className="mb-6 break-words text-muted-foreground">
        {t('isYourEmail', { email: user.email })}
      </p>
      <div className="grid gap-4">
        {verify.isError && <FieldError>{message(verify.error.message)}</FieldError>}
        <Button size="lg" disabled={verify.isPending} onClick={() => verify.mutate()}>
          {verify.isPending ? t('wait') : t('confirm')}
        </Button>
        {verify.isError && <ResendVerifyEmail />}
      </div>
    </AuthPage>
  );
}
