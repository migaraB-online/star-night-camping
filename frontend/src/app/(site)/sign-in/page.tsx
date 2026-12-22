import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { safePath } from '@/lib/safe-path';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { next } = await searchParams;
  return <AuthForm kind="signIn" next={safePath(next)} />;
}
