import type { Metadata } from 'next';
import { PvpArena } from '@/components/pvp/PvpArena';
import { readInvite } from '@/engine/pvpRooms';

interface Props {
  searchParams: Promise<{ room?: string | string[]; career?: string }>;
}

/** Whoever receives the link sees who is calling, before opening it. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { room, career } = await searchParams;
  const invite = readInvite(room);
  const ofCareer = typeof invite?.careerPower === 'number';
  const title = !invite?.open && career ? 'Duelos de carreira | ScanForge' : invite?.open ? `${invite.hostName} te chamou para um duelo` : 'PvP online | ScanForge';
  const description = invite?.open && ofCareer
    ? `Duelo de carreira em ${invite.formatLabel}: cada um joga com o deck que montou na própria carreira.`
    : invite?.open
    ? `Partida de Magic em ${invite.formatLabel}, no navegador e de graça. Não precisa de deck: o site empresta um.`
    : 'Jogue Magic contra outras pessoas pelo navegador, de graça. Não precisa de deck: o site empresta um.';
  // A page with its own openGraph loses the image of the root, so it is named here.
  const images = [{ url: '/opengraph-image', width: 1200, height: 630 }];
  return { title, description, openGraph: { title, description, images, type: 'website', locale: 'pt_BR', siteName: 'ScanForge' }, twitter: { card: 'summary_large_image', title, description, images } };
}

export default async function PvpPage({ searchParams }: Props) {
  const { room, career } = await searchParams;
  return <PvpArena invite={readInvite(room)} career={career === '1'} />;
}
