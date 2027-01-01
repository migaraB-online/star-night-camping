import type { Metadata } from 'next';
import { Hanken_Grotesk, League_Gothic } from 'next/font/google';
import { headers } from 'next/headers';
import { Providers } from '@/components/providers';
import { site } from '@/lib/site';
import { themeScript } from '@/lib/theme';
import './globals.css';

const hankenGrotesk = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-sans' });
const leagueGothic = League_Gothic({ subsets: ['latin'], variable: '--font-league-gothic' });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Also makes every page render on request. A page made at build time has no secret for its scripts.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${hankenGrotesk.variable} ${leagueGothic.variable}`}
    >
      <head>
        {/* Browsers hide the nonce from scripts, so React would see a difference here. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
