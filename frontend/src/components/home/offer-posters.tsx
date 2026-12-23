import { cn } from 'cn';
import Link from 'next/link';
import { FireArt, TentArt, TukTukArt } from '@/components/home/art';
import styles from './offer-posters.module.css';

const offers = [
  {
    href: '/equipment',
    title: 'Camping gear',
    link: 'See the gear',
    fact: '36 hours',
    factText: 'in one rental day',
    look: 'bg-linear-to-b from-mist to-[#dfe6e8] to-70% text-night',
    view: styles.left,
    art: <TentArt className="absolute bottom-[15%] left-[24%] w-[52%]" />,
  },
  {
    href: '/safaris',
    title: 'Tuk tuk safaris',
    link: 'See the safaris',
    fact: '3 seats',
    factText: 'in each tuk tuk',
    look: 'bg-linear-to-b from-lake to-[#8fb4c6] to-70%',
    view: styles.right,
    art: <TukTukArt className="absolute bottom-[15%] left-[24%] w-[52%]" />,
  },
  {
    href: '/packages',
    title: 'Camping packages',
    link: 'See the packages',
    fact: '8 people',
    factText: 'in one package',
    look: 'bg-linear-to-b from-black to-ridge to-75%',
    view: styles.middle,
    art: <FireArt className="absolute bottom-[15%] left-[35%] w-[30%]" />,
  },
];

export function OfferPosters() {
  return (
    <section
      id="offers"
      aria-label="What you can book"
      className="dark relative bg-background pt-[clamp(2.5rem,5vw,5rem)] pb-[clamp(4rem,9vw,8.75rem)] text-foreground"
    >
      <div className="wrap">
        <ul className="grid gap-4 md:grid-cols-3 lg:gap-6">
          {offers.map(({ href, title, link, look, view, art }) => (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  'group relative flex aspect-[1/1.05] flex-col overflow-hidden p-[clamp(1.125rem,2vw,1.875rem)] md:aspect-[3/4.3]',
                  look,
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-0 transition-transform duration-600 ease-out motion-safe:group-hover:scale-[1.045]',
                    view,
                  )}
                >
                  <span className={cn(styles.layer, styles.far)} />
                  <span className={cn(styles.layer, styles.middleGround)} />
                  <span className={cn(styles.layer, styles.near)} />
                  {art}
                </span>
                <h2 className="poster relative text-[4.875rem] md:text-[clamp(3.25rem,7vw,7.25rem)]">
                  {title}
                </h2>
                <span className="relative mt-auto font-semibold text-white underline decoration-2 underline-offset-6">
                  {link}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <dl className="mt-[clamp(1.75rem,4vw,3.5rem)] grid grid-cols-3 gap-4 lg:gap-6">
          {offers.map(({ href, fact, factText }) => (
            <div key={href} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-muted-foreground sm:text-base">{factText}</dt>
              <dd className="font-poster text-[2.5rem] leading-none text-ice sm:text-[clamp(3rem,6vw,5.75rem)]">
                {fact}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
