'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FastForward, Info, Lightbulb, LogOut } from 'lucide-react';
import {
  DRAFT_CARDS_PER_PACK,
  DRAFT_PACKS_PER_PLAYER,
  classifyCardBread,
  getDraftColors,
  suggestDraftPick,
  type BoosterDraftState,
  type LimitedModeDef,
} from '@/engine/boosterDraft';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getDeckShape } from '@/engine/deckRating';
import { LIMITED_EXPANSIONS_BY_ID } from '@/engine/limitedExpansions';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { CardInspector, CardPeek, DeckRow, ManaCurve } from '@/components/deckbuilder/deckUi';
import { PANEL, ProgressBar } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';

const TOTAL = DRAFT_CARDS_PER_PACK * DRAFT_PACKS_PER_PLAYER;

export function DraftPicks({
  draft,
  mode,
  onPick,
  onFinishAuto,
  onLeave,
}: {
  draft: BoosterDraftState;
  mode: LimitedModeDef;
  onPick: (index: number) => void;
  onFinishAuto: () => void;
  onLeave: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const pack = useMemo(() => draft.packsInSeats[0] ?? [], [draft]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [hints, setHints] = useState(true);
  const [inspected, setInspected] = useState<CardDef | null>(null);
  const [left, setLeft] = useState<number | null>(mode.pickTimerSeconds);

  const suggestion = useMemo(() => suggestDraftPick(pack, draft.playerPool), [pack, draft.playerPool]);
  const colors = getDraftColors(draft.playerPool);
  const pickKey = `${draft.draftId}-${draft.playerPool.length}`;

  // A new pack in hand clears the choice and restarts the clock.
  useEffect(() => {
    setChosen(null);
    setLeft(mode.pickTimerSeconds);
  }, [pickKey, mode.pickTimerSeconds]);

  const take = (index: number) => {
    playSfx('CLICK');
    onPick(index);
  };
  const timeOut = useRef(() => {});
  timeOut.current = () => take(chosen ?? suggestion?.index ?? 0);

  useEffect(() => {
    if (!mode.pickTimerSeconds) return;
    const end = Date.now() + mode.pickTimerSeconds * 1000;
    const id = window.setInterval(() => {
      const seconds = Math.ceil((end - Date.now()) / 1000);
      setLeft(Math.max(0, seconds));
      if (seconds <= 0) {
        window.clearInterval(id);
        timeOut.current();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [pickKey, mode.pickTimerSeconds]);

  const { rows, curve, creatures, spells } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of draft.playerPool) counts.set(id, (counts.get(id) ?? 0) + 1);
    const entries = [...counts].map(([cardId, qty]) => ({ cardId, qty }));
    const shape = getDeckShape(entries);
    return {
      curve: shape.curve,
      creatures: shape.creatures,
      spells: shape.spells,
      rows: entries
        .map((e) => ({ card: CARDS_BY_ID.get(e.cardId), qty: e.qty }))
        .filter((r): r is { card: CardDef; qty: number } => Boolean(r.card))
        .sort((a, b) => Number(a.card.type === 'LAND') - Number(b.card.type === 'LAND') || a.card.cmc - b.card.cmc),
    };
  }, [draft.playerPool]);

  const chosenCard = chosen === null ? null : CARDS_BY_ID.get(pack[chosen]);
  const toLeft = draft.passDirection === 'LEFT';
  const twoPicks = mode.id === 'PICK_TWO_DRAFT';
  const expansion = draft.expansionId ? LIMITED_EXPANSIONS_BY_ID.get(draft.expansionId) : undefined;

  return (
    <div ref={root} data-card-peek="true" className="space-y-4 pb-24">
      <header className={`${PANEL} flex flex-wrap items-center justify-between gap-x-8 gap-y-3`}>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-extrabold text-[#fbeecb] sm:text-2xl">
            Booster {draft.packNumber} de {DRAFT_PACKS_PER_PLAYER}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-300">
            {expansion?.name}, {mode.name.toLowerCase()}.
            <span className="inline-flex items-center gap-1">
              {toLeft && <ArrowLeft className="h-4 w-4 text-[#f2cf84]" />}
              O pacote segue para a {toLeft ? 'esquerda' : 'direita'}
              {!toLeft && <ArrowRight className="h-4 w-4 text-[#f2cf84]" />}
            </span>
          </p>
        </div>
        <div className="min-w-48 flex-1 sm:max-w-sm">
          <p className="mb-1.5 text-[13px] text-slate-300">
            {draft.playerPool.length} de {TOTAL} cartas escolhidas
          </p>
          <ProgressBar value={draft.playerPool.length} max={TOTAL} label="Cartas escolhidas" />
        </div>
        {left !== null && (
          <p
            role="timer"
            className={`font-display text-3xl font-extrabold tabular-nums ${left <= 10 ? 'text-rose-300' : 'text-white'}`}
            title="Quando o tempo acaba, a carta marcada ou a sugerida é escolhida"
          >
            {left}
            <span className="ml-1 text-sm font-bold text-slate-400">s</span>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <GameButton variant={hints ? 'secondary' : 'ghost'} aria-pressed={hints} onClick={() => setHints(!hints)}>
            <Lightbulb className="h-4 w-4" />
            Dicas<span className="hidden sm:inline">{hints ? 'ligadas' : 'desligadas'}</span>
          </GameButton>
          <GameButton variant="ghost" onClick={onFinishAuto}>
            <FastForward className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Escolher o resto sozinho</span>
          </GameButton>
          <GameButton variant="ghost" onClick={onLeave}>
            <LogOut className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Sair</span>
          </GameButton>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Cartas do pacote">
          <p className="mb-3 min-h-6 text-[15px] text-slate-200">
            {hints && suggestion ? (
              <>
                Sugestão: <strong className="text-[#f2cf84]">{CARDS_BY_ID.get(pack[suggestion.index])?.name}</strong>. {suggestion.reason}
              </>
            ) : (
              `Escolha ${twoPicks && (draft.picksLeftInCurrentPass ?? 1) > 1 ? 'a primeira de duas cartas' : 'uma carta'}. O resto do pacote passa adiante.`
            )}
          </p>
          <ul key={pickKey} className="modal-pop grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(178px,1fr))] sm:gap-4">
            {pack.map((id, index) => {
              const card = CARDS_BY_ID.get(id);
              if (!card) return null;
              const on = chosen === index;
              const tip = hints && suggestion?.index === index;
              return (
                <li key={`${id}-${index}`} className="relative">
                  <button
                    type="button"
                    data-peek-id={id}
                    aria-pressed={on}
                    aria-label={card.name}
                    onClick={() => {
                      playSfx('CLICK');
                      setChosen(on ? null : index);
                    }}
                    onDoubleClick={() => take(index)}
                    className={`block w-full rounded-[10px] transition-transform hover:-translate-y-1 ${
                      on ? '-translate-y-1 shadow-[0_0_30px_rgba(242,207,132,0.45)] outline outline-[3px] outline-[#f2cf84]' : tip ? 'outline outline-2 outline-sky-300' : ''
                    }`}
                  >
                    <RealMtgCard card={card} size="normal" disableHoverZoom />
                  </button>
                  <div className="mt-1.5 flex h-7 items-center justify-between text-[13px]">
                    <span className={tip ? 'font-bold text-sky-300' : 'text-slate-400'}>
                      {tip ? 'Sugestão' : hints ? classifyCardBread(card).label : ''}
                    </span>
                    <button
                      type="button"
                      aria-label={`Ler ${card.name}`}
                      onClick={() => setInspected(card)}
                      className="flex h-7 w-9 items-center justify-center rounded text-slate-400 hover:text-white"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside aria-label="Suas escolhas" className={`${PANEL} lg:sticky lg:top-16 lg:flex lg:max-h-[calc(100dvh-150px)] lg:flex-col`}>
          <h2 className="font-display text-lg font-bold text-[#f6e4ba]">Suas escolhas</h2>
          {draft.playerPool.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">As cartas que você pegar aparecem aqui, por custo.</p>
          ) : (
            <>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-300">
                {colors.length > 0 && (
                  <span className="inline-flex items-center gap-1">
                    {colors.map((color) => (
                      <MtgManaIcon key={color} color={color} size="sm" />
                    ))}
                    suas cores
                  </span>
                )}
                <span>
                  {creatures} criaturas, {spells} mágicas
                </span>
              </p>
              <div className="my-3">
                <ManaCurve curve={curve} />
              </div>
              <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto [scrollbar-width:thin]">
                {rows.map(({ card, qty }) => (
                  <DeckRow key={card.id} card={card} qty={qty} />
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0a0d13]/95">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-4 py-3">
          <p className="min-w-0 truncate text-sm text-slate-300">
            {chosenCard ? <strong className="font-display text-base text-white">{chosenCard.name}</strong> : 'Toque numa carta para marcar'}
            <span className="hidden text-slate-400 sm:inline"> {chosenCard ? '' : 'ou clique duas vezes para pegar direto'}</span>
          </p>
          <GameButton variant="primary" size="lg" className="shrink-0" disabled={chosen === null} onClick={() => chosen !== null && take(chosen)}>
            <Check className="h-4 w-4" />
            Pegar carta
          </GameButton>
        </div>
      </div>

      <CardPeek root={root} />
      {inspected && <CardInspector card={inspected} onClose={() => setInspected(null)} />}
    </div>
  );
}
