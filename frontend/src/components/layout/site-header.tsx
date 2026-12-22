import { Tent } from 'lucide-react';
import Link from 'next/link';
import { AccountMenu } from '@/components/layout/account-menu';
import { mainNav, site } from '@/lib/site';

export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 sm:gap-x-8 gap-y-2 px-4 py-4">
        <Link href="/" className="flex sm:-order-1 items-center gap-2 font-semibold">
          <Tent className="size-5 text-primary" aria-hidden />
          {site.name}
        </Link>
        <AccountMenu />
        <nav
          aria-label="Main"
          className="flex w-full flex-wrap gap-x-5 text-sm sm:-order-1 sm:ml-auto sm:w-auto"
        >
          {mainNav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="py-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
