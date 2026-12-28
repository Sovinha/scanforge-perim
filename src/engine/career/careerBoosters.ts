import { CARDS_BY_ID } from '../catalog';
import { getCanonicalSetCode, getCanonicalSetName } from '../cardCanonical';
import { isBasicLandId } from '../collection';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { CardDef, CardTierCap } from '../types';
import { getCareerBoosterPool } from './careerPool';
import { careerRandom } from './careerRng';
import type { CareerBoosterOutcome, CareerBoosterPull } from './careerTypes';

export const CAREER_BOOSTER_DEFAULT_CARDS = 15;

/**
 * Real MTG booster layout (15 cards): 10 commons, 3 uncommons,
 * 1 rare/mythic headliner and 1 foil wildcard slot.
 */
const PACK_COMMONS = 10;
const PACK_UNCOMMONS = 3;
const MYTHIC_UPGRADE_CHANCE = 0.135;
/** Chance a pick prefers an edition the player already owns cards from. */
const OWNED_SET_BIAS = 0.6;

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
    // The booster must come from the chosen edition whenever it has ANY legal
    // local card. Repeat-protection in `pick()` degrades gracefully when the
    // set is smaller than the pack (reuses `list` only as last resort). The
    // global pool is used exclusively for editions with zero local cards.
    if (setPool.length > 0) {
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

  // Editions the player already owns cards from (career collection). Packs
  // gently prefer them so opening boosters helps complete those sets.
  const ownedSetCodes = new Set<string>();
  for (const [cardId, qty] of Object.entries(params.collection)) {
    if (qty <= 0) continue;
    const code = getCanonicalSetCode(cardId)?.toLowerCase();
    if (code) ownedSetCodes.add(code);
  }

  const pick = (list: CardDef[]): CardDef => {
    // Never repeat a card within the same pack when the pool allows it.
    const unused = list.filter((c) => !usedIds.has(c.id));
    const source = unused.length > 0 ? unused : list;
    let candidatePool = source;
    if (ownedSetCodes.size > 0) {
      const ownedSet = source.filter((c) => {
        const code = getCanonicalSetCode(c.id)?.toLowerCase();
        return code ? ownedSetCodes.has(code) : false;
      });
      if (ownedSet.length > 0 && rng() < OWNED_SET_BIAS) {
        candidatePool = ownedSet;
      }
    }
    const idx = Math.floor(rng() * candidatePool.length) % candidatePool.length;
    const card = candidatePool[idx];
    usedIds.add(card.id);
    return card;
  };

  let collection: Record<string, number> = { ...params.collection };
  let goldGained = 0;
  let recycledCount = 0;
  const pulls: CareerBoosterPull[] = [];

  const pushPull = (card: CardDef, foil: boolean): void => {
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
  };

  if (params.cardCount === undefined) {
    // Real 15-card booster: 10 commons + 3 uncommons + 1 rare/mythic + 1 foil wildcard.
    const mythics = pool.filter(
      (c) => c.tierCap === 'MYTHIC' || c.tierCap === 'RELIC'
    );
    const pureRares = pool.filter((c) => c.tierCap === 'RARE');

    for (let i = 0; i < PACK_COMMONS; i += 1) {
      pushPull(pick(commons.length > 0 ? commons : pool), false);
    }
    for (let i = 0; i < PACK_UNCOMMONS; i += 1) {
      pushPull(pick(uncommons.length > 0 ? uncommons : pool), false);
    }

    const upgradedToMythic = mythics.length > 0 && rng() < MYTHIC_UPGRADE_CHANCE;
    const headlinerPool = upgradedToMythic
      ? mythics
      : pureRares.length > 0
        ? pureRares
        : rares.length > 0
          ? rares
          : pool;
    pushPull(
      pick(headlinerPool.length > 0 ? headlinerPool : pool),
      rng() < 0.12
    );

    // Foil wildcard slot: any legal card, always foil.
    pushPull(pick(pool), true);
  } else {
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

      pushPull(pick(tierPool.length > 0 ? tierPool : pool), rng() < foilChance);
    }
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
