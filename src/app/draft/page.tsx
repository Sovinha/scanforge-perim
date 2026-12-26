'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  FastForward,
  GraduationCap,
  Layers,
  Minus,
  PackageOpen,
  Plus,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  DRAFT_CARDS_PER_PACK,
  DRAFT_MIN_DECK_SIZE,
  DRAFT_PACKS_PER_PLAYER,
  LIMITED_BOT_SKILLS,
  LIMITED_MODES,
  LIMITED_MODES_BY_ID,
  abandonDraft,
  autoPickRemainingDraft,
  classifyCardBread,
  computeAutoBasicLands,
  getCurrentDraftRound,
  loadDraftState,
  lockDraftDeckAndEnterTournament,
  makeDraftPick,
  markDraftRewardClaimed,
  startNewBoosterDraft,
  updateDraftMainDeck,
  type DraftPersistedPayload,
  type LimitedBotSkill,
  type LimitedModeId,
} from '@/engine/boosterDraft';
import {
  DEFAULT_LIMITED_EXPANSION_ID,
  LIMITED_EXPANSIONS,
  LIMITED_EXPANSIONS_BY_ID,
  type ExpansionCategory,
} from '@/engine/limitedExpansions';
import {
  getCharacterPortraitUrl,
  getScryfallCardImageUrl,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { CardDef, ManaColor } from '@/engine/types';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { ArenaCardPreviewModal } from '@/components/deckbuilder/ArenaDeckModals';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

const BASIC_LANDS: Array<{
  id: 'plains' | 'island' | 'swamp' | 'mountain' | 'forest';
  name: string;
  color: ManaColor;
}> = [
  { id: 'plains', name: 'Plains', color: 'W' },
  { id: 'island', name: 'Island', color: 'U' },
  { id: 'swamp', name: 'Swamp', color: 'B' },
  { id: 'mountain', name: 'Mountain', color: 'R' },
  { id: 'forest', name: 'Forest', color: 'G' },
];

function DraftTableDiagram({
  direction,
  packNumber,
  activeHighlight = true,
}: {
  direction: 'LEFT' | 'RIGHT';
  packNumber: number;
  activeHighlight?: boolean;
}) {
  const isClockwise = direction === 'LEFT';
  const seats = Array.from({ length: 8 }, (_, idx) => {
    const angleDeg = 90 + idx * 45;
    const rad = (angleDeg * Math.PI) / 180;
    const cx = 60 + Math.cos(rad) * 40;
    const cy = 60 + Math.sin(rad) * 40;
    return { idx, cx, cy };
  });

  return (
    <div className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 120 120" className="h-24 w-24">
        <circle
          cx="60"
          cy="60"
          r="40"
          fill="rgba(10,14,22,0.75)"
          stroke={isClockwise ? 'rgba(56,189,248,0.45)' : 'rgba(242,207,132,0.5)'}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <path
          d={
            isClockwise
              ? 'M 42 52 A 20 20 0 1 1 78 52'
              : 'M 78 52 A 20 20 0 1 0 42 52'
          }
          fill="none"
          stroke={isClockwise ? '#38bdf8' : '#f2cf84'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <polygon
          points={isClockwise ? '78,52 72,46 81,44' : '42,52 48,46 39,44'}
          fill={isClockwise ? '#38bdf8' : '#f2cf84'}
        />
        <text
          x="60"
          y="63"
          textAnchor="middle"
          className="fill-white font-mono text-[10px] font-bold"
        >
          P{packNumber} {isClockwise ? '↻' : '↺'}
        </text>
        {seats.map((s) => {
          const isYou = s.idx === 0;
          const isTarget =
            activeHighlight && (isClockwise ? s.idx === 1 : s.idx === 7);
          return (
            <g key={s.idx}>
              <circle
                cx={s.cx}
                cy={s.cy}
                r={isYou ? 7 : 5}
                fill={
                  isYou ? '#f2cf84' : isTarget ? '#38bdf8' : '#1e293b'
                }
                stroke={isYou ? '#fff' : 'rgba(255,255,255,0.4)'}
                strokeWidth={isYou ? 1.5 : 1}
              />
              {isYou && (
                <text
                  x={s.cx}
                  y={s.cy + 3}
                  textAnchor="middle"
                  className="fill-black font-mono text-[7px] font-black"
                >
                  V
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <span className="font-mono text-[10px] font-bold text-slate-300">
        {isClockwise ? 'Horário (← Esquerda)' : 'Anti-horário (→ Direita)'}
      </span>
    </div>
  );
}

export default function BoosterDraftPage() {
  const router = useRouter();
  const addBoosterTokens = useGameStore((s) => s.addBoosterTokens);
  const addScan = useGameStore((s) => s.addScan);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const selectActiveDeck = useGameStore((s) => s.selectActiveDeck);
  const recordDuelVictory = useGameStore((s) => s.recordDuelVictory);

  const [state, setState] = useState<DraftPersistedPayload>({
    draft: null,
    meta: { draftsCompleted: 0, trophies30: 0, totalMatchWins: 0 },
  });
  const [hydrated, setHydrated] = useState(false);
  const [previewCard, setPreviewCard] = useState<CardDef | null>(null);
  const [selectedBotSkill, setSelectedBotSkill] =
    useState<LimitedBotSkill>('MEDIUM');
  const [selectedExpansionId, setSelectedExpansionId] = useState<string>(
    DEFAULT_LIMITED_EXPANSION_ID
  );
  const [expansionTab, setExpansionTab] = useState<ExpansionCategory>('2026');
  const [showBreadHints, setShowBreadHints] = useState(true);
  const [pickTimerLeft, setPickTimerLeft] = useState<number | null>(null);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [poolFilterScope, setPoolFilterScope] = useState<'ALL' | 'IN_DECK' | 'SIDEBOARD'>('ALL');
  const [poolFilterColor, setPoolFilterColor] = useState<'ALL' | ManaColor>('ALL');
  const [poolFilterType, setPoolFilterType] = useState<'ALL' | 'CREATURE' | 'SPELL' | 'LAND'>('ALL');
  const [rightPanelTab, setRightPanelTab] = useState<'MAIN' | 'SIDEBOARD'>('MAIN');

  useEffect(() => {
    setState(loadDraftState());
    setHydrated(true);
  }, []);

  const draft = state.draft;
  const meta = state.meta;
  const modeDef = draft
    ? LIMITED_MODES_BY_ID.get(draft.modeId) ?? LIMITED_MODES[0]
    : null;
  const activeExpansion = draft?.expansionId
    ? LIMITED_EXPANSIONS_BY_ID.get(draft.expansionId) ?? null
    : null;
  const selectedExpansion =
    LIMITED_EXPANSIONS_BY_ID.get(selectedExpansionId) ?? LIMITED_EXPANSIONS[0];

  // Premier / Traditional Draft pick timer (45s per pick, auto-pick at 0)
  useEffect(() => {
    if (!draft || draft.phase !== 'DRAFTING' || !modeDef?.pickTimerSeconds) {
      setPickTimerLeft(null);
      return;
    }
    setPickTimerLeft(modeDef.pickTimerSeconds);
  }, [draft?.draftId, draft?.phase, draft?.packNumber, draft?.pickNumber, modeDef?.pickTimerSeconds]);

  useEffect(() => {
    if (pickTimerLeft === null || !draft || draft.phase !== 'DRAFTING') return;
    if (pickTimerLeft <= 0) {
      // Auto-pick first/best card in pack when timer expires
      playSfx('CLICK');
      setState(makeDraftPick(0));
      return;
    }
    const id = window.setTimeout(() => {
      setPickTimerLeft((t) => (t !== null ? t - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [pickTimerLeft, draft]);

  const poolCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!draft) return map;
    for (const id of draft.playerPool) {
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [draft]);

  const mainNonLandCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!draft) return map;
    for (const e of draft.playerMainNonLands) {
      map.set(e.cardId, e.qty);
    }
    return map;
  }, [draft]);

  const deckBreakdown = useMemo(() => {
    let creatures = 0;
    let spells = 0;
    let nonBasicLands = 0;
    const activeColors = new Set<ManaColor>();
    const curve: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    const colorCounts: Record<'W' | 'U' | 'B' | 'R' | 'G', number> = {
      W: 0,
      U: 0,
      B: 0,
      R: 0,
      G: 0,
    };

    if (draft) {
      for (const e of draft.playerMainNonLands) {
        const c = CARDS_BY_ID.get(e.cardId);
        if (!c) continue;
        if (c.type === 'LAND') {
          nonBasicLands += e.qty;
        } else {
          if (c.type === 'CREATURE') creatures += e.qty;
          else spells += e.qty;
          const bucket = c.cmc <= 1 ? 0 : c.cmc === 2 ? 1 : c.cmc === 3 ? 2 : c.cmc === 4 ? 3 : 4;
          curve[bucket] += e.qty;
        }
        for (const col of c.colors) {
          if (col === 'W' || col === 'U' || col === 'B' || col === 'R' || col === 'G') {
            activeColors.add(col);
            colorCounts[col] += e.qty;
          }
        }
      }
    }

    const bl = draft?.playerBasicLands;
    const basicLands = bl
      ? bl.plains + bl.island + bl.swamp + bl.mountain + bl.forest
      : 0;
    const totalLands = basicLands + nonBasicLands;
    const totalNonLands = creatures + spells;
    const total = totalNonLands + totalLands;
    return {
      creatures,
      spells,
      basicLands,
      totalLands,
      totalNonLands,
      total,
      colorCount: activeColors.size,
      curve,
      colorCounts,
    };
  }, [draft]);

  const uniquePoolCards = useMemo(() => {
    const list: Array<{ card: CardDef; poolQty: number; inMainQty: number }> = [];
    for (const [id, poolQty] of poolCounts.entries()) {
      const card = CARDS_BY_ID.get(id);
      if (!card) continue;
      list.push({
        card,
        poolQty,
        inMainQty: mainNonLandCounts.get(id) ?? 0,
      });
    }
    return list.sort(
      (a, b) => a.card.cmc - b.card.cmc || a.card.name.localeCompare(b.card.name)
    );
  }, [poolCounts, mainNonLandCounts]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center font-display text-sm text-slate-400">
        Preparando mesa Limitada (Draft & Selado)...
      </div>
    );
  }

  // =========================================================================
  // LOBBY — CHOOSE LIMITED MODE (QUICK / PREMIER / TRADITIONAL / SEALED)
  // =========================================================================
  if (!draft) {
    const selectedHeroArt = getScryfallCardImageUrl(
      selectedExpansion.bannerCardId,
      'art_crop'
    );
    return (
      <div className="space-y-5">
        {/* Cinematic Hero Banner with Dynamic Art from Selected Expansion */}
        <section className="relative overflow-hidden rounded-2xl border border-[#d6a954]/55 bg-[#0a0e18] p-5 shadow-[0_24px_65px_rgba(0,0,0,0.75)] sm:p-7">
          {selectedHeroArt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedHeroArt}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-26 transition-all duration-500 scale-105"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070a12] via-[#0a0f1d]/90 to-[#090d16]/75" />

          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/55 bg-sky-950/75 px-3 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sky-200">
                  <PackageOpen className="h-3.5 w-3.5 text-sky-300" />
                  Formatos Limitados Oficiais · Play Boosters (14 Cartas)
                </span>
                <span className="rounded-full border border-[#d6a954]/55 bg-[#2a200e]/80 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#f6dc9c]">
                  {selectedExpansion.code} · {selectedExpansion.name} ({selectedExpansion.year})
                </span>
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#f6e4ba] drop-shadow sm:text-4xl">
                Booster Draft &amp; Selado (Sealed Deck)
              </h1>
              <p className="font-readable text-xs leading-relaxed text-slate-200/90 sm:text-sm">
                Escolha qualquer expansão de <strong className="text-[#f2cf84]">2024–2026</strong>,
                abra <strong className="text-sky-200">Play Boosters de 14 cartas</strong>{' '}
                (com Slot 12 de terreno, Curingas e até 4 Raras/Míticas), monte um
                deck Limitado de <strong className="text-emerald-300">40+ cartas</strong>{' '}
                (sem limite de 4 cópias + terrenos básicos ilimitados) e leve suas raras na regra{' '}
                <strong className="text-amber-200">Keep What You Draft</strong>!
              </p>
            </div>

            {/* Meta Stats */}
            <div className="grid shrink-0 grid-cols-3 gap-2.5 lg:w-60 lg:grid-cols-1">
              <div className="rounded-xl border border-[#d6a954]/30 bg-black/65 px-3.5 py-2 text-center backdrop-blur-md lg:flex lg:items-center lg:justify-between lg:text-left">
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  Troféus
                </span>
                <span className="block font-mono text-lg font-black text-[#f2cf84]">
                  {meta.trophies30}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-black/65 px-3.5 py-2 text-center backdrop-blur-md lg:flex lg:items-center lg:justify-between lg:text-left">
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  Vitórias Limitadas
                </span>
                <span className="block font-mono text-lg font-black text-emerald-300">
                  {meta.totalMatchWins}
                </span>
              </div>
              <div className="rounded-xl border border-sky-400/25 bg-black/65 px-3.5 py-2 text-center backdrop-blur-md lg:flex lg:items-center lg:justify-between lg:text-left">
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  Eventos Concluídos
                </span>
                <span className="block font-mono text-lg font-black text-sky-300">
                  {meta.draftsCompleted}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* AI Bot Skill Selector (Fácil / Médio / Difícil) */}
        <section className="game-surface flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
              Nível da IA dos 7 Jogadores da Mesa (Draft + Duelo DeepSeek)
            </p>
            <p className="text-xs text-slate-300">
              {LIMITED_BOT_SKILLS.find((s) => s.id === selectedBotSkill)?.subtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {LIMITED_BOT_SKILLS.map((sk) => {
              const active = selectedBotSkill === sk.id;
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setSelectedBotSkill(sk.id);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-left transition ${
                    active
                      ? sk.id === 'HARD'
                        ? 'border-rose-400 bg-rose-950/75 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                        : sk.id === 'MEDIUM'
                          ? 'border-[#f2cf84] bg-[#2e2310]/85 text-[#f6e4ba]'
                          : 'border-emerald-400 bg-emerald-950/70 text-emerald-100'
                      : 'border-white/15 bg-black/45 text-slate-300 hover:border-white/35'
                  }`}
                >
                  <span className="block font-display text-xs font-extrabold">
                    {sk.label}
                  </span>
                  <span className="block font-mono text-[9.5px] opacity-80">
                    {sk.duelStarsLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Organized Expansion Browser (2026 / 2025 / 2024 / Especiais / Não Draftáveis) */}
        <section className="game-surface space-y-3 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
                1. Escolha a Expansão (Play Boosters · Pick-Two · Cube · Referência)
              </p>
              <p className="text-xs text-slate-300">
                Expansão selecionada:{' '}
                <strong className="text-[#f6e4ba]">{selectedExpansion.name}</strong>{' '}
                <span className="font-mono text-[10.5px] text-slate-400">
                  ({selectedExpansion.productType})
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-black/50 p-1 text-[10.5px] font-display font-bold">
              {(
                [
                  ['2026', '2026 (7)'],
                  ['2025', '2025 (7)'],
                  ['2024', '2024 (6)'],
                  ['SPECIAL', 'Especiais / Cube'],
                  ['NON_DRAFTABLE', 'Não Draftáveis'],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setExpansionTab(cat);
                  }}
                  className={`rounded-md px-2.5 py-1 transition ${
                    expansionTab === cat
                      ? cat === 'NON_DRAFTABLE'
                        ? 'bg-rose-600/80 text-white'
                        : 'bg-[#d6a954] text-[#0a0d13]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {LIMITED_EXPANSIONS.filter((e) => e.category === expansionTab).map((exp) => {
              const isSelected = selectedExpansionId === exp.id;
              const isBlocked = !exp.supportsDraft && !exp.supportsSealed;
              const expArt = getScryfallCardImageUrl(exp.bannerCardId, 'art_crop');
              return (
                <button
                  key={exp.id}
                  type="button"
                  disabled={isBlocked}
                  onClick={() => {
                    if (isBlocked) return;
                    playSfx('CLICK');
                    setSelectedExpansionId(exp.id);
                  }}
                  className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-b text-left shadow-lg transition ${exp.accentClass} ${
                    isBlocked
                      ? 'cursor-not-allowed border-rose-500/40 opacity-80 grayscale-[45%]'
                      : isSelected
                        ? 'border-[#f2cf84] ring-2 ring-[#f2cf84]/75 shadow-[0_0_24px_rgba(214,169,84,0.32)] -translate-y-0.5'
                        : 'border-white/15 hover:border-white/40 hover:-translate-y-0.5'
                  }`}
                >
                  <div>
                    {/* Full-bleed Collection Art Header */}
                    <div className="relative h-24 w-full overflow-hidden bg-slate-950">
                      {expArt && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={expArt}
                          alt={exp.name}
                          loading="lazy"
                          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/45 to-black/25" />

                      <div className="absolute inset-x-2.5 top-2 flex items-center justify-between gap-1.5">
                        <span className="rounded-md border border-white/20 bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-[#f6dc9c] backdrop-blur-xs">
                          {exp.code} · {exp.year}
                        </span>
                        {exp.arenaActiveBadge && (
                          <span className="rounded-md border border-sky-400/50 bg-sky-950/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-200 backdrop-blur-xs">
                            {exp.arenaActiveBadge}
                          </span>
                        )}
                      </div>

                      <div className="absolute inset-x-2.5 bottom-1.5 flex items-end justify-between gap-1">
                        <h3 className="font-display text-sm font-extrabold leading-tight text-white drop-shadow">
                          {exp.name}
                        </h3>
                        {exp.packProfile?.colorBias && (
                          <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5">
                            {exp.packProfile.colorBias.slice(0, 3).map((col) => (
                              <MtgManaIcon key={col} color={col} size="xs" />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Body */}
                    <div className="space-y-1.5 p-3">
                      <p className="font-mono text-[9.5px] font-semibold text-amber-200/80">
                        {exp.productType}
                      </p>
                      <p className="font-readable text-[11px] leading-snug text-slate-200/90">
                        {exp.nonDraftableReason ?? exp.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 border-t border-white/10 bg-black/35 px-3 py-2 font-mono text-[9.5px] font-bold">
                    {isBlocked ? (
                      <span className="rounded border border-rose-400/50 bg-rose-950/70 px-2 py-0.5 text-rose-200">
                        ✕ Sem Draft / Sem Selado
                      </span>
                    ) : (
                      <>
                        {exp.supportsDraft && (
                          <span className="rounded border border-sky-400/40 bg-sky-950/60 px-1.5 py-0.5 text-sky-200">
                            ✔ Draft
                          </span>
                        )}
                        {exp.supportsSealed ? (
                          <span className="rounded border border-emerald-400/40 bg-emerald-950/60 px-1.5 py-0.5 text-emerald-200">
                            ✔ Selado
                          </span>
                        ) : (
                          <span className="rounded border border-white/10 bg-black/50 px-1.5 py-0.5 text-slate-400">
                            Apenas Draft
                          </span>
                        )}
                        {exp.pickTwoFocus && (
                          <span className="rounded border border-amber-400/50 bg-amber-950/60 px-1.5 py-0.5 text-amber-200">
                            ⚡ Pick-Two 4P
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5 Official Limited Mode Cards */}
        <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
          {LIMITED_MODES.map((m) => {
            const modeAllowed = m.isSealed
              ? selectedExpansion.supportsSealed
              : selectedExpansion.supportsDraft;
            const isRecommended =
              (m.id === 'PICK_TWO_DRAFT' && selectedExpansion.pickTwoFocus) ||
              (m.id === 'QUICK_DRAFT' && !selectedExpansion.pickTwoFocus && !m.isSealed);
            return (
            <div
              key={m.id}
              className={`card-hover-lift game-surface flex flex-col justify-between gap-4 rounded-xl p-4 ${
                !modeAllowed
                  ? 'opacity-50 border-white/10'
                  : m.isSealed
                    ? 'border-emerald-400/45'
                    : m.id === 'PICK_TWO_DRAFT'
                      ? 'border-amber-400/60'
                      : m.id === 'TRADITIONAL_DRAFT'
                        ? 'border-[#f2cf84]/55'
                        : 'border-sky-400/40'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                      m.isSealed
                        ? 'bg-emerald-950/80 text-emerald-300'
                        : m.id === 'PICK_TWO_DRAFT'
                          ? 'bg-amber-950/80 text-amber-300'
                          : m.id === 'TRADITIONAL_DRAFT'
                            ? 'bg-amber-950/80 text-[#f2cf84]'
                            : 'bg-sky-950/80 text-sky-300'
                    }`}
                  >
                    {m.isSealed ? '6 Boosters · 84c' : '3 Boosters · 42c'}
                  </span>
                  {isRecommended && modeAllowed && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                      ★ Recomendado
                    </span>
                  )}
                  {m.pickTimerSeconds && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-300">
                      <Clock className="h-3 w-3" />
                      {m.pickTimerSeconds}s
                    </span>
                  )}
                </div>
                <h2 className="font-display text-base font-extrabold text-white">
                  {m.name}
                </h2>
                <p className="font-mono text-[10px] font-semibold text-slate-300">
                  {m.badge}
                </p>
                <p className="font-readable text-xs leading-relaxed text-slate-400">
                  {m.description}
                </p>
              </div>

              <button
                type="button"
                disabled={!modeAllowed}
                onClick={() => {
                  if (!modeAllowed) return;
                  playSfx('PORTAL');
                  setState(
                    startNewBoosterDraft(
                      m.id as LimitedModeId,
                      selectedBotSkill,
                      selectedExpansion.id
                    )
                  );
                }}
                className={`flex w-full items-center justify-center gap-1.5 rounded-lg border-b-[3px] py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 ${
                  m.isSealed
                    ? 'border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700'
                    : m.id === 'PICK_TWO_DRAFT'
                      ? 'border-amber-800 bg-gradient-to-b from-amber-500 to-amber-700'
                      : m.id === 'TRADITIONAL_DRAFT'
                        ? 'border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c]'
                        : 'border-[#0369a1] bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1]'
                }`}
              >
                <PackageOpen className="h-4 w-4" />
                {!modeAllowed
                  ? 'Indisponível neste Set'
                  : m.isSealed
                    ? 'Abrir 6 Boosters'
                    : `Iniciar ${m.name}`}
              </button>
            </div>
            );
          })}
        </section>

        {/* 3-Booster Official Rotation Diagram + BREAD Guide */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="game-surface rounded-xl p-4 lg:col-span-7">
            <p className="mb-3 text-center font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
              Fluxo Oficial da Mesa de 8 Lugares no Draft (Você = V)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col items-center rounded-lg border border-white/10 bg-black/40 p-2.5">
                <p className="mb-1 font-display text-xs font-bold text-sky-300">
                  Booster 1
                </p>
                <DraftTableDiagram direction="LEFT" packNumber={1} />
              </div>
              <div className="flex flex-col items-center rounded-lg border border-white/10 bg-black/40 p-2.5">
                <p className="mb-1 font-display text-xs font-bold text-[#f2cf84]">
                  Booster 2
                </p>
                <DraftTableDiagram direction="RIGHT" packNumber={2} />
              </div>
              <div className="flex flex-col items-center rounded-lg border border-white/10 bg-black/40 p-2.5">
                <p className="mb-1 font-display text-xs font-bold text-sky-300">
                  Booster 3
                </p>
                <DraftTableDiagram direction="LEFT" packNumber={3} />
              </div>
            </div>
          </section>

          <section className="game-surface rounded-xl p-4 lg:col-span-5">
            <p className="mb-2.5 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
              <GraduationCap className="h-4 w-4" />
              Método BREAD & Esqueleto de 40 Cartas
            </p>
            <ul className="space-y-1.5 font-readable text-xs text-slate-300">
              <li>
                <strong className="text-orange-300">B — Bombs:</strong> raras/míticas
                que vencem a partida sozinhas.
              </li>
              <li>
                <strong className="text-rose-300">R — Removal:</strong> destruição,
                exílio, dano direto e anulações.
              </li>
              <li>
                <strong className="text-sky-300">E — Evasion:</strong> criaturas com
                Voar, Ameaçar, Atropelar ou Toque Mortífero.
              </li>
              <li>
                <strong className="text-emerald-300">A — Aggro / Curva:</strong>{' '}
                criaturas eficientes de custo 2 e 3.
              </li>
              <li>
                <strong className="text-slate-400">D — Duds:</strong> preenchimento
                que geralmente vai para o Sideboard.
              </li>
            </ul>
            <p className="mt-2.5 border-t border-white/10 pt-2 font-mono text-[10.5px] text-amber-200">
              Ideal: 40 cartas · 17 terrenos · 15–17 criaturas · 6–8 mágicas · 2 cores ·
              Sem limite de 4 cópias!
            </p>
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 1: LIVE 8-SEAT BOOSTER DRAFTING
  // =========================================================================
  if (draft.phase === 'DRAFTING') {
    const currentPack = draft.packsInSeats[0] ?? [];
    return (
      <div className="space-y-3.5">
        <header className="game-surface-gold flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/55 bg-sky-950/75 px-2.5 py-1 font-mono text-xs font-black text-sky-200">
              <PackageOpen className="h-4 w-4 text-sky-300" />
              {modeDef?.name} · P{draft.packNumber}/{DRAFT_PACKS_PER_PLAYER} · PICK{' '}
              {draft.pickNumber}/{DRAFT_CARDS_PER_PACK}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#f2cf84]/45 bg-[#2e2310]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-[#f6dc9c]">
              {draft.passDirection === 'LEFT' ? (
                <>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  HORÁRIO (ESQUERDA)
                </>
              ) : (
                <>
                  ANTI-HORÁRIO (DIREITA)
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </span>
            {pickTimerLeft !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs font-black ${
                  pickTimerLeft <= 10
                    ? 'animate-pulse border-rose-400 bg-rose-950/80 text-rose-200'
                    : 'border-amber-400/50 bg-amber-950/60 text-amber-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {pickTimerLeft}s
              </span>
            )}
            {activeExpansion && (
              <span className="rounded-md border border-sky-400/50 bg-sky-950/60 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                {activeExpansion.code} · {activeExpansion.name}
              </span>
            )}
            {draft.modeId === 'PICK_TWO_DRAFT' && (
              <span className="rounded-md border border-amber-400/60 bg-amber-950/60 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                ⚡ Pick-Two: faltam {draft.picksLeftInCurrentPass ?? 2} carta(s) neste pacote
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GameButton
              variant={showBreadHints ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setShowBreadHints((v) => !v);
              }}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              BREAD: {showBreadHints ? 'ON' : 'OFF'}
            </GameButton>
            <GameButton
              variant="arcane"
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setState(autoPickRemainingDraft());
              }}
            >
              <FastForward className="h-3.5 w-3.5" />
              Auto-Pick
            </GameButton>
            <GameButton
              variant="danger"
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setState(abandonDraft());
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sair
            </GameButton>
          </div>
        </header>

        {/* 8-Player Pod Bar with Passing Flow */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[#f2cf84] bg-[#2e2310]/85 px-2.5 py-1.5 shadow-[0_0_12px_rgba(242,207,132,0.25)]">
            <Users className="h-3.5 w-3.5 text-[#f2cf84]" />
            <span className="font-display text-xs font-bold text-[#f6e4ba]">
              Assento 1: Você ({draft.playerPool.length}/42)
            </span>
          </div>
          <span className="shrink-0 font-mono text-xs font-black text-sky-300">
            {draft.passDirection === 'LEFT' ? '←' : '→'}
          </span>
          {draft.bots.map((bot, i) => {
            const isPassTarget =
              draft.passDirection === 'LEFT'
                ? bot.seatIndex === 1
                : bot.seatIndex === 7;
            const isReceiveFrom =
              draft.passDirection === 'LEFT'
                ? bot.seatIndex === 7
                : bot.seatIndex === 1;
            return (
              <div key={bot.id} className="flex shrink-0 items-center gap-1.5">
                <div
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${
                    isPassTarget
                      ? 'border-sky-400/60 bg-sky-950/55'
                      : isReceiveFrom
                        ? 'border-emerald-400/50 bg-emerald-950/45'
                        : 'border-white/10 bg-black/50'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getCharacterPortraitUrl(bot.id, bot.portraitScryfall)}
                    alt={bot.name}
                    loading="lazy"
                    decoding="async"
                    className="h-6 w-6 rounded-full border border-white/25 object-cover"
                  />
                  <div className="leading-tight">
                    <span className="block max-w-[95px] truncate text-[11px] font-semibold text-slate-200">
                      {bot.name.split(',')[0]}
                    </span>
                    {isPassTarget && (
                      <span className="block font-mono text-[8.5px] font-bold text-sky-300">
                        Recebe seu pack
                      </span>
                    )}
                    {isReceiveFrom && (
                      <span className="block font-mono text-[8.5px] font-bold text-emerald-300">
                        Passa p/ você
                      </span>
                    )}
                  </div>
                </div>
                {i < draft.bots.length - 1 && (
                  <span className="font-mono text-[10px] text-slate-500">
                    {draft.passDirection === 'LEFT' ? '←' : '→'}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Main 2-Column Draft View */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section
            key={`pack-${draft.packNumber}-pick-${draft.pickNumber}`}
            className="page-enter game-surface rounded-xl p-4 lg:col-span-9"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#f6e4ba]">
                Play Booster na Sua Mão ({currentPack.length} cartas) — clique
                para escolher 1 carta
              </h2>
              <span className="hidden font-mono text-[10.5px] text-slate-400 sm:inline">
                Clique direito ou 👁️ para ampliar
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {currentPack.map((cid, idx) => {
                const card = CARDS_BY_ID.get(cid);
                if (!card) return null;
                const bread = showBreadHints ? classifyCardBread(card) : null;
                return (
                  <div
                    key={`${cid}-${idx}`}
                    onClick={() => {
                      playSfx('QUEST_CLAIM');
                      setState(makeDraftPick(idx));
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      playSfx('CLICK');
                      setPreviewCard(card);
                    }}
                    className="group relative cursor-pointer select-none"
                  >
                    <div className="relative overflow-hidden rounded-[7px] shadow-[0_10px_22px_rgba(0,0,0,0.7)] transition duration-150 group-hover:-translate-y-1.5 group-hover:ring-2 group-hover:ring-[#f2cf84]">
                      <RealMtgCard card={card} size="small" />
                      {bread && (
                        <span
                          title={`BREAD: ${bread.label}`}
                          className={`absolute left-1.5 top-1.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-black shadow ${bread.badgeClass}`}
                        >
                          {bread.letter}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Ampliar ${card.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          playSfx('CLICK');
                          setPreviewCard(card);
                        }}
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/80 text-slate-200 opacity-0 transition hover:border-[#f2cf84] hover:text-[#f2cf84] group-hover:opacity-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="game-surface-gold flex max-h-[72vh] flex-col overflow-hidden rounded-xl lg:col-span-3">
            <div className="flex flex-col items-center border-b border-[#c99a45]/30 bg-black/55 px-3 py-2.5">
              <DraftTableDiagram
                direction={draft.passDirection}
                packNumber={draft.packNumber}
              />
              <h3 className="mt-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#f6e4ba]">
                Suas Escolhas ({draft.playerPool.length}/42)
              </h3>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
              {uniquePoolCards.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  Escolha sua primeira carta do Pacote 1!
                </p>
              ) : (
                uniquePoolCards.map(({ card, poolQty }) => (
                  <div
                    key={card.id}
                    onClick={() => setPreviewCard(card)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded border border-white/10 bg-black/45 px-2 py-1 text-xs hover:border-[#f2cf84]/60"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MtgManaIcon color={card.colors[0] ?? 'C'} size="sm" />
                      <span className="truncate font-semibold text-slate-100">
                        {card.name}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] font-bold text-[#f2cf84]">
                      {poolQty}×
                    </span>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>

        {previewCard && (
          <ArenaCardPreviewModal
            card={previewCard}
            inDeckQty={poolCounts.get(previewCard.id) ?? 0}
            ownedQty={poolCounts.get(previewCard.id) ?? 0}
            onAdd={() => setPreviewCard(null)}
            onRemove={() => setPreviewCard(null)}
            onClose={() => setPreviewCard(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: 40-CARD LIMITED DECKBUILDER (DRAFT 42c OR SEALED 84c)
  // =========================================================================
  if (draft.phase === 'DECKBUILD') {
    const mutateMainCard = (cardId: string, delta: number) => {
      // Official Limited rule: NO 4-copy limit! You can play all drafted/opened copies.
      const maxOwned = poolCounts.get(cardId) ?? 0;
      const curQty = mainNonLandCounts.get(cardId) ?? 0;
      const nextQty = Math.max(0, Math.min(maxOwned, curQty + delta));
      const nextList =
        nextQty === 0
          ? draft.playerMainNonLands.filter((e) => e.cardId !== cardId)
          : curQty > 0
            ? draft.playerMainNonLands.map((e) =>
                e.cardId === cardId ? { ...e, qty: nextQty } : e
              )
            : [...draft.playerMainNonLands, { cardId, qty: nextQty }];
      setState(updateDraftMainDeck(nextList, draft.playerBasicLands));
    };

    const mutateBasicLand = (
      landId: keyof typeof draft.playerBasicLands,
      delta: number
    ) => {
      const nextLands = {
        ...draft.playerBasicLands,
        [landId]: Math.max(
          0,
          Math.min(25, draft.playerBasicLands[landId] + delta)
        ),
      };
      setState(updateDraftMainDeck(draft.playerMainNonLands, nextLands));
    };

    const canLock = deckBreakdown.total >= DRAFT_MIN_DECK_SIZE;
    const sideboardCount = Math.max(0, draft.playerPool.length - deckBreakdown.totalNonLands - (deckBreakdown.totalLands - deckBreakdown.basicLands));
    const maxCurve = Math.max(1, ...deckBreakdown.curve);

    const filteredPoolCards = uniquePoolCards.filter(({ card, poolQty, inMainQty }) => {
      if (poolFilterScope === 'IN_DECK' && inMainQty <= 0) return false;
      if (poolFilterScope === 'SIDEBOARD' && poolQty - inMainQty <= 0) return false;
      if (poolFilterColor !== 'ALL' && !card.colors.includes(poolFilterColor)) return false;
      if (poolFilterType === 'CREATURE' && card.type !== 'CREATURE') return false;
      if (poolFilterType === 'LAND' && card.type !== 'LAND') return false;
      if (
        poolFilterType === 'SPELL' &&
        (card.type === 'CREATURE' || card.type === 'LAND')
      ) {
        return false;
      }
      return true;
    });

    const sideboardEntries = uniquePoolCards
      .filter(({ poolQty, inMainQty }) => poolQty - inMainQty > 0)
      .map(({ card, poolQty, inMainQty }) => ({
        card,
        qty: poolQty - inMainQty,
        poolQty,
        inMainQty,
      }));

    const renderManaPipsCompact = (manaCost: string) => {
      const tokens = manaCost.match(/\{([^}]+)\}/g) ?? [];
      if (tokens.length === 0) return null;
      return (
        <span className="inline-flex shrink-0 items-center gap-0.5">
          {tokens.map((raw, idx) => {
            const sym = raw.slice(1, -1).toUpperCase();
            if (sym === 'W' || sym === 'U' || sym === 'B' || sym === 'R' || sym === 'G' || sym === 'C') {
              return <MtgManaIcon key={`${sym}-${idx}`} color={sym as ManaColor} size="xs" />;
            }
            return (
              <span
                key={`${sym}-${idx}`}
                className="inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-slate-500/60 bg-slate-800 px-1 font-mono text-[9px] font-black text-slate-100"
              >
                {sym}
              </span>
            );
          })}
        </span>
      );
    };

    const TYPE_SHORT_PT: Record<CardDef['type'], string> = {
      CREATURE: 'Criatura',
      INSTANT: 'Instantânea',
      SORCERY: 'Feitiço',
      LAND: 'Terreno',
      ARTIFACT: 'Artefato',
      ENCHANTMENT: 'Encantamento',
    };

    const COLOR_BORDER: Record<string, string> = {
      W: 'border-l-amber-200/80',
      U: 'border-l-sky-400/85',
      B: 'border-l-purple-400/85',
      R: 'border-l-rose-400/85',
      G: 'border-l-emerald-400/85',
      C: 'border-l-slate-400/75',
    };

    return (
      <div className="space-y-4">
        {/* Redesigned Executive Top Menu */}
        <header className="game-surface-gold space-y-3 rounded-2xl border border-[#d6a954]/45 px-4 py-3.5 shadow-xl">
          <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
            {/* Left: Mode Title & Quick Guide */}
            <div className="space-y-1 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-2">
                {activeExpansion && (
                  <span className="rounded-md border border-sky-400/55 bg-sky-950/60 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-200">
                    {activeExpansion.code} · {activeExpansion.name}
                  </span>
                )}
                <span className="rounded-md border border-[#d6a954]/60 bg-[#d6a954]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#f6dc9c]">
                  {modeDef?.name ?? 'Limited'}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Mín. {DRAFT_MIN_DECK_SIZE} cartas · Sem limite de 4 cópias
                </span>
              </div>
              <h1 className="font-display text-lg font-extrabold leading-tight text-[#f6e4ba]">
                Montagem do Deck Limitado
              </h1>
              <p className="text-[11px] text-slate-300">
                Clique para mover entre Deck e{' '}
                <strong className="text-sky-300">Sideboard ({sideboardCount})</strong> ·
                Deixe o mouse <strong className="text-amber-200">2s</strong> em qualquer carta para abrir detalhes.
              </p>
            </div>

            {/* Center: Live Mana Curve & Active Colors */}
            <div className="flex flex-wrap items-center justify-start gap-4 rounded-xl border border-white/10 bg-black/45 px-3 py-2 lg:col-span-4 lg:justify-center">
              {/* Mini Mana Curve */}
              <div className="flex items-end gap-1.5">
                {(['0-1', '2', '3', '4', '5+'] as const).map((label, idx) => {
                  const val = deckBreakdown.curve[idx];
                  const pct = Math.round((val / maxCurve) * 100);
                  return (
                    <div key={label} className="flex flex-col items-center gap-0.5">
                      <span className="font-mono text-[9px] font-bold text-slate-300">
                        {val}
                      </span>
                      <div className="flex h-8 w-4 items-end rounded-sm bg-white/5 p-[1px]">
                        <div
                          style={{ height: `${Math.max(val > 0 ? 18 : 4, pct)}%` }}
                          className="w-full rounded-sm bg-gradient-to-t from-[#d6a954] to-[#fde68a]"
                        />
                      </div>
                      <span className="font-mono text-[8.5px] text-slate-400">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="h-10 w-px bg-white/10" />

              {/* Active Color Distribution */}
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                  Cores no Deck
                </span>
                <div className="flex items-center gap-1.5">
                  {(['W', 'U', 'B', 'R', 'G'] as const).map((col) => {
                    const count = deckBreakdown.colorCounts[col];
                    return (
                      <div
                        key={col}
                        className={`flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          count > 0
                            ? 'border-white/20 bg-white/10 text-white'
                            : 'border-white/5 bg-black/30 text-slate-500 opacity-50'
                        }`}
                      >
                        <MtgManaIcon color={col} size="xs" />
                        <span>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Primary Actions */}
            <div className="flex flex-wrap items-center justify-start gap-2 lg:col-span-3 lg:justify-end">
              <button
                type="button"
                disabled={!canLock}
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  setState(lockDraftDeckAndEnterTournament());
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] px-4 py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110 disabled:opacity-45"
              >
                <Swords className="h-4 w-4" />
                Confirmar &amp; Jogar
              </button>
              <GameButton
                variant="danger"
                size="sm"
                onClick={() => {
                  playSfx('CLICK');
                  setState(abandonDraft());
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Sair
              </GameButton>
            </div>
          </div>

          {/* Row 2: Structured Skeleton Metrics + Pool Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-2.5">
            {/* Skeleton KPIs */}
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
              <span
                className={`rounded-md border px-2 py-1 font-bold ${
                  deckBreakdown.total === 40
                    ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                    : deckBreakdown.total > 40
                      ? 'border-amber-400/60 bg-amber-950/60 text-amber-200'
                      : 'border-rose-400/60 bg-rose-950/60 text-rose-200'
                }`}
              >
                Deck: {deckBreakdown.total}/40
              </span>
              <span
                className={`rounded-md border px-2 py-1 ${
                  deckBreakdown.totalLands >= 16 && deckBreakdown.totalLands <= 18
                    ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-200'
                    : 'border-white/15 bg-black/45 text-slate-300'
                }`}
              >
                Terrenos: {deckBreakdown.totalLands} <span className="text-slate-400">(17)</span>
              </span>
              <span
                className={`rounded-md border px-2 py-1 ${
                  deckBreakdown.creatures >= 14 && deckBreakdown.creatures <= 18
                    ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-200'
                    : 'border-white/15 bg-black/45 text-slate-300'
                }`}
              >
                Criaturas: {deckBreakdown.creatures} <span className="text-slate-400">(15–17)</span>
              </span>
              <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 text-slate-300">
                Mágicas: {deckBreakdown.spells} <span className="text-slate-400">(6–8)</span>
              </span>
              <span
                className={`rounded-md border px-2 py-1 ${
                  deckBreakdown.colorCount <= 2
                    ? 'border-sky-400/45 bg-sky-950/40 text-sky-200'
                    : 'border-amber-400/60 bg-amber-950/50 text-amber-200'
                }`}
              >
                Cores: {deckBreakdown.colorCount} <span className="opacity-75">(ideal 2)</span>
              </span>
            </div>

            {/* Pool Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center rounded-lg border border-white/10 bg-black/50 p-0.5 text-[10px] font-bold">
                {(
                  [
                    ['ALL', 'Todas'],
                    ['IN_DECK', 'No Deck'],
                    ['SIDEBOARD', 'Sideboard'],
                  ] as const
                ).map(([scope, label]) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setPoolFilterScope(scope)}
                    className={`rounded-md px-2 py-1 transition ${
                      poolFilterScope === scope
                        ? 'bg-[#d6a954] text-[#0a0d13]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-black/50 p-0.5">
                <button
                  type="button"
                  onClick={() => setPoolFilterColor('ALL')}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    poolFilterColor === 'ALL'
                      ? 'bg-sky-500/30 text-sky-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All
                </button>
                {(['W', 'U', 'B', 'R', 'G', 'C'] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() =>
                      setPoolFilterColor((cur) => (cur === col ? 'ALL' : col))
                    }
                    className={`rounded p-0.5 transition ${
                      poolFilterColor === col
                        ? 'bg-white/20 ring-1 ring-[#d6a954]'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <MtgManaIcon color={col} size="xs" />
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-lg border border-white/10 bg-black/50 p-0.5 text-[10px] font-bold">
                {(
                  [
                    ['ALL', 'Tipo'],
                    ['CREATURE', 'Criaturas'],
                    ['SPELL', 'Mágicas'],
                    ['LAND', 'Terrenos'],
                  ] as const
                ).map(([tp, label]) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setPoolFilterType(tp)}
                    className={`rounded-md px-2 py-1 transition ${
                      poolFilterType === tp
                        ? 'bg-sky-500/30 text-sky-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Pool / Sideboard */}
          <section className="game-surface rounded-xl p-4 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#f6e4ba]">
                Pool {modeDef?.isSealed ? 'Selado (6 Play Boosters · 84c)' : 'Draftado (42c)'}{' '}
                <span className="font-mono text-xs font-normal text-slate-400">
                  ({filteredPoolCards.length} exibidas)
                </span>
              </h2>
              <span className="font-mono text-[10.5px] text-slate-400">
                Clique esquerdo: +1 no Deck · Mouse 2s ou clique direito: detalhes
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {filteredPoolCards.map(({ card, poolQty, inMainQty }) => {
                const remaining = poolQty - inMainQty;
                return (
                  <div
                    key={card.id}
                    onClick={() => {
                      if (remaining > 0) {
                        playSfx('CLICK');
                        mutateMainCard(card.id, 1);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setPreviewCard(card);
                    }}
                    className={`group relative cursor-pointer select-none ${
                      remaining === 0 ? 'opacity-45' : ''
                    }`}
                  >
                    <div className="relative overflow-hidden rounded-[6px] shadow-md transition group-hover:-translate-y-1">
                      <RealMtgCard card={card} size="small" />
                      <span className="absolute right-1 top-1 rounded border border-[#f2cf84]/70 bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#f6dc9c]">
                        {inMainQty}/{poolQty}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Maindeck & Sideboard Picked Cards with Rich Card Info + Basic Lands */}
          <aside className="game-surface-gold flex max-h-[78vh] flex-col overflow-hidden rounded-xl lg:col-span-4">
            <div className="space-y-2 border-b border-[#c99a45]/30 bg-black/55 p-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold uppercase text-[#f2cf84]">
                  Terrenos Básicos Ilimitados ({deckBreakdown.basicLands})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('MANA');
                    const auto = computeAutoBasicLands(
                      draft.playerMainNonLands,
                      DRAFT_MIN_DECK_SIZE
                    );
                    setState(updateDraftMainDeck(draft.playerMainNonLands, auto));
                  }}
                  className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-950/60 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200 hover:bg-sky-900/70"
                >
                  <Wand2 className="h-3 w-3" />
                  Auto-Terrenos
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {BASIC_LANDS.map((bl) => (
                  <div
                    key={bl.id}
                    className="flex flex-col items-center gap-1 rounded border border-white/10 bg-black/50 p-1.5"
                  >
                    <MtgManaIcon color={bl.color} size="sm" />
                    <span className="font-mono text-xs font-black text-white">
                      {draft.playerBasicLands[bl.id]}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => mutateBasicLand(bl.id, -1)}
                        className="flex h-5 w-5 items-center justify-center rounded bg-white/10 text-slate-200 hover:bg-rose-500/40"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => mutateBasicLand(bl.id, 1)}
                        className="flex h-5 w-5 items-center justify-center rounded bg-white/10 text-slate-200 hover:bg-emerald-500/40"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tabs: Deck Principal vs Sideboard */}
            <div className="grid grid-cols-2 border-b border-white/10 bg-black/45 p-1 text-[11px] font-display font-bold">
              <button
                type="button"
                onClick={() => setRightPanelTab('MAIN')}
                className={`rounded-lg py-1.5 transition ${
                  rightPanelTab === 'MAIN'
                    ? 'bg-[#d6a954]/25 text-[#f6dc9c] ring-1 ring-[#d6a954]/60'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Cartas Escolhidas ({deckBreakdown.total - deckBreakdown.basicLands})
              </button>
              <button
                type="button"
                onClick={() => setRightPanelTab('SIDEBOARD')}
                className={`rounded-lg py-1.5 transition ${
                  rightPanelTab === 'SIDEBOARD'
                    ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sideboard ({sideboardCount})
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {rightPanelTab === 'MAIN' ? (
                draft.playerMainNonLands.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Clique nas cartas do pool à esquerda para montar seu deck.
                  </p>
                ) : (
                  draft.playerMainNonLands.map((entry) => {
                    const card = CARDS_BY_ID.get(entry.cardId);
                    if (!card) return null;
                    const poolQty = poolCounts.get(card.id) ?? entry.qty;
                    const bread = classifyCardBread(card);
                    const artUrl = getScryfallCardImageUrl(card.id, 'art_crop');
                    const borderColor =
                      COLOR_BORDER[card.colors[0] ?? 'C'] ?? COLOR_BORDER.C;
                    const ptStr =
                      card.type === 'CREATURE' &&
                      card.power !== undefined &&
                      card.toughness !== undefined
                        ? ` ${card.power}/${card.toughness}`
                        : '';
                    const kwText = card.keywords.slice(0, 2).join(' · ');

                    return (
                      <div
                        key={entry.cardId}
                        data-hover-card-id={card.id}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setPreviewCard(card);
                        }}
                        className={`group flex items-center gap-2 rounded-lg border border-white/10 border-l-[3px] ${borderColor} bg-black/55 p-1.5 transition hover:border-white/30 hover:bg-black/75`}
                      >
                        {/* Mini Card Art Thumbnail */}
                        <div className="h-10 w-12 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-900">
                          {artUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={artUrl}
                              alt={card.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-slate-500">
                              MTG
                            </div>
                          )}
                        </div>

                        {/* Rich Card Info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="rounded bg-[#d6a954]/20 px-1 font-mono text-[10px] font-black text-[#f6dc9c]">
                                {entry.qty}×
                              </span>
                              <span className="truncate font-display text-xs font-bold text-slate-100">
                                {card.name}
                              </span>
                            </span>
                            {renderManaPipsCompact(card.manaCost)}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[9.5px] text-slate-400">
                            <span className="text-slate-300">
                              {TYPE_SHORT_PT[card.type]}
                              {ptStr}
                            </span>
                            {kwText && (
                              <span className="truncate text-sky-300/90">
                                · {kwText}
                              </span>
                            )}
                            <span className={`rounded border px-1 text-[8.5px] font-bold ${bread.badgeClass}`}>
                              {bread.letter} · {bread.label}
                            </span>
                          </div>
                        </div>

                        {/* Inline - / + Controls */}
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title="Remover 1 cópia para o Sideboard"
                            onClick={() => {
                              playSfx('CLICK');
                              mutateMainCard(entry.cardId, -1);
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 hover:border-rose-400/60 hover:bg-rose-500/25"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={entry.qty >= poolQty}
                            title="Adicionar mais 1 cópia do pool"
                            onClick={() => {
                              playSfx('CLICK');
                              mutateMainCard(entry.cardId, 1);
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 hover:border-emerald-400/60 hover:bg-emerald-500/25 disabled:opacity-30"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : sideboardEntries.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Todas as cartas do pool estão no deck principal.
                </p>
              ) : (
                sideboardEntries.map(({ card, qty }) => {
                  const artUrl = getScryfallCardImageUrl(card.id, 'art_crop');
                  const borderColor =
                    COLOR_BORDER[card.colors[0] ?? 'C'] ?? COLOR_BORDER.C;
                  return (
                    <div
                      key={card.id}
                      data-hover-card-id={card.id}
                      onClick={() => {
                        playSfx('CLICK');
                        mutateMainCard(card.id, 1);
                      }}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 border-l-[3px] ${borderColor} bg-black/45 p-1.5 transition hover:border-emerald-400/50 hover:bg-black/70`}
                    >
                      <div className="h-9 w-11 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-900">
                        {artUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={artUrl}
                            alt={card.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-1">
                            <span className="font-mono text-[10px] font-bold text-sky-300">
                              {qty}×
                            </span>
                            <span className="truncate text-xs font-semibold text-slate-200">
                              {card.name}
                            </span>
                          </span>
                          {renderManaPipsCompact(card.manaCost)}
                        </div>
                        <p className="font-mono text-[9.5px] text-slate-400">
                          {TYPE_SHORT_PT[card.type]} · clique para mover ao Deck
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>

        {previewCard && (
          <ArenaCardPreviewModal
            card={previewCard}
            inDeckQty={mainNonLandCounts.get(previewCard.id) ?? 0}
            ownedQty={poolCounts.get(previewCard.id) ?? 0}
            onAdd={() => mutateMainCard(previewCard.id, 1)}
            onRemove={() => mutateMainCard(previewCard.id, -1)}
            onClose={() => setPreviewCard(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // PHASE 3 & 4: LIMITED TOURNAMENT (Bo3 3 ROUNDS OR Bo1 7W/3L)
  // =========================================================================
  const nextMatch = getCurrentDraftRound(draft);
  const mult = modeDef?.rewardMultiplier ?? 1;
  const rewardGold = Math.round((120 + draft.wins * 95) * mult);
  const rewardTokens =
    draft.wins >= (modeDef?.maxWins ?? 3) ? 3 : draft.wins >= 2 ? 2 : 1;
  const isTrophy =
    draft.phase === 'FINISHED' &&
    draft.wins >= (modeDef?.fixedRounds === 3 ? 3 : modeDef?.maxWins ?? 7);

  const handleClaimKeepWhatYouDraft = () => {
    playSfx('VICTORY');
    recordDuelVictory('limited-event-reward', rewardGold, undefined, false);
    addBoosterTokens(rewardTokens);

    // Keep What You Draft: add up to 6 drafted/opened Rares & Mythics to permanent collection
    const rareIds = draft.playerPool.filter((id) => {
      const cap = CARDS_BY_ID.get(id)?.tierCap;
      return cap === 'RARE' || cap === 'MYTHIC' || cap === 'RELIC';
    });
    const kept = rareIds.slice(0, 6);
    for (const cid of kept) {
      addScan({
        scanId: `draft_keep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        cardId: cid,
        scanCode: `KWYD-${cid.slice(0, 6).toUpperCase()}`,
        quality: 'ENHANCED',
        lockedInDeck: false,
      });
    }

    setState(markDraftRewardClaimed());
    setRewardToast(
      `Resgatado: +${rewardGold}G, +${rewardTokens} Ticket(s) de Booster e ${kept.length} Raras/Míticas adicionadas à sua Coleção (Keep What You Draft)!`
    );
  };

  return (
    <div className="space-y-4">
      <header className="game-surface-gold flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase text-sky-300">
            {modeDef?.name} · {modeDef?.badge} · Deck de {deckBreakdown.total}{' '}
            cartas
          </span>
          <h1 className="font-display text-2xl font-extrabold text-[#f6e4ba]">
            Placar: {draft.wins}V – {draft.losses}D
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GameButton
            variant="secondary"
            size="sm"
            onClick={() => {
              playSfx('QUEST_CLAIM');
              const id = `draft-saved-${Date.now().toString(36)}`;
              const basicEntries = (
                Object.entries(draft.playerBasicLands) as Array<
                  [keyof typeof draft.playerBasicLands, number]
                >
              )
                .filter(([, q]) => q > 0)
                .map(([cardId, qty]) => ({ cardId, qty }));
              saveDeck({
                id,
                name: `${modeDef?.name ?? 'Draft'} (${draft.wins}V-${draft.losses}D)`,
                format: 'LIMITED',
                era: '2026',
                tier: 'A',
                npcId: 'player',
                entries: [...draft.playerMainNonLands, ...basicEntries],
                locationId: 'loc-sky-citadel',
                gearId: 'gear-prism-conduit',
                mugicFocus: 'PING',
              });
              selectActiveDeck(id);
              setRewardToast('Deck Limitado salvo na aba Decks!');
            }}
          >
            Salvar em Decks
          </GameButton>
          {draft.phase === 'TOURNAMENT' && (
            <GameButton
              variant="arcane"
              size="sm"
              onClick={() => {
                playSfx('CLICK');
                setState({
                  ...state,
                  draft: { ...draft, phase: 'DECKBUILD' },
                });
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              Sideboard / Ajustar Deck
            </GameButton>
          )}
          <GameButton
            variant="danger"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              setState(abandonDraft());
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Novo Evento
          </GameButton>
        </div>
      </header>

      {/* Match Cards */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {draft.rounds.map((r, idx) => {
          const bot = draft.bots.find((b) => b.seatIndex === r.opponentSeatIndex);
          const isCurrent =
            draft.phase === 'TOURNAMENT' && idx === draft.currentRoundIndex;
          const midBo3 =
            r.bestOf === 3 &&
            !r.result &&
            (r.playerGamesWon > 0 || r.botGamesWon > 0);
          return (
            <div
              key={r.round}
              className={`game-surface flex flex-col justify-between gap-4 rounded-xl p-4 ${
                isCurrent
                  ? 'border-[#f2cf84] ring-1 ring-[#f2cf84]/60'
                  : r.result === 'WIN'
                    ? 'border-emerald-500/45'
                    : r.result === 'LOSS'
                      ? 'border-rose-500/45'
                      : 'opacity-70'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="uppercase text-slate-400">
                    {r.stageLabel}
                  </span>
                  <span
                    className={
                      r.result === 'WIN'
                        ? 'font-bold text-emerald-400'
                        : r.result === 'LOSS'
                          ? 'font-bold text-rose-400'
                          : isCurrent
                            ? 'font-bold text-[#f2cf84]'
                            : 'text-slate-500'
                    }
                  >
                    {r.result === 'WIN'
                      ? `✓ VITÓRIA${r.bestOf === 3 ? ` (${r.playerGamesWon}-${r.botGamesWon})` : ''}`
                      : r.result === 'LOSS'
                        ? `✗ DERROTA${r.bestOf === 3 ? ` (${r.playerGamesWon}-${r.botGamesWon})` : ''}`
                        : midBo3
                          ? `Bo3: ${r.playerGamesWon}–${r.botGamesWon}`
                          : isCurrent
                            ? 'PRÓXIMA'
                            : 'AGUARDANDO'}
                  </span>
                </div>

                {bot && (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getCharacterPortraitUrl(bot.id, bot.portraitScryfall)}
                      alt={bot.name}
                      loading="lazy"
                      decoding="async"
                      className="h-14 w-14 rounded-xl border border-white/25 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">
                        {bot.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Deck Limitado: {bot.builtDeckCardIds.length} cartas ·{' '}
                        {r.difficulty}★
                      </p>
                      <div className="mt-1 flex items-center gap-1">
                        {bot.preferredColors.map((col) => (
                          <MtgManaIcon key={col} color={col} size="sm" />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {midBo3 && (
                  <p className="rounded border border-sky-400/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] text-sky-200">
                    Intervalo Bo3: use <strong>Sideboard / Ajustar Deck</strong>{' '}
                    acima antes do Jogo {r.playerGamesWon + r.botGamesWon + 1}!
                  </p>
                )}
              </div>

              {isCurrent && nextMatch && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('ATTACK');
                    router.push('/duel?draftMode=1');
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border-b-[3px] border-[#0369a1] bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg hover:brightness-110 active:translate-y-[1px]"
                >
                  <Swords className="h-4 w-4" />
                  {midBo3
                    ? `Jogar Jogo ${r.playerGamesWon + r.botGamesWon + 1} (Bo3)`
                    : `Jogar ${r.stageLabel.split('·')[0].trim()}`}
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Finished Banner + Keep What You Draft */}
      {draft.phase === 'FINISHED' && (
        <section className="game-surface-gold mx-auto max-w-xl space-y-4 rounded-xl p-6 text-center">
          <Trophy
            className={`mx-auto h-12 w-12 ${
              isTrophy ? 'text-[#f2cf84]' : 'text-sky-300'
            }`}
          />
          <h2 className="font-display text-2xl font-extrabold text-white">
            {isTrophy
              ? `TROFÉU DE ${modeDef?.name.toUpperCase()}!`
              : `${modeDef?.name} Finalizado (${draft.wins}V – ${draft.losses}D)`}
          </h2>
          <p className="font-mono text-sm text-[#f2cf84]">
            Premiação: +{rewardGold} Gold · +{rewardTokens} Ticket(s) de Booster
            + Raras da Mesa (Keep What You Draft)
          </p>

          {rewardToast && (
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              {rewardToast}
            </p>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            {!draft.rewardClaimed ? (
              <GameButton
                variant="primary"
                size="lg"
                onClick={handleClaimKeepWhatYouDraft}
              >
                <Coins className="h-4 w-4" />
                Resgatar Premiação + Cartas
              </GameButton>
            ) : (
              <GameButton
                variant="arcane"
                size="lg"
                onClick={() => {
                  playSfx('PORTAL');
                  setState(abandonDraft());
                  setRewardToast(null);
                }}
              >
                <Sparkles className="h-4 w-4" />
                Iniciar Novo Evento Limitado
              </GameButton>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
