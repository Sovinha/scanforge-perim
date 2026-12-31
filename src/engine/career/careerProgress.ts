import albumTotals from '@/data/albumTotals.json';
import { getCanonicalSetCode } from '../cardCanonical';
import { getDynamicCardRecord } from '../dynamicCards';
import type { DuelDifficulty } from '../arenaDuel';
import type { MtgFormatId } from '../formats';
import { SETS_INDEX } from '../fullCatalog';
import { isBasicLandId } from '../collection';
import { getCareerFestival, getCareerHardness } from './careerCalendar';
import { careerRandom } from './careerRng';
import type {
  CareerDaily,
  CareerDailyMission,
  CareerEventDef,
  CareerMissionKind,
  CareerSave,
  CareerStats,
  CareerWeeklyKind,
} from './careerTypes';

export interface CareerReward {
  gold?: number;
  boosters?: number;
}

/** Adds gold and "open any edition" credits. */
export function grantCareerReward(save: CareerSave, reward: CareerReward): CareerSave {
  return {
    ...save,
    gold: save.gold + (reward.gold ?? 0),
    freeBoosterCredits: (save.freeBoosterCredits ?? 0) + (reward.boosters ?? 0),
  };
}

// ---------------------------------------------------------------------------
// Leagues
// ---------------------------------------------------------------------------

export interface CareerLeague {
  index: number;
  name: string;
  color: string;
  /** Prize multiplier applied to every circuit event. */
  prizeMultiplier: number;
  difficultyBonus: number;
}

export const CAREER_LEAGUES: ReadonlyArray<CareerLeague> = [
  { index: 0, name: 'Bronze', color: '#cd8a5b', prizeMultiplier: 1, difficultyBonus: 0 },
  { index: 1, name: 'Prata', color: '#c3cddb', prizeMultiplier: 1.15, difficultyBonus: 0 },
  { index: 2, name: 'Ouro', color: '#f2cf84', prizeMultiplier: 1.3, difficultyBonus: 1 },
  { index: 3, name: 'Platina', color: '#7fe3d4', prizeMultiplier: 1.5, difficultyBonus: 1 },
  { index: 4, name: 'Diamante', color: '#8fc6ff', prizeMultiplier: 1.75, difficultyBonus: 2 },
  { index: 5, name: 'Mítica', color: '#ff9a5c', prizeMultiplier: 2, difficultyBonus: 2 },
];

export function getCareerLeague(save: CareerSave): CareerLeague {
  const index = Math.max(0, Math.min(CAREER_LEAGUES.length - 1, save.league ?? 0));
  return CAREER_LEAGUES[index];
}

/** What an event is really worth in the player's current league. */
export function getCareerEventTerms(
  save: CareerSave,
  event: CareerEventDef
): { entryCost: number; rewardGold: number; difficulty: DuelDifficulty } {
  const league = getCareerLeague(save);
  // The tower and the tournaments have their own staircase of difficulty.
  const bonus = event.type === 'SHOP_TABLE' || event.type === 'RIFT' || event.type === 'TOUR' ? 0 : league.difficultyBonus;
  const hardness = getCareerHardness(save);
  const festival = getCareerFestival(save.weekKey).id;
  const party =
    (festival === 'CIRCUIT' && event.type === 'DUEL_1V1') ||
    (festival === 'TEAMS' && (event.type === 'DUEL_2V2' || event.type === 'DUEL_FFA4'))
      ? 1.3
      : 1;
  return {
    // Higher leagues play for more, and ask for more at the door.
    entryCost: Math.round(event.entryCost * league.prizeMultiplier),
    rewardGold: Math.round(event.rewardGold * league.prizeMultiplier * hardness.prize * party),
    difficulty: Math.max(1, Math.min(6, event.difficulty + bonus + hardness.shift)) as DuelDifficulty,
  };
}

// ---------------------------------------------------------------------------
// Level and reward track
// ---------------------------------------------------------------------------

const xpToNext = (level: number) => 120 + (level - 1) * 35;

export interface CareerLevelInfo {
  level: number;
  xpInLevel: number;
  xpNeeded: number;
  pct: number;
}

export function getCareerLevel(xp: number): CareerLevelInfo {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level += 1;
  }
  const xpNeeded = xpToNext(level);
  return { level, xpInLevel: rest, xpNeeded, pct: Math.round((rest / xpNeeded) * 100) };
}

export function getCareerLevelReward(level: number): CareerReward {
  if (level <= 1) return {};
  if (level % 10 === 0) return { gold: 100, boosters: 2 };
  if (level % 5 === 0) return { gold: 30, boosters: 1 };
  if (level % 3 === 0) return { boosters: 1 };
  return { gold: Math.min(70, 20 + level * 4) };
}

export function getUnclaimedCareerLevels(save: CareerSave): number[] {
  const { level } = getCareerLevel(save.xp ?? 0);
  const from = Math.max(1, save.claimedLevel ?? 1);
  return Array.from({ length: Math.max(0, level - from) }, (_, i) => from + 1 + i);
}

/** Claims every pending level reward, in order. */
export function claimCareerLevels(save: CareerSave): CareerSave {
  const levels = getUnclaimedCareerLevels(save);
  if (levels.length === 0) return save;
  const paid = levels.reduce(
    (acc, level) => grantCareerReward(acc, getCareerLevelReward(level)),
    save
  );
  return { ...paid, claimedLevel: levels[levels.length - 1] };
}

/** Losing still teaches: every finished duel moves the level bar. */
export function getCareerMatchXp(
  won: boolean,
  difficulty: number,
  streak: number,
  turns: number
): number {
  if (turns <= 0) return 0; // forfeit
  return won ? 90 + difficulty * 15 + Math.min(5, streak) * 6 : 35 + difficulty * 5;
}

// ---------------------------------------------------------------------------
// Lifetime stats
// ---------------------------------------------------------------------------

export const EMPTY_CAREER_STATS: CareerStats = {
  boostersOpened: 0,
  mythicsPulled: 0,
  bossesBeaten: 0,
  championships: 0,
  fastWins: 0,
  stakesWon: 0,
  multiWins: 0,
  missionsDone: 0,
};

export function bumpCareerStats(
  save: CareerSave,
  delta: Partial<Record<keyof CareerStats, number>>
): CareerSave {
  const stats = { ...EMPTY_CAREER_STATS, ...save.stats };
  for (const key of Object.keys(delta) as Array<keyof CareerStats>) {
    stats[key] += delta[key] ?? 0;
  }
  return { ...save, stats };
}

// ---------------------------------------------------------------------------
// Daily missions
// ---------------------------------------------------------------------------

export const FAST_WIN_TURNS = 8;
export const MISSION_XP = 40;

type MissionTemplate = Omit<CareerDailyMission, 'progress' | 'claimed'>;

/** One of each tier is drawn per day. */
const MISSION_TIERS: ReadonlyArray<ReadonlyArray<MissionTemplate>> = [
  [
    { kind: 'PLAY', label: 'Jogue 2 duelos', target: 2, reward: 15 },
    { kind: 'WIN', label: 'Vença 1 duelo', target: 1, reward: 15 },
    { kind: 'OPEN_BOOSTER', label: 'Abra 1 booster', target: 1, reward: 15 },
  ],
  [
    { kind: 'WIN', label: 'Vença 2 duelos', target: 2, reward: 30 },
    { kind: 'WIN_PAID', label: 'Vença um evento com taxa', target: 1, reward: 25 },
    { kind: 'PLAY', label: 'Jogue 3 duelos', target: 3, reward: 25 },
  ],
  [
    { kind: 'WIN_FAST', label: `Vença em até ${FAST_WIN_TURNS} turnos`, target: 1, reward: 40 },
    { kind: 'WIN_MULTI', label: 'Vença uma mesa 2v2 ou de 4 jogadores', target: 1, reward: 45 },
    { kind: 'WIN', label: 'Vença 3 duelos', target: 3, reward: 45 },
  ],
];

function hashKey(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function createCareerDaily(rngSeed: number, dayKey: string): CareerDaily {
  const seed = (rngSeed ^ hashKey(dayKey)) >>> 0;
  const kinds = new Set<CareerMissionKind>();
  const missions = MISSION_TIERS.map((tier, i) => {
    const fresh = tier.filter((m) => !kinds.has(m.kind));
    const pool = fresh.length > 0 ? fresh : tier;
    const pick = pool[Math.floor(careerRandom(seed, i) * pool.length) % pool.length];
    kinds.add(pick.kind);
    return { ...pick, progress: 0, claimed: false };
  });
  return { dayKey, missions, bonusClaimed: false };
}

export function refreshCareerDaily(save: CareerSave, dayKey: string): CareerSave {
  return save.daily?.dayKey === dayKey
    ? save
    : { ...save, daily: createCareerDaily(save.rngSeed, dayKey) };
}

/** Moves the missions of the day, the goals of the week and those of the calendar event at once. */
export function progressCareerMissions(
  save: CareerSave,
  delta: Partial<Record<CareerWeeklyKind, number>>
): CareerSave {
  const step = <T extends { kind: CareerWeeklyKind; target: number; progress: number }>(goal: T): T => ({
    ...goal,
    progress: Math.min(goal.target, goal.progress + (delta[goal.kind] ?? 0)),
  });
  return {
    ...save,
    daily: save.daily && { ...save.daily, missions: save.daily.missions.map(step) },
    weekly: save.weekly && { ...save.weekly, goals: save.weekly.goals.map(step) },
    occasion: save.occasion && { ...save.occasion, goals: save.occasion.goals.map(step) },
  };
}

export function claimCareerMission(save: CareerSave, index: number): CareerSave {
  const mission = save.daily?.missions[index];
  if (!save.daily || !mission || mission.claimed || mission.progress < mission.target) {
    return save;
  }
  const next = bumpCareerStats(grantCareerReward(save, { gold: mission.reward }), {
    missionsDone: 1,
  });
  return {
    ...next,
    xp: (save.xp ?? 0) + MISSION_XP,
    daily: {
      ...save.daily,
      missions: save.daily.missions.map((m, i) => (i === index ? { ...m, claimed: true } : m)),
    },
  };
}

/** Clearing all three missions of the day is worth a booster. */
export function claimCareerDailyBonus(save: CareerSave): CareerSave {
  if (!save.daily || save.daily.bonusClaimed || !save.daily.missions.every((m) => m.claimed)) {
    return save;
  }
  return {
    ...grantCareerReward(save, { boosters: 1 }),
    daily: { ...save.daily, bonusClaimed: true },
  };
}

// ---------------------------------------------------------------------------
// Edition album
// ---------------------------------------------------------------------------

export const ALBUM_MILESTONES: ReadonlyArray<{ cards: number; reward: CareerReward }> = [
  { cards: 10, reward: { gold: 15 } },
  { cards: 40, reward: { boosters: 1 } },
  { cards: 80, reward: { gold: 40 } },
  { cards: 150, reward: { boosters: 1 } },
  { cards: 220, reward: { gold: 100, boosters: 2 } },
];

/** Prize for the last card an edition can give in the player's format. */
const getAlbumFullReward = (total: number): CareerReward => ({ gold: total, boosters: 3 });

/** Different cards of an edition the player can really pull: played by the engine and legal in the format. */
export function getAlbumTotal(code: string, formatId: MtgFormatId): number {
  const count = (albumTotals as Record<string, Partial<Record<MtgFormatId | 'ANY', number>>>)[code.toLowerCase()];
  const legal = count?.[formatId] ?? 0;
  // An edition with too few legal cards opens with everything it has, like one from outside Standard.
  return legal >= 15 ? legal : (count?.ANY ?? SETS_INDEX.find((s) => s.code === code.toLowerCase())?.cardCount ?? 0);
}

/** Steps of an edition's page: the fixed ones that fit in it and the last card. */
export function getAlbumMilestones(code: string, formatId: MtgFormatId): Array<{ id: string; cards: number; reward: CareerReward; full?: boolean }> {
  const total = getAlbumTotal(code, formatId);
  return [
    ...ALBUM_MILESTONES.filter((m) => m.cards < total).map((m) => ({ ...m, id: `${code}:${m.cards}` })),
    ...(total > 0 ? [{ id: `${code}:full`, cards: total, reward: getAlbumFullReward(total), full: true }] : []),
  ];
}

/** Distinct cards per edition: what boosters of that set gave, plus the starter cards. */
export function getCareerAlbum(save: CareerSave): Map<string, string[]> {
  const album = new Map<string, Set<string>>();
  const filed = new Set<string>();
  const add = (code: string, cardId: string) => {
    const page = album.get(code) ?? new Set<string>();
    page.add(cardId);
    album.set(code, page);
    filed.add(cardId);
  };
  for (const [code, ids] of Object.entries(save.album ?? {})) {
    for (const id of ids) add(code, id);
  }
  for (const [cardId, qty] of Object.entries(save.collection)) {
    if (qty <= 0 || filed.has(cardId) || isBasicLandId(cardId)) continue;
    const code = getCanonicalSetCode(cardId) ?? getDynamicCardRecord(cardId)?.setCode;
    if (code) add(code.toLowerCase(), cardId);
  }
  return new Map([...album].map(([code, ids]) => [code, [...ids]]));
}

export function getUnclaimedAlbumMilestones(
  save: CareerSave,
  code: string,
  owned: number
): ReturnType<typeof getAlbumMilestones> {
  const claimed = new Set(save.claimedAlbum ?? []);
  return getAlbumMilestones(code, save.formatId).filter((m) => owned >= m.cards && !claimed.has(m.id));
}

export function claimCareerAlbum(save: CareerSave, code: string): CareerSave {
  const owned = getCareerAlbum(save).get(code)?.length ?? 0;
  const ready = getUnclaimedAlbumMilestones(save, code, owned);
  if (ready.length === 0) return save;
  const paid = ready.reduce((acc, m) => grantCareerReward(acc, m.reward), save);
  return {
    ...paid,
    claimedAlbum: [...(save.claimedAlbum ?? []), ...ready.map((m) => m.id)],
  };
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

export interface CareerAchievement {
  id: string;
  title: string;
  description: string;
  target: number;
  reward: CareerReward;
  progress: (save: CareerSave) => number;
}

const stat = (key: keyof CareerStats) => (save: CareerSave) => save.stats?.[key] ?? 0;

export const CAREER_ACHIEVEMENTS: ReadonlyArray<CareerAchievement> = [
  { id: 'win-1', title: 'Primeiro sangue', description: 'Vença seu primeiro duelo do circuito.', target: 1, reward: { gold: 50 }, progress: (s) => s.wins },
  { id: 'win-10', title: 'Nome conhecido', description: 'Vença 10 duelos.', target: 10, reward: { boosters: 1 }, progress: (s) => s.wins },
  { id: 'win-50', title: 'Veterano do circuito', description: 'Vença 50 duelos.', target: 50, reward: { gold: 150, boosters: 2 }, progress: (s) => s.wins },
  { id: 'streak-3', title: 'Em chamas', description: 'Vença 3 duelos seguidos.', target: 3, reward: { gold: 60 }, progress: (s) => s.bestStreak },
  { id: 'streak-7', title: 'Imparável', description: 'Vença 7 duelos seguidos.', target: 7, reward: { boosters: 2 }, progress: (s) => s.bestStreak },
  { id: 'boss-1', title: 'Contas a acertar', description: 'Vença o Desafio do Rival.', target: 1, reward: { boosters: 1 }, progress: stat('bossesBeaten') },
  { id: 'boss-5', title: 'Pesadelo dos rivais', description: 'Vença 5 Desafios do Rival.', target: 5, reward: { gold: 150, boosters: 1 }, progress: stat('bossesBeaten') },
  { id: 'champion-1', title: 'Campeão', description: 'Termine uma temporada em 1º lugar.', target: 1, reward: { gold: 100, boosters: 1 }, progress: stat('championships') },
  { id: 'league-2', title: 'Padrão Ouro', description: 'Suba até a Liga Ouro.', target: 2, reward: { boosters: 2 }, progress: (s) => s.league ?? 0 },
  { id: 'league-5', title: 'Lenda de Perim', description: 'Chegue à Liga Mítica.', target: 5, reward: { gold: 400, boosters: 4 }, progress: (s) => s.league ?? 0 },
  { id: 'fast-5', title: 'Relâmpago', description: `Vença 5 duelos em até ${FAST_WIN_TURNS} turnos.`, target: 5, reward: { gold: 80 }, progress: stat('fastWins') },
  { id: 'multi-5', title: 'Dono da mesa', description: 'Vença 5 mesas 2v2 ou de 4 jogadores.', target: 5, reward: { boosters: 1 }, progress: stat('multiWins') },
  { id: 'stake-3', title: 'Sangue frio', description: 'Ganhe 3 apostas.', target: 3, reward: { gold: 80 }, progress: stat('stakesWon') },
  { id: 'booster-10', title: 'Cheiro de carta nova', description: 'Abra 10 boosters.', target: 10, reward: { gold: 60 }, progress: stat('boostersOpened') },
  { id: 'booster-50', title: 'Colecionador', description: 'Abra 50 boosters.', target: 50, reward: { boosters: 2 }, progress: stat('boostersOpened') },
  { id: 'mythic-3', title: 'Toque mítico', description: 'Abra 3 cartas míticas.', target: 3, reward: { boosters: 1 }, progress: stat('mythicsPulled') },
  { id: 'nemesis-5', title: 'Rivalidade', description: 'Vença o seu rival 5 vezes.', target: 5, reward: { gold: 120, boosters: 1 }, progress: (s) => s.nemesis?.wins ?? 0 },
  { id: 'story-3', title: 'Página virada', description: 'Derrote 3 chefes da história na carreira.', target: 3, reward: { gold: 100 }, progress: (s) => s.bossesBeaten?.length ?? 0 },
  { id: 'story-10', title: 'Lenda das eras', description: 'Derrote 10 chefes da história na carreira.', target: 10, reward: { boosters: 3 }, progress: (s) => s.bossesBeaten?.length ?? 0 },
  { id: 'friend-1', title: 'Gente de confiança', description: 'Chegue a 2 corações com alguém da cidade.', target: 40, reward: { gold: 40 }, progress: (s) => Math.max(0, ...Object.values(s.bonds ?? {}).map((b) => b.points)) },
  { id: 'friend-5', title: 'A cidade inteira', description: 'Some 15 corações com os moradores.', target: 15, reward: { gold: 100, boosters: 2 }, progress: (s) => Object.values(s.bonds ?? {}).reduce((n, b) => n + Math.floor(b.points / 20), 0) },
  { id: 'tower-10', title: 'Primeiro bloco', description: 'Vença o andar 10 da Torre.', target: 10, reward: { gold: 100 }, progress: (s) => s.tower?.best ?? 0 },
  { id: 'tower-30', title: 'Acima das nuvens', description: 'Vença o andar 30 da Torre.', target: 30, reward: { gold: 200, boosters: 2 }, progress: (s) => s.tower?.best ?? 0 },
  { id: 'tower-50', title: 'Topo do mundo', description: 'Vença os 50 andares da Torre.', target: 50, reward: { gold: 500, boosters: 5 }, progress: (s) => s.tower?.best ?? 0 },
  { id: 'tour-1', title: 'Orgulho do bairro', description: 'Ganhe o Torneio do Bairro.', target: 1, reward: { gold: 100, boosters: 1 }, progress: (s) => s.tour?.titles[0] ?? 0 },
  { id: 'tour-national', title: 'Entre os melhores do país', description: 'Classifique-se para o Campeonato Nacional.', target: 3, reward: { gold: 300, boosters: 3 }, progress: (s) => s.tour?.best ?? 0 },
  { id: 'tour-world', title: 'Campeão mundial', description: 'Ganhe o Campeonato Mundial.', target: 1, reward: { gold: 1000, boosters: 10 }, progress: (s) => s.tour?.titles[4] ?? 0 },
  { id: 'cards-150', title: 'Biblioteca', description: 'Tenha 150 cartas diferentes.', target: 150, reward: { gold: 80 }, progress: (s) => Object.keys(s.collection).length },
  { id: 'missions-15', title: 'Rotina de campeão', description: 'Conclua 15 missões diárias.', target: 15, reward: { boosters: 1 }, progress: stat('missionsDone') },
];

export function isAchievementReady(save: CareerSave, a: CareerAchievement): boolean {
  return !(save.claimedAchievements ?? []).includes(a.id) && a.progress(save) >= a.target;
}

export function claimCareerAchievement(save: CareerSave, id: string): CareerSave {
  const achievement = CAREER_ACHIEVEMENTS.find((a) => a.id === id);
  if (!achievement || !isAchievementReady(save, achievement)) return save;
  return {
    ...grantCareerReward(save, achievement.reward),
    claimedAchievements: [...(save.claimedAchievements ?? []), id],
  };
}
