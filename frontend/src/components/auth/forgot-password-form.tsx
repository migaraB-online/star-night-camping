'use client';

import { type ForgotPasswordInput, forgotPasswordSchema, okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { useAuthFields } from '@/components/auth/fields';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { useText } from '@/lib/language';
import { accountTexts } from '@/texts/account';

export function ForgotPasswordForm() {
  const t = useText(accountTexts);
  const { emailField } = useAuthFields();
  const send = useMutation({
    mutationFn: (body: ForgotPasswordInput) =>
      api('/auth/forgot-password', okSchema, { method: 'POST', body }),
  });

  if (send.isSuccess) {
    return (
      <AuthPage title={t('checkEmail')}>
        <p role="status" className="text-muted-foreground">
          {t('linkSent', { email: send.variables.email })}
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title={t('forgot')}>
      <p className="mb-6 text-muted-foreground">{t('forgotText')}</p>
      <SimpleForm
        schema={forgotPasswordSchema}
        fields={[emailField]}
        submitLabel={t('sendLink')}
        busy={send.isPending}
        error={send.error?.message}
        onSubmit={(values) => send.mutate(values)}
      />
      <p className="mt-6 text-sm">
        <TextLink href="/sign-in">{t('backToSignIn')}</TextLink>
      </p>
    </AuthPage>
  );
}
