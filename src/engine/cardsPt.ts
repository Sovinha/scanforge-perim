// Server only: the Portuguese name and text of every real card (made by scripts/sync-portuguese.ts).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { CardPt } from './scryfallCard';

type Entry = [name: string, text: string, auto?: 1];
const g = globalThis as unknown as { __cardsPt?: { byName: Record<string, Entry>; english: Map<string, string> } };

const keyOf = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().trim();

function load() {
  if (g.__cardsPt) return g.__cardsPt;
  let byName: Record<string, Entry> = {};
  try {
    byName = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'cardsPt.json.gz'))).toString('utf8'));
  } catch (error) {
    // Without the file the cards stay in English.
    console.error('[cartas em português]', (error as Error).message);
  }
  const english = new Map<string, string>();
  for (const [en, [pt]] of Object.entries(byName)) {
    if (pt === en) continue;
    const front = keyOf(pt.split(' // ')[0]);
    english.set(keyOf(pt), en);
    if (!english.has(front)) english.set(front, en);
  }
  // A name that is also a real English card stays that card.
  for (const en of Object.keys(byName)) for (const name of [en, en.split(' // ')[0]]) english.delete(keyOf(name));
  g.__cardsPt = { byName, english };
  return g.__cardsPt;
}

export function portugueseOf(englishName: string): CardPt | undefined {
  const { byName } = load();
  const entry = Object.hasOwn(byName, englishName) ? byName[englishName] : undefined;
  return entry && { name: entry[0], text: entry[1], ...(entry[2] ? { auto: true } : {}) };
}

/** English name of a card typed in Portuguese. */
export const englishNameOf = (portugueseName: string): string | undefined => load().english.get(keyOf(portugueseName));

export function withPortuguese<T extends { name: string }>(raw: T): T & { pt?: CardPt } {
  const pt = portugueseOf(raw.name);
  return pt ? { ...raw, pt } : raw;
}
