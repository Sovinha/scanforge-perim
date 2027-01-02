'use client';

import { memo, useState } from 'react';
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

const WEATHER_SEEDS = [
  { left: '9%', top: '24%', size: 4, dur: 9, delay: -2, wx: '20px' },
  { left: '22%', top: '58%', size: 5, dur: 11, delay: -6, wx: '-18px' },
  { left: '38%', top: '34%', size: 3.5, dur: 8.5, delay: -1, wx: '26px' },
  { left: '54%', top: '68%', size: 4.5, dur: 10.5, delay: -4, wx: '-22px' },
  { left: '71%', top: '28%', size: 4, dur: 9.5, delay: -7, wx: '16px' },
  { left: '86%', top: '54%', size: 5, dur: 12, delay: -3, wx: '-20px' },
] as const;

function BiomeWeather({ theme }: { theme: PlaymatTheme }) {
  if (theme === 'AURORA') {
    return <div aria-hidden="true" className="playmat-weather-aurora pointer-events-none absolute inset-0" />;
  }
  const cls =
    theme === 'ICE'
      ? 'playmat-weather-snow'
      : theme === 'CITADEL'
        ? 'playmat-weather-ember'
        : theme === 'FOREST'
          ? 'playmat-weather-firefly'
          : 'playmat-weather-sand';
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [contain:layout_style]">
      {WEATHER_SEEDS.map((s, idx) => (
        <span
          key={s.left}
          className={`absolute ${cls}${idx >= 4 ? ' playmat-weather-extra' : ''}`}
          style={
            {
              left: s.left,
              top: theme === 'ICE' ? '-6%' : theme === 'FOREST' ? s.top : '96%',
              width: `${s.size}px`,
              height: `${s.size}px`,
              '--wx': s.wx,
              animationDuration: `${s.dur}s`,
              animationDelay: `${s.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * MTG Arena-style interactive playmat backdrop.
 * Painting plus biome-specific atmospheric weather and drifting motes: no canvas, no JS loops.
 * Always pointer-events-none and overflow-hidden so it never blocks
 * card interactions or creates scrollbars on mobile/desktop.
 */
export const PlaymatBackdrop = memo(function PlaymatBackdrop({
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
      className="pointer-events-none absolute inset-0 overflow-hidden select-none [contain:layout_style_paint]"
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

      <BiomeWeather theme={theme} />
      <ManaAmbient mana={THEME_MANA[theme]} count={3} />
    </div>
  );
});
