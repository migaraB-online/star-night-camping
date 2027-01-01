import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { getText } from '@/lib/language-server';
import { accountTexts } from '@/texts/account';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('forgot'), robots: { index: false } };
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
