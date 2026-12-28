import type { Metadata, Viewport } from 'next';
import { Inter, Oxanium } from 'next/font/google';
import { TopNav } from '@/components/TopNav';
import { GlobalCardHoverZoom } from '@/components/ui/GlobalCardHoverZoom';
import './globals.css';

const oxanium = Oxanium({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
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
  title: "ScanForge: Planeswalker's Perim",
  description:
    'Mesa de duelo estilo MTG Arena com cartas originais de Magic, Draft & Selado, Torre 100 Andares, 9 Eras de História e IA DeepSeek.',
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
  themeColor: '#0a0d13',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${oxanium.variable} ${inter.variable}`}>
      <head>
        <link rel="preconnect" href="https://cards.scryfall.io" />
        <link rel="dns-prefetch" href="https://svgs.scryfall.io" />
      </head>
      <body className="min-h-dvh bg-[#0a0d13] text-[#eef2f6] antialiased selection:bg-[#d6a954]/30 selection:text-amber-50">
        <TopNav />
        <main className="mx-auto w-full max-w-[1680px] px-2.5 py-3 sm:px-4 sm:py-4">
          {children}
        </main>
        <GlobalCardHoverZoom />
      </body>
    </html>
  );
}
