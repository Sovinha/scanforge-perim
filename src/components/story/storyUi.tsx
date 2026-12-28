'use client';

import { useState } from 'react';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import type { StoryChapterDef, StoryCharacterDef } from '@/engine/storyCampaign';
import { STORY_CHARACTER_BIO } from '@/engine/story/codex';
import { STORY_STYLE, getStoryDeckInfo } from '@/engine/story/storyProgress';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';

export const FORMAT_LABEL: Record<StoryChapterDef['format'], string> = {
  '1V1': 'Duelo 1 contra 1',
  '2V2': 'Duplas, com aliado',
  FFA4: 'Todos contra todos, 4 jogadores',
};

export function Portrait({
  name,
  id,
  art,
  className = '',
}: {
  name: string;
  id: string;
  art?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={`flex items-center justify-center bg-[#1c2331] font-display text-lg font-bold text-[#f2cf84] ${className}`}>
        {name.slice(0, 2)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={getCharacterPortraitUrl(id, art)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover object-[50%_20%] ${className}`}
    />
  );
}

export function ColorPips({ character }: { character: StoryCharacterDef }) {
  return (
    <span className="inline-flex gap-0.5">
      {getStoryDeckInfo(character).colors.map((color) => (
        <MtgManaIcon key={color} color={color} size="sm" />
      ))}
    </span>
  );
}

/** Who you face (or fight beside): portrait, bio, colours, strength, key cards and how to beat it. */
export function CharacterBrief({ character, ally = false }: { character: StoryCharacterDef; ally?: boolean }) {
  const info = getStoryDeckInfo(character);
  const style = STORY_STYLE[character.aiProfile];
  return (
    <article className="py-4 first:pt-0 last:pb-0">
      <div className="flex gap-3">
        <Portrait
          id={character.id}
          name={character.name}
          art={character.scryfallPortraitName}
          className={`h-20 w-20 shrink-0 rounded-lg ring-2 ${ally ? 'ring-emerald-400/70' : 'ring-rose-400/60'}`}
        />
        <div className="min-w-0">
          <h4 className="font-display text-base font-bold leading-tight text-white">{character.name}</h4>
          <p className="mt-0.5 text-[13px] text-slate-400">
            {ally ? 'Luta ao seu lado. ' : ''}
            {character.title.replace(/ \(Aliad[oa]\)$/, '')}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-200">
            <ColorPips character={character} />
            <span>
              Força <strong className="font-display tabular-nums text-[#f2cf84]">{info.power}</strong>
            </span>
            <span>{style.label}</span>
          </p>
        </div>
      </div>
      {STORY_CHARACTER_BIO[character.id] && (
        <p className="mt-2.5 text-sm leading-relaxed text-slate-200">{STORY_CHARACTER_BIO[character.id]}</p>
      )}
      {!ally && <p className="mt-2 text-[13px] leading-relaxed text-sky-200">{style.tip}</p>}
      {info.keyCards.length > 0 && (
        <p className="mt-1.5 text-[13px] text-slate-400">
          {ally ? 'Cartas principais: ' : 'Cartas perigosas: '}
          <span className="text-slate-200">{info.keyCards.map((card) => card.name).join('; ')}</span>
        </p>
      )}
    </article>
  );
}
