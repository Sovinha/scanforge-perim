'use client';

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  ALL_CARDS,
  ALL_GEARS,
  ALL_REGIONS,
  ARCHETYPES_BY_ID,
  CARDS_BY_ID,
  GEARS_BY_ID,
  findAutoReplacementCard,
} from '@/engine/catalog';
import {
  convertBrlToGold,
  getMarketFee,
  getSellPrice,
} from '@/engine/economy';
import { QUESTS_BY_ID, type QuestMetrics } from '@/engine/quests';
import { rollScan } from '@/engine/scanner';
import { isOfficialMtgCard } from '@/engine/scryfallArt';
import { isCardGloballySupported } from '@/engine/cardAudit';
import { setSfxEnabled } from '@/engine/sfx';
import {
  STORY_CHAPTERS_BY_ID,
  STORY_EXPANSIONS,
} from '@/engine/storyCampaign';
import {
  CUPS_BY_ID,
  type ActiveTournamentState,
  type CupTierId,
} from '@/engine/tournament';
import { applyRankedOutcome } from '@/engine/ranked';
import type {
  BiomeType,
  BlackMarketOffer,
  CardDef,
  DeckArchetype,
  DeckEntry,
  ScanInstance,
  ScanQuality,
} from '@/engine/types';

export const INITIAL_GOLD = 150;
export const INITIAL_SCAN_SHARDS = 30;
export const STORAGE_KEY = 'scanforge-perim-save-v2';
// v4: starting collection is BASIC LANDS ONLY — every other playable card must come from boosters.
export const SAVE_SCHEMA_VERSION = 4;

const INITIAL_BASIC_LAND_IDS = ['plains', 'island', 'swamp', 'mountain', 'forest'];

const STARTER_DECK: DeckArchetype = {
  id: 'deck-starter-perim',
  name: 'Deck Básico (Terrenos)',
  format: 'Perim Starter',
  era: 'Sprint 1',
  tier: 'Starter',
  npcId: 'player',
  colors: ['W', 'U', 'B', 'R', 'G'],
  regionId: 'reg-nexus-hub',
  locationId: 'loc-ancient-forest',
  gearId: 'gear-mugic-conduit',
  mugicFocus: 'PUMP',
  entries: [
    { cardId: 'plains', qty: 8 },
    { cardId: 'island', qty: 8 },
    { cardId: 'swamp', qty: 8 },
    { cardId: 'mountain', qty: 8 },
    { cardId: 'forest', qty: 8 },
  ],
};

const INITIAL_UNLOCKED_REGIONS = ALL_REGIONS.filter(
  (r) => r.unlockWinsRequired <= 0
).map((r) => r.id);

function buildInitialScans(): ScanInstance[] {
  // Start with ONLY the five basic lands. Every other card must be pulled from boosters!
  return INITIAL_BASIC_LAND_IDS.map((cid, index) => {
    const card = ALL_CARDS.find((c) => c.id === cid);
    if (!card) return null;
    const serial = String(index + 1).padStart(3, '0');
    const shortId = card.id.slice(0, 4).toUpperCase().padEnd(4, 'X');
    return {
      scanId: `seed_scan_${serial}_${card.id}`,
      cardId: card.id,
      scanCode: `BAS-${shortId}-${serial}-STD`,
      quality: 'STANDARD' as ScanQuality,
      lockedInDeck: false,
    };
  }).filter((s): s is ScanInstance => s !== null);
}

function generateBlackMarketOffers(day: number): BlackMarketOffer[] {
  const nonLands = ALL_CARDS.filter(
    (c) => isOfficialMtgCard(c.id) && c.type !== 'LAND'
  );
  const biomes: BiomeType[] = ['FOREST', 'SWAMP', 'SKY_CITADEL', 'MAGMA_PEAKS'];
  const offers: BlackMarketOffer[] = [];
  const count = 6;

  for (let i = 0; i < count; i += 1) {
    // Deterministic rotation per marketDay
    const idx = (day * 11 + i * 13) % nonLands.length;
    const card = nonLands[idx];
    const baseGold =
      card.goldPrice > 0 ? card.goldPrice : convertBrlToGold(card.realBrlRef);
    const discountPct = 10 + ((day + i * 7) % 5) * 5; // 10% to 30%
    const netGold = Math.max(1, Math.round(baseGold * (1 - discountPct / 100)));
    const feeGold = getMarketFee(netGold);

    offers.push({
      offerId: `bm_d${day}_${i}_${card.id}`,
      cardId: card.id,
      baseGold,
      discountPct,
      netGold,
      feeGold,
      totalGold: netGold + feeGold,
      stock: card.tierCap === 'RELIC' ? 1 : 2,
      biome: biomes[(day + i) % biomes.length],
    });
  }

  return offers;
}

export interface RivalHistoryEntry {
  matchNum: number;
  won: boolean;
  rivalLevel: number;
  regionId: string;
}

export interface DuelHistoryRecord {
  id: string;
  finishedAt: string;
  won: boolean;
  format: string;
  difficulty: number;
  turns: number;
  opponentName: string;
  playerDeckName: string;
  playerFinalLife: number;
  damageDealt: number;
  damageTaken: number;
  triggersFired: number;
  eliminations: number;
  logLines: string[];
}

function getInitialDataState() {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    gold: INITIAL_GOLD,
    scanShards: INITIAL_SCAN_SHARDS,
    boosterTokens: 1, // Start with 1 free virtual booster ticket!
    scans: buildInitialScans(),
    favoriteCardIds: [] as string[],
    decks: [STARTER_DECK],
    activeDeckId: STARTER_DECK.id,
    activeLocationId: 'loc-ancient-forest',
    activeGearId: 'gear-mugic-conduit',
    activeMugicFocus: 'PUMP' as 'PUMP' | 'HEAL' | 'PING',
    currentRegionId: 'reg-nexus-hub',
    unlockedRegionIds: INITIAL_UNLOCKED_REGIONS,
    ownedGearIds: ['gear-mugic-conduit'],
    defeatedNpcIds: [] as string[],
    claimedBountyGearIds: [] as string[],
    totalDuelWins: 0,
    rivalWins: 0,
    rivalHistory: [] as RivalHistoryEntry[],
    duelHistory: [] as DuelHistoryRecord[],
    rankedPips: 0,
    rankedWins: 0,
    rankedLosses: 0,
    equippedTitle: null as string | null,
    playerAvatarId: 'jace' as string,
    xp: 0,
    claimedQuestIds: [] as string[],
    completedStoryChapterIds: [] as string[],
    soundEnabled: true,
    preferredPlaymatTheme: 'AURORA' as 'DESERT' | 'ICE' | 'FOREST' | 'AURORA' | 'RAVNICA' | 'CITADEL',
    secret6StarUnlocked: false,
    secret6StarCleared: false,
    activeTournament: null as ActiveTournamentState | null,
    tournamentsWon: {
      CUP_COLORS: 0,
      CUP_GUILDS: 0,
      CUP_RIFTS: 0,
    } as Record<CupTierId, number>,
    marketDay: 1,
    blackMarketOffers: generateBlackMarketOffers(1),
    deckBuilderMode: 'CAREER' as DeckBuilderMode,
  };
}

export interface BuyCardResult {
  ok: boolean;
  scan?: ScanInstance;
  error?: string;
}

export interface SellScanResult {
  ok: boolean;
  goldEarned?: number;
  error?: string;
}

export interface SalvageResult {
  ok: boolean;
  shardsEarned?: number;
  error?: string;
}

export interface BoosterResult {
  ok: boolean;
  scans?: ScanInstance[];
  error?: string;
}

export interface DuelVictoryResult {
  goldAwarded: number;
  newBountyGearId?: string;
  firstTimeClear: boolean;
  newlyUnlockedRegionIds: string[];
}

export type BoosterPackType = 'CLASSIC' | 'GUILD' | 'RIFT';

/**
 * CAREER: deck building is restricted to the collection (basic lands + booster pulls).
 * FULL: every card in the catalog is freely available for deck building.
 */
export type DeckBuilderMode = 'CAREER' | 'FULL';

export const BOOSTER_COSTS: Record<BoosterPackType, number> = {
  CLASSIC: 40,
  GUILD: 50,
  RIFT: 60,
};

export function getShardSalvageValue(quality: ScanQuality): number {
  if (quality === 'PRISMATIC') return 15;
  if (quality === 'ENHANCED') return 8;
  return 4;
}

export function getScanUpgradeCost(quality: ScanQuality): number | null {
  if (quality === 'STANDARD') return 15;
  if (quality === 'ENHANCED') return 35;
  return null;
}

export function getShardCraftCost(card: CardDef): number {
  switch (card.tierCap) {
    case 'RELIC':
      return 120;
    case 'MYTHIC':
      return 45;
    case 'RARE':
      return 24;
    case 'UNCOMMON':
      return 12;
    default:
      return 6;
  }
}

export interface GameState {
  schemaVersion: number;
  gold: number;
  scanShards: number;
  boosterTokens: number;
  scans: ScanInstance[];
  favoriteCardIds: string[];
  decks: DeckArchetype[];
  activeDeckId: string;
  activeLocationId: string;
  activeGearId: string;
  activeMugicFocus: 'PUMP' | 'HEAL' | 'PING';
  currentRegionId: string;
  unlockedRegionIds: string[];
  ownedGearIds: string[];
  defeatedNpcIds: string[];
  claimedBountyGearIds: string[];
  totalDuelWins: number;
  rivalWins: number;
  rivalHistory: RivalHistoryEntry[];
  duelHistory: DuelHistoryRecord[];
  rankedPips: number;
  rankedWins: number;
  rankedLosses: number;
  equippedTitle: string | null;
  playerAvatarId: string;
  xp: number;
  claimedQuestIds: string[];
  completedStoryChapterIds: string[];
  soundEnabled: boolean;
  preferredPlaymatTheme: 'DESERT' | 'ICE' | 'FOREST' | 'AURORA' | 'RAVNICA' | 'CITADEL';
  secret6StarUnlocked: boolean;
  secret6StarCleared: boolean;
  activeTournament: ActiveTournamentState | null;
  tournamentsWon: Record<CupTierId, number>;
  marketDay: number;
  blackMarketOffers: BlackMarketOffer[];
  deckBuilderMode: DeckBuilderMode;

  addGold: (amount: number) => void;
  addXp: (amount: number) => void;
  toggleSound: () => void;
  setPreferredPlaymatTheme: (theme: 'DESERT' | 'ICE' | 'FOREST' | 'AURORA' | 'RAVNICA' | 'CITADEL') => void;
  recordStoryVictory: (chapterId: string) => {
    ok: boolean;
    firstTime: boolean;
    goldAwarded: number;
    shardsAwarded: number;
    xpAwarded: number;
    rewardScan?: ScanInstance;
  };
  setActiveDeckCommander: (cardId: string) => void;
  claimQuest: (questId: string) => {
    ok: boolean;
    gold?: number;
    shards?: number;
    xp?: number;
    error?: string;
  };
  upgradeScanQuality: (scanId: string) => {
    ok: boolean;
    newQuality?: ScanQuality;
    error?: string;
  };
  salvageAllUnlockedDuplicates: () => {
    count: number;
    shardsEarned: number;
  };
  startTournament: (cupId: CupTierId) => { ok: boolean; error?: string };
  advanceTournamentRound: () => {
    ok: boolean;
    cupCompleted?: boolean;
  };
  claimTournamentReward: () => {
    ok: boolean;
    gold?: number;
    shards?: number;
    xp?: number;
    prizeScan?: ScanInstance;
    error?: string;
  };
  abandonTournament: () => void;
  unlockSecret6Star: () => void;
  markSecret6StarCleared: () => { prizeScan?: ScanInstance };
  exportSaveJson: () => string;
  importSaveJson: (raw: string) => { ok: boolean; error?: string; warning?: string };
  toggleFavoriteCard: (cardKey: string) => void;
  spendGold: (amount: number) => boolean;
  addScanShards: (amount: number) => void;
  addBoosterTokens: (amount: number) => void;
  consumeBoosterToken: () => boolean;
  addScan: (scan: ScanInstance) => void;
  addScans: (scans: ScanInstance[]) => void;
  setDeckBuilderMode: (mode: DeckBuilderMode) => void;
  buyCard: (cardId: string, biome?: string) => BuyCardResult;
  buyBlackMarketOffer: (offerId: string) => BuyCardResult;
  refreshMarket: (costGold?: number) => boolean;
  openBoosterPack: (packType: BoosterPackType) => BoosterResult;
  sellScan: (scanId: string) => SellScanResult;
  salvageScanForShards: (scanId: string) => SalvageResult;
  craftCardWithShards: (cardId: string, biome?: string) => BuyCardResult;
  buyGear: (gearId: string) => { ok: boolean; error?: string };
  grantGear: (gearId: string) => void;
  selectActiveDeck: (deckId: string) => void;
  saveDeck: (deck: DeckArchetype) => void;
  deleteDeck: (deckId: string) => void;
  cloneArchetypeToDeck: (
    archetypeId: string,
    autoReplaceMissing?: boolean
  ) => { ok: boolean; deck?: DeckArchetype; replacedCount?: number; error?: string };
  updateActiveLoadout: (loadout: {
    locationId?: string;
    gearId?: string;
    mugicFocus?: 'PUMP' | 'HEAL' | 'PING';
  }) => void;
  setCurrentRegion: (regionId: string) => void;
  unlockRegion: (regionId: string) => void;
  toggleScanLock: (scanId: string) => void;
  recordDuelVictory: (
    npcId: string,
    rewardGold: number,
    bountyGearId?: string,
    isRival?: boolean
  ) => DuelVictoryResult;
  recordDuelDefeat: (npcId: string, isRival?: boolean) => void;
  addDuelHistory: (record: DuelHistoryRecord) => void;
  clearDuelHistory: () => void;
  recordRankedResult: (won: boolean) => void;
  setEquippedTitle: (title: string | null) => void;
  setPlayerAvatarId: (avatarId: string) => void;
  resetSave: () => void;
  resetHardZero: () => void;
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

const VALID_REGION_IDS = new Set(ALL_REGIONS.map((r) => r.id));

/**
 * Validates and migrates any persisted or imported save payload while keeping
 * full compatibility with `scanforge-perim-save-v2`. Never keeps raw Scryfall dumps.
 */
export function migrateSave(raw: unknown): {
  state: ReturnType<typeof getInitialDataState>;
  removedInvalidRefs: number;
} {
  const defaults = getInitialDataState();
  if (!raw || typeof raw !== 'object') {
    return { state: defaults, removedInvalidRefs: 0 };
  }

  const input = raw as Partial<GameState>;
  let removedInvalidRefs = 0;

  // v4 collection reset: the starting collection is now BASIC LANDS ONLY, and every
  // other playable card must be pulled from boosters. Older saves are reset on this axis
  // while keeping their gold/tokens/story progression intact.
  const storedSchemaVersion =
    typeof (input as { schemaVersion?: unknown }).schemaVersion === 'number'
      ? (input as { schemaVersion: number }).schemaVersion
      : 0;
  const resetCollectionToBasics = storedSchemaVersion < 4;

  const validScans = Array.isArray(input.scans)
    ? input.scans.filter((s) => {
        const ok =
          s &&
          typeof s.scanId === 'string' &&
          typeof s.cardId === 'string' &&
          CARDS_BY_ID.has(s.cardId);
        if (!ok) removedInvalidRefs += 1;
        return ok;
      })
    : defaults.scans;

  const validDecks = Array.isArray(input.decks)
    ? input.decks
        .filter((d) => d && typeof d.id === 'string' && Array.isArray(d.entries))
        .map((d) => {
          const cleanEntries = d.entries.filter((entry) => {
            const ok =
              entry &&
              typeof entry.cardId === 'string' &&
              CARDS_BY_ID.has(entry.cardId) &&
              typeof entry.qty === 'number' &&
              entry.qty > 0;
            if (!ok) removedInvalidRefs += 1;
            return ok;
          });
          return {
            ...d,
            entries: cleanEntries,
          };
        })
    : defaults.decks;

  const safeDecks = validDecks.length > 0 ? validDecks : defaults.decks;

  const validOwnedGears = Array.isArray(input.ownedGearIds)
    ? input.ownedGearIds.filter((id) => {
        const ok = typeof id === 'string' && GEARS_BY_ID.has(id);
        if (!ok) removedInvalidRefs += 1;
        return ok;
      })
    : defaults.ownedGearIds;

  const validUnlockedRegions = Array.isArray(input.unlockedRegionIds)
    ? input.unlockedRegionIds.filter((id) => {
        const ok = typeof id === 'string' && VALID_REGION_IDS.has(id);
        if (!ok) removedInvalidRefs += 1;
        return ok;
      })
    : defaults.unlockedRegionIds;

  const safeCurrentRegion =
    typeof input.currentRegionId === 'string' &&
    VALID_REGION_IDS.has(input.currentRegionId)
      ? input.currentRegionId
      : defaults.currentRegionId;

  const safeActiveGear =
    typeof input.activeGearId === 'string' && GEARS_BY_ID.has(input.activeGearId)
      ? input.activeGearId
      : defaults.activeGearId;

  const safeActiveDeckId =
    typeof input.activeDeckId === 'string' &&
    safeDecks.some((d) => d.id === input.activeDeckId)
      ? input.activeDeckId
      : safeDecks[0].id;

  const safeFavorites = Array.isArray(input.favoriteCardIds)
    ? Array.from(
        new Set(
          input.favoriteCardIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0
          )
        )
      ).slice(0, 500)
    : [];

  return {
    removedInvalidRefs,
    state: {
      ...defaults,
      gold:
        typeof input.gold === 'number' && Number.isFinite(input.gold)
          ? Math.max(0, Math.round(input.gold))
          : defaults.gold,
      scanShards:
        typeof input.scanShards === 'number' && Number.isFinite(input.scanShards)
          ? Math.max(0, Math.round(input.scanShards))
          : defaults.scanShards,
      boosterTokens:
        typeof input.boosterTokens === 'number' && Number.isFinite(input.boosterTokens)
          ? Math.max(0, Math.round(input.boosterTokens))
          : defaults.boosterTokens,
      scans: resetCollectionToBasics ? defaults.scans : validScans,
      favoriteCardIds: resetCollectionToBasics ? [] : safeFavorites,
      decks: resetCollectionToBasics ? defaults.decks : safeDecks,
      activeDeckId: resetCollectionToBasics ? defaults.activeDeckId : safeActiveDeckId,
      activeLocationId:
        typeof input.activeLocationId === 'string'
          ? input.activeLocationId
          : defaults.activeLocationId,
      activeGearId: safeActiveGear,
      activeMugicFocus:
        input.activeMugicFocus === 'PUMP' ||
        input.activeMugicFocus === 'HEAL' ||
        input.activeMugicFocus === 'PING'
          ? input.activeMugicFocus
          : defaults.activeMugicFocus,
      currentRegionId: safeCurrentRegion,
      unlockedRegionIds:
        validUnlockedRegions.length > 0
          ? validUnlockedRegions
          : defaults.unlockedRegionIds,
      ownedGearIds:
        validOwnedGears.length > 0 ? validOwnedGears : defaults.ownedGearIds,
      defeatedNpcIds: Array.isArray(input.defeatedNpcIds)
        ? input.defeatedNpcIds.filter((x): x is string => typeof x === 'string')
        : defaults.defeatedNpcIds,
      claimedBountyGearIds: Array.isArray(input.claimedBountyGearIds)
        ? input.claimedBountyGearIds.filter((x): x is string => typeof x === 'string')
        : defaults.claimedBountyGearIds,
      totalDuelWins:
        typeof input.totalDuelWins === 'number' && Number.isFinite(input.totalDuelWins)
          ? Math.max(0, Math.round(input.totalDuelWins))
          : defaults.totalDuelWins,
      rivalWins:
        typeof input.rivalWins === 'number' && Number.isFinite(input.rivalWins)
          ? Math.max(0, Math.round(input.rivalWins))
          : defaults.rivalWins,
      rivalHistory: Array.isArray(input.rivalHistory)
        ? input.rivalHistory.slice(0, 12)
        : defaults.rivalHistory,
      duelHistory: Array.isArray(input.duelHistory)
        ? input.duelHistory.slice(0, 20)
        : defaults.duelHistory,
      rankedPips:
        typeof input.rankedPips === 'number' && Number.isFinite(input.rankedPips)
          ? Math.max(0, Math.floor(input.rankedPips))
          : 0,
      rankedWins:
        typeof input.rankedWins === 'number' && Number.isFinite(input.rankedWins)
          ? Math.max(0, Math.floor(input.rankedWins))
          : 0,
      rankedLosses:
        typeof input.rankedLosses === 'number' && Number.isFinite(input.rankedLosses)
          ? Math.max(0, Math.floor(input.rankedLosses))
          : 0,
      equippedTitle:
        typeof input.equippedTitle === 'string' && input.equippedTitle.length > 0
          ? input.equippedTitle
          : null,
      playerAvatarId:
        typeof input.playerAvatarId === 'string' &&
        input.playerAvatarId.length > 0
          ? input.playerAvatarId
          : 'jace',
      xp:
        typeof input.xp === 'number' && Number.isFinite(input.xp)
          ? Math.max(0, Math.round(input.xp))
          : defaults.xp,
      claimedQuestIds: Array.isArray(input.claimedQuestIds)
        ? input.claimedQuestIds.filter((x): x is string => typeof x === 'string')
        : defaults.claimedQuestIds,
      completedStoryChapterIds: Array.isArray(input.completedStoryChapterIds)
        ? input.completedStoryChapterIds.filter(
            (x): x is string => typeof x === 'string'
          )
        : defaults.completedStoryChapterIds,
      soundEnabled:
        typeof input.soundEnabled === 'boolean'
          ? input.soundEnabled
          : defaults.soundEnabled,
      preferredPlaymatTheme:
        input.preferredPlaymatTheme ?? defaults.preferredPlaymatTheme,
      secret6StarUnlocked: Boolean(input.secret6StarUnlocked),
      secret6StarCleared: Boolean(input.secret6StarCleared),
      activeTournament: input.activeTournament ?? defaults.activeTournament,
      tournamentsWon: {
        ...defaults.tournamentsWon,
        ...(input.tournamentsWon ?? {}),
      },
      marketDay:
        typeof input.marketDay === 'number' && Number.isFinite(input.marketDay)
          ? Math.max(1, Math.round(input.marketDay))
          : defaults.marketDay,
      blackMarketOffers: Array.isArray(input.blackMarketOffers)
        ? input.blackMarketOffers
        : defaults.blackMarketOffers,
      deckBuilderMode:
        input.deckBuilderMode === 'FULL' ? 'FULL' : defaults.deckBuilderMode,
      schemaVersion: SAVE_SCHEMA_VERSION,
    },
  };
}

const safeLocalStorage = createJSONStorage(() =>
  typeof window !== 'undefined' ? window.localStorage : noopStorage
);

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...getInitialDataState(),

      addGold: (amount) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({ gold: state.gold + Math.round(amount) }));
      },

      addXp: (amount) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({ xp: state.xp + Math.round(amount) }));
      },

      toggleSound: () => {
        set((state) => {
          const next = !state.soundEnabled;
          setSfxEnabled(next);
          return { soundEnabled: next };
        });
      },

      setPreferredPlaymatTheme: (theme) => {
        set({ preferredPlaymatTheme: theme });
      },

      setActiveDeckCommander: (cardId) => {
        set((state) => ({
          decks: state.decks.map((d) =>
            d.id === state.activeDeckId ? { ...d, commanderCardId: cardId } : d
          ),
        }));
      },

      claimQuest: (questId) => {
        const quest = QUESTS_BY_ID.get(questId);
        if (!quest) return { ok: false, error: 'Missão não encontrada.' };
        const state = get();
        if (state.claimedQuestIds.includes(questId)) {
          return { ok: false, error: 'Recompensa já resgatada.' };
        }
        const metrics: QuestMetrics = {
          totalScans: state.scans.length,
          prismaticScans: state.scans.filter((s) => s.quality === 'PRISMATIC').length,
          totalDuelWins: state.totalDuelWins,
          rivalWins: state.rivalWins,
          unlockedRegionsCount: state.unlockedRegionIds.length,
          decksCount: state.decks.length,
          ownedGearCount: state.ownedGearIds.length,
        };
        if (quest.getProgress(metrics) < quest.target) {
          return { ok: false, error: 'Missão ainda não concluída.' };
        }

        set((prev) => ({
          gold: prev.gold + quest.rewardGold,
          scanShards: prev.scanShards + quest.rewardShards,
          xp: prev.xp + quest.rewardXp,
          claimedQuestIds: [...prev.claimedQuestIds, questId],
        }));

        return {
          ok: true,
          gold: quest.rewardGold,
          shards: quest.rewardShards,
          xp: quest.rewardXp,
        };
      },

      upgradeScanQuality: (scanId) => {
        const state = get();
        const target = state.scans.find((s) => s.scanId === scanId);
        if (!target) return { ok: false, error: 'Scan não encontrado.' };
        const cost = getScanUpgradeCost(target.quality);
        if (cost === null) {
          return { ok: false, error: 'Este Scan já está no nível máximo (PRISMATIC).' };
        }
        if (state.scanShards < cost) {
          return {
            ok: false,
            error: `Scan Shards insuficientes (${cost} Shards necessários).`,
          };
        }

        const nextQuality: ScanQuality =
          target.quality === 'STANDARD' ? 'ENHANCED' : 'PRISMATIC';
        const nextSuffix = nextQuality === 'PRISMATIC' ? 'PRM' : 'ENH';
        const updatedCode = target.scanCode.replace(/-(STD|ENH|PRM)$/, `-${nextSuffix}`);
        const upgradedBonus = target.biomeBonus
          ? {
              ...target.biomeBonus,
              magnitude: target.biomeBonus.magnitude + 1,
            }
          : {
              biome: 'NEUTRAL',
              label:
                nextQuality === 'PRISMATIC'
                  ? 'Ressonância Prismática (+2 afinidade dimensional)'
                  : 'Ressonância Calibrada (+1 afinidade de arena)',
              effectId: 'BIOME_FORGE_RESONANCE',
              magnitude: nextQuality === 'PRISMATIC' ? 2 : 1,
            };

        set((prev) => ({
          scanShards: prev.scanShards - cost,
          xp: prev.xp + (nextQuality === 'PRISMATIC' ? 35 : 15),
          scans: prev.scans.map((s) =>
            s.scanId === scanId
              ? {
                  ...s,
                  quality: nextQuality,
                  scanCode: updatedCode,
                  biomeBonus: upgradedBonus,
                }
              : s
          ),
        }));

        return { ok: true, newQuality: nextQuality };
      },

      salvageAllUnlockedDuplicates: () => {
        const state = get();
        const seenCardIds = new Set<string>();
        const kept: ScanInstance[] = [];
        let count = 0;
        let shardsEarned = 0;

        // Sort so locked & higher-quality scans are kept first
        const qualityRank: Record<ScanQuality, number> = {
          PRISMATIC: 3,
          ENHANCED: 2,
          STANDARD: 1,
        };
        const ordered = [...state.scans].sort(
          (a, b) =>
            Number(b.lockedInDeck) - Number(a.lockedInDeck) ||
            qualityRank[b.quality] - qualityRank[a.quality]
        );

        for (const scan of ordered) {
          if (scan.lockedInDeck || !seenCardIds.has(scan.cardId)) {
            seenCardIds.add(scan.cardId);
            kept.push(scan);
          } else {
            count += 1;
            shardsEarned += getShardSalvageValue(scan.quality);
          }
        }

        if (count > 0) {
          set((prev) => ({
            scans: kept,
            scanShards: prev.scanShards + shardsEarned,
          }));
        }

        return { count, shardsEarned };
      },

      startTournament: (cupId) => {
        const cup = CUPS_BY_ID.get(cupId);
        if (!cup) return { ok: false, error: 'Copa não encontrada.' };
        if (get().totalDuelWins < cup.minWinsRequired) {
          return {
            ok: false,
            error: `Requer ao menos ${cup.minWinsRequired} vitória(s) em duelos.`,
          };
        }
        set({
          activeTournament: {
            cupId,
            currentRound: 0,
            completed: false,
            rewardClaimed: false,
          },
        });
        return { ok: true };
      },

      advanceTournamentRound: () => {
        const active = get().activeTournament;
        if (!active || active.completed) return { ok: false };
        const cup = CUPS_BY_ID.get(active.cupId);
        if (!cup) return { ok: false };

        if (active.currentRound + 1 >= cup.rounds.length) {
          set({
            activeTournament: {
              ...active,
              completed: true,
            },
          });
          return { ok: true, cupCompleted: true };
        }

        set({
          activeTournament: {
            ...active,
            currentRound: active.currentRound + 1,
          },
        });
        return { ok: true, cupCompleted: false };
      },

      claimTournamentReward: () => {
        const state = get();
        const active = state.activeTournament;
        if (!active || !active.completed || active.rewardClaimed) {
          return { ok: false, error: 'Nenhuma recompensa de Copa pendente.' };
        }
        const cup = CUPS_BY_ID.get(active.cupId);
        if (!cup) return { ok: false, error: 'Copa inválida.' };

        const prizePool = ALL_CARDS.filter(
          (c) =>
            isOfficialMtgCard(c.id) &&
            (cup.guaranteedRelicOrMythic
              ? c.tierCap === 'RELIC' || c.tierCap === 'MYTHIC'
              : c.tierCap === 'RARE' || c.tierCap === 'MYTHIC')
        );
        const picked =
          prizePool[Math.floor(Math.random() * prizePool.length)] ?? ALL_CARDS[0];
        const prizeScan = rollScan(picked, 'SKY_CITADEL');
        prizeScan.quality = 'PRISMATIC';
        prizeScan.scanCode = prizeScan.scanCode.replace(/-(STD|ENH|PRM)$/, '-PRM');

        set((prev) => ({
          gold: prev.gold + cup.rewardGold,
          scanShards: prev.scanShards + cup.rewardShards,
          xp: prev.xp + cup.rewardXp,
          scans: [prizeScan, ...prev.scans],
          tournamentsWon: {
            ...prev.tournamentsWon,
            [cup.id]: (prev.tournamentsWon[cup.id] ?? 0) + 1,
          },
          activeTournament: {
            ...active,
            rewardClaimed: true,
          },
        }));

        return {
          ok: true,
          gold: cup.rewardGold,
          shards: cup.rewardShards,
          xp: cup.rewardXp,
          prizeScan,
        };
      },

      abandonTournament: () => {
        set({ activeTournament: null });
      },

      unlockSecret6Star: () => {
        set({ secret6StarUnlocked: true });
      },

      markSecret6StarCleared: () => {
        const relics = ALL_CARDS.filter(
          (c) => isOfficialMtgCard(c.id) && c.tierCap === 'RELIC'
        );
        const picked =
          relics[Math.floor(Math.random() * relics.length)] ?? ALL_CARDS[0];
        const prizeScan = rollScan(picked, 'SKY_CITADEL');
        prizeScan.quality = 'PRISMATIC';
        prizeScan.scanCode = prizeScan.scanCode.replace(/-(STD|ENH|PRM)$/, '-PRM');

        set((prev) => ({
          secret6StarUnlocked: true,
          secret6StarCleared: true,
          gold: prev.gold + 500,
          scanShards: prev.scanShards + 150,
          xp: prev.xp + 400,
          scans: [prizeScan, ...prev.scans],
        }));

        return { prizeScan };
      },

      exportSaveJson: () => {
        const s = get();
        const snapshot = {
          version: SAVE_SCHEMA_VERSION,
          schemaVersion: SAVE_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          gold: s.gold,
          scanShards: s.scanShards,
          scans: s.scans,
          favoriteCardIds: s.favoriteCardIds,
          decks: s.decks,
          activeDeckId: s.activeDeckId,
          activeLocationId: s.activeLocationId,
          activeGearId: s.activeGearId,
          activeMugicFocus: s.activeMugicFocus,
          currentRegionId: s.currentRegionId,
          unlockedRegionIds: s.unlockedRegionIds,
          ownedGearIds: s.ownedGearIds,
          defeatedNpcIds: s.defeatedNpcIds,
          claimedBountyGearIds: s.claimedBountyGearIds,
          totalDuelWins: s.totalDuelWins,
          rivalWins: s.rivalWins,
          rivalHistory: s.rivalHistory,
          xp: s.xp,
          claimedQuestIds: s.claimedQuestIds,
          soundEnabled: s.soundEnabled,
          activeTournament: s.activeTournament,
          tournamentsWon: s.tournamentsWon,
          marketDay: s.marketDay,
          blackMarketOffers: s.blackMarketOffers,
          deckBuilderMode: s.deckBuilderMode,
        };
        return JSON.stringify(snapshot, null, 2);
      },

      importSaveJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<GameState>;
          if (
            typeof parsed.gold !== 'number' ||
            !Array.isArray(parsed.scans) ||
            !Array.isArray(parsed.decks) ||
            parsed.decks.length === 0
          ) {
            return {
              ok: false,
              error: 'Arquivo JSON de save inválido ou incompleto.',
            };
          }
          const { state: migrated, removedInvalidRefs } = migrateSave(parsed);
          set(migrated);
          return {
            ok: true,
            warning:
              removedInvalidRefs > 0
                ? `${removedInvalidRefs} referência(s) inválida(s) foram removidas com segurança.`
                : undefined,
          };
        } catch {
          return { ok: false, error: 'Não foi possível ler o JSON informado.' };
        }
      },

      toggleFavoriteCard: (cardKey) => {
        if (!cardKey) return;
        set((state) => ({
          favoriteCardIds: state.favoriteCardIds.includes(cardKey)
            ? state.favoriteCardIds.filter((id) => id !== cardKey)
            : [cardKey, ...state.favoriteCardIds].slice(0, 500),
        }));
      },

      spendGold: (amount) => {
        if (!Number.isFinite(amount) || amount <= 0) return false;
        const cost = Math.round(amount);
        if (get().gold < cost) return false;
        set((state) => ({ gold: state.gold - cost }));
        return true;
      },

      addScanShards: (amount) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({ scanShards: state.scanShards + Math.round(amount) }));
      },

      addBoosterTokens: (amount) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({
          boosterTokens: state.boosterTokens + Math.round(amount),
        }));
      },

      consumeBoosterToken: () => {
        if (get().boosterTokens <= 0) return false;
        set((state) => ({ boosterTokens: state.boosterTokens - 1 }));
        return true;
      },

      addScan: (scan) => {
        set((state) => ({
          scans: [scan, ...state.scans],
          xp: state.xp + (scan.quality === 'PRISMATIC' ? 25 : 10),
        }));
      },

      addScans: (newScans) => {
        if (newScans.length === 0) return;
        const xpGain = newScans.reduce(
          (sum, scan) => sum + (scan.quality === 'PRISMATIC' ? 25 : 10),
          0
        );
        set((state) => ({
          scans: [...newScans, ...state.scans],
          xp: state.xp + xpGain,
        }));
      },

      setDeckBuilderMode: (mode) => {
        set({ deckBuilderMode: mode === 'FULL' ? 'FULL' : 'CAREER' });
      },

      buyCard: (cardId, biome = 'NEUTRAL') => {
        const card = CARDS_BY_ID.get(cardId);
        if (!card) {
          return { ok: false, error: `Carta "${cardId}" não encontrada.` };
        }

        const effectiveGoldPrice =
          card.goldPrice > 0 ? card.goldPrice : convertBrlToGold(card.realBrlRef);

        if (get().gold < effectiveGoldPrice) {
          return {
            ok: false,
            error: `Gold insuficiente. Necessário: ${effectiveGoldPrice} Gold.`,
          };
        }

        const newScan = rollScan(card, biome);
        set((state) => ({
          gold: state.gold - effectiveGoldPrice,
          scans: [newScan, ...state.scans],
        }));

        return { ok: true, scan: newScan };
      },

      buyBlackMarketOffer: (offerId) => {
        const offer = get().blackMarketOffers.find((o) => o.offerId === offerId);
        if (!offer) return { ok: false, error: 'Oferta não encontrada.' };
        if (offer.stock <= 0) return { ok: false, error: 'Estoque esgotado.' };
        if (get().gold < offer.totalGold) {
          return {
            ok: false,
            error: `Gold insuficiente (${offer.totalGold} G com taxa de 5%).`,
          };
        }

        const card = CARDS_BY_ID.get(offer.cardId);
        if (!card) return { ok: false, error: 'Carta inválida.' };

        const newScan = rollScan(card, offer.biome);
        set((state) => ({
          gold: state.gold - offer.totalGold,
          scans: [newScan, ...state.scans],
          blackMarketOffers: state.blackMarketOffers.map((o) =>
            o.offerId === offerId ? { ...o, stock: Math.max(0, o.stock - 1) } : o
          ),
        }));

        return { ok: true, scan: newScan };
      },

      refreshMarket: (costGold = 10) => {
        if (costGold > 0 && get().gold < costGold) return false;
        const nextDay = get().marketDay + 1;
        set((state) => ({
          gold: state.gold - Math.max(0, costGold),
          marketDay: nextDay,
          blackMarketOffers: generateBlackMarketOffers(nextDay),
        }));
        return true;
      },

      openBoosterPack: (packType) => {
        const cost = BOOSTER_COSTS[packType];
        if (get().gold < cost) {
          return { ok: false, error: `Gold insuficiente (${cost} Gold).` };
        }

        const isPlayableBoosterCard = (c: CardDef) => {
          if (!isOfficialMtgCard(c.id)) return false;
          if (c.type === 'LAND') return false;
          if (c.id.startsWith('token-') || c.regionTag === 'TOKEN') return false;
          const lowName = c.name.toLowerCase();
          if (lowName.startsWith('ficha ') || lowName.includes(' token') || lowName.includes('emblema')) return false;
          return true;
        };

        const pool = ALL_CARDS.filter((c) => {
          if (!isPlayableBoosterCard(c)) return false;
          if (packType === 'GUILD') {
            return Boolean(c.regionTag?.startsWith('reg-guild-')) || c.colors.length >= 2;
          }
          if (packType === 'RIFT') {
            return Boolean(c.regionTag?.startsWith('reg-rift-')) || c.tierCap === 'RELIC';
          }
          return true;
        });

        const safePool =
          pool.length >= 5
            ? pool
            : ALL_CARDS.filter(isPlayableBoosterCard);
        const rarePool = safePool.filter(
          (c) => c.tierCap === 'RARE' || c.tierCap === 'MYTHIC' || c.tierCap === 'RELIC'
        );
        const biomes: BiomeType[] = ['FOREST', 'SWAMP', 'SKY_CITADEL', 'MAGMA_PEAKS'];
        const rolled: ScanInstance[] = [];

        for (let i = 0; i < 5; i += 1) {
          const source = i === 4 && rarePool.length > 0 ? rarePool : safePool;
          const picked = source[Math.floor(Math.random() * source.length)];
          const biome = biomes[Math.floor(Math.random() * biomes.length)];
          const scan = rollScan(picked, biome);
          // Guarantee the 5th slot is at least ENHANCED
          if (i === 4 && scan.quality === 'STANDARD') {
            scan.quality = 'ENHANCED';
            scan.scanCode = scan.scanCode.replace(/-STD$/, '-ENH');
          }
          rolled.push(scan);
        }

        set((state) => ({
          gold: state.gold - cost,
          scans: [...rolled, ...state.scans],
          xp: state.xp + 20,
        }));

        return { ok: true, scans: rolled };
      },

      sellScan: (scanId) => {
        const target = get().scans.find((item) => item.scanId === scanId);
        if (!target) {
          return { ok: false, error: 'Scan não encontrado na coleção.' };
        }

        if (target.lockedInDeck) {
          return {
            ok: false,
            error: 'Este Scan está bloqueado no deck ativo. Desbloqueie antes de vender.',
          };
        }

        const card = CARDS_BY_ID.get(target.cardId);
        const baseGoldPrice = card
          ? card.goldPrice > 0
            ? card.goldPrice
            : convertBrlToGold(card.realBrlRef)
          : 1;
        const goldEarned = getSellPrice(baseGoldPrice);

        set((state) => ({
          gold: state.gold + goldEarned,
          scans: state.scans.filter((item) => item.scanId !== scanId),
        }));

        return { ok: true, goldEarned };
      },

      salvageScanForShards: (scanId) => {
        const target = get().scans.find((item) => item.scanId === scanId);
        if (!target) return { ok: false, error: 'Scan não encontrado.' };
        if (target.lockedInDeck) {
          return {
            ok: false,
            error: 'Scan bloqueado no deck. Desbloqueie antes de fragmentar.',
          };
        }

        const shardsEarned = getShardSalvageValue(target.quality);
        set((state) => ({
          scanShards: state.scanShards + shardsEarned,
          scans: state.scans.filter((s) => s.scanId !== scanId),
        }));
        return { ok: true, shardsEarned };
      },

      craftCardWithShards: (cardId, biome = 'NEUTRAL') => {
        const card = CARDS_BY_ID.get(cardId);
        if (!card) return { ok: false, error: 'Carta não encontrada.' };
        const shardCost = getShardCraftCost(card);
        if (get().scanShards < shardCost) {
          return {
            ok: false,
            error: `Scan Shards insuficientes (${shardCost} Shards).`,
          };
        }

        const scan = rollScan(card, biome);
        set((state) => ({
          scanShards: state.scanShards - shardCost,
          scans: [scan, ...state.scans],
        }));
        return { ok: true, scan };
      },

      buyGear: (gearId) => {
        const gear = GEARS_BY_ID.get(gearId);
        if (!gear) return { ok: false, error: 'BattleGear não encontrado.' };
        if (get().ownedGearIds.includes(gearId)) {
          return { ok: false, error: 'Você já possui este BattleGear.' };
        }
        if (get().gold < gear.goldPrice) {
          return { ok: false, error: `Gold insuficiente (${gear.goldPrice} G).` };
        }

        set((state) => ({
          gold: state.gold - gear.goldPrice,
          ownedGearIds: [...state.ownedGearIds, gearId],
        }));
        return { ok: true };
      },

      grantGear: (gearId) => {
        if (!GEARS_BY_ID.has(gearId)) return;
        set((state) => ({
          ownedGearIds: state.ownedGearIds.includes(gearId)
            ? state.ownedGearIds
            : [...state.ownedGearIds, gearId],
        }));
      },

      selectActiveDeck: (deckId) => {
        const found = get().decks.find((deck) => deck.id === deckId);
        if (!found) return;
        set((state) => ({
          activeDeckId: deckId,
          activeLocationId: found.locationId ?? state.activeLocationId,
          activeGearId: found.gearId ?? state.activeGearId,
          activeMugicFocus: found.mugicFocus ?? state.activeMugicFocus,
        }));
      },

      saveDeck: (deck) => {
        set((state) => {
          const exists = state.decks.some((d) => d.id === deck.id);
          const decks = exists
            ? state.decks.map((d) => (d.id === deck.id ? deck : d))
            : [deck, ...state.decks];
          return {
            decks,
            activeDeckId: deck.id,
          };
        });
      },

      deleteDeck: (deckId) => {
        const current = get();
        if (current.decks.length <= 1) return;
        const remaining = current.decks.filter((d) => d.id !== deckId);
        set({
          decks: remaining,
          activeDeckId:
            current.activeDeckId === deckId
              ? remaining[0].id
              : current.activeDeckId,
        });
      },

      cloneArchetypeToDeck: (archetypeId, autoReplaceMissing = false) => {
        const arch = ARCHETYPES_BY_ID.get(archetypeId);
        if (!arch) {
          return { ok: false, error: 'Arquétipo não encontrado.' };
        }

        const ownedCounts = new Map<string, number>();
        for (const s of get().scans) {
          ownedCounts.set(s.cardId, (ownedCounts.get(s.cardId) ?? 0) + 1);
        }
        // Basic lands are freely available in deckbuilder
        for (const basic of ['plains', 'island', 'swamp', 'mountain', 'forest']) {
          ownedCounts.set(basic, Math.max(24, ownedCounts.get(basic) ?? 0));
        }

        let entries: DeckEntry[] = arch.entries
          .filter((e) => {
            const card = CARDS_BY_ID.get(e.cardId);
            return !card || isCardGloballySupported(card);
          })
          .map((e) => ({ ...e }));
        let replacedCount = 0;

        if (autoReplaceMissing) {
          const finalMap = new Map<string, number>();
          const usedCounts = new Map<string, number>();

          for (const entry of arch.entries) {
            const cardDef = CARDS_BY_ID.get(entry.cardId);
            const supported = !cardDef || isCardGloballySupported(cardDef);
            const owned = supported ? (ownedCounts.get(entry.cardId) ?? 0) : 0;
            const keepQty = Math.min(entry.qty, owned);
            const missingQty = entry.qty - keepQty;

            if (keepQty > 0) {
              finalMap.set(
                entry.cardId,
                (finalMap.get(entry.cardId) ?? 0) + keepQty
              );
              usedCounts.set(
                entry.cardId,
                (usedCounts.get(entry.cardId) ?? 0) + keepQty
              );
            }

            for (let m = 0; m < missingQty; m += 1) {
              const subRaw = findAutoReplacementCard(
                entry.cardId,
                ownedCounts,
                usedCounts
              );
              const sub =
                subRaw && isCardGloballySupported(subRaw) ? subRaw : undefined;
              const chosenId = sub?.id ?? entry.cardId;
              if (sub) replacedCount += 1;
              finalMap.set(chosenId, (finalMap.get(chosenId) ?? 0) + 1);
              usedCounts.set(chosenId, (usedCounts.get(chosenId) ?? 0) + 1);
            }
          }

          entries = Array.from(finalMap.entries()).map(([cardId, qty]) => ({
            cardId,
            qty,
          }));
        }

        const clonedDeck: DeckArchetype = {
          ...arch,
          id: `deck_clone_${arch.id}_${Date.now().toString(36)}`,
          name: `${arch.name}${autoReplaceMissing ? ' [Auto-Sub]' : ' [Clone]'}`,
          npcId: 'player',
          entries,
        };

        set((state) => ({
          decks: [clonedDeck, ...state.decks],
          activeDeckId: clonedDeck.id,
          activeLocationId: clonedDeck.locationId ?? state.activeLocationId,
          activeGearId:
            clonedDeck.gearId && state.ownedGearIds.includes(clonedDeck.gearId)
              ? clonedDeck.gearId
              : state.activeGearId,
          activeMugicFocus: clonedDeck.mugicFocus ?? state.activeMugicFocus,
        }));

        return { ok: true, deck: clonedDeck, replacedCount };
      },

      updateActiveLoadout: ({ locationId, gearId, mugicFocus }) => {
        set((state) => {
          const nextLocationId = locationId ?? state.activeLocationId;
          const nextGearId = gearId ?? state.activeGearId;
          const nextMugic = mugicFocus ?? state.activeMugicFocus;
          return {
            activeLocationId: nextLocationId,
            activeGearId: nextGearId,
            activeMugicFocus: nextMugic,
            decks: state.decks.map((d) =>
              d.id === state.activeDeckId
                ? {
                    ...d,
                    locationId: nextLocationId,
                    gearId: nextGearId,
                    mugicFocus: nextMugic,
                  }
                : d
            ),
          };
        });
      },

      setCurrentRegion: (regionId) => {
        if (!ALL_REGIONS.some((r) => r.id === regionId)) return;
        set({ currentRegionId: regionId });
      },

      unlockRegion: (regionId) => {
        if (!ALL_REGIONS.some((r) => r.id === regionId)) return;
        set((state) => ({
          unlockedRegionIds: state.unlockedRegionIds.includes(regionId)
            ? state.unlockedRegionIds
            : [...state.unlockedRegionIds, regionId],
        }));
      },

      toggleScanLock: (scanId) => {
        set((state) => ({
          scans: state.scans.map((scan) =>
            scan.scanId === scanId
              ? { ...scan, lockedInDeck: !scan.lockedInDeck }
              : scan
          ),
        }));
      },

      recordDuelVictory: (npcId, rewardGold, bountyGearId, isRival = false) => {
        const current = get();
        const goldAwarded = Math.max(0, Math.round(rewardGold));
        const firstTimeClear = !current.defeatedNpcIds.includes(npcId);
        const alreadyClaimedGear = bountyGearId
          ? current.claimedBountyGearIds.includes(bountyGearId)
          : true;
        const newBountyGearId =
          bountyGearId && !alreadyClaimedGear ? bountyGearId : undefined;

        const nextTotalWins = current.totalDuelWins + 1;
        const nextRivalWins = isRival ? current.rivalWins + 1 : current.rivalWins;

        // Auto-unlock regions whose victory requirement is now met
        const newlyUnlockedRegionIds: string[] = [];
        const nextUnlocked = [...current.unlockedRegionIds];
        for (const region of ALL_REGIONS) {
          if (
            !nextUnlocked.includes(region.id) &&
            nextTotalWins >= region.unlockWinsRequired
          ) {
            nextUnlocked.push(region.id);
            newlyUnlockedRegionIds.push(region.id);
          }
        }

        set((state) => ({
          gold: state.gold + goldAwarded,
          xp: state.xp + (isRival ? 90 : 65),
          totalDuelWins: nextTotalWins,
          rivalWins: nextRivalWins,
          unlockedRegionIds: nextUnlocked,
          defeatedNpcIds: firstTimeClear
            ? [...state.defeatedNpcIds, npcId]
            : state.defeatedNpcIds,
          claimedBountyGearIds: newBountyGearId
            ? [...state.claimedBountyGearIds, newBountyGearId]
            : state.claimedBountyGearIds,
          ownedGearIds:
            newBountyGearId && !state.ownedGearIds.includes(newBountyGearId)
              ? [...state.ownedGearIds, newBountyGearId]
              : state.ownedGearIds,
          rivalHistory: isRival
            ? [
                {
                  matchNum: state.rivalHistory.length + 1,
                  won: true,
                  rivalLevel: Math.min(7, Math.floor(state.totalDuelWins / 2) + 1),
                  regionId: state.currentRegionId,
                },
                ...state.rivalHistory,
              ].slice(0, 12)
            : state.rivalHistory,
        }));

        return {
          goldAwarded,
          newBountyGearId,
          firstTimeClear,
          newlyUnlockedRegionIds,
        };
      },

      recordDuelDefeat: (_npcId, isRival = false) => {
        if (!isRival) return;
        set((state) => ({
          rivalHistory: [
            {
              matchNum: state.rivalHistory.length + 1,
              won: false,
              rivalLevel: Math.min(7, Math.floor(state.totalDuelWins / 2) + 1),
              regionId: state.currentRegionId,
            },
            ...state.rivalHistory,
          ].slice(0, 12),
        }));
      },

      addDuelHistory: (record) => {
        set((state) => {
          if (state.duelHistory.some((h) => h.id === record.id)) {
            return state;
          }
          return {
            duelHistory: [record, ...state.duelHistory].slice(0, 20),
          };
        });
      },

      clearDuelHistory: () => {
        set({ duelHistory: [] });
      },

      recordRankedResult: (won) => {
        set((state) => ({
          rankedPips: applyRankedOutcome(state.rankedPips, won),
          rankedWins: won ? state.rankedWins + 1 : state.rankedWins,
          rankedLosses: won ? state.rankedLosses : state.rankedLosses + 1,
        }));
      },

      setEquippedTitle: (title) => {
        set({ equippedTitle: title });
      },

      setPlayerAvatarId: (avatarId) => {
        set({ playerAvatarId: avatarId });
      },

      recordStoryVictory: (chapterId) => {
        const chapter = STORY_CHAPTERS_BY_ID.get(chapterId);
        if (!chapter) {
          return {
            ok: false,
            firstTime: false,
            goldAwarded: 0,
            shardsAwarded: 0,
            xpAwarded: 0,
          };
        }
        const current = get();
        const firstTime = !current.completedStoryChapterIds.includes(chapterId);
        const goldAwarded = firstTime
          ? chapter.rewardGold
          : Math.round(chapter.rewardGold * 0.45);
        const shardsAwarded = firstTime
          ? chapter.rewardShards
          : Math.round(chapter.rewardShards * 0.4);
        const xpAwarded = firstTime
          ? chapter.rewardXp
          : Math.round(chapter.rewardXp * 0.5);

        let rewardScan: ScanInstance | undefined;
        if (firstTime) {
          const rewardCard = CARDS_BY_ID.get(chapter.rewardCardId);
          if (rewardCard) {
            const rolled = rollScan(rewardCard, 'RAVNICA');
            rewardScan = chapter.rewardPrismatic
              ? { ...rolled, quality: 'PRISMATIC' }
              : {
                  ...rolled,
                  quality:
                    rolled.quality === 'STANDARD' ? 'ENHANCED' : rolled.quality,
                };
          }
        }

        const nextCompletedIds = firstTime
          ? [...current.completedStoryChapterIds, chapterId]
          : current.completedStoryChapterIds;

        // Check if this first-time clear completes the ENTIRE expansion -> grant Expansion Mastery Bonus!
        let masteryGold = 0;
        let masteryShards = 0;
        if (firstTime) {
          const parentExp = STORY_EXPANSIONS.find(
            (e) => e.id === chapter.expansionId
          );
          if (
            parentExp?.expansionMasteryReward &&
            parentExp.chapters.length > 0 &&
            parentExp.chapters.every((ch) => nextCompletedIds.includes(ch.id))
          ) {
            masteryGold = parentExp.expansionMasteryReward.rewardGold;
            masteryShards = parentExp.expansionMasteryReward.rewardShards;
          }
        }

        const totalGoldAwarded = goldAwarded + masteryGold;
        const totalShardsAwarded = shardsAwarded + masteryShards;

        const nextTotalWins = current.totalDuelWins + 1;
        set((state) => ({
          gold: state.gold + totalGoldAwarded,
          scanShards: state.scanShards + totalShardsAwarded,
          xp: state.xp + xpAwarded,
          totalDuelWins: nextTotalWins,
          completedStoryChapterIds: nextCompletedIds,
          scans: rewardScan ? [rewardScan, ...state.scans] : state.scans,
          secret6StarUnlocked:
            chapter.difficulty >= 5 ? true : state.secret6StarUnlocked,
          secret6StarCleared:
            chapter.difficulty === 6 ? true : state.secret6StarCleared,
        }));

        return {
          ok: true,
          firstTime,
          goldAwarded: totalGoldAwarded,
          shardsAwarded: totalShardsAwarded,
          xpAwarded,
          rewardScan,
        };
      },

      resetSave: () => {
        set(getInitialDataState());
      },

      resetHardZero: () => {
        if (typeof window !== 'undefined') {
          const progressKeys = [
            'scanforge-mmo-perim-v1',
            'scanforge-tibia-shrines-v1',
            'scanforge-rpg-format-v1',
            'scanforge-tower-v1',
            'scanforge-draft-v1',
            'scanforge-shop-pity-v1',
          ];
          for (const k of progressKeys) {
            try {
              window.localStorage.removeItem(k);
            } catch {}
          }
        }
        set({
          ...getInitialDataState(),
          gold: 0,
          scanShards: 0,
          xp: 0,
          duelHistory: [],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: safeLocalStorage,
      version: SAVE_SCHEMA_VERSION,
      migrate: (persistedState) => migrateSave(persistedState).state,
    }
  )
);

export { ALL_GEARS };
