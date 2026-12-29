'use client';

import { useState } from 'react';
import type { SeatId } from '@/engine/arenaDuel';
import { getPlaymatArtUrl } from '@/engine/scryfallArt';
import { ManaAmbient } from '@/components/ui/ManaAmbient';
import type { SiteMana } from '@/components/ui/manaTheme';

export type PlaymatTheme =
  | 'DESERT'
  | 'ICE'
  | 'FOREST'
  | 'AURORA'
  | 'RAVNICA'
  | 'CITADEL';

export function getPlaymatThemeForSeat(
  seatId: SeatId,
  storyTheme?: PlaymatTheme
): PlaymatTheme {
  if (storyTheme && seatId === 'AI_1') return storyTheme;
  switch (seatId) {
    case 'AI_1':
      return 'DESERT';
    case 'AI_2':
      return 'ICE';
    case 'ALLY':
    case 'AI_3':
      return 'FOREST';
    default:
      return 'AURORA';
  }
}

const FALLBACK_GRADIENT: Record<PlaymatTheme, string> = {
  DESERT: 'radial-gradient(circle at 50% 55%, #b86c32 0%, #6e3717 60%, #2a1308 100%)',
  ICE: 'radial-gradient(circle at 50% 55%, #4b8fe2 0%, #1d468a 60%, #0b1830 100%)',
  FOREST: 'radial-gradient(circle at 50% 55%, #2e8b64 0%, #164b35 60%, #092017 100%)',
  AURORA: 'radial-gradient(circle at 50% 50%, #2a5d9e 0%, #152b54 58%, #0a1224 100%)',
  RAVNICA: 'radial-gradient(circle at 50% 50%, #5c4938 0%, #2d2529 58%, #121017 100%)',
  CITADEL: 'radial-gradient(circle at 50% 50%, #6d2842 0%, #2e1227 58%, #0e0814 100%)',
};

const THEME_MANA: Record<PlaymatTheme, SiteMana> = {
  DESERT: 'W',
  ICE: 'U',
  FOREST: 'G',
  AURORA: 'U',
  RAVNICA: 'M',
  CITADEL: 'R',
};

/**
 * MTG Arena-style interactive playmat backdrop.
 * Painting plus a few drifting motes in the colour of the place: no canvas, no JS loops.
 * Always pointer-events-none and overflow-hidden so it never blocks
 * card interactions or creates scrollbars on mobile/desktop.
 */
export function PlaymatBackdrop({
  theme,
  seam,
}: {
  theme: PlaymatTheme;
  /** Edge that meets the centre of the table: it fades to dark so both mats blend. */
  seam?: 'top' | 'bottom';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const artUrl = getPlaymatArtUrl(theme);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{ background: FALLBACK_GRADIENT[theme] }}
    >
      {/* Official MTG Landscape Art Backdrop */}
      {!imgFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-50 saturate-[0.85]"
        />
      )}

      {/* Vignette plus a dark fade at the centre line, so cards always read clearly */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to ${seam === 'top' ? 'bottom' : 'top'}, rgba(5,8,14,0.88) 0%, rgba(5,8,14,0.35) 24%, rgba(5,8,14,0.15) 55%, rgba(5,8,14,0.6) 100%), radial-gradient(ellipse 85% 90% at 50% 50%, rgba(5,8,14,0.12) 35%, rgba(5,8,14,0.72) 100%)`,
        }}
      />

      <ManaAmbient mana={THEME_MANA[theme]} count={4} />
    </div>
  );
}
