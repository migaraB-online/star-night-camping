'use client';

import { cn } from 'cn';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useText } from '@/lib/language';
import { useSession, useSignOut } from '@/lib/session';
import { layoutTexts } from '@/texts/layout';

interface AccountMenuProps {
  className?: string;
  /** Runs when a link is used, so the phone menu can close. */
  onNavigate?: () => void;
}

export function AccountMenu({ className, onNavigate }: AccountMenuProps) {
  const { data, isPending } = useSession();
  const signOut = useSignOut();
  const t = useText(layoutTexts);

  // Keeps the space free, so the header does not jump.
  if (isPending) return <div className={cn('h-11 w-44', className)} />;

  if (!data?.user) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <Button asChild variant="ghost">
          <Link href="/sign-in" onClick={onNavigate}>
            {t('signIn')}
          </Link>
        </Button>
        <Button asChild>
          <Link href="/register" onClick={onNavigate}>
            {t('register')}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {data.user.role !== 'CUSTOMER' && (
        <Button asChild variant="ghost">
          <Link href="/admin" onClick={onNavigate}>
            {t('admin')}
          </Link>
        </Button>
      )}
      <Button asChild variant="ghost">
        <Link href="/account" onClick={onNavigate}>
          {t('account')}
        </Link>
      </Button>
      <Button variant="outline" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        {t(signOut.isError ? 'signOutFailed' : 'signOut')}
      </Button>
    </div>
  );
}
