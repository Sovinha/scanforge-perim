import { CARDS_BY_ID } from '../catalog';
import { getCanonicalSetCode, getCanonicalSetName } from '../cardCanonical';
import { isBasicLandId } from '../collection';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { CardDef, CardTierCap } from '../types';
import { getCareerBoosterPool } from './careerPool';
import { careerRandom } from './careerRng';
import type { CareerBoosterOutcome, CareerBoosterPull } from './careerTypes';

export const CAREER_BOOSTER_DEFAULT_CARDS = 5;

/** Gold refunded when a pulled copy exceeds the format's copy limit. */
const RECYCLE_GOLD_BY_TIER: Record<CardTierCap, number> = {
  COMMON: 2,
  UNCOMMON: 4,
  RARE: 10,
  MYTHIC: 20,
  RELIC: 30,
};

export function getRecycleGoldForCard(cardId: string): number {
  const card = CARDS_BY_ID.get(cardId);
  return card ? RECYCLE_GOLD_BY_TIER[card.tierCap] : 1;
}

export function getMaxCopiesForCard(
  cardId: string,
  formatId: MtgFormatId
): number {
  if (isBasicLandId(cardId)) return Number.POSITIVE_INFINITY;
  return MTG_FORMATS_BY_ID.get(formatId)?.maxCopies ?? 4;
}

export interface ApplyCareerPullResult {
  collection: Record<string, number>;
  added: boolean;
  recycled: boolean;
  recycledGold: number;
}

/**
 * Adds a single copy to the isolated career collection, or recycles it into Gold
 * when the format copy limit (4, or 1 in singleton formats) is already reached.
 */
export function applyCareerPullToCollection(
  collection: Readonly<Record<string, number>>,
  cardId: string,
  formatId: MtgFormatId
): ApplyCareerPullResult {
  const maxCopies = getMaxCopiesForCard(cardId, formatId);
  const owned = collection[cardId] ?? 0;

  if (owned < maxCopies) {
    return {
      collection: { ...collection, [cardId]: owned + 1 },
      added: true,
      recycled: false,
      recycledGold: 0,
    };
  }

  return {
    collection: { ...collection },
    added: false,
    recycled: true,
    recycledGold: getRecycleGoldForCard(cardId),
  };
}

export interface OpenCareerBoosterParams {
  formatId: MtgFormatId;
  collection: Readonly<Record<string, number>>;
  rngSeed: number;
  rngCursor: number;
  cardCount?: number;
  foilChance?: number;
  /** Guarantees the last slot is a Rare/Mythic/Relic when available. */
  forcedRareLastSlot?: boolean;
  /**
   * Edition (Scryfall set code) to open. Cards pulled come from this set when
   * it has legal local cards in the format; otherwise the career pool is used.
   */
  setCode?: string;
  setName?: string;
}

/**
 * Rolls a career booster using only format-legal cards (banlist enforced) and
 * merges pulls into the isolated collection, recycling excess copies into Gold.
 */
export function openCareerBooster(
  params: OpenCareerBoosterParams
): CareerBoosterOutcome {
  const basePool = getCareerBoosterPool(params.formatId);
  const cardCount = Math.max(
    1,
    Math.floor(params.cardCount ?? CAREER_BOOSTER_DEFAULT_CARDS)
  );
  const requestedSet = params.setCode?.trim().toLowerCase() || undefined;
  let pool = basePool;
  let setName = params.setName;

  if (requestedSet) {
    const setPool = basePool.filter(
      (card) => getCanonicalSetCode(card.id)?.toLowerCase() === requestedSet
    );
    // An edition needs at least one full pack of DISTINCT legal cards; otherwise
    // opening it would roll the same 1–2 cards over and over ("all identical").
    if (setPool.length >= cardCount) {
      pool = setPool;
      setName = setName ?? getCanonicalSetName(setPool[0].id);
    }
  }

  const edition = requestedSet
    ? {
        setCode: requestedSet,
        setName: setName ?? requestedSet.toUpperCase(),
      }
    : {};

  if (pool.length === 0) {
    return {
      pulls: [],
      collection: { ...params.collection },
      goldGained: 0,
      recycledCount: 0,
      rngSeed: params.rngSeed,
      rngCursor: params.rngCursor,
      ...edition,
    };
  }

  const commons = pool.filter((c) => c.tierCap === 'COMMON');
  const uncommons = pool.filter((c) => c.tierCap === 'UNCOMMON');
  const rares = pool.filter(
    (c) =>
      c.tierCap === 'RARE' || c.tierCap === 'MYTHIC' || c.tierCap === 'RELIC'
  );

  let cursor = params.rngCursor;
  const rng = () => careerRandom(params.rngSeed, cursor++);
  const usedIds = new Set<string>();
  const pick = (list: CardDef[]): CardDef => {
    // Never repeat a card within the same pack when the pool allows it.
    const unused = list.filter((c) => !usedIds.has(c.id));
    const source = unused.length > 0 ? unused : list;
    const idx = Math.floor(rng() * source.length) % source.length;
    const card = source[idx];
    usedIds.add(card.id);
    return card;
  };

  let collection: Record<string, number> = { ...params.collection };
  let goldGained = 0;
  let recycledCount = 0;
  const pulls: CareerBoosterPull[] = [];
  const foilChance = params.foilChance ?? 0.08;
  const forceRareLast = params.forcedRareLastSlot ?? true;

  for (let i = 0; i < cardCount; i += 1) {
    const isLast = i === cardCount - 1;
    const roll = rng();
    let tierPool: CardDef[];

    if (isLast && forceRareLast && rares.length > 0) {
      tierPool = rares;
    } else if (roll < 0.62 && commons.length > 0) {
      tierPool = commons;
    } else if (roll < 0.9 && uncommons.length > 0) {
      tierPool = uncommons;
    } else {
      tierPool = pool;
    }

    const card = pick(tierPool.length > 0 ? tierPool : pool);
    const foil = rng() < foilChance;

    const applied = applyCareerPullToCollection(
      collection,
      card.id,
      params.formatId
    );
    collection = applied.collection;
    goldGained += applied.recycledGold;
    if (applied.recycled) recycledCount += 1;

    pulls.push({
      cardId: card.id,
      name: card.name,
      rarity: card.tierCap,
      foil,
      recycled: applied.recycled,
      recycledGold: applied.recycledGold,
    });
  }

  return {
    pulls,
    collection,
    goldGained,
    recycledCount,
    rngSeed: params.rngSeed,
    rngCursor: cursor,
    ...edition,
  };
}
