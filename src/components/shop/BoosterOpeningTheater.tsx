'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X, PackageOpen, RotateCcw } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { MTG_CARD_BACK_SVG } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { ScanInstance } from '@/engine/types';
import { RealMtgCard } from '@/components/duel/RealMtgCard';

export interface BoosterOpeningTheaterProps {
  scans: ScanInstance[];
  packLabel: string;
  packCostGold: number;
  canAffordAnother: boolean;
  onClose: () => void;
  onOpenAnother: () => void;
  onSalvageDuplicates?: () => void;
}

type Stage = 'SEALED' | 'REVEALING';

const RARITY_STYLE: Record<
  string,
  { label: string; chip: string; ring: string }
> = {
  COMMON: {
    label: 'Comum',
    chip: 'border-slate-400/50 bg-slate-800/80 text-slate-200',
    ring: 'border-slate-400/50',
  },
  UNCOMMON: {
    label: 'Incomum',
    chip: 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200',
    ring: 'border-emerald-400/60',
  },
  RARE: {
    label: 'Rara',
    chip: 'border-[#d6a954] bg-[#2a1f0a]/85 text-[#f0d9a0]',
    ring: 'border-[#d6a954]',
  },
  MYTHIC: {
    label: 'Mítica',
    chip: 'border-purple-400 bg-gradient-to-r from-purple-800 via-amber-500 to-purple-800 text-white',
    ring: 'border-purple-400',
  },
  RELIC: {
    label: 'Relíquia',
    chip: 'border-cyan-300 bg-gradient-to-r from-cyan-800 via-sky-500 to-cyan-800 text-white',
    ring: 'border-cyan-300',
  },
};

function rarityMeta(tier: string | undefined) {
  return RARITY_STYLE[tier ?? 'COMMON'] ?? RARITY_STYLE.COMMON;
}

const CARD_BACK_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(MTG_CARD_BACK_SVG)}")`;

export function BoosterOpeningTheater(props: BoosterOpeningTheaterProps) {
  const {
    scans,
    packLabel,
    packCostGold,
    canAffordAnother,
    onClose,
    onOpenAnother,
    onSalvageDuplicates,
  } = props;
  const [stage, setStage] = useState<Stage>('SEALED');
  const [tearing, setTearing] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setStage('SEALED');
    setTearing(false);
    setRevealed({});
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, [scans]);

  const revealedCount = useMemo(
    () => scans.filter((s) => revealed[s.scanId]).length,
    [scans, revealed]
  );
  const allRevealed = scans.length > 0 && revealedCount === scans.length;

  const rarityTally = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const s of scans) {
      if (!revealed[s.scanId]) continue;
      const r = CARDS_BY_ID.get(s.cardId)?.tierCap ?? 'COMMON';
      tally[r] = (tally[r] ?? 0) + 1;
    }
    return tally;
  }, [scans, revealed]);

  const revealOne = (scan: ScanInstance) => {
    if (revealed[scan.scanId]) return;
    const card = CARDS_BY_ID.get(scan.cardId);
    const rarity = card?.tierCap ?? 'COMMON';
    if (rarity === 'MYTHIC' || rarity === 'RELIC') playSfx('QUEST_CLAIM');
    else playSfx('SCAN_SUCCESS');
    setRevealed((prev) => ({ ...prev, [scan.scanId]: true }));
  };

  const revealAll = () => {
    playSfx('SCAN_SUCCESS');
    scans.forEach((s, i) => {
      if (revealed[s.scanId]) return;
      const t = window.setTimeout(() => {
        setRevealed((prev) => ({ ...prev, [s.scanId]: true }));
      }, i * 110);
      timers.current.push(t);
    });
  };

  const tearPack = () => {
    if (tearing) return;
    playSfx('BOOSTER');
    setTearing(true);
    const t = window.setTimeout(() => {
      setStage('REVEALING');
      setTearing(false);
    }, 620);
    timers.current.push(t);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#070a12]/95 text-amber-50 backdrop-blur-md">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(214,169,84,0.18),transparent_60%)]" />

      <header className="relative flex flex-wrap items-center justify-between gap-2 border-b border-[#d6a954]/30 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#d6a954]" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d6a954] sm:text-base">
            {packLabel}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {stage === 'REVEALING' && (
            <span className="rounded-md border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-100/80">
              {revealedCount}/{scans.length} reveladas
            </span>
          )}
          {stage === 'REVEALING' && !allRevealed && (
            <button
              onClick={revealAll}
              className="rounded-md border border-[#d6a954]/60 bg-[#d6a954]/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#f0d9a0] transition hover:bg-[#d6a954]/25"
            >
              Revelar Todas
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-md border border-white/10 p-1.5 text-amber-100/70 transition hover:border-[#d6a954]/50 hover:text-[#d6a954]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {stage === 'SEALED' ? (
        <main className="relative flex flex-1 flex-col items-center justify-center gap-8 px-4">
          <div className="relative">
            <div
              className={`absolute -inset-6 rounded-3xl bg-[#d6a954]/20 blur-2xl transition-opacity ${
                tearing ? 'opacity-100' : 'opacity-70'
              }`}
            />
            <div
              className={`relative flex h-72 w-52 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-[#d6a954] bg-gradient-to-b from-[#1a1408] via-[#0d0a04] to-[#070a12] shadow-[0_0_40px_rgba(214,169,84,0.35)] sm:h-80 sm:w-56 ${
                tearing ? 'booster-pack-shake' : ''
              }`}
            >
              <div className="absolute inset-2 rounded-xl border border-[#d6a954]/40" />
              <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-[#f2cf84]/70 to-transparent" />
              <PackageOpen className="h-16 w-16 text-[#d6a954]" />
              <p className="mt-4 px-4 text-center text-xs font-semibold uppercase tracking-[0.25em] text-[#f0d9a0]">
                {packLabel}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-amber-100/50">
                {scans.length} cartas
              </p>
            </div>
          </div>
          <button
            onClick={tearPack}
            disabled={tearing}
            className="group relative overflow-hidden rounded-lg border border-[#d6a954] bg-gradient-to-b from-[#d6a954] to-[#a97f2f] px-8 py-3 text-sm font-bold uppercase tracking-[0.2em] text-[#070a12] shadow-[0_0_25px_rgba(214,169,84,0.45)] transition hover:brightness-110 disabled:cursor-wait disabled:brightness-90"
          >
            {tearing ? 'Rasgando...' : 'Rasgar Booster'}
          </button>
        </main>
      ) : (
        <main className="relative flex flex-1 flex-col overflow-hidden">
          {Object.keys(rarityTally).length > 0 && (
            <div className="relative flex flex-wrap items-center justify-center gap-1.5 border-b border-white/[0.06] px-4 py-2">
              {Object.entries(rarityTally).map(([tier, qty]) => {
                const meta = rarityMeta(tier);
                return (
                  <span
                    key={tier}
                    className={`rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-widest ${meta.chip}`}
                  >
                    {qty}× {meta.label}
                  </span>
                );
              })}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-center gap-4">
              {scans.map((scan, idx) => {
                const card = CARDS_BY_ID.get(scan.cardId);
                const rarity = card?.tierCap ?? 'COMMON';
                const meta = rarityMeta(rarity);
                const isOpen = !!revealed[scan.scanId];
                const isMythic = rarity === 'MYTHIC' || rarity === 'RELIC';
                return (
                  <div
                    key={scan.scanId}
                    className="booster-card-deal relative w-[150px] shrink-0 sm:w-[170px]"
                    style={{ animationDelay: `${idx * 70}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => revealOne(scan)}
                      disabled={isOpen}
                      aria-label={
                        isOpen && card ? card.name : `Revelar carta ${idx + 1}`
                      }
                      className={[
                        'booster-flip-scene relative block aspect-[5/7] w-full rounded-xl transition-transform duration-300',
                        isOpen
                          ? 'cursor-default'
                          : 'cursor-pointer hover:-translate-y-1.5',
                        isOpen && isMythic ? 'booster-mythic-burst rounded-xl' : '',
                      ].join(' ')}
                    >
                      <div
                        className={`booster-flip-inner ${isOpen ? 'is-open' : ''}`}
                      >
                        <div
                          className={`booster-flip-face border-2 ${
                            isOpen
                              ? meta.ring
                              : 'border-[#d6a954]/50 shadow-[0_0_16px_rgba(214,169,84,0.3)]'
                          }`}
                        >
                          <div
                            className="h-full w-full bg-cover bg-center"
                            style={{ backgroundImage: CARD_BACK_URL }}
                          />
                        </div>
                        <div
                          className={`booster-flip-face booster-flip-front border-2 ${meta.ring}`}
                        >
                          {card ? <RealMtgCard card={card} /> : null}
                        </div>
                      </div>
                    </button>

                    {isOpen && card ? (
                      <div className="mt-1.5 flex flex-col items-center gap-1 text-center">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-widest ${meta.chip}`}
                        >
                          {meta.label}
                        </span>
                        <p className="w-full truncate text-[11px] font-semibold text-amber-50/90">
                          {card.name}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-center text-[10px] uppercase tracking-[0.2em] text-amber-100/40">
                        Carta {idx + 1}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {allRevealed && (
            <footer className="relative border-t border-[#d6a954]/30 bg-[#070a12]/90 px-4 py-4 backdrop-blur sm:px-6">
              <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3">
                {onSalvageDuplicates && (
                  <button
                    onClick={onSalvageDuplicates}
                    className="flex items-center gap-2 rounded-lg border border-[#d6a954]/50 bg-[#d6a954]/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#f0d9a0] transition hover:bg-[#d6a954]/25"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reciclar Repetidas
                  </button>
                )}
                <button
                  onClick={onOpenAnother}
                  disabled={!canAffordAnother}
                  className="flex items-center gap-2 rounded-lg border border-[#d6a954] bg-gradient-to-b from-[#d6a954] to-[#a97f2f] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#070a12] shadow-[0_0_18px_rgba(214,169,84,0.4)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                >
                  <PackageOpen className="h-4 w-4" />
                  Abrir Outro ({packCostGold}G)
                </button>
                <button
                  onClick={onClose}
                  className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-amber-100/80 transition hover:border-[#d6a954]/50 hover:text-[#d6a954]"
                >
                  Concluir
                </button>
              </div>
            </footer>
          )}
        </main>
      )}
    </div>
  );
}
