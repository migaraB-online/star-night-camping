/** Stand-in until the module owner builds the real page. */
export function PagePlaceholder({ title, text }: { title: string; text: string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">{text}</p>
    </section>
  );
}
