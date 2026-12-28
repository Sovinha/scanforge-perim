'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Coins, Menu, Music, ScanLine, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { getPlaneswalkerLevel } from '@/engine/quests';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';
import { getPlayerPortraitUrl } from '@/engine/playerAvatar';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx, setAmbientEnabled, setSfxEnabled } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';

/** `art` is the painting each place gets in the phone menu. */
const NAV_ITEMS = [
  { href: '/', label: 'Início', art: 'Command Tower' },
  { href: '/career', label: 'Carreira', art: 'Gideon Blackblade' },
  { href: '/story', label: 'História', art: 'Weatherlight' },
  { href: '/tower', label: 'Torre', art: 'Nicol Bolas, Dragon-God' },
  { href: '/draft', label: 'Draft', art: 'Jace, the Mind Sculptor' },
  { href: '/duel', label: 'Mesa', art: 'Arid Mesa' },
  { href: '/pvp', label: 'PvP', art: 'Chandra, Torch of Defiance' },
  { href: '/deckbuilder', label: 'Decks', art: "Bolas's Citadel" },
];

const ICON_BUTTON =
  'flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white';

export function TopNav() {
  const pathname = usePathname();
  const gold = useGameStore((state) => state.gold);
  const scanShards = useGameStore((state) => state.scanShards);
  const xp = useGameStore((state) => state.xp);
  const equippedTitle = useGameStore((state) => state.equippedTitle);
  const avatarId = useGameStore((state) => state.playerAvatarId);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const toggleSound = useGameStore((state) => state.toggleSound);
  const [ambientOn, setAmbientOn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const level = getPlaneswalkerLevel(xp);

  useEffect(() => {
    setSfxEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    hydrateDynamicCardsFromStorage();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const toggleMusic = () => {
    setAmbientOn(!ambientOn);
    setAmbientEnabled(!ambientOn);
  };

  const musicButton = (
    <button
      type="button"
      onClick={toggleMusic}
      aria-pressed={ambientOn}
      title={ambientOn ? 'Desligar música' : 'Ligar música'}
      aria-label="Música"
      className={`${ICON_BUTTON} ${ambientOn ? 'text-[#f2cf84]' : ''}`}
    >
      <Music className="h-[18px] w-[18px]" />
    </button>
  );
  const soundButton = (
    <button
      type="button"
      onClick={toggleSound}
      aria-pressed={soundEnabled}
      title={soundEnabled ? 'Desligar efeitos sonoros' : 'Ligar efeitos sonoros'}
      aria-label="Efeitos sonoros"
      className={ICON_BUTTON}
    >
      {soundEnabled ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px] text-slate-500" />}
    </button>
  );

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[#c99a45]/30 bg-[#0b0e15]">
      <div className="mx-auto flex h-full max-w-[1680px] items-stretch gap-4 px-3 sm:px-4 xl:gap-8">
        <Link href="/" onClick={() => playSfx('CLICK')} aria-label="ScanForge, início" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-b from-[#f2cf84] to-[#b98b38] text-[#140e04]">
            <ScanLine className="h-5 w-5" strokeWidth={2.5} />
          </span>
          <span className="font-display text-lg font-extrabold text-[#fbeecb] lg:hidden xl:inline">ScanForge</span>
        </Link>

        <nav aria-label="Navegação principal" className="hidden items-stretch lg:flex">
          {NAV_ITEMS.map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={() => playSfx('CLICK')}
                className={`relative flex items-center px-3 font-display text-[15px] font-bold transition-colors xl:px-4 ${
                  active ? 'bg-gradient-to-t from-[#f2cf84]/16 to-transparent text-[#fbeecb]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
                {active && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px] bg-[#f2cf84]" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <span title="Gold" className="flex items-center gap-1.5 px-1 font-display text-[15px] font-bold tabular-nums text-[#f2cf84]">
            <Coins className="h-[18px] w-[18px]" aria-hidden="true" />
            {gold.toLocaleString('pt-BR')}
            <span className="sr-only">de Gold</span>
          </span>
          <span title="Fragmentos" className="hidden items-center gap-1.5 px-1 font-display text-[15px] font-bold tabular-nums text-sky-200 sm:flex">
            <Sparkles className="h-[18px] w-[18px] text-[#5ec2e6]" aria-hidden="true" />
            {scanShards.toLocaleString('pt-BR')}
            <span className="sr-only">fragmentos</span>
          </span>

          <span className="hidden items-center lg:flex">
            {musicButton}
            {soundButton}
          </span>

          <Link
            href="/profile"
            onClick={() => playSfx('CLICK')}
            aria-current={pathname === '/profile' ? 'page' : undefined}
            title={`${equippedTitle ?? level.rankTitle}: ${level.currentLevelXp} de ${level.nextLevelXp} XP`}
            className={`flex items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-white/10 xl:pr-3 ${pathname === '/profile' ? 'bg-white/10' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getPlayerPortraitUrl(avatarId)} alt="" className="h-9 w-9 rounded-md object-cover object-top ring-1 ring-[#f2cf84]/70" />
            <span className="hidden w-20 xl:block">
              <span className="block font-display text-[13px] font-bold leading-tight text-white">Nível {level.level}</span>
              <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/15">
                <span className="block h-full rounded-full bg-[#f2cf84]" style={{ width: `${level.pct}%` }} />
              </span>
            </span>
            <span className="sr-only">Perfil</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              playSfx('CLICK');
              setMenuOpen((open) => !open);
            }}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            className={`${ICON_BUTTON} lg:hidden`}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-14 z-50 overflow-y-auto bg-[#0b0e15] p-3 lg:hidden">
          <nav aria-label="Menu" className="grid grid-cols-2 gap-2.5">
            {NAV_ITEMS.map(({ href, label, art }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                onClick={() => {
                  playSfx('CLICK');
                  setMenuOpen(false);
                }}
                className={`art-tile flex h-28 items-end p-3 font-display text-lg font-bold ${
                  pathname === href ? 'text-[#f2cf84] outline-2 outline-[#f2cf84]' : 'text-white'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getScryfallArtCropByExactName(art)} alt="" className="art-tile-img" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex items-center gap-1 text-sm text-slate-300">
            <span className="mr-auto px-1">
              Nível {level.level}, {level.currentLevelXp} de {level.nextLevelXp} XP
            </span>
            {musicButton}
            {soundButton}
          </div>
        </div>
      )}
    </header>
  );
}
