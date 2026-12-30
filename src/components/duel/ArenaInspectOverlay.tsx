'use client';

import { useEffect, useRef } from 'react';
import { UnplayedNotice } from '@/components/ui/UnplayedNotice';
import { getRulesLines } from '@/engine/abilityText';
import { resolveCardKeywordEntries } from '@/engine/keywordGlossary';
import type { TokenChoices } from '@/engine/tokenCatalog';
import type { CardDef } from '@/engine/types';
import { KeywordSvgIcon } from '@/components/duel/ArenaPermanentTile';
import { ManaText } from '@/components/duel/ManaText';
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
  tokenArts?: TokenChoices;
  equippedInfo?: string | null;
  onCloseMobile?: () => void;
  /** Touch screens get a sheet; the pointer version floats beside the table. */
  touch?: boolean;
  /** The card itself is already large on screen: only its text shows, on this side. */
  textSide?: 'left' | 'right';
  /** Text under the card instead of beside it, for tables with rows across the middle. */
  narrow?: boolean;
  /** What this card can do from the hand. */
  action?: { label: string; reason?: string; play: () => void };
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
  tokenArts,
  equippedInfo = null,
  onCloseMobile,
  touch = false,
  textSide,
  narrow = false,
  action,
}: ArenaInspectOverlayProps) {
  const close = useRef(onCloseMobile);
  close.current = onCloseMobile;
  useEffect(() => {
    if (!touch) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [touch]);
  const kwEntries = resolveCardKeywordEntries(card.keywords, {
    hasShieldCounter,
    rulesId: card.rulesId,
  });
  const rulesLines = getRulesLines(card);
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
      {!touch && (
      <div className={`pointer-events-none fixed top-[44%] z-50 flex -translate-y-1/2 items-start gap-3 ${narrow ? 'flex-col' : ''} ${textSide === 'right' ? 'right-4' : 'left-4'}`}>
        {/* Card Frame */}
        <div className={`relative w-[245px] shrink-0 ${textSide ? 'hidden' : ''}`}>
          <div className="absolute -inset-[3px] rounded-[15px] bg-gradient-to-b from-[#e8c37a]/60 via-[#8a6a2f]/30 to-[#1a1408]/70 opacity-80 blur-[1px]" />
          <div className="relative overflow-hidden rounded-[13px] border-2 border-black shadow-[0_22px_55px_rgba(0,0,0,0.95),0_0_0_1px_rgba(232,195,122,0.25)]">
            <RealMtgCard card={card} size="normal" showFullRulesInFallback disableHoverZoom tokenArts={tokenArts} />
          </div>
        </div>

        {/* Stacked MTG Arena Dark Keyword & Rules Cards */}
        <div className="flex w-[258px] flex-col gap-2">
          {/* Card Context / Effective P/T Header */}
          <div className="relative overflow-hidden rounded-xl border border-white/12 bg-panel/95 shadow-[0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-md">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e8c37a]/70 to-transparent" />
            <div className="px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-[13px] font-bold leading-tight text-[#f0cb7f]">
                    {card.name}
                  </p>
                  {seatName && (
                    <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {seatName}
                    </p>
                  )}
                </div>
                {stats && (
                  <span className="shrink-0 rounded-md border border-white/20 bg-gradient-to-b from-white/15 to-white/5 px-2 py-0.5 font-mono text-[12px] font-black text-white shadow-inner">
                    {stats.power}/{stats.toughness}
                  </span>
                )}
              </div>

              {activeCounterPills.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {activeCounterPills.map((p, idx) => (
                    <span
                      key={idx}
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none ${p.cls}`}
                    >
                      {p.label}
                    </span>
                  ))}
                </div>
              )}

              <div className="my-2 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

              <div className="space-y-1.5 font-readable text-[12.5px] leading-snug text-slate-200">
                {rulesLines.map((line, i) =>
                  line.cost ? (
                    <p key={i} className="rounded-md border border-[#f2cf84]/30 bg-[#f2cf84]/[0.07] px-2 py-1.5">
                      <strong className="font-bold text-[#fbe7b0]">
                        <ManaText text={line.cost} />:
                      </strong>{' '}
                      <ManaText text={line.text} />
                    </p>
                  ) : (
                    <p key={i}>
                      <ManaText text={line.text} />
                    </p>
                  )
                )}
              </div>
              <UnplayedNotice card={card} className="mt-2" />
            </div>
          </div>

          {/* Official MTG Arena Keyword Glossary Tooltip Cards */}
          {kwEntries.slice(0, 4).map((kw) => (
            <div
              key={kw.id}
              className="relative flex items-start gap-2.5 overflow-hidden rounded-xl border border-white/12 bg-panel/95 px-3 py-2 shadow-[0_14px_32px_rgba(0,0,0,0.8)] backdrop-blur-md"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-gradient-to-b from-white/15 to-white/[0.04] text-white shadow-inner">
                <KeywordSvgIcon id={kw.id} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[12px] font-bold leading-tight text-white">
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

      )}

      {/* Mobile Tap-to-Inspect Bottom Sheet */}
      {touch && (
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 z-[70] flex flex-col items-center justify-end bg-black/70 lg:justify-center"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="arena-safe-bottom relative flex max-h-[86dvh] w-full max-w-2xl flex-col short:max-h-[96dvh] overflow-hidden rounded-t-2xl border-t lg:max-w-3xl lg:rounded-2xl lg:border border-[#e8c37a]/60 bg-panel/98 shadow-[0_-24px_60px_rgba(0,0,0,0.9)] backdrop-blur-md"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e8c37a]/80 to-transparent" />

          {/* Drag handle */}
          <div className="flex shrink-0 justify-center pt-2.5">
            <div className="h-1 w-10 rounded-full bg-white/25" />
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3 short:flex short:items-start short:gap-4 lg:flex lg:items-start lg:gap-5">
            <div className="mx-auto w-[min(210px,30dvh)] shrink-0 short:mx-0 short:w-[150px] lg:mx-0 lg:w-[290px]">
              <div className="relative">
                <div className="absolute -inset-[3px] rounded-[15px] bg-gradient-to-b from-[#e8c37a]/60 via-[#8a6a2f]/30 to-[#1a1408]/70 opacity-80 blur-[1px]" />
                <div className="relative overflow-hidden rounded-[13px] border-2 border-black shadow-[0_18px_40px_rgba(0,0,0,0.9)]">
                  <RealMtgCard card={card} size="normal" showFullRulesInFallback disableHoverZoom tokenArts={tokenArts} />
                </div>
              </div>
            </div>

            <div className="mt-4 min-w-0 flex-1 space-y-3 rounded-xl short:mt-0 lg:mt-0 border border-white/12 bg-panel/95 p-3 shadow-[0_12px_30px_rgba(0,0,0,0.7)]">
              {/* Header row */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-[13px] font-bold leading-tight text-[#f0cb7f]">
                    {card.name}
                  </p>
                  {seatName && (
                    <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {seatName}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {stats && (
                    <span className="rounded-md border border-white/20 bg-gradient-to-b from-white/15 to-white/5 px-2 py-0.5 font-mono text-[12px] font-black text-white shadow-inner">
                      {stats.power}/{stats.toughness}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onCloseMobile}
                    className="min-h-[40px] rounded-lg border border-white/20 bg-white/10 px-3.5 font-display text-xs font-bold text-white active:bg-white/20"
                  >
                    Fechar
                  </button>
                </div>
              </div>

              {activeCounterPills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeCounterPills.map((p, idx) => (
                    <span
                      key={idx}
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none ${p.cls}`}
                    >
                      {p.label}
                    </span>
                  ))}
                </div>
              )}

              <div className="h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

              <div className="space-y-1.5 font-readable text-[13px] leading-snug text-slate-200">
                {rulesLines.map((line, i) =>
                  line.cost ? (
                    <p key={i} className="rounded-md border border-[#f2cf84]/30 bg-[#f2cf84]/[0.07] px-2 py-1.5">
                      <strong className="font-bold text-[#fbe7b0]">
                        <ManaText text={line.cost} />:
                      </strong>{' '}
                      <ManaText text={line.text} />
                    </p>
                  ) : (
                    <p key={i}>
                      <ManaText text={line.text} />
                    </p>
                  )
                )}
              </div>
              <UnplayedNotice card={card} className="mt-2" />

              {kwEntries.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-2.5">
                  {kwEntries.map((kw) => (
                    <div key={kw.id} className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-gradient-to-b from-white/15 to-white/[0.04] text-white shadow-inner">
                        <KeywordSvgIcon id={kw.id} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-[11.5px] font-bold leading-tight text-white">
                          {kw.labelPt}
                        </p>
                        <p className="mt-0.5 font-readable text-[10.5px] italic leading-snug text-slate-400">
                          {kw.descriptionPt}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          {action && (
            <div className="shrink-0 border-t border-white/12 bg-panel px-4 py-3 short:py-2">
              {action.reason && <p className="mb-2 text-center text-sm text-rose-200">{action.reason}</p>}
              <button
                type="button"
                disabled={Boolean(action.reason)}
                onClick={() => {
                  onCloseMobile?.();
                  action.play();
                }}
                className="h-12 w-full rounded-xl bg-[#f2cf84] font-display text-base font-bold text-[#140e04] active:bg-[#ffe2a4] disabled:bg-white/10 disabled:text-slate-400 short:h-10"
              >
                {action.label}
              </button>
            </div>
          )}
        </div>
      </div>
      )}
    </>
  );
}
