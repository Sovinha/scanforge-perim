import { toBracket } from '../commanderBrackets';
import { isCardComplete } from '../cardIntake';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { extractCardId } from '../duelTypes';
import {
  getDeckFormatIssue,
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
import { getCareerBossOpponent, getCareerStoryBoss, rewardCareerBoss } from './careerBosses';
import { addCareerBond, getCareerCastMember, getCareerCastOpponent, getCareerHearts } from './careerCast';
import { pushCareerEmail } from './careerInbox';
import { CAREER_NEMESIS_ID, CAREER_NEMESIS_NAME, getCareerNemesis, recordCareerNemesis } from './careerNemesis';
import { createCareerWeekly, refreshCareerWeekly } from './careerWeekly';
import { CAREER_TRAINING_XP, getCareerDate, getCareerNow, isCareerTrainingDay } from './careerCalendar';
import {
  getCareerWeekendColors,
  getCareerWeekendEvent,
  getCareerWeekendPrize,
  isCareerWeekendEventId,
  isCareerWeekendOver,
  recordCareerWeekend,
  refreshCareerDated,
} from './careerDated';
import { careerRandom } from './careerRng';
import { exchangeCareerCredits } from './careerEditions';
import { pickCareerOpponent, type CareerOpponentDef } from './careerOpponents';
import { CAREER_PROMOTED, CAREER_SEASON_DUELS, CAREER_SEASON_MINIMUM, createCareerSeason, getCareerRoundEvent, getCareerRoundNpc, getCareerSeason, getCareerSeasonEnd, getCareerSeasonPrize, getCareerSeasonView } from './careerRanking';
import { CAREER_SEASON_NPCS, getCareerSeasonDeck, getCareerSeasonNpc } from './careerRoster';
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
import { refreshCareerAuction } from './careerAuction';
import { stockCareerMarket } from './careerMarket';
import { getCardSetCode, getCareerNewCardPool } from './careerPool';
import { isStandardSet } from '../banlist';
import { CAREER_MYTHIC_PITY } from './careerShop';
import {
  climbCareerTower,
  getCareerTowerEffects,
  getCareerTowerEvent,
  getCareerTowerExtraLife,
  getCareerTowerOpponent,
  getNextCareerBoons,
} from './careerTower';
import { getCareerTourEvent, getCareerTourExtraLife, getCareerTourOpponent, recordCareerTour } from './careerTour';
import {
  advanceCareerCup,
  bookCareerGold,
  buildCareerRecap,
  CAREER_CUP_STAGES,
  ensureCareerClub,
  getCareerChallenge,
  getCareerCupEvent,
  getCareerSavingsBonus,
  isCareerChallengeMet,
  isCareerGoalMet,
} from './careerSeason';
import { getCardPower, getDeckShape, getDeckTargetSize, splitBasicLands } from '../deckRating';
import { bodyValue, fillDeckPlan, fitToPower, planSize, scalePlan, type DeckPlan } from './careerDeckPlan';
import { createCareerSeed } from './careerRng';
import type {
  CareerBasicDeckId,
  CareerBoonKind,
  CareerDeckState,
  CareerEventDef,
  CareerEventStartResult,
  CareerGoal,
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
/** In hand when a career starts, and the least a new season starts with. */
export const CAREER_STARTING_GOLD = 1000;
/** Anti-softlock rescue: first win of each UTC day pays an extra bonus. */
export const CAREER_DAILY_WIN_BONUS = 20;

/** Day key (YYYY-MM-DD) used to gate the daily first-win bonus. */
export function getCareerDayKey(now: Date = new Date()): string {
  return getCareerDate(now);
}

type ColorKey = Exclude<ManaColor, 'C'>;

const PREFERRED_COLORS: Record<CareerBasicDeckId, ColorKey[]> = {
  AGGRO: ['R', 'G'],
  MIDRANGE: ['G', 'W'],
  CONTROL: ['U', 'B'],
};

/** Leaders of the Commander starters, in the colours the same style has in every format: 63 different spells need two. */
const STARTER_COMMANDERS: Record<CareerBasicDeckId, string> = {
  AGGRO: 'sf_stonebrow-krosan-hero',
  MIDRANGE: 'sf_aragorn-and-arwen-wed',
  CONTROL: 'sf_wydwen-the-biting-gale',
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
  const legal = getCareerNewCardPool(formatId);
  // In Standard the starter shows only cards printed in the sets on sale, so it fits the album.
  const pool = formatId === 'STANDARD' ? legal.filter((c) => c.type === 'LAND' || isStandardSet(getCardSetCode(c.id) ?? '')) : legal;
  const preferred = PREFERRED_COLORS[archetype];

  let commander: CardDef | undefined;
  let colors: ColorKey[];

  if (format.hasCommanderZone) {
    const legalCommanders = ALL_CARDS.filter(
      (c) => isLegalCommanderCard(c.id) && isCardLegalInFormat(c.id, formatId) && isCardComplete(c)
    );
    commander =
      legalCommanders.find((c) => c.id === STARTER_COMMANDERS[archetype]) ??
      legalCommanders.find((c) => cardColors(c).some((col) => preferred.includes(col))) ??
      legalCommanders[0];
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

const CAREER_DECK_RULES = 2;

/**
 * Careers from before the official card lists: a deck with cards the format does not accept
 * is exchanged once for a new starter. The old cards stay in the collection.
 */
export function updateCareerDeckRules(save: CareerSave, now: Date = getCareerNow(save)): CareerSave {
  if ((save.deckRules ?? 0) >= CAREER_DECK_RULES || save.pendingMatch) return save;
  const next = { ...save, deckRules: CAREER_DECK_RULES };
  if (save.deck.entries.every((e) => isCardLegalInFormat(e.cardId, save.formatId))) return next;
  const starter = buildCareerStarterDeck(save.formatId, save.basicDeckId);
  const collection = { ...save.collection };
  for (const [cardId, qty] of Object.entries(starter.collection)) {
    collection[cardId] = Math.max(collection[cardId] ?? 0, qty);
  }
  return pushCareerEmail(
    { ...next, collection, deck: starter.deck },
    {
      from: 'Liga de Perim · Regras',
      subject: 'Seu deck foi atualizado',
      body: 'A liga agora segue as listas oficiais do Magic, e o seu deck tinha cartas que o formato não aceita. Você ganhou um deck novo e válido. As cartas antigas continuam na sua coleção: dá para trocar, reciclar e completar o álbum.',
    },
    now
  );
}

export function expandCareerDeck(deck: CareerDeckState): {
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
  const { deck, collection } = params.starter ?? buildCareerStarterDeck(params.formatId, params.basicDeckId);

  return refreshCareerAuction(stockCareerMarket(refreshCareerDated(withCareerClub({
    schemaVersion: CAREER_SCHEMA_VERSION,
    createdAt: now.toISOString(),
    today: getCareerDate(now),
    dayStart: 0,
    deckRules: CAREER_DECK_RULES,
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
    season: createCareerSeason(1, getCareerDate(now)),
    weekly: createCareerWeekly(seed, weekKey),
    hardness: params.hardness ?? 'NORMAL',
    nemesis: { wins: 0, losses: 0 },
    bonds: {},
    tradesDone: [],
    bossesBeaten: [],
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
  }), now)), now);
}

/**
 * Regenerates the weekly event board (with fresh RNG prizes) when the ISO week
 * rolled over. Returns the same object when still inside the same week.
 */
export function refreshCareerWeek(
  old: CareerSave,
  moment: Date = getCareerNow(old)
): CareerSave {
  // The date never goes back.
  const now = old.today && getCareerDate(moment) < old.today ? getCareerNow(old) : moment;
  const date = getCareerDate(now);
  const dated = old.today === date ? old : { ...old, today: date, dayStart: old.played };
  const save = refreshCareerSeason(exchangeCareerCredits(dated), now);
  const currentWeek = getCareerWeekKey(now);
  const today = refreshCareerDated(withCareerClub(refreshCareerDaily(save, getCareerDayKey(now))), now);
  if (save.weekKey === currentWeek && save.events.length >= BASE_CAREER_EVENTS.length) {
    return refreshCareerAuction(stockCareerMarket(refreshCareerWeekly(today, now)), now);
  }
  const { events, rngCursor } = generateCareerEvents(
    currentWeek,
    save.rngSeed,
    save.rngCursor
  );
  const next: CareerSave = { ...today, weekKey: currentWeek, events, rngCursor };
  return refreshCareerAuction(stockCareerMarket(refreshCareerWeekly(next, now)), now);
}

export function getCareerEventById(
  save: CareerSave,
  eventId: string
): CareerEventDef | undefined {
  const cup = getCareerCupEvent(save);
  if (cup?.id === eventId) return cup;
  const tower = getCareerTowerEvent(save);
  if (tower?.id === eventId) return tower;
  const tour = getCareerTourEvent(save);
  if (tour.id === eventId) return tour;
  const weekend = getCareerWeekendEvent(save);
  if (weekend?.id === eventId) return weekend;
  const round = getCareerRoundEvent(save, eventId);
  if (round) return round;
  return save.events.find((event) => event.id === eventId) ?? getCareerStoryBoss(save, eventId)?.event ?? getCareerFriendlyEvent(save, eventId);
}

const FRIENDLY_PREFIX = 'career-friendly-';
export const getCareerFriendlyEventId = (castId: string): string => `${FRIENDLY_PREFIX}${castId}`;

/** A free duel against someone of the city: little Gold, but it builds friendship. */
export function getCareerFriendlyEvent(save: CareerSave, eventId: string): CareerEventDef | undefined {
  if (!eventId.startsWith(FRIENDLY_PREFIX)) return undefined;
  const member = getCareerCastMember(eventId.slice(FRIENDLY_PREFIX.length));
  if (!member) return undefined;
  const hearts = getCareerHearts(save, member.id);
  return {
    id: eventId,
    type: 'FRIENDLY',
    label: `Amistoso com ${member.name}`,
    description: 'Sem taxa. Jogar aproxima vocês, ganhando ou perdendo.',
    arenaFormat: '1V1',
    entryCost: 0,
    rewardGold: 8 + hearts * 2,
    difficulty: Math.min(4, 1 + Math.floor(hearts / 2)) as CareerEventDef['difficulty'],
  };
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

/** Someone of the season with the deck of the season, at the level of the table. */
function getSeasonOpponent(save: CareerSave, npcId: string, difficulty: number): CareerOpponentDef {
  const deck = getCareerSeasonDeck(npcId, getCareerSeason(save).index, save.formatId)!;
  return { id: npcId, name: getCareerSeasonNpc(npcId)!.name, title: `${deck.name} · ${deck.style}`, style: deck.style, colors: deck.colors, commander: deck.commander, seed: deck.seed, difficulty };
}

/** Good tables draw good players. The fixed rival only sits at his own. */
function pickSeasonNpc(key: string, rngSeed: number, difficulty: number): string {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619) >>> 0;
  const near = CAREER_SEASON_NPCS.filter((n) => n.id !== CAREER_NEMESIS_ID)
    .sort((a, b) => Math.abs(a.skill - difficulty) - Math.abs(b.skill - difficulty))
    .slice(0, 10);
  return near[Math.floor(careerRandom((hash ^ rngSeed) >>> 0, 0) * near.length)].id;
}

type TableOpponent = NonNullable<NonNullable<CareerSave['pendingMatch']>['opponent']>;

/**
 * Who is waiting at the table. Changes after every duel, so it can be shown beforehand.
 * In Commander the deck and the way it is played share one level: the bracket shown to the player.
 */
export function getCareerEventOpponent(save: CareerSave, event: CareerEventDef): TableOpponent {
  const opponent = drawEventOpponent(save, event);
  return save.formatId === 'COMMANDER' ? { ...opponent, difficulty: toBracket(getCareerEventTerms(save, event).difficulty) } : opponent;
}

function drawEventOpponent(save: CareerSave, event: CareerEventDef): TableOpponent {
  const { difficulty } = getCareerEventTerms(save, event);
  const boss = event.type === 'STORY_BOSS' ? getCareerStoryBoss(save, event.id) : undefined;
  if (boss) return { ...getCareerBossOpponent(save, boss), difficulty };
  if (event.type === 'RIFT') return getCareerTowerOpponent(save, event);
  if (event.type === 'TOUR') return getCareerTourOpponent(save, difficulty);
  if (event.type === 'FRIENDLY') {
    const friend = getCareerCastOpponent(save, event.id.slice(FRIENDLY_PREFIX.length));
    if (friend) return friend;
  }
  // The rival waits in the weekly challenge and in every cup final.
  if (event.type === 'RIVAL_BOSS' || (event.type === 'CUP' && event.id.endsWith(`-${CAREER_CUP_STAGES.length - 1}`))) {
    return getCareerNemesis(save).opponent;
  }
  const roundNpc = event.type === 'ROUND' ? getCareerRoundNpc(event.id) : undefined;
  if (roundNpc === CAREER_NEMESIS_ID) return getCareerNemesis(save).opponent;
  if (roundNpc) return getSeasonOpponent(save, roundNpc, difficulty);
  // Other cup rivals are drawn once and wait for the player.
  const draw = event.type === 'CUP' || event.type === 'WEEKEND' ? 'cup' : save.played;
  const base = pickCareerOpponent(`${event.id}:${draw}:${save.rngSeed}`, difficulty);
  // Circuit tables are full of the people of the season, with the decks they bring to it.
  if (event.type !== 'WEEKEND') return getSeasonOpponent(save, pickSeasonNpc(`${event.id}:${draw}`, save.rngSeed, base.difficulty), base.difficulty);
  const { id, name, title, style, seed } = base;
  return { id, name, title, style, difficulty: base.difficulty, seed, colors: getCareerWeekendColors(save) };
}

/** Why the deck cannot sit at a table, or null when it is ready. */
export function getCareerDeckIssue(save: CareerSave): string | null {
  const { main } = expandCareerDeck(save.deck);
  if (main.length === 0) return 'Seu deck de carreira está vazio.';
  const minimum = getDeckTargetSize(save.formatId);
  if (main.length < minimum) return `Seu deck tem ${main.length} cartas e precisa de ${minimum}. Complete na aba Deck.`;
  const issue = getDeckFormatIssue(save.deck.entries, save.formatId, save.deck.commanderCardId);
  return issue ? `${issue} Ajuste na aba Deck.` : null;
}

/**
 * Pays the event entry fee and stores the pending match contract to be consumed
 * by `/duel` (`careerMode=1`). Nothing is awarded until the real match finishes.
 */
export function startCareerEvent(
  save: CareerSave,
  eventId: string,
  now: Date = getCareerNow(save)
): CareerEventStartResult {
  const refreshed = refreshCareerWeek(save, now);
  const event = getCareerEventById(refreshed, eventId);
  if (!event) {
    return { ok: false, error: isCareerWeekendEventId(eventId) ? 'O torneio de sábado já terminou.' : 'Evento não encontrado no circuito.' };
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

  const issue = getCareerDeckIssue(refreshed);
  if (issue) return { ok: false, error: issue };
  const { main, sideboard } = expandCareerDeck(refreshed.deck);

  const pendingMatch: NonNullable<CareerSave['pendingMatch']> = {
    eventId: event.id,
    type: event.type,
    rivalLife: getCareerStoryBoss(refreshed, event.id)?.extraLife ?? getCareerTowerExtraLife(refreshed, event) ?? getCareerTourExtraLife(refreshed, event),
    tableEffects: getCareerTowerEffects(refreshed, event),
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
    weekend: event.type === 'WEEKEND' && refreshed.weekend ? { ...refreshed.weekend, entered: true } : refreshed.weekend,
    rngCursor: preRoll.rngCursor,
  };

  return { ok: true, save: bookCareerGold(nextSave, 'FEES', -terms.entryCost), pendingMatch };
}

/** Pays and files the season that ended, and opens the next one on the day after. */
function closeCareerSeason(input: CareerSave, now: Date): CareerSave {
  const save = withCareerClub(input);
  const season = getCareerSeason(save);
  const club = ensureCareerClub(save);
  const league = getCareerLeague(save);
  const { place, wins, losses, standings } = getCareerSeasonView(save, true);
  const leagueAfter =
    place <= CAREER_PROMOTED
      ? Math.min(CAREER_LEAGUES.length - 1, league.index + 1)
      : place > standings.length - CAREER_PROMOTED
        ? Math.max(0, league.index - 1)
        : league.index;
  const played = Object.keys(season.results).length;
  const absent = played < CAREER_SEASON_MINIMUM;
  const prize = absent ? { gold: 0, boosters: 0 } : getCareerSeasonPrize(place);
  const goalsMet = club.goals.filter((g) => !g.done && isCareerGoalMet(save, g, place, true));
  let next: CareerSave = {
    ...save,
    league: leagueAfter,
    club: { ...club, goals: club.goals.map((g) => (goalsMet.includes(g) ? { ...g, done: true } : g)) },
  };
  if (place === 1) {
    next = bumpCareerStats(
      {
        ...next,
        trophies: [
          ...next.trophies,
          { id: `season-${season.index}-${season.startedOn}`, eventId: 'SEASON', label: `Campeão da Temporada ${season.index} · Liga ${league.name}`, earnedAt: now.toISOString() },
        ],
      },
      { championships: 1 }
    );
  }
  next = mailCareerGoals(next, goalsMet, now);
  const move = leagueAfter > league.index ? ` Você subiu para a Liga ${CAREER_LEAGUES[leagueAfter].name}.` : leagueAfter < league.index ? ` Você caiu para a Liga ${CAREER_LEAGUES[leagueAfter].name}.` : '';
  next = pushCareerEmail(
    next,
    {
      from: 'Liga de Perim · Diretoria',
      subject: `Temporada ${season.index} encerrada: ${place}º lugar`,
      body: `${standings[0].isPlayer ? 'O título é seu' : `${standings[0].name} ficou com o título`}. ${absent ? `Você jogou ${played} dos ${CAREER_SEASON_DUELS} duelos. Premiação, rendimento e patrocínio são para quem joga pelo menos ${CAREER_SEASON_MINIMUM}.` : 'Sua premiação está liberada.'}${move} Na nova temporada, todos trocam de deck.`,
      rewardGold: prize.gold,
      rewardBoosters: prize.boosters,
    },
    now
  );
  if (!absent && club.sponsor?.podium && place <= 3) {
    next = pushCareerEmail(
      next,
      { from: club.sponsor.name, subject: 'Aposta paga', body: `Você terminou em ${place}º, como combinamos. Aqui está a sua parte.`, rewardGold: club.sponsor.podium },
      now
    );
  }
  const savings = absent ? 0 : getCareerSavingsBonus(next.gold);
  if (savings > 0) {
    next = pushCareerEmail(
      next,
      {
        from: 'Banco de Perim',
        subject: 'Rendimento da temporada',
        body: `Você fechou a temporada com ${next.gold} Gold guardados. Quem economiza recebe um extra.`,
        rewardGold: savings,
      },
      now
    );
  }
  const podium = standings.slice(0, 3).map((s) => ({ name: s.name, wins: s.wins, losses: s.losses }));
  return withCareerClub({
    ...next,
    recaps: [buildCareerRecap(next, place, league.index, leagueAfter, { wins, losses, podium, ...(absent && { absent }) }), ...(next.recaps ?? [])].slice(0, 20),
    season: createCareerSeason(season.index + 1, getCareerSeasonEnd(season)),
    gold: absent ? next.gold : Math.max(next.gold, CAREER_STARTING_GOLD),
  });
}

/** Moves careers from the short seasons to the table, and closes the season once its last day is over. */
export function refreshCareerSeason(save: CareerSave, now: Date = getCareerNow(save)): CareerSave {
  const today = getCareerDate(now);
  if (!save.season?.startedOn) {
    const moved: CareerSave = {
      ...save,
      season: createCareerSeason(1, today),
      club: undefined,
      recaps: save.recaps?.map((r) => ({ ...r, old: true })),
      recapSeen: 0,
    };
    if (save.played === 0) return moved;
    return pushCareerEmail(
      moved,
      {
        from: 'Liga de Perim · Diretoria',
        subject: 'As temporadas mudaram',
        body: 'Agora são 50 dias contra 20 adversários, cada um com o seu deck, todos na mesma tabela. A sua Temporada 1 começa hoje, na liga em que você já estava. Pelo que você jogou na temporada curta:',
        rewardGold: 150,
        rewardBoosters: 2,
      },
      now
    );
  }
  let next = save;
  // An open duel may still belong to the season that is ending.
  while (!next.pendingMatch && today >= getCareerSeasonEnd(getCareerSeason(next))) next = closeCareerSeason(next, now);
  return next;
}

/** Goals that were met pay by mail. */
function mailCareerGoals(save: CareerSave, goals: ReadonlyArray<CareerGoal>, now: Date): CareerSave {
  return goals.reduce(
    (acc, goal) =>
      pushCareerEmail(
        acc,
        {
          from: 'Liga de Perim · Diretoria',
          subject: 'Meta da temporada cumprida',
          body: `${goal.label}: feito. A diretoria liberou o combinado.`,
          rewardGold: goal.gold,
          rewardBoosters: goal.boosters,
        },
        now
      ),
    save
  );
}

/**
 * Settles the pre-match stake choice: accepting charges the stake up front and
 * marks the pending match to pay double on victory.
 */
export function resolvePreMatchStake(
  save: CareerSave,
  accept: boolean,
  now: Date = getCareerNow(save)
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
/**
 * Resolves a real duel result. Winning pays the event prize (+ random post-match
 * event); losing pays no Gold and resets the streak, but still earns XP. The
 * entry fee is never refunded. Contract prizes arrive by e-mail.
 */
export function resolveCareerMatch(
  input: CareerSave,
  result: CareerMatchResult,
  now: Date = getCareerNow(input)
): CareerMatchResolveResult {
  const pending = input.pendingMatch;
  if (!pending) {
    return { save: input, won: result.won, goldGained: 0, goldSpent: 0, dailyBonus: 0 };
  }
  const todayKey = getCareerDayKey(now);
  const save = withCareerClub(refreshCareerDaily(input, todayKey));
  const club = ensureCareerClub(save);
  const eventType = pending.type ?? getCareerEventById(save, pending.eventId)?.type;
  const isCup = eventType === 'CUP';
  const won = result.won;
  const isBoss = eventType === 'RIVAL_BOSS';
  const isNemesis = pending.opponent?.id === CAREER_NEMESIS_ID;
  const friend = getCareerCastMember(pending.opponent?.id);
  const storyBoss = getCareerStoryBoss(save, pending.eventId);
  const isMulti = pending.arenaFormat !== '1V1';
  const isFast = won && result.turns > 0 && result.turns <= FAST_WIN_TURNS;
  const postRoll = rollPostMatchEvent(save.rngSeed, save.rngCursor, won);
  const nextStreak = won ? save.streak + 1 : 0;
  const isTower = eventType === 'RIFT';
  const towerBoss = isTower && /-[1-5]0$/.test(pending.eventId);
  // Tower bonuses wait for a win outside it; a Gold bonus is not wasted on a duel without a prize.
  const boonsUsed = won && !isTower ? getNextCareerBoons(save).filter((b) => b.kind !== 'GOLD' || pending.rewardGold > 0) : [];
  const boonAmount = (kind: CareerBoonKind) => boonsUsed.find((b) => b.kind === kind)?.amount ?? 0;

  // Gold
  const dailyBonus =
    won && save.lastDailyBonusDate !== todayKey ? CAREER_DAILY_WIN_BONUS : 0;
  const stakePayout = won && pending.stake ? pending.stake * 2 : 0;
  const fansBefore = save.fans ?? 20;
  const fans = Math.max(
    0,
    Math.min(100, fansBefore + (won ? (nextStreak >= 3 ? 3 : 2) + (isBoss ? 3 : 0) + boonAmount('FANS') : -1))
  );
  const sponsorBonus = won && fans >= 50 ? Math.floor(pending.rewardGold * CAREER_FANS_BONUS) : 0;
  const streakBonusGold =
    won && nextStreak >= 5
      ? Math.floor(pending.rewardGold * 0.3)
      : won && nextStreak >= 3
        ? Math.floor(pending.rewardGold * 0.15)
        : 0;
  const streakBooster = won && nextStreak > 0 && nextStreak % 5 === 0;
  const challengeMet = isCareerChallengeMet(pending.challenge, result);
  const challengeGold = challengeMet ? (pending.challenge?.gold ?? 0) : 0;
  const winnings = won
    ? pending.rewardGold +
      postRoll.event.goldDelta +
      dailyBonus +
      (save.bonusNextWinGold ?? 0) +
      sponsorBonus +
      streakBonusGold +
      challengeGold
    : 0;
  // The percentage covers everything won, except the player's own bet coming back doubled.
  const boonGold = Math.max(0, Math.round((winnings * boonAmount('GOLD')) / 100));
  const goldGained = winnings + stakePayout + boonGold;
  const sponsorPerWin = won && eventType === 'ROUND' ? (club.sponsor?.perWin ?? 0) : 0;

  // Only the duels of the round count for the table.
  const roundNpc = eventType === 'ROUND' ? getCareerRoundNpc(pending.eventId) : undefined;
  const placeBefore = roundNpc ? getCareerSeasonView(save).place : 0;

  let trophy: CareerTrophy | undefined;
  if (won && eventType !== 'SHOP_TABLE' && eventType !== 'FRIENDLY' && eventType !== 'WEEKEND' && eventType !== 'PVP' && eventType !== 'ROUND' && eventType !== 'TOUR' && (!isTower || towerBoss)) {
    trophy = {
      id: `trophy-${pending.eventId}-${now.getTime()}-${save.wins + 1}`,
      eventId: pending.eventId,
      label: pending.label,
      earnedAt: now.toISOString(),
    };
  }

  const xpBefore = save.xp ?? 0;
  const xpGained = Math.round(getCareerMatchXp(won, pending.difficulty, nextStreak, result.turns) * (1 + boonAmount('XP') / 100) * (isCareerTrainingDay(input) ? CAREER_TRAINING_XP : 1));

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
      (won && isBoss ? 1 : 0) +
      (streakBooster ? 1 : 0) +
      boonAmount('BOOSTERS'),
    cardWins: won
      ? (() => {
          const updated: Record<string, number> = { ...(save.cardWins ?? {}) };
          const seen = new Set<string>();
          for (const e of save.deck.entries) {
            const c = CARDS_BY_ID.get(e.cardId);
            if (!c || c.type === 'LAND' || seen.has(e.cardId)) continue;
            seen.add(e.cardId);
            updated[e.cardId] = (updated[e.cardId] ?? 0) + 1;
          }
          if (save.deck.commanderCardId && !seen.has(save.deck.commanderCardId)) {
            updated[save.deck.commanderCardId] = (updated[save.deck.commanderCardId] ?? 0) + 1;
          }
          return updated;
        })()
      : save.cardWins,
    boons: boonsUsed.length > 0 ? save.boons?.filter((b) => !boonsUsed.includes(b)) : save.boons,
    mythicPity: boonAmount('MYTHIC') > 0 ? CAREER_MYTHIC_PITY : save.mythicPity,
    bonusNextWinGold: won ? 0 : (save.bonusNextWinGold ?? 0),
    bossClearedWeek: won && isBoss ? save.weekKey : save.bossClearedWeek,
    fans,
    xp: xpBefore + xpGained,
    season: roundNpc ? { ...getCareerSeason(save), results: { ...getCareerSeason(save).results, [roundNpc]: won } } : save.season,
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
  const climb = won && isTower ? climbCareerTower(next, pending.eventId) : null;
  if (climb) next = climb.save;
  const tour = eventType === 'TOUR' ? recordCareerTour(next, pending.eventId, won, now) : null;
  if (tour) next = tour.save;
  if (tour?.outcome.finished?.place === 1) trophy = next.trophies.at(-1);
  next = bookCareerGold(next, 'DUELS', goldGained);
  next = bookCareerGold(next, 'SPONSOR', sponsorPerWin);

  // Board goals pay as soon as they are met; the table goal waits for the end of the season.
  const goalsMet = club.goals.filter((g) => !g.done && isCareerGoalMet(next, g, 0, false));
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
      CHALLENGE: challengeMet ? 1 : 0,
      NEMESIS: won && isNemesis ? 1 : 0,
      STORY_BOSS: won && storyBoss ? 1 : 0,
      RIFT: won && isTower ? 1 : 0,
    });
  }
  const weeklyCompleted = (next.weekly?.goals ?? [])
    .filter((g, i) => g.progress >= g.target && (save.weekly?.goals[i]?.progress ?? 0) < g.target)
    .map((g) => g.label);

  const occasionCompleted = (next.occasion?.goals ?? [])
    .filter((g, i) => g.progress >= g.target && (save.occasion?.goals[i]?.progress ?? 0) < g.target)
    .map((g) => g.label);
  if (eventType === 'WEEKEND') next = recordCareerWeekend(next, won, now);
  const weekendRun = eventType === 'WEEKEND' ? next.weekend : undefined;
  const weekendPrize = weekendRun && isCareerWeekendOver(weekendRun) ? getCareerWeekendPrize(next, weekendRun.wins) : undefined;

  // People at the table.
  if (isNemesis) next = recordCareerNemesis(next, won);
  if (friend && result.turns > 0) next = addCareerBond(next, friend.id, won ? 8 : 6, now);
  if (save.partner && pending.arenaFormat === '2V2' && result.turns > 0) {
    next = addCareerBond(next, save.partner, won ? 10 : 5, now);
  }
  const bossEdition = won && storyBoss && !storyBoss.beaten ? storyBoss.setCode : undefined;
  if (won && storyBoss) next = rewardCareerBoss(next, storyBoss);
  next = bumpCareerStats(next, {
    bossesBeaten: won && isBoss ? 1 : 0,
    fastWins: isFast ? 1 : 0,
    stakesWon: stakePayout > 0 ? 1 : 0,
    multiWins: won && isMulti ? 1 : 0,
  });

  next = mailCareerGoals(next, goalsMet, now);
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
  if (won && nextStreak === 3 && !isNemesis) {
    next = pushCareerEmail(
      next,
      {
        from: CAREER_NEMESIS_NAME,
        subject: 'Três seguidas? Quero ver contra mim',
        body: 'Ouvi falar que você embalou na liga. Ganhar de mesa fácil é bonito, mas quando quiser testar esse deck de verdade, aparece na Arena.',
      },
      now
    );
  }
  if (won && isNemesis) {
    next = pushCareerEmail(
      next,
      {
        from: CAREER_NEMESIS_NAME,
        subject: 'Anotei cada jogada sua',
        body: 'Você levou essa, admito. Já estou mexendo na minha lista — na próxima semana a história vai ser outra.',
      },
      now
    );
  }
  return {
    save: next,
    won,
    eventType,
    goldGained,
    goldSpent: pending.entryCost,
    dailyBonus,
    streakBonusGold: streakBonusGold || undefined,
    streakBooster: streakBooster || undefined,
    trophy,
    postMatchEvent: postRoll.event,
    xpGained,
    xpBefore,
    weeklyCompleted,
    occasionCompleted,
    weekend: weekendRun && {
      wins: weekendRun.wins,
      losses: weekendRun.losses,
      prize: weekendPrize,
    },
    bossEdition,
    tour: tour?.outcome,
    tower: climb ? { floor: climb.floor, boon: climb.boon } : undefined,
    boonsUsed: boonsUsed.length > 0 ? boonsUsed : undefined,
    boonGold: boonGold || undefined,
    farewell: friend
      ? { id: friend.id, name: friend.name, text: won ? friend.afterWin : friend.afterLoss }
      : isNemesis
        ? { id: CAREER_NEMESIS_ID, name: CAREER_NEMESIS_NAME, text: getCareerNemesis(next).line }
        : undefined,
    challenge: pending.challenge,
    challengeGold,
    goalsCompleted: goalsMet.map((g) => g.label),
    cup: isCup ? cup : undefined,
    round: roundNpc ? { before: placeBefore, after: getCareerSeasonView(next).place } : undefined,
  };
}
