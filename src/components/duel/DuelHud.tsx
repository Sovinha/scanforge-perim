'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { Flag, Moon, Sparkles, Sun, Swords, Timer } from 'lucide-react';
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

/** Counts down by itself, so the table is not drawn again every second. */
export function TurnClock({ waitKey, seconds, running, onExpire }: { waitKey: string | null; seconds: number; running: boolean; onExpire: () => void }) {
  const [left, setLeft] = useState(seconds);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });
  const spent = useRef(0);
  useEffect(() => {
    spent.current = 0;
    setLeft(seconds);
  }, [waitKey, seconds]);
  useEffect(() => {
    if (!waitKey || !running) return;
    let last = performance.now();
    let acted = 0;
    const timer = window.setInterval(() => {
      const now = performance.now();
      // Nobody loses a turn for leaving the tab: hidden time does not count.
      if (!document.hidden) spent.current += Math.min(now - last, 1000);
      last = now;
      setLeft(Math.max(0, Math.ceil(seconds - spent.current / 1000)));
      if (spent.current >= seconds * 1000 && now - acted > 600) {
        acted = now;
        expire.current();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [waitKey, seconds, running]);
  if (!waitKey) return null;
  const short = left <= 15;
  return (
    <span
      role="timer"
      aria-label={`${left} segundos para decidir`}
      title="Tempo para decidir. Mude em Automação e velocidade."
      className={`flex h-9 items-center gap-1 rounded-lg border px-2 font-mono text-[11px] font-bold tabular-nums ${
        short ? 'border-rose-400 bg-rose-950/90 text-rose-100 motion-safe:animate-pulse' : 'border-white/12 bg-black/65 text-slate-200'
      }`}
    >
      <Timer className="h-3.5 w-3.5" />
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}

/** Turn announcement that sweeps across the table and leaves by itself (CSS only). */
export const TurnBanner = memo(function TurnBanner({
  turn,
  name,
  isPlayer,
  isAlly,
  portrait,
}: {
  turn: number;
  name: string;
  portrait?: string;
  isPlayer: boolean;
  isAlly: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`duel-turn-banner ${isAlly ? 'is-ally' : 'is-enemy'}`}
    >
      <span className="duel-turn-banner-line" />
      <div className="duel-turn-banner-body">
        {portrait && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portrait} alt="" className="duel-turn-banner-face" />
        )}
        <div>
          <p className="duel-turn-banner-title font-display">{isPlayer ? 'Seu turno' : `Vez de ${name}`}</p>
          <p className="duel-turn-banner-count">Turno {turn}</p>
        </div>
      </div>
      <span className="duel-turn-banner-line" />
    </div>
  );
});
