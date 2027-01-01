import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { getText } from '@/lib/language-server';
import { mainNav } from '@/lib/site';
import { layoutTexts } from '@/texts/layout';

export async function SiteFooter() {
  const t = await getText(layoutTexts);
  return (
    <footer className="bg-lake text-white [--ring:white]">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-12 gap-y-5 py-11">
        <Logo />
        <nav aria-label={t('footerNav')} className="flex flex-wrap gap-x-6.5 gap-y-1">
          {mainNav.map(({ href, text }) => (
            <Link key={href} href={href} className="py-2.5 underline-offset-4 hover:underline">
              {t(text)}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
