'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/** "X = ?" for spells, abilities and loyalty abilities. Opens at the biggest X the player can pay for. */
export function XValuePicker({
  cardName,
  max,
  life = false,
  onPick,
  onClose,
}: {
  cardName: string;
  max: number;
  /** X is paid with life: it opens low instead of spending almost all of it. */
  life?: boolean;
  onPick: (x: number) => void;
  onClose: () => void;
}) {
  const [x, setX] = useState(life ? Math.min(1, max) : max);
  const step = 'flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white disabled:opacity-40';
  return (
    <div className="fixed inset-0 z-[84] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Escolha o valor de X para ${cardName}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-amber-400/70 bg-well/98 p-5 text-center shadow-[0_24px_65px_rgba(0,0,0,0.92)]"
      >
        <h3 className="font-display text-base font-extrabold text-white">{cardName}</h3>
        <p className="mt-1 text-[13px] text-slate-300">{life ? `Escolha quanto de vida pagar. No máximo ${max}.` : `Escolha o valor de X. Você pode pagar até ${max}.`}</p>
        <div className="my-4 flex items-center justify-center gap-5">
          <button type="button" aria-label="Diminuir X" disabled={x <= 0} onClick={() => setX(x - 1)} className={step}>
            <Minus className="h-5 w-5" />
          </button>
          <span aria-live="polite" className="min-w-16 font-display text-4xl font-extrabold text-amber-200">
            {x}
          </span>
          <button type="button" aria-label="Aumentar X" disabled={x >= max} onClick={() => setX(x + 1)} className={step}>
            <Plus className="h-5 w-5" />
          </button>
        </div>
        <div className="flex justify-center gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-white/15 px-4 py-2 text-[13px] text-slate-200">
            Cancelar
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => onPick(x)}
            className="rounded-lg bg-[#d6a954] px-4 py-2 font-display text-[13px] font-bold text-[#0a0d13]"
          >
            Usar X = {x}
          </button>
        </div>
      </div>
    </div>
  );
}
