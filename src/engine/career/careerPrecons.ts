import { CARDS_BY_ID } from '../catalog';
import { isCardComplete } from '../cardIntake';
import { isBasicLandId } from '../collection';
import { getAllDynamicCards, registerDynamicCards, unregisterDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import type { DeckEntry } from '../types';
import type { CareerDeckState } from './careerTypes';

// The official Commander precons a Commander career starts with. The lists and their cards are in
// src/data/careerPrecons.json (made by scripts/sync-precons.ts), downloaded only by who picks one.

export type CareerPreconId = 'THOPTERS' | 'QUANDRIX' | 'LOREHOLD' | 'ELEMENTALS' | 'MULTIVERSE';

export interface CareerPreconDef {
  id: CareerPreconId;
  name: string;
  edition: string;
  /** English name, also the picture of the deck. */
  commander: string;
  colors: ReadonlyArray<'W' | 'U' | 'B' | 'R' | 'G'>;
  /** How hard it is to play. */
  ease: string;
  description: string;
}

/** The easiest to start with comes first. */
export const CAREER_PRECONS: ReadonlyArray<CareerPreconDef> = [
  {
    id: 'THOPTERS',
    name: 'Keen Engineering',
    edition: 'Foundations',
    commander: 'Sai, Master Thopterist',
    colors: ['U'],
    ease: 'Ideal para iniciantes',
    description: 'Cada artefato conjurado cria um tóptero que voa. Compra cartas com facilidade.',
  },
  {
    id: 'QUANDRIX',
    name: 'Quandrix Unlimited',
    edition: 'Secrets of Strixhaven',
    commander: 'Zimone, Infinite Analyst',
    colors: ['G', 'U'],
    ease: 'Fácil',
    description: 'Gera muita mana e gasta tudo em mágicas de custo X, cada vez maiores.',
  },
  {
    id: 'LOREHOLD',
    name: 'Lorehold Spirit',
    edition: 'Secrets of Strixhaven',
    commander: 'Quintorius, History Chaser',
    colors: ['R', 'W'],
    ease: 'Médio',
    description: 'Tira cartas do cemitério e enche a mesa de Espíritos. Sofre se exilarem o cemitério.',
  },
  {
    id: 'ELEMENTALS',
    name: 'Dance of the Elements',
    edition: 'Lorwyn Eclipsed',
    commander: 'Ashling, the Limitless',
    colors: ['W', 'U', 'B', 'R', 'G'],
    ease: 'Médio',
    description: 'Elementais das cinco cores que agem ao entrar. Depende da comandante e da mana certa.',
  },
  {
    id: 'MULTIVERSE',
    name: 'Multiverse Reforged',
    edition: 'Reality Fracture',
    commander: 'Jace, Multiverse Architect',
    colors: ['W', 'U', 'B', 'R'],
    ease: 'Para quem já joga',
    description: 'Troca uma ficha pequena por uma criatura enorme do topo do grimório. Explosivo e menos constante.',
  },
];

interface PreconData {
  commander: string;
  cards: Array<[string, number]>;
  spares: string[];
}

export interface CareerStarter {
  deck: CareerDeckState;
  collection: Record<string, number>;
  /** Cards of the official list that others stand in for, until the table plays them whole. */
  replaced: string[];
}

/** The official list; a card the table doesn't play whole gives its place to a reserve of the same deck. */
export function buildPreconStarter({ commander, cards, spares }: PreconData): CareerStarter {
  const counts = new Map<string, number>();
  const replaced: string[] = [];
  const reserve = spares.filter((id) => isComplete(id));
  const add = (id: string, qty: number) => counts.set(id, (counts.get(id) ?? 0) + qty);
  for (const [cardId, qty] of cards) {
    if (isBasicLandId(cardId) || isComplete(cardId)) add(cardId, qty);
    else {
      replaced.push(cardId);
      const other = reserve.shift();
      if (!other) throw new Error(`Sem reserva para ${cardId}`);
      add(other, qty);
    }
  }
  const entries: DeckEntry[] = [...counts].map(([cardId, qty]) => ({ cardId, qty }));
  return {
    deck: { entries, sideboard: [], commanderCardId: commander },
    collection: { [commander]: 1, ...Object.fromEntries([...counts].filter(([id]) => !isBasicLandId(id))) },
    replaced,
  };
}

const isComplete = (cardId: string): boolean => {
  const card = CARDS_BY_ID.get(cardId);
  return Boolean(card && isCardComplete(card));
};

/** Downloads the deck and keeps its cards with the player's own. */
export async function loadCareerPrecon(id: CareerPreconId): Promise<CareerStarter> {
  const loaded = await import('@/data/careerPrecons.json');
  const file = (loaded.default ?? loaded) as unknown as { decks: Record<CareerPreconId, PreconData>; records: DynamicMtgCardRecord[] };
  const data = file.decks[id];
  const inDeck = new Set([data.commander, ...data.cards.map(([c]) => c), ...data.spares]);
  const had = new Set(getAllDynamicCards().map((r) => r.card.id));
  const fresh = file.records.filter((r) => inDeck.has(r.card.id) && !had.has(r.card.id));
  // Known first, to tell which ones are whole; only what the player gets stays in the catalogue.
  registerDynamicCards(fresh, false);
  const starter = buildPreconStarter(data);
  unregisterDynamicCards(fresh.map((r) => r.card.id));
  registerDynamicCards(fresh.filter((r) => starter.collection[r.card.id]), true);
  return { ...starter, deck: { ...starter.deck, name: CAREER_PRECONS.find((p) => p.id === id)?.name } };
}
