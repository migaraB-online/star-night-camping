'use client';

import { type ForgotPasswordInput, forgotPasswordSchema, okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { emailField } from '@/components/auth/fields';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';

export function ForgotPasswordForm() {
  const send = useMutation({
    mutationFn: (body: ForgotPasswordInput) =>
      api('/auth/forgot-password', okSchema, { method: 'POST', body }),
  });

  if (send.isSuccess) {
    return (
      <AuthPage title="Check your email">
        <p role="status" className="text-muted-foreground">
          If there is an account for {send.variables.email}, we have sent a link to choose a new
          password. It works for 1 hour. If you do not see it, look in your spam folder.
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Forgot your password?">
      <p className="mb-6 text-muted-foreground">
        Enter your email and we will send you a link to choose a new one.
      </p>
      <SimpleForm
        schema={forgotPasswordSchema}
        fields={[emailField]}
        submitLabel="Send the link"
        busy={send.isPending}
        error={send.error?.message}
        onSubmit={(values) => send.mutate(values)}
      />
      <p className="mt-6 text-sm">
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </p>
    </AuthPage>
  );
}
