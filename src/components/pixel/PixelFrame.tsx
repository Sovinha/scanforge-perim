import type { ReactNode } from 'react';

export type PixelFrameVariant =
  | 'slate'
  | 'cyan'
  | 'amber'
  | 'emerald'
  | 'rose'
  | 'fuchsia';

const ACCENT_TOP_BAR: Record<PixelFrameVariant, string> = {
  slate: 'border-white/[0.09] text-slate-300',
  cyan: 'border-sky-400/25 text-sky-200',
  amber: 'border-[#d6a954]/30 text-[#f4d48c]',
  emerald: 'border-emerald-400/25 text-emerald-200',
  rose: 'border-rose-400/30 text-rose-200',
  fuchsia: 'border-purple-400/25 text-purple-200',
};

const BORDER_ACCENT: Record<PixelFrameVariant, string> = {
  slate: 'border-white/[0.08]',
  cyan: 'border-sky-500/20',
  amber: 'border-[#d6a954]/25',
  emerald: 'border-emerald-500/20',
  rose: 'border-rose-500/25',
  fuchsia: 'border-purple-500/20',
};

export interface PixelFrameProps {
  children: ReactNode;
  variant?: PixelFrameVariant;
  title?: string;
  headerRight?: ReactNode;
  className?: string;
  contentClassName?: string;
  compact?: boolean;
  interactive?: boolean;
}

/**
 * Clean, restrained tabletop surface panel — eliminates generic neon AI borders
 * in favor of subtle dark obsidian surfaces, hairline borders, and crisp hierarchy.
 */
export function PixelFrame({
  children,
  variant = 'slate',
  title,
  headerRight,
  className = '',
  contentClassName = '',
  compact = false,
  interactive = false,
}: PixelFrameProps) {
  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-xl border bg-[#111620] pixel-shadow transition-colors duration-150 ${BORDER_ACCENT[variant]} ${
        interactive ? 'hover:border-white/25 hover:bg-[#151c29]' : ''
      } ${className}`}
    >
      {title && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b bg-black/25 px-3.5 py-2 ${ACCENT_TOP_BAR[variant]}`}
        >
          <span className="font-display text-[11px] font-bold tracking-wider uppercase">
            {title}
          </span>
          {headerRight && (
            <div className="flex flex-wrap items-center gap-1.5">{headerRight}</div>
          )}
        </div>
      )}

      <div className={`${compact ? 'p-3' : 'p-4'} flex-1 ${contentClassName}`}>
        {children}
      </div>
    </div>
  );
}
