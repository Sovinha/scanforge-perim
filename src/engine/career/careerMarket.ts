import type { CardTierCap } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { getCareerCardPool } from './careerPool';
import { careerRandom } from './careerRng';
import { SETS_INDEX, type SetIndexEntry } from '../fullCatalog';
import type { CareerSave } from './careerTypes';

export const CAREER_MARKET_OFFER_COUNT = 6;
export const CAREER_MARKET_REFRESH_COST = 100;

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

export const CAREER_BOOSTER_OFFER_COUNT = 5;

export interface CareerBoosterOffer {
  offerId: string;
  setCode: string;
  setName: string;
  basePrice: number;
  discountPct: number;
  price: number;
}

function boosterBasePrice(entry: SetIndexEntry): number {
  if (entry.setType === 'masters' || entry.setType === 'draft_innovation') return 75;
  if (entry.year <= 1995) return 90;
  if (entry.setType === 'commander') return 65;
  return 45;
}

/**
 * Balc?o de Boosters: 5 edi??es aleat?rias (determin?sticas por semana/
 * rota??o) com promo??es de 10?30% sobre o pre?o base do booster.
 */
export function getCareerBoosterOffers(save: CareerSave): CareerBoosterOffer[] {
  const pool = SETS_INDEX.filter((s) => s.isMainOrUb && s.cardCount >= 40);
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
    const basePrice = boosterBasePrice(entry);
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

/** Compra um booster do balc?o e credita 1 abertura gr?tis daquela edi??o. */
export function buyCareerBoosterOffer(save: CareerSave, offerId: string): CareerBoosterOfferBuyResult {
  const offer = getCareerBoosterOffers(save).find((o) => o.offerId === offerId);
  if (!offer) return { ok: false, error: 'Oferta n?o dispon?vel.' };
  if (save.gold < offer.price) {
    return { ok: false, error: `Gold insuficiente (${offer.price}G).` };
  }
  const credits = { ...(save.editionBoosterCredits ?? {}) };
  credits[offer.setCode] = (credits[offer.setCode] ?? 0) + 1;
  return {
    ok: true,
    setCode: offer.setCode,
    setName: offer.setName,
    save: { ...save, gold: save.gold - offer.price, editionBoosterCredits: credits },
  };
}