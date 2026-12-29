import type { DynamicMtgCardRecord } from './dynamicCards';
import { englishNameOf, withPortuguese } from './cardsPt';
import { compileScryfallCard, type ScryfallCardRaw } from './scryfallCard';

const g = globalThis as unknown as {
  __scryfallResolveCache?: Map<string, DynamicMtgCardRecord>;
};
if (!g.__scryfallResolveCache) {
  g.__scryfallResolveCache = new Map<string, DynamicMtgCardRecord>();
}
const CACHE = g.__scryfallResolveCache;

/** Scryfall refuses requests that come too close together, so they leave one at a time. */
const GAP_MS = 550;
const line = globalThis as unknown as { __scryfallCollectionAt?: number };
async function askCollection(names: string[]): Promise<Response | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const at = Math.max(Date.now(), (line.__scryfallCollectionAt ?? 0) + GAP_MS);
    line.__scryfallCollectionAt = at;
    if (at > Date.now()) await new Promise((r) => setTimeout(r, at - Date.now()));
    const res = await fetch('https://api.scryfall.com/cards/collection', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
      },
      body: JSON.stringify({ identifiers: names.map((name) => ({ name: askedName(name) })) }),
    });
    if (res.ok) return res;
    if (res.status !== 429 && res.status < 500) return null;
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  return null;
}

/** One card at a time: spaced out, and once more after a refusal. */
async function politeGet(url: string, headers: Record<string, string>): Promise<Response> {
  await new Promise((r) => setTimeout(r, 110));
  const res = await fetch(url, { headers });
  if (res.status !== 429) return res;
  await new Promise((r) => setTimeout(r, 1200));
  return fetch(url, { headers });
}

/** The list search only knows cards of two names by the first one. */
const frontName = (name: string) => name.split(' // ')[0].trim();
/** It also only knows English: a list may come with Portuguese names. */
const askedName = (name: string) => frontName(englishNameOf(name) ?? name);

async function resolveFallbackSingleCard(
  requestedName: string
): Promise<DynamicMtgCardRecord | null> {
  const headers = {
    'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
  };

  // Tier 2: Scryfall fuzzy named lookup (handles typos, DFC front faces, punctuation)
  try {
    const res = await politeGet(
      `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(requestedName)}`,
      headers
    );
    if (res.ok) {
      const raw = (await res.json()) as ScryfallCardRaw;
      const compiled = compileScryfallCard(withPortuguese(raw));
      if (compiled) {
        compiled.aliases = Array.from(new Set([...(compiled.aliases ?? []), requestedName]));
        return compiled;
      }
    }
  } catch {
    // continue to Tier 3
  }

  // Tier 3: Scryfall search including extras & flavor_name (UB / Through the Omenpaths / Arena)
  try {
    const q = `("${requestedName.replace(/"/g, '')}" OR flavor:"${requestedName.replace(/"/g, '')}") include:extras`;
    const res = await politeGet(
      `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}`,
      headers
    );
    if (res.ok) {
      const json = (await res.json()) as { data?: ScryfallCardRaw[] };
      const first = json.data?.[0];
      if (first) {
        const compiled = compileScryfallCard(withPortuguese(first));
        if (compiled) {
          compiled.aliases = Array.from(new Set([...(compiled.aliases ?? []), requestedName]));
          return compiled;
        }
      }
    }
  } catch {
    // give up gracefully
  }

  return null;
}

/**
 * Resolves ANY list of real MTG card names via Scryfall `/cards/collection`
 * into playable ScanForge `CardDef` records + direct `cards.scryfall.io` CDN images!
 */
export async function resolveCardNames(uniqueNames: string[]): Promise<{ resolved: DynamicMtgCardRecord[]; notFound: string[]; failed: string[] }> {
  const resolved: DynamicMtgCardRecord[] = [];
  const toFetch: string[] = [];

  for (const name of uniqueNames) {
    const cached = CACHE.get(name.toLowerCase());
    if (cached) {
      resolved.push(cached);
    } else {
      toFetch.push(name);
    }
  }

  const notFound: string[] = [];
  /** Nobody answered about these: they may well exist. */
  const failed: string[] = [];

  for (let i = 0; i < toFetch.length; i += 70) {
    const batch = toFetch.slice(i, i + 70);
    try {
      const res = await askCollection(batch);
      if (!res) {
        failed.push(...batch);
        continue;
      }

      const json = (await res.json()) as {
        data?: ScryfallCardRaw[];
        not_found?: Array<{ name?: string }>;
      };

      for (const raw of json.data ?? []) {
        const compiled = compileScryfallCard(withPortuguese(raw));
        if (!compiled) continue;
        CACHE.set(raw.name.toLowerCase(), compiled);
        if (raw.name.includes(' // ')) {
          CACHE.set(raw.name.split(' // ')[0].trim().toLowerCase(), compiled);
        }
        resolved.push(compiled);
      }

      const batchNotFound: string[] = [];
      for (const nf of json.not_found ?? []) {
        if (nf.name) batchNotFound.push(batch.find((name) => askedName(name) === nf.name) ?? nf.name);
      }

      // Tier 2 & 3 fallback for cards not found by exact /cards/collection (DFCs, flavor_name, UB, typos)
      for (const missingName of batchNotFound) {
        const fallback = await resolveFallbackSingleCard(missingName);
        if (fallback) {
          CACHE.set(missingName.toLowerCase(), fallback);
          CACHE.set(fallback.exactName.toLowerCase(), fallback);
          resolved.push(fallback);
        } else {
          notFound.push(missingName);
        }
      }
    } catch {
      failed.push(...batch);
    }
  }

  return { resolved, notFound, failed };
}
