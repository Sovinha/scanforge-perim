import { getDynamicCardRecord, isBuiltInCard } from '../dynamicCards';
import { getCareerDate } from './careerCalendar';
import { expandCareerDeck, resolveCareerMatch } from './careerLogic';
import { getCareerLeague } from './careerProgress';
import { bookCareerGold } from './careerSeason';
import type { CareerMatchResolveResult, CareerPvp, CareerSave } from './careerTypes';

// Duels between two careers, played at the online table. Nothing is charged to sit down.

/** Duels per real day that pay and count for the season. */
export const CAREER_PVP_DAILY = 3;
export const CAREER_PVP_GOLD = 110;
/** For whoever loses after really playing. */
export const CAREER_PVP_LOSS_GOLD = 25;
const PLAYED_TURNS = 4;
/** A win over a stronger deck pays 2% more per point, up to half more. */
const UPSET_PER_POINT = 0.02;
const UPSET_MAX = 0.5;

const EMPTY: CareerPvp = { day: '', used: 0, wins: 0, losses: 0, settled: [] };

/** Record and what is left to earn today. `now` is the real clock, not the calendar of the career. */
export function getCareerPvp(save: CareerSave, now: Date = new Date()): { left: number; booster: boolean; wins: number; losses: number } {
  const { day, used, boosterDay, wins, losses } = save.pvp ?? EMPTY;
  const today = getCareerDate(now);
  // A clock set back does not give the prizes again.
  return { left: day >= today ? Math.max(0, CAREER_PVP_DAILY - used) : CAREER_PVP_DAILY, booster: !boosterDay || boosterDay < today, wins, losses };
}

export function getCareerPvpGold(save: CareerSave, myPower = 0, theirPower = 0): number {
  const upset = Math.min(UPSET_MAX, Math.max(0, theirPower - myPower) * UPSET_PER_POINT);
  return Math.round(CAREER_PVP_GOLD * getCareerLeague(save).prizeMultiplier * (1 + upset));
}

/** What the server needs to check the career deck by itself. */
export function getCareerPvpEntry(save: CareerSave): Record<string, unknown> {
  const { main } = expandCareerDeck(save.deck);
  const commanderCardId = save.deck.commanderCardId;
  const imported = [...new Set(commanderCardId ? [...main, commanderCardId] : main)].filter((id) => id.startsWith('sf_') && !isBuiltInCard(id));
  return {
    career: true,
    formatId: save.formatId,
    deckCardIds: main,
    commanderCardId,
    tokenArts: save.deck.tokenArts,
    cardNames: Object.fromEntries(imported.map((id) => [id, getDynamicCardRecord(id)?.exactName])),
  };
}

export interface CareerPvpResult {
  matchId: string;
  won: boolean;
  turns: number;
  rivalName: string;
  myPower: number;
  theirPower: number;
}

export interface CareerPvpOutcome {
  save: CareerSave;
  /** False: the prizes of the day were over, so only the record moved. */
  paid: boolean;
  /** Paid duels left today. */
  left: number;
  booster: boolean;
  match?: CareerMatchResolveResult;
}

/** Brings a finished match to the career, once. Null when it was already settled. */
export function settleCareerPvp(save: CareerSave, result: CareerPvpResult, now: Date = new Date()): CareerPvpOutcome | null {
  const old = save.pvp ?? EMPTY;
  if (old.settled.includes(result.matchId)) return null;
  const { won, rivalName } = result;
  const { left, booster: boosterWaits } = getCareerPvp(save, now);
  const paid = left > 0;
  const booster = paid && won && boosterWaits;
  const today = getCareerDate(now);
  const day = old.day > today ? old.day : today;
  const pvp: CareerPvp = {
    day,
    used: (old.day === day ? old.used : 0) + (paid ? 1 : 0),
    boosterDay: booster ? day : old.boosterDay,
    wins: old.wins + (won ? 1 : 0),
    losses: old.losses + (won ? 0 : 1),
    settled: [result.matchId, ...old.settled].slice(0, 30),
  };
  if (!paid) return { save: { ...save, pvp }, paid, left: 0, booster };

  // Winning because the other side left still counts as a duel played.
  const turns = won ? Math.max(1, result.turns) : result.turns;
  const match = resolveCareerMatch(
    {
      ...save,
      pendingMatch: {
        eventId: `pvp-${result.matchId}`,
        type: 'PVP',
        label: `Contra ${rivalName}`,
        arenaFormat: '1V1',
        mtgFormat: save.formatId,
        difficulty: 3,
        entryCost: 0,
        rewardGold: getCareerPvpGold(save, result.myPower, result.theirPower),
        deckCardIds: [],
        sideboardIds: [],
        startedAt: now.toISOString(),
      },
    },
    { won, turns }
  );
  const lossGold = !won && turns >= PLAYED_TURNS ? CAREER_PVP_LOSS_GOLD : 0;
  const next = bookCareerGold({ ...match.save, gold: match.save.gold + lossGold }, 'DUELS', lossGold);
  const settled: CareerSave = {
    ...next,
    pvp,
    freeBoosterCredits: (next.freeBoosterCredits ?? 0) + (booster ? 1 : 0),
    // A duel waiting against the computer goes on waiting.
    pendingMatch: save.pendingMatch,
  };
  return {
    save: settled,
    paid,
    left: left - 1,
    booster,
    match: { ...match, goldGained: match.goldGained + lossGold, save: settled },
  };
}
