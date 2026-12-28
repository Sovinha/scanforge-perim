import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { ArenaFormat } from '../arenaDuel';
import {
  CAREER_SCHEMA_VERSION,
  CAREER_STARTING_GOLD,
  CAREER_STORAGE_KEY,
} from './careerLogic';
import type { CareerSave } from './careerTypes';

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

/**
 * Validates persisted/imported career data. Returns null when the payload is not
 * a usable career save. Isolated from the main game save on purpose.
 */
export function normalizeCareerSave(raw: unknown): CareerSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<CareerSave>;

  if (!input.formatId || !MTG_FORMATS_BY_ID.has(input.formatId)) return null;
  if (
    !input.deck ||
    typeof input.deck !== 'object' ||
    !Array.isArray(input.deck.entries)
  ) {
    return null;
  }

  const formatId = input.formatId as MtgFormatId;
  const arenaFormat: ArenaFormat = VALID_ARENA_FORMATS.includes(
    input.arenaFormat as ArenaFormat
  )
    ? (input.arenaFormat as ArenaFormat)
    : '1V1';

  const entries = input.deck.entries.filter(
    (e) =>
      e &&
      typeof e.cardId === 'string' &&
      typeof e.qty === 'number' &&
      Number.isFinite(e.qty) &&
      e.qty > 0
  );
  const sideboard = Array.isArray(input.deck.sideboard)
    ? input.deck.sideboard.filter(
        (e) =>
          e &&
          typeof e.name === 'string' &&
          typeof e.qty === 'number' &&
          Number.isFinite(e.qty) &&
          e.qty > 0
      )
    : [];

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
    deck: {
      entries,
      sideboard,
      commanderCardId:
        typeof input.deck.commanderCardId === 'string'
          ? input.deck.commanderCardId
          : undefined,
    },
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
    pendingMatch: input.pendingMatch ?? null,
    marketRotation: numberOr(input.marketRotation, 0),
    lastDailyBonusDate:
      typeof input.lastDailyBonusDate === 'string'
        ? input.lastDailyBonusDate
        : undefined,
    freeBoosterCredits: numberOr(input.freeBoosterCredits, 0),
    bonusNextWinGold: numberOr(input.bonusNextWinGold, 0),
    fans: numberOr(input.fans, 20),
    season: input.season ?? undefined,
    contract: input.contract ?? undefined,
    inbox: Array.isArray(input.inbox) ? input.inbox.slice(0, 30) : [],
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
