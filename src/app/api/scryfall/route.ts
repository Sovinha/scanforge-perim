import { NextResponse } from 'next/server';
import { queueArt } from '@/engine/artStore';
import { withPortuguese } from '@/engine/cardsPt';
import { checkApiRateLimit } from '@/engine/rateLimit';

interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}

const g = globalThis as unknown as {
  __scryfallProxyCache?: Map<string, CacheEntry>;
  __scryfallLastFetchAt?: number;
};

if (!g.__scryfallProxyCache) {
  g.__scryfallProxyCache = new Map<string, CacheEntry>();
}
const CACHE = g.__scryfallProxyCache;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function throttledFetch(url: string): Promise<Response> {
  const now = Date.now();
  const last = g.__scryfallLastFetchAt ?? 0;
  const waitMs = Math.max(0, 120 - (now - last));
  if (waitMs > 0) {
    await sleep(waitMs);
  }
  g.__scryfallLastFetchAt = Date.now();
  return fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
    },
  });
}

interface RawScryfallCard {
  id?: string;
  oracle_id?: string;
  name?: string;
  set?: string;
  image_uris?: { normal?: string };
  card_faces?: { image_uris?: { normal?: string } }[];
  collector_number?: string;
  [key: string]: unknown;
}

/**
 * Same-origin cached Scryfall search proxy:
 * - Eliminates browser CORS errors & 429 rate-limit bans
 * - Deduplicates cards cleanly by oracle_id / name while keeping set, collector_number (version),
 *   oracle_text, characteristics, and direct `cards.scryfall.io` CDN images!
 */
export async function GET(req: Request) {
  const rl = checkApiRateLimit(req, 'scryfall-proxy', 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas buscas seguidas. Aguarde um segundo.' },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') ?? '').trim();
  const order = (searchParams.get('order') ?? 'set').trim();
  const unique = (searchParams.get('unique') ?? 'cards').trim();
  const page = Math.max(1, Math.min(20, Number(searchParams.get('page') ?? '1') || 1));

  if (!q || q.length > 200) {
    return NextResponse.json({ error: 'Parâmetro q inválido.' }, { status: 400 });
  }

  const cacheKey = `${q.toLowerCase()}|${order}|${unique}|${page}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return NextResponse.json(hit.payload, {
      headers: { 'Cache-Control': 'public, max-age=1800' },
    });
  }

  const scryfallUrl = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(
    q
  )}&order=${encodeURIComponent(order)}&unique=${encodeURIComponent(unique)}&page=${page}`;

  try {
    const res = await throttledFetch(scryfallUrl);
    if (!res.ok) {
      return NextResponse.json(
        { data: [], has_more: false, status: res.status },
        { status: res.status === 404 ? 200 : res.status }
      );
    }

    const rawJson = (await res.json()) as {
      data?: RawScryfallCard[];
      has_more?: boolean;
      total_cards?: number;
    };

    // Deduplicate by oracle_id (or normalized name) while preserving set, version & all rules/stats
    const seen = new Set<string>();
    const deduped: RawScryfallCard[] = [];
    for (const card of rawJson.data ?? []) {
      const key = (card.oracle_id ?? card.name ?? card.id ?? '').toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      deduped.push(card.name ? withPortuguese(card as RawScryfallCard & { name: string }) : card);
    }

    queueArt(deduped.flatMap((c) => [c.image_uris?.normal, ...(c.card_faces ?? []).map((f) => f.image_uris?.normal)]));

    const payload = {
      data: deduped,
      has_more: Boolean(rawJson.has_more),
      next_page_num: rawJson.has_more ? page + 1 : null,
      total_cards: rawJson.total_cards ?? deduped.length,
    };

    if (CACHE.size > 500) {
      const firstKey = CACHE.keys().next().value;
      if (firstKey) CACHE.delete(firstKey);
    }
    CACHE.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=1800' },
    });
  } catch {
    return NextResponse.json(
      { data: [], has_more: false, error: 'Falha temporária ao consultar Scryfall.' },
      { status: 502 }
    );
  }
}
