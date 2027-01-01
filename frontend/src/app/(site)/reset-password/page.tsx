import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { getText } from '@/lib/language-server';
import { accountTexts } from '@/texts/account';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('choosePassword'), robots: { index: false } };
}

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
