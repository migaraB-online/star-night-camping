'use client';

import type { CurrentUser, Role } from '@star-night/shared';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect } from 'react';
import { PagePlaceholder } from '@/components/layout/page-placeholder';
import { useText } from '@/lib/language';
import { useSession } from '@/lib/session';
import { accountTexts } from '@/texts/account';

const UserContext = createContext<CurrentUser | null>(null);

/** The signed-in user. Only works inside `RequireUser`. */
export function useCurrentUser(): CurrentUser {
  const user = useContext(UserContext);
  if (!user) throw new Error('useCurrentUser needs RequireUser around it');
  return user;
}

/** Wrap pages that need an account. This is only for show: the API checks every request itself. */
export function RequireUser({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const t = useText(accountTexts);
  const { data, isPending, isError } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const user = data?.user;
  const signedOut = data !== undefined && !user;

  useEffect(() => {
    if (!signedOut) return;
    // With the part after the "?", so a link to one month's report still opens that month.
    const next = pathname + window.location.search;
    router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
  }, [signedOut, pathname, router]);

  if (user && (!roles || roles.includes(user.role))) {
    return <UserContext value={user}>{children}</UserContext>;
  }
  if (user) {
    return <PagePlaceholder title={t('noAccess')} text={t('noAccessText')} />;
  }
  if (isError) {
    return <PagePlaceholder title={t('unavailable')} text={t('unavailableText')} />;
  }
  return isPending || signedOut ? (
    <p role="status" className="px-4 py-16 text-center text-muted-foreground">
      {t('loading')}
    </p>
  ) : null;
}
