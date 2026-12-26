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
export function PlaymatBackdrop({ theme }: { theme: PlaymatTheme }) {
  const uid = useId().replace(/:/g, '');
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
          className="absolute inset-0 h-full w-full object-cover object-center opacity-70 scale-[1.03]"
        />
      )}

      {/* Dual ambient color-wash glows: opponent (top, cool/crimson) + player (bottom, warm/cyan-gold) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(220,60,80,0.22) 0%, rgba(120,40,90,0.10) 40%, rgba(0,0,0,0) 75%), radial-gradient(ellipse 70% 45% at 50% 100%, rgba(80,200,255,0.20) 0%, rgba(255,200,110,0.10) 40%, rgba(0,0,0,0) 75%)',
        }}
      />

      {/* Engraved Arena battleground geometry + vignette */}
      <svg
        viewBox="0 0 800 450"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={`vig-${uid}`} cx="50%" cy="50%" r="72%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.10" />
            <stop offset="68%" stopColor="#060910" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#04060a" stopOpacity="0.86" />
          </radialGradient>
          <linearGradient id={`line-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="20%" stopColor="rgba(255,255,255,0.14)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.22)" />
            <stop offset="80%" stopColor="rgba(255,255,255,0.14)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <radialGradient id={`rune-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="70%" stopColor="rgba(255,255,255,0.02)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
        </defs>

        {/* Vignette frame */}
        <rect width="800" height="450" fill={`url(#vig-${uid})`} />

        {/* Central battle line */}
        <line
          x1="40"
          y1="225"
          x2="760"
          y2="225"
          stroke={`url(#line-${uid})`}
          strokeWidth="1.2"
          strokeDasharray="6 8"
        />

        {/* Central rune / sigil ring */}
        <circle cx="400" cy="225" r="118" fill={`url(#rune-${uid})`} />
        <circle
          cx="400"
          cy="225"
          r="118"
          fill="none"
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="1.2"
        />
        <circle
          cx="400"
          cy="225"
          r="96"
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
          strokeDasharray="3 6"
        />
        <circle
          cx="400"
          cy="225"
          r="58"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
        />
        {/* Cardinal ticks on the sigil */}
        <line x1="400" y1="107" x2="400" y2="127" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
        <line x1="400" y1="323" x2="400" y2="343" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
        <line x1="282" y1="225" x2="302" y2="225" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
        <line x1="498" y1="225" x2="518" y2="225" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />

        {/* Side lane guides — Deck / Graveyard / Exile zones */}
        <rect
          x="18"
          y="60"
          width="86"
          height="330"
          rx="10"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <rect
          x="696"
          y="60"
          width="86"
          height="330"
          rx="10"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        {/* Subtle corner brackets */}
        <path d="M 24 24 L 24 44 M 24 24 L 44 24" stroke="rgba(255,255,255,0.10)" strokeWidth="1.2" fill="none" />
        <path d="M 776 24 L 776 44 M 776 24 L 756 24" stroke="rgba(255,255,255,0.10)" strokeWidth="1.2" fill="none" />
        <path d="M 24 426 L 24 406 M 24 426 L 44 426" stroke="rgba(255,255,255,0.10)" strokeWidth="1.2" fill="none" />
        <path d="M 776 426 L 776 406 M 776 426 L 756 426" stroke="rgba(255,255,255,0.10)" strokeWidth="1.2" fill="none" />
      </svg>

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
