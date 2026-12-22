'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useSession, useSignOut } from '@/lib/session';

export function AccountMenu() {
  const { data, isPending } = useSession();
  const signOut = useSignOut();

  // Keeps the space free, so the header does not jump.
  if (isPending) return <div className="h-8 w-32" />;

  if (!data?.user) {
    return (
      <div className="flex items-center gap-1">
        <Button asChild variant="ghost">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild>
          <Link href="/register">Register</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {data.user.role !== 'CUSTOMER' && (
        <Button asChild variant="ghost">
          <Link href="/admin">Admin</Link>
        </Button>
      )}
      <Button asChild variant="ghost">
        <Link href="/account">Account</Link>
      </Button>
      <Button variant="outline" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        {signOut.isError ? 'Could not sign out. Try again' : 'Sign out'}
      </Button>
    </div>
  );
}
