'use client';

import { useSettings } from '@/features/platform/settings/use-settings';

/** The owner can change the advance, so the text has no number until the settings are here. */
const payText = (advance?: number) => {
  const part = advance ? `at least ${advance}% first` : 'a part first';
  const transfer = advance === 100 ? 'in full' : `in full, or ${part} and the rest in cash`;
  return `Bank transfer ${transfer}. You can also pay it all in cash at the location.`;
};

export function BookingSteps() {
  const { data } = useSettings();
  const steps = [
    { title: 'Choose your dates', text: 'You see what is free before you book.' },
    {
      title: 'Book without an account',
      text: 'Confirm your email with a code. Make an account if you want to track bookings.',
    },
    { title: 'Pay your way', text: payText(data?.advancePercent) },
  ];
  return (
    <section className="wrap py-[clamp(4rem,9vw,8.75rem)]">
      <h2 className="poster text-[clamp(3.75rem,9vw,9.375rem)] text-primary dark:text-ice">
        How booking works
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
