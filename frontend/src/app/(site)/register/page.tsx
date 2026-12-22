import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { safePath } from '@/lib/safe-path';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  const { next } = await searchParams;
  return <AuthForm kind="register" next={safePath(next)} />;
}
