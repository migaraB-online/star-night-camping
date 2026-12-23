'use client';

import { okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';

export function ResendVerifyEmail() {
  const resend = useMutation({
    mutationFn: () => api('/me/verify-email/resend', okSchema, { method: 'POST' }),
  });

  if (resend.isSuccess) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        We sent a new link. If you do not see it, look in your spam folder.
      </p>
    );
  }
  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
        {resend.isPending ? 'Please wait' : 'Send a new link'}
      </Button>
      {resend.isError && <FieldError>{resend.error.message}</FieldError>}
    </div>
  );
}
