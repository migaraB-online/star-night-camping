'use client';

import {
  gearChangeSchema,
  type ManagedGear,
  newGearSchema,
  type UploadedPhoto,
} from '@star-night/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type ComponentProps,
  type FormEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { GearPhotosField } from './gear-photos-field';
import { useGearCategories } from './use-gear';
import { useAddGear, useChangeGear, useManagedGear } from './use-managed-gear';

const listPath = '/admin/equipment';

export function AddGear() {
  return (
    <FormPage title="Add gear">
      <GearForm />
    </FormPage>
  );
}

export function EditGear({ id }: { id: string }) {
  const { data, error } = useManagedGear(id);
  return (
    <FormPage title="Edit gear">
      {data ? (
        <GearForm gear={data} />
      ) : error ? (
        <FieldError>{error.message}</FieldError>
      ) : (
        <p role="status" className="text-muted-foreground">
          Loading
        </p>
      )}
    </FormPage>
  );
}

function FormPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="wrap py-12">
      <Link href={listPath} className="underline underline-offset-4">
        All camping gear
      </Link>
      <div className="mt-6">
        <PageTitle>{title}</PageTitle>
      </div>
      <div className="mt-8 max-w-xl">{children}</div>
    </section>
  );
}

const toNumber = (typed: string) => (typed.trim() ? Number(typed) : undefined);
const toPrice = (typed: string) => toNumber(typed) ?? null;
const toText = (price: number | null | undefined) => String(price ?? '');

/** Without `gear` it adds something new. */
function GearForm({ gear }: { gear?: ManagedGear }) {
  const router = useRouter();
  const categories = useGearCategories().data ?? [];
  const add = useAddGear();
  const change = useChangeGear(gear?.id ?? '');
  const save = gear ? change : add;
  const form = useRef<HTMLFormElement>(null);
  const categoriesId = useId();

  // What is typed, before it is checked.
  const [values, setValues] = useState({
    name: gear?.name ?? '',
    category: gear?.category.name ?? '',
    description: gear?.description ?? '',
    condition: gear?.condition ?? '',
    rentPricePerDay: toText(gear?.rentPricePerDay),
    salePrice: toText(gear?.salePrice),
    stockQty: '',
  });
  const [photos, setPhotos] = useState<UploadedPhoto[]>(gear?.photos ?? []);
  const [uploading, setUploading] = useState(false);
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
      setValues((current) => ({ ...current, [name]: value }));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = {
      ...values,
      rentPricePerDay: toPrice(values.rentPricePerDay),
      salePrice: toPrice(values.salePrice),
      stockQty: toNumber(values.stockQty),
      photos: photos.map(({ fileId }) => fileId),
    };
    const onSuccess = () => router.push(listPath);
    const result = gear ? gearChangeSchema.safeParse(typed) : newGearSchema.safeParse(typed);
    if (result.success) {
      setErrors({});
      if (gear) change.mutate(result.data, { onSuccess });
      else add.mutate(newGearSchema.parse(typed), { onSuccess });
      return;
    }
    const found: Record<string, string> = {};
    for (const { path, message } of result.error.issues) found[String(path[0])] ??= message;
    setErrors(found);
    const inputs = [
      ...(form.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input, textarea',
      ) ?? []),
    ];
    inputs.find(({ name }) => found[name])?.focus();
  };

  return (
    <form ref={form} method="post" noValidate onSubmit={submit}>
      <FieldGroup>
        <TextField {...field('name')} label="Name" />
        <TextField
          {...field('category')}
          label="Category"
          hint="Choose one from the list, or type a new name."
          list={categoriesId}
        />
        <datalist id={categoriesId}>
          {categories.map(({ id, name }) => (
            <option key={id} value={name} />
          ))}
        </datalist>
        <TextField {...field('description')} label="Description" multiline />
        <TextField
          {...field('condition')}
          label="Condition"
          hint="Customers see this, such as Good or Like new."
        />
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <TextField
            {...field('rentPricePerDay')}
            label="Rent for one day (Rs.)"
            hint="Leave it empty when it is not for rent."
            inputMode="numeric"
          />
          <TextField
            {...field('salePrice')}
            label="Price to buy (Rs.)"
            hint="Leave it empty when it is not for sale."
            inputMode="numeric"
          />
        </div>
        {!gear && (
          <TextField
            {...field('stockQty')}
            label="Total stock"
            hint="How many you own. Renting and buying use the same stock."
            inputMode="numeric"
          />
        )}
        <GearPhotosField
          photos={photos}
          onChange={(update) => {
            changed();
            setPhotos(update);
          }}
          uploading={uploading}
          onUploading={setUploading}
          error={errors.photos}
        />
        {save.error && <FieldError>{save.error.message}</FieldError>}
        <Button type="submit" size="lg" disabled={save.isPending || uploading}>
          {save.isPending ? 'Please wait' : gear ? 'Save' : 'Add gear'}
        </Button>
      </FieldGroup>
    </form>
  );
}

interface TextFieldProps extends Pick<ComponentProps<'input'>, 'inputMode' | 'list'> {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  multiline?: boolean;
}

function TextField({ label, hint, error, multiline, onChange, ...props }: TextFieldProps) {
  const id = useId();
  const shared = {
    ...props,
    id,
    autoComplete: 'off',
    'aria-invalid': Boolean(error),
    'aria-describedby': error || hint ? `${id}-note` : undefined,
  };
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline ? (
        <textarea
          {...shared}
          rows={5}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
        />
      ) : (
        <Input {...shared} onChange={(event) => onChange(event.target.value)} />
      )}
      {error ? (
        <FieldError id={`${id}-note`}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={`${id}-note`}>{hint}</FieldDescription>
      )}
    </Field>
  );
}
