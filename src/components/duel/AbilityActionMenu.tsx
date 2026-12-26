'use client';

import { useEffect, useState } from 'react';
import { Crosshair, Sparkles, X, Zap } from 'lucide-react';
import type { ParsedActivatedAbility } from '@/engine/activatedAbilities';
import type { CardDef } from '@/engine/types';

export interface AbilityActionMenuProps {
  card: CardDef;
  abilities: ParsedActivatedAbility[];
  isAffordable: (ability: ParsedActivatedAbility) => boolean;
  anchor: { x: number; y: number };
  onSelect: (ability: ParsedActivatedAbility) => void;
  onClose: () => void;
}

const PANEL_WIDTH = 320;

/**
 * Quick ability picker anchored to the clicked permanent.
 * Shows every activated ability parsed from the card (Oracle text), with
 * cost, effect and a clear availability state so complex cards are intuitive.
 */
export function AbilityActionMenu({
  card,
  abilities,
  isAffordable,
  anchor,
  onSelect,
  onClose,
}: AbilityActionMenuProps) {
  const [pos, setPos] = useState({ left: anchor.x, top: anchor.y });

  useEffect(() => {
    const estimatedHeight = 86 + Math.max(1, abilities.length) * 78;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const left = Math.min(
      Math.max(12, anchor.x - PANEL_WIDTH / 2),
      Math.max(12, vw - PANEL_WIDTH - 12)
    );
    const top =
      anchor.y > vh / 2
        ? Math.max(12, anchor.y - estimatedHeight - 72)
        : Math.min(vh - estimatedHeight - 12, anchor.y + 72);
    setPos({ left, top: Math.max(12, top) });
  }, [anchor, abilities.length]);

  return (
    <div
      className="fixed inset-0 z-[74]"
      onClick={onClose}
      role="presentation"
    >
      <div
        style={{ left: pos.left, top: pos.top, width: PANEL_WIDTH }}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-[75] max-w-[94vw] overflow-hidden rounded-2xl border border-[#d6a954]/65 bg-[#0b101c]/97 shadow-[0_22px_60px_rgba(0,0,0,0.92)] backdrop-blur-md modal-pop"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-[#1a1408] to-[#0b101c] px-3 py-2">
          <div className="min-w-0">
            <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-[#f0cb7f]">
              Habilidades Ativáveis
            </p>
            <h3 className="truncate font-display text-sm font-extrabold text-white">
              {card.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar habilidades"
            className="shrink-0 rounded-md border border-white/15 bg-white/5 p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[52vh] space-y-1.5 overflow-y-auto p-2">
          {abilities.length === 0 ? (
            <p className="px-2 py-3 text-center font-readable text-[11px] text-slate-400">
              Esta carta não possui habilidades ativadas neste momento.
            </p>
          ) : (
            abilities.map((ab) => {
              const ready = isAffordable(ab);
              const needsTarget = ab.targetMode !== 'NONE';
              return (
                <button
                  key={ab.id}
                  type="button"
                  disabled={!ready}
                  onClick={() => onSelect(ab)}
                  className={`group flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition active:scale-[0.99] ${
                    ready
                      ? 'border-[#d6a954]/45 bg-[#141a26] hover:border-[#f0cb7f] hover:bg-[#1c2333] hover:shadow-[0_0_18px_rgba(214,169,84,0.25)]'
                      : 'cursor-not-allowed border-white/8 bg-[#0d1119] opacity-55'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      ready
                        ? 'border-amber-300/70 bg-gradient-to-b from-amber-500/30 to-amber-900/30 text-[#fbe7b0]'
                        : 'border-white/15 bg-white/5 text-slate-500'
                    }`}
                  >
                    {needsTarget ? (
                      <Crosshair className="h-4 w-4" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#f0cb7f]">
                        {ab.costText || 'Grátis'}
                      </span>
                      <span className="font-display text-[11.5px] font-bold text-white">
                        {ab.shortLabel.replace(/^.*?:\s*/, '')}
                      </span>
                      {needsTarget && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-sky-200">
                          escolher alvo
                        </span>
                      )}
                      {!ready && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-rose-200">
                          sem recursos
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block font-readable text-[11px] leading-snug text-slate-300">
                      {ab.effectText}
                    </span>
                  </span>
                  {ready && (
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f0cb7f] opacity-0 transition-opacity group-hover:opacity-100" />
                  )}
                </button>
              );
            })
          )}
        </div>
        <div className="border-t border-white/10 px-3 py-1.5 text-center font-mono text-[9px] uppercase tracking-wider text-slate-500">
          Toque em uma habilidade para ativar
        </div>
      </div>
    </div>
  );
}
