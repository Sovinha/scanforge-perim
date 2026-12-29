'use client';

import type { CardPt } from './scryfallCard';
import setsIndexData from '@/data/sets.index.json';
import { getCardRulesText } from './cardRules';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { convertBrlToGold } from './economy';
import { getScryfallCardImageUrl, isOfficialMtgCard } from './scryfallArt';
import type { ManaColor } from './types';

export interface SetIndexEntry {
  code: string;
  name: string;
  releasedAt: string;
  year: number;
  setType: string;
  cardCount: number;
  iconUri: string;
  isMainOrUb: boolean;
}

export interface CatalogCardView {
  id: string;
  name: string;
  setCode: string;
  setName: string;
  year: number;
  typeLine: string;
  primaryType: 'CREATURE' | 'LAND' | 'INSTANT' | 'SORCERY' | 'ARTIFACT' | 'ENCHANTMENT' | 'PLANESWALKER' | 'OTHER';
  colors: ManaColor[];
  manaCost: string;
  rarity: string;
  oracleText: string;
  /** Name and text to show. The English name still identifies the card. */
  namePt?: string;
  textPt?: string;
  power?: string;
  toughness?: string;
  imageUrl: string;
  goldPrice: number;
  realBrlRef: number;
  playableInEngine: boolean;
  localCardId?: string;
}

export const SETS_INDEX: SetIndexEntry[] = setsIndexData as SetIndexEntry[];

const DB_NAME = 'scanforge-full-catalog-v3';
const DB_VERSION = 1;
const STORE_NAME = 'sets';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const USD_TO_BRL = 5.6;

interface CachedSetRecord {
  setCode: string;
  fetchedAt: number;
  cards: CatalogCardView[];
}

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase();
}

const LOCAL_BY_NAME = new Map(
  ALL_CARDS.map((card) => [normalizeNameKey(card.name), card])
);

function mapPrimaryType(typeLine: string): CatalogCardView['primaryType'] {
  const t = typeLine.toLowerCase();
  if (t.includes('creature')) return 'CREATURE';
  if (t.includes('planeswalker')) return 'PLANESWALKER';
  if (t.includes('instant')) return 'INSTANT';
  if (t.includes('sorcery')) return 'SORCERY';
  if (t.includes('artifact')) return 'ARTIFACT';
  if (t.includes('enchantment')) return 'ENCHANTMENT';
  if (t.includes('land')) return 'LAND';
  return 'OTHER';
}

function mapLocalCardsAsCatalog(filterSetCode?: string): CatalogCardView[] {
  return ALL_CARDS.filter((c) => isOfficialMtgCard(c.id)).map((c) => {
    const inferredSet = filterSetCode ?? c.regionTag ?? 'local';
    return {
      id: `local_${c.id}`,
      name: c.name,
      setCode: inferredSet,
      setName: 'Base Local (Offline)',
      year: 1994,
      typeLine: c.type,
      primaryType:
        c.type === 'CREATURE' ||
        c.type === 'LAND' ||
        c.type === 'INSTANT' ||
        c.type === 'SORCERY' ||
        c.type === 'ARTIFACT'
          ? c.type
          : 'OTHER',
      colors: c.colors,
      manaCost: c.manaCost,
      rarity: c.tierCap.toLowerCase(),
      oracleText: getCardRulesText(c),
      power: c.power !== undefined ? String(c.power) : undefined,
      toughness: c.toughness !== undefined ? String(c.toughness) : undefined,
      imageUrl: getScryfallCardImageUrl(c.id, 'normal') ?? '',
      goldPrice: c.goldPrice > 0 ? c.goldPrice : convertBrlToGold(c.realBrlRef),
      realBrlRef: c.realBrlRef,
      playableInEngine: true,
      localCardId: c.id,
    };
  });
}

export function getOfflineLocalCatalogCards(): CatalogCardView[] {
  return mapLocalCardsAsCatalog();
}

function openCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'setCode' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getCachedSetRecord(
  setCode: string
): Promise<CachedSetRecord | null> {
  const db = await openCatalogDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(setCode.toLowerCase());
      req.onsuccess = () => {
        const rec = req.result as CachedSetRecord | undefined;
        resolve(rec ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedSetRecord(record: CachedSetRecord): Promise<void> {
  const db = await openCatalogDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getOfflineCachedSetCodes(): Promise<string[]> {
  const db = await openCatalogDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => resolve((req.result ?? []).map(String));
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

interface ScryfallCardJson {
  pt?: CardPt;
  id: string;
  name: string;
  set: string;
  set_name: string;
  released_at?: string;
  type_line?: string;
  mana_cost?: string;
  colors?: string[];
  rarity?: string;
  oracle_text?: string;
  power?: string;
  toughness?: string;
  prices?: {
    usd?: string | null;
    eur?: string | null;
  };
  image_uris?: {
    normal?: string;
    small?: string;
  };
  card_faces?: Array<{
    mana_cost?: string;
    oracle_text?: string;
    power?: string;
    toughness?: string;
    image_uris?: {
      normal?: string;
      small?: string;
    };
  }>;
}

function mapScryfallCard(raw: ScryfallCardJson, setEntry?: SetIndexEntry): CatalogCardView {
  const face = raw.card_faces?.[0];
  const typeLine = raw.type_line ?? '';
  const oracleText = raw.oracle_text ?? face?.oracle_text ?? '';
  const imageUrl =
    raw.image_uris?.normal ??
    face?.image_uris?.normal ??
    raw.image_uris?.small ??
    face?.image_uris?.small ??
    '';
  const usdPrice = Number.parseFloat(raw.prices?.usd ?? '0');
  const brlRef = Number.isFinite(usdPrice) && usdPrice > 0 ? usdPrice * USD_TO_BRL : 2.5;
  const localMatch =
    LOCAL_BY_NAME.get(normalizeNameKey(raw.name)) ??
    CARDS_BY_ID.get(raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));

  const validColors = (raw.colors ?? []).filter(
    (c): c is ManaColor =>
      c === 'W' || c === 'U' || c === 'B' || c === 'R' || c === 'G'
  );

  return {
    id: raw.id,
    name: raw.name,
    setCode: raw.set.toLowerCase(),
    setName: raw.set_name ?? setEntry?.name ?? raw.set.toUpperCase(),
    year:
      Number.parseInt((raw.released_at ?? setEntry?.releasedAt ?? '1993').slice(0, 4), 10) ||
      1993,
    typeLine,
    primaryType: mapPrimaryType(typeLine),
    colors: validColors,
    manaCost: raw.mana_cost ?? face?.mana_cost ?? '',
    rarity: raw.rarity ?? 'common',
    oracleText,
    namePt: raw.pt?.name,
    textPt: raw.pt?.text,
    power: raw.power ?? face?.power,
    toughness: raw.toughness ?? face?.toughness,
    imageUrl,
    goldPrice: localMatch
      ? localMatch.goldPrice > 0
        ? localMatch.goldPrice
        : convertBrlToGold(localMatch.realBrlRef)
      : convertBrlToGold(brlRef),
    realBrlRef: localMatch ? localMatch.realBrlRef : Math.round(brlRef * 100) / 100,
    playableInEngine: Boolean(localMatch),
    localCardId: localMatch?.id,
  };
}

export interface LoadSetCardsResult {
  cards: CatalogCardView[];
  source: 'INDEXED_DB' | 'SCRYFALL' | 'LOCAL_FALLBACK';
  cachedAt?: number;
  error?: string;
}

/**
 * Loads cards for a single expansion code using IndexedDB cache (7d TTL) +
 * paginated Scryfall API fallback. Never stores raw card dumps in localStorage.
 */
export async function loadSetCards(
  setCode: string,
  options?: { forceRefresh?: boolean; maxPages?: number }
): Promise<LoadSetCardsResult> {
  const code = setCode.toLowerCase();
  const forceRefresh = options?.forceRefresh ?? false;
  const maxPages = options?.maxPages ?? 4;

  const cached = await getCachedSetRecord(code);
  const isFresh = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;
  if (!forceRefresh && isFresh && cached.cards.length > 0) {
    return {
      cards: cached.cards,
      source: 'INDEXED_DB',
      cachedAt: cached.fetchedAt,
    };
  }

  const setEntry = SETS_INDEX.find((s) => s.code === code);
  try {
    const collected: CatalogCardView[] = [];
    const seenKeys = new Set<string>();
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= maxPages) {
      const res = await fetch(
        `/api/scryfall?q=${encodeURIComponent(`e:${code}`)}&order=set&unique=cards&page=${page}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) {
        throw new Error(`Scryfall proxy retornou ${res.status}`);
      }
      const data = (await res.json()) as {
        data?: ScryfallCardJson[];
        has_more?: boolean;
        next_page_num?: number | null;
      };
      for (const raw of data.data ?? []) {
        const mapped = mapScryfallCard(raw, setEntry);
        const dedupKey = mapped.name.toLowerCase();
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        collected.push(mapped);
      }
      hasMore = Boolean(data.has_more && data.next_page_num);
      page += 1;
    }

    const now = Date.now();
    if (collected.length > 0) {
      await putCachedSetRecord({
        setCode: code,
        fetchedAt: now,
        cards: collected,
      });
    }

    return {
      cards: collected,
      source: 'SCRYFALL',
      cachedAt: now,
    };
  } catch (err) {
    if (cached && cached.cards.length > 0) {
      return {
        cards: cached.cards,
        source: 'INDEXED_DB',
        cachedAt: cached.fetchedAt,
      };
    }
    return {
      cards: getOfflineLocalCatalogCards(),
      source: 'LOCAL_FALLBACK',
      error: err instanceof Error ? err.message : 'Sem conexão com Scryfall.',
    };
  }
}
