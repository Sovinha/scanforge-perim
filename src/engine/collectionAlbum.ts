'use client';

const ALBUM_DB_NAME = 'scanforge-album-v1';
const ALBUM_DB_VERSION = 1;
const ALBUM_STORE = 'pulls';

export interface AlbumPullEntry {
  key: string; // `${setCode}:${cardId}`
  setCode: string;
  cardId: string;
  qty: number;
  foilQty: number;
  lastPulledAt: string;
}

function openAlbumDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(ALBUM_DB_NAME, ALBUM_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ALBUM_STORE)) {
          const store = db.createObjectStore(ALBUM_STORE, { keyPath: 'key' });
          store.createIndex('bySet', 'setCode', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persists pulled cards from ANY virtual booster (1,070 expansions) into a
 * lightweight IndexedDB album (`setCode:cardId -> { qty, foilQty }`).
 * Never touches localStorage.
 */
export async function recordBoosterPulls(
  setCode: string,
  pulls: Array<{ cardId: string; foil: boolean }>
): Promise<void> {
  const db = await openAlbumDb();
  if (!db || pulls.length === 0) return;

  const code = setCode.toLowerCase();
  const now = new Date().toISOString();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ALBUM_STORE, 'readwrite');
      const store = tx.objectStore(ALBUM_STORE);

      for (const pull of pulls) {
        const key = `${code}:${pull.cardId}`;
        const getReq = store.get(key);
        getReq.onsuccess = () => {
          const existing = getReq.result as AlbumPullEntry | undefined;
          const next: AlbumPullEntry = existing
            ? {
                ...existing,
                qty: existing.qty + 1,
                foilQty: existing.foilQty + (pull.foil ? 1 : 0),
                lastPulledAt: now,
              }
            : {
                key,
                setCode: code,
                cardId: pull.cardId,
                qty: 1,
                foilQty: pull.foil ? 1 : 0,
                lastPulledAt: now,
              };
          store.put(next);
        };
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAlbumEntriesForSet(
  setCode: string
): Promise<AlbumPullEntry[]> {
  const db = await openAlbumDb();
  if (!db) return [];

  const code = setCode.toLowerCase();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ALBUM_STORE, 'readonly');
      const store = tx.objectStore(ALBUM_STORE);
      const idx = store.index('bySet');
      const req = idx.getAll(code);
      req.onsuccess = () => resolve((req.result ?? []) as AlbumPullEntry[]);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}
