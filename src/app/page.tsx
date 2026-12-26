'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Compass,
  Download,
  Layers,
  Lock,
  Play,
  RotateCcw,
  ScanLine,
  Sparkles,
  Swords,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  ALL_CARDS,
  ALL_REGIONS,
  CARDS_BY_ID,
  TOP200_ARCHETYPES,
} from '@/engine/catalog';
import {
  PERIM_QUESTS,
  getPlaneswalkerLevel,
  type QuestMetrics,
} from '@/engine/quests';
import { playSfx } from '@/engine/sfx';
import { CUPS_BY_ID, PERIM_CUPS } from '@/engine/tournament';
import { useGameStore } from '@/store/useGameStore';

const MODULES = [
  {
    href: '/story',
    title: 'Modo História: Guerra da Centelha',
    meta: 'Ravnica · 7 Capítulos · 1★–6★',
    description:
      'Mapa interativo da Guerra da Centelha com Tezzeret, Chandra, Liliana, Gideon e Nicol Bolas em 1v1, 2v2 e 4P.',
    icon: BookOpen,
    accent: 'text-[#d6a954]',
  },
  {
    href: '/duel',
    title: 'Duelo Livre (NPCs)',
    meta: '1v1 · 2v2 · 4P · Cara ou Coroa',
    description:
      'Mesa estilo EDHPlay com cartas ampliadas, marcadores automáticos, triggers, Zona COM e níveis 1★–6★.',
    icon: Swords,
    accent: 'text-rose-400',
  },
  {
    href: '/play',
    title: 'Mapa de Exploração & Scan',
    meta: '14 Regiões · Radar Aleatório',
    description:
      'Explore as regiões de Cores, Guildas e Fendas, capture anomalias de Scan e desafie em 1v1, 2v2 ou 4P.',
    icon: Compass,
    accent: 'text-emerald-400',
  },
  {
    href: '/deckbuilder',
    title: 'Deckbuilder & Top 200',
    meta: `${TOP200_ARCHETYPES.length} Arquétipos · ${ALL_CARDS.length} Cartas`,
    description:
      'Monte decks com curva de mana, escolha seu Comandante, clone listas ou inspecione o Codex de cartas reais.',
    icon: Layers,
    accent: 'text-[#5ec2e6]',
  },
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const gold = useGameStore((state) => state.gold);
  const scanShards = useGameStore((state) => state.scanShards);
  const scans = useGameStore((state) => state.scans);
  const decks = useGameStore((state) => state.decks);
  const activeDeckId = useGameStore((state) => state.activeDeckId);
  const unlockedRegionIds = useGameStore((state) => state.unlockedRegionIds);
  const ownedGearIds = useGameStore((state) => state.ownedGearIds);
  const totalDuelWins = useGameStore((state) => state.totalDuelWins);
  const rivalWins = useGameStore((state) => state.rivalWins);
  const xp = useGameStore((state) => state.xp);
  const claimedQuestIds = useGameStore((state) => state.claimedQuestIds);
  const activeTournament = useGameStore((state) => state.activeTournament);
  const tournamentsWon = useGameStore((state) => state.tournamentsWon);

  const setCurrentRegion = useGameStore((state) => state.setCurrentRegion);
  const claimQuest = useGameStore((state) => state.claimQuest);
  const startTournament = useGameStore((state) => state.startTournament);
  const claimTournamentReward = useGameStore(
    (state) => state.claimTournamentReward
  );
  const abandonTournament = useGameStore((state) => state.abandonTournament);
  const exportSaveJson = useGameStore((state) => state.exportSaveJson);
  const importSaveJson = useGameStore((state) => state.importSaveJson);
  const resetSave = useGameStore((state) => state.resetSave);

  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCup = activeTournament
    ? CUPS_BY_ID.get(activeTournament.cupId)
    : null;

  const handleExportSave = () => {
    const json = exportSaveJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scanforge-perim-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    playSfx('CLICK');
    setToast('Backup do save exportado.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importSaveJson(String(reader.result ?? ''));
      if (res.ok) {
        playSfx('QUEST_CLAIM');
        setToast('Save importado com sucesso.');
      } else {
        playSfx('SCAN_ALERT');
        setToast(res.error ?? 'Falha ao importar save.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeDeck = decks.find((deck) => deck.id === activeDeckId) ?? decks[0];
  const prismaticCount = scans.filter((s) => s.quality === 'PRISMATIC').length;
  const levelInfo = getPlaneswalkerLevel(xp);

  const questMetrics: QuestMetrics = {
    totalScans: scans.length,
    prismaticScans: prismaticCount,
    totalDuelWins,
    rivalWins,
    unlockedRegionsCount: unlockedRegionIds.length,
    decksCount: decks.length,
    ownedGearCount: ownedGearIds.length,
  };

  const colorRegions = ALL_REGIONS.filter((r) => r.category === 'COLOR');
  const guildRegions = ALL_REGIONS.filter((r) => r.category === 'GUILD');
  const riftRegions = ALL_REGIONS.filter((r) => r.category === 'RIFT');

  const jumpToRegion = (regionId: string, unlockReq: number) => {
    const unlocked =
      unlockReq <= totalDuelWins || unlockedRegionIds.includes(regionId);
    if (!unlocked) return;
    playSfx('PORTAL');
    setCurrentRegion(regionId);
    router.push('/play');
  };

  return (
    <div className="space-y-5">
      {/* RPG Hero Hub Header + Profile Summary Strip */}
      <section className="game-surface-gold rounded-[9px] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#d6a954]/30 bg-[#d6a954]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#f0cb7f]">
                <Award className="h-3.5 w-3.5" />
                Nv.{levelInfo.level} · {levelInfo.rankTitle}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP
              </span>
            </div>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-[#f2eee7] drop-shadow-[0_2px_10px_rgba(214,169,84,0.35)] sm:text-4xl lg:text-5xl">
              ScanForge: Planeswalker&apos;s Perim
            </h1>
            <p className="font-display text-sm font-semibold tracking-wide text-[#d6a954] drop-shadow-[0_1px_6px_rgba(214,169,84,0.3)] sm:text-base">
              Domine o Multiverso · Regras Oficiais MTG 2026
            </p>
            <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-[#d6a954] transition-all"
                style={{ width: `${levelInfo.pct}%` }}
              />
            </div>
          </div>

          {/* Compact Inline Metrics & Save Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center divide-x divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#0a0d13] text-xs">
              <div className="flex items-center gap-1.5 px-3 py-2">
                <Coins className="h-3.5 w-3.5 text-[#d6a954]" />
                <span className="font-mono font-bold text-white">{gold}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-2">
                <Sparkles className="h-3.5 w-3.5 text-[#5ec2e6]" />
                <span className="font-mono font-bold text-white">
                  {scanShards}
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-2">
                <ScanLine className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-mono font-bold text-white">
                  {scans.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-2">
                <Trophy className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-mono font-bold text-white">
                  {totalDuelWins}V
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportSave}
                title="Exportar Save"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0a0d13] px-2.5 py-2 font-display text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Backup</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Importar Save"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0a0d13] px-2.5 py-2 font-display text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Importar</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  resetSave();
                }}
                title="Resetar Save"
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/25 bg-[#0a0d13] px-2.5 py-2 font-display text-xs font-medium text-rose-300 hover:border-rose-400/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {toast && (
          <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-xs text-emerald-400">
            {toast}
          </p>
        )}
      </section>

      {/* Primary 4 Navigation Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.href}
              href={mod.href}
              onClick={() => playSfx('CLICK')}
              className="game-surface card-hover-lift group flex flex-col justify-between gap-4 p-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Icon className={`h-5 w-5 ${mod.accent}`} />
                  <span className="font-mono text-[10px] text-slate-500">
                    {mod.meta}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white group-hover:text-[#f0cb7f] transition-colors">
                    {mod.title}
                  </h2>
                  <p className="mt-1 font-readable text-xs leading-relaxed text-slate-400">
                    {mod.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-display text-xs font-semibold text-slate-300 group-hover:text-white">
                <span>
                  {mod.href === '/deckbuilder'
                    ? `Deck: ${activeDeck?.name ?? 'Inicial'}`
                    : 'Entrar'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Split Lower Deck: Regions + Tournaments */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Fast-Travel Regions */}
        <section className="game-surface p-4 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white">
              Portais do Nexus
            </h2>
            <span className="font-mono text-[11px] text-slate-500">
              {unlockedRegionIds.length}/{ALL_REGIONS.length} liberadas
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                { title: 'Cores', items: colorRegions },
                { title: 'Guildas', items: guildRegions },
                { title: 'Fendas', items: riftRegions },
              ] as const
            ).map((group) => (
              <div key={group.title} className="space-y-1.5">
                <h3 className="font-display text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.title}
                </h3>
                {group.items.map((reg) => {
                  const unlocked =
                    reg.unlockWinsRequired <= totalDuelWins ||
                    unlockedRegionIds.includes(reg.id);
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        jumpToRegion(reg.id, reg.unlockWinsRequired)
                      }
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0c1018] px-2.5 py-2 text-left transition hover:border-white/20 disabled:opacity-45"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2 text-xs font-medium text-slate-200">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: reg.accentColor }}
                        />
                        <span className="truncate">{reg.name}</span>
                      </span>
                      {unlocked ? (
                        <ArrowRight className="h-3 w-3 shrink-0 text-slate-500" />
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] text-rose-400">
                          <Lock className="h-2.5 w-2.5" />
                          {reg.unlockWinsRequired}V
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Perim Cups */}
        <section className="game-surface p-4 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white">
              Copas de Perim (3 Rodadas)
            </h2>
            <span className="font-mono text-[11px] text-[#d6a954]">
              Troféus:{' '}
              {(tournamentsWon.CUP_COLORS ?? 0) +
                (tournamentsWon.CUP_GUILDS ?? 0) +
                (tournamentsWon.CUP_RIFTS ?? 0)}
            </span>
          </div>

          {activeTournament && activeCup ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#f0cb7f]">
                    {activeCup.name}
                  </h3>
                  <p className="text-xs text-slate-400">{activeCup.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => abandonTournament()}
                  className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                >
                  Encerrar
                </button>
              </div>

              <div className="space-y-1.5">
                {activeCup.rounds.map((r) => {
                  const done =
                    activeTournament.completed ||
                    r.roundIndex < activeTournament.currentRound;
                  const current =
                    !activeTournament.completed &&
                    r.roundIndex === activeTournament.currentRound;
                  return (
                    <div
                      key={r.npc.id}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                        done
                          ? 'border-emerald-500/30 bg-emerald-950/20'
                          : current
                            ? 'border-[#d6a954]/50 bg-[#d6a954]/10'
                            : 'border-white/[0.05] bg-[#0c1018] opacity-60'
                      }`}
                    >
                      <div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {r.stageLabel}
                        </span>
                        <p className="font-display font-semibold text-white">
                          {r.npc.name}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-300">
                        {done ? '✓ Vencida' : current ? 'Atual' : 'Bloqueada'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {!activeTournament.completed ? (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('ATTACK');
                    router.push('/duel?cupMode=1');
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border-b-[3px] border-[#966a1d] bg-gradient-to-b from-[#e8bf6f] to-[#c9963a] py-2 font-display text-xs font-bold text-[#0a0d13] shadow-md transition hover:brightness-110 active:translate-y-[1px] active:border-b"
                >
                  <Play className="h-3.5 w-3.5" />
                  Jogar Rodada {activeTournament.currentRound + 1}/3
                </button>
              ) : !activeTournament.rewardClaimed ? (
                <button
                  type="button"
                  onClick={() => {
                    const res = claimTournamentReward();
                    if (res.ok) {
                      playSfx('VICTORY');
                      const cardName = res.prizeScan
                        ? CARDS_BY_ID.get(res.prizeScan.cardId)?.name ?? 'Carta'
                        : '';
                      setToast(
                        `Copa vencida: +${res.gold}G, +${res.shards}SH + PRISMATIC ${cardName}`
                      );
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 font-display text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Resgatar Troféu + PRISMATIC
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              {PERIM_CUPS.map((cup) => {
                const unlocked = totalDuelWins >= cup.minWinsRequired;
                const wins = tournamentsWon[cup.id] ?? 0;
                return (
                  <div
                    key={cup.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0c1018] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-xs font-bold text-white">
                          {cup.name}
                        </h3>
                        {wins > 0 && (
                          <span className="font-mono text-[10px] text-[#d6a954]">
                            ×{wins}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        +{cup.rewardGold}G · +{cup.rewardShards}SH · PRISMATIC
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        const res = startTournament(cup.id);
                        if (res.ok) {
                          playSfx('PORTAL');
                          router.push('/duel?cupMode=1');
                        }
                      }}
                      className="shrink-0 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 font-display text-xs font-semibold text-white hover:border-[#d6a954]/60 hover:text-[#f0cb7f] disabled:opacity-40"
                    >
                      {unlocked ? 'Jogar' : `${cup.minWinsRequired}V`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Compact Quests Grid */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-white">
            Missões de Perim
          </h2>
          <span className="font-mono text-[11px] text-slate-400">
            {claimedQuestIds.length}/{PERIM_QUESTS.length} concluídas
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {PERIM_QUESTS.map((quest) => {
            const raw = quest.getProgress(questMetrics);
            const clamped = Math.min(quest.target, raw);
            const pct = Math.round((clamped / quest.target) * 100);
            const claimed = claimedQuestIds.includes(quest.id);
            const ready = !claimed && raw >= quest.target;

            return (
              <div
                key={quest.id}
                className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 ${
                  claimed
                    ? 'border-white/[0.04] bg-[#0a0d13] opacity-65'
                    : ready
                      ? 'border-[#d6a954]/50 bg-[#d6a954]/10'
                      : 'border-white/[0.06] bg-[#0c1018]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xs font-bold text-white">
                      {quest.title}
                    </h3>
                    {claimed && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {quest.description}
                  </p>
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-slate-400">
                      {clamped}/{quest.target}
                    </span>
                    <span className="text-[#d6a954]">
                      +{quest.rewardGold}G · +{quest.rewardShards}SH
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full ${
                        claimed || ready ? 'bg-emerald-400' : 'bg-[#5ec2e6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {ready && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = claimQuest(quest.id);
                      if (res.ok) {
                        playSfx('QUEST_CLAIM');
                        setToast(
                          `Missão resgatada: +${res.gold}G, +${res.shards}SH, +${res.xp} XP.`
                        );
                      }
                    }}
                    className="w-full rounded-md bg-[#d6a954] py-1.5 font-display text-[11px] font-bold text-[#0a0d13] hover:bg-[#e3ba68]"
                  >
                    Resgatar
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}