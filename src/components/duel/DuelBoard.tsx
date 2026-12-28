'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Copy,
  Crosshair,
  Crown,
  FastForward,
  History,
  Lock,
  Menu,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_CARDS,
  ALL_GEARS,
  ALL_LOCATIONS,
  ALL_REGION_NPCS,
  ARCHETYPES_BY_ID,
  CARDS_BY_ID,
  REGIONS_BY_ID,
  SEED_NPCS,
  TOP200_ARCHETYPES,
  findRegionNpcById,
  toDuelNpcDef,
} from '@/engine/catalog';
import {
  DEFAULT_AUTOMATION_PREFS,
  arenaActivateCardAbilitySmart,
  arenaCanAffordActivatedAbility,
  arenaCanAffordWithAutoTap,
  arenaCanCrewVehicle,
  arenaCastCommanderSmart,
  arenaExecuteSingleAiStep,
  arenaFastForwardAiTurns,
  arenaGetNextClassLevel,
  arenaLevelUpClassSmart,
  arenaCastFromGraveyardSmart,
  arenaPushSpellToStackSmart,
  arenaResolveTopOfStack,
  arenaSmartAutoStep,
  isIncomingAttackLethal,
  playerHasInstantResponse,
  playerHasLegalBlocker,
  playerNeedsCombatResponse,
  previewCombatMatchups,
  type AiTurnStage,
  type AnimationSpeed,
  type AttackerMatchupPreview,
  type AutomationPrefs,
  type LlmTurnGuidance,
} from '@/engine/arenaAutomation';
import { recordAiMatchOutcome } from '@/engine/aiMemory';
import {
  computeRelicTotals,
  getTowerEncounter,
  loadTowerState,
  recordTowerFloorDefeat,
  recordTowerFloorVictory,
} from '@/engine/roguelikeTower';
import {
  getCurrentDraftRound,
  getPlayerDraftDeckCardIds,
  loadDraftState,
  recordDraftMatchResult,
} from '@/engine/boosterDraft';
import {
  loadCareerSave,
  resolveCareerMatch,
  saveCareerSave,
  type CareerMatchResolveResult,
} from '@/engine/career';
import { buildCareerOpponentDeck } from '@/engine/career';
import type { AiProfile } from '@/engine/types';
import {
  DIFFICULTY_CONFIGS,
  arenaActivateAbility,
  arenaActivateLoyalty,
  arenaActivateToken,
  arenaActivateTowerModifier,
  arenaAssignBlockers,
  arenaAutoTapAll,
  hasFlashSpeedForSeat,
  arenaCanAttack,
  arenaCanBlock,
  arenaCanCastCommander,
  arenaCanTapMana,
  getEquipmentEquipCost,
  canCastSpellAtTarget,
  getFlashbackCost,
  getLoyaltyAbilityTargets,
  loyaltyAbilityHasTarget,
  arenaChooseSmartBlockers,
  arenaChooseStartingOrder,
  arenaCrewVehicle,
  arenaCycleCard,
  arenaDeclareAttackers,
  arenaEquipArtifact,
  arenaFlipCoin,
  arenaGetEffectiveStats,
  arenaPassTurn,
  arenaPlayLand,
  arenaPlayerKeepHand,
  arenaPlayerTakeLondonMulligan,
  arenaResolveCombat,
  arenaResolveHandReveal,
  arenaResolveScry,
  arenaSpendMugic,
  arenaStationPermanent,
  arenaTapMana,
  arenaTransformPermanent,
  arenaUnlockRoom,
  createArenaDuel,
  createStoryArenaDuel,
  getCardsToBottomForMulligan,
  getEnemySeatIds,
  getArenaPermanentCardDef,
  getArenaSpellTargetKind,
  getPlaneswalkerAbilities,
  getProducibleManaColors,
  isCardEligibleForHandReveal,
  isEquipmentCard,
  type ArenaDuelState,
  type ArenaFormat,
  type ArenaPermanent,
  type ArenaSeatState,
  type ArenaTarget,
  type CoinFace,
  type DuelDifficulty,
  type PlaneswalkerAbilityOption,
  type SeatId,
} from '@/engine/arenaDuel';
import {
  parseCardActivatedAbilities,
  type ParsedActivatedAbility,
} from '@/engine/activatedAbilities';
import { getVehicleCrewCost } from '@/engine/permanentTypes';
import { isPlaneswalkerCard } from '@/engine/officialMtgRules';
import {
  hasFlashSpeed,
  isPureCounterspell,
  parseOracleSpellModes,
  type OracleSpellMode,
} from '@/engine/oracleEffects';
import {
  getActivatableTokenSpec,
  getStationThreshold,
  getTransformActivationCost,
  isRoomCard,
  parseEscapeCost,
  parseRoomUnlockCost,
  parseUnearthCost,
} from '@/engine/mtgAdvancedMechanics';
import { extractCardId, type DuelPhase } from '@/engine/duelTypes';
import { getDeckOwnershipIssues } from '@/engine/collection';
import { formatStars } from '@/engine/towerModifiers';
import { getTotalMana } from '@/engine/rules';
import {
  MTG_CARD_BACK_SVG,
  getCharacterPortraitUrl,
  getScryfallArtCropByExactName,
  getScryfallCardImageUrl,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import {
  STORY_CHAPTERS_BY_ID,
  STORY_EXPANSIONS,
} from '@/engine/storyCampaign';
import { CUPS_BY_ID, getCupRound } from '@/engine/tournament';
import {
  MTG_FORMATS,
  MTG_FORMATS_BY_ID,
  filterDeckIdsForFormat,
  validateDeckForFormat,
  type MtgFormatId,
} from '@/engine/formats';
import { getCardBanInfo } from '@/engine/banlist';
import { validateCommanderDeckOfficial } from '@/engine/officialMtgRules';
import { requestLlmBossDecision } from '@/engine/llmBossClient';
import { getRankedStatus } from '@/engine/ranked';
import type { CardDef, ManaColor, NpcDef, ScanInstance } from '@/engine/types';
import { PixelArtBadge } from '@/components/pixel/PixelArtBadge';
import { ArenaInspectOverlay } from '@/components/duel/ArenaInspectOverlay';
import { ArenaPermanentTile } from '@/components/duel/ArenaPermanentTile';
import { AbilityActionMenu } from '@/components/duel/AbilityActionMenu';
import {
  PlaymatBackdrop,
  getPlaymatThemeForSeat,
  type PlaymatTheme,
} from '@/components/duel/PlaymatBackdrop';
import { CombatStageFx } from '@/components/duel/CombatStageFx';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import {
  DuelHistoryModal,
  formatDuelLogForAi,
} from '@/components/duel/DuelHistoryModal';
import { GameButton } from '@/components/ui/GameControls';
import { SideboardModal } from '@/components/duel/SideboardModal';
import {
  buildAiSideboardForDeck,
  computeAiSideboardSwap,
  expandSideboardEntries,
  getRecommendedSeriesForDifficulty,
  getSeriesLabel,
  getWinsNeeded,
  type MatchSeriesFormat,
  type MatchSeriesState,
} from '@/engine/matchSeries';
import { useGameStore } from '@/store/useGameStore';

const MANA_ORDER: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

/** Visual metadata for the turn/phase HUD (tone drives color coding). */
const PHASE_META: Record<
  DuelPhase,
  { label: string; short: string; tone: 'main' | 'combat' | 'other' }
> = {
  UNTAP: { label: 'Desvirar', short: 'DESV', tone: 'other' },
  UPKEEP: { label: 'Manutenção', short: 'MANUT', tone: 'other' },
  DRAW: { label: 'Compra', short: 'COMPRA', tone: 'other' },
  MAIN_1: { label: 'Fase Principal 1', short: 'MAIN 1', tone: 'main' },
  COMBAT_DECLARE_ATTACKERS: {
    label: 'Combate · Declarar Atacantes',
    short: 'ATACAR',
    tone: 'combat',
  },
  COMBAT_DECLARE_BLOCKERS: {
    label: 'Combate · Declarar Bloqueadores',
    short: 'BLOQ',
    tone: 'combat',
  },
  COMBAT_DAMAGE: { label: 'Combate · Dano', short: 'DANO', tone: 'combat' },
  MAIN_2: { label: 'Fase Principal 2', short: 'MAIN 2', tone: 'main' },
  END: { label: 'Fim do Turno', short: 'FIM', tone: 'other' },
};

const PHASE_ORDER: DuelPhase[] = [
  'UNTAP',
  'UPKEEP',
  'DRAW',
  'MAIN_1',
  'COMBAT_DECLARE_ATTACKERS',
  'COMBAT_DECLARE_BLOCKERS',
  'COMBAT_DAMAGE',
  'MAIN_2',
  'END',
];

type PendingTarget =
  | {
      kind: 'SPELL';
      cardInstanceId: string;
      card: CardDef;
      allowFace: boolean;
      allowFriendlyCreature?: boolean;
      chosenModeIndex?: number;
      /** Set when casting from the graveyard with Flashback. */
      graveyardIndex?: number;
    }
  | {
      kind: 'LOYALTY';
      permId: string;
      card: CardDef;
      ability: PlaneswalkerAbilityOption;
      targets: ArenaTarget[];
      allowFace: boolean;
    }
  | {
      kind: 'ACTIVATED_ABILITY';
      permId: string;
      card: CardDef;
      ability: ParsedActivatedAbility;
      allowFace: boolean;
    }
  | { kind: 'MUGIC'; ability: 'PUMP' | 'PING'; allowFace: boolean };

interface HoveredCardInfo {
  card: CardDef;
  stats?: { power: number; toughness: number };
  seatName?: string;
  hasShieldCounter?: boolean;
  counters?: {
    plusOne: number;
    minusOne: number;
    shield: number;
    loyalty: number;
    charge: number;
  };
  isToken?: boolean;
  equippedInfo?: string | null;
}

export function DuelBoard() {
  const searchParams = useSearchParams();
  const qNpcId = searchParams.get('npcId');
  const qRegionId = searchParams.get('regionId');
  const qArchetypeId = searchParams.get('archetypeId');
  const qStars = Number(searchParams.get('stars') || 0);
  const qFormat = searchParams.get('format') as ArenaFormat | null;
  const qMtgFormat = searchParams.get('mtgFormat') as MtgFormatId | null;
  const qStoryChapterId = searchParams.get('storyChapterId');
  const qRanked = searchParams.get('ranked') === '1';
  const isCupMode = searchParams.get('cupMode') === '1';
  const isTowerMode = searchParams.get('towerMode') === '1';
  const isDraftMode = searchParams.get('draftMode') === '1';
  const isCareerMode = searchParams.get('careerMode') === '1';
  const isAutoStart = searchParams.get('autostart') === '1';
  const towerAutoStartedRef = useRef(false);
  const draftAutoStartedRef = useRef(false);
  const paramAutoStartedRef = useRef(false);

  const storyChapter = useMemo(
    () => (qStoryChapterId ? STORY_CHAPTERS_BY_ID.get(qStoryChapterId) ?? null : null),
    [qStoryChapterId]
  );

  const storyExpansion = useMemo(
    () =>
      storyChapter
        ? STORY_EXPANSIONS.find((e) => e.id === storyChapter.expansionId) ??
          null
        : null,
    [storyChapter]
  );

  const scans = useGameStore((state) => state.scans);
  const decks = useGameStore((state) => state.decks);
  const activeDeckId = useGameStore((state) => state.activeDeckId);
  const selectActiveDeck = useGameStore((state) => state.selectActiveDeck);
  const storeLocationId = useGameStore((state) => state.activeLocationId);
  const storeGearId = useGameStore((state) => state.activeGearId);
  const defeatedNpcIds = useGameStore((state) => state.defeatedNpcIds);
  const claimedBountyGearIds = useGameStore((state) => state.claimedBountyGearIds);
  const totalDuelWins = useGameStore((state) => state.totalDuelWins);
  const activeTournament = useGameStore((state) => state.activeTournament);
  const secret6StarUnlocked = useGameStore((state) => state.secret6StarUnlocked);
  const secret6StarCleared = useGameStore((state) => state.secret6StarCleared);
  const preferredPlaymatTheme = useGameStore(
    (state) => state.preferredPlaymatTheme
  );

  const recordDuelVictory = useGameStore((state) => state.recordDuelVictory);
  const recordRankedResult = useGameStore((state) => state.recordRankedResult);
  const rankedPips = useGameStore((state) => state.rankedPips);
  const addBoosterTokens = useGameStore((state) => state.addBoosterTokens);
  const recordDuelDefeat = useGameStore((state) => state.recordDuelDefeat);
  const duelHistory = useGameStore((state) => state.duelHistory);
  const addDuelHistory = useGameStore((state) => state.addDuelHistory);
  const clearDuelHistory = useGameStore((state) => state.clearDuelHistory);
  const recordStoryVictory = useGameStore((state) => state.recordStoryVictory);
  const advanceTournamentRound = useGameStore((state) => state.advanceTournamentRound);
  const unlockSecret6Star = useGameStore((state) => state.unlockSecret6Star);
  const markSecret6StarCleared = useGameStore((state) => state.markSecret6StarCleared);
  const setPreferredPlaymatTheme = useGameStore(
    (state) => state.setPreferredPlaymatTheme
  );

  const activeCupDef =
    isCupMode && activeTournament
      ? CUPS_BY_ID.get(activeTournament.cupId) ?? null
      : null;
  const activeCupRound =
    isCupMode && activeTournament && !activeTournament.completed
      ? getCupRound(activeTournament.cupId, activeTournament.currentRound) ?? null
      : null;

  const allChallengers = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ npc: NpcDef; isRival: boolean; regionName: string }> = [];
    for (const rNpc of ALL_REGION_NPCS) {
      if (seen.has(rNpc.id)) continue;
      seen.add(rNpc.id);
      const reg = REGIONS_BY_ID.get(rNpc.regionId);
      const overrideArch =
        qNpcId === rNpc.id && qArchetypeId ? qArchetypeId : undefined;
      list.push({
        npc: toDuelNpcDef(rNpc, totalDuelWins, overrideArch),
        isRival: Boolean(rNpc.isRival),
        regionName: reg?.name ?? 'Perim',
      });
    }
    for (const sNpc of SEED_NPCS) {
      if (seen.has(sNpc.id)) continue;
      seen.add(sNpc.id);
      list.push({ npc: sNpc, isRival: false, regionName: 'Clássico' });
    }
    return list;
  }, [qArchetypeId, qNpcId, totalDuelWins]);

  const [format, setFormat] = useState<ArenaFormat>(() => {
    if (storyChapter) return storyChapter.format;
    if (qFormat === '1V1' || qFormat === '2V2' || qFormat === 'FFA4') return qFormat;
    return 'FFA4';
  });
  const [isRankedMode, setIsRankedMode] = useState<boolean>(qRanked);
  const rankedStatus = useMemo(() => getRankedStatus(rankedPips), [rankedPips]);
  const [mtgFormat, setMtgFormat] = useState<MtgFormatId>(() => {
    if (qStoryChapterId) return 'STANDARD';
    if (qMtgFormat && MTG_FORMATS_BY_ID.has(qMtgFormat)) return qMtgFormat;
    return 'COMMANDER';
  });
  const [lifeMode, setLifeMode] = useState<'COMMANDER_40' | 'STANDARD'>(() => {
    if (qStoryChapterId) return 'STANDARD';
    if (qMtgFormat && qMtgFormat !== 'COMMANDER' && qMtgFormat !== 'CASUAL') {
      return 'STANDARD';
    }
    return 'COMMANDER_40';
  });
  const [difficulty, setDifficulty] = useState<DuelDifficulty>(() => {
    if (storyChapter) return storyChapter.difficulty;
    if (qStars >= 1 && qStars <= 6) return qStars as DuelDifficulty;
    return 2;
  });
  const [seriesFormat, setSeriesFormat] = useState<MatchSeriesFormat>(() =>
    getRecommendedSeriesForDifficulty(
      storyChapter ? storyChapter.difficulty : qStars >= 1 && qStars <= 6 ? qStars : 2
    )
  );
  const [seriesState, setSeriesState] = useState<MatchSeriesState | null>(null);
  const [careerResult, setCareerResult] =
    useState<CareerMatchResolveResult | null>(null);
  const [showSideboardModal, setShowSideboardModal] = useState(false);
  const [secretTaps, setSecretTaps] = useState(0);
  const [selectedNpcId, setSelectedNpcId] = useState<string>(() => {
    if (qNpcId && allChallengers.some((c) => c.npc.id === qNpcId)) return qNpcId;
    return allChallengers[0]?.npc.id ?? '';
  });
  const [customArchetypeId, setCustomArchetypeId] = useState<string>(
    qArchetypeId ?? ''
  );
  const [selectedLocationId, setSelectedLocationId] = useState<string>(() => {
    if (storyChapter) return storyChapter.locationId;
    if (qRegionId) {
      const reg = REGIONS_BY_ID.get(qRegionId);
      if (reg) return reg.defaultLocationId;
    }
    return storeLocationId || ALL_LOCATIONS[0]?.id || '';
  });
  const [selectedGearId, setSelectedGearId] = useState<string>(
    storeGearId || ALL_GEARS[0]?.id || ''
  );
  const [rulesMode, setRulesMode] = useState<'OFFICIAL_MTG' | 'SCANFORGE_HYBRID'>(
    'OFFICIAL_MTG'
  );
  const [pendingModalSpell, setPendingModalSpell] = useState<{
    graveyardIndex?: number;
    handId: string;
    card: CardDef;
    modes: OracleSpellMode[];
  } | null>(null);
  const [scryDecisions, setScryDecisions] = useState<
    Record<number, 'TOP' | 'BOTTOM' | 'GRAVEYARD'>
  >({});

  const [arena, setArena] = useState<ArenaDuelState | null>(null);
  const [coinFlipping, setCoinFlipping] = useState(false);
  const [targetSeatId, setTargetSeatId] = useState<SeatId>('AI_1');
  const [mobileFocusSeatId, setMobileFocusSeatId] = useState<SeatId>('AI_1');
  const [selectedAttackers, setSelectedAttackers] = useState<string[]>([]);
  /** attacker instanceId -> planeswalker instanceId (missing = attacks the player). */
  const [planeswalkerAttacks, setPlaneswalkerAttacks] = useState<Record<string, string>>({});
  const [selectedBlockerId, setSelectedBlockerId] = useState<string | null>(null);
  const [dragAttack, setDragAttack] = useState<{
    permId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverSeatId: SeatId | null;
  } | null>(null);
  const dragAttackRef = useRef<{
    permId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverSeatId: SeatId | null;
  } | null>(null);
  dragAttackRef.current = dragAttack;
  const suppressClickAfterDragRef = useRef(false);
  const [combatArrows, setCombatArrows] = useState<
    Array<{
      id: string;
      kind: 'ATTACK_PREVIEW' | 'ATTACK_DECLARED' | 'BLOCK';
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
    }>
  >([]);
  const [playerBlockPairs, setPlayerBlockPairs] = useState<
    Array<{ attackerId: string; blockerId: string }>
  >([]);
  const [pendingTarget, setPendingTarget] = useState<PendingTarget | null>(null);
  const pendingSpellTargetKind = useMemo(
    () =>
      pendingTarget?.kind === 'SPELL'
        ? getArenaSpellTargetKind(pendingTarget.card, {
            modeIndex: pendingTarget.chosenModeIndex,
            rulesMode: arena?.rulesMode,
          })
        : null,
    [pendingTarget, arena?.rulesMode]
  );
  const [pendingManaPicker, setPendingManaPicker] = useState<{
    permId: string;
    cardName: string;
    colors: ManaColor[];
    x: number;
    y: number;
  } | null>(null);
  const [abilityMenu, setAbilityMenu] = useState<{
    permId: string;
    card: CardDef;
    x: number;
    y: number;
  } | null>(null);
  const [pendingPlaneswalker, setPendingPlaneswalker] = useState<{
    permId: string;
    card: CardDef;
    loyalty: number;
    abilities: PlaneswalkerAbilityOption[];
  } | null>(null);
  const [pendingEquip, setPendingEquip] = useState<{
    permId: string;
    cardName: string;
  } | null>(null);
  const [expandedGroup, setExpandedGroup] = useState<{
    seatId: SeatId;
    key: string;
  } | null>(null);
  const [hoveredCard, setHoveredCard] = useState<HoveredCardInfo | null>(null);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [bottomSelectedIds, setBottomSelectedIds] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showLastPlays, setShowLastPlays] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [endLogCopied, setEndLogCopied] = useState(false);
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachReport, setCoachReport] = useState<{
    provider: string;
    summary: string;
    strengths: string[];
    mistakes: string[];
    deckTips: string[];
  } | null>(null);
  const loggedHistoryIdRef = useRef<string | null>(null);
  const llmTauntTurnRef = useRef<string>('');
  const llmTurnGuidanceRef = useRef<LlmTurnGuidance | null>(null);
  const [llmBossBanner, setLlmBossBanner] = useState<{
    source: 'LLM' | 'LOCAL_FALLBACK';
    provider?: 'deepseek' | 'gemini' | 'openai' | 'openrouter' | 'local';
    text: string;
  } | null>(null);
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [secretToast, setSecretToast] = useState<string | null>(null);
  const [zoneViewer, setZoneViewer] = useState<{
    seatId: SeatId;
    zone: 'GRAVEYARD' | 'EXILE';
  } | null>(null);

  const [autoPrefs, setAutoPrefs] = useState<AutomationPrefs>({
    ...DEFAULT_AUTOMATION_PREFS,
    autoAbilities: true,
  });
  const [shaking, setShaking] = useState(false);
  const [activeFxHighlight, setActiveFxHighlight] = useState<{
    seatId?: SeatId;
    permId?: string;
  } | null>(null);
  const [aiStage, setAiStage] = useState<AiTurnStage>('LAND');
  const [aiCasts, setAiCasts] = useState(0);
  const [aiPaused, setAiPaused] = useState(false);
  const [aiSpotlight, setAiSpotlight] = useState<{
    cardId?: string;
    label: string;
    actorName: string;
  } | null>(null);
  const [tickerInfo, setTickerInfo] = useState<{
    current: string | null;
    history: string[];
  }>({ current: null, history: [] });
  const [skipNonce, setSkipNonce] = useState(0);
  const [lifeFlash, setLifeFlash] = useState<
    Partial<Record<SeatId, { delta: number; ts: number }>>
  >({});

  const prevLifeRef = useRef<Partial<Record<SeatId, number>>>({});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const defeatLoggedRef = useRef(false);

  // Automatic Life Change detector -> flashes +X (green) or -X (red) on the Life Medallion
  useEffect(() => {
    if (!arena) {
      prevLifeRef.current = {};
      return;
    }
    const updates: Partial<Record<SeatId, { delta: number; ts: number }>> = {};
    let changed = false;
    for (const sid of arena.seatOrder) {
      const cur = arena.seats[sid]?.life;
      const prev = prevLifeRef.current[sid];
      if (typeof cur === 'number') {
        if (typeof prev === 'number' && cur !== prev) {
          updates[sid] = { delta: cur - prev, ts: Date.now() };
          changed = true;
        }
        prevLifeRef.current[sid] = cur;
      }
    }
    if (changed) {
      setLifeFlash((old) => ({ ...old, ...updates }));
      const t = window.setTimeout(() => {
        setLifeFlash((old) => {
          const next = { ...old };
          for (const k of Object.keys(updates) as SeatId[]) {
            if (next[k]?.ts === updates[k]?.ts) delete next[k];
          }
          return next;
        });
      }, 1150);
      return () => window.clearTimeout(t);
    }
  }, [arena]);

  // Automatic LIFO Stack ("A Pilha") resolution (MTG Arena style: pauses if player holds a castable Instant against an enemy spell!)
  useEffect(() => {
    if (!arena || arena.winnerTeam || arena.stack.length === 0) return;
    if (autoPrefs.holdPriority) return;

    const topItem = arena.stack[arena.stack.length - 1];
    // Official MTG priority pause: if an opponent's spell is on A Pilha and player has a castable Instant (e.g. Counterspell / Bolt),
    // hold priority cleanly so the player can respond (unless Auto-Pass Turn is explicitly toggled ON).
    if (
      topItem.controller !== 'PLAYER' &&
      !autoPrefs.autoPassTurn &&
      playerHasInstantResponse(arena)
    ) {
      return;
    }

    const delay =
      autoPrefs.speed === 'TURBO'
        ? 120
        : autoPrefs.speed === '1.5x'
          ? 380
          : autoPrefs.speed === '0.75x'
            ? 920
            : 600;

    const timer = window.setTimeout(() => {
      setArena((cur) => (cur ? arenaResolveTopOfStack(cur) : cur));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    arena,
    autoPrefs.autoPassTurn,
    autoPrefs.holdPriority,
    autoPrefs.speed,
  ]);

  const triggerMicroShake = () => {
    setShaking(true);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setShaking(false);
      shakeTimerRef.current = null;
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0],
    [decks, activeDeckId]
  );

  // Career Collection Check: Ranked uses ONLY cards unlocked via Boosters/Scans (Basic Lands unlimited)
  const ownedCountByCardId = useMemo(() => {
    const map = new Map<string, number>();
    for (const sc of scans) {
      map.set(sc.cardId, (map.get(sc.cardId) ?? 0) + 1);
    }
    return map;
  }, [scans]);

  const rankedDeckCheck = useMemo(() => {
    const BASIC_LANDS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);
    const missing: Array<{ cardId: string; name: string; missingQty: number }> = [];
    const banned: Array<{ cardId: string; name: string; reason: string }> = [];
    if (!activeDeck) return { valid: false, missing, banned };
    for (const entry of activeDeck.entries) {
      const cid = extractCardId(entry.cardId);
      if (BASIC_LANDS.has(cid)) continue;
      const ban = getCardBanInfo(cid);
      const isBanned =
        mtgFormat === 'COMMANDER'
          ? ban.bannedInCommander
          : mtgFormat === 'LEGACY' || mtgFormat === 'PAUPER'
            ? ban.bannedInLegacy
            : ban.bannedInModern;
      if (isBanned && mtgFormat !== 'CASUAL') {
        banned.push({
          cardId: cid,
          name: CARDS_BY_ID.get(cid)?.name ?? cid,
          reason: `Banida em ${mtgFormat}`,
        });
      }
      const owned = ownedCountByCardId.get(cid) ?? 0;
      if (entry.qty > owned) {
        const cName = CARDS_BY_ID.get(cid)?.name ?? cid;
        missing.push({ cardId: cid, name: cName, missingQty: entry.qty - owned });
      }
    }
    return { valid: missing.length === 0 && banned.length === 0, missing, banned };
  }, [activeDeck, ownedCountByCardId, mtgFormat]);

  // Booster-only collection rule for EVERY duel (basic lands unlimited).
  const collectionDeckCheck = useMemo(() => {
    if (!activeDeck) return { valid: false, missing: [] as Array<{ cardId: string; missing: number }> };
    const missing = getDeckOwnershipIssues(activeDeck.entries, ownedCountByCardId);
    return { valid: missing.length === 0, missing };
  }, [activeDeck, ownedCountByCardId]);

  // Evaluate which official formats the player's COMPLETE active deck can legally play!
  const deckFormatEligibility = useMemo(() => {
    const entries = activeDeck?.entries ?? [];
    return MTG_FORMATS.map((f) => {
      if (f.id === 'CASUAL') {
        return { format: f, legal: true, reason: undefined as string | undefined };
      }
      const res = validateDeckForFormat(entries, f.id);
      if (!res.legal) {
        return {
          format: f,
          legal: false,
          reason: res.violations[0]?.reasonPt ?? `Incompatível com ${f.shortLabel}.`,
        };
      }
      if (f.id === 'COMMANDER') {
        const cmdRes = validateCommanderDeckOfficial(
          entries,
          activeDeck?.commanderCardId
        );
        if (!cmdRes.valid) {
          return {
            format: f,
            legal: false,
            reason: cmdRes.violations[0] ?? 'Requer Comandante lendário válido e Singleton.',
          };
        }
      }
      return { format: f, legal: true, reason: undefined as string | undefined };
    });
  }, [activeDeck]);

  const eligibleFormats = useMemo(
    () => deckFormatEligibility.filter((s) => s.legal),
    [deckFormatEligibility]
  );

  // Auto-select a legal format whenever the user switches deck so they never enter an illegal format
  useEffect(() => {
    if (storyChapter || isTowerMode || isDraftMode || isCareerMode || (isAutoStart && qMtgFormat)) return;
    const currentIsLegal = eligibleFormats.some((e) => e.format.id === mtgFormat);
    if (!currentIsLegal && eligibleFormats.length > 0) {
      const priority: MtgFormatId[] = [
        'STANDARD',
        'PAUPER',
        'MODERN',
        'LEGACY',
        'COMMANDER',
        'CASUAL',
      ];
      const best =
        priority.find((pid) => eligibleFormats.some((e) => e.format.id === pid)) ??
        eligibleFormats[0].format.id;
      setMtgFormat(best);
      setLifeMode(
        best === 'COMMANDER' || best === 'CASUAL' ? 'COMMANDER_40' : 'STANDARD'
      );
    }
  }, [activeDeck?.id, eligibleFormats, isCareerMode, mtgFormat, storyChapter, isTowerMode, isDraftMode]);
  const playerAvatarId = useGameStore((s) => s.playerAvatarId);

  const selectedChallenger = useMemo(
    () =>
      allChallengers.find((c) => c.npc.id === selectedNpcId) ?? allChallengers[0],
    [allChallengers, selectedNpcId]
  );

  const primaryOpponent = useMemo(() => {
    if (activeCupRound) return activeCupRound.npc;
    const base = selectedChallenger.npc;
    if (!customArchetypeId) return base;
    const arch = ARCHETYPES_BY_ID.get(customArchetypeId);
    if (!arch) return base;
    return { ...base, deckId: arch.id, aiProfile: arch.aiProfile ?? base.aiProfile };
  }, [activeCupRound, customArchetypeId, selectedChallenger.npc]);

  const activeLocation = useMemo(() => {
    if (storyChapter) {
      return (
        ALL_LOCATIONS.find((l) => l.id === storyChapter.locationId) ??
        ALL_LOCATIONS[0]
      );
    }
    if (activeCupRound) {
      return (
        ALL_LOCATIONS.find((l) => l.id === activeCupRound.locationId) ??
        ALL_LOCATIONS[0]
      );
    }
    return (
      ALL_LOCATIONS.find((l) => l.id === selectedLocationId) ?? ALL_LOCATIONS[0]
    );
  }, [activeCupRound, selectedLocationId, storyChapter]);

  const selectedGear = useMemo(
    () => ALL_GEARS.find((g) => g.id === selectedGearId) ?? ALL_GEARS[0],
    [selectedGearId]
  );

  const scanByCardId = useMemo(() => {
    const map = new Map<string, ScanInstance>();
    for (const s of scans) {
      if (!map.has(s.cardId)) map.set(s.cardId, s);
    }
    return map;
  }, [scans]);

  useEffect(() => {
    if (!arena) return;
    const enemies = getEnemySeatIds(arena, 'PLAYER');
    if (enemies.length > 0 && !enemies.includes(targetSeatId)) {
      setTargetSeatId(enemies[0]);
      setMobileFocusSeatId(enemies[0]);
    }
  }, [arena, targetSeatId]);

  const dragAttackPermId = dragAttack?.permId ?? null;

  useEffect(() => {
    if (!dragAttackPermId || !arena) return;
    const validEnemies = getEnemySeatIds(arena, 'PLAYER').filter(
      (sid) => !arena.seats[sid].eliminated
    );

    const findSeatAtPoint = (x: number, y: number): SeatId | null => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const orbAttr = el.getAttribute('data-life-orb') as SeatId | null;
        if (orbAttr && validEnemies.includes(orbAttr)) return orbAttr;
        const seatAttr = el.getAttribute('data-seat-id') as SeatId | null;
        if (seatAttr && validEnemies.includes(seatAttr)) return seatAttr;
      }
      return null;
    };

    const handleMove = (e: PointerEvent) => {
      const cur = dragAttackRef.current;
      if (!cur) return;
      if (Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY) > 10) {
        e.preventDefault();
      }
      const foundSeat = findSeatAtPoint(e.clientX, e.clientY);
      if (foundSeat) {
        setTargetSeatId(foundSeat);
      }
      setDragAttack((prev) =>
        prev
          ? {
              ...prev,
              currX: e.clientX,
              currY: e.clientY,
              hoverSeatId: foundSeat,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragAttackRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY);
      if (dist > 18) {
        suppressClickAfterDragRef.current = true;
        window.setTimeout(() => {
          suppressClickAfterDragRef.current = false;
        }, 140);
        const dropSeat = findSeatAtPoint(e.clientX, e.clientY);
        if (dropSeat) {
          playSfx('ATTACK');
          setTargetSeatId(dropSeat);
          // If player dragged a ready creature directly from MAIN_1, smoothly enter Combat!
          if (arena.activeSeatId === 'PLAYER' && arena.phase === 'MAIN_1') {
            setArena((prev) =>
              prev && prev.phase === 'MAIN_1'
                ? {
                    ...prev,
                    phase: 'COMBAT_DECLARE_ATTACKERS',
                    log: [
                      ...prev.log,
                      `⚔️ Combate: atacante direcionado para ${prev.seats[dropSeat]?.name}.`,
                    ],
                  }
                : prev
            );
          }
          setSelectedAttackers((prev) =>
            prev.includes(cur.permId) ? prev : [...prev, cur.permId]
          );
        } else {
          // Dropped back on own side -> deselect attacker if it was selected
          setSelectedAttackers((prev) => prev.filter((id) => id !== cur.permId));
        }
      }
      setDragAttack(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [arena, dragAttackPermId]);

  // Persistent Live SVG Combat Arrows (Selected Attackers -> Enemy Orb, Declared Attackers -> Defender Orb, Blockers -> Attacker)
  useEffect(() => {
    if (!arena || arena.winnerTeam) {
      setCombatArrows([]);
      return;
    }

    const computeArrows = () => {
      const next: Array<{
        id: string;
        kind: 'ATTACK_PREVIEW' | 'ATTACK_DECLARED' | 'BLOCK';
        fromX: number;
        fromY: number;
        toX: number;
        toY: number;
      }> = [];

      const centerOf = (selector: string): { x: number; y: number } | null => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      };

      // 1. Player's selected attackers preview arrows during COMBAT_DECLARE_ATTACKERS
      if (
        arena.activeSeatId === 'PLAYER' &&
        arena.phase === 'COMBAT_DECLARE_ATTACKERS' &&
        selectedAttackers.length > 0
      ) {
        const targetCenter =
          centerOf(`[data-life-orb="${targetSeatId}"]`) ??
          centerOf(`[data-seat-id="${targetSeatId}"]`);
        if (targetCenter) {
          for (const aid of selectedAttackers) {
            const from = centerOf(`[data-perm-id="${aid}"]`);
            if (!from) continue;
            next.push({
              id: `atk-preview-${aid}`,
              kind: 'ATTACK_PREVIEW',
              fromX: from.x,
              fromY: from.y,
              toX: targetCenter.x,
              toY: targetCenter.y,
            });
          }
        }
      }

      // 2. Declared attackers arrows during COMBAT_DECLARE_BLOCKERS / COMBAT_DAMAGE
      if (
        (arena.phase === 'COMBAT_DECLARE_BLOCKERS' ||
          arena.phase === 'COMBAT_DAMAGE') &&
        arena.combat.attackers.length > 0 &&
        arena.combat.defenderSeatId
      ) {
        const defCenter =
          centerOf(`[data-life-orb="${arena.combat.defenderSeatId}"]`) ??
          centerOf(`[data-seat-id="${arena.combat.defenderSeatId}"]`);
        if (defCenter) {
          for (const aid of arena.combat.attackers) {
            const from = centerOf(`[data-perm-id="${aid}"]`);
            if (!from) continue;
            next.push({
              id: `atk-decl-${aid}`,
              kind: 'ATTACK_DECLARED',
              fromX: from.x,
              fromY: from.y,
              toX: defCenter.x,
              toY: defCenter.y,
            });
          }
        }
      }

      // 3. Blocker arrows (player's pending block pairs OR committed combat blockers)
      const blockPairs =
        arena.phase === 'COMBAT_DECLARE_BLOCKERS' &&
        arena.combat.defenderSeatId === 'PLAYER'
          ? playerBlockPairs
          : arena.phase === 'COMBAT_DAMAGE'
            ? arena.combat.blockers
            : [];

      for (const pair of blockPairs) {
        const from = centerOf(`[data-perm-id="${pair.blockerId}"]`);
        const to = centerOf(`[data-perm-id="${pair.attackerId}"]`);
        if (!from || !to) continue;
        next.push({
          id: `blk-${pair.blockerId}-${pair.attackerId}`,
          kind: 'BLOCK',
          fromX: from.x,
          fromY: from.y,
          toX: to.x,
          toY: to.y,
        });
      }

      setCombatArrows(next);
    };

    const rafId = window.requestAnimationFrame(computeArrows);
    window.addEventListener('resize', computeArrows);
    window.addEventListener('scroll', computeArrows, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', computeArrows);
      window.removeEventListener('scroll', computeArrows, true);
    };
  }, [arena, selectedAttackers, playerBlockPairs, targetSeatId]);

  useEffect(() => {
    if (!arena || arena.winnerTeam) return;
    if (arena.activeSeatId === 'PLAYER') {
      llmTurnGuidanceRef.current = null;
      return;
    }
    const turnKey = `${arena.turn}_${arena.activeSeatId}`;
    if (llmTauntTurnRef.current === turnKey) return;
    llmTauntTurnRef.current = turnKey;

    const mode: 'DUEL' | 'RANKED' | 'STORY' = storyChapter
      ? 'STORY'
      : isRankedMode
        ? 'RANKED'
        : 'DUEL';

    void requestLlmBossDecision(arena, arena.activeSeatId, {
      mode,
      storyTitle: storyChapter?.title,
      storyLore: storyChapter
        ? `${storyChapter.locationName}: ${storyChapter.synopsis} ${storyChapter.loreSummary ?? ''}`
        : undefined,
    }).then((res) => {
      if (!res) return;
      llmTurnGuidanceRef.current = {
        actionHint: res.actionHint,
        preferredCardName: res.preferredCardName,
        attackPlan: res.attackPlan,
      };
      setLlmBossBanner({
        source: res.source,
        provider: res.provider,
        text: res.commentary,
      });
    });
  }, [arena, storyChapter, isRankedMode]);

  const resolveCareerOutcome = (won: boolean, turns: number) => {
    const careerSave = loadCareerSave();
    if (!careerSave?.pendingMatch) return;
    const resolved = resolveCareerMatch(careerSave, { won, turns });
    saveCareerSave(resolved.save);
    setCareerResult(resolved);
  };

  useEffect(() => {
    if (!arena?.winnerTeam) return;
    setShowModal(true);
    setShowLastPlays(false);
    setEndLogCopied(false);
    setCoachReport(null);
    setPendingTarget(null);
    setSelectedAttackers([]);

    const historyKey = `${arena.primaryOpponent.id}_${arena.turn}_${arena.log.length}_${arena.winnerTeam}`;
    const isFirstTimeLogging = loggedHistoryIdRef.current !== historyKey;
    if (isFirstTimeLogging) {
      loggedHistoryIdRef.current = historyKey;
      addDuelHistory({
        id: `duel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        finishedAt: new Date().toISOString(),
        won: arena.winnerTeam === 'A',
        format: arena.format,
        difficulty: arena.difficulty,
        turns: arena.turn,
        opponentName: arena.primaryOpponent.name,
        playerDeckName: activeDeck?.name ?? 'Vanguarda de Perim',
        playerFinalLife: arena.seats.PLAYER.life,
        damageDealt: arena.highlights.damageDealtByPlayer,
        damageTaken: arena.highlights.damageTakenByPlayer,
        triggersFired: arena.highlights.triggersFired,
        eliminations: arena.highlights.eliminations,
        logLines: [...arena.log],
      });

      // Feed match outcome into persistent AI learning memory for future duels/story
      const playerCardsSeen = [
        ...arena.seats.PLAYER.battlefield.map(
          (p) => getArenaPermanentCardDef(p)?.name ?? ''
        ),
        ...arena.seats.PLAYER.graveyard.map(
          (cid) => CARDS_BY_ID.get(extractCardId(cid))?.name ?? ''
        ),
      ].filter(Boolean);
      recordAiMatchOutcome({
        playerWon: arena.winnerTeam === 'A',
        turns: arena.turn,
        difficulty: arena.difficulty,
        opponentName: arena.primaryOpponent.name,
        playerLifeRemaining: arena.seats.PLAYER.life,
        playerCardsSeen,
        mode: storyChapter ? 'STORY' : isRankedMode ? 'RANKED' : 'DUEL',
      });
    }

    if (arena.winnerTeam === 'A') {
      playSfx('VICTORY');
      const bonusTokens =
        arena.format === 'FFA4' || arena.difficulty >= 5 ? 2 : 1;
      if (isFirstTimeLogging) {
        if (isCareerMode) {
          resolveCareerOutcome(true, arena.turn);
        } else {
          addBoosterTokens(bonusTokens);
          if (isTowerMode) {
            recordTowerFloorVictory(arena.seats.PLAYER.life);
          } else if (isDraftMode) {
            recordDraftMatchResult(true);
          } else if (isRankedMode && !storyChapter) {
            recordRankedResult(true);
          }
        }
      }
    } else if (!defeatLoggedRef.current) {
      playSfx('DEFEAT');
      defeatLoggedRef.current = true;
      if (isCareerMode) {
        if (isFirstTimeLogging) resolveCareerOutcome(false, arena.turn);
      } else {
        const rNpc = findRegionNpcById(arena.primaryOpponent.id);
        recordDuelDefeat(arena.primaryOpponent.id, Boolean(rNpc?.isRival));
        if (isTowerMode && isFirstTimeLogging) {
          recordTowerFloorDefeat();
        } else if (isDraftMode && isFirstTimeLogging) {
          recordDraftMatchResult(false);
        } else if (isRankedMode && !storyChapter && isFirstTimeLogging) {
          recordRankedResult(false);
        }
      }
    }
  }, [
    activeDeck?.name,
    addBoosterTokens,
    addDuelHistory,
    arena,
    isCareerMode,
    isDraftMode,
    isRankedMode,
    isTowerMode,
    recordDuelDefeat,
    recordRankedResult,
    storyChapter,
  ]);

  const buildPlayerDeckIds = () => {
    const deckCardIds: string[] = [];
    if (activeDeck) {
      for (const e of activeDeck.entries) {
        for (let i = 0; i < e.qty; i += 1) deckCardIds.push(e.cardId);
      }
    } else {
      deckCardIds.push(...ALL_CARDS.slice(0, 12).map((c) => c.id));
    }
    return deckCardIds;
  };

  const startArenaMatch = () => {
    const towerState = isTowerMode ? loadTowerState() : null;
    const activeTowerRun =
      towerState?.run && towerState.run.active && towerState.run.phase === 'READY'
        ? towerState.run
        : null;
    const towerEnc = activeTowerRun
      ? getTowerEncounter(activeTowerRun.floor)
      : null;

    const draftState = isDraftMode ? loadDraftState().draft : null;
    const activeDraftMatch =
      draftState && draftState.phase === 'TOURNAMENT'
        ? getCurrentDraftRound(draftState)
        : null;

    const careerSave = isCareerMode ? loadCareerSave() : null;
    const careerPending = careerSave?.pendingMatch ?? null;
    const activeCareer = Boolean(careerPending);

    const rawDeckCardIds =
      activeCareer && careerPending
        ? careerPending.deckCardIds
        : activeTowerRun
          ? activeTowerRun.deckEntries.flatMap((e) =>
              Array.from({ length: e.qty }, () => e.cardId)
            )
          : activeDraftMatch && draftState
            ? getPlayerDraftDeckCardIds(draftState)
            : buildPlayerDeckIds();

    // Enforce Booster-Only Collection Rule for every duel (basic lands unlimited)
    let checkedDeckIds = rawDeckCardIds;
    if (
      !storyChapter &&
      !activeTowerRun &&
      !activeDraftMatch &&
      !activeCareer &&
      !collectionDeckCheck.valid
    ) {
      const BASIC_LANDS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);
      const used = new Map<string, number>();
      const unlockedOnly: string[] = [];
      for (const cid of rawDeckCardIds) {
        const base = extractCardId(cid);
        if (BASIC_LANDS.has(base)) {
          unlockedOnly.push(cid);
          continue;
        }
        const curUsed = used.get(base) ?? 0;
        const owned = ownedCountByCardId.get(base) ?? 0;
        if (curUsed < owned) {
          used.set(base, curUsed + 1);
          unlockedOnly.push(cid);
        }
      }
      checkedDeckIds =
        unlockedOnly.length >= 15
          ? unlockedOnly
          : decks
              .find((d) => d.id === 'deck-starter-perim')
              ?.entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId)) ??
            rawDeckCardIds;
    }

    const deckCardIds =
      activeCareer && careerPending
        ? careerPending.deckCardIds
        : storyChapter || activeTowerRun || activeDraftMatch
          ? checkedDeckIds
          : filterDeckIdsForFormat(checkedDeckIds, mtgFormat);

    const resolvedMtgFormat: MtgFormatId =
      activeCareer && careerPending
        ? careerPending.mtgFormat
        : isAutoStart && qMtgFormat && MTG_FORMATS_BY_ID.has(qMtgFormat)
          ? qMtgFormat
          : mtgFormat;

    const effectiveOpponent = towerEnc
      ? {
          ...primaryOpponent,
          id: `tower-floor-${towerEnc.floor}`,
          name: towerEnc.enemyName,
          title: towerEnc.enemyTitle,
          aiProfile: towerEnc.enemyProfile,
          rewardGold: towerEnc.rewardCoinsBase,
        }
      : activeDraftMatch
        ? {
            ...primaryOpponent,
            id: activeDraftMatch.bot.id,
            name: activeDraftMatch.bot.name,
            title: `${activeDraftMatch.round.stageLabel} · Draft 40c`,
            aiProfile: activeDraftMatch.bot.aiProfile,
            deckCardIds: activeDraftMatch.bot.builtDeckCardIds,
            rewardGold: 100,
          }
        : activeCareer && careerPending?.opponent
          ? (() => {
              const ref = careerPending.opponent;
              const profile =
                ref.style === 'Controle' || ref.style === 'Mill'
                  ? 'CONTROL'
                  : ref.style === 'Ramp'
                    ? 'RAMP'
                    : ref.style === 'Combo'
                      ? 'COMBO'
                      : 'AGGRO';
              return {
                ...primaryOpponent,
                id: ref.id,
                name: ref.name,
                title: ref.title,
                aiProfile: profile as AiProfile,
                deckCardIds: buildCareerOpponentDeck(
                  { id: ref.id, name: ref.name, title: ref.title, style: ref.style, difficulty: ref.difficulty, seed: ref.seed },
                  careerPending.mtgFormat,
                ),
                rewardGold: careerPending.rewardGold,
              };
            })()
        : primaryOpponent;

    const fresh = storyChapter
      ? createStoryArenaDuel({
          chapter: storyChapter,
          playerDeckCardIds: deckCardIds,
          playerCommanderId: activeDeck?.commanderCardId,
          playerGearId: selectedGear?.id,
          startingLifeMode: 'STANDARD',
          requireCoinFlip: true,
        })
      : createArenaDuel({
          format:
            activeCareer && careerPending
              ? careerPending.arenaFormat
              : activeTowerRun || activeDraftMatch || activeCupRound || isRankedMode
                ? '1V1'
                : format,
          difficulty: activeCareer && careerPending
            ? careerPending.difficulty
            : towerEnc
              ? towerEnc.difficulty
              : activeDraftMatch
                ? activeDraftMatch.round.difficulty
                : isRankedMode
                  ? rankedStatus.aiDifficultyStars
                  : difficulty,
          startingLifeMode:
            activeCareer && careerPending
              ? resolvedMtgFormat === 'COMMANDER' ||
                resolvedMtgFormat === 'CASUAL'
                ? 'COMMANDER_40'
                : 'STANDARD'
              : activeTowerRun || activeDraftMatch || isRankedMode
                ? 'STANDARD'
                : resolvedMtgFormat === 'COMMANDER' ||
                    resolvedMtgFormat === 'CASUAL'
                  ? lifeMode
                  : 'STANDARD',
          playerCommanderId:
            activeCareer && careerSave
              ? careerSave.deck.commanderCardId
              : resolvedMtgFormat === 'COMMANDER'
                ? activeDeck?.commanderCardId
                : undefined,
          playerDeckCardIds: deckCardIds,
          primaryOpponent: effectiveOpponent,
          activeLocation:
            (rulesMode === 'OFFICIAL_MTG' && !activeTowerRun) || activeCareer
              ? null
              : activeLocation,
          playerGearId:
            (rulesMode === 'OFFICIAL_MTG' && !activeTowerRun) || activeCareer
              ? undefined
              : selectedGear?.id,
          mode: activeCupRound ? 'CUP' : 'FREE',
          rulesMode: activeCareer
            ? 'OFFICIAL_MTG'
            : activeTowerRun
              ? 'SCANFORGE_HYBRID'
              : rulesMode,
          mtgFormat:
            activeCareer && careerPending
              ? careerPending.mtgFormat
              : activeTowerRun || activeDraftMatch
                ? 'CASUAL'
                : resolvedMtgFormat,
          enableTowerModifiers: Boolean(activeTowerRun),
          requireCoinFlip: true,
        });

    if (activeTowerRun && towerEnc) {
      const relicTotals = computeRelicTotals(activeTowerRun.relicIds);
      const bossBonus =
        towerEnc.kind !== 'NORMAL' ? relicTotals.bossExtraHp : 0;
      const pHp = Math.max(1, activeTowerRun.hp + bossBonus);
      const aiHp = 20 + towerEnc.enemyLifeBonus;
      fresh.seats.PLAYER.life = pHp;
      fresh.seats.PLAYER.maxLife = pHp;
      if (fresh.seats.AI_1) {
        fresh.seats.AI_1.life = aiHp;
        fresh.seats.AI_1.maxLife = aiHp;
      }
      fresh.startingHpBySeat = {
        ...fresh.startingHpBySeat,
        PLAYER: pHp,
        AI_1: aiHp,
      };
    }

    defeatLoggedRef.current = false;
    setBottomSelectedIds([]);
    setSelectedAttackers([]);
    setSelectedBlockerId(null);
    setPlayerBlockPairs([]);

    // Initialize Match Series (MD1 / MD3 / MD5) & optional 15-card Sideboard
    const activeSeriesFormat: MatchSeriesFormat =
      activeTowerRun || activeCupRound || isRankedMode || activeCareer
        ? 'BO1'
        : seriesFormat;
    const playerSb =
      activeCareer && careerPending
        ? careerPending.sideboardIds
        : expandSideboardEntries(activeDeck?.sideboard);
    setCareerResult(null);
    const aiMain = fresh.seats.AI_1
      ? [
          ...fresh.seats.AI_1.deck.map((id) => extractCardId(id)),
          ...fresh.seats.AI_1.hand.map((id) => extractCardId(id)),
        ]
      : [];
    const aiSb = buildAiSideboardForDeck(aiMain);
    setSeriesState({
      format: activeSeriesFormat,
      winsNeeded: getWinsNeeded(activeSeriesFormat),
      currentGame: 1,
      playerWins: 0,
      opponentWins: 0,
      playerMainIds: deckCardIds,
      playerSideboardIds: playerSb,
      opponentMainIds: aiMain,
      opponentSideboardIds: aiSb,
      aiSideboardNote: null,
    });
    setShowSideboardModal(false);
    setPendingTarget(null);
    setShowModal(false);
    setShowConfigDrawer(false);
    setClaimMsg(null);
    setTargetSeatId('AI_1');
    setMobileFocusSeatId('AI_1');
    setArena(fresh);
    playSfx('PORTAL');
  };

  useEffect(() => {
    if (!isTowerMode || arena || towerAutoStartedRef.current) return;
    const tRun = loadTowerState().run;
    if (tRun && tRun.active && tRun.phase === 'READY') {
      towerAutoStartedRef.current = true;
      startArenaMatch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTowerMode, arena]);

  useEffect(() => {
    if (!isDraftMode || arena || draftAutoStartedRef.current) return;
    const dState = loadDraftState().draft;
    if (dState && getCurrentDraftRound(dState)) {
      draftAutoStartedRef.current = true;
      startArenaMatch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDraftMode, arena]);

  useEffect(() => {
    if (!isAutoStart || arena || paramAutoStartedRef.current) return;
    paramAutoStartedRef.current = true;
    startArenaMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoStart, arena]);

  // Escape = close overlays (Space and the other shortcuts live in the duel handler below)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setPendingTarget(null);
        setHoveredCard(null);
        setZoneViewer(null);
        setShowHistoryModal(false);
        setShowConfigDrawer(false);
        return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCoinCall = (call: CoinFace) => {
    if (!arena || coinFlipping) return;
    playSfx('CLICK');
    setCoinFlipping(true);
    setTimeout(() => {
      setArena((cur) => (cur ? arenaFlipCoin(cur, call) : cur));
      setCoinFlipping(false);
      playSfx('MANA');
    }, 520);
  };

  const handleChooseOrder = (goFirst: boolean) => {
    if (!arena) return;
    playSfx('PORTAL');
    setArena(arenaChooseStartingOrder(arena, goFirst));
  };

  const handleSecretSealClick = () => {
    if (secret6StarUnlocked) {
      playSfx('MUGIC');
      setDifficulty(6);
      return;
    }
    const next = secretTaps + 1;
    setSecretTaps(next);
    if (next >= 3) {
      playSfx('SCAN_ALERT');
      unlockSecret6Star();
      setDifficulty(6);
      setSecretToast(
        '🌑 Selo quebrado! Nível Secreto 6★ Eclipse Ômega desbloqueado.'
      );
    } else {
      playSfx('CLICK');
      setSecretToast(`Selo Misterioso (${next}/3)... Clique 3x ou vença 5★.`);
    }
  };

  const isCoinPending = Boolean(arena && arena.coinFlip.status !== 'DONE');
  const isMulliganPending = Boolean(
    arena &&
      arena.coinFlip.status === 'DONE' &&
      arena.mulligan.status !== 'DONE'
  );
  const isPreGamePending = isCoinPending || isMulliganPending;

  const isPlayerBlocking = Boolean(
    arena &&
      !arena.winnerTeam &&
      !isPreGamePending &&
      arena.phase === 'COMBAT_DECLARE_BLOCKERS' &&
      arena.combat.defenderSeatId === 'PLAYER' &&
      arena.combat.attackers.length > 0 &&
      playerNeedsCombatResponse(arena, autoPrefs.holdPriority)
  );

  const canRespondToEnemyStack = Boolean(
    arena &&
      !arena.winnerTeam &&
      !isPreGamePending &&
      arena.stack.length > 0 &&
      playerHasInstantResponse(arena)
  );

  // Clean up local blocker selection whenever leaving player blocking window or when combatants die to Instants
  useEffect(() => {
    if (!arena || !isPlayerBlocking) {
      setSelectedBlockerId(null);
      setPlayerBlockPairs([]);
      return;
    }
    const validAttackers = new Set(arena.combat.attackers);
    const validBlockers = new Set(
      arena.seats.PLAYER.battlefield
        .filter((p) => !p.tapped)
        .map((p) => p.instanceId)
    );
    setPlayerBlockPairs((prev) =>
      prev.filter(
        (pair) =>
          validAttackers.has(pair.attackerId) &&
          validBlockers.has(pair.blockerId)
      )
    );
    if (selectedBlockerId && !validBlockers.has(selectedBlockerId)) {
      setSelectedBlockerId(null);
    }
  }, [arena, isPlayerBlocking, selectedBlockerId]);

  const handleConfirmPlayerBlocks = () => {
    if (!arena || !isPlayerBlocking || arena.stack.length > 0) return;
    playSfx(playerBlockPairs.length > 0 ? 'ATTACK' : 'CLICK');
    setPendingTarget(null);
    const blocked = arenaAssignBlockers(arena, playerBlockPairs);
    const resolved = arenaResolveCombat(blocked);
    setPlayerBlockPairs([]);
    setSelectedBlockerId(null);
    setAiStage('END_TURN');
    setArena(resolved);
  };

  const withRivalBlocks = (state: ArenaDuelState): ArenaDuelState => {
    if (!state.combat.defenderSeatId) return state;
    const blocked = arenaAssignBlockers(
      state,
      arenaChooseSmartBlockers(state, state.combat.defenderSeatId)
    );
    return autoPrefs.resolveAll && !autoPrefs.holdPriority
      ? arenaSmartAutoStep(arenaResolveCombat(blocked), autoPrefs)
      : blocked;
  };

  // The player's attack was waiting for its triggers: once the stack is empty the rival blocks.
  useEffect(() => {
    if (
      !arena ||
      arena.winnerTeam ||
      arena.activeSeatId !== 'PLAYER' ||
      arena.phase !== 'COMBAT_DECLARE_BLOCKERS' ||
      arena.stack.length > 0
    ) {
      return;
    }
    const t = window.setTimeout(() => setArena(withRivalBlocks(arena)), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arena, autoPrefs]);

  const fastForwardAiTurns = (from: ArenaDuelState) => {
    const skipped = arenaFastForwardAiTurns(from, { stage: aiStage, castsDone: aiCasts });
    setAiStage(skipped.stage);
    setAiCasts(skipped.castsDone);
    setArena(skipped.state);
  };

  const applyArenaUpdate = (nextState: ArenaDuelState) => {
    setArena(arenaSmartAutoStep(nextState, autoPrefs));
  };

  // Reset AI spotlight whenever it returns to PLAYER's turn
  useEffect(() => {
    if (!arena || arena.activeSeatId === 'PLAYER' || arena.winnerTeam) {
      setAiStage('LAND');
      setAiCasts(0);
      if (arena?.activeSeatId === 'PLAYER' || arena?.winnerTeam) {
        const t = window.setTimeout(() => setAiSpotlight(null), 900);
        return () => window.clearTimeout(t);
      }
    }
  }, [arena?.activeSeatId, arena?.winnerTeam, arena]);

  // PACED STEP-BY-STEP AI TURN RUNNER (pauses automatically for A Pilha & Player Blocking windows!)
  useEffect(() => {
    if (
      !arena ||
      arena.winnerTeam ||
      arena.coinFlip.status !== 'DONE' ||
      arena.mulligan.status !== 'DONE' ||
      arena.activeSeatId === 'PLAYER' ||
      arena.stack.length > 0 ||
      isPlayerBlocking ||
      aiPaused
    ) {
      return;
    }

    const delay =
      autoPrefs.speed === 'TURBO'
        ? 120
        : autoPrefs.speed === '1.5x'
          ? 560
          : autoPrefs.speed === '0.75x'
            ? 1350
            : 940;

    const timer = window.setTimeout(() => {
      const step = arenaExecuteSingleAiStep(
        arena,
        aiStage,
        aiCasts,
        autoPrefs.speed,
        autoPrefs.holdPriority,
        llmTurnGuidanceRef.current
      );
      if (step.actionLabel) {
        setAiSpotlight({
          cardId: step.spotlightCardId,
          label: step.actionLabel,
          actorName: arena.seats[step.actorSeatId]?.name ?? 'NPC',
        });
      }
      setAiStage(step.nextStage);
      setAiCasts(step.castsDone);
      if (step.nextState !== arena) {
        setArena(step.nextState);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    arena,
    aiStage,
    aiCasts,
    aiPaused,
    isPlayerBlocking,
    autoPrefs.speed,
    autoPrefs.holdPriority,
  ]);

  // Interrupt Auto-Pass automatically if opponent declares a lethal attack!
  useEffect(() => {
    if (arena && autoPrefs.autoPassTurn && isIncomingAttackLethal(arena)) {
      setAutoPrefs((prev) => ({ ...prev, autoPassTurn: false }));
    }
  }, [arena, autoPrefs.autoPassTurn]);

  // Run Smart Priority / Auto-Pass reactively when toggles change or state settles (PLAYER turn only!)
  useEffect(() => {
    if (
      !arena ||
      arena.winnerTeam ||
      arena.coinFlip.status !== 'DONE' ||
      arena.mulligan.status !== 'DONE' ||
      arena.activeSeatId !== 'PLAYER' ||
      autoPrefs.holdPriority
    ) {
      return;
    }
    const stepped = arenaSmartAutoStep(arena, autoPrefs);
    if (stepped !== arena) {
      const t = window.setTimeout(() => setArena(stepped), 420);
      return () => window.clearTimeout(t);
    }
  }, [arena, autoPrefs]);

  const handlePhaseButton = () => {
    if (!arena || arena.winnerTeam || isPreGamePending) return;
    setPendingTarget(null);

    if (arena.activeSeatId !== 'PLAYER') {
      // Clicking primary button during AI turn skips remaining AI turns cleanly
      setAiSpotlight(null);
      fastForwardAiTurns(arena);
      return;
    }

    if (arena.phase === 'MAIN_1') {
      const hasAttackers = arena.seats.PLAYER.battlefield.some((p) =>
        arenaCanAttack(p, arena)
      );
      if (!hasAttackers && !autoPrefs.holdPriority) {
        // Smart Priority: skip empty combat automatically and pass smoothly to paced AI turn!
        setAiStage('LAND');
        setAiCasts(0);
        setArena(arenaPassTurn(arena));
        return;
      }
      setArena({
        ...arena,
        phase: 'COMBAT_DECLARE_ATTACKERS',
        log: [
          ...arena.log,
          `⚔️ Combate: clique nas suas criaturas e ataque ${arena.seats[targetSeatId]?.name}.`,
        ],
      });
      return;
    }

    if (arena.phase === 'COMBAT_DECLARE_ATTACKERS') {
      if (selectedAttackers.length > 0) playSfx('ATTACK');
      const declared = arenaDeclareAttackers(
        arena,
        selectedAttackers,
        targetSeatId,
        planeswalkerAttacks
      );
      setSelectedAttackers([]);
      setPlaneswalkerAttacks({});
      if (declared.phase !== 'COMBAT_DECLARE_BLOCKERS') applyArenaUpdate(declared);
      // Attack triggers resolve on the stack first; the rival declares blocks right after them.
      else if (declared.stack.length > 0) setArena(declared);
      else setArena(withRivalBlocks(declared));
      return;
    }

    if (arena.phase === 'COMBAT_DAMAGE') {
      playSfx('ATTACK');
      applyArenaUpdate(arenaResolveCombat(arena));
      return;
    }

    setAiStage('LAND');
    setAiCasts(0);
    setArena(arenaPassTurn(arena));
  };

  const handlePassFullTurn = () => {
    if (!arena || arena.winnerTeam || isPreGamePending || arena.activeSeatId !== 'PLAYER')
      return;
    if (arena.stack.length > 0) return;
    setSelectedAttackers([]);
    setPendingTarget(null);
    setAiStage('LAND');
    setAiCasts(0);
    setArena(arenaPassTurn(arena));
  };

  const handleSkipAiTurn = () => {
    if (!arena || arena.winnerTeam || arena.activeSeatId === 'PLAYER') return;
    playSfx('CLICK');
    setAiPaused(false);
    setAiSpotlight(null);
    setSkipNonce((n) => n + 1);
    fastForwardAiTurns(arena);
  };

  useEffect(() => {
    if (!arena || showModal || isPreGamePending) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        playSfx('MANA');
        setArena((cur) => (cur ? arenaAutoTapAll(cur, 'PLAYER') : cur));
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setArena((cur) => {
          if (!cur) return cur;
          const cmdId = cur.seats.PLAYER.commanderCardId;
          const cmdCard = cmdId ? CARDS_BY_ID.get(cmdId) : null;
          if (
            !cmdCard ||
            !cur.seats.PLAYER.commanderInZone ||
            !arenaCanAffordWithAutoTap(cur, 'PLAYER', cmdCard, {
              extraGeneric: cur.seats.PLAYER.commanderTax,
            })
          ) {
            return cur;
          }
          playSfx('MUGIC');
          return arenaCastCommanderSmart(cur, 'PLAYER');
        });
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setShowLogDrawer((v) => !v);
      } else if (e.key === 'p' || e.key === 'P') {
        if (arena.activeSeatId === 'PLAYER' && !arena.winnerTeam) {
          e.preventDefault();
          handlePassFullTurn();
        }
      } else if (e.key === ' ') {
        if (!arena.winnerTeam) {
          e.preventDefault();
          if (arena.stack.length > 0) {
            setArena((cur) => (cur ? arenaResolveTopOfStack(cur) : cur));
          } else if (isPlayerBlocking) {
            handleConfirmPlayerBlocks();
          } else {
            handlePhaseButton();
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const resolvePendingTarget = (target: ArenaTarget) => {
    if (!arena || !pendingTarget) return;
    if (pendingTarget.kind === 'SPELL' && pendingTarget.graveyardIndex !== undefined) {
      playSfx('SPELL');
      setArena(
        arenaCastFromGraveyardSmart(
          arena,
          'PLAYER',
          pendingTarget.graveyardIndex,
          'FLASHBACK',
          target,
          pendingTarget.chosenModeIndex
        )
      );
    } else if (pendingTarget.kind === 'LOYALTY') {
      playSfx('MUGIC');
      applyArenaUpdate(
        arenaActivateLoyalty(
          arena,
          'PLAYER',
          pendingTarget.permId,
          pendingTarget.ability.mode,
          target
        )
      );
    } else if (pendingTarget.kind === 'SPELL') {
      playSfx('SPELL');
      setArena(
        arenaPushSpellToStackSmart(
          arena,
          'PLAYER',
          pendingTarget.cardInstanceId,
          target,
          pendingTarget.chosenModeIndex
        )
      );
    } else if (pendingTarget.kind === 'ACTIVATED_ABILITY') {
      playSfx('SPELL');
      setArena(
        arenaActivateCardAbilitySmart(
          arena,
          'PLAYER',
          pendingTarget.permId,
          pendingTarget.ability,
          target
        )
      );
    } else {
      playSfx('MUGIC');
      applyArenaUpdate(arenaSpendMugic(arena, 'PLAYER', pendingTarget.ability, target));
    }
    setPendingTarget(null);
  };

  /** Loyalty abilities ask for their target first, unless there is nothing to choose. */
  const activateLoyaltyAbility = (
    permId: string,
    card: CardDef,
    ability: PlaneswalkerAbilityOption
  ) => {
    if (!arena) return;
    setPendingPlaneswalker(null);
    const targets = getLoyaltyAbilityTargets(arena, 'PLAYER', permId, ability.description);
    if (targets.length > 1 || targets.some((t) => t.permanentId)) {
      playSfx('CLICK');
      setPendingTarget({
        kind: 'LOYALTY',
        permId,
        card,
        ability,
        targets,
        allowFace: targets.some((t) => t.face && t.seatId !== 'PLAYER'),
      });
      return;
    }
    playSfx('MUGIC');
    applyArenaUpdate(arenaActivateLoyalty(arena, 'PLAYER', permId, ability.mode, targets[0]));
  };

  const castFlashback = (graveyardIndex: number, card: CardDef) => {
    if (!arena) return;
    setZoneViewer(null);
    const modes = parseOracleSpellModes(card);
    if (modes.length >= 2) {
      playSfx('CLICK');
      setPendingModalSpell({ handId: card.id, card, modes, graveyardIndex });
      return;
    }
    const req = getArenaSpellTargetKind(card, { rulesMode: arena.rulesMode });
    if (req === 'NONE') {
      playSfx('SPELL');
      setArena(arenaCastFromGraveyardSmart(arena, 'PLAYER', graveyardIndex, 'FLASHBACK'));
      return;
    }
    playSfx('CLICK');
    setPendingTarget({
      kind: 'SPELL',
      cardInstanceId: card.id,
      card,
      allowFace: req === 'ENEMY_CREATURE_OR_FACE' || req === 'ENEMY_PLAYER',
      allowFriendlyCreature: req === 'FRIENDLY_CREATURE',
      graveyardIndex,
    });
  };

  const handleClaimVictory = () => {
    if (!arena || arena.winnerTeam !== 'A' || arena.bountyClaimed) return;
    playSfx('QUEST_CLAIM');

    if (isCareerMode) {
      setArena({ ...arena, bountyClaimed: true });
      setClaimMsg(
        careerResult
          ? `+${careerResult.goldGained} Gold salvo na carreira!${
              careerResult.postMatchEvent
                ? ` · ${careerResult.postMatchEvent.label}`
                : ''
            }${careerResult.trophy ? ' · 🏆 Troféu conquistado!' : ''}`
          : 'Resultado registrado na carreira.'
      );
      return;
    }

    if (arena.mode === 'STORY' && arena.storyChapterId) {
      const sRes = recordStoryVictory(arena.storyChapterId);
      const cardName = sRes.rewardScan
        ? CARDS_BY_ID.get(sRes.rewardScan.cardId)?.name ?? 'Carta'
        : null;
      setArena({ ...arena, bountyClaimed: true });
      setClaimMsg(
        `+${sRes.goldAwarded}G · +${sRes.shardsAwarded}SH · +${sRes.xpAwarded}XP${
          cardName ? ` · Carta desbloqueada: ${cardName}!` : ''
        }`
      );
      return;
    }

    const diffCfg = DIFFICULTY_CONFIGS[arena.difficulty];
    const formatBonus =
      arena.format === 'FFA4' ? 1.5 : arena.format === '2V2' ? 1.25 : 1;
    const scaledGold = Math.round(
      arena.primaryOpponent.rewardGold * diffCfg.rewardMultiplier * formatBonus
    );
    const regionNpc = findRegionNpcById(arena.primaryOpponent.id);
    const res = recordDuelVictory(
      arena.primaryOpponent.id,
      scaledGold,
      arena.primaryOpponent.bountyGearId,
      Boolean(regionNpc?.isRival)
    );

    let extraNotes = '';
    if (arena.difficulty === 5 && !secret6StarUnlocked) {
      unlockSecret6Star();
      extraNotes += ' · 🌑 Nível Secreto 6★ desbloqueado!';
    }
    if (arena.difficulty === 6) {
      const omega = markSecret6StarCleared();
      const relicName = omega.prizeScan
        ? CARDS_BY_ID.get(omega.prizeScan.cardId)?.name ?? 'Relíquia'
        : 'Relíquia';
      extraNotes += ` · 👑 6★ vencido! +500G, +150SH + PRISMATIC: ${relicName}!`;
    }
    if (activeCupRound && activeCupDef) {
      const adv = advanceTournamentRound();
      if (adv.ok) {
        extraNotes += adv.cupCompleted
          ? ` · 🏆 ${activeCupDef.name} concluída!`
          : ` · 🏆 Copa avançou para Rodada ${(activeTournament?.currentRound ?? 0) + 2}/3!`;
      }
    }

    setArena({ ...arena, bountyClaimed: true });
    setClaimMsg(`+${res.goldAwarded} Gold salvo!${extraNotes}`);
  };

  const diffCfg = DIFFICULTY_CONFIGS[difficulty];

  const orderedQuadrantSeats: SeatId[] = useMemo(() => {
    if (!arena) return [];
    if (arena.format === '1V1') return ['AI_1', 'PLAYER'];
    if (arena.format === '2V2') return ['AI_1', 'AI_2', 'ALLY', 'PLAYER'];
    return ['AI_1', 'AI_2', 'AI_3', 'PLAYER'];
  }, [arena]);

  const playerSeat = arena?.seats.PLAYER;
  const isPlayerMain =
    arena?.activeSeatId === 'PLAYER' &&
    !isPreGamePending &&
    (arena.phase === 'MAIN_1' || arena.phase === 'MAIN_2');
  const isAttackStep =
    arena?.activeSeatId === 'PLAYER' &&
    !isPreGamePending &&
    arena.phase === 'COMBAT_DECLARE_ATTACKERS';
  const isDamageStep = !isPreGamePending && arena?.phase === 'COMBAT_DAMAGE';

  useEffect(() => {
    // Planeswalker aims only live during the current declaration.
    if (!isAttackStep) setPlaneswalkerAttacks({});
  }, [isAttackStep]);

  // Live 2-Step Combat Lethality Preview (Iniciativa -> Normal)
  const combatPreviewMap = useMemo(() => {
    const map = new Map<string, AttackerMatchupPreview>();
    if (!arena) return map;
    if (isAttackStep && selectedAttackers.length > 0) {
      const projectedBlocks = arenaChooseSmartBlockers(
        {
          ...arena,
          combat: {
            defenderSeatId: targetSeatId,
            attackers: selectedAttackers,
            blockers: [],
          },
        },
        targetSeatId
      );
      for (const m of previewCombatMatchups(
        arena,
        selectedAttackers,
        targetSeatId,
        projectedBlocks
      )) {
        map.set(m.attackerId, m);
      }
    } else if (
      isPlayerBlocking &&
      arena.combat.attackers.length > 0
    ) {
      for (const m of previewCombatMatchups(
        arena,
        arena.combat.attackers,
        'PLAYER',
        playerBlockPairs
      )) {
        map.set(m.attackerId, m);
      }
    } else if (
      isDamageStep &&
      arena.combat.defenderSeatId &&
      arena.combat.attackers.length > 0
    ) {
      for (const m of previewCombatMatchups(
        arena,
        arena.combat.attackers,
        arena.combat.defenderSeatId
      )) {
        map.set(m.attackerId, m);
      }
    }
    return map;
  }, [
    arena,
    isAttackStep,
    isDamageStep,
    isPlayerBlocking,
    playerBlockPairs,
    selectedAttackers,
    targetSeatId,
  ]);

  const primaryActionLabel = (() => {
    if (!arena) return 'Iniciar';
    if (isCoinPending) return 'Sorteio';
    if (arena.activeSeatId !== 'PLAYER') return 'Turno IA';
    if (isAttackStep) {
      return selectedAttackers.length > 0
        ? `Atacar (${selectedAttackers.length})`
        : 'Pular';
    }
    if (isDamageStep) return 'Dano';
    if (arena.phase === 'MAIN_1') {
      const canAtk = arena.seats.PLAYER.battlefield.some((p) => arenaCanAttack(p, arena));
      return canAtk || autoPrefs.holdPriority ? 'Combate' : 'Passar';
    }
    return 'Passar';
  })();

  const renderSeatQuadrant = (seatId: SeatId) => {
    if (!arena) return null;
    const seat: ArenaSeatState = arena.seats[seatId];
    if (!seat) return null;

    const isHumanSeat = seatId === 'PLAYER';
    const isEnemy = seat.teamId !== 'A';
    const isActive = arena.activeSeatId === seatId && !seat.eliminated;
    const isTargetedEnemy = isEnemy && targetSeatId === seatId && !seat.eliminated;
    const playmatTheme: PlaymatTheme = isHumanSeat
      ? preferredPlaymatTheme
      : getPlaymatThemeForSeat(seatId, storyChapter?.playmatTheme);

    const commanderCard = seat.commanderCardId
      ? CARDS_BY_ID.get(seat.commanderCardId) ?? null
      : null;
    const canCastMyCommander =
      Boolean(commanderCard) &&
      isHumanSeat &&
      !isCoinPending &&
      isPlayerMain &&
      seat.commanderInZone &&
      (arenaCanCastCommander(arena, 'PLAYER') ||
        (commanderCard !== null &&
          arenaCanAffordWithAutoTap(arena, 'PLAYER', commanderCard, {
            extraGeneric: seat.commanderTax,
          })));

    const totalCmdDmgTaken = Object.values(seat.commanderDamageTaken ?? {}).reduce(
      (max, v) => Math.max(max, v ?? 0),
      0
    );

    const lands = seat.battlefield.filter(
      (p) => getArenaPermanentCardDef(p)?.type === 'LAND'
    );
    const creatures = seat.battlefield.filter(
      (p) => getArenaPermanentCardDef(p)?.type === 'CREATURE'
    );
    const artifacts = seat.battlefield.filter((p) => {
      const t = getArenaPermanentCardDef(p)?.type;
      return t !== 'LAND' && t !== 'CREATURE';
    });
    const hasBothLanes =
      creatures.length > 0 && (lands.length > 0 || artifacts.length > 0);

    const renderPermanent = (perm: ArenaPermanent) => {
      const card = getArenaPermanentCardDef(perm);
      if (!card) return null;
      const stats =
        card.type === 'CREATURE'
          ? arenaGetEffectiveStats(arena, perm)
          : undefined;

      const canMana =
        isHumanSeat && !isPreGamePending && arenaCanTapMana(arena, perm);
      const canFirebreathe =
        isHumanSeat &&
        !isPreGamePending &&
        card.rulesId === 'PAY_R_PLUS_1_0' &&
        seat.manaPool.R >= 1;
      const isAtk =
        (isHumanSeat && selectedAttackers.includes(perm.instanceId)) ||
        (arena.activeSeatId === seatId &&
          arena.combat.attackers.includes(perm.instanceId));

      // Official MTG Blocking state for Player's creatures & Enemy Attackers
      const attackerSeatObj = arena.seats[arena.activeSeatId];
      const activeAttackerPerms =
        isPlayerBlocking && attackerSeatObj
          ? arena.combat.attackers
              .map((aid) =>
                attackerSeatObj.battlefield.find((p) => p.instanceId === aid)
              )
              .filter((p): p is ArenaPermanent => Boolean(p))
          : [];

      const legalAttackersForThisBlocker =
        isHumanSeat && isPlayerBlocking && card.type === 'CREATURE' && !perm.tapped
          ? activeAttackerPerms.filter((atkPerm) => arenaCanBlock(perm, atkPerm, arena))
          : [];
      const canBlockNow = legalAttackersForThisBlocker.length > 0;
      const assignedBlock = isHumanSeat
        ? playerBlockPairs.find((b) => b.blockerId === perm.instanceId)
        : undefined;
      const isSelectedBlocker =
        isHumanSeat && isPlayerBlocking && selectedBlockerId === perm.instanceId;

      const selectedBlockerPerm =
        isPlayerBlocking && selectedBlockerId
          ? arena.seats.PLAYER.battlefield.find(
              (p) => p.instanceId === selectedBlockerId
            )
          : undefined;
      const isBlockableEnemyAttacker =
        isEnemy &&
        isPlayerBlocking &&
        arena.combat.attackers.includes(perm.instanceId) &&
        Boolean(
          selectedBlockerPerm && arenaCanBlock(selectedBlockerPerm, perm, arena)
        );
      const blockersOnThisAttacker =
        isEnemy && isPlayerBlocking
          ? playerBlockPairs.filter((b) => b.attackerId === perm.instanceId).length
          : 0;

      // Same legality check the engine applies when the spell/ability is announced.
      const isLegalChoice =
        pendingTarget?.kind === 'SPELL'
          ? canCastSpellAtTarget(
              arena,
              'PLAYER',
              pendingTarget.card,
              { seatId, permanentId: perm.instanceId },
              pendingTarget.chosenModeIndex
            )
          : pendingTarget?.kind === 'LOYALTY' &&
            pendingTarget.targets.some((t) => t.permanentId === perm.instanceId);
      const isValidEnemyTarget =
        isEnemy &&
        Boolean(pendingTarget) &&
        (pendingTarget!.kind === 'SPELL' || pendingTarget!.kind === 'LOYALTY'
          ? isLegalChoice
          : card.type === 'CREATURE' &&
            (pendingTarget!.kind === 'ACTIVATED_ABILITY' ||
              (pendingTarget!.kind === 'MUGIC' &&
                pendingTarget!.ability === 'PING')));
      const isValidFriendlyTarget =
        isHumanSeat &&
        card.type === 'CREATURE' &&
        pendingTarget?.kind === 'MUGIC' &&
        pendingTarget.ability === 'PUMP';
      const isValidFriendlySpellTarget =
        isHumanSeat &&
        isLegalChoice &&
        (pendingTarget?.kind === 'LOYALTY' ||
          (pendingTarget?.kind === 'SPELL' && Boolean(pendingTarget.allowFriendlyCreature)));
      const isAttackablePlaneswalker =
        isEnemy &&
        isAttackStep &&
        selectedAttackers.length > 0 &&
        isPlaneswalkerCard(card) &&
        (perm.counters?.loyalty ?? 0) > 0;
      const attackersOnThisPlaneswalker = isEnemy
        ? selectedAttackers.filter((id) => planeswalkerAttacks[id] === perm.instanceId).length
        : 0;
      const isValidEquipTarget =
        isHumanSeat && card.type === 'CREATURE' && Boolean(pendingEquip);

      const handlePermClick = () => {
        if (isPreGamePending) return;
        if (isValidEquipTarget && pendingEquip) {
          playSfx('SPELL');
          setArena(
            arenaEquipArtifact(
              arena,
              'PLAYER',
              pendingEquip.permId,
              perm.instanceId
            )
          );
          setPendingEquip(null);
          return;
        }
        if (isValidEnemyTarget) {
          resolvePendingTarget({ seatId, permanentId: perm.instanceId });
          return;
        }
        if (isValidFriendlyTarget) {
          resolvePendingTarget({ seatId: 'PLAYER', permanentId: perm.instanceId });
          return;
        }
        if (isValidFriendlySpellTarget) {
          resolvePendingTarget({ seatId: 'PLAYER', permanentId: perm.instanceId });
          return;
        }
        // Clicking an enemy planeswalker redirects the selected attackers that still aim at the player.
        if (isAttackablePlaneswalker) {
          playSfx('CLICK');
          setTargetSeatId(seatId);
          setPlaneswalkerAttacks((prev) => {
            const unassigned = selectedAttackers.filter((id) => !prev[id]);
            const next = { ...prev };
            if (unassigned.length > 0) {
              for (const id of unassigned) next[id] = perm.instanceId;
            } else {
              for (const id of selectedAttackers) {
                if (next[id] === perm.instanceId) delete next[id];
              }
            }
            return next;
          });
          return;
        }
        // Step A: Clicking an enemy attacker while a Player blocker is selected -> assign block!
        if (isBlockableEnemyAttacker && selectedBlockerId) {
          playSfx('CLICK');
          setPlayerBlockPairs((prev) => [
            ...prev.filter((b) => b.blockerId !== selectedBlockerId),
            { attackerId: perm.instanceId, blockerId: selectedBlockerId },
          ]);
          setSelectedBlockerId(null);
          return;
        }
        // Step B: Clicking a Player's untapped creature during Declare Blockers
        if (isHumanSeat && isPlayerBlocking && canBlockNow) {
          playSfx('CLICK');
          if (assignedBlock) {
            setPlayerBlockPairs((prev) =>
              prev.filter((b) => b.blockerId !== perm.instanceId)
            );
            setSelectedBlockerId(null);
          } else if (legalAttackersForThisBlocker.length === 1) {
            // Instant 1-click block when there is only 1 legal attacker!
            setPlayerBlockPairs((prev) => [
              ...prev.filter((b) => b.blockerId !== perm.instanceId),
              {
                attackerId: legalAttackersForThisBlocker[0].instanceId,
                blockerId: perm.instanceId,
              },
            ]);
            setSelectedBlockerId(null);
          } else {
            setSelectedBlockerId((cur) =>
              cur === perm.instanceId ? null : perm.instanceId
            );
          }
          return;
        }
        if (isHumanSeat && isAttackStep && arenaCanAttack(perm, arena)) {
          playSfx('CLICK');
          setSelectedAttackers((prev) =>
            prev.includes(perm.instanceId)
              ? prev.filter((id) => id !== perm.instanceId)
              : [...prev, perm.instanceId]
          );
          return;
        }
        if (canMana) {
          const producible = getProducibleManaColors(card);
          if (producible.length > 1) {
            playSfx('CLICK');
            const rect = document
              .querySelector(`[data-perm-id="${perm.instanceId}"]`)
              ?.getBoundingClientRect();
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
            const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
            setPendingManaPicker({
              permId: perm.instanceId,
              cardName: card.name,
              colors: producible,
              x: rect ? Math.min(vw - 90, Math.max(90, rect.left + rect.width / 2)) : vw / 2,
              y: rect ? Math.max(76, rect.top - 8) : vh / 2,
            });
          } else {
            playSfx('MANA');
            setArena(arenaTapMana(arena, 'PLAYER', perm.instanceId, producible[0]));
          }
          return;
        }
        if (canFirebreathe) {
          playSfx('SPELL');
          setArena(arenaActivateAbility(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (canCrewNow) {
          playSfx('SPELL');
          setArena(arenaCrewVehicle(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (nextClassLevel?.canAfford) {
          playSfx('SPELL');
          setArena(arenaLevelUpClassSmart(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (activatableTokenEntry) {
          playSfx('SPELL');
          setArena(arenaActivateToken(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (canTransformNow) {
          playSfx('SPELL');
          setArena(arenaTransformPermanent(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (canStationNow) {
          playSfx('SPELL');
          setArena(arenaStationPermanent(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (canUnlockRoomNow) {
          playSfx('SPELL');
          setArena(arenaUnlockRoom(arena, 'PLAYER', perm.instanceId));
          return;
        }
        if (usableAbilities.length > 1) {
          playSfx('CLICK');
          const rect = document
            .querySelector(`[data-perm-id="${perm.instanceId}"]`)
            ?.getBoundingClientRect();
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
          setAbilityMenu({
            permId: perm.instanceId,
            card,
            x: rect
              ? Math.min(vw - 170, Math.max(170, rect.left + rect.width / 2))
              : vw / 2,
            y: rect ? rect.top + rect.height / 2 : vh / 2,
          });
          return;
        }
        if (usableAbilities.length === 1) {
          const ab = usableAbilities[0];
          if (ab.targetMode === 'NONE') {
            playSfx('SPELL');
            setArena(
              arenaActivateCardAbilitySmart(arena, 'PLAYER', perm.instanceId, ab)
            );
          } else {
            playSfx('CLICK');
            setPendingTarget({
              kind: 'ACTIVATED_ABILITY',
              permId: perm.instanceId,
              card,
              ability: ab,
              allowFace: ab.targetMode === 'ANY_TARGET',
            });
          }
          return;
        }
        if (canActivateLoyalty) {
          playSfx('CLICK');
          setPendingPlaneswalker({
            permId: perm.instanceId,
            card,
            loyalty: perm.counters.loyalty,
            abilities: getPlaneswalkerAbilities(card, arena.rulesMode),
          });
          return;
        }
        if (canEquipNow) {
          const myCreatures = seat.battlefield.filter(
            (p) =>
              p.instanceId !== perm.instanceId &&
              getArenaPermanentCardDef(p)?.type === 'CREATURE'
          );
          if (myCreatures.length === 1) {
            playSfx('SPELL');
            setArena(
              arenaEquipArtifact(
                arena,
                'PLAYER',
                perm.instanceId,
                myCreatures[0].instanceId
              )
            );
          } else if (myCreatures.length >= 2) {
            playSfx('CLICK');
            setPendingEquip({ permId: perm.instanceId, cardName: card.name });
          }
          return;
        }
        setHoveredCard((prev) =>
          prev?.card.id === card.id
            ? null
            : {
                card,
                stats,
                seatName: seat.name,
                hasShieldCounter: (perm.counters?.shield ?? 0) > 0,
                counters: perm.counters,
                isToken: Boolean(perm.isToken || card.id.startsWith('token-')),
                equippedInfo: equippedLabel,
              }
        );
      };

      const isPlayerMain =
        !isEnemy &&
        isHumanSeat &&
        arena.activeSeatId === 'PLAYER' &&
        (arena.phase === 'MAIN_1' || arena.phase === 'MAIN_2') &&
        arena.stack.length === 0 &&
        !arena.winnerTeam;

      const canActivateLoyalty =
        isPlayerMain &&
        (perm.counters?.loyalty ?? 0) > 0 &&
        perm.loyaltyActivatedTurn !== arena.turn;

      const canCrewNow =
        !isEnemy &&
        isHumanSeat &&
        !isPreGamePending &&
        !arena.winnerTeam &&
        arenaCanCrewVehicle(arena, 'PLAYER', perm);

      const nextClassLevel =
        !isEnemy && isHumanSeat && !isPreGamePending && !arena.winnerTeam
          ? arenaGetNextClassLevel(arena, 'PLAYER', perm)
          : null;

      const activatableTokenEntry =
        !isEnemy && isHumanSeat && !isPreGamePending && !arena.winnerTeam && perm.isToken
          ? getActivatableTokenSpec(perm.cardId)
          : null;

      const transformCostStr =
        !isEnemy && isHumanSeat && isPlayerMain && !perm.isTransformed
          ? getTransformActivationCost(card)
          : null;
      const canTransformNow = Boolean(
        transformCostStr &&
          arenaCanAffordWithAutoTap(arena, 'PLAYER', {
            ...card,
            manaCost: transformCostStr,
            cmc: 0,
          })
      );

      const canStationNow =
        !isEnemy &&
        isHumanSeat &&
        isPlayerMain &&
        getStationThreshold(card) !== null &&
        seat.battlefield.some(
          (p) =>
            p.instanceId !== perm.instanceId &&
            !p.tapped &&
            getArenaPermanentCardDef(p)?.type === 'CREATURE'
        );

      const roomUnlockCostStr =
        !isEnemy && isHumanSeat && isPlayerMain && isRoomCard(card) && !perm.isRoomUnlocked
          ? parseRoomUnlockCost(card)
          : null;
      const canUnlockRoomNow = Boolean(
        roomUnlockCostStr &&
          arenaCanAffordWithAutoTap(arena, 'PLAYER', {
            ...card,
            manaCost: roomUnlockCostStr,
            cmc: 0,
          })
      );

      const usableAbilities =
        !isEnemy &&
        isHumanSeat &&
        !isPreGamePending &&
        !arena.winnerTeam &&
        card.type !== 'LAND' &&
        !canFirebreathe
          ? parseCardActivatedAbilities(card).filter((ab) =>
              arenaCanAffordActivatedAbility(arena, 'PLAYER', perm, ab)
            )
          : [];

      const equipTargetCreature = isPlayerMain
        ? seat.battlefield.find(
            (p) =>
              p.instanceId !== perm.instanceId &&
              getArenaPermanentCardDef(p)?.type === 'CREATURE'
          )
        : undefined;

      const equipCostNow = isEquipmentCard(card)
        ? getEquipmentEquipCost(arena, 'PLAYER', card)
        : 0;
      const availableMana =
        Object.values(seat.manaPool).reduce((a, b) => a + b, 0) +
        seat.battlefield.filter(
          (p) => p.instanceId !== perm.instanceId && arenaCanTapMana(arena, p)
        ).length;

      const canEquipNow =
        isPlayerMain &&
        isEquipmentCard(card) &&
        Boolean(equipTargetCreature) &&
        availableMana >= equipCostNow;

      const equippedToTarget = perm.equippedToPermId
        ? seat.battlefield.find((p) => p.instanceId === perm.equippedToPermId)
        : undefined;
      const attachedEquipPerm = seat.battlefield.find(
        (p) => p.equippedToPermId === perm.instanceId
      );
      const equippedLabel = equippedToTarget
        ? `Em ${getArenaPermanentCardDef(equippedToTarget)?.name ?? 'Criatura'}`
        : attachedEquipPerm || perm.attachedGearId
          ? `Equipado`
          : null;

      const matchupPreview = combatPreviewMap.get(perm.instanceId);
      const isFxHighlighted = activeFxHighlight?.permId === perm.instanceId;

      // Visual activated ability pill right on the tile
      const abilityPill = isValidEquipTarget
        ? { text: '⚔️ Equipar aqui', tone: 'bg-sky-400 text-[#0a0d13]' }
        : isAttackablePlaneswalker
          ? {
              text:
                attackersOnThisPlaneswalker > 0
                  ? `🎯 ${attackersOnThisPlaneswalker} atacando`
                  : '🎯 Atacar aqui',
              tone: 'bg-orange-500/95 text-white',
            }
        : isHumanSeat && isAttackStep && arenaCanAttack(perm, arena) && !isAtk
          ? { text: '⚔️ Atacar', tone: 'bg-orange-500/95 text-white' }
          : canCrewNow
            ? {
                text: `🚗 Tripular ${getVehicleCrewCost(card)}`,
                tone: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white',
              }
            : nextClassLevel?.canAfford
              ? {
                  text: `⬆️ Nv. ${nextClassLevel.level} (${nextClassLevel.manaCost})`,
                  tone: 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white',
                }
              : activatableTokenEntry
                ? {
                    text: activatableTokenEntry.spec.activationLabel ?? 'Ativar Ficha',
                    tone: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-[#0a0d13]',
                  }
                : canTransformNow
                  ? {
                      text: `🔄 Transformar (${transformCostStr})`,
                      tone: 'bg-gradient-to-r from-emerald-500 to-lime-400 text-[#0a0d13]',
                    }
                  : canStationNow
                    ? {
                        text: `🛸 Station`,
                        tone: 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white',
                      }
                    : canUnlockRoomNow
                      ? {
                          text: `🚪 Destrancar (${roomUnlockCostStr})`,
                          tone: 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white',
                        }
              : canFirebreathe
            ? { text: '🔥 {R}: +1/+0', tone: 'bg-orange-600 text-white' }
            : canActivateLoyalty
              ? {
                  text: '◈ Usar Lealdade',
                  tone: 'bg-gradient-to-r from-amber-400 to-rose-400 text-[#0a0d13]',
                }
              : usableAbilities.length > 1
                ? {
                    text: `⚡ ${usableAbilities.length} Habilidades · escolher`,
                    tone: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white',
                  }
                : usableAbilities.length === 1
                  ? {
                      text: `⚡ ${usableAbilities[0].shortLabel}`,
                      tone: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
                    }
              : canEquipNow
                ? { text: `⚔️ Equipar {${equipCostNow}}`, tone: 'bg-sky-500 text-white' }
                : canMana && card.rulesId === 'TAP_ADD_G'
                  ? { text: '+G', tone: 'bg-emerald-600 text-white' }
                  : canMana && card.rulesId === 'TAP_ADD_CC'
                    ? { text: '+2C', tone: 'bg-sky-600 text-white' }
                    : canMana && card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR'
                      ? { text: '+3R', tone: 'bg-[#d6a954] text-[#0a0d13]' }
                      : null;

      const loyaltyQuickActions = canActivateLoyalty
        ? getPlaneswalkerAbilities(card, arena.rulesMode).map((ab) => ({
            mode: ab.mode,
            costLabel: ab.costLabel,
            title: `${ab.costLabel}: ${ab.title} — ${ab.description}`,
            canPay:
              (ab.costDelta >= 0 ||
                (perm.counters?.loyalty ?? 0) >= Math.abs(ab.costDelta)) &&
              loyaltyAbilityHasTarget(arena, 'PLAYER', perm.instanceId, ab.description),
            onActivate: () => activateLoyaltyAbility(perm.instanceId, card, ab),
          }))
        : undefined;

      return (
        <ArenaPermanentTile
          key={perm.instanceId}
          perm={perm}
          card={card}
          stats={stats}
          compact={arena.format !== '1V1' || hasBothLanes}
          isAttacking={isAtk}
          isEnemy={isEnemy}
          canTapMana={canMana}
          canBlockNow={isPlayerBlocking && isHumanSeat && canBlockNow}
          isAssignedBlocker={Boolean(assignedBlock)}
          isSelectedBlocker={isSelectedBlocker}
          isBlockableEnemyAttacker={isBlockableEnemyAttacker}
          blockersOnThisAttacker={blockersOnThisAttacker}
          isValidSpellTarget={
            isValidEnemyTarget ||
            isValidFriendlyTarget ||
            isValidFriendlySpellTarget ||
            isValidEquipTarget
          }
          isFxHighlighted={isFxHighlighted}
          matchupPreview={matchupPreview}
          abilityPill={abilityPill}
          loyaltyQuickActions={loyaltyQuickActions}
          equippedLabel={equippedLabel}
          onClick={() => {
            if (suppressClickAfterDragRef.current) return;
            handlePermClick();
          }}
          onPointerDown={(e) => {
            if (
              !isEnemy &&
              isHumanSeat &&
              arena.activeSeatId === 'PLAYER' &&
              arena.stack.length === 0 &&
              (isAttackStep || arena.phase === 'MAIN_1') &&
              arenaCanAttack(perm, arena) &&
              !arena.winnerTeam
            ) {
              const rect = e.currentTarget.getBoundingClientRect();
              setDragAttack({
                permId: perm.instanceId,
                fromX: rect.left + rect.width / 2,
                fromY: rect.top + rect.height / 2,
                currX: e.clientX,
                currY: e.clientY,
                hoverSeatId: null,
              });
            }
          }}
          onMouseEnter={() =>
            setHoveredCard({
              card,
              stats,
              seatName: seat.name,
              hasShieldCounter: (perm.counters?.shield ?? 0) > 0,
              counters: perm.counters,
              isToken: Boolean(perm.isToken || card.id.startsWith('token-')),
              equippedInfo: equippedLabel,
            })
          }
          onMouseLeave={() => setHoveredCard(null)}
        />
      );
    };

    // MTG Arena-style grouping for same-named cards and identical tokens. The
    // visual stack is a single tile with count badge/fan, but each member stays
    // an individual permanent for combat, targeting, blocking and equip.
    const permGroupKey = (perm: ArenaPermanent) => {
      const card = getArenaPermanentCardDef(perm);
      if (!card) return `id:${perm.instanceId}`;
      const stats =
        card.type === 'CREATURE' ? arenaGetEffectiveStats(arena, perm) : undefined;
      const isCombatAttacker = arena.combat.attackers.includes(perm.instanceId);
      const isSelectedAttacker = selectedAttackers.includes(perm.instanceId);
      const isPairBlocker = playerBlockPairs.some(
        (b) => b.blockerId === perm.instanceId
      );
      const isSelectedBlocker = selectedBlockerId === perm.instanceId;
      return [
        perm.isToken ? 'tok' : 'card',
        card.id,
        perm.isToken ? perm.tokenName ?? '' : card.name,
        perm.tokenSubtype ?? '',
        perm.tapped ? 't' : 'u',
        stats ? `${stats.power}/${stats.toughness}` : '',
        (perm.tempKeywords ?? []).slice().sort().join(','),
        (perm.permanentKeywords ?? []).slice().sort().join(','),
        Object.keys(perm.attachedGrants ?? {}).sort().join(','),
        perm.damageMarked ? `dmg${perm.damageMarked}` : '',
        card.type === 'CREATURE' && perm.summoningSickness ? 'sick' : '',
        perm.loyaltyActivatedTurn === arena.turn ? 'loy' : '',
        planeswalkerAttacks[perm.instanceId] ?? '',
        JSON.stringify(perm.counters ?? {}),
        perm.attachedGearId ?? '',
        perm.attachedToPermId ?? '',
        perm.equippedToPermId ?? '',
        perm.isCreatureUntilEndOfTurn ? 'cre' : '',
        isCombatAttacker ? 'atk' : '',
        isSelectedAttacker ? 'sel' : '',
        isPairBlocker ? 'blk' : '',
        isSelectedBlocker ? 'sblk' : '',
      ].join('|');
    };

    type PermGroup = {
      key: string;
      perms: ArenaPermanent[];
      top: ArenaPermanent;
      card: CardDef;
    };
    const groupPermanents = (list: ArenaPermanent[]): PermGroup[] => {
      const map = new Map<string, ArenaPermanent[]>();
      for (const p of list) {
        const key = `${seatId}:${permGroupKey(p)}`;
        const arr = map.get(key);
        if (arr) arr.push(p);
        else map.set(key, [p]);
      }
      return Array.from(map.entries())
        .map(([key, perms]) => ({
          key,
          perms,
          top: perms[0],
          card: getArenaPermanentCardDef(perms[0]) ?? null,
        }))
        .filter((g): g is PermGroup => Boolean(g.card));
    };
    const creatureGroups = groupPermanents(creatures);
    const artifactGroups = groupPermanents(artifacts);

    const renderPermanentGroup = (group: PermGroup) => {
      if (group.perms.length === 1) return renderPermanent(group.perms[0]);
      const stats =
        group.card.type === 'CREATURE'
          ? arenaGetEffectiveStats(arena, group.top)
          : undefined;
      return (
        <ArenaPermanentTile
          key={group.key}
          perm={group.top}
          card={group.card}
          stats={stats}
          compact={arena.format !== '1V1' || hasBothLanes}
          isEnemy={isEnemy}
          stackCount={group.perms.length}
          onClick={() => {
            playSfx('CLICK');
            setExpandedGroup((prev) =>
              prev?.key === group.key ? null : { seatId, key: group.key }
            );
          }}
          onMouseEnter={() =>
            setHoveredCard({
              card: group.card,
              seatName: `${seat.name} · ${group.perms.length}× ${group.card.name}`,
            })
          }
          onMouseLeave={() => setHoveredCard(null)}
        />
      );
    };

    // Stack identical lands by (cardId + tapped) just like MTG Arena (Floresta ×3!)
    const landStackMap = new Map<
      string,
      { cardId: string; tapped: boolean; perms: ArenaPermanent[] }
    >();
    for (const lp of lands) {
      const key = `${lp.cardId}_${lp.tapped ? 'T' : 'U'}`;
      const existing = landStackMap.get(key);
      if (existing) existing.perms.push(lp);
      else landStackMap.set(key, { cardId: lp.cardId, tapped: lp.tapped, perms: [lp] });
    }
    const landStacks = Array.from(landStackMap.values());

    const renderLandStack = (stack: {
      cardId: string;
      tapped: boolean;
      perms: ArenaPermanent[];
    }) => {
      const topPerm = stack.perms[0];
      const card = getArenaPermanentCardDef(topPerm);
      if (!card) return null;
      const count = stack.perms.length;
      const canTapOne =
        isHumanSeat &&
        !isPreGamePending &&
        !stack.tapped &&
        arenaCanTapMana(arena, topPerm);

      return (
        <ArenaPermanentTile
          key={`${stack.cardId}-${stack.tapped ? 't' : 'u'}`}
          perm={topPerm}
          card={card}
          compact={arena.format !== '1V1'}
          stackCount={count}
          canTapMana={canTapOne}
          isEnemy={isEnemy}
          onClick={() => {
            if (canTapOne) {
              const producible = getProducibleManaColors(card);
              if (producible.length > 1) {
                playSfx('CLICK');
                const rect = document
                  .querySelector(`[data-perm-id="${topPerm.instanceId}"]`)
                  ?.getBoundingClientRect();
                const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
                const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
                setPendingManaPicker({
                  permId: topPerm.instanceId,
                  cardName: card.name,
                  colors: producible,
                  x: rect ? Math.min(vw - 90, Math.max(90, rect.left + rect.width / 2)) : vw / 2,
                  y: rect ? Math.max(76, rect.top - 8) : vh / 2,
                });
              } else {
                playSfx('MANA');
                setArena(arenaTapMana(arena, 'PLAYER', topPerm.instanceId, producible[0]));
              }
            }
          }}
          onMouseEnter={() =>
            setHoveredCard({
              card,
              seatName: `${seat.name} · ${count}× ${card.name} (${
                stack.tapped ? 'Virados' : 'Desvirados'
              })`,
            })
          }
          onMouseLeave={() => setHoveredCard(null)}
        />
      );
    };

    const isSeatFxHighlighted = activeFxHighlight?.seatId === seatId;

    // MTG Arena Centered Portrait + Circular Life Medallion (Screenshots 1, 3, 4, 5!)
    const renderLifeMedallion = () => (
      <button
        type="button"
        disabled={!isEnemy || seat.eliminated}
        onClick={() => {
          if (pendingTarget?.allowFace) {
            resolvePendingTarget({ seatId, face: true });
          } else {
            playSfx('CLICK');
            setTargetSeatId(seatId);
          }
        }}
        className="group relative flex flex-col items-center focus:outline-none"
      >
        <div className="flex items-center gap-1.5">
          {/* Left Phase Diamonds (MTG Arena style) */}
          <span
            className={`hidden sm:inline-block h-2 w-2 rotate-45 border ${
              isActive && arena.phase === 'MAIN_1'
                ? 'border-sky-200 bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]'
                : 'border-white/25 bg-black/70'
            }`}
          />
          <span
            className={`hidden sm:inline-block h-2 w-2 rotate-45 border ${
              isActive &&
              (arena.phase === 'COMBAT_DECLARE_ATTACKERS' ||
                arena.phase === 'COMBAT_DECLARE_BLOCKERS' ||
                arena.phase === 'COMBAT_DAMAGE')
                ? 'border-orange-200 bg-orange-400 shadow-[0_0_8px_#fb923c]'
                : 'border-white/25 bg-black/70'
            }`}
          />

          {/* Circular Avatar Ring + Overlapping Life Total Orb */}
          <div
            data-life-orb={seatId}
            className={`relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 p-0.5 shadow-2xl transition ${
              lifeFlash[seatId]?.delta && (lifeFlash[seatId]?.delta ?? 0) < 0
                ? 'border-rose-400 shadow-[0_0_24px_rgba(244,63,94,0.85)]'
                : lifeFlash[seatId]?.delta && (lifeFlash[seatId]?.delta ?? 0) > 0
                  ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.85)]'
                  : isActive
                    ? 'border-[#f0cb7f] shadow-[0_0_22px_rgba(214,169,84,0.65)]'
                    : isTargetedEnemy
                      ? 'border-rose-400/90 shadow-[0_0_18px_rgba(244,63,94,0.45)]'
                      : 'border-[#d6a954]/60'
            } ${!seat.eliminated && seat.life <= 5 ? 'ring-2 ring-rose-500/70 ring-offset-2 ring-offset-black/70' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={seat.portraitUrl}
              alt={seat.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full rounded-full object-cover"
            />
            <span
              className={`absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 px-2.5 py-0.5 font-display text-sm sm:text-base font-black leading-none shadow-lg ${
                seat.eliminated
                  ? 'border-slate-500 bg-slate-900 text-slate-400'
                  : seat.life <= 5
                    ? 'duel-low-life-pulse border-rose-300 bg-gradient-to-b from-rose-600 to-rose-950 text-white'
                    : seat.life <= 10
                      ? 'border-amber-300 bg-gradient-to-b from-amber-700 to-amber-950 text-white'
                      : 'border-[#f0cb7f] bg-gradient-to-b from-[#1e2636] to-[#0b0e16] text-white'
              }`}
            >
              {seat.eliminated ? '☠' : seat.life}
            </span>

            {/* Automatic Floating Delta (+X / -X) */}
            {lifeFlash[seatId] && (
              <span
                className={`absolute -right-5 top-0 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-black shadow-lg ${
                  (lifeFlash[seatId]?.delta ?? 0) > 0
                    ? 'border-emerald-300 bg-emerald-600 text-white'
                    : 'border-rose-300 bg-rose-600 text-white'
                }`}
              >
                {(lifeFlash[seatId]?.delta ?? 0) > 0 ? '+' : ''}
                {lifeFlash[seatId]?.delta}
              </span>
            )}
          </div>

          {/* Right Phase Diamond */}
          <span
            className={`hidden sm:inline-block h-2 w-2 rotate-45 border ${
              isActive && arena.phase === 'MAIN_2'
                ? 'border-sky-200 bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]'
                : 'border-white/25 bg-black/70'
            }`}
          />
        </div>
      </button>
    );

    // MTG Arena Back Row (Lands on LEFT, Artifacts/Non-creatures on RIGHT — Screenshots 1, 4, 5!)
    const renderBackRow = () => (
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-start gap-2">
          {landStacks.map(renderLandStack)}
        </div>
        {artifactGroups.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {artifactGroups.map(renderPermanentGroup)}
          </div>
        )}
      </div>
    );

    // MTG Arena Front Row (Creatures facing center across the battlefield!)
    const renderCreatureRow = () => (
      <div className="flex w-full flex-wrap items-center justify-center gap-2.5 sm:gap-3 px-2">
        {creatureGroups.map(renderPermanentGroup)}
      </div>
    );

    const allDisplayGroups = [...creatureGroups, ...artifactGroups];
    const activeExpandedGroup =
      expandedGroup && expandedGroup.seatId === seatId
        ? allDisplayGroups.find(
            (g) => g.key === expandedGroup.key && g.perms.length > 1
          )
        : undefined;

    return (
      <div
        key={seatId}
        data-seat-id={seatId}
        className={`relative flex h-full flex-col justify-between overflow-hidden border transition-colors ${
          arena.format === '1V1'
            ? 'min-h-[215px] sm:min-h-[300px] md:min-h-0'
            : 'min-h-[255px] sm:min-h-[310px] md:min-h-0'
        } ${
          seat.eliminated
            ? 'border-black/80 opacity-45 grayscale'
            : dragAttack && isEnemy && dragAttack.hoverSeatId === seatId
              ? 'border-orange-400 ring-2 ring-inset ring-orange-400 shadow-[inset_0_0_38px_rgba(251,146,60,0.45)]'
              : dragAttack && isEnemy
                ? 'border-amber-400/75 shadow-[inset_0_0_24px_rgba(251,191,36,0.22)]'
                : isSeatFxHighlighted
                  ? 'border-[#5ec2e6] shadow-[inset_0_0_28px_rgba(94,194,230,0.34)]'
                  : isActive
                    ? PHASE_META[arena.phase]?.tone === 'combat'
                      ? 'border-orange-400/85 shadow-[inset_0_0_26px_rgba(251,146,60,0.28)]'
                      : 'border-[#d6a954]/80 shadow-[inset_0_0_24px_rgba(214,169,84,0.22)]'
                    : isTargetedEnemy
                      ? 'border-rose-400/90 shadow-[inset_0_0_18px_rgba(244,63,94,0.22)]'
                      : 'border-black/90'
        }`}
      >
        {dragAttack && isEnemy && dragAttack.hoverSeatId === seatId && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center">
            <span className="rounded-full border border-orange-300 bg-orange-950/92 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wide text-orange-100 shadow-2xl">
              Solte para atacar {seat.name}
            </span>
          </div>
        )}
        <PlaymatBackdrop theme={playmatTheme} />

        {/* Subtle edge vignettes for card contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
        />

        {/* OPPONENT HEADER: Name Left, Centered MTG Arena Portrait+Life Orb, Compact Zones Right */}
        {!isHumanSeat && (
          <div className="relative z-10 grid grid-cols-3 items-start gap-1 px-2.5 pt-1.5">
            {/* Left: Opponent Nameplate + Commander Identity (like "duja · A Rainha Borg" in Screenshot 1!) */}
            <div className="min-w-0">
              <div className="inline-flex max-w-full flex-col rounded-lg border border-white/10 bg-black/65 px-2.5 py-1 backdrop-blur-md">
                <p className="truncate font-display text-xs font-bold text-white">
                  {seat.name}
                </p>
                {(commanderCard || totalCmdDmgTaken > 0 || seat.poisonCounters > 0) && (
                  <div className="flex items-center gap-1.5 font-mono text-[9px] text-slate-300">
                    {commanderCard && (
                      <span className="truncate text-[#f0cb7f]">
                        👑 {commanderCard.name}
                      </span>
                    )}
                    {totalCmdDmgTaken > 0 && (
                      <span className="text-amber-300">
                        ({totalCmdDmgTaken}/21)
                      </span>
                    )}
                    {seat.poisonCounters > 0 && (
                      <span className="text-emerald-300">
                        ☠{seat.poisonCounters}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Center: MTG Arena Portrait + Circular Life Orb */}
            <div className="flex justify-center pt-0.5">
              {renderLifeMedallion()}
            </div>

            {/* Right: Compact Opponent Deck / Graveyard / Exile / Hand Badges */}
            <div className="flex flex-wrap items-center justify-end gap-1 text-[10px]">
              <span className="rounded-md border border-white/15 bg-black/75 px-2 py-1 font-mono font-bold text-slate-200">
                Mão {seat.hand.length}
              </span>
              <span className="rounded-md border border-white/15 bg-black/75 px-2 py-1 font-mono font-bold text-slate-300">
                GRIM {seat.deck.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setZoneViewer((prev) =>
                    prev?.seatId === seatId && prev.zone === 'GRAVEYARD'
                      ? null
                      : { seatId, zone: 'GRAVEYARD' }
                  )
                }
                className="rounded-md border border-white/15 bg-black/75 px-2 py-1 font-mono font-bold text-slate-300 hover:border-[#5ec2e6] hover:text-[#5ec2e6]"
              >
                CEM {seat.graveyard.length}
              </button>
              <button
                type="button"
                onClick={() =>
                  setZoneViewer((prev) =>
                    prev?.seatId === seatId && prev.zone === 'EXILE'
                      ? null
                      : { seatId, zone: 'EXILE' }
                  )
                }
                className="hidden sm:inline-block rounded-md border border-white/15 bg-black/75 px-2 py-1 font-mono font-bold text-slate-300 hover:border-fuchsia-400 hover:text-fuchsia-300"
              >
                EXÍLIO {seat.exile.length}
              </button>
              {commanderCard && (
                <button
                  type="button"
                  onMouseEnter={() =>
                    setHoveredCard({
                      card: commanderCard,
                      seatName: `${seat.name} · Zona COM${
                        seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
                      }`,
                    })
                  }
                  onMouseLeave={() => setHoveredCard(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d6a954]/60 bg-[#1f1608]/90 px-2 py-1 font-mono font-bold text-[#f0cb7f]"
                >
                  <Crown className="h-3 w-3" />
                  {seat.commanderInZone ? 'COM' : 'Campo'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* MTG ARENA 2-ROW BATTLEFIELD:
            - Opponent: Back Row (Lands Left / Artifacts Right) ABOVE Front Row (Creatures facing center)
            - Player:   Front Row (Creatures facing center) ABOVE Back Row (Lands Left / Artifacts Right) */}
        <div
          className={`relative z-10 flex flex-1 flex-col gap-2 overflow-visible px-2 py-1.5 ${
            isHumanSeat ? 'justify-between pt-2.5' : 'justify-between pb-2.5'
          }`}
        >
          {isHumanSeat ? (
            <>
              {creatures.length > 0 ? renderCreatureRow() : <div className="min-h-[16px]" />}
              {(landStacks.length > 0 || artifacts.length > 0) && renderBackRow()}
            </>
          ) : (
            <>
              {(landStacks.length > 0 || artifacts.length > 0) && renderBackRow()}
              {creatures.length > 0 ? renderCreatureRow() : <div className="min-h-[16px]" />}
            </>
          )}
        </div>

        {/* HUMAN PLAYER BOTTOM STAGE: Centered Life Medallion + Left Zones + Fanned Hand + Glowing Commander Slot */}
        {isHumanSeat && (
          <div className="relative z-20 flex flex-col">
            {/* Centered Player Portrait + Life Orb + Floating Mana Strip */}
            <div className="pointer-events-none relative flex items-center justify-center px-3 -mb-3">
              <div className="pointer-events-auto">{renderLifeMedallion()}</div>
              {getTotalMana(seat.manaPool) > 0 && (
                <div className="pointer-events-auto absolute right-3 bottom-2 flex items-center gap-1.5 rounded-full border border-[#d6a954]/50 bg-black/85 px-2.5 py-1 shadow-lg">
                  {MANA_ORDER.filter((c) => seat.manaPool[c] > 0).map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-white"
                    >
                      <MtgManaIcon color={c} size="sm" />
                      {seat.manaPool[c] > 1 && <span>×{seat.manaPool[c]}</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-end justify-between gap-2 px-2 pb-1">
              {/* Bottom-Left: Deck / Graveyard / Exile + Player Nameplate (Screenshot 1 bottom-left!) */}
              <div className="flex shrink-0 items-end gap-1.5">
                <div className="flex flex-col items-center">
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-200">
                    GRIM {seat.deck.length}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={MTG_CARD_BACK_SVG}
                    alt="Grimório"
                    loading="lazy"
                    decoding="async"
                    className="h-[58px] w-[42px] sm:h-[68px] sm:w-[49px] rounded-[5px] border border-[#d6a954]/35 shadow-md"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setZoneViewer((prev) =>
                      prev?.seatId === seatId && prev.zone === 'GRAVEYARD'
                        ? null
                        : { seatId, zone: 'GRAVEYARD' }
                    )
                  }
                  className="group flex flex-col items-center"
                >
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-300 group-hover:text-[#5ec2e6]">
                    CEM {seat.graveyard.length}
                  </span>
                  <div className="flex h-[58px] w-[42px] sm:h-[68px] sm:w-[49px] items-center justify-center overflow-hidden rounded-[5px] border border-white/20 bg-black/60">
                    {seat.graveyard.length > 0 ? (
                      <RealMtgCard
                        card={
                          CARDS_BY_ID.get(
                            extractCardId(
                              seat.graveyard[seat.graveyard.length - 1]
                            )
                          ) ?? ALL_CARDS[0]
                        }
                        size="small"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-600">—</span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setZoneViewer((prev) =>
                      prev?.seatId === seatId && prev.zone === 'EXILE'
                        ? null
                        : { seatId, zone: 'EXILE' }
                    )
                  }
                  className="group hidden md:flex flex-col items-center"
                >
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-300 group-hover:text-fuchsia-300">
                    EXÍLIO {seat.exile.length}
                  </span>
                  <div className="flex h-[58px] w-[42px] sm:h-[68px] sm:w-[49px] items-center justify-center overflow-hidden rounded-[5px] border border-white/20 bg-black/60">
                    {seat.exile.length > 0 ? (
                      <RealMtgCard
                        card={
                          CARDS_BY_ID.get(
                            extractCardId(seat.exile[seat.exile.length - 1])
                          ) ?? ALL_CARDS[0]
                        }
                        size="small"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-600">—</span>
                    )}
                  </div>
                </button>
              </div>

              {/* Center: Classic MTG Arena Fanned Hand (touch-friendly horizontal scroll on mobile) */}
              <div className="flex min-w-0 flex-1 items-end justify-start overflow-x-auto overflow-y-visible px-1.5 pb-1 pt-2.5 sm:justify-center sm:px-2 sm:pt-4 [scrollbar-width:none]">
                <div className="flex items-end gap-1 px-1 sm:gap-0 sm:px-2">
                  {seat.hand.map((handId, idx) => {
                    const card = CARDS_BY_ID.get(extractCardId(handId));
                    if (!card) return null;
                    const scan = scanByCardId.get(card.id);
                    const canDrop =
                      !arena.winnerTeam &&
                      !isPreGamePending &&
                      isPlayerMain &&
                      arena.stack.length === 0 &&
                      card.type === 'LAND' &&
                      seat.landsPlayedThisTurn < 1;
                    const isCounterspellCard = isPureCounterspell(card);
                    const hasEnemyOnStack = arena.stack.some(
                      (s) => s.kind !== 'ABILITY' && s.controller !== 'PLAYER' && !s.countered
                    );
                    const canCast =
                      !arena.winnerTeam &&
                      !isPreGamePending &&
                      card.type !== 'LAND' &&
                      ((isPlayerMain && arena.stack.length === 0) ||
                        (hasFlashSpeedForSeat(arena, 'PLAYER', card) &&
                          (!isCounterspellCard || hasEnemyOnStack))) &&
                      arenaCanAffordWithAutoTap(arena, 'PLAYER', card, {
                        excludeHandInstanceId: handId,
                      });

                    const playFromHand = () => {
                      if (isPreGamePending) return;
                      if (canDrop) {
                        playSfx('LAND');
                        applyArenaUpdate(arenaPlayLand(arena, 'PLAYER', handId));
                        return;
                      }
                      if (canCast) {
                        const modalModes =
                          card.type === 'INSTANT' || card.type === 'SORCERY'
                            ? parseOracleSpellModes(card)
                            : [];
                        if (modalModes.length >= 2) {
                          playSfx('CLICK');
                          setPendingModalSpell({
                            handId,
                            card,
                            modes: modalModes,
                          });
                          return;
                        }
                        const req = getArenaSpellTargetKind(card, {
                          rulesMode: arena.rulesMode,
                        });
                        if (req === 'NONE') {
                          playSfx('SPELL');
                          setArena(
                            arenaPushSpellToStackSmart(arena, 'PLAYER', handId)
                          );
                        } else {
                          playSfx('CLICK');
                          setPendingTarget({
                            kind: 'SPELL',
                            cardInstanceId: handId,
                            card,
                            allowFace:
                              req === 'ENEMY_CREATURE_OR_FACE' ||
                              req === 'ENEMY_PLAYER',
                            allowFriendlyCreature: req === 'FRIENDLY_CREATURE',
                          });
                        }
                      } else {
                        setHoveredCard((prev) =>
                          prev?.card.id === card.id
                            ? null
                            : { card, seatName: 'Sua Mão' }
                        );
                      }
                    };

                    return (
                      <div
                        key={handId}
                        onMouseEnter={() =>
                          setHoveredCard({ card, seatName: 'Sua Mão' })
                        }
                        onMouseLeave={() => setHoveredCard(null)}
                        onClick={playFromHand}
                        style={{
                          marginLeft:
                            idx === 0
                              ? 0
                              : arena.format === '1V1'
                                ? -18
                                : -24,
                        }}
                        className={`relative shrink-0 cursor-pointer transition-all duration-150 active:scale-95 hover:-translate-y-4 sm:hover:-translate-y-6 hover:z-40 hover:scale-105 ${
                          arena.format === '1V1'
                            ? 'w-[90px] sm:w-[118px] lg:w-[132px]'
                            : 'w-[78px] sm:w-[92px] lg:w-[102px]'
                        } ${
                          canDrop || canCast
                            ? '-translate-y-2 ring-2 ring-[#38bdf8] rounded-[7px] shadow-[0_0_18px_rgba(56,189,248,0.75)]'
                            : 'translate-y-1 opacity-95'
                        } ${scan?.quality === 'PRISMATIC' ? 'ring-[#d6a954]' : ''}`}
                      >
                        <RealMtgCard card={card} size="normal" />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom-Right: Glowing Commander Zone Card beside Hand (only in Commander / Story matches) */}
              {commanderCard && (
                <button
                  type="button"
                  onMouseEnter={() =>
                    setHoveredCard({
                      card: commanderCard,
                      seatName: `Zona de Comando${
                        seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
                      }`,
                    })
                  }
                  onMouseLeave={() => setHoveredCard(null)}
                  onClick={() => {
                    if (canCastMyCommander && arena.stack.length === 0) {
                      playSfx('MUGIC');
                      applyArenaUpdate(arenaCastCommanderSmart(arena, 'PLAYER'));
                    }
                  }}
                  className="flex shrink-0 flex-col items-center"
                >
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-[#f0cb7f]">
                    👑 COM{seat.commanderTax > 0 ? `+${seat.commanderTax}` : ''}
                  </span>
                  <div
                    className={`w-[76px] sm:w-[92px] overflow-hidden rounded-[6px] border-2 bg-black/60 shadow-xl transition ${
                      canCastMyCommander && arena.stack.length === 0
                        ? 'border-[#38bdf8] ring-2 ring-[#38bdf8] shadow-[0_0_20px_rgba(56,189,248,0.85)] -translate-y-2 cursor-pointer'
                        : seat.commanderInZone
                          ? 'border-[#d6a954]/80'
                          : 'border-slate-700 opacity-35'
                    }`}
                  >
                    <RealMtgCard card={commanderCard} size="normal" />
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Expanded MTG Arena group: pick an individual copy for combat/targeting */}
        {activeExpandedGroup && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 sm:p-6"
            onClick={() => setExpandedGroup(null)}
          >
            <div
              className="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#d6a954]/60 bg-[#0b0e16]/97 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-extrabold text-white">
                    {activeExpandedGroup.card.name}
                    <span className="ml-2 rounded-full border border-[#d6a954]/70 bg-[#1b1407] px-2 py-0.5 font-mono text-[10px] text-[#f0cb7f]">
                      ×{activeExpandedGroup.perms.length}
                    </span>
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">
                    Escolha uma cópia individual (atacar, bloquear, alvo ou equipar)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedGroup(null)}
                  className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-white/10"
                >
                  Fechar
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {activeExpandedGroup.perms.map((p, idx) => (
                  <div key={p.instanceId} className="flex flex-col items-center gap-1">
                    <span className="rounded bg-black/70 px-1.5 font-mono text-[9px] font-bold text-slate-300">
                      #{idx + 1}
                    </span>
                    {renderPermanent(p)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const livePhase: DuelPhase = arena?.phase ?? 'MAIN_1';
  const livePhaseMeta = PHASE_META[livePhase];
  const livePhaseIndex = PHASE_ORDER.indexOf(livePhase);
  const liveActiveSeat = arena ? arena.seats[arena.activeSeatId] : undefined;
  const liveActiveIsPlayer = Boolean(
    arena &&
      liveActiveSeat &&
      liveActiveSeat.teamId === arena.seats.PLAYER?.teamId
  );

  return (
    <div data-duel-board="true" className="space-y-2.5">
      {/* In-Game Menu Drawer (only during a live match) */}
      {arena && showConfigDrawer && (
        <section className="game-surface-gold rounded-[9px] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#c99a45]/25 pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {storyChapter ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#e8be6c]/60 bg-[#2e2310]/85 px-3 py-1 font-display text-xs font-bold text-[#f6dc9c]">
                    <BookOpen className="h-3.5 w-3.5 text-[#f2cf84]" />
                    História · Cap. {storyChapter.chapterNumber}:{' '}
                    {storyChapter.title}
                  </span>
                  <span className="rounded-[5px] border border-sky-400/55 bg-sky-950/75 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase text-sky-200">
                    Padrão · 20 HP
                  </span>
                </div>
              ) : activeCupDef && activeCupRound ? (
                <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#e8be6c]/60 bg-[#2e2310]/85 px-3 py-1 font-display text-xs font-bold text-[#f6dc9c]">
                  <Trophy className="h-3.5 w-3.5 text-[#f2cf84]" />
                  {activeCupDef.name} · Rodada {activeCupRound.roundIndex + 1}/3
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="game-chamfer-sm flex h-8 w-8 items-center justify-center border border-[#c99a45]/75 bg-[#2d210e] text-[#f2cf84]">
                    <Swords className="h-4 w-4" />
                  </div>
                  <div className="leading-tight">
                    <h1 className="font-display text-sm font-extrabold tracking-wide text-[#f6e4ba]">
                      Mesa de Duelo
                    </h1>
                    <p className="text-[10.5px] text-slate-400">
                      Escolha o formato, o desafio e o campo de batalha
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!storyChapter && (
                <GameButton
                  variant={isRankedMode ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    playSfx('CLICK');
                    setIsRankedMode((v) => !v);
                  }}
                >
                  <Shield className="h-3.5 w-3.5" />
                  {isRankedMode
                    ? `Ranked: ${rankedStatus.displayName} (${rankedStatus.aiDifficultyStars}★)`
                    : 'Modo Ranked'}
                </GameButton>
              )}
              <GameButton
                variant="ghost"
                size="sm"
                onClick={() => setShowHistoryModal(true)}
              >
                <History className="h-3.5 w-3.5 text-[#5ec2e6]" />
                Histórico ({duelHistory.length})
              </GameButton>
              {!storyChapter && (
                <Link
                  href="/story"
                  className="game-btn-bevel inline-flex items-center gap-1.5 rounded-[6px] border-[#8d713d]/70 border-b-[#1a1f2b] bg-[#1a202d]/90 px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-[#f3e5c3] hover:border-[#c99a45] hover:text-[#f6dc9c]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#f2cf84]" />
                  Modo História
                </Link>
              )}
              {storyChapter && (
                <Link
                  href="/story"
                  className="game-btn-bevel inline-flex items-center gap-1.5 rounded-[6px] border-white/15 border-b-[#0a0d13] bg-[#121722] px-3 py-1.5 font-display text-[11px] font-bold text-slate-200 hover:border-[#c99a45]/60"
                >
                  Mapa da História
                </Link>
              )}
              <GameButton
                variant="ghost"
                size="sm"
                onClick={() => setShowConfigDrawer(false)}
              >
                Fechar
              </GameButton>
              {arena && (
                <GameButton
                  variant="primary"
                  size="sm"
                  onClick={startArenaMatch}
                >
                  <Play className="h-3.5 w-3.5" />
                  Reiniciar Mesa
                </GameButton>
              )}
            </div>
          </div>

          {!storyChapter && (
            <>
              {secretToast && (
                <div className="rounded-[6px] border border-rose-500/45 bg-rose-950/55 px-3 py-1.5 text-xs text-rose-200">
                  {secretToast}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: '1V1' as ArenaFormat, label: '1v1', icon: Swords },
                      {
                        id: '2V2' as ArenaFormat,
                        label: 'Duplas 2v2',
                        icon: Users,
                      },
                      {
                        id: 'FFA4' as ArenaFormat,
                        label: '4 Jogadores',
                        icon: Crown,
                      },
                    ]
                  ).map(({ id, label, icon: Icon }) => (
                    <GameButton
                      key={id}
                      variant={format === id ? 'arcane' : 'ghost'}
                      size="sm"
                      disabled={Boolean(activeCupRound)}
                      onClick={() => {
                        playSfx('CLICK');
                        setFormat(id);
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </GameButton>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-display text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nível
                  </span>
                  {([1, 2, 3, 4, 5] as DuelDifficulty[]).map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setDifficulty(star);
                      }}
                      className={`inline-flex items-center gap-0.5 rounded-[5px] border px-2.5 py-1.5 font-mono text-xs font-bold transition ${
                        difficulty === star
                          ? 'border-[#e8be6c] bg-gradient-to-b from-[#3d2e14] to-[#1e170b] text-[#f6dc9c] shadow-[0_0_10px_rgba(201,154,69,0.3)]'
                          : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:border-[#6f5322] hover:text-slate-200'
                      }`}
                    >
                      {star}
                      <Star className="h-3 w-3 fill-current" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleSecretSealClick}
                    className={`inline-flex items-center gap-1 rounded-[5px] border px-2.5 py-1.5 font-mono text-xs font-bold transition ${
                      difficulty === 6
                        ? 'border-rose-400 bg-rose-900/70 text-white'
                        : secret6StarUnlocked
                          ? 'border-rose-500/45 bg-rose-950/45 text-rose-300'
                          : 'border-white/10 bg-[#0a0d13] text-slate-500 hover:border-slate-600'
                    }`}
                  >
                    {secret6StarUnlocked ? (
                      <>
                        6<Star className="h-3 w-3 fill-current text-[#d6a954]" />
                        {secret6StarCleared ? '✓' : 'Ω'}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> ???
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Formato
                  </span>
                  <select
                    value={mtgFormat}
                    onChange={(e) => {
                      const nextFmt = e.target.value as MtgFormatId;
                      setMtgFormat(nextFmt);
                      setLifeMode(
                        nextFmt === 'COMMANDER' || nextFmt === 'CASUAL'
                          ? 'COMMANDER_40'
                          : 'STANDARD'
                      );
                    }}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-[#f4e8ca] focus:border-[#e8be6c] focus:outline-none"
                  >
                    {MTG_FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.shortLabel} ({f.startingLife} HP)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Cenário
                  </span>
                  <select
                    value={preferredPlaymatTheme}
                    onChange={(e) =>
                      setPreferredPlaymatTheme(e.target.value as PlaymatTheme)
                    }
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-[#7dd3fc] focus:border-[#e8be6c] focus:outline-none"
                  >
                    <option value="AURORA">Geleira</option>
                    <option value="FOREST">Floresta</option>
                    <option value="ICE">Fortaleza de Gelo</option>
                    <option value="DESERT">Cânion</option>
                    <option value="RAVNICA">Ravnica</option>
                    <option value="CITADEL">Cidadela de Bolas</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Desafiante
                  </span>
                  <select
                    value={selectedNpcId}
                    onChange={(e) => {
                      setSelectedNpcId(e.target.value);
                      setCustomArchetypeId('');
                    }}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
                  >
                    {allChallengers.map(({ npc, isRival, regionName }) => (
                      <option key={npc.id} value={npc.id}>
                        {isRival ? '★ ' : ''}
                        {npc.name} [{regionName}]
                        {defeatedNpcIds.includes(npc.id) ? ' ✓' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Deck do Oponente
                  </span>
                  <select
                    value={customArchetypeId}
                    onChange={(e) => setCustomArchetypeId(e.target.value)}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
                  >
                    <option value="">Padrão do Desafiante</option>
                    {TOP200_ARCHETYPES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.tier})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Local
                  </span>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
                  >
                    {ALL_LOCATIONS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Equipamento
                  </span>
                  <select
                    value={selectedGearId}
                    onChange={(e) => setSelectedGearId(e.target.value)}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
                  >
                    {ALL_GEARS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                        {claimedBountyGearIds.includes(g.id) ? ' ★' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
        </section>
      )}

      {/* Pre-Match Cinematic Arena Screen (NO flat SaaS modal!) */}
      {!arena ? (
        <div className="relative min-h-[calc(100dvh-100px)] overflow-hidden rounded-[10px] border border-[#c99a45]/60 p-5 sm:p-8 text-center shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col items-center justify-center">
          <PlaymatBackdrop
            theme={storyChapter ? storyChapter.playmatTheme : preferredPlaymatTheme}
          />
          <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/55 via-black/35 to-black/82" />
          <div className="game-vignette absolute inset-0 z-[1]" />

          {/* Floating Mana / Ember Atmosphere */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
            {[
              { left: '12%', bottom: '8%', size: 4, dur: '6.5s', delay: '0s', col: '#f2cf84' },
              { left: '26%', bottom: '12%', size: 3, dur: '7.8s', delay: '1.2s', col: '#5ec2e6' },
              { left: '42%', bottom: '6%', size: 5, dur: '6.2s', delay: '2.1s', col: '#f2cf84' },
              { left: '61%', bottom: '10%', size: 3, dur: '8.1s', delay: '0.6s', col: '#fb923c' },
              { left: '78%', bottom: '7%', size: 4, dur: '7.0s', delay: '1.8s', col: '#5ec2e6' },
              { left: '88%', bottom: '14%', size: 3, dur: '6.8s', delay: '2.9s', col: '#f2cf84' },
            ].map((em, i) => (
              <span
                key={i}
                className="arena-ember"
                style={{
                  left: em.left,
                  bottom: em.bottom,
                  width: em.size,
                  height: em.size,
                  backgroundColor: em.col,
                  boxShadow: `0 0 10px ${em.col}`,
                  animationDuration: em.dur,
                  animationDelay: em.delay,
                }}
              />
            ))}
          </div>

          <div className="duel-menu-stagger relative z-10 mx-auto w-full max-w-3xl space-y-6">
            {storyChapter ? (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-md border border-[#d6a954]/50 bg-[#d6a954]/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-[#f0cb7f]">
                    {storyExpansion?.name ?? 'Modo História'} · CAPÍTULO{' '}
                    {storyChapter.chapterNumber}
                  </span>
                  <PixelArtBadge
                    kind="stars"
                    value={storyChapter.difficulty}
                    size="sm"
                  />
                  <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-slate-200">
                    {storyChapter.format === 'FFA4'
                      ? '1v1v1v1'
                      : storyChapter.format}
                  </span>
                </div>

                <h2 className="font-display text-2xl font-bold text-white">
                  {storyChapter.title}
                </h2>
                <p className="font-readable text-sm leading-relaxed text-slate-300">
                  {storyChapter.synopsis}
                </p>

                {/* Story Character Portrait Lineup */}
                <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                  {storyChapter.ally && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/40 px-3 py-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getCharacterPortraitUrl(
                          storyChapter.ally.id,
                          storyChapter.ally.scryfallPortraitName
                        )}
                        alt={storyChapter.ally.name}
                        loading="lazy"
                        decoding="async"
                        className="h-9 w-9 rounded-full border border-emerald-400 object-cover"
                      />
                      <div className="text-left">
                        <p className="font-mono text-[9px] uppercase text-emerald-300">
                          Aliado
                        </p>
                        <p className="font-display text-xs font-bold text-white">
                          {storyChapter.ally.name}
                        </p>
                      </div>
                    </div>
                  )}

                  {storyChapter.opponents.map((opp) => (
                    <div
                      key={opp.id}
                      className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-1.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getCharacterPortraitUrl(
                          opp.id,
                          opp.scryfallPortraitName
                        )}
                        alt={opp.name}
                        loading="lazy"
                        decoding="async"
                        className="h-9 w-9 rounded-full border border-rose-400 object-cover"
                      />
                      <div className="text-left">
                        <p className="font-mono text-[9px] uppercase text-rose-300">
                          Oponente
                        </p>
                        <p className="font-display text-xs font-bold text-white">
                          {opp.name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap justify-center gap-2">
                  <PixelArtBadge kind="stars" value={difficulty} size="md" />
                  <PixelArtBadge
                    kind="location"
                    value={activeLocation.biome}
                    label={activeLocation.name}
                    size="md"
                  />
                </div>
                {/* Illustrated Animated VS Medallion Centerpiece */}
                <div className="flex flex-col items-center gap-3">
                  <div className="relative flex items-center justify-center gap-6 sm:gap-10">
                    {/* Rotating arcane rune ring behind centerpiece */}
                    <div
                      aria-hidden="true"
                      className="arena-rune-spin pointer-events-none absolute h-40 w-40 rounded-full border border-dashed border-[#f2cf84]/30 sm:h-48 sm:w-48"
                    />

                    {/* Player Real Portrait */}
                    <div className="arena-float flex flex-col items-center gap-1.5">
                      <div className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-[#f2cf84] shadow-[0_0_24px_rgba(242,207,132,0.5)] sm:h-20 sm:w-20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getCharacterPortraitUrl(
                            playerAvatarId,
                            playerAvatarId === 'chandra'
                              ? 'Chandra, Torch of Defiance'
                              : playerAvatarId === 'liliana'
                                ? 'Liliana, Dreadhorde General'
                                : playerAvatarId === 'gideon'
                                  ? 'Gideon Blackblade'
                                  : playerAvatarId === 'nissa'
                                    ? 'Nissa, Who Shakes the World'
                                    : playerAvatarId === 'elspeth'
                                      ? 'Elspeth Resplendent'
                                      : 'Jace, the Mind Sculptor'
                          )}
                          alt="Seu Planeswalker"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-[#f6dc9c]">
                        Você
                      </span>
                    </div>

                    {/* VS Crest */}
                    <div className="flex flex-col items-center">
                      <span className="duel-vs-pulse font-display text-3xl font-black tracking-widest text-[#f6e4ba] drop-shadow-[0_0_18px_rgba(242,207,132,0.75)] sm:text-4xl">
                        VS
                      </span>
                      <span className="mt-0.5 rounded border border-[#c99a45]/60 bg-black/70 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#f2cf84]">
                        {isRankedMode
                          ? `${rankedStatus.displayName} · ${rankedStatus.aiDifficultyStars}★`
                          : `${difficulty}★ · ${format === 'FFA4' ? '4P' : format}`}
                      </span>
                    </div>

                    {/* Challenger Real Portrait */}
                    <div
                      className="arena-float flex flex-col items-center gap-1.5"
                      style={{ animationDelay: '1.1s' }}
                    >
                      <div className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-rose-400 shadow-[0_0_24px_rgba(251,113,133,0.45)] sm:h-20 sm:w-20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getCharacterPortraitUrl(
                            primaryOpponent.id,
                            primaryOpponent.name
                          )}
                          alt={primaryOpponent.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="max-w-[92px] truncate font-mono text-[9.5px] font-bold uppercase tracking-widest text-rose-300">
                        {primaryOpponent.name.split(' ')[0]}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3 Illustrated Art-Card Mode Banners (NOT flat SaaS boxes!) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setIsRankedMode(true);
                    }}
                    className={`group relative h-28 overflow-hidden rounded-[8px] border-2 transition duration-200 ${
                      isRankedMode
                        ? 'scale-[1.03] border-[#f2cf84] shadow-[0_0_24px_rgba(242,207,132,0.5)]'
                        : 'border-[#6f5322]/60 opacity-85 hover:opacity-100 hover:border-[#c99a45]'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getScryfallArtCropByExactName('Gideon Blackblade')}
                      alt="Ranked"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />
                    {isRankedMode && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-[#f2cf84]/70 bg-black/80 px-2 py-0.5 font-mono text-[8.5px] font-black uppercase tracking-wider text-[#f6dc9c]">
                        <CheckCircle2 className="h-3 w-3" /> Ativo
                      </span>
                    )}
                    <div className="absolute inset-x-3 bottom-2.5">
                      <p className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba] drop-shadow">
                        Ranked
                      </p>
                      <p className="font-mono text-[10px] text-[#f2cf84]">
                        {rankedStatus.displayName} · IA {rankedStatus.aiDifficultyStars}★
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setIsRankedMode(false);
                    }}
                    className={`group relative h-28 overflow-hidden rounded-[8px] border-2 transition duration-200 ${
                      !isRankedMode
                        ? 'scale-[1.03] border-[#5ec2e6] shadow-[0_0_24px_rgba(94,194,230,0.5)]'
                        : 'border-[#6f5322]/60 opacity-85 hover:opacity-100 hover:border-[#5ec2e6]'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getScryfallArtCropByExactName('Nicol Bolas, Dragon-God')}
                      alt="Duelo Livre"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />
                    {!isRankedMode && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-[#5ec2e6]/70 bg-black/80 px-2 py-0.5 font-mono text-[8.5px] font-black uppercase tracking-wider text-sky-200">
                        <CheckCircle2 className="h-3 w-3" /> Ativo
                      </span>
                    )}
                    <div className="absolute inset-x-3 bottom-2.5">
                      <p className="font-display text-sm font-extrabold uppercase tracking-wider text-white drop-shadow">
                        Duelo Livre
                      </p>
                      <p className="font-mono text-[10px] text-sky-300">
                        1v1 · 2v2 · 4P · {difficulty}★
                      </p>
                    </div>
                  </button>

                  <Link
                    href="/story"
                    className="group relative h-28 overflow-hidden rounded-[8px] border-2 border-[#6f5322]/60 opacity-90 transition duration-200 hover:scale-[1.02] hover:border-emerald-400 hover:opacity-100"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getScryfallArtCropByExactName('Weatherlight')}
                      alt="Modo História"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />
                    <div className="absolute inset-x-3 bottom-2.5">
                      <p className="font-display text-sm font-extrabold uppercase tracking-wider text-emerald-200 drop-shadow">
                        Modo História
                      </p>
                      <p className="font-mono text-[10px] text-emerald-300/90">
                        9 Eras · 46 Capítulos
                      </p>
                    </div>
                  </Link>
                </div>

                {/* Focused Controls for Selected Mode (no conflicting states!) */}
                {isRankedMode ? (
                  <div className="space-y-2 rounded-[6px] border border-[#c99a45]/35 bg-black/40 px-3 py-2 text-xs text-slate-200">
                    <p>
                      <strong>1v1 Padrão (20 HP)</strong> · Vitória sobe na escada{' '}
                      <span className="text-[#f2cf84]">Bronze → Mítico Ω</span> e dá{' '}
                      <span className="text-sky-300">+1 Ticket de Booster</span>.
                    </p>
                    {rankedDeckCheck.valid ? (
                      <p className="font-mono text-[10.5px] font-bold text-emerald-300">
                        ✓ Todas as cartas do deck <strong>{activeDeck?.name}</strong> estão liberadas e legais na coleção!
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {rankedDeckCheck.banned.length > 0 && (
                          <p className="rounded-md border border-rose-500/60 bg-rose-950/50 px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-rose-200">
                            🚫 <strong>{rankedDeckCheck.banned.length} carta(s) banida(s)</strong> ({rankedDeckCheck.banned.slice(0, 3).map((b) => b.name).join(', ')}) — cartas banidas não funcionam em {mtgFormat}!
                          </p>
                        )}
                        {rankedDeckCheck.missing.length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-400/50 bg-amber-950/40 px-2.5 py-1.5">
                            <p className="font-mono text-[10.5px] text-amber-200">
                              🔒 <strong>{rankedDeckCheck.missing.length} carta(s) bloqueada(s)</strong> no deck{' '}
                              <em>{activeDeck?.name}</em>. Na Rankeada você só usa cartas liberadas por Boosters!
                            </p>
                            <Link
                              href="/shop"
                              className="shrink-0 rounded bg-amber-500 px-2.5 py-1 font-display text-[10.5px] font-extrabold text-[#0a0d13] hover:bg-amber-400"
                            >
                              🛒 Comprar Boosters
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#c99a45]/40 bg-black/60 p-2.5 text-left backdrop-blur-md sm:p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-display text-[10.5px] font-bold uppercase tracking-wider text-[#f2cf84]">
                        Configurações do Duelo
                      </span>
                      <span className="hidden font-mono text-[9px] text-slate-400 sm:inline">
                        Formato, dificuldade, série e regras
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-lg border border-white/10 bg-[#0c1018]/80 p-2 transition hover:border-white/20">
                        <span className="mb-1.5 block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Formato da Mesa
                        </span>
                        <div className="flex gap-1">
                          {(
                            [
                              { id: '1V1' as ArenaFormat, label: '1v1' },
                              { id: '2V2' as ArenaFormat, label: '2v2' },
                              { id: 'FFA4' as ArenaFormat, label: '4P' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                playSfx('CLICK');
                                setFormat(opt.id);
                              }}
                              className={`flex-1 rounded-md border px-2 py-1.5 font-display text-[11px] font-bold transition-all duration-150 active:scale-95 ${
                                format === opt.id
                                  ? 'border-[#e8be6c] bg-[#332712] text-[#f6dc9c] shadow-[0_0_14px_rgba(214,169,84,0.4)]'
                                  : 'border-white/10 bg-black/40 text-slate-400 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-[#0c1018]/80 p-2 transition hover:border-white/20">
                        <span className="mb-1.5 block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Dificuldade
                        </span>
                        <div className="flex gap-1">
                          {([1, 2, 3, 4, 5, 6] as DuelDifficulty[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                playSfx('CLICK');
                                setDifficulty(st);
                                setSeriesFormat(getRecommendedSeriesForDifficulty(st));
                              }}
                              className={`flex-1 rounded-md border px-1 py-1.5 font-mono text-[10.5px] font-bold transition-all duration-150 active:scale-95 ${
                                difficulty === st
                                  ? 'border-[#e8be6c] bg-[#332712] text-[#f6dc9c] shadow-[0_0_12px_rgba(214,169,84,0.35)]'
                                  : 'border-white/10 bg-black/40 text-slate-400 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              {st}★
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-[#0c1018]/80 p-2 transition hover:border-white/20">
                        <span className="mb-1.5 block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Série (MD)
                        </span>
                        <div className="flex gap-1">
                          {(
                            [
                              { id: 'BO1' as MatchSeriesFormat, label: 'MD1' },
                              { id: 'BO3' as MatchSeriesFormat, label: 'MD3' },
                              { id: 'BO5' as MatchSeriesFormat, label: 'MD5' },
                            ] as const
                          ).map((sf) => (
                            <button
                              key={sf.id}
                              type="button"
                              onClick={() => {
                                playSfx('CLICK');
                                setSeriesFormat(sf.id);
                              }}
                              className={`flex-1 rounded-md border px-2 py-1.5 font-mono text-[10.5px] font-bold transition-all duration-150 active:scale-95 ${
                                seriesFormat === sf.id
                                  ? 'border-cyan-400/80 bg-cyan-950/60 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                                  : 'border-white/10 bg-black/40 text-slate-400 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              {sf.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-[#0c1018]/80 p-2 transition hover:border-white/20">
                        <span className="mb-1.5 block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Regras
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            setRulesMode((prev) =>
                              prev === 'OFFICIAL_MTG'
                                ? 'SCANFORGE_HYBRID'
                                : 'OFFICIAL_MTG'
                            );
                          }}
                          title="Alterna entre Regras Oficiais MTG 2026 (sem Locais/Mugic) e Híbrido Perim"
                          className={`w-full rounded-md border px-2 py-1.5 font-mono text-[10.5px] font-bold transition-all duration-150 active:scale-95 ${
                            rulesMode === 'OFFICIAL_MTG'
                              ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                              : 'border-amber-400/70 bg-amber-950/50 text-amber-200'
                          }`}
                        >
                          {rulesMode === 'OFFICIAL_MTG' ? '⚖️ MTG Oficial' : '🌀 Híbrido Perim'}
                        </button>
                        <p className="mt-1 font-mono text-[8.5px] leading-snug text-slate-500">
                          {rulesMode === 'OFFICIAL_MTG'
                            ? 'Regras oficiais 2026, sem Locais/Mugic.'
                            : 'Locais, Mugic e regras híbridas de Perim.'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Prominent Deck Selector + Auto-Filtered Legal Formats */}
                <div className="mx-auto w-full max-w-3xl space-y-2.5 rounded-xl border border-[#c99a45]/45 bg-black/70 p-3 text-left backdrop-blur-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-[10.5px] font-bold uppercase tracking-wider text-[#f2cf84]">
                      Seu Deck
                      <span className="rounded-full border border-[#f2cf84]/40 bg-[#2e2310]/80 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-normal text-[#f6dc9c]">
                        {decks.length} {decks.length === 1 ? 'disponível' : 'disponíveis'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        window.location.href = '/deckbuilder';
                      }}
                      className="rounded-md border border-sky-400/45 bg-sky-950/50 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200 hover:bg-sky-900/60"
                    >
                      + Montar / Importar Deck
                    </button>
                  </div>

                  {!isRankedMode && !isCareerMode && collectionDeckCheck.missing.length > 0 && (
                    <div
                      title={collectionDeckCheck.missing
                        .map(
                          (i) =>
                            `${CARDS_BY_ID.get(i.cardId)?.name ?? i.cardId}: falta(m) ${i.missing} cópia(s)`
                        )
                        .join('\n')}
                      className="flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-950/55 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-rose-200"
                    >
                      <span className="text-xs leading-none">🔒</span>
                      <span>
                        {collectionDeckCheck.missing.length} carta(s) do deck não estão na sua coleção.
                        Só é possível usar terrenos básicos e cartas tiradas de boosters — abra
                        boosters ou ajuste o deck para jogar.
                      </span>
                    </div>
                  )}

                  {/* Horizontal Selectable Deck Strip */}
                  <div className="duel-deck-strip flex snap-x gap-2 overflow-x-auto pb-1.5">
                    {decks.map((d) => {
                      const isSel = d.id === activeDeck?.id;
                      const totalCards = d.entries.reduce((sum, e) => sum + e.qty, 0);
                      const sbCards = (d.sideboard ?? []).reduce((sum, e) => sum + e.qty, 0);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            selectActiveDeck(d.id);
                          }}
                          className={`duel-card-pop flex min-w-[168px] shrink-0 snap-start flex-col gap-1 rounded-lg border px-3 py-2 text-left transition-all duration-200 active:scale-[0.98] ${
                            isSel
                              ? 'duel-selected-glow border-[#f2cf84] bg-[#2e2310]/85 ring-1 ring-[#f2cf84]/70'
                              : 'border-white/15 bg-[#0c1018]/90 hover:-translate-y-0.5 hover:border-white/35 hover:bg-[#141a26]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="flex items-center gap-0.5">
                              {(d.colors && d.colors.length > 0 ? d.colors : (['C'] as ManaColor[])).map(
                                (col) => (
                                  <MtgManaIcon key={col} color={col} size="xs" />
                                )
                              )}
                            </span>
                            <span className="font-mono text-[9.5px] font-bold text-slate-300">
                              {totalCards}c{sbCards > 0 ? ` +${sbCards} SB` : ''}
                            </span>
                          </div>
                          <span className="flex items-center justify-between gap-1">
                            <span className="truncate font-display text-xs font-extrabold text-white">
                              {d.name}
                            </span>
                            {isSel && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#f2cf84]" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Legal Formats for Selected Complete Deck */}
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-[#0c1018]/60 p-2">
                    <span className="mr-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      Formatos válidos:
                    </span>
                    {deckFormatEligibility.map(({ format: f, legal, reason }) => {
                      const active = mtgFormat === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={!legal}
                          title={
                            legal
                              ? `${f.label}: ${f.rulesSummary}`
                              : `Indisponível para este deck: ${reason}`
                          }
                          onClick={() => {
                            if (!legal) return;
                            playSfx('CLICK');
                            setMtgFormat(f.id);
                            setLifeMode(
                              f.id === 'COMMANDER' || f.id === 'CASUAL'
                                ? 'COMMANDER_40'
                                : 'STANDARD'
                            );
                          }}
                          className={`rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition ${
                            !legal
                              ? 'cursor-not-allowed border-white/5 bg-black/30 text-slate-600 opacity-60'
                              : active
                                ? 'border-[#f2cf84] bg-[#d6a954] text-[#0a0d13] shadow'
                                : 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200 hover:border-emerald-300 hover:bg-emerald-900/50'
                          }`}
                        >
                          {legal ? '✔ ' : '🔒 '}
                          {f.shortLabel} ({f.startingLife} HP)
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mx-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/[0.07] bg-black/35 px-2 py-1">
                  <GameButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowConfigDrawer((v) => !v)}
                  >
                    <span
                      className={`inline-block transition-transform duration-200 ${
                        showConfigDrawer ? 'rotate-180' : ''
                      }`}
                    >
                      ▾
                    </span>
                    {showConfigDrawer ? 'Ocultar Opções' : 'Opções Avançadas'}
                  </GameButton>
                  <span className="h-4 w-px bg-white/10" />
                  <GameButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowHistoryModal(true)}
                  >
                    <History className="h-3.5 w-3.5 text-[#5ec2e6]" />
                    Histórico ({duelHistory.length})
                  </GameButton>
                </div>

                {/* Inline Expandable Options inside the SAME single Arena screen */}
                {showConfigDrawer && (
                  <div className="duel-panel-expand mx-auto grid max-w-3xl grid-cols-1 gap-2 rounded-[8px] border border-[#c99a45]/40 bg-black/70 p-3 text-left backdrop-blur-md sm:grid-cols-2 md:grid-cols-3">
                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Formato
                      </span>
                      <select
                        value={mtgFormat}
                        onChange={(e) => {
                          const nextFmt = e.target.value as MtgFormatId;
                          setMtgFormat(nextFmt);
                          setLifeMode(
                            nextFmt === 'COMMANDER' || nextFmt === 'CASUAL'
                              ? 'COMMANDER_40'
                              : 'STANDARD'
                          );
                        }}
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-[#f4e8ca]"
                      >
                        {eligibleFormats.map(({ format: f }) => (
                          <option key={f.id} value={f.id}>
                            {f.shortLabel} ({f.startingLife} HP)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Cenário
                      </span>
                      <select
                        value={preferredPlaymatTheme}
                        onChange={(e) =>
                          setPreferredPlaymatTheme(e.target.value as PlaymatTheme)
                        }
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-[#7dd3fc]"
                      >
                        <option value="AURORA">Geleira</option>
                        <option value="FOREST">Floresta</option>
                        <option value="ICE">Fortaleza de Gelo</option>
                        <option value="DESERT">Cânion</option>
                        <option value="RAVNICA">Ravnica</option>
                        <option value="CITADEL">Cidadela de Bolas</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Desafiante
                      </span>
                      <select
                        value={selectedNpcId}
                        onChange={(e) => {
                          setSelectedNpcId(e.target.value);
                          setCustomArchetypeId('');
                        }}
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-white"
                      >
                        {allChallengers.map(({ npc, isRival, regionName }) => (
                          <option key={npc.id} value={npc.id}>
                            {isRival ? '★ ' : ''}
                            {npc.name} [{regionName}]
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Deck do Oponente
                      </span>
                      <select
                        value={customArchetypeId}
                        onChange={(e) => setCustomArchetypeId(e.target.value)}
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-white"
                      >
                        <option value="">Padrão do Desafiante</option>
                        {TOP200_ARCHETYPES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.tier})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Local
                      </span>
                      <select
                        value={selectedLocationId}
                        onChange={(e) => setSelectedLocationId(e.target.value)}
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-white"
                      >
                        {ALL_LOCATIONS.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#b48a3e]">
                        Equipamento
                      </span>
                      <select
                        value={selectedGearId}
                        onChange={(e) => setSelectedGearId(e.target.value)}
                        className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2 py-1 text-xs text-white"
                      >
                        {ALL_GEARS.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </>
            )}

            <div className="space-y-3">
              {!storyChapter && (
                <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full border border-white/[0.08] bg-black/45 px-3 py-1 font-mono text-[9.5px] text-slate-300">
                  <span className="font-bold text-[#f2cf84]">
                    {isRankedMode ? 'Ranked' : 'Duelo Livre'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span>{format === 'FFA4' ? '4P' : format}</span>
                  <span className="text-slate-600">·</span>
                  <span>{difficulty}★</span>
                  <span className="text-slate-600">·</span>
                  <span>
                    {rulesMode === 'OFFICIAL_MTG' ? 'MTG Oficial' : 'Híbrido'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="max-w-[150px] truncate text-sky-300">
                    {activeDeck?.name ?? 'Sem deck'}
                  </span>
                </div>
              )}
              <GameButton
                variant="primary"
                size="lg"
                onClick={startArenaMatch}
                className="arena-cta-shimmer w-full max-w-sm py-3.5 text-base tracking-[0.12em]"
              >
                <Swords className="h-5 w-5" />
                {isRankedMode ? 'Jogar Ranked' : 'Iniciar Duelo'}
              </GameButton>
            </div>
          </div>
        </div>
      ) : (
        /* FULL-VIEWPORT RESPONSIVE EDHPLAY TABLETOP + FLUID MTG ARENA AUTOMATION */
        <div className="relative w-full space-y-1.5">
          {/* Dedicated Top Bar: Phase/Turn HUD + Live Action Ticker + Automation Toggles + Speed */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-gradient-to-r from-[#111620] via-[#0d1420] to-[#111620] px-2.5 py-1.5 text-[11px] shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
            {/* Phase / Turn HUD chip — always visible (color-coded by phase tone) */}
            <div
              key={`hud-${arena.turn}-${arena.activeSeatId}-${arena.phase}`}
              title={`Turno ${arena.turn} · ${liveActiveIsPlayer ? 'Sua vez' : (liveActiveSeat?.name ?? 'NPC')} · ${livePhaseMeta.label}`}
              className={`arena-turn-flash flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1 ${
                livePhaseMeta.tone === 'combat'
                  ? 'border-orange-400/60 bg-orange-950/50'
                  : livePhaseMeta.tone === 'main'
                    ? 'border-[#d6a954]/50 bg-[#1a1408]/80'
                    : 'border-white/10 bg-black/40'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md ${
                  livePhaseMeta.tone === 'combat'
                    ? 'bg-orange-400/90 text-[#1a0f00]'
                    : 'bg-[#d6a954]/90 text-[#0a0d13]'
                }`}
              >
                {livePhaseMeta.tone === 'combat' ? (
                  <Swords className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="leading-tight">
                <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Turno {arena.turn}
                  <span
                    className={`rounded px-1 py-0.5 text-[8.5px] font-black tracking-normal ${
                      liveActiveIsPlayer
                        ? 'bg-[#d6a954] text-[#0a0d13]'
                        : 'bg-rose-500/85 text-white'
                    }`}
                  >
                    {liveActiveIsPlayer
                      ? 'VOCÊ'
                      : liveActiveSeat?.name.split(' ')[0] ?? 'NPC'}
                  </span>
                </p>
                <p
                  className={`font-display text-[11px] font-extrabold ${
                    livePhaseMeta.tone === 'combat'
                      ? 'text-orange-200'
                      : livePhaseMeta.tone === 'main'
                        ? 'text-[#f0cb7f]'
                        : 'text-slate-200'
                  }`}
                >
                  {livePhaseMeta.label}
                </p>
              </div>
            </div>

            {/* Left: Dedicated Live Action & NPC Ticker (NEVER covers battlefield cards!) */}
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
              {llmBossBanner && (
                <span
                  title={
                    llmBossBanner.source === 'LLM'
                      ? `IA ao vivo (${llmBossBanner.provider?.toUpperCase() ?? 'LLM'}) · Nível ${arena.difficulty}★`
                      : 'Fallback tático local (defina DEEPSEEK_API_KEY em .env.local para IA ao vivo)'
                  }
                  className="hidden shrink-0 items-center gap-1 rounded border border-[#5ec2e6]/45 bg-[#0c1a2a]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9be3ff] md:inline-flex"
                >
                  {arena.difficulty}★{' '}
                  {llmBossBanner.source === 'LLM'
                    ? llmBossBanner.provider === 'deepseek'
                      ? 'DEEPSEEK'
                      : llmBossBanner.provider === 'openai'
                        ? 'OPENAI'
                        : 'GEMINI'
                    : 'IA'}
                  : &ldquo;{llmBossBanner.text}&rdquo;
                </span>
              )}
              <Sparkles
                className={`h-3.5 w-3.5 shrink-0 ${
                  aiSpotlight || tickerInfo.current
                    ? 'text-[#d6a954] animate-pulse'
                    : 'text-slate-500'
                }`}
              />
              <span className="truncate font-display text-xs font-semibold text-slate-100">
                {aiSpotlight?.label ??
                  tickerInfo.current ??
                  tickerInfo.history[0] ??
                  `Turno ${arena.turn} · ${arena.seats[arena.activeSeatId]?.name}`}
              </span>
              {tickerInfo.current && (
                <button
                  type="button"
                  onClick={() => setSkipNonce((n) => n + 1)}
                  className="shrink-0 rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-[#f0cb7f] hover:border-[#d6a954]"
                >
                  Pular FX
                </button>
              )}
            </div>

            {/* Right: Automation Toggles + 4-Step Speed Selector (0.75x / 1x / 1.5x / Turbo) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setAutoPrefs((p) => ({
                    ...p,
                    autoPassTurn: !p.autoPassTurn,
                    holdPriority: !p.autoPassTurn ? false : p.holdPriority,
                  }))
                }
                className={`rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold transition ${
                  autoPrefs.autoPassTurn
                    ? 'border-[#5ec2e6]/70 bg-[#5ec2e6]/15 text-[#5ec2e6]'
                    : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:text-slate-200'
                }`}
              >
                Auto-Pass
              </button>
              <button
                type="button"
                onClick={() =>
                  setAutoPrefs((p) => ({ ...p, resolveAll: !p.resolveAll }))
                }
                className={`rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold transition ${
                  autoPrefs.resolveAll
                    ? 'border-emerald-400/60 bg-emerald-950/50 text-emerald-300'
                    : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:text-slate-200'
                }`}
              >
                Resolver Tudo
              </button>
              <button
                type="button"
                title="Ativa automaticamente habilidades benéficas sem alvo (ex.: +1/+1, comprar carta, ganhar vida) usando o mana disponível com segurança."
                onClick={() =>
                  setAutoPrefs((p) => ({ ...p, autoAbilities: !p.autoAbilities }))
                }
                className={`rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold transition ${
                  autoPrefs.autoAbilities
                    ? 'border-amber-400/70 bg-amber-500/15 text-[#f0cb7f]'
                    : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:text-slate-200'
                }`}
              >
                ⚡ Auto-Habilidades
              </button>
              <button
                type="button"
                onClick={() =>
                  setAutoPrefs((p) => ({
                    ...p,
                    holdPriority: !p.holdPriority,
                    autoPassTurn: !p.holdPriority ? false : p.autoPassTurn,
                  }))
                }
                className={`rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold transition ${
                  autoPrefs.holdPriority
                    ? 'border-[#d6a954]/70 bg-[#d6a954]/15 text-[#f0cb7f]'
                    : 'border-white/10 bg-[#0a0d13] text-slate-400 hover:text-slate-200'
                }`}
              >
                Segurar Prioridade
              </button>

              <div className="flex items-center gap-0.5 rounded-md bg-black/45 p-0.5">
                {(['0.75x', '1x', '1.5x', 'TURBO'] as AnimationSpeed[]).map(
                  (spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setAutoPrefs((p) => ({ ...p, speed: spd }))}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                        autoPrefs.speed === spd
                          ? 'bg-[#d6a954] text-[#0a0d13]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd === 'TURBO'
                        ? 'Turbo'
                        : spd === '0.75x'
                          ? 'Lento'
                          : spd}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Roguelike Tower 3-Slot Random Modifiers Bar */}
          {arena.towerModifiers?.enabled && (
            <div className="grid grid-cols-1 gap-1.5 border-b border-[#d6a954]/25 bg-[#090d16]/95 px-2.5 py-1.5 sm:grid-cols-3">
              {[arena.towerModifiers.slot1, arena.towerModifiers.slot2].map((mod) => {
                const isPos = mod.polarity === 'POSITIVE';
                const isMine = mod.seatId === 'PLAYER';
                const isInteractive =
                  isMine &&
                  arena.activeSeatId === 'PLAYER' &&
                  (arena.phase === 'MAIN_1' || arena.phase === 'MAIN_2') &&
                  (mod.modifierId === 'P07' ||
                    mod.modifierId === 'P09' ||
                    mod.modifierId === 'P17');
                return (
                  <div
                    key={`slot-${mod.slot}`}
                    title={`${mod.modifierId} ${mod.name} (${formatStars(mod.rank)} · ${mod.kind === 'PULSE' ? 'Pulso a cada 3 turnos' : 'Fixo'}): ${mod.effectText}`}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 shadow-lg ${
                      isPos
                        ? 'border-emerald-400/75 bg-[#072118]/95 text-emerald-50'
                        : 'border-rose-400/75 bg-[#240a14]/95 text-rose-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] font-extrabold">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9.5px] font-black tracking-wide ${
                            isMine
                              ? 'bg-amber-400 text-[#0a0d13]'
                              : 'bg-slate-200 text-[#0a0d13]'
                          }`}
                        >
                          {isMine ? 'VOCÊ' : 'NPC'}
                        </span>
                        <span className={isPos ? 'text-emerald-200' : 'text-rose-200'}>
                          {mod.modifierId} · {mod.name}
                        </span>
                        <span className="text-amber-300">{formatStars(mod.rank)}</span>
                        <span className="rounded bg-black/50 px-1 text-[9px] text-slate-200">
                          {mod.kind === 'PULSE' ? 'Pulso 3T' : 'Fixo'}
                        </span>
                      </div>
                      <p className="mt-0.5 whitespace-normal font-readable text-[11.5px] font-medium leading-snug text-white">
                        {mod.effectText}
                      </p>
                    </div>
                    {isInteractive && (
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('SPELL');
                          setArena((cur) =>
                            cur
                              ? arenaActivateTowerModifier(
                                  cur,
                                  'PLAYER',
                                  mod.modifierId as 'P07' | 'P09' | 'P17'
                                )
                              : cur
                          );
                        }}
                        className="shrink-0 rounded-md border border-amber-300/60 bg-amber-500/20 px-2 py-0.5 font-display text-[10px] font-bold text-amber-200 hover:bg-amber-500/35"
                      >
                        Ativar
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Slot 3: Mid-Match Wildcard Anomaly */}
              {arena.towerModifiers.slot3 ? (
                (() => {
                  const s3 = arena.towerModifiers.slot3;
                  const isPos = s3.polarity === 'POSITIVE';
                  const targetName =
                    s3.seatId === 'PLAYER' ? 'VOCÊ' : arena.seats[s3.seatId]?.name ?? 'NPC';
                  return (
                    <div
                      title={`Slot 3 (${arena.towerModifiers.slot3TriggerReason ?? 'Meio de Partida'}) em ${targetName}: ${s3.effectText}`}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-1.5 shadow-[0_0_20px_rgba(251,191,36,0.35)] ${
                        isPos
                          ? 'border-amber-300 bg-[#2a1d06]/95 text-amber-50'
                          : 'border-fuchsia-400 bg-[#26092b]/95 text-fuchsia-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] font-extrabold">
                          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9.5px] font-black text-[#0a0d13]">
                            ⚡ ANOMALIA → {targetName}
                          </span>
                          <span className="text-white">
                            {s3.modifierId} · {s3.name}
                          </span>
                          <span className="text-amber-300">{formatStars(s3.rank)}</span>
                        </div>
                        <p className="mt-0.5 whitespace-normal font-readable text-[11.5px] font-medium leading-snug text-white">
                          {s3.effectText}
                        </p>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-dashed border-amber-300/75 bg-[#12101a]/95 px-3 py-1.5 shadow-lg">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-extrabold text-amber-300">
                      <span>⚡ SLOT 3 · ANOMALIA IMPREVISÍVEL</span>
                    </div>
                    <p className="mt-0.5 whitespace-normal font-readable text-[11.5px] font-medium leading-snug text-slate-100">
                      Gatilho oculto por partida (Turno ?, HP ?, Alvo aleatório)
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Targeting Prompt Floating Top Center */}
          {pendingTarget && (
            <div className="fixed left-1/2 top-14 z-50 flex w-[92vw] max-w-lg -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-rose-400 bg-[#0d111a]/95 px-3.5 py-2 text-xs shadow-2xl">
              <Crosshair className="h-4 w-4 shrink-0 text-rose-400" />
              <span className="font-display font-bold text-white">
                {pendingTarget.kind === 'SPELL'
                  ? `Alvo para ${pendingTarget.card.name}${
                      pendingSpellTargetKind === 'FRIENDLY_CREATURE'
                        ? ' — escolha uma criatura sua'
                        : pendingSpellTargetKind === 'ENEMY_CREATURE_OR_FACE'
                          ? ' — criatura ou jogador'
                          : pendingSpellTargetKind === 'ENEMY_CREATURE_OR_ARTIFACT'
                            ? ' — criatura ou artefato'
                            : pendingSpellTargetKind === 'ENEMY_NONLAND_PERMANENT'
                              ? ' — permanente não de terreno'
                            : pendingSpellTargetKind === 'ENEMY_PERMANENT'
                              ? ' — qualquer permanente'
                            : pendingSpellTargetKind === 'ENEMY_ARTIFACT'
                              ? ' — artefato alvo'
                              : pendingSpellTargetKind === 'ENEMY_ENCHANTMENT'
                                ? ' — encantamento alvo'
                                : pendingSpellTargetKind === 'ENEMY_PLAYER'
                                  ? ' — escolha o oponente'
                                  : pendingSpellTargetKind === 'ENEMY_CREATURE'
                                    ? ' — escolha a criatura'
                                    : ''
                    }`
                  : pendingTarget.kind === 'LOYALTY'
                    ? `${pendingTarget.card.name} (${pendingTarget.ability.costLabel}) — escolha o alvo`
                  : pendingTarget.kind === 'ACTIVATED_ABILITY'
                    ? `⚡ ${pendingTarget.card.name} (${pendingTarget.ability.shortLabel}) — escolha o alvo`
                    : pendingTarget.ability === 'PUMP'
                      ? 'Clique em uma criatura sua (+2/+2)'
                      : 'Clique em uma criatura ou HP inimigo (2 dano)'}
              </span>
              {pendingTarget.allowFace && (
                <button
                  type="button"
                  onClick={() =>
                    resolvePendingTarget({ seatId: targetSeatId, face: true })
                  }
                  className="rounded-md bg-[#d6a954] px-2.5 py-1 font-display text-[11px] font-bold text-[#0a0d13]"
                >
                  Mirar em {arena.seats[targetSeatId]?.name}
                </button>
              )}
              {pendingTarget.kind === 'LOYALTY' &&
                pendingTarget.targets.some((t) => t.face && t.seatId === 'PLAYER') && (
                  <button
                    type="button"
                    onClick={() => resolvePendingTarget({ seatId: 'PLAYER', face: true })}
                    className="rounded-md bg-emerald-500 px-2.5 py-1 font-display text-[11px] font-bold text-[#0a0d13]"
                  >
                    Mirar em você
                  </button>
                )}
              <button
                type="button"
                onClick={() => setPendingTarget(null)}
                className="rounded-md bg-slate-800 px-2 py-1 font-display text-[11px] text-slate-300"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* MOBILE SEAT SWITCHER BAR (< md) */}
          <div className="mb-1 flex items-center gap-1.5 overflow-x-auto md:hidden">
            {orderedQuadrantSeats
              .filter((sid) => sid !== 'PLAYER')
              .map((sid) => {
                const s = arena.seats[sid];
                const focused = mobileFocusSeatId === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setMobileFocusSeatId(sid);
                      if (s.teamId !== 'A' && !s.eliminated) setTargetSeatId(sid);
                    }}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${
                      focused
                        ? 'border-[#d6a954] bg-[#241c0d] text-[#f8df9c]'
                        : 'border-white/10 bg-[#111620] text-slate-300'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.portraitUrl}
                      alt={s.name}
                      loading="lazy"
                      decoding="async"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                    <span className="max-w-[100px] truncate">{s.name}</span>
                    <span className="font-mono font-bold text-white">{s.life}</span>
                  </button>
                );
              })}
          </div>

          {/* ANIMATED TABLETOP STAGE CONTAINER */}
          <div
            ref={stageRef}
            className={`relative overflow-hidden rounded-xl border border-black bg-black shadow-2xl ${
              shaking ? 'arena-shake' : ''
            }`}
          >
            {/* SVG Beams, MTG Mana Popups, Visual Stack ("A Pilha") & NPC Spotlight */}
            <CombatStageFx
              containerRef={stageRef}
              eventQueue={arena.eventQueue}
              stack={arena.stack}
              speed={autoPrefs.speed}
              previewAttackers={isAttackStep ? selectedAttackers : []}
              previewDefenderSeatId={isAttackStep ? targetSeatId : null}
              liveCombatAttackers={arena.combat.attackers}
              liveCombatAttackerSeatId={
                arena.combat.attackers.length > 0 ? arena.activeSeatId : null
              }
              liveCombatDefenderSeatId={arena.combat.defenderSeatId}
              blockerPairs={
                isPlayerBlocking ? playerBlockPairs : arena.combat.blockers
              }
              playerCanRespondToStack={canRespondToEnemyStack}
              centerPrompt={
                isPlayerBlocking
                  ? selectedBlockerId
                    ? 'Clique no atacante para bloquear.'
                    : 'Escolha bloqueadores.'
                  : isAttackStep
                    ? 'Escolha atacantes.'
                    : canRespondToEnemyStack
                      ? 'Responder à Pilha?'
                      : null
              }
              aiSpotlight={aiSpotlight}
              onHeavyImpact={triggerMicroShake}
              onHighlightChange={setActiveFxHighlight}
              onTickerUpdate={setTickerInfo}
              onResolveStackTop={() =>
                setArena((cur) => (cur ? arenaResolveTopOfStack(cur) : cur))
              }
              skipNonce={skipNonce}
            />

            {/* MOBILE VIEW (< md): Focused Top Playmat + Full-Width Player Playmat */}
            <div className="grid grid-cols-1 gap-1 md:hidden">
              {renderSeatQuadrant(
                arena.seats[mobileFocusSeatId] ? mobileFocusSeatId : 'AI_1'
              )}
              {renderSeatQuadrant('PLAYER')}
            </div>

            {/* DESKTOP FULL-HEIGHT EDHPLAY GRID (md+): balanced height leaving clean room for bottom Arena Command Bar */}
            <div
              className={`hidden md:grid md:h-[calc(100dvh-166px)] md:min-h-[540px] ${
                arena.format === '1V1'
                  ? 'md:grid-cols-1 md:grid-rows-[42%_58%]'
                  : 'md:grid-cols-2 md:grid-rows-[46%_54%]'
              }`}
            >
              {orderedQuadrantSeats.map(renderSeatQuadrant)}
            </div>
          </div>

          {/* INTERACTIVE COIN FLIP (CARA OU COROA) OVERLAY */}
          {isCoinPending && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080d]/75 p-4 backdrop-blur-[4px]">
              <div className="w-full max-w-sm space-y-5 rounded-2xl border border-[#d6a954]/40 bg-[#0d111a]/92 p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#d6a954] bg-gradient-to-br from-[#d6a954]/25 to-transparent shadow-[0_0_26px_rgba(214,169,84,0.3)]">
                  <Coins
                    className={`h-8 w-8 text-[#f0cb7f] ${
                      coinFlipping ? 'animate-spin' : ''
                    }`}
                  />
                </div>

                {arena.coinFlip.status === 'PENDING' ? (
                  <>
                    <div className="space-y-1">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#d6a954]">
                        Sorteio de Início
                      </p>
                      <h3 className="font-display text-2xl font-bold text-white">
                        Cara ou Coroa
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={coinFlipping}
                        onClick={() => handleCoinCall('CARA')}
                        className="rounded-xl bg-[#d6a954] py-3 font-display text-sm font-extrabold uppercase text-[#0a0d13] transition hover:bg-[#e3ba68] disabled:opacity-50"
                      >
                        Cara
                      </button>
                      <button
                        type="button"
                        disabled={coinFlipping}
                        onClick={() => handleCoinCall('COROA')}
                        className="rounded-xl border border-[#5ec2e6]/50 bg-[#5ec2e6]/15 py-3 font-display text-sm font-extrabold uppercase text-[#5ec2e6] transition hover:bg-[#5ec2e6]/25 disabled:opacity-50"
                      >
                        Coroa
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400">
                        Caiu {arena.coinFlip.result} · Você venceu
                      </p>
                      <h3 className="font-display text-2xl font-bold text-white">
                        Quem começa?
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleChooseOrder(true)}
                        className="rounded-xl bg-[#d6a954] py-3 font-display text-xs font-extrabold uppercase text-[#0a0d13] hover:bg-[#e3ba68]"
                      >
                        Jogar Primeiro
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChooseOrder(false)}
                        className="rounded-xl border border-white/15 bg-white/[0.04] py-3 font-display text-xs font-bold uppercase text-slate-200 hover:border-[#5ec2e6]"
                      >
                        Comprar Primeiro
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* MTG ARENA CINEMATIC OPENING HAND / LONDON MULLIGAN STAGE */}
          {isMulliganPending && playerSeat && (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06080d]/72 px-4 py-6 backdrop-blur-[4px]">
              <div className="flex w-full max-w-5xl flex-col items-center gap-6">
                {/* Clean Centered Header */}
                <div className="space-y-1.5 text-center">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#d6a954]">
                    {arena.startingSeatId === 'PLAYER'
                      ? 'Você joga primeiro'
                      : `${arena.seats[arena.startingSeatId]?.name} começa`}
                  </p>
                  <h3 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {arena.mulligan.status === 'PLAYER_BOTTOM'
                      ? `Envie ${arena.mulligan.cardsToBottom} carta(s) ao fundo`
                      : 'Sua Mão Inicial'}
                  </h3>
                  <p className="font-mono text-xs text-slate-400">
                    {arena.mulligan.status === 'PLAYER_BOTTOM'
                      ? `${bottomSelectedIds.length} de ${arena.mulligan.cardsToBottom} selecionada(s)`
                      : (() => {
                          const landCnt = playerSeat.hand.filter(
                            (h) =>
                              CARDS_BY_ID.get(extractCardId(h))?.type === 'LAND'
                          ).length;
                          const spellCnt = playerSeat.hand.length - landCnt;
                          const parts = [
                            `${landCnt} ${landCnt === 1 ? 'terreno' : 'terrenos'}`,
                            `${spellCnt} ${spellCnt === 1 ? 'mágica' : 'mágicas'}`,
                          ];
                          if (arena.mulligan.playerMulligans > 0) {
                            parts.push(`Mulligan ${arena.mulligan.playerMulligans}`);
                          }
                          return parts.join(' · ');
                        })()}
                  </p>
                </div>

                {/* Elevated 7-Card Showcase */}
                <div className="grid w-full max-w-4xl grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-7 md:gap-3">
                  {playerSeat.hand.map((hid) => {
                    const card = CARDS_BY_ID.get(extractCardId(hid));
                    if (!card) return null;
                    const isPickedForBottom = bottomSelectedIds.includes(hid);
                    const isBottomMode = arena.mulligan.status === 'PLAYER_BOTTOM';

                    return (
                      <button
                        key={hid}
                        type="button"
                        onMouseEnter={() =>
                          setHoveredCard({ card, seatName: 'Mão Inicial' })
                        }
                        onMouseLeave={() => setHoveredCard(null)}
                        onClick={() => {
                          if (!isBottomMode) return;
                          playSfx('CLICK');
                          setBottomSelectedIds((prev) => {
                            if (prev.includes(hid)) {
                              return prev.filter((x) => x !== hid);
                            }
                            if (prev.length >= arena.mulligan.cardsToBottom) {
                              return [...prev.slice(1), hid];
                            }
                            return [...prev, hid];
                          });
                        }}
                        className={`relative overflow-hidden rounded-[9px] shadow-[0_14px_30px_rgba(0,0,0,0.75)] transition-all duration-200 ${
                          isBottomMode ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          isPickedForBottom
                            ? 'ring-2 ring-rose-400 opacity-55 translate-y-2 scale-95'
                            : 'hover:-translate-y-3 hover:scale-[1.04] hover:z-20'
                        }`}
                      >
                        <RealMtgCard card={card} size="small" />
                        {isPickedForBottom && (
                          <span className="absolute inset-x-1.5 bottom-1.5 rounded bg-rose-700/95 py-0.5 text-center font-mono text-[9px] font-black uppercase text-white shadow">
                            Ao Fundo
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Crisp MTG Arena Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  {arena.mulligan.status === 'PLAYER_DECIDE' ? (
                    (() => {
                      const nextBottom = getCardsToBottomForMulligan(
                        arena.mulligan.playerMulligans + 1,
                        arena.mulligan.freeMulliganAvailable
                      );
                      const keepSize = 7 - arena.mulligan.cardsToBottom;
                      return (
                        <>
                          <button
                            type="button"
                            disabled={arena.mulligan.playerMulligans >= 6}
                            onClick={() => {
                              playSfx('CLICK');
                              setBottomSelectedIds([]);
                              setArena((cur) =>
                                cur ? arenaPlayerTakeLondonMulligan(cur) : cur
                              );
                            }}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#0d111a]/90 px-5 py-3 font-display text-sm font-bold text-slate-100 shadow-lg transition hover:border-[#5ec2e6] hover:bg-[#141b28] disabled:opacity-35"
                          >
                            <RefreshCw className="h-4 w-4 text-slate-400" />
                            <span>Mulligan</span>
                            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              {nextBottom === 0 ? 'Grátis' : `-${nextBottom}`}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              playSfx('PORTAL');
                              setBottomSelectedIds([]);
                              setArena((cur) =>
                                cur ? arenaPlayerKeepHand(cur) : cur
                              );
                            }}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#d6a954] px-7 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-[#0a0d13] shadow-[0_8px_28px_rgba(214,169,84,0.35)] transition hover:bg-[#e5bd6f]"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Manter {keepSize}</span>
                          </button>
                        </>
                      );
                    })()
                  ) : (
                    <button
                      type="button"
                      disabled={
                        bottomSelectedIds.length !==
                        arena.mulligan.cardsToBottom
                      }
                      onClick={() => {
                        playSfx('PORTAL');
                        const chosen = [...bottomSelectedIds];
                        setBottomSelectedIds([]);
                        setArena((cur) =>
                          cur ? arenaPlayerKeepHand(cur, chosen) : cur
                        );
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#d6a954] px-7 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-[#0a0d13] shadow-[0_8px_28px_rgba(214,169,84,0.35)] transition hover:bg-[#e5bd6f] disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        Confirmar ({bottomSelectedIds.length}/
                        {arena.mulligan.cardsToBottom})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* UNIFIED ERGONOMIC MTG ARENA COMMAND BAR (Desktop + Mobile touch-friendly) */}
          <div className="sticky bottom-0 z-40 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-[#0c1018]/98 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md sm:bottom-1 sm:gap-2 sm:px-3">
            {/* Left Group: Menu + Log + Turn & Phase Stepper */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowConfigDrawer((v) => !v)}
                title="Menu / Configurar Mesa"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#141923] px-2.5 font-display text-xs font-semibold text-slate-200 hover:border-[#d6a954]"
              >
                <Menu className="h-4 w-4" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLogDrawer((v) => !v)}
                title="Abrir Log & Triggers [L]"
                className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#141923] px-2.5 font-display text-xs font-semibold text-slate-200 hover:border-[#5ec2e6]"
              >
                <MessageSquare className="h-4 w-4" />
                <span className="hidden sm:inline">Log</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#5ec2e6]">
                  {arena.log.length}
                </span>
              </button>

              {/* Compact Mobile Turn & Phase Pill (active-seat aware) */}
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold lg:hidden ${
                  livePhaseMeta.tone === 'combat'
                    ? 'border-orange-400/50 bg-orange-950/50 text-orange-200'
                    : 'border-[#d6a954]/35 bg-[#19140b] text-[#f0cb7f]'
                }`}
              >
                T{arena.turn} · {livePhaseMeta.short}
                {!liveActiveIsPlayer && liveActiveSeat
                  ? ` · ${liveActiveSeat.name.split(' ')[0]}`
                  : ''}
              </span>

              {/* Turn & Phase Progress Breadcrumb — all phases, active-seat aware */}
              <div className="hidden items-center gap-1 rounded-lg border border-white/[0.07] bg-[#0a0d13] px-2.5 py-1.5 lg:flex">
                <span className="mr-1 flex items-center gap-1 font-mono text-xs font-bold text-[#f0cb7f]">
                  T{arena.turn}
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                      liveActiveIsPlayer
                        ? 'bg-[#d6a954] text-[#0a0d13]'
                        : 'bg-rose-500/85 text-white'
                    }`}
                  >
                    {liveActiveIsPlayer
                      ? 'VOCÊ'
                      : liveActiveSeat?.name.split(' ')[0] ?? 'NPC'}
                  </span>
                </span>
                <div className="flex items-center gap-0.5">
                  {PHASE_ORDER.map((ph) => {
                    const meta = PHASE_META[ph];
                    const idx = PHASE_ORDER.indexOf(ph);
                    const isCurr = arena.phase === ph;
                    const isPast = idx < livePhaseIndex;
                    return (
                      <span
                        key={ph}
                        title={meta.label}
                        className={`rounded px-1.5 py-0.5 font-display text-[9.5px] font-bold transition-colors ${
                          isCurr
                            ? meta.tone === 'combat'
                              ? 'bg-orange-400 text-[#1a0f00] shadow-[0_0_10px_rgba(251,146,60,0.55)]'
                              : 'bg-[#d6a954] text-[#0a0d13] shadow-[0_0_10px_rgba(214,169,84,0.5)]'
                            : isPast
                              ? 'text-slate-300'
                              : 'text-slate-600'
                        }`}
                      >
                        {meta.short}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Center Group: Player Blocking Prompt OR Enemy Turn Controls OR Floating MTG Mana Pool */}
            <div className="flex flex-wrap items-center gap-2">
              {isPlayerBlocking && !arena.winnerTeam ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-950/60 px-3 py-1.5">
                  <Shield className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span className="font-display text-xs font-bold text-emerald-100">
                    {selectedBlockerId
                      ? 'Clique no atacante inimigo para bloquear'
                      : playerBlockPairs.length > 0
                        ? `${playerBlockPairs.length} bloqueio(s) pronto(s) · Você pode jogar Instantâneas`
                        : playerHasLegalBlocker(arena)
                          ? 'Clique em suas criaturas para bloquear ou use Instantânea'
                          : 'Janela de Resposta · Use uma Instantânea ou siga ao dano'}
                  </span>
                  {playerBlockPairs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerBlockPairs([]);
                        setSelectedBlockerId(null);
                      }}
                      className="rounded-md border border-white/15 bg-black/50 px-2 py-0.5 font-display text-[11px] text-slate-200 hover:border-rose-400"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              ) : arena.activeSeatId !== 'PLAYER' && !arena.winnerTeam ? (
                <div className="flex items-center gap-2 rounded-lg border border-[#d6a954]/40 bg-[#d6a954]/10 px-3 py-1.5">
                  <span className="font-display text-xs font-bold text-[#f0cb7f]">
                    {canRespondToEnemyStack
                      ? 'Você pode responder à Pilha com Instantânea!'
                      : `Turno de ${arena.seats[arena.activeSeatId]?.name}`}
                  </span>
                  {!canRespondToEnemyStack && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAiPaused((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#0a0d13] px-2 py-1 font-display text-[11px] font-semibold text-white hover:border-[#d6a954]"
                      >
                        {aiPaused ? (
                          <>
                            <Play className="h-3 w-3 text-emerald-400" /> Retomar
                          </>
                        ) : (
                          <>
                            <Pause className="h-3 w-3 text-amber-300" /> Pausar
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleSkipAiTurn}
                        className="inline-flex items-center gap-1 rounded-md bg-[#d6a954] px-2.5 py-1 font-display text-[11px] font-bold text-[#0a0d13] hover:bg-[#e3ba68]"
                      >
                        <FastForward className="h-3 w-3" />
                        Pular IA
                      </button>
                    </>
                  )}
                </div>
              ) : (
                !arena.winnerTeam && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('MANA');
                        setArena(arenaAutoTapAll(arena, 'PLAYER'));
                      }}
                      title="Virar todos os terrenos para gerar mana [A]"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#5ec2e6]/45 bg-[#5ec2e6]/12 px-3 font-display text-xs font-bold text-[#5ec2e6] hover:bg-[#5ec2e6]/20"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>Gerar Mana</span>
                    </button>

                    {/* Visible Floating MTG Mana Pool with Official Icons */}
                    <div className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0a0d13] px-3">
                      <span className="font-mono text-[10px] uppercase text-slate-500">
                        Mana
                      </span>
                      {playerSeat && getTotalMana(playerSeat.manaPool) > 0 ? (
                        <div className="flex items-center gap-1.5">
                          {MANA_ORDER.filter(
                            (c) => playerSeat.manaPool[c] > 0
                          ).map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-white"
                            >
                              <MtgManaIcon color={c} size="sm" />
                              <span>{playerSeat.manaPool[c]}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-600">
                          0
                        </span>
                      )}
                    </div>
                  </>
                )
              )}
            </div>

            {/* Right Group: Stack Resolve + Blocker Confirm + Big Clear MTG Arena Combat & Pass Actions */}
            <div className="flex items-center gap-2">
              {!arena.winnerTeam ? (
                <>
                  {arena.stack.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setArena((cur) =>
                          cur ? arenaResolveTopOfStack(cur) : cur
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#5ec2e6] bg-[#5ec2e6] px-3.5 font-display text-xs font-extrabold uppercase text-[#0a0d13] shadow-lg"
                    >
                      {canRespondToEnemyStack
                        ? `Deixar Resolver (${arena.stack.length})`
                        : `Resolver Pilha (${arena.stack.length})`}
                    </button>
                  )}

                  {isPlayerBlocking && arena.stack.length === 0 && (
                    <div className="flex items-center gap-1.5">
                      <GameButton
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          playSfx('CLICK');
                          const autoBlocks = arenaChooseSmartBlockers(
                            arena,
                            'PLAYER'
                          );
                          setPlayerBlockPairs(autoBlocks);
                          setSelectedBlockerId(null);
                        }}
                      >
                        <Shield className="h-3.5 w-3.5 text-emerald-300" />
                        Auto-Bloquear
                      </GameButton>
                      <button
                        type="button"
                        onClick={handleConfirmPlayerBlocks}
                        className={`inline-flex h-10 flex-col items-center justify-center rounded-full border px-5 font-display shadow-lg transition ${
                          playerBlockPairs.length > 0
                            ? 'border-emerald-300 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_0_20px_rgba(16,185,129,0.55)] hover:brightness-110'
                            : 'border-sky-300 bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow-[0_0_20px_rgba(59,130,246,0.6)] hover:brightness-110'
                        }`}
                      >
                        <span className="text-xs font-extrabold leading-none">
                          {playerBlockPairs.length > 0
                            ? `Confirmar bloqueios (${playerBlockPairs.length})`
                            : 'Sem bloqueios'}
                        </span>
                        <span className="mt-0.5 font-mono text-[9px] text-white/80 leading-none">
                          Para o dano
                        </span>
                      </button>
                    </div>
                  )}

                  {isAttackStep &&
                    playerSeat?.battlefield.some((p) => arenaCanAttack(p, arena)) && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            setSelectedAttackers(
                              playerSeat.battlefield
                                .filter((p) => arenaCanAttack(p, arena))
                                .map((p) => p.instanceId)
                            );
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-orange-400/70 bg-orange-950/85 px-3 font-display text-xs font-bold text-orange-100 hover:bg-orange-900"
                        >
                          <Swords className="h-3.5 w-3.5" />
                          Atacar Todos
                        </button>
                        {selectedAttackers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              playSfx('CLICK');
                              setSelectedAttackers([]);
                            }}
                            className="inline-flex h-9 items-center rounded-lg border border-white/20 bg-[#141923] px-2.5 font-display text-xs font-bold text-slate-200 hover:border-white/40"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                    )}

                  {arena.activeSeatId === 'PLAYER' && arena.stack.length === 0 && (
                    <button
                      type="button"
                      onClick={handlePhaseButton}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 font-display text-xs font-extrabold uppercase shadow-lg transition ${
                        isAttackStep && selectedAttackers.length > 0
                          ? 'border-orange-300 bg-gradient-to-b from-orange-500 to-rose-600 text-white shadow-[0_0_22px_rgba(249,115,22,0.65)] hover:brightness-110'
                          : 'border-[#d6a954] bg-[#d6a954] text-[#0a0d13] hover:bg-[#e3ba68]'
                      }`}
                    >
                      <span>{primaryActionLabel}</span>
                    </button>
                  )}

                  {arena.activeSeatId === 'PLAYER' && arena.stack.length === 0 && (
                    <button
                      type="button"
                      onClick={handlePassFullTurn}
                      title="Passar Turno [P]"
                      className="inline-flex h-9 items-center rounded-lg border border-white/15 bg-[#141923] px-3 font-display text-xs font-bold text-slate-200 hover:border-white/35"
                    >
                      Passar Turno
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#d6a954] px-4 font-display text-xs font-extrabold uppercase text-[#0a0d13]"
                >
                  <Trophy className="h-4 w-4" />
                  Ver Resultado
                </button>
              )}
            </div>
          </div>

          {/* MTG ARENA FULL CARD INSPECTION + STACKED KEYWORD GLOSSARY TOOLTIPS (Screenshot 2!) */}
          {hoveredCard && (
            <ArenaInspectOverlay
              card={hoveredCard.card}
              stats={hoveredCard.stats}
              seatName={hoveredCard.seatName}
              hasShieldCounter={hoveredCard.hasShieldCounter}
              counters={hoveredCard.counters}
              isToken={hoveredCard.isToken}
              equippedInfo={hoveredCard.equippedInfo}
              onCloseMobile={() => setHoveredCard(null)}
            />
          )}

          {/* Floating Combat & Triggers Log Drawer */}
          {showLogDrawer && (
            <div className="fixed bottom-4 right-14 z-40 w-80 rounded-2xl border border-white/15 bg-[#0c1018]/96 p-3.5 shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#d6a954] uppercase">
                  Log &amp; Triggers ({arena.log.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogDrawer(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mb-2 rounded border border-white/[0.08] bg-[#0a0d13] px-2 py-1 font-mono text-[10px] text-slate-400">
                [Espaço] Fase · [A] Mana · [C] Comandante · [P] Passar · [L] Log
              </p>
              <div className="max-h-72 space-y-1 overflow-y-auto font-readable text-xs text-slate-200">
                {arena.log.map((l, i) => (
                  <p
                    key={i}
                    className={
                      l.startsWith('---')
                        ? 'pt-1 font-display text-[11px] font-bold text-[#5ec2e6]'
                        : l.startsWith('⚡')
                          ? 'font-semibold text-[#f0cb7f]'
                          : l.startsWith('🏆')
                            ? 'font-bold text-emerald-400'
                            : l.startsWith('💀')
                              ? 'font-bold text-rose-400'
                              : ''
                    }
                  >
                    {l}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Graveyard / Exile Zone Viewer Modal */}
          {zoneViewer && arena.seats[zoneViewer.seatId] && (
            <div
              onClick={() => setZoneViewer(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#111620] p-4 shadow-2xl"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-white">
                    {zoneViewer.zone === 'GRAVEYARD' ? 'Cemitério' : 'Exílio'} de{' '}
                    {arena.seats[zoneViewer.seatId].name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setZoneViewer(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {(() => {
                  const list =
                    zoneViewer.zone === 'GRAVEYARD'
                      ? arena.seats[zoneViewer.seatId].graveyard
                      : arena.seats[zoneViewer.seatId].exile;
                  if (list.length === 0) {
                    return (
                      <p className="py-6 text-center text-xs text-slate-400">
                        Zona vazia.
                      </p>
                    );
                  }
                  return (
                    <div className="grid max-h-96 grid-cols-3 gap-2.5 overflow-y-auto sm:grid-cols-5">
                      {list.map((gid, i) => {
                        const c = CARDS_BY_ID.get(extractCardId(gid));
                        if (!c) return null;
                        const isOwnGy =
                          zoneViewer.seatId === 'PLAYER' &&
                          zoneViewer.zone === 'GRAVEYARD' &&
                          !arena.winnerTeam;
                        const fbCost = isOwnGy ? getFlashbackCost(arena, 'PLAYER', c) : null;
                        const ueCost = isOwnGy ? parseUnearthCost(c) : null;
                        const escInfo = isOwnGy ? parseEscapeCost(c) : null;
                        return (
                          <div key={`${gid}-${i}`} className="flex flex-col gap-1">
                            <RealMtgCard card={c} size="small" />
                            {fbCost && (
                              <button
                                type="button"
                                onClick={() => castFlashback(i, c)}
                                className="rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-indigo-500"
                              >
                                Recap. {fbCost}
                              </button>
                            )}
                            {ueCost && (
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('SPELL');
                                  setArena(arenaCastFromGraveyardSmart(arena, 'PLAYER', i, 'UNEARTH'));
                                }}
                                className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-rose-500"
                              >
                                Desent. {ueCost}
                              </button>
                            )}
                            {escInfo && (
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('SPELL');
                                  setArena(arenaCastFromGraveyardSmart(arena, 'PLAYER', i, 'ESCAPE'));
                                }}
                                className="rounded bg-amber-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-amber-500"
                              >
                                Escap. {escInfo.manaCost}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {arena?.winnerTeam && showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <div className="game-surface-gold w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[10px] p-5 text-center shadow-2xl space-y-4">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-xl ${
                arena.winnerTeam === 'A'
                  ? 'border-[#e8be6c] bg-gradient-to-b from-[#3d2d12] to-[#1a1308]'
                  : 'border-rose-400 bg-gradient-to-b from-rose-950 to-[#14070b]'
              }`}
            >
              {arena.winnerTeam === 'A' ? (
                <Trophy className="h-8 w-8 text-[#f2cf84]" />
              ) : (
                <Shield className="h-8 w-8 text-rose-400" />
              )}
            </div>

            <div>
              <p
                className={`font-mono text-[10px] font-bold uppercase tracking-[0.22em] ${
                  arena.winnerTeam === 'A'
                    ? 'text-[#f2cf84]'
                    : 'text-rose-400'
                }`}
              >
                {arena.winnerTeam === 'A' ? 'Duelo Encerrado' : 'Fim da Partida'}
              </p>
              <h2
                className={`mt-0.5 font-display text-2xl font-extrabold ${
                  arena.winnerTeam === 'A' ? 'text-[#f6e4ba]' : 'text-rose-200'
                }`}
              >
                {arena.winnerTeam === 'A'
                  ? storyChapter
                    ? `Vitória — Cap. ${storyChapter.chapterNumber}`
                    : 'VITÓRIA!'
                  : 'DERROTA'}
              </h2>
              <p className="mt-1 font-readable text-xs text-slate-300">
                Turnos: {arena.turn} · Formato: {arena.format} ·{' '}
                {DIFFICULTY_CONFIGS[arena.difficulty].label} · Sua Vida:{' '}
                {arena.seats.PLAYER.life} HP
                {seriesState && seriesState.format !== 'BO1' && (
                  <>
                    {' '}
                    · <strong className="text-cyan-300">{getSeriesLabel(seriesState.format)}</strong>{' '}
                    (Jogo {seriesState.currentGame} · Placar:{' '}
                    {seriesState.playerWins + (arena.winnerTeam === 'A' ? 1 : 0)} ×{' '}
                    {seriesState.opponentWins + (arena.winnerTeam === 'A' ? 0 : 1)})
                  </>
                )}
              </p>

              {/* MD3 / MD5 Next Game + Sideboard Trigger */}
              {seriesState &&
                seriesState.format !== 'BO1' &&
                seriesState.playerWins + (arena.winnerTeam === 'A' ? 1 : 0) <
                  seriesState.winsNeeded &&
                seriesState.opponentWins + (arena.winnerTeam === 'A' ? 0 : 1) <
                  seriesState.winsNeeded && (
                  <div className="mt-3 flex justify-center">
                    <GameButton
                      variant="primary"
                      size="md"
                      onClick={() => {
                        const playerWonGame = arena.winnerTeam === 'A';
                        const nextPWins =
                          seriesState.playerWins + (playerWonGame ? 1 : 0);
                        const nextOWins =
                          seriesState.opponentWins + (playerWonGame ? 0 : 1);
                        const aiSwap = computeAiSideboardSwap(
                          seriesState.opponentMainIds,
                          seriesState.opponentSideboardIds,
                          seriesState.playerMainIds,
                          !playerWonGame
                        );
                        setSeriesState({
                          ...seriesState,
                          playerWins: nextPWins,
                          opponentWins: nextOWins,
                          currentGame: seriesState.currentGame + 1,
                          opponentMainIds: aiSwap.nextMainIds,
                          opponentSideboardIds: aiSwap.nextSideboardIds,
                          aiSideboardNote: aiSwap.summaryPt,
                        });
                        setShowSideboardModal(true);
                      }}
                    >
                      Ir para Sideboard & Jogo {seriesState.currentGame + 1} (
                      {seriesState.playerWins + (arena.winnerTeam === 'A' ? 1 : 0)}×
                      {seriesState.opponentWins + (arena.winnerTeam === 'A' ? 0 : 1)})
                    </GameButton>
                  </div>
                )}
            </div>

            {/* Post-Duel Compact Highlights Summary */}
            <div className="grid grid-cols-3 gap-2 rounded-[7px] border border-[#6f5322]/45 bg-black/45 p-2.5 text-center">
              <div>
                <p className="font-mono text-[10px] text-slate-400">Dano Causado</p>
                <p className="font-display text-sm font-bold text-[#f2cf84]">
                  {arena.highlights.damageDealtByPlayer}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] text-slate-400">Triggers</p>
                <p className="font-display text-sm font-bold text-[#5ec2e6]">
                  {arena.highlights.triggersFired}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] text-slate-400">Eliminações</p>
                <p className="font-display text-sm font-bold text-rose-400">
                  {arena.highlights.eliminations}
                </p>
              </div>
            </div>

            {/* Expandable Last Plays ("Ver Últimos Lances") */}
            {showLastPlays && (
              <div className="game-parchment-dark max-h-48 overflow-y-auto rounded-[6px] p-3 text-left font-mono text-[11px] leading-relaxed text-slate-200">
                <p className="mb-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-[#f2cf84]">
                  Últimos lances ({Math.min(18, arena.log.length)} de{' '}
                  {arena.log.length})
                </p>
                {arena.log.slice(-18).map((line, i) => (
                  <div
                    key={i}
                    className="border-b border-white/[0.04] py-0.5 last:border-b-0"
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}

            {arena.winnerTeam === 'A' && storyChapter && (
              <div className="space-y-2 rounded-[7px] border border-[#c99a45]/35 bg-black/45 p-3 text-left">
                {storyChapter.postDuelDialogue &&
                  storyChapter.postDuelDialogue.length > 0 && (
                    <div className="space-y-1.5 border-b border-white/[0.08] pb-2">
                      {storyChapter.postDuelDialogue.map((dl, idx) => (
                        <p
                          key={idx}
                          className="font-readable text-xs leading-snug text-slate-200"
                        >
                          <span className="font-display font-bold text-[#f0cb7f]">
                            {dl.speakerName}:{' '}
                          </span>
                          &ldquo;{dl.line}&rdquo;
                        </p>
                      ))}
                    </div>
                  )}
                <p className="font-readable text-xs leading-relaxed text-emerald-300">
                  {storyChapter.victoryEpilogue}
                </p>
              </div>
            )}

            {isCareerMode && careerResult && (
              <div
                className={`space-y-2 rounded-[7px] border p-3 text-xs ${
                  careerResult.won
                    ? 'border-emerald-400/45 bg-emerald-950/30'
                    : 'border-rose-500/45 bg-rose-950/30'
                }`}
              >
                <p
                  className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold ${
                    careerResult.won ? 'text-[#f2cf84]' : 'text-rose-300'
                  }`}
                >
                  {careerResult.won ? (
                    <>
                      <Coins className="h-4 w-4" />+{careerResult.goldGained} Gold
                      na carreira
                    </>
                  ) : (
                    <>Derrota — prêmio 0 Gold · Taxa {careerResult.goldSpent}G não
                    reembolsada</>
                  )}
                </p>
                {careerResult.postMatchEvent && (
                  <p className="text-slate-300">
                    <strong>{careerResult.postMatchEvent.label}:</strong>{' '}
                    {careerResult.postMatchEvent.description}
                    {careerResult.postMatchEvent.goldDelta > 0
                      ? ` (+${careerResult.postMatchEvent.goldDelta}G)`
                      : ''}
                  </p>
                )}
                {careerResult.trophy && (
                  <p className="font-semibold text-[#f6dc9c]">
                    🏆 Troféu conquistado: {careerResult.trophy.label}
                  </p>
                )}
                {claimMsg && (
                  <p className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {claimMsg}
                  </p>
                )}
              </div>
            )}

            {!isCareerMode && arena.winnerTeam === 'A' && (
              <div className="space-y-2 rounded-[7px] border border-[#c99a45]/40 bg-black/45 p-3 text-xs">
                <p className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#f2cf84]">
                  <Coins className="h-4 w-4" />+
                  {storyChapter
                    ? storyChapter.rewardGold
                    : Math.round(
                        arena.primaryOpponent.rewardGold *
                          DIFFICULTY_CONFIGS[arena.difficulty].rewardMultiplier *
                          (arena.format === 'FFA4'
                            ? 1.5
                            : arena.format === '2V2'
                              ? 1.25
                              : 1)
                      )}{' '}
                  Gold
                </p>
                <p className="font-mono text-xs font-bold text-sky-300">
                  +{arena.format === 'FFA4' || arena.difficulty >= 5 ? 2 : 1}{' '}
                  Ticket(s) de Booster Virtual (resgate em Mercado → Boosters!)
                </p>
                {claimMsg && (
                  <p className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {claimMsg}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-2">
              {isTowerMode && (
                <Link
                  href="/tower"
                  onClick={() => playSfx('PORTAL')}
                  className="inline-flex items-center gap-1.5 rounded-lg border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg hover:brightness-110"
                >
                  {arena.winnerTeam === 'A'
                    ? '🔥 Voltar à Torre (Draft & Loja)'
                    : '🔥 Voltar à Torre'}
                </Link>
              )}
              {isDraftMode && (
                <Link
                  href="/draft"
                  onClick={() => playSfx('PORTAL')}
                  className="inline-flex items-center gap-1.5 rounded-lg border-b-[3px] border-[#0369a1] bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-lg hover:brightness-110"
                >
                  📦 Voltar à Mesa de Draft
                </Link>
              )}
              {isCareerMode && (
                <Link
                  href="/career"
                  onClick={() => playSfx('PORTAL')}
                  className="inline-flex items-center gap-1.5 rounded-lg border-b-[3px] border-[#166534] bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#15803d] px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#052e16] shadow-lg hover:brightness-110"
                >
                  🏆 Voltar ao Circuito
                </Link>
              )}
              {!isCareerMode && arena.winnerTeam === 'A' && !arena.bountyClaimed && (
                <GameButton
                  variant="primary"
                  size="sm"
                  onClick={handleClaimVictory}
                >
                  <Coins className="h-3.5 w-3.5" />
                  Resgatar
                </GameButton>
              )}
              <GameButton
                variant="secondary"
                size="sm"
                onClick={() => setShowLastPlays((v) => !v)}
              >
                <ScrollText className="h-3.5 w-3.5" />
                {showLastPlays ? 'Ocultar Lances' : 'Ver Últimos Lances'}
              </GameButton>
              <GameButton
                variant="primary"
                size="sm"
                disabled={coachLoading}
                onClick={async () => {
                  playSfx('CLICK');
                  setCoachLoading(true);
                  try {
                    const res = await fetch('/api/ai-coach', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        won: arena.winnerTeam === 'A',
                        opponentName: arena.primaryOpponent.name,
                        difficulty: arena.difficulty,
                        format: arena.format,
                        turns: arena.turn,
                        playerFinalLife: arena.seats.PLAYER.life,
                        damageDealt: arena.highlights.damageDealtByPlayer,
                        damageTaken: arena.highlights.damageTakenByPlayer,
                        playerDeckName: activeDeck?.name ?? 'Deck Ativo',
                        logLines: arena.log,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setCoachReport(data);
                    }
                  } finally {
                    setCoachLoading(false);
                  }
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {coachLoading ? 'Analisando...' : 'Coach IA'}
              </GameButton>
              <GameButton
                variant="arcane"
                size="sm"
                onClick={async () => {
                  const text = formatDuelLogForAi({
                    id: 'live',
                    finishedAt: new Date().toISOString(),
                    won: arena.winnerTeam === 'A',
                    format: arena.format,
                    difficulty: arena.difficulty,
                    turns: arena.turn,
                    opponentName: arena.primaryOpponent.name,
                    playerDeckName: activeDeck?.name ?? 'Vanguarda de Perim',
                    playerFinalLife: arena.seats.PLAYER.life,
                    damageDealt: arena.highlights.damageDealtByPlayer,
                    damageTaken: arena.highlights.damageTakenByPlayer,
                    triggersFired: arena.highlights.triggersFired,
                    eliminations: arena.highlights.eliminations,
                    logLines: arena.log,
                  });
                  try {
                    await navigator.clipboard.writeText(text);
                    setEndLogCopied(true);
                    window.setTimeout(() => setEndLogCopied(false), 2000);
                  } catch {
                    // ignore clipboard errors
                  }
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                {endLogCopied ? 'Log Copiado!' : 'Copiar Log p/ IA'}
              </GameButton>
              <GameButton
                variant="ghost"
                size="sm"
                onClick={() => setShowHistoryModal(true)}
              >
                <History className="h-3.5 w-3.5" />
                Histórico
              </GameButton>
              {!isCareerMode && (
                <GameButton
                  variant="secondary"
                  size="sm"
                  onClick={startArenaMatch}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Revanche
                </GameButton>
              )}
              <GameButton
                variant="ghost"
                size="sm"
                onClick={() => setShowModal(false)}
              >
                Fechar
              </GameButton>
            </div>

            {coachReport && (
              <div className="space-y-2.5 rounded-lg border border-sky-400/40 bg-[#081320]/90 p-3 text-left text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold uppercase tracking-wider text-sky-300">
                    🧠 Análise Tática — Coach {coachReport.provider.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCoachReport(null)}
                    className="text-[10px] text-slate-400 hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
                <p className="font-readable text-slate-200">
                  {coachReport.summary}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded border border-emerald-500/30 bg-emerald-950/30 p-2">
                    <p className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                      Pontos Fortes
                    </p>
                    <ul className="mt-1 space-y-1 text-[11px] text-slate-200">
                      {coachReport.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-amber-500/30 bg-amber-950/30 p-2">
                    <p className="font-mono text-[10px] font-bold uppercase text-amber-300">
                      Onde Melhorar
                    </p>
                    <ul className="mt-1 space-y-1 text-[11px] text-slate-200">
                      {coachReport.mistakes.map((m, i) => (
                        <li key={i}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-sky-500/30 bg-sky-950/30 p-2">
                    <p className="font-mono text-[10px] font-bold uppercase text-sky-300">
                      Dicas de Deck
                    </p>
                    <ul className="mt-1 space-y-1 text-[11px] text-slate-200">
                      {coachReport.deckTips.map((t, i) => (
                        <li key={i}>• {t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showHistoryModal && (
        <DuelHistoryModal
          history={duelHistory}
          onClose={() => setShowHistoryModal(false)}
          onClear={clearDuelHistory}
        />
      )}

      {/* Persistent Live Combat Arrows (Selected Attackers, Declared Attackers, Assigned Blockers) */}
      {combatArrows.length > 0 && (
        <svg
          className="pointer-events-none fixed inset-0 z-40 h-screen w-screen overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <marker
              id="combat-arrow-attack"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb923c" />
            </marker>
            <marker
              id="combat-arrow-declared"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
            </marker>
            <marker
              id="combat-arrow-block"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
          </defs>
          {combatArrows.map((arrow) => {
            const dx = arrow.toX - arrow.fromX;
            const dy = arrow.toY - arrow.fromY;
            const midX = (arrow.fromX + arrow.toX) / 2 + (Math.abs(dx) < 40 ? 28 : 0);
            const midY = (arrow.fromY + arrow.toY) / 2 - Math.min(54, Math.abs(dy) * 0.18 + 18);
            const stroke =
              arrow.kind === 'BLOCK'
                ? '#38bdf8'
                : arrow.kind === 'ATTACK_DECLARED'
                  ? '#f43f5e'
                  : '#fb923c';
            const markerEnd =
              arrow.kind === 'BLOCK'
                ? 'url(#combat-arrow-block)'
                : arrow.kind === 'ATTACK_DECLARED'
                  ? 'url(#combat-arrow-declared)'
                  : 'url(#combat-arrow-attack)';
            return (
              <path
                key={arrow.id}
                d={`M ${arrow.fromX} ${arrow.fromY} Q ${midX} ${midY} ${arrow.toX} ${arrow.toY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={arrow.kind === 'BLOCK' ? '3.5' : '4'}
                strokeDasharray={arrow.kind === 'ATTACK_PREVIEW' ? '9 6' : undefined}
                strokeLinecap="round"
                markerEnd={markerEnd}
                opacity="0.92"
                className={
                  arrow.kind === 'BLOCK'
                    ? 'drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]'
                    : 'drop-shadow-[0_0_12px_rgba(251,146,60,0.88)]'
                }
              />
            );
          })}
        </svg>
      )}

      {/* Live Drag-to-Attack Aiming Arrow Overlay */}
      {dragAttack &&
        Math.hypot(
          dragAttack.currX - dragAttack.fromX,
          dragAttack.currY - dragAttack.fromY
        ) > 12 && (
          <svg
            className="pointer-events-none fixed inset-0 z-50 h-screen w-screen overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="drag-attack-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0 1 L 10 5 L 0 9 z"
                  fill={dragAttack.hoverSeatId ? '#fb923c' : '#f2cf84'}
                />
              </marker>
            </defs>
            <path
              d={`M ${dragAttack.fromX} ${dragAttack.fromY} Q ${(dragAttack.fromX + dragAttack.currX) / 2} ${Math.min(dragAttack.fromY, dragAttack.currY) - 60} ${dragAttack.currX} ${dragAttack.currY}`}
              fill="none"
              stroke={dragAttack.hoverSeatId ? '#fb923c' : '#f2cf84'}
              strokeWidth="4"
              strokeDasharray="8 6"
              strokeLinecap="round"
              markerEnd="url(#drag-attack-arrow)"
              className="drop-shadow-[0_0_12px_rgba(251,146,60,0.9)]"
            />
          </svg>
        )}

      {/* MD3 / MD5 Between-Games Sideboard Modal */}
      {showSideboardModal && seriesState && arena && (
        <SideboardModal
          seriesFormat={seriesState.format}
          nextGameNumber={seriesState.currentGame}
          playerWins={seriesState.playerWins}
          opponentWins={seriesState.opponentWins}
          opponentName={arena.primaryOpponent.name}
          aiSideboardNote={seriesState.aiSideboardNote}
          initialMainIds={seriesState.playerMainIds}
          initialSideboardIds={seriesState.playerSideboardIds}
          onConfirm={(nextMainIds, nextSbIds) => {
            setSeriesState({
              ...seriesState,
              playerMainIds: nextMainIds,
              playerSideboardIds: nextSbIds,
            });
            setShowSideboardModal(false);
            const nextGame = createArenaDuel({
              format: arena.format,
              difficulty: arena.difficulty,
              startingLifeMode:
                mtgFormat === 'COMMANDER' || mtgFormat === 'CASUAL'
                  ? lifeMode
                  : 'STANDARD',
              playerCommanderId: activeDeck?.commanderCardId,
              playerDeckCardIds: nextMainIds,
              primaryOpponent: arena.primaryOpponent,
              activeLocation:
                arena.rulesMode === 'OFFICIAL_MTG' ? null : activeLocation,
              playerGearId:
                arena.rulesMode === 'OFFICIAL_MTG' ? undefined : selectedGear?.id,
              mode: arena.mode,
              rulesMode: arena.rulesMode,
              mtgFormat: arena.mtgFormat,
              requireCoinFlip: true,
              customOpponents:
                seriesState.opponentMainIds.length >= 15
                  ? [
                      {
                        id: arena.primaryOpponent.id,
                        name: arena.primaryOpponent.name,
                        title: arena.primaryOpponent.title,
                        scryfallPortraitName: 'Jace, the Mind Sculptor',
                        aiProfile: arena.primaryOpponent.aiProfile,
                        avatarTint: '#fb7185',
                        commanderCardId: arena.seats.AI_1?.commanderCardId ?? 'sheoldred-apocalypse',
                        deckCardIds: seriesState.opponentMainIds,
                      },
                    ]
                  : undefined,
            });
            nextGame.log = [
              `🏆 [${getSeriesLabel(seriesState.format)} · Jogo ${seriesState.currentGame} · Placar ${seriesState.playerWins}×${seriesState.opponentWins}] ${seriesState.aiSideboardNote ?? ''}`,
              ...nextGame.log,
            ];
            defeatLoggedRef.current = false;
            setBottomSelectedIds([]);
            setSelectedAttackers([]);
            setSelectedBlockerId(null);
            setPlayerBlockPairs([]);
            setClaimMsg(null);
            setArena(nextGame);
          }}
        />
      )}
      {/* Interactive Modal Spell Picker (Escolha um — • ...) */}
      {pendingModalSpell && arena && (
        <div
          className="fixed inset-0 z-[84] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setPendingModalSpell(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-amber-400/70 bg-[#090e1a]/98 p-4 shadow-[0_24px_65px_rgba(0,0,0,0.92)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  ⚡ Mágica Modal — Escolha Um
                </p>
                <h3 className="font-display text-base font-extrabold text-white">
                  {pendingModalSpell.card.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingModalSpell(null)}
                className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
              >
                Cancelar
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {pendingModalSpell.modes.map((m, idx) => {
                const isCounter = m.actions.some((a) => a.kind === 'COUNTER_SPELL');
                const hasEnemyOnStack = arena.stack.some(
                  (s) => s.kind !== 'ABILITY' && s.controller !== 'PLAYER' && !s.countered
                );
                const disabled = isCounter && !hasEnemyOnStack;
                return (
                  <button
                    key={`${m.label}_${idx}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (disabled) return;
                      const modeTargetKind = getArenaSpellTargetKind(
                        pendingModalSpell.card,
                        { modeIndex: idx, rulesMode: arena.rulesMode }
                      );
                      if (modeTargetKind !== 'NONE') {
                        playSfx('CLICK');
                        setPendingTarget({
                          kind: 'SPELL',
                          cardInstanceId: pendingModalSpell.handId,
                          card: pendingModalSpell.card,
                          allowFace:
                            modeTargetKind === 'ENEMY_CREATURE_OR_FACE' ||
                            modeTargetKind === 'ENEMY_PLAYER',
                          allowFriendlyCreature:
                            modeTargetKind === 'FRIENDLY_CREATURE',
                          chosenModeIndex: idx,
                          graveyardIndex: pendingModalSpell.graveyardIndex,
                        });
                        setPendingModalSpell(null);
                        return;
                      }
                      playSfx('SPELL');
                      setArena(
                        pendingModalSpell.graveyardIndex !== undefined
                          ? arenaCastFromGraveyardSmart(
                              arena,
                              'PLAYER',
                              pendingModalSpell.graveyardIndex,
                              'FLASHBACK',
                              undefined,
                              idx
                            )
                          : arenaPushSpellToStackSmart(
                              arena,
                              'PLAYER',
                              pendingModalSpell.handId,
                              undefined,
                              idx
                            )
                      );
                      setPendingModalSpell(null);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      disabled
                        ? 'cursor-not-allowed border-white/10 bg-white/5 opacity-45'
                        : 'cursor-pointer border-amber-400/45 bg-amber-500/10 hover:border-amber-300 hover:bg-amber-500/20'
                    }`}
                  >
                    <p className="font-display text-xs font-extrabold text-amber-200">
                      • {m.label}
                      {disabled ? ' (sem mágica inimiga na pilha)' : ''}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-200">
                      {m.text}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Scry / Surveil Modal (Vidência N / Vigiar N) */}
      {arena?.pendingScry &&
        arena.pendingScry.seatId === 'PLAYER' &&
        (() => {
          const scry = arena.pendingScry!;
          const isSurveil = scry.kind === 'SURVEIL';
          return (
            <div className="fixed inset-0 z-[83] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-2xl rounded-2xl border border-sky-400/70 bg-[#090e1a]/98 p-4 sm:p-5 shadow-[0_28px_80px_rgba(0,0,0,0.95)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-sky-300">
                      🔮 {isSurveil ? 'Vigiar' : 'Vidência'} {scry.cardIds.length} ·{' '}
                      {scry.sourceCardName}
                    </p>
                    <h3 className="font-display text-base font-extrabold text-white">
                      Escolha onde colocar o topo do grimório
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('SPELL');
                      setArena(arenaResolveScry(arena, scryDecisions));
                      setScryDecisions({});
                    }}
                    className="rounded-lg border border-sky-300/70 bg-sky-500/25 px-4 py-2 font-display text-xs font-extrabold text-sky-100 hover:bg-sky-500/40"
                  >
                    ✓ Confirmar{scry.drawAfter ? ` e Comprar ${scry.drawAfter}` : ''}
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  {scry.cardIds.map((cid, idx) => {
                    const card = CARDS_BY_ID.get(extractCardId(cid));
                    if (!card) return null;
                    const choice = scryDecisions[idx] ?? 'TOP';
                    const imgUrl = getScryfallCardImageUrl(card.id, 'normal');
                    return (
                      <div
                        key={`${cid}_${idx}`}
                        data-hover-card-id={card.id}
                        className="flex w-[148px] flex-col overflow-hidden rounded-xl border border-white/20 bg-[#0d1424]"
                      >
                        <div className="relative aspect-[488/680] w-full bg-[#090d16]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgUrl ?? MTG_CARD_BACK_SVG}
                            alt={card.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1 p-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setScryDecisions((prev) => ({ ...prev, [idx]: 'TOP' }))
                            }
                            className={`rounded py-1 font-mono text-[10px] font-black ${
                              choice === 'TOP'
                                ? 'bg-sky-500 text-white'
                                : 'bg-white/10 text-slate-300 hover:bg-white/20'
                            }`}
                          >
                            ⬆️ Topo
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setScryDecisions((prev) => ({
                                ...prev,
                                [idx]: isSurveil ? 'GRAVEYARD' : 'BOTTOM',
                              }))
                            }
                            className={`rounded py-1 font-mono text-[10px] font-black ${
                              choice !== 'TOP'
                                ? 'bg-amber-500 text-[#0a0d13]'
                                : 'bg-white/10 text-slate-300 hover:bg-white/20'
                            }`}
                          >
                            {isSurveil ? '⚰️ Cem.' : '⬇️ Fundo'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Interactive Opponent Hand Reveal Modal (Thoughtseize, Duress, Zero, Deep-Cavern Bat, Peek, etc.) */}
      {arena?.pendingHandReveal &&
        arena.pendingHandReveal.viewerSeatId === 'PLAYER' &&
        (() => {
          const rev = arena.pendingHandReveal!;
          const targetSeat = arena.seats[rev.targetSeatId];
          if (!targetSeat) return null;
          const handEntries = targetSeat.hand.map((hid, idx) => {
            const card = CARDS_BY_ID.get(extractCardId(hid));
            const eligible = card
              ? isCardEligibleForHandReveal(card, rev.action)
              : false;
            return { hid, idx, card, eligible };
          });
          const hasAnyEligible = handEntries.some((e) => e.eligible);
          const actionVerb =
            rev.action === 'EXILE_NONLAND'
              ? 'exilar'
              : rev.action === 'REVEAL_ONLY'
                ? 'observar'
                : 'fazer descartar';
          const filterLabel =
            rev.action === 'DISCARD_NONCREATURE_NONLAND'
              ? 'não-criatura e não-terreno'
              : 'não-terreno';

          return (
            <div className="fixed inset-0 z-[82] flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm">
              <div className="w-full max-w-4xl rounded-2xl border border-amber-400/70 bg-[#090e1a]/98 p-4 sm:p-5 shadow-[0_28px_80px_rgba(0,0,0,0.95)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                      👁️ Mão Revelada · {rev.sourceCardName}
                    </p>
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
                      Mão de {targetSeat.name} ({targetSeat.hand.length}{' '}
                      {targetSeat.hand.length === 1 ? 'carta' : 'cartas'})
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {rev.action === 'REVEAL_ONLY'
                        ? 'Observe todas as cartas na mão do oponente e clique em Continuar.'
                        : hasAnyEligible
                          ? `Clique em 1 carta ${filterLabel} para ${actionVerb}${rev.lifeLossOnPick ? ` (você perde ${rev.lifeLossOnPick} HP)` : ''}.`
                          : `Nenhuma carta ${filterLabel} na mão do oponente. Clique em Continuar.`}
                    </p>
                  </div>
                  {(rev.optional || rev.action === 'REVEAL_ONLY' || !hasAnyEligible) && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setArena(arenaResolveHandReveal(arena, null));
                      }}
                      className="rounded-lg border border-amber-300/60 bg-amber-500/20 px-3.5 py-2 font-display text-xs font-bold text-amber-100 hover:bg-amber-500/35"
                    >
                      {rev.action === 'REVEAL_ONLY' || !hasAnyEligible
                        ? '✓ Continuar'
                        : 'Não escolher (Continuar)'}
                    </button>
                  )}
                </div>

                <div className="mt-4 flex max-h-[60vh] flex-wrap justify-center gap-3 overflow-y-auto py-1">
                  {handEntries.map(({ hid, idx, card, eligible }) => {
                    if (!card) return null;
                    const imgUrl = getScryfallCardImageUrl(card.id, 'normal');
                    return (
                      <button
                        key={`${hid}_${idx}`}
                        type="button"
                        data-hover-card-id={card.id}
                        disabled={!eligible}
                        onClick={() => {
                          if (!eligible) return;
                          playSfx('SPELL');
                          setArena(arenaResolveHandReveal(arena, idx));
                        }}
                        className={`group relative flex w-[132px] sm:w-[154px] flex-col overflow-hidden rounded-xl border-2 bg-[#0d1424] text-left transition-all ${
                          eligible
                            ? 'cursor-pointer border-amber-400/85 shadow-[0_0_22px_rgba(251,191,36,0.35)] hover:-translate-y-1.5 hover:border-rose-400 hover:shadow-[0_0_26px_rgba(244,63,94,0.65)]'
                            : 'cursor-default border-white/15 opacity-75'
                        }`}
                      >
                        <div className="relative aspect-[488/680] w-full bg-[#090d16]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgUrl ?? MTG_CARD_BACK_SVG}
                            alt={card.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                          <span className="truncate font-display text-[11px] font-bold text-white">
                            {card.name}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-black uppercase ${
                              eligible
                                ? rev.action === 'EXILE_NONLAND'
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'bg-white/10 text-slate-400'
                            }`}
                          >
                            {eligible
                              ? rev.action === 'EXILE_NONLAND'
                                ? 'Exilar'
                                : 'Descartar'
                              : card.type === 'LAND'
                                ? 'Terreno'
                                : 'Ver'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Floating Equipment Target Selection Banner */}
      {pendingEquip && arena && (
        <div className="fixed left-1/2 top-16 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full border border-sky-400/75 bg-[#071525]/95 px-4 py-2 text-xs font-display font-bold text-sky-100 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md">
          <span>
            ⚔️ Clique na criatura para equipar{' '}
            <strong className="text-[#f6dc9c]">{pendingEquip.cardName}</strong>
          </span>
          <button
            type="button"
            onClick={() => setPendingEquip(null)}
            className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Activated Ability Quick Picker (complex cards with multiple abilities) */}
      {abilityMenu && arena && (() => {
        const menuPerm = arena.seats.PLAYER.battlefield.find(
          (p) => p.instanceId === abilityMenu.permId
        );
        const allAbilities = parseCardActivatedAbilities(abilityMenu.card);
        return (
          <AbilityActionMenu
            card={abilityMenu.card}
            abilities={allAbilities}
            anchor={{ x: abilityMenu.x, y: abilityMenu.y }}
            isAffordable={(ab) =>
              Boolean(menuPerm) &&
              arenaCanAffordActivatedAbility(arena, 'PLAYER', menuPerm!, ab)
            }
            onClose={() => setAbilityMenu(null)}
            onSelect={(ab) => {
              setAbilityMenu(null);
              if (!menuPerm) return;
              if (ab.targetMode === 'NONE') {
                playSfx('SPELL');
                setArena(
                  arenaActivateCardAbilitySmart(
                    arena,
                    'PLAYER',
                    menuPerm.instanceId,
                    ab
                  )
                );
              } else {
                playSfx('CLICK');
                setPendingTarget({
                  kind: 'ACTIVATED_ABILITY',
                  permId: menuPerm.instanceId,
                  card: abilityMenu.card,
                  ability: ab,
                  allowFace: ab.targetMode === 'ANY_TARGET',
                });
              }
            }}
          />
        );
      })()}

      {/* Interactive Planeswalker Loyalty Ability Picker Modal */}
      {pendingPlaneswalker && arena && (
        <div
          className="fixed inset-0 z-[76] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setPendingPlaneswalker(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-amber-400/65 bg-[#0b101c]/96 p-4 shadow-[0_24px_65px_rgba(0,0,0,0.9)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Habilidades de Lealdade (1× por turno)
                </p>
                <h3 className="font-display text-base font-extrabold text-white">
                  {pendingPlaneswalker.card.name}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300/70 bg-gradient-to-b from-rose-900 to-black px-2.5 py-1 font-display text-xs font-black text-amber-100">
                  <span className="text-amber-300">◈</span>
                  {pendingPlaneswalker.loyalty}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingPlaneswalker(null)}
                  className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  Fechar
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {pendingPlaneswalker.abilities.map((ab) => {
                const canPay =
                  ab.costDelta >= 0 ||
                  pendingPlaneswalker.loyalty >= Math.abs(ab.costDelta);
                const isPlus = ab.costDelta >= 0;
                return (
                  <button
                    key={`${ab.mode}-${ab.costLabel}`}
                    type="button"
                    disabled={!canPay}
                    onClick={() => {
                      activateLoyaltyAbility(
                        pendingPlaneswalker.permId,
                        pendingPlaneswalker.card,
                        ab
                      );
                      setPendingPlaneswalker(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
                      isPlus
                        ? 'border-emerald-400/45 bg-emerald-950/35 hover:border-emerald-300 hover:bg-emerald-900/45'
                        : 'border-rose-400/45 bg-rose-950/35 hover:border-rose-300 hover:bg-rose-900/45'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border font-display text-sm font-black shadow ${
                        isPlus
                          ? 'border-emerald-300/70 bg-emerald-600/30 text-emerald-200'
                          : 'border-rose-300/70 bg-rose-600/30 text-rose-200'
                      }`}
                    >
                      {ab.costLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-xs font-bold text-white">
                        {ab.title}
                      </p>
                      <p className="mt-0.5 font-readable text-[11px] leading-snug text-slate-300">
                        {ab.description}
                      </p>
                      {!canPay && (
                        <p className="mt-0.5 font-mono text-[9.5px] font-bold text-rose-300">
                          Lealdade insuficiente (precisa de {Math.abs(ab.costDelta)})
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Ultra-Fast MTG Arena Style Floating Mana Orb Wheel right above the clicked land */}
      {pendingManaPicker && arena && (
        <div
          className="fixed inset-0 z-[75]"
          onClick={() => setPendingManaPicker(null)}
        >
          <div
            style={{
              left: pendingManaPicker.x,
              top: pendingManaPicker.y,
            }}
            onClick={(e) => e.stopPropagation()}
            className="fixed -translate-x-1/2 -translate-y-full flex items-center gap-2 rounded-full border border-[#d6a954]/80 bg-[#080d17]/95 px-2.5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.9)] backdrop-blur-md animate-in zoom-in-95 duration-100"
          >
            {pendingManaPicker.colors.map((color) => {
              const ringMap: Record<ManaColor, string> = {
                W: 'border-amber-200/80 bg-amber-100/15 hover:bg-amber-100/35 hover:shadow-[0_0_16px_rgba(253,230,138,0.75)]',
                U: 'border-sky-400/85 bg-sky-500/20 hover:bg-sky-400/40 hover:shadow-[0_0_16px_rgba(56,189,248,0.8)]',
                B: 'border-purple-400/85 bg-purple-900/45 hover:bg-purple-700/60 hover:shadow-[0_0_16px_rgba(192,132,252,0.8)]',
                R: 'border-rose-400/85 bg-rose-500/20 hover:bg-rose-500/40 hover:shadow-[0_0_16px_rgba(251,113,133,0.8)]',
                G: 'border-emerald-400/85 bg-emerald-500/20 hover:bg-emerald-500/40 hover:shadow-[0_0_16px_rgba(52,211,153,0.8)]',
                C: 'border-slate-400/80 bg-slate-500/20 hover:bg-slate-400/35',
              };
              return (
                <button
                  key={color}
                  type="button"
                  title={`${pendingManaPicker.cardName}: +${color}`}
                  onClick={() => {
                    playSfx('MANA');
                    setArena((cur) =>
                      cur
                        ? arenaTapMana(cur, 'PLAYER', pendingManaPicker.permId, color)
                        : cur
                    );
                    setPendingManaPicker(null);
                  }}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 active:scale-95 ${ringMap[color]}`}
                >
                  <MtgManaIcon color={color} size="lg" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
