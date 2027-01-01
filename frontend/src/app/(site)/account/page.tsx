import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { getText } from '@/lib/language-server';
import { accountTexts } from '@/texts/account';
import { AccountDetails } from './account-details';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('account'), robots: { index: false } };
}

export default function AccountPage() {
  return (
    <RequireUser>
      <AccountDetails />
    </RequireUser>
  );
}
