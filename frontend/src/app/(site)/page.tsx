import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const offers = [
  {
    href: '/equipment',
    title: 'Camping gear',
    text: 'Rent what you need for the trip, or buy it to keep.',
  },
  {
    href: '/safaris',
    title: 'Tuk tuk safaris',
    text: 'Morning, afternoon and night rides with a driver.',
  },
  {
    href: '/packages',
    title: 'Camping packages',
    text: 'A full night out with food, drinks and a bonfire.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Spend the night under the stars
          </h1>
          <p className="mt-4 max-w-xl text-lg text-primary-foreground/80">
            Book camping gear, a tuk tuk safari or a complete camping package in one place.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8">
            <Link href="/packages">See packages</Link>
          </Button>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:grid-cols-3">
        {offers.map(({ href, title, text }) => (
          <Link key={href} href={href} className="rounded-xl">
            <Card className="h-full transition-colors hover:bg-muted">
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{text}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </section>
    </>
  );
}
