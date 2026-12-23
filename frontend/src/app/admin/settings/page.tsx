import type { Metadata } from 'next';
import { RequireUser } from '@/components/auth/require-user';
import { SettingsPage } from '@/features/platform/settings/settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default function AdminSettingsPage() {
  return (
    <RequireUser roles={['OWNER']}>
      <SettingsPage />
    </RequireUser>
  );
}
