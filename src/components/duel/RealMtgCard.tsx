'use client';

import { memo, useEffect, useState } from 'react';
import { getCardRulesText } from '@/engine/cardRules';
import {
  getScryfallCardImageUrl,
  markScryfallImageFailed,
} from '@/engine/scryfallArt';
import type { CardDef } from '@/engine/types';
import {
  getCachedCardArt,
  loadCardArtLazy,
} from '@/components/pixel/cardArtCache';

const FRAME_BG_BY_COLOR: Record<string, string> = {
  W: 'from-[#f4eed8] via-[#e6dcc0] to-[#c9bc99] text-slate-900',
  U: 'from-[#a6cde6] via-[#7eb3d6] to-[#4f87ad] text-slate-950',
  B: 'from-[#7f7487] via-[#5e5366] to-[#3c3342] text-slate-100',
  R: 'from-[#e69a7a] via-[#cf7350] to-[#9c4529] text-slate-950',
  G: 'from-[#94c49b] via-[#6da678] to-[#447850] text-slate-950',
  C: 'from-[#cbd5e1] via-[#94a3b8] to-[#64748b] text-slate-950',
};

export interface RealMtgCardProps {
  card: CardDef;
  size?: 'small' | 'normal';
  className?: string;
  showFullRulesInFallback?: boolean;
  disableHoverZoom?: boolean;
}

/**
 * Renders the authentic original MTG card image from Scryfall (lightweight, lazy-loaded, HTTP cached).
 * Seamlessly falls back to an authentic vertical MTG-proportioned card with HD procedural art
 * for custom Perim/Rift cards or offline mode.
 */
export const RealMtgCard = memo(function RealMtgCard({
  card,
  size = 'normal',
  className = '',
  showFullRulesInFallback = false,
  disableHoverZoom = false,
}: RealMtgCardProps) {
  const scryfallUrl = getScryfallCardImageUrl(card.id, size);
  const [useFallback, setUseFallback] = useState<boolean>(!scryfallUrl);
  const [fallbackArt, setFallbackArt] = useState<string>(
    () => getCachedCardArt(card.id) ?? ''
  );

  useEffect(() => {
    const url = getScryfallCardImageUrl(card.id, size);
    setUseFallback(!url);
  }, [card.id, size]);

  useEffect(() => {
    if (!useFallback) return;
    const cached = getCachedCardArt(card.id);
    if (cached) {
      setFallbackArt(cached);
      return;
    }
    let cancelled = false;
    void loadCardArtLazy(card).then((dataUrl) => {
      if (!cancelled && dataUrl) setFallbackArt(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [card, useFallback]);

  if (!useFallback && scryfallUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={scryfallUrl}
        alt={card.name}
        data-hover-card-id={disableHoverZoom ? undefined : card.id}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => {
          markScryfallImageFailed(card.id);
          setUseFallback(true);
        }}
        className={`aspect-[5/7] w-full rounded-[4.8%] bg-slate-950 object-cover select-none ${className}`}
      />
    );
  }

  // Faithful vertical MTG-proportioned fallback for custom Perim/Rift cards
  const frameClass =
    FRAME_BG_BY_COLOR[card.colors[0] ?? 'C'] ?? FRAME_BG_BY_COLOR.C;

  return (
    <div
      data-hover-card-id={disableHoverZoom ? undefined : card.id}
      className={`aspect-[5/7] w-full overflow-hidden rounded-[4.8%] border-[3px] border-[#111214] bg-gradient-to-b p-[5%] flex flex-col justify-between select-none ${frameClass} ${className}`}
    >
      {/* Card Name + Mana Bar */}
      <div className="flex items-center justify-between gap-1 rounded-[3px] border border-black/35 bg-white/75 px-1.5 py-0.5 text-slate-950">
        <span className="truncate font-display text-[9px] font-extrabold leading-none">
          {card.name}
        </span>
        {card.manaCost && (
          <span className="shrink-0 font-display text-[8px] font-bold leading-none text-slate-800">
            {card.manaCost.replace(/[{}]/g, '')}
          </span>
        )}
      </div>

      {/* Artwork Window */}
      <div className="my-[3%] flex-1 overflow-hidden border border-black/50 bg-slate-950">
        {fallbackArt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fallbackArt}
            alt={card.name}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-slate-900" />
        )}
      </div>

      {/* Type Line */}
      <div className="rounded-[2px] border border-black/35 bg-white/75 px-1.5 py-0.5 text-[7px] font-bold uppercase text-slate-900 truncate">
        {card.type} · {card.tierCap}
      </div>

      {/* Rules Text Box */}
      <div className="mt-[3%] min-h-[26%] rounded-[2px] border border-black/35 bg-white/85 p-1 text-slate-900 relative overflow-hidden">
        {showFullRulesInFallback ? (
          <p className="font-readable text-[10px] leading-snug">
            {getCardRulesText(card)}
          </p>
        ) : card.keywords.length > 0 ? (
          <div className="flex flex-wrap gap-0.5 pr-6">
            {card.keywords.slice(0, 3).map((kw) => (
              <span
                key={kw}
                className="rounded bg-slate-900/15 px-1 py-0.5 font-display text-[6.5px] font-bold uppercase text-slate-900"
              >
                {kw}
              </span>
            ))}
          </div>
        ) : (
          <p className="font-readable line-clamp-2 pr-5 text-[6.5px] leading-tight">
            {getCardRulesText(card)}
          </p>
        )}

        {typeof card.power === 'number' && typeof card.toughness === 'number' && (
          <span className="absolute bottom-0.5 right-0.5 rounded border border-black/60 bg-amber-100 px-1 py-0.5 font-mono text-[8.5px] font-black leading-none text-slate-950 shadow-sm">
            {card.power}/{card.toughness}
          </span>
        )}
      </div>
    </div>
  );
});
