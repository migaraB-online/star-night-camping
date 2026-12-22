import Link from 'next/link';
import { PageTitle } from '@/components/layout/page-title';

/** The narrow page that sign in, register and the email link pages share. */
export function AuthPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-sm px-4 py-16">
      <PageTitle>{title}</PageTitle>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-medium text-foreground underline underline-offset-4">
      {children}
    </Link>
  );
}
