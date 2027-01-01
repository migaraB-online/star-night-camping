'use client';

import type { Language } from '@star-night/shared';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/language';
import { saveLanguage } from '@/lib/language-cookie';

const NAMES: Record<Language, { short: string; full: string }> = {
  en: { short: 'EN', full: 'English' },
  si: { short: 'සිං', full: 'සිංහල' },
};

/** Switches between English and Sinhala, and remembers the choice. Shows the other language. */
export function LanguageSwitch({ className }: { className?: string }) {
  const router = useRouter();
  const other = useLanguage() === 'en' ? 'si' : 'en';

  return (
    <Button
      variant="ghost"
      size="icon"
      lang={other}
      aria-label={NAMES[other].full}
      className={className}
      onClick={() => {
        saveLanguage(other);
        // Gets the page again in the new language. What someone typed in a form stays.
        router.refresh();
      }}
    >
      {NAMES[other].short}
    </Button>
  );
}
