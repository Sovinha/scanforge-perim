// Procedural career opponents: 50 NPCs (10 styles x 5 tiers) with deterministic
// style-based decks. Pure engine code — no DOM/network.
import { bodyValue, fillDeckPlan, fitToPower, getCardRole, planSize, type DeckPlan } from './careerDeckPlan';
import { getCardPower, getDeckShape, rateCardList, splitBasicLands, type ColorKey, type DeckRating } from '../deckRating';
import { getCareerNewCardPool } from './careerPool';
import { MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import type { StoryCharacterDef } from '../storyCampaign';
import type { AiProfile, CardDef, ManaColor } from '../types';

export interface CareerOpponentDef {
  id: string;
  name: string;
  title: string;
  style: string;
  difficulty: number;
  seed: number;
  /** Exact card strength wanted, instead of the one of the level. */
  power?: number;
  colors?: ColorKey[];
  /** Cards this opponent always brings when the format allows them. */
  signature?: string[];
  portrait?: string;
  /** Who leads the deck in Commander. */
  commander?: string;
  /** How far personal taste moves the choice of cards (5 when absent). */
  taste?: number;
  /** With fewer cards than this, a deck of one colour takes a second one (20 when absent). */
  monoMinimum?: number;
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
  'Idris', 'Soraya', 'Bran', 'Ilena', 'Doruk', 'Mavek', 'Talia', 'Rurik',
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
  const styleIdx = (hash >>> 5) % 10;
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
const FAST = /HASTE|FIRST_STRIKE|DOUBLE_STRIKE|MENACE|TRAMPLE|PROWESS/i;

/** How each style splits its cards; the rest of the 60 are lands. */
const STYLE_PLANS: Record<string, DeckPlan> = {
  Aggro: { creatures: [9, 10, 7, 3, 0], answers: 8, support: 0 },
  Burn: { creatures: [8, 8, 6, 3, 0], answers: 12, support: 0 },
  Tokens: { creatures: [8, 8, 6, 4, 2], answers: 8, support: 0 },
  Voadores: { creatures: [5, 6, 7, 5, 4], answers: 9, support: 0 },
  Midrange: { creatures: [5, 7, 7, 5, 3], answers: 9, support: 0 },
  Controle: { creatures: [3, 6, 6, 5, 4], answers: 10, support: 2 },
  Combo: { creatures: [4, 6, 6, 5, 3], answers: 8, support: 4 },
  Mill: { creatures: [4, 6, 6, 5, 3], answers: 8, support: 4 },
  Ramp: { creatures: [8, 3, 5, 5, 6], answers: 3, support: 6 },
  Reanimar: { creatures: [5, 5, 5, 4, 4], answers: 10, support: 3 },
};

/** Average card strength each level aims for. */
const LEVEL_POWER = [50, 56, 63, 72, 90];

/** Small nudge so each style plays the part: it never outweighs a real gap in card quality. */
function styleBonus(card: CardDef, style: string): number {
  const rules = card.rulesId;
  const has = (re: RegExp) => card.keywords.some((k) => re.test(k));
  switch (style) {
    case 'Aggro':
    case 'Burn':
      // Attackers, not mana makers.
      if (/TAP_ADD/.test(rules)) return -14;
      return has(FAST) ? 7 : /DEAL|DAMAGE/.test(rules) && getCardRole(card) === 'ANSWER' ? 8 : 0;
    case 'Tokens':
      return /TOKEN|ZOMBIES/.test(rules) ? 14 : 0;
    case 'Voadores':
      return has(FLYER) ? 16 : 0;
    case 'Controle':
      return /COUNTER_TARGET|DRAW/.test(rules) ? 7 : 0;
    case 'Combo':
      return /DRAW|FLASHBACK/.test(rules) ? 9 : 0;
    case 'Mill':
      return /DISCARD/.test(rules) ? 12 : has(/FLASH|FLYING/i) ? 4 : 0;
    case 'Ramp':
      return /TAP_ADD_G|SEARCH_TWO|TUTOR_2_LANDS/.test(rules) ? 14 : card.cmc >= 7 ? 16 : card.cmc >= 5 ? 5 : 0;
    case 'Reanimar':
      return /GRAVE|ZOMBIE/i.test(`${rules} ${card.id}`) || has(/DEATHTOUCH|LIFELINK/i) ? 8 : 0;
    default:
      return 0;
  }
}

/**
 * Builds a 60-card deck (its style decides creatures, answers and lands) the opponent can actually cast: every
 * card fits the deck's colours and the lands follow the mana costs. The level decides
 * how strong the cards are, from simple commons (1) to the best of the pool (5).
 */
export function buildCareerOpponentDeck(
  opponent: CareerOpponentDef,
  formatId: MtgFormatId
): string[] {
  const maxCopies = MTG_FORMATS_BY_ID.get(formatId)?.maxCopies ?? 4;
  const plan = STYLE_PLANS[opponent.style] ?? STYLE_PLANS.Midrange;
  const SPELLS = planSize(plan);
  const spells = getCareerNewCardPool(formatId).filter((c) => c.type !== 'LAND');
  const poolFor = (colors: ReadonlyArray<ManaColor>) =>
    spells.filter((c) => c.colors.every((col) => col === 'C' || colors.includes(col)));

  const signature = new Set(opponent.signature);
  let colors: ManaColor[] = [...(opponent.colors?.length ? opponent.colors : (STYLE_COLORS[opponent.style] ?? ['R']))];
  if (colors.length === 1 && poolFor(colors).length < (opponent.monoMinimum ?? 20)) colors = [...colors, PARTNER_COLOR[colors[0]]];
  for (const extra of ['G', 'W', 'B', 'R', 'U'] as const) {
    if (poolFor(colors).length * maxCopies >= SPELLS) break;
    if (!colors.includes(extra)) colors.push(extra);
  }

  const level = Math.max(1, Math.min(5, Math.round(opponent.difficulty)));
  const target = opponent.power ?? LEVEL_POWER[level - 1];
  const rng = rngFrom(opponent.seed);
  // Two rivals of the same style and level still bring different cards.
  const taste = new Map(spells.map((card) => [card.id, rng() * (opponent.taste ?? 5)]));
  // Beginners do not own the best cards of the format.
  const castable = poolFor(colors);
  const modest = castable.filter((c) => signature.has(c.id) || getCardPower(c) <= target + 14);
  const counts = fillDeckPlan({
    pool: modest.length * maxCopies >= SPELLS * 1.4 ? modest : castable,
    mythicCopies: level === 5 ? 3 : 2,
    plan,
    spells: SPELLS,
    maxCopies,
    score: (card) => fitToPower(card, target) + bodyValue(card) + styleBonus(card, opponent.style) + (signature.has(card.id) ? 60 : 0) + (taste.get(card.id) ?? 0),
  });
  const left = SPELLS - [...counts.values()].reduce((a, b) => a + b, 0);

  const entries = [...counts].map(([cardId, qty]) => ({ cardId, qty }));
  const fallback = colors.find((c): c is ColorKey => c !== 'C') ?? 'R';
  const lands = splitBasicLands(getDeckShape(entries).pips, 60 - SPELLS + left, fallback);
  return [...entries, ...lands].flatMap(({ cardId, qty }) => Array.from({ length: qty }, () => cardId));
}

/** Who fills the other seats of a team or four player table: same level, other styles. */
export function getCareerTableMates(
  opponent: CareerOpponentDef,
  formatId: MtgFormatId,
  partner?: CareerOpponentDef
): { ally: StoryCharacterDef; rivals: StoryCharacterDef[] } {
  const tier = Math.max(1, Math.min(5, Math.round(opponent.difficulty)));
  const own = Math.max(0, OPPONENT_STYLES.indexOf(opponent.style as (typeof OPPONENT_STYLES)[number]));
  const stranger = (offset: number) => getCareerOpponent((tier - 1) * 10 + ((own + offset) % 10));
  const seat = (mate: CareerOpponentDef, avatarTint: string): StoryCharacterDef => {
    return {
      id: mate.id,
      name: mate.name,
      title: mate.title,
      scryfallPortraitName: '',
      aiProfile: getCareerAiProfile(mate.style),
      avatarTint,
      commanderCardId: '',
      deckCardIds: buildCareerOpponentDeck(mate, formatId),
    };
  };
  return {
    ally: seat(partner ?? stranger(5), '#34d399'),
    rivals: [seat(stranger(3), '#f97316'), seat(stranger(7), '#facc15')],
  };
}

/** How the AI pilots each style. */
export function getCareerAiProfile(style: string): AiProfile {
  if (style === 'Controle' || style === 'Mill') return 'CONTROL';
  if (style === 'Ramp') return 'RAMP';
  return style === 'Combo' ? 'COMBO' : 'AGGRO';
}

/** The strongest card of the deck: what the player should be ready for. */
export function getCareerOpponentAce(opponent: CareerOpponentDef, formatId: MtgFormatId): CardDef | undefined {
  const cards = new Set(buildCareerOpponentDeck(opponent, formatId));
  return getCareerNewCardPool(formatId)
    .filter((c) => c.type !== 'LAND' && cards.has(c.id))
    .sort((a, b) => getCardPower(b) - getCardPower(a) || b.cmc - a.cmc || a.id.localeCompare(b.id))[0];
}

const RATINGS = new Map<string, DeckRating>();

/** Strength and colours of the deck this opponent brings, to show before the duel. */
export function rateCareerOpponent(opponent: CareerOpponentDef, formatId: MtgFormatId): DeckRating {
  const key = `${formatId}:${opponent.id}:${opponent.style}:${opponent.difficulty}:${opponent.seed}:${opponent.power ?? ''}:${opponent.colors?.join('') ?? ''}`;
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
