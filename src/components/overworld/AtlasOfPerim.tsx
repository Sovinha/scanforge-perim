'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Lock,
  MapPin,
  Play,
  Shield,
  Swords,
  Trophy,
} from 'lucide-react';
import { ALL_REGIONS, REGIONS_BY_ID } from '@/engine/catalog';
import { getBestTitle } from '@/engine/mastery';
import { PERIM_QUESTS, isQuestDone, type QuestMetrics } from '@/engine/quests';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { REGION_MANA } from '@/components/ui/manaTheme';
import { playSfx } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';

type RegionFilter = 'ALL' | 'UNLOCKED' | 'PROGRESS' | 'LOCKED';

const BIOME_ART: Record<string, string> = {
  FOREST: 'Boseiju, Who Endures',
  SWAMP: 'Urborg, Tomb of Yawgmoth',
  MAGMA_PEAKS: 'Valakut, the Molten Pinnacle',
  SKY_CITADEL: 'Hallowed Fountain',
  ICE: 'Glacial Fortress',
  DESERT: 'Arid Mesa',
};

const AI_PROFILE_STYLE: Record<string, { label: string; className: string }> = {
  AGGRO: { label: 'Agressivo', className: 'bg-red-500/15 text-red-300 border-red-500/40' },
  CONTROL: { label: 'Controle', className: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  RAMP: { label: 'Aceleração', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  COMBO: { label: 'Combo', className: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/40' },
};

function clampPct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

export function AtlasOfPerim() {
  const scans = useGameStore((s) => s.scans);
  const decks = useGameStore((s) => s.decks);
  const ownedGearIds = useGameStore((s) => s.ownedGearIds);
  const currentRegionId = useGameStore((s) => s.currentRegionId);
  const unlockedRegionIds = useGameStore((s) => s.unlockedRegionIds);
  const defeatedNpcIds = useGameStore((s) => s.defeatedNpcIds);
  const totalDuelWins = useGameStore((s) => s.totalDuelWins);
  const rivalWins = useGameStore((s) => s.rivalWins);
  const title = useGameStore((s) => s.equippedTitle ?? getBestTitle(s.totalDuelWins, s.xp));
  const claimedQuestIds = useGameStore((s) => s.claimedQuestIds);

  const [selectedRegionId, setSelectedRegionId] = useState<string>(
    currentRegionId || ALL_REGIONS[0]?.id || '',
  );
  const [filter, setFilter] = useState<RegionFilter>('ALL');

  const defeatedSet = useMemo(() => new Set(defeatedNpcIds), [defeatedNpcIds]);
  const unlockedSet = useMemo(() => new Set(unlockedRegionIds), [unlockedRegionIds]);

  const activeRegion = useMemo(() => {
    return REGIONS_BY_ID.get(selectedRegionId) ?? ALL_REGIONS[0];
  }, [selectedRegionId]);

  const regionStats = useMemo(() => {
    const map = new Map<string, { total: number; defeated: number }>();
    for (const region of ALL_REGIONS) {
      const total = region.npcs.length;
      const defeated = region.npcs.filter((n) => defeatedSet.has(n.id)).length;
      map.set(region.id, { total, defeated });
    }
    return map;
  }, [defeatedSet]);

  const activeStats = activeRegion
    ? regionStats.get(activeRegion.id) ?? { total: 0, defeated: 0 }
    : { total: 0, defeated: 0 };

  const activePct = clampPct(activeStats.defeated, activeStats.total);

  const nextNpc = useMemo(() => {
    if (!activeRegion) return undefined;
    return activeRegion.npcs.find((n) => !defeatedSet.has(n.id)) ?? activeRegion.npcs[0];
  }, [activeRegion, defeatedSet]);

  const activeRegionUnlocked = activeRegion ? unlockedSet.has(activeRegion.id) : false;

  const heroArt = useMemo(() => {
    if (!activeRegion) return getScryfallArtCropByExactName('Weatherlight');
    const cardName = BIOME_ART[activeRegion.biome] ?? 'Weatherlight';
    return getScryfallArtCropByExactName(cardName);
  }, [activeRegion]);

  const filteredRegions = useMemo(() => {
    return ALL_REGIONS.filter((region) => {
      const stats = regionStats.get(region.id) ?? { total: 0, defeated: 0 };
      const unlocked = unlockedSet.has(region.id);
      const dominated = stats.total > 0 && stats.defeated >= stats.total;
      const inProgress = unlocked && !dominated && stats.defeated > 0;
      if (filter === 'UNLOCKED') return unlocked;
      if (filter === 'PROGRESS') return inProgress;
      if (filter === 'LOCKED') return !unlocked;
      return true;
    });
  }, [filter, regionStats, unlockedSet]);

  const metrics = useMemo<QuestMetrics>(() => {
    return {
      totalScans: Array.isArray(scans) ? scans.length : 0,
      prismaticScans: Array.isArray(scans)
        ? scans.filter((s) => s.quality === 'PRISMATIC').length
        : 0,
      totalDuelWins,
      rivalWins,
      unlockedRegionsCount: unlockedRegionIds.length,
      decksCount: Array.isArray(decks) ? decks.length : 0,
      ownedGearCount: Array.isArray(ownedGearIds) ? ownedGearIds.length : 0,
    };
  }, [scans, totalDuelWins, rivalWins, unlockedRegionIds.length, decks, ownedGearIds]);

  const unlockedCount = ALL_REGIONS.filter((r) => unlockedSet.has(r.id)).length;

  return (
    <div className="w-full text-slate-100">
      <div className="w-full pb-10">
        {/* HUD SUPERIOR */}
        <header className="mtg-frame mb-5 p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d6a954]/50 bg-gradient-to-br from-[#d6a954]/25 to-transparent">
                <Compass className="h-6 w-6 text-[#d6a954]" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold leading-tight text-[#f6e4ba] sm:text-2xl">
                  Atlas do Perim
                </h1>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <p className="text-[13px] text-slate-400">Vitórias</p>
                <p className="flex items-center gap-1 text-sm font-bold text-white">
                  <Trophy className="h-3.5 w-3.5 text-[#d6a954]" />
                  {totalDuelWins}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <p className="text-[13px] text-slate-400">Regiões</p>
                <p className="text-sm font-bold text-white">
                  {unlockedCount}/{ALL_REGIONS.length}
                </p>
              </div>
              <div className="col-span-2 rounded-xl border border-[#d6a954]/25 bg-[#d6a954]/[0.06] px-3 py-2">
                <p className="text-[13px] text-slate-400">Título</p>
                <p className="truncate text-sm font-bold text-[#f3d28a]">{title}</p>
              </div>
            </div>
          </div>
        </header>

        {/* HERO BANNER DA REGIÃO */}
        {activeRegion && (
          <section data-mana={REGION_MANA[activeRegion.id] ?? 'M'} className="mtg-frame relative mb-6 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroArt} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
            <div className="absolute inset-0 bg-gradient-to-r from-well via-well/85 to-well/40" />
            <div className="absolute inset-0 bg-gradient-to-t from-well via-transparent to-transparent" />

            <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[13px] font-bold"
                    style={{
                      borderColor: `${activeRegion.accentColor}66`,
                      color: activeRegion.accentColor,
                      backgroundColor: `${activeRegion.accentColor}1a`,
                    }}
                  >
                    <MapPin className="h-3 w-3" />
                    {activeRegion.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[13px] font-semibold text-slate-300">
                    <Shield className="h-3 w-3" />
                    Nível {activeRegion.recommendedLevel}+
                  </span>
                  {activeRegionUnlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1 text-[13px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Liberada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-400/40 bg-red-400/10 px-2.5 py-1 text-[13px] font-bold text-red-300">
                      <Lock className="h-3 w-3" />
                      {activeRegion.unlockWinsRequired} {activeRegion.unlockWinsRequired === 1 ? 'vitória' : 'vitórias'}
                    </span>
                  )}
                </div>

                <h2 className="font-display text-2xl font-bold leading-tight text-[#f6e4ba] sm:text-4xl">
                  {activeRegion.name}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
                  {activeRegion.description}
                </p>

                <div className="mt-4 max-w-md">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Desafiantes derrotados
                    </span>
                    <span className="font-bold text-[#d6a954]">
                      {activeStats.defeated}/{activeStats.total}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#d6a954]/20 bg-black/50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#d6a954] via-amber-300 to-[#f3d28a] transition-all duration-700"
                      style={{ width: `${activePct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                {nextNpc && activeRegionUnlocked ? (
                  <Link
                    href={`/duel?npc=${nextNpc.id}&region=${activeRegion.id}`}
                    onClick={() => playSfx('CLICK')}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6a954] bg-gradient-to-r from-[#d6a954] to-[#f3d28a] px-5 py-3 text-sm font-bold text-[#1a1206] shadow-[0_0_30px_rgba(214,169,84,0.45)] transition hover:scale-[1.02] hover:shadow-[0_0_45px_rgba(214,169,84,0.65)]"
                  >
                    <Swords className="h-4 w-4" />
                    Próximo Desafio
                  </Link>
                ) : (
                  <div className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-500/10 px-5 py-3 text-sm font-bold text-red-300">
                    <Lock className="h-4 w-4" />
                    Região Bloqueada
                  </div>
                )}
                <Link
                  href="/deckbuilder"
                  onClick={() => playSfx('CLICK')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-[#d6a954]/50 hover:text-[#f3d28a]"
                >
                  <Flame className="h-4 w-4" />
                  Montar deck
                </Link>
                <Link
                  href="/career?tab=tower"
                  onClick={() => playSfx('CLICK')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-[#d6a954]/50 hover:text-[#f3d28a]"
                >
                  <Crown className="h-4 w-4" />
                  Torre
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* SELETOR DE REGIÕES */}
        <section className="mb-6">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="flex items-center gap-2 font-display text-xl font-bold text-[#f6e4ba]">
              <Compass className="h-5 w-5 text-[#d6a954]" />
              Regiões
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Todas' },
                  { id: 'UNLOCKED', label: 'Liberadas' },
                  { id: 'PROGRESS', label: 'Em Progresso' },
                  { id: 'LOCKED', label: 'Bloqueadas' },
                ] as { id: RegionFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilter(f.id);
                    playSfx('CLICK');
                  }}
                  className={`rounded-full border px-3 py-1.5 text-[13px] font-bold transition ${
                    filter === f.id
                      ? 'border-[#d6a954] bg-[#d6a954]/20 text-[#f3d28a]'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-[#d6a954]/40 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredRegions.map((region) => {
              const stats = regionStats.get(region.id) ?? { total: 0, defeated: 0 };
              const unlocked = unlockedSet.has(region.id);
              const dominated = stats.total > 0 && stats.defeated >= stats.total;
              const isSelected = region.id === activeRegion?.id;

              return (
                <button
                  key={region.id}
                  data-mana={REGION_MANA[region.id] ?? 'M'}
                  type="button"
                  onClick={() => {
                    setSelectedRegionId(region.id);
                    playSfx('CLICK');
                  }}
                  className={`mtg-frame p-3 text-left transition ${
                    isSelected
                      ? 'outline-2 outline-offset-2 outline-[#f2cf84]'
                      : 'hover:brightness-125'
                  }`}
                >
                  <div className="mtg-plate mb-2.5">
                    <span className="font-display text-base font-bold leading-tight">{region.name}</span>
                    {dominated ? (
                      <span className="mtg-plate-aside shrink-0 text-[12px] font-semibold">
                        Dominada
                      </span>
                    ) : unlocked ? (
                      <span className="mtg-plate-aside shrink-0 text-[12px] font-semibold">
                        Liberada
                      </span>
                    ) : (
                      <span className="mtg-plate-aside shrink-0 text-[12px] font-semibold">
                        {region.unlockWinsRequired} {region.unlockWinsRequired === 1 ? 'vitória' : 'vitórias'}
                      </span>
                    )}
                  </div>

                  <p className="mb-3 line-clamp-2 text-[13px] leading-snug text-slate-400">
                    {region.description}
                  </p>

                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-slate-300">
                      {stats.defeated}/{stats.total} desafiantes
                    </span>
                    <span className="font-bold" style={{ color: region.accentColor }}>
                      Nv {region.recommendedLevel}+
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${clampPct(stats.defeated, stats.total)}%`,
                        backgroundColor: region.accentColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
            {filteredRegions.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-sm text-slate-400">
                Nenhuma região neste filtro.
              </div>
            )}
          </div>
        </section>

        {/* TRILHA DE DESAFIOS */}
        {activeRegion && (
          <section className="mtg-frame mb-6 p-4 sm:p-5">
            <NamePlate className="mb-4" aside={<>{activeStats.defeated}/{activeStats.total} derrotados</>}>Trilha de desafios</NamePlate>

            <div className="relative">
              <div className="absolute left-6 top-0 hidden h-full w-px bg-gradient-to-b from-[#d6a954]/60 via-[#d6a954]/20 to-transparent sm:block" />
              <div className="flex flex-col gap-3">
                {activeRegion.npcs.map((npc, index) => {
                  const defeated = defeatedSet.has(npc.id);
                  const isBoss = npc.isRival || index === activeRegion.npcs.length - 1;
                  const profile = AI_PROFILE_STYLE[npc.aiProfile] ?? {
                    label: npc.aiProfile,
                    className: 'bg-slate-500/15 text-slate-300 border-slate-500/40',
                  };
                  const portrait = getCharacterPortraitUrl(npc.name);

                  return (
                    <div
                      key={npc.id}
                      className={`relative flex flex-col gap-3 rounded-xl border p-3 transition sm:flex-row sm:items-center sm:pl-14 ${
                        isBoss
                          ? 'border-[#d6a954]/50 bg-gradient-to-r from-[#d6a954]/[0.10] to-transparent'
                          : 'border-white/10 bg-white/[0.02]'
                      }`}
                    >
                      <div
                        className={`absolute left-3 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border text-[13px] font-bold sm:flex ${
                          defeated
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                            : isBoss
                              ? 'border-[#d6a954] bg-[#d6a954]/20 text-[#f3d28a]'
                              : 'border-white/20 bg-well text-slate-300'
                        }`}
                      >
                        {defeated ? '✓' : index + 1}
                      </div>

                      <div className="flex flex-1 items-center gap-3">
                        <div
                          className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 ${
                            isBoss ? 'border-[#d6a954]' : 'border-white/15'
                          }`}
                        >
                          <img
                            src={portrait}
                            alt={npc.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                          {defeated && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-bold text-white">
                              {npc.name}
                            </p>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#d6a954]/60 bg-[#d6a954]/15 px-2 py-0.5 text-[13px] font-bold text-[#f3d28a]">
                                <Crown className="h-3 w-3" />
                                Chefe
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[13px] font-bold ${profile.className}`}
                            >
                              {profile.label}
                            </span>
                          </div>
                          <p className="truncate text-[13px] text-slate-400">{npc.title}</p>
                          <p className="mt-1 line-clamp-1 text-[13px] italic text-slate-500">
                            “{npc.dialogue}”
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        {defeated ? (
                          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-[13px] font-bold text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            Derrotado
                          </span>
                        ) : activeRegionUnlocked ? (
                          <Link
                            href={`/duel?npc=${npc.id}&region=${activeRegion.id}`}
                            onClick={() => playSfx('CLICK')}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-bold transition ${
                              isBoss
                                ? 'border-[#d6a954] bg-gradient-to-r from-[#d6a954] to-[#f3d28a] text-[#1a1206] hover:scale-[1.03]'
                                : 'border-[#d6a954]/50 bg-[#d6a954]/10 text-[#f3d28a] hover:bg-[#d6a954]/20'
                            }`}
                          >
                            <Play className="h-3.5 w-3.5" />
                            Desafiar
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[13px] font-bold text-red-300">
                            <Lock className="h-3.5 w-3.5" />
                            Bloqueado
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* MISSÕES */}
        <section className="mtg-frame p-4 sm:p-5">
          <NamePlate className="mb-4" aside={`${PERIM_QUESTS.filter((q) => isQuestDone(q, metrics, claimedQuestIds)).length} de ${PERIM_QUESTS.length}`}>Feitos em Perim</NamePlate>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {PERIM_QUESTS.map((q) => {
              const done = isQuestDone(q, metrics, claimedQuestIds);
              const progress = done ? q.target : Math.min(q.target, q.getProgress(metrics));
              return (
                <div key={q.id} className={`rounded-xl border p-3.5 ${done ? 'border-[#d6a954]/50 bg-[#d6a954]/10' : 'border-white/10 bg-black/30'}`}>
                  <h4 className="flex items-start justify-between gap-2 font-display text-base font-bold text-white">
                    {q.title}
                    {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#f2cf84]" aria-label="Feito" />}
                  </h4>
                  <p className="mt-1 text-[13px] leading-snug text-slate-300">{q.description}</p>
                  <div className="mt-2.5 flex items-center gap-2.5 text-[13px] tabular-nums text-slate-300">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-[#f2cf84]" style={{ width: `${(progress / q.target) * 100}%` }} />
                    </span>
                    {progress}/{q.target}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
