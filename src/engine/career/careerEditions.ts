import { SETS_INDEX, type CatalogCardView, type SetIndexEntry } from '../fullCatalog';
import albumTotals from '../../data/albumTotals.json';
import { isStandardSet } from '../banlist';
import type { MtgFormatId } from '../formats';
import type { CardTierCap } from '../types';
import type { CareerSave } from './careerTypes';

/** Product families: each one has its own real-world pack recipe, price and odds. */
export type EditionBoosterKind =
  | 'VINTAGE'
  | 'CLASSIC'
  | 'DRAFT'
  | 'PLAY'
  | 'MASTERS'
  | 'COMMANDER';

export type EditionSlotKind = 'COMMON' | 'UNCOMMON' | 'RARE' | 'WILDCARD' | 'FOIL';

export interface EditionBoosterProfile {
  kind: EditionBoosterKind;
  label: string;
  tagline: string;
  price: number;
  /** Chance of the rare slot upgrading to a mythic (0 before Shards of Alara). */
  mythicChance: number;
  slots: ReadonlyArray<{ slot: EditionSlotKind; count: number }>;
  cardCount: number;
}

type ProfileBase = Omit<EditionBoosterProfile, 'mythicChance' | 'cardCount'>;

const PROFILES: Record<EditionBoosterKind, ProfileBase> = {
  VINTAGE: {
    kind: 'VINTAGE',
    label: 'Vintage',
    tagline: 'Os primeiros anos do Magic: sem foil e sem mítica.',
    price: 190,
    slots: [
      { slot: 'COMMON', count: 11 },
      { slot: 'UNCOMMON', count: 3 },
      { slot: 'RARE', count: 1 },
    ],
  },
  CLASSIC: {
    kind: 'CLASSIC',
    label: 'Clássico',
    tagline: 'Receita dos anos 90, antes das cartas foil.',
    price: 130,
    slots: [
      { slot: 'COMMON', count: 11 },
      { slot: 'UNCOMMON', count: 3 },
      { slot: 'RARE', count: 1 },
    ],
  },
  DRAFT: {
    kind: 'DRAFT',
    label: 'Draft Booster',
    tagline: 'O pacote tradicional de 15 cartas, com um foil.',
    price: 110,
    slots: [
      { slot: 'COMMON', count: 10 },
      { slot: 'UNCOMMON', count: 3 },
      { slot: 'RARE', count: 1 },
      { slot: 'FOIL', count: 1 },
    ],
  },
  PLAY: {
    kind: 'PLAY',
    label: 'Play Booster',
    tagline: 'Formato atual: coringa e foil podem ser raras extras.',
    price: 125,
    slots: [
      { slot: 'COMMON', count: 7 },
      { slot: 'UNCOMMON', count: 4 },
      { slot: 'RARE', count: 1 },
      { slot: 'WILDCARD', count: 1 },
      { slot: 'FOIL', count: 1 },
    ],
  },
  MASTERS: {
    kind: 'MASTERS',
    label: 'Masters',
    tagline: 'Edição premium: duas raras garantidas.',
    price: 195,
    slots: [
      { slot: 'COMMON', count: 8 },
      { slot: 'UNCOMMON', count: 4 },
      { slot: 'RARE', count: 2 },
      { slot: 'FOIL', count: 1 },
    ],
  },
  COMMANDER: {
    kind: 'COMMANDER',
    label: 'Commander',
    tagline: 'Menos comuns e três raras para a mesa de Commander.',
    price: 210,
    slots: [
      { slot: 'COMMON', count: 5 },
      { slot: 'UNCOMMON', count: 5 },
      { slot: 'RARE', count: 3 },
      { slot: 'WILDCARD', count: 1 },
      { slot: 'FOIL', count: 1 },
    ],
  },
};

const FOIL_ERA = '1999-02-15'; // Urza's Legacy
const MYTHIC_ERA = '2008-10-03'; // Shards of Alara
const PLAY_ERA = '2024-02-09'; // Murders at Karlov Manor

const BOOSTER_SET_TYPES = new Set([
  'core',
  'expansion',
  'masters',
  'draft_innovation',
  'commander',
  'starter',
]);

/** Real, already released products only: no tokens, promos, art cards or minigames. */
export function isCareerBoosterEdition(
  entry: SetIndexEntry,
  today: string = new Date().toISOString().slice(0, 10)
): boolean {
  return (
    BOOSTER_SET_TYPES.has(entry.setType) &&
    entry.cardCount >= 60 &&
    entry.releasedAt <= today
  );
}

const EDITIONS_BY_CODE: ReadonlyMap<string, SetIndexEntry> = new Map(
  SETS_INDEX.map((entry) => [entry.code.toLowerCase(), entry])
);

export function getCareerEdition(code: string): SetIndexEntry | undefined {
  return EDITIONS_BY_CODE.get(code.trim().toLowerCase());
}

const COUNTS = albumTotals as Record<string, Partial<Record<MtgFormatId | 'ANY', number>>>;
/** Fewer commons than this and the boosters of the edition would all look the same in Pauper. */
const PAUPER_MINIMUM = 40;
/** Share of legal cards: leaves room for the banned ones, not for editions made for another format. */
const LEGAL_SHARE = 0.9;

/** Whether the boosters of an edition are sold in a career of this format. */
export function isCareerEditionAllowed(code: string, formatId: MtgFormatId): boolean {
  const entry = getCareerEdition(code);
  if (!entry || !isCareerBoosterEdition(entry)) return false;
  if (formatId === 'STANDARD') return isStandardSet(entry.code);
  const count = COUNTS[entry.code.toLowerCase()];
  const legal = count?.[formatId] ?? 0;
  return formatId === 'PAUPER' ? legal >= PAUPER_MINIMUM : legal >= (count?.ANY ?? Infinity) * LEGAL_SHARE;
}

const BY_FORMAT = new Map<MtgFormatId, ReadonlyArray<SetIndexEntry>>();
/** Every edition on sale in this format, newest first. */
export function getCareerEditions(formatId: MtgFormatId): ReadonlyArray<SetIndexEntry> {
  let list = BY_FORMAT.get(formatId);
  if (!list) {
    list = SETS_INDEX.filter((s) => isCareerEditionAllowed(s.code, formatId)).sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
    BY_FORMAT.set(formatId, list);
  }
  return list;
}

/** Gives boosters of an edition; when the format does not take it, they open any edition that it does. */
export function creditCareerEdition(save: CareerSave, code: string, qty: number): CareerSave {
  if (!isCareerEditionAllowed(code, save.formatId)) return { ...save, freeBoosterCredits: (save.freeBoosterCredits ?? 0) + qty };
  const credits = save.editionBoosterCredits ?? {};
  return { ...save, editionBoosterCredits: { ...credits, [code]: (credits[code] ?? 0) + qty } };
}

/** What a prize of this edition really is in this format. */
export const describeCareerEditionPrize = (code: string, formatId: MtgFormatId): string =>
  isCareerEditionAllowed(code, formatId) ? `booster de ${getCareerEdition(code)!.name}` : 'booster à sua escolha';

/** Boosters kept from editions the format does not take become free ones, of any edition on sale. */
export function exchangeCareerCredits(save: CareerSave): CareerSave {
  const foreign = Object.entries(save.editionBoosterCredits ?? {}).filter(([code, qty]) => qty > 0 && !isCareerEditionAllowed(code, save.formatId));
  if (foreign.length === 0) return save;
  const codes = new Set(foreign.map(([code]) => code));
  return {
    ...save,
    editionBoosterCredits: Object.fromEntries(Object.entries(save.editionBoosterCredits ?? {}).filter(([code]) => !codes.has(code))),
    freeBoosterCredits: (save.freeBoosterCredits ?? 0) + foreign.reduce((n, [, qty]) => n + qty, 0),
  };
}

export function getEditionBoosterProfile(entry: SetIndexEntry): EditionBoosterProfile {
  const kind: EditionBoosterKind =
    entry.setType === 'commander'
      ? 'COMMANDER'
      : entry.setType === 'masters'
        ? 'MASTERS'
        : entry.year <= 1995
          ? 'VINTAGE'
          : entry.releasedAt < FOIL_ERA
            ? 'CLASSIC'
            : entry.releasedAt < PLAY_ERA
              ? 'DRAFT'
              : 'PLAY';
  const base = PROFILES[kind];
  return {
    ...base,
    mythicChance: entry.releasedAt < MYTHIC_ERA ? 0 : 0.135,
    cardCount: base.slots.reduce((sum, s) => sum + s.count, 0),
  };
}

export type EditionRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'MYTHIC';

export function toEditionRarity(rarity: string): EditionRarity {
  switch (rarity.toLowerCase()) {
    case 'common':
      return 'COMMON';
    case 'uncommon':
      return 'UNCOMMON';
    case 'rare':
      return 'RARE';
    default:
      return 'MYTHIC'; // mythic, special, bonus
  }
}

export interface EditionPackPlanSlot {
  rarity: EditionRarity;
  foil: boolean;
}

export interface EditionPackPlan {
  slots: EditionPackPlanSlot[];
  /** Shuffled candidates per rarity; a slot takes the next usable one. */
  queues: Record<EditionRarity, CatalogCardView[]>;
}

/** Tried in order when an edition runs out of cards of the wanted rarity. */
export const RARITY_FALLBACK: Record<EditionRarity, EditionRarity[]> = {
  COMMON: ['COMMON', 'UNCOMMON', 'RARE', 'MYTHIC'],
  UNCOMMON: ['UNCOMMON', 'COMMON', 'RARE', 'MYTHIC'],
  RARE: ['RARE', 'MYTHIC', 'UNCOMMON', 'COMMON'],
  MYTHIC: ['MYTHIC', 'RARE', 'UNCOMMON', 'COMMON'],
};

/**
 * Rolls the rarity of every slot and the order in which the edition's cards
 * would be drawn. Pure: all randomness comes from `rng`.
 */
export function planEditionPack(
  cards: ReadonlyArray<CatalogCardView>,
  profile: EditionBoosterProfile,
  rng: () => number,
  options?: { guaranteeMythic?: boolean; commonsOnly?: boolean }
): EditionPackPlan {
  const queues: EditionPackPlan['queues'] = {
    COMMON: [],
    UNCOMMON: [],
    RARE: [],
    MYTHIC: [],
  };
  const seen = new Set<string>();
  for (const card of cards) {
    const key = card.name.toLowerCase();
    if (seen.has(key) || /^basic (snow )?land/i.test(card.typeLine)) continue;
    seen.add(key);
    queues[toEditionRarity(card.rarity)].push(card);
  }
  for (const list of Object.values(queues)) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  const hasMythic = queues.MYTHIC.length > 0;
  let mythicOwed = Boolean(options?.guaranteeMythic) && hasMythic;
  const rareOrMythic = (): EditionRarity => {
    const roll = rng();
    if (mythicOwed || (hasMythic && roll < profile.mythicChance)) {
      mythicOwed = false;
      return 'MYTHIC';
    }
    return 'RARE';
  };
  const wildcard = (): EditionRarity => {
    const roll = rng();
    if (roll < 0.58) return 'COMMON';
    if (roll < 0.86) return 'UNCOMMON';
    return rareOrMythic();
  };

  const slots: EditionPackPlanSlot[] = [];
  for (const { slot, count } of profile.slots) {
    for (let i = 0; i < count; i += 1) {
      const rarity: EditionRarity = options?.commonsOnly
        ? 'COMMON'
        : slot === 'RARE'
          ? rareOrMythic()
          : slot === 'WILDCARD' || slot === 'FOIL'
            ? wildcard()
            : slot;
      slots.push({ rarity, foil: slot === 'FOIL' });
    }
  }
  return { slots, queues };
}

/** A resolved, playable card sitting in a specific pack slot. */
export interface CareerPackCard {
  cardId: string;
  name: string;
  /** Rarity printed in THIS edition (reprints change rarity between sets). */
  rarity: CardTierCap;
  foil: boolean;
  /** Art of this edition's printing. */
  imageUrl?: string;
}
