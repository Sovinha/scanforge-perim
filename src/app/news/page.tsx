import type { Metadata } from 'next';
import { NewsPage } from '@/components/news/NewsPage';

const title = 'Novidades: cartas banidas e o que vale em cada formato | ScanForge';
const description = 'Cartas banidas e liberadas no Magic, o que pode usar em Padrão, Pauper, Commander, Modern e Legacy, e o que mudou no ScanForge.';
const images = [{ url: '/opengraph-image', width: 1200, height: 630 }];

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, images, type: 'website', locale: 'pt_BR', siteName: 'ScanForge' },
  twitter: { card: 'summary_large_image', title, description, images },
};

export default function Page() {
  return <NewsPage />;
}
