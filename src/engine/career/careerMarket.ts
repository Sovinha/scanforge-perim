import type { CardTierCap } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { getCareerCardPool } from './careerPool';
import { careerRandom } from './careerRng';
import type { CareerSave } from './careerTypes';

export const CAREER_MARKET_OFFER_COUNT = 6;
export const CAREER_MARKET_REFRESH_COST = 15;

/** Gold price of a card in the career market, by rarity tier. */
const PRICE_BY_TIER: Record<CardTierCap, number> = {
  COMMON: 20,
  UNCOMMON: 35,
  RARE: 80,
  MYTHIC: 140,
  RELIC: 220,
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
    save: {
      ...save,
      gold: save.gold - offer.price,
      collection: { ...save.collection, [offer.cardId]: owned + 1 },
    },
  };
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
    save: {
      ...save,
      gold: save.gold - CAREER_MARKET_REFRESH_COST,
      marketRotation: (save.marketRotation ?? 0) + 1,
    },
  };
}
