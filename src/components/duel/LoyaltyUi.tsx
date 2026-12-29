'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getLoyaltyTextPt, type PlaneswalkerAbilityOption } from '@/engine/arenaDuel';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import type { CardDef } from '@/engine/types';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { ManaText } from './ManaText';

/** The big ability most planeswalkers are remembered for. */
export function isUltimateCost(costDelta: number): boolean {
  return costDelta <= -6;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Loyalty total of a planeswalker on the table. Every change shows its amount and moves the shield. */
export function LoyaltyBadge({ value, ready, ultimate }: { value: number; ready: boolean; ultimate: boolean }) {
  const previous = useRef(value);
  const [change, setChange] = useState<{ delta: number; id: number } | null>(null);
  useEffect(() => {
    const delta = value - previous.current;
    previous.current = value;
    if (delta !== 0) setChange((c) => ({ delta, id: (c?.id ?? 0) + 1 }));
  }, [value]);

  return (
    <div
      role="img"
      aria-label={`Lealdade ${value}`}
      className={`loyalty-badge pointer-events-none absolute -bottom-2 -right-1.5 z-30 ${ready ? 'is-ready' : ''} ${ultimate ? 'is-ultimate' : ''}`}
    >
      <span key={change?.id ?? 0} className={`loyalty-shield loyalty-total ${change ? (change.delta > 0 ? 'loyalty-gain' : 'loyalty-loss') : ''}`}>
        <span>{value}</span>
      </span>
      {change && (
        <span key={`f${change.id}`} aria-hidden="true" className={`loyalty-float ${change.delta > 0 ? 'text-emerald-200' : 'text-rose-200'}`}>
          {signed(change.delta)}
        </span>
      )}
    </div>
  );
}

/** Printed cost symbol: the arrow points up when loyalty is gained and down when it is spent. */
export function LoyaltyCost({ costDelta, className = '' }: { costDelta: number; className?: string }) {
  const shape = costDelta > 0 ? 'loyalty-plus' : costDelta < 0 ? (isUltimateCost(costDelta) ? 'loyalty-minus loyalty-ult' : 'loyalty-minus') : 'loyalty-zero';
  return (
    <span className={`loyalty-shield ${shape} ${className}`}>
      <span>{signed(costDelta)}</span>
    </span>
  );
}

export interface LoyaltySheetProps {
  card: CardDef;
  loyalty: number;
  abilities: PlaneswalkerAbilityOption[];
  /** Why nothing can be used now; the sheet then only shows the abilities. */
  blocked?: string;
  hasTarget: (ability: PlaneswalkerAbilityOption) => boolean;
  onUse: (ability: PlaneswalkerAbilityOption) => void;
  onClose: () => void;
}

/** Abilities of one planeswalker, with the loyalty it keeps after each of them. */
export function LoyaltySheet({ card, loyalty, abilities, blocked, hasTarget, onUse, onClose }: LoyaltySheetProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[76] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Habilidades de ${card.name}`}
        data-mana="M"
        onClick={(e) => e.stopPropagation()}
        className="loyalty-sheet mtg-frame flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden max-sm:!rounded-b-none"
      >
        <div className="relative h-32 shrink-0 overflow-hidden sm:h-44 [@media(max-height:480px)]:!h-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getScryfallCardImageUrl(card.id, 'art_crop') ?? undefined} alt="" className="h-full w-full object-cover object-[center_25%]" />
          <button
            type="button"
            autoFocus
            aria-label="Fechar"
            onClick={onClose}
            className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            <X className="h-5 w-5" />
          </button>
          <span className="loyalty-shield loyalty-total absolute bottom-2 right-3 !h-12 !w-12 !text-xl" aria-label={`Lealdade ${loyalty}`}>
            <span>{loyalty}</span>
          </span>
        </div>
        <div className="min-h-0 overflow-y-auto p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <NamePlate>{card.name}</NamePlate>
          <p className={`px-1 py-2 text-[14px] ${blocked ? 'text-amber-200' : 'text-slate-200'}`}>
            {blocked ?? 'Escolha uma habilidade. É uma por turno.'}
          </p>
          <ul className="space-y-2">
            {abilities.map((ability) => {
              const after = loyalty + ability.costDelta;
              const reason =
                after < 0
                  ? `Faltam ${-after} de lealdade`
                  : !blocked && !hasTarget(ability)
                    ? 'Não há alvo na mesa'
                    : null;
              const ultimate = isUltimateCost(ability.costDelta) && !reason && !blocked;
              return (
                <li key={`${ability.mode}-${ability.costLabel}`}>
                  <button
                    type="button"
                    disabled={Boolean(blocked || reason)}
                    onClick={() => onUse(ability)}
                    className={`loyalty-option flex w-full items-center gap-3 rounded-lg p-3 text-left ${ultimate ? 'is-ultimate' : ''} ${reason ? 'opacity-60' : ''}`}
                  >
                    <LoyaltyCost costDelta={ability.costDelta} className="!h-11 !w-12 shrink-0 !text-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-snug text-white">
                        <ManaText text={getLoyaltyTextPt(card, ability.description)} />
                      </span>
                      <span className={`mt-1 block text-[13px] ${reason ? 'text-rose-200' : 'text-slate-300'}`}>
                        {reason ??
                          (after === 0 ? 'Gasta toda a lealdade e sai da mesa' : `Lealdade: ${loyalty} → ${after}`)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
