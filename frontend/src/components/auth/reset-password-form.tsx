'use client';

import { okSchema, resetPasswordSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { useAuthFields } from '@/components/auth/fields';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { useText } from '@/lib/language';
import { linkToken } from '@/lib/link-token';
import { useSetSession } from '@/lib/session';
import { accountTexts } from '@/texts/account';

const passwordOnly = resetPasswordSchema.pick({ password: true });

export function ResetPasswordForm() {
  const t = useText(accountTexts);
  const { newPasswordField } = useAuthFields();
  const setSession = useSetSession();
  const reset = useMutation({
    mutationFn: ({ password }: { password: string }) =>
      api('/auth/reset-password', okSchema, {
        method: 'POST',
        body: { token: linkToken(), password },
      }),
    // The API signed this account out everywhere, so this browser too.
    onSuccess: () => setSession({ user: null }),
  });

  if (reset.isSuccess) {
    return (
      <AuthPage title={t('passwordChanged')}>
        <p role="status" className="text-muted-foreground">
          {t('passwordChangedText')}
        </p>
        <p className="mt-6 text-sm">
          <TextLink href="/sign-in">{t('signIn')}</TextLink>
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title={t('choosePassword')}>
      <SimpleForm
        schema={passwordOnly}
        fields={[{ ...newPasswordField, label: t('newPassword') }]}
        submitLabel={t('savePassword')}
        busy={reset.isPending}
        error={reset.error?.message}
        onSubmit={(values) => reset.mutate(values)}
      />
      <p className="mt-6 text-sm">
        <TextLink href="/forgot-password">{t('newLink')}</TextLink>
      </p>
    </AuthPage>
  );
}
