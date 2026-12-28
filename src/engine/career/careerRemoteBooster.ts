'use client';

import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { loadSetCards, SETS_INDEX } from '../fullCatalog';
import type { CardDef } from '../types';
import { CAREER_BOOSTER_DEFAULT_CARDS } from './careerBoosters';

export interface RemoteBoosterPreparation {
  ok: boolean;
  error?: string;
  /** Resolved + registered dynamic cards forming the remote edition pool. */
  pool: CardDef[];
  setName?: string;
}

interface RarityBuckets {
  commons: CatalogNameEntry[];
  uncommons: CatalogNameEntry[];
  rares: CatalogNameEntry[];
  mythics: CatalogNameEntry[];
}

interface CatalogNameEntry {
  name: string;
  typeLine: string;
}

interface SimpleRng {
  (): number;
}

function createRng(seed: number): SimpleRng {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isBasicLandType(typeLine: string): boolean {
  return /^basic land/i.test(typeLine);
}

function bucketByRarity(
  cards: Array<{ name: string; typeLine: string; rarity: string }>
): RarityBuckets {
  const buckets: RarityBuckets = {
    commons: [],
    uncommons: [],
    rares: [],
    mythics: [],
  };
  const seen = new Set<string>();
  for (const card of cards) {
    const key = card.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (isBasicLandType(card.typeLine)) continue;
    const rarity = card.rarity.toLowerCase();
    if (rarity === 'common') buckets.commons.push(card);
    else if (rarity === 'uncommon') buckets.uncommons.push(card);
    else if (rarity === 'rare') buckets.rares.push(card);
    else if (rarity === 'mythic' || rarity === 'special' || rarity === 'bonus')
      buckets.mythics.push(card);
  }
  return buckets;
}

function pickDistinct(
  list: CatalogNameEntry[],
  count: number,
  rng: SimpleRng,
  used: Set<string>
): string[] {
  const picked: string[] = [];
  const available = list.filter((c) => !used.has(c.name.toLowerCase()));
  for (let i = 0; i < count && available.length > 0; i += 1) {
    const idx = Math.floor(rng() * available.length) % available.length;
    const chosen = available.splice(idx, 1)[0];
    used.add(chosen.name.toLowerCase());
    picked.push(chosen.name);
  }
  return picked;
}

/**
 * Rolls a real edition booster layout (10C + 3U + 1R/M + 1 foil wildcard) from
 * the edition's full Scryfall catalog and resolves each pulled name into a
 * playable dynamic card via /api/scryfall-resolve (batched, persisted).
 */
export async function prepareRemoteCareerBooster(
  setCode: string,
  options?: {
    cardCount?: number;
    rngSeed?: number;
    maxPages?: number;
  }
): Promise<RemoteBoosterPreparation> {
  const code = setCode.trim().toLowerCase();
  const cardCount = Math.max(
    1,
    Math.floor(options?.cardCount ?? CAREER_BOOSTER_DEFAULT_CARDS)
  );
  const setEntry = SETS_INDEX.find((s) => s.code.toLowerCase() === code);
  if (!setEntry) {
    return { ok: false, error: `Edição "${code.toUpperCase()}" não encontrada no índice.`, pool: [] };
  }

  let catalog;
  try {
    catalog = await loadSetCards(code, { maxPages: options?.maxPages ?? 6 });
  } catch {
    return { ok: false, error: 'Falha ao baixar o catálogo da edição.', pool: [] };
  }
  if (catalog.cards.length === 0) {
    return {
      ok: false,
      error: `Nenhuma carta disponível para ${setEntry.name} (${code.toUpperCase()}).`,
      pool: [],
    };
  }

  const buckets = bucketByRarity(
    catalog.cards.map((c) => ({
      name: c.name,
      typeLine: c.typeLine,
      rarity: c.rarity,
    }))
  );
  const rng = createRng(options?.rngSeed ?? 20261228);
  const used = new Set<string>();
  const names: string[] = [];
  const pickInto = (list: CatalogNameEntry[], count: number) => {
    for (const name of pickDistinct(list, count, rng, used)) names.push(name);
  };
  // Real pack layout: 10 commons, 3 uncommons, 1 rare/mythic headliner.
  pickInto(buckets.commons, Math.min(10, Math.max(0, cardCount - 5)));
  pickInto(buckets.uncommons, Math.min(3, Math.max(0, cardCount - names.length - 1)));
  pickInto(
    buckets.mythics.length > 0 ? buckets.mythics : buckets.rares,
    1
  );
  // Remaining slots (incl. the foil wildcard): any rarity from the edition.
  pickInto(
    [...buckets.commons, ...buckets.uncommons, ...buckets.rares, ...buckets.mythics],
    cardCount - names.length
  );
  // Safety: fill any remaining slot from the whole edition.
  while (names.length < cardCount) {
    const all = [...buckets.commons, ...buckets.uncommons, ...buckets.rares, ...buckets.mythics]
      .filter((c) => !used.has(c.name.toLowerCase()));
    if (all.length === 0) break;
    const idx = Math.floor(rng() * all.length) % all.length;
    const chosen = all[idx];
    used.add(chosen.name.toLowerCase());
    names.push(chosen.name);
  }

  if (names.length === 0) {
    return { ok: false, error: 'Edição sem cartas utilizáveis.', pool: [] };
  }

  let resolved: DynamicMtgCardRecord[] = [];
  try {
    const res = await fetch('/api/scryfall-resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
    });
    if (!res.ok) {
      return { ok: false, error: `Falha ao resolver cartas (${res.status}).`, pool: [] };
    }
    const json = (await res.json()) as { resolved?: DynamicMtgCardRecord[] };
    resolved = json.resolved ?? [];
  } catch {
    return { ok: false, error: 'Erro de rede ao resolver cartas da edição.', pool: [] };
  }

  if (resolved.length === 0) {
    return { ok: false, error: 'Nenhuma carta pôde ser resolvida via Scryfall.', pool: [] };
  }

  registerDynamicCards(resolved, true);

  const pool: CardDef[] = [];
  for (const rec of resolved) {
    const def = CARDS_BY_ID.get(rec.card.id);
    if (def) pool.push(def);
  }
  if (pool.length === 0) {
    return { ok: false, error: 'Cartas resolvidas inválidas.', pool: [] };
  }

  return { ok: true, pool, setName: setEntry.name };
}
