import archetypesTop200Json from '@/data/archetypes.top200.json';
import cardsExpandedJson from '@/data/cards.expanded.json';
import cardsSeedJson from '@/data/cards.seed.json';
import gearJson from '@/data/gear.json';
import locationsJson from '@/data/locations.json';
import npcsSeedJson from '@/data/npcs.seed.json';
import regionsJson from '@/data/regions.json';
import { LIMITED_EXPANSION_CARDS } from './limitedPool';
import { applyCanonicalCardData } from './cardCanonical';
import type {
  CardDef,
  DeckArchetype,
  DeckEntry,
  GearDef,
  LocationDef,
  NpcDef,
  NpcSeedBundle,
  RegionDef,
  RegionNpcDef,
} from './types';

const SEED_CARDS = cardsSeedJson as CardDef[];
const EXPANDED_CARDS = cardsExpandedJson as CardDef[];

// Unified deduplicated catalog preserving cards.seed.json compatibility
const cardMap = new Map<string, CardDef>();
for (const card of [...SEED_CARDS, ...EXPANDED_CARDS, ...LIMITED_EXPANSION_CARDS]) {
  if (!cardMap.has(card.id)) {
    cardMap.set(card.id, applyCanonicalCardData(card));
  }
}

export const ALL_CARDS: CardDef[] = Array.from(cardMap.values());
export const CARDS_BY_ID: ReadonlyMap<string, CardDef> = cardMap;

export const ALL_LOCATIONS: LocationDef[] = locationsJson as LocationDef[];
export const LOCATIONS_BY_ID: ReadonlyMap<string, LocationDef> = new Map(
  ALL_LOCATIONS.map((loc) => [loc.id, loc])
);

export const ALL_GEARS: GearDef[] = gearJson as GearDef[];
export const GEARS_BY_ID: ReadonlyMap<string, GearDef> = new Map(
  ALL_GEARS.map((g) => [g.id, g])
);

export const ALL_REGIONS: RegionDef[] = regionsJson as RegionDef[];
export const REGIONS_BY_ID: ReadonlyMap<string, RegionDef> = new Map(
  ALL_REGIONS.map((r) => [r.id, r])
);

const SEED_NPC_BUNDLE = npcsSeedJson as NpcSeedBundle;
export const SEED_NPCS: NpcDef[] = SEED_NPC_BUNDLE.npcs;
export const SEED_ARCHETYPES: DeckArchetype[] = SEED_NPC_BUNDLE.archetypes;
export const TOP200_ARCHETYPES: DeckArchetype[] =
  archetypesTop200Json as DeckArchetype[];

export const ALL_ARCHETYPES: DeckArchetype[] = [
  ...TOP200_ARCHETYPES,
  ...SEED_ARCHETYPES,
];
export const ARCHETYPES_BY_ID: ReadonlyMap<string, DeckArchetype> = new Map(
  ALL_ARCHETYPES.map((a) => [a.id, a])
);

export const ALL_REGION_NPCS: Array<RegionNpcDef & { regionId: string }> =
  ALL_REGIONS.flatMap((region) =>
    region.npcs.map((npc) => ({ ...npc, regionId: region.id }))
  );

export function findRegionNpcById(
  npcId: string
): (RegionNpcDef & { regionId: string }) | undefined {
  return ALL_REGION_NPCS.find((n) => n.id === npcId);
}

/**
 * Resolves an adaptive Rival NPC scaling archetype tier & rewardGold with total victories.
 */
export function resolveAdaptiveRivalNpc(
  baseNpc: RegionNpcDef,
  totalWins: number
): NpcDef {
  // Scale across progressively stronger Top 200 archetypes every 2 wins
  const rivalPool = [
    'arch-001',
    'arch-048',
    'arch-085',
    'arch-115',
    'arch-160',
    'arch-190',
    'arch-200',
  ];
  const tierIdx = Math.min(rivalPool.length - 1, Math.floor(totalWins / 2));
  const scaledArchetypeId = rivalPool[tierIdx] ?? baseNpc.archetypeId;
  const scaledArch = ARCHETYPES_BY_ID.get(scaledArchetypeId);

  return {
    id: baseNpc.id,
    name: `${baseNpc.name} (Nv.${tierIdx + 1})`,
    title: `${baseNpc.title} · ${scaledArch?.tier ?? 'Tier 1'}`,
    deckId: scaledArchetypeId,
    aiProfile: scaledArch?.aiProfile ?? baseNpc.aiProfile,
    bountyGearId: baseNpc.bountyGearId,
    rewardGold: baseNpc.rewardGold + tierIdx * 15,
  };
}

/**
 * Converts a RegionNpcDef into a DuelEngine-compatible NpcDef.
 */
export function toDuelNpcDef(
  npc: RegionNpcDef,
  totalWins = 0,
  overrideArchetypeId?: string
): NpcDef {
  if (npc.isRival && !overrideArchetypeId) {
    return resolveAdaptiveRivalNpc(npc, totalWins);
  }
  const deckId = overrideArchetypeId ?? npc.archetypeId;
  const arch = ARCHETYPES_BY_ID.get(deckId);
  return {
    id: npc.id,
    name: npc.name,
    title: npc.title,
    deckId,
    aiProfile: arch?.aiProfile ?? npc.aiProfile,
    bountyGearId: npc.bountyGearId,
    rewardGold: npc.rewardGold,
  };
}

/**
 * Expands a DeckArchetype's entries into a flat array of cardIds for duel setup.
 */
export function expandDeckEntries(entries: DeckEntry[]): string[] {
  const result: string[] = [];
  for (const entry of entries) {
    if (!CARDS_BY_ID.has(entry.cardId)) continue;
    for (let i = 0; i < entry.qty; i += 1) {
      result.push(entry.cardId);
    }
  }
  return result;
}

/**
 * Finds the best owned substitute card matching a missing card's role (type, color, CMC).
 */
export function findAutoReplacementCard(
  missingCardId: string,
  ownedCounts: Map<string, number>,
  usedCounts: Map<string, number>
): CardDef | undefined {
  const missing = CARDS_BY_ID.get(missingCardId);
  if (!missing) return undefined;

  const candidates = ALL_CARDS.filter((candidate) => {
    const owned = ownedCounts.get(candidate.id) ?? 0;
    const used = usedCounts.get(candidate.id) ?? 0;
    const maxCopy =
      candidate.type === 'LAND'
        ? 24
        : candidate.tierCap === 'RELIC'
          ? 1
          : 4;
    if (owned <= used || used >= maxCopy) return false;
    return candidate.type === missing.type;
  });

  if (candidates.length === 0) return undefined;

  candidates.sort((a, b) => {
    const colorMatchA = a.colors.some((c) => missing.colors.includes(c)) ? 2 : 0;
    const colorMatchB = b.colors.some((c) => missing.colors.includes(c)) ? 2 : 0;
    const cmcDiffA = Math.abs(a.cmc - missing.cmc);
    const cmcDiffB = Math.abs(b.cmc - missing.cmc);
    return colorMatchB - colorMatchA || cmcDiffA - cmcDiffB;
  });

  return candidates[0];
}
