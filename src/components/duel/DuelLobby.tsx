'use client';

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, History, Lock, PackageOpen, Star, Swords } from 'lucide-react';
import { DIFFICULTY_CONFIGS, type ArenaFormat, type DuelDifficulty } from '@/engine/arenaDuel';
import { CARDS_BY_ID } from '@/engine/catalog';
import { COLOR_KEYS, getDeckCoverId, getDeckShape, rateDeck } from '@/engine/deckRating';
import type { MtgFormatDef, MtgFormatId } from '@/engine/formats';
import type { MatchSeriesFormat } from '@/engine/matchSeries';
import { getPlayerPortraitUrl } from '@/engine/playerAvatar';
import type { RankedStatus } from '@/engine/ranked';
import { getPlaymatArtUrl, getRivalPortraitUrl, getScryfallArtCropByExactName, getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { DeckArchetype, NpcDef } from '@/engine/types';
import { PANEL, ProgressBar, SectionTitle } from '@/components/career/careerUi';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { MtgManaIcon } from './MtgManaIcon';
import type { PlaymatTheme } from './PlaymatBackdrop';

export type LobbyRules = 'OFFICIAL_MTG' | 'SCANFORGE_HYBRID';

const TABLES: ReadonlyArray<{ id: ArenaFormat; label: string; detail: string }> = [
  { id: '1V1', label: 'Um contra um', detail: 'Você e um rival.' },
  { id: '2V2', label: 'Duplas', detail: 'Você e um aliado contra dois.' },
  { id: 'FFA4', label: 'Quatro jogadores', detail: 'Todos contra todos.' },
];

const SERIES: ReadonlyArray<{ id: MatchSeriesFormat; label: string }> = [
  { id: 'BO1', label: 'Uma partida' },
  { id: 'BO3', label: 'Melhor de 3' },
  { id: 'BO5', label: 'Melhor de 5' },
];

const SCENES: ReadonlyArray<{ id: PlaymatTheme; label: string }> = [
  { id: 'AURORA', label: 'Geleira' },
  { id: 'FOREST', label: 'Floresta' },
  { id: 'ICE', label: 'Fortaleza de Gelo' },
  { id: 'DESERT', label: 'Cânion' },
  { id: 'RAVNICA', label: 'Ravnica' },
  { id: 'CITADEL', label: 'Cidadela de Bolas' },
];

const LEVELS: ReadonlyArray<DuelDifficulty> = [1, 2, 3, 4, 5, 6];
const levelName = (level: DuelDifficulty) =>
  level === 6 ? 'Eclipse Ômega' : DIFFICULTY_CONFIGS[level].label.replace(/^\d★\s*/, '');

/** What the extra stars give the rival; official rules keep both sides even. */
const HYBRID_EDGE: Record<DuelDifficulty, string> = {
  1: 'O rival começa com menos vida.',
  2: 'Os dois lados começam iguais.',
  3: 'O rival começa com um terreno a mais.',
  4: 'O rival começa com um terreno e uma carta a mais.',
  5: 'O rival começa com dois terrenos e uma carta a mais.',
  6: 'O rival começa com muita vantagem e compra duas cartas por turno.',
};

const CHOICE = 'rounded-lg px-3 py-2.5 transition-colors ring-1 disabled:cursor-not-allowed';
const choiceTone = (on: boolean) =>
  on
    ? 'bg-[#f2cf84] text-[#140e04] ring-[#f2cf84]'
    : 'bg-white/[0.05] text-slate-100 ring-white/10 enabled:hover:bg-white/[0.1] enabled:hover:ring-white/30';

const SELECT =
  'mt-1.5 h-11 w-full rounded-lg bg-[#1a202c] px-3 text-sm text-white ring-1 ring-white/15 focus-visible:outline-2 focus-visible:outline-[#f2cf84]';

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <h3 className="mb-2 font-display text-[15px] font-bold text-white">{title}</h3>
      {children}
      {note && <p className="mt-2 text-[13px] leading-snug text-slate-300">{note}</p>}
    </div>
  );
}

function Pick({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <label className="block text-[13px] text-slate-300">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={SELECT}>
        {children}
      </select>
    </label>
  );
}

export interface DuelLobbyProps {
  ranked: boolean;
  onRanked: (ranked: boolean) => void;
  rankedStatus: RankedStatus;
  /** A cup fixes the rival and the table. */
  cup?: { name: string; roundLabel: string };
  decks: ReadonlyArray<DeckArchetype>;
  activeDeck?: DeckArchetype;
  onDeck: (deckId: string) => void;
  missingCards: ReadonlyArray<{ cardId: string; missing: number }>;
  formats: ReadonlyArray<{ format: MtgFormatDef; legal: boolean; reason?: string }>;
  mtgFormat: MtgFormatId;
  onMtgFormat: (format: MtgFormatId) => void;
  table: ArenaFormat;
  onTable: (table: ArenaFormat) => void;
  difficulty: DuelDifficulty;
  onDifficulty: (level: DuelDifficulty) => void;
  series: MatchSeriesFormat;
  onSeries: (series: MatchSeriesFormat) => void;
  rules: LobbyRules;
  onRules: (rules: LobbyRules) => void;
  opponent: NpcDef;
  challengers: ReadonlyArray<{ npc: NpcDef; isRival: boolean; regionName: string }>;
  onChallenger: (npcId: string) => void;
  opponentDecks: ReadonlyArray<{ id: string; name: string; tier: string }>;
  opponentDeckId: string;
  onOpponentDeck: (archetypeId: string) => void;
  scene: PlaymatTheme;
  onScene: (scene: PlaymatTheme) => void;
  locations: ReadonlyArray<{ id: string; name: string }>;
  locationId: string;
  onLocation: (id: string) => void;
  gears: ReadonlyArray<{ id: string; name: string }>;
  gearId: string;
  onGear: (id: string) => void;
  avatarId: string;
  historyCount: number;
  onHistory: () => void;
  onStart: () => void;
}

export function DuelLobby(p: DuelLobbyProps) {
  const fixed = p.ranked || Boolean(p.cup);
  const table = fixed ? '1V1' : p.table;
  const level = p.ranked ? (p.rankedStatus.aiDifficultyStars as DuelDifficulty) : p.difficulty;
  const format = p.formats.find((f) => f.format.id === p.mtgFormat)?.format;
  const life = p.ranked ? 20 : (format?.startingLife ?? 20);
  const locked = p.formats.filter((f) => !f.legal);
  const click = (run: () => void) => () => {
    playSfx('CLICK');
    run();
  };

  const decks = useMemo(
    () =>
      p.decks.map((deck) => {
        const size = deck.entries.reduce((sum, e) => sum + e.qty, 0);
        const { pips } = getDeckShape(deck.entries);
        const cover = deck.commanderCardId ?? getDeckCoverId(deck.entries);
        return {
          deck,
          size,
          power: rateDeck(deck.entries, size).overall,
          colors: COLOR_KEYS.filter((color) => pips[color] > 0),
          art: (cover && getScryfallCardImageUrl(cover, 'art_crop')) || '/mtg-card-back.webp',
        };
      }),
    [p.decks]
  );
  const mine = decks.find((d) => d.deck.id === p.activeDeck?.id);

  const startButton = (
    <GameButton variant="primary" size="lg" className="w-full" disabled={!p.activeDeck} onClick={p.onStart}>
      <Swords className="h-5 w-5" />
      {p.ranked ? 'Jogar ranqueada' : 'Começar duelo'}
    </GameButton>
  );

  return (
    <div className="grid items-start gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-0">
      <div className="min-w-0 space-y-5">
        {p.cup ? (
          <header>
            <h1 className="font-display text-3xl font-extrabold text-[#fbeecb]">{p.cup.name}</h1>
            <p className="mt-1 text-sm text-slate-300">{p.cup.roundLabel}. A copa define o rival, e o duelo é de uma partida.</p>
          </header>
        ) : (
          <>
            <h1 className="sr-only">Mesa de duelo</h1>
            <div role="group" aria-label="Modo" className="grid grid-cols-2 gap-3">
              {(
                [
                  [false, 'Duelo livre', 'Você escolhe a mesa e o rival.', 'Arid Mesa'],
                  [true, 'Ranqueada', `Você está em ${p.rankedStatus.displayName}.`, 'Gideon Blackblade'],
                ] as const
              ).map(([ranked, label, detail, art]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={p.ranked === ranked}
                  onClick={click(() => p.onRanked(ranked))}
                  className={`art-tile flex h-32 flex-col justify-end p-3.5 text-left sm:h-36 sm:p-5 ${p.ranked === ranked ? 'outline-2 outline-[#f2cf84]' : ''}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getScryfallArtCropByExactName(art)} alt="" className="art-tile-img" />
                  {p.ranked === ranked && (
                    <span className="absolute right-3 top-3 rounded-full bg-[#f2cf84] p-1 text-[#140e04]">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  )}
                  <span className="font-display text-xl font-extrabold text-white sm:text-2xl">{label}</span>
                  <span className="text-[13px] leading-snug text-slate-200 sm:text-sm">{detail}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <section className={PANEL}>
          <SectionTitle
            aside={
              <Link href="/deckbuilder" className="font-semibold text-[#f2cf84] hover:text-white">
                Editar decks
              </Link>
            }
          >
            Seu deck
          </SectionTitle>
          <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {decks.map(({ deck, size, power, colors, art }) => {
              const on = deck.id === p.activeDeck?.id;
              return (
                <li key={deck.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={click(() => p.onDeck(deck.id))}
                    className={`flex w-full items-center gap-3 overflow-hidden rounded-lg bg-white/[0.04] pr-3 text-left ring-1 transition-shadow ${
                      on ? 'bg-[#f2cf84]/10 ring-2 ring-[#f2cf84]' : 'ring-white/10 hover:ring-white/40'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={art} alt="" loading="lazy" className="h-[72px] w-20 shrink-0 object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[15px] font-bold text-white">{deck.name}</span>
                      <span className="mt-1 flex items-center gap-1 text-[13px] text-slate-300">
                        {colors.map((color) => (
                          <MtgManaIcon key={color} color={color} size="sm" />
                        ))}
                        {size} cartas
                      </span>
                    </span>
                    <PowerBadge value={power} size="sm" label="" />
                  </button>
                </li>
              );
            })}
          </ul>

          {p.missingCards.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-amber-300/10 px-3.5 py-3 text-sm text-amber-100">
              <p className="min-w-0 flex-1 basis-64">
                Você ainda não tem {p.missingCards.length === 1 ? '1 carta deste deck' : `${p.missingCards.length} cartas deste deck`}, e o duelo começa sem{' '}
                {p.missingCards.length === 1 ? 'ela' : 'elas'}:{' '}
                {p.missingCards
                  .slice(0, 3)
                  .map((m) => CARDS_BY_ID.get(m.cardId)?.name ?? m.cardId)
                  .join(', ')}
                {p.missingCards.length > 3 && ` e mais ${p.missingCards.length - 3}`}.
              </p>
              <Link href="/shop" className="inline-flex items-center gap-1.5 font-semibold text-[#f2cf84] hover:text-white">
                <PackageOpen className="h-4 w-4" /> Abrir boosters
              </Link>
            </div>
          )}

          <div className="mt-5">
            <Group title="Formato" note={format && `${format.label}: ${format.rulesSummary.replace(/ · (.)/g, (_, c: string) => `, ${c.toLowerCase()}`).replace(/(\d+) HP/, '$1 de vida')}`}>
              <div className="flex flex-wrap gap-2">
                {p.formats
                  .filter((f) => f.legal)
                  .map(({ format: f }) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={f.id === p.mtgFormat}
                      onClick={click(() => p.onMtgFormat(f.id))}
                      className={`${CHOICE} font-display text-sm font-bold ${choiceTone(f.id === p.mtgFormat)}`}
                    >
                      {f.shortLabel}
                    </button>
                  ))}
              </div>
            </Group>
            {locked.length > 0 && (
              <details className="mt-2 text-[13px] text-slate-400">
                <summary className="cursor-pointer py-1 hover:text-white">
                  Este deck não serve para {locked.map((f) => f.format.shortLabel).join(', ')}
                </summary>
                <ul className="mt-1 space-y-1 text-slate-300">
                  {locked.map((f) => (
                    <li key={f.format.id} className="flex gap-2">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong className="text-white">{f.format.shortLabel}:</strong> {f.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>

        {p.ranked ? (
          <section className={PANEL}>
            <SectionTitle>{p.rankedStatus.displayName}</SectionTitle>
            <ProgressBar value={p.rankedStatus.pipsInDivision} max={p.rankedStatus.pipsPerDivision} label="Progresso na divisão" />
            <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-slate-300">
              {p.rankedStatus.tierId === 'MYTHIC'
                ? 'Você está no topo. Cada vitória soma um ponto.'
                : `Faltam ${p.rankedStatus.pipsPerDivision - p.rankedStatus.pipsInDivision} pontos para a próxima divisão.`}{' '}
              {p.rankedStatus.tierId === 'BRONZE' ? 'No Bronze, vencer vale dois pontos e perder não tira nada.' : 'Vencer soma um ponto e perder tira um.'} A
              ranqueada é sempre um contra um, em uma partida, e cada vitória dá um booster.
            </p>
          </section>
        ) : (
          <section className={`${PANEL} space-y-6`}>
            {!p.cup && (
              <Group title="Mesa">
                <div className="grid gap-2 sm:grid-cols-3">
                  {TABLES.map((t) => {
                    const on = p.table === t.id;
                    return (
                      <button key={t.id} type="button" aria-pressed={on} onClick={click(() => p.onTable(t.id))} className={`${CHOICE} text-left ${choiceTone(on)}`}>
                        <span className="block font-display text-[15px] font-bold">{t.label}</span>
                        <span className={`block text-[13px] ${on ? 'text-[#3b2c12]' : 'text-slate-300'}`}>{t.detail}</span>
                      </button>
                    );
                  })}
                </div>
              </Group>
            )}

            <Group
              title="Dificuldade"
              note={`${p.rules === 'OFFICIAL_MTG' ? 'O rival joga melhor a cada nível, sem cartas ou terrenos extras.' : HYBRID_EDGE[p.difficulty]} O prêmio é multiplicado por ${DIFFICULTY_CONFIGS[p.difficulty].rewardMultiplier.toLocaleString('pt-BR')}.`}
            >
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {LEVELS.map((n) => {
                  const on = p.difficulty === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={on}
                      onClick={click(() => p.onDifficulty(n))}
                      className={`${CHOICE} px-1 text-center ${choiceTone(on)}`}
                    >
                      <span className="flex items-center justify-center gap-1 font-display text-lg font-extrabold leading-none">
                        {n}
                        <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      </span>
                      <span className={`mt-1 block text-[13px] leading-tight ${on ? 'text-[#3b2c12]' : 'text-slate-300'}`}>{levelName(n)}</span>
                    </button>
                  );
                })}
              </div>
            </Group>

            <div className="grid gap-6 md:grid-cols-2">
              {!p.cup && (
                <Group title="Duração">
                  <div className="grid grid-cols-3 gap-2">
                    {SERIES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={p.series === s.id}
                        onClick={click(() => p.onSeries(s.id))}
                        className={`${CHOICE} px-1 text-center font-display text-sm font-bold ${choiceTone(p.series === s.id)}`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </Group>
              )}
              <Group
                title="Regras"
                note={p.rules === 'OFFICIAL_MTG' ? 'O Magic como ele é.' : 'Soma um local e um equipamento de Perim à partida.'}
              >
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['OFFICIAL_MTG', 'Oficiais'],
                      ['SCANFORGE_HYBRID', 'De Perim'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={p.rules === id}
                      onClick={click(() => p.onRules(id))}
                      className={`${CHOICE} text-center font-display text-sm font-bold ${choiceTone(p.rules === id)}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Group>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {!p.cup && (
                <>
                  <Pick label="Rival" value={p.opponent.id} onChange={p.onChallenger}>
                    {p.challengers.map(({ npc, isRival, regionName }) => (
                      <option key={npc.id} value={npc.id}>
                        {npc.name}, {regionName}
                        {isRival ? ' (rival)' : ''}
                      </option>
                    ))}
                  </Pick>
                  <Pick label="Deck do rival" value={p.opponentDeckId} onChange={p.onOpponentDeck}>
                    <option value="">O deck preferido dele</option>
                    {p.opponentDecks.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.tier})
                      </option>
                    ))}
                  </Pick>
                </>
              )}
              {p.rules === 'SCANFORGE_HYBRID' && (
                <>
                  <Pick label="Local" value={p.locationId} onChange={p.onLocation}>
                    {p.locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </Pick>
                  <Pick label="Seu equipamento" value={p.gearId} onChange={p.onGear}>
                    {p.gears.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </Pick>
                </>
              )}
            </div>
          </section>
        )}

        <section className={PANEL}>
          <SectionTitle aside="Só muda o visual">Cenário</SectionTitle>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
            {SCENES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={p.scene === s.id}
                onClick={click(() => p.onScene(s.id))}
                className={`art-tile flex h-20 items-end p-2.5 text-left font-display text-sm font-bold leading-tight text-white ${p.scene === s.id ? 'outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getPlaymatArtUrl(s.id)} alt="" loading="lazy" className="art-tile-img" />
                {s.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      <aside aria-label="Resumo do duelo" className="overflow-hidden rounded-xl bg-[#10141d] ring-1 ring-[#f2cf84]/30 lg:sticky lg:top-[72px]">
        <div className="relative">
          <div className="grid grid-cols-2">
            {[
              { src: getPlayerPortraitUrl(p.avatarId), name: 'Você' },
              { src: getRivalPortraitUrl(p.opponent.id, p.opponent.name), name: p.opponent.name },
            ].map((side, i) => (
              <div key={i} className="relative h-48">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={side.src} alt="" className="h-full w-full object-cover object-top" />
                <span className="absolute inset-0 bg-gradient-to-t from-[#10141d] via-[#10141d]/35 to-transparent" />
                <span className={`absolute inset-x-3 bottom-2 font-display text-base font-bold leading-tight text-white ${i ? 'text-right' : ''}`}>{side.name}</span>
              </div>
            ))}
          </div>
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#10141d] p-3 text-[#f2cf84] ring-1 ring-[#f2cf84]/70">
            <Swords className="h-6 w-6" aria-label="contra" />
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <dl className="space-y-2.5 text-sm">
            {(
              [
                ['Deck', mine ? mine.deck.name : 'Nenhum'],
                ['Mesa', TABLES.find((t) => t.id === table)?.label],
                ['Formato', `${format?.shortLabel ?? ''}, ${life} de vida`],
                ['Dificuldade', `${levelName(level)} (${level} de 6)`],
                ['Duração', fixed ? 'Uma partida' : SERIES.find((s) => s.id === p.series)?.label],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-slate-400">{label}</dt>
                <dd className="min-w-0 truncate font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 hidden lg:block">{startButton}</div>
          <GameButton variant="ghost" className="mt-3 w-full" onClick={p.onHistory}>
            <History className="h-4 w-4" />
            Duelos anteriores ({p.historyCount})
          </GameButton>
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#f2cf84]/30 bg-[#0b0e15] p-3 lg:hidden">{startButton}</div>
    </div>
  );
}
