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
        </div>
        <div className="min-h-0 overflow-y-auto p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <NamePlate>{card.name}</NamePlate>
          <p className="px-1 py-2 text-[14px] text-slate-200">
            {options.length > 1 ? 'Escolha como usar esta carta.' : 'Confira antes de conjurar.'}
          </p>
          <ul className="space-y-2">
            {options.map((option) => (
              <li key={option.key}>
                <button
                  type="button"
                  disabled={Boolean(option.reason)}
                  onClick={option.use}
                  className={`loyalty-option flex w-full items-center gap-3 rounded-lg p-3 text-left ${option.reason ? 'opacity-60' : ''}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2 text-[15px] font-bold leading-snug text-white">
                      {option.label}
                      <span className="shrink-0 text-[18px]">{option.cost === '{0}' ? '' : <ManaText text={option.cost} />}</span>
                    </span>
                    {option.note && (
                      <span className="mt-1 block text-[14px] leading-snug text-slate-200">
                        <ManaText text={option.note} />
                      </span>
                    )}
                    {(option.reason ?? option.warning) && (
                      <span className={`mt-1 block text-[13px] ${option.reason ? 'text-rose-200' : 'text-amber-200'}`}>
                        {option.reason ?? option.warning}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
