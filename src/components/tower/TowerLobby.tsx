'use client';

import { useState } from 'react';
import { Check, Dices, Swords } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { COLOR_KEYS, getDeckCoverId, getDeckShape, rateDeck } from '@/engine/deckRating';
import {
  TOWER_MAX_FLOORS,
  TOWER_MAX_RELICS,
  TOWER_OWN_DECK_RELICS,
  TOWER_RELICS_BY_ID,
  TOWER_STARTERS,
  fitTowerDeck,
  getTowerCheckpoints,
  getTowerHeadStart,
  startNewTowerRun,
  startNewTowerRunWithCustomDeck,
  type TowerMetaRecord,
  type TowerPersistedPayload,
} from '@/engine/roguelikeTower';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { DeckEntry } from '@/engine/types';
import { CareerDialog } from '@/components/career/CareerDialog';
import { SectionTitle } from '@/components/career/careerUi';
import { DeckRow, ManaCurve, PowerBadge } from '@/components/deckbuilder/deckUi';
import { getColorsMana } from '@/components/ui/manaTheme';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton } from '@/components/ui/GameControls';
import { PageHero } from '@/components/ui/PageHero';
import { useGameStore } from '@/store/useGameStore';
import { RelicArt } from './towerUi';

type Pick = { kind: 'STARTER'; id: string } | { kind: 'OWN'; id: string };

const sortEntries = (entries: ReadonlyArray<DeckEntry>) => entries.map((e) => `${e.cardId}:${e.qty}`).sort();
const sizeOf = (entries: ReadonlyArray<DeckEntry>) => entries.reduce((sum, e) => sum + e.qty, 0);

export function TowerLobby({ meta, onStart }: { meta: TowerMetaRecord; onStart: (next: TowerPersistedPayload) => void }) {
  const decks = useGameStore((s) => s.decks);
  const checkpoints = getTowerCheckpoints(meta);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [relicId, setRelicId] = useState(TOWER_OWN_DECK_RELICS[0].id);
  const [startFloor, setStartFloor] = useState(1);

  const starter = picked?.kind === 'STARTER' ? TOWER_STARTERS.find((s) => s.id === picked.id) : undefined;
  const own = picked?.kind === 'OWN' ? decks.find((d) => d.id === picked.id) : undefined;
  const entries = fitTowerDeck(starter?.entries ?? own?.entries ?? []);
  const adjusted = own && JSON.stringify(sortEntries(own.entries)) !== JSON.stringify(sortEntries(entries));
  const open = (next: Pick) => {
    playSfx('CLICK');
    setPicked(next);
  };

  return (
    <div className="space-y-7">
      <PageHero
        art="Nicol Bolas, Dragon-God"
        title="Torre do Éter"
        description="Cem andares, uma vida só. Cada vitória dá uma carta para o deck e moedas para a loja. Se você cair, a escalada termina."
      >
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {(
            [
              ['Melhor andar', `${meta.bestFloor}/${TOWER_MAX_FLOORS}`],
              ['Recorde de pontos', meta.bestScore.toLocaleString('pt-BR')],
              ['Escaladas', String(meta.totalRuns)],
              ['Torres vencidas', String(meta.towersConquered)],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-[#f2cf84]">{value}</dd>
              <dt className="text-[13px] text-slate-300">{label}</dt>
            </div>
          ))}
        </dl>
      </PageHero>

      <section className="grid gap-x-8 gap-y-4 text-sm leading-relaxed text-slate-300 md:grid-cols-3">
        <p>
          <strong className="block font-display text-[15px] text-[#f2cf84]">A vida não volta sozinha</strong>
          O que sobrar no fim do duelo é o que você leva para o próximo andar. Vencer cura um pouco, e a loja vende poções.
        </p>
        <p>
          <strong className="block font-display text-[15px] text-[#f2cf84]">Relíquias mudam a escalada</strong>
          São até {TOWER_MAX_RELICS} ao mesmo tempo. Dá para vender uma pela metade do preço e abrir espaço.
        </p>
        <p>
          <strong className="block font-display text-[15px] text-[#f2cf84]">Chefes a cada dez andares</strong>
          Depois de vencer um chefe, você pode começar a próxima escalada do andar seguinte.
        </p>
      </section>

      <section>
        <SectionTitle
          aside={
            <button
              type="button"
              onClick={() => open({ kind: 'STARTER', id: TOWER_STARTERS[Math.floor(Math.random() * TOWER_STARTERS.length)].id })}
              className="inline-flex items-center gap-1.5 py-1 font-semibold text-[#f2cf84] hover:text-white"
            >
              <Dices className="h-4 w-4" /> Sortear um
            </button>
          }
        >
          Escolha um deck inicial
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {TOWER_STARTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => open({ kind: 'STARTER', id: item.id })}
              data-mana={getColorsMana(item.colors)}
              className="art-tile flex h-60 flex-col justify-end p-2.5 text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getScryfallCardImageUrl(item.signatureCardId, 'art_crop') ?? undefined} alt="" loading="lazy" decoding="async" className="art-tile-img" />
              <span className="mb-1.5 flex gap-1 px-1 sm:hidden">
                {item.colors.map((color) => (
                  <MtgManaIcon key={color} color={color} size="md" />
                ))}
              </span>
              <span className="mtg-plate font-display text-base font-bold sm:text-lg">
                {item.name}
                <span className="hidden shrink-0 gap-0.5 sm:flex">
                  {item.colors.map((color) => (
                    <MtgManaIcon key={color} color={color} size="md" />
                  ))}
                </span>
              </span>
              <span className="mt-2 px-1 text-[13px] leading-snug text-slate-200 sm:min-h-9">{item.subtitle}</span>
              <span className="mt-1 px-1 text-[13px] text-[#f2cf84]">{item.difficultyLabel}</span>
            </button>
          ))}
        </div>
      </section>

      {decks.length > 0 && (
        <section>
          <SectionTitle aside="Um deck maior demora mais para achar as cartas novas">Ou suba com um deck seu</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {decks.map((deck) => {
              const cover = getDeckCoverId(deck.entries);
              const { pips } = getDeckShape(deck.entries);
              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => open({ kind: 'OWN', id: deck.id })}
                  className="flex items-center gap-3 mtg-frame p-2.5 text-left hover:brightness-125"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={(cover && getScryfallCardImageUrl(cover, 'art_crop')) || '/mtg-card-back.webp'} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded-md object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[15px] font-bold text-white">{deck.name}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-[13px] text-slate-400">
                      {COLOR_KEYS.filter((color) => pips[color] > 0).map((color) => (
                        <MtgManaIcon key={color} color={color} size="sm" />
                      ))}
                      {sizeOf(deck.entries)} cartas
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {picked && (starter || own) && (
        <CareerDialog title={starter?.name ?? own?.name ?? ''} onClose={() => setPicked(null)} wide>
          <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <PowerBadge value={rateDeck(entries, sizeOf(entries)).overall} />
                <span className="text-sm text-slate-300">{sizeOf(entries)} cartas</span>
              </div>
              {adjusted && (
                <p className="mt-3 text-[13px] leading-snug text-amber-200">
                  A Torre segue a lista do Legacy e pede 40 cartas. Ajustamos as cópias, os terrenos e as cartas banidas deste deck só para a escalada.
                </p>
              )}
              <div className="my-4">
                <ManaCurve curve={getDeckShape(entries).curve} />
              </div>
              <ul className="max-h-[38vh] space-y-1 overflow-y-auto [scrollbar-width:thin]">
                {[...entries]
                  .map((e) => ({ card: CARDS_BY_ID.get(e.cardId), qty: e.qty }))
                  .sort((a, b) => Number(a.card?.type === 'LAND') - Number(b.card?.type === 'LAND') || (a.card?.cmc ?? 0) - (b.card?.cmc ?? 0))
                  .map(({ card, qty }) => card && <DeckRow key={card.id} card={card} qty={qty} />)}
              </ul>
            </div>

            <div className="space-y-6">
              <section>
                <h3 className="mb-2 font-display text-base font-bold text-[#f6e4ba]">{starter ? 'Relíquia deste deck' : 'Escolha a primeira relíquia'}</h3>
                <div className="space-y-2">
                  {(starter ? [starter.startingRelicId] : TOWER_OWN_DECK_RELICS.map((r) => r.id)).map((id) => {
                    const relic = TOWER_RELICS_BY_ID.get(id);
                    if (!relic) return null;
                    const on = Boolean(own) && relicId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={Boolean(starter)}
                        aria-pressed={on}
                        onClick={() => setRelicId(id)}
                        className={`flex w-full items-center gap-3 rounded-lg bg-white/[0.04] p-2 text-left ring-1 ${on ? 'ring-2 ring-[#f2cf84]' : 'ring-white/10 enabled:hover:ring-white/40'}`}
                      >
                        <RelicArt relicId={id} className="h-14 w-16 shrink-0 rounded-md" />
                        <span className="min-w-0 flex-1">
                          <strong className="block font-display text-sm text-white">{relic.name}</strong>
                          <span className="block text-[13px] leading-snug text-slate-300">{relic.description}</span>
                        </span>
                        {on && <Check className="h-5 w-5 shrink-0 text-[#f2cf84]" />}
                      </button>
                    );
                  })}
                </div>
              </section>

              {checkpoints.length > 1 && (
                <section>
                  <h3 className="mb-2 font-display text-base font-bold text-[#f6e4ba]">Começar de onde</h3>
                  <div className="flex flex-wrap gap-2">
                    {checkpoints.map((floor) => (
                      <button
                        key={floor}
                        type="button"
                        aria-pressed={startFloor === floor}
                        onClick={() => setStartFloor(floor)}
                        className={`h-11 rounded-lg px-4 font-display text-sm font-bold ${startFloor === floor ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'}`}
                      >
                        Andar {floor}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[13px] text-slate-300">
                    {startFloor === 1
                      ? 'A escalada completa, que dá a maior pontuação.'
                      : `Você recebe ${getTowerHeadStart(startFloor).picks} escolhas de carta, ${getTowerHeadStart(startFloor).coins} moedas extras e passa na loja antes de subir. Os pontos começam do zero.`}
                  </p>
                </section>
              )}

              <GameButton
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  onStart(
                    starter
                      ? startNewTowerRun(starter.id, startFloor)
                      : startNewTowerRunWithCustomDeck(own!.name, own!.entries, relicId, startFloor)
                  );
                }}
              >
                <Swords className="h-4 w-4" />
                Começar a escalada
              </GameButton>
            </div>
          </div>
        </CareerDialog>
      )}
    </div>
  );
}
