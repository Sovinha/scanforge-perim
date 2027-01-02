'use client';

import { useEffect, useRef, useState } from 'react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  getCardRulesText,
  localizeRulesTextForDisplay,
} from '@/engine/cardRules';
import { getRulesLinesPt, isRulesTextAuto } from '@/engine/rulesTextPt';
import { getDynamicCardOracleText } from '@/engine/dynamicCards';
import { resolveCardKeywordEntries } from '@/engine/keywordGlossary';
import type { CardDef } from '@/engine/types';
import { UnplayedNotice } from './UnplayedNotice';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { ManaText } from '@/components/duel/ManaText';

const HOVER_DELAY_MS = 2000;

const TYPE_LABEL_PT: Record<CardDef['type'], string> = {
  CREATURE: 'Criatura',
  INSTANT: 'Mágica Instantânea',
  SORCERY: 'Feitiço',
  LAND: 'Terreno',
  ARTIFACT: 'Artefato',
  ENCHANTMENT: 'Encantamento',
};

const RARITY_LABEL_PT: Record<CardDef['tierCap'], string> = {
  COMMON: 'Comum',
  UNCOMMON: 'Incomum',
  RARE: 'Rara',
  MYTHIC: 'Mítica',
  RELIC: 'Relíquia',
};

/**
 * Global 2-second Hover Card Inspector for ALL decks, Draft, Deckbuilder, Collection & Sideboard.
 * Any element with `data-hover-card-id="<cardId>"` (including every `RealMtgCard` and deck list row)
 * triggers a full-resolution card + rules zoom after 2 seconds of hovering.
 * Automatically skips inside `[data-duel-board]` (which uses its own instant combat inspector).
 */
export function GlobalCardHoverZoom() {
  const [inspectedCard, setInspectedCard] = useState<CardDef | null>(null);
  const timerRef = useRef<number | null>(null);
  const activeElRef = useRef<Element | null>(null);

  useEffect(() => {
    // Touch-only devices don't hover: avoid attaching global capture listeners on mobile.
    if (!window.matchMedia('(hover: hover)').matches) return;

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as Element | null;
      if (!target) return;
      if (
        target.closest('[data-duel-board="true"]') &&
        !target.closest('[data-allow-hover-zoom="true"]')
      ) {
        return;
      }
      if (target.closest('[data-card-hover-modal="true"]')) return;
      // Deck editors have their own, faster reader.
      if (target.closest('[data-card-peek="true"]')) return;

      const cardEl = target.closest('[data-hover-card-id]');
      if (!cardEl) {
        clearTimer();
        activeElRef.current = null;
        return;
      }

      if (cardEl === activeElRef.current) return;

      clearTimer();
      activeElRef.current = cardEl;
      const cardId = cardEl.getAttribute('data-hover-card-id');
      if (!cardId) return;

      timerRef.current = window.setTimeout(() => {
        const found = CARDS_BY_ID.get(cardId);
        if (found) {
          setInspectedCard(found);
        }
      }, HOVER_DELAY_MS);
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (!activeElRef.current) return;
      const related = e.relatedTarget as Element | null;
      if (related && activeElRef.current.contains(related)) return;
      if (related && related.closest('[data-card-hover-modal="true"]')) return;

      clearTimer();
      activeElRef.current = null;
      setInspectedCard(null);
    };

    const handleDismiss = () => {
      clearTimer();
      activeElRef.current = null;
      setInspectedCard(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismiss();
    };

    document.addEventListener('pointerover', handlePointerOver, { capture: true, passive: true });
    document.addEventListener('pointerout', handlePointerOut, { capture: true, passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleDismiss, { capture: true, passive: true });
    window.addEventListener('mousedown', handleDismiss, { passive: true });

    return () => {
      clearTimer();
      document.removeEventListener('pointerover', handlePointerOver, true);
      document.removeEventListener('pointerout', handlePointerOut, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('mousedown', handleDismiss);
    };
  }, []);

  if (!inspectedCard) return null;

  const oracle =
    getRulesLinesPt(inspectedCard.id)?.join('\n') ??
    getDynamicCardOracleText(inspectedCard.id) ??
    localizeRulesTextForDisplay(getCardRulesText(inspectedCard));
  const kwEntries = resolveCardKeywordEntries(inspectedCard.keywords, {
    rulesId: inspectedCard.rulesId,
  });

  return (
    <div
      data-card-hover-modal="true"
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] animate-in fade-in duration-150"
    >
      <div className="flex max-w-[660px] flex-col items-center gap-4 rounded-2xl border border-[#d6a954]/70 bg-[#0b101b]/96 p-4 shadow-[0_28px_80px_rgba(0,0,0,0.92)] sm:flex-row sm:items-start">
        {/* Large Crisp Card View */}
        <div className="w-[240px] shrink-0 overflow-hidden rounded-xl shadow-[0_18px_40px_rgba(0,0,0,0.85)] sm:w-[270px]">
          <RealMtgCard card={inspectedCard} size="normal" disableHoverZoom />
        </div>

        {/* Detailed Card Info Panel */}
        <div className="flex min-w-0 max-w-[330px] flex-col gap-2.5 text-left">
          <div className="border-b border-white/10 pb-2">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-extrabold leading-tight text-[#f6e4ba]">
                {inspectedCard.name}
              </h3>
              {inspectedCard.manaCost && (
                <div className="shrink-0 pt-0.5">
                  <ManaText text={inspectedCard.manaCost} />
                </div>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-slate-300">
              <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-slate-200">
                {TYPE_LABEL_PT[inspectedCard.type]}
              </span>
              {inspectedCard.type === 'CREATURE' &&
                inspectedCard.power !== undefined &&
                inspectedCard.toughness !== undefined && (
                  <span className="rounded border border-amber-400/45 bg-amber-950/45 px-1.5 py-0.5 font-bold text-amber-200">
                    {inspectedCard.power}/{inspectedCard.toughness}
                  </span>
                )}
              <span className="rounded border border-white/10 bg-black/45 px-1.5 py-0.5 text-slate-400">
                CMC {inspectedCard.cmc}
              </span>
              <span className="rounded border border-white/10 bg-black/45 px-1.5 py-0.5 text-slate-400">
                {RARITY_LABEL_PT[inspectedCard.tierCap]}
              </span>
            </div>
          </div>

          {/* Oracle / Rules Text */}
          <div className="rounded-lg border border-white/10 bg-black/50 p-2.5">
            <p className="mb-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#d6a954]">
              Texto &amp; Efeito
            </p>
            <p className="whitespace-pre-line font-readable text-xs leading-relaxed text-slate-200">
              <ManaText text={oracle || 'Carta sem habilidades adicionais.'} />
            </p>
            {isRulesTextAuto(inspectedCard.id) && (
              <p className="mt-2 text-[11px] leading-snug text-slate-400">Esta carta não saiu com este texto em português: tradução do site. Na dúvida, vale o texto em inglês da carta.</p>
            )}
          </div>

          <UnplayedNotice card={inspectedCard} />

          {/* Keyword Glossary */}
          {kwEntries.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-sky-300">
                Habilidades
              </p>
              <div className="space-y-1">
                {kwEntries.slice(0, 4).map((kw) => (
                  <div
                    key={kw.id}
                    className="rounded border border-sky-400/20 bg-sky-950/30 px-2 py-1 text-[11px] leading-snug text-slate-200"
                  >
                    <strong className="text-sky-200">{kw.labelPt}:</strong>{' '}
                    <span className="text-slate-300">{kw.descriptionPt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="font-mono text-[10px] text-slate-400">
            Mova o mouse para fora ou pressione ESC para fechar
          </p>
        </div>
      </div>
    </div>
  );
}
