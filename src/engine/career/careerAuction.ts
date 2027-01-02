import { CARDS_BY_ID } from '../catalog';
import type { SetIndexEntry } from '../fullCatalog';
import type { CardDef } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { CAREER_CAST } from './careerCast';
import { CAREER_WEEKDAYS, getCareerDate, getCareerNextWeekday } from './careerCalendar';
import { creditCareerEdition, getCareerEdition, getCareerEditions, getEditionBoosterProfile } from './careerEditions';
import { getCareerCardPrice, getCareerUpgradeFinder } from './careerMarket';
import { CAREER_NEMESIS_ID, CAREER_NEMESIS_NAME } from './careerNemesis';
import { pushCareerEmail } from './careerInbox';
import { getCareerNewCardPool } from './careerPool';
import { getAlbumTotal, getCareerAlbum } from './careerProgress';
import { careerRandom } from './careerRng';
import { bookCareerGold } from './careerSeason';
import type { CareerAuction, CareerAuctionLot, CareerSave } from './careerTypes';

// Weekend auction: six lots, on Sundays, against people of the city.
//
// The contest is fair by construction. A rival settles on a limit when the lot opens, from
// their own purse and taste; nothing the player owns or does goes into it. They never bid
// above the limit, and the Gold they spend is gone for the next lots.

export const AUCTION_PLAYER = 'YOU';
/** Share of the shop price a booster lot opens at. Stays above what the cards would sell for. */
export const AUCTION_BOOSTER_START = 0.4;
const AUCTION_CARD_START = 0.6;
const MAX_BIDDERS = 5;

interface AuctionRival {
  id: string;
  name: string;
  /** Gold brought to a weekend, from the leanest to the best one. */
  purse: readonly [number, number];
  /** Chance of wanting a lot of each kind. */
  packs: number;
  cards: number;
  likes?: string;
}

/** Deep pockets: the rival, a collector, a retired judge and someone who knows what things are worth. */
const PURSES: Record<string, Pick<AuctionRival, 'purse' | 'packs' | 'cards'>> = {
  'career-cast-crispim': { purse: [1400, 4200], packs: 0.85, cards: 0.6 },
  'career-cast-lis': { purse: [1000, 3600], packs: 0.5, cards: 0.7 },
  'career-cast-teodoro': { purse: [1000, 3400], packs: 0.6, cards: 0.5 },
};

export const AUCTION_RIVALS: ReadonlyArray<AuctionRival> = [
  { id: CAREER_NEMESIS_ID, name: CAREER_NEMESIS_NAME, purse: [1600, 3900], packs: 0.65, cards: 0.75 },
  ...CAREER_CAST.map((m) => ({ id: m.id, name: m.name, likes: m.likes, ...(PURSES[m.id] ?? { purse: [450, 1500] as const, packs: 0.5, cards: 0.4 }) })),
];

export const getAuctionRivalName = (id: string): string => AUCTION_RIVALS.find((r) => r.id === id)?.name ?? '';

function hashOf(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}
const seedOf = (save: CareerSave, ...parts: string[]) => (save.rngSeed ^ hashOf(parts.join(':'))) >>> 0;

/** How much a bid has to rise at this price. */
export const getAuctionStep = (price: number): number => (price < 100 ? 5 : price < 300 ? 10 : price < 1000 ? 25 : price < 3000 ? 50 : 100);
const roundTo = (value: number) => {
  const step = getAuctionStep(value);
  return Math.max(step, Math.round(value / step) * step);
};
/** Lowest bid the auctioneer takes now. */
export const getAuctionNextBid = (lot: CareerAuctionLot): number => (lot.leader ? lot.price + getAuctionStep(lot.price) : lot.start);

// ---------------------------------------------------------------------------
// The lots of a weekend
// ---------------------------------------------------------------------------

const MAIN_SETS = new Set(['core', 'expansion', 'masters', 'draft_innovation']);
const getLotEditions = (save: CareerSave) => getCareerEditions(save.formatId).filter((s) => MAIN_SETS.has(s.setType) && s.cardCount >= 150);

/** What the lot would cost one by one in the shop. */
export function getAuctionShopPrice(lot: Pick<CareerAuctionLot, 'setCode' | 'cardId' | 'qty'>): number {
  if (lot.cardId) {
    const card = CARDS_BY_ID.get(lot.cardId);
    return card ? getCareerCardPrice(card) * lot.qty : 0;
  }
  const entry = getCareerEdition(lot.setCode ?? '');
  return entry ? getEditionBoosterProfile(entry).price * lot.qty : 0;
}

function drawEditions(save: CareerSave, seed: number): SetIndexEntry[] {
  const pool = getLotEditions(save);
  const album = getCareerAlbum(save);
  // One lot is always an album page already under way, when there is one.
  const started = pool
    .map((entry) => ({ entry, have: album.get(entry.code)?.length ?? 0 }))
    .filter(({ entry, have }) => have >= 10 && have < getAlbumTotal(entry.code, save.formatId) * 0.95)
    .sort((a, b) => b.have - a.have)
    .slice(0, 3)
    .map((s) => s.entry);
  const picked: SetIndexEntry[] = [];
  [pool, started.length > 0 ? started : pool, pool].forEach((from, i) => {
    const left = from.filter((s) => !picked.includes(s));
    const open = left.length > 0 ? left : pool.filter((s) => !picked.includes(s));
    picked.push(open[Math.floor(careerRandom(seed, i) * open.length)]);
  });
  return picked;
}

function drawCards(save: CareerSave, seed: number): CardDef[] {
  const open = getCareerNewCardPool(save.formatId)
    .filter((c) => c.type !== 'LAND' && (save.collection[c.id] ?? 0) < getMaxCopiesForCard(c.id, save.formatId))
    .sort((a, b) => getCareerCardPrice(b) - getCareerCardPrice(a) || a.id.localeCompare(b.id));
  // Commons go by the shelf; the room is for rares, unless the format has none.
  const rares = open.filter((c) => c.tierCap !== 'COMMON' && c.tierCap !== 'UNCOMMON');
  const good = rares.length >= 3 ? rares : open;
  const upgrade = getCareerUpgradeFinder(save);
  const best = (cards: CardDef[], share: number) => cards.slice(0, Math.max(12, Math.ceil(cards.length * share)));
  const wished = open.filter((c) => save.wishlist?.includes(c.id));
  const picked: CardDef[] = [];
  [wished.length > 0 ? wished : best(good.filter((c) => upgrade(c)), 0.5), good, best(good, 0.2)].forEach((from, i) => {
    const left = from.filter((c) => !picked.includes(c));
    const pool = left.length > 0 ? left : good.filter((c) => !picked.includes(c));
    if (pool.length > 0) picked.push(pool[Math.floor(careerRandom(seed, 10 + i) * pool.length)]);
  });
  return picked;
}

function createAuction(save: CareerSave, key: string): CareerAuction {
  const seed = seedOf(save, 'auction', key);
  const sizes = [10, careerRandom(seed, 20) < 0.5 ? 20 : 30, careerRandom(seed, 21) < 0.5 ? 40 : 50];
  const cards = drawCards(save, seed);
  const lots: CareerAuctionLot[] = [];
  const add = (item: Pick<CareerAuctionLot, 'setCode' | 'cardId' | 'qty'>) => {
    const start = roundTo(getAuctionShopPrice(item) * (item.cardId ? AUCTION_CARD_START : AUCTION_BOOSTER_START));
    lots.push({ ...item, id: `${key}-${lots.length + 1}`, start, price: start, status: 'WAITING', bidders: [], log: [] });
  };
  drawEditions(save, seed).forEach((entry, i) => {
    if (cards[i]) add({ cardId: cards[i].id, qty: 1 });
    add({ setCode: entry.code, qty: sizes[i] });
  });
  const purses = Object.fromEntries(
    AUCTION_RIVALS.map(({ id, purse: [min, max] }) => [id, Math.round((min + careerRandom(seedOf(save, key, id), 0) * (max - min)) / 50) * 50])
  );
  return { key, purses, lots };
}

/** The auction on now, or the next one. */
export const getCareerAuctionDay = (now: Date) => getCareerNextWeekday(getCareerDate(now), CAREER_WEEKDAYS.AUCTION);

/** Opens the auction on Sunday and closes it when the day ends. */
export function refreshCareerAuction(save: CareerSave, now: Date): CareerSave {
  const { open, key } = getCareerAuctionDay(now);
  if (!open) return save.auction ? { ...save, auction: undefined } : save;
  return save.auction?.key === key ? save : { ...save, auction: createAuction(save, key) };
}

/** The lot on the block, or the next to go up. */
export const getAuctionLot = (save: CareerSave): CareerAuctionLot | undefined => save.auction?.lots.find((l) => l.status !== 'DONE');

// ---------------------------------------------------------------------------
// Bidding
// ---------------------------------------------------------------------------

/** Who wants the lot, and how far each one goes. */
function drawBidders(save: CareerSave, auction: CareerAuction, lot: CareerAuctionLot): CareerAuctionLot['bidders'] {
  const card = lot.cardId ? CARDS_BY_ID.get(lot.cardId) : undefined;
  const shop = getAuctionShopPrice(lot);
  return AUCTION_RIVALS.flatMap((rival) => {
    const seed = seedOf(save, lot.id, rival.id);
    const purse = auction.purses[rival.id] ?? 0;
    const fond = Boolean(card && rival.likes && card.colors.some((c) => c === rival.likes));
    if (careerRandom(seed, 0) >= (card ? rival.cards + (fond ? 0.25 : 0) : rival.packs)) return [];
    // Boosters: 35% to 65% of the shop price. Cards: 55% to 120%, more in a favourite colour.
    const share = card ? 0.55 + careerRandom(seed, 1) * 0.65 + (fond ? 0.15 : 0) : 0.35 + careerRandom(seed, 1) * 0.3;
    const limit = Math.min(purse, Math.round(shop * share));
    return limit >= lot.start ? [{ id: rival.id, limit, purse, order: careerRandom(seed, 2) }] : [];
  })
    .sort((a, b) => a.order - b.order)
    .slice(0, MAX_BIDDERS)
    .map(({ id, limit, purse }) => ({ id, limit, purse }));
}

/** Rivals still able to cover the current price. */
export const getAuctionActive = (lot: CareerAuctionLot): string[] =>
  lot.bidders.filter((b) => b.id === lot.leader || b.limit >= getAuctionNextBid(lot)).map((b) => b.id);

const place = (lot: CareerAuctionLot, who: string, amount: number): CareerAuctionLot => ({ ...lot, price: amount, leader: who, log: [...lot.log, { who, amount }] });

/** One rival covers the price, if anyone is willing. */
function rivalBid(save: CareerSave, lot: CareerAuctionLot): CareerAuctionLot | null {
  const next = getAuctionNextBid(lot);
  const willing = lot.bidders.filter((b) => b.id !== lot.leader && b.limit >= next);
  if (willing.length === 0) return null;
  const seed = seedOf(save, lot.id, 'round', String(lot.log.length));
  const rival = willing[Math.floor(careerRandom(seed, 0) * willing.length)];
  const jump = next + getAuctionStep(next);
  return place(lot, rival.id, lot.leader && careerRandom(seed, 1) < 0.2 && jump <= rival.limit ? jump : next);
}

const withLot = (save: CareerSave, lot: CareerAuctionLot): CareerSave => ({
  ...save,
  auction: save.auction && { ...save.auction, lots: save.auction.lots.map((l) => (l.id === lot.id ? lot : l)) },
});

/** Hammer down: whoever leads pays the last bid. */
function close(save: CareerSave, lot: CareerAuctionLot): CareerSave {
  const next = withLot(save, { ...lot, status: 'DONE' });
  if (!lot.leader || !next.auction) return next;
  if (lot.leader !== AUCTION_PLAYER) {
    const { purses } = next.auction;
    return { ...next, auction: { ...next.auction, purses: { ...purses, [lot.leader]: Math.max(0, (purses[lot.leader] ?? 0) - lot.price) } } };
  }
  const paid: CareerSave = { ...next, gold: next.gold - lot.price };
  let settled: CareerSave;
  if (lot.cardId) {
    settled = bookCareerGold({ ...paid, collection: { ...paid.collection, [lot.cardId]: (paid.collection[lot.cardId] ?? 0) + lot.qty } }, 'MARKET', -lot.price);
  } else {
    settled = bookCareerGold(creditCareerEdition(paid, lot.setCode!, lot.qty), 'BOOSTERS', -lot.price);
  }
  // If you outbid your nemesis Kaelen at the Sunday Auction, he sends a salty rivalry note!
  if (lot.bidders.some((b) => b.id === CAREER_NEMESIS_ID)) {
    const lotLabel = lot.cardId ? (CARDS_BY_ID.get(lot.cardId)?.name ?? 'aquela carta') : `${lot.qty} boosters de ${getCareerEdition(lot.setCode!)?.name ?? lot.setCode}`;
    settled = pushCareerEmail(
      settled,
      {
        from: CAREER_NEMESIS_NAME,
        subject: 'Você cobriu meu lance no leilão',
        body: `Pagou ${lot.price} Gold por ${lotLabel}? Gosto quando o rival gasta caro. Quero ver se isso te salva na minha mesa.`,
      },
      new Date()
    );
  }
  return settled;
}

/** Puts the next lot on the block. Rivals set their limits here, before any bid. */
export function openAuctionLot(save: CareerSave): CareerSave {
  const lot = getAuctionLot(save);
  if (!save.auction || lot?.status !== 'WAITING') return save;
  const opened: CareerAuctionLot = { ...lot, status: 'LIVE', bidders: drawBidders(save, save.auction, lot) };
  return withLot(save, rivalBid(save, opened) ?? opened);
}

export function getAuctionBlock(save: CareerSave, amount: number): string | null {
  const lot = getAuctionLot(save);
  if (lot?.status !== 'LIVE') return 'Este lote não está aberto.';
  if (amount < getAuctionNextBid(lot)) return `O próximo lance é de ${getAuctionNextBid(lot)} Gold.`;
  if (save.gold < amount) return `Faltam ${amount - save.gold} Gold.`;
  if (lot.cardId && (save.collection[lot.cardId] ?? 0) + lot.qty > getMaxCopiesForCard(lot.cardId, save.formatId)) return 'Você já tem todas as cópias que o formato permite.';
  return null;
}

/** The player bids; one or two rivals may answer. Nobody answering means the lot is won. */
export function bidAuction(save: CareerSave, amount: number): { ok: boolean; error?: string; save: CareerSave } {
  const error = getAuctionBlock(save, amount);
  const lot = getAuctionLot(save);
  if (error || !lot) return { ok: false, error: error ?? undefined, save };
  const mine = place(lot, AUCTION_PLAYER, amount);
  const answer = rivalBid(save, mine);
  if (!answer) return { ok: true, save: close(save, mine) };
  const again = careerRandom(seedOf(save, lot.id, 'duel', String(answer.log.length)), 0) < 0.4 ? rivalBid(save, answer) : null;
  return { ok: true, save: withLot(save, again ?? answer) };
}

/** The player leaves; the rivals settle it among themselves. */
export function leaveAuctionLot(save: CareerSave): CareerSave {
  let lot = getAuctionLot(save);
  if (lot?.status !== 'LIVE') return save;
  for (let next = rivalBid(save, lot); next; next = rivalBid(save, next)) lot = next;
  return close(save, lot);
}
