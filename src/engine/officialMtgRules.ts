import { CARDS_BY_ID } from './catalog';
import { getCardRulesText } from './cardRules';
import { getDynamicCardRecord } from './dynamicCards';
import { extractCardId } from './duelTypes';
import { isCardBannedInFormat } from './banlist';
import type { CardDef, DeckEntry, ManaColor } from './types';

export type RulesMode = 'OFFICIAL_MTG' | 'SCANFORGE_HYBRID';

export interface HpDeltaEvent {
  turn: number;
  source: string;
  targetSeatId: string;
  targetName: string;
  delta: number;
  hpBefore: number;
  hpAfter: number;
}

export const BASIC_LAND_IDS = new Set<string>([
  'plains',
  'island',
  'swamp',
  'mountain',
  'forest',
]);

export const PLANESWALKER_CARD_IDS = new Set<string>([
  'gideon-blackblade',
  'chandra-fire-artisan',
  'dovin-hand-of-control',
  'domri-anarch-of-bolas',
  'liliana-dreadhorde-general',
  'jace-wielder-of-mysteries',
  'nicol-bolas-dragon-god',
  'tezzeret-master-of-the-bridge',
]);

export const ALL_LEGENDARY_CARD_IDS = new Set<string>([
  'mox-opal',
  'thalia-guardian',
  'sheoldred-apocalypse',
  'questing-beast-perim',
  'ragavan-nimble-pilferer',
  'azorius-sky-judge',
  'orzhov-pontiff-knight',
  'kroxa-flame-titan',
  'simic-bio-leviathan',
  'boros-aurelia-vanguard',
  'god-eternal-kefnet',
  'god-eternal-bontu',
  'lyra-dawnbringer',
  ...Array.from(PLANESWALKER_CARD_IDS),
]);

export function isPlaneswalkerCardId(cardId: string): boolean {
  return PLANESWALKER_CARD_IDS.has(extractCardId(cardId));
}

export function isPlaneswalkerCard(card: CardDef | undefined): boolean {
  if (!card) return false;
  const dyn = getDynamicCardRecord(card.id);
  if (PLANESWALKER_CARD_IDS.has(card.id)) return true;
  // A creature with a planeswalker on its other side is a creature until it is turned over.
  if (dyn?.typeLine) return /planeswalker/i.test(dyn.typeLine.split('//')[0]);
  return card.keywords.some((k) => k.toLowerCase() === 'planeswalker');
}

export function isLegendaryCardId(cardId: string): boolean {
  const id = extractCardId(cardId);
  if (ALL_LEGENDARY_CARD_IDS.has(id)) return true;
  const dyn = getDynamicCardRecord(id);
  if (dyn?.typeLine && dyn.typeLine.split('//')[0].toLowerCase().includes('legendary')) {
    return true;
  }
  return false;
}

export function isLegalCommanderCard(cardId: string): {
  legal: boolean;
  reason?: string;
} {
  const id = extractCardId(cardId);
  const card = CARDS_BY_ID.get(id);
  if (!card) return { legal: false, reason: 'O jogo não conhece o comandante deste deck.' };
  if (isCardBannedInFormat(id, 'COMMANDER')) {
    return { legal: false, reason: `${card.name} está banida em Commander.` };
  }
  if (/can be your commander/i.test(getDynamicCardRecord(id)?.oracleText ?? '')) return { legal: true };
  // Rule 903.3 also takes legendary Vehicles, and Spacecraft with power and toughness.
  const line = (getDynamicCardRecord(id)?.typeLine ?? '').split('//')[0];
  const isCreature =
    (card.type === 'CREATURE' && !isPlaneswalkerCard(card)) || /\bVehicle\b/.test(line) || (/\bSpacecraft\b/.test(line) && card.power !== undefined);
  if (!isCreature || !isLegendaryCardId(id)) {
    return {
      legal: false,
      reason: `${card.name} não pode ser comandante: precisa ser criatura (ou veículo) lendária, ou dizer na carta que pode.`,
    };
  }
  return { legal: true };
}

const BASIC_TYPE_COLOR: ReadonlyArray<[string, ManaColor]> = [
  ['Plains', 'W'],
  ['Island', 'U'],
  ['Swamp', 'B'],
  ['Mountain', 'R'],
  ['Forest', 'G'],
];

/** Every colour in the cost, the rules text (reminder text left out) and the basic land types. */
export function getCardColorIdentity(card: CardDef): Set<ManaColor> {
  const set = new Set<ManaColor>();
  const record = getDynamicCardRecord(card.id);
  // An imported land lists the colors it makes: "any color" is not part of the identity (CR 903.4).
  if (!record || card.type !== 'LAND') {
    for (const c of card.colors) {
      if (c !== 'C') set.add(c);
    }
  }
  // Basic / dual land color identity
  if (card.id === 'plains') set.add('W');
  if (card.id === 'island') set.add('U');
  if (card.id === 'swamp') set.add('B');
  if (card.id === 'mountain') set.add('R');
  if (card.id === 'forest') set.add('G');
  if (card.rulesId === 'SHOCK_LAND_BR') {
    set.add('B');
    set.add('R');
  }
  if (card.rulesId === 'SHOCK_LAND_BG' || card.rulesId === 'FAST_LAND_BG') {
    set.add('B');
    set.add('G');
  }
  if (card.rulesId === 'SHOCK_LAND_RG') {
    set.add('R');
    set.add('G');
  }
  const rules = (record?.oracleText ?? getCardRulesText(card) ?? '').replace(/\([^)]*\)/g, '');
  for (const [symbol] of `${card.manaCost}${rules}`.matchAll(/\{[^}]+\}/g)) {
    for (const color of symbol.toUpperCase().match(/[WUBRG]/g) ?? []) set.add(color as ManaColor);
  }
  for (const [type, color] of BASIC_TYPE_COLOR) {
    if (record?.typeLine.includes(type)) set.add(color);
  }
  return set;
}

const COLOR_PT: Partial<Record<ManaColor, string>> = { W: 'branco', U: 'azul', B: 'preto', R: 'vermelho', G: 'verde' };

export interface CommanderValidationResult {
  valid: boolean;
  violations: string[];
}

/** "A deck can have any number of / up to nine cards named X" takes the place of the format's limit. */
export function copyLimit(cardId: string, usual: number): number {
  const m = getDynamicCardRecord(cardId)?.oracleText?.match(/A deck can have (any number of|up to (\w+)) cards named/i);
  if (!m) return usual;
  return m[2] ? ({ seven: 7, nine: 9 }[m[2].toLowerCase()] ?? usual) : 99;
}

/**
 * Validates a Commander deck against official MTG Rule 903 (2026):
 * - 903.3: Legal Legendary Creature Commander
 * - 903.5b: Singleton (max 1 copy of non-basic cards)
 * - 903.4 / 903.5c: Color Identity subset of Commander
 * - Official Dec 2026 Banlist (e.g. Primeval Titan banned)
 */
export function validateCommanderDeckOfficial(
  entries: DeckEntry[],
  commanderCardId: string | null | undefined
): CommanderValidationResult {
  const violations: string[] = [];

  if (!commanderCardId) {
    return {
      valid: false,
      violations: ['Falta escolher o comandante.'],
    };
  }

  const cmdCheck = isLegalCommanderCard(commanderCardId);
  if (!cmdCheck.legal) {
    violations.push(cmdCheck.reason ?? 'Este comandante não vale.');
  }

  const cmdCard = CARDS_BY_ID.get(extractCardId(commanderCardId));
  const cmdIdentity = cmdCard
    ? getCardColorIdentity(cmdCard)
    : new Set<ManaColor>();

  const counts = new Map<string, number>();
  for (const e of entries) {
    const cid = extractCardId(e.cardId);
    counts.set(cid, (counts.get(cid) ?? 0) + e.qty);
  }

  for (const [cid, qty] of counts.entries()) {
    const card = CARDS_BY_ID.get(cid);
    if (!card) {
      violations.push(`O jogo não conhece uma carta do deck (${cid}). Importe a lista de novo.`);
      continue;
    }

    // Rule 903.5b: Singleton
    if (!BASIC_LAND_IDS.has(cid) && qty > copyLimit(cid, 1)) {
      violations.push(
        `${card.name}: em Commander só pode 1 cópia (o deck tem ${qty}).`
      );
    }

    // Official Commander Banlist
    if (isCardBannedInFormat(cid, 'COMMANDER')) {
      violations.push(`${card.name} está banida em Commander.`);
    }

    // Rule 903.4 / 903.5c: Color Identity
    const cardIdColors = getCardColorIdentity(card);
    for (const col of cardIdColors) {
      if (!cmdIdentity.has(col)) {
        violations.push(
          `${card.name} tem ${COLOR_PT[col] ?? col}, cor que o comandante ${cmdCard?.name ?? commanderCardId} não tem.`
        );
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
