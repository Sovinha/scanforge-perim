import { getCareerLandColors } from './deckLands';
import { isBasicLandId } from './collection';
import { CARDS_BY_ID } from './catalog';
import { isCardLegalInFormat, MTG_FORMATS_BY_ID, type MtgFormatId } from './formats';
import { getCardColorIdentity, isPlaneswalkerCard } from './officialMtgRules';
import type { CardDef, CardTierCap, DeckEntry, ManaColor } from './types';

export type ColorKey = Exclude<ManaColor, 'C'>;
export const COLOR_KEYS: ReadonlyArray<ColorKey> = ['W', 'U', 'B', 'R', 'G'];

export const BASIC_BY_COLOR: Record<ColorKey, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

const COLOR_NAME: Record<ColorKey, string> = {
  W: 'branco',
  U: 'azul',
  B: 'preto',
  R: 'vermelho',
  G: 'verde',
};

export const TIER_BASE: Record<CardTierCap, number> = {
  COMMON: 48,
  UNCOMMON: 58,
  RARE: 70,
  MYTHIC: 80,
  RELIC: 84,
};

const STRONG_KEYWORDS = new Set([
  'FLYING', 'DEATHTOUCH', 'LIFELINK', 'FIRST_STRIKE', 'DOUBLE_STRIKE', 'TRAMPLE',
  'HASTE', 'VIGILANCE', 'MENACE', 'HEXPROOF', 'INDESTRUCTIBLE', 'FLASH', 'PROWESS', 'WARD',
]);
const IMPACT_RULES = /DESTROY|EXILE|DAMAGE|DRAW|COUNTER|REMOVAL|KILL|BURN|TUTOR|TOKEN/;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** How good a single card is, 30 to 95. Rarity sets the level; stats and effects move it. */
export function getCardPower(card: CardDef): number {
  let score = TIER_BASE[card.tierCap] ?? 50;
  if (card.type === 'CREATURE') {
    const stats = (card.power ?? 0) + (card.toughness ?? 0);
    score += clamp((stats - (card.cmc * 2 + 1)) * 2, -8, 8);
  }
  score += Math.min(6, card.keywords.filter((k) => STRONG_KEYWORDS.has(k.toUpperCase())).length * 2);
  if (IMPACT_RULES.test(card.rulesId)) score += 4;
  if (card.cmc >= 7) score -= 4;
  return clamp(Math.round(score), 30, 95);
}

function countPips(card: CardDef): Partial<Record<ColorKey, number>> {
  const pips: Partial<Record<ColorKey, number>> = {};
  for (const color of COLOR_KEYS) {
    const n = card.manaCost.split(color).length - 1;
    if (n > 0) pips[color] = n;
    else if (!card.manaCost && card.colors.includes(color)) pips[color] = 1;
  }
  return pips;
}

export interface DeckShape {
  total: number;
  lands: number;
  creatures: number;
  spells: number;
  /** Costs 0 to 6+, lands left out. */
  curve: number[];
  averageCmc: number;
  pips: Record<ColorKey, number>;
  sources: Record<ColorKey, number>;
  colors: ColorKey[];
}

export function getDeckShape(entries: ReadonlyArray<DeckEntry>): DeckShape {
  const shape: DeckShape = {
    total: 0,
    lands: 0,
    creatures: 0,
    spells: 0,
    curve: [0, 0, 0, 0, 0, 0, 0],
    averageCmc: 0,
    pips: { W: 0, U: 0, B: 0, R: 0, G: 0 },
    sources: { W: 0, U: 0, B: 0, R: 0, G: 0 },
    colors: [],
  };
  let cmcSum = 0;
  for (const { cardId, qty } of entries) {
    const card = CARDS_BY_ID.get(cardId);
    if (!card || qty <= 0) continue;
    shape.total += qty;
    if (card.type === 'LAND') {
      shape.lands += qty;
      for (const color of getCareerLandColors(card)) shape.sources[color] += qty;
      continue;
    }
    if (card.type === 'CREATURE' && !isPlaneswalkerCard(card)) shape.creatures += qty;
    else shape.spells += qty;
    shape.curve[Math.min(6, card.cmc)] += qty;
    cmcSum += card.cmc * qty;
    for (const [color, n] of Object.entries(countPips(card))) {
      shape.pips[color as ColorKey] += (n ?? 0) * qty;
    }
  }
  const nonLand = shape.creatures + shape.spells;
  shape.averageCmc = nonLand > 0 ? cmcSum / nonLand : 0;
  shape.colors = COLOR_KEYS.filter((c) => shape.pips[c] > 0);
  return shape;
}

export function getDeckTargetSize(formatId: MtgFormatId): number {
  return formatId === 'COMMANDER' ? 99 : 60;
}

export interface DeckRating {
  /** 0 to 99: the number shown as "Força". */
  overall: number;
  cards: number;
  curve: number;
  mana: number;
  shape: DeckShape;
  tips: string[];
}

/** Rates a deck like a squad: the cards weigh most, but curve and mana have to hold them up. */
/** Cheap decks need fewer lands; 40 card decks never go below 16 or 17. */
const idealLandRatio = (averageCmc: number, targetSize: number) =>
  clamp(0.33 + averageCmc * 0.025, targetSize <= LIMITED_DECK_SIZE ? 0.42 : 0.36, 0.44);

export function rateDeck(
  entries: ReadonlyArray<DeckEntry>,
  targetSize = 60
): DeckRating {
  const shape = getDeckShape(entries);
  const nonLand = shape.creatures + shape.spells;
  const tips: string[] = [];

  let powerSum = 0;
  for (const { cardId, qty } of entries) {
    const card = CARDS_BY_ID.get(cardId);
    if (card && card.type !== 'LAND') powerSum += getCardPower(card) * qty;
  }
  const cards = nonLand > 0 ? powerSum / nonLand : 0;

  // Curve: enough early plays, not too heavy on top.
  const early = nonLand > 0 ? (shape.curve[0] + shape.curve[1] + shape.curve[2]) / nonLand : 0;
  const heavy = nonLand > 0 ? (shape.curve[5] + shape.curve[6]) / nonLand : 0;
  const curve = nonLand === 0 ? 0 : clamp(100 - Math.max(0, 0.38 - early) * 170 - Math.max(0, heavy - 0.2) * 190, 20, 100);
  if (nonLand > 0 && early < 0.3) tips.push('Poucas jogadas de custo 1 e 2. Coloque cartas mais baratas para não ficar parado no começo.');
  if (heavy > 0.25) tips.push('Muitas cartas de custo 5 ou mais. Troque algumas por opções mais baratas.');

  // Mana: land count, then whether each colour has enough sources.
  const landRatio = shape.lands / Math.max(1, shape.total, targetSize);
  const idealRatio = idealLandRatio(shape.averageCmc, targetSize);
  let mana = 100 - Math.max(0, Math.abs(landRatio - idealRatio) - 0.03) * 420;
  const idealLands = Math.round(targetSize * idealRatio);
  if (shape.total >= targetSize && landRatio < idealRatio - 0.04) tips.push(`Faltam terrenos: ${shape.lands} no deck, o ideal é perto de ${idealLands}.`);
  if (landRatio > idealRatio + 0.05) tips.push(`Terrenos demais: ${shape.lands} no deck, o ideal é perto de ${idealLands}.`);
  const pipTotal = COLOR_KEYS.reduce((sum, c) => sum + shape.pips[c], 0);
  const sourceTotal = COLOR_KEYS.reduce((sum, c) => sum + shape.sources[c], 0);
  if (pipTotal > 0 && sourceTotal > 0) {
    for (const color of shape.colors) {
      const gap = shape.pips[color] / pipTotal - shape.sources[color] / sourceTotal;
      if (gap > 0.12) {
        mana -= gap * 90;
        tips.push(`Falta mana ${COLOR_NAME[color]}: aumente os terrenos dessa cor.`);
      }
    }
  }
  if (shape.colors.length > 2) {
    mana -= (shape.colors.length - 2) * 12;
    tips.push(`${shape.colors.length} cores deixam a mana instável. Duas cores funcionam melhor.`);
  }
  mana = shape.total === 0 ? 0 : clamp(mana, 10, 100);

  if (nonLand > 0 && targetSize >= 60 && shape.creatures / nonLand < 0.3) {
    tips.push('Poucas criaturas. Sem elas fica difícil atacar e se defender.');
  }

  let overall = cards * 0.8 + curve * 0.08 + mana * 0.12;
  if (shape.total < targetSize) {
    overall *= shape.total / targetSize;
    tips.unshift(`Faltam ${targetSize - shape.total} cartas para fechar o deck.`);
  }
  return {
    overall: clamp(Math.round(overall), 0, 99),
    cards: Math.round(cards),
    curve: Math.round(curve),
    mana: Math.round(mana),
    shape,
    tips,
  };
}

/** Rating of a plain list of card ids (opponents, story characters). */
export function rateCardList(cardIds: ReadonlyArray<string>, targetSize = 60): DeckRating {
  const counts = new Map<string, number>();
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return rateDeck([...counts].map(([cardId, qty]) => ({ cardId, qty })), targetSize);
}

/** Splits `count` basic lands between the colours the spells ask for. */
export function splitBasicLands(
  pips: Record<ColorKey, number>,
  count: number,
  fallback: ColorKey = 'W'
): DeckEntry[] {
  if (count <= 0) return [];
  const active = COLOR_KEYS.filter((c) => pips[c] > 0);
  if (active.length === 0) return [{ cardId: BASIC_BY_COLOR[fallback], qty: count }];
  const total = active.reduce((sum, c) => sum + pips[c], 0);
  // The smaller colour gets more than its strict share, or its cards rot in hand; a mere splash does not.
  const real = active.filter((c) => pips[c] / total >= 0.15).length;
  const weights = active.map((c) => (real > 1 && pips[c] / total >= 0.15 ? 0.6 * (pips[c] / total) + 0.4 / real : pips[c] / total));
  const sum = weights.reduce((a, b) => a + b, 0);
  // Largest remainder, with at least one land of every colour that fits.
  const shares = active.map((color, i) => {
    const exact = (weights[i] / sum) * count;
    return { color, qty: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = count - shares.reduce((sum, s) => sum + s.qty, 0);
  for (const share of [...shares].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    share.qty += 1;
    left -= 1;
  }
  for (const share of shares) {
    if (share.qty > 0) continue;
    const richest = [...shares].sort((a, b) => b.qty - a.qty)[0];
    if (richest.qty > 1) {
      richest.qty -= 1;
      share.qty = 1;
    }
  }
  return shares.filter((s) => s.qty > 0).map((s) => ({ cardId: BASIC_BY_COLOR[s.color], qty: s.qty }));
}

/** Keeps every non-basic card and refills the basics so the deck reaches its size. */
export function rebalanceBasicLands(
  entries: ReadonlyArray<DeckEntry>,
  targetSize: number,
  /** Adds the usual amount of lands even when the deck is still short of spells. */
  partial = true
): DeckEntry[] {
  const kept = entries.filter((e) => !isBasicLandId(e.cardId));
  const shape = getDeckShape(kept);
  const wanted = targetSize - shape.total;
  const ideal = Math.round(targetSize * idealLandRatio(shape.averageCmc, targetSize)) - shape.lands;
  const basics = partial ? Math.min(wanted, ideal) : wanted;
  return [...kept, ...splitBasicLands(shape.pips, Math.max(0, basics))];
}

export interface DeckPoolOptions {
  /** Copies the player can use. Basic lands are always free. */
  owned: Readonly<Record<string, number>>;
  formatId: MtgFormatId;
  commanderCardId?: string;
  /** Draft and sealed: 40 cards, every opened copy is allowed, any card is legal. */
  limited?: boolean;
}

const LIMITED_DECK_SIZE = 40;

const copyLimit = (cardId: string, options: DeckPoolOptions): number =>
  options.limited ? (options.owned[cardId] ?? 0) : Math.min(MTG_FORMATS_BY_ID.get(options.formatId)?.maxCopies ?? 4, options.owned[cardId] ?? 0);

function usableCards(options: DeckPoolOptions): CardDef[] {
  const commander = options.commanderCardId ? CARDS_BY_ID.get(options.commanderCardId) : undefined;
  const identity = commander ? getCardColorIdentity(commander) : null;
  return Object.keys(options.owned)
    .map((id) => CARDS_BY_ID.get(id))
    .filter((card): card is CardDef => {
      if (!card || isBasicLandId(card.id) || card.id === options.commanderCardId) return false;
      if (copyLimit(card.id, options) <= 0) return false;
      if (!options.limited && !isCardLegalInFormat(card.id, options.formatId)) return false;
      return !identity || [...getCardColorIdentity(card)].every((c) => c === 'C' || identity.has(c));
    });
}

/** Share of the spells each cost should take, from 0-1 up to 6+. */
const CURVE_TARGET = [0.04, 0.17, 0.26, 0.22, 0.15, 0.1, 0.06];

/** Builds the strongest deck the collection allows, in at most two colours. */
export function autoBuildDeck(options: DeckPoolOptions): DeckEntry[] {
  const targetSize = options.limited ? LIMITED_DECK_SIZE : getDeckTargetSize(options.formatId);
  // Limited decks run 17 lands: weaker cards make a missed land drop hurt more.
  const landCount = options.limited ? 17 : Math.round(targetSize * 0.4);
  const spellCount = targetSize - landCount;
  const pool = usableCards(options).filter((c) => c.type !== 'LAND');
  const ranked = pool
    .map((card) => ({ card, power: getCardPower(card) }))
    .sort((a, b) => b.power - a.power || a.card.cmc - b.card.cmc || a.card.id.localeCompare(b.card.id));

  const build = (allowed: ReadonlyArray<ColorKey>): DeckEntry[] => {
    const fits = ranked.filter(({ card }) => card.colors.every((c) => c === 'C' || allowed.includes(c)));
    const caps = CURVE_TARGET.map((share) => Math.ceil(share * spellCount));
    const picked = new Map<string, number>();
    let left = spellCount;
    const take = (useCaps: boolean) => {
      for (const { card } of fits) {
        if (left <= 0) return;
        const slot = Math.min(6, card.cmc);
        const have = picked.get(card.id) ?? 0;
        const qty = Math.min(copyLimit(card.id, options) - have, left, useCaps ? caps[slot] : left);
        if (qty <= 0) continue;
        picked.set(card.id, have + qty);
        caps[slot] -= qty;
        left -= qty;
      }
    };
    take(true);
    take(false);
    const spells = [...picked].map(([cardId, qty]) => ({ cardId, qty }));
    return rebalanceBasicLands(spells, targetSize, false);
  };

  const pairs: ColorKey[][] = options.commanderCardId
    ? [[...COLOR_KEYS]]
    : COLOR_KEYS.flatMap((a, i) => [[a], ...COLOR_KEYS.slice(i + 1).map((b) => [a, b])]);
  let best: DeckEntry[] = [];
  let bestScore = -1;
  for (const colors of pairs) {
    const deck = build(colors);
    const score = rateDeck(deck, targetSize).overall + (rateDeck(deck, targetSize).cards / 100);
    if (score > bestScore) {
      best = deck;
      bestScore = score;
    }
  }
  return best;
}

export interface DeckSwap {
  outId: string;
  inId: string;
  gain: number;
}

/** Bench cards that are clearly better than something in the deck, at a similar cost. */
export function suggestDeckSwaps(
  entries: ReadonlyArray<DeckEntry>,
  options: DeckPoolOptions,
  limit = 3
): DeckSwap[] {
  const shape = getDeckShape(entries);
  if (shape.colors.length === 0 && shape.total === 0) return [];
  const inDeck = new Map(entries.map((e) => [e.cardId, e.qty]));
  const colors: ReadonlyArray<ManaColor> = shape.colors;
  const bench = usableCards(options)
    .filter(
      (c) =>
        c.type !== 'LAND' &&
        (inDeck.get(c.id) ?? 0) < copyLimit(c.id, options) &&
        c.colors.every((col) => col === 'C' || colors.includes(col))
    )
    .sort((a, b) => getCardPower(b) - getCardPower(a));
  const weakest = entries
    .map((e) => CARDS_BY_ID.get(e.cardId))
    .filter((c): c is CardDef => Boolean(c && c.type !== 'LAND'))
    .sort((a, b) => getCardPower(a) - getCardPower(b));

  const swaps: DeckSwap[] = [];
  const usedOut = new Set<string>();
  for (const incoming of bench) {
    if (swaps.length >= limit) break;
    const outgoing = weakest.find(
      (c) => !usedOut.has(c.id) && c.id !== incoming.id && Math.abs(c.cmc - incoming.cmc) <= 2
    );
    if (!outgoing) continue;
    const gain = getCardPower(incoming) - getCardPower(outgoing);
    if (gain < 4) continue;
    usedOut.add(outgoing.id);
    swaps.push({ outId: outgoing.id, inId: incoming.id, gain });
  }
  return swaps;
}

/** Tells, for any card, which card of the deck it would replace for the better. */
export function createUpgradeFinder(entries: ReadonlyArray<DeckEntry>, commanderCardId?: string): (card: CardDef) => DeckSwap | null {
  const colors = new Set<ManaColor>(getDeckShape(entries).colors);
  const commander = commanderCardId ? CARDS_BY_ID.get(commanderCardId) : undefined;
  const identity = commander ? getCardColorIdentity(commander) : null;
  const weakest = entries
    .map((e) => CARDS_BY_ID.get(e.cardId))
    .filter((c): c is CardDef => Boolean(c && c.type !== 'LAND' && c.id !== commanderCardId))
    .map((card) => ({ card, power: getCardPower(card) }))
    .sort((a, b) => a.power - b.power);
  return (card) => {
    if (card.type === 'LAND' || !card.colors.every((c) => c === 'C' || colors.has(c))) return null;
    if (identity && ![...getCardColorIdentity(card)].every((c) => c === 'C' || identity.has(c))) return null;
    const power = getCardPower(card);
    const out = weakest.find((w) => w.card.id !== card.id && Math.abs(w.card.cmc - card.cmc) <= 2);
    return out && power - out.power >= 4 ? { outId: out.card.id, inId: card.id, gain: power - out.power } : null;
  };
}

export function applyDeckSwap(entries: ReadonlyArray<DeckEntry>, swap: DeckSwap): DeckEntry[] {
  const without = entries
    .map((e) => (e.cardId === swap.outId ? { ...e, qty: e.qty - 1 } : e))
    .filter((e) => e.qty > 0);
  return without.some((e) => e.cardId === swap.inId)
    ? without.map((e) => (e.cardId === swap.inId ? { ...e, qty: e.qty + 1 } : e))
    : [...without, { cardId: swap.inId, qty: 1 }];
}

/** The most expensive spell of a list, whose painting stands for the deck. */
export function getDeckCoverId(entries: ReadonlyArray<DeckEntry>): string | undefined {
  let best: string | undefined;
  let cost = -1;
  for (const { cardId } of entries) {
    const card = CARDS_BY_ID.get(cardId);
    if (card && card.type !== 'LAND' && card.cmc > cost) {
      best = cardId;
      cost = card.cmc;
    }
  }
  return best;
}
