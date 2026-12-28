import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { extractCardId } from '../duelTypes';
import {
  isCardLegalInFormat,
  isLegalCommanderCard,
  MTG_FORMATS,
  MTG_FORMATS_BY_ID,
  type MtgFormatId,
} from '../formats';
import type { CardDef, DeckEntry, ManaColor } from '../types';
import {
  BASE_CAREER_EVENTS,
  generateCareerEvents,
  getCareerWeekKey,
  rollPostMatchEvent,
  rollPreMatchEvent,
} from './careerEvents';
import { careerRandom } from './careerRng';
import { pickCareerOpponent } from './careerOpponents';
import {
  bumpCareerStats,
  CAREER_LEAGUES,
  createCareerDaily,
  EMPTY_CAREER_STATS,
  FAST_WIN_TURNS,
  getCareerEventTerms,
  getCareerLeague,
  getCareerMatchXp,
  progressCareerMissions,
  refreshCareerDaily,
} from './careerProgress';
import { getCareerCardPool } from './careerPool';
import {
  advanceCareerCup,
  bookCareerGold,
  buildCareerRecap,
  CAREER_CUP_STAGES,
  ensureCareerClub,
  getCareerChallenge,
  getCareerCupEvent,
  isCareerChallengeMet,
  isCareerGoalMet,
} from './careerSeason';
import { getCardPower, getDeckShape, getDeckTargetSize, splitBasicLands } from '../deckRating';
import { bodyValue, fillDeckPlan, fitToPower, planSize, scalePlan, type DeckPlan } from './careerDeckPlan';
import { createCareerSeed } from './careerRng';
import type {
  CareerBasicDeckId,
  CareerDeckState,
  CareerEventDef,
  CareerEventStartResult,
  CareerMatchResolveResult,
  CareerMatchResult,
  CareerSave,
  CareerSetupParams,
  CareerTrophy,
} from './careerTypes';

export const CAREER_SCHEMA_VERSION = 1;
export const CAREER_STORAGE_KEY = 'scanforge-career-v1';
/** Extra share of each prize while the fan base is at 50 or more. */
export const CAREER_FANS_BONUS = 0.15;
export const CAREER_STARTING_GOLD = 200;
/** Duels per season. */
export const CAREER_SEASON_ROUNDS = 12;
/** Anti-softlock rescue: first win of each UTC day pays an extra bonus. */
export const CAREER_DAILY_WIN_BONUS = 20;

/** UTC day key (YYYY-MM-DD) used to gate the daily first-win bonus. */
export function getCareerDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

type ColorKey = Exclude<ManaColor, 'C'>;

const PREFERRED_COLORS: Record<CareerBasicDeckId, ColorKey[]> = {
  AGGRO: ['R', 'G'],
  MIDRANGE: ['G', 'W'],
  CONTROL: ['U', 'B'],
};

function cardColors(card: CardDef): ColorKey[] {
  return card.colors.filter((c): c is ColorKey => c !== 'C');
}

function fitsColorIdentity(card: CardDef, allowed: ColorKey[]): boolean {
  return cardColors(card).every((c) => allowed.includes(c));
}

function pickStarterColors(
  pool: CardDef[],
  archetype: CareerBasicDeckId
): ColorKey[] {
  const counts = new Map<ColorKey, number>();
  for (const card of pool) {
    if (card.type === 'LAND') continue;
    for (const col of cardColors(card)) {
      counts.set(col, (counts.get(col) ?? 0) + 1);
    }
  }
  const preferred = PREFERRED_COLORS[archetype];
  if (preferred.every((col) => (counts.get(col) ?? 0) >= 4)) {
    return preferred;
  }
  const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([col]) => col);
  const chosen = ranked.slice(0, 2);
  return chosen.length > 0 ? chosen : ['W'];
}

/** Fast creatures and burn; solid bodies on every turn; answers backed by a few finishers. */
const STARTER_PLANS: Record<CareerBasicDeckId, DeckPlan> = {
  AGGRO: { creatures: [7, 9, 8, 5, 3], answers: 6, support: 0 },
  MIDRANGE: { creatures: [4, 7, 8, 5, 5], answers: 6, support: 2 },
  CONTROL: { creatures: [4, 6, 7, 5, 3], answers: 9, support: 2 },
};
/** Card strength the starter aims for: a step above the weakest rivals, with room to grow. */
const STARTER_POWER = 60;

function starterBonus(card: CardDef, archetype: CareerBasicDeckId): number {
  const has = (re: RegExp) => card.keywords.some((k) => re.test(k));
  if (archetype === 'AGGRO' && /TAP_ADD/.test(card.rulesId)) return -14;
  if (archetype === 'AGGRO') return has(/HASTE|PROWESS|TRAMPLE|FIRST_STRIKE/i) ? 6 : /DEAL|DAMAGE/.test(card.rulesId) ? 5 : 0;
  if (archetype === 'CONTROL') return /COUNTER_TARGET|DRAW|DESTROY/.test(card.rulesId) ? 5 : has(/FLYING|DEATHTOUCH/i) ? 4 : 0;
  // Without this the deck would be white with a splash of green.
  const green = card.colors.includes('G') ? 6 : 0;
  return green + (/TAP_ADD_G|LIFE/.test(card.rulesId) || has(/FLYING|VIGILANCE|REACH|LIFELINK/i) ? 5 : 0);
}

interface StarterDeckResult {
  deck: CareerDeckState;
  collection: Record<string, number>;
}

/**
 * Builds a balanced, format-legal starter deck (Aggro / Midrange / Control)
 * without reserved staples (RELIC/MYTHIC) and backfills missing slots with
 * basic lands. The starter cards become the player's initial career collection.
 */
export function buildCareerStarterDeck(
  formatId: MtgFormatId,
  archetype: CareerBasicDeckId
): StarterDeckResult {
  const format = MTG_FORMATS_BY_ID.get(formatId) ?? MTG_FORMATS[0];
  const pool = getCareerCardPool(formatId);
  const preferred = PREFERRED_COLORS[archetype];

  let commander: CardDef | undefined;
  let colors: ColorKey[];

  if (format.hasCommanderZone) {
    const legalCommanders = ALL_CARDS.filter(
      (c) => isLegalCommanderCard(c.id) && isCardLegalInFormat(c.id, formatId)
    );
    commander =
      legalCommanders.find((c) =>
        cardColors(c).some((col) => preferred.includes(col))
      ) ?? legalCommanders[0];
    const cmdColors = commander ? cardColors(commander) : [];
    colors = cmdColors.length > 0 ? cmdColors : pickStarterColors(pool, archetype);
  } else {
    colors = pickStarterColors(pool, archetype);
  }

  const targetSize = format.hasCommanderZone ? 99 : 60;
  const spellTarget = format.hasCommanderZone ? 63 : planSize(STARTER_PLANS[archetype]);

  let candidates = pool.filter(
    (card) =>
      card.type !== 'LAND' &&
      card.id !== commander?.id &&
      fitsColorIdentity(card, colors)
  );
  const balanced = candidates.filter(
    (card) => card.tierCap !== 'RELIC' && card.tierCap !== 'MYTHIC'
  );
  if (balanced.length >= 12) candidates = balanced;

  // One rare to build around: a creature the first rivals cannot match.
  const star = format.hasCommanderZone
    ? undefined
    : candidates
        .filter((c) => c.type === 'CREATURE' && c.tierCap === 'RARE' && c.cmc >= 2 && c.cmc <= 4 && cardColors(c).length === 1)
        .sort((a, b) => getCardPower(b) - getCardPower(a) || a.id.localeCompare(b.id))[0];
  const spellCounts = fillDeckPlan({
    pool: candidates,
    plan: scalePlan(STARTER_PLANS[archetype], spellTarget),
    spells: spellTarget,
    maxCopies: Math.max(1, format.maxCopies),
    score: (card) => (card === star ? 50 : fitToPower(card, STARTER_POWER) + bodyValue(card) + starterBonus(card, archetype)),
  });
  const spells: DeckEntry[] = [...spellCounts].map(([cardId, qty]) => ({ cardId, qty }));
  const landCount = targetSize - spells.reduce((sum, e) => sum + e.qty, 0);
  // Lands follow the mana costs instead of an even split.
  const entries: DeckEntry[] = [
    ...spells,
    ...splitBasicLands(getDeckShape(spells).pips, landCount, colors[0] ?? 'W'),
  ];

  const collection: Record<string, number> = {};
  for (const [cardId, qty] of spellCounts.entries()) {
    collection[cardId] = qty;
  }

  return {
    deck: {
      entries,
      sideboard: [],
      commanderCardId: commander?.id,
    },
    collection,
  };
}

function expandCareerDeck(deck: CareerDeckState): {
  main: string[];
  sideboard: string[];
} {
  const main: string[] = [];
  for (const entry of deck.entries) {
    const cardId = extractCardId(entry.cardId);
    if (!CARDS_BY_ID.has(cardId)) continue;
    for (let i = 0; i < entry.qty; i += 1) main.push(cardId);
  }
  const sideboard: string[] = [];
  for (const entry of deck.sideboard ?? []) {
    const cardId = entry.cardId ? extractCardId(entry.cardId) : '';
    if (!cardId || !CARDS_BY_ID.has(cardId)) continue;
    for (let i = 0; i < entry.qty && sideboard.length < 15; i += 1) {
      sideboard.push(cardId);
    }
  }
  return { main, sideboard };
}

/** Opens the season sheet right away, so its starting numbers are the real ones. */
const withCareerClub = (save: CareerSave): CareerSave => {
  const club = ensureCareerClub(save);
  return club === save.club ? save : { ...save, club };
};

export function createCareerSave(params: CareerSetupParams): CareerSave {
  const now = params.now ?? new Date();
  const seed =
    params.seed ?? createCareerSeed((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
  const weekKey = getCareerWeekKey(now);
  const { events, rngCursor } = generateCareerEvents(weekKey, seed, 0);
  const { deck, collection } = buildCareerStarterDeck(
    params.formatId,
    params.basicDeckId
  );

  return withCareerClub({
    schemaVersion: CAREER_SCHEMA_VERSION,
    createdAt: now.toISOString(),
    formatId: params.formatId,
    arenaFormat: '1V1',
    basicDeckId: params.basicDeckId,
    gold: CAREER_STARTING_GOLD,
    collection,
    deck,
    streak: 0,
    bestStreak: 0,
    played: 0,
    wins: 0,
    losses: 0,
    recycledGold: 0,
    trophies: [],
    history: [],
    weekKey,
    rngSeed: seed,
    rngCursor,
    events,
    pendingMatch: null,
    marketRotation: 0,
    lastDailyBonusDate: undefined,
    freeBoosterCredits: 0,
    bonusNextWinGold: 0,
    fans: 20,
    editionBoosterCredits: {},
    season: newSeason(1),
    contract: {
      weekKey,
      kind: 'WINS_3',
      label: 'Vença 3 duelos esta semana',
      target: 3,
      progress: 0,
      reward: 90,
      completed: false,
    },
    league: 0,
    xp: 0,
    claimedLevel: 1,
    daily: createCareerDaily(seed, getCareerDayKey(now)),
    stats: { ...EMPTY_CAREER_STATS },
    claimedAchievements: [],
    album: {},
    claimedAlbum: [],
    mythicPity: 0,
    recaps: [],
  });
}

/**
 * Regenerates the weekly event board (with fresh RNG prizes) when the ISO week
 * rolled over. Returns the same object when still inside the same week.
 */
export function refreshCareerWeek(
  save: CareerSave,
  now: Date = new Date()
): CareerSave {
  const currentWeek = getCareerWeekKey(now);
  const today = withCareerClub(refreshCareerDaily(save, getCareerDayKey(now)));
  if (save.weekKey === currentWeek && save.events.length >= BASE_CAREER_EVENTS.length) {
    return today;
  }
  const { events, rngCursor } = generateCareerEvents(
    currentWeek,
    save.rngSeed,
    save.rngCursor
  );
  const next: CareerSave = { ...today, weekKey: currentWeek, events, rngCursor };
  return { ...next, contract: ensureContract(next) };
}

export function getCareerEventById(
  save: CareerSave,
  eventId: string
): CareerEventDef | undefined {
  const cup = getCareerCupEvent(save);
  return cup?.id === eventId ? cup : save.events.find((event) => event.id === eventId);
}

/** Lifetime wins needed before the season rival accepts a duel. */
export const CAREER_BOSS_UNLOCK_WINS = 3;

/** Why the event cannot be entered right now (gold aside), or null when it is open. */
export function getCareerEventLock(save: CareerSave, event: CareerEventDef): string | null {
  if (event.type !== 'RIVAL_BOSS') return null;
  if (save.wins < CAREER_BOSS_UNLOCK_WINS) {
    return `O rival só aceita desafio de quem já venceu ${CAREER_BOSS_UNLOCK_WINS} duelos.`;
  }
  return save.bossClearedWeek === save.weekKey
    ? 'O rival já foi vencido nesta semana. Ele volta na próxima.'
    : null;
}

/** Who is waiting at the table. Changes after every duel, so it can be shown beforehand. */
export function getCareerEventOpponent(
  save: CareerSave,
  event: CareerEventDef
): NonNullable<NonNullable<CareerSave['pendingMatch']>['opponent']> {
  const { difficulty } = getCareerEventTerms(save, event);
  // A cup rival is drawn once and waits for the player.
  const draw = event.type === 'CUP' ? 'cup' : save.played;
  const base = pickCareerOpponent(`${event.id}:${draw}:${save.rngSeed}`, difficulty);
  if (event.type !== 'RIVAL_BOSS') {
    const { id, name, title, style, seed } = base;
    return { id, name, title, style, difficulty: base.difficulty, seed };
  }
  const { rivals } = ensureSeason(save);
  const leader = rivals.reduce((best, r, i) => (r.points > rivals[best].points ? i : best), 0);
  return {
    id: `career-rival-${leader}`,
    name: rivals[leader].name,
    title: `Rival da temporada · ${base.style}`,
    style: base.style,
    difficulty: Math.min(5, difficulty),
    seed: base.seed + leader,
  };
}

/**
 * Pays the event entry fee and stores the pending match contract to be consumed
 * by `/duel` (`careerMode=1`). Nothing is awarded until the real match finishes.
 */
export function startCareerEvent(
  save: CareerSave,
  eventId: string,
  now: Date = new Date()
): CareerEventStartResult {
  const refreshed = refreshCareerWeek(save, now);
  const event = getCareerEventById(refreshed, eventId);
  if (!event) {
    return { ok: false, error: 'Evento não encontrado no circuito.' };
  }
  if (refreshed.pendingMatch) {
    return {
      ok: false,
      error: 'Existe uma partida pendente. Conclua-a antes de entrar em outro evento.',
    };
  }
  const terms = getCareerEventTerms(refreshed, event);
  if (refreshed.gold < terms.entryCost) {
    return {
      ok: false,
      error: `Gold insuficiente (${terms.entryCost}G de taxa).`,
    };
  }

  const locked = getCareerEventLock(refreshed, event);
  if (locked) return { ok: false, error: locked };

  const { main, sideboard } = expandCareerDeck(refreshed.deck);
  if (main.length === 0) {
    return { ok: false, error: 'Seu deck de carreira está vazio.' };
  }
  const minimum = getDeckTargetSize(refreshed.formatId);
  if (main.length < minimum) {
    return {
      ok: false,
      error: `Seu deck tem ${main.length} cartas e precisa de ${minimum}. Complete na aba Deck.`,
    };
  }

  const pendingMatch: NonNullable<CareerSave['pendingMatch']> = {
    eventId: event.id,
    label: event.label,
    arenaFormat: event.arenaFormat,
    mtgFormat: refreshed.formatId,
    difficulty: terms.difficulty,
    entryCost: terms.entryCost,
    rewardGold: terms.rewardGold,
    deckCardIds: main,
    sideboardIds: sideboard,
    startedAt: now.toISOString(),
    opponent: getCareerEventOpponent(refreshed, event),
    challenge: getCareerChallenge(refreshed, event, terms.rewardGold),
  };

  // Random pre-match event (deterministic per seed/cursor).
  const preRoll = rollPreMatchEvent(refreshed.rngSeed, refreshed.rngCursor);
  let giftGold = 0;
  if (preRoll.event.kind === 'GOLD_GIFT' && preRoll.event.goldDelta) {
    giftGold = preRoll.event.goldDelta;
  }
  pendingMatch.preEvent = {
    id: preRoll.event.id,
    kind: preRoll.event.kind,
    label: preRoll.event.label,
    description: preRoll.event.description,
    goldDelta: giftGold || undefined,
    stakeAmount: preRoll.event.stakeAmount,
  };

  const nextSave: CareerSave = {
    ...refreshed,
    gold: refreshed.gold - terms.entryCost,
    // Gift events become a bonus on the NEXT win (economy: only winning pays).
    bonusNextWinGold: (refreshed.bonusNextWinGold ?? 0) + giftGold,
    pendingMatch,
    rngCursor: preRoll.rngCursor,
  };

  return { ok: true, save: bookCareerGold(nextSave, 'FEES', -terms.entryCost), pendingMatch };
}

const RIVAL_NAMES = [
  'Kaelen, o Fúria',
  'Sofia Daguerre',
  'Urza, o Colecionador',
  'Nissa de Perim',
];

type CareerSeason = Required<NonNullable<CareerSave['season']>>;

function newSeason(index: number): CareerSeason {
  return {
    index,
    round: 0,
    points: 0,
    rivals: RIVAL_NAMES.map((name) => ({ name, points: 0 })),
    rivalWins: 0,
  };
}

/** Fills in the fields older saves do not have. */
function ensureSeason(save: CareerSave): CareerSeason {
  if (!save.season) return newSeason(1);
  const round = save.season.round ?? Math.min(save.played, CAREER_SEASON_ROUNDS - 1);
  return {
    ...save.season,
    // Names come from the roster, so older saves get its spelling fixes.
    rivals: save.season.rivals.map((r, i) => ({ ...r, name: RIVAL_NAMES[i] ?? r.name })),
    round,
    points: save.season.points ?? Math.min(save.wins, round) * 3,
  };
}

export interface CareerStanding {
  name: string;
  points: number;
  isPlayer: boolean;
}

export interface CareerSeasonView {
  index: number;
  round: number;
  standings: CareerStanding[];
  /** 1-based position of the player. */
  place: number;
}

function rankSeason(season: CareerSeason): CareerSeasonView {
  // The player wins ties.
  const standings = [
    { name: 'Você', points: season.points, isPlayer: true },
    ...season.rivals.map((r) => ({ name: r.name, points: r.points, isPlayer: false })),
  ].sort((a, b) => b.points - a.points);
  return {
    index: season.index,
    round: season.round,
    standings,
    place: standings.findIndex((s) => s.isPlayer) + 1,
  };
}

export function getCareerSeasonView(save: CareerSave): CareerSeasonView {
  return rankSeason(ensureSeason(save));
}

/** Final position prizes (1st to 5th). Top two go up a league, last place goes down. */
export const CAREER_SEASON_PRIZES: ReadonlyArray<{ gold: number; boosters: number }> = [
  { gold: 180, boosters: 2 },
  { gold: 110, boosters: 1 },
  { gold: 70, boosters: 0 },
  { gold: 40, boosters: 0 },
  { gold: 20, boosters: 0 },
];

const CONTRACT_POOL: ReadonlyArray<{
  kind: NonNullable<CareerSave['contract']>['kind'];
  label: string;
  target: number;
  reward: number;
}> = [
  { kind: 'WINS_3', label: 'Vença 3 duelos esta semana', target: 3, reward: 90 },
  { kind: 'PLAY_5', label: 'Jogue 5 partidas esta semana', target: 5, reward: 60 },
  { kind: 'FFA_WIN', label: 'Vença uma Mesa do Caos', target: 1, reward: 110 },
];

function ensureContract(save: CareerSave): NonNullable<CareerSave['contract']> {
  const existing = save.contract;
  if (existing && existing.weekKey === save.weekKey) return existing;
  const pick = CONTRACT_POOL[Math.floor(careerRandom(save.rngSeed, save.rngCursor + 7) * CONTRACT_POOL.length) % CONTRACT_POOL.length];
  return { weekKey: save.weekKey, kind: pick.kind, label: pick.label, target: pick.target, progress: 0, reward: pick.reward, completed: false };
}

/**
 * Settles the pre-match stake choice: accepting charges the stake up front and
 * marks the pending match to pay double on victory.
 */
export function resolvePreMatchStake(
  save: CareerSave,
  accept: boolean,
  now: Date = new Date()
): CareerSave {
  const pending = save.pendingMatch;
  if (!pending || pending.stakeSettled) return save;
  const pre = pending.preEvent;
  if (!pre || pre.kind !== 'STAKE_CHOICE' || !pre.stakeAmount) return save;
  if (accept && save.gold < pre.stakeAmount) return save;
  const nextPending: CareerSave['pendingMatch'] = {
    ...pending,
    stakeSettled: true,
    ...(accept ? { stake: pre.stakeAmount } : {}),
  };
  const settled: CareerSave = {
    ...save,
    gold: accept ? save.gold - pre.stakeAmount : save.gold,
    pendingMatch: nextPending,
  };
  return accept ? bookCareerGold(settled, 'FEES', -pre.stakeAmount) : settled;
}
const INBOX_CAP = 30;

function pushCareerEmail(
  save: CareerSave,
  email: { from: string; subject: string; body: string; rewardGold?: number; rewardBoosters?: number },
  now: Date,
): CareerSave {
  const inbox = save.inbox ?? [];
  // A full inbox keeps the same length, so its size alone would repeat ids.
  let serial = inbox.length;
  while (inbox.some((m) => m.id === `mail-${now.getTime()}-${save.played}-${serial}`)) serial += 1;
  const entry = {
    id: `mail-${now.getTime()}-${save.played}-${serial}`,
    from: email.from,
    subject: email.subject,
    body: email.body,
    at: now.toISOString(),
    rewardGold: email.rewardGold,
    rewardBoosters: email.rewardBoosters,
  };
  // Old mail makes room for new mail, but a prize is never thrown away.
  const kept = [entry, ...inbox].filter(
    (mail, i) => i < INBOX_CAP || isCareerEmailClaimable(mail)
  );
  return { ...save, inbox: kept };
}

type CareerEmail = NonNullable<CareerSave['inbox']>[number];

export function isCareerEmailClaimable(mail: CareerEmail): boolean {
  return (
    !mail.claimed &&
    Boolean(mail.rewardGold || mail.rewardBooster || mail.rewardBoosters)
  );
}

/** Opening the inbox marks plain messages as read; prizes wait for the claim. */
export function markCareerInboxRead(save: CareerSave): CareerSave {
  return {
    ...save,
    inbox: (save.inbox ?? []).map((m) => (isCareerEmailClaimable(m) ? m : { ...m, read: true })),
  };
}

/** Marks an email read and claims its reward (gold/booster credit). */
export function claimCareerEmailReward(save: CareerSave, emailId: string): CareerSave {
  const inbox = save.inbox ?? [];
  const mail = inbox.find((m) => m.id === emailId);
  if (!mail || mail.claimed) return save;
  const nextInbox = inbox.map((m) =>
    m.id === emailId ? { ...m, read: true, claimed: true } : m,
  );
  return {
    ...save,
    inbox: nextInbox,
    gold: save.gold + (mail.rewardGold ?? 0),
    freeBoosterCredits:
      (save.freeBoosterCredits ?? 0) +
      (mail.rewardBoosters ?? (mail.rewardBooster ? 1 : 0)),
  };
}

/**
 * Resolves a real duel result. Winning pays the event prize (+ random post-match
 * event); losing pays no Gold and resets the streak, but still earns XP. The
 * entry fee is never refunded. Contract and season prizes arrive by e-mail.
 */
export function resolveCareerMatch(
  input: CareerSave,
  result: CareerMatchResult,
  now: Date = new Date()
): CareerMatchResolveResult {
  const pending = input.pendingMatch;
  if (!pending) {
    return { save: input, won: result.won, goldGained: 0, goldSpent: 0, dailyBonus: 0 };
  }
  const todayKey = getCareerDayKey(now);
  const save = withCareerClub(refreshCareerDaily(input, todayKey));
  const club = ensureCareerClub(save);
  const eventType = getCareerEventById(save, pending.eventId)?.type;
  const isCup = eventType === 'CUP';
  const won = result.won;
  const isBoss = eventType === 'RIVAL_BOSS';
  const isMulti = pending.arenaFormat !== '1V1';
  const isFast = won && result.turns > 0 && result.turns <= FAST_WIN_TURNS;
  const postRoll = rollPostMatchEvent(save.rngSeed, save.rngCursor, won);
  const nextStreak = won ? save.streak + 1 : 0;

  // Gold
  const dailyBonus =
    won && save.lastDailyBonusDate !== todayKey ? CAREER_DAILY_WIN_BONUS : 0;
  const stakePayout = won && pending.stake ? pending.stake * 2 : 0;
  const fansBefore = save.fans ?? 20;
  const fans = Math.max(
    0,
    Math.min(100, fansBefore + (won ? (nextStreak >= 3 ? 3 : 2) + (isBoss ? 3 : 0) : -1))
  );
  const sponsorBonus = won && fans >= 50 ? Math.floor(pending.rewardGold * CAREER_FANS_BONUS) : 0;
  const challengeMet = isCareerChallengeMet(pending.challenge, result);
  const challengeGold = challengeMet ? (pending.challenge?.gold ?? 0) : 0;
  const goldGained = won
    ? pending.rewardGold +
      postRoll.event.goldDelta +
      dailyBonus +
      stakePayout +
      (save.bonusNextWinGold ?? 0) +
      sponsorBonus +
      challengeGold
    : 0;
  const sponsorPerWin = won ? (club.sponsor?.perWin ?? 0) : 0;

  // Weekly contract: pays once, then waits for the next week.
  const contract = ensureContract(save);
  const contractStep =
    contract.kind === 'PLAY_5'
      ? 1
      : won && (contract.kind === 'WINS_3' || pending.arenaFormat === 'FFA4')
        ? 1
        : 0;
  const contractProgress = contract.completed
    ? contract.progress
    : Math.min(contract.target, contract.progress + contractStep);
  const contractCompleted = !contract.completed && contractProgress >= contract.target;

  // Season: every duel is one round, and the rivals play theirs at the same time.
  const league = getCareerLeague(save);
  const season = ensureSeason(save);
  const played: CareerSeason = {
    ...season,
    round: season.round + 1,
    points: season.points + (won ? (isBoss ? 5 : 3) : 0),
    rivalWins: season.rivalWins + (won && isBoss ? 1 : 0),
    rivals: season.rivals.map((r, i) => ({
      name: r.name,
      points:
        r.points +
        (careerRandom(save.rngSeed, save.rngCursor + 31 + i * 17) <
        0.38 + i * 0.05 + league.index * 0.03
          ? 3
          : 0),
    })),
  };
  const seasonEnded = played.round >= CAREER_SEASON_ROUNDS;
  const { place } = rankSeason(played);
  const leagueAfter = !seasonEnded
    ? league.index
    : place <= 2
      ? Math.min(CAREER_LEAGUES.length - 1, league.index + 1)
      : place === played.rivals.length + 1
        ? Math.max(0, league.index - 1)
        : league.index;
  const seasonPrize = CAREER_SEASON_PRIZES[place - 1] ?? CAREER_SEASON_PRIZES[4];

  let trophy: CareerTrophy | undefined;
  if (seasonEnded && place === 1) {
    trophy = {
      id: `season-${season.index}-${now.getTime()}`,
      eventId: 'SEASON',
      label: `Campeão da Temporada ${season.index} · Liga ${league.name}`,
      earnedAt: now.toISOString(),
    };
  } else if (won && eventType !== 'SHOP_TABLE') {
    trophy = {
      id: `trophy-${pending.eventId}-${now.getTime()}-${save.wins + 1}`,
      eventId: pending.eventId,
      label: pending.label,
      earnedAt: now.toISOString(),
    };
  }

  const xpBefore = save.xp ?? 0;
  const xpGained = getCareerMatchXp(won, pending.difficulty, nextStreak, result.turns);

  let next: CareerSave = {
    ...save,
    gold: save.gold + goldGained + sponsorPerWin,
    streak: nextStreak,
    bestStreak: Math.max(save.bestStreak, nextStreak),
    played: save.played + 1,
    wins: save.wins + (won ? 1 : 0),
    losses: save.losses + (won ? 0 : 1),
    trophies: trophy ? [...save.trophies, trophy] : save.trophies,
    history: [
      {
        id: `match-${pending.startedAt}-${save.played + 1}`,
        eventId: pending.eventId,
        label: pending.label,
        arenaFormat: pending.arenaFormat,
        won,
        goldGained,
        goldSpent: pending.entryCost,
        dailyBonus,
        turns: result.turns,
        finishedAt: now.toISOString(),
        postMatchEvent: {
          label: postRoll.event.label,
          impact: postRoll.event.impact,
          goldDelta: postRoll.event.goldDelta,
        },
      },
      ...save.history,
    ].slice(0, 100),
    rngCursor: postRoll.rngCursor,
    pendingMatch: null,
    freeBoosterCredits:
      (save.freeBoosterCredits ?? 0) +
      (won && postRoll.event.grantBooster ? 1 : 0) +
      (won && isBoss ? 1 : 0),
    bonusNextWinGold: won ? 0 : (save.bonusNextWinGold ?? 0),
    bossClearedWeek: won && isBoss ? save.weekKey : save.bossClearedWeek,
    fans,
    xp: xpBefore + xpGained,
    league: leagueAfter,
    season: played,
    contract: {
      ...contract,
      progress: contractProgress,
      completed: contract.completed || contractCompleted,
    },
    lastDailyBonusDate: dailyBonus > 0 ? todayKey : save.lastDailyBonusDate,
  };

  const counters = {
    wins: club.counters.wins + (won ? 1 : 0),
    losses: club.counters.losses + (won ? 0 : 1),
    cupWins: club.counters.cupWins + (won && isCup ? 1 : 0),
    paidWins: club.counters.paidWins + (won && pending.entryCost > 0 ? 1 : 0),
    multiWins: club.counters.multiWins + (won && isMulti ? 1 : 0),
    challenges: club.counters.challenges + (challengeMet ? 1 : 0),
  };
  const cup = isCup ? advanceCareerCup(club.cup, won) : club.cup;
  const cupStage = isCup && won ? CAREER_CUP_STAGES[club.cup.stage] : undefined;
  next = { ...next, club: { ...club, counters, cup } };
  if (cupStage?.boosters) {
    next = { ...next, freeBoosterCredits: (next.freeBoosterCredits ?? 0) + cupStage.boosters };
  }
  next = bookCareerGold(next, 'DUELS', goldGained);
  next = bookCareerGold(next, 'SPONSOR', sponsorPerWin);

  // Board goals pay as soon as they are met; the table goal waits for the last duel.
  const goalsMet = club.goals.filter((g) => !g.done && isCareerGoalMet(next, g, place, seasonEnded));
  if (goalsMet.length > 0) {
    next = {
      ...next,
      club: {
        ...ensureCareerClub(next),
        goals: club.goals.map((g) => (goalsMet.includes(g) ? { ...g, done: true } : g)),
      },
    };
  }

  // A forfeit does not count as playing.
  if (result.turns > 0) {
    next = progressCareerMissions(next, {
      PLAY: 1,
      WIN: won ? 1 : 0,
      WIN_PAID: won && pending.entryCost > 0 ? 1 : 0,
      WIN_FAST: isFast ? 1 : 0,
      WIN_MULTI: won && isMulti ? 1 : 0,
    });
  }
  next = bumpCareerStats(next, {
    bossesBeaten: won && isBoss ? 1 : 0,
    championships: seasonEnded && place === 1 ? 1 : 0,
    fastWins: isFast ? 1 : 0,
    stakesWon: stakePayout > 0 ? 1 : 0,
    multiWins: won && isMulti ? 1 : 0,
  });

  for (const goal of goalsMet) {
    next = pushCareerEmail(
      next,
      {
        from: 'Liga de Perim · Diretoria',
        subject: 'Meta da temporada cumprida',
        body: `${goal.label}: feito. A diretoria liberou o combinado.`,
        rewardGold: goal.gold,
        rewardBoosters: goal.boosters,
      },
      now
    );
  }
  if (fansBefore < 50 && fans >= 50) {
    next = pushCareerEmail(
      next,
      {
        from: 'Patrocínio Arena Prime',
        subject: 'Queremos você no nosso time',
        body: 'Sua torcida passou de 50. Enquanto ela ficar aí, cada vitória paga 15% a mais. Um agrado para começar:',
        rewardGold: 50,
      },
      now
    );
  }
  if (contractCompleted) {
    next = pushCareerEmail(
      next,
      {
        from: 'Liga de Perim · Contratos',
        subject: 'Contrato da semana cumprido',
        body: `${contract.label}: feito. O próximo contrato chega na semana que vem.`,
        rewardGold: contract.reward,
      },
      now
    );
  }
  if (seasonEnded) {
    const move =
      leagueAfter > league.index
        ? ` Você subiu para a Liga ${CAREER_LEAGUES[leagueAfter].name}.`
        : leagueAfter < league.index
          ? ` Você caiu para a Liga ${CAREER_LEAGUES[leagueAfter].name}.`
          : '';
    next = pushCareerEmail(
      next,
      {
        from: 'Liga de Perim · Diretoria',
        subject: `Temporada ${season.index} encerrada: ${place}º lugar`,
        body: `Sua premiação está liberada.${move}`,
        rewardGold: seasonPrize.gold,
        rewardBoosters: seasonPrize.boosters,
      },
      now
    );
    if (club.sponsor?.podium && place <= 2) {
      next = pushCareerEmail(
        next,
        {
          from: club.sponsor.name,
          subject: 'Aposta paga',
          body: `Você terminou em ${place}º, como combinamos. Aqui está a sua parte.`,
          rewardGold: club.sponsor.podium,
        },
        now
      );
    }
    next = {
      ...next,
      recaps: [buildCareerRecap(next, place, league.index, leagueAfter), ...(next.recaps ?? [])].slice(0, 20),
      season: newSeason(season.index + 1),
    };
    next = withCareerClub(next);
  }

  return {
    save: next,
    won,
    goldGained,
    goldSpent: pending.entryCost,
    dailyBonus,
    trophy,
    postMatchEvent: postRoll.event,
    xpGained,
    xpBefore,
    contractCompleted,
    challenge: pending.challenge,
    challengeGold,
    goalsCompleted: goalsMet.map((g) => g.label),
    cup: isCup ? cup : undefined,
    seasonResult: seasonEnded
      ? {
          index: season.index,
          place,
          leagueBefore: league.index,
          leagueAfter,
          ...seasonPrize,
        }
      : undefined,
  };
}
