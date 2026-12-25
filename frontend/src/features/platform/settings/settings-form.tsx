'use client';

import { type Settings, settingsInputSchema } from '@star-night/shared';
import { type FormEvent, useId, useRef, useState } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useSaveSettings, useSettings } from './use-settings';

export function SettingsPage() {
  const { data, error } = useSettings();
  // A new number starts the form again with the newest settings.
  const [formKey, setFormKey] = useState(0);
  return (
    <section className="wrap py-12">
      <PageTitle>Settings</PageTitle>
      <p className="mt-4 max-w-xl text-muted-foreground">
        A change only affects new bookings. Bookings that already exist keep their rules.
      </p>
      <div className="mt-8 max-w-xl">
        {data ? (
          <SettingsForm
            key={formKey}
            settings={data}
            onStartAgain={() => setFormKey(formKey + 1)}
          />
        ) : error ? (
          <FieldError>{error.message}</FieldError>
        ) : (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        )}
      </div>
    </section>
  );
}

/** What is typed, before it is checked. `key` keeps the rows apart while they are edited. */
interface RuleRow {
  key: number;
  days: string;
  percent: string;
}

const toNumber = (typed: string) => (typed.trim() ? Number(typed) : undefined);

interface SettingsFormProps {
  settings: Settings;
  onStartAgain: () => void;
}

function SettingsForm({ settings, onStartAgain }: SettingsFormProps) {
  // `settings` can get newer while the form is open, but what is typed here started from this one.
  const [basedOn, setBasedOn] = useState(settings.id);
  const outdated = settings.id > basedOn;
  const save = useSaveSettings((saved) => setBasedOn(saved.id));
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({
    holdHours: String(settings.holdHours),
    advancePercent: String(settings.advancePercent),
    depositPercent: String(settings.depositPercent),
  });
  const [rules, setRules] = useState<RuleRow[]>(() =>
    settings.refundRules.map(({ days, percent }, key) => ({
      key,
      days: String(days),
      percent: String(percent),
    })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** Old messages do not fit any more after a change. */
  const changed = () => {
    setErrors({});
    save.reset();
  };
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (value: string) => {
      changed();
      setValues({ ...values, [name]: value });
    },
  });
  const changeRules = (next: RuleRow[]) => {
    changed();
    setRules(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = settingsInputSchema.safeParse({
      holdHours: toNumber(values.holdHours),
      advancePercent: toNumber(values.advancePercent),
      depositPercent: toNumber(values.depositPercent),
      refundRules: rules.map(({ days, percent }) => ({
        days: toNumber(days),
        percent: toNumber(percent),
      })),
    });
    if (result.success) {
      setErrors({});
      // The same order as the saved rules
      setRules([...rules].sort((a, b) => Number(b.days) - Number(a.days)));
      save.mutate({ ...result.data, id: basedOn });
      return;
    }
    const found: Record<string, string> = {};
    for (const { path, message } of result.error.issues) found[path.join('.')] ??= message;
    setErrors(found);
    const inputs = [...(form.current?.querySelectorAll('input') ?? [])];
    inputs.find(({ name }) => found[name])?.focus();
  };

  return (
    <form ref={form} method="post" noValidate onSubmit={submit}>
      <FieldGroup>
        <NumberField
          {...field('holdHours')}
          label="Time to pay by bank transfer"
          unit="hours"
          hint="48 hours is 2 days. After that, other customers can book the same dates."
        />
        <NumberField
          {...field('advancePercent')}
          label="Smallest advance"
          unit="%"
          hint="For customers who pay by bank transfer. The rest is paid in cash at the location."
        />
        <NumberField
          {...field('depositPercent')}
          label="Deposit for rented gear"
          unit="%"
          hint="Added to a bill with rented gear. You give it back after checking the gear."
        />

        <FieldSet>
          <FieldLegend>When a customer cancels</FieldLegend>
          <FieldDescription>
            {rules.length
              ? 'Cancelling later than your last rule gives nothing back.'
              : 'There are no rules yet, so customers get nothing back when they cancel.'}
          </FieldDescription>
          {rules.map((rule, index) => {
            const update = (change: Partial<RuleRow>) =>
              changeRules(rules.map((row) => (row.key === rule.key ? { ...row, ...change } : row)));
            return (
              <div
                key={rule.key}
                role="group"
                aria-label={`Rule ${index + 1}`}
                className="grid grid-cols-2 items-start gap-4 border-t pt-4 sm:grid-cols-[1fr_1fr_auto]"
              >
                <NumberField
                  name={`refundRules.${index}.days`}
                  label="At least"
                  unit="days before"
                  value={rule.days}
                  error={errors[`refundRules.${index}.days`]}
                  onChange={(days) => update({ days })}
                />
                <NumberField
                  name={`refundRules.${index}.percent`}
                  label="They get back"
                  unit="%"
                  value={rule.percent}
                  error={errors[`refundRules.${index}.percent`]}
                  onChange={(percent) => update({ percent })}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="col-span-2 sm:col-span-1 sm:mt-6.75"
                  onClick={() => changeRules(rules.filter(({ key }) => key !== rule.key))}
                >
                  Remove<span className="sr-only"> rule {index + 1}</span>
                </Button>
              </div>
            );
          })}
          {errors.refundRules && <FieldError>{errors.refundRules}</FieldError>}
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() =>
              changeRules([
                ...rules,
                { key: Math.max(-1, ...rules.map(({ key }) => key)) + 1, days: '', percent: '' },
              ])
            }
          >
            Add a rule
          </Button>
        </FieldSet>

        {outdated ? (
          <div className="grid justify-items-start gap-4">
            <FieldError>
              The settings were changed in another tab or by another owner, so this page is old.
              Your changes here are not saved.
            </FieldError>
            <Button type="button" variant="outline" onClick={onStartAgain}>
              Show the new settings
            </Button>
          </div>
        ) : (
          save.error && <FieldError>{save.error.message}</FieldError>
        )}
        {save.isSuccess && !outdated && (
          <p role="status" className="font-semibold">
            Saved. New bookings follow these rules.
          </p>
        )}
        <Button type="submit" size="lg" disabled={save.isPending || outdated}>
          {save.isPending ? 'Please wait' : 'Save'}
        </Button>
      </FieldGroup>
    </form>
  );
}

interface NumberFieldProps {
  name: string;
  label: string;
  unit: string;
  hint?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

function NumberField({ name, label, unit, hint, value, error, onChange }: NumberFieldProps) {
  const id = useId();
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-unit ${id}-note`}
          className="w-18"
        />
        <span id={`${id}-unit`} className="text-muted-foreground">
          {unit}
        </span>
      </div>
      {error ? (
        <FieldError id={`${id}-note`}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={`${id}-note`}>{hint}</FieldDescription>
      )}
    </Field>
  );
}
