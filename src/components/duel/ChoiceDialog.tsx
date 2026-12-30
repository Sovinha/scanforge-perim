'use client';

import { useEffect, useRef, useState } from 'react';
import { ManaText } from '@/components/duel/ManaText';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { isCardEligibleForHandReveal, type ArenaDuelState, type PendingHandReveal } from '@/engine/arenaDuel';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';

const cardOf = (id: string): CardDef | undefined => CARDS_BY_ID.get(extractCardId(id));

const TO_PT: Record<NonNullable<PendingHandReveal['to']>, string> = {
  HAND: 'pôr na sua mão',
  BATTLEFIELD: 'pôr no campo',
  BATTLEFIELD_TAPPED: 'pôr no campo, virada',
  EXILE: 'exilar',
  LIBRARY_BOTTOM: 'pôr no fundo do grimório',
  LIBRARY_TOP: 'pôr no topo do grimório',
  LIBRARY_SHUFFLE: 'embaralhar no grimório',
  GRAVEYARD: 'pôr no cemitério',
  PLAY_TURN: 'exilar e poder jogar neste turno',
  PLAY_NEXT_TURN: 'exilar e poder jogar até o fim do seu próximo turno',
  PLAY_YARD: 'poder conjurar do cemitério neste turno',
};
const FROM_PT: Record<NonNullable<PendingHandReveal['zone']>, string> = {
  LIBRARY: 'do seu grimório',
  HAND: 'da sua mão',
  GRAVEYARD: 'do seu cemitério',
  ANY_GRAVEYARD: 'dos cemitérios',
  OPPONENT_GRAVEYARD: 'do cemitério do rival',
  LOOKED: 'do topo do seu grimório',
};

function describe(rev: PendingHandReveal, rival: string, any: boolean): string {
  const left = rev.remaining ?? 1;
  const what = left > 1 ? `uma carta (faltam ${left})` : 'uma carta';
  switch (rev.action) {
    case 'REVEAL_ONLY':
      return `Esta é a mão de ${rival}.`;
    case 'EXILE_NONLAND':
    case 'DISCARD_NONLAND':
    case 'DISCARD_NONCREATURE_NONLAND': {
      const kind = rev.action === 'DISCARD_NONCREATURE_NONLAND' ? 'que não seja criatura nem terreno' : 'que não seja terreno';
      if (!any) return `Esta é a mão de ${rival}. Nenhuma carta serve.`;
      return `Mão de ${rival}: escolha uma carta ${kind} para ${rev.action === 'EXILE_NONLAND' ? 'exilar' : 'descartar'}.${rev.lifeLossOnPick ? ` Você perde ${rev.lifeLossOnPick} de vida.` : ''}`;
    }
    case 'OWN_DISCARD':
      return `Escolha ${what} para descartar.`;
    case 'OWN_TO_TOP':
      return `Escolha ${what} para pôr no topo do grimório.`;
    case 'OWN_TO_BOTTOM':
      return `Escolha ${what} para pôr no fundo do grimório.`;
    case 'OWN_LOOKED':
      return `Topo do seu grimório: escolha ${what} para a sua mão.`;
    case 'OWN_PILE':
      return 'Escolha a pilha que vai para a sua mão. A outra vai para o cemitério.';
    case 'OWN_ZONE':
      return `Escolha ${what} ${rev.zone ? FROM_PT[rev.zone] : ''} para ${TO_PT[rev.to ?? 'HAND']}.`;
    default:
      return rev.title ?? 'Escolha uma opção.';
  }
}

/** What `arenaResolveHandReveal` (answer) or `arenaResolveScry` (away, order) needs. */
export type ChoiceAnswer = { answer: number | null } | { away: boolean[]; order: number[] };

/** An effect stopped to ask this player something. It stays open until answered, but can step aside to show the table. */
export function ChoiceDialog({ state, busy, onAnswer, onHide, onRead }: { state: ArenaDuelState; busy: boolean; onAnswer: (answer: ChoiceAnswer) => void; onHide: () => void; onRead: (card: CardDef) => void }) {
  const rev = state.pendingHandReveal;
  const scry = rev ? null : state.pendingScry;
  const [picked, setPicked] = useState<number | null>(null);
  const [away, setAway] = useState<boolean[]>([]);
  /** Looked at cards as they will be on top, the next draw first. */
  const [sequence, setSequence] = useState<number[]>(() => (rev ? [] : (scry?.cardIds ?? []).map((_, i) => i)));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    playSfx('CLICK');
    box.current?.focus();
  }, []);
  if (!rev && !scry) return null;

  const answer = (index: number | null) => onAnswer({ answer: index });
  const read = (card: CardDef) => (
    <button type="button" onClick={() => onRead(card)} className="min-h-10 w-full rounded-lg text-sm font-bold text-slate-300 underline-offset-4 hover:text-white hover:underline">
      Ler
    </button>
  );
  const grid = 'grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]';

  let text: string;
  let body: React.ReactNode;
  let footer: React.ReactNode = null;

  if (scry) {
    const bury = scry.kind === 'SURVEIL' ? 'Cemitério' : 'Fundo';
    text = `${scry.cardIds.length === 1 ? 'A carta do topo fica ou vai' : 'Cada carta do topo fica ou vai'} para o ${bury.toLowerCase()}?${scry.drawAfter ? ` Depois você compra ${scry.drawAfter}.` : ''}`;
    const side = (on: boolean) => `min-h-11 rounded-lg border text-sm font-bold ${on ? 'border-[#f2cf84] bg-[#c99a45] text-[#171005]' : 'border-white/20 bg-white/5 text-slate-200'}`;
    const staying = sequence.filter((i) => !away[i]);
    if (scry.cardIds.length > 1) text += ' A 1ª é a próxima que você compra.';
    body = (
      <ul className="flex flex-wrap justify-center gap-3">
        {sequence.map((i) => {
          const id = scry.cardIds[i];
          const card = cardOf(id);
          const place = staying.indexOf(i);
          return (
            card && (
              <li key={`${id}_${i}`} className="w-36 space-y-1.5 sm:w-40">
                <RealMtgCard card={card} disableHoverZoom />
                <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={card.name}>
                  {[false, true].map((goes) => (
                    <button key={String(goes)} type="button" aria-pressed={Boolean(away[i]) === goes} className={side(Boolean(away[i]) === goes)} onClick={() => setAway(scry.cardIds.map((_, j) => (j === i ? goes : Boolean(away[j]))))}>
                      {goes ? bury : 'Topo'}
                    </button>
                  ))}
                </div>
                {scry.cardIds.length > 1 && (
                  <button type="button" disabled={place <= 0} onClick={() => setSequence([i, ...sequence.filter((j) => j !== i)])} className="min-h-10 w-full rounded-lg text-sm font-bold text-[#f2cf84] disabled:text-slate-400">
                    {place < 0 ? 'Sai do topo' : place === 0 ? '1ª do topo' : `${place + 1}ª: pôr em 1º`}
                  </button>
                )}
                {read(card)}
              </li>
            )
          );
        })}
      </ul>
    );
    footer = (
      <GameButton variant="primary" disabled={busy} onClick={() => onAnswer({ away: scry.cardIds.map((_, i) => Boolean(away[i])), order: sequence })}>
        Confirmar
      </GameButton>
    );
  } else if (rev!.action === 'OWN_OPTION') {
    text = rev!.title ?? 'Escolha uma opção.';
    body = (
      <ul className="space-y-2">
        {(rev!.options ?? []).map((option, i) => {
          const card = option.cardId ? cardOf(option.cardId) : undefined;
          return (
            <li key={`${option.label}_${i}`} className="flex items-center gap-2">
              <button type="button" disabled={busy} onClick={() => answer(i)} className="flex min-h-12 flex-1 items-center gap-3 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-left text-[15px] leading-snug text-white hover:border-[#d6a954] disabled:opacity-60">
                {card && (
                  <span className="w-12 shrink-0">
                    <RealMtgCard card={card} size="small" disableHoverZoom />
                  </span>
                )}
                <span>
                  <ManaText text={option.label} />
                </span>
              </button>
              {card && <span className="w-12">{read(card)}</span>}
            </li>
          );
        })}
      </ul>
    );
  } else {
    const r = rev!;
    const cards = (r.cards ?? state.seats[r.targetSeatId].hand).map((id, index) => ({ id, index, card: cardOf(id) }));
    const fits = (card?: CardDef) => card !== undefined && isCardEligibleForHandReveal(card, r.action);
    const any = cards.some((c) => fits(c.card));
    text = describe(r, state.seats[r.targetSeatId].name, any);
    const tile = ({ id, index, card }: (typeof cards)[number], choosable: boolean) =>
      card && (
        <li key={`${id}_${index}`}>
          <button
            type="button"
            aria-label={card.name}
            aria-pressed={choosable ? picked === index : undefined}
            disabled={!choosable}
            onClick={() => setPicked(picked === index ? null : index)}
            className={`block w-full rounded-[5%] outline outline-[3px] outline-offset-2 ${picked === index ? 'outline-[#f2cf84]' : 'outline-transparent'} ${choosable ? 'hover:outline-white/50' : 'opacity-60'}`}
          >
            <RealMtgCard card={card} size="small" disableHoverZoom />
          </button>
          {read(card)}
        </li>
      );
    if (r.action === 'OWN_PILE') {
      const size = r.pileSize ?? 0;
      body = [cards.slice(0, size), cards.slice(size)].map((pile, i) => (
        <section key={i} className="space-y-2">
          <GameButton variant="primary" disabled={busy || pile.length === 0} onClick={() => answer(pile[0].index)}>
            Ficar com a pilha {i + 1}
          </GameButton>
          <ul className={grid}>{pile.map((c) => tile(c, false))}</ul>
        </section>
      ));
    } else {
      body = <ul className={grid}>{cards.map((c) => tile(c, fits(c.card)))}</ul>;
      const chosen = picked === null ? undefined : cards[picked]?.card;
      footer = (
        <>
          {any && r.action !== 'REVEAL_ONLY' && (
            <GameButton variant="primary" disabled={busy || !chosen} onClick={() => answer(picked)}>
              {chosen ? `Escolher ${chosen.name}` : 'Toque em uma carta'}
            </GameButton>
          )}
          {(r.optional || !any) && (
            <GameButton disabled={busy} onClick={() => answer(null)}>
              {any && r.action !== 'REVEAL_ONLY' ? 'Não escolher' : 'Continuar'}
            </GameButton>
          )}
        </>
      );
    }
  }

  const name = (rev ?? scry)!.sourceCardName;
  return (
    <div className="fixed inset-0 z-[68] flex items-end justify-center bg-black/70 sm:items-center sm:p-4">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={name} className="flex max-h-[88dvh] w-full max-w-3xl flex-col rounded-t-2xl border border-[#c99a45]/70 bg-panel shadow-2xl outline-none sm:rounded-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-xl font-extrabold leading-tight text-[#fbeecb]">{name}</h2>
            <p className="mt-1 text-[15px] leading-snug text-slate-200">
              <ManaText text={text} />
            </p>
          </div>
          <GameButton variant="ghost" className="shrink-0" onClick={onHide}>
            Ver mesa
          </GameButton>
        </header>
        <div className="space-y-4 overflow-y-auto px-4 py-4">{body}</div>
        {footer && <footer className="flex flex-wrap justify-center gap-2 border-t border-white/10 px-4 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
