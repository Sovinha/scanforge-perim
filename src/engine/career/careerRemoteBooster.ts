'use client';

import { isStandardSet } from '../banlist';
import { isCardComplete } from '../cardIntake';
import { CARDS_BY_ID } from '../catalog';
import {
  registerDynamicCards,
  resolveDynamicAliasCard,
  unregisterDynamicCards,
  type DynamicMtgCardRecord,
} from '../dynamicCards';
import { isCardLegalInFormat, MTG_FORMATS_BY_ID, type MtgFormatId } from '../formats';
import { loadSetCards, type CatalogCardView } from '../fullCatalog';
import {
  getCareerEdition,
  getEditionBoosterProfile,
  planEditionPack,
  RARITY_FALLBACK,
  type CareerPackCard,
  type EditionRarity,
} from './careerEditions';
import { careerRandom } from './careerRng';

export interface EditionBoosterPreparation {
  ok: boolean;
  error?: string;
  /** The edition was reached, but has too few cards of the player's format. */
  tooFew?: boolean;
  /** The exact cards of the pack, all from the chosen edition. */
  pack: CareerPackCard[];
}

export interface EditionBoosterRequest {
  formatId: MtgFormatId;
  rngSeed: number;
  rngCursor: number;
  guaranteeMythic?: boolean;
}

/**
 * Extra candidates resolved up front so a rejected card rarely needs a second trip. Doubles at each
 * trip, so even an edition where most cards are rejected is read to its end.
 */
const PREFETCH_PER_RARITY = 4;
const MAX_RESOLVE_ROUNDS = 8;

const keyOf = (name: string) => name.trim().toLowerCase();

/** Cards already asked for in this visit, by name; null when nobody knows the card. */
const asked = new Map<string, DynamicMtgCardRecord | null>();
const ASK_AT_ONCE = 90;

/** Rules and pictures of these cards. Null when the server did not answer. */
export async function askCards(names: string[]): Promise<Array<DynamicMtgCardRecord | null> | null> {
  const missing = [...new Set(names)].filter((name) => !asked.has(keyOf(name)));
  if (asked.size > 3000) asked.clear();
  for (let i = 0; i < missing.length; i += ASK_AT_ONCE) {
    const batch = missing.slice(i, i + ASK_AT_ONCE);
    try {
      const res = await fetch('/api/scryfall-resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: batch }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { resolved?: DynamicMtgCardRecord[]; failed?: string[] };
      const byName = new Map<string, DynamicMtgCardRecord>();
      for (const rec of json.resolved ?? []) {
        for (const alias of [rec.exactName, rec.card.name, ...(rec.aliases ?? [])]) byName.set(keyOf(alias), rec);
      }
      const failed = new Set(json.failed);
      for (const name of batch) if (!failed.has(name)) asked.set(keyOf(name), byName.get(keyOf(name)) ?? byName.get(keyOf(name.split('//')[0])) ?? null);
    } catch {
      return null;
    }
  }
  // A card nobody answered about is not a card that does not exist.
  if (names.some((name) => !asked.has(keyOf(name)))) return null;
  return names.map((name) => asked.get(keyOf(name)) ?? null);
}

/** Fetches a whole edition in a few requests, for whoever is about to open many packs of it. */
export async function warmEditionCards(setCode: string): Promise<void> {
  const entry = getCareerEdition(setCode);
  if (!entry) return;
  const { cards, source } = await loadSetCards(entry.code, { maxPages: 6 });
  if (source === 'LOCAL_FALLBACK') return;
  await askCards(cards.filter((c) => !(c.localCardId && CARDS_BY_ID.has(c.localCardId)) && !resolveDynamicAliasCard(c.name)).map((c) => c.name));
}

/** Whether a booster may hold this card. Null: any format. */
export function isCareerCardPlayable(cardId: string, formatId: MtgFormatId | null): boolean {
  const card = CARDS_BY_ID.get(cardId);
  return Boolean(card && (!formatId || isCardLegalInFormat(cardId, formatId)) && isCardComplete(card));
}

/**
 * Builds a booster with the real recipe of the chosen edition, drawn from its
 * full card list. Cards the engine cannot play or the format forbids are
 * swapped for others of the same rarity; an edition from outside the format
 * opens with its own cards, for the album and the market. Nothing is charged here.
 */
export async function prepareEditionBooster(
  setCode: string,
  request: EditionBoosterRequest
): Promise<EditionBoosterPreparation> {
  const outside = request.formatId === 'STANDARD' && !isStandardSet(setCode);
  if (!outside) {
    const strict = await rollEditionPack(setCode, request, request.formatId);
    if (!strict.tooFew) return strict;
  }
  return rollEditionPack(setCode, request, null);
}

async function rollEditionPack(
  setCode: string,
  request: EditionBoosterRequest,
  /** Null: any card of the edition the engine can play. */
  legalIn: MtgFormatId | null
): Promise<EditionBoosterPreparation> {
  const fail = (error: string): EditionBoosterPreparation => ({ ok: false, error, pack: [] });
  const entry = getCareerEdition(setCode);
  if (!entry) return fail(`Edição "${setCode.toUpperCase()}" não encontrada.`);

  const catalog = await loadSetCards(entry.code, { maxPages: 6 });
  // The offline fallback is the whole local catalog, not this edition.
  if (catalog.source === 'LOCAL_FALLBACK' || catalog.cards.length === 0) {
    return fail(`Não foi possível baixar ${entry.name}. Verifique a conexão; nada foi cobrado.`);
  }

  let cursor = request.rngCursor;
  const { slots, queues } = planEditionPack(
    catalog.cards,
    getEditionBoosterProfile(entry),
    () => careerRandom(request.rngSeed, cursor++),
    {
      guaranteeMythic: request.guaranteeMythic,
      commonsOnly: MTG_FORMATS_BY_ID.get(request.formatId)?.commonsOnly,
    }
  );

  const known = new Map<string, string | null>();
  const downloaded = new Map<string, DynamicMtgCardRecord>();
  const lookup = (card: CatalogCardView): string | null | undefined => {
    const key = keyOf(card.name);
    if (known.has(key)) return known.get(key);
    const localId =
      card.localCardId && CARDS_BY_ID.has(card.localCardId)
        ? card.localCardId
        : resolveDynamicAliasCard(card.name)?.id;
    if (localId === undefined) return undefined;
    const usable = isCareerCardPlayable(localId, legalIn) ? localId : null;
    known.set(key, usable);
    return usable;
  };

  const resolveNames = async (names: string[]): Promise<boolean> => {
    const records = await askCards(names);
    if (!records) return false;
    registerDynamicCards(records.filter((r): r is DynamicMtgCardRecord => Boolean(r)), false);
    names.forEach((name, i) => {
      const rec = records[i];
      if (rec) downloaded.set(rec.card.id, rec);
      known.set(keyOf(name), rec && isCareerCardPlayable(rec.card.id, legalIn) ? rec.card.id : null);
    });
    return true;
  };

  for (let round = 0; round < MAX_RESOLVE_ROUNDS; round += 1) {
    const next: Record<EditionRarity, number> = { COMMON: 0, UNCOMMON: 0, RARE: 0, MYTHIC: 0 };
    const pack: CareerPackCard[] = [];
    const missing = new Set<string>();
    const usedRarities = new Set<EditionRarity>();
    const usedIds = new Set<string>();
    const empty: typeof slots = [];

    for (const slot of slots) {
      const filled = pack.length + missing.size;
      search: for (const rarity of RARITY_FALLBACK[slot.rarity]) {
        while (next[rarity] < queues[rarity].length) {
          const candidate = queues[rarity][next[rarity]];
          next[rarity] += 1;
          const cardId = lookup(candidate);
          if (cardId === null || (cardId && usedIds.has(cardId))) continue;
          usedRarities.add(rarity);
          if (cardId === undefined) {
            missing.add(candidate.name);
          } else {
            usedIds.add(cardId);
            pack.push({
              cardId,
              name: candidate.name,
              rarity,
              foil: slot.foil,
              imageUrl: candidate.imageUrl || undefined,
            });
          }
          break search;
        }
      }
      if (pack.length + missing.size === filled) empty.push(slot);
    }

    if (missing.size === 0) {
      // A small edition repeats the cards it has; a format with too few still opens the whole edition instead.
      if (legalIn === null && pack.length > 0) {
        const whole = [...pack];
        empty.forEach((slot, i) => {
          const same = whole.filter((c) => c.rarity === slot.rarity);
          const from = same.length > 0 ? same : whole;
          pack.push({ ...from[i % from.length], foil: slot.foil });
        });
      }
      if (pack.length < slots.length) {
        unregisterDynamicCards([...downloaded.keys()]);
        return {
          ...fail(`${entry.name} não tem cartas suficientes para um booster. Escolha outra edição; nada foi cobrado.`),
          tooFew: true,
        };
      }
      // Persist only what the player actually receives.
      const received = pack
        .map((card) => downloaded.get(card.cardId))
        .filter((rec): rec is DynamicMtgCardRecord => Boolean(rec));
      // Candidates that were downloaded but not drawn leave the catalog again.
      unregisterDynamicCards([...downloaded.keys()]);
      registerDynamicCards(received, true);
      return { ok: true, pack };
    }

    for (const rarity of usedRarities) {
      queues[rarity]
        .slice(next[rarity], next[rarity] + PREFETCH_PER_RARITY * 2 ** round)
        .forEach((card) => lookup(card) === undefined && missing.add(card.name));
    }
    if (!(await resolveNames([...missing]))) {
      return fail('Falha de rede ao preparar o booster. Tente de novo; nada foi cobrado.');
    }
  }
  return fail('Não foi possível montar este booster agora. Nada foi cobrado.');
}
