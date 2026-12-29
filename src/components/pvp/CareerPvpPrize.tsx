'use client';

import { useEffect, useState } from 'react';
import { CareerResultPanel } from '@/components/career/CareerResultPanel';
import { loadCareerSave, saveCareerSave, settleCareerPvp, type CareerPvpOutcome, type CareerPvpResult } from '@/engine/career';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';

/** Outcomes of this visit: closing and opening the result must not lose what was won. */
const shown = new Map<string, CareerPvpOutcome>();

function settle(match: CareerPvpResult): CareerPvpOutcome | null {
  const before = shown.get(match.matchId);
  if (before) return before;
  // Downloaded cards must be back in the catalog before the collection is read.
  hydrateDynamicCardsFromStorage();
  const save = loadCareerSave();
  const outcome = save && settleCareerPvp(save, match);
  if (!outcome) return null;
  saveCareerSave(outcome.save);
  shown.set(match.matchId, outcome);
  return outcome;
}

/** Brings the finished match to the career and shows what it was worth. */
export function CareerPvpPrize({ match }: { match: CareerPvpResult }) {
  const [outcome, setOutcome] = useState<CareerPvpOutcome | null>();
  // One mount per match: the component is keyed by it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setOutcome(settle(match)), []);

  if (outcome === undefined) return null;
  if (!outcome) return <p className="text-[15px] text-slate-300">Este duelo já entrou na sua carreira.</p>;
  if (!outcome.match) return <p className="text-[15px] text-slate-300">Os duelos valendo de hoje acabaram: este foi amistoso e só entra no seu placar.</p>;
  return (
    <div className="space-y-2">
      <CareerResultPanel result={outcome.match} />
      {outcome.booster && <p className="text-[15px] font-semibold text-sky-200">Primeira vitória do dia contra um jogador: 1 booster</p>}
      <p className="text-sm text-slate-300">{outcome.left === 0 ? 'Este foi o último duelo valendo de hoje.' : outcome.left === 1 ? 'Falta 1 duelo valendo hoje.' : `Faltam ${outcome.left} duelos valendo hoje.`}</p>
    </div>
  );
}
