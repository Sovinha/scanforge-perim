import type { SaveSummary } from './cloudStore';
import { getPlaneswalkerLevel } from './quests';

/** Everything a player would miss on another device. */
export const SYNC_KEYS = [
  'scanforge-perim-save-v2',
  'scanforge-career-v1',
  'scanforge-dynamic-cards-v1',
  'scanforge-mastery-claimed-v1',
  'scanforge-booster-draft-v1',
  'scanforge-tower-run-v1',
  'scanforge-mmo-perim-v1',
  'scanforge-tibia-shrines-v1',
  'scanforge-rpg-format-v1',
  'scanforge-test-decks-v1',
] as const;

export type SyncData = Partial<Record<(typeof SYNC_KEYS)[number], string>>;

/** What this device had the last time it agreed with the account. */
export interface SyncMark {
  username: string;
  rev: number;
  hash: string;
}

const MARK_KEY = 'scanforge-sync-mark-v1';

export function readSyncData(storage: Storage): SyncData {
  const out: SyncData = {};
  for (const key of SYNC_KEYS) {
    const raw = storage.getItem(key);
    if (raw !== null) out[key] = raw;
  }
  return out;
}

/** Puts a stored save in place of what the device has. */
export function applySyncData(storage: Storage, data: SyncData): void {
  const before = readSyncData(storage);
  try {
    // Room is made first: both saves together may not fit.
    for (const key of SYNC_KEYS) storage.removeItem(key);
    for (const key of SYNC_KEYS) if (typeof data[key] === 'string') storage.setItem(key, data[key]);
  } catch (error) {
    for (const key of SYNC_KEYS) {
      storage.removeItem(key);
      if (before[key] !== undefined) storage.setItem(key, before[key]);
    }
    throw error;
  }
}

export function readSyncMark(storage: Storage): SyncMark | null {
  try {
    const mark = JSON.parse(storage.getItem(MARK_KEY) ?? 'null') as SyncMark | null;
    return mark && typeof mark.username === 'string' && typeof mark.rev === 'number' && typeof mark.hash === 'string' ? mark : null;
  } catch {
    return null;
  }
}
export const writeSyncMark = (storage: Storage, mark: SyncMark): void => storage.setItem(MARK_KEY, JSON.stringify(mark));

/** Tells whether anything changed; not for security. */
export function hashSyncData(data: SyncData): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const key of SYNC_KEYS) {
    const text = `${key}\u0000${data[key] ?? ''}\u0000`;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

const parse = (raw: string | undefined): Record<string, any> | null => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const isOwnDeck = (deck: { id?: string }) => deck.id !== 'deck-starter-perim' && !String(deck.id).startsWith('deck-test-');

export function summarizeSyncData(data: SyncData): SaveSummary {
  const main = parse(data['scanforge-perim-save-v2'])?.state ?? {};
  const career = parse(data['scanforge-career-v1']);
  return {
    level: getPlaneswalkerLevel(main.xp ?? 0).level,
    wins: main.totalDuelWins ?? 0,
    gold: main.gold ?? 0,
    decks: Array.isArray(main.decks) ? main.decks.filter(isOwnDeck).length : 0,
    careerSeason: career ? (career.season?.index ?? 1) : 0,
    careerWins: career?.wins ?? 0,
    careerGold: career?.gold ?? 0,
  };
}

/** Someone who only opened the site has nothing to lose. */
export function hasProgress(data: SyncData): boolean {
  const main = parse(data['scanforge-perim-save-v2'])?.state ?? {};
  return Boolean(
    data['scanforge-career-v1'] ||
      data['scanforge-booster-draft-v1'] ||
      main.xp > 0 ||
      main.totalDuelWins > 0 ||
      main.duelHistory?.length > 0 ||
      (Array.isArray(main.decks) && main.decks.some(isOwnDeck))
  );
}

export type SyncStep = 'NOTHING' | 'UPLOAD' | 'DOWNLOAD' | 'CLEAR' | 'ASK';

/**
 * What to do when the device and the account meet. Progress is only ever replaced by itself: when both
 * sides have something the other never saw, the player chooses.
 */
export function decideSync(at: { username: string; mark: SyncMark | null; hash: string; progress: boolean; serverRev: number }): SyncStep {
  const { username, mark, hash, progress, serverRev } = at;
  const mine = mark?.username === username;
  const changed = mark?.hash !== hash;
  if (serverRev === 0) {
    // Somebody else's save, already safe in their account, is not a gift for this one.
    if (mark && !mine && !changed) return 'CLEAR';
    return 'UPLOAD';
  }
  if (mine && mark.rev === serverRev) return changed ? 'UPLOAD' : 'NOTHING';
  if (!progress) return 'DOWNLOAD';
  if (mark && !changed) return 'DOWNLOAD';
  return 'ASK';
}

const toBase64 = (bytes: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
};

export async function packSyncData(data: SyncData): Promise<string> {
  const json = JSON.stringify(data);
  if (typeof CompressionStream === 'undefined') return `j:${json}`;
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
  return `g:${toBase64(new Uint8Array(await new Response(stream).arrayBuffer()))}`;
}

export async function unpackSyncData(packed: string): Promise<SyncData> {
  if (packed.startsWith('j:')) return JSON.parse(packed.slice(2));
  const bytes = Uint8Array.from(atob(packed.slice(2)), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
