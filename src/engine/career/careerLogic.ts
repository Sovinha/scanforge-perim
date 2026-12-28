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
  generateCareerEvents,
  getCareerWeekKey,
  rollPostMatchEvent,
} from './careerEvents';
import { openCareerBooster } from './careerBoosters';
import { careerRandom } from './careerRng';
import { pickCareerOpponent } from './careerOpponents';
import {
  rollPreMatchEvent,
} from './careerEvents';
import { getCareerCardPool } from './careerPool';
import { createCareerSeed } from './careerRng';
import type {
  CareerBasicDeckId,
  CareerBoosterOutcome,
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
export const CAREER_STARTING_GOLD = 300;
export const CAREER_BOOSTER_COST = 60;
/** Anti-softlock rescue: first win of each UTC day pays an extra bonus. */
export const CAREER_DAILY_WIN_BONUS = 20;

/** UTC day key (YYYY-MM-DD) used to gate the daily first-win bonus. */
export function getCareerDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

type ColorKey = Exclude<ManaColor, 'C'>;

const BASIC_LAND_BY_COLOR: Record<ColorKey, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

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

function archetypeScore(card: CardDef, archetype: CareerBasicDeckId): number {
  const creaturePenalty = card.type === 'CREATURE' ? 0 : 1;
  if (archetype === 'AGGRO') {
    return (
      card.cmc * 10 +
      creaturePenalty * 12 +
      (card.tierCap === 'RARE' ? 30 : 0)
    );
  }
  if (archetype === 'CONTROL') {
    const spellBonus =
      card.type === 'INSTANT' || card.type === 'SORCERY' ? -8 : 0;
    return -card.cmc * 10 + spellBonus + creaturePenalty * 18;
  }
  return Math.abs(card.cmc - 3) * 10 + creaturePenalty * 6;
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
  const landTarget = format.hasCommanderZone ? 36 : 24;
  const spellTarget = targetSize - landTarget;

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

  const ordered = [...candidates].sort(
    (a, b) =>
      archetypeScore(a, archetype) - archetypeScore(b, archetype) ||
      a.cmc - b.cmc ||
      a.id.localeCompare(b.id)
  );

  const spellCounts = new Map<string, number>();
  const nonLandIds: string[] = [];
  const maxCopies = Math.max(1, format.maxCopies);
  let guard = 0;

  while (nonLandIds.length < spellTarget && guard < 25) {
    let progressed = false;
    for (const card of ordered) {
      if (nonLandIds.length >= spellTarget) break;
      const current = spellCounts.get(card.id) ?? 0;
      if (current >= maxCopies) continue;
      spellCounts.set(card.id, current + 1);
      nonLandIds.push(card.id);
      progressed = true;
    }
    if (!progressed) break;
    guard += 1;
  }

  const landCount = targetSize - nonLandIds.length;
  const entriesMap = new Map<string, number>();
  for (const id of nonLandIds) {
    entriesMap.set(id, (entriesMap.get(id) ?? 0) + 1);
  }
  const landColors: ColorKey[] = colors.length > 0 ? colors : ['W'];
  for (let i = 0; i < landCount; i += 1) {
    const landId = BASIC_LAND_BY_COLOR[landColors[i % landColors.length]];
    entriesMap.set(landId, (entriesMap.get(landId) ?? 0) + 1);
  }

  const entries: DeckEntry[] = [...entriesMap.entries()].map(
    ([cardId, qty]) => ({ cardId, qty })
  );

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

  return {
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
    season: {
      index: 1,
      rivals: RIVAL_NAMES.map((name) => ({ name, points: 0 })),
      rivalWins: 0,
    },
    contract: {
      weekKey,
      kind: 'WINS_3',
      label: 'Venca 3 duelos esta semana',
      target: 3,
      progress: 0,
      reward: 120,
      completed: false,
    },
  };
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
  if (save.weekKey === currentWeek && save.events.length > 0) return save;
  const { events, rngCursor } = generateCareerEvents(
    currentWeek,
    save.rngSeed,
    save.rngCursor
  );
  return { ...save, weekKey: currentWeek, events, rngCursor };
}

export function getCareerEventById(
  save: CareerSave,
  eventId: string
): CareerEventDef | undefined {
  return save.events.find((event) => event.id === eventId);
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
  if (refreshed.gold < event.entryCost) {
    return {
      ok: false,
      error: `Gold insuficiente (${event.entryCost}G de taxa).`,
    };
  }

  const { main, sideboard } = expandCareerDeck(refreshed.deck);
  if (main.length === 0) {
    return { ok: false, error: 'Seu deck de carreira está vazio.' };
  }

  const pendingMatch: NonNullable<CareerSave['pendingMatch']> = {
    eventId: event.id,
    label: event.label,
    arenaFormat: event.arenaFormat,
    mtgFormat: refreshed.formatId,
    difficulty: event.difficulty,
    entryCost: event.entryCost,
    rewardGold: event.rewardGold,
    deckCardIds: main,
    sideboardIds: sideboard,
    startedAt: now.toISOString(),
    opponent: (() => {
      const opp = pickCareerOpponent(event.id + ':' + save.weekKey, event.difficulty);
      return {
        id: opp.id,
        name: opp.name,
        title: opp.title,
        style: opp.style,
        difficulty: opp.difficulty,
        seed: opp.seed,
      };
    })(),
  };

  // Random pre-match event (deterministic per seed/cursor).
  const preRoll = rollPreMatchEvent(save.rngSeed, save.rngCursor);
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
  };

  const nextSave: CareerSave = {
    ...refreshed,
    gold: refreshed.gold - event.entryCost,
    // Gift events become a bonus on the NEXT win (economy: only winning pays).
    bonusNextWinGold: (refreshed.bonusNextWinGold ?? 0) + giftGold,
    pendingMatch,
    rngCursor: preRoll.rngCursor,
  };

  return { ok: true, save: nextSave, pendingMatch };
}

/**
 * Resolves a real duel result. Winning pays the event prize (+ random post-match
 * event); losing pays NOTHING and resets the streak. Entry fee is never refunded.
 */
/**
 * Settles the pre-match stake choice: accepting charges the stake up front and
 * marks the pending match to pay double on victory.
 */
const SEASON_ROUNDS = 24;
const RIVAL_NAMES = [
  'Kaelen, o Furia',
  'Sofia Daguerre',
  'Urza, o Colecionador',
  'Nissa de Perim',
];

function ensureSeason(save: CareerSave): NonNullable<CareerSave['season']> {
  return (
    save.season ?? { index: 1, rivals: RIVAL_NAMES.map((name) => ({ name, points: 0 })), rivalWins: 0 }
  );
}

const CONTRACT_POOL: ReadonlyArray<{
  kind: NonNullable<CareerSave['contract']>['kind'];
  label: string;
  target: number;
  reward: number;
}> = [
  { kind: 'WINS_3', label: 'Venca 3 duelos esta semana', target: 3, reward: 120 },
  { kind: 'PLAY_5', label: 'Jogue 5 partidas esta semana', target: 5, reward: 80 },
  { kind: 'FFA_WIN', label: 'Venca um Caos FFA4', target: 1, reward: 150 },
];

function ensureContract(save: CareerSave): NonNullable<CareerSave['contract']> {
  const existing = save.contract;
  if (existing && existing.weekKey === save.weekKey) return existing;
  const pick = CONTRACT_POOL[Math.floor(careerRandom(save.rngSeed, save.rngCursor + 7) * CONTRACT_POOL.length) % CONTRACT_POOL.length];
  return { weekKey: save.weekKey, kind: pick.kind, label: pick.label, target: pick.target, progress: 0, reward: pick.reward, completed: false };
}
export function resolvePreMatchStake(
  save: CareerSave,
  accept: boolean,
  now: Date = new Date()
): CareerSave {
  const pending = save.pendingMatch;
  if (!pending || pending.stakeSettled) return save;
  const pre = pending.preEvent;
  if (!pre || pre.kind !== 'STAKE_CHOICE' || !pre.stakeAmount) return save;
  const nextPending: CareerSave['pendingMatch'] = {
    ...pending,
    stakeSettled: true,
    ...(accept ? { stake: pre.stakeAmount } : {}),
  };
  return {
    ...save,
    gold: accept ? save.gold - pre.stakeAmount : save.gold,
    pendingMatch: nextPending,
  };
}
const INBOX_CAP = 30;

function pushCareerEmail(
  save: CareerSave,
  email: { from: string; subject: string; body: string; rewardGold?: number; rewardBooster?: boolean },
  now: Date,
): CareerSave {
  const inbox = save.inbox ?? [];
  const entry = {
    id: `mail-${now.getTime()}-${inbox.length}`,
    from: email.from,
    subject: email.subject,
    body: email.body,
    at: now.toISOString(),
  };
  return { ...save, inbox: [entry, ...inbox].slice(0, INBOX_CAP) };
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
      (save.freeBoosterCredits ?? 0) + (mail.rewardBooster ? 1 : 0),
  };
}
export function resolveCareerMatch(
  save: CareerSave,
  result: CareerMatchResult,
  now: Date = new Date()
): CareerMatchResolveResult {
  const pending = save.pendingMatch;
  if (!pending) {
    return { save, won: result.won, goldGained: 0, goldSpent: 0, dailyBonus: 0 };
  }

  const matchedEvent = getCareerEventById(save, pending.eventId);
  const won = result.won;
  const postRoll = rollPostMatchEvent(save.rngSeed, save.rngCursor, won);
  const todayKey = getCareerDayKey(now);
  const dailyBonus =
    won && save.lastDailyBonusDate !== todayKey ? CAREER_DAILY_WIN_BONUS : 0;
  const stakePayout = won && pending.stake ? pending.stake * 2 : 0;
  // Season / contract / fan-reputation progression (Lote 2-4).
  const season = ensureSeason(save);
  const contract = ensureContract(save);
  const fansBefore = save.fans ?? 20;
  const fans = Math.max(0, Math.min(100, fansBefore + (won ? 2 + (save.streak + 1 >= 3 ? 1 : 0) : -1)));
  const sponsorBonus = won && fans >= 50 ? Math.floor(pending.rewardGold * 0.25) : 0;
  const seasonRivals = season.rivals.map((r) => ({
    name: r.name,
    points: r.points + Math.floor(careerRandom(save.rngSeed, save.rngCursor + r.name.length) * 3),
  }));
  const seasonPoints = 0; // player points tracked via wins below
  const seasonEnded = (save.played + 1) % SEASON_ROUNDS === 0;
  const contractKind = contract.kind;
  const contractProgress = contract.completed
    ? contract.progress
    : contract.progress +
      (contractKind === 'PLAY_5'
        ? 1
        : contractKind === 'WINS_3'
          ? won ? 1 : 0
          : won && pending.arenaFormat === 'FFA4' ? 1 : 0);
  const contractCompleted =
    !contract.completed && contractProgress >= contract.target;
  const contractReward = contractCompleted ? contract.reward : 0;
  const seasonPrize = seasonEnded ? 200 : 0;
  const nextWinBonus = won ? (save.bonusNextWinGold ?? 0) : 0;
  const goldGained = won
    ? pending.rewardGold + postRoll.event.goldDelta + dailyBonus + stakePayout + nextWinBonus + sponsorBonus + contractReward + seasonPrize
    : 0;
  const goldSpent = pending.entryCost;

  const nextStreak = won ? save.streak + 1 : 0;
  let trophy: CareerTrophy | undefined;
  if (seasonEnded) {
    trophy = {
      id: `season-${season.index}-${now.getTime()}`,
      eventId: 'SEASON',
      label: `Campeao da Temporada ${season.index} (24 rodadas)`,
      earnedAt: now.toISOString(),
    };
  } else if (won && matchedEvent?.type !== 'SHOP_TABLE') {
    trophy = {
      id: `trophy-${pending.eventId}-${now.getTime()}-${save.wins + 1}`,
      eventId: pending.eventId,
      label: pending.label,
      earnedAt: now.toISOString(),
    };
  }

  const nextSave: CareerSave = {
    ...save,
    gold: save.gold + goldGained,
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
        goldSpent,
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
      (won && postRoll.event.grantBooster ? 1 : 0),
    bonusNextWinGold: won ? 0 : (save.bonusNextWinGold ?? 0),
    fans,
    season: {
      index: seasonEnded ? season.index + 1 : season.index,
      rivals: seasonEnded
        ? RIVAL_NAMES.map((name) => ({ name, points: 0 }))
        : seasonRivals,
      rivalWins: seasonEnded ? 0 : season.rivalWins + (won ? 1 : 0),
    },
    contract: {
      ...contract,
      progress: contractCompleted ? 0 : contractProgress,
      completed: contractCompleted,
      // Completed contracts regenerate on the next week key.
      weekKey: contractCompleted ? '__done__' : contract.weekKey,
    },
    lastDailyBonusDate:
      dailyBonus > 0 ? todayKey : save.lastDailyBonusDate,
  };

  let withMail = nextSave;
  if (won && (save.fans ?? 0) >= 50) {
    withMail = pushCareerEmail(
      withMail,
      { from: 'Patrocinio Arena Prime', subject: 'Nos vista, campeao!', body: 'Sua sequencia chamou atencao da marca.' },
      now,
    );
  }
  if (contractCompleted) {
    withMail = pushCareerEmail(
      withMail,
      { from: 'Liga de Perim - Contratos', subject: 'Contrato cumprido', body: 'Objetivo semanal concluido. Recompensa: ' + contract.reward + 'G.' },
      now,
    );
  }
  if (seasonEnded) {
    withMail = pushCareerEmail(
      withMail,
      { from: 'Liga de Perim - Diretoria', subject: 'Temporada encerrada', body: 'Premiacao de 200G e um booster liberados!' },
      now,
    );
  }
  return {
    save: withMail,
    won,
    goldGained,
    goldSpent,
    dailyBonus,
    trophy,
    postMatchEvent: postRoll.event,
  };
}

export interface CareerBoosterResult {
  save: CareerSave;
  outcome: CareerBoosterOutcome;
}

export interface CareerBoosterOptions {
  cardCount?: number;
  foilChance?: number;
  /** Edition (Scryfall set code) — pulls are restricted to this set when available. */
  setCode?: string;
  setName?: string;
  /** Client-fetched edition pool (remote editions with zero local cards). */
  remotePool?: CardDef[];
}

/** Opens a career booster and folds recycled duplicates into the career gold. */
export function applyCareerBooster(
  save: CareerSave,
  options?: CareerBoosterOptions
): CareerBoosterResult {
  const outcome = openCareerBooster({
    formatId: save.formatId,
    collection: save.collection,
    rngSeed: save.rngSeed,
    rngCursor: save.rngCursor,
    cardCount: options?.cardCount,
    foilChance: options?.foilChance,
    setCode: options?.setCode,
    setName: options?.setName,
    remotePool: options?.remotePool,
  });

  const nextSave: CareerSave = {
    ...save,
    collection: outcome.collection,
    gold: save.gold + outcome.goldGained,
    recycledGold: save.recycledGold + outcome.goldGained,
    rngCursor: outcome.rngCursor,
  };

  return { save: nextSave, outcome };
}

export interface CareerBoosterPurchaseResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
  outcome?: CareerBoosterOutcome;
}

/**
 * Buys a career booster with career Gold (never touches the global save).
 * Every card is rolled from the format-legal pool and duplicates recycle to Gold.
 */
export function purchaseCareerBooster(
  save: CareerSave,
  options?: CareerBoosterOptions
): CareerBoosterPurchaseResult {
  const setKey = options?.setCode?.trim().toLowerCase();
  const editionCredit = setKey
    ? (save.editionBoosterCredits?.[setKey] ?? 0) > 0
    : false;
  const freeCredit = !editionCredit && (save.freeBoosterCredits ?? 0) > 0;
  if (!freeCredit && !editionCredit && save.gold < CAREER_BOOSTER_COST) {
    return {
      ok: false,
      error: `Gold insuficiente (${CAREER_BOOSTER_COST}G por booster).`,
    };
  }
  const { save: afterPull, outcome } = applyCareerBooster(save, options);
  const nextSave: CareerSave = {
    ...afterPull,
    gold: freeCredit || editionCredit
      ? afterPull.gold
      : afterPull.gold - CAREER_BOOSTER_COST,
    freeBoosterCredits: freeCredit
      ? Math.max(0, (afterPull.freeBoosterCredits ?? 0) - 1)
      : afterPull.freeBoosterCredits,
    editionBoosterCredits:
      editionCredit && setKey
        ? { ...afterPull.editionBoosterCredits, [setKey]: Math.max(0, (afterPull.editionBoosterCredits?.[setKey] ?? 0) - 1) }
        : afterPull.editionBoosterCredits,
  };
  return { ok: true, save: nextSave, outcome };
}
