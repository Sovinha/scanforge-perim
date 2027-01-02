'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { ManaText } from '@/components/duel/ManaText';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import type { CardDef } from '@/engine/types';

export interface HandPlayOption {
  key: string;
  label: string;
  cost: string;
  note?: string;
  /** Shown in amber: legal, but probably not what the player wants. */
  warning?: string;
  /** Why it can't be used now. */
  reason?: string;
  use: () => void;
}

/** Ways of using one card from the hand (creature, Adventure, Evoke...), with cost and effect. */
export function HandPlaySheet({
  card,
  options,
  onClose,
}: {
  card: CardDef;
  options: HandPlayOption[];
  onClose: () => void;
}) {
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
        aria-label={`Como usar ${card.name}`}
        data-mana="M"
        onClick={(e) => e.stopPropagation()}
        className="loyalty-sheet mtg-frame flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden max-sm:!rounded-b-none"
      >
        <div className="relative h-20 shrink-0 overflow-hidden sm:h-28 [@media(max-height:480px)]:!h-12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getScryfallCardImageUrl(card.id, 'art_crop') ?? undefined} alt="" className="h-full w-full object-cover object-[center_25%]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0f18] via-black/35 to-transparent" />
          <div className="absolute bottom-2 left-3 right-12">
            <NamePlate>{card.name}</NamePlate>
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Fechar"
            onClick={onClose}
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <p className="px-1 pb-2 text-[13px] text-slate-300">
            {options.length > 1 ? 'Escolha como conjurar esta carta:' : 'Confira antes de conjurar:'}
          </p>
          <ul className={`grid gap-2 ${options.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            {options.map((option) => (
              <li key={option.key}>
                <button
                  type="button"
                  disabled={Boolean(option.reason)}
                  onClick={option.use}
                  className={`loyalty-option flex h-full w-full flex-col justify-between gap-1.5 rounded-xl border border-white/15 p-3 text-left transition active:scale-[0.98] enabled:hover:border-[#f2cf84]/70 ${option.reason ? 'opacity-55' : ''}`}
                >
                  <span className="flex w-full flex-wrap items-center justify-between gap-2 text-[15px] font-bold leading-snug text-white">
                    <span>{option.label}</span>
                    <span className="shrink-0 text-[17px]">{option.cost === '{0}' ? '' : <ManaText text={option.cost} />}</span>
                  </span>
                  {option.note && (
                    <span className="block text-[13px] leading-snug text-slate-200">
                      <ManaText text={option.note} />
                    </span>
                  )}
                  {(option.reason ?? option.warning) && (
                    <span className={`block text-[12.5px] font-semibold ${option.reason ? 'text-rose-200' : 'text-amber-200'}`}>
                      {option.reason ?? option.warning}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
