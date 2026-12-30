import { createUpgradeFinder, getCardPower, TIER_BASE, type DeckSwap } from '../deckRating';
import { CARDS_BY_ID } from '../catalog';
import type { CardDef, CardTierCap } from '../types';
import { getMaxCopiesForCard, getRecycleGoldForCard } from './careerBoosters';
import { isBasicLandId } from '../collection';
import { bookCareerGold } from './careerSeason';
import { isCardComplete } from '../cardIntake';
import { getCareerNewCardPool } from './careerPool';
import { careerRandom } from './careerRng';
import { SETS_INDEX, type SetIndexEntry } from '../fullCatalog';
import { getCareerEditions, getEditionBoosterProfile } from './careerEditions';
import { CAREER_WEEKDAYS, getCareerWeekday } from './careerCalendar';
import { CAREER_CAST } from './careerCast';
import type { CareerMarketStock, CareerSave } from './careerTypes';

export const CAREER_MARKET_OFFER_COUNT = 6;
export const CAREER_MARKET_REFRESH_COST = 40;

/** Share taken off the card of the day, and on Wednesdays, the day of the fair. */
export const CAREER_FAIR_DISCOUNT = 0.5;
export const CAREER_DAILY_DISCOUNT = 0.3;
export const CAREER_WISH_MAX = 3;
/** Chance of a wished card taking one of the shelves of a new batch. */
const WISH_CHANCE = 0.4;

/** Gold price of an average card of each rarity. */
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
  stock: number;
  takenBy?: string;
  /** Price without the discount, on the card of the day. */
  fullPrice?: number;
}

/** Rarity sets the price and strength moves it: from 25% off to 35% more. */
export function getCareerCardPrice(card: CardDef): number {
  const strength = 1 + (getCardPower(card) - TIER_BASE[card.tierCap]) * 0.03;
  return Math.round(PRICE_BY_TIER[card.tierCap] * Math.max(0.75, Math.min(1.35, strength)));
}

const isFull = (save: CareerSave, cardId: string) => (save.collection[cardId] ?? 0) >= getMaxCopiesForCard(cardId, save.formatId);

/** What one more copy of a card would do for the deck. A copy already on the bench needs no buying. */
export function getCareerUpgradeFinder(save: CareerSave): (card: CardDef) => DeckSwap | null {
  const find = createUpgradeFinder(save.deck.entries, save.deck.commanderCardId);
  return (card) => (isFull(save, card.id) || getCareerSpareCopies(save, card.id) > 0 ? null : find(card));
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Weekly shelves: two cards that improve the deck, maybe a wished one, and the rest at random. */
function drawOffers(save: CareerSave, pool: ReadonlyArray<CardDef>, taken?: string): CareerMarketStock[] {
  const seed = (save.rngSeed ^ hashString(save.weekKey) ^ Math.imul((save.marketRotation ?? 0) + 1, 0x9e3779b1)) >>> 0;
  const upgrade = getCareerUpgradeFinder(save);
  const open = pool.filter((c) => c.id !== taken);
  const useful = open.filter((c) => upgrade(c));
  // One of the two is within reach of a short purse.
  const cheap = useful.filter((c) => c.tierCap === 'COMMON' || c.tierCap === 'UNCOMMON');
  const wished = careerRandom(seed, 77) < WISH_CHANCE ? open.filter((c) => save.wishlist?.includes(c.id) && !isFull(save, c.id)) : [];
  const picked: CardDef[] = [];
  for (let slot = 0; slot < CAREER_MARKET_OFFER_COUNT; slot += 1) {
    const from = [useful, cheap, wished][slot]?.filter((c) => !picked.includes(c)) ?? [];
    const left = from.length > 0 ? from : open.filter((c) => !picked.includes(c));
    if (left.length === 0) break;
    picked.push(left[Math.floor(careerRandom(seed, slot) * left.length) % left.length]);
  }
  return picked.map((card) => ({
    cardId: card.id,
    price: getCareerCardPrice(card),
    stock: Math.min(getMaxCopiesForCard(card.id, save.formatId), card.tierCap === 'COMMON' || card.tierCap === 'UNCOMMON' ? 2 : 1),
  }));
}

/** One discounted copy a day, more often than not something the deck wants. */
function drawDaily(save: CareerSave, pool: ReadonlyArray<CardDef>, key: string, offers: ReadonlyArray<CareerMarketStock>) {
  const seed = (save.rngSeed ^ hashString(`${key}:daily`)) >>> 0;
  const open = pool.filter((c) => !isFull(save, c.id) && !offers.some((o) => o.cardId === c.id));
  const upgrade = getCareerUpgradeFinder(save);
  const useful = careerRandom(seed, 0) < 0.6 ? open.filter((c) => upgrade(c)) : [];
  const from = useful.length > 0 ? useful : open;
  if (from.length === 0) return undefined;
  const card = from[Math.floor(careerRandom(seed, 1) * from.length) % from.length];
  const fullPrice = getCareerCardPrice(card);
  return { key, cardId: card.id, fullPrice, price: Math.round(fullPrice * (1 - (key && getCareerWeekday(key) === CAREER_WEEKDAYS.FAIR ? CAREER_FAIR_DISCOUNT : CAREER_DAILY_DISCOUNT))), stock: 1 };
}

/** Other people shop here too: on half of the days one of them takes a copy home. */
function rivalShopping(save: CareerSave, offers: CareerMarketStock[], day: string): CareerMarketStock[] {
  const seed = (save.rngSeed ^ hashString(`${day}:rival`)) >>> 0;
  const open = offers.filter((o) => o.stock > 0);
  if (open.length === 0 || careerRandom(seed, 0) >= 0.5) return offers;
  const target = open[Math.floor(careerRandom(seed, 1) * open.length)];
  const buyer = CAREER_CAST[Math.floor(careerRandom(seed, 2) * CAREER_CAST.length)];
  return offers.map((o) => (o === target ? { ...o, stock: o.stock - 1, takenBy: buyer.name } : o));
}

/** Restocks the shelves when the week, the paid rotation or the day changed. */
export function stockCareerMarket(save: CareerSave): CareerSave {
  const key = `${save.weekKey}-${save.marketRotation ?? 0}`;
  const day = save.daily?.dayKey ?? '';
  const { market } = save;
  const sameWeek = market?.key === key;
  const sameDay = market?.daily?.key === day;
  if (sameWeek && sameDay) return save;
  const pool = getCareerNewCardPool(save.formatId).filter((c) => c.type !== 'LAND').sort((a, b) => a.id.localeCompare(b.id));
  const today = sameDay ? market.daily : undefined;
  const shelves = sameWeek ? market.offers : drawOffers(save, pool, today?.cardId);
  const daily = today ?? drawDaily(save, pool, day, shelves);
  // A day with nothing to discount is still a day already drawn.
  if (sameWeek && !daily && !market.daily) return save;
  // Once a day: the deal of the day is what marks it as already seen.
  const offers = sameWeek && !sameDay && daily ? rivalShopping(save, shelves, day) : shelves;
  return { ...save, market: { key, offers, daily } };
}

const toOffer = (offerId: string, { cardId, price, stock, takenBy }: CareerMarketStock, fullPrice?: number): CareerMarketOffer[] => {
  const card = CARDS_BY_ID.get(cardId);
  // A shelf stocked before the rule changed doesn't sell what the table can't run.
  return card && isCardComplete(card) ? [{ offerId, cardId, name: card.name, rarity: card.tierCap, price, stock, takenBy, fullPrice }] : [];
};

export function getCareerMarketOffers(save: CareerSave): CareerMarketOffer[] {
  const { market } = stockCareerMarket(save);
  return market?.offers.flatMap((item) => toOffer(`market-${market.key}-${item.cardId}`, item)) ?? [];
}

export function getCareerDailyDeal(save: CareerSave): CareerMarketOffer | undefined {
  const daily = stockCareerMarket(save).market?.daily;
  return daily && toOffer(`daily-${daily.key}-${daily.cardId}`, daily, daily.fullPrice)[0];
}

export interface CareerWish {
  card: CardDef;
  price: number;
  owned: number;
  full: boolean;
  offer?: CareerMarketOffer;
}

export function getCareerWishes(save: CareerSave): CareerWish[] {
  const deal = getCareerDailyDeal(save);
  const onSale = [...(deal ? [deal] : []), ...getCareerMarketOffers(save)].filter((o) => o.stock > 0);
  return (save.wishlist ?? []).flatMap((id) => {
    const card = CARDS_BY_ID.get(id);
    if (!card) return [];
    const offer = onSale.find((o) => o.cardId === id);
    return [{ card, price: offer?.price ?? getCareerCardPrice(card), owned: save.collection[id] ?? 0, full: isFull(save, id), offer }];
  });
}

/** Adds or removes a wish. Returns the same save when the list is full or the card cannot be sold. */
export function toggleCareerWish(save: CareerSave, cardId: string): CareerSave {
  const list = save.wishlist ?? [];
  if (list.includes(cardId)) return { ...save, wishlist: list.filter((id) => id !== cardId) };
  if (list.length >= CAREER_WISH_MAX || isFull(save, cardId)) return save;
  const card = getCareerNewCardPool(save.formatId).find((c) => c.id === cardId);
  return card && card.type !== 'LAND' ? { ...save, wishlist: [...list, cardId] } : save;
}

export function toggleCareerKeep(save: CareerSave, cardId: string): CareerSave {
  const list = save.keep ?? [];
  return { ...save, keep: list.includes(cardId) ? list.filter((id) => id !== cardId) : [...list, cardId] };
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
  const deal = getCareerDailyDeal(save);
  const isDeal = deal?.offerId === offerId;
  const offer = isDeal ? deal : getCareerMarketOffers(save).find((o) => o.offerId === offerId);
  if (!offer) {
    return { ok: false, error: 'Esta oferta não está mais disponível.' };
  }
  if (offer.stock <= 0) return { ok: false, error: `${offer.name} já foi vendida.` };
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

  const market = stockCareerMarket(save).market!;
  const sellOne = <T extends CareerMarketStock>(item: T): T => (item.cardId === offer.cardId ? { ...item, stock: item.stock - 1 } : item);
  return {
    ok: true,
    offer,
    save: bookCareerGold(
      {
        ...save,
        market: isDeal ? { ...market, daily: market.daily && sellOne(market.daily) } : { ...market, offers: market.offers.map(sellOne) },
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

/** Spare copies the player agreed to part with: protected cards stay. */
export function getCareerSellableCopies(save: CareerSave, cardId: string): number {
  return save.keep?.includes(cardId) ? 0 : getCareerSpareCopies(save, cardId);
}

export interface CareerDuplicateSale {
  rows: Array<{ card: CardDef; qty: number }>;
  cards: number;
  gold: number;
}

/** Repeated commons and uncommons nobody uses. One copy of each always stays. */
export function getCareerDuplicateSale(save: CareerSave): CareerDuplicateSale {
  const rows = Object.entries(save.collection).flatMap(([id, owned]) => {
    const card = CARDS_BY_ID.get(id);
    if (!card || (card.tierCap !== 'COMMON' && card.tierCap !== 'UNCOMMON') || save.wishlist?.includes(id)) return [];
    const qty = Math.min(getCareerSellableCopies(save, id), owned - 1);
    return qty > 0 ? [{ card, qty }] : [];
  });
  return {
    rows: rows.sort((a, b) => getCardPower(b.card) - getCardPower(a.card) || a.card.name.localeCompare(b.card.name)),
    cards: rows.reduce((n, r) => n + r.qty, 0),
    gold: rows.reduce((n, r) => n + r.qty * getRecycleGoldForCard(r.card.id), 0),
  };
}

export const sellCareerDuplicates = (save: CareerSave): CareerSave =>
  getCareerDuplicateSale(save).rows.reduce((next, { card, qty }) => sellCareerCard(next, card.id, qty), save);

export function sellCareerCard(save: CareerSave, cardId: string, qty = 1): CareerSave {
  const sold = Math.min(Math.floor(qty), getCareerSellableCopies(save, cardId));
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
    save: stockCareerMarket(
      bookCareerGold(
        {
          ...save,
          gold: save.gold - CAREER_MARKET_REFRESH_COST,
          marketRotation: (save.marketRotation ?? 0) + 1,
        },
        'MARKET',
        -CAREER_MARKET_REFRESH_COST
      )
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
  const pool = getCareerEditions(save.formatId);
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