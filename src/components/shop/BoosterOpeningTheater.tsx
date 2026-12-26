'use client';

import { useEffect, useState } from 'react';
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

export function BoosterOpeningTheater(props: BoosterOpeningTheaterProps) {
  const { scans, packLabel, packCostGold, canAffordAnother, onClose, onOpenAnother, onSalvageDuplicates } = props;
  const [stage, setStage] = useState<Stage>('SEALED');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setStage('SEALED');
    setRevealed({});
  }, [scans]);

  const allRevealed = scans.length > 0 && scans.every((s) => revealed[s.scanId]);

  const revealOne = (scan: ScanInstance) => {
    if (revealed[scan.scanId]) return;
    const card = CARDS_BY_ID.get(scan.cardId);
    const rarity = card?.tierCap ?? 'COMMON';
    if (rarity === 'MYTHIC' || rarity === 'RELIC') playSfx('QUEST_CLAIM');
    else playSfx('SCAN_SUCCESS');
    setRevealed((prev) => ({ ...prev, [scan.scanId]: true }));
  };

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    scans.forEach((s) => { next[s.scanId] = true; });
    setRevealed(next);
    playSfx('SCAN_SUCCESS');
  };

  const tearPack = () => {
    playSfx('BOOSTER');
    setStage('REVEALING');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#070a12]/95 backdrop-blur-md text-amber-50">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(214,169,84,0.18),transparent_60%)]" />

      <header className="relative flex items-center justify-between border-b border-[#d6a954]/30 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#d6a954]" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d6a954] sm:text-base">{packLabel}</h2>
        </div>
        <div className="flex items-center gap-2">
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
            <div className="absolute -inset-6 rounded-3xl bg-[#d6a954]/20 blur-2xl" />
            <div className="relative flex h-72 w-52 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-[#d6a954] bg-gradient-to-b from-[#1a1408] via-[#0d0a04] to-[#070a12] shadow-[0_0_40px_rgba(214,169,84,0.35)] sm:h-80 sm:w-56">
              <div className="absolute inset-2 rounded-xl border border-[#d6a954]/40" />
              <PackageOpen className="h-16 w-16 text-[#d6a954]" />
              <p className="mt-4 px-4 text-center text-xs font-semibold uppercase tracking-[0.25em] text-[#f0d9a0]">{packLabel}</p>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-amber-100/50">{scans.length} cartas</p>
            </div>
          </div>
          <button
            onClick={tearPack}
            className="group relative overflow-hidden rounded-lg border border-[#d6a954] bg-gradient-to-b from-[#d6a954] to-[#a97f2f] px-8 py-3 text-sm font-bold uppercase tracking-[0.2em] text-[#070a12] shadow-[0_0_25px_rgba(214,169,84,0.45)] transition hover:brightness-110"
          >
            Rasgar Booster
          </button>
        </main>
      ) : (
        <main className="relative flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-center gap-4">
              {scans.map((scan) => {
                const card = CARDS_BY_ID.get(scan.cardId);
                const rarity = card?.tierCap ?? 'COMMON';
                const isOpen = !!revealed[scan.scanId];
                const isMythic = rarity === 'MYTHIC' || rarity === 'RELIC';
                const isRare = rarity === 'RARE';
                return (
                  <button
                    key={scan.scanId}
                    onClick={() => revealOne(scan)}
                    disabled={isOpen}
                    className={[
                      'relative w-[150px] shrink-0 rounded-xl transition-transform duration-300 sm:w-[170px]',
                      isOpen ? 'cursor-default' : 'cursor-pointer hover:-translate-y-1',
                      isOpen && isMythic ? 'animate-pulse' : '',
                    ].join(' ')}
                  >
                    {isOpen && isMythic && (
                      <span className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300 bg-gradient-to-r from-purple-700 via-amber-500 to-purple-700 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-white shadow-[0_0_18px_rgba(168,85,247,0.8)]">
                        Mítica!
                      </span>
                    )}
                    <div
                      className={[
                        'relative aspect-[5/7] w-full overflow-hidden rounded-xl border-2',
                        isOpen
                          ? isMythic
                            ? 'border-purple-400 shadow-[0_0_28px_rgba(168,85,247,0.75)]'
                            : isRare
                              ? 'border-[#d6a954] shadow-[0_0_24px_rgba(214,169,84,0.65)]'
                              : 'border-[#d6a954]/40'
                          : 'border-[#d6a954]/50 shadow-[0_0_14px_rgba(214,169,84,0.25)]',
                      ].join(' ')}
                    >
                      {isOpen && card ? (
                        <RealMtgCard card={card} />
                      ) : (
                        <div
                          className="h-full w-full bg-cover bg-center"
                          style={{ backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(MTG_CARD_BACK_SVG)}")` }}
                        />
                      )}
                    </div>
                  </button>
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
