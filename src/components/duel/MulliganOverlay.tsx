'use client';

import type { MouseEvent, PointerEvent } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import {
  getCardsToBottomForMulligan,
  getProducibleManaColors,
  type ArenaDuelState,
} from '@/engine/arenaDuel';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import type { CardDef, ManaColor } from '@/engine/types';
import { GameButton } from '@/components/ui/GameControls';
import { MtgManaIcon } from './MtgManaIcon';
import { RealMtgCard } from './RealMtgCard';

interface MulliganOverlayProps {
  arena: ArenaDuelState;
  /** Hand ids chosen to go to the bottom. */
  picked: string[];
  onPick: (handId: string) => void;
  onMulligan: () => void;
  onKeep: (bottom?: string[]) => void;
  /** With a side, only the text shows there while the mouse is over the card; without it, the card opens to be read. */
  onRead: (card: CardDef | null, textSide?: 'left' | 'right') => void;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  isTouch: boolean;
  /** True right after a drag or a long press, when the click must do nothing. */
  shouldIgnoreClick: () => boolean;
}

/** What the hand can do early, in the words a player would use to judge it. */
function readHand(cards: CardDef[]) {
  const lands = cards.filter((c) => c.type === 'LAND');
  const spells = cards.filter((c) => c.type !== 'LAND');
  const colors = [...new Set(lands.flatMap((c) => getProducibleManaColors(c)))].filter((c) => c !== 'C') as ManaColor[];
  const early = spells.filter((c) => c.cmc <= 3 && (lands.length === 0 || c.colors.every((x) => x === 'C' || colors.includes(x))));
  const verdict =
    lands.length <= 1
      ? { tone: 'text-rose-300', text: 'Poucos terrenos: arriscado' }
      : lands.length >= 6
        ? { tone: 'text-rose-300', text: 'Terrenos demais' }
        : early.length === 0
          ? { tone: 'text-amber-200', text: 'Nada para jogar cedo' }
          : lands.length === 2 || lands.length === 5
            ? { tone: 'text-amber-200', text: 'Dá para jogar' }
            : { tone: 'text-emerald-300', text: 'Boa mão' };
  return { lands: lands.length, spells: spells.length, colors, early: early.length, verdict };
}

/** Opening hand: the cards large and fanned, what the hand can do, and the price of a new one. */
export function MulliganOverlay({ arena, picked, onPick, onMulligan, onKeep, onRead, onPointerDown, isTouch, shouldIgnoreClick }: MulliganOverlayProps) {
  const { status, playerMulligans, cardsToBottom, freeMulliganAvailable } = arena.mulligan;
  const hand = arena.seats.PLAYER.hand.flatMap((id) => {
    const card = CARDS_BY_ID.get(extractCardId(id));
    return card ? [{ id, card }] : [];
  });
  const choosing = status === 'PLAYER_BOTTOM';
  const info = readHand(hand.map((h) => h.card));
  const nextBottom = getCardsToBottomForMulligan(playerMulligans + 1, freeMulliganAvailable);
  const starts = arena.startingSeatId === 'PLAYER';
  const middle = (hand.length - 1) / 2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mão inicial"
      onPointerDownCapture={onPointerDown}
      onContextMenu={(e: MouseEvent) => isTouch && e.preventDefault()}
      className="pregame-stage"
    >
      <div className="flex w-full max-w-6xl flex-col items-center gap-4 sm:gap-6">
        <div className="text-center">
          <h3 className="font-display text-2xl font-extrabold text-[#fbeecb] sm:text-4xl">
            {choosing ? `Escolha ${cardsToBottom} para o fundo do grimório` : 'Sua mão inicial'}
          </h3>
          <p className="mt-1 text-[15px] text-slate-200">
            {choosing
              ? `Toque nas cartas que você não quer agora. ${picked.length} de ${cardsToBottom} escolhida${picked.length === 1 ? '' : 's'}.`
              : starts
                ? 'Você joga primeiro e não compra no turno 1.'
                : `${arena.seats[arena.startingSeatId]?.name} começa. Você compra uma carta no seu primeiro turno.`}
          </p>
        </div>

        <ul key={playerMulligans} className="opening-hand" aria-label="Cartas da mão inicial">
          {hand.map(({ id, card }, i) => {
            const out = picked.includes(id);
            return (
              <li
                key={id}
                className="opening-card"
                style={{ ['--tilt' as string]: `${(i - middle) * 3}deg`, ['--drop' as string]: `${(i - middle) ** 2 * 3}px`, animationDelay: `${i * 70}ms` }}
              >
                <button
                  type="button"
                  data-opening-card={card.id}
                  aria-pressed={choosing ? out : undefined}
                  aria-label={card.name}
                  onMouseEnter={() => onRead(card, i < middle ? 'right' : 'left')}
                  onMouseLeave={() => onRead(null)}
                  onClick={() => {
                    if (shouldIgnoreClick()) return;
                    if (choosing) onPick(id);
                    else if (isTouch) onRead(card);
                  }}
                  className={`relative block w-full rounded-[4.5%] transition duration-200 ${
                    out ? 'translate-y-3 opacity-45 ring-2 ring-rose-400' : 'hover:-translate-y-3'
                  } ${choosing ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <RealMtgCard card={card} size="normal" />
                  {out && (
                    <span className="absolute inset-x-1 bottom-2 rounded bg-rose-700 py-0.5 text-center font-display text-[13px] font-bold text-white">Vai ao fundo</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {!choosing && (
          <dl className="mtg-frame flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 px-5 py-2.5 text-[15px] text-slate-200">
            <div className={`font-display font-bold ${info.verdict.tone}`}>
              <dt className="sr-only">Avaliação</dt>
              <dd>{info.verdict.text}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>{info.lands === 1 ? 'Terreno' : 'Terrenos'}</dt>
              <dd className="font-bold text-white">{info.lands}</dd>
              {info.colors.map((c) => <MtgManaIcon key={c} color={c} size="sm" />)}
            </div>
            <div className="flex gap-1.5">
              <dt>{info.spells === 1 ? 'Mágica' : 'Mágicas'}</dt>
              <dd className="font-bold text-white">{info.spells}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Para jogar até o turno 3</dt>
              <dd className="font-bold text-white">{info.early}</dd>
            </div>
          </dl>
        )}

        {choosing ? (
          <GameButton variant="primary" size="lg" disabled={picked.length !== cardsToBottom} onClick={() => onKeep(picked)}>
            <Check className="h-5 w-5" /> Confirmar ({picked.length}/{cardsToBottom})
          </GameButton>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <GameButton size="lg" disabled={playerMulligans >= 6} onClick={onMulligan}>
                <RefreshCw className="h-5 w-5" /> Mulligan
              </GameButton>
              <GameButton variant="primary" size="lg" onClick={() => onKeep()}>
                <Check className="h-5 w-5" /> Manter {7 - cardsToBottom}
              </GameButton>
            </div>
            <p className="text-center text-sm text-slate-300">
              {cardsToBottom > 0 && `Ao manter, você escolhe ${cardsToBottom} para o fundo. `}
              {playerMulligans >= 6
                ? 'Não dá mais para trocar a mão.'
                : nextBottom === 0
                  ? 'O próximo mulligan é grátis: 7 cartas novas.'
                  : `O próximo mulligan traz 7 cartas novas e você fica com ${7 - nextBottom}.`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
