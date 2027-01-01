'use client';

import { registerSchema, sessionSchema, signInSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AuthPage, TextLink } from '@/components/auth/auth-page';
import { useAuthFields } from '@/components/auth/fields';
import { SimpleForm } from '@/components/form/simple-form';
import { api } from '@/lib/api';
import { useText } from '@/lib/language';
import { useSession, useSetSession } from '@/lib/session';
import { accountTexts } from '@/texts/account';

const forms = {
  signIn: {
    title: 'signIn',
    path: '/auth/sign-in',
    schema: signInSchema,
    other: { text: 'newHere', href: '/register', label: 'register' },
  },
  register: {
    title: 'register',
    path: '/auth/register',
    schema: registerSchema,
    other: { text: 'haveAccount', href: '/sign-in', label: 'signIn' },
  },
} as const;

/** `next` is where to go afterwards. Pass it through `safePath` first. */
export function AuthForm({ kind, next }: { kind: keyof typeof forms; next: string }) {
  const t = useText(accountTexts);
  const { title, path, schema, other } = forms[kind];
  const { nameField, emailField, passwordField, newPasswordField } = useAuthFields();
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
    <AuthPage title={t(title)}>
      <SimpleForm
        schema={schema}
        fields={
          kind === 'signIn'
            ? [emailField, passwordField]
            : [nameField, emailField, newPasswordField]
        }
        submitLabel={t(title)}
        busy={submit.isPending || signedIn}
        error={submit.error?.message}
        onSubmit={(values) => submit.mutate(values)}
      />
      <div className="mt-6 grid gap-2 text-sm text-muted-foreground">
        {kind === 'signIn' && (
          <p>
            <TextLink href="/forgot-password">{t('forgot')}</TextLink>
          </p>
        )}
        <p>
          {t(other.text)}{' '}
          <TextLink href={`${other.href}?next=${encodeURIComponent(next)}`}>
            {t(other.label)}
          </TextLink>
        </p>
      </div>
    </AuthPage>
  );
}
