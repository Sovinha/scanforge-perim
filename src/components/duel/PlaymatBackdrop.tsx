'use client';

import { useState } from 'react';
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

const MOTES: Array<{
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  drift: string;
  hue: string;
}> = [
  { left: '8%', top: '72%', size: 5, delay: '0s', duration: '14s', drift: '18px', hue: 'rgba(120,220,255,0.55)' },
  { left: '18%', top: '38%', size: 4, delay: '2.4s', duration: '17s', drift: '-14px', hue: 'rgba(255,205,120,0.5)' },
  { left: '27%', top: '82%', size: 6, delay: '1.1s', duration: '19s', drift: '22px', hue: 'rgba(140,255,210,0.45)' },
  { left: '38%', top: '22%', size: 4, delay: '3.6s', duration: '16s', drift: '-18px', hue: 'rgba(255,150,150,0.45)' },
  { left: '47%', top: '64%', size: 5, delay: '0.6s', duration: '21s', drift: '16px', hue: 'rgba(180,200,255,0.5)' },
  { left: '56%', top: '30%', size: 4, delay: '4.2s', duration: '15s', drift: '-20px', hue: 'rgba(255,220,150,0.45)' },
  { left: '64%', top: '76%', size: 6, delay: '1.8s', duration: '18s', drift: '20px', hue: 'rgba(120,230,255,0.5)' },
  { left: '73%', top: '44%', size: 4, delay: '2.9s', duration: '20s', drift: '-16px', hue: 'rgba(255,170,120,0.45)' },
  { left: '82%', top: '68%', size: 5, delay: '0.3s', duration: '17s', drift: '14px', hue: 'rgba(160,255,220,0.45)' },
  { left: '90%', top: '28%', size: 4, delay: '3.3s', duration: '16s', drift: '-18px', hue: 'rgba(200,180,255,0.45)' },
  { left: '12%', top: '18%', size: 4, delay: '5.1s', duration: '19s', drift: '12px', hue: 'rgba(255,140,140,0.4)' },
  { left: '68%', top: '12%', size: 5, delay: '4.7s', duration: '22s', drift: '-22px', hue: 'rgba(140,200,255,0.45)' },
];

/**
 * MTG Arena-style interactive playmat backdrop.
 * Pure Tailwind + SVG + CSS animations — no canvas, no JS loops.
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
          className="absolute inset-0 h-full w-full object-cover object-center opacity-60 scale-[1.04] blur-[2px] saturate-[0.85]"
        />
      )}

      {/* Vignette plus a dark fade at the centre line, so cards always read clearly */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to ${seam === 'top' ? 'bottom' : 'top'}, rgba(5,8,14,0.88) 0%, rgba(5,8,14,0.35) 24%, rgba(5,8,14,0.15) 55%, rgba(5,8,14,0.6) 100%), radial-gradient(ellipse 85% 90% at 50% 50%, rgba(5,8,14,0.12) 35%, rgba(5,8,14,0.72) 100%)`,
        }}
      />

      {/* Floating ambient mana motes — pure CSS, hidden under reduced motion */}
      <div className="absolute inset-0 motion-reduce:hidden">
        {MOTES.map((m, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              background: m.hue,
              boxShadow: `0 0 ${m.size * 3}px ${m.hue}`,
              filter: 'blur(0.4px)',
              animation: `playmatMoteFloat ${m.duration} ease-in-out ${m.delay} infinite`,
              // @ts-expect-error custom property consumed by keyframes below
              '--mote-drift': m.drift,
            }}
          />
        ))}
      </div>

      {/* Keyframes injected once per instance (id-scoped to avoid collisions) */}
      <style>{`
        @keyframes playmatMoteFloat {
          0%   { transform: translate3d(0, 0, 0) scale(0.9); opacity: 0; }
          15%  { opacity: 0.85; }
          50%  { transform: translate3d(var(--mote-drift, 16px), -22px, 0) scale(1.1); opacity: 0.9; }
          85%  { opacity: 0.7; }
          100% { transform: translate3d(0, -44px, 0) scale(0.85); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          [aria-hidden="true"] span { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
