'use client';

import {
  SETS_INDEX,
  loadSetCards,
  type CatalogCardView,
  type SetIndexEntry,
} from './fullCatalog';
import { isCardIdQuarantined } from './cardAudit';
import { isCardComplete } from './cardIntake';
import { askCards } from './career/careerRemoteBooster';
import { CARDS_BY_ID } from './catalog';
import { registerDynamicCards, resolveDynamicAliasCard, unregisterDynamicCards, type DynamicMtgCardRecord } from './dynamicCards';

export interface BoosterSlotCard extends CatalogCardView {
  slot: 'COMMON' | 'UNCOMMON' | 'RARE' | 'MYTHIC' | 'LAND' | 'FOIL';
  foil: boolean;
}

export interface OpenedSetBooster {
  set: SetIndexEntry;
  source: 'INDEXED_DB' | 'SCRYFALL' | 'LOCAL_FALLBACK';
  costGold: number;
  cards: BoosterSlotCard[];
  openedAt: string;
}

export function getSetBoosterCostGold(setEntry: SetIndexEntry): number {
  if (setEntry.setType === 'masters' || setEntry.setType === 'draft_innovation') {
    return 75;
  }
  if (setEntry.year <= 1995) return 90; // Vintage collector pack
  if (setEntry.setType === 'commander') return 65;
  return 45;
}

function pickRandom<T>(arr: T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickUniqueMany<T extends { id: string }>(
  pool: T[],
  count: number,
  excludeIds: Set<string>
): T[] {
  const candidates = pool.filter((c) => !excludeIds.has(c.id));
  const picked: T[] = [];
  const working = [...candidates];
  while (picked.length < count && working.length > 0) {
    const idx = Math.floor(Math.random() * working.length);
    const [item] = working.splice(idx, 1);
    picked.push(item);
    excludeIds.add(item.id);
  }
  // If pool is smaller than requested, allow repeats from original pool
  while (picked.length < count && pool.length > 0) {
    const item = pickRandom(pool);
    if (!item) break;
    picked.push(item);
  }
  return picked;
}

/** Extra candidates asked for together with the pack; doubles at each trip. */
const SPARES = 4;

/**
 * Finds the cards of a pack drawn from the whole edition. The ones the table doesn't run whole give
 * way to others of the same rarity, then of any rarity; a small edition repeats what it has.
 */
async function completePack(pack: BoosterSlotCard[], edition: CatalogCardView[]): Promise<void> {
  const keyOf = (name: string) => name.trim().toLowerCase();
  /** Card id of each name already checked; null when it can't be handed out. */
  const known = new Map<string, string | null>();
  const downloaded = new Map<string, DynamicMtgCardRecord>();
  const judge = (name: string, cardId: string | undefined) => {
    const card = cardId ? CARDS_BY_ID.get(cardId) : undefined;
    known.set(keyOf(name), card && isCardComplete(card) ? card.id : null);
  };
  const shuffled = [...edition];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const candidatesFor = (slot: BoosterSlotCard) => [
    ...shuffled.filter((c) => c.rarity === slot.rarity),
    ...shuffled.filter((c) => c.rarity !== slot.rarity),
  ];

  let wanted = new Set(pack.map((c) => c.name));
  for (let spares = SPARES; ; spares *= 2) {
    const ask: string[] = [];
    for (const name of wanted) {
      const local = edition.find((c) => c.name === name)?.localCardId;
      const id = local && CARDS_BY_ID.has(local) ? local : resolveDynamicAliasCard(name)?.id;
      if (id) judge(name, id);
      else ask.push(name);
    }
    const records = await askCards(ask);
    if (!records) {
      unregisterDynamicCards([...downloaded.keys()]);
      throw new Error('Falha ao resolver as cartas da edicao via Scryfall (offline?).');
    }
    const fresh = records.filter((r): r is DynamicMtgCardRecord => Boolean(r));
    // A card already kept from before is not this pack's to remove.
    for (const record of fresh) if (!CARDS_BY_ID.has(record.card.id)) downloaded.set(record.card.id, record);
    registerDynamicCards(fresh, false);
    ask.forEach((name, i) => {
      const record = records[i];
      judge(name, record?.card.id);
    });

    wanted = new Set();
    for (const [i, slot] of pack.entries()) {
      if (known.get(keyOf(slot.name))) continue;
      const others = candidatesFor(slot);
      const used = new Set(pack.map((c) => keyOf(c.name)));
      const next = others.find((c) => !used.has(keyOf(c.name)) && known.get(keyOf(c.name)) !== null);
      const swap = next ?? others.find((c) => known.get(keyOf(c.name)));
      if (!swap) {
        unregisterDynamicCards([...downloaded.keys()]);
        throw new Error('Esta edicao ainda nao tem cartas que funcionem por inteiro.');
      }
      pack[i] = { ...swap, slot: slot.slot, foil: slot.foil };
      if (known.has(keyOf(swap.name))) continue;
      wanted.add(swap.name);
      others.filter((c) => !known.has(keyOf(c.name))).slice(0, spares).forEach((c) => wanted.add(c.name));
    }
    if (wanted.size === 0) break;
  }

  for (const slot of pack) {
    const id = known.get(keyOf(slot.name))!;
    slot.id = id;
    slot.localCardId = id;
    slot.playableInEngine = true;
  }
  // Only what the player receives stays in the catalog.
  const received = [...new Set(pack.map((c) => c.id))].flatMap((id) => downloaded.get(id) ?? []);
  unregisterDynamicCards([...downloaded.keys()]);
  registerDynamicCards(received, true);
}

/**
 * Simulates opening a real Magic: The Gathering booster pack (14–15 cards) for
 * ANY expansion in `SETS_INDEX` (1,070 sets, 1993–2026):
 * - 1 Rare/Mythic slot (~13.5% Mythic upgrade chance)
 * - 3 Uncommon slots
 * - 9 Common slots
 * - 1 Land slot
 * - 1 Wildcard / Foil slot (with chance of extra Rare/Mythic)
 */
export async function openVirtualSetBooster(
  setCode: string
): Promise<OpenedSetBooster> {
  const code = setCode.toLowerCase();
  const setEntry =
    SETS_INDEX.find((s) => s.code === code) ?? {
      code,
      name: setCode.toUpperCase(),
      releasedAt: '2024-01-01',
      year: 2024,
      setType: 'expansion',
      cardCount: 98,
      iconUri: '',
      isMainOrUb: true,
    };

  const result = await loadSetCards(code, { maxPages: 4 });
  // Only cards that exist in the local engine catalog can enter the player's
  // collection (scans). Expansions with fewer than 5 playable cards fall back
  // to the offline local pool so every opened booster adds cards to the collection.
  const playableSetCards = result.cards.filter(
    (c) =>
      c.playableInEngine &&
      Boolean(c.localCardId) &&
      !isCardIdQuarantined(c.localCardId!) &&
      isCardComplete(CARDS_BY_ID.get(c.localCardId!)!)
  );
  // Edition fidelity: NO global fallback. Editions with a small local pool
  // roll from the full Scryfall catalog and resolve each card remotely.
  const localOk = playableSetCards.length >= 15;
  const basePool = localOk ? playableSetCards : result.cards;

  const lands = basePool.filter((c) => c.primaryType === 'LAND');
  const commons = basePool.filter(
    (c) => c.rarity.toLowerCase() === 'common' && c.primaryType !== 'LAND'
  );
  const uncommons = basePool.filter(
    (c) => c.rarity.toLowerCase() === 'uncommon'
  );
  const rares = basePool.filter((c) => c.rarity.toLowerCase() === 'rare');
  const mythics = basePool.filter(
    (c) =>
      c.rarity.toLowerCase() === 'mythic' || c.rarity.toLowerCase() === 'relic'
  );

  const usedIds = new Set<string>();
  const pack: BoosterSlotCard[] = [];

  // 1. 9 Commons
  const pickedCommons = pickUniqueMany(
    commons.length > 0 ? commons : basePool,
    9,
    usedIds
  );
  for (const c of pickedCommons) {
    pack.push({ ...c, slot: 'COMMON', foil: false });
  }

  // 2. 3 Uncommons
  const pickedUncommons = pickUniqueMany(
    uncommons.length > 0 ? uncommons : basePool,
    3,
    usedIds
  );
  for (const c of pickedUncommons) {
    pack.push({ ...c, slot: 'UNCOMMON', foil: false });
  }

  // 3. 1 Land slot
  const landPick = pickRandom(lands.length > 0 ? lands : basePool);
  if (landPick) {
    pack.push({ ...landPick, slot: 'LAND', foil: Math.random() < 0.12 });
  }

  // 4. 1 Foil / Wildcard slot
  const foilRoll = Math.random();
  const foilPool =
    foilRoll < 0.04 && mythics.length > 0
      ? mythics
      : foilRoll < 0.16 && rares.length > 0
        ? rares
        : foilRoll < 0.45 && uncommons.length > 0
          ? uncommons
          : commons.length > 0
            ? commons
            : basePool;
  const foilPick = pickRandom(foilPool);
  if (foilPick) {
    pack.push({ ...foilPick, slot: 'FOIL', foil: true });
  }

  // 5. 1 Rare / Mythic headliner slot (~13.5% Mythic)
  const isMythic = mythics.length > 0 && Math.random() < 0.135;
  const rarePick = pickRandom(
    isMythic ? mythics : rares.length > 0 ? rares : basePool
  );
  if (rarePick) {
    pack.push({
      ...rarePick,
      slot: isMythic ? 'MYTHIC' : 'RARE',
      foil: Math.random() < 0.15,
    });
  }

  const source: OpenedSetBooster['source'] = localOk ? result.source : 'SCRYFALL';
  if (!localOk) await completePack(pack, result.cards);

  return {
    set: setEntry,
    source,
    costGold: getSetBoosterCostGold(setEntry),
    cards: pack,
    openedAt: new Date().toISOString(),
  };
}
