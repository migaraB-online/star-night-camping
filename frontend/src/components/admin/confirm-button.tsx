'use client';

import type { UseMutationResult } from '@tanstack/react-query';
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

interface ConfirmButtonProps<T> {
  /** What it does, such as "Disable". */
  label: string;
  /** Who or what it is about, such as a customer's name. */
  name: string;
  /** What will happen. */
  description: string;
  destructive?: boolean;
  /** From `useMutation`. It runs with `value` after a yes. */
  mutation: Pick<UseMutationResult<unknown, Error, T>, 'mutate' | 'reset' | 'isPending' | 'error'>;
  value: NoInfer<T>;
}

/** A button that asks first. It stays open and shows the error when something goes wrong. */
export function ConfirmButton<T>({
  label,
  name,
  description,
  destructive = false,
  mutation,
  value,
}: ConfirmButtonProps<T>) {
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    mutation.reset();
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant={destructive ? 'destructive' : 'outline'} size="sm">
          {label}
          <span className="sr-only"> {name}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug wrap-anywhere">
            {label}: {name}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {mutation.error && <FieldError>{mutation.error.message}</FieldError>}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(value, { onSuccess: () => setOpen(false) })}
          >
            {mutation.isPending ? 'Please wait' : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
