import { cn } from 'cn';
import Link from 'next/link';
import { AccountMenu } from '@/components/layout/account-menu';
import { Logo } from '@/components/layout/logo';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { mainNav } from '@/lib/site';

/** `overlay` has no background of its own, for pages that start with a dark picture. */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header className={cn('dark text-foreground', !overlay && 'bg-background')}>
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
        <MobileMenu />
      </div>
    </header>
  );
}
