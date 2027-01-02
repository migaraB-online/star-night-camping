import { cn } from 'cn';
import Link from 'next/link';
import { AccountMenu } from '@/components/layout/account-menu';
import { Logo } from '@/components/layout/logo';
import { LanguageSwitch } from '@/components/layout/language-switch';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { getText } from '@/lib/language-server';
import { mainNav } from '@/lib/site';
import { layoutTexts } from '@/texts/layout';

/**
 * `overlay` has no background and follows the theme, for pages that start with a picture.
 * The links show from 72rem, because in Sinhala they do not fit on one line before that.
 */
export async function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const t = await getText(layoutTexts);
  return (
    <header className={cn('text-foreground', !overlay && 'dark bg-background')}>
      <div className="wrap flex h-20 items-center gap-5 xl:gap-7">
        <Logo />
        <nav aria-label={t('mainNav')} className="ml-auto hidden gap-5 min-[72rem]:flex xl:gap-7">
          {mainNav.map(({ href, text }) => (
            <Link key={href} href={href} className="py-2.5 underline-offset-4 hover:underline">
              {t(text)}
            </Link>
          ))}
        </nav>
        <AccountMenu className="hidden min-[72rem]:flex" />
        <div className="ml-auto flex items-center min-[72rem]:ml-0">
          <LanguageSwitch />
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
