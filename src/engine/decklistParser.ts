import { ALL_CARDS, CARDS_BY_ID } from './catalog';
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

const CARDS_BY_NORMALIZED_NAME = new Map<string, CardDef>();
for (const card of ALL_CARDS) {
  CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(card.name), card);
  CARDS_BY_NORMALIZED_NAME.set(normalizeCardKey(card.id), card);
}

function resolveLocalCard(rawName: string): CardDef | undefined {
  const key = normalizeCardKey(rawName);
  const direct = CARDS_BY_NORMALIZED_NAME.get(key);
  if (direct) return direct;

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
4 Greedy Freebooter
4 Gene Pollinator
3 Umbral Collar Zealot
4 The Sackville-Bagginses
4 Biotech Specialist
1 Smaug the Magnificent
1 Q, Stacking the Deck
2 Springleaf Drum
4 Torch the Tower
1 Bitter Triumph
1 Witherbloom Charm
4 Lively Dirge
1 Deadly Precision
4 Obsessive Pursuit
1 Swamp
1 Forest
4 Blood Crypt
1 Wastewood Verge
4 Starting Town
1 Overgrown Tomb
4 Stomping Ground
1 Blazemire Verge
1 Mountain
4 Blooming Marsh

Sideboard
2 Strategic Betrayal
1 Wolverine, Fierce Fighter
4 Duress
2 Fire Magic
1 Bitter Triumph
1 Storm, Windrider
1 Leatherhead, Swamp Stalker
2 The Ooze
1 Guerrilla Gorilla`;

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

  const commanderCardId = commanderLines.find((l) => l.matchedCard)?.matchedCard
    ?.id;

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
  const lines: string[] = ['Deck'];

  for (const entry of deck.entries) {
    const card = CARDS_BY_ID.get(entry.cardId);
    const name = card?.name ?? entry.cardId;
    lines.push(`${entry.qty} ${name}`);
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
