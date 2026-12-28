'use client';

import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

export type GameButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'arcane'
  | 'ghost';

export type GameButtonSize = 'sm' | 'md' | 'lg';

export interface GameButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  chamfer?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<GameButtonVariant, string> = {
  primary:
    'border-[#f2cf84]/75 border-b-[#5b4116] bg-gradient-to-b from-[#e0b45c] via-[#c99a45] to-[#9b7128] text-[#140e04] ' +
    'shadow-[inset_0_1px_0_rgba(255,244,214,0.65),0_4px_0_#4a3512,0_8px_16px_rgba(0,0,0,0.55)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,248,224,0.8),0_4px_0_#4a3512,0_0_18px_rgba(214,169,84,0.45)] ' +
    'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.35),0_1px_0_#4a3512]',
  secondary:
    'border-[#8d713d]/70 border-b-[#1a1f2b] bg-gradient-to-b from-[#2b3446] via-[#1b2230] to-[#121722] text-[#f3e5c3] ' +
    'shadow-[inset_0_1px_0_rgba(242,207,132,0.28),0_4px_0_#0b0e15,0_8px_16px_rgba(0,0,0,0.55)] ' +
    'hover:border-[#c99a45] hover:shadow-[inset_0_1px_0_rgba(242,207,132,0.42),0_4px_0_#0b0e15,0_0_14px_rgba(201,154,69,0.25)] ' +
    'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.55),0_1px_0_#0b0e15]',
  danger:
    'border-rose-400/70 border-b-rose-950 bg-gradient-to-b from-rose-600 via-rose-700 to-rose-900 text-rose-50 ' +
    'shadow-[inset_0_1px_0_rgba(254,205,211,0.4),0_4px_0_#4c0519,0_8px_16px_rgba(0,0,0,0.55)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(254,205,211,0.55),0_4px_0_#4c0519,0_0_18px_rgba(244,63,94,0.4)] ' +
    'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.45),0_1px_0_#4c0519]',
  arcane:
    'border-[#8be0ff]/75 border-b-[#0d3b54] bg-gradient-to-b from-[#39b1e0] via-[#2180ab] to-[#145578] text-[#eefaff] ' +
    'shadow-[inset_0_1px_0_rgba(210,245,255,0.55),0_4px_0_#0b2d40,0_8px_16px_rgba(0,0,0,0.55)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(224,248,255,0.75),0_4px_0_#0b2d40,0_0_18px_rgba(94,194,230,0.45)] ' +
    'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.4),0_1px_0_#0b2d40]',
  ghost:
    'border-[#6f5322]/45 border-b-[#2c210e] bg-[#0e121a]/75 text-slate-200 ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ' +
    'hover:border-[#c99a45]/75 hover:bg-[#1a202d]/90 hover:text-[#f2cf84] ' +
    'active:shadow-[inset_0_2px_3px_rgba(0,0,0,0.5)]',
};

const SIZE_CLASSES: Record<GameButtonSize, string> = {
  sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-[5px]',
  md: 'px-4 py-2 text-[13px] gap-2 rounded-[6px]',
  lg: 'px-5 py-2.5 text-sm gap-2.5 rounded-[7px]',
};

/**
 * Tactile 3D beveled RPG/Card-Battler button replacing flat SaaS pills.
 */
export function GameButton({
  variant = 'secondary',
  size = 'md',
  chamfer = false,
  className = '',
  type = 'button',
  disabled,
  children,
  ...rest
}: GameButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`game-btn-bevel inline-flex items-center justify-center font-display font-bold uppercase tracking-[0.06em] select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50 ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${chamfer ? 'game-chamfer-sm' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface GamePanelProps {
  tone?: 'obsidian' | 'gold' | 'hud' | 'parchment';
  className?: string;
  children: ReactNode;
}

const PANEL_TONE: Record<NonNullable<GamePanelProps['tone']>, string> = {
  obsidian: 'game-surface rounded-[7px]',
  gold: 'game-surface-gold rounded-[7px]',
  hud: 'game-hud-glass rounded-[7px]',
  parchment: 'game-parchment-dark rounded-[7px]',
};

/**
 * Beveled metallic container for game UI sections and floating HUD cards.
 */
export function GamePanel({
  tone = 'obsidian',
  className = '',
  children,
}: GamePanelProps) {
  return (
    <div className={`relative ${PANEL_TONE[tone]} ${className}`}>{children}</div>
  );
}
