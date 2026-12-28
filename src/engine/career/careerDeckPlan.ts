import { getCardPower } from '../deckRating';
import type { CardDef } from '../types';

/** What a deck wants: creatures by cost (1, 2, 3, 4, 5+), then answers and helpers. */
export interface DeckPlan {
  creatures: readonly [number, number, number, number, number];
  answers: number;
  support: number;
}

export type CardRole = 'CREATURE' | 'ANSWER' | 'SUPPORT';

const ANSWER = /DESTROY|EXILE|DEAL|DAMAGE|COUNTER_TARGET/;
/** Only good next to cards these pools do not have. */
const NEEDS_HELP = new Set(['springleaf-drum', 'ornithopter', 'myr-enforcer-perim', 'cranial-plating', 'mox-opal', 'aether-vial-scanner']);

/** Fine cards that often have no target. */
const SITUATIONAL = new Set(['reclamation-sage', 'acidic-slime', 'duress', 'negate']);

export function getCardRole(card: CardDef): CardRole {
  if (card.type === 'CREATURE') return 'CREATURE';
  return ANSWER.test(card.rulesId) ? 'ANSWER' : 'SUPPORT';
}

export const planSize = (plan: DeckPlan): number =>
  plan.creatures.reduce((a, b) => a + b, 0) + plan.answers + plan.support;

/** The same proportions for another number of spells (Commander decks). */
export function scalePlan(plan: DeckPlan, spells: number): DeckPlan {
  const k = spells / planSize(plan);
  const [a, b, c, d, e] = plan.creatures.map((n) => Math.round(n * k));
  return { creatures: [a, b, c, d, e], answers: Math.round(plan.answers * k), support: Math.round(plan.support * k) };
}

/** How close a card is to the strength wanted for this deck. Too strong counts more than too weak. */
export function fitToPower(card: CardDef, target: number): number {
  const gap = getCardPower(card) - target;
  return gap > 0 ? -gap * 1.5 : gap * 0.8;
}

/** A body that wins fights for its cost; creatures that only make mana are worth less here. */
export function bodyValue(card: CardDef): number {
  if (card.type !== 'CREATURE') return 0;
  const body = (card.power ?? 0) * 1.3 + (card.toughness ?? 0) * 0.8 - card.cmc * 2;
  const evasion = card.keywords.some((k) => /FLYING|LIFELINK|DEATHTOUCH|MENACE/i.test(k)) ? 4 : 0;
  // A seven mana creature rarely sees play without help.
  const late = card.cmc >= 7 ? 14 : 0;
  return Math.max(-8, Math.min(8, body * 1.6)) + evasion - late;
}

const costSlot = (card: CardDef) => Math.max(0, Math.min(4, card.cmc - 1));

/**
 * Fills the plan with the best cards for each job and cost, repeating the good ones
 * instead of playing one of everything. Slots nobody can fill go to the nearest cost.
 */
export function fillDeckPlan(params: {
  pool: ReadonlyArray<CardDef>;
  plan: DeckPlan;
  spells: number;
  maxCopies: number;
  mythicCopies?: number;
  score: (card: CardDef) => number;
}): Map<string, number> {
  const { plan, spells, maxCopies, score } = params;
  const total = (card: CardDef) => score(card) - (NEEDS_HELP.has(card.id) ? 40 : SITUATIONAL.has(card.id) ? 9 : 0);
  const ranked = [...params.pool]
    .map((card) => ({ card, value: total(card) }))
    .sort((a, b) => b.value - a.value || a.card.id.localeCompare(b.card.id))
    .map(({ card }) => card);
  const counts = new Map<string, number>();
  let left = spells;
  const copiesOf = (card: CardDef) =>
    Math.min(maxCopies, card.tierCap === 'COMMON' || card.tierCap === 'UNCOMMON' ? 4 : card.tierCap === 'RARE' ? 3 : (params.mythicCopies ?? 2));

  const take = (cards: ReadonlyArray<CardDef>, amount: number, limit: (card: CardDef) => number): number => {
    let missing = Math.min(amount, left);
    for (const card of cards) {
      if (missing <= 0) break;
      const have = counts.get(card.id) ?? 0;
      const qty = Math.min(missing, limit(card) - have);
      if (qty <= 0) continue;
      counts.set(card.id, have + qty);
      missing -= qty;
      left -= qty;
    }
    return missing;
  };

  const byRole = (role: CardRole) => ranked.filter((c) => getCardRole(c) === role);
  const creatures = byRole('CREATURE');
  take(byRole('ANSWER'), plan.answers, copiesOf);
  take(byRole('SUPPORT').filter((c) => !NEEDS_HELP.has(c.id)), plan.support, copiesOf);
  plan.creatures.forEach((amount, slot) => {
    const near = [slot, slot + 1, slot - 1].filter((s) => s >= 0 && s <= 4);
    let missing = amount;
    for (const s of near) missing = take(creatures.filter((c) => costSlot(c) === s), missing, copiesOf);
  });
  // Whatever is still open: cheap cards first, then anything castable.
  if (left > 0) take(ranked.filter((c) => c.cmc <= 4 && !NEEDS_HELP.has(c.id)), left, copiesOf);
  if (left > 0) take(ranked.filter((c) => c.cmc <= 4 && !NEEDS_HELP.has(c.id)), left, () => maxCopies);
  if (left > 0) take(ranked, left, () => maxCopies);
  return counts;
}
