'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Coins,
  Crown,
  Dices,
  Flame,
  Heart,
  Layers,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  TOWER_EVENTS_BY_ID,
  TOWER_MAX_FLOORS,
  TOWER_MAX_RELICS,
  TOWER_RELICS_BY_ID,
  TOWER_STARTERS,
  abandonTowerRun,
  advanceToNextTowerFloor,
  buyTowerHealPotion,
  buyTowerShopRelic,
  computeRelicTotals,
  getTowerEncounter,
  loadTowerState,
  pickTowerDraftCard,
  removeCardFromTowerDeck,
  rerollTowerDraft,
  resolveTowerEventChoice,
  skipTowerDraft,
  startNewTowerRun,
  startNewTowerRunWithCustomDeck,
  type TowerPersistedPayload,
} from '@/engine/roguelikeTower';
import {
  getCharacterPortraitUrl,
  getScryfallCardImageUrl,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

export default function TowerRoguelikePage() {
  const router = useRouter();
  const decks = useGameStore((s) => s.decks);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const selectActiveDeck = useGameStore((s) => s.selectActiveDeck);
  const [savedNotice, setSavedNotice] = useState(false);
  const [state, setState] = useState<TowerPersistedPayload>({
    run: null,
    meta: { bestFloor: 0, bestScore: 0, totalRuns: 0, towersConquered: 0 },
  });
  const [hydrated, setHydrated] = useState(false);
  const [showDeckDrawer, setShowDeckDrawer] = useState(false);
  const [removingMode, setRemovingMode] = useState(false);
  const [starterFilter, setStarterFilter] = useState<
    'ALL' | 'AGGRO_BURN' | 'CONTROL_TEMPO' | 'MIDRANGE_RAMP' | 'MONO' | 'MULTI'
  >('ALL');

  useEffect(() => {
    setState(loadTowerState());
    setHydrated(true);
  }, []);

  const run = state.run;
  const meta = state.meta;

  const encounter = useMemo(
    () => (run ? getTowerEncounter(run.floor) : null),
    [run]
  );

  const relicTotals = useMemo(
    () => (run ? computeRelicTotals(run.relicIds) : null),
    [run]
  );

  const totalDeckCards = useMemo(
    () => (run ? run.deckEntries.reduce((s, e) => s + e.qty, 0) : 0),
    [run]
  );

  const stratumFloors = useMemo(() => {
    if (!run) return [];
    const start = Math.floor((run.floor - 1) / 10) * 10 + 1;
    return Array.from({ length: 10 }, (_, i) => start + i);
  }, [run]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center font-display text-sm text-slate-400">
        Carregando Torre do Aether...
      </div>
    );
  }

  // =========================================================================
  // NO ACTIVE RUN -> STARTER DRAFT SELECTION
  // =========================================================================
  if (!run) {
    const heroArt = getScryfallCardImageUrl('nicol-bolas-dragon-god', 'art_crop');
    const filteredStarters = TOWER_STARTERS.filter((s) => {
      if (starterFilter === 'ALL') return true;
      if (starterFilter === 'AGGRO_BURN') {
        return s.archetypeStyle === 'AGGRO' || s.archetypeStyle === 'BURN';
      }
      if (starterFilter === 'CONTROL_TEMPO') {
        return (
          s.archetypeStyle === 'CONTROL' ||
          s.archetypeStyle === 'TEMPO' ||
          s.archetypeStyle === 'SPELLSLINGER'
        );
      }
      if (starterFilter === 'MIDRANGE_RAMP') {
        return (
          s.archetypeStyle === 'MIDRANGE' ||
          s.archetypeStyle === 'RAMP' ||
          s.archetypeStyle === 'ARTEFATOS'
        );
      }
      if (starterFilter === 'MONO') return s.colors.length === 1;
      if (starterFilter === 'MULTI') return s.colors.length >= 2;
      return true;
    });

    const startRandomStarter = () => {
      const idx = Math.floor(Math.random() * TOWER_STARTERS.length);
      const picked = TOWER_STARTERS[idx] ?? TOWER_STARTERS[0];
      playSfx('QUEST_CLAIM');
      setState(startNewTowerRun(picked.id));
    };

    return (
      <div className="space-y-6">
        {/* Cinematic Hero Banner with Official Art Backdrop */}
        <section className="relative overflow-hidden rounded-2xl border border-[#d6a954]/55 bg-[#0b0f19] p-5 shadow-[0_24px_65px_rgba(0,0,0,0.7)] sm:p-7">
          {heroArt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={heroArt}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-22 mix-blend-luminosity scale-105"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070a12] via-[#0a0f1c]/90 to-[#090d16]/75" />

          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/60 bg-orange-950/75 px-3 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-orange-200">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  Roguelike · Draft × Balatro · 100 Andares
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-950/60 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                  <Dices className="h-3 w-3" />
                  50 Modificadores · 3 Slots · 1★–3★
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#f6e4ba] drop-shadow sm:text-4xl">
                Torre do Aether — Desafio dos 100 Andares
              </h1>
              <p className="max-w-2xl font-readable text-xs leading-relaxed text-slate-200/90 sm:text-sm">
                Escolha entre <strong className="text-[#f2cf84]">12 arquétipos iniciais</strong> com
                Relíquia Coringa própria. Vença batalhas com{' '}
                <strong className="text-amber-300">modificadores aleatórios (Positivos e Negativos)</strong>,
                faça <strong className="text-sky-300">Booster Draft (1 de 3)</strong> após cada vitória,
                acumule até <strong className="text-orange-300">5 Relíquias Multiplicadoras</strong> e
                conquiste o <strong className="text-rose-300">Andar 100</strong>.
              </p>
            </div>

            {/* Meta Records */}
            <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-64 lg:grid-cols-2">
              <div className="rounded-xl border border-[#d6a954]/30 bg-black/65 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                  Melhor Andar
                </p>
                <p className="mt-0.5 font-mono text-xl font-black text-[#f2cf84]">
                  {meta.bestFloor}
                  <span className="text-xs text-slate-400">/100</span>
                </p>
              </div>
              <div className="rounded-xl border border-orange-400/25 bg-black/65 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                  Recorde Score
                </p>
                <p className="mt-0.5 font-mono text-xl font-black text-orange-300">
                  {meta.bestScore.toLocaleString('pt-BR')}
                </p>
              </div>
              <div className="rounded-xl border border-sky-400/25 bg-black/65 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                  Tentativas
                </p>
                <p className="mt-0.5 font-mono text-xl font-black text-sky-300">
                  {meta.totalRuns}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-black/65 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                  Conquistas
                </p>
                <p className="mt-0.5 font-mono text-xl font-black text-emerald-300">
                  {meta.towersConquered}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Player's Own Decks Strip (Use Your Deck in the Tower!) */}
        {decks.length > 0 && (
          <section className="space-y-2.5 rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-950/25 via-[#0a0f1c]/90 to-[#070a12]/95 p-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#f6e4ba]">
                  🎒 Usar Meu Deck na Torre ({decks.length})
                </h2>
                <p className="font-mono text-[10.5px] text-slate-400">
                  Escolha qualquer deck seu salvo ou importado para escalar os 100 Andares mantendo a progressão de Relíquias e Draft!
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {decks.map((d) => {
                const count = d.entries.reduce((acc, e) => acc + e.qty, 0);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      playSfx('QUEST_CLAIM');
                      setState(
                        startNewTowerRunWithCustomDeck(
                          d.name,
                          d.entries,
                          TOWER_STARTERS[0].startingRelicId
                        )
                      );
                    }}
                    className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-black/55 px-3.5 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-amber-400/80 hover:bg-amber-950/35"
                  >
                    <div className="flex items-center gap-0.5">
                      {(d.colors && d.colors.length > 0 ? d.colors : (['C'] as const)).slice(0, 3).map((c) => (
                        <MtgManaIcon key={c} color={c} size="xs" />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-extrabold text-white group-hover:text-amber-200">
                        {d.name}
                      </p>
                      <p className="font-mono text-[9.5px] text-slate-400">
                        {count} cartas · ⚔️ Iniciar
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Choose Starter Deck with Archetype Filters & Random Run */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#f6e4ba]">
                Escolha seu Arquétipo Inicial ({filteredStarters.length} de {TOWER_STARTERS.length})
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                24 cartas iniciais + 1 Relíquia Coringa · Deixe o mouse 2s nas cartas-chave para ver detalhes
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/50 p-1 text-[10.5px] font-display font-bold">
                {(
                  [
                    ['ALL', `Todos (${TOWER_STARTERS.length})`],
                    ['AGGRO_BURN', 'Aggro / Burn'],
                    ['CONTROL_TEMPO', 'Control / Tempo'],
                    ['MIDRANGE_RAMP', 'Ramp / Midrange'],
                    ['MONO', 'Mono-Cor'],
                    ['MULTI', 'Multicolor'],
                  ] as const
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setStarterFilter(fid);
                    }}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      starterFilter === fid
                        ? 'bg-[#d6a954] text-[#0a0d13]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startRandomStarter}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 font-display text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Dices className="h-3.5 w-3.5" />
                Aleatório
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredStarters.map((starter) => {
              const relic = TOWER_RELICS_BY_ID.get(starter.startingRelicId);
              const sigArt = getScryfallCardImageUrl(starter.signatureCardId, 'art_crop');
              const featuredNonLands = starter.entries
                .map((e) => CARDS_BY_ID.get(e.cardId))
                .filter((c): c is NonNullable<typeof c> => Boolean(c && c.type !== 'LAND'))
                .sort((a, b) => b.cmc - a.cmc)
                .slice(0, 3);

              return (
                <div
                  key={starter.id}
                  className={`card-hover-lift group flex flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-b shadow-xl transition ${starter.accent}`}
                >
                  <div>
                    {/* Full-bleed Signature Card Artwork Header */}
                    <div className="relative h-28 w-full overflow-hidden bg-slate-950">
                      {sigArt && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sigArt}
                          alt={starter.name}
                          loading="lazy"
                          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/45 to-black/30" />

                      {/* Top Badges: Mana Icons + Archetype & Difficulty */}
                      <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/70 px-2 py-1 backdrop-blur-xs">
                          {starter.colors.map((c) => (
                            <MtgManaIcon key={c} color={c} size="xs" />
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="rounded-md border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase text-[#f6dc9c]">
                            {starter.archetypeStyle}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              starter.difficultyLabel === 'Fácil'
                                ? 'bg-emerald-950/85 text-emerald-300'
                                : starter.difficultyLabel === 'Intermediário'
                                  ? 'bg-sky-950/85 text-sky-300'
                                  : 'bg-rose-950/85 text-rose-300'
                            }`}
                          >
                            {starter.difficultyLabel}
                          </span>
                        </div>
                      </div>

                      {/* Title Overlaid on Art Bottom */}
                      <div className="absolute inset-x-3 bottom-2">
                        <h3 className="font-display text-lg font-extrabold leading-tight text-white drop-shadow">
                          {starter.name}
                        </h3>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="space-y-3 p-3.5">
                      <p className="font-readable text-xs leading-snug text-slate-200/90">
                        {starter.subtitle}
                      </p>

                      {/* Featured Key Cards Strip (2s hover zoom enabled!) */}
                      <div className="space-y-1">
                        <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Cartas-Chave
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {featuredNonLands.map((fc) => (
                            <span
                              key={fc.id}
                              data-hover-card-id={fc.id}
                              className="cursor-help rounded-md border border-white/15 bg-black/55 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-200 transition hover:border-[#d6a954] hover:text-[#f6dc9c]"
                            >
                              {fc.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      {relic && (
                        <div className="rounded-xl border border-white/12 bg-black/55 p-2.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[9.5px] font-bold uppercase text-amber-300">
                              Relíquia Inicial
                            </span>
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                              {relic.shortTag}
                            </span>
                          </div>
                          <p className="mt-0.5 font-display text-xs font-bold text-white">
                            {relic.icon} {relic.name}
                          </p>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-300">
                            {relic.description}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-3.5 pb-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('QUEST_CLAIM');
                        setState(startNewTowerRun(starter.id));
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110 active:translate-y-[1px]"
                    >
                      <Swords className="h-4 w-4" />
                      Iniciar Run (Andar 1)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE / FINISHED RUN HUD
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* TOP BALATRO-STYLE RUN HUD */}
      <header className="game-surface-gold space-y-3 rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-400/60 bg-orange-950/75 px-2.5 py-1 font-mono text-xs font-black text-orange-200">
              <Flame className="h-4 w-4 text-orange-400" />
              ANDAR {run.floor} / {TOWER_MAX_FLOORS}
            </span>
            <span className="font-display text-sm font-bold text-[#f6e4ba]">
              {run.starterName}
            </span>
            {encounter && (
              <span className="hidden font-mono text-[11px] text-slate-400 md:inline">
                · {encounter.stratumName}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* HP */}
            <div className="flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 font-mono text-xs font-bold text-rose-200">
              <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
              {run.hp}/{run.maxHp}
            </div>
            {/* Tower Coins */}
            <div
              title="Moedas da Torre · Juros estilo Balatro: +3 moedas a cada 25 guardadas!"
              className="flex items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-950/55 px-2.5 py-1 font-mono text-xs font-bold text-amber-200"
            >
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              {run.coins}
            </div>
            {/* Balatro Mult & Score */}
            <div className="flex items-center gap-1.5 rounded-md border border-sky-400/45 bg-sky-950/55 px-2.5 py-1 font-mono text-xs font-bold text-sky-200">
              <Zap className="h-3.5 w-3.5 text-sky-300" />
              ×{relicTotals?.mult.toFixed(2)} · {run.score.toLocaleString('pt-BR')} pts
            </div>

            <GameButton
              variant="secondary"
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setShowDeckDrawer((v) => !v);
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              Deck ({totalDeckCards})
            </GameButton>

            <GameButton
              variant="danger"
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setState(abandonTowerRun());
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Nova Run
            </GameButton>
          </div>
        </div>

        {/* 100-Floor Progress Bar + Balatro Relic Slots (5 Jokers) */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-center">
          <div className="space-y-1 lg:col-span-5">
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>Progresso da Torre</span>
              <span>{run.floor}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/60 ring-1 ring-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-300"
                style={{ width: `${run.floor}%` }}
              />
            </div>
          </div>

          {/* 5 Balatro Joker/Relic Slots */}
          <div className="flex flex-wrap items-center gap-1.5 lg:col-span-7 lg:justify-end">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase text-slate-400">
              Coringas ({run.relicIds.length}/{TOWER_MAX_RELICS}):
            </span>
            {Array.from({ length: TOWER_MAX_RELICS }).map((_, idx) => {
              const relicId = run.relicIds[idx];
              const relic = relicId ? TOWER_RELICS_BY_ID.get(relicId) : null;
              return relic ? (
                <div
                  key={relic.id}
                  title={`${relic.name}: ${relic.description}`}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-display text-[11px] font-bold shadow-sm ${relic.accent}`}
                >
                  <span>{relic.icon}</span>
                  <span className="max-w-[115px] truncate">{relic.shortTag}</span>
                </div>
              ) : (
                <div
                  key={`empty-${idx}`}
                  className="inline-flex h-7 w-16 items-center justify-center rounded-md border border-dashed border-white/15 bg-black/35 font-mono text-[9px] text-slate-500"
                >
                  Vazio
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* COLLAPSIBLE TOWER DECK VIEWER */}
      {showDeckDrawer && (
        <section className="game-surface rounded-xl p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#f6e4ba]">
              Seu Deck da Torre ({totalDeckCards} cartas)
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  const id = `tower-saved-${Date.now().toString(36)}`;
                  saveDeck({
                    id,
                    name: `Torre A${run.floor} · ${run.starterName}`,
                    format: 'STANDARD',
                    era: '2026',
                    tier: 'A',
                    npcId: 'player',
                    entries: run.deckEntries,
                    locationId: 'loc-magma-peaks',
                    gearId: 'gear-prism-conduit',
                    mugicFocus: 'PING',
                  });
                  selectActiveDeck(id);
                  setSavedNotice(true);
                  setTimeout(() => setSavedNotice(false), 2200);
                }}
                className="rounded border border-[#f2cf84]/60 bg-[#2e2310] px-2.5 py-1 font-display text-[11px] font-bold text-[#f6dc9c] hover:brightness-110"
              >
                {savedNotice ? '✓ Salvo em Decks!' : 'Salvar na aba Decks'}
              </button>
              <button
                type="button"
                onClick={() => setShowDeckDrawer(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Fechar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {run.deckEntries.map((entry) => {
              const card = CARDS_BY_ID.get(entry.cardId);
              if (!card) return null;
              return (
                <span
                  key={entry.cardId}
                  className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-black/50 px-2 py-1 text-xs text-slate-200"
                >
                  <span className="font-mono text-[10px] font-bold text-[#f2cf84]">
                    {entry.qty}×
                  </span>
                  <span>{card.name}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          PHASE 1: READY TO BATTLE CURRENT FLOOR
         ===================================================================== */}
      {run.phase === 'READY' && encounter && (
        <div className="space-y-3">
          {run.lastEventMessage && (
            <div className="rounded-lg border border-amber-400/45 bg-amber-950/45 px-4 py-2 font-display text-xs font-bold text-amber-200">
              {run.lastEventMessage}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Center Stage Encounter Card */}
          <section className="game-surface relative overflow-hidden rounded-xl p-5 lg:col-span-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative mx-auto h-36 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-[#f2cf84]/70 shadow-[0_0_32px_rgba(242,207,132,0.3)] sm:mx-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCharacterPortraitUrl(
                    `tower-${encounter.floor}`,
                    encounter.enemyPortraitScryfall
                  )}
                  alt={encounter.enemyName}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-2 py-0.5 font-mono text-[10px] font-black uppercase ${
                    encounter.kind === 'BOSS'
                      ? 'bg-rose-600 text-white'
                      : encounter.kind === 'ELITE'
                        ? 'bg-amber-500 text-black'
                        : 'bg-slate-900/90 text-slate-200'
                  }`}
                >
                  {encounter.kind === 'BOSS'
                    ? 'CHEFE BLIND'
                    : encounter.kind === 'ELITE'
                      ? 'ELITE BLIND'
                      : 'GUARDIÃO'}
                </span>
              </div>

              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                    {encounter.enemyTitle} · IA DeepSeek {encounter.difficulty}★
                  </p>
                  <h2 className="font-display text-2xl font-extrabold text-white">
                    {encounter.enemyName}
                  </h2>
                </div>

                {encounter.blindName && (
                  <div className="inline-flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-950/45 px-3 py-2 text-left text-xs text-rose-200">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <div>
                      <p className="font-display font-bold">
                        {encounter.blindName}
                      </p>
                      <p className="text-[11px] text-rose-200/85">
                        {encounter.blindDesc}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-2 font-mono text-[11px] sm:justify-start">
                  <span className="rounded border border-white/10 bg-black/50 px-2.5 py-1 text-slate-200">
                    HP Inimigo: {20 + encounter.enemyLifeBonus}
                  </span>
                  <span className="rounded border border-amber-400/35 bg-amber-950/40 px-2.5 py-1 text-amber-200">
                    Recompensa: +{encounter.rewardCoinsBase} Moedas
                  </span>
                  <span className="rounded border border-sky-400/35 bg-sky-950/40 px-2.5 py-1 text-sky-200">
                    Base: {encounter.rewardChipsBase} Chips × {relicTotals?.mult}
                  </span>
                </div>

                {/* Roguelike 3-Slot Random Modifiers Preview */}
                <div className="rounded-xl border border-amber-400/30 bg-black/50 p-3 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                      <Dices className="h-3.5 w-3.5" />
                      Modificadores Roguelike (50 Efeitos · 1★–3★)
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Sorteio real a cada duelo
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 font-mono text-[10.5px] sm:grid-cols-3">
                    <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/25 px-2.5 py-1.5 text-slate-200">
                      <strong className="text-emerald-300">Slot 1 (Você):</strong> 1 modificador aleatório (Positivo ou Negativo) desde o Turno 0.
                    </div>
                    <div className="rounded-lg border border-rose-400/25 bg-rose-950/25 px-2.5 py-1.5 text-slate-200">
                      <strong className="text-rose-300">Slot 2 (NPC):</strong> 1 modificador aleatório vinculado ao inimigo desde o Turno 0.
                    </div>
                    <div className="rounded-lg border border-amber-400/35 bg-amber-950/25 px-2.5 py-1.5 text-slate-200">
                      <strong className="text-amber-300">Slot 3 (Anomalia):</strong> cai em 1 jogador no <strong>Turno 5</strong> ou ao atingir <strong>≤ 50% HP</strong>!
                    </div>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('ATTACK');
                      router.push('/duel?towerMode=1');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-[4px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_0_26px_rgba(234,88,12,0.5)] transition hover:brightness-110 active:translate-y-[1px] sm:w-auto"
                  >
                    <Swords className="h-4 w-4" />
                    Entrar na Arena — Andar {run.floor}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right: 10-Floor Stratum Ladder */}
          <aside className="game-surface rounded-xl p-4 lg:col-span-4">
            <h3 className="mb-2.5 font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
              Escada do Estrato Atual
            </h3>
            <div className="space-y-1.5">
              {[...stratumFloors].reverse().map((fl) => {
                const flEnc = getTowerEncounter(fl);
                const isCurrent = fl === run.floor;
                const isDone = fl < run.floor;
                return (
                  <div
                    key={fl}
                    className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs ${
                      isCurrent
                        ? 'border-[#f2cf84] bg-[#2e2310]/85 font-bold text-[#f6e4ba]'
                        : isDone
                          ? 'border-emerald-500/25 bg-emerald-950/20 text-emerald-300/80'
                          : 'border-white/[0.06] bg-black/40 text-slate-400'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="font-mono text-[10px]">#{fl}</span>
                      <span className="truncate">{flEnc.enemyName}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px]">
                      {isDone
                        ? '✓'
                        : flEnc.kind === 'BOSS'
                          ? '👑 CHEFE'
                          : flEnc.kind === 'ELITE'
                            ? '⚡ ELITE'
                            : `${flEnc.difficulty}★`}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
        </div>
      )}

      {/* =====================================================================
          PHASE 3.5: SLAY-THE-SPIRE STYLE MYSTERY EVENT ROOM
         ===================================================================== */}
      {run.phase === 'EVENT' &&
        run.activeEventId &&
        TOWER_EVENTS_BY_ID.get(run.activeEventId) && (
          <section className="game-surface-gold mx-auto max-w-2xl space-y-5 rounded-xl p-6 text-center">
            {(() => {
              const evt = TOWER_EVENTS_BY_ID.get(run.activeEventId!)!;
              return (
                <>
                  <div className="text-4xl">{evt.icon}</div>
                  <div>
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                      Sala de Evento · Antes do Andar {run.floor}
                    </span>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-[#f6e4ba]">
                      {evt.title}
                    </h2>
                    <p className="mt-2 font-readable text-sm text-slate-300">
                      {evt.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('QUEST_CLAIM');
                        setState(resolveTowerEventChoice('A'));
                      }}
                      className="card-hover-lift rounded-xl border border-[#f2cf84]/60 bg-[#2e2310]/80 p-4 text-left hover:border-[#f2cf84]"
                    >
                      <p className="font-display text-sm font-extrabold text-[#f6e4ba]">
                        {evt.choiceALabel}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {evt.choiceADesc}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setState(resolveTowerEventChoice('B'));
                      }}
                      className="card-hover-lift rounded-xl border border-sky-400/50 bg-sky-950/55 p-4 text-left hover:border-sky-300"
                    >
                      <p className="font-display text-sm font-extrabold text-sky-200">
                        {evt.choiceBLabel}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {evt.choiceBDesc}
                      </p>
                    </button>
                  </div>
                </>
              );
            })()}
          </section>
        )}

      {/* =====================================================================
          PHASE 2: POST-WIN BOOSTER DRAFT (1 OF 3)
         ===================================================================== */}
      {run.phase === 'DRAFT' && (
        <section className="game-surface-gold space-y-5 rounded-xl p-5">
          {run.lastRewardSummary && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-4 py-3">
              <div>
                <p className="font-mono text-[11px] uppercase text-emerald-300">
                  Andar {run.lastRewardSummary.floorCleared} Conquistado!
                </p>
                <p className="font-display text-lg font-extrabold text-white">
                  {run.lastRewardSummary.chips} Chips ×{' '}
                  {run.lastRewardSummary.mult} Mult ={' '}
                  <span className="text-[#f2cf84]">
                    +{run.lastRewardSummary.scoreAdded} Pontos
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                <span className="rounded bg-amber-950/70 px-2.5 py-1 text-amber-200">
                  +{run.lastRewardSummary.coinsAdded} Moedas (Juros +
                  {run.lastRewardSummary.interestAdded})
                </span>
                <span className="rounded bg-rose-950/70 px-2.5 py-1 text-rose-200">
                  +{run.lastRewardSummary.healed} HP
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#f6e4ba]">
                Booster Draft — Escolha 1 Carta para o Deck
              </h2>
              <p className="text-xs text-slate-300">
                {relicTotals?.duplicateDraft
                  ? '🪞 Espelho de Kiki-Jiki ativo: a carta escolhida entra em 2 cópias!'
                  : 'Clique na carta desejada para adicioná-la ao seu Deck da Torre.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <GameButton
                variant="arcane"
                size="sm"
                disabled={run.draftFreeRerollsLeft === 0 && run.coins < 12}
                onClick={() => {
                  playSfx('CLICK');
                  setState(rerollTowerDraft());
                }}
              >
                <Dices className="h-3.5 w-3.5" />
                {run.draftFreeRerollsLeft > 0
                  ? `Reroll Grátis (${run.draftFreeRerollsLeft})`
                  : 'Reroll (12 Moedas)'}
              </GameButton>
              <GameButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  playSfx('CLICK');
                  setState(skipTowerDraft());
                }}
              >
                Pular (+15 Moedas)
              </GameButton>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {run.draftOptions.map((cid) => {
              const card = CARDS_BY_ID.get(cid);
              if (!card) return null;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    playSfx('QUEST_CLAIM');
                    setState(pickTowerDraftCard(cid));
                  }}
                  className="card-hover-lift group flex flex-col items-center gap-2 rounded-xl border border-[#c99a45]/45 bg-black/55 p-3 text-center hover:border-[#f2cf84]"
                >
                  <div className="w-full max-w-[210px] overflow-hidden rounded-lg shadow-xl">
                    <RealMtgCard card={card} size="normal" />
                  </div>
                  <p className="font-display text-sm font-bold text-white group-hover:text-[#f2cf84]">
                    {card.name}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          PHASE 3: BALATRO-STYLE TOWER SHOP
         ===================================================================== */}
      {run.phase === 'SHOP' && (
        <section className="game-surface-gold space-y-5 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-[#f6e4ba]">
                <ShoppingBag className="h-5 w-5 text-amber-300" />
                Loja do Mercador da Torre
              </h2>
              <p className="text-xs text-slate-300">
                Compre Relíquias Coringas para multiplicar sua pontuação ou cure
                seu HP antes do próximo andar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setRemovingMode(false);
                setState(advanceToNextTowerFloor());
              }}
              className="inline-flex items-center gap-2 rounded-xl border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] px-6 py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg hover:brightness-110 active:translate-y-[1px]"
            >
              Avançar para o Andar {run.floor + 1}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* 3 Relics for Sale */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {run.shopRelicOfferIds.map((rid) => {
              const relic = TOWER_RELICS_BY_ID.get(rid);
              if (!relic) return null;
              const canBuy =
                run.coins >= relic.cost &&
                run.relicIds.length < TOWER_MAX_RELICS;
              return (
                <div
                  key={rid}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${relic.accent}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{relic.icon}</span>
                      <span className="rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                        {relic.rarity}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-white">
                      {relic.name}
                    </h3>
                    <p className="text-xs opacity-90">{relic.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => {
                      playSfx('QUEST_CLAIM');
                      setState(buyTowerShopRelic(rid));
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-black/65 py-2 font-mono text-xs font-bold text-amber-200 hover:bg-amber-950/80 disabled:opacity-40"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    Comprar ({relic.cost} Moedas)
                  </button>
                </div>
              );
            })}
          </div>

          {/* Services: Heal + Remove Card */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5">
              <div>
                <p className="font-display text-sm font-bold text-white">
                  ❤️ Poção de Éter (+8 HP)
                </p>
                <p className="text-xs text-slate-300">
                  Restaura vida para os próximos andares.
                </p>
              </div>
              <GameButton
                variant="primary"
                size="sm"
                disabled={
                  run.shopHealUsed || run.coins < 20 || run.hp >= run.maxHp
                }
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  setState(buyTowerHealPotion());
                }}
              >
                {run.shopHealUsed ? 'Usado' : '20 Moedas'}
              </GameButton>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/35 bg-sky-950/30 p-3.5">
              <div>
                <p className="font-display text-sm font-bold text-white">
                  🔥 Purificar Deck (-1 Carta)
                </p>
                <p className="text-xs text-slate-300">
                  Remova uma carta fraca para melhorar sua consistência.
                </p>
              </div>
              <GameButton
                variant="arcane"
                size="sm"
                disabled={
                  run.shopRemoveUsed || run.coins < 25 || totalDeckCards <= 15
                }
                onClick={() => {
                  playSfx('CLICK');
                  setRemovingMode((v) => !v);
                }}
              >
                {run.shopRemoveUsed ? 'Usado' : '25 Moedas'}
              </GameButton>
            </div>
          </div>

          {removingMode && !run.shopRemoveUsed && (
            <div className="rounded-lg border border-sky-400/40 bg-black/55 p-3">
              <p className="mb-2 font-display text-xs font-bold text-sky-300">
                Clique na carta que deseja remover do Deck (-25 Moedas):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {run.deckEntries.map((entry) => {
                  const card = CARDS_BY_ID.get(entry.cardId);
                  if (!card) return null;
                  return (
                    <button
                      key={entry.cardId}
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setState(removeCardFromTowerDeck(entry.cardId));
                        setRemovingMode(false);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400 hover:text-rose-200"
                    >
                      <Trash2 className="h-3 w-3 text-rose-400" />
                      {card.name} ({entry.qty}×)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          PHASE 4: VICTORY / DEFEAT END SCREEN
         ===================================================================== */}
      {(run.phase === 'VICTORY' || run.phase === 'DEFEAT') && (
        <section className="game-surface-gold mx-auto max-w-xl space-y-4 rounded-xl p-6 text-center">
          {run.phase === 'VICTORY' ? (
            <Crown className="mx-auto h-12 w-12 text-[#f2cf84]" />
          ) : (
            <Skull className="mx-auto h-12 w-12 text-rose-400" />
          )}
          <h2 className="font-display text-2xl font-extrabold text-white">
            {run.phase === 'VICTORY'
              ? 'TORRE DOS 100 ANDARES CONQUISTADA!'
              : `Run Encerrada no Andar ${run.floor}`}
          </h2>
          <p className="font-readable text-sm text-slate-300">
            Pontuação Final:{' '}
            <strong className="text-[#f2cf84]">
              {run.score.toLocaleString('pt-BR')} pontos
            </strong>{' '}
            · Sequência: {run.streak} vitórias · Relíquias:{' '}
            {run.relicIds.length}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <GameButton
              variant="primary"
              size="lg"
              onClick={() => {
                playSfx('CLICK');
                setState(abandonTowerRun());
              }}
            >
              <Sparkles className="h-4 w-4" />
              Iniciar Nova Escalada
            </GameButton>
          </div>
        </section>
      )}
    </div>
  );
}
