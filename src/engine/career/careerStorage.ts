import { cleanTokenChoices } from '../tokenCatalog';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { ArenaFormat } from '../arenaDuel';
import {
  CAREER_SCHEMA_VERSION,
  CAREER_STARTING_GOLD,
  CAREER_STORAGE_KEY,
} from './careerLogic';
import { CAREER_HARDNESS } from './careerCalendar';
import { CAREER_WEEKEND_LOSSES, CAREER_WEEKEND_WINS } from './careerDated';
import { CAREER_BOND_MAX, CAREER_CAST, getCareerCastMember } from './careerCast';
import { getCareerSeasonNpc } from './careerRoster';
import { CAREER_LEAGUES, EMPTY_CAREER_STATS } from './careerProgress';
import { CAREER_BOON_KINDS, CAREER_TOWER_FLOORS } from './careerTower';
import { normalizeCareerTour } from './careerTour';
import { CAREER_DECK_MAX, CAREER_DECK_NAME_MAX } from './careerDecks';
import { CAREER_WISH_MAX } from './careerMarket';
import type { CareerAuction, CareerClub, CareerDeckState, CareerMarketStock, CareerSave } from './careerTypes';

const VALID_ARENA_FORMATS: ReadonlyArray<ArenaFormat> = ['1V1', '2V2', 'FFA4'];

function sanitizeCollection(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [cardId, qty] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof cardId !== 'string' || typeof qty !== 'number') continue;
    if (!Number.isFinite(qty) || qty <= 0) continue;
    out[cardId] = Math.floor(qty);
  }
  return out;
}

const isDay = (raw: unknown): raw is string => typeof raw === 'string' && /^20\d\d-\d\d-\d\d$/.test(raw) && new Date(`${raw}T00:00:00Z`).toJSON()?.slice(0, 10) === raw;

function stringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
}

function sanitizeAlbum(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([code, ids]) => [code, stringList(ids)])
  );
}

function sanitizeBonds(raw: CareerSave['bonds']): NonNullable<CareerSave['bonds']> {
  const out: NonNullable<CareerSave['bonds']> = {};
  for (const { id } of CAREER_CAST) {
    const bond = raw?.[id];
    if (typeof bond?.points !== 'number' || !Number.isFinite(bond.points)) continue;
    out[id] = {
      points: Math.max(0, Math.min(CAREER_BOND_MAX, bond.points)),
      talkedAt: typeof bond.talkedAt === 'number' ? bond.talkedAt : undefined,
      giftedAt: typeof bond.giftedAt === 'number' ? bond.giftedAt : undefined,
    };
  }
  return out;
}

function sanitizeTower(input: Partial<CareerSave>): Pick<CareerSave, 'tower' | 'boons'> {
  // The weekly door of five floors became the tower: its progress counts as the first floors.
  const old = (input as { rift?: { floor?: unknown } }).rift?.floor;
  const raw = input.tower ?? (typeof old === 'number' && old > 0 ? { floor: old, best: old, clears: 0 } : undefined);
  const whole = (value: unknown, max: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
  const floor = whole(raw?.floor, CAREER_TOWER_FLOORS);
  return {
    tower: raw ? { floor, best: Math.max(floor, whole(raw.best, CAREER_TOWER_FLOORS)), clears: whole(raw.clears, 999) } : undefined,
    boons: (Array.isArray(input.boons) ? input.boons : [])
      .filter((b) => b && CAREER_BOON_KINDS.includes(b.kind) && whole(b.amount, 500) > 0)
      .slice(0, 200)
      .map((b) => ({ floor: whole(b.floor, CAREER_TOWER_FLOORS), kind: b.kind, amount: whole(b.amount, 500) })),
  };
}

function sanitizeDated({ weekend, occasion }: Partial<CareerSave>): Pick<CareerSave, 'weekend' | 'occasion'> {
  const count = (value: unknown, max: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
  return {
    weekend:
      typeof weekend?.key === 'string'
        ? { key: weekend.key, wins: count(weekend.wins, CAREER_WEEKEND_WINS), losses: count(weekend.losses, CAREER_WEEKEND_LOSSES), entered: weekend.entered === true, paid: weekend.paid === true }
        : undefined,
    occasion: typeof occasion?.key === 'string' && Array.isArray(occasion.goals) ? { key: occasion.key, goals: occasion.goals, prizeClaimed: occasion.prizeClaimed === true } : undefined,
  };
}

function sanitizeMarket({ market, scout }: Partial<CareerSave>): Pick<CareerSave, 'market' | 'scout'> {
  const isItem = (item: CareerMarketStock | undefined) =>
    typeof item?.cardId === 'string' && Number.isFinite(item.price) && item.price > 0 && Number.isInteger(item.stock) && item.stock >= 0;
  const daily = market?.daily;
  return {
    market:
      typeof market?.key === 'string' && Array.isArray(market.offers)
        ? { key: market.key, offers: market.offers.filter(isItem), daily: daily && isItem(daily) && typeof daily.key === 'string' && Number.isFinite(daily.fullPrice) ? daily : undefined }
        : undefined,
    scout:
      typeof scout?.returnsAt === 'number' && typeof scout.seed === 'number'
        ? { returnsAt: scout.returnsAt, seed: scout.seed, wish: stringList(scout.wish) }
        : undefined,
  };
}

const count = (value: unknown) => (Number.isInteger(value) ? Math.max(0, value as number) : 0);
function sanitizePvp(raw: CareerSave['pvp']): CareerSave['pvp'] {
  if (!raw || !isDay(raw.day)) return undefined;
  return { day: raw.day, used: count(raw.used), boosterDay: isDay(raw.boosterDay) ? raw.boosterDay : undefined, wins: count(raw.wins), losses: count(raw.losses), settled: stringList(raw.settled).slice(0, 30) };
}

/** A damaged auction is dropped: the weekend draws the same lots again. */
function sanitizeAuction(raw: CareerAuction | undefined): CareerAuction | undefined {
  const fine =
    typeof raw?.key === 'string' &&
    raw.purses &&
    typeof raw.purses === 'object' &&
    Array.isArray(raw.lots) &&
    raw.lots.every(
      (l) =>
        l && typeof l.id === 'string' && (typeof l.cardId === 'string' || typeof l.setCode === 'string') &&
        [l.qty, l.start, l.price].every((n) => Number.isFinite(n) && n > 0) &&
        ['WAITING', 'LIVE', 'DONE'].includes(l.status) && Array.isArray(l.bidders) && Array.isArray(l.log)
    );
  return fine ? raw : undefined;
}

/** A season without a first day is from the old format, or damaged: a new one starts. */
function sanitizeSeason(raw: CareerSave['season']): CareerSave['season'] {
  if (!isDay(raw?.startedOn)) return undefined;
  const results = Object.entries(raw.results ?? {}).filter(([id, won]) => getCareerSeasonNpc(id) && typeof won === 'boolean');
  return { index: Math.max(1, count(raw.index)), startedOn: raw.startedOn, results: Object.fromEntries(results) };
}

/** A damaged season sheet is dropped: a fresh one is built from the save. */
function sanitizeClub(raw: CareerClub | undefined): CareerClub | undefined {
  return raw &&
    typeof raw.seasonIndex === 'number' &&
    Array.isArray(raw.goals) &&
    raw.cup &&
    raw.counters &&
    raw.start &&
    raw.ledger?.income &&
    raw.ledger.spend
    ? raw
    : undefined;
}

function sanitizeDeck(raw: Partial<CareerDeckState> | null | undefined, formatId: MtgFormatId): CareerDeckState | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) return null;
  const positive = (qty: unknown) => typeof qty === 'number' && Number.isFinite(qty) && qty > 0;
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, CAREER_DECK_NAME_MAX) || undefined : undefined,
    entries: raw.entries.filter((e) => e && typeof e.cardId === 'string' && positive(e.qty)),
    sideboard: Array.isArray(raw.sideboard) ? raw.sideboard.filter((e) => e && typeof e.name === 'string' && positive(e.qty)) : [],
    commanderCardId: formatId === 'COMMANDER' && typeof raw.commanderCardId === 'string' ? raw.commanderCardId : undefined,
    tokenArts: cleanTokenChoices(raw.tokenArts),
  };
}

/**
 * Validates persisted/imported career data. Returns null when the payload is not
 * a usable career save. Isolated from the main game save on purpose.
 */
export function normalizeCareerSave(raw: unknown): CareerSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<CareerSave>;

  if (!input.formatId || !MTG_FORMATS_BY_ID.has(input.formatId)) return null;

  // Free format is gone; Legacy accepts nearly the same cards.
  const formatId: MtgFormatId = input.formatId === 'CASUAL' ? 'LEGACY' : input.formatId;
  const deck = sanitizeDeck(input.deck, formatId);
  if (!deck) return null;
  const otherDecks = (Array.isArray(input.otherDecks) ? input.otherDecks : [])
    .map((d) => sanitizeDeck(d, formatId))
    .filter((d): d is CareerDeckState => d !== null)
    .slice(0, CAREER_DECK_MAX - 1);
  const arenaFormat: ArenaFormat = VALID_ARENA_FORMATS.includes(
    input.arenaFormat as ArenaFormat
  )
    ? (input.arenaFormat as ArenaFormat)
    : '1V1';


  const numberOr = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.round(value))
      : fallback;

  return {
    schemaVersion: CAREER_SCHEMA_VERSION,
    createdAt:
      typeof input.createdAt === 'string'
        ? input.createdAt
        : new Date().toISOString(),
    today: isDay(input.today) ? input.today : undefined,
    dayStart: Math.min(numberOr(input.dayStart, 0), numberOr(input.played, 0)),
    deckRules: numberOr(input.deckRules, 0) || undefined,
    formatId,
    arenaFormat,
    basicDeckId:
      input.basicDeckId === 'AGGRO' ||
      input.basicDeckId === 'MIDRANGE' ||
      input.basicDeckId === 'CONTROL'
        ? input.basicDeckId
        : 'MIDRANGE',
    gold: numberOr(input.gold, CAREER_STARTING_GOLD),
    collection: sanitizeCollection(input.collection),
    deck,
    otherDecks,
    deckSlot: Math.min(numberOr(input.deckSlot, 0), otherDecks.length),
    streak: numberOr(input.streak, 0),
    bestStreak: numberOr(input.bestStreak, 0),
    played: numberOr(input.played, 0),
    wins: numberOr(input.wins, 0),
    losses: numberOr(input.losses, 0),
    recycledGold: numberOr(input.recycledGold, 0),
    trophies: Array.isArray(input.trophies) ? input.trophies : [],
    history: Array.isArray(input.history) ? input.history.slice(0, 100) : [],
    weekKey:
      typeof input.weekKey === 'string' ? input.weekKey : '',
    rngSeed: numberOr(input.rngSeed, 1) || 1,
    rngCursor: numberOr(input.rngCursor, 0),
    events: Array.isArray(input.events) ? input.events : [],
    pendingMatch:
      input.pendingMatch?.mtgFormat === 'CASUAL' ? { ...input.pendingMatch, mtgFormat: formatId } : (input.pendingMatch ?? null),
    marketRotation: numberOr(input.marketRotation, 0),
    lastDailyBonusDate:
      typeof input.lastDailyBonusDate === 'string'
        ? input.lastDailyBonusDate
        : undefined,
    freeBoosterCredits: numberOr(input.freeBoosterCredits, 0),
    bonusNextWinGold: numberOr(input.bonusNextWinGold, 0),
    league: Math.min(CAREER_LEAGUES.length - 1, numberOr(input.league, 0)),
    // Saves from before levels existed start with the XP their record is worth.
    xp: numberOr(input.xp, numberOr(input.wins, 0) * 100 + numberOr(input.losses, 0) * 40),
    claimedLevel: Math.max(1, numberOr(input.claimedLevel, 1)),
    daily: Array.isArray(input.daily?.missions) ? input.daily : undefined,
    stats: { ...EMPTY_CAREER_STATS, ...input.stats },
    claimedAchievements: stringList(input.claimedAchievements),
    album: sanitizeAlbum(input.album),
    claimedAlbum: stringList(input.claimedAlbum),
    mythicPity: numberOr(input.mythicPity, 0),
    bossClearedWeek:
      typeof input.bossClearedWeek === 'string' ? input.bossClearedWeek : undefined,
    fans: numberOr(input.fans, 20),
    season: sanitizeSeason(input.season),
    weekly: Array.isArray(input.weekly?.goals) && typeof input.weekly.weekKey === 'string' ? input.weekly : undefined,
    ...sanitizeDated(input),
    hardness: CAREER_HARDNESS.some((h) => h.id === input.hardness) ? input.hardness : 'NORMAL',
    nemesis: { wins: numberOr(input.nemesis?.wins, 0), losses: numberOr(input.nemesis?.losses, 0) },
    bonds: sanitizeBonds(input.bonds),
    partner: getCareerCastMember(input.partner)?.id,
    tradesDone: stringList(input.tradesDone).slice(0, 40),
    bossesBeaten: stringList(input.bossesBeaten),
    ...sanitizeTower(input),
    tour: normalizeCareerTour(input.tour),
    club: sanitizeClub(input.club),
    recaps: Array.isArray(input.recaps) ? input.recaps.slice(0, 20) : [],
    recapSeen: numberOr(input.recapSeen, 0),
    ...sanitizeMarket(input),
    pvp: sanitizePvp(input.pvp),
    auction: sanitizeAuction(input.auction),
    wishlist: stringList(input.wishlist).slice(0, CAREER_WISH_MAX),
    keep: [...new Set(stringList(input.keep))],
    storyClaimed: stringList(input.storyClaimed),
    cardWins:
      input.cardWins && typeof input.cardWins === 'object'
        ? Object.fromEntries(
            Object.entries(input.cardWins as Record<string, unknown>)
              .map(([k, v]) => [k, numberOr(v, 0)] as const)
              .filter(([, v]) => v > 0)
          )
        : undefined,
    inbox: Array.isArray(input.inbox) ? input.inbox : [],
    editionBoosterCredits:
      input.editionBoosterCredits && typeof input.editionBoosterCredits === 'object'
        ? input.editionBoosterCredits
        : {},
  };
}

export function loadCareerSave(): CareerSave | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return null;
    return normalizeCareerSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Best floor of the career tower, and the record of the separate tower that existed before it. */
export function loadTowerRecord(): { best: number; old: number } {
  const best = loadCareerSave()?.tower?.best ?? 0;
  try {
    const old = Number(JSON.parse(window.localStorage.getItem('scanforge-tower-run-v1') ?? '{}')?.meta?.bestFloor);
    return { best, old: Number.isFinite(old) ? old : 0 };
  } catch {
    return { best, old: 0 };
  }
}

export function saveCareerSave(save: CareerSave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // storage unavailable/quota — keep runtime state
  }
}

export function clearCareerSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CAREER_STORAGE_KEY);
  } catch {
    // ignore
  }
}
