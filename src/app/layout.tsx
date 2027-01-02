import type { Metadata, Viewport } from 'next';
import { Alegreya, Inter } from 'next/font/google';
import { AccountCenter } from '@/components/account/AccountCenter';
import { TopNav } from '@/components/TopNav';
import { PointerLight } from '@/components/ui/PointerLight';
import { ArtFallback } from '@/components/ui/ArtFallback';
import { GlobalCardHoverZoom } from '@/components/ui/GlobalCardHoverZoom';
import './globals.css';

/** Closest free relative of the lettering on card names. */
const alegreya = Alegreya({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-readable',
  display: 'swap',
});

export const metadata: Metadata = {
  // Previews of a link need the full address of the picture.
  metadataBase: new URL(process.env.SITE_URL || 'https://143-95-215-217.sslip.io'),
  title: "ScanForge: Planeswalker's Perim",
  description:
    'Mesa de duelo estilo MTG Arena com cartas originais de Magic, Draft & Selado, Carreira com Torre de 50 andares, 9 Eras de História e IA ao vivo.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon-perim.svg',
    apple: '/icon-perim.svg',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ScanForge',
  },
};

export const viewport: Viewport = {
  themeColor: '#100c07',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${alegreya.variable} ${inter.variable}`}>
      <head>
        <link rel="preconnect" href="https://cards.scryfall.io" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://svgs.scryfall.io" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cards.scryfall.io" />
        <link rel="dns-prefetch" href="https://svgs.scryfall.io" />
      </head>
      <body className="min-h-dvh text-[#f1ece2] antialiased selection:bg-[#d6a954]/30 selection:text-amber-50">
        <ArtFallback />
        <PointerLight />
        <TopNav />
        <main className="mx-auto w-full max-w-[1680px] px-2.5 py-3 sm:px-4 sm:py-4">
          {children}
        </main>
        <AccountCenter />
        <GlobalCardHoverZoom />
      </body>
    </html>
  );
}
