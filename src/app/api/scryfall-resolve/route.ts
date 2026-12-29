import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import type { DynamicMtgCardRecord } from '@/engine/dynamicCards';
import { compileScryfallCard, type ScryfallCardRaw } from '@/engine/scryfallCard';

const g = globalThis as unknown as {
  __scryfallResolveCache?: Map<string, DynamicMtgCardRecord>;
};
if (!g.__scryfallResolveCache) {
  g.__scryfallResolveCache = new Map<string, DynamicMtgCardRecord>();
}
const CACHE = g.__scryfallResolveCache;

async function resolveFallbackSingleCard(
  requestedName: string
): Promise<DynamicMtgCardRecord | null> {
  const headers = {
    'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
  };

  // Tier 2: Scryfall fuzzy named lookup (handles typos, DFC front faces, punctuation)
  try {
    const res = await fetch(
      `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(requestedName)}`,
      { headers }
    );
    if (res.ok) {
      const raw = (await res.json()) as ScryfallCardRaw;
      const compiled = compileScryfallCard(raw);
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
    const res = await fetch(
      `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}`,
      { headers }
    );
    if (res.ok) {
      const json = (await res.json()) as { data?: ScryfallCardRaw[] };
      const first = json.data?.[0];
      if (first) {
        const compiled = compileScryfallCard(first);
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
export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'scryfall-resolve', 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas resoluções seguidas. Aguarde um momento.' },
      { status: 429 }
    );
  }

  const read = await readJsonBody<{ names?: string[] }>(req, 20000);
  if (!read.ok) return read.response;
  const body = read.body;

  const rawNames = Array.isArray(body.names) ? body.names : [];
  const uniqueNames = Array.from(
    new Set(
      rawNames
        .map((n) => String(n ?? '').trim())
        .filter((n) => n.length >= 2 && n.length <= 120)
    )
  ).slice(0, 100);

  if (uniqueNames.length === 0) {
    return NextResponse.json({ resolved: [], notFound: [] });
  }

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

  for (let i = 0; i < toFetch.length; i += 70) {
    const batch = toFetch.slice(i, i + 70);
    try {
      const res = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
        },
        body: JSON.stringify({
          identifiers: batch.map((name) => ({ name })),
        }),
      });
      if (!res.ok) continue;

      const json = (await res.json()) as {
        data?: ScryfallCardRaw[];
        not_found?: Array<{ name?: string }>;
      };

      for (const raw of json.data ?? []) {
        const compiled = compileScryfallCard(raw);
        if (!compiled) continue;
        CACHE.set(raw.name.toLowerCase(), compiled);
        if (raw.name.includes(' // ')) {
          CACHE.set(raw.name.split(' // ')[0].trim().toLowerCase(), compiled);
        }
        resolved.push(compiled);
      }

      const batchNotFound: string[] = [];
      for (const nf of json.not_found ?? []) {
        if (nf.name) batchNotFound.push(nf.name);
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
      notFound.push(...batch);
    }
  }

  return NextResponse.json({
    ok: true,
    resolved,
    notFound,
  });
}
