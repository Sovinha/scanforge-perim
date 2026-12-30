import { grantId } from './cardFaces';
import { CARDS_BY_ID } from './catalog';
import type { CardDef, ManaColor } from './types';

/**
 * Abilities one card gives to another in quotes ("Enchanted creature has "{T}: Draw a card.""). The
 * quote travels among the keywords of whoever has it and is read like a card with that text alone.
 */
export const HAS = 'Has: ';

interface Holder {
  tempKeywords?: string[];
  permanentKeywords?: string[];
  tokenKeywords?: string[];
  attachedGrants?: Record<string, { keywords: string[] }>;
}

export function grantedTexts(perm: Holder): string[] {
  const out: string[] = [];
  const look = (list: string[] | undefined) => {
    for (const k of list ?? []) if (k.startsWith(HAS)) out.push(k.slice(HAS.length));
  };
  look(perm.tempKeywords);
  look(perm.permanentKeywords);
  look(perm.tokenKeywords);
  for (const key in perm.attachedGrants) look(perm.attachedGrants[key].keywords);
  return out;
}

export const grantedCards = (perm: Holder): CardDef[] => [...new Set(grantedTexts(perm))].flatMap((text) => CARDS_BY_ID.get(grantId(text)) ?? []);

const TAP_MANA = /^\{T\}: Add (one mana of any color|\{[WUBRGC]\}(?:(?:,? or |, )\{[WUBRGC]\})*)\.?$/i;

/** Colors of "{T}: Add {G}." in quotes, or null when the quote says something else. */
export function grantedMana(text: string): ManaColor[] | null {
  const made = text.match(TAP_MANA)?.[1];
  if (!made) return null;
  return /any/i.test(made) ? ['W', 'U', 'B', 'R', 'G'] : [...made.matchAll(/\{(.)\}/g)].map((m) => m[1].toUpperCase() as ManaColor);
}
