import { PageTitle } from '@/components/layout/page-title';

/** Stand-in until the module owner builds the real page. */
export function PagePlaceholder({ title, text }: { title: string; text: string }) {
  return (
    <section className="wrap py-16">
      <PageTitle>{title}</PageTitle>
      <p className="mt-4 max-w-prose text-muted-foreground">{text}</p>
    </section>
  );
}
