'use client';

import { memo } from 'react';
import { Flag, Moon, Sparkles, Sun, Swords } from 'lucide-react';
import type { DuelPhase } from '@/engine/duelTypes';

const STEPS: Array<{
  label: string;
  phases: DuelPhase[];
  Icon: typeof Sun;
  combat?: boolean;
}> = [
  { label: 'Início', phases: ['UNTAP', 'UPKEEP', 'DRAW'], Icon: Sun },
  { label: 'Principal 1', phases: ['MAIN_1'], Icon: Sparkles },
  {
    label: 'Combate',
    phases: ['COMBAT_DECLARE_ATTACKERS', 'COMBAT_DECLARE_BLOCKERS', 'COMBAT_DAMAGE'],
    Icon: Swords,
    combat: true,
  },
  { label: 'Principal 2', phases: ['MAIN_2'], Icon: Flag },
  { label: 'Fim', phases: ['END'], Icon: Moon },
];

/** Compact turn track: one icon per step, the current one lit in the active player's colour. */
export const PhaseTrack = memo(function PhaseTrack({
  phase,
  isAllyTurn,
}: {
  phase: DuelPhase;
  isAllyTurn: boolean;
}) {
  const current = STEPS.findIndex((s) => s.phases.includes(phase));
  return (
    <ol aria-label="Fases do turno" className="flex items-center">
      {STEPS.map(({ label, Icon, combat }, i) => {
        const on = i === current;
        return (
          <li key={label} className="flex items-center" aria-current={on ? 'step' : undefined}>
            {i > 0 && (
              <span className={`h-px w-2 ${i <= current ? 'bg-white/55' : 'bg-white/15'}`} />
            )}
            <span
              title={label}
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-300 ${
                on
                  ? combat
                    ? 'scale-110 border-orange-200 bg-orange-500 text-white shadow-[0_0_14px_rgba(251,146,60,0.8)]'
                    : isAllyTurn
                      ? 'scale-110 border-sky-100 bg-sky-500 text-white shadow-[0_0_14px_rgba(56,189,248,0.8)]'
                      : 'scale-110 border-rose-200 bg-rose-600 text-white shadow-[0_0_14px_rgba(244,63,94,0.7)]'
                  : i < current
                    ? 'border-white/30 bg-black/60 text-slate-300'
                    : 'border-white/12 bg-black/60 text-slate-500'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
          </li>
        );
      })}
    </ol>
  );
});

/** Turn announcement that sweeps across the table and leaves by itself (CSS only). */
export const TurnBanner = memo(function TurnBanner({
  turn,
  name,
  isPlayer,
  isAlly,
}: {
  turn: number;
  name: string;
  isPlayer: boolean;
  isAlly: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`duel-turn-banner ${isAlly ? 'is-ally' : 'is-enemy'}`}
    >
      <p className="duel-turn-banner-title font-display">
        {isPlayer ? 'Seu turno' : `Turno de ${name}`}
      </p>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-white/75">
        Turno {turn}
      </p>
    </div>
  );
});
