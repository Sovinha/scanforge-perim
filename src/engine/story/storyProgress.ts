import { CARDS_BY_ID } from '../catalog';
import { BASIC_BY_COLOR, COLOR_KEYS, getCardPower, rateCardList, type ColorKey } from '../deckRating';
import {
  STORY_EXPANSIONS,
  type StoryChapterDef,
  type StoryCharacterDef,
  type StoryExpansionDef,
} from '../storyCampaign';
import type { AiProfile, CardDef } from '../types';

/** Every era in the order the lore happened. */
export const STORY_ERAS: ReadonlyArray<StoryExpansionDef> = [...STORY_EXPANSIONS].sort(
  (a, b) => a.eraOrder - b.eraOrder
);

export const STORY_CHAPTER_TOTAL = STORY_ERAS.reduce((sum, era) => sum + era.chapters.length, 0);

export const isStoryChapterUnlocked = (chapter: StoryChapterDef, done: ReadonlyArray<string>) =>
  !chapter.unlockRequirementId || done.includes(chapter.unlockRequirementId);

export const countStoryEraDone = (era: StoryExpansionDef, done: ReadonlyArray<string>) =>
  era.chapters.filter((chapter) => done.includes(chapter.id)).length;

const nextOpenChapter = (era: StoryExpansionDef, done: ReadonlyArray<string>) =>
  era.chapters.find((chapter) => !done.includes(chapter.id) && isStoryChapterUnlocked(chapter, done));

/** Where the player should pick the story up: the era of the last win first, then the ones after it. */
export function getStoryResume(done: ReadonlyArray<string>): {
  era: StoryExpansionDef;
  chapter: StoryChapterDef;
} {
  const lastId = done[done.length - 1];
  const start = Math.max(0, STORY_ERAS.findIndex((era) => era.chapters.some((c) => c.id === lastId)));
  for (let i = 0; i < STORY_ERAS.length; i += 1) {
    const era = STORY_ERAS[(start + i) % STORY_ERAS.length];
    const chapter = nextOpenChapter(era, done);
    if (chapter) return { era, chapter };
  }
  return { era: STORY_ERAS[start], chapter: STORY_ERAS[start].chapters[0] };
}

export function findStoryChapter(chapterId: string) {
  for (const era of STORY_ERAS) {
    const chapter = era.chapters.find((c) => c.id === chapterId);
    if (chapter) return { era, chapter };
  }
  return null;
}

export const STORY_STYLE: Record<AiProfile, { label: string; tip: string }> = {
  AGGRO: {
    label: 'Agressivo',
    tip: 'Ataca desde o começo. Guarde uma mão com jogadas baratas e troque criaturas cedo.',
  },
  CONTROL: {
    label: 'Controle',
    tip: 'Responde às suas jogadas e vence no longo prazo. Não coloque tudo na mesa de uma vez.',
  },
  RAMP: {
    label: 'Aceleração',
    tip: 'Acumula mana para baixar criaturas enormes. Pressione antes do quinto turno e guarde uma remoção.',
  },
  COMBO: {
    label: 'Combinação',
    tip: 'Encadeia mágicas baratas num turno só. Mantenha pressão e remova as peças pequenas.',
  },
} as Record<AiProfile, { label: string; tip: string }>;

export interface StoryDeckInfo {
  colors: ColorKey[];
  power: number;
  keyCards: CardDef[];
}

const deckInfoCache = new Map<string, StoryDeckInfo>();

/** Colours, strength and signature cards of a story character. */
export function getStoryDeckInfo(character: StoryCharacterDef): StoryDeckInfo {
  const key = `${character.id}|${character.name}`;
  const cached = deckInfoCache.get(key);
  if (cached) return cached;
  const cards = character.deckCardIds.flatMap((id) => CARDS_BY_ID.get(id) ?? []);
  const spells = [...new Map(cards.filter((c) => c.type !== 'LAND').map((c) => [c.id, c])).values()];
  // Basic lands say what the deck really plays; guest cards of other colours do not count.
  const colors = COLOR_KEYS.filter((color) => character.deckCardIds.includes(BASIC_BY_COLOR[color]));
  const keyCards = spells
    .filter((card) => {
      const wanted = card.colors.filter((color) => color !== 'C');
      return wanted.length > 0 && wanted.every((color) => colors.includes(color));
    })
    .sort((a, b) => {
      const lead = Number(b.id === character.commanderCardId) - Number(a.id === character.commanderCardId);
      return lead || getCardPower(b) - getCardPower(a);
    })
    .slice(0, 3);
  const info = {
    colors,
    power: rateCardList(character.deckCardIds, character.deckCardIds.length).overall,
    keyCards,
  };
  deckInfoCache.set(key, info);
  return info;
}

export interface StoryCastEntry {
  character: StoryCharacterDef;
  firstChapter: StoryChapterDef;
  chapters: StoryChapterDef[];
  met: boolean;
}

/** Everyone who appears in an era, in order of appearance. */
export function getStoryCast(era: StoryExpansionDef, done: ReadonlyArray<string>): StoryCastEntry[] {
  const cast = new Map<string, StoryCastEntry>();
  for (const chapter of era.chapters) {
    const met = isStoryChapterUnlocked(chapter, done);
    for (const character of [...(chapter.ally ? [chapter.ally] : []), ...chapter.opponents]) {
      const known = cast.get(character.id);
      if (known) {
        known.chapters.push(chapter);
        known.met ||= met;
        // Titles change along the war; show the latest one the player has reached.
        if (met) known.character = character;
      } else {
        cast.set(character.id, { character, firstChapter: chapter, chapters: [chapter], met });
      }
    }
  }
  return [...cast.values()];
}

/** The chapter after this one, crossing into the next era when an era ends. */
export function getNextStoryChapterId(chapterId: string): string | null {
  const all = STORY_ERAS.flatMap((era) => era.chapters);
  const index = all.findIndex((chapter) => chapter.id === chapterId);
  return all[index + 1]?.id ?? null;
}
