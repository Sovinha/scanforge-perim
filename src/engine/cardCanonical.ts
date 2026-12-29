import { frontCardId, textOfHalf } from './cardFaces';
import cardImageManifest from '@/data/cardImageManifest.json';
import cardTranslations from '@/data/cardTranslations.pt-BR.json';
import type { CardDef, CardTierCap, ManaColor } from './types';

interface ManifestCanonicalEntry {
  exactName: string;
  oracleId?: string;
  scryfallId?: string;
  manaCost?: string;
  cmc?: number;
  colors?: string[];
  colorIdentity?: string[];
  rarity?: string;
  power?: string;
  toughness?: string;
  typeLine?: string;
  oracleText?: string;
  set?: string;
  setName?: string;
}

interface TranslationEntry {
  name?: string;
}

type TranslationTable = {
  byScryfallId?: Record<string, TranslationEntry>;
  byOracleId?: Record<string, TranslationEntry>;
};

const BY_CARD_ID = (cardImageManifest as {
  byCardId: Record<string, ManifestCanonicalEntry>;
}).byCardId;

const TRANSLATIONS = cardTranslations as TranslationTable;

const VALID_COLORS = new Set<string>(['W', 'U', 'B', 'R', 'G', 'C']);

export interface CanonicalCardData {
  cardId: string;
  oracleId?: string;
  scryfallId?: string;
  /** Official English Scryfall name. */
  englishName: string;
  /** Display name: confirmed PT-BR translation by ID, else official English. */
  displayName: string;
  manaCost: string;
  cmc: number;
  colors: ManaColor[];
  colorIdentity: ManaColor[];
  rarity: string;
  tierCap?: CardTierCap;
  typeLine: string;
  oracleText: string;
  power?: string;
  toughness?: string;
  /** Scryfall set code of the printing used as canonical reference. */
  setCode?: string;
  setName?: string;
}

export function mapScryfallRarityToTier(rarity?: string): CardTierCap | undefined {
  switch ((rarity ?? '').toLowerCase()) {
    case 'common':
      return 'COMMON';
    case 'uncommon':
      return 'UNCOMMON';
    case 'rare':
      return 'RARE';
    case 'mythic':
      return 'MYTHIC';
    case 'special':
    case 'bonus':
      return 'RELIC';
    default:
      return undefined;
  }
}

function toManaColors(raw: readonly string[] | undefined): ManaColor[] {
  if (!Array.isArray(raw)) return [];
  const out: ManaColor[] = [];
  for (const value of raw) {
    const col = value.toUpperCase();
    if (VALID_COLORS.has(col) && !out.includes(col as ManaColor)) {
      out.push(col as ManaColor);
    }
  }
  return out;
}

/** Effective colors: Scryfall `colors`, falling back to `color_identity` (basic lands / DFC fronts). */
function canonicalColors(entry: ManifestCanonicalEntry): ManaColor[] {
  const colors = toManaColors(entry.colors);
  if (colors.length > 0) return colors;
  return toManaColors(entry.colorIdentity);
}

function getTranslation(entry: ManifestCanonicalEntry): string | undefined {
  if (entry.scryfallId && TRANSLATIONS.byScryfallId?.[entry.scryfallId]?.name) {
    return TRANSLATIONS.byScryfallId[entry.scryfallId].name;
  }
  if (entry.oracleId && TRANSLATIONS.byOracleId?.[entry.oracleId]?.name) {
    return TRANSLATIONS.byOracleId[entry.oracleId].name;
  }
  return undefined;
}

/**
 * Canonical data for a card, sourced exclusively from the Scryfall manifest
 * indexed by card/scryfall/oracle id. Never derives effect text from another card.
 */
export function getCanonicalCardData(
  cardId: string
): CanonicalCardData | undefined {
  const entry = BY_CARD_ID[frontCardId(cardId)];
  if (!entry) return undefined;
  const translated = getTranslation(entry);
  return {
    cardId,
    oracleId: entry.oracleId,
    scryfallId: entry.scryfallId,
    englishName: entry.exactName,
    displayName: translated ?? entry.exactName,
    manaCost: entry.manaCost ?? '',
    cmc: typeof entry.cmc === 'number' ? entry.cmc : 0,
    colors: canonicalColors(entry),
    colorIdentity: toManaColors(entry.colorIdentity),
    rarity: (entry.rarity ?? 'common').toLowerCase(),
    tierCap: mapScryfallRarityToTier(entry.rarity),
    typeLine: entry.typeLine ?? '',
    oracleText: entry.oracleText ?? '',
    power: entry.power,
    toughness: entry.toughness,
    setCode: entry.set,
    setName: entry.setName,
  };
}

export function getCanonicalSetCode(cardId: string): string | undefined {
  return BY_CARD_ID[cardId]?.set;
}

export function getCanonicalSetName(cardId: string): string | undefined {
  return BY_CARD_ID[cardId]?.setName;
}

export function getCanonicalOracleText(cardId: string): string | undefined {
  const entry = BY_CARD_ID[frontCardId(cardId)];
  return entry?.oracleText?.trim() ? textOfHalf(cardId, entry.oracleText, entry.typeLine) : undefined;
}

export function getCanonicalEnglishName(cardId: string): string | undefined {
  return BY_CARD_ID[cardId]?.exactName;
}

const PRINTED_KEYWORDS = [
  'Flying', 'First Strike', 'Double Strike', 'Deathtouch', 'Haste', 'Hexproof', 'Indestructible', 'Lifelink', 'Menace',
  'Reach', 'Trample', 'Vigilance', 'Defender', 'Prowess', 'Shroud', 'Flash', 'Fear', 'Intimidate', 'Shadow',
];
const PRINTED_KEYWORD_LINE = new RegExp(`^(?:${PRINTED_KEYWORDS.join('|')})(?:[,;] (?:${PRINTED_KEYWORDS.join('|')}))*$`, 'i');

/**
 * The card's keywords as printed: the hand-written list gave some old cards abilities the official
 * one doesn't have. Labels that aren't rules ("Ramp", "Artifact") stay as they are.
 */
export function officialKeywords(listed: readonly string[], oracleText: string): string[] {
  const front = oracleText.split('\n//\n')[0].replace(/\([^)]*\)/g, '');
  const printed = front
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => PRINTED_KEYWORD_LINE.test(line))
    .flatMap((line) => line.split(/[,;] /))
    .map((word) => PRINTED_KEYWORDS.find((k) => k.toLowerCase() === word.toLowerCase())!);
  const isRule = (word: string) => PRINTED_KEYWORDS.some((k) => k.toLowerCase() === word.toLowerCase().replace(/_/g, ' '));
  return [...new Set([...printed, ...listed.filter((word) => !isRule(word))])];
}

/**
 * Overlays canonical Scryfall printed data onto a catalog card. Engine-only
 * fields (rulesId, prices, regionTag) are preserved.
 */
export function applyCanonicalCardData(card: CardDef): CardDef {
  const canonical = getCanonicalCardData(card.id);
  if (!canonical) return card;

  let colors = canonical.colors;
  if (colors.length === 0) {
    // Preserve the engine's colorless convention ('C') / basic-land colors.
    colors = card.colors.length > 0 ? card.colors : ['C'];
  }

  // Printed power/toughness; "*" values are computed by the engine. Spark Double is 0/0 only
  // because it copies something, which the engine does not model, so it keeps its catalog body.
  const printedPt =
    card.type === 'CREATURE' &&
    card.id !== 'spark-double' &&
    /^\d+$/.test(canonical.power ?? '') &&
    /^\d+$/.test(canonical.toughness ?? '')
      ? { power: Number(canonical.power), toughness: Number(canonical.toughness) }
      : {};

  return {
    ...card,
    ...printedPt,
    keywords: officialKeywords(card.keywords, canonical.oracleText),
    // Only the front half is the name of the permanent; the full name stays in the exact-name map.
    name: canonical.displayName.split(' // ')[0],
    manaCost: canonical.manaCost || card.manaCost,
    cmc: canonical.cmc,
    colors,
    tierCap: canonical.tierCap ?? card.tierCap,
  };
}
