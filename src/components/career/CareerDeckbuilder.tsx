'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, Crown, Undo2, Wand2 } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { isBasicLandId } from '@/engine/collection';
import {
  applyDeckSwap,
  autoBuildDeck,
  getDeckTargetSize,
  rateDeck,
  rebalanceBasicLands,
  suggestDeckSwaps,
} from '@/engine/deckRating';
import { fitsCommander, isLegalCommanderCard, MTG_FORMATS_BY_ID, validateDeckForFormat } from '@/engine/formats';
import {
  getCareerDeckName,
  getCareerDeckSlot,
  getCareerSellableCopies,
  getRecycleGoldForCard,
  removeCareerCommander,
  sellCareerCard,
  setCareerCommander,
  type CareerSave,
} from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import type { CardDef, DeckEntry } from '@/engine/types';
import { DeckEditor } from '@/components/deckbuilder/DeckEditor';
import { CardArt, StepButton } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { Gold } from './careerUi';

interface CareerDeckbuilderProps {
  save: CareerSave;
  onSave: (save: CareerSave) => void;
  notify: (message: string) => void;
}

const MAX_BASICS = 40;

export function CareerDeckbuilder({ save, onSave, notify }: CareerDeckbuilderProps) {
  const [undo, setUndo] = useState<DeckEntry[] | null>(null);
  const format = MTG_FORMATS_BY_ID.get(save.formatId);
  const target = getDeckTargetSize(save.formatId);
  const maxCopies = format?.maxCopies ?? 4;
  const entries = save.deck.entries;
  const isCommander = save.formatId === 'COMMANDER';
  const commander = save.deck.commanderCardId ? CARDS_BY_ID.get(save.deck.commanderCardId) : undefined;

  const options = useMemo(
    () => ({ owned: save.collection, formatId: save.formatId, commanderCardId: save.deck.commanderCardId }),
    [save.collection, save.formatId, save.deck.commanderCardId]
  );
  const pool = useMemo(
    () =>
      Object.entries(save.collection)
        .filter(([, qty]) => qty > 0)
        .map(([id]) => CARDS_BY_ID.get(id))
        .filter((c): c is CardDef => Boolean(c) && c!.id !== save.deck.commanderCardId)
        .filter((c) => !save.deck.commanderCardId || fitsCommander(c.id, save.deck.commanderCardId)),
    [save.collection, save.deck.commanderCardId]
  );
  const swaps = useMemo(() => suggestDeckSwaps(entries, options), [entries, options]);
  const problems = useMemo(
    () =>
      new Map([
        ...entries.filter((e) => save.deck.commanderCardId && !fitsCommander(e.cardId, save.deck.commanderCardId)).map((e): [string, string] => [e.cardId, 'Tem cor que o comandante não tem.']),
        ...validateDeckForFormat(entries, save.formatId).violations.map((v): [string, string] => [v.cardId, v.reasonPt]),
      ]),
    [entries, save.formatId, save.deck.commanderCardId]
  );

  const setEntries = (next: DeckEntry[], keepUndo = false) => {
    if (!keepUndo) setUndo(null);
    onSave({ ...save, deck: { ...save.deck, entries: next } });
  };
  const change = (cardId: string, delta: number) => {
    const have = entries.find((e) => e.cardId === cardId)?.qty ?? 0;
    const qty = Math.max(0, Math.min(limitOf(cardId), have + delta));
    if (delta > 0 && qty === have) return;
    const rest = entries.filter((e) => e.cardId !== cardId);
    setEntries(have === 0 ? [...entries, { cardId, qty }] : qty === 0 ? rest : entries.map((e) => (e.cardId === cardId ? { ...e, qty } : e)));
  };
  const limitOf = (cardId: string) =>
    isBasicLandId(cardId) ? MAX_BASICS : Math.min(maxCopies, save.collection[cardId] ?? 0);
  const replace = (next: DeckEntry[], message: string) => {
    setUndo(entries);
    setEntries(next, true);
    playSfx('QUEST_CLAIM');
    notify(message);
  };

  const chooseCommander = (card: CardDef) => {
    playSfx('QUEST_CLAIM');
    setUndo(null);
    onSave(setCareerCommander(save, card.id));
    notify(`${card.name} agora é o comandante.`);
  };

  return (
    <DeckEditor
      pool={pool}
      entries={entries}
      targetSize={target}
      showPower={false}
      limitOf={limitOf}
      ownedOf={(id) => save.collection[id] ?? 0}
      onAdd={(id) => change(id, 1)}
      onRemove={(id) => change(id, -1)}
      onAutoLands={() => replace(rebalanceBasicLands(entries, target), 'Terrenos acertados pelas cores do deck.')}
      emptyText="Sua coleção está vazia. Abra boosters para conseguir cartas."
      warningOf={(id) => problems.get(id)}
      commander={commander}
      onRemoveCommander={isCommander ? () => onSave(removeCareerCommander(save)) : undefined}
      rowActions={(card) =>
        isCommander && isLegalCommanderCard(card.id) ? (
          <StepButton label={`Fazer de ${card.name} o comandante`} onClick={() => chooseCommander(card)}>
            <Crown className="h-4 w-4" />
          </StepButton>
        ) : null
      }
      tokenArts={save.deck.tokenArts}
      onTokenArts={(tokenArts) => onSave({ ...save, deck: { ...save.deck, tokenArts } })}
      deckTitle={
        <>
          <h1 className="truncate font-display text-lg font-bold text-[#fbeecb]">{getCareerDeckName(save.deck, getCareerDeckSlot(save))}</h1>
          <p className="text-[13px] text-slate-400">
            {format?.label ?? save.formatId}, até {maxCopies} {maxCopies === 1 ? 'cópia' : 'cópias'}. Salva sozinho.
          </p>

        </>
      }
      deckTools={
        <>
          <div className="flex flex-wrap gap-2">
            <GameButton
              variant="arcane"
              className="flex-1"
              onClick={() => {
                if (isCommander && !commander) {
                  notify('Escolha o comandante primeiro: toque numa criatura lendária e em Fazer comandante.');
                  return;
                }
                const next = autoBuildDeck(options);
                const before = rateDeck(entries, target).overall;
                const after = rateDeck(next, target).overall;
                if (after <= before) notify('Seu deck já está bem montado com essa coleção.');
                else replace(next, 'Deck montado com as melhores cartas da sua coleção.');
              }}
            >
              <Wand2 className="h-4 w-4" /> Montar o melhor
            </GameButton>
            {undo && (
              <GameButton
                variant="ghost"
                onClick={() => {
                  setEntries(undo);
                  notify('Deck anterior de volta.');
                }}
              >
                <Undo2 className="h-4 w-4" /> Desfazer
              </GameButton>
            )}
          </div>
          {swaps.length > 0 && (
            <div>
              <h2 className="mb-1.5 text-[13px] font-semibold text-emerald-300">Trocas que melhoram o deck</h2>
              <ul className="space-y-1">
                {swaps.map((swap) => {
                  const incoming = CARDS_BY_ID.get(swap.inId);
                  const outgoing = CARDS_BY_ID.get(swap.outId);
                  if (!incoming || !outgoing) return null;
                  return (
                    <li key={swap.inId}>
                      <button
                        type="button"
                        data-peek-id={swap.inId}
                        onClick={() => replace(applyDeckSwap(entries, swap), `${incoming.name} entrou no lugar de ${outgoing.name}.`)}
                        className="flex w-full items-center gap-2 rounded-lg bg-emerald-950/50 p-1.5 text-left text-[13px] ring-1 ring-emerald-400/25 transition hover:ring-emerald-300"
                      >
                        <CardArt card={incoming} className="h-8 w-11 rounded" />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate font-semibold text-white">{incoming.name}</span>
                          <span className="block truncate text-slate-400">no lugar de {outgoing.name}</span>
                        </span>
                        <span className="font-display text-xs font-bold text-emerald-300">Trocar</span>
                        <ArrowRight className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      }
      inspectorExtra={(card) => {
        const spare = getCareerSellableCopies(save, card.id);
        return (
          <>
            {isCommander && card.id !== commander?.id && isLegalCommanderCard(card.id) && (
              <GameButton onClick={() => chooseCommander(card)}>
                <Crown className="h-4 w-4" /> Fazer comandante
              </GameButton>
            )}
            {!isBasicLandId(card.id) && spare > 0 && (
              <GameButton
                variant="secondary"
                onClick={() => {
                  onSave(sellCareerCard(save, card.id));
                  playSfx('QUEST_CLAIM');
                  notify(`${card.name} vendida.`);
                }}
              >
                Vender uma por <Gold value={getRecycleGoldForCard(card.id)} />
              </GameButton>
            )}
          </>
        );
      }}
    />
  );
}
