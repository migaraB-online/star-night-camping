'use client';

import { MenuIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AccountMenu } from '@/components/layout/account-menu';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { mainNav } from '@/lib/site';

/** The full-screen menu for phones and small tablets. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="-mr-2.5 ml-auto lg:hidden">
          <MenuIcon className="size-6" />
          <span className="sr-only">Menu</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="dark inset-0 max-w-none translate-none content-between overflow-y-auto p-0 pb-6 text-base sm:max-w-none"
      >
        <div className="wrap">
          <div className="flex h-20 items-center justify-between">
            <DialogTitle className="text-base font-bold">Menu</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="-mr-2.5">
                <XIcon className="size-6" />
                <span className="sr-only">Close</span>
              </Button>
            </DialogClose>
          </div>
          <nav aria-label="Main" className="mt-6 grid gap-5">
            {mainNav.map(({ href, label }) => (
              <Link key={href} href={href} onClick={close} className="poster text-6xl">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <AccountMenu className="wrap flex-wrap" onNavigate={close} />
      </DialogContent>
    </Dialog>
  );
}
