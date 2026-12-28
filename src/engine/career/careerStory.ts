import { STORY_ERAS } from '../story/storyProgress';
import { getCareerEdition } from './careerEditions';
import type { CareerSave } from './careerTypes';

/** The booster each story chapter is worth: the edition that told that part of the story. */
const CHAPTER_EDITION: Record<string, string> = {
  'ant-1': 'atq',
  'ant-2': 'atq',
  'ant-3': 'atq',
  'ant-4': 'bro',
  'ant-5': 'bro',
  'ant-6': 'bro',
  'wlt-ch1-rath-stronghold': 'tmp',
  'wlt-ch2-tolarian-academy': 'usg',
  'wlt-ch3-coalition-front': 'inv',
  'wlt-ch4-nine-titans': 'apc',
  'wlt-ch5-legacy-weapon': 'wth',
  'mnd-ch1-mirrodin-core': 'mrd',
  'mnd-ch2-kami-war': 'chk',
  'mnd-ch3-ravnica-guildpact': 'rav',
  'mnd-ch4-time-spiral': 'tsp',
  'mnd-ch5-great-mending': 'fut',
  'epx-ch1-alara-conflux': 'con',
  'epx-ch2-rise-of-eldrazi': 'roe',
  'epx-ch3-new-phyrexia': 'nph',
  'epx-ch4-helvault-battle': 'dka',
  'epx-ch5-avacyn-restored': 'avr',
  'gw-ch1-oath-of-gatewatch': 'ogw',
  'gw-ch2-eldritch-moon': 'emn',
  'gw-ch3-kaladesh-bridge': 'kld',
  'gw-ch4-hour-of-devastation': 'hou',
  'mom-ch1-realmbreaker-opens': 'one',
  'mom-ch2-siege-of-planes': 'mom',
  'mom-ch3-praetors-clash': 'one',
  'mom-ch4-archangel-return': 'mom',
  'mom-ch5-fall-of-norn': 'mom',
  'rf-ch1-duskmourn': 'dsk',
  'rf-ch2-tarkir-dragonstorm': 'tdm',
  'rf-ch3-edge-of-eternities': 'eoe',
  'rf-ch4-lorwyn-eclipsed': 'ecl',
  'rf-ch5-reality-fracture': 'fra',
  'ub-ch1-middle-earth': 'ltr',
  'ub-ch2-wasteland-rift': 'pip',
  'ub-ch3-final-eclipse': 'fin',
  'ub-ch4-convergence-4p': 'who',
};

/** Edition code of the booster this chapter is worth (War of the Spark covers its whole era). */
export function getStoryChapterEdition(chapterId: string): string | undefined {
  return CHAPTER_EDITION[chapterId] ?? (chapterId.startsWith('wots-') ? 'war' : undefined);
}

export const getStoryChapterEditionName = (chapterId: string): string | undefined => {
  const code = getStoryChapterEdition(chapterId);
  return code ? getCareerEdition(code)?.name : undefined;
};

/** Finished eras are worth one more booster, of the edition of their last chapter. */
const eraKey = (eraId: string) => `era:${eraId}`;

export interface StoryBoosterClaim {
  /** Chapter id, or `era:<id>` for a finished era. */
  key: string;
  setCode: string;
}

/** Story wins not exchanged yet in this career. The story's own progress is only read. */
export function getStoryBoosterClaims(save: CareerSave, done: ReadonlyArray<string>): StoryBoosterClaim[] {
  const used = new Set(save.storyClaimed ?? []);
  const claims: StoryBoosterClaim[] = [];
  for (const era of STORY_ERAS) {
    for (const chapter of era.chapters) {
      const setCode = getStoryChapterEdition(chapter.id);
      if (setCode && done.includes(chapter.id) && !used.has(chapter.id)) claims.push({ key: chapter.id, setCode });
    }
    const last = getStoryChapterEdition(era.chapters[era.chapters.length - 1]?.id ?? '');
    if (last && !used.has(eraKey(era.id)) && era.chapters.every((c) => done.includes(c.id))) {
      claims.push({ key: eraKey(era.id), setCode: last });
    }
  }
  return claims;
}

/** Exchanges every waiting story win for its booster; each one counts once per career. */
export function claimStoryBoosters(save: CareerSave, done: ReadonlyArray<string>): CareerSave {
  const claims = getStoryBoosterClaims(save, done);
  if (claims.length === 0) return save;
  const credits = { ...(save.editionBoosterCredits ?? {}) };
  for (const { setCode } of claims) credits[setCode] = (credits[setCode] ?? 0) + 1;
  return {
    ...save,
    editionBoosterCredits: credits,
    storyClaimed: [...(save.storyClaimed ?? []), ...claims.map((c) => c.key)],
  };
}
