'use client';

import { registerSchema, sessionSchema, signInSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useSession, useSetSession } from '@/lib/session';

const email = { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' };
const password = { name: 'password', label: 'Password', type: 'password' };

const forms = {
  signIn: {
    title: 'Sign in',
    path: '/auth/sign-in',
    schema: signInSchema,
    fields: [email, { ...password, autoComplete: 'current-password', hint: undefined }],
    other: { text: 'New here?', href: '/register', label: 'Create an account' },
  },
  register: {
    title: 'Create an account',
    path: '/auth/register',
    schema: registerSchema,
    fields: [
      { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
      email,
      {
        ...password,
        autoComplete: 'new-password',
        hint: 'At least 8 characters with a letter, a number and a symbol.',
      },
    ],
    other: { text: 'Already have an account?', href: '/sign-in', label: 'Sign in' },
  },
} as const;

/** `next` is where to go afterwards. Pass it through `safePath` first. */
export function AuthForm({ kind, next }: { kind: keyof typeof forms; next: string }) {
  const { title, path, schema, fields, other } = forms[kind];
  const router = useRouter();
  const session = useSession();
  const setSession = useSetSession();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const submit = useMutation({
    mutationFn: (body: unknown) => api(path, sessionSchema, { method: 'POST', body }),
    onSuccess: setSession,
  });

  // Also covers someone who opens this page while signed in.
  const signedIn = Boolean(session.data?.user);
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (result.success) {
      setErrors({});
      submit.mutate(result.data);
      return;
    }
    submit.reset();
    const found: Record<string, string[] | undefined> = {};
    for (const { path: where, message } of result.error.issues) {
      (found[String(where[0])] ??= []).push(message);
    }
    setErrors(found);
    const first = fields.find(({ name }) => found[name]);
    if (first) form.querySelector<HTMLInputElement>(`[name="${first.name}"]`)?.focus();
  };

  const busy = submit.isPending || signedIn;

  return (
    <section className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <form method="post" noValidate onSubmit={onSubmit} className="mt-8">
        <FieldGroup>
          {fields.map(({ name, label, type, autoComplete, ...field }) => {
            const hint = 'hint' in field ? field.hint : undefined;
            const invalid = Boolean(errors[name]);
            return (
              <Field key={name} data-invalid={invalid}>
                <FieldLabel htmlFor={name}>{label}</FieldLabel>
                <Input
                  id={name}
                  name={name}
                  type={type}
                  autoComplete={autoComplete}
                  className="h-10"
                  aria-invalid={invalid}
                  aria-describedby={invalid ? `${name}-error` : hint && `${name}-hint`}
                />
                {invalid ? (
                  <FieldError
                    id={`${name}-error`}
                    errors={errors[name]?.map((message) => ({ message }))}
                  />
                ) : (
                  hint && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>
                )}
              </Field>
            );
          })}
          {submit.isError && <FieldError>{submit.error.message}</FieldError>}
          <Button type="submit" size="lg" className="h-10" disabled={busy}>
            {busy ? 'Please wait' : title}
          </Button>
        </FieldGroup>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        {other.text}{' '}
        <Link
          href={`${other.href}?next=${encodeURIComponent(next)}`}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {other.label}
        </Link>
      </p>
    </section>
  );
}
