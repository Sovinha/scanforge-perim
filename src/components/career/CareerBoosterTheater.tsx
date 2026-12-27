'use client';

import { useEffect, useState } from 'react';
import { Coins, PackageOpen, Recycle, Sparkles, X } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import type { CareerBoosterOutcome } from '@/engine/career';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CareerBoosterTheaterProps {
  outcome: CareerBoosterOutcome;
  onClose: () => void;
}

const RARITY_RING: Record<string, string> = {
  COMMON: 'border-slate-400/40',
  UNCOMMON: 'border-sky-400/60',
  RARE: 'border-[#f2cf84] shadow-[0_0_22px_rgba(242,207,132,0.45)]',
  MYTHIC: 'border-orange-400/80 shadow-[0_0_26px_rgba(251,146,60,0.6)]',
  RELIC: 'border-fuchsia-400/80 shadow-[0_0_26px_rgba(232,121,249,0.55)]',
};

export function CareerBoosterTheater({
  outcome,
  onClose,
}: CareerBoosterTheaterProps) {
  const [revealed, setRevealed] = useState(0);
  const total = outcome.pulls.length;

  useEffect(() => {
    if (revealed >= total) return;
    const timer = window.setTimeout(() => setRevealed((v) => v + 1), 400);
    return () => window.clearTimeout(timer);
  }, [revealed, total]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl"
      >
        <GamePanel tone="gold" className="space-y-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="game-chamfer-sm flex h-11 w-11 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
                <PackageOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#f6e4ba]">
                  Booster do Circuito
                </h2>
                <p className="font-mono text-[10.5px] text-slate-400">
                  {total} carta(s) · {outcome.recycledCount} reciclada(s) · +
                  {outcome.goldGained} Gold
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {outcome.pulls.map((pull, idx) => {
              const card = CARDS_BY_ID.get(pull.cardId);
              const isRevealed = idx < revealed;
              return (
                <div
                  key={`${pull.cardId}-${idx}`}
                  className={`relative flex flex-col gap-1 rounded-[7px] border bg-black/50 p-1.5 transition-all duration-300 ${
                    RARITY_RING[pull.rarity] ?? RARITY_RING.COMMON
                  } ${isRevealed ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
                >
                  {card ? (
                    <div className="relative overflow-hidden rounded-[5px]">
                      <RealMtgCard card={card} size="small" />
                      {pull.foil && (
                        <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-sky-500/85 px-1 py-0.5 font-mono text-[8px] font-bold text-white">
                          <Sparkles className="h-2.5 w-2.5" /> FOIL
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex aspect-[5/7] items-center justify-center rounded-[5px] border border-white/15 text-center font-display text-[11px] font-bold text-slate-200">
                      {pull.name}
                    </div>
                  )}
                  <p className="truncate font-display text-[10.5px] font-bold text-[#f6e4ba]">
                    {pull.name}
                  </p>
                  {pull.recycled ? (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-950/60 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                      <Recycle className="h-2.5 w-2.5" /> +{pull.recycledGold}G
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
                      Nova cópia
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#f2cf84]">
              <Coins className="h-3.5 w-3.5" />
              Duplicatas acima do limite viraram Gold automaticamente.
            </span>
            <div className="flex items-center gap-2">
              {revealed < total && (
                <GameButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setRevealed(total)}
                >
                  Revelar Tudo
                </GameButton>
              )}
              <GameButton variant="primary" size="sm" onClick={onClose}>
                Continuar
              </GameButton>
            </div>
          </div>
        </GamePanel>
      </div>
    </div>
  );
}
