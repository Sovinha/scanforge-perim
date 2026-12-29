import standardCardsJson from '@/data/cards.standard.json';
import { frontCardId, textOfHalf } from './cardFaces';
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
  /** Letters of the formats the card is legal in (see legality.ts). */
  legal?: string;
  /** Official Portuguese text, one ability per line. */
  textPt?: string;
  /** Exact requested names, flavor_name (UB/Omenpaths), and front-face aliases */
  aliases?: string[];
}

const STORAGE_KEY = 'scanforge-dynamic-cards-v1';
/** Real cards that ship with the site, so every format has enough of its own. */
const BUILT_IN = standardCardsJson as unknown as DynamicMtgCardRecord[];
const BUILT_IN_IDS: ReadonlySet<string> = new Set(BUILT_IN.map((r) => r.card.id));
export const isBuiltInCard = (cardId: string): boolean => BUILT_IN_IDS.has(cardId);

/** Goes up when the player's own cards change, so lists on screen know to look again. */
let version = 0;
const listeners = new Set<() => void>();
export const getDynamicCardsVersion = (): number => version;
export const subscribeDynamicCards = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const dynamicById = new Map<string, DynamicMtgCardRecord>();
const dynamicAliasToCardId = new Map<string, string>();
let hydrated = false;
let persistFailureNotified = false;
let persistWarnedOnce = false;
let lastPersistedApproxBytes = 0;
// Soft cap: acima disso, para de crescer o localStorage (cartas ficam so em
// memoria na sessao) em vez de falhar silenciosamente com QuotaExceededError.
const DYNAMIC_STORAGE_SOFT_CAP_BYTES = 4 * 1024 * 1024;

/** True when the last dynamic-cards save failed (quota/cap) — UI can surface it. */
export function dynamicPersistFailed(): boolean {
  return persistFailureNotified;
}

/** Lightweight diagnostics: count + approx persisted payload size. */
export function getDynamicStorageStats(): {
  count: number;
  approxBytes: number;
  softCapBytes: number;
} {
  return {
    count: dynamicById.size,
    approxBytes: lastPersistedApproxBytes,
    softCapBytes: DYNAMIC_STORAGE_SOFT_CAP_BYTES,
  };
}

function normalizeAliasKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function indexAliases(rec: DynamicMtgCardRecord): void {
  const candidates = [
    rec.card.name,
    rec.exactName,
    ...(rec.aliases ?? []),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    dynamicAliasToCardId.set(normalizeAliasKey(raw), rec.card.id);
    if (raw.includes('//')) {
      const front = raw.split('//')[0]?.trim();
      if (front) dynamicAliasToCardId.set(normalizeAliasKey(front), rec.card.id);
    }
  }
}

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
    const prev = dynamicById.get(rec.card.id);
    const mergedAliases = Array.from(
      new Set([...(prev?.aliases ?? []), ...(rec.aliases ?? [])])
    );
    const mergedRec: DynamicMtgCardRecord = {
      ...rec,
      card: { ...rec.card, name: rec.card.name.split(' // ')[0] },
      legal: rec.legal ?? prev?.legal,
      textPt: rec.textPt ?? prev?.textPt,
      aliases: mergedAliases,
    };
    dynamicById.set(rec.card.id, mergedRec);
    indexAliases(mergedRec);

    if (!CARDS_BY_ID.has(rec.card.id)) {
      (CARDS_BY_ID as Map<string, CardDef>).set(rec.card.id, mergedRec.card);
      ALL_CARDS.push(mergedRec.card);
      changed = true;
    } else if (mergedAliases.length > (prev?.aliases?.length ?? 0)) {
      changed = true;
    }

    setDynamicScryfallImage(rec.card.id, rec.exactName, {
      small: rec.imageSmall || rec.imageNormal,
      normal: rec.imageNormal,
      artCrop: rec.imageArtCrop || rec.imageNormal,
    });
  }

  if (changed) {
    version += 1;
    listeners.forEach((run) => run());
  }

  if (persist && changed && typeof window !== 'undefined') {
    const serialized = JSON.stringify(Array.from(dynamicById.values()).filter((r) => !BUILT_IN_IDS.has(r.card.id)));
    const approxBytes = serialized.length;
    if (approxBytes > DYNAMIC_STORAGE_SOFT_CAP_BYTES && approxBytes > lastPersistedApproxBytes) {
      // Soft cap: keep this session's cards in memory instead of silently
      // failing to persist anything new.
      persistFailureNotified = true;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      lastPersistedApproxBytes = approxBytes;
      persistFailureNotified = false;
    } catch (err) {
      persistFailureNotified = true;
      if (!persistWarnedOnce) {
        persistWarnedOnce = true;
        console.warn('[ScanForge] localStorage quota atingida - colecao dinamica nao salva.', err);
      }
    }
  }
}

/**
 * Removes previously registered dynamic cards from the live catalog.
 * Used by the fixture runner to isolate `registerCards` per fixture.
 */
export function unregisterDynamicCards(ids: string[]): void {
  let changed = false;
  for (const id of ids) {
    if (!dynamicById.has(id) || BUILT_IN_IDS.has(id)) continue;
    dynamicById.delete(id);
    (CARDS_BY_ID as Map<string, CardDef>).delete(id);
    const idx = ALL_CARDS.findIndex((c) => c.id === id);
    if (idx >= 0) ALL_CARDS.splice(idx, 1);
    changed = true;
  }
  if (changed) {
    dynamicAliasToCardId.clear();
    for (const rec of dynamicById.values()) indexAliases(rec);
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
  const rec = dynamicById.get(frontCardId(cardId));
  return rec && textOfHalf(cardId, rec.oracleText, rec.typeLine);
}

export function getDynamicCardRecord(cardId: string): DynamicMtgCardRecord | undefined {
  return dynamicById.get(frontCardId(cardId));
}

export function resolveDynamicAliasCard(rawName: string): CardDef | undefined {
  const id = dynamicAliasToCardId.get(normalizeAliasKey(rawName));
  if (id) return CARDS_BY_ID.get(id);
  if (rawName.includes('//')) {
    const front = rawName.split('//')[0]?.trim();
    if (front) {
      const fid = dynamicAliasToCardId.get(normalizeAliasKey(front));
      if (fid) return CARDS_BY_ID.get(fid);
    }
  }
  return undefined;
}

export function getAllDynamicCards(): DynamicMtgCardRecord[] {
  return Array.from(dynamicById.values());
}

registerDynamicCards(BUILT_IN, false);
