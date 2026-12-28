import { CARDS_BY_ID } from '../catalog';
import { BASIC_BY_COLOR, COLOR_KEYS } from '../deckRating';
import { isCardLegalInFormat } from '../formats';
import { STORY_ERAS, findStoryChapter } from '../story/storyProgress';
import type { StoryChapterDef } from '../storyCampaign';
import type { AiProfile } from '../types';
import { getCareerFestival } from './careerCalendar';
import type { CareerOpponentDef } from './careerOpponents';
import { getStoryChapterEdition } from './careerStory';
import type { CareerEventDef, CareerSave } from './careerTypes';

// Story villains as special career tables: more life, their own cards, a booster of their era.

const PREFIX = 'career-story-';
const STYLE: Record<AiProfile, string> = { AGGRO: 'Aggro', CONTROL: 'Controle', RAMP: 'Ramp', COMBO: 'Combo' };

const BOSS_CHAPTERS: ReadonlyArray<StoryChapterDef> = STORY_ERAS.flatMap((era) => era.chapters).filter(
  (c) => c.opponents.length > 0 && getStoryChapterEdition(c.id)
);

export interface CareerStoryBoss {
  chapter: StoryChapterDef;
  event: CareerEventDef;
  setCode: string;
  /** Extra starting life over the player's. */
  extraLife: number;
  /** Open to everyone this week, even without the story. */
  visiting: boolean;
  beaten: boolean;
}

const bossTier = (chapter: StoryChapterDef): 2 | 3 | 4 | 5 => Math.max(2, Math.min(5, chapter.difficulty)) as 2 | 3 | 4 | 5;

function toBoss(save: CareerSave, chapter: StoryChapterDef, visiting: boolean): CareerStoryBoss {
  const tier = bossTier(chapter);
  return {
    chapter,
    setCode: getStoryChapterEdition(chapter.id)!,
    extraLife: tier + 1,
    visiting,
    beaten: (save.bossesBeaten ?? []).includes(chapter.id),
    event: {
      id: `${PREFIX}${chapter.id}`,
      type: 'STORY_BOSS',
      label: `Chefe da história: ${chapter.opponents[0].name}`,
      description: chapter.title,
      arenaFormat: '1V1',
      entryCost: 20 + tier * 10,
      rewardGold: 45 + tier * 25,
      difficulty: tier,
    },
  };
}

/** A different villain passes through the city each week, from the easier ones up in the first leagues. */
export function getCareerVisitingBoss(save: CareerSave): CareerStoryBoss {
  const reach = 3 + (save.league ?? 0);
  const fit = BOSS_CHAPTERS.filter((c) => bossTier(c) <= reach);
  const pool = fit.length > 0 ? fit : BOSS_CHAPTERS;
  let h = 2166136261;
  for (let i = 0; i < save.weekKey.length; i += 1) h = Math.imul(h ^ save.weekKey.charCodeAt(i), 16777619) >>> 0;
  return toBoss(save, pool[h % pool.length], true);
}

/** Everyone the player can challenge: the visitor, then villains already beaten in the story. */
export function getCareerStoryBosses(save: CareerSave, storyDone: ReadonlyArray<string>): CareerStoryBoss[] {
  const visitor = getCareerVisitingBoss(save);
  const known = BOSS_CHAPTERS.filter((c) => storyDone.includes(c.id) && c.id !== visitor.chapter.id).map((c) => toBoss(save, c, false));
  return [visitor, ...known.filter((b) => !b.beaten), ...known.filter((b) => b.beaten)];
}

export function getCareerStoryBoss(save: CareerSave, eventId: string): CareerStoryBoss | undefined {
  if (!eventId.startsWith(PREFIX)) return undefined;
  const chapter = findStoryChapter(eventId.slice(PREFIX.length))?.chapter;
  return chapter && chapter.opponents.length > 0 && getStoryChapterEdition(chapter.id) ? toBoss(save, chapter, false) : undefined;
}

export function getCareerBossOpponent(save: CareerSave, boss: CareerStoryBoss): CareerOpponentDef {
  const foe = boss.chapter.opponents[0];
  const colors = COLOR_KEYS.filter((color) => foe.deckCardIds.includes(BASIC_BY_COLOR[color]));
  const signature = [...new Set([foe.commanderCardId, ...foe.deckCardIds])].filter((id) => {
    const card = CARDS_BY_ID.get(id);
    return (
      card !== undefined &&
      card.type !== 'LAND' &&
      card.colors.some((c) => c !== 'C') &&
      card.colors.every((c) => c === 'C' || colors.includes(c)) &&
      isCardLegalInFormat(id, save.formatId)
    );
  });
  return {
    id: foe.id,
    name: foe.name,
    title: foe.title,
    style: STYLE[foe.aiProfile],
    difficulty: boss.event.difficulty,
    seed: 4242 + boss.chapter.chapterNumber * 131,
    colors,
    signature: signature.slice(0, 10),
    portrait: foe.scryfallPortraitName,
  };
}

/** First win over each villain: a booster of the edition that told the story. */
export function rewardCareerBoss(save: CareerSave, boss: CareerStoryBoss): CareerSave {
  if (boss.beaten) return save;
  const boosters = getCareerFestival(save.weekKey).id === 'BOSSES' ? 2 : 1;
  const credits = { ...(save.editionBoosterCredits ?? {}) };
  credits[boss.setCode] = (credits[boss.setCode] ?? 0) + boosters;
  return { ...save, editionBoosterCredits: credits, bossesBeaten: [...(save.bossesBeaten ?? []), boss.chapter.id] };
}
