'use client';

import { type FormEvent, useState } from 'react';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useMessage, useText } from '@/lib/language';
import { accountTexts } from '@/texts/account';

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'tel';
  autoComplete: string;
  /** `numeric` opens the number keys on a phone. */
  inputMode?: 'numeric';
  hint?: string;
  defaultValue?: string;
}

interface SimpleFormProps<T extends z.ZodType> {
  /** A shared schema. Its messages are shown under the fields. */
  schema: T;
  fields: readonly FormField[];
  submitLabel: string;
  busy: boolean;
  /** What went wrong after sending, if anything. */
  error?: string;
  onSubmit: (values: z.output<T>) => void;
}

/** A short form with one input per field. It checks the values before it calls `onSubmit`. */
export function SimpleForm<T extends z.ZodType>({
  schema,
  fields,
  submitLabel,
  busy,
  error,
  onSubmit,
}: SimpleFormProps<T>) {
  const t = useText(accountTexts);
  const translate = useMessage();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (result.success) {
      setErrors({});
      onSubmit(result.data);
      return;
    }
    const found: Record<string, string[] | undefined> = {};
    for (const { path, message } of result.error.issues) {
      (found[String(path[0])] ??= []).push(message);
    }
    setErrors(found);
    const first = fields.find(({ name }) => found[name]);
    if (first) form.querySelector<HTMLInputElement>(`[name="${first.name}"]`)?.focus();
  };

  return (
    <form method="post" noValidate onSubmit={submit}>
      <FieldGroup>
        {fields.map(({ name, label, type, autoComplete, inputMode, hint, defaultValue }) => {
          const invalid = Boolean(errors[name]);
          return (
            <Field key={name} data-invalid={invalid}>
              <FieldLabel htmlFor={name}>{label}</FieldLabel>
              <Input
                id={name}
                name={name}
                type={type}
                autoComplete={autoComplete}
                inputMode={inputMode}
                defaultValue={defaultValue}
                aria-invalid={invalid}
                aria-describedby={invalid ? `${name}-error` : hint && `${name}-hint`}
              />
              {invalid ? (
                <FieldError
                  id={`${name}-error`}
                  errors={errors[name]?.map((message) => ({ message: translate(message) }))}
                />
              ) : (
                hint && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>
              )}
            </Field>
          );
        })}
        {error && <FieldError>{translate(error)}</FieldError>}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? t('wait') : submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
}
