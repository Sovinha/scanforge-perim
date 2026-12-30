import type { CardDef } from './types';
import { getCardRulesText } from './cardRules';
import { getDynamicCardRecord } from './dynamicCards';
import { readStation } from './stationText';

export type ArenaTokenKind =
  | 'SOLDIER'
  | 'ZOMBIE'
  | 'BEAST'
  | 'WURM_DEATHTOUCH'
  | 'WURM_LIFELINK'
  | 'TREASURE'
  | 'FOOD'
  | 'CLUE'
  | 'BLOOD'
  | 'MAP'
  | 'JUNK'
  | 'POWERSTONE'
  | 'GOLD'
  | 'INCUBATOR'
  | 'LANDER';

export interface ArenaTokenSpec {
  cardId: string;
  label: string;
  power: number;
  toughness: number;
  keywords: string[];
  manaCost?: string;
  requiresTap?: boolean;
  requiresSacrifice?: boolean;
  requiresDiscard?: boolean;
  sorceryOnly?: boolean;
  activationLabel?: string;
  activationEffect?:
    | 'ADD_ANY_COLOR'
    | 'ADD_COLORLESS_ARTIFACT'
    | 'GAIN_3_LIFE'
    | 'DRAW_1'
    | 'EXPLORE'
    | 'EXILE_TOP_DRAW'
    | 'TRANSFORM_PHYREXIAN'
    | 'FETCH_BASIC_LAND_TAPPED';
}

export const PREDEFINED_TOKEN_SPECS: Record<ArenaTokenKind, ArenaTokenSpec> = {
  SOLDIER: {
    cardId: 'token-soldier',
    label: 'Ficha Soldado 1/1',
    power: 1,
    toughness: 1,
    keywords: [],
  },
  ZOMBIE: {
    cardId: 'token-zombie',
    label: 'Ficha Zumbi 2/2',
    power: 2,
    toughness: 2,
    keywords: [],
  },
  BEAST: {
    cardId: 'token-beast',
    label: 'Ficha Besta 3/3',
    power: 3,
    toughness: 3,
    keywords: [],
  },
  WURM_DEATHTOUCH: {
    cardId: 'token-wurm-deathtouch',
    label: 'Ficha Vorme 3/3 (Toque Mortífero)',
    power: 3,
    toughness: 3,
    keywords: ['Deathtouch', 'Artifact'],
  },
  WURM_LIFELINK: {
    cardId: 'token-wurm-lifelink',
    label: 'Ficha Vorme 3/3 (Vínculo com a Vida)',
    power: 3,
    toughness: 3,
    keywords: ['Lifelink', 'Artifact'],
  },
  TREASURE: {
    cardId: 'token-treasure',
    label: 'Ficha Tesouro',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    requiresTap: true,
    requiresSacrifice: true,
    activationLabel: '{T}, sacrificar: {ANY}',
    activationEffect: 'ADD_ANY_COLOR',
  },
  GOLD: {
    cardId: 'token-gold',
    label: 'Ficha Ouro',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    requiresTap: false,
    requiresSacrifice: true,
    activationLabel: 'Sacrificar: {ANY}',
    activationEffect: 'ADD_ANY_COLOR',
  },
  POWERSTONE: {
    cardId: 'token-powerstone',
    label: 'Ficha Pedra de Energia',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    requiresTap: true,
    requiresSacrifice: false,
    activationLabel: '{T}: {C}',
    activationEffect: 'ADD_COLORLESS_ARTIFACT',
  },
  FOOD: {
    cardId: 'token-food',
    label: 'Ficha Comida',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{2}',
    requiresTap: true,
    requiresSacrifice: true,
    activationLabel: '{2}{T}, sacrificar: +3 de vida',
    activationEffect: 'GAIN_3_LIFE',
  },
  CLUE: {
    cardId: 'token-clue',
    label: 'Ficha Pista',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{2}',
    requiresTap: false,
    requiresSacrifice: true,
    activationLabel: '{2}, sacrificar: comprar 1',
    activationEffect: 'DRAW_1',
  },
  BLOOD: {
    cardId: 'token-blood',
    label: 'Ficha Sangue',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{1}',
    requiresTap: true,
    requiresSacrifice: true,
    requiresDiscard: true,
    activationLabel: '{1}{T}, descartar e sacrificar: comprar 1',
    activationEffect: 'DRAW_1',
  },
  MAP: {
    cardId: 'token-map',
    label: 'Ficha Mapa',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{1}',
    requiresTap: true,
    requiresSacrifice: true,
    sorceryOnly: true,
    activationLabel: '{1}{T}, sacrificar: explorar',
    activationEffect: 'EXPLORE',
  },
  JUNK: {
    cardId: 'token-junk',
    label: 'Ficha Sucata',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    requiresTap: true,
    requiresSacrifice: true,
    sorceryOnly: true,
    activationLabel: '{T}, sacrificar: exilar o topo e jogar',
    activationEffect: 'EXILE_TOP_DRAW',
  },
  INCUBATOR: {
    cardId: 'token-incubator',
    label: 'Ficha Incubadora',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{2}',
    requiresTap: false,
    requiresSacrifice: false,
    activationLabel: '🥚 {2}: Transformar',
    activationEffect: 'TRANSFORM_PHYREXIAN',
  },
  LANDER: {
    cardId: 'token-lander',
    label: 'Ficha Lander',
    power: 0,
    toughness: 0,
    keywords: ['Artifact'],
    manaCost: '{2}',
    requiresTap: true,
    requiresSacrifice: true,
    activationLabel: '🚀 {2},{T},Sac: Terreno',
    activationEffect: 'FETCH_BASIC_LAND_TAPPED',
  },
};

const CARD_ID_TO_TOKEN_SPEC = new Map<string, { kind: ArenaTokenKind; spec: ArenaTokenSpec }>();
for (const [k, spec] of Object.entries(PREDEFINED_TOKEN_SPECS) as Array<
  [ArenaTokenKind, ArenaTokenSpec]
>) {
  CARD_ID_TO_TOKEN_SPEC.set(spec.cardId, { kind: k, spec });
}

export function getActivatableTokenSpec(
  tokenCardId: string
): { kind: ArenaTokenKind; spec: ArenaTokenSpec } | null {
  const entry = CARD_ID_TO_TOKEN_SPEC.get(tokenCardId);
  if (!entry || !entry.spec.activationEffect) return null;
  return entry;
}

function getOracleAndType(card: CardDef): { oracle: string; typeLine: string } {
  const dyn = getDynamicCardRecord(card.id);
  return {
    oracle: dyn?.oracleText ?? getCardRulesText(card) ?? '',
    typeLine: (dyn?.typeLine ?? '').toLowerCase(),
  };
}

/**
 * Off-board Hand & Graveyard Action Parsers (Cycling, Flashback, Unearth, Escape, Ninjutsu).
 */
export function parseCyclingCost(card: CardDef): string | null {
  const { oracle } = getOracleAndType(card);
  const m =
    oracle.match(/\bcycling\s+((?:\{[0-9WUBRGCX/P]+\})+)/i) ??
    oracle.match(/\breciclar\s+((?:\{[0-9WUBRGCX/P]+\})+)/i);
  return m ? m[1].toUpperCase() : null;
}

export function parseFlashbackCost(card: CardDef): string | null {
  const { oracle } = getOracleAndType(card);
  const m =
    oracle.match(/\bflashback\s+((?:\{[0-9WUBRGCX/P]+\})+)/i) ??
    oracle.match(/\brecapitular\s+((?:\{[0-9WUBRGCX/P]+\})+)/i);
  return m ? m[1].toUpperCase() : null;
}

export function parseUnearthCost(card: CardDef): string | null {
  const { oracle } = getOracleAndType(card);
  const m =
    oracle.match(/\bunearth\s+((?:\{[0-9WUBRGCX/P]+\})+)/i) ??
    oracle.match(/\bdesenterrar\s+((?:\{[0-9WUBRGCX/P]+\})+)/i);
  return m ? m[1].toUpperCase() : null;
}

export function parseEscapeCost(card: CardDef): { manaCost: string; exileCount: number } | null {
  const { oracle } = getOracleAndType(card);
  const m =
    oracle.match(/\bescape[—\s]+((?:\{[0-9WUBRGCX/P]+\})+)[\s\S]*?exile\s+(\w+)\s+other/i) ??
    oracle.match(/\bescapar[—\s]+((?:\{[0-9WUBRGCX/P]+\})+)[\s\S]*?exile\s+(\w+)\s+outro/i);
  if (!m) return null;
  const word = m[2].toLowerCase();
  const count =
    word === 'two' || word === 'dois'
      ? 2
      : word === 'three' || word === 'três'
        ? 3
        : word === 'four' || word === 'quatro'
          ? 4
          : word === 'five' || word === 'cinco'
            ? 5
            : Number.parseInt(word, 10) || 3;
  return { manaCost: m[1].toUpperCase(), exileCount: count };
}

export function parseNinjutsuCost(card: CardDef): string | null {
  const { oracle } = getOracleAndType(card);
  const m = oracle.match(/\bninjutsu\s+((?:\{[0-9WUBRGCX/P]+\})+)/i);
  return m ? m[1].toUpperCase() : null;
}

/**
 * 2025–2026 Subtype Helpers (Station for Spacecraft/Planet, Room, Case).
 */
const stationOf = (card: CardDef) => readStation(getOracleAndType(card).oracle, card.power !== undefined);

/** Whether creatures can charge this card, creature or not. */
export const hasStation = (card: CardDef): boolean => stationOf(card) !== null;

/** Charge counters that make it a creature; null when it never becomes one (planets, some ships). */
export const getStationCreatureAt = (card: CardDef): number | null => stationOf(card)?.creatureAt ?? null;

/** The next number worth reaching, for "4/8 cargas"; the last one when all were reached. */
export function getStationGoal(card: CardDef, charge: number): number {
  const steps = (stationOf(card)?.levels ?? []).map((l) => l.at);
  return steps.find((at) => at > charge) ?? steps.at(-1) ?? 0;
}

export function isRoomCard(card: CardDef): boolean {
  const { typeLine } = getOracleAndType(card);
  return typeLine.includes('room');
}

export function parseRoomUnlockCost(card: CardDef): string {
  const { oracle } = getOracleAndType(card);
  const m = oracle.match(/((?:\{[0-9WUBRGC]\})+)\s*:\s*unlock/i);
  if (m) return m[1].toUpperCase();
  return card.manaCost || '{2}';
}

export function isCaseCard(card: CardDef): boolean {
  const { typeLine, oracle } = getOracleAndType(card);
  return typeLine.includes('case') || oracle.toLowerCase().includes('to solve —');
}

/**
 * Transforming Double-Faced Card (TDFC) Helper:
 * Includes Vorinclex // The Grand Evolution (Vorinclex // A Grande Evolução)
 * and any card with "Exile ~, then return it to the battlefield transformed".
 */
export function isVorinclexTransformCard(card: CardDef): boolean {
  const n = card.name.toLowerCase();
  return n.includes('vorinclex') && !n.includes('monstrous raider') && !n.includes('voice of hunger');
}

export function getTransformActivationCost(card: CardDef): string | null {
  if (isVorinclexTransformCard(card)) return '{6}{G}{G}';
  // With the other face known it is an ability like any other.
  if (getDynamicCardRecord(card.id)?.back) return null;
  const { oracle } = getOracleAndType(card);
  const m = oracle.match(
    /((?:\{[0-9WUBRGC]\})+)\s*:\s*exile\b.*?\btransformed/i
  );
  return m ? m[1].toUpperCase() : null;
}
