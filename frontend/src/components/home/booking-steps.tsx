'use client';

import { useSettings } from '@/features/platform/settings/use-settings';
import { useText } from '@/lib/language';
import { homeTexts } from '@/texts/home';

export function BookingSteps() {
  const t = useText(homeTexts);
  // The owner can change the advance, so the text has no number until the settings are here.
  const advance = useSettings().data?.advancePercent;
  const payText =
    advance === 100 ? t('payFull') : advance ? t('payAdvance', { advance }) : t('payPart');
  const steps = [
    { title: t('dates'), text: t('datesText') },
    { title: t('guest'), text: t('guestText') },
    { title: t('pay'), text: payText },
  ];
  return (
    <section className="wrap py-[clamp(4rem,9vw,8.75rem)]">
      <h2 className="poster text-[clamp(3.75rem,9vw,9.375rem)] text-primary lang-si:text-[clamp(2.25rem,5.5vw,5.5rem)] dark:text-ice">
        {t('steps')}
      </h2>
      <ol className="mt-[clamp(1.5rem,4vw,4rem)] grid gap-[clamp(1.5rem,4vw,4rem)] md:grid-cols-3">
        {steps.map(({ title, text }) => (
          <li key={title}>
            <h3 className="text-2xl leading-tight font-bold">{title}</h3>
            <p className="mt-2.5 text-pretty text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
