'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Info, Search, X } from 'lucide-react';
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

type TypeFilter = 'ALL' | 'LAND' | 'CREATURE' | 'SPELL';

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
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const box = useRef<HTMLDivElement>(null);

  const choiceKey = rev
    ? `rev:${rev.action}:${rev.remaining ?? 1}:${rev.cards?.length ?? state.seats[rev.targetSeatId]?.hand.length ?? 0}`
    : scry
      ? `scry:${scry.kind}:${scry.cardIds.join(',')}`
      : '';

  useEffect(() => {
    setPicked(null);
    setSearch('');
    setTypeFilter('ALL');
    setAway([]);
    setSequence(rev ? [] : (scry?.cardIds ?? []).map((_, i) => i));
  }, [choiceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    playSfx('CLICK');
    box.current?.focus();
  }, []);

  const revCards = useMemo(() => {
    if (!rev) return [];
    return (rev.cards ?? state.seats[rev.targetSeatId].hand).map((id, index) => ({
      id,
      index,
      card: cardOf(id),
    }));
  }, [rev, state.seats]);

  if (!rev && !scry) return null;

  const answer = (index: number | null) => onAnswer({ answer: index });
  const readIcon = (card: CardDef) => (
    <button
      type="button"
      aria-label={`Ler ${card.name}`}
      title={`Ler ${card.name}`}
      onClick={(e) => {
        e.stopPropagation();
        onRead(card);
      }}
      className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/80 text-slate-100 shadow-lg hover:border-[#f2cf84] hover:text-[#f2cf84] active:scale-95"
    >
      <Info className="h-4 w-4" />
    </button>
  );
  const grid = 'grid grid-cols-[repeat(auto-fill,minmax(106px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(136px,1fr))] sm:gap-3';

  let text: string;
  let body: React.ReactNode;
  let footer: React.ReactNode = null;

  if (scry) {
    const bury = scry.kind === 'SURVEIL' ? 'Cemitério' : 'Fundo';
    text = `Toque na carta para alternar entre Topo e ${bury}.${scry.drawAfter ? ` Depois você compra ${scry.drawAfter}.` : ''}`;
    const staying = sequence.filter((i) => !away[i]);
    if (scry.cardIds.length > 1) text += ' A 1ª é a próxima compra.';

    const toggleCard = (i: number) => {
      playSfx('CLICK');
      setAway(scry.cardIds.map((_, j) => (j === i ? !away[j] : Boolean(away[j]))));
    };

    body = (
      <div className="space-y-3">
        {scry.cardIds.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setAway(scry.cardIds.map(() => false));
              }}
              className="min-h-9 rounded-full border border-[#f2cf84]/50 bg-[#f2cf84]/12 px-3.5 font-display text-xs font-bold text-[#fbeecb] hover:bg-[#f2cf84]/25 active:scale-95"
            >
              Todas no Topo
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setAway(scry.cardIds.map(() => true));
              }}
              className="min-h-9 rounded-full border border-white/20 bg-white/8 px-3.5 font-display text-xs font-bold text-slate-200 hover:bg-white/15 active:scale-95"
            >
              Todas no {bury}
            </button>
          </div>
        )}
        <ul className="flex flex-wrap justify-center gap-3">
          {sequence.map((i) => {
            const id = scry.cardIds[i];
            const card = cardOf(id);
            const goesAway = Boolean(away[i]);
            const place = staying.indexOf(i);
            return (
              card && (
                <li key={`${id}_${i}`} className="w-36 space-y-1.5 sm:w-44">
                  <div className="relative">
                    <button
                      type="button"
                      aria-pressed={goesAway}
                      aria-label={`${card.name}: ${goesAway ? bury : 'Topo'}. Toque para trocar`}
                      onClick={() => toggleCard(i)}
                      className={`relative block w-full rounded-[6%] transition-all duration-200 ${
                        goesAway
                          ? 'translate-y-2 opacity-65 ring-2 ring-slate-400/70'
                          : '-translate-y-1 ring-2 ring-[#f2cf84] shadow-[0_8px_24px_rgba(242,207,132,0.35)]'
                      }`}
                    >
                      <RealMtgCard card={card} disableHoverZoom />
                      <span
                        className={`absolute inset-x-1.5 bottom-2 rounded-md py-1 text-center font-display text-xs font-extrabold uppercase tracking-wide shadow-lg ${
                          goesAway
                            ? 'bg-slate-900/95 text-slate-200 ring-1 ring-white/25'
                            : 'bg-[#d6a954] text-[#140e04]'
                        }`}
                      >
                        {goesAway
                          ? `↓ ${bury}`
                          : scry.cardIds.length > 1
                            ? `↑ Topo (${place + 1}ª)`
                            : '↑ Topo'}
                      </span>
                    </button>
                    {readIcon(card)}
                  </div>
                  {scry.cardIds.length > 1 && place > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setSequence([i, ...sequence.filter((j) => j !== i)]);
                      }}
                      className="flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border border-[#f2cf84]/40 bg-[#f2cf84]/10 font-display text-xs font-bold text-[#fbeecb] hover:bg-[#f2cf84]/20 active:scale-95"
                    >
                      <ArrowUp className="h-3.5 w-3.5" /> Pôr em 1º
                    </button>
                  )}
                </li>
              )
            );
          })}
        </ul>
      </div>
    );
    footer = (
      <GameButton variant="primary" disabled={busy} onClick={() => onAnswer({ away: scry.cardIds.map((_, i) => Boolean(away[i])), order: sequence })}>
        Confirmar ({staying.length} topo · {scry.cardIds.length - staying.length} {bury.toLowerCase()})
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
              <button type="button" disabled={busy} onClick={() => answer(i)} className="flex min-h-12 flex-1 items-center gap-3 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-left text-[15px] leading-snug text-white hover:border-[#d6a954] active:bg-white/10 disabled:opacity-60">
                {card && (
                  <span className="w-12 shrink-0">
                    <RealMtgCard card={card} size="small" disableHoverZoom />
                  </span>
                )}
                <span>
                  <ManaText text={option.label} />
                </span>
              </button>
              {card && (
                <button
                  type="button"
                  aria-label={`Ler ${card.name}`}
                  onClick={() => onRead(card)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:border-[#f2cf84]"
                >
                  <Info className="h-4 w-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    );
  } else {
    const r = rev!;
    const fits = (card?: CardDef) => card !== undefined && isCardEligibleForHandReveal(card, r.action);
    const any = revCards.some((c) => fits(c.card));
    const canPick = any && r.action !== 'REVEAL_ONLY';
    text = describe(r, state.seats[r.targetSeatId].name, any);

    const showFilters = r.action !== 'OWN_PILE' && revCards.length >= 8;
    const query = search.trim().toLowerCase();
    const visibleCards = showFilters
      ? revCards.filter(({ card }) => {
          if (!card) return false;
          if (typeFilter === 'LAND' && card.type !== 'LAND') return false;
          if (typeFilter === 'CREATURE' && card.type !== 'CREATURE') return false;
          if (typeFilter === 'SPELL' && (card.type === 'LAND' || card.type === 'CREATURE')) return false;
          if (query && !card.name.toLowerCase().includes(query)) return false;
          return true;
        })
      : revCards;

    const tile = ({ id, index, card }: (typeof revCards)[number], choosable: boolean) =>
      card && (
        <li key={`${id}_${index}`} className="relative">
          <button
            type="button"
            aria-label={card.name}
            aria-pressed={choosable ? picked === index : undefined}
            disabled={!choosable}
            onClick={() => {
              if (!choosable || busy) return;
              if (picked === index && canPick) {
                // Second tap on the selected card confirms immediately (MTG Arena style!)
                answer(index);
                return;
              }
              playSfx('CLICK');
              setPicked(index);
            }}
            className={`relative block w-full rounded-[5%] outline outline-[3px] outline-offset-1 transition-transform ${
              picked === index
                ? 'scale-[1.03] outline-[#f2cf84] shadow-[0_0_22px_rgba(242,207,132,0.55)]'
                : 'outline-transparent'
            } ${choosable ? 'hover:outline-white/50 active:scale-[0.98]' : 'opacity-45'}`}
          >
            <RealMtgCard card={card} size="small" disableHoverZoom />
            {picked === index && canPick && (
              <span className="absolute inset-x-1 bottom-1.5 rounded bg-[#d6a954] py-0.5 text-center font-display text-[11px] font-extrabold uppercase text-[#140e04] shadow">
                Toque p/ confirmar
              </span>
            )}
          </button>
          {readIcon(card)}
        </li>
      );

    if (r.action === 'OWN_PILE') {
      const size = r.pileSize ?? 0;
      body = [revCards.slice(0, size), revCards.slice(size)].map((pile, i) => (
        <section key={i} className="space-y-2">
          <GameButton variant="primary" disabled={busy || pile.length === 0} onClick={() => answer(pile[0].index)}>
            Ficar com a pilha {i + 1} ({pile.length})
          </GameButton>
          <ul className={grid}>{pile.map((c) => tile(c, false))}</ul>
        </section>
      ));
    } else {
      body = (
        <div className="space-y-3">
          {showFilters && (
            <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0b101a]/95 p-2 backdrop-blur-md">
              <label className="relative flex min-w-[140px] flex-1 items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar por nome..."
                  className="h-9 w-full rounded-lg border border-white/15 bg-black/50 pl-8 pr-7 text-xs text-white placeholder:text-slate-400 focus:border-[#f2cf84] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setSearch('')}
                    className="absolute right-2 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['ALL', 'Todas'],
                    ['LAND', 'Terrenos'],
                    ['CREATURE', 'Criaturas'],
                    ['SPELL', 'Mágicas'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTypeFilter(k)}
                    className={`h-8 rounded-full border px-2.5 font-display text-[11px] font-bold ${
                      typeFilter === k
                        ? 'border-[#f2cf84] bg-[#f2cf84] text-[#140e04]'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <ul className={grid}>{visibleCards.map((c) => tile(c, fits(c.card)))}</ul>
          {showFilters && visibleCards.length === 0 && (
            <p className="py-4 text-center text-sm text-slate-400">Nenhuma carta encontrada com esse filtro.</p>
          )}
        </div>
      );
      const chosen = picked === null ? undefined : revCards[picked]?.card;
      footer = (
        <>
          {canPick && (
            <GameButton variant="primary" disabled={busy || !chosen} onClick={() => answer(picked)}>
              {chosen ? `Escolher ${chosen.name}` : 'Toque em uma carta (2× confirma)'}
            </GameButton>
          )}
          {(r.optional || !any) && (
            <GameButton disabled={busy} onClick={() => answer(null)}>
              {canPick ? 'Não escolher' : 'Continuar'}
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
        <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-2.5 sm:py-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-extrabold leading-tight text-[#fbeecb] sm:text-xl">{name}</h2>
            <p className="mt-0.5 text-[13.5px] leading-snug text-slate-200 sm:text-[15px]">
              <ManaText text={text} />
            </p>
          </div>
          <GameButton variant="ghost" size="sm" className="shrink-0" onClick={onHide}>
            Ver mesa
          </GameButton>
        </header>
        <div className="space-y-3 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4">{body}</div>
        {footer && (
          <footer className="flex flex-wrap justify-center gap-2 border-t border-white/10 px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
