import { cn } from 'cn';
import Link from 'next/link';
import { AccountMenu } from '@/components/layout/account-menu';
import { Logo } from '@/components/layout/logo';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { CartLink } from '@/features/booking/cart-link';
import { mainNav } from '@/lib/site';

/** `overlay` has no background and follows the theme, for pages that start with a picture. */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header className={cn('text-foreground', !overlay && 'dark bg-background')}>
      <div className="wrap flex h-20 items-center gap-7">
        <Logo />
        <nav aria-label="Main" className="ml-auto hidden gap-7 lg:flex">
          {mainNav.map(({ href, label }) => (
            <Link key={href} href={href} className="py-2.5 underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
        <AccountMenu className="hidden lg:flex" />
        <div className="ml-auto flex items-center lg:ml-0">
          <CartLink />
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
