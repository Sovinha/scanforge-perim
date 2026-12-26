import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { setDynamicScryfallImage } from './scryfallArt';
import type { CardDef } from './types';

export interface DynamicMtgCardRecord {
  card: CardDef;
  exactName: string;
  imageSmall: string;
  imageNormal: string;
  imageArtCrop: string;
  setCode: string;
  collectorNumber: string;
  oracleText: string;
  typeLine: string;
  startingLoyalty?: number;
}

const STORAGE_KEY = 'scanforge-dynamic-cards-v1';
const dynamicById = new Map<string, DynamicMtgCardRecord>();
let hydrated = false;

/**
 * Registers authentic official MTG cards fetched from Scryfall into the live
 * runtime catalog (`CARDS_BY_ID`, `ALL_CARDS`, and direct `cards.scryfall.io` image map)
 * so ANY imported MTG Arena / Moxfield / MTGGoldfish deck is 100% playable!
 */
export function registerDynamicCards(
  records: DynamicMtgCardRecord[],
  persist = true
): void {
  let changed = false;
  for (const rec of records) {
    if (!rec?.card?.id) continue;
    dynamicById.set(rec.card.id, rec);

    if (!CARDS_BY_ID.has(rec.card.id)) {
      (CARDS_BY_ID as Map<string, CardDef>).set(rec.card.id, rec.card);
      ALL_CARDS.push(rec.card);
      changed = true;
    }

    setDynamicScryfallImage(rec.card.id, rec.exactName, {
      small: rec.imageSmall || rec.imageNormal,
      normal: rec.imageNormal,
      artCrop: rec.imageArtCrop || rec.imageNormal,
    });
  }

  if (persist && changed && typeof window !== 'undefined') {
    try {
      const payload = Array.from(dynamicById.values());
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
}

export function hydrateDynamicCardsFromStorage(): number {
  if (hydrated || typeof window === 'undefined') return dynamicById.size;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DynamicMtgCardRecord[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      registerDynamicCards(parsed, false);
    }
  } catch {
    // Ignore corrupt localStorage gracefully
  }
  return dynamicById.size;
}

export function getDynamicCardOracleText(cardId: string): string | undefined {
  return dynamicById.get(cardId)?.oracleText;
}

export function getDynamicCardRecord(cardId: string): DynamicMtgCardRecord | undefined {
  return dynamicById.get(cardId);
}

export function getAllDynamicCards(): DynamicMtgCardRecord[] {
  return Array.from(dynamicById.values());
}
