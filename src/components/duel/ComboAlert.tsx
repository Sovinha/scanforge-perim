'use client';

import { Infinity as InfinityIcon } from 'lucide-react';
import { GameButton } from '@/components/ui/GameControls';
import type { InfiniteCombo } from '@/engine/comboWatch';

/** Says that an endless combo was found, before the result of the duel is shown. */
export function ComboAlert({ combo, winnerName, mine, onClose }: { combo: InfiniteCombo; winnerName: string; mine: boolean; onClose: () => void }) {
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="combo-title" aria-describedby="combo-text" className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-[#c99a45] bg-panel p-6 text-center shadow-2xl">
        <InfinityIcon aria-hidden="true" className="mx-auto h-14 w-14 text-[#f2cf84]" />
        <h2 id="combo-title" className="font-display text-2xl font-bold text-[#fbeecb]">
          Combo infinito
        </h2>
        <div id="combo-text" className="space-y-3 text-base leading-relaxed text-slate-200">
          <p className="font-semibold text-white">{combo.cards.join(' + ')}</p>
          <p>
            {combo.automatic ? 'A pilha se alimenta sozinha' : 'A sequência pode ser repetida para sempre'}, sem gastar nada. A partida termina aqui, com {mine ? 'a sua vitória' : `a vitória de ${winnerName}`}.
          </p>
        </div>
        <GameButton variant="primary" size="lg" onClick={onClose} autoFocus>
          Ver resultado
        </GameButton>
      </div>
    </div>
  );
}
