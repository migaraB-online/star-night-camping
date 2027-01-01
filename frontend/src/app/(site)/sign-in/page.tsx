import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { getText } from '@/lib/language-server';
import { safePath } from '@/lib/safe-path';
import { accountTexts } from '@/texts/account';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('signIn'), robots: { index: false } };
}

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { next } = await searchParams;
  return <AuthForm kind="signIn" next={safePath(next)} />;
}
