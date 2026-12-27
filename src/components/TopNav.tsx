'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Coins,
  Compass,
  Crown,
  Flame,
  Layers,
  Music,
  PackageOpen,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getPlaneswalkerLevel } from '@/engine/quests';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';
import { ALL_STORY_CHAPTERS } from '@/engine/storyCampaign';
import { playSfx, setAmbientEnabled, setSfxEnabled } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';

const NAV_ITEMS = [
  { href: '/', label: 'Nexus', icon: ScanLine },
  { href: '/story', label: 'História', icon: BookOpen },
  { href: '/play', label: 'Mapa', icon: Compass },
  { href: '/duel', label: 'Mesa', icon: Swords },
  { href: '/pvp', label: 'PvP', icon: Users },
  { href: '/draft', label: 'Draft', icon: PackageOpen },
  { href: '/tower', label: 'Torre', icon: Flame },
  { href: '/career', label: 'Carreira', icon: Trophy },
  { href: '/deckbuilder', label: 'Decks', icon: Layers },
  { href: '/shop', label: 'Mercado', icon: ShoppingBag },
  { href: '/profile', label: 'Perfil', icon: User },
];

export function TopNav() {
  const pathname = usePathname();
  const gold = useGameStore((state) => state.gold);
  const scanShards = useGameStore((state) => state.scanShards);
  const xp = useGameStore((state) => state.xp);
  const completedStoryChapterIds = useGameStore(
    (state) => state.completedStoryChapterIds
  );
  const equippedTitle = useGameStore((state) => state.equippedTitle);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const toggleSound = useGameStore((state) => state.toggleSound);
  const [ambientOn, setAmbientOn] = useState(false);

  const levelInfo = getPlaneswalkerLevel(xp);
  const storyProgress = `${completedStoryChapterIds.length}/${ALL_STORY_CHAPTERS.length}`;

  useEffect(() => {
    setSfxEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    hydrateDynamicCardsFromStorage();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[#c99a45]/45 bg-gradient-to-b from-[#1a1f2b]/98 via-[#10141d]/98 to-[#0a0d13]/99 shadow-[0_6px_22px_rgba(0,0,0,0.75)] backdrop-blur-md">
      {/* Subtle top bronze specular line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#f2cf84]/55 to-transparent"
      />
      <div className="mx-auto flex h-full max-w-[1800px] items-center justify-between gap-2 px-2.5 sm:px-4">
        {/* Emblem Brand */}
        <Link
          href="/"
          onClick={() => playSfx('CLICK')}
          className="group flex items-center gap-2 shrink-0"
        >
          <div className="game-chamfer-sm flex h-8 w-8 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3b2c12] to-[#1a1409] text-[#f2cf84] shadow-[inset_0_1px_0_rgba(255,235,180,0.45),0_2px_8px_rgba(0,0,0,0.65)] transition group-hover:brightness-115">
            <ScanLine className="h-4 w-4" />
          </div>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="font-display text-sm font-extrabold tracking-[0.14em] text-[#f6e4ba] drop-shadow">
              SCANFORGE
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#b48a3e]">
              Perim
            </span>
          </div>
        </Link>

        {/* Diegetic RPG Plaque Tabs */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => playSfx('CLICK')}
                className={`relative flex shrink-0 items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.06em] transition-all sm:px-3 ${
                  active
                    ? 'border-[#e8be6c]/80 border-b-[#6f5322] bg-gradient-to-b from-[#2f2514] via-[#1f190e] to-[#14110b] text-[#f6dc9c] shadow-[inset_0_1px_0_rgba(242,207,132,0.4),0_2px_10px_rgba(201,154,69,0.28)]'
                    : 'border-transparent bg-transparent text-slate-400 hover:border-[#6f5322]/60 hover:bg-[#1a202c]/80 hover:text-[#ebd6a5]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? 'text-[#f2cf84]' : 'text-slate-400'
                  }`}
                />
                <span className="hidden md:inline">{label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-2 -bottom-[5px] h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#f2cf84] to-transparent shadow-[0_0_8px_#f2cf84]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Metallic Medallion Resource Bar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden items-center gap-1.5 rounded-[6px] border border-[#6f5322]/80 bg-[#0b0e14]/90 p-1 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] sm:flex">
            <span
              title={`${equippedTitle ?? levelInfo.rankTitle} · Campanha: ${storyProgress} capítulos`}
              className="game-medallion inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-display text-[11px] font-bold text-[#f3e5c3]"
            >
              <Crown className="h-3 w-3 text-[#d6a954]" />
              Nv.{levelInfo.level}
              <span className="hidden font-mono text-[9.5px] text-slate-400 xl:inline">
                ({storyProgress})
              </span>
            </span>
            <span
              title="Gold"
              className="game-medallion inline-flex items-center gap-1 rounded-[4px] border-[#c99a45]/65 px-2 py-0.5 font-display text-[11px] font-bold text-[#f5d388]"
            >
              <Coins className="h-3 w-3 text-[#f2cf84]" />
              {gold}
            </span>
            <span
              title="Scan Shards"
              className="game-medallion inline-flex items-center gap-1 rounded-[4px] border-sky-400/45 px-2 py-0.5 font-display text-[11px] font-bold text-sky-200"
            >
              <Sparkles className="h-3 w-3 text-[#5ec2e6]" />
              {scanShards}
            </span>
          </div>

          {/* Mobile compact gold badge */}
          <span className="game-medallion inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-display text-[11px] font-bold text-[#f5d388] sm:hidden">
            <Coins className="h-3 w-3" />
            {gold}
          </span>

          <button
            type="button"
            onClick={() => {
              const next = !ambientOn;
              setAmbientOn(next);
              setAmbientEnabled(next);
            }}
            title={ambientOn ? 'Desligar música ambiente' : 'Ligar música ambiente'}
            aria-label={ambientOn ? 'Desligar música ambiente' : 'Ligar música ambiente'}
            className={`game-medallion flex h-8 w-8 items-center justify-center rounded-[5px] transition active:translate-y-[1px] ${
              ambientOn
                ? 'border-[#f2cf84] text-[#f2cf84] shadow-[0_0_10px_rgba(242,207,132,0.3)]'
                : 'text-slate-400 hover:border-[#c99a45] hover:text-[#f2cf84]'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
            aria-label={soundEnabled ? 'Silenciar som' : 'Ativar som'}
            className="game-medallion flex h-8 w-8 items-center justify-center rounded-[5px] text-slate-300 transition hover:border-[#c99a45] hover:text-[#f2cf84] active:translate-y-[1px]"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
