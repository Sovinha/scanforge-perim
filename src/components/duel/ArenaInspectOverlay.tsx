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
  counters?: {
    plusOne: number;
    minusOne: number;
    shield: number;
    loyalty: number;
    charge: number;
  };
  isToken?: boolean;
  equippedInfo?: string | null;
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
  counters,
  isToken = false,
  equippedInfo = null,
  onCloseMobile,
}: ArenaInspectOverlayProps) {
  const kwEntries = resolveCardKeywordEntries(card.keywords, {
    hasShieldCounter,
    rulesId: card.rulesId,
  });
  const rulesText = getCardRulesText(card);
  const activeCounterPills: Array<{ label: string; cls: string }> = [];
  if (isToken) {
    activeCounterPills.push({
      label: 'FICHA (TOKEN)',
      cls: 'border-amber-300/60 bg-amber-950/60 text-amber-200',
    });
  }
  if (counters?.plusOne) {
    activeCounterPills.push({
      label: `+${counters.plusOne}/+${counters.plusOne} Marcador`,
      cls: 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200',
    });
  }
  if (counters?.minusOne) {
    activeCounterPills.push({
      label: `-${counters.minusOne}/-${counters.minusOne} Marcador`,
      cls: 'border-purple-400/60 bg-purple-950/60 text-purple-200',
    });
  }
  if (counters?.shield) {
    activeCounterPills.push({
      label: `🛡️ Escudo ×${counters.shield}`,
      cls: 'border-amber-300/60 bg-amber-500/20 text-amber-100',
    });
  }
  if (counters?.loyalty) {
    activeCounterPills.push({
      label: `◈ Lealdade ${counters.loyalty}`,
      cls: 'border-rose-400/60 bg-rose-950/60 text-rose-200',
    });
  }
  if (counters?.charge) {
    activeCounterPills.push({
      label: `⚡ Carga ×${counters.charge}`,
      cls: 'border-sky-400/60 bg-sky-950/60 text-sky-200',
    });
  }
  if (equippedInfo) {
    activeCounterPills.push({
      label: `⚔️ ${equippedInfo}`,
      cls: 'border-sky-300/60 bg-sky-950/65 text-sky-200',
    });
  }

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
            {activeCounterPills.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {activeCounterPills.map((p, idx) => (
                  <span
                    key={idx}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${p.cls}`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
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

      {/* Mobile Tap-to-Inspect Bottom Sheet */}
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 z-50 flex flex-col items-center justify-end bg-black/75 backdrop-blur-sm sm:hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[78dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-2xl border-t-2 border-[#d6a954]/60 bg-[#0c1019] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-20px_50px_rgba(0,0,0,0.85)]"
        >
          <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
          <div className="mx-auto w-[210px] overflow-hidden rounded-[13px] border-2 border-black shadow-2xl">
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
                className="min-h-[34px] rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-display text-xs font-bold text-white"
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
