// Procedural career opponents: 50 NPCs (10 styles x 5 tiers) with deterministic
// style-based decks. Pure engine code — no DOM/network.
import { getCardPower, getDeckShape, rateCardList, splitBasicLands, type ColorKey, type DeckRating } from '../deckRating';
import { getCareerCardPool } from './careerPool';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { CardDef, ManaColor } from '../types';

export interface CareerOpponentDef {
  id: string;
  name: string;
  title: string;
  style: string;
  difficulty: number;
  seed: number;
}

export const OPPONENT_STYLES = [
  'Aggro',
  'Controle',
  'Midrange',
  'Combo',
  'Burn',
  'Tokens',
  'Ramp',
  'Reanimar',
  'Voadores',
  'Mill',
] as const;

const FIRST_NAMES = [
  'Kaelen', 'Soraya', 'Bran', 'Ilena', 'Doruk', 'Mavek', 'Talia', 'Rurik',
  'Ondrea', 'Vex',
];
const EPITHETS = [
  'da Lâmina Fria', 'da Veia Fria', 'de Ravnica', 'da Tempestade',
  'Passo Leve', 'Rasga-Céu', 'do Pacto Negro', 'Escudo de Ferro',
  'Mão de Fogo', 'do Arquivo',
];

const STYLE_COLORS: Record<string, ManaColor[]> = {
  Aggro: ['R', 'G'],
  Controle: ['U', 'W'],
  Midrange: ['G', 'B'],
  Combo: ['U', 'B'],
  Burn: ['R'],
  Tokens: ['W'],
  Ramp: ['G'],
  Reanimar: ['B'],
  Voadores: ['W', 'U'],
  Mill: ['U', 'B'],
};

export const CAREER_OPPONENT_POOL_SIZE = 50;

/** Deterministic 50-NPC identity pool (10 styles x 5 tiers). */
export function getCareerOpponent(index: number): CareerOpponentDef {
  const styleIdx = ((index % 50) + 50) % 50;
  const style = OPPONENT_STYLES[styleIdx % 10];
  const difficulty = (Math.floor(styleIdx / 10) % 5) + 1;
  const name = `${FIRST_NAMES[(styleIdx * 3 + 1) % 10]} ${EPITHETS[(styleIdx * 7 + Math.floor(styleIdx / 10) * 3 + 3) % 10]}`;
  return {
    id: `career-npc-${styleIdx}`,
    name,
    title: `${style} · nível ${difficulty}`,
    style,
    difficulty,
    seed: 1337 + styleIdx * 7919,
  };
}

/** Picks a deterministic opponent for an event (difficulty-capped). */
export function pickCareerOpponent(
  key: string,
  eventDifficulty: number
): CareerOpponentDef {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const maxTier = Math.min(5, Math.max(1, eventDifficulty + 1));
  // Hard tables no longer hand out beginner decks.
  const minTier = Math.max(1, Math.min(4, eventDifficulty - 1));
  const tier = minTier + (hash % (maxTier - minTier + 1));
  const styleIdx = (hash >> 5) % 10;
  return getCareerOpponent((tier - 1) * 10 + styleIdx);
}

/** Simple rng from a numeric seed. */
function rngFrom(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Second colour for single-colour styles when the format has too few cards of the first. */
const PARTNER_COLOR: Record<string, ManaColor> = { W: 'G', U: 'W', B: 'R', R: 'B', G: 'R' };

const FLYER = /FLYING/i;
const BURN = /DAMAGE|BURN/i;

/** Small nudge so each style plays the part: it never outweighs a real gap in card quality. */
function styleBonus(card: CardDef, style: string): number {
  const creature = card.type === 'CREATURE';
  switch (style) {
    case 'Aggro':
      return (creature ? 5 : 0) + (card.cmc <= 3 ? 5 : -5);
    case 'Burn':
      return BURN.test(card.rulesId) ? 12 : 0;
    case 'Tokens':
      return /TOKEN/i.test(card.rulesId) ? 12 : creature && card.cmc <= 3 ? 4 : 0;
    case 'Voadores':
      return card.keywords.some((k) => FLYER.test(k)) ? 12 : 0;
    case 'Controle':
    case 'Mill':
    case 'Combo':
      return creature ? 0 : 6;
    case 'Ramp':
      return card.cmc >= 5 ? 6 : 0;
    default:
      return creature ? 3 : 0;
  }
}

/**
 * Builds a 60-card deck (24 lands + 36 spells) the opponent can actually cast: every
 * card fits the deck's colours and the lands follow the mana costs. The level decides
 * how strong the cards are, from the bottom of the pool (1) to its best (5).
 */
export function buildCareerOpponentDeck(
  opponent: CareerOpponentDef,
  formatId: MtgFormatId
): string[] {
  const maxCopies = MTG_FORMATS_BY_ID.get(formatId)?.maxCopies ?? 4;
  const SPELLS = 36;
  const spells = getCareerCardPool(formatId).filter((c) => c.type !== 'LAND');
  const poolFor = (colors: ReadonlyArray<ManaColor>) =>
    spells.filter((c) => c.colors.every((col) => col === 'C' || colors.includes(col)));

  let colors: ManaColor[] = [...(STYLE_COLORS[opponent.style] ?? ['R'])];
  if (colors.length === 1 && poolFor(colors).length < 20) colors = [...colors, PARTNER_COLOR[colors[0]]];
  for (const extra of ['G', 'W', 'B', 'R', 'U'] as const) {
    if (poolFor(colors).length * maxCopies >= SPELLS) break;
    if (!colors.includes(extra)) colors.push(extra);
  }

  const ranked = poolFor(colors)
    .map((card) => ({ card, score: getCardPower(card) + styleBonus(card, opponent.style) }))
    .sort((a, b) => b.score - a.score || a.card.id.localeCompare(b.card.id))
    .map(({ card }) => card);

  // The level slides a window over the ranked pool.
  const level = Math.max(1, Math.min(5, Math.round(opponent.difficulty)));
  const needed = Math.ceil(SPELLS / maxCopies) + 5;
  const windowSize = Math.min(ranked.length, Math.max(needed, Math.ceil(ranked.length * 0.4)));
  const start = Math.round((ranked.length - windowSize) * ((5 - level) / 4));
  const rng = rngFrom(opponent.seed);
  const shuffled = (cards: CardDef[]) => {
    const list = [...cards];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const inWindow = shuffled(ranked.slice(start, start + windowSize));
  const rest = ranked.filter((c) => !inWindow.includes(c)).reverse();

  const counts = new Map<string, number>();
  let left = SPELLS;
  let heavyLeft = opponent.style === 'Ramp' ? 10 : 6;
  const take = (list: CardDef[], strict: boolean) => {
    for (const card of list) {
      if (left <= 0) return;
      const have = counts.get(card.id) ?? 0;
      const heavy = card.cmc >= 5;
      const wanted = strict && card.tierCap !== 'COMMON' ? 3 : 4;
      const qty = Math.min(maxCopies, wanted) - have;
      const allowed = Math.min(qty, left, strict && heavy ? heavyLeft : left);
      if (allowed <= 0) continue;
      counts.set(card.id, have + allowed);
      left -= allowed;
      if (heavy) heavyLeft -= allowed;
    }
  };
  take(inWindow, true);
  take(inWindow, false);
  take(rest, false);

  const entries = [...counts].map(([cardId, qty]) => ({ cardId, qty }));
  const fallback = colors.find((c): c is ColorKey => c !== 'C') ?? 'R';
  const lands = splitBasicLands(getDeckShape(entries).pips, 24 + left, fallback);
  return [...entries, ...lands].flatMap(({ cardId, qty }) => Array.from({ length: qty }, () => cardId));
}

const RATINGS = new Map<string, DeckRating>();

/** Strength and colours of the deck this opponent brings, to show before the duel. */
export function rateCareerOpponent(opponent: CareerOpponentDef, formatId: MtgFormatId): DeckRating {
  const key = `${formatId}:${opponent.style}:${opponent.difficulty}:${opponent.seed}`;
  let rating = RATINGS.get(key);
  if (!rating) {
    rating = rateCardList(buildCareerOpponentDeck(opponent, formatId));
    RATINGS.set(key, rating);
  }
  return rating;
}

export function careerOpponentById(id: string): CareerOpponentDef | undefined {
  const m = id.match(/career-npc-(\d+)/);
  if (!m) return undefined;
  const idx = Number.parseInt(m[1], 10);
  return idx >= 0 && idx < CAREER_OPPONENT_POOL_SIZE ? getCareerOpponent(idx) : undefined;
}
