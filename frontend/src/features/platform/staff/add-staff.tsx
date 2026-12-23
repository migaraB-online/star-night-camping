'use client';

import { type AddedStaff, addStaffSchema } from '@star-night/shared';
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
import { useAddStaff } from './use-staff';

const fields: FormField[] = [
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
  const add = useAddStaff();

  const change = (next: boolean) => {
    add.reset();
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button>Add staff</Button>
      </DialogTrigger>
      <DialogContent>
        {add.data ? (
          <Added {...add.data} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add staff</DialogTitle>
              <DialogDescription>
                We send them a link to choose their own password. A customer account with the same
                email becomes their staff account.
              </DialogDescription>
            </DialogHeader>
            <SimpleForm
              schema={addStaffSchema}
              fields={fields}
              submitLabel="Add and send the link"
              busy={add.isPending}
              error={add.error?.message}
              onSubmit={(values) => add.mutate(values)}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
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
