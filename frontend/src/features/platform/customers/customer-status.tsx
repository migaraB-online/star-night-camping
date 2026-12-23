'use client';

import type { Customer } from '@star-night/shared';
import { useState } from 'react';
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
import { useSetCustomerActive } from './use-customers';

/** Turns an account off or on again, after asking. */
export function CustomerStatus({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false);
  const setActive = useSetCustomerActive(customer, () => setOpen(false));
  const { name, isActive } = customer;
  const label = isActive ? 'Disable' : 'Enable';

  const change = (next: boolean) => {
    setActive.reset();
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant={isActive ? 'destructive' : 'outline'} size="sm">
          {label}
          <span className="sr-only"> {name}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug wrap-anywhere">
            {label} {name}?
          </DialogTitle>
          <DialogDescription>
            {isActive
              ? 'They are signed out at once and cannot sign in again. Their bookings stay, and you can enable the account later.'
              : 'They can sign in again with the same password.'}
          </DialogDescription>
        </DialogHeader>
        {setActive.isError && <FieldError>{setActive.error.message}</FieldError>}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant={isActive ? 'destructive' : 'default'}
            disabled={setActive.isPending}
            onClick={() => setActive.mutate({ isActive: !isActive })}
          >
            {setActive.isPending ? 'Please wait' : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
