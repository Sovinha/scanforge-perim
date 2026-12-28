'use client';

import { useMemo, useState } from 'react';
import { LogOut, Swords, Undo2, Wand2 } from 'lucide-react';
import {
  DRAFT_MIN_DECK_SIZE,
  buildLimitedDeck,
  getDraftDeckEntries,
  splitDraftDeck,
  updateDraftMainDeck,
  type BoosterDraftState,
  type DraftPersistedPayload,
} from '@/engine/boosterDraft';
import { CARDS_BY_ID } from '@/engine/catalog';
import { isBasicLandId } from '@/engine/collection';
import { rateDeck, rebalanceBasicLands } from '@/engine/deckRating';
import { playSfx } from '@/engine/sfx';
import type { CardDef, DeckEntry } from '@/engine/types';
import { DeckEditor } from '@/components/deckbuilder/DeckEditor';
import { GameButton } from '@/components/ui/GameControls';

const MAX_BASICS = 25;

/** The 40 card table: same editor as the rest of the site, fed by the drafted pool. */
export function DraftDeck({
  draft,
  onChange,
  onReady,
  onLeave,
}: {
  draft: BoosterDraftState;
  onChange: (next: DraftPersistedPayload) => void;
  onReady: () => void;
  onLeave: () => void;
}) {
  const [undo, setUndo] = useState<DeckEntry[] | null>(null);
  const [note, setNote] = useState('');
  const playing = draft.rounds.some((r) => r.result || r.playerGamesWon + r.botGamesWon > 0);

  const { owned, pool } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of draft.playerPool) if (!isBasicLandId(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
    return {
      owned: counts,
      pool: [...counts.keys()].map((id) => CARDS_BY_ID.get(id)).filter((c): c is CardDef => Boolean(c)),
    };
  }, [draft.playerPool]);

  const entries = useMemo(() => getDraftDeckEntries(draft), [draft]);
  const size = entries.reduce((sum, e) => sum + e.qty, 0);
  const limitOf = (id: string) => (isBasicLandId(id) ? MAX_BASICS : (owned.get(id) ?? 0));

  const save = (next: DeckEntry[]) => {
    const { mainNonLands, basicLands } = splitDraftDeck(next);
    onChange(updateDraftMainDeck(mainNonLands, basicLands));
  };
  const replace = (next: DeckEntry[], message: string) => {
    setUndo(entries);
    setNote(message);
    save(next);
  };
  const change = (id: string, delta: number) => {
    const have = entries.find((e) => e.cardId === id)?.qty ?? 0;
    const qty = Math.max(0, Math.min(limitOf(id), have + delta));
    if (qty === have) return;
    setNote('');
    save(have === 0 ? [...entries, { cardId: id, qty }] : entries.map((e) => (e.cardId === id ? { ...e, qty } : e)).filter((e) => e.qty > 0));
  };

  return (
    <DeckEditor
      pool={pool}
      entries={entries}
      targetSize={DRAFT_MIN_DECK_SIZE}
      limitOf={limitOf}
      ownedOf={(id) => owned.get(id) ?? 0}
      onAdd={(id) => change(id, 1)}
      onRemove={(id) => change(id, -1)}
      onAutoLands={() => replace(rebalanceBasicLands(entries, DRAFT_MIN_DECK_SIZE), 'Terrenos acertados pelas cores do deck.')}
      deckTitle={
        <>
          <h1 className="font-display text-lg font-bold text-[#fbeecb]">Deck do draft</h1>
          <p className="text-[13px] text-slate-400">Pelo menos {DRAFT_MIN_DECK_SIZE} cartas, sem limite de cópias. O que sobrar vira reserva.</p>
        </>
      }
      deckTools={
        <div className="space-y-2">
          <GameButton
            variant="primary"
            size="lg"
            className="w-full"
            disabled={size < DRAFT_MIN_DECK_SIZE}
            onClick={() => {
              playSfx('PORTAL');
              onReady();
            }}
          >
            <Swords className="h-4 w-4" />
            {size < DRAFT_MIN_DECK_SIZE ? `Faltam ${DRAFT_MIN_DECK_SIZE - size} cartas` : playing ? 'Voltar às partidas' : 'Ir para as partidas'}
          </GameButton>
          <div className="flex flex-wrap gap-2">
            <GameButton
              className="flex-1"
              onClick={() => {
                const next = buildLimitedDeck(draft.playerPool);
                const before = rateDeck(entries, DRAFT_MIN_DECK_SIZE).overall;
                const after = rateDeck(next, DRAFT_MIN_DECK_SIZE).overall;
                if (after <= before) setNote('Esse já é o deck mais forte que dá para montar.');
                else replace(next, `Deck montado: força ${before} para ${after}.`);
              }}
            >
              <Wand2 className="h-4 w-4" /> Montar o melhor
            </GameButton>
            {undo && (
              <GameButton
                variant="ghost"
                onClick={() => {
                  save(undo);
                  setUndo(null);
                  setNote('Deck anterior de volta.');
                }}
              >
                <Undo2 className="h-4 w-4" /> Desfazer
              </GameButton>
            )}
            <GameButton variant="ghost" onClick={onLeave} aria-label="Sair do evento" title="Sair do evento">
              <LogOut className="h-4 w-4" />
            </GameButton>
          </div>
          <p role="status" className="text-[13px] text-emerald-300 empty:hidden">
            {note}
          </p>
        </div>
      }
    />
  );
}
