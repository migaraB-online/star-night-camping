'use client';

import { MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useText } from '@/lib/language';
import { themeKey } from '@/lib/theme';
import { layoutTexts } from '@/texts/layout';

/** Switches between the morning and the night look, and remembers the choice. */
export function ThemeToggle() {
  const t = useText(layoutTexts);
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem(themeKey, dark ? 'dark' : 'light');
    } catch {
      // The browser blocks storage. The switch still works on this page.
    }
  };

  // Looks at <html>, because the header itself can be dark on a light page.
  return (
    <Button variant="ghost" size="icon" onClick={toggle}>
      <MoonIcon className="size-5 in-[html.dark]:hidden" />
      <SunIcon className="hidden size-5 in-[html.dark]:block" />
      <span className="sr-only">{t('theme')}</span>
    </Button>
  );
}
