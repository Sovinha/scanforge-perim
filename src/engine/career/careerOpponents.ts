// Procedural career opponents: 50 NPCs (10 styles x 5 tiers) with deterministic
// style-based decks. Pure engine code — no DOM/network.
import { CARDS_BY_ID } from '../catalog';
import { extractCardId } from '../duelTypes';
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
  const tier = (hash % maxTier) + 1;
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

/**
 * Builds a style-flavoured 60-card deck (24 basics + 36 spells) for a career
 * opponent. Falls back gracefully when the legal pool is too small.
 */
export function buildCareerOpponentDeck(
  opponent: CareerOpponentDef,
  formatId: MtgFormatId
): string[] {
  const colors = STYLE_COLORS[opponent.style] ?? ['R'];
  const pool = getCareerCardPool(formatId).filter((c) => {
    if (c.type === 'LAND') return false;
    if (c.colors.length === 0) return true;
    return c.colors.some((col) => colors.includes(col));
  });
  const rng = rngFrom(opponent.seed);
  const spells: CardDef[] = [];
  const maxCopies = MTG_FORMATS_BY_ID.get(formatId)?.maxCopies ?? 4;
  const maxCmc = opponent.difficulty <= 2 ? 4 : opponent.difficulty <= 4 ? 6 : 8;
  const scored = pool.filter((c) => (c.cmc ?? 0) <= maxCmc);
  const bombs = pool
    .filter((c) => (c.cmc ?? 0) > maxCmc && (c.tierCap === 'RARE' || c.tierCap === 'MYTHIC'))
    .sort((a, b) => (b.cmc ?? 0) - (a.cmc ?? 0))
    .slice(0, 3 + opponent.difficulty);
  const pickN = (list: CardDef[], n: number): void => {
    const working = [...list];
    for (let i = 0; i < n && working.length > 0; i += 1) {
      const idx = Math.floor(rng() * working.length) % working.length;
      spells.push(working.splice(idx, 1)[0]);
    }
  };
  // Finishers first: the 36 spell slots fill up in order, so they used to be cut.
  spells.push(...bombs.slice(0, Math.min(6, opponent.difficulty)));
  pickN(scored, 36);

  const deck: string[] = [];
  const counts = new Map<string, number>();
  for (const card of spells) {
    const wanted = card.tierCap === 'COMMON' ? 4 : card.tierCap === 'UNCOMMON' ? 3 : 2;
    const copies = Math.min(maxCopies, wanted);
    for (let i = 0; i < copies && deck.length < 36; i += 1) {
      deck.push(card.id);
      counts.set(card.id, (counts.get(card.id) ?? 0) + 1);
    }
  }
  const basicByColor: Record<string, string> = {
    W: 'plains', U: 'island', B: 'swamp', R: 'mountain', G: 'forest',
  };
  const primary = colors[0];
  while (deck.length < 60) {
    deck.push(colors.length > 1 && deck.length % 4 === 0
      ? basicByColor[colors[1]] ?? 'island'
      : basicByColor[primary] ?? 'mountain');
  }
  return deck;
}

export function careerOpponentById(id: string): CareerOpponentDef | undefined {
  const m = id.match(/career-npc-(\d+)/);
  if (!m) return undefined;
  const idx = Number.parseInt(m[1], 10);
  return idx >= 0 && idx < CAREER_OPPONENT_POOL_SIZE ? getCareerOpponent(idx) : undefined;
}
