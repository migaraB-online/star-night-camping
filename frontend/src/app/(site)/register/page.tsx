import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { getText } from '@/lib/language-server';
import { safePath } from '@/lib/safe-path';
import { accountTexts } from '@/texts/account';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(accountTexts);
  return { title: t('register'), robots: { index: false } };
}

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  const { next } = await searchParams;
  return <AuthForm kind="register" next={safePath(next)} />;
}
