'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleAlert, Cloud, CloudUpload, Coins, Menu, Music, Newspaper, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { NEWS_SEEN_KEY, NEWS_VERSION } from '@/engine/formatNews';
import { getPlaneswalkerLevel } from '@/engine/quests';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';
import { getPlayerPortraitUrl } from '@/engine/playerAvatar';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx, setAmbientEnabled, setSfxEnabled } from '@/engine/sfx';
import { SYNC_TEXT } from '@/components/account/AccountCenter';
import { useAccount } from '@/store/useAccount';
import { useGameStore } from '@/store/useGameStore';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { ManaPentagon } from '@/components/ui/ManaPentagon';
import { getLandArtUrl, getRouteMana } from '@/components/ui/manaTheme';

/** `art` is the painting each place gets in the phone menu. */
const NAV_ITEMS = [
  { href: '/', label: 'Início', art: 'Command Tower' },
  { href: '/career', label: 'Carreira', art: 'Gideon Blackblade' },
  { href: '/story', label: 'História', art: 'Weatherlight' },
  { href: '/draft', label: 'Draft', art: 'Jace, the Mind Sculptor' },
  { href: '/duel', label: 'Mesa', art: 'Arid Mesa' },
  { href: '/pvp', label: 'PvP', art: 'Chandra, Torch of Defiance' },
  { href: '/deckbuilder', label: 'Decks', art: "Bolas's Citadel" },
  { href: '/news', label: 'Novidades', art: 'Library of Alexandria' },
];

const ICON_BUTTON =
  'flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white';

function RouteSymbol({ href, className }: { href: string; className: string }) {
  const mana = getRouteMana(href);
  return mana === 'M' ? (
    <ManaPentagon className={className} />
  ) : (
    <span aria-hidden="true" className="contents">
      <MtgManaIcon color={mana} className={className} />
    </span>
  );
}

/** Something on the news page has not been read yet. */
const NewDot = () => (
  <span className="block h-2 w-2 shrink-0 rounded-full bg-rose-500">
    <span className="sr-only">, há novidades</span>
  </span>
);

export function TopNav() {
  const pathname = usePathname();
  const gold = useGameStore((state) => state.gold);
  const scanShards = useGameStore((state) => state.scanShards);
  const xp = useGameStore((state) => state.xp);
  const equippedTitle = useGameStore((state) => state.equippedTitle);
  const avatarId = useGameStore((state) => state.playerAvatarId);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const toggleSound = useGameStore((state) => state.toggleSound);
  const account = useAccount((state) => state.user);
  const syncStatus = useAccount((state) => state.status);
  const openAccount = useAccount((state) => state.open);
  const [ambientOn, setAmbientOn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(false);

  const level = getPlaneswalkerLevel(xp);
  const mana = getRouteMana(pathname);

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
    setUnread(pathname !== '/news' && localStorage.getItem(NEWS_SEEN_KEY) !== NEWS_VERSION);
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
    <>
    <div aria-hidden="true" className="land-backdrop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={mana} src={getLandArtUrl(mana)} alt="" decoding="async" />
    </div>
    {/* The colour of the page is read from here by the stylesheet. */}
    <header data-mana={mana} className="site-nav sticky top-0 z-40 h-14">
      <div className="mx-auto flex h-full max-w-[1680px] items-stretch gap-4 px-3 sm:px-4 2xl:gap-8">
        <Link href="/" onClick={() => playSfx('CLICK')} aria-label="ScanForge, início" className="flex shrink-0 items-center gap-2.5">
          <ManaPentagon className="h-10 w-10" />
          <span className={`font-display text-xl font-extrabold text-[#fbeecb] lg:hidden xl:inline ${account ? '' : 'max-[420px]:hidden'}`}>ScanForge</span>
        </Link>

        <nav aria-label="Navegação principal" className="hidden items-stretch lg:flex">
          {NAV_ITEMS.filter(({ href }) => href !== '/news').map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={() => playSfx('CLICK')}
                className={`site-nav-link relative flex items-center gap-1.5 px-2.5 font-display text-base font-bold transition-colors 2xl:px-3.5 ${
                  active ? 'is-active text-[#17120a]' : 'text-slate-300 hover:text-white'
                }`}
              >
                <span className="hidden xl:contents">
                  <RouteSymbol href={href} className="!h-[18px] !w-[18px]" />
                </span>
                {label}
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
            <Link
              href="/news"
              onClick={() => playSfx('CLICK')}
              title="Novidades e cartas banidas"
              aria-label={unread ? 'Novidades, há algo novo' : 'Novidades'}
              aria-current={pathname === '/news' ? 'page' : undefined}
              className={`${ICON_BUTTON} relative ${pathname === '/news' ? 'bg-white/10 text-[#f2cf84]' : ''}`}
            >
              <Newspaper className="h-[18px] w-[18px]" />
              {unread && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />}
            </Link>
            {musicButton}
            {soundButton}
          </span>

          {account ? (
            <button
              type="button"
              onClick={() => openAccount()}
              title={SYNC_TEXT[syncStatus]}
              aria-label={`Conta de ${account.displayName}: ${SYNC_TEXT[syncStatus]}`}
              className={`${ICON_BUTTON} ${syncStatus === 'SAVED' || syncStatus === 'SAVING' ? '' : '!text-amber-300'}`}
            >
              {syncStatus === 'SAVED' ? (
                <Cloud className="h-5 w-5" />
              ) : syncStatus === 'SAVING' ? (
                <CloudUpload className="h-5 w-5" />
              ) : (
                <CircleAlert className="h-5 w-5" />
              )}
            </button>
          ) : (
            syncStatus !== 'LOADING' && (
              <button
                type="button"
                onClick={() => openAccount('login')}
                className="h-10 rounded-lg border border-[#c99a45]/70 px-3 font-display text-[15px] font-bold text-[#f2cf84] transition-colors hover:bg-[#c99a45]/20"
              >
                Entrar
              </button>
            )
          )}
          <Link
            href="/profile"
            onClick={() => playSfx('CLICK')}
            aria-current={pathname === '/profile' ? 'page' : undefined}
            title={`${equippedTitle ?? level.rankTitle}: ${level.currentLevelXp} de ${level.nextLevelXp} XP`}
            className={`flex items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-white/10 2xl:pr-3 ${pathname === '/profile' ? 'bg-white/10' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getPlayerPortraitUrl(avatarId)} alt="" className="h-9 w-9 rounded-md object-cover object-top ring-1 ring-[#f2cf84]/70" />
            <span className="hidden w-20 2xl:block">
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
            className={`${ICON_BUTTON} relative lg:hidden`}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            {unread && !menuOpen && (
              <span className="absolute right-1.5 top-1.5">
                <NewDot />
              </span>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-14 z-50 overflow-y-auto bg-canvas p-3 lg:hidden">
          <nav aria-label="Menu" className="grid grid-cols-2 gap-2.5">
            {NAV_ITEMS.map(({ href, label, art }) => (
              <Link
                key={href}
                href={href}
                data-mana={getRouteMana(href)}
                aria-current={pathname === href ? 'page' : undefined}
                onClick={() => {
                  playSfx('CLICK');
                  setMenuOpen(false);
                }}
                className={`art-tile flex h-28 flex-col justify-end p-2 ${pathname === href ? 'outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getScryfallArtCropByExactName(art)} alt="" className="art-tile-img" />
                <span className="mtg-plate font-display text-lg font-bold">
                  {label}
                  {href === '/news' && unread ? <NewDot /> : <RouteSymbol href={href} className="!h-5 !w-5" />}
                </span>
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
    </>
  );
}
