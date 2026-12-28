import { CARDS_BY_ID } from '../catalog';
import { getCanonicalSetCode, getCanonicalSetName } from '../cardCanonical';
import { isBasicLandId } from '../collection';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { CardDef, CardTierCap } from '../types';
import type { CareerPackCard } from './careerEditions';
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

/**
 * What a spare copy is worth, sold or recycled. Kept under the price of the cheapest
 * discounted booster, so opening packs to sell the cards never turns a profit.
 */
const RECYCLE_GOLD_BY_TIER: Record<CardTierCap, number> = {
  COMMON: 1,
  UNCOMMON: 3,
  RARE: 12,
  MYTHIC: 30,
  RELIC: 40,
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
  /** Exact pack already rolled by `prepareEditionBooster` from the full edition. */
  pack?: CareerPackCard[];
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
  let fillerPool: CardDef[] = [];
  let setName = params.setName;

  if (requestedSet) {
    const setPool = basePool.filter(
      (card) => getCanonicalSetCode(card.id)?.toLowerCase() === requestedSet
    );
    // Packs come from the chosen edition whenever it can fill them. Editions
    // smaller than the pack still roll FROM the edition (respecting the format
    // copy cap per card), and only the remaining slots are padded with
    // circuit-pool cards — a pack must never come out all-identical. Editions
    // with zero local cards fall back to the full circuit pool.
    if (setPool.length >= cardCount) {
      pool = setPool;
      setName = setName ?? getCanonicalSetName(setPool[0].id);
    } else if (setPool.length > 0) {
      pool = setPool;
      setName = setName ?? getCanonicalSetName(setPool[0].id);
      const setIds = new Set(setPool.map((c) => c.id));
      fillerPool = basePool.filter((c) => !setIds.has(c.id));
    }
  }

  const edition = requestedSet
    ? {
        setCode: requestedSet,
        setName: setName ?? requestedSet.toUpperCase(),
      }
    : {};

  if (pool.length === 0 && !params.pack) {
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
  const pickCounts = new Map<string, number>();

  // Editions the player already owns cards from (career collection). Packs
  // gently prefer them so opening boosters helps complete those sets.
  const ownedSetCodes = new Set<string>();
  for (const [cardId, qty] of Object.entries(params.collection)) {
    if (qty <= 0) continue;
    const code = getCanonicalSetCode(cardId)?.toLowerCase();
    if (code) ownedSetCodes.add(code);
  }

  const pick = (list: CardDef[]): CardDef => {
    // Per-card copy cap inside a single pack (format maxCopies: 4, or 1 in
    // singleton formats) — a small-edition pack can repeat a card, but never
    // beyond the legal playset count.
    const capOf = (c: CardDef): number => {
      if (isBasicLandId(c.id)) return Number.POSITIVE_INFINITY;
      return MTG_FORMATS_BY_ID.get(params.formatId)?.maxCopies ?? 4;
    };
    const underCap = (candidates: CardDef[]): CardDef[] =>
      candidates.filter((c) => (pickCounts.get(c.id) ?? 0) < capOf(c));

    const chooseFrom = (candidates: CardDef[]): CardDef | null => {
      if (candidates.length === 0) return null;
      const unused = candidates.filter((c) => !usedIds.has(c.id));
      const source = unused.length > 0 ? unused : candidates;
      const idx = Math.floor(rng() * source.length) % source.length;
      const card = source[idx];
      usedIds.add(card.id);
      pickCounts.set(card.id, (pickCounts.get(card.id) ?? 0) + 1);
      return card;
    };

    // 1) Preferred list (edition pool or tier sublist), no repeats first.
    const chosen =
      chooseFrom(underCap(list.filter((c) => !usedIds.has(c.id)))) ??
      chooseFrom(underCap(list));
    if (chosen) return chosen;

    // 2) Small-edition padding: circuit-pool cards not in the edition.
    if (fillerPool.length > 0) {
      const chosenFiller =
        chooseFrom(underCap(fillerPool.filter((c) => !usedIds.has(c.id)))) ??
        chooseFrom(underCap(fillerPool));
      if (chosenFiller) return chosenFiller;
    }

    // 3) Absolute last resort (degenerate pools): allow repeats.
    const idx = Math.floor(rng() * list.length) % list.length;
    const card = list[idx];
    usedIds.add(card.id);
    pickCounts.set(card.id, (pickCounts.get(card.id) ?? 0) + 1);
    return card;
  };

  let collection: Record<string, number> = { ...params.collection };
  let goldGained = 0;
  let recycledCount = 0;
  const pulls: CareerBoosterPull[] = [];
  const fillerIds = new Set(fillerPool.map((c) => c.id));

  const pushPull = (
    card: Pick<CardDef, 'id' | 'name' | 'tierCap'>,
    foil: boolean,
    imageUrl?: string
  ): void => {
    const isNew = (collection[card.id] ?? 0) === 0;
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
      isNew,
      imageUrl,
      // When a small edition is padded with circuit-pool cards, mark the
      // origin so the UI can label them honestly ("Circuito").
      fromEdition: params.pack || fillerIds.size === 0 ? true : !fillerIds.has(card.id),
    });
  };

  if (params.pack) {
    for (const card of params.pack) {
      pushPull({ id: card.cardId, name: card.name, tierCap: card.rarity }, card.foil, card.imageUrl);
    }
    // Moves the stream far enough that the next pack is a different draw.
    cursor += 997;
  } else if (params.cardCount === undefined) {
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
