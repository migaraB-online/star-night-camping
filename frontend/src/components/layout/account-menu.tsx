'use client';

import { cn } from 'cn';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useSession, useSignOut } from '@/lib/session';

interface AccountMenuProps {
  className?: string;
  /** Runs when a link is used, so the phone menu can close. */
  onNavigate?: () => void;
}

export function AccountMenu({ className, onNavigate }: AccountMenuProps) {
  const { data, isPending } = useSession();
  const signOut = useSignOut();

  // Keeps the space free, so the header does not jump.
  if (isPending) return <div className={cn('h-11 w-44', className)} />;

  if (!data?.user) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <Button asChild variant="ghost">
          <Link href="/sign-in" onClick={onNavigate}>
            Sign in
          </Link>
        </Button>
        <Button asChild>
          <Link href="/register" onClick={onNavigate}>
            Register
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
            Admin
          </Link>
        </Button>
      )}
      <Button asChild variant="ghost">
        <Link href="/account" onClick={onNavigate}>
          Account
        </Link>
      </Button>
      <Button variant="outline" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        {signOut.isError ? 'Could not sign out. Try again' : 'Sign out'}
      </Button>
    </div>
  );
}
