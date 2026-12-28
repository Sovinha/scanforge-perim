'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Award, Check, Map as MapIcon, NotebookText, Users } from 'lucide-react';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { StoryChapterDef, StoryExpansionDef } from '@/engine/storyCampaign';
import {
  STORY_CHAPTER_TOTAL,
  STORY_ERAS,
  countStoryEraDone,
  findStoryChapter,
  getStoryResume,
  isStoryChapterUnlocked,
} from '@/engine/story/storyProgress';
import { ProgressBar } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';
import { PageHero } from '@/components/ui/PageHero';
import { useGameStore } from '@/store/useGameStore';
import { StoryCast, StoryJournal, StoryPrimer } from './StoryCodex';
import { StoryDialogueModal } from './StoryDialogueModal';
import { StoryBriefing, StoryChapterList, StoryMap } from './StoryJourney';

const VIEWS = [
  { id: 'journey', label: 'Jornada', icon: MapIcon },
  { id: 'cast', label: 'Personagens', icon: Users },
  { id: 'journal', label: 'Diário', icon: NotebookText },
] as const;
type View = (typeof VIEWS)[number]['id'];

export function StoryMapView() {
  const router = useRouter();
  const done = useGameStore((state) => state.completedStoryChapterIds);
  const equippedTitle = useGameStore((state) => state.equippedTitle);
  const setEquippedTitle = useGameStore((state) => state.setEquippedTitle);

  const [spot, setSpot] = useState<{ era: StoryExpansionDef; chapter: StoryChapterDef } | null>(null);
  const [view, setView] = useState<View>('journey');
  const [reading, setReading] = useState<'PRE_DUEL' | 'POST_DUEL' | null>(null);
  const briefingRef = useRef<HTMLDivElement>(null);
  const activeEraRef = useRef<HTMLButtonElement>(null);

  // The save only exists in the browser, so the place to resume is chosen after mounting.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('chapter');
    setSpot(
      (asked && findStoryChapter(asked)) ||
        getStoryResume(useGameStore.getState().completedStoryChapterIds)
    );
  }, []);

  const eraId = spot?.era.id;
  useEffect(() => {
    const tile = activeEraRef.current;
    const strip = tile?.parentElement;
    if (tile && strip) strip.scrollTo({ left: tile.offsetLeft - (strip.clientWidth - tile.clientWidth) / 2 });
  }, [eraId]);

  if (!spot) return <div className="min-h-[70vh]" />;
  const { era, chapter } = spot;
  const eraDone = countStoryEraDone(era, done);
  const mastered = eraDone === era.chapters.length;
  const mastery = era.expansionMasteryReward;

  const pickEra = (next: StoryExpansionDef) => {
    playSfx('CLICK');
    const open = next.chapters.find((c) => !done.includes(c.id) && isStoryChapterUnlocked(c, done));
    setSpot({ era: next, chapter: open ?? next.chapters[0] });
  };

  const pickChapter = (chapterId: string) => {
    playSfx('CLICK');
    const next = era.chapters.find((c) => c.id === chapterId);
    if (!next) return;
    setSpot({ era, chapter: next });
    // On phones the briefing sits below the list, so take the reader there.
    if (window.innerWidth < 1024) {
      requestAnimationFrame(() => briefingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  const startDuel = () => {
    playSfx('ATTACK');
    router.push(`/duel?storyChapterId=${encodeURIComponent(chapter.id)}&autostart=1`);
  };

  return (
    <div className="space-y-5">
      <PageHero
        art={era.bannerScryfallArt}
        title={era.name}
        description={
          <>
            <span className="block text-[13px] text-[#f2cf84]">
              {era.plane}, {era.year}
            </span>
            {era.summary}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="w-56">
            <p className="mb-1.5 text-[13px] text-slate-200">
              {eraDone} de {era.chapters.length} capítulos vencidos
            </p>
            <ProgressBar value={eraDone} max={era.chapters.length} label="Capítulos vencidos nesta era" />
          </div>
          {mastery && (
            <div className="flex items-center gap-3">
              <Award className={`h-6 w-6 shrink-0 ${mastered ? 'text-[#f2cf84]' : 'text-slate-400'}`} aria-hidden="true" />
              <p className="text-[13px] leading-snug text-slate-200">
                Título: <strong className="text-white">{mastery.title}</strong>
                <br />
                {mastered
                  ? 'Conquistado'
                  : `Vença a era inteira: ${mastery.rewardGold} Gold e ${mastery.rewardShards} fragmentos`}
              </p>
              {mastered && (
                <GameButton
                  size="sm"
                  variant={equippedTitle === mastery.title ? 'ghost' : 'primary'}
                  onClick={() => {
                    playSfx('QUEST_CLAIM');
                    setEquippedTitle(equippedTitle === mastery.title ? null : mastery.title);
                  }}
                >
                  {equippedTitle === mastery.title ? 'Remover' : 'Usar título'}
                </GameButton>
              )}
            </div>
          )}
        </div>
      </PageHero>

      <section aria-label="Eras da história">
        <p className="mb-2 text-[13px] text-slate-400">
          Nove eras em ordem cronológica. Você venceu {done.length} de {STORY_CHAPTER_TOTAL} capítulos.
        </p>
        <div className="relative -mx-2.5 flex gap-2.5 overflow-x-auto px-2.5 pb-2 pt-1 [scrollbar-width:thin] sm:mx-0 sm:px-0">
          {STORY_ERAS.map((item) => {
            const count = countStoryEraDone(item, done);
            const active = item.id === era.id;
            return (
              <button
                key={item.id}
                ref={active ? activeEraRef : undefined}
                type="button"
                aria-pressed={active}
                onClick={() => pickEra(item)}
                className={`art-tile flex h-28 w-44 shrink-0 flex-col justify-end p-3 text-left xl:w-auto xl:min-w-0 xl:flex-1 ${active ? 'outline outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getScryfallArtCropByExactName(item.bannerScryfallArt)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="art-tile-img"
                />
                <span className="font-display text-sm font-bold leading-tight text-white">{item.name}</span>
                <span className="mt-1 flex items-center justify-between text-[13px] text-slate-300">
                  {item.year}
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    {count === item.chapters.length && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                    {count}/{item.chapters.length}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex gap-1" role="tablist" aria-label="Conteúdo da era">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => {
              playSfx('CLICK');
              setView(id);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2.5 font-display text-sm font-bold sm:px-4 ${
              view === id ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {view === 'journey' && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
          <div className="space-y-5">
            <StoryMap era={era} chapter={chapter} done={done} onSelect={pickChapter} />
            <StoryChapterList era={era} chapter={chapter} done={done} onSelect={pickChapter} />
            <div className="hidden lg:block">
              <StoryPrimer era={era} />
            </div>
          </div>
          <div ref={briefingRef} className="scroll-mt-20">
            <StoryBriefing
              era={era}
              chapter={chapter}
              done={done}
              onRead={() => {
                playSfx('CLICK');
                setReading('PRE_DUEL');
              }}
              onDuel={startDuel}
              onOutcome={() => {
                playSfx('CLICK');
                setReading('POST_DUEL');
              }}
            />
          </div>
          <div className="lg:hidden">
            <StoryPrimer era={era} />
          </div>
        </div>
      )}
      {view === 'cast' && <StoryCast era={era} done={done} />}
      {view === 'journal' && <StoryJournal era={era} done={done} />}

      {reading && (
        <StoryDialogueModal
          expansion={era}
          chapter={chapter}
          mode={reading}
          onClose={() => setReading(null)}
          onStartDuel={() => {
            setReading(null);
            startDuel();
          }}
        />
      )}
    </div>
  );
}
