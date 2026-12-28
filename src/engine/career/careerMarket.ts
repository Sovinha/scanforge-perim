import type { CardTierCap } from '../types';
import { getMaxCopiesForCard, getRecycleGoldForCard } from './careerBoosters';
import { isBasicLandId } from '../collection';
import { bookCareerGold } from './careerSeason';
import { getCareerCardPool } from './careerPool';
import { careerRandom } from './careerRng';
import { SETS_INDEX, type SetIndexEntry } from '../fullCatalog';
import { getEditionBoosterProfile, isCareerBoosterEdition } from './careerEditions';
import type { CareerSave } from './careerTypes';

export const CAREER_MARKET_OFFER_COUNT = 6;
export const CAREER_MARKET_REFRESH_COST = 40;

/** Gold price of a card in the career market, by rarity tier. */
const PRICE_BY_TIER: Record<CardTierCap, number> = {
  COMMON: 20,
  UNCOMMON: 40,
  RARE: 110,
  MYTHIC: 200,
  RELIC: 280,
};

export interface CareerMarketOffer {
  offerId: string;
  cardId: string;
  name: string;
  rarity: CardTierCap;
  price: number;
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic rotating card offers (6) drawn from the format-legal, supported
 * career pool. Offers rotate weekly and on manual refresh, and never consume the
 * shared gameplay RNG cursor.
 */
export function getCareerMarketOffers(save: CareerSave): CareerMarketOffer[] {
  const pool = getCareerCardPool(save.formatId).filter(
    (card) => card.type !== 'LAND'
  );
  if (pool.length === 0) return [];

  const rotation = save.marketRotation ?? 0;
  const seed =
    (save.rngSeed ^ hashString(save.weekKey) ^ Math.imul(rotation + 1, 0x9e3779b1)) >>>
    0;

  const picked: typeof pool = [];
  const used = new Set<string>();
  const count = Math.min(CAREER_MARKET_OFFER_COUNT, pool.length);
  let cursor = 0;

  while (picked.length < count && cursor < pool.length * 4) {
    const roll = careerRandom(seed, cursor++);
    const card = pool[Math.floor(roll * pool.length) % pool.length];
    if (used.has(card.id)) continue;
    used.add(card.id);
    picked.push(card);
  }

  return picked.map((card, index) => {
    const base = PRICE_BY_TIER[card.tierCap] ?? 25;
    const variance = Math.floor(careerRandom(seed, 1000 + index) * 11);
    return {
      offerId: `market-${save.weekKey}-${rotation}-${card.id}`,
      cardId: card.id,
      name: card.name,
      rarity: card.tierCap,
      price: base + variance,
    };
  });
}

export interface CareerMarketBuyResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
  offer?: CareerMarketOffer;
}

export function buyCareerMarketOffer(
  save: CareerSave,
  offerId: string
): CareerMarketBuyResult {
  const offer = getCareerMarketOffers(save).find((o) => o.offerId === offerId);
  if (!offer) {
    return { ok: false, error: 'Esta oferta não está mais disponível.' };
  }
  if (save.gold < offer.price) {
    return {
      ok: false,
      error: `Gold insuficiente (${offer.price}G).`,
    };
  }
  const maxCopies = getMaxCopiesForCard(offer.cardId, save.formatId);
  const owned = save.collection[offer.cardId] ?? 0;
  if (owned >= maxCopies) {
    return {
      ok: false,
      error: `Você já possui o máximo de ${maxCopies} cópia(s) de ${offer.name}.`,
    };
  }

  return {
    ok: true,
    offer,
    save: bookCareerGold(
      {
        ...save,
        gold: save.gold - offer.price,
        collection: { ...save.collection, [offer.cardId]: owned + 1 },
      },
      'MARKET',
      -offer.price
    ),
  };
}

/** Copies that can be sold: whatever the deck, sideboard and command zone do not use. */
export function getCareerSpareCopies(save: CareerSave, cardId: string): number {
  if (isBasicLandId(cardId)) return 0;
  const main = save.deck.entries.find((e) => e.cardId === cardId)?.qty ?? 0;
  const side = save.deck.sideboard.reduce((n, e) => n + (e.cardId === cardId ? e.qty : 0), 0);
  const command = save.deck.commanderCardId === cardId ? 1 : 0;
  return Math.max(0, (save.collection[cardId] ?? 0) - main - side - command);
}

export function sellCareerCard(save: CareerSave, cardId: string, qty = 1): CareerSave {
  const sold = Math.min(Math.floor(qty), getCareerSpareCopies(save, cardId));
  if (sold <= 0) return save;
  const gold = sold * getRecycleGoldForCard(cardId);
  const collection = { ...save.collection, [cardId]: save.collection[cardId] - sold };
  if (collection[cardId] <= 0) delete collection[cardId];
  return bookCareerGold({ ...save, gold: save.gold + gold, collection }, 'SALES', gold);
}

export interface CareerMarketRefreshResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
}

export function refreshCareerMarket(save: CareerSave): CareerMarketRefreshResult {
  if (save.gold < CAREER_MARKET_REFRESH_COST) {
    return {
      ok: false,
      error: `Gold insuficiente (${CAREER_MARKET_REFRESH_COST}G para renovar as ofertas).`,
    };
  }
  return {
    ok: true,
    save: bookCareerGold(
      {
        ...save,
        gold: save.gold - CAREER_MARKET_REFRESH_COST,
        marketRotation: (save.marketRotation ?? 0) + 1,
      },
      'MARKET',
      -CAREER_MARKET_REFRESH_COST
    ),
  };
}

export const CAREER_BOOSTER_OFFER_COUNT = 5;

export interface CareerBoosterOffer {
  offerId: string;
  setCode: string;
  setName: string;
  basePrice: number;
  discountPct: number;
  price: number;
}

/**
 * Balcão de Boosters: 5 edições aleatórias (determinísticas por semana e
 * rotação) com 10 a 30% de desconto sobre o preço do booster daquela edição.
 */
export function getCareerBoosterOffers(save: CareerSave): CareerBoosterOffer[] {
  const pool = SETS_INDEX.filter((s) => isCareerBoosterEdition(s));
  if (pool.length === 0) return [];
  const rotation = save.marketRotation ?? 0;
  const seed =
    (save.rngSeed ^ hashString(save.weekKey + ':boosters') ^ Math.imul(rotation + 1, 0x85ebca6b)) >>> 0;
  const picked: SetIndexEntry[] = [];
  const usedCodes = new Set<string>();
  let cursor = 0;
  while (picked.length < CAREER_BOOSTER_OFFER_COUNT && cursor < pool.length * 4) {
    const roll = careerRandom(seed, cursor++);
    const entry = pool[Math.floor(roll * pool.length) % pool.length];
    if (usedCodes.has(entry.code)) continue;
    usedCodes.add(entry.code);
    picked.push(entry);
  }
  return picked.map((entry, index) => {
    const basePrice = getEditionBoosterProfile(entry).price;
    const discountPct = 10 + Math.floor(careerRandom(seed, 2000 + index) * 21);
    const price = Math.max(10, Math.round(basePrice * (1 - discountPct / 100)));
    return {
      offerId: `bmarket-${save.weekKey}-${rotation}-${entry.code}`,
      setCode: entry.code,
      setName: entry.name,
      basePrice,
      discountPct,
      price,
    };
  });
}

export interface CareerBoosterOfferBuyResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
  setCode?: string;
  setName?: string;
}

/** Compra um booster do balcão e credita 1 abertura daquela edição. */
export function buyCareerBoosterOffer(save: CareerSave, offerId: string): CareerBoosterOfferBuyResult {
  const offer = getCareerBoosterOffers(save).find((o) => o.offerId === offerId);
  if (!offer) return { ok: false, error: 'Oferta não disponível.' };
  if (save.gold < offer.price) {
    return { ok: false, error: `Gold insuficiente (${offer.price}G).` };
  }
  const credits = { ...(save.editionBoosterCredits ?? {}) };
  credits[offer.setCode] = (credits[offer.setCode] ?? 0) + 1;
  return {
    ok: true,
    setCode: offer.setCode,
    setName: offer.setName,
    save: bookCareerGold(
      { ...save, gold: save.gold - offer.price, editionBoosterCredits: credits },
      'BOOSTERS',
      -offer.price
    ),
  };
}