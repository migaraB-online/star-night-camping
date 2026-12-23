'use client';

import { registerSchema, sessionSchema, signInSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { emailField, newPasswordField } from '@/components/auth/fields';
import { type FormField, SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { useSession, useSetSession } from '@/lib/session';

const forms = {
  signIn: {
    title: 'Sign in',
    path: '/auth/sign-in',
    schema: signInSchema,
    fields: [
      emailField,
      {
        name: 'password',
        label: 'Password',
        type: 'password',
        autoComplete: 'current-password',
      },
    ] satisfies FormField[],
    other: { text: 'New here?', href: '/register', label: 'Create an account' },
  },
  register: {
    title: 'Create an account',
    path: '/auth/register',
    schema: registerSchema,
    fields: [
      { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
      emailField,
      newPasswordField,
    ] satisfies FormField[],
    other: { text: 'Already have an account?', href: '/sign-in', label: 'Sign in' },
  },
} as const;

/** `next` is where to go afterwards. Pass it through `safePath` first. */
export function AuthForm({ kind, next }: { kind: keyof typeof forms; next: string }) {
  const { title, path, schema, fields, other } = forms[kind];
  const router = useRouter();
  const session = useSession();
  const setSession = useSetSession();
  const submit = useMutation({
    mutationFn: (body: unknown) => api(path, sessionSchema, { method: 'POST', body }),
    onSuccess: setSession,
  });

  // Also covers someone who opens this page while signed in.
  const signedIn = Boolean(session.data?.user);
  useEffect(() => {
    // The secret of an email link is after the "#". Take it along, so no server ever sees it.
    if (signedIn) router.replace(next.includes('#') ? next : next + window.location.hash);
  }, [signedIn, next, router]);

  return (
    <AuthPage title={title}>
      <SimpleForm
        schema={schema}
        fields={fields}
        submitLabel={title}
        busy={submit.isPending || signedIn}
        error={submit.error?.message}
        onSubmit={(values) => submit.mutate(values)}
      />
      <div className="mt-6 grid gap-2 text-sm text-muted-foreground">
        {kind === 'signIn' && (
          <p>
            <TextLink href="/forgot-password">Forgot your password?</TextLink>
          </p>
        )}
        <p>
          {other.text}{' '}
          <TextLink href={`${other.href}?next=${encodeURIComponent(next)}`}>{other.label}</TextLink>
        </p>
      </div>
    </AuthPage>
  );
}
