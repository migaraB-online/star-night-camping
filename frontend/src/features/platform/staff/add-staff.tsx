'use client';

import { type AddedStaff, type AddStaffInput, addStaffSchema } from '@star-night/shared';
import { useState } from 'react';
import { type FormField, SimpleForm } from '@/components/form/simple-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { customerFound, useAddStaff } from './use-staff';

const fields: (FormField & { name: 'name' | 'email' })[] = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'off' },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    autoComplete: 'off',
    hint: 'Check it well. Whoever reads this email gets access to bookings.',
  },
];

export function AddStaff() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<AddStaffInput>();
  const add = useAddStaff();
  const confirm = useAddStaff();
  const added = confirm.data ?? add.data;
  const customer = customerFound(add.error);

  const reset = () => {
    add.reset();
    confirm.reset();
  };
  const change = (next: boolean) => {
    reset();
    setTyped(undefined);
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button>Add staff</Button>
      </DialogTrigger>
      <DialogContent>
        {added ? (
          <Added {...added} />
        ) : customer && typed ? (
          <ConfirmCustomer
            name={customer.customerName}
            email={typed.email}
            busy={confirm.isPending}
            error={confirm.error?.message}
            onConfirm={() => confirm.mutate({ ...typed, confirmCustomer: true })}
            onCancel={reset}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add staff</DialogTitle>
              <DialogDescription>
                We send them a link to choose their own password. If the email belongs to a
                customer, we ask you first.
              </DialogDescription>
            </DialogHeader>
            <SimpleForm
              schema={addStaffSchema}
              fields={fields.map((field) => ({ ...field, defaultValue: typed?.[field.name] }))}
              submitLabel="Add and send the link"
              busy={add.isPending}
              error={add.error?.message}
              onSubmit={(values) => {
                setTyped(values);
                add.mutate(values);
              }}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ConfirmCustomerProps {
  /** The name on the customer account, which can differ from the typed one. */
  name: string;
  email: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Cancel goes back to the form, so a typing mistake in the email is easy to correct. */
function ConfirmCustomer({ name, email, busy, error, onConfirm, onCancel }: ConfirmCustomerProps) {
  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8 leading-snug wrap-anywhere">
          This email belongs to a customer
        </DialogTitle>
        <DialogDescription role="status" className="wrap-anywhere">
          {email} is the customer account of {name}. If you continue, it becomes a staff account.
          Their old password stops working, they are signed out at once, and they have to choose a
          new password from the link we send. You cannot turn it back into a customer account.
        </DialogDescription>
      </DialogHeader>
      {error && <FieldError>{error}</FieldError>}
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="destructive" disabled={busy} onClick={onConfirm}>
          {busy ? 'Please wait' : 'Make them staff'}
        </Button>
      </DialogFooter>
    </>
  );
}

function Added({ member, linkSent }: AddedStaff) {
  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8 leading-snug wrap-anywhere">
          {member.name} was added
        </DialogTitle>
        <DialogDescription role="status" className="wrap-anywhere">
          {linkSent
            ? `We sent a link to ${member.email}. It works for 3 days.`
            : 'But the email could not be sent. Please use "Send link again" in the list in a few minutes.'}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button>Done</Button>
        </DialogClose>
      </DialogFooter>
    </>
  );
}
