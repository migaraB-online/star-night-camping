import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { AccountDetails } from './account-details';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

export default function AccountPage() {
  return (
    <RequireUser>
      <AccountDetails />
    </RequireUser>
  );
}
