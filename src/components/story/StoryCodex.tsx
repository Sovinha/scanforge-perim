'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { StoryDialogueLine, StoryExpansionDef } from '@/engine/storyCampaign';
import { STORY_CHARACTER_BIO, STORY_ERA_CODEX } from '@/engine/story/codex';
import { getStoryCast } from '@/engine/story/storyProgress';
import { PANEL, SectionTitle } from '@/components/career/careerUi';
import { ColorPips, Portrait } from './storyUi';

/** What a newcomer needs before the first chapter. */
export function StoryPrimer({ era }: { era: StoryExpansionDef }) {
  const codex = STORY_ERA_CODEX[era.id];
  if (!codex) return null;
  return (
    <section className={PANEL}>
      <SectionTitle>Antes de começar</SectionTitle>
      <p className="max-w-[70ch] text-[15px] leading-relaxed text-slate-100">{codex.opening}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
        {codex.terms.map(({ term, text }) => (
          <div key={term}>
            <dt className="font-display text-[15px] font-bold text-[#f2cf84]">{term}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-slate-300">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function StoryCast({ era, done }: { era: StoryExpansionDef; done: ReadonlyArray<string> }) {
  const cast = getStoryCast(era, done);
  const met = cast.filter((entry) => entry.met).length;
  return (
    <section>
      <SectionTitle aside={`${met} de ${cast.length} encontrados`}>Personagens desta era</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cast.map(({ character, firstChapter, chapters, met: known }) => (
          <article key={character.id} className="flex gap-4 rounded-xl bg-[#10141d] p-3 ring-1 ring-white/[0.07]">
            <Portrait
              id={character.id}
              name={character.name}
              art={character.scryfallPortraitName}
              className={`h-36 w-28 shrink-0 rounded-lg ${known ? '' : 'brightness-[0.12]'}`}
            />
            <div className="min-w-0 py-0.5">
              <h3 className="font-display text-base font-bold leading-tight text-white">
                {known ? character.name : 'Ainda não encontrado'}
              </h3>
              {known ? (
                <>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-400">
                    {character.title.replace(/ \(Aliad[oa]\)$/, '')}
                    <ColorPips character={character} />
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">{STORY_CHARACTER_BIO[character.id]}</p>
                  <p className="mt-2 text-[13px] text-slate-400">
                    {chapters.length > 1 ? 'Capítulos' : 'Capítulo'} {chapters.map((c) => c.chapterNumber).join(', ')}
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-sm text-slate-400">Aparece no capítulo {firstChapter.chapterNumber}.</p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Dialogue({ lines }: { lines: StoryDialogueLine[] }) {
  return (
    <div className="space-y-2.5">
      {lines.map((line, index) => (
        <p key={index} className="text-[15px] leading-relaxed text-slate-200">
          {line.side !== 'NARRATOR' && (
            <strong className={`font-display ${line.side === 'LEFT' ? 'text-[#f2cf84]' : 'text-sky-300'}`}>
              {line.speakerName}:{' '}
            </strong>
          )}
          {line.line}
        </p>
      ))}
    </div>
  );
}

/** The chapters already won, told in sequence like a book. */
export function StoryJournal({ era, done }: { era: StoryExpansionDef; done: ReadonlyArray<string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const read = era.chapters.filter((chapter) => done.includes(chapter.id));
  if (read.length === 0) {
    return (
      <section className={PANEL}>
        <SectionTitle>Diário</SectionTitle>
        <p className="text-sm text-slate-300">
          Vença o primeiro capítulo desta era. Cada vitória escreve uma página aqui, com os diálogos e o que aconteceu depois.
        </p>
      </section>
    );
  }
  return (
    <section className={PANEL}>
      <SectionTitle aside={`${read.length} de ${era.chapters.length} páginas`}>Diário</SectionTitle>
      <div className="divide-y divide-white/[0.08]">
        {read.map((chapter) => {
          const lines = [...(chapter.preDuelDialogue ?? []), ...(chapter.postDuelDialogue ?? [])];
          const open = openId === chapter.id;
          return (
            <article key={chapter.id} className="py-5 first:pt-1">
              <h3 className="font-display text-lg font-bold text-[#f6e4ba]">
                {chapter.chapterNumber}. {chapter.title}
              </h3>
              <p className="text-[13px] text-slate-400">{chapter.locationName}</p>
              <div className="mt-2.5 max-w-[70ch] space-y-3 text-[15px] leading-relaxed text-slate-100">
                <p>{chapter.loreSummary ?? chapter.synopsis}</p>
                <p className="text-emerald-100">{chapter.victoryEpilogue}</p>
                {open && <Dialogue lines={lines} />}
              </div>
              {lines.length > 0 && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : chapter.id)}
                  className="mt-3 inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-[#f2cf84] hover:text-white"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                  {open ? 'Esconder diálogos' : 'Ler os diálogos'}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
