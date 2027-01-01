import type { Metadata } from 'next';
import { GuestBookingPage } from '@/features/booking/guest-booking';
import { getText } from '@/lib/language-server';
import { guestBookingTexts } from '@/texts/guest-booking';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText(guestBookingTexts);
  return { title: t('title'), robots: { index: false } };
}

/** The private link in the booking email opens this page. The secret is after the "#". */
export default function BookingPage() {
  return <GuestBookingPage />;
}
