const steps = [
  { title: 'Choose your dates', text: 'You see what is free before you book.' },
  {
    title: 'Book without an account',
    text: 'Confirm your email with a code. Make an account if you want to track bookings.',
  },
  {
    title: 'Pay your way',
    text: 'Bank transfer in full, or a 30% advance with the rest in cash. You can also pay it all in cash at the location.',
  },
];

export function BookingSteps() {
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
