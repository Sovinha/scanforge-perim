import { CARDS_BY_ID } from './catalog';
import type { DeckEntry } from './types';

export type LegalityFormat = 'COMMANDER' | 'MODERN' | 'LEGACY' | 'CASUAL';

export interface BanEntry {
  cardId: string;
  formats: Array<'COMMANDER' | 'MODERN' | 'LEGACY'>;
  reasonPt: string;
}

/**
 * Official MTG banlist entries applicable to ScanForge's local 98-card engine.
 * - Commander (EDH): Black Lotus, Mana Crypt (banned Sep 2024), Primeval Titan.
 * - Modern: Black Lotus, Mana Crypt, Fury (Encarnação da Fúria).
 * - Legacy: Black Lotus, Mana Crypt, Ragavan, Nimble Pilferer.
 */
export const OFFICIAL_BANLIST: ReadonlyArray<BanEntry> = [
  {
    cardId: 'black-lotus-relic',
    formats: ['COMMANDER', 'MODERN', 'LEGACY'],
    reasonPt: 'Power Nine — Banida em Commander, Modern e Legacy.',
  },
  {
    cardId: 'mana-crypt-relic',
    formats: ['COMMANDER', 'MODERN', 'LEGACY'],
    reasonPt: 'Aceleração excessiva — Banida em Commander (2024), Modern e Legacy.',
  },
  {
    cardId: 'primeval-titan',
    formats: ['COMMANDER'],
    reasonPt: 'Gera vantagem de terrenos desproporcional — Banida em Commander (EDH).',
  },
  {
    cardId: 'fury-incarnation',
    formats: ['MODERN'],
    reasonPt: 'Banida no formato Modern.',
  },
  {
    cardId: 'ragavan-nimble-pilferer',
    formats: ['LEGACY'],
    reasonPt: 'Banida no formato Legacy.',
  },
];

const BAN_MAP = new Map<string, BanEntry>(
  OFFICIAL_BANLIST.map((entry) => [entry.cardId, entry])
);

export function getCardBanInfo(cardId: string): {
  bannedInCommander: boolean;
  bannedInModern: boolean;
  bannedInLegacy: boolean;
  reasonPt?: string;
} {
  const entry = BAN_MAP.get(cardId);
  if (!entry) {
    return {
      bannedInCommander: false,
      bannedInModern: false,
      bannedInLegacy: false,
    };
  }
  return {
    bannedInCommander: entry.formats.includes('COMMANDER'),
    bannedInModern: entry.formats.includes('MODERN'),
    bannedInLegacy: entry.formats.includes('LEGACY'),
    reasonPt: entry.reasonPt,
  };
}

export function isCardBannedInFormat(
  cardId: string,
  format: LegalityFormat
): boolean {
  if (format === 'CASUAL') return false;
  const info = getCardBanInfo(cardId);
  if (format === 'COMMANDER') return info.bannedInCommander;
  if (format === 'LEGACY') return info.bannedInLegacy;
  return info.bannedInModern;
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

export function validateDeckLegality(
  entries: DeckEntry[],
  format: LegalityFormat = 'COMMANDER'
): DeckLegalityResult {
  if (format === 'CASUAL') {
    return { format, legal: true, violations: [] };
  }

  const violations: DeckLegalityViolation[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (seen.has(entry.cardId)) continue;
    seen.add(entry.cardId);

    if (isCardBannedInFormat(entry.cardId, format)) {
      const card = CARDS_BY_ID.get(entry.cardId);
      const info = getCardBanInfo(entry.cardId);
      violations.push({
        cardId: entry.cardId,
        cardName: card?.name ?? entry.cardId,
        reasonPt: info.reasonPt ?? 'Carta banida neste formato.',
      });
    }
  }

  return {
    format,
    legal: violations.length === 0,
    violations,
  };
}
