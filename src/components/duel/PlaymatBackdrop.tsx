'use client';

import { useId, useState } from 'react';
import type { SeatId } from '@/engine/arenaDuel';
import { getPlaymatArtUrl } from '@/engine/scryfallArt';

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

/**
 * High-impact EDHPlay-style playmat backdrop:
 * Uses official Scryfall MTG landscape art_crop with a unique-ID SVG/CSS fallback
 * so gradients NEVER collide or render black across responsive layouts.
 */
export function PlaymatBackdrop({ theme }: { theme: PlaymatTheme }) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const artUrl = getPlaymatArtUrl(theme);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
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
          className="h-full w-full object-cover object-center opacity-70 scale-[1.03]"
        />
      )}

      {/* Subtle SVG Playmat Arena Ring with unique per-instance IDs */}
      <svg
        viewBox="0 0 800 450"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={`vig-${uid}`} cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.16" />
            <stop offset="72%" stopColor="#060910" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#04060a" stopOpacity="0.82" />
          </radialGradient>
        </defs>
        <rect width="800" height="450" fill={`url(#vig-${uid})`} />
        <ellipse
          cx="400"
          cy="225"
          rx="250"
          ry="120"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}
