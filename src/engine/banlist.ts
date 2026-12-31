import legalities from '@/data/legalities.json';
import { frontCardId } from './cardFaces';
import { getCanonicalEnglishName } from './cardCanonical';
import { CARDS_BY_ID } from './catalog';
import { getDynamicCardRecord } from './dynamicCards';
import { FORMAT_LETTER } from './legality';
import type { DeckEntry } from './types';

/** Formats with an official banlist. */
export type LegalityFormat = keyof typeof FORMAT_LETTER;

const DATA = legalities as {
  updatedAt: string;
  standardSets: string[];
  banned: Record<string, string[]>;
  byCardId: Record<string, string>;
};

/** Day the official lists were last read. */
export const LEGALITY_UPDATED_AT = DATA.updatedAt;

const FORMAT_LABEL: Record<LegalityFormat, string> = {
  STANDARD: 'Padrão',
  PAUPER: 'Pauper',
  COMMANDER: 'Commander',
  MODERN: 'Modern',
  LEGACY: 'Legacy',
};
const FORMATS = Object.keys(FORMAT_LETTER) as LegalityFormat[];

const BANNED_NAMES = new Map(
  FORMATS.map((format) => [format, new Set((DATA.banned[FORMAT_LETTER[format]] ?? []).map((n) => n.toLowerCase()))])
);
const STANDARD_SETS = new Set(DATA.standardSets.map((code) => code.toLowerCase()));

/** Whether the edition is in Standard today. */
export const isStandardSet = (setCode: string): boolean => STANDARD_SETS.has(setCode.toLowerCase());

/** English name of the card, '' when it isn't a real one. */
export const getExactCardName = (cardId: string): string => getDynamicCardRecord(cardId)?.exactName ?? getCanonicalEnglishName(cardId) ?? '';

const exactNameOf = (cardId: string): string => getExactCardName(cardId).toLowerCase();

/** Whether the official banlist of the format names this card. */
export function isCardBannedInFormat(cardId: string, format: string): boolean {
  return BANNED_NAMES.get(format as LegalityFormat)?.has(exactNameOf(cardId)) ?? false;
}

/** Whether the card may be played in the format: right sets and rarity, and not banned. */
export function isOfficiallyLegal(cardId: string, format: LegalityFormat): boolean {
  const id = frontCardId(cardId);
  const record = getDynamicCardRecord(id);
  const letters = record ? record.legal : DATA.byCardId[id];
  if (letters !== undefined) return letters.includes(FORMAT_LETTER[format]);
  if (!record || isCardBannedInFormat(id, format)) return false;
  // Imported before the site stored legality: the set and rarity are all there is to go by.
  if (format === 'STANDARD') return STANDARD_SETS.has(record.setCode.toLowerCase());
  if (format === 'PAUPER') return record.card.tierCap === 'COMMON';
  return true;
}

export function getCardBanInfo(cardId: string): {
  bannedInCommander: boolean;
  bannedInModern: boolean;
  bannedInLegacy: boolean;
  reasonPt?: string;
} {
  const banned = FORMATS.filter((format) => isCardBannedInFormat(cardId, format));
  return {
    bannedInCommander: banned.includes('COMMANDER'),
    bannedInModern: banned.includes('MODERN'),
    bannedInLegacy: banned.includes('LEGACY'),
    reasonPt: banned.length > 0 ? `Banida em ${banned.map((f) => FORMAT_LABEL[f]).join(', ')}.` : undefined,
  };
}

export interface DeckLegalityViolation {
  cardId: string;
  cardName: string;
  reasonPt: string;
}

export interface DeckLegalityResult {
  format: LegalityFormat;
  legal: boolean;
  violations: DeckLegalityViolation[];
}

/** Banned cards of a deck, one entry per card. */
export function validateDeckLegality(entries: DeckEntry[], format: LegalityFormat = 'COMMANDER'): DeckLegalityResult {
  const violations = [...new Set(entries.map((e) => e.cardId))]
    .filter((cardId) => isCardBannedInFormat(cardId, format))
    .map((cardId) => ({
      cardId,
      cardName: CARDS_BY_ID.get(cardId)?.name ?? cardId,
      reasonPt: `Banida em ${FORMAT_LABEL[format]}.`,
    }));
  return { format, legal: violations.length === 0, violations };
}

/** Names on the official banlist of the format, in alphabetical order. */
export const getBannedNames = (format: LegalityFormat): string[] => [...(DATA.banned[FORMAT_LETTER[format]] ?? [])].sort((a, b) => a.localeCompare(b));

/** Set codes in Standard, newest first. */
export const getStandardSetCodes = (): ReadonlyArray<string> => DATA.standardSets;
