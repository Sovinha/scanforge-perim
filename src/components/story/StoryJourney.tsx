'use client';

import { BookOpen, Check, Coins, Lock, MessageSquareText, Sparkles, Swords } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import Link from 'next/link';
import { getStoryChapterEditionName } from '@/engine/career/careerStory';
import type { StoryChapterDef, StoryExpansionDef } from '@/engine/storyCampaign';
import { isStoryChapterUnlocked } from '@/engine/story/storyProgress';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { PANEL, SectionTitle, Stars } from '@/components/career/careerUi';
import { CharacterBrief, FORMAT_LABEL, Portrait } from './storyUi';

interface JourneyProps {
  era: StoryExpansionDef;
  chapter: StoryChapterDef;
  done: ReadonlyArray<string>;
  onSelect: (chapterId: string) => void;
}

/** Desktop: the painted map of the era with its route. */
export function StoryMap({ era, chapter: selected, done, onSelect }: JourneyProps) {
  return (
    <div className="relative hidden aspect-[16/9] overflow-hidden rounded-xl ring-1 ring-[#f2cf84]/25 lg:block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={getScryfallArtCropByExactName(era.bannerScryfallArt)}
        alt=""
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(8,10,15,0.25),rgba(8,10,15,0.78))]" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {era.chapters.slice(0, -1).map((from, index) => {
          const to = era.chapters[index + 1];
          const walked = done.includes(from.id);
          return (
            <line
              key={from.id}
              x1={from.mapX}
              y1={from.mapY}
              x2={to.mapX}
              y2={to.mapY}
              vectorEffect="non-scaling-stroke"
              stroke={walked ? '#f2cf84' : 'rgba(226,232,240,0.55)'}
              strokeWidth={walked ? 4 : 2}
              strokeDasharray={walked ? undefined : '7 7'}
            />
          );
        })}
      </svg>
      {era.chapters.map((chapter) => {
        const open = isStoryChapterUnlocked(chapter, done);
        const complete = done.includes(chapter.id);
        const active = chapter.id === selected.id;
        return (
          <button
            key={chapter.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(chapter.id)}
            style={{ left: `${chapter.mapX}%`, top: `${chapter.mapY}%` }}
            className={`absolute flex w-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 transition-transform hover:scale-105 ${active ? 'z-10 scale-110' : ''}`}
          >
            <span className="relative">
              <Portrait
                id={chapter.opponents[0].id}
                name={chapter.opponents[0].name}
                art={chapter.opponents[0].scryfallPortraitName}
                className={`h-16 w-16 rounded-full ring-[3px] ${
                  active
                    ? 'shadow-[0_0_26px_rgba(242,207,132,0.75)] ring-[#f2cf84]'
                    : complete
                      ? 'ring-emerald-400'
                      : open
                        ? 'ring-sky-300'
                        : 'brightness-50 grayscale ring-slate-600'
                }`}
              />
              {(complete || !open) && (
                <span className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full ${complete ? 'bg-emerald-500 text-[#04130b]' : 'bg-slate-800 text-slate-300'}`}>
                  {complete ? <Check className="h-4 w-4" /> : <Lock className="h-3 w-3" />}
                </span>
              )}
            </span>
            <span className={`rounded-md px-2 py-1 text-center font-display text-[13px] font-bold leading-tight ${active ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-[#0a0d13]/90 text-white'}`}>
              {chapter.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Phones: the same route as a list that fits a thumb. */
export function StoryChapterList({ era, chapter: selected, done, onSelect }: JourneyProps) {
  return (
    <ol className="space-y-2 lg:hidden">
      {era.chapters.map((chapter) => {
        const open = isStoryChapterUnlocked(chapter, done);
        const complete = done.includes(chapter.id);
        const active = chapter.id === selected.id;
        return (
          <li key={chapter.id}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(chapter.id)}
              className={`flex w-full items-center gap-3 rounded-lg p-2 text-left ring-1 ${active ? 'bg-[#f2cf84]/12 ring-[#f2cf84]/70' : 'bg-[#10141d] ring-white/[0.07]'}`}
            >
              <Portrait
                id={chapter.opponents[0].id}
                name={chapter.opponents[0].name}
                art={chapter.opponents[0].scryfallPortraitName}
                className={`h-12 w-12 shrink-0 rounded-md ${open ? '' : 'brightness-50 grayscale'}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-sm font-bold text-white">
                  {chapter.chapterNumber}. {chapter.title}
                </span>
                <span className="block truncate text-[13px] text-slate-400">{chapter.locationName}</span>
              </span>
              {complete ? (
                <Check className="h-5 w-5 shrink-0 text-emerald-400" aria-label="Concluído" />
              ) : (
                !open && <Lock className="h-4 w-4 shrink-0 text-slate-500" aria-label="Bloqueado" />
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function StoryBriefing({
  era,
  chapter,
  done,
  onRead,
  onDuel,
  onOutcome,
}: {
  era: StoryExpansionDef;
  chapter: StoryChapterDef;
  done: ReadonlyArray<string>;
  onRead: () => void;
  onDuel: () => void;
  onOutcome: () => void;
}) {
  const open = isStoryChapterUnlocked(chapter, done);
  const complete = done.includes(chapter.id);
  const previous = era.chapters.find((c) => c.id === chapter.unlockRequirementId);
  const reward = CARDS_BY_ID.get(chapter.rewardCardId);
  const booster = getStoryChapterEditionName(chapter.id);
  return (
    <div className="space-y-4">
      <section className={PANEL} aria-live="polite">
        <p className="text-[13px] text-slate-400">
          Capítulo {chapter.chapterNumber}, {chapter.locationName}
        </p>
        <h2 className="mt-1 font-display text-2xl font-extrabold leading-tight text-[#f6e4ba]">{chapter.title}</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-300">
          <Stars value={chapter.difficulty} />
          {FORMAT_LABEL[chapter.format]}
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-100">{chapter.synopsis}</p>
        {complete && (
          <p className="mt-3 border-l-2 border-emerald-400/70 pl-3 text-sm leading-relaxed text-emerald-100">
            {chapter.victoryEpilogue}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2.5">
          {open ? (
            <>
              <GameButton variant="primary" size="lg" onClick={onRead}>
                <BookOpen className="h-4 w-4" />
                {complete ? 'Reler e jogar' : 'Começar capítulo'}
              </GameButton>
              <GameButton size="lg" onClick={onDuel}>
                <Swords className="h-4 w-4" />
                {complete ? 'Revanche' : 'Só o duelo'}
              </GameButton>
              {complete && (
                <GameButton variant="ghost" size="lg" onClick={onOutcome}>
                  <MessageSquareText className="h-4 w-4" />
                  Ver desfecho
                </GameButton>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm text-slate-300">
              <Lock className="h-4 w-4 shrink-0" />
              Vença {previous ? `"${previous.title}"` : 'o capítulo anterior'} para abrir este.
            </p>
          )}
        </div>
      </section>

      <section className={PANEL}>
        <SectionTitle>{chapter.opponents.length > 1 || chapter.ally ? 'Quem está na mesa' : 'Seu adversário'}</SectionTitle>
        <div className="divide-y divide-white/[0.08]">
          {chapter.ally && <CharacterBrief character={chapter.ally} ally />}
          {chapter.opponents.map((opponent) => (
            <CharacterBrief key={opponent.id} character={opponent} />
          ))}
        </div>
      </section>

      <section className={`${PANEL} flex items-center gap-4`}>
        {reward && (
          <div className="w-24 shrink-0">
            <RealMtgCard card={reward} size="small" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-[#f6e4ba]">
            {complete ? 'Recompensa recebida' : 'Recompensa da primeira vitória'}
          </h3>
          <p className="mt-1 text-sm text-white">
            {reward?.name}
            {chapter.rewardPrismatic && ', versão prismática'}
          </p>
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <Coins className="h-4 w-4 text-[#f2cf84]" />
              {chapter.rewardGold} Gold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-sky-300" />
              {chapter.rewardShards} fragmentos
            </span>
            <span>{chapter.rewardXp} XP</span>
          </p>
          {booster && (
            <p className="mt-1.5 text-sm text-slate-200">
              Vale 1 booster de {booster} na{' '}
              <Link href="/career?tab=market" className="font-semibold text-sky-200 underline-offset-4 hover:underline">
                carreira
              </Link>
            </p>
          )}
          {complete && <p className="mt-1.5 text-[13px] text-slate-400">Revanches pagam menos da metade do Gold.</p>}
        </div>
      </section>
    </div>
  );
}
