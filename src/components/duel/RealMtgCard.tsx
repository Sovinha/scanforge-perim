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

const FRAME_ACCENT_BY_COLOR: Record<string, string> = {
  W: 'from-amber-200/70 via-amber-100/30 to-transparent',
  U: 'from-sky-300/70 via-sky-200/30 to-transparent',
  B: 'from-violet-300/60 via-violet-200/20 to-transparent',
  R: 'from-orange-300/70 via-orange-200/30 to-transparent',
  G: 'from-emerald-300/70 via-emerald-200/30 to-transparent',
  C: 'from-slate-300/70 via-slate-200/30 to-transparent',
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
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [fallbackArt, setFallbackArt] = useState<string>(
    () => getCachedCardArt(card.id) ?? ''
  );

  useEffect(() => {
    const url = getScryfallCardImageUrl(card.id, size);
    setUseFallback(!url);
    setImageLoaded(false);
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

  const hoverAttr = disableHoverZoom ? undefined : card.id;

  if (!useFallback && scryfallUrl) {
    return (
      <div
        data-hover-card-id={hoverAttr}
        className={`group relative aspect-[5/7] w-full select-none touch-manipulation ${className}`}
      >
        {/* Deep contact shadow + subtle outer rim */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-[1px] rounded-[5.2%] bg-gradient-to-b from-white/25 via-white/5 to-black/40 opacity-90"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[4.8%] shadow-[0_10px_28px_-8px_rgba(0,0,0,0.85),0_2px_6px_-1px_rgba(0,0,0,0.6)]"
        />

        {/* Sleek obsidian fallback frame while loading */}
        <div
          aria-hidden
          className={`absolute inset-0 overflow-hidden rounded-[4.8%] bg-gradient-to-b from-[#1a1c22] via-[#0d0f13] to-[#05060a] transition-opacity duration-300 ease-out ${
            imageLoaded ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="absolute inset-[6%] rounded-[3.5%] border border-white/10 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent" />
          <div className="absolute inset-[14%] rounded-[2.5%] border border-white/[0.06] bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.08),transparent_60%)]" />
          <div className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.06)_45%,transparent_60%)]" />
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={scryfallUrl}
          alt={card.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            markScryfallImageFailed(card.id);
            setUseFallback(true);
          }}
          className={`relative aspect-[5/7] w-full rounded-[4.8%] object-cover transition-[opacity,transform] duration-300 ease-out will-change-transform ${
            imageLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.985]'
          }`}
        />

        {/* Inner highlight border + specular sheen */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[4.8%] ring-1 ring-inset ring-white/15"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[4.8%] bg-[linear-gradient(135deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.02)_28%,transparent_55%)] opacity-70 mix-blend-overlay"
        />
      </div>
    );
  }

  // Faithful vertical MTG-proportioned fallback for custom Perim/Rift cards
  const colorKey = card.colors[0] ?? 'C';
  const frameClass = FRAME_BG_BY_COLOR[colorKey] ?? FRAME_BG_BY_COLOR.C;
  const accentClass =
    FRAME_ACCENT_BY_COLOR[colorKey] ?? FRAME_ACCENT_BY_COLOR.C;

  return (
    <div
      data-hover-card-id={hoverAttr}
      className={`group relative aspect-[5/7] w-full select-none touch-manipulation ${className}`}
    >
      {/* Deep contact shadow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[4.8%] shadow-[0_10px_28px_-8px_rgba(0,0,0,0.85),0_2px_6px_-1px_rgba(0,0,0,0.6)]"
      />

      <div
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[4.8%] border-[3px] border-[#111214] bg-gradient-to-b p-[5%] ${frameClass}`}
      >
        {/* Subtle inner highlight */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[4.8%] ring-1 ring-inset ring-white/20"
        />
        {/* Specular sheen */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-[4.8%] bg-gradient-to-br ${accentClass} opacity-40 mix-blend-overlay`}
        />

        {/* Card Name + Mana Bar */}
        <div className="relative flex items-center justify-between gap-1 rounded-[3px] border border-black/35 bg-white/80 px-1.5 py-0.5 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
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
        <div className="relative my-[3%] flex-1 overflow-hidden rounded-[2px] border border-black/50 bg-slate-950 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]">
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
            <div className="h-full w-full bg-gradient-to-br from-slate-800 via-slate-900 to-black" />
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.14)_0%,transparent_40%)]"
          />
        </div>

        {/* Type Line */}
        <div className="relative truncate rounded-[2px] border border-black/35 bg-white/80 px-1.5 py-0.5 text-[7px] font-bold uppercase text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
          {card.type} · {card.tierCap}
        </div>

        {/* Rules Text Box */}
        <div className="relative mt-[3%] min-h-[26%] overflow-hidden rounded-[2px] border border-black/35 bg-white/90 p-1 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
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

          {typeof card.power === 'number' &&
            typeof card.toughness === 'number' && (
              <span className="absolute bottom-0.5 right-0.5 rounded border border-black/60 bg-amber-100 px-1 py-0.5 font-mono text-[8.5px] font-black leading-none text-slate-950 shadow-sm">
                {card.power}/{card.toughness}
              </span>
            )}
        </div>
      </div>
    </div>
  );
});
