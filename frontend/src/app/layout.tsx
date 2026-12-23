import type { Metadata } from 'next';
import { Hanken_Grotesk, League_Gothic } from 'next/font/google';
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${hankenGrotesk.variable} ${leagueGothic.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
