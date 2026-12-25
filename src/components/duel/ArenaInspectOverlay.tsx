'use client';

import { getCardRulesText } from '@/engine/cardRules';
import { resolveCardKeywordEntries } from '@/engine/keywordGlossary';
import type { CardDef } from '@/engine/types';
import { KeywordSvgIcon } from '@/components/duel/ArenaPermanentTile';
import { RealMtgCard } from '@/components/duel/RealMtgCard';

export interface ArenaInspectOverlayProps {
  card: CardDef;
  stats?: { power: number; toughness: number };
  seatName?: string;
  hasShieldCounter?: boolean;
  onCloseMobile?: () => void;
}

/**
 * Authentic MTG Arena Card Inspection Overlay:
 * - Full-size crisp official card on the left
 * - Stacked dark Keyword Glossary Reminder Cards on the right (Alcance, Atropelar, Voar, etc.)
 *   plus clean PT-BR rules summary — never cluttered!
 */
export function ArenaInspectOverlay({
  card,
  stats,
  seatName,
  hasShieldCounter = false,
  onCloseMobile,
}: ArenaInspectOverlayProps) {
  const kwEntries = resolveCardKeywordEntries(card.keywords, {
    hasShieldCounter,
    rulesId: card.rulesId,
  });
  const rulesText = getCardRulesText(card);

  return (
    <>
      {/* Desktop Hover Inspection (Bottom-Left, MTG Arena stacked tooltip cards on right!) */}
      <div className="pointer-events-none fixed bottom-20 left-4 z-50 hidden items-start gap-2.5 sm:flex">
        <div className="w-[245px] shrink-0 overflow-hidden rounded-[13px] border-2 border-black shadow-[0_22px_55px_rgba(0,0,0,0.95)]">
          <RealMtgCard card={card} size="normal" showFullRulesInFallback />
        </div>

        {/* Stacked MTG Arena Dark Keyword & Rules Cards */}
        <div className="flex w-[250px] flex-col gap-1.5">
          {/* Card Context / Effective P/T Header */}
          <div className="rounded-lg border border-white/15 bg-[#0c1018]/95 px-3 py-2 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-display text-xs font-bold text-[#f0cb7f]">
                {card.name}
              </p>
              {stats && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-black text-white">
                  {stats.power}/{stats.toughness}
                </span>
              )}
            </div>
            {seatName && (
              <p className="font-mono text-[10px] text-slate-400">{seatName}</p>
            )}
            <p className="mt-1 font-readable text-[11px] leading-snug text-slate-200">
              {rulesText}
            </p>
          </div>

          {/* Official MTG Arena Keyword Glossary Tooltip Cards */}
          {kwEntries.slice(0, 4).map((kw) => (
            <div
              key={kw.id}
              className="flex items-start gap-2.5 rounded-lg border border-white/15 bg-[#0e121b]/96 px-3 py-2 shadow-xl backdrop-blur-md"
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-white">
                <KeywordSvgIcon id={kw.id} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-white">
                  {kw.labelPt}
                </p>
                <p className="mt-0.5 font-readable text-[11px] italic leading-snug text-slate-300">
                  {kw.descriptionPt}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Tap-to-Inspect Modal */}
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/78 p-4 backdrop-blur-sm sm:hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88dvh] w-full max-w-[300px] flex-col gap-2 overflow-y-auto"
        >
          <div className="mx-auto w-[230px] overflow-hidden rounded-[13px] border-2 border-black shadow-2xl">
            <RealMtgCard card={card} size="normal" showFullRulesInFallback />
          </div>

          <div className="rounded-xl border border-white/15 bg-[#0e121b] p-3 text-xs text-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[#f0cb7f]">
                {card.name}
                {stats ? ` (${stats.power}/${stats.toughness})` : ''}
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-slate-300"
              >
                Fechar
              </button>
            </div>
            <p className="font-readable text-[11px] leading-snug text-slate-300">
              {rulesText}
            </p>
            {kwEntries.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-2">
                {kwEntries.map((kw) => (
                  <div key={kw.id} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/10 text-white">
                      <KeywordSvgIcon id={kw.id} className="h-3 w-3" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-[11px] font-bold text-white">
                        {kw.labelPt}
                      </p>
                      <p className="font-readable text-[10px] italic text-slate-400">
                        {kw.descriptionPt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
