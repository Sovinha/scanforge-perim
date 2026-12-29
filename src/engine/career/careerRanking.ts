import { addCareerDays, getCareerDate, getCareerNow } from './careerCalendar';
import { careerRandom } from './careerRng';
import { CAREER_SEASON_DAYS, CAREER_SEASON_NPCS, getCareerSeasonDeck, type CareerDeckPace, type CareerSeasonDeck } from './careerRoster';
import type { CareerEventDef, CareerSave, CareerSeason } from './careerTypes';

// The season table: the player and twenty NPCs, everyone against everyone once.
//
// The NPCs play their rounds on the date, with or without the player looking. Their results are not
// stored: the same career, season and pair always gives the same winner. The player's duels
// open on the date of the round and can be played until the last day; after that they count as defeats.

export const CAREER_PLAYER_ID = 'YOU';
/** 21 people: each round one of them rests. */
export const CAREER_SEASON_ROUNDS = CAREER_SEASON_NPCS.length + 1;
/** Duels each person plays in a season. */
export const CAREER_SEASON_DUELS = CAREER_SEASON_NPCS.length;
export const CAREER_WIN_POINTS = 3;
/** Whoever plays fewer duels than this skipped the season: no prize money at the end. */
export const CAREER_SEASON_MINIMUM = 10;
/** The first go up a league and the last go down. */
export const CAREER_PROMOTED = 4;
const SIZE = CAREER_SEASON_ROUNDS;
const IDS: ReadonlyArray<string> = [CAREER_PLAYER_ID, ...CAREER_SEASON_NPCS.map((n) => n.id)];

export const createCareerSeason = (index: number, startedOn: string): CareerSeason => ({ index, startedOn, results: {} });

/** The season of the save, or a first one for saves from before the table existed. */
export const getCareerSeason = (save: Pick<CareerSave, 'season' | 'today'>): CareerSeason =>
  save.season?.startedOn ? save.season : createCareerSeason(1, getCareerDate(getCareerNow(save)));

/** Day of the season a round is played, from 1. The last ones leave time to catch up. */
export const getCareerRoundDay = (round: number): number => 1 + Math.floor((round * 47) / (SIZE - 1));
export const getCareerRoundDate = (season: CareerSeason, round: number): string => addCareerDays(season.startedOn, getCareerRoundDay(round) - 1);
/** First day of the next season. */
export const getCareerSeasonEnd = (season: CareerSeason): string => addCareerDays(season.startedOn, CAREER_SEASON_DAYS);

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** Today inside the season, from 1. */
export const getCareerSeasonDay = (save: Pick<CareerSave, 'season' | 'today'>): number =>
  Math.max(1, daysBetween(getCareerSeason(save).startedOn, getCareerDate(getCareerNow(save))) + 1);

const seedOf = (rngSeed: number, index: number) => (rngSeed ^ Math.imul(index + 11, 0x5bd1e995)) >>> 0;

/** Seat of each person in the draw of the season. The round of a pair is the sum of both seats. */
function drawSeats(seed: number): Map<string, number> {
  const seats = IDS.map((_, i) => i);
  for (let i = seats.length - 1; i > 0; i -= 1) {
    const j = Math.floor(careerRandom(seed, i) * (i + 1));
    [seats[i], seats[j]] = [seats[j], seats[i]];
  }
  return new Map(IDS.map((id, i) => [id, seats[i]]));
}

const BEATS: Record<CareerDeckPace, CareerDeckPace> = { FAST: 'SLOW', SLOW: 'MIDDLE', MIDDLE: 'FAST' };

/** Chance of `a` beating `b`: skill, the form of each one this season and how the decks meet. */
export function getCareerDuelOdds(a: string, b: string, index: number, rngSeed: number): number {
  const strength = (id: string) => {
    const at = IDS.indexOf(id);
    return CAREER_SEASON_NPCS[at - 1].skill + (careerRandom(seedOf(rngSeed, index), 100 + at) - 0.5) * 2;
  };
  const [mine, theirs] = [getCareerSeasonDeck(a, index)!.pace, getCareerSeasonDeck(b, index)!.pace];
  const meet = BEATS[mine] === theirs ? 0.4 : BEATS[theirs] === mine ? -0.4 : 0;
  return 1 / (1 + Math.exp(-((strength(a) - strength(b)) * 0.38 + meet)));
}

export interface CareerSeasonResult {
  round: number;
  date: string;
  winner: string;
  loser: string;
}

export interface CareerRoundDuel {
  round: number;
  date: string;
  npcId: string;
  name: string;
  deck: CareerSeasonDeck;
  /** The date came: it can be played. */
  open: boolean;
  won?: boolean;
}

/** The twenty duels of the player, in the order they open. */
export function getCareerRoundDuels(save: CareerSave): CareerRoundDuel[] {
  const season = getCareerSeason(save);
  const seats = drawSeats(seedOf(save.rngSeed, season.index));
  const today = getCareerSeasonDay(save);
  return CAREER_SEASON_NPCS.map((npc) => {
    const round = (seats.get(CAREER_PLAYER_ID)! + seats.get(npc.id)!) % SIZE;
    return {
      round,
      date: getCareerRoundDate(season, round),
      npcId: npc.id,
      name: npc.name,
      deck: getCareerSeasonDeck(npc.id, season.index, save.formatId)!,
      open: getCareerRoundDay(round) <= today,
      won: season.results[npc.id],
    };
  }).sort((a, b) => a.round - b.round);
}

export interface CareerStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  place: number;
  points: number;
  wins: number;
  losses: number;
  /** Latest results first, up to five. */
  form: boolean[];
  /** Points of everyone this person beat: settles ties. */
  strength: number;
  deck?: CareerSeasonDeck;
}

export interface CareerSeasonView {
  index: number;
  day: number;
  daysLeft: number;
  /** Last day of the season. */
  lastDate: string;
  standings: CareerStanding[];
  place: number;
  wins: number;
  losses: number;
  /** Every duel already played, latest round first. */
  results: CareerSeasonResult[];
  duels: CareerRoundDuel[];
  /** Open duels of the player, oldest first. */
  waiting: CareerRoundDuel[];
  next?: CareerRoundDuel;
}

/** Saves are never changed in place, so each one needs its table worked out only once. */
const VIEWS = new WeakMap<CareerSave, { today: string; view: CareerSeasonView }>();

/** The table as it stands today. `closing`: whatever the player did not play counts as a defeat. */
export function getCareerSeasonView(save: CareerSave, closing = false): CareerSeasonView {
  if (closing) return buildSeasonView(save, true);
  const today = getCareerDate(getCareerNow(save));
  const known = VIEWS.get(save);
  if (known?.today === today) return known.view;
  const view = buildSeasonView(save, false);
  VIEWS.set(save, { today, view });
  return view;
}

function buildSeasonView(save: CareerSave, closing: boolean): CareerSeasonView {
  const season = getCareerSeason(save);
  const { index } = season;
  const seed = seedOf(save.rngSeed, index);
  const seats = drawSeats(seed);
  const today = closing ? CAREER_SEASON_DAYS : getCareerSeasonDay(save);
  const results: CareerSeasonResult[] = [];
  for (let i = 1; i < IDS.length; i += 1) {
    for (let j = i + 1; j < IDS.length; j += 1) {
      const [a, b] = [IDS[i], IDS[j]];
      const round = (seats.get(a)! + seats.get(b)!) % SIZE;
      if (getCareerRoundDay(round) > today) continue;
      const won = careerRandom(seed, 1000 + i * SIZE + j) < getCareerDuelOdds(a, b, index, save.rngSeed);
      results.push({ round, date: getCareerRoundDate(season, round), winner: won ? a : b, loser: won ? b : a });
    }
  }
  const duels = getCareerRoundDuels(save);
  for (const { npcId, round, date, won = closing ? false : undefined } of duels) {
    if (won !== undefined) results.push({ round, date, winner: won ? CAREER_PLAYER_ID : npcId, loser: won ? npcId : CAREER_PLAYER_ID });
  }
  results.sort((a, b) => b.round - a.round);

  const wins = new Map<string, number>(IDS.map((id) => [id, 0]));
  const losses = new Map(wins);
  for (const { winner, loser } of results) {
    wins.set(winner, wins.get(winner)! + 1);
    losses.set(loser, losses.get(loser)! + 1);
  }
  const strength = new Map<string, number>(IDS.map((id) => [id, 0]));
  for (const { winner, loser } of results) strength.set(winner, strength.get(winner)! + wins.get(loser)! * CAREER_WIN_POINTS);

  const standings = IDS.map((id, at): CareerStanding => ({
    id,
    name: at === 0 ? 'Você' : CAREER_SEASON_NPCS[at - 1].name,
    isPlayer: at === 0,
    place: 0,
    points: wins.get(id)! * CAREER_WIN_POINTS,
    wins: wins.get(id)!,
    losses: losses.get(id)!,
    form: results.filter((r) => r.winner === id || r.loser === id).slice(0, 5).map((r) => r.winner === id),
    strength: strength.get(id)!,
    deck: getCareerSeasonDeck(id, index, save.formatId),
  }))
    .sort((a, b) => b.points - a.points || a.losses - b.losses || b.strength - a.strength || IDS.indexOf(a.id) - IDS.indexOf(b.id))
    .map((row, i) => ({ ...row, place: i + 1 }));
  const me = standings.find((s) => s.isPlayer)!;
  return {
    index,
    day: Math.min(CAREER_SEASON_DAYS, today),
    daysLeft: Math.max(0, CAREER_SEASON_DAYS - today),
    lastDate: addCareerDays(getCareerSeasonEnd(season), -1),
    standings,
    place: me.place,
    wins: me.wins,
    losses: me.losses,
    results,
    duels,
    waiting: duels.filter((d) => d.open && d.won === undefined),
    next: duels.find((d) => !d.open),
  };
}

export const getCareerSeasonName = (id: string): string => (id === CAREER_PLAYER_ID ? 'Você' : (CAREER_SEASON_NPCS.find((n) => n.id === id)?.name ?? ''));

const PREFIX = 'career-round-';
export const getCareerRoundEventId = (save: CareerSave, npcId: string): string => `${PREFIX}${getCareerSeason(save).index}-${npcId}`;
/** The NPC of a season duel, from the id of its event. */
export const getCareerRoundNpc = (eventId: string): string | undefined => /^career-round-\d+-(.+)$/.exec(eventId)?.[1];

const DIFFICULTY = [1, 1, 2, 2, 3] as const;

/** A duel of the season that can be played now. */
export function getCareerRoundEvent(save: CareerSave, eventId: string): CareerEventDef | undefined {
  if (!eventId.startsWith(`${PREFIX}${getCareerSeason(save).index}-`)) return undefined;
  const duel = getCareerRoundDuels(save).find((d) => d.npcId === getCareerRoundNpc(eventId));
  if (!duel?.open || duel.won !== undefined) return undefined;
  const { skill } = CAREER_SEASON_NPCS.find((n) => n.id === duel.npcId)!;
  return {
    id: eventId,
    type: 'ROUND',
    label: `Rodada ${duel.round + 1}: ${duel.name}`,
    description: 'Vale 3 pontos na tabela da temporada. Sem taxa.',
    arenaFormat: '1V1',
    entryCost: 0,
    rewardGold: 25 + skill * 6,
    difficulty: DIFFICULTY[skill - 1],
  };
}

/** Final prizes by place. */
export function getCareerSeasonPrize(place: number): { gold: number; boosters: number } {
  if (place === 1) return { gold: 600, boosters: 6 };
  if (place === 2) return { gold: 400, boosters: 4 };
  if (place === 3) return { gold: 300, boosters: 3 };
  if (place <= 5) return { gold: 200, boosters: 2 };
  if (place <= 10) return { gold: 120, boosters: 1 };
  return { gold: place <= 15 ? 70 : 40, boosters: 0 };
}
