'use client';

import { okSchema, resetPasswordSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { newPasswordField } from '@/components/auth/fields';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { linkToken } from '@/lib/link-token';
import { useSetSession } from '@/lib/session';

const passwordOnly = resetPasswordSchema.pick({ password: true });
const fields = [{ ...newPasswordField, label: 'New password' }];

export function ResetPasswordForm() {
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
      <AuthPage title="Password changed">
        <p role="status" className="text-muted-foreground">
          You are signed out on all devices. <TextLink href="/sign-in">Sign in</TextLink> with your
          new password.
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Choose a new password">
      <SimpleForm
        schema={passwordOnly}
        fields={fields}
        submitLabel="Save the password"
        busy={reset.isPending}
        error={reset.error?.message}
        onSubmit={(values) => reset.mutate(values)}
      />
      <p className="mt-6 text-sm">
        <TextLink href="/forgot-password">Send me a new link</TextLink>
      </p>
    </AuthPage>
  );
}
