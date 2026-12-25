import type { ReactNode } from 'react';
import type {
  BiomeType,
  GearSlot,
  ManaColor,
  ScanQuality,
} from '@/engine/types';

export type PixelBadgeKind =
  | 'mana'
  | 'mugic'
  | 'location'
  | 'scanQuality'
  | 'gear'
  | 'stars';

export interface PixelArtBadgeProps {
  kind: PixelBadgeKind;
  value?: ManaColor | BiomeType | ScanQuality | GearSlot | string | number;
  label?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

interface BadgeSpec {
  defaultLabel: string;
  pillClass: string;
  icon: ReactNode;
}

function getManaSpec(color: string): BadgeSpec {
  switch (color.toUpperCase()) {
    case 'W':
      return {
        defaultLabel: 'Branco',
        pillClass:
          'border-amber-200/70 bg-gradient-to-b from-amber-900/90 to-amber-950/95 text-amber-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#451a03" stroke="#fde68a" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="4.2" fill="#fef3c7" />
            <path
              d="M12 4v2.3M12 17.7V20M4 12h2.3M17.7 12H20M6.3 6.3l1.7 1.7M16 16l1.7 1.7M17.7 6.3L16 8M8 16l-1.7 1.7"
              stroke="#fde047"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </>
        ),
      };
    case 'U':
      return {
        defaultLabel: 'Azul',
        pillClass:
          'border-sky-300/70 bg-gradient-to-b from-sky-900/90 to-sky-950/95 text-sky-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#082f49" stroke="#7dd3fc" strokeWidth="1.2" />
            <path
              d="M12 5C9.2 9 7.2 11.6 7.2 14.3a4.8 4.8 0 0 0 9.6 0C16.8 11.6 14.8 9 12 5Z"
              fill="#38bdf8"
            />
            <path
              d="M9.8 14.4a2.2 2.2 0 0 0 2.2 2.2"
              stroke="#e0f2fe"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </>
        ),
      };
    case 'B':
      return {
        defaultLabel: 'Preto',
        pillClass:
          'border-purple-400/70 bg-gradient-to-b from-purple-900/90 to-purple-950/95 text-purple-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#1e1033" stroke="#d8b4fe" strokeWidth="1.2" />
            <path
              d="M12 5.2c-3.5 0-6 2.4-6 5.5 0 1.9 1 3.4 2.4 4.3v2.3a1.2 1.2 0 0 0 1.2 1.2h4.8a1.2 1.2 0 0 0 1.2-1.2V15c1.4-.9 2.4-2.4 2.4-4.3 0-3.1-2.5-5.5-6-5.5Z"
              fill="#e9d5ff"
            />
            <circle cx="9.8" cy="11.2" r="1.4" fill="#1e1033" />
            <circle cx="14.2" cy="11.2" r="1.4" fill="#1e1033" />
          </>
        ),
      };
    case 'R':
      return {
        defaultLabel: 'Vermelho',
        pillClass:
          'border-rose-400/70 bg-gradient-to-b from-rose-900/90 to-rose-950/95 text-rose-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#450a0a" stroke="#fca5a5" strokeWidth="1.2" />
            <path
              d="M12.5 4.8c1.2 3.2-1.6 4.4-1.6 6.8 0 1 .6 1.6 1.4 1.6 1.1 0 1.8-1.1 1.8-2.4 2 1.4 2.8 3.3 2.8 5a4.9 4.9 0 1 1-9.8 0c0-3.2 2.1-6.1 5.4-11Z"
              fill="#f97316"
            />
            <path
              d="M12 13.4c-1.2 1.1-1.8 2.2-1.8 3.2a1.8 1.8 0 0 0 3.6 0c0-1-.6-2.1-1.8-3.2Z"
              fill="#fef08a"
            />
          </>
        ),
      };
    case 'G':
      return {
        defaultLabel: 'Verde',
        pillClass:
          'border-emerald-400/70 bg-gradient-to-b from-emerald-900/90 to-emerald-950/95 text-emerald-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#052e16" stroke="#86efac" strokeWidth="1.2" />
            <path d="M12 4.6L6.6 13h2.8l-2 3.8h9.2l-2-3.8h2.8L12 4.6Z" fill="#4ade80" />
            <rect x="10.8" y="16.6" width="2.4" height="2.8" rx="0.6" fill="#ca8a04" />
          </>
        ),
      };
    default:
      return {
        defaultLabel: 'Incolor',
        pillClass:
          'border-slate-400/70 bg-gradient-to-b from-slate-800/95 to-slate-900 text-slate-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="9.5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.2" />
            <polygon points="12,4.8 18.2,12 12,19.2 5.8,12" fill="#94a3b8" />
            <polygon points="12,7.8 15.2,12 12,16.2 8.8,12" fill="#e0f2fe" />
          </>
        ),
      };
  }
}

function getLocationSpec(biome: string): BadgeSpec {
  switch (biome.toUpperCase()) {
    case 'FOREST':
      return {
        defaultLabel: 'Floresta',
        pillClass: 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200',
        icon: (
          <>
            <path d="M9 4L4 14h10L9 4Z" fill="#22c55e" />
            <path d="M15.5 6.5L11 15.5h9l-4.5-9Z" fill="#4ade80" />
            <rect x="3" y="17" width="18" height="2.5" rx="1" fill="#15803d" />
          </>
        ),
      };
    case 'SWAMP':
      return {
        defaultLabel: 'Pântano',
        pillClass: 'border-purple-400/60 bg-purple-950/80 text-purple-200',
        icon: (
          <>
            <circle cx="16.5" cy="7" r="3" fill="#e9d5ff" />
            <path
              d="M3 16.5c2.5-1.5 5.5-1.5 9 0s6.5 1.5 9 0v3H3v-3Z"
              fill="#9333ea"
            />
            <circle cx="8" cy="13" r="1.5" fill="#c084fc" />
          </>
        ),
      };
    case 'SKY_CITADEL':
      return {
        defaultLabel: 'Cidadela',
        pillClass: 'border-sky-300/60 bg-sky-950/80 text-sky-100',
        icon: (
          <>
            <path d="M12 3l3 4v8H9V7l3-4Z" fill="#e2e8f0" />
            <path d="M5 17a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3H5Z" fill="#7dd3fc" />
            <circle cx="12" cy="9.5" r="1.3" fill="#38bdf8" />
          </>
        ),
      };
    case 'MAGMA_PEAKS':
      return {
        defaultLabel: 'Magma',
        pillClass: 'border-orange-400/60 bg-orange-950/80 text-orange-100',
        icon: (
          <>
            <path d="M12 4L4 19h16L12 4Z" fill="#991b1b" />
            <path d="M12 4l-2.5 5 2.5 2 2.5-2L12 4Z" fill="#f97316" />
            <circle cx="12" cy="4" r="1.8" fill="#fde047" />
          </>
        ),
      };
    default:
      return {
        defaultLabel: 'Nexus',
        pillClass: 'border-cyan-400/60 bg-cyan-950/80 text-cyan-100',
        icon: (
          <>
            <circle cx="12" cy="12" r="7.5" fill="none" stroke="#38bdf8" strokeWidth="2" />
            <polygon
              points="12,5.5 14,10 18.5,12 14,14 12,18.5 10,14 5.5,12 10,10"
              fill="#fef08a"
            />
          </>
        ),
      };
  }
}

function getScanQualitySpec(quality: string): BadgeSpec {
  switch (quality.toUpperCase()) {
    case 'PRISMATIC':
      return {
        defaultLabel: 'PRISMATIC',
        pillClass: 'border-fuchsia-400/80 bg-fuchsia-950/85 text-fuchsia-100 prismatic-glow',
        icon: (
          <>
            <polygon points="12,2.5 20,12 12,21.5 4,12" fill="#e879f9" />
            <polygon points="12,5.5 17,12 12,18.5 7,12" fill="#38bdf8" />
            <circle cx="12" cy="12" r="2.2" fill="#fef08a" />
          </>
        ),
      };
    case 'ENHANCED':
      return {
        defaultLabel: 'ENHANCED',
        pillClass: 'border-cyan-400/75 bg-cyan-950/85 text-cyan-100',
        icon: (
          <>
            <path
              d="M6 14l6-6 6 6M6 19l6-6 6 6"
              stroke="#38bdf8"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="12" cy="5.5" r="1.8" fill="#e0f2fe" />
          </>
        ),
      };
    default:
      return {
        defaultLabel: 'STANDARD',
        pillClass: 'border-slate-500/60 bg-slate-900/90 text-slate-200',
        icon: (
          <>
            <rect
              x="5"
              y="5"
              width="14"
              height="14"
              rx="3"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            <circle cx="12" cy="12" r="2.5" fill="#38bdf8" />
          </>
        ),
      };
  }
}

function getGearSpec(slot: string): BadgeSpec {
  if (slot.toUpperCase() === 'AVATAR') {
    return {
      defaultLabel: 'GEAR AVATAR',
      pillClass: 'border-amber-400/70 bg-amber-950/80 text-amber-100',
      icon: (
        <>
          <path
            d="M5 10c0-3.5 3-6 7-6s7 2.5 7 6v4.5c0 2.5-3 4.5-7 5.5-4-1-7-3-7-5.5V10Z"
            fill="#f59e0b"
          />
          <rect x="7.5" y="10" width="9" height="2.8" rx="1.2" fill="#38bdf8" />
        </>
      ),
    };
  }
  return {
    defaultLabel: 'GEAR CRIATURA',
    pillClass: 'border-amber-400/70 bg-amber-950/80 text-amber-100',
    icon: (
      <>
        <path
          d="M17.5 4.5L7 15M15 4.5h3v3M5.5 13.5l5 5M6 18l-1.5 1.5"
          stroke="#e2e8f0"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="15.5" cy="15.5" r="3.5" fill="#38bdf8" stroke="#fef08a" strokeWidth="1.2" />
      </>
    ),
  };
}

function getMugicSpec(): BadgeSpec {
  return {
    defaultLabel: 'MUGIC',
    pillClass: 'border-indigo-400/70 bg-indigo-950/85 text-cyan-100',
    icon: (
      <>
        <path
          d="M10 17V6l8-2v10"
          stroke="#38bdf8"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="8" cy="17.5" r="2.6" fill="#c084fc" />
        <circle cx="16" cy="14.5" r="2.6" fill="#facc15" />
      </>
    ),
  };
}

function getStarsSpec(levelRaw: string | number): BadgeSpec {
  const n = Math.min(6, Math.max(1, Number(levelRaw) || 1));
  const isSecret = n === 6;
  return {
    defaultLabel: isSecret ? '6★ ECLIPSE' : `${'★'.repeat(n)}`,
    pillClass: isSecret
      ? 'border-rose-400 bg-gradient-to-r from-rose-950 via-purple-950 to-amber-950 text-amber-200 animate-pulse'
      : n >= 4
        ? 'border-amber-400/80 bg-amber-950/85 text-amber-200'
        : 'border-cyan-400/60 bg-slate-900/90 text-amber-300',
    icon: (
      <polygon
        points="12,2.5 14.9,8.6 21.5,9.5 16.7,14.1 17.9,20.8 12,17.6 6.1,20.8 7.3,14.1 2.5,9.5 9.1,8.6"
        fill={isSecret ? '#f43f5e' : '#fbbf24'}
        stroke="#fef08a"
        strokeWidth="1"
      />
    ),
  };
}

function resolveBadgeSpec(kind: PixelBadgeKind, value: string | number = ''): BadgeSpec {
  switch (kind) {
    case 'mana':
      return getManaSpec(String(value));
    case 'location':
      return getLocationSpec(String(value));
    case 'scanQuality':
      return getScanQualitySpec(String(value));
    case 'gear':
      return getGearSpec(String(value));
    case 'mugic':
      return getMugicSpec();
    case 'stars':
      return getStarsSpec(value);
  }
}

const ICON_SIZES = {
  sm: 15,
  md: 19,
  lg: 23,
};

export function PixelArtBadge({
  kind,
  value = '',
  label,
  showLabel = true,
  size = 'sm',
  className = '',
}: PixelArtBadgeProps) {
  const spec = resolveBadgeSpec(kind, value);
  const px = ICON_SIZES[size];
  const displayLabel = label ?? spec.defaultLabel;

  const iconSvg = (
    <svg width={px} height={px} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      {spec.icon}
    </svg>
  );

  if (!showLabel) {
    return (
      <span
        title={displayLabel}
        className={`inline-flex items-center justify-center rounded-full border p-[2px] shadow-sm ${spec.pillClass} ${className}`}
      >
        {iconSvg}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 shadow-sm font-display duel-pixel-text text-[11px] font-bold tracking-wide uppercase ${spec.pillClass} ${className}`}
    >
      {iconSvg}
      <span>{displayLabel}</span>
    </span>
  );
}
