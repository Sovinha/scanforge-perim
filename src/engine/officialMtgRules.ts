import { CARDS_BY_ID } from './catalog';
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
  const tl = (dyn?.typeLine ?? '').toLowerCase();
  return (
    PLANESWALKER_CARD_IDS.has(card.id) ||
    tl.includes('planeswalker') ||
    card.keywords.some((k) => k.toLowerCase() === 'planeswalker')
  );
}

export function isLegendaryCardId(cardId: string): boolean {
  const id = extractCardId(cardId);
  if (ALL_LEGENDARY_CARD_IDS.has(id)) return true;
  const dyn = getDynamicCardRecord(id);
  if (dyn?.typeLine && dyn.typeLine.toLowerCase().includes('legendary')) {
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
  if (!card) return { legal: false, reason: `Carta desconhecida: ${id}` };
  if (isPlaneswalkerCard(card)) {
    return {
      legal: false,
      reason: `${card.name} é Planeswalker sem texto "can be your commander" (Regra 903.3).`,
    };
  }
  if (card.type !== 'CREATURE') {
    return {
      legal: false,
      reason: `${card.name} não é criatura lendária (Regra 903.3).`,
    };
  }
  if (!isLegendaryCardId(id)) {
    return {
      legal: false,
      reason: `${card.name} não possui supertipo Lendário (Regra 903.3).`,
    };
  }
  if (isCardBannedInFormat(id, 'COMMANDER')) {
    return {
      legal: false,
      reason: `${card.name} está banida em Commander (Dez/2026).`,
    };
  }
  return { legal: true };
}

export function getCardColorIdentity(card: CardDef): Set<ManaColor> {
  const set = new Set<ManaColor>();
  for (const c of card.colors) {
    if (c !== 'C') set.add(c);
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
  // Parse manaCost symbols {W}{U}{B}{R}{G}
  const matches = card.manaCost.match(/\{([WUBRG])\}/g);
  if (matches) {
    for (const m of matches) {
      const sym = m.replace(/[{}]/g, '') as ManaColor;
      set.add(sym);
    }
  }
  return set;
}

export interface CommanderValidationResult {
  valid: boolean;
  violations: string[];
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
      violations: ['Comandante obrigatório no formato Commander (Regra 903.3).'],
    };
  }

  const cmdCheck = isLegalCommanderCard(commanderCardId);
  if (!cmdCheck.legal) {
    violations.push(cmdCheck.reason ?? 'Comandante ilegal (Regra 903.3).');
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
      violations.push(`Carta desconhecida no deck: ${cid}`);
      continue;
    }

    // Rule 903.5b: Singleton
    if (!BASIC_LAND_IDS.has(cid) && qty > 1) {
      violations.push(
        `Violação Singleton (903.5b): ${card.name} tem ${qty} cópias (máximo 1).`
      );
    }

    // Official Commander Banlist
    if (isCardBannedInFormat(cid, 'COMMANDER')) {
      violations.push(`Carta banida em Commander: ${card.name}.`);
    }

    // Rule 903.4 / 903.5c: Color Identity
    const cardIdColors = getCardColorIdentity(card);
    for (const col of cardIdColors) {
      if (!cmdIdentity.has(col)) {
        violations.push(
          `Violação de Identidade de Cor (903.5c): ${card.name} contém {${col}}, fora da identidade de ${cmdCard?.name ?? commanderCardId}.`
        );
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
