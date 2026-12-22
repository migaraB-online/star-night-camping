'use client';

import { type Customer, customerDetailsSchema } from '@star-night/shared';
import { useState } from 'react';
import { SimpleForm } from '@/components/form/simple-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useSaveCustomer } from './use-customers';

export function EditCustomer({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false);
  const save = useSaveCustomer(customer, () => setOpen(false));

  const change = (next: boolean) => {
    save.reset();
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Edit<span className="sr-only"> {customer.name}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit customer</DialogTitle>
          <DialogDescription>
            If you change the email, we send a link to the new address to confirm it.
          </DialogDescription>
        </DialogHeader>
        <SimpleForm
          schema={customerDetailsSchema}
          fields={[
            {
              name: 'name',
              label: 'Name',
              type: 'text',
              autoComplete: 'off',
              defaultValue: customer.name,
            },
            {
              name: 'email',
              label: 'Email',
              type: 'email',
              autoComplete: 'off',
              defaultValue: customer.email,
            },
            {
              name: 'phone',
              label: 'Phone',
              type: 'tel',
              autoComplete: 'off',
              defaultValue: customer.phone ?? '',
              hint: 'Can be empty.',
            },
          ]}
          submitLabel="Save"
          busy={save.isPending}
          error={save.error?.message}
          onSubmit={(details) => save.mutate(details)}
        />
      </DialogContent>
    </Dialog>
  );
}
