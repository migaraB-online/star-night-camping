'use client';

import { okSchema } from '@star-night/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { useMessage, useText } from '@/lib/language';
import { accountTexts } from '@/texts/account';

export function ResendVerifyEmail() {
  const t = useText(accountTexts);
  const message = useMessage();
  const resend = useMutation({
    mutationFn: () => api('/me/verify-email/resend', okSchema, { method: 'POST' }),
  });

  if (resend.isSuccess) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('resent')}
      </p>
    );
  }
  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
        {resend.isPending ? t('wait') : t('resend')}
      </Button>
      {resend.isError && <FieldError>{message(resend.error.message)}</FieldError>}
    </div>
  );
}
