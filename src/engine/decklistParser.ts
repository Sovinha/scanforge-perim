import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { getDynamicCardRecord, resolveDynamicAliasCard } from './dynamicCards';
import { withoutCommander } from './formats';
import { isLegalCommanderCard } from './officialMtgRules';
import {
  isOfficialMtgCard,
  SCRYFALL_EXACT_NAME_BY_ID,
} from './scryfallArt';
import type { CardDef, DeckArchetype, DeckEntry, SideboardEntry } from './types';

export type DecklistSection = 'MAIN' | 'SIDEBOARD' | 'COMMANDER' | 'COMPANION';

export interface ParsedDeckLine {
  qty: number;
  rawName: string;
  setCode?: string;
  collectorNumber?: string;
  section: DecklistSection;
  matchedCard?: CardDef;
}

export interface ParsedDecklistResult {
  mainLines: ParsedDeckLine[];
  sideboardLines: ParsedDeckLine[];
  commanderLines: ParsedDeckLine[];
  matchedMainEntries: DeckEntry[];
  externalMainRefs: SideboardEntry[];
  sideboardEntries: SideboardEntry[];
  commanderCardId?: string;
  inferredFormatId?: 'COMMANDER' | 'STANDARD';
  totalMainQty: number;
  totalMatchedMainQty: number;
  totalUnmatchedMainQty: number;
  totalSideboardQty: number;
  ignoredLines: string[];
}

function normalizeCardKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BASIC_LAND_ALIASES: Record<string, string> = {
  plains: 'plains',
  planicie: 'plains',
  planicies: 'plains',
  island: 'island',
  ilha: 'island',
  ilhas: 'island',
  swamp: 'swamp',
  pantano: 'swamp',
  pantanos: 'swamp',
  mountain: 'mountain',
  montanha: 'mountain',
  montanhas: 'mountain',
  forest: 'forest',
  floresta: 'forest',
  florestas: 'forest',
};

// Strictly index ONLY authentic official MTG cards (English Scryfall name + Portuguese name + ID)
const CARDS_BY_NORMALIZED_NAME = new Map<string, CardDef>();
let indexedCardCount = 0;

function ensureParserIndexUpToDate(): void {
  if (indexedCardCount === ALL_CARDS.length) return;
  for (const card of ALL_CARDS) {
    if (!isOfficialMtgCard(card.id)) continue;
    CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(card.name), card);
    CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(card.id), card);
    const scryfallName = SCRYFALL_EXACT_NAME_BY_ID[card.id];
    if (scryfallName) {
      CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(scryfallName), card);
      if (scryfallName.includes('//')) {
        const front = scryfallName.split('//')[0]?.trim();
        if (front) CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(front), card);
      }
    }
  }
  indexedCardCount = ALL_CARDS.length;
}

function resolveLocalCard(rawName: string): CardDef | undefined {
  ensureParserIndexUpToDate();
  const key = normalizeCardKey(rawName);
  const direct = CARDS_BY_NORMALIZED_NAME.get(key);
  if (direct) return direct;

  const dynAlias = resolveDynamicAliasCard(rawName);
  if (dynAlias) return dynAlias;

  const aliasId = BASIC_LAND_ALIASES[key];
  if (aliasId) return CARDS_BY_ID.get(aliasId);

  // Split / DFC front face support (e.g., "Card A // Card B")
  if (rawName.includes('//')) {
    const front = rawName.split('//')[0]?.trim();
    if (front) return CARDS_BY_NORMALIZED_NAME.get(normalizeCardKey(front));
  }

  return undefined;
}

const SECTION_HEADER_MAP: Record<string, DecklistSection> = {
  deck: 'MAIN',
  main: 'MAIN',
  mainboard: 'MAIN',
  maindeck: 'MAIN',
  sideboard: 'SIDEBOARD',
  sb: 'SIDEBOARD',
  commander: 'COMMANDER',
  comandante: 'COMMANDER',
  companion: 'COMPANION',
};

// Matches: "4 Greedy Freebooter", "4x Lightning Bolt (STA) 42", "1 Q, Stacking the Deck"
const CARD_LINE_REGEX = /^(\d+)\s*[xX]?\s+(.+?)(?:\s+\(([A-Za-z0-9]{2,6})\)(?:\s+([A-Za-z0-9-]+))?)?$/;

export const SAMPLE_DECKLIST_TEXT = `Deck
4 Monastery Swiftspear
4 Goblin Guide
4 Lightning Bolt
3 Abrade
3 Torch the Tower
4 Dreadhorde Butcher
3 Fatal Push
2 Bitter Triumph
2 Murderous Rider
3 Ravenous Chupacabra
2 Sheoldred, the Apocalypse
2 Glorybringer
4 Blood Crypt
10 Mountain
10 Swamp

Sideboard
4 Duress
2 Deadly Precision
2 Grave Titan
2 Liliana, Dreadhorde General`;

/**
 * Parses MTG Arena / MTGO plain-text decklists (`Deck` / `Sideboard` format).
 * Cards present in ScanForge's local 98-card engine become playable entries;
 * unknown cards are preserved safely in `externalMainRefs` and `sideboardEntries`.
 */
export function parseDecklistText(raw: string): ParsedDecklistResult {
  const mainLines: ParsedDeckLine[] = [];
  const sideboardLines: ParsedDeckLine[] = [];
  const commanderLines: ParsedDeckLine[] = [];
  const ignoredLines: string[] = [];

  let section: DecklistSection = 'MAIN';

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) continue;

    const headerKey = line.replace(/:$/, '').toLowerCase();
    if (headerKey in SECTION_HEADER_MAP) {
      section = SECTION_HEADER_MAP[headerKey];
      continue;
    }

    const match = line.match(CARD_LINE_REGEX);
    if (!match) {
      ignoredLines.push(line);
      continue;
    }

    const qty = Number.parseInt(match[1], 10);
    const cardName = match[2].trim();
    const setCode = match[3]?.toLowerCase();
    const collectorNumber = match[4];

    if (!Number.isFinite(qty) || qty <= 0 || !cardName) {
      ignoredLines.push(line);
      continue;
    }

    const parsed: ParsedDeckLine = {
      qty,
      rawName: cardName,
      setCode,
      collectorNumber,
      section,
      matchedCard: resolveLocalCard(cardName),
    };

    if (section === 'SIDEBOARD' || section === 'COMPANION') {
      sideboardLines.push(parsed);
    } else if (section === 'COMMANDER') {
      commanderLines.push(parsed);
    } else {
      mainLines.push(parsed);
    }
  }

  // Merge matched mainboard entries by cardId
  const entryTotals = new Map<string, number>();
  const externalMap = new Map<string, SideboardEntry>();
  let totalMainQty = 0;
  let totalMatchedMainQty = 0;
  let totalUnmatchedMainQty = 0;

  for (const line of mainLines) {
    totalMainQty += line.qty;
    if (line.matchedCard) {
      totalMatchedMainQty += line.qty;
      entryTotals.set(
        line.matchedCard.id,
        (entryTotals.get(line.matchedCard.id) ?? 0) + line.qty
      );
    } else {
      totalUnmatchedMainQty += line.qty;
      const key = normalizeCardKey(line.rawName);
      const prev = externalMap.get(key);
      if (prev) {
        prev.qty += line.qty;
      } else {
        externalMap.set(key, { name: line.rawName, qty: line.qty });
      }
    }
  }

  const sideboardMap = new Map<string, SideboardEntry>();
  let totalSideboardQty = 0;
  for (const line of sideboardLines) {
    totalSideboardQty += line.qty;
    const key = normalizeCardKey(line.rawName);
    const prev = sideboardMap.get(key);
    if (prev) {
      prev.qty += line.qty;
    } else {
      sideboardMap.set(key, {
        name: line.rawName,
        qty: line.qty,
        cardId: line.matchedCard?.id,
      });
    }
  }

  const totalCommanderQty = commanderLines.reduce((s, l) => s + l.qty, 0);
  const totalAllQty = totalMainQty + totalCommanderQty;
  const isSingletonMain = Array.from(entryTotals.entries()).every(([cid, q]) => {
    const basicIds = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);
    return basicIds.has(cid) || q <= 1;
  });

  const inferredFormatId: 'COMMANDER' | 'STANDARD' =
    commanderLines.length > 0 || totalAllQty >= 99 || (totalAllQty >= 60 && isSingletonMain)
      ? 'COMMANDER'
      : 'STANDARD';

  let commanderCardId = commanderLines.find((l) => l.matchedCard)?.matchedCard?.id;
  // Auto-detect first legal Legendary Creature as Commander when importing a 99-100 card singleton deck without a "Commander" header
  if (!commanderCardId && inferredFormatId === 'COMMANDER') {
    const candidateLine = mainLines.find(
      (l) => l.matchedCard && isLegalCommanderCard(l.matchedCard.id).legal
    );
    commanderCardId = candidateLine?.matchedCard?.id;
  }

  return {
    mainLines,
    sideboardLines,
    commanderLines,
    matchedMainEntries: Array.from(entryTotals.entries()).map(
      ([cardId, qty]) => ({ cardId, qty })
    ),
    externalMainRefs: Array.from(externalMap.values()),
    sideboardEntries: Array.from(sideboardMap.values()),
    commanderCardId,
    inferredFormatId,
    totalMainQty,
    totalMatchedMainQty,
    totalUnmatchedMainQty,
    totalSideboardQty,
    ignoredLines,
  };
}

/**
 * Exports a deck in standard MTG Arena / MTGO plain-text format (`Deck` / `Sideboard`).
 */
export function exportDecklistText(deck: DeckArchetype): string {
  const nameOf = (cardId: string) =>
    SCRYFALL_EXACT_NAME_BY_ID[cardId] ?? getDynamicCardRecord(cardId)?.exactName ?? CARDS_BY_ID.get(cardId)?.name ?? cardId;
  const isCommander = Boolean(deck.commanderCardId) && /commander/i.test(deck.format);
  const lines: string[] = isCommander ? ['Commander', `1 ${nameOf(deck.commanderCardId!)}`, '', 'Deck'] : ['Deck'];

  for (const entry of isCommander ? withoutCommander(deck.entries, deck.commanderCardId) : deck.entries) {
    if (!isOfficialMtgCard(entry.cardId)) continue;
    lines.push(`${entry.qty} ${nameOf(entry.cardId)}`);
  }

  if (deck.externalRefs && deck.externalRefs.length > 0) {
    for (const ext of deck.externalRefs) {
      lines.push(`${ext.qty} ${ext.name}`);
    }
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('');
    lines.push('Sideboard');
    for (const sb of deck.sideboard) {
      const card = sb.cardId ? CARDS_BY_ID.get(sb.cardId) : undefined;
      lines.push(`${sb.qty} ${card?.name ?? sb.name}`);
    }
  }

  return lines.join('\n');
}
