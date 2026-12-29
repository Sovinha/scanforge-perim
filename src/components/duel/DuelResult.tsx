'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { ManaAmbient } from '@/components/ui/ManaAmbient';
import type { SiteMana } from '@/components/ui/manaTheme';

export interface DuelFact {
  label: string;
  value: ReactNode;
}

/** End of a duel: the winner steps forward, the loser fades behind, and what the win brought is listed. */
export function DuelResult({
  won,
  title,
  subtitle,
  mana,
  me,
  rival,
  facts,
  spoils = [],
  actions,
  tools,
  onClose,
  children,
}: {
  won: boolean;
  title: string;
  subtitle: ReactNode;
  /** Colour of the deck that was played. */
  mana: SiteMana;
  me: { name: string; portrait: string };
  rival: { name: string; portrait: string };
  facts: DuelFact[];
  /** What this win unlocked. */
  spoils?: string[];
  actions: ReactNode;
  tools?: ReactNode;
  onClose?: () => void;
  children?: ReactNode;
}) {
  const faces = [
    { ...me, win: won, side: 'vs-left' },
    { ...rival, win: !won, side: 'vs-right' },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className={`duel-result ${won ? 'is-won' : 'is-lost'}`} data-fx={won ? mana : 'B'}>
      <ManaAmbient mana={won ? mana : 'B'} />
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Ver a mesa" title="Ver a mesa" className="fixed right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-lg bg-black/50 text-slate-200 hover:bg-white/15 hover:text-white">
          <X className="h-6 w-6" />
        </button>
      )}
      <div className="duel-result-body">
        <div className="duel-result-faces">
          {won && <span aria-hidden="true" className="duel-result-rays" />}
          {faces.map((f) => (
            <figure key={f.side} className={`${f.side} ${f.win ? 'is-winner' : 'is-loser'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.portrait} alt="" />
              <figcaption>{f.name}</figcaption>
            </figure>
          ))}
        </div>
        <h2 className="duel-result-title font-display">{title}</h2>
        <p className="text-center text-[15px] text-slate-300">{subtitle}</p>

        <dl className="stagger flex flex-wrap justify-center gap-x-9 gap-y-3 text-center">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse">
              <dt className="text-sm text-slate-300">{f.label}</dt>
              <dd className="font-display text-3xl font-extrabold tabular-nums text-white">{f.value}</dd>
            </div>
          ))}
        </dl>

        {spoils.length > 0 && (
          <ul className="stagger space-y-1.5 text-center text-base font-semibold text-[#f5d58d]" role="status">
            {spoils.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
        {children}
        <div className="flex flex-wrap justify-center gap-2.5">{actions}</div>
        {tools && <div className="flex flex-wrap justify-center gap-1.5 border-t border-white/10 pt-3">{tools}</div>}
      </div>
    </div>
  );
}
