'use client';

import { useState } from 'react';
import { Coins, Heart, Layers, RotateCcw, Save, Trash2 } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getDeckShape, rateDeck } from '@/engine/deckRating';
import {
  TOWER_MAX_FLOORS,
  TOWER_MAX_RELICS,
  TOWER_RELICS_BY_ID,
  computeRelicTotals,
  getTowerEncounter,
  getTowerRelicSaleValue,
  type TowerRunState,
} from '@/engine/roguelikeTower';
import { playSfx } from '@/engine/sfx';
import type { DeckEntry } from '@/engine/types';
import { CareerDialog } from '@/components/career/CareerDialog';
import { PANEL, ProgressBar } from '@/components/career/careerUi';
import { DeckRow, ManaCurve, PowerBadge } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { RELIC_RARITY, RelicArt } from './towerUi';

export const towerDeckSize = (entries: ReadonlyArray<DeckEntry>) => entries.reduce((sum, e) => sum + e.qty, 0);

export function TowerHud({
  run,
  onSellRelic,
  onSaveDeck,
  onLeave,
}: {
  run: TowerRunState;
  onSellRelic: (relicId: string) => void;
  onSaveDeck: () => void;
  onLeave: () => void;
}) {
  const [showDeck, setShowDeck] = useState(false);
  const [relicId, setRelicId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const totals = computeRelicTotals(run.relicIds);
  const relic = relicId ? TOWER_RELICS_BY_ID.get(relicId) : undefined;
  const stratum = getTowerEncounter(run.floor).stratumName;

  return (
    <header className={`${PANEL} space-y-4`}>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#fbeecb]">
            Andar {run.floor}
            <span className="text-base font-bold text-slate-400"> de {TOWER_MAX_FLOORS}</span>
          </h1>
          <p className="text-[13px] text-slate-300">
            {stratum}, com {run.starterName}
          </p>
        </div>

        <div className="w-44">
          <p className="mb-1.5 flex items-center gap-1.5 text-sm text-white">
            <Heart className="h-4 w-4 fill-rose-400 text-rose-400" aria-hidden="true" />
            <strong className="font-display tabular-nums">{run.hp}</strong>
            <span className="text-slate-400">de {run.maxHp} de vida</span>
          </p>
          <ProgressBar value={run.hp} max={run.maxHp} label="Vida" color="#fb7185" />
        </div>

        <p className="text-sm text-slate-400" title="A cada 25 moedas guardadas você ganha 3 extras por vitória, até 15">
          <strong className="flex items-center gap-1.5 font-display text-xl tabular-nums text-[#f2cf84]">
            <Coins className="h-5 w-5" aria-hidden="true" />
            {run.coins}
          </strong>
          moedas
        </p>
        <p className="text-sm text-slate-400">
          <strong className="block font-display text-xl tabular-nums text-white">{run.score.toLocaleString('pt-BR')}</strong>
          pontos, vezes {totals.mult.toLocaleString('pt-BR')}
        </p>

        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <GameButton onClick={() => setShowDeck(true)}>
            <Layers className="h-4 w-4" /> Deck ({towerDeckSize(run.deckEntries)})
          </GameButton>
          <GameButton variant="ghost" onClick={onLeave}>
            <RotateCcw className="h-4 w-4" /> Desistir
          </GameButton>
        </div>
      </div>

      <ul aria-label="Relíquias" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0">
        {Array.from({ length: TOWER_MAX_RELICS }, (_, index) => {
          const id = run.relicIds[index];
          const item = id ? TOWER_RELICS_BY_ID.get(id) : undefined;
          return (
            <li key={index} className="w-48 shrink-0 sm:w-auto">
              {item ? (
                <button
                  type="button"
                  onClick={() => setRelicId(item.id)}
                  className="flex h-14 w-full items-center gap-2.5 overflow-hidden rounded-lg bg-[#171c27] pr-2 text-left ring-1 ring-white/10 hover:ring-[#f2cf84]/70"
                >
                  <RelicArt relicId={item.id} className="h-14 w-14 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[13px] font-bold text-white">{item.name}</span>
                    <span className="block truncate text-[13px] text-slate-300">{item.shortTag}</span>
                  </span>
                </button>
              ) : (
                <span className="flex h-14 items-center justify-center rounded-lg border border-dashed border-white/15 text-[13px] text-slate-500">
                  Espaço livre
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {showDeck && (
        <CareerDialog title="Deck da escalada" onClose={() => setShowDeck(false)} wide>
          <TowerDeck run={run} />
          <GameButton
            className="mt-5"
            disabled={saved}
            onClick={() => {
              onSaveDeck();
              setSaved(true);
            }}
          >
            <Save className="h-4 w-4" /> {saved ? 'Salvo em Decks' : 'Guardar uma cópia em Decks'}
          </GameButton>
        </CareerDialog>
      )}

      {relic && (
        <CareerDialog title={relic.name} onClose={() => setRelicId(null)}>
          <RelicArt relicId={relic.id} className="h-52 w-full rounded-lg" />
          <p className="mt-3 text-[13px]" style={{ color: RELIC_RARITY[relic.rarity].color }}>
            {RELIC_RARITY[relic.rarity].label}
          </p>
          <p className="mt-1 text-[15px] leading-relaxed text-slate-100">{relic.description}</p>
          {relic.reviveOnce && run.reviveUsed && <p className="mt-2 text-sm text-rose-200">Já foi usada nesta escalada.</p>}
          {run.active && (
            <GameButton
              className="mt-5"
              onClick={() => {
                playSfx('CLICK');
                onSellRelic(relic.id);
                setRelicId(null);
              }}
            >
              <Coins className="h-4 w-4" /> Vender por {getTowerRelicSaleValue(relic.id)} moedas
            </GameButton>
          )}
        </CareerDialog>
      )}
    </header>
  );
}

/** Deck list with its strength; with `onRemove`, each line takes one copy out. */
export function TowerDeck({ run, onRemove }: { run: TowerRunState; onRemove?: (cardId: string) => void }) {
  const size = towerDeckSize(run.deckEntries);
  const rows = run.deckEntries
    .map((e) => ({ card: CARDS_BY_ID.get(e.cardId), qty: e.qty }))
    .sort((a, b) => Number(a.card?.type === 'LAND') - Number(b.card?.type === 'LAND') || (a.card?.cmc ?? 0) - (b.card?.cmc ?? 0));
  const rating = rateDeck(run.deckEntries, size);
  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr]">
      <div className="space-y-4">
        <PowerBadge value={rating.overall} />
        <ManaCurve curve={getDeckShape(run.deckEntries).curve} />
        {rating.tips.slice(0, 2).map((tip) => (
          <p key={tip} className="text-[13px] leading-snug text-amber-200">
            {tip}
          </p>
        ))}
      </div>
      <ul className="grid content-start gap-1 sm:grid-cols-2">
        {rows.map(
          ({ card, qty }) =>
            card && (
              <DeckRow
                key={card.id}
                card={card}
                qty={qty}
                onRemove={onRemove && (() => onRemove(card.id))}
                actions={onRemove && <Trash2 className="mx-2 h-4 w-4 text-rose-300" aria-hidden="true" />}
              />
            )
        )}
      </ul>
    </div>
  );
}
