'use client';

import type { ManaColor } from '@/engine/types';

interface MtgManaIconProps {
  color: ManaColor;
  /** `text` follows the surrounding font size. */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'text';
  className?: string;
}

const SIZE_PX: Record<NonNullable<MtgManaIconProps['size']>, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
  text: 'h-[1.3em] w-[1.3em] align-[-0.28em]',
};

/**
 * Authentic Magic: The Gathering style circular mana symbols (W/U/B/R/G/C)
 * rendered as crisp inline SVGs for floating mana pools, mana-generation popups, and costs.
 */
export function MtgManaIcon({
  color,
  size = 'md',
  className = '',
}: MtgManaIconProps) {
  const cls = `${SIZE_PX[size]} inline-block shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] ${className}`;

  if (color === 'W') {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Branco">
        <circle cx="12" cy="12" r="11" fill="#f7f0d4" stroke="#221d14" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="4.2" fill="#231f17" />
        <g stroke="#231f17" strokeWidth="1.8" strokeLinecap="round">
          <line x1="12" y1="3.5" x2="12" y2="5.8" />
          <line x1="12" y1="18.2" x2="12" y2="20.5" />
          <line x1="3.5" y1="12" x2="5.8" y2="12" />
          <line x1="18.2" y1="12" x2="20.5" y2="12" />
          <line x1="6" y1="6" x2="7.6" y2="7.6" />
          <line x1="16.4" y1="16.4" x2="18" y2="18" />
          <line x1="18" y1="6" x2="16.4" y2="7.6" />
          <line x1="7.6" y1="16.4" x2="6" y2="18" />
        </g>
      </svg>
    );
  }

  if (color === 'U') {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Azul">
        <circle cx="12" cy="12" r="11" fill="#9cd3f5" stroke="#0d2336" strokeWidth="1.5" />
        <path
          d="M12 4.2 C12 4.2 17.5 10.7 17.5 14.3 A5.5 5.5 0 0 1 6.5 14.3 C6.5 10.7 12 4.2 12 4.2 Z"
          fill="#0d2336"
        />
        <path
          d="M10.2 14.2 A2.3 2.3 0 0 0 12.2 16.5"
          fill="none"
          stroke="#9cd3f5"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (color === 'B') {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Preto">
        <circle cx="12" cy="12" r="11" fill="#bfb5c7" stroke="#18121f" strokeWidth="1.5" />
        <path
          d="M12 4.8 C8.3 4.8 6 7.4 6 10.6 C6 12.8 7.1 14.3 8.4 15.1 L8.4 17.8 L15.6 17.8 L15.6 15.1 C16.9 14.3 18 12.8 18 10.6 C18 7.4 15.7 4.8 12 4.8 Z"
          fill="#18121f"
        />
        <circle cx="9.6" cy="10.8" r="1.6" fill="#bfb5c7" />
        <circle cx="14.4" cy="10.8" r="1.6" fill="#bfb5c7" />
        <path d="M11.1 13.7 L12 12.4 L12.9 13.7 Z" fill="#bfb5c7" />
        <line x1="10.2" y1="15.8" x2="10.2" y2="17.8" stroke="#bfb5c7" strokeWidth="1.1" />
        <line x1="12" y1="15.8" x2="12" y2="17.8" stroke="#bfb5c7" strokeWidth="1.1" />
        <line x1="13.8" y1="15.8" x2="13.8" y2="17.8" stroke="#bfb5c7" strokeWidth="1.1" />
      </svg>
    );
  }

  if (color === 'R') {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Vermelho">
        <circle cx="12" cy="12" r="11" fill="#f39c7a" stroke="#2c1209" strokeWidth="1.5" />
        <path
          d="M13.2 4.2 C13.2 4.2 17.8 8.3 17.6 13.2 C17.5 16.8 14.9 19.3 11.7 19.3 C8.4 19.3 6.2 16.9 6.3 13.8 C6.4 11.2 8.2 9.4 9.5 8.1 C9.1 9.8 9.9 11.2 10.9 11.4 C10.4 8.7 11.6 5.9 13.2 4.2 Z"
          fill="#2c1209"
        />
        <path
          d="M12.2 13.1 C13.6 14.3 13.8 16.4 12.1 17.3 C10.8 17.9 9.7 16.9 9.9 15.5 C10.1 14.4 11.2 13.9 12.2 13.1 Z"
          fill="#f39c7a"
        />
      </svg>
    );
  }

  if (color === 'G') {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Verde">
        <circle cx="12" cy="12" r="11" fill="#95cda4" stroke="#0f2616" strokeWidth="1.5" />
        <path
          d="M12 4.5 C8.8 4.5 6.4 6.8 6.4 9.6 C6.4 11.8 7.9 13.5 10.1 14 L9.7 18.4 L14.3 18.4 L13.9 14 C16.1 13.5 17.6 11.8 17.6 9.6 C17.6 6.8 15.2 4.5 12 4.5 Z"
          fill="#0f2616"
        />
        <circle cx="10.2" cy="9.2" r="1.1" fill="#95cda4" />
        <circle cx="13.8" cy="8.8" r="1.1" fill="#95cda4" />
        <circle cx="12" cy="11.2" r="1.1" fill="#95cda4" />
      </svg>
    );
  }

  // Colorless {C} diamond
  return (
    <svg viewBox="0 0 24 24" className={cls} aria-label="Mana Incolor">
      <circle cx="12" cy="12" r="11" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.5" />
      <path
        d="M12 4.4 C13.5 8.5 15.5 10.5 19.6 12 C15.5 13.5 13.5 15.5 12 19.6 C10.5 15.5 8.5 13.5 4.4 12 C8.5 10.5 10.5 8.5 12 4.4 Z"
        fill="#1e293b"
      />
      <circle cx="12" cy="12" r="2.2" fill="#cbd5e1" />
    </svg>
  );
}
