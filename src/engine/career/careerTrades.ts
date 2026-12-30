import { getCardPower } from '../deckRating';
import type { CardDef, CardTierCap } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { getCareerFestival, getCareerNow } from './careerCalendar';
import { addCareerBond, CAREER_CAST, CAREER_PARTNER_HEARTS, getCareerHearts, type CareerCastMember } from './careerCast';
import { getCareerSellableCopies } from './careerMarket';
import { getCareerCardPool, getCareerNewCardPool } from './careerPool';
import { progressCareerMissions } from './careerProgress';
import { careerRandom } from './careerRng';
import type { CareerSave } from './careerTypes';

// The fair: people of the city swap cards for the player's spare copies, no Gold involved.

const TIER_ORDER: ReadonlyArray<CardTierCap> = ['COMMON', 'UNCOMMON', 'RARE', 'MYTHIC', 'RELIC'];
const tierOf = (card: CardDef) => TIER_ORDER.indexOf(card.tierCap);

/** Price of each rarity in spare cards. Without a discount, selling them would pay more than selling the new card. */
const ASKING: Record<CardTierCap, { tier: CardTierCap; count: number }> = {
  COMMON: { tier: 'COMMON', count: 2 },
  UNCOMMON: { tier: 'COMMON', count: 5 },
  RARE: { tier: 'UNCOMMON', count: 5 },
  MYTHIC: { tier: 'RARE', count: 3 },
  RELIC: { tier: 'RARE', count: 4 },
};

export interface CareerTrade {
  id: string;
  featured: boolean;
  npc: CareerCastMember;
  card: CardDef;
  /** Spare cards of this rarity or better. */
  tier: CardTierCap;
  count: number;
  discount: boolean;
  done: boolean;
}

function hash(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** One featured card for the whole week and three everyday trades that change each day. */
export function getCareerTrades(save: CareerSave): CareerTrade[] {
  const pool = getCareerNewCardPool(save.formatId).filter((c) => c.type !== 'LAND').sort((a, b) => a.id.localeCompare(b.id));
  if (pool.length === 0) return [];
  const day = save.daily?.dayKey ?? '';
  const fair = getCareerFestival(save.weekKey).id === 'TRADES';
  const used = new Set<string>();
  const slots: ReadonlyArray<{ key: string; tier: CardTierCap | null }> = [
    { key: save.weekKey, tier: null },
    { key: `${day}:0`, tier: 'RARE' },
    { key: `${day}:1`, tier: 'RARE' },
    { key: `${day}:2`, tier: 'UNCOMMON' },
  ];
  return slots.flatMap(({ key, tier }, slot) => {
    const seed = hash(key, save.rngSeed ^ (slot * 7919));
    const open = pool.filter((c) => !used.has(c.id));
    const wanted = tier ? open.filter((c) => c.tierCap === tier) : [];
    // The star of the week, or the strongest cards where the format has no such rarity.
    const strongest = [...open].sort((a, b) => getCardPower(b) - getCardPower(a)).slice(0, 14);
    const from = wanted.length > 0 ? wanted : strongest;
    const card = from[Math.floor(careerRandom(seed, 1) * from.length) % from.length];
    if (!card) return [];
    used.add(card.id);
    const npc = CAREER_CAST[Math.floor(careerRandom(seed, 2) * CAREER_CAST.length) % CAREER_CAST.length];
    const ask = ASKING[card.tierCap];
    const discount = getCareerHearts(save, npc.id) >= CAREER_PARTNER_HEARTS;
    // Both discounts only add up where the price is long.
    const off = Math.min(ask.count >= 5 ? 2 : 1, (discount ? 1 : 0) + (fair ? 1 : 0));
    const count = ask.count - off;
    const id = `trade-${key}-${card.id}`;
    return [{ id, featured: slot === 0, npc, card, tier: ask.tier, count, discount, done: (save.tradesDone ?? []).includes(id) }];
  });
}

/** Spare copies that pay for this trade, cheapest first. */
export function getCareerTradePayment(save: CareerSave, trade: CareerTrade): Array<{ card: CardDef; spare: number }> {
  return getCareerCardPool(save.formatId)
    .filter((c) => c.id !== trade.card.id && c.type !== 'LAND' && tierOf(c) >= TIER_ORDER.indexOf(trade.tier))
    .map((card) => ({ card, spare: getCareerSellableCopies(save, card.id) }))
    .filter((row) => row.spare > 0)
    .sort((a, b) => tierOf(a.card) - tierOf(b.card) || getCardPower(a.card) - getCardPower(b.card) || a.card.name.localeCompare(b.card.name));
}

export type CareerTradeResult = { ok: true; save: CareerSave } | { ok: false; error: string };

/** `paid` lists one id per copy handed over. */
export function makeCareerTrade(save: CareerSave, tradeId: string, paid: ReadonlyArray<string>, now: Date = getCareerNow(save)): CareerTradeResult {
  const trade = getCareerTrades(save).find((t) => t.id === tradeId);
  if (!trade) return { ok: false, error: 'Esta troca já saiu da feira.' };
  if (trade.done) return { ok: false, error: 'Esta troca já foi feita.' };
  if (paid.length !== trade.count) return { ok: false, error: `Escolha ${trade.count} cartas para a troca.` };
  const owned = save.collection[trade.card.id] ?? 0;
  if (owned >= getMaxCopiesForCard(trade.card.id, save.formatId)) return { ok: false, error: 'Você já tem todas as cópias desta carta.' };

  const accepted = new Map(getCareerTradePayment(save, trade).map((row) => [row.card.id, row.spare]));
  const collection = { ...save.collection };
  for (const id of paid) {
    const left = accepted.get(id) ?? 0;
    if (left < 1) return { ok: false, error: 'Uma das cartas não serve para esta troca.' };
    accepted.set(id, left - 1);
    collection[id] -= 1;
    if (collection[id] <= 0) delete collection[id];
  }
  collection[trade.card.id] = owned + 1;
  const traded: CareerSave = { ...save, collection, tradesDone: [trade.id, ...(save.tradesDone ?? [])].slice(0, 40) };
  return { ok: true, save: progressCareerMissions(addCareerBond(traded, trade.npc.id, 4, now), { TRADE: 1 }) };
}
