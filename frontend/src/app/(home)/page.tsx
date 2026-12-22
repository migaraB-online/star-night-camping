import { BookingSteps } from '@/components/home/booking-steps';
import { NightHero } from '@/components/home/night-hero';
import { OfferPosters } from '@/components/home/offer-posters';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import styles from '@/components/home/night-hero.module.css';

export default function HomePage() {
  return (
    <div className="relative">
      <div className={styles.headerTrack}>
        <SiteHeader overlay />
      </div>
      <main>
        <NightHero />
        <OfferPosters />
        <BookingSteps />
      </main>
      <SiteFooter />
    </div>
  );
}
