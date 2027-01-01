import Link from 'next/link';
import { LanguageSwitch } from '@/components/layout/language-switch';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { getText } from '@/lib/language-server';
import { layoutTexts } from '@/texts/layout';

export default async function NotFound() {
  const t = await getText(layoutTexts);
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-8 px-4 text-center">
      <PageTitle>{t('notFound')}</PageTitle>
      <Button asChild>
        <Link href="/">{t('goHome')}</Link>
      </Button>
      <LanguageSwitch />
    </main>
  );
}
