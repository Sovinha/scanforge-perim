'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  BookOpen,
  Castle,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Crown,
  Flame,
  Landmark,
  Lock,
  MessageSquareText,
  Radio,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Users,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  getCharacterPortraitUrl,
  getScryfallArtCropByExactName,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import {
  STORY_EXPANSIONS,
  STORY_TIMELINE_INDEX,
  type StoryChapterDef,
  type StoryExpansionDef,
  type StoryLandmarkIcon,
} from '@/engine/storyCampaign';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { StoryDialogueModal } from '@/components/story/StoryDialogueModal';
import { useGameStore } from '@/store/useGameStore';

function LandmarkGlyph({ icon }: { icon: StoryLandmarkIcon }) {
  switch (icon) {
    case 'BEACON':
      return <Radio className="h-3.5 w-3.5" />;
    case 'PLAZA':
      return <Flame className="h-3.5 w-3.5" />;
    case 'DREADHORDE':
      return <Skull className="h-3.5 w-3.5" />;
    case 'GUILDHALL':
      return <Landmark className="h-3.5 w-3.5" />;
    case 'SHIELD':
      return <Shield className="h-3.5 w-3.5" />;
    case 'CITADEL':
      return <Castle className="h-3.5 w-3.5" />;
    case 'ECLIPSE':
    default:
      return <Crown className="h-3.5 w-3.5" />;
  }
}

export function StoryMapView() {
  const router = useRouter();
  const completedStoryChapterIds = useGameStore(
    (state) => state.completedStoryChapterIds
  );
  const equippedTitle = useGameStore((state) => state.equippedTitle);
  const setEquippedTitle = useGameStore((state) => state.setEquippedTitle);

  // Expansions sorted strictly chronologically by eraOrder (1994 Antiquities -> 2019 War of the Spark -> ...)
  const sortedExpansions = useMemo(
    () => [...STORY_EXPANSIONS].sort((a, b) => a.eraOrder - b.eraOrder),
    []
  );

  const [activeExpansionId, setActiveExpansionId] = useState(
    sortedExpansions[0].id
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(() => {
    const firstExp = sortedExpansions[0];
    const firstPending = firstExp.chapters.find(
      (c) => !completedStoryChapterIds.includes(c.id)
    );
    return firstPending?.id ?? firstExp.chapters[0].id;
  });
  const [dialogueModalMode, setDialogueModalMode] = useState<
    'PRE_DUEL' | 'POST_DUEL' | null
  >(null);
  const [showTimelineDrawer, setShowTimelineDrawer] = useState(false);

  const expansion: StoryExpansionDef = useMemo(
    () =>
      sortedExpansions.find((e) => e.id === activeExpansionId) ??
      sortedExpansions[0],
    [activeExpansionId, sortedExpansions]
  );

  const selectExpansion = (exp: StoryExpansionDef) => {
    if (!exp.unlocked || exp.chapters.length === 0) return;
    playSfx('CLICK');
    setActiveExpansionId(exp.id);
    const firstPending = exp.chapters.find(
      (c) => !completedStoryChapterIds.includes(c.id)
    );
    setSelectedChapterId(firstPending?.id ?? exp.chapters[0].id);
    setDialogueModalMode(null);
  };

  const selectedChapter: StoryChapterDef = useMemo(
    () =>
      expansion.chapters.find((c) => c.id === selectedChapterId) ??
      expansion.chapters[0],
    [expansion.chapters, selectedChapterId]
  );

  const isChapterUnlocked = (chapter: StoryChapterDef) => {
    if (!chapter.unlockRequirementId) return true;
    return completedStoryChapterIds.includes(chapter.unlockRequirementId);
  };

  const selectedUnlocked = isChapterUnlocked(selectedChapter);
  const selectedCompleted = completedStoryChapterIds.includes(
    selectedChapter.id
  );
  const rewardCard = CARDS_BY_ID.get(selectedChapter.rewardCardId);

  const completedCount = expansion.chapters.filter((c) =>
    completedStoryChapterIds.includes(c.id)
  ).length;
  const expansionCompleted =
    expansion.chapters.length > 0 &&
    completedCount === expansion.chapters.length;

  const launchStoryBattle = (chapter: StoryChapterDef) => {
    if (!isChapterUnlocked(chapter)) {
      playSfx('SCAN_ALERT');
      return;
    }
    playSfx('ATTACK');
    router.push(`/duel?storyChapterId=${encodeURIComponent(chapter.id)}`);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Chronological Expansion Selector Bar (ordered by eraOrder) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {sortedExpansions.map((exp) => {
            const active = exp.id === expansion.id;
            const expDone =
              exp.chapters.length > 0 &&
              exp.chapters.every((c) =>
                completedStoryChapterIds.includes(c.id)
              );
            return (
              <button
                key={exp.id}
                type="button"
                disabled={!exp.unlocked}
                onClick={() => selectExpansion(exp)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-display text-xs font-semibold transition ${
                  active
                    ? 'border-[#d6a954]/65 bg-[#d6a954]/15 text-[#f0cb7f]'
                    : exp.unlocked
                      ? 'border-white/10 bg-[#0a0d13] text-slate-300 hover:border-white/25 hover:text-white'
                      : 'border-white/[0.05] bg-[#0a0d13]/60 text-slate-500 cursor-not-allowed'
                }`}
              >
                {expDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : exp.unlocked ? (
                  <BookOpen className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                <span>{exp.name}</span>
                <span className="font-mono text-[10px] opacity-75">
                  {exp.unlocked ? exp.year : 'Em breve'}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              playSfx('CLICK');
              setShowTimelineDrawer((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
              showTimelineDrawer
                ? 'border-[#5ec2e6]/70 bg-[#5ec2e6]/15 text-[#5ec2e6]'
                : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Cronologia 1993–2026</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {expansion.expansionMasteryReward && (
            <button
              type="button"
              disabled={!expansionCompleted}
              onClick={() => {
                if (!expansionCompleted) return;
                playSfx('QUEST_CLAIM');
                setEquippedTitle(
                  equippedTitle === expansion.expansionMasteryReward!.title
                    ? null
                    : expansion.expansionMasteryReward!.title
                );
              }}
              title={
                expansionCompleted
                  ? 'Clique para equipar ou remover este título no HUD'
                  : `Maestria ao concluir a expansão: +${expansion.expansionMasteryReward.rewardGold}G e +${expansion.expansionMasteryReward.rewardShards}SH`
              }
              className={`hidden items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold sm:inline-flex transition ${
                equippedTitle === expansion.expansionMasteryReward.title
                  ? 'border-[#e8be6c] bg-[#3b2c12] text-[#f6dc9c] shadow-[0_0_10px_rgba(232,190,108,0.35)]'
                  : expansionCompleted
                    ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300 hover:border-[#e8be6c] cursor-pointer'
                    : 'border-white/10 bg-[#0a0d13] text-slate-400 cursor-default'
              }`}
            >
              <Award className="h-3 w-3 text-[#d6a954]" />
              {equippedTitle === expansion.expansionMasteryReward.title
                ? `★ ${expansion.expansionMasteryReward.title}`
                : expansion.expansionMasteryReward.title}
            </button>
          )}
          <span className="text-slate-400">{expansion.plane}</span>
          <span className="rounded-md border border-[#d6a954]/35 bg-[#d6a954]/10 px-2 py-0.5 font-bold text-[#f0cb7f]">
            {completedCount}/{expansion.chapters.length} Capítulos
          </span>
        </div>
      </div>

      {/* Collapsible Chronological Multiverse Timeline (1993–2026) */}
      {showTimelineDrawer && (
        <section className="rounded-xl border border-[#5ec2e6]/30 bg-[#0d111a] p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#5ec2e6]">
                Linha do Tempo Cronológica · Magic: The Gathering
              </p>
              <h2 className="font-display text-sm font-bold text-white">
                Eras da Campanha (1993–2026)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowTimelineDrawer(false)}
              className="font-mono text-[11px] text-slate-400 hover:text-white"
            >
              Fechar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {STORY_TIMELINE_INDEX.map((era) => {
              const linkedExp = era.expansionId
                ? sortedExpansions.find((e) => e.id === era.expansionId)
                : undefined;
              const isCurrent = linkedExp?.id === expansion.id;
              return (
                <button
                  key={era.eraOrder}
                  type="button"
                  disabled={!linkedExp?.unlocked}
                  onClick={() => {
                    if (linkedExp?.unlocked) {
                      selectExpansion(linkedExp);
                      setShowTimelineDrawer(false);
                    }
                  }}
                  className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                    isCurrent
                      ? 'border-[#d6a954] bg-[#d6a954]/12'
                      : linkedExp?.unlocked
                        ? 'border-[#5ec2e6]/40 bg-[#111620] hover:border-[#d6a954]'
                        : 'border-white/[0.06] bg-[#0a0d13]/70 opacity-65 cursor-default'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-[#f0cb7f]">
                        {era.years}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          era.status === 'AVAILABLE'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                            : 'bg-white/[0.05] text-slate-500'
                        }`}
                      >
                        {era.status === 'AVAILABLE' ? 'Jogável' : 'Futuro'}
                      </span>
                    </div>
                    <p className="font-display text-xs font-bold text-white leading-snug">
                      {era.eraLabel}
                    </p>
                    <p className="font-readable text-[10px] leading-snug text-slate-400">
                      {era.summary}
                    </p>
                  </div>
                  <p className="mt-2 truncate font-mono text-[9px] text-[#5ec2e6]/80">
                    {era.keySets.join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Interactive Campaign Map (Left) + Chapter Briefing Panel (Right) */}
      <div className="grid grid-cols-1 gap-3 lg:h-[calc(100dvh-136px)] lg:min-h-[590px] lg:grid-cols-12">
        {/* INTERACTIVE EXPANSION CAMPAIGN MAP */}
        <section className="relative flex min-h-[430px] flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#070a10] lg:col-span-8">
          {/* Painted Plane Backdrop */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getScryfallArtCropByExactName(expansion.bannerScryfallArt)}
            alt={expansion.name}
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 saturate-75"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(12,16,26,0.35)_0%,rgba(7,10,16,0.88)_100%)]"
          />

          {/* Top-Left Map Cartography Title */}
          <div className="pointer-events-none relative z-20 flex items-center justify-between px-4 pt-3">
            <div className="rounded-lg border border-white/10 bg-[#0a0d13]/85 px-3 py-1.5 backdrop-blur-md">
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#d6a954]">
                {expansion.eraLabel} · {expansion.plane}
              </p>
              <h1 className="font-display text-sm sm:text-base font-bold text-white">
                {expansion.name} ({expansion.englishName} · {expansion.year})
              </h1>
            </div>

            <div className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-[#0a0d13]/80 px-2.5 py-1.5 font-mono text-[10px] text-slate-400 backdrop-blur-md sm:flex">
              <Compass className="h-3.5 w-3.5 text-[#d6a954]" />
              <span>Selecione um marco para ler a história e duelar</span>
            </div>
          </div>

          {/* Interactive SVG Route Lines + Chapter Nodes */}
          <div className="relative flex-1">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="rgba(214,169,84,0.1)"
                strokeWidth="0.25"
                strokeDasharray="1.5 1.5"
              />
              {expansion.chapters.slice(0, -1).map((ch, idx) => {
                const next = expansion.chapters[idx + 1];
                const done = completedStoryChapterIds.includes(ch.id);
                const nextUnlocked = isChapterUnlocked(next);
                return (
                  <line
                    key={`${ch.id}-${next.id}`}
                    x1={ch.mapX}
                    y1={ch.mapY}
                    x2={next.mapX}
                    y2={next.mapY}
                    stroke={
                      done
                        ? '#d6a954'
                        : nextUnlocked
                          ? '#5ec2e6'
                          : 'rgba(148,163,184,0.28)'
                    }
                    strokeWidth={done ? '0.65' : '0.45'}
                    strokeDasharray={done ? undefined : '1.4 1.2'}
                  />
                );
              })}
            </svg>

            {expansion.chapters.map((chapter) => {
              const unlocked = isChapterUnlocked(chapter);
              const completed = completedStoryChapterIds.includes(chapter.id);
              const selected = selectedChapter.id === chapter.id;
              const leadOpp = chapter.opponents[0];
              const portrait = getCharacterPortraitUrl(
                leadOpp.id,
                leadOpp.scryfallPortraitName
              );

              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setSelectedChapterId(chapter.id);
                  }}
                  style={{
                    left: `${chapter.mapX}%`,
                    top: `${chapter.mapY}%`,
                  }}
                  className={`group absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 focus:outline-none transition-transform ${
                    selected ? 'scale-110 z-30' : 'hover:scale-105'
                  }`}
                >
                  <div
                    className={`relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 p-0.5 shadow-xl transition ${
                      selected
                        ? 'border-[#f0cb7f] bg-[#d6a954]/30 shadow-[0_0_24px_rgba(214,169,84,0.6)]'
                        : completed
                          ? 'border-emerald-400 bg-emerald-950/70'
                          : unlocked
                            ? 'border-[#5ec2e6] bg-[#0c1018]'
                            : 'border-slate-700 bg-[#0a0d13] grayscale opacity-65'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={portrait}
                      alt={leadOpp.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full rounded-full object-cover"
                    />

                    <span
                      className={`absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border shadow ${
                        completed
                          ? 'border-emerald-300 bg-emerald-700 text-white'
                          : unlocked
                            ? 'border-[#d6a954] bg-[#0a0d13] text-[#f0cb7f]'
                            : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : unlocked ? (
                        <LandmarkGlyph icon={chapter.landmarkIcon} />
                      ) : (
                        <Lock className="h-2.5 w-2.5" />
                      )}
                    </span>

                    <span className="absolute -bottom-1 -right-2 rounded border border-white/15 bg-black/90 px-1 py-0.5 font-mono text-[9px] font-bold text-[#f0cb7f]">
                      {chapter.difficulty}★
                    </span>
                  </div>

                  <div
                    className={`rounded-md border px-2 py-0.5 text-center shadow-md backdrop-blur-md ${
                      selected
                        ? 'border-[#d6a954]/70 bg-[#1a1408]/95 text-[#f8df9c]'
                        : 'border-white/10 bg-[#0a0d13]/90 text-slate-200'
                    }`}
                  >
                    <p className="whitespace-nowrap font-display text-[10px] sm:text-[11px] font-bold leading-tight">
                      {chapter.chapterNumber}. {chapter.title}
                    </p>
                    <p className="font-mono text-[9px] text-slate-400">
                      {chapter.format === 'FFA4'
                        ? '1v1v1v1'
                        : chapter.format === '2V2'
                          ? '2v2 Duplas'
                          : '1v1'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#0a0d13]/85 px-4 py-2 text-[11px] text-slate-400 backdrop-blur-md">
            <span className="truncate">{expansion.summary}</span>
          </div>
        </section>

        {/* RIGHT: CHAPTER BRIEFING, LORE, DIALOGUE & LAUNCH PANEL */}
        <aside className="flex min-h-0 flex-col justify-between overflow-y-auto rounded-xl border border-white/[0.08] bg-[#111620] p-4 lg:col-span-4 space-y-4">
          <div className="space-y-4">
            {/* Chapter Header */}
            <div className="space-y-1.5 border-b border-white/[0.07] pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#d6a954]/40 bg-[#d6a954]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f0cb7f]">
                  CAPÍTULO {selectedChapter.chapterNumber} ·{' '}
                  {selectedChapter.format === 'FFA4'
                    ? '1v1v1v1 (4P)'
                    : selectedChapter.format === '2V2'
                      ? '2v2 DUPLAS'
                      : '1v1'}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-xs font-bold text-[#d6a954]">
                  {selectedChapter.difficulty}
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {selectedChapter.difficulty === 6 && ' SECRETO'}
                </span>
              </div>

              <h2 className="font-display text-lg font-bold text-white">
                {selectedChapter.title}
              </h2>
              <p className="inline-flex items-center gap-1.5 text-xs text-[#5ec2e6]">
                <LandmarkGlyph icon={selectedChapter.landmarkIcon} />
                <span>{selectedChapter.locationName}</span>
              </p>
            </div>

            {/* Canonical Story Synopsis + Post-Duel Dialogue / Epilogue for Completed Chapters */}
            <div className="rounded-xl border border-white/[0.06] bg-[#0c1018] p-3 space-y-2.5">
              <p className="font-readable text-xs leading-relaxed text-slate-200">
                {selectedChapter.synopsis}
              </p>

              {selectedCompleted && (
                <div className="space-y-2 border-t border-white/[0.07] pt-2.5">
                  <p className="font-readable text-xs italic text-emerald-300">
                    ✓ Epílogo: {selectedChapter.victoryEpilogue}
                  </p>
                  {selectedChapter.postDuelDialogue &&
                    selectedChapter.postDuelDialogue.length > 0 && (
                      <div className="space-y-1.5 rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-2.5">
                        {selectedChapter.postDuelDialogue.map((dl, idx) => (
                          <p
                            key={idx}
                            className="font-readable text-[11px] leading-snug text-slate-200"
                          >
                            <span className="font-display font-bold text-[#f0cb7f]">
                              {dl.speakerName}:{' '}
                            </span>
                            &ldquo;{dl.line}&rdquo;
                          </p>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            setDialogueModalMode('POST_DUEL');
                          }}
                          className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#5ec2e6] hover:underline"
                        >
                          <MessageSquareText className="h-3 w-3" />
                          Abrir desfecho em tela cheia
                        </button>
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Ally & Opponents Roster with Real Portraits */}
            <div className="space-y-2">
              {selectedChapter.ally && (
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-emerald-400">
                    <Users className="h-3 w-3" />
                    Seu Aliado nesta Batalha (2v2)
                  </span>
                  <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getCharacterPortraitUrl(
                        selectedChapter.ally.id,
                        selectedChapter.ally.scryfallPortraitName
                      )}
                      alt={selectedChapter.ally.name}
                      loading="lazy"
                      decoding="async"
                      className="h-11 w-11 rounded-lg border border-emerald-400/60 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-bold text-white">
                        {selectedChapter.ally.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {selectedChapter.ally.title}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-rose-400">
                  <Swords className="h-3 w-3" />
                  Oponentes ({selectedChapter.opponents.length})
                </span>
                {selectedChapter.opponents.map((opp) => (
                  <div
                    key={opp.id}
                    className="flex items-center gap-2.5 rounded-lg border border-white/[0.09] bg-gradient-to-r from-[#0e131d] to-[#0a0d14] p-2 transition hover:border-rose-400/35"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getCharacterPortraitUrl(
                        opp.id,
                        opp.scryfallPortraitName
                      )}
                      alt={opp.name}
                      loading="lazy"
                      decoding="async"
                      className="h-11 w-11 rounded-lg border border-rose-400/50 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-xs font-bold text-white">
                        {opp.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {opp.title} · IA {opp.aiProfile}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chapter Rewards + Guaranteed Card */}
            <div className="flex items-center gap-3 rounded-xl border border-[#d6a954]/30 bg-[#0c1018] p-3">
              {rewardCard && (
                <div className="w-[74px] shrink-0 overflow-hidden rounded-md border border-black shadow">
                  <RealMtgCard card={rewardCard} size="small" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <span className="font-mono text-[10px] uppercase text-[#d6a954]">
                  Recompensa do Capítulo
                </span>
                <p className="truncate font-display text-xs font-bold text-white">
                  {rewardCard?.name ?? 'Carta Exclusiva'}
                  {selectedChapter.rewardPrismatic && ' (PRISMATIC)'}
                </p>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1 text-[#f0cb7f]">
                    <Coins className="h-3 w-3" />+{selectedChapter.rewardGold}G
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#5ec2e6]">
                    <Sparkles className="h-3 w-3" />+
                    {selectedChapter.rewardShards}SH
                  </span>
                  <span className="text-slate-400">
                    +{selectedChapter.rewardXp} XP
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Launch Story Dialogue & Battle Buttons */}
          <div className="space-y-2 pt-2">
            {selectedUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setDialogueModalMode('PRE_DUEL');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d6a954]/70 bg-[#d6a954] py-3 font-display text-xs font-bold uppercase text-[#0a0d13] shadow-lg transition hover:bg-[#e3ba68]"
                >
                  <BookOpen className="h-4 w-4" />
                  Ler História &amp; Iniciar Duelo
                </button>
                <button
                  type="button"
                  onClick={() => launchStoryBattle(selectedChapter)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0a0d13] py-2 font-display text-[11px] font-semibold text-slate-300 transition hover:border-[#5ec2e6] hover:text-white"
                >
                  <Swords className="h-3.5 w-3.5" />
                  {selectedCompleted
                    ? 'Ir direto para Revanche'
                    : 'Ir direto ao Duelo'}
                </button>
              </>
            ) : (
              <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0a0d13] py-3 font-display text-xs font-semibold text-slate-500">
                <Lock className="h-4 w-4" />
                Vença o Capítulo {selectedChapter.chapterNumber - 1} para liberar
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* RPG / Visual Novel Pre-Duel & Post-Duel Dialogue Modal */}
      {dialogueModalMode && (
        <StoryDialogueModal
          expansion={expansion}
          chapter={selectedChapter}
          mode={dialogueModalMode}
          onClose={() => setDialogueModalMode(null)}
          onStartDuel={() => {
            setDialogueModalMode(null);
            launchStoryBattle(selectedChapter);
          }}
        />
      )}
    </div>
  );
}
