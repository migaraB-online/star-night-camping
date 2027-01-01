import type { Metadata } from 'next';
import { VerifyEmail } from '@/components/auth/verify-email';
import { getText } from '@/lib/language-server';
import { accountTexts } from '@/texts/account';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('confirmEmail'), robots: { index: false } };
}

export default function VerifyEmailPage() {
  return <VerifyEmail />;
}
