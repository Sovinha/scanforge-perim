import type { Metadata } from 'next';
import { PendingPage } from '@/components/pending/PendingPage';

const title = 'Cartas pendentes: o que ainda não funciona | ScanForge';
const description = 'As cartas de Magic que o jogo ainda não executa por inteiro, com o efeito que falta em cada uma.';
const images = [{ url: '/opengraph-image', width: 1200, height: 630 }];

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, images, type: 'website', locale: 'pt_BR', siteName: 'ScanForge' },
  twitter: { card: 'summary_large_image', title, description, images },
};

export default function Page() {
  return <PendingPage />;
}
