'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BookOpen,
  ChevronDown,
  Copy,
  Crosshair,
  Crown,
  FastForward,
  History,
  Info,
  Lock,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  ScrollText,
  Settings2,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Undo2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_CARDS,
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
  canPayWardToo,
  arenaCanCrewVehicle,
  arenaCastCommanderSmart,
  canCastCommanderSmart,
  getCommanderMaxX,
  arenaExecuteSingleAiStep,
  arenaFastForwardAiTurns,
  arenaGetNextClassLevel,
  arenaLevelUpClassSmart,
  arenaCastFromGraveyardSmart,
  arenaPushSpellToStackSmart,
  arenaActivateZoneAbilitySmart,
  getAbilityMaxX,
  getSpellMaxX,
  getHandPlayMaxX,
  arenaStepStack,
  arenaCastAdventurerSmart,
  arenaUseHandPlaySmart,
  canCastAdventurer,
  getHandPlayBlock,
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
  getCurrentDraftRound,
  getPlayerDraftDeckCardIds,
  loadDraftState,
  recordDraftMatchResult,
} from '@/engine/boosterDraft';
import {
  collectCareerPrizes,
  getCareerEventTerms,
  getCareerRoundEventId,
  getCareerSeasonView,
  getCareerTourEvent,
  getCareerTourView,
  getCareerTowerEvent,
  getCareerTowerProgress,
  getCareerWeekendEvent,
  resolveCareerMatch,
  startCareerEvent,
} from '@/engine/career';
import { loadCareerSave, saveCareerSave } from '@/engine/career/careerStorage';
import type { CareerMatchResolveResult } from '@/engine/career/careerTypes';
import { getCareerAiProfile } from '@/engine/career/careerOpponents';
import { buildCareerTableDeck, getCareerTableMates } from '@/engine/career/careerTableDeck';
import { getFightLevel } from '@/engine/commanderBrackets';
import { getCareerPartner } from '@/engine/career/careerCast';
import { CareerResultPanel } from '@/components/career/CareerResultPanel';
import { DuelResult } from '@/components/duel/DuelResult';
import { getColorsMana } from '@/components/ui/manaTheme';
import { getBestTitle } from '@/engine/mastery';
import {
  DIFFICULTY_CONFIGS,
  arenaActivateAbility,
  arenaActivateLoyalty,
  arenaActivateToken,
  arenaActivateTowerModifier,
  arenaAsksBeforeDamage,
  arenaAssignBlockers,
  arenaAutoTapAll,
  hasFlashSpeedForSeat,
  arenaChooseTriggerTarget,
  entersWithoutTarget,
  doorCost,
  getHandPlays,
  waitsToTap,
  lockedDoors,
  getTriggerTargetChoice,
  arenaBeginCombat,
  castCostBlock,
  hasCastCostChoice,
  paysLifeX,
  describeCastCost,
  getSpellModeChoices,
  getSpellScript,
  getSpellTargets,
  zoneAbilityBlock,
  type SpellModeChoice,
  isLegalAbilityTarget,
  type HandPlay,
  arenaCanAttack,
  arenaAbilityCostBlock,
  describeCostPicks,
  arenaForcedAttackers,
  arenaHasKeyword,
  arenaMaxBlockers,
  arenaTowerAbilityBlock,
  arenaTowerCastBlock,
  arenaWardCost,
  getAbilityTargets,
  isPermanentCurrentlyCreature,
  makeCostStub,
  NO_ABILITY_TAX,
  arenaCanBlock,
  arenaCanTapMana,
  describeEquip,
  equipOffers,
  equipTargets,
  crewCost,
  canCastSpellAtTarget,
  spellReachesOwnSide,
  cardFromZone,
  getEscapeCost,
  getTopPlay,
  LIBRARY_TOP,
  zoneCastCost,
  getFlashbackCost,
  getYardCard,
  getLoyaltyAbilityTargets,
  getLoyaltyTextPt,
  loyaltyAbilityHasTarget,
  arenaChooseSmartBlockers,
  arenaChooseStartingOrder,
  arenaCrewVehicle,
  arenaCycleCard,
  arenaDeclareAttackers,
  arenaLandsAllowed,
  arenaMaxAttackers,
  arenaEquipArtifact,
  arenaMeetsAbilityTiming,
  canUseLoyaltyNow,
  arenaFlipCoin,
  arenaGetEffectiveStats,
  arenaEndTurn,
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
  manaColorsOf,
  arenaPlayYardLand,
  canPlayYardLand,
  getFilterOutputs,
  getManaFilter,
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
import { yardLands } from '@/engine/tableRules';
import {
  getUnsupportedAbilities,
  makeAbilityCostCard,
  parseCardActivatedAbilities,
  getZoneAbilities,
  type ParsedActivatedAbility,
  permanentAbilities,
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
  hasStation,
  getTransformActivationCost,
  parseUnearthCost,
} from '@/engine/mtgAdvancedMechanics';
import { extractCardId, type DuelPhase } from '@/engine/duelTypes';
import { getTotalMana } from '@/engine/rules';
import {
  MTG_CARD_BACK_SVG,
  getCharacterPortraitUrl,
  getScryfallCardImageUrl,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from '@/engine/haptics';
import {
  STORY_CHAPTERS_BY_ID,
  STORY_EXPANSIONS,
} from '@/engine/storyCampaign';
import { getNextStoryChapterId } from '@/engine/story/storyProgress';
import { CUPS_BY_ID, getCupRound } from '@/engine/tournament';
import {
  MTG_FORMATS,
  MTG_FORMATS_BY_ID,
  filterDeckIdsForFormat,
  getDeckFormatIssue,
  type MtgFormatId,
} from '@/engine/formats';
import { requestLlmBossDecision } from '@/engine/llmBossClient';
import { getRankedStatus } from '@/engine/ranked';
import type { CardDef, ManaColor, NpcDef, ScanInstance } from '@/engine/types';
import { PixelArtBadge } from '@/components/pixel/PixelArtBadge';
import { ArenaInspectOverlay } from '@/components/duel/ArenaInspectOverlay';
import { LessonEnd, LessonPanel } from './LessonPanel';
import { LESSON_DONE_KEY, createLesson, lessonLearned, lessonTip, type LessonTopic } from '@/engine/lesson';
import { ChoiceDialog, type ChoiceAnswer } from './ChoiceDialog';
import { ArenaPermanentTile } from '@/components/duel/ArenaPermanentTile';
import { HandPlaySheet, type HandPlayOption } from '@/components/duel/HandPlaySheet';
import { LoyaltySheet } from '@/components/duel/LoyaltyUi';
import { XValuePicker } from '@/components/duel/XValuePicker';
import { ManaText } from '@/components/duel/ManaText';
import { TowerEffectsPanel, TowerRulesReveal } from '@/components/duel/TowerEffectsPanel';
import { getAbilityDisplay, getManaAbilityLabel, getRulesLines } from '@/engine/abilityText';
import { PhaseTrack, TurnBanner, TurnClock } from './DuelHud';
import { DEFAULT_TURN_LIMIT, TURN_LIMITS, arenaActForSlowPlayer, playerClock } from '@/engine/turnClock';
import { useBattlefieldMotion } from './useBattlefieldMotion';
import { AbilityActionMenu, type AbilityPromptAction } from '@/components/duel/AbilityActionMenu';
import {
  PlaymatBackdrop,
  getPlaymatThemeForSeat,
  type PlaymatTheme,
} from '@/components/duel/PlaymatBackdrop';
import { CombatStageFx } from '@/components/duel/CombatStageFx';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { DuelLobby } from '@/components/duel/DuelLobby';
import { TokenArtsProvider, tokenArtsOf } from '@/components/duel/TokenArts';
import type { TokenChoices } from '@/engine/tokenCatalog';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { CoinFlipOverlay } from '@/components/duel/CoinFlipOverlay';
import { MulliganOverlay } from '@/components/duel/MulliganOverlay';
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

/** A spell being cast: each answer (mode, X, target) is added until nothing is left to ask. */
interface SpellCast {
  handId: string;
  card: CardDef;
  /** Set when casting from the graveyard with Flashback. */
  graveyardIndex?: number;
  yardKind?: 'FLASHBACK' | 'ESCAPE';
  /** Set when it is an Adventure, Evoke, kicker and the like. */
  play?: HandPlay;
  modeIndex?: number;
  xValue?: number;
}

/** What is waiting for the player to say how much X is. */
type PendingX = { max: number; card: CardDef } & (
  | { kind: 'SPELL'; cast: SpellCast }
  | { kind: 'COMMANDER' }
  | { kind: 'ABILITY'; permId: string; zone?: { index: number }; ability: ParsedActivatedAbility }
  | { kind: 'CYCLING'; handId: string; play: HandPlay }
  | { kind: 'LOYALTY'; permId: string; ability: PlaneswalkerAbilityOption }
);

const TURN_LIMIT_KEY = 'scanforge-turn-seconds';

type PendingTarget =
  | {
      kind: 'SPELL';
      cardInstanceId: string;
      card: CardDef;
      allowFace: boolean;
      allowOwnFace?: boolean;
      allowFriendlyCreature?: boolean;
      chosenModeIndex?: number;
      xValue?: number;
      /** Set when casting from the graveyard with Flashback. */
      graveyardIndex?: number;
      yardKind?: 'FLASHBACK' | 'ESCAPE';
      /** Set when it is an Adventure, Evoke and the like. */
      play?: HandPlay;
    }
  | {
      /** A "when this enters, ... target" of the player, waiting on the stack. */
      kind: 'TRIGGER';
      itemId: string;
      card: CardDef;
      targets: ArenaTarget[];
      optional: boolean;
      allowFace: boolean;
    }
  | {
      kind: 'LOYALTY';
      permId: string;
      card: CardDef;
      ability: PlaneswalkerAbilityOption;
      targets: ArenaTarget[];
      allowFace: boolean;
      xValue?: number;
    }
  | {
      kind: 'ACTIVATED_ABILITY';
      permId: string;
      /** The card is in the hand or the graveyard, at this place. */
      zone?: { index: number };
      xValue?: number;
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
  tokenArts?: TokenChoices;
  equippedInfo?: string | null;
  textSide?: 'left' | 'right';
  /** Set when inspecting a card of the player's hand on a phone: the sheet offers to play it. */
  handId?: string;
  /** Opened by holding the card: stays until closed. */
  pinned?: boolean;
}

const ABILITY_PILL_TONE =
  'bg-gradient-to-b from-[#2c3547] to-[#10151f] !border-[#f2cf84] text-[#fdf3d7]';

/** What a mana source offers: single colors, or for a filter land {C} and the pairs it can pay for. */
function manaPickerOptions(arena: ArenaDuelState, perm: ArenaPermanent, producible: ManaColor[]) {
  const card = getArenaPermanentCardDef(perm);
  if (!card || !getManaFilter(card)) return { colors: producible };
  return { colors: producible.filter((c) => c === 'C'), pairs: getFilterOutputs(arena, perm) };
}

export function DuelBoard() {
  const searchParams = useSearchParams();
  const qNpcId = searchParams.get('npcId');
  const qRegionId = searchParams.get('regionId');
  const qArchetypeId = searchParams.get('archetypeId');
  const qStars = Number(searchParams.get('stars') || 0);
  const qFormat = searchParams.get('format') as ArenaFormat | null;
  const qMtgFormat = searchParams.get('mtgFormat') as MtgFormatId | null;
  const router = useRouter();
  const qStoryChapterId = searchParams.get('storyChapterId');
  const qRanked = searchParams.get('ranked') === '1';
  const isCupMode = searchParams.get('cupMode') === '1';
  const isDraftMode = searchParams.get('draftMode') === '1';
  const isCareerMode = searchParams.get('careerMode') === '1';
  const careerSignatureCardId = useMemo(() => {
    if (!isCareerMode) return null;
    const saved = loadCareerSave();
    const entries = Object.entries(saved?.cardWins ?? {})
      .filter(([, w]) => w > 0)
      .sort((a, b) => b[1] - a[1]);
    for (const [id] of entries) {
      const c = CARDS_BY_ID.get(id);
      if (c && c.type !== 'LAND') return id;
    }
    return null;
  }, [isCareerMode]);
  const isAutoStart = searchParams.get('autostart') === '1';
  const isLesson = searchParams.get('learn') === '1';
  const [learned, setLearned] = useState<LessonTopic[]>([]);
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
  const defeatedNpcIds = useGameStore((state) => state.defeatedNpcIds);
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
    if (qStoryChapterId) return 'LEGACY';
    if (qMtgFormat && qMtgFormat !== 'CASUAL' && MTG_FORMATS_BY_ID.has(qMtgFormat)) return qMtgFormat;
    return 'STANDARD';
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
  const [pendingModalSpell, setPendingModalSpell] = useState<(SpellCast & { modes: SpellModeChoice[] }) | null>(null);
  const [pendingX, setPendingX] = useState<PendingX | null>(null);
  /** Looking at the table before answering what an effect asks. */
  const [choiceHidden, setChoiceHidden] = useState(false);

  const [arena, setArena] = useState<ArenaDuelState | null>(null);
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
    hoverPlaneswalkerId?: string | null;
  } | null>(null);
  const dragAttackRef = useRef<{
    permId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverSeatId: SeatId | null;
    hoverPlaneswalkerId?: string | null;
  } | null>(null);
  dragAttackRef.current = dragAttack;
  /** Drag-to-block (MTG Arena style): pull from your untapped blocker directly onto an enemy attacker. */
  const [dragBlock, setDragBlock] = useState<{
    blockerId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverAttackerId: string | null;
  } | null>(null);
  const dragBlockRef = useRef<{
    blockerId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverAttackerId: string | null;
  } | null>(null);
  dragBlockRef.current = dragBlock;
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
  const [pendingChoice, setPendingTarget] = useState<PendingTarget | null>(null);
  const [handSheet, setHandSheet] = useState<{ card: CardDef; options: HandPlayOption[] } | null>(null);
  // The player's own trigger on top of the stack asks for its target before anything resolves.
  const triggerTarget = useMemo<PendingTarget | null>(() => {
    const choice = arena && !arena.winnerTeam ? getTriggerTargetChoice(arena, 'PLAYER') : null;
    return choice
      ? { kind: 'TRIGGER', ...choice, allowFace: choice.targets.some((t) => t.face && t.seatId !== 'PLAYER') }
      : null;
  }, [arena]);
  const pendingTarget = triggerTarget ?? pendingChoice;
  const stepStack = () => {
    if (!triggerTarget) setArena((cur) => (cur ? arenaStepStack(cur) : cur));
  };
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
    /** Filter lands: the pairs to choose from. */
    pairs?: ManaColor[][];
    x: number;
    y: number;
  } | null>(null);
  const [abilityPrompt, setAbilityPrompt] = useState<{
    permId: string;
    cardName: string;
    actions: AbilityPromptAction[];
  } | null>(null);
  // The offered actions belong to one game state; any change makes them stale.
  useEffect(() => setAbilityPrompt(null), [arena]);
  const closeAbilityPrompt = useCallback(() => setAbilityPrompt(null), []);
  const [pendingPlaneswalker, setPendingPlaneswalker] = useState<{
    permId: string;
    seatId: SeatId;
  } | null>(null);
  const closePlaneswalker = useCallback(() => setPendingPlaneswalker(null), []);
  // Read from the live table, so the sheet never offers an outdated loyalty total.
  const openPlaneswalker = (() => {
    if (!pendingPlaneswalker || !arena) return null;
    const { permId, seatId } = pendingPlaneswalker;
    const perm = arena.seats[seatId]?.battlefield.find((p) => p.instanceId === permId);
    const card = perm && getArenaPermanentCardDef(perm);
    const loyalty = perm?.counters?.loyalty ?? 0;
    if (!perm || !card || loyalty <= 0) return null;
    const blocked =
      seatId !== 'PLAYER'
        ? `De ${arena.seats[seatId].name}. Ataque para baixar a lealdade.`
        : !canUseLoyaltyNow(arena, perm)
          ? 'Já usou uma habilidade neste turno.'
          : arena.activeSeatId !== 'PLAYER' || (arena.phase !== 'MAIN_1' && arena.phase !== 'MAIN_2') || arena.stack.length > 0
            ? 'Só na sua fase principal, com a pilha vazia.'
            : undefined;
    return { permId, card, loyalty, blocked, abilities: getPlaneswalkerAbilities(card, arena.rulesMode) };
  })();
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
  const [llmPendingTurn, setLlmPendingTurn] = useState<string | null>(null);
  const [llmBossBanner, setLlmBossBanner] = useState<{
    source: 'LLM' | 'LOCAL_FALLBACK';
    provider?: 'deepseek' | 'gemini' | 'openai' | 'openrouter' | 'local';
    text: string;
  } | null>(null);
  /** What the last win brought, outside the career. */
  const [spoils, setSpoils] = useState<string[]>([]);
  const [playedCup, setPlayedCup] = useState(false);
  const [secretToast, setSecretToast] = useState<string | null>(null);
  const [zoneViewer, setZoneViewer] = useState<{
    seatId: SeatId;
    zone: 'GRAVEYARD' | 'EXILE';
  } | null>(null);

  const [autoPrefs, setAutoPrefs] = useState<AutomationPrefs>(DEFAULT_AUTOMATION_PREFS);
  const [turnLimit, setTurnLimit] = useState<number>(DEFAULT_TURN_LIMIT);
  useEffect(() => {
    const saved = Number(localStorage.getItem(TURN_LIMIT_KEY) ?? DEFAULT_TURN_LIMIT);
    if ((TURN_LIMITS as readonly number[]).includes(saved)) setTurnLimit(saved);
  }, []);
  /** Time the rival has already used in this turn. */
  const rivalSpentRef = useRef({ key: '', ms: 0 });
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
  const motionLayerRef = useRef<HTMLDivElement | null>(null);
  const [showAutomation, setShowAutomation] = useState(false);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  /** Snapshots before manual mana taps so Z / ↩ can cleanly untap accidental land taps (MTG Arena style). */
  const [manaUndoStack, setManaUndoStack] = useState<ArenaDuelState[]>([]);
  useEffect(() => {
    setHapticsOn(isHapticsEnabled());
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      // ignore unsupported fullscreen on iOS Safari
    }
  };

  const applyManualManaTap = (updater: (cur: ArenaDuelState) => ArenaDuelState) => {
    setArena((cur) => {
      if (!cur) return cur;
      const next = updater(cur);
      if (next !== cur) {
        setManaUndoStack((prev) => [...prev.slice(-9), cur]);
      }
      return next;
    });
  };

  const undoManaTap = () => {
    setManaUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      playSfx('CLICK');
      triggerHaptic('tap');
      setArena(restored);
      return prev.slice(0, -1);
    });
  };

  // Clear mana undo snapshots whenever turn, phase, stack, or hand changes (cannot undo past real game actions)
  useEffect(() => {
    setManaUndoStack([]);
  }, [arena?.turn, arena?.phase, arena?.stack.length, arena?.seats.PLAYER.hand.length]);

  // Only one layout is mounted at a time, so each permanent has a single tile.
  // A phone on its side uses the wide layout in a shorter version (see the board/short variants).
  const [isWide, setIsWide] = useState(true);
  /** Room for four mats side by side. */
  const [fitsFour, setFitsFour] = useState(true);
  const isDesktop = isWide && (fitsFour || !arena || arena.format === '1V1');
  // Smart Auto-Focus on mobile multiplayer: automatically focus the rival currently taking their turn or attacking you!
  useEffect(() => {
    if (!arena || isDesktop || arena.format === '1V1') return;
    if (arena.activeSeatId !== 'PLAYER' && !arena.seats[arena.activeSeatId]?.eliminated) {
      setMobileFocusSeatId(arena.activeSeatId);
    }
  }, [arena?.activeSeatId, arena?.phase, arena?.format, isDesktop]); // eslint-disable-line react-hooks/exhaustive-deps
  const [isShort, setIsShort] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    const short = window.matchMedia('(orientation: landscape) and (max-height: 500px)');
    const wide = window.matchMedia('(min-width: 768px)');
    const four = window.matchMedia('(min-width: 1024px) and (min-height: 501px)');
    const touch = window.matchMedia('(hover: none)');
    const sync = () => {
      setIsShort(short.matches);
      setIsWide(wide.matches || short.matches);
      setFitsFour(four.matches);
      setIsTouch(touch.matches);
    };
    sync();
    const all = [short, wide, four, touch];
    all.forEach((mq) => mq.addEventListener('change', sync));
    return () => all.forEach((mq) => mq.removeEventListener('change', sync));
  }, []);
  // Fingers fire mouse events too: on touch, cards open by tap or long press only.
  const hoverCard = (info: HoveredCardInfo | null) => {
    if (isTouch || handDragRef.current) return;
    setHoveredCard((prev) => (prev?.pinned ? prev : info));
  };
  const [playedDeckName, setPlayedDeckName] = useState('Deck');
  const [showTowerEffects, setShowTowerEffects] = useState(false);
  // Opens by itself when the anomaly drops.
  const anomalyId = arena?.towerModifiers?.slot3?.modifierId;
  const hasTableEffects = Boolean(arena?.towerModifiers?.enabled);
  useEffect(() => setShowTowerEffects(Boolean(anomalyId)), [anomalyId]);
  /** The rules of the table are a surprise: they turn over only when the first turn is about to start. */
  const [rulesSeen, setRulesSeen] = useState(false);
  const beforeFirstTurn = !arena || arena.coinFlip.status !== 'DONE' || arena.mulligan.status !== 'DONE';
  useEffect(() => {
    if (beforeFirstTurn) setRulesSeen(false);
  }, [beforeFirstTurn]);
  const isRevealingRules = hasTableEffects && !beforeFirstTurn && !rulesSeen && !arena?.winnerTeam;
  const handPlayRef = useRef(new Map<string, { label: string; reason?: string; play: () => void }>());
  /** Touch-only MTG Arena hand drawer: expands over bottom edge without covering the battlefield. */
  const [handExpanded, setHandExpanded] = useState(false);
  const [selectedHandId, setSelectedHandId] = useState<string | null>(null);
  const handExpandedRef = useRef(false);
  handExpandedRef.current = handExpanded;
  const isTouchRef = useRef(false);
  isTouchRef.current = isTouch;
  /** One finger or the mouse button held on a card: becomes a drag, horizontal hand scrub, or long press. */
  const pressRef = useRef<{ pointerId: number; x: number; y: number; timer: number; handId: string | null; read: boolean; mode: 'idle' | 'scrub' | 'drag' } | null>(null);
  const [handDrag, setHandDrag] = useState<{ handId: string; ready: boolean } | null>(null);
  const handDragRef = useRef<{ handId: string; ready: boolean; handTop: number; x: number; y: number } | null>(null);
  const dragGhostRef = useRef<HTMLDivElement>(null);
  /** Where a dragged spell was dropped; the target step picks it up if it is a legal target. */
  const dropTargetRef = useRef<{ handId: string; spot: string } | null>(null);
  const [dropNotice, setDropNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isTouch) {
      setHandExpanded(false);
      setSelectedHandId(null);
    }
  }, [isTouch]);

  useEffect(() => {
    if (pendingTarget || handSheet || pendingModalSpell || pendingX || arena?.pendingHandReveal || arena?.pendingScry || arena?.winnerTeam) {
      setHandExpanded(false);
      setSelectedHandId(null);
    }
  }, [pendingTarget, handSheet, pendingModalSpell, pendingX, arena?.pendingHandReveal, arena?.pendingScry, arena?.winnerTeam]);

  useEffect(() => {
    if (!selectedHandId || !arena) return;
    if (!arena.seats.PLAYER.hand.includes(selectedHandId)) {
      setSelectedHandId(arena.seats.PLAYER.hand[0] ?? null);
      if (arena.seats.PLAYER.hand.length === 0) setHandExpanded(false);
    }
  }, [arena, selectedHandId]);

  /** Live target highlighting while dragging a targeted spell out of the hand. */
  const dragAimSpell = useMemo(() => {
    if (!arena || !handDrag?.ready) return null;
    const entry = handPlayRef.current.get(handDrag.handId);
    if (!entry || entry.reason) return null;
    const card = CARDS_BY_ID.get(extractCardId(handDrag.handId));
    if (!card || card.type === 'LAND') return null;
    const kind = getArenaSpellTargetKind(card, { rulesMode: arena.rulesMode });
    if (kind === 'NONE') return null;
    return {
      card,
      allowFace:
        kind === 'ENEMY_CREATURE_OR_FACE' ||
        kind === 'ENEMY_PLAYER' ||
        canCastSpellAtTarget(arena, 'PLAYER', card, { seatId: targetSeatId, face: true }),
      allowOwnFace: canCastSpellAtTarget(arena, 'PLAYER', card, { seatId: 'PLAYER', face: true }),
      allowFriendlyCreature:
        kind === 'FRIENDLY_CREATURE' || kind === 'ANY_CREATURE' || kind === 'SCRIPT',
    };
  }, [arena, handDrag, targetSeatId]);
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
      const playerDelta = updates.PLAYER?.delta ?? 0;
      if (playerDelta <= -4) triggerHaptic('heavy');
      else if (playerDelta !== 0) triggerHaptic('play');
      setLifeFlash((old) => ({ ...old, ...updates }));
      // Not cancelled by the next state change: `ts` already protects newer flashes.
      window.setTimeout(() => {
        setLifeFlash((old) => {
          const next = { ...old };
          for (const k of Object.keys(updates) as SeatId[]) {
            if (next[k]?.ts === updates[k]?.ts) delete next[k];
          }
          return next;
        });
      }, 1150);
    }
  }, [arena]);

  // Automatic LIFO Stack ("A Pilha") resolution (MTG Arena style: pauses only when the player has a possible response!)
  useEffect(() => {
    if (!arena || arena.winnerTeam || arena.stack.length === 0) return;
    if (autoPrefs.holdPriority || triggerTarget) return;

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
      setArena((cur) => (cur ? arenaStepStack(cur) : cur));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    arena,
    triggerTarget,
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

  // Evaluate which official formats the player's COMPLETE active deck can legally play!
  const deckFormatEligibility = useMemo(() => {
    const entries = activeDeck?.entries ?? [];
    return MTG_FORMATS.map((f) => {
      const reason = getDeckFormatIssue(entries, f.id, activeDeck?.commanderCardId);
      return { format: f, legal: !reason, reason };
    });
  }, [activeDeck]);

  const eligibleFormats = useMemo(
    () => deckFormatEligibility.filter((s) => s.legal),
    [deckFormatEligibility]
  );

  // Auto-select a legal format whenever the user switches deck so they never enter an illegal format
  useEffect(() => {
    if (storyChapter || isDraftMode || isCareerMode) return;
    const currentIsLegal = eligibleFormats.some((e) => e.format.id === mtgFormat);
    if (!currentIsLegal && eligibleFormats.length > 0) {
      const priority: MtgFormatId[] = [
        'STANDARD',
        'PAUPER',
        'MODERN',
        'LEGACY',
        'COMMANDER',
      ];
      const best =
        priority.find((pid) => eligibleFormats.some((e) => e.format.id === pid)) ??
        eligibleFormats[0].format.id;
      setMtgFormat(best);
    }
  }, [activeDeck?.id, eligibleFormats, isCareerMode, mtgFormat, storyChapter, isDraftMode]);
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

    const findEnemyPlaneswalkerAtPoint = (x: number, y: number): { seatId: SeatId; permId: string } | null => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const pid = el.closest('[data-perm-id]')?.getAttribute('data-perm-id');
        if (!pid) continue;
        for (const sid of validEnemies) {
          const p = arena.seats[sid]?.battlefield.find((b) => b.instanceId === pid);
          const c = p && getArenaPermanentCardDef(p);
          if (p && c && isPlaneswalkerCard(c) && (p.counters?.loyalty ?? 0) > 0) {
            return { seatId: sid, permId: p.instanceId };
          }
        }
      }
      return null;
    };

    const handleMove = (e: PointerEvent) => {
      const cur = dragAttackRef.current;
      if (!cur) return;
      if (Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY) > 10) {
        e.preventDefault();
      }
      const pwHit = findEnemyPlaneswalkerAtPoint(e.clientX, e.clientY);
      const foundSeat = pwHit?.seatId ?? findSeatAtPoint(e.clientX, e.clientY);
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
              hoverPlaneswalkerId: pwHit?.permId ?? null,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragAttackRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY);
      const minDist = arena.phase === 'MAIN_1' ? 36 : 18;
      if (dist > minDist) {
        suppressClickAfterDragRef.current = true;
        window.setTimeout(() => {
          suppressClickAfterDragRef.current = false;
        }, 140);
        const pwHit = findEnemyPlaneswalkerAtPoint(e.clientX, e.clientY);
        const dropSeat = pwHit?.seatId ?? findSeatAtPoint(e.clientX, e.clientY);
        if (dropSeat) {
          playSfx('ATTACK');
          setTargetSeatId(dropSeat);
          // If player dragged a ready creature directly from MAIN_1, smoothly enter Combat!
          if (arena.activeSeatId === 'PLAYER' && arena.phase === 'MAIN_1') {
            setArena((prev) =>
              prev && prev.phase === 'MAIN_1'
                ? arenaBeginCombat({
                    ...prev,
                    log: [
                      ...prev.log,
                      `⚔️ Combate: atacante direcionado para ${prev.seats[dropSeat]?.name}.`,
                    ],
                  })
                : prev
            );
          }
          setSelectedAttackers((prev) =>
            prev.includes(cur.permId) || prev.length >= arenaMaxAttackers(arena, 'PLAYER') ? prev : [...prev, cur.permId]
          );
          setPlaneswalkerAttacks((prev) => {
            const next = { ...prev };
            if (pwHit) next[cur.permId] = pwHit.permId;
            else delete next[cur.permId];
            return next;
          });
        } else {
          // Dropped back on own side -> deselect attacker if it was selected
          setSelectedAttackers((prev) => prev.filter((id) => id !== cur.permId));
          setPlaneswalkerAttacks((prev) => {
            const next = { ...prev };
            delete next[cur.permId];
            return next;
          });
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

  // MTG Arena Drag-to-Block: pull from your untapped blocker directly onto an enemy attacker!
  const dragBlockPermId = dragBlock?.blockerId ?? null;
  useEffect(() => {
    if (!dragBlockPermId || !arena || arena.phase !== 'COMBAT_DECLARE_BLOCKERS') return;
    const blockerPerm = arena.seats.PLAYER.battlefield.find((p) => p.instanceId === dragBlockPermId);
    const atkSeat = arena.seats[arena.activeSeatId];
    if (!blockerPerm || !atkSeat) return;

    const findLegalAttackerAtPoint = (x: number, y: number): string | null => {
      const samplePoints: Array<[number, number]> = [[x, y], [x, y - 16]];
      for (const [px, py] of samplePoints) {
        for (const el of document.elementsFromPoint(px, py)) {
          const pid = el.closest('[data-perm-id]')?.getAttribute('data-perm-id');
          if (!pid || !arena.combat.attackers.includes(pid)) continue;
          const atkPerm = atkSeat.battlefield.find((p) => p.instanceId === pid);
          if (atkPerm && arenaCanBlock(blockerPerm, atkPerm, arena)) return pid;
        }
      }
      return null;
    };

    const handleMove = (e: PointerEvent) => {
      const cur = dragBlockRef.current;
      if (!cur) return;
      if (Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY) > 10) {
        e.preventDefault();
      }
      const hoverAttackerId = findLegalAttackerAtPoint(e.clientX, e.clientY);
      setDragBlock((prev) =>
        prev ? { ...prev, currX: e.clientX, currY: e.clientY, hoverAttackerId } : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragBlockRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.fromX, e.clientY - cur.fromY);
      if (dist > 18) {
        suppressClickAfterDragRef.current = true;
        window.setTimeout(() => {
          suppressClickAfterDragRef.current = false;
        }, 140);
        const dropAttacker = findLegalAttackerAtPoint(e.clientX, e.clientY);
        if (dropAttacker) {
          playSfx('CLICK');
          const limit = arenaMaxBlockers(arena, 'PLAYER');
          setPlayerBlockPairs((prev) => {
            const without = prev.filter((b) => b.blockerId !== cur.blockerId);
            if (without.length >= limit) return prev;
            return [...without, { attackerId: dropAttacker, blockerId: cur.blockerId }];
          });
          setSelectedBlockerId(null);
        } else {
          // Dropped back on own side -> unassign this blocker
          setPlayerBlockPairs((prev) => prev.filter((b) => b.blockerId !== cur.blockerId));
          setSelectedBlockerId(null);
        }
      }
      setDragBlock(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [arena, dragBlockPermId]);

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

      // Start and end short of the centres, so arrows never hide a life total or P/T.
      const trimmed = (from: { x: number; y: number }, to: { x: number; y: number }) => {
        const dist = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const cut = Math.min(46, dist * 0.25);
        const ux = ((to.x - from.x) / dist) * cut;
        const uy = ((to.y - from.y) / dist) * cut;
        return { fromX: from.x + ux, fromY: from.y + uy, toX: to.x - ux, toY: to.y - uy };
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
            const pwId = planeswalkerAttacks[aid];
            const from = centerOf(`[data-perm-id="${aid}"]`);
            const to = (pwId && centerOf(`[data-perm-id="${pwId}"]`)) || targetCenter;
            if (!from) continue;
            next.push({
              id: `atk-preview-${aid}`,
              kind: 'ATTACK_PREVIEW',
              ...trimmed(from, to),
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
            const pwId = arena.combat.planeswalkerTargets?.[aid];
            const from = centerOf(`[data-perm-id="${aid}"]`);
            const to = (pwId && centerOf(`[data-perm-id="${pwId}"]`)) || defCenter;
            if (!from) continue;
            next.push({
              id: `atk-decl-${aid}`,
              kind: 'ATTACK_DECLARED',
              ...trimmed(from, to),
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
          ...trimmed(from, to),
        });
      }

      setCombatArrows(next);
    };

    const rafId = window.requestAnimationFrame(computeArrows);
    // Attackers step forward when chosen: aim again once they are in place.
    const settleId = window.setTimeout(computeArrows, 260);
    window.addEventListener('resize', computeArrows);
    window.addEventListener('scroll', computeArrows, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleId);
      window.removeEventListener('resize', computeArrows);
      window.removeEventListener('scroll', computeArrows, true);
    };
  }, [arena, selectedAttackers, playerBlockPairs, targetSeatId]);

  useEffect(() => {
    if (
      !arena ||
      arena.winnerTeam ||
      arena.coinFlip.status !== 'DONE' ||
      arena.mulligan.status !== 'DONE'
    ) {
      return;
    }
    if (arena.activeSeatId === 'PLAYER') {
      llmTurnGuidanceRef.current = null;
      setLlmPendingTurn(null);
      return;
    }
    const turnKey = `${arena.turn}_${arena.activeSeatId}`;
    if (llmTauntTurnRef.current === turnKey) return;
    llmTauntTurnRef.current = turnKey;
    llmTurnGuidanceRef.current = null;
    setLlmPendingTurn(turnKey);

    const releaseTimer = window.setTimeout(() => {
      setLlmPendingTurn((cur) => (cur === turnKey ? null : cur));
    }, 1800);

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
    })
      .then((res) => {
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
      })
      .finally(() => {
        window.clearTimeout(releaseTimer);
        setLlmPendingTurn((cur) => (cur === turnKey ? null : cur));
      });
  }, [arena, storyChapter, isRankedMode]);

  const resolveCareerOutcome = (won: boolean, turns: number, life: number) => {
    const careerSave = loadCareerSave();
    if (!careerSave?.pendingMatch) return;
    const resolved = resolveCareerMatch(careerSave, { won, turns, life });
    saveCareerSave(resolved.save);
    setCareerResult(resolved);
  };

  useEffect(() => {
    if (!arena?.winnerTeam) return;
    if (isLesson) {
      // It teaches: no gold, no history, no defeat.
      playSfx(arena.winnerTeam === 'A' ? 'VICTORY' : 'DEFEAT');
      if (arena.winnerTeam === 'A') localStorage.setItem(LESSON_DONE_KEY, '1');
      return;
    }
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
        playerDeckName: playedDeckName,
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
      if (isFirstTimeLogging) {
        if (isCareerMode) {
          resolveCareerOutcome(true, arena.turn, arena.seats.PLAYER.life);
        } else {
          collectVictory();
          if (isDraftMode) {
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
        if (isFirstTimeLogging) resolveCareerOutcome(false, arena.turn, arena.seats.PLAYER.life);
      } else {
        const rNpc = findRegionNpcById(arena.primaryOpponent.id);
        recordDuelDefeat(arena.primaryOpponent.id, Boolean(rNpc?.isRival));
        if (isDraftMode && isFirstTimeLogging) {
          recordDraftMatchResult(false);
        } else if (isRankedMode && !storyChapter && isFirstTimeLogging) {
          recordRankedResult(false);
        }
      }
    }
  }, [
    playedDeckName,
    addDuelHistory,
    arena,
    isCareerMode,
    isDraftMode,
    isLesson,
    isRankedMode,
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
        : activeDraftMatch && draftState
          ? getPlayerDraftDeckCardIds(draftState)
          : buildPlayerDeckIds();

    // Outside the career every card may be used: the deck goes to the table exactly as built.
    // Only the story, which opens with any deck, completes one that is not legal yet.
    const deckCardIds =
      storyChapter && getDeckFormatIssue(activeDeck?.entries ?? [], 'LEGACY')
        ? filterDeckIdsForFormat(rawDeckCardIds, 'LEGACY')
        : rawDeckCardIds;

    const resolvedMtgFormat: MtgFormatId =
      activeCareer && careerPending
        ? careerPending.mtgFormat
        : activeDraftMatch
          ? 'CASUAL'
          : mtgFormat;

    const effectiveOpponent = activeDraftMatch
        ? {
            ...primaryOpponent,
            id: activeDraftMatch.bot.id,
            name: activeDraftMatch.bot.name,
            title: `${activeDraftMatch.round.stageLabel}, draft`,
            aiProfile: activeDraftMatch.bot.aiProfile,
            deckCardIds: activeDraftMatch.bot.builtDeckCardIds,
            rewardGold: 100,
          }
        : activeCareer && careerPending?.opponent
          ? (() => {
              const ref = careerPending.opponent;
              return {
                ...primaryOpponent,
                id: ref.id,
                name: ref.name,
                title: ref.title,
                aiProfile: getCareerAiProfile(ref.style),
                ...buildCareerTableDeck(ref, careerPending.mtgFormat),
                rewardGold: careerPending.rewardGold,
              };
            })()
        : primaryOpponent;

    // Team and four player tables: every seat brings a deck of the level the event announced.
    const careerMates =
      activeCareer && careerPending?.opponent && careerPending.arenaFormat !== '1V1'
        ? getCareerTableMates(careerPending.opponent, careerPending.mtgFormat, careerSave ? getCareerPartner(careerSave) : undefined)
        : null;

    const fresh = storyChapter
      ? createStoryArenaDuel({
          chapter: storyChapter,
          playerDeckCardIds: deckCardIds,
          playerTokenArts: activeDeck?.tokenArts,
          startingLifeMode: 'STANDARD',
          requireCoinFlip: true,
        })
      : createArenaDuel({
          format:
            activeCareer && careerPending
              ? careerPending.arenaFormat
              : activeDraftMatch || activeCupRound || isRankedMode
                ? '1V1'
                : format,
          difficulty: activeCareer && careerPending
            ? careerPending.difficulty
            : activeDraftMatch
              ? activeDraftMatch.round.difficulty
              : isRankedMode
                ? rankedStatus.aiDifficultyStars
                : difficulty,
          startingLifeMode: resolvedMtgFormat === 'COMMANDER' ? 'COMMANDER_40' : 'STANDARD',
          playerCommanderId:
            activeCareer && careerSave
              ? careerSave.deck.commanderCardId
              : resolvedMtgFormat === 'COMMANDER'
                ? activeDeck?.commanderCardId
                : undefined,
          playerDeckCardIds: deckCardIds,
          playerTokenArts: activeCareer && careerSave ? careerSave.deck.tokenArts : activeDeck?.tokenArts,
          primaryOpponent: effectiveOpponent,
          customAlly: careerMates?.ally,
          customOpponents: careerMates ? [undefined, ...careerMates.rivals] : undefined,
          activeLocation: null,
          mode: activeCupRound ? 'CUP' : 'FREE',
          mtgFormat: resolvedMtgFormat,
          tableEffects: activeCareer ? careerPending?.tableEffects : undefined,
          requireCoinFlip: true,
        });

    // Story bosses and tower guardians start with more life.
    if (careerPending?.rivalLife && fresh.seats.AI_1) {
      const life = fresh.seats.AI_1.life + careerPending.rivalLife;
      fresh.seats.AI_1.life = life;
      fresh.seats.AI_1.maxLife = life;
      fresh.startingHpBySeat = { ...fresh.startingHpBySeat, AI_1: life };
    }
    const face = careerPending?.opponent?.portrait;
    if (face && fresh.seats.AI_1) {
      fresh.seats.AI_1.portraitUrl = getCharacterPortraitUrl(careerPending!.opponent!.id, face);
    }
    // The log line was written before those totals.
    fresh.log = fresh.log.map((line) =>
      line.startsWith('❤️ [HP_START]') && fresh.format !== '2V2'
        ? `❤️ [HP_START] ${fresh.seatOrder.map((sid) => `${fresh.seats[sid].name}=${fresh.seats[sid].life}`).join(' | ')}`
        : line
    );
    setPlayedDeckName(
      activeCareer && careerSave
        ? 'Deck da carreira'
        : activeDraftMatch
          ? 'Deck do Draft'
          : (activeDeck?.name ?? 'Deck')
    );

    defeatLoggedRef.current = false;
    setBottomSelectedIds([]);
    setSelectedAttackers([]);
    setSelectedBlockerId(null);
    setPlayerBlockPairs([]);

    // Initialize Match Series (MD1 / MD3 / MD5) & optional 15-card Sideboard
    const activeSeriesFormat: MatchSeriesFormat =
      activeCupRound || isRankedMode || activeCareer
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
    const aiSb = buildAiSideboardForDeck(aiMain, resolvedMtgFormat);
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
    setSpoils([]);
    setPlayedCup(Boolean(activeCupRound));
    setTargetSeatId('AI_1');
    setMobileFocusSeatId('AI_1');
    setArena(fresh);
    playSfx('PORTAL');
  };

  const startLesson = () => {
    setLearned([]);
    setSelectedAttackers([]);
    setSelectedBlockerId(null);
    setPlayerBlockPairs([]);
    setPendingTarget(null);
    setAutoPrefs(DEFAULT_AUTOMATION_PREFS);
    setTargetSeatId('AI_1');
    setMobileFocusSeatId('AI_1');
    setArena(createLesson());
    playSfx('PORTAL');
  };
  useEffect(() => {
    if (isLesson && !arena) startLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLesson, arena]);
  useEffect(() => {
    if (isLesson && arena) setLearned((before) => lessonLearned(arena, before));
  }, [isLesson, arena]);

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
    // An illegal deck stops at the table screen, which says what is missing.
    // Career, draft and story duels bring their own deck: the one built outside doesn't matter.
    if (!storyChapter && !isCareerMode && !isDraftMode && !eligibleFormats.some((e) => e.format.id === mtgFormat)) return;
    if (isCareerMode && !loadCareerSave()?.pendingMatch) {
      router.replace('/career');
      return;
    }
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
    // Blocks and damage happen in one step here: afterwards the table no longer shows who blocked.
    if (isLesson) setLearned((before) => lessonLearned(blocked, before));
    setPlayerBlockPairs([]);
    setSelectedBlockerId(null);
    // The rival still attacks again if it has an additional combat phase.
    setAiStage(!resolved.winnerTeam && resolved.phase === 'MAIN_1' ? 'DECLARE_ATTACK' : 'END_TURN');
    setArena(resolved);
  };

  const withRivalBlocks = (state: ArenaDuelState): ArenaDuelState => {
    if (!state.combat.defenderSeatId) return state;
    const blocked = arenaAssignBlockers(
      state,
      arenaChooseSmartBlockers(state, state.combat.defenderSeatId)
    );
    // A question that has to be answered before the damage waits for the stack like any other.
    return autoPrefs.resolveAll && !autoPrefs.holdPriority && !arenaAsksBeforeDamage(blocked, 'PLAYER')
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
      isRevealingRules ||
      arena.pendingScry ||
      arena.pendingHandReveal ||
      aiPaused
    ) {
      return;
    }

    const activeTurnKey = `${arena.turn}_${arena.activeSeatId}`;
    const activeSeat = arena.seats[arena.activeSeatId];
    const hasLandInHand = Boolean(
      activeSeat &&
        activeSeat.landsPlayedThisTurn < 1 &&
        activeSeat.hand.some((hid) => CARDS_BY_ID.get(extractCardId(hid))?.type === 'LAND')
    );
    // Let the rival drop its land immediately while the LLM replies in parallel;
    // before the first spell cast (or immediately if no land to drop), wait briefly (capped at 1.8s)
    // so LLM guidance truly steers card choice and combat plan.
    if (
      llmPendingTurn === activeTurnKey &&
      ((aiStage === 'CAST' && aiCasts === 0) || (aiStage === 'LAND' && !hasLandInHand))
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
      const began = performance.now();
      const turnKey = `${arena.turn}:${arena.activeSeatId}`;
      const spent = rivalSpentRef.current.key === turnKey ? rivalSpentRef.current.ms : 0;
      // The rival plays by the same clock: out of time, it finishes the fight it started and passes.
      const late = turnLimit > 0 && spent > turnLimit * 1000 && arena.phase.startsWith('MAIN');
      const step = arenaExecuteSingleAiStep(
        arena,
        late ? 'END_TURN' : aiStage,
        aiCasts,
        autoPrefs.speed,
        autoPrefs.holdPriority,
        llmTurnGuidanceRef.current
      );
      rivalSpentRef.current = { key: turnKey, ms: spent + delay + performance.now() - began };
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
    turnLimit,
    llmPendingTurn,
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
    if (!arena || arena.winnerTeam || isPreGamePending || triggerTarget) return;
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
        setArena(arenaEndTurn(arena));
        return;
      }
      setArena(
        arenaBeginCombat({
          ...arena,
          log: [...arena.log, `⚔️ Combate: clique nas suas criaturas e ataque ${arena.seats[targetSeatId]?.name}.`],
        })
      );
      return;
    }

    if (arena.phase === 'COMBAT_DECLARE_ATTACKERS') {
      if (selectedAttackers.length < mustAttack) {
        goToForcedAttack();
        return;
      }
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
    setArena(arenaEndTurn(arena));
  };

  const isChoosing = Boolean(
    arena && !arena.winnerTeam && (arena.pendingHandReveal ? arena.pendingHandReveal.viewerSeatId === 'PLAYER' : arena.pendingScry?.seatId === 'PLAYER')
  );
  const answerChoice = (choice: ChoiceAnswer) => {
    if (!arena) return;
    playSfx('SPELL');
    setChoiceHidden(false);
    if ('answer' in choice) {
      setArena(arenaResolveHandReveal(arena, choice.answer));
      return;
    }
    const gone = arena.pendingScry?.kind === 'SURVEIL' ? 'GRAVEYARD' : 'BOTTOM';
    setArena(arenaResolveScry(arena, Object.fromEntries(choice.away.map((away, i) => [i, away ? gone : 'TOP'])), choice.order));
  };

  const mustAttack = arena ? arenaForcedAttackers(arena, 'PLAYER') : 0;
  const goToForcedAttack = () => {
    if (!arena || mustAttack === 0) return false;
    setDropNotice(`Investida Forçada: ataque com ${mustAttack} ${mustAttack === 1 ? 'criatura' : 'criaturas'} neste turno.`);
    if (arena.phase === 'MAIN_1') setArena(arenaBeginCombat(arena));
    return true;
  };

  const handlePassFullTurn = () => {
    if (!arena || arena.winnerTeam || isPreGamePending || arena.activeSeatId !== 'PLAYER')
      return;
    if (arena.stack.length > 0) return;
    if (goToForcedAttack()) return;
    setSelectedAttackers([]);
    setPendingTarget(null);
    setAiStage('LAND');
    setAiCasts(0);
    setArena(arenaEndTurn(arena));
  };

  const clock =
    arena && !isLesson && !isRevealingRules && !showModal
      ? playerClock(arena, turnLimit, (isPlayerBlocking && arena.stack.length === 0) || canRespondToEnemyStack || (autoPrefs.holdPriority && arena.stack.length > 0))
      : null;
  const handleTimeOver = () => {
    if (!arena || arena.winnerTeam) return;
    setPendingTarget(null);
    setPendingModalSpell(null);
    setPendingX(null);
    setHandSheet(null);
    setPendingManaPicker(null);
    setAbilityPrompt(null);
    setPendingPlaneswalker(null);
    setPendingEquip(null);
    setChoiceHidden(false);
    if (isPlayerBlocking && arena.stack.length === 0 && !isChoosing) {
      handleConfirmPlayerBlocks();
      return;
    }
    const next = arenaActForSlowPlayer(arena);
    if (next === arena) return;
    setSelectedAttackers([]);
    setPlaneswalkerAttacks({});
    if (arena.activeSeatId === 'PLAYER' && next.activeSeatId !== 'PLAYER') {
      setAiStage('LAND');
      setAiCasts(0);
      setDropNotice('O tempo do seu turno acabou.');
    }
    setArena(next);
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
        applyManualManaTap((cur) => arenaAutoTapAll(cur, 'PLAYER'));
      } else if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey) {
        if (manaUndoStack.length > 0) {
          e.preventDefault();
          undoManaTap();
        }
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>('[data-commander-zone="ready"]')?.click();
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
            stepStack();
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
    const aimed =
      pendingTarget.kind === 'ACTIVATED_ABILITY'
        ? makeAbilityCostCard(pendingTarget.ability, pendingTarget.xValue)
        : pendingTarget.kind === 'SPELL' && !pendingTarget.play && pendingTarget.graveyardIndex === undefined
          ? pendingTarget.card
          : null;
    if (aimed && !canPayWardToo(arena, 'PLAYER', aimed, target)) {
      playSfx('CLICK');
      setDropNotice(`Salvaguarda: mirar aí custa {${arenaWardCost(arena, 'PLAYER', target)}} a mais, e falta mana.`);
      return;
    }
    if (pendingTarget.kind === 'TRIGGER') {
      playSfx('SPELL');
      setArena(arenaChooseTriggerTarget(arena, pendingTarget.itemId, target));
    } else if (pendingTarget.kind === 'SPELL' && pendingTarget.play) {
      playSfx('SPELL');
      setArena(
        arenaUseHandPlaySmart(
          arena,
          'PLAYER',
          pendingTarget.cardInstanceId,
          pendingTarget.play,
          target,
          pendingTarget.chosenModeIndex,
          pendingTarget.xValue
        )
      );
    } else if (pendingTarget.kind === 'SPELL' && pendingTarget.graveyardIndex !== undefined) {
      playSfx('SPELL');
      setArena(
        arenaCastFromGraveyardSmart(
          arena,
          'PLAYER',
          pendingTarget.graveyardIndex,
          pendingTarget.yardKind ?? 'FLASHBACK',
          target,
          pendingTarget.chosenModeIndex,
          pendingTarget.xValue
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
          target,
          pendingTarget.xValue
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
          pendingTarget.chosenModeIndex,
          pendingTarget.xValue
        )
      );
    } else if (pendingTarget.kind === 'ACTIVATED_ABILITY' && pendingTarget.zone) {
      playSfx('SPELL');
      setArena(
        arenaActivateZoneAbilitySmart(arena, 'PLAYER', pendingTarget.zone.index, pendingTarget.ability, target, pendingTarget.xValue)
      );
    } else if (pendingTarget.kind === 'ACTIVATED_ABILITY') {
      playSfx('SPELL');
      setArena(
        arenaActivateCardAbilitySmart(
          arena,
          'PLAYER',
          pendingTarget.permId,
          pendingTarget.ability,
          target,
          pendingTarget.xValue
        )
      );
    } else {
      playSfx('MUGIC');
      applyArenaUpdate(arenaSpendMugic(arena, 'PLAYER', pendingTarget.ability, target));
    }
    setPendingTarget(null);
  };

  /** Asks what is still open about a spell (mode, then X, then target) and casts it once nothing is. */
  const beginSpell = (cast: SpellCast) => {
    if (!arena) return;
    const { handId, card, graveyardIndex, yardKind = 'FLASHBACK', play, modeIndex, xValue } = cast;
    setHandSheet(null);
    setZoneViewer(null);
    const isSpell = card.type === 'INSTANT' || card.type === 'SORCERY';
    const modes = isSpell && modeIndex === undefined ? getSpellModeChoices(card) : [];
    if (modes.length >= 2) {
      playSfx('CLICK');
      setPendingModalSpell({ ...cast, modes });
      return;
    }
    const inYard = graveyardIndex === undefined ? undefined : cardFromZone(arena, 'PLAYER', graveyardIndex);
    const cost = inYard ? ((yardKind === 'ESCAPE' ? zoneCastCost(arena, 'PLAYER', inYard, graveyardIndex!)?.manaCost : getFlashbackCost(arena, 'PLAYER', inYard)) ?? '') : (play?.cost ?? card.manaCost.split('//')[0]);
    if (xValue === undefined && (/\{X\}/i.test(cost) || paysLifeX(card))) {
      playSfx('CLICK');
      setPendingX({
        kind: 'SPELL',
        cast,
        card,
        max: paysLifeX(card)
          ? arena.seats.PLAYER.life - 1
          : Math.max(0, getSpellMaxX(arena, 'PLAYER', card, graveyardIndex === undefined ? handId : undefined, cost)),
      });
      return;
    }
    const req = getArenaSpellTargetKind(card, { rulesMode: arena.rulesMode, modeIndex });
    if (req === 'NONE') {
      playSfx('SPELL');
      setArena(
        play
          ? arenaUseHandPlaySmart(arena, 'PLAYER', handId, play, undefined, modeIndex, xValue)
          : graveyardIndex !== undefined
            ? arenaCastFromGraveyardSmart(arena, 'PLAYER', graveyardIndex, yardKind, undefined, modeIndex, xValue)
            : arenaPushSpellToStackSmart(arena, 'PLAYER', handId, undefined, modeIndex, xValue)
      );
      return;
    }
    const faces = req === 'SCRIPT' ? getSpellTargets(arena, 'PLAYER', card, modeIndex).filter((t) => t.face) : [];
    playSfx('CLICK');
    setPendingTarget({
      kind: 'SPELL',
      cardInstanceId: handId,
      card,
      play,
      graveyardIndex,
      yardKind,
      chosenModeIndex: modeIndex,
      xValue,
      allowFace: req === 'ENEMY_CREATURE_OR_FACE' || req === 'ENEMY_PLAYER' || faces.some((t) => t.seatId !== 'PLAYER'),
      allowOwnFace: faces.some((t) => t.seatId === 'PLAYER') || canCastSpellAtTarget(arena, 'PLAYER', card, { seatId: 'PLAYER', face: true }, modeIndex),
      allowFriendlyCreature: spellReachesOwnSide(card, req) || req === 'FRIENDLY_CREATURE' || req === 'ANY_CREATURE' || req === 'SCRIPT',
    });
  };

  /** Same for an activated ability, from the battlefield, the hand or the graveyard. */
  const beginAbility = (source: { permId: string; card: CardDef; zone?: { index: number } }, ability: ParsedActivatedAbility, xValue?: number) => {
    if (!arena) return;
    setHandSheet(null);
    setZoneViewer(null);
    if (xValue === undefined && /\{X\}/i.test(ability.manaCost)) {
      playSfx('CLICK');
      setPendingX({ kind: 'ABILITY', ...source, ability, max: Math.max(0, getAbilityMaxX(arena, 'PLAYER', ability)) });
      return;
    }
    if (ability.targetMode === 'NONE') {
      playSfx('SPELL');
      setArena(
        source.zone
          ? arenaActivateZoneAbilitySmart(arena, 'PLAYER', source.zone.index, ability, undefined, xValue)
          : arenaActivateCardAbilitySmart(arena, 'PLAYER', source.permId, ability, undefined, xValue)
      );
      return;
    }
    playSfx('CLICK');
    setPendingTarget({
      kind: 'ACTIVATED_ABILITY',
      ...source,
      ability,
      xValue,
      allowFace: ability.targetMode === 'ANY_TARGET' || Boolean(ability.script?.target?.players),
    });
  };

  const castMyCommander = (card: CardDef, xValue?: number) => {
    if (!arena) return;
    if (xValue === undefined && /\{X\}/i.test(card.manaCost)) {
      playSfx('CLICK');
      setPendingX({ kind: 'COMMANDER', card, max: Math.max(0, getCommanderMaxX(arena, 'PLAYER')) });
      return;
    }
    playSfx('MUGIC');
    applyArenaUpdate(arenaCastCommanderSmart(arena, 'PLAYER', xValue));
  };

  const pickX = (x: number) => {
    if (!pendingX) return;
    setPendingX(null);
    if (pendingX.kind === 'COMMANDER') return castMyCommander(pendingX.card, x);
    if (pendingX.kind === 'CYCLING') {
      if (!arena) return;
      playSfx('SPELL');
      setArena(arenaUseHandPlaySmart(arena, 'PLAYER', pendingX.handId, pendingX.play, undefined, undefined, x));
    } else if (pendingX.kind === 'SPELL') beginSpell({ ...pendingX.cast, xValue: x });
    else if (pendingX.kind === 'ABILITY') beginAbility(pendingX, pendingX.ability, x);
    else activateLoyaltyAbility(pendingX.permId, pendingX.card, pendingX.ability, x);
  };

  const useHandPlay = (handId: string, play: HandPlay) => {
    if (!arena) return;
    setHandSheet(null);
    if (play.ability) {
      beginAbility({ permId: '', card: play.card, zone: { index: arena.seats.PLAYER.hand.indexOf(handId) } }, play.ability);
      return;
    }
    if (play.kind === 'CYCLING' && /\{X\}/i.test(play.cost)) {
      playSfx('CLICK');
      setPendingX({ kind: 'CYCLING', handId, card: play.card, play, max: Math.max(0, getHandPlayMaxX(arena, 'PLAYER', handId, play)) });
      return;
    }
    if (play.kind === 'CYCLING' || play.kind === 'SUSPEND') {
      playSfx('SPELL');
      setArena(arenaUseHandPlaySmart(arena, 'PLAYER', handId, play));
      return;
    }
    beginSpell({ handId, card: play.card, play });
  };

  /** Loyalty abilities ask for their target first, unless there is nothing to choose. */
  const activateLoyaltyAbility = (
    permId: string,
    card: CardDef,
    ability: PlaneswalkerAbilityOption,
    xValue?: number
  ) => {
    if (!arena) return;
    setPendingPlaneswalker(null);
    if (ability.x && xValue === undefined) {
      playSfx('CLICK');
      const loyalty = arena.seats.PLAYER.battlefield.find((p) => p.instanceId === permId)?.counters.loyalty ?? 0;
      setPendingX({ kind: 'LOYALTY', permId, card, ability, max: loyalty });
      return;
    }
    const targets = getLoyaltyAbilityTargets(arena, 'PLAYER', permId, ability.description);
    if (targets.length > 1 || targets.some((t) => t.permanentId)) {
      playSfx('CLICK');
      setPendingTarget({
        kind: 'LOYALTY',
        permId,
        card,
        ability,
        targets,
        xValue,
        allowFace: targets.some((t) => t.face && t.seatId !== 'PLAYER'),
      });
      return;
    }
    playSfx('MUGIC');
    applyArenaUpdate(arenaActivateLoyalty(arena, 'PLAYER', permId, ability.mode, targets[0], xValue));
  };

  const topPlay = arena ? getTopPlay(arena, 'PLAYER') : null;
  /** From the graveyard or the top of the library because a card allows it. */
  const playFromZone = (index: number, card: CardDef) => {
    if (!arena) return;
    if (card.type !== 'LAND') return castFlashback(index, card, 'ESCAPE');
    const next = arenaCastFromGraveyardSmart(arena, 'PLAYER', index, 'ESCAPE');
    if (next === arena) {
      playSfx('SCAN_ALERT');
      setDropNotice('Jogue terrenos no seu turno, se ainda puder baixar um.');
      return;
    }
    playSfx('LAND');
    setZoneViewer(null);
    applyArenaUpdate(next);
  };
  const castFlashback = (graveyardIndex: number, card: CardDef, yardKind: 'FLASHBACK' | 'ESCAPE' = 'FLASHBACK') =>
    beginSpell({ handId: card.id, card: yardKind === 'FLASHBACK' ? getYardCard(card) : card, graveyardIndex, yardKind });

  /** Registers a win outside the career and lists what it brought. Called once, when the duel ends. */
  const collectVictory = () => {
    if (!arena) return;
    const before = useGameStore.getState();
    const titleBefore = getBestTitle(before.totalDuelWins, before.xp);
    const got: string[] = [];

    if (arena.mode === 'STORY' && arena.storyChapterId) {
      const res = recordStoryVictory(arena.storyChapterId);
      const card = res.rewardScan && CARDS_BY_ID.get(res.rewardScan.cardId)?.name;
      if (card) got.push(`${card} entrou na sua coleção`);
      if (res.firstTime) got.push('Vale 1 booster na carreira');
    } else {
      const res = recordDuelVictory(
        arena.primaryOpponent.id,
        arena.primaryOpponent.bountyGearId,
        Boolean(findRegionNpcById(arena.primaryOpponent.id)?.isRival)
      );
      const gates = res.newlyUnlockedRegionIds;
      if (gates.length > 1) got.push(`${gates.length} portais abertos no mapa`);
      else if (gates.length) got.push(`Portal aberto: ${REGIONS_BY_ID.get(gates[0])?.name}`);
      if (arena.difficulty === 5 && !secret6StarUnlocked) {
        unlockSecret6Star();
        got.push('Nível secreto de 6 estrelas liberado');
      }
      if (arena.difficulty === 6) {
        const relic = markSecret6StarCleared().prizeScan;
        got.push(`${(relic && CARDS_BY_ID.get(relic.cardId)?.name) ?? 'Uma relíquia'} prismática entrou na sua coleção`);
      }
      if (activeCupRound && activeCupDef) {
        const adv = advanceTournamentRound();
        if (adv.ok) got.push(adv.cupCompleted ? `${activeCupDef.name} vencida: o troféu espera por você no início` : `Você avançou na ${activeCupDef.name}`);
      }
    }
    const after = useGameStore.getState();
    const title = getBestTitle(after.totalDuelWins, after.xp);
    if (title !== titleBefore) got.push(`Novo título: ${title}`);
    setSpoils(got);
  };

  const orderedQuadrantSeats: SeatId[] = useMemo(() => {
    if (!arena) return [];
    if (arena.format === '1V1') return ['AI_1', 'PLAYER'];
    if (arena.format === '2V2') return ['AI_1', 'AI_2', 'ALLY', 'PLAYER'];
    return ['AI_1', 'AI_2', 'AI_3', 'PLAYER'];
  }, [arena]);

  const isDuelLive = Boolean(arena);
  useEffect(() => {
    if (!isDuelLive) return;
    document.documentElement.dataset.duelLive = '';
    window.scrollTo(0, 0);
    return () => {
      delete document.documentElement.dataset.duelLive;
    };
  }, [isDuelLive]);

  useBattlefieldMotion({
    stageRef,
    layerRef: motionLayerRef,
    arena,
    speed: autoPrefs.speed,
    onHeavyImpact: triggerMicroShake,
    layoutKey: `${selectedAttackers.join()}|${playerBlockPairs
      .map((b) => b.blockerId)
      .join()}|${selectedBlockerId ?? ''}|${mobileFocusSeatId}|${isDesktop}`,
  });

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

  const actionPrompt = isPlayerBlocking
    ? null
    : isAttackStep
      ? 'Escolha atacantes'
      : canRespondToEnemyStack && arena?.activeSeatId === 'PLAYER'
        ? 'Responder à pilha?'
        : null;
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

  const abilityBlockReason = (ab: ParsedActivatedAbility, perm: ArenaPermanent): string => {
    const byTable = arena && arenaTowerAbilityBlock(arena, 'PLAYER', perm.instanceId);
    if (byTable) return byTable;
    if (ab.requiresTap && perm.tapped) return 'A carta já está virada.';
    if (ab.ownTurnOnly && arena?.activeSeatId !== 'PLAYER') return 'Só no seu turno.';
    if (arena && !arenaMeetsAbilityTiming(arena, 'PLAYER', perm.instanceId, ab)) {
      return arenaAbilityCostBlock(arena, 'PLAYER', perm.instanceId, ab) ?? 'Só na sua fase principal, com a pilha vazia.';
    }
    if (ab.lifeCost > 0 && (arena?.seats.PLAYER.life ?? 0) <= ab.lifeCost) return 'Falta vida para pagar.';
    if (ab.requiresTap && arena && waitsToTap(arena, perm)) {
      return 'Entrou neste turno: espere o próximo.';
    }
    const card = getArenaPermanentCardDef(perm);
    if (arena && card && ab.targetMode !== 'NONE' && !ab.script?.target?.optional && getAbilityTargets(arena, 'PLAYER', card, ab, perm.instanceId).length === 0) {
      return 'Nenhum alvo válido na mesa.';
    }
    return 'Falta mana.';
  };

  /** Long press on any card of the table opens it for reading. */
  const inspectAt = (target: Element) => {
    if (!arena) return;
    const handId = target.closest('[data-hand-id]')?.getAttribute('data-hand-id');
    if (handId) {
      const card = CARDS_BY_ID.get(extractCardId(handId));
      if (card) setHoveredCard({ card, seatName: 'Sua mão', handId, pinned: true });
      return;
    }
    const openingId = target.closest('[data-opening-card]')?.getAttribute('data-opening-card');
    if (openingId) {
      const card = CARDS_BY_ID.get(openingId);
      if (card) setHoveredCard({ card, seatName: 'Mão inicial', pinned: true });
      return;
    }
    const permId = target.closest('[data-perm-id]')?.getAttribute('data-perm-id');
    if (!permId) return;
    for (const seat of Object.values(arena.seats)) {
      const perm = seat?.battlefield.find((p) => p.instanceId === permId);
      const card = perm && getArenaPermanentCardDef(perm);
      if (!perm || !card) continue;
      setHoveredCard({
        pinned: true,
        card,
        stats: card.type === 'CREATURE' ? arenaGetEffectiveStats(arena, perm) : undefined,
        seatName: seat.name,
        hasShieldCounter: (perm.counters?.shield ?? 0) > 0,
        counters: perm.counters,
        isToken: Boolean(perm.isToken || card.id.startsWith('token-')),
        tokenArts: tokenArtsOf(arena, perm),
      });
      return;
    }
  };

  const handleCardPress = (e: React.PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const target = e.target as Element;
    if (!target.closest('[data-hand-id], [data-perm-id], [data-opening-card]')) return;
    if (pressRef.current) window.clearTimeout(pressRef.current.timer);
    const press = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      handId: target.closest('[data-hand-id]')?.getAttribute('data-hand-id') ?? null,
      read: false,
      mode: 'idle' as 'idle' | 'scrub' | 'drag',
      timer: 0,
    };
    press.timer = window.setTimeout(() => {
      press.read = true;
      // The click that follows must not play, tap or attack.
      suppressClickAfterDragRef.current = true;
      setDragAttack(null);
      inspectAt(target);
    }, 420);
    pressRef.current = press;
  };

  // The rest of the gesture happens anywhere on the screen, so it is followed on the window.
  useEffect(() => {
    const placeGhost = (x: number, y: number) => {
      if (dragGhostRef.current) dragGhostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const releaseClick = () => {
      window.setTimeout(() => {
        suppressClickAfterDragRef.current = false;
      }, 140);
    };
    const findHandIdAt = (x: number, y: number): string | null => {
      for (const el of document.elementsFromPoint(x, y)) {
        const hid = el.closest('[data-hand-id]')?.getAttribute('data-hand-id');
        if (hid) return hid;
      }
      return null;
    };
    const onMove = (e: PointerEvent) => {
      const press = pressRef.current;
      if (!press || e.pointerId !== press.pointerId || press.read) return;
      const drag = handDragRef.current;
      const dx = e.clientX - press.x;
      const dy = e.clientY - press.y;
      if (!drag) {
        if (Math.hypot(dx, dy) <= 10) return;
        window.clearTimeout(press.timer);
        const hand = document.querySelector('.duel-hand');
        if (!press.handId || !hand) return;

        // Touch: horizontal slide scrubs across cards in hand; downward slide collapses; upward pull casts!
        if (isTouchRef.current) {
          if (press.mode === 'idle') {
            if (dy > 28 && Math.abs(dy) > Math.abs(dx) && handExpandedRef.current) {
              suppressClickAfterDragRef.current = true;
              setHandExpanded(false);
              setSelectedHandId(null);
              press.mode = 'scrub';
              return;
            }
            const isUpwardPull = dy < -14 && Math.abs(dy) > Math.abs(dx) * 1.1;
            if (!isUpwardPull) {
              press.mode = 'scrub';
              suppressClickAfterDragRef.current = true;
              setHandExpanded(true);
            }
          }
          if (press.mode === 'scrub') {
            // Allow transitioning from horizontal scrub into an upward cast pull!
            const handRect = hand.getBoundingClientRect();
            if (e.clientY < handRect.top - 18) {
              const activeHid = findHandIdAt(e.clientX, handRect.top + 20) ?? press.handId;
              press.mode = 'drag';
              press.handId = activeHid;
              handDragRef.current = {
                handId: activeHid,
                ready: true,
                handTop: handRect.top,
                x: e.clientX,
                y: e.clientY,
              };
              setHandExpanded(false);
              setSelectedHandId(null);
              setHoveredCard(null);
              setDropNotice(null);
              setHandDrag({ handId: activeHid, ready: true });
              return;
            }
            e.preventDefault();
            const hoveredHid = findHandIdAt(e.clientX, e.clientY);
            if (hoveredHid && hoveredHid !== press.handId) {
              press.handId = hoveredHid;
              triggerHaptic('scrub');
              setSelectedHandId(hoveredHid);
            }
            return;
          }
        }

        press.mode = 'drag';
        suppressClickAfterDragRef.current = true;
        handDragRef.current = {
          handId: press.handId,
          ready: false,
          handTop: hand.getBoundingClientRect().top,
          x: e.clientX,
          y: e.clientY,
        };
        setHandExpanded(false);
        setSelectedHandId(null);
        setHoveredCard(null);
        setDropNotice(null);
        setHandDrag({ handId: press.handId, ready: false });
        return;
      }
      e.preventDefault();
      drag.x = e.clientX;
      drag.y = e.clientY;
      placeGhost(drag.x, drag.y);
      const ready = e.clientY < drag.handTop - 14;
      if (ready !== drag.ready) {
        drag.ready = ready;
        setHandDrag({ handId: drag.handId, ready });
      }
    };
    const onEnd = (e: PointerEvent) => {
      const press = pressRef.current;
      if (!press || e.pointerId !== press.pointerId) return;
      window.clearTimeout(press.timer);
      pressRef.current = null;
      const drag = handDragRef.current;
      handDragRef.current = null;
      if (drag || press.read || press.mode === 'scrub') releaseClick();
      if (!drag) return;
      setHandDrag(null);
      if (e.type === 'pointercancel' || !drag.ready) return;
      const entry = handPlayRef.current.get(drag.handId);
      if (!entry) return;
      if (entry.reason) {
        playSfx('SCAN_ALERT');
        setDropNotice(entry.reason);
        return;
      }
      dropTargetRef.current = null;
      const samplePoints: Array<[number, number]> = [
        [e.clientX, e.clientY],
        [e.clientX, e.clientY - 36],
      ];
      for (const [px, py] of samplePoints) {
        for (const el of document.elementsFromPoint(px, py)) {
          const spot = el.closest('[data-perm-id], [data-life-orb]');
          if (!spot) continue;
          const permId = spot.getAttribute('data-perm-id');
          dropTargetRef.current = {
            handId: drag.handId,
            spot: permId
              ? `[data-perm-id="${CSS.escape(permId)}"][data-target-ok]`
              : `[data-life-orb="${spot.getAttribute('data-life-orb')}"][data-target-ok]`,
          };
          break;
        }
        if (dropTargetRef.current) break;
      }
      entry.play();
    };
    // On touch the click after a long press lands on the sheet that just opened.
    const onClick = (e: MouseEvent) => {
      if (!suppressClickAfterDragRef.current) return;
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('click', onClick, true);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, []);

  // A spell dropped on a legal target needs no second tap.
  useEffect(() => {
    const drop = dropTargetRef.current;
    if (!pendingTarget || !drop) return;
    dropTargetRef.current = null;
    if (pendingTarget.kind !== 'SPELL' || pendingTarget.cardInstanceId !== drop.handId) return;
    const el = document.querySelector<HTMLElement>(drop.spot);
    if (!el) return;
    suppressClickAfterDragRef.current = false;
    el.click();
  }, [pendingTarget]);

  useEffect(() => {
    if (!dropNotice) return;
    const timer = window.setTimeout(() => setDropNotice(null), 2200);
    return () => window.clearTimeout(timer);
  }, [dropNotice]);

  const renderSeatQuadrant = (seatId: SeatId) => {
    if (!arena) return null;
    const seat: ArenaSeatState = arena.seats[seatId];
    if (!seat) return null;

    const isHumanSeat = seatId === 'PLAYER';
    const isEnemy = seat.teamId !== 'A';
    // Seats on the bottom half of the table keep their creatures on the upper side.
    const facesUp =
      isHumanSeat || (isDesktop && orderedQuadrantSeats.indexOf(seatId) >= 2);
    const isActive = arena.activeSeatId === seatId && !seat.eliminated;
    const isTargetedEnemy = isEnemy && targetSeatId === seatId && !seat.eliminated;
    const playmatTheme: PlaymatTheme = isHumanSeat
      ? preferredPlaymatTheme
      : getPlaymatThemeForSeat(seatId, storyChapter?.playmatTheme);

    const commanderCard = seat.commanderCardId
      ? CARDS_BY_ID.get(seat.commanderCardId) ?? null
      : null;
    const canCastMyCommander = isHumanSeat && !isPreGamePending && canCastCommanderSmart(arena, 'PLAYER');

    const totalCmdDmgTaken = Object.values(seat.commanderDamageTaken ?? {}).reduce(
      (max, v) => Math.max(max, v ?? 0),
      0
    );

    // A land that became a creature stands with them: it attacks and blocks.
    const isLiveLand = (p: ArenaPermanent) => getArenaPermanentCardDef(p)?.type === 'LAND' && isPermanentCurrentlyCreature(arena, p);
    const lands = seat.battlefield.filter(
      (p) => getArenaPermanentCardDef(p)?.type === 'LAND' && !isLiveLand(p)
    );
    const creatures = seat.battlefield.filter(
      (p) => getArenaPermanentCardDef(p)?.type === 'CREATURE' || isLiveLand(p)
    );
    // Auras and Equipment sit behind the card they are on, whoever controls them.
    const table = arena.seatOrder.flatMap((sid) => arena.seats[sid].battlefield);
    const hostOf = (perm: ArenaPermanent) => {
      const id = perm.attachedToPermId ?? perm.equippedToPermId;
      const host = id ? table.find((p) => p.instanceId === id) : undefined;
      return host && getArenaPermanentCardDef(host)?.type !== 'LAND' ? host : undefined;
    };
    const attachmentsOf = (perm: ArenaPermanent) =>
      table.filter((p) => p.instanceId !== perm.instanceId && hostOf(p)?.instanceId === perm.instanceId);
    const artifacts = seat.battlefield.filter((p) => {
      const t = getArenaPermanentCardDef(p)?.type;
      return t !== 'LAND' && t !== 'CREATURE' && !hostOf(p);
    });

    /** Fila Cerrada and kin: only so many creatures may block in one combat. */
    const roomForBlocker = (blockerId: string) => {
      const max = arenaMaxBlockers(arena, 'PLAYER');
      if (playerBlockPairs.filter((b) => b.blockerId !== blockerId).length < max) return true;
      setDropNotice(`Regra da mesa: só ${max} ${max === 1 ? 'criatura pode' : 'criaturas podem'} bloquear.`);
      return false;
    };

    const renderPermanent = (perm: ArenaPermanent) => {
      const card = getArenaPermanentCardDef(perm);
      if (!card) return null;
      const stats =
        card.type === 'CREATURE' || isPermanentCurrentlyCreature(arena, perm)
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
        isHumanSeat && isPlayerBlocking && isPermanentCurrentlyCreature(arena, perm) && !perm.tapped
          ? activeAttackerPerms.filter((atkPerm) => arenaCanBlock(perm, atkPerm, arena))
          : [];
      const canBlockNow = legalAttackersForThisBlocker.length > 0;
      const assignedBlock = isHumanSeat
        ? playerBlockPairs.find((b) => b.blockerId === perm.instanceId)
        : undefined;
      const isSelectedBlocker =
        isHumanSeat && isPlayerBlocking && selectedBlockerId === perm.instanceId;

      const activeBlockerForHighlight = dragBlock?.blockerId ?? selectedBlockerId;
      const selectedBlockerPerm =
        isPlayerBlocking && activeBlockerForHighlight
          ? arena.seats.PLAYER.battlefield.find(
              (p) => p.instanceId === activeBlockerForHighlight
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
          : (pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER') &&
            pendingTarget.targets.some((t) => t.permanentId === perm.instanceId);
      const isDragAimLegal =
        Boolean(dragAimSpell) &&
        ((isEnemy || dragAimSpell!.allowFriendlyCreature) &&
          canCastSpellAtTarget(arena, 'PLAYER', dragAimSpell!.card, {
            seatId,
            permanentId: perm.instanceId,
          }));
      const isValidEnemyTarget =
        (isEnemy &&
          Boolean(pendingTarget) &&
          (pendingTarget!.kind === 'ACTIVATED_ABILITY'
            ? isLegalAbilityTarget(arena, 'PLAYER', pendingTarget!.card, pendingTarget!.ability, {
                seatId,
                permanentId: perm.instanceId,
              }, pendingTarget!.permId, pendingTarget!.xValue)
            : pendingTarget!.kind === 'MUGIC'
              ? card.type === 'CREATURE' && pendingTarget!.ability === 'PING'
              : isLegalChoice)) ||
        (isEnemy && isDragAimLegal);
      const isValidFriendlyTarget =
        isHumanSeat &&
        card.type === 'CREATURE' &&
        pendingTarget?.kind === 'MUGIC' &&
        pendingTarget.ability === 'PUMP';
      const isValidFriendlySpellTarget =
        isHumanSeat &&
        ((isLegalChoice && (pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER')) ||
          (pendingTarget?.kind === 'ACTIVATED_ABILITY' &&
            isLegalAbilityTarget(arena, 'PLAYER', pendingTarget.card, pendingTarget.ability, { seatId, permanentId: perm.instanceId }, pendingTarget.permId, pendingTarget.xValue)) ||
          (isLegalChoice && pendingTarget?.kind === 'SPELL' && Boolean(pendingTarget.allowFriendlyCreature)) ||
          isDragAimLegal);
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
        isHumanSeat && pendingEquip !== null && equipTargets(arena, 'PLAYER', pendingEquip.permId).includes(perm.instanceId);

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
          if (!roomForBlocker(selectedBlockerId)) return;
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
            if (!roomForBlocker(perm.instanceId)) return;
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
              : prev.length >= arenaMaxAttackers(arena, 'PLAYER')
                ? prev
                : [...prev, perm.instanceId]
          );
          return;
        }
        if (activations.length > 0) {
          askAbility();
          return;
        }
        if (canMana) {
          tapForMana();
          return;
        }
        if ((perm.counters?.loyalty ?? 0) > 0 && getPlaneswalkerAbilities(card, arena.rulesMode).length > 0) {
          playSfx('CLICK');
          setPendingPlaneswalker({ permId: perm.instanceId, seatId });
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
                tokenArts: tokenArtsOf(arena, perm),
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
        canUseLoyaltyNow(arena, perm);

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
          arenaCanAffordWithAutoTap(arena, 'PLAYER', makeCostStub(`trf_${card.id}`, transformCostStr))
      );

      const canStationNow =
        !isEnemy &&
        isHumanSeat &&
        isPlayerMain &&
        hasStation(card) &&
        seat.battlefield.some(
          (p) =>
            p.instanceId !== perm.instanceId &&
            !p.tapped &&
            getArenaPermanentCardDef(p)?.type === 'CREATURE'
        );

      const doorsToOpen =
        !isEnemy && isHumanSeat && isPlayerMain
          ? lockedDoors(perm.cardId).filter((d) => arenaCanAffordWithAutoTap(arena, 'PLAYER', doorCost(d.cost)))
          : [];

      const usableAbilities =
        !isEnemy &&
        isHumanSeat &&
        !isPreGamePending &&
        !arena.winnerTeam &&
        !canFirebreathe
          ? permanentAbilities(card, perm).filter(
              // A Class shows its next level in a button of its own.
              (ab) => ab.script?.ops[0]?.op !== 'LEVEL' && arenaCanAffordActivatedAbility(arena, 'PLAYER', perm, ab)
            )
          : [];

      // Who it can go to, for a price that can be paid now.
      const wearers = isHumanSeat && isEquipmentCard(card) && !isPreGamePending ? equipTargets(arena, 'PLAYER', perm.instanceId) : [];
      const equipOffer = wearers.length > 0 ? equipOffers(arena, 'PLAYER', card, perm)[0] : undefined;
      const equipCostNow = equipOffer ? describeEquip(equipOffer) : '{0}';
      const canEquipNow = wearers.length > 0;

      function tapForMana() {
        const producible = manaColorsOf(arena!, perm);
        if (producible.length > 1 && getManaFilter(card!)?.outputs.length !== 1) {
          playSfx('CLICK');
          const rect = document.querySelector(`[data-perm-id="${perm.instanceId}"]`)?.getBoundingClientRect();
          const vw = window.innerWidth;
          setPendingManaPicker({
            permId: perm.instanceId,
            cardName: card!.name,
            ...manaPickerOptions(arena!, perm, producible),
            x: rect ? Math.min(vw - 90, Math.max(90, rect.left + rect.width / 2)) : vw / 2,
            y: rect ? Math.max(76, rect.top - 8) : window.innerHeight / 2,
          });
        } else {
          playSfx('MANA');
          applyManualManaTap((cur) => arenaTapMana(cur, 'PLAYER', perm.instanceId, producible[0]));
        }
      }

      const act = (next: () => ArenaDuelState) => () => {
        playSfx('SPELL');
        setArena(next());
      };

      /** Everything this permanent can do right now; a click asks before doing any of it. */
      const activations: AbilityPromptAction[] = [];
      if (canFirebreathe) {
        activations.push({
          id: 'fire',
          cost: '{R}',
          title: '+1/+0 até o fim do turno',
          run: act(() => arenaActivateAbility(arena, 'PLAYER', perm.instanceId)),
        });
      }
      if (canCrewNow) {
        activations.push({
          id: 'crew',
          title: `Tripular ${crewCost(arena, 'PLAYER', card)}`,
          detail: 'Vira criaturas suas para o veículo atacar ou bloquear.',
          run: act(() => arenaCrewVehicle(arena, 'PLAYER', perm.instanceId)),
        });
      }
      if (nextClassLevel?.canAfford) {
        activations.push({
          id: 'class',
          cost: nextClassLevel.manaCost,
          title: `Subir para o nível ${nextClassLevel.level}`,
          run: act(() => arenaLevelUpClassSmart(arena, 'PLAYER', perm.instanceId)),
        });
      }
      if (activatableTokenEntry) {
        activations.push({
          id: 'token',
          title: activatableTokenEntry.spec.activationLabel ?? 'Usar ficha',
          run: act(() => arenaActivateToken(arena, 'PLAYER', perm.instanceId)),
        });
      }
      if (canTransformNow) {
        activations.push({
          id: 'transform',
          cost: transformCostStr ?? undefined,
          title: 'Transformar',
          run: act(() => arenaTransformPermanent(arena, 'PLAYER', perm.instanceId)),
        });
      }
      if (canStationNow) {
        activations.push({
          id: 'station',
          title: 'Estacionar',
          detail: 'Vira uma criatura sua para carregar esta nave.',
          run: act(() => arenaStationPermanent(arena, 'PLAYER', perm.instanceId)),
        });
      }
      for (const { door, name, cost } of doorsToOpen) {
        activations.push({
          id: `room_${door}`,
          cost,
          title: `Destrancar ${name}`,
          run: act(() => arenaUnlockRoom(arena, 'PLAYER', perm.instanceId, door)),
        });
      }
      const ownAbilities =
        isHumanSeat && !isEnemy && !isPreGamePending && !arena.winnerTeam && !canFirebreathe ? permanentAbilities(card, perm) : [];
      // A creature asks only when something can be done: a click on it is also how it attacks and blocks.
      if (usableAbilities.length > 0 || (ownAbilities.length > 0 && card.type !== 'LAND' && !isAttackStep && !isPlayerBlocking)) {
        for (const ab of ownAbilities) {
          const display = getAbilityDisplay(ab);
          activations.push({
            id: ab.id,
            cost: display.cost,
            title: display.title,
            detail: [display.detail, describeCostPicks(arena, 'PLAYER', perm.instanceId, ab)].filter(Boolean).join(' ') || undefined,
            needsTarget: ab.targetMode !== 'NONE',
            blocked: usableAbilities.some((u) => u.id === ab.id) ? undefined : abilityBlockReason(ab, perm),
            run: () => {
              // A creature that taps for its ability can no longer attack.
              if (ab.requiresTap || ab.requiresSacrificeSelf) {
                setSelectedAttackers((prev) => prev.filter((id) => id !== perm.instanceId));
              }
              beginAbility({ permId: perm.instanceId, card }, ab);
            },
          });
        }
      }
      if (canEquipNow) {
        activations.push({
          id: 'equip',
          cost: equipCostNow,
          title: equipOffer?.reconfigure ? 'Reconfigurar' : 'Equipar',
          run: () => {
            if (wearers.length === 1) {
              act(() => arenaEquipArtifact(arena, 'PLAYER', perm.instanceId, wearers[0]))();
            } else {
              playSfx('CLICK');
              setPendingEquip({ permId: perm.instanceId, cardName: card.name });
            }
          },
        });
      }
      if (activations.length > 0 || (isHumanSeat && !isEnemy && !canMana && !isAttackStep && !isPlayerBlocking && !isPreGamePending)) {
        for (const [i, missing] of getUnsupportedAbilities(card).entries()) {
          activations.push({
            id: `off_${i}`,
            cost: missing.cost,
            title: missing.text,
            blocked: 'O jogo ainda não sabe fazer esta habilidade.',
            run: () => {},
          });
        }
      }
      if (activations.length > 0 && canMana) {
        activations.push({ id: 'mana', title: 'Gerar mana', run: tapForMana });
      }
      const askAbility = () => {
        if (activations.length === 0) return;
        playSfx('CLICK');
        setAbilityPrompt({ permId: perm.instanceId, cardName: card.name, actions: activations });
      };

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
          : perm.hidden?.length
            ? isHumanSeat
              ? `Esconde ${perm.hidden.map((h) => CARDS_BY_ID.get(h.cardId)?.name ?? 'uma carta').join(' e ')}`
              : 'Esconde uma carta'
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
                text: `🚗 Tripular ${crewCost(arena, 'PLAYER', card)}`,
                tone: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white',
              }
            : nextClassLevel?.canAfford
              ? {
                  text: `${nextClassLevel.manaCost}: Nível ${nextClassLevel.level}`,
                  tone: 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white',
                }
              : activatableTokenEntry
                ? {
                    text: activatableTokenEntry.spec.activationLabel ?? 'Ativar Ficha',
                    tone: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-[#0a0d13]',
                  }
                : canTransformNow
                  ? {
                      text: `${transformCostStr}: Transformar`,
                      tone: 'bg-gradient-to-r from-emerald-500 to-lime-400 text-[#0a0d13]',
                    }
                  : canStationNow
                    ? {
                        text: `🛸 Station`,
                        tone: 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white',
                      }
                    : doorsToOpen.length > 0
                      ? {
                          text: `${doorsToOpen[0].cost}: Destrancar`,
                          tone: 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white',
                        }
              : canFirebreathe
            ? { text: '{R}: +1/+0 no turno', tone: ABILITY_PILL_TONE }
              : usableAbilities.length > 1
                ? {
                    text: `${usableAbilities.length} habilidades`,
                    tone: ABILITY_PILL_TONE,
                  }
                : usableAbilities.length === 1
                  ? {
                      text: `${getAbilityDisplay(usableAbilities[0]).cost}: ${getAbilityDisplay(usableAbilities[0]).title}`,
                      tone: ABILITY_PILL_TONE,
                    }
              : canEquipNow
                ? { text: `⚔️ ${equipOffer?.reconfigure ? 'Reconfigurar' : 'Equipar'} ${equipCostNow}`, tone: 'bg-sky-500 text-white' }
                : canMana && card.type !== 'LAND'
                  ? {
                      text: getManaAbilityLabel(card, manaColorsOf(arena, perm)),
                      tone: ABILITY_PILL_TONE,
                    }
                  : null;

      const loyaltyQuickActions = canActivateLoyalty
        ? getPlaneswalkerAbilities(card, arena.rulesMode).map((ab) => ({
            mode: ab.mode,
            costDelta: ab.costDelta,
            title: `${ab.costLabel}: ${getLoyaltyTextPt(card, ab.description)}`,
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
          facesUp={facesUp}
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
          isSignature={Boolean(isCareerMode && isHumanSeat && careerSignatureCardId && card.id === careerSignatureCardId)}
          matchupPreview={matchupPreview}
          abilityPill={
            (isShort || !isDesktop) && activations.length > 0
              ? {
                  text:
                    activations.length > 1
                      ? `⚡ ${activations.length}`
                      : activations[0].cost
                        ? `⚡ ${activations[0].cost}`
                        : '⚡ Hab.',
                  tone: ABILITY_PILL_TONE,
                }
              : abilityPill
          }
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
              isPlayerBlocking &&
              canBlockNow &&
              arena.stack.length === 0 &&
              !arena.winnerTeam
            ) {
              const rect = e.currentTarget.getBoundingClientRect();
              setDragBlock({
                blockerId: perm.instanceId,
                fromX: rect.left + rect.width / 2,
                fromY: rect.top + rect.height / 2,
                currX: e.clientX,
                currY: e.clientY,
                hoverAttackerId: null,
              });
              return;
            }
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
            hoverCard({
              card,
              stats,
              seatName: seat.name,
              hasShieldCounter: (perm.counters?.shield ?? 0) > 0,
              counters: perm.counters,
              isToken: Boolean(perm.isToken || card.id.startsWith('token-')),
              tokenArts: tokenArtsOf(arena, perm),
              equippedInfo: equippedLabel,
            })
          }
          onMouseLeave={() => hoverCard(null)}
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
        canUseLoyaltyNow(arena, perm) ? '' : 'loy',
        planeswalkerAttacks[perm.instanceId] ?? '',
        JSON.stringify(perm.counters ?? {}),
        perm.attachedGearId ?? '',
        perm.attachedToPermId ?? '',
        perm.equippedToPermId ?? '',
        attachmentsOf(perm).length > 0 ? perm.instanceId : '',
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

    /** An Aura or Equipment of another player on a card of this seat: read it or target it. */
    const renderForeignAttachment = (perm: ArenaPermanent) => {
      const card = getArenaPermanentCardDef(perm);
      if (!card) return null;
      const target: ArenaTarget = { seatId: perm.controller, permanentId: perm.instanceId };
      const legal =
        pendingTarget?.kind === 'SPELL'
          ? canCastSpellAtTarget(arena, 'PLAYER', pendingTarget.card, target, pendingTarget.chosenModeIndex)
          : (pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER') &&
            pendingTarget.targets.some((t) => t.permanentId === perm.instanceId);
      const info = { card, seatName: arena.seats[perm.controller].name, tokenArts: tokenArtsOf(arena, perm) };
      return (
        <ArenaPermanentTile
          key={perm.instanceId}
          perm={perm}
          card={card}
          facesUp={facesUp}
          isEnemy={arena.seats[perm.controller].teamId !== 'A'}
          isValidSpellTarget={legal}
          onClick={() => (legal ? resolvePendingTarget(target) : setHoveredCard({ ...info, pinned: isTouch }))}
          onMouseEnter={() => hoverCard(info)}
          onMouseLeave={() => hoverCard(null)}
        />
      );
    };

    const renderPermanentGroup = (group: PermGroup) => {
      if (group.perms.length === 1) {
        const attachments = attachmentsOf(group.top);
        if (attachments.length === 0) return renderPermanent(group.top);
        return (
          <div key={group.key} className="duel-attached" data-many={attachments.length > 2 || undefined}>
            {attachments.map((p) => (seat.battlefield.includes(p) ? renderPermanent(p) : renderForeignAttachment(p)))}
            {renderPermanent(group.top)}
          </div>
        );
      }
      const stats =
        group.card.type === 'CREATURE'
          ? arenaGetEffectiveStats(arena, group.top)
          : undefined;
      const aimedGroupPerm = group.perms.find((p) => {
        const spot = { seatId, permanentId: p.instanceId };
        if (dragAimSpell) {
          return (
            (isEnemy || dragAimSpell.allowFriendlyCreature) &&
            canCastSpellAtTarget(arena, 'PLAYER', dragAimSpell.card, spot)
          );
        }
        if (pendingTarget?.kind === 'SPELL') {
          return (
            (isEnemy || pendingTarget.allowFriendlyCreature) &&
            canCastSpellAtTarget(arena, 'PLAYER', pendingTarget.card, spot, pendingTarget.chosenModeIndex)
          );
        }
        if (pendingTarget?.kind === 'ACTIVATED_ABILITY') {
          return isLegalAbilityTarget(arena, 'PLAYER', pendingTarget.card, pendingTarget.ability, spot, pendingTarget.permId, pendingTarget.xValue);
        }
        if (pendingTarget?.kind === 'MUGIC') {
          return group.card.type === 'CREATURE' && (isEnemy ? pendingTarget.ability === 'PING' : pendingTarget.ability === 'PUMP');
        }
        return (
          (pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER') &&
          pendingTarget.targets.some((t) => t.permanentId === p.instanceId)
        );
      });
      const readyGroupAttacker =
        !isEnemy &&
        isHumanSeat &&
        arena.activeSeatId === 'PLAYER' &&
        arena.stack.length === 0 &&
        (isAttackStep || arena.phase === 'MAIN_1') &&
        !arena.winnerTeam
          ? group.perms.find((p) => arenaCanAttack(p, arena) && !selectedAttackers.includes(p.instanceId))
          : undefined;
      const groupAttackingCount = group.perms.filter(
        (p) => selectedAttackers.includes(p.instanceId) || arena.combat.attackers.includes(p.instanceId)
      ).length;
      return (
        <ArenaPermanentTile
          key={group.key}
          perm={group.top}
          card={group.card}
          stats={stats}
          facesUp={facesUp}
          isEnemy={isEnemy}
          isAttacking={groupAttackingCount > 0}
          isValidSpellTarget={Boolean(aimedGroupPerm)}
          isSignature={Boolean(isCareerMode && isHumanSeat && careerSignatureCardId && group.card.id === careerSignatureCardId)}
          stackCount={group.perms.length}
          memberIds={group.perms.map((p) => p.instanceId).join(' ')}
          onClick={() => {
            if (suppressClickAfterDragRef.current) return;
            if (aimedGroupPerm && pendingTarget) {
              resolvePendingTarget({ seatId, permanentId: aimedGroupPerm.instanceId });
              return;
            }
            playSfx('CLICK');
            setExpandedGroup((prev) =>
              prev?.key === group.key ? null : { seatId, key: group.key }
            );
          }}
          onPointerDown={(e) => {
            if (readyGroupAttacker) {
              const rect = e.currentTarget.getBoundingClientRect();
              setDragAttack({
                permId: readyGroupAttacker.instanceId,
                fromX: rect.left + rect.width / 2,
                fromY: rect.top + rect.height / 2,
                currX: e.clientX,
                currY: e.clientY,
                hoverSeatId: null,
              });
            }
          }}
          onMouseEnter={() =>
            hoverCard({
              card: group.card,
              tokenArts: tokenArtsOf(arena, group.top),
              seatName: `${seat.name} · ${group.perms.length}× ${group.card.name}`,
            })
          }
          onMouseLeave={() => hoverCard(null)}
        />
      );
    };

    // Stack identical lands by (cardId + tapped) just like MTG Arena (Floresta ×3!)
    const landStackMap = new Map<
      string,
      { cardId: string; tapped: boolean; perms: ArenaPermanent[] }
    >();
    for (const lp of lands) {
      const key = `${lp.cardId}_${lp.tapped ? 'T' : 'U'}_${lp.copying?.keeps ?? ''}`;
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
      // "Target permanent" reaches lands too: any one of the pile will do.
      const aimed = stack.perms.find((p) => {
        const spot = { seatId, permanentId: p.instanceId };
        if (pendingTarget?.kind === 'SPELL') {
          return (
            (isEnemy || pendingTarget.allowFriendlyCreature) &&
            canCastSpellAtTarget(arena, 'PLAYER', pendingTarget.card, spot, pendingTarget.chosenModeIndex)
          );
        }
        if (pendingTarget?.kind === 'ACTIVATED_ABILITY') {
          return isLegalAbilityTarget(arena, 'PLAYER', pendingTarget.card, pendingTarget.ability, spot, pendingTarget.permId, pendingTarget.xValue);
        }
        return (
          (pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER') &&
          pendingTarget.targets.some((t) => t.permanentId === p.instanceId)
        );
      });
      const canTapOne =
        !aimed &&
        isHumanSeat &&
        !isPreGamePending &&
        !stack.tapped &&
        arenaCanTapMana(arena, topPerm);
      const landAbilities = !aimed && isHumanSeat && !isPreGamePending && !arena.winnerTeam ? permanentAbilities(card, topPerm) : [];
      const canUse = (ab: (typeof landAbilities)[number]) => arenaCanAffordActivatedAbility(arena, 'PLAYER', topPerm, ab);
      const readyAbility = landAbilities.find(canUse);

      const tapLand = () => {
        const producible = manaColorsOf(arena, topPerm);
        if (producible.length > 1 && getManaFilter(card)?.outputs.length !== 1) {
          playSfx('CLICK');
          const rect = document.querySelector(`[data-perm-id="${topPerm.instanceId}"]`)?.getBoundingClientRect();
          const vw = window.innerWidth;
          setPendingManaPicker({
            permId: topPerm.instanceId,
            cardName: card.name,
            ...manaPickerOptions(arena, topPerm, producible),
            x: rect ? Math.min(vw - 90, Math.max(90, rect.left + rect.width / 2)) : vw / 2,
            y: rect ? Math.max(76, rect.top - 8) : window.innerHeight / 2,
          });
        } else {
          playSfx('MANA');
          applyManualManaTap((cur) => arenaTapMana(cur, 'PLAYER', topPerm.instanceId, producible[0]));
        }
      };
      /** Mana first: that is what a land is touched for most of the time. */
      const askLand = () => {
        playSfx('CLICK');
        setAbilityPrompt({
          permId: topPerm.instanceId,
          cardName: card.name,
          actions: [
            ...(canTapOne ? [{ id: 'mana', title: 'Gerar mana', run: tapLand }] : []),
            ...landAbilities.map((ab): AbilityPromptAction => {
              const display = getAbilityDisplay(ab);
              return {
                id: ab.id,
                cost: display.cost,
                title: display.title,
                detail: [display.detail, describeCostPicks(arena, 'PLAYER', topPerm.instanceId, ab)].filter(Boolean).join(' ') || undefined,
                needsTarget: ab.targetMode !== 'NONE',
                blocked: canUse(ab) ? undefined : abilityBlockReason(ab, topPerm),
                run: () => beginAbility({ permId: topPerm.instanceId, card }, ab),
              };
            }),
          ],
        });
      };

      return (
        <ArenaPermanentTile
          key={`${stack.cardId}-${stack.tapped ? 't' : 'u'}-${topPerm.copying?.keeps ?? ''}`}
          perm={topPerm}
          card={card}
          facesUp={facesUp}
          stackCount={count}
          memberIds={stack.perms.map((p) => p.instanceId).join(' ')}
          canTapMana={canTapOne}
          isEnemy={isEnemy}
          isValidSpellTarget={Boolean(aimed)}
          onClick={() => {
            if (aimed) {
              resolvePendingTarget({ seatId, permanentId: aimed.instanceId });
              return;
            }
            if (readyAbility && !pendingTarget) askLand();
            else if (canTapOne) tapLand();
          }}
          onMouseEnter={() =>
            hoverCard({
              card,
              seatName: `${seat.name} · ${count}× ${card.name} (${
                stack.tapped ? 'Virados' : 'Desvirados'
              })`,
            })
          }
          onMouseLeave={() => hoverCard(null)}
        />
      );
    };

    const isSeatFxHighlighted = activeFxHighlight?.seatId === seatId;

    // MTG Arena Centered Portrait + Circular Life Medallion (Screenshots 1, 3, 4, 5!)
    const canTargetOwnFace =
      !isEnemy &&
      Boolean(
        (pendingTarget?.kind === 'ACTIVATED_ABILITY' && pendingTarget.ability.script?.target?.players === 'ANY') ||
          (pendingTarget?.kind === 'SPELL' && pendingTarget.allowOwnFace) ||
          ((pendingTarget?.kind === 'LOYALTY' || pendingTarget?.kind === 'TRIGGER') &&
            pendingTarget.targets.some((t) => t.face && t.seatId === 'PLAYER')) ||
          dragAimSpell?.allowOwnFace
      );
    const canTargetEnemyFace =
      isEnemy &&
      !seat.eliminated &&
      Boolean(pendingTarget?.allowFace || dragAimSpell?.allowFace);
    const canTargetThisFace = canTargetEnemyFace || canTargetOwnFace;
    const cmdEntries = (Object.entries(seat.commanderDamageTaken ?? {}) as Array<[SeatId, number]>).filter(
      ([, dmg]) => (dmg ?? 0) > 0
    );
    const maxCmdTaken = cmdEntries.reduce((m, [, d]) => Math.max(m, d), 0);
    const cmdTooltip = cmdEntries
      .map(([fromId, d]) => `${arena.seats[fromId]?.name ?? fromId}: ${d}/21`)
      .join(' · ');

    const renderLifeMedallion = () => (
      <button
        type="button"
        disabled={seat.eliminated || (!isEnemy && !canTargetOwnFace)}
        onClick={() => {
          if (canTargetEnemyFace && pendingTarget?.allowFace) {
            resolvePendingTarget({ seatId, face: true });
          } else if (canTargetOwnFace && pendingTarget) {
            resolvePendingTarget({ seatId: 'PLAYER', face: true });
          } else if (isEnemy) {
            playSfx('CLICK');
            setTargetSeatId(seatId);
          }
        }}
        className="group relative flex flex-col items-center focus:outline-none"
      >
          {maxCmdTaken > 0 && !seat.eliminated && (
            <span
              title={`Dano de Comandante recebido: ${cmdTooltip}`}
              className={`absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold leading-none shadow-md ${
                maxCmdTaken >= 15
                  ? 'animate-pulse border-rose-300 bg-rose-700 text-white'
                  : 'border-[#f2cf84]/80 bg-[#241806]/95 text-[#fbeecb]'
              }`}
            >
              👑 {maxCmdTaken}/21
            </span>
          )}
          {/* Circular Avatar Ring + Overlapping Life Total Orb */}
          <div
            data-life-orb={seatId}
            data-target-ok={canTargetThisFace || undefined}
            className={`relative flex h-14 w-14 items-center justify-center rounded-full border-[3px] bg-black p-0.5 shadow-2xl transition board:h-[clamp(52px,8.4dvh,88px)] board:w-[clamp(52px,8.4dvh,88px)] short:h-11 short:w-11 ${
              (lifeFlash[seatId]?.delta ?? 0) > 0
                ? 'duel-orb-heal'
                : (lifeFlash[seatId]?.delta ?? 0) <= -3
                  ? 'duel-orb-hit'
                  : ''
            } ${
              canTargetThisFace
                ? 'border-emerald-300 ring-2 ring-emerald-300 target-ring shadow-[0_0_26px_rgba(52,211,153,0.85)]'
                : lifeFlash[seatId]?.delta && (lifeFlash[seatId]?.delta ?? 0) < 0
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
              className={`absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 px-3 py-1 font-display text-base sm:text-lg font-black leading-none shadow-lg tabular-nums ${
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
                key={lifeFlash[seatId]?.ts}
                className={`fx-pop fx-pop-number absolute left-1/2 top-1/3 z-10 ${(lifeFlash[seatId]?.delta ?? 0) > 0 ? 'text-[#9ff0b8]' : 'text-[#ff9a8a]'}`}
                style={{ animationDelay: '220ms' }}
              >
                {(lifeFlash[seatId]?.delta ?? 0) > 0 ? '+' : '\u2212'}
                {Math.abs(lifeFlash[seatId]?.delta ?? 0)}
              </span>
            )}
          </div>

      </button>
    );

    // One line on desktop; phones break a long row in two so cards stay readable.
    const rowStyle = (count: number, tile: string, phoneMax: number) =>
      ({
        '--n': Math.max(1, !isDesktop && count > phoneMax ? Math.ceil(count / 2) : count),
        // Two lines still have to fit the half of the table.
        '--tile': !isDesktop && count > phoneMax ? `calc(var(${tile}) * 0.8)` : `var(${tile})`,
        flexWrap: isDesktop ? 'nowrap' : 'wrap',
      }) as React.CSSProperties;

    // Back row: lands left, portrait and life in the middle, everything else right.
    const renderBackRow = () => (
      <div
        className="grid w-full items-center gap-3 board:gap-6"
        style={{
          // Phones give each side room in proportion to its cards; desktop keeps the portrait centred.
          gridTemplateColumns: isDesktop
            ? 'minmax(0,1fr) auto minmax(0,1fr)'
            : `minmax(0,${Math.min(3, landStacks.length) + 1}fr) auto minmax(0,${Math.min(3, artifactGroups.length) + 1}fr)`,
        }}
      >
        <div className="duel-row justify-end" style={rowStyle(landStacks.length, '--tile-back', 3)}>
          {landStacks.map(renderLandStack)}
        </div>
        <div className="relative">
          {renderLifeMedallion()}
          {isHumanSeat && getTotalMana(seat.manaPool) > 0 && (
            <div
              title="Mana disponível"
              className="absolute left-full top-0 z-20 ml-1 flex -translate-y-1/2 items-center gap-1.5 rounded-full border border-[#d6a954]/60 bg-black/90 px-2.5 py-1 shadow-lg"
            >
              {MANA_ORDER.filter((c) => seat.manaPool[c] > 0).map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-white"
                >
                  <MtgManaIcon color={c} size="sm" />
                  {seat.manaPool[c] > 1 && <span>×{seat.manaPool[c]}</span>}
                </span>
              ))}
              {manaUndoStack.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    undoManaTap();
                  }}
                  title="Desfazer mana virado [Z]"
                  aria-label="Desfazer mana"
                  className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/10 text-slate-100 hover:border-[#f2cf84] hover:text-[#f2cf84] active:scale-90"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
        <div className="duel-row justify-start" style={rowStyle(artifactGroups.length, '--tile-back', 3)}>
          {artifactGroups.map(renderPermanentGroup)}
        </div>
      </div>
    );

    // Front row: creatures facing the centre line. Keeps its height while empty.
    const renderCreatureRow = () => (
      <div
        className="duel-row min-h-[calc(var(--tile-front)*1.12)] w-full justify-center"
        style={rowStyle(creatureGroups.length, '--tile-front', 5)}
      >
        {creatureGroups.map(renderPermanentGroup)}
      </div>
    );

    const opponentHeader = !isHumanSeat && (
      <div
        className={`relative z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-2.5 short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ${
          facesUp ? 'pb-1.5' : isShort ? 'pt-1' : isDesktop && arena.format !== '1V1' ? 'pt-12' : arena.format === '1V1' ? 'pt-1.5 board:max-[1023px]:pt-14' : 'pt-1.5'
        }`}
      >
            <div className="flex min-w-0 justify-end short:col-start-2 short:row-start-1 short:justify-start">
              <div className="inline-flex max-w-full flex-col rounded-lg border border-white/10 bg-black/65 short:max-w-[130px] px-2.5 py-1 backdrop-blur-md">
                <p className="truncate font-display text-xs font-bold text-white">
                  {seat.name}
                </p>
                {isCareerMode && !seat.isHuman && (
                  <p className="truncate text-[11px] font-semibold text-[#f0cb7f]" title={getFightLevel(arena.difficulty, arena.mtgFormat ?? 'STANDARD').description}>
                    {getFightLevel(arena.difficulty, arena.mtgFormat ?? 'STANDARD').label}
                  </p>
                )}
                {(commanderCard || totalCmdDmgTaken > 0 || seat.poisonCounters > 0 || Boolean(seat.speed)) && (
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
                    {seat.speed ? (
                      <span className="text-sky-300" title="Velocidade">
                        🏁{seat.speed}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Face-down hand peeking from the edge of the table */}
            <div
              data-opp-hand={seatId}
              title={`${seat.hand.length} carta(s) na mão`}
              className={`flex h-8 min-w-[72px] items-end justify-center board:h-10 short:hidden ${isDesktop && arena.format !== '1V1' ? 'max-[1535px]:hidden' : ''}`}
            >
              {seat.hand.slice(0, 10).map((id, i, all) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={id}
                  src={MTG_CARD_BACK_SVG}
                  alt=""
                  className="h-14 w-10 shrink-0 rounded-[4px] border border-black/70 shadow-md board:h-[70px] board:w-[50px]"
                  style={{
                    marginLeft: i === 0 ? 0 : -24,
                    rotate: `${(i - (all.length - 1) / 2) * (facesUp ? 4 : -4)}deg`,
                    translate: `0 ${facesUp ? 55 : 0}%`,
                  }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-start gap-1 whitespace-nowrap text-[11px] board:flex-nowrap short:col-start-2 short:row-start-1 short:ml-[136px]">
              <span className="rounded-full border border-white/12 bg-black/60 px-2 py-1 font-mono font-bold text-slate-200">
                Mão {seat.hand.length}
              </span>
              <span className="hidden rounded-full border border-white/12 bg-black/60 px-2 py-1 font-mono font-bold text-slate-300 board:inline-block short:hidden">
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
                aria-label={`Cemitério de ${seat.name}: ${seat.graveyard.length}`}
                className="rounded-full border border-white/12 bg-black/60 px-2 py-1.5 font-mono font-bold text-slate-300 hover:border-[#5ec2e6] hover:text-[#5ec2e6] board:py-1"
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
                aria-label={`Exílio de ${seat.name}: ${seat.exile.length}`}
                className="rounded-full border border-white/12 bg-black/60 px-2 py-1.5 font-mono font-bold text-slate-300 hover:border-fuchsia-400 hover:text-fuchsia-300 board:py-1"
              >
                EXÍLIO {seat.exile.length}
              </button>
              {commanderCard && (
                <button
                  type="button"
                  onMouseEnter={() =>
                    hoverCard({
                      card: commanderCard,
                      seatName: `${seat.name} · Zona COM${
                        seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
                      }`,
                    })
                  }
                  onMouseLeave={() => hoverCard(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d6a954]/60 bg-[#1f1608]/90 px-2 py-1 font-mono font-bold text-[#f0cb7f]"
                >
                  <Crown className="h-3 w-3" />
                  {seat.commanderInZone ? 'COM' : seat.battlefield.some((p) => p.isCommander) ? 'Campo' : 'Fora'}
                </button>
              )}
            </div>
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
        className={`duel-seat relative flex h-full min-h-0 flex-col justify-between overflow-clip ${
          isHumanSeat && handDrag ? (handDrag.ready ? 'is-drop-zone is-drop-ready' : 'is-drop-zone') : ''
        } ${
          seat.eliminated ? 'opacity-45 grayscale' : ''
        }`}
        style={
          (isShort
            ? { '--tile-front': '14dvh', '--tile-back': '10.5dvh', '--hand-w': '17dvh', '--hand-tilt': '1.8deg' }
            : isDesktop
            ? arena.format === '1V1'
              ? {
                  '--tile-front': '16.5dvh',
                  '--tile-back': '10.5dvh',
                  '--hand-w': 'clamp(84px, 14dvh, 168px)',
                }
              : {
                  '--tile-front': '11.5dvh',
                  '--tile-back': '8dvh',
                  '--hand-w': 'clamp(76px, 11.5dvh, 132px)',
                }
            : {
                '--tile-front': isHumanSeat ? 'min(21vw, 10.5dvh)' : 'min(18vw, 8.6dvh)',
                '--tile-back': isHumanSeat ? 'min(14vw, 7dvh)' : 'min(12vw, 5.8dvh)',
                '--hand-w': 'min(24vw, 14dvh)',
                '--hand-tilt': '1.4deg',
                '--hand-pad': '0.16',
              }) as unknown as React.CSSProperties
        }
      >
        {dragAttack && isEnemy && dragAttack.hoverSeatId === seatId && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center">
            <span className="rounded-full border border-orange-300 bg-orange-950/92 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wide text-orange-100 shadow-2xl">
              Solte para atacar {seat.name}
            </span>
          </div>
        )}
        <PlaymatBackdrop theme={playmatTheme} seam={facesUp ? 'top' : 'bottom'} />

        {/* Whose turn it is, targets and effects: a soft light on the mat instead of borders */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-shadow duration-500 ${
            seat.eliminated
              ? ''
              : dragAttack && isEnemy && dragAttack.hoverSeatId === seatId
                ? 'shadow-[inset_0_0_90px_rgba(251,146,60,0.6)]'
                : dragAttack && isEnemy
                  ? 'shadow-[inset_0_0_60px_rgba(251,191,36,0.3)]'
                  : isSeatFxHighlighted
                    ? 'shadow-[inset_0_0_70px_rgba(94,194,230,0.35)]'
                    : isActive
                      ? PHASE_META[arena.phase]?.tone === 'combat'
                        ? 'shadow-[inset_0_0_80px_rgba(251,146,60,0.32)]'
                        : 'shadow-[inset_0_0_80px_rgba(214,169,84,0.24)]'
                      : isTargetedEnemy && arena.format !== '1V1'
                        ? 'shadow-[inset_0_0_60px_rgba(244,63,94,0.3)]'
                        : ''
          }`}
        />

        {!facesUp && opponentHeader}

        {/* Two rows: creatures face the centre line, lands and support sit behind them */}
        <div
          className={`relative z-10 flex min-h-0 flex-1 flex-col justify-evenly gap-1.5 px-2 board:px-4 ${
            isShort ? 'gap-0.5 py-0.5' : facesUp ? 'pt-3' : 'pb-3'
          }`}
        >
          {facesUp ? renderCreatureRow() : renderBackRow()}
          {facesUp ? renderBackRow() : renderCreatureRow()}
        </div>

        {facesUp && opponentHeader}

        {/* HUMAN PLAYER BOTTOM STAGE: Centered Life Medallion + Left Zones + Fanned Hand + Glowing Commander Slot */}
        {isHumanSeat && (
          <div className="relative z-20 flex flex-col">
            <div
              className={`grid grid-cols-[auto_minmax(0,1fr)] items-end gap-1.5 px-2 board:gap-2 board:px-3 ${
                arena.format === '1V1'
                  ? 'board:grid-cols-[minmax(248px,auto)_minmax(0,1fr)_248px] short:grid-cols-[auto_minmax(0,1fr)_208px]'
                  : 'board:grid-cols-[auto_minmax(0,1fr)_248px] short:grid-cols-[auto_minmax(0,1fr)_208px]'
              }`}
            >
              {/* Bottom-Left: Deck / Graveyard / Exile + Player Nameplate (Screenshot 1 bottom-left!) */}
              <div className="flex shrink-0 items-end gap-1.5 pb-2">
                {/* Command zone: glows when the commander can be cast */}
                {commanderCard && (
                  <button
                    type="button"
                    onMouseEnter={() =>
                      hoverCard({
                        card: commanderCard,
                        seatName: `Zona de Comando${
                          seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
                        }`,
                      })
                    }
                    onMouseLeave={() => hoverCard(null)}
                    data-commander-zone={canCastMyCommander ? 'ready' : 'idle'}
                    onClick={() => {
                      if (canCastMyCommander) castMyCommander(commanderCard);
                    }}
                    className="flex shrink-0 flex-col items-center"
                  >
                    <span className="relative z-10 mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-[#f0cb7f]">
                      👑 COM{seat.commanderTax > 0 ? `+${seat.commanderTax}` : ''}
                    </span>
                    <div
                      className={`w-[42px] board:w-[clamp(60px,8.6dvh,92px)] overflow-hidden rounded-[6px] border-2 bg-black/60 shadow-xl transition ${
                        canCastMyCommander
                          ? 'border-[#38bdf8] ring-2 ring-[#38bdf8] shadow-[0_0_20px_rgba(56,189,248,0.85)] cursor-pointer'
                          : seat.commanderInZone
                            ? 'border-[#d6a954]/80'
                            : 'border-slate-700 opacity-35'
                      }`}
                    >
                      <RealMtgCard card={commanderCard} size="normal" />
                    </div>
                  </button>
                )}

                <div data-deck-pile="PLAYER" className="flex flex-col items-center">
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-200">
                    GRIM {seat.deck.length}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={MTG_CARD_BACK_SVG}
                    alt="Grimório"
                    loading="lazy"
                    decoding="async"
                    className="aspect-[5/7] w-[26px] board:w-[clamp(38px,5.6dvh,60px)] rounded-[5px] border border-[#d6a954]/35 shadow-md"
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
                  aria-label={`Seu cemitério: ${seat.graveyard.length}`}
                  className="group flex flex-col items-center"
                >
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-300 group-hover:text-[#5ec2e6]">
                    CEM {seat.graveyard.length}
                  </span>
                  <div className="flex aspect-[5/7] w-[26px] board:w-[clamp(38px,5.6dvh,60px)] items-center justify-center overflow-hidden rounded-[5px] border border-white/20 bg-black/60">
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
                  aria-label={`Seu exílio: ${seat.exile.length}`}
                  className="group flex flex-col items-center"
                >
                  <span className="mb-0.5 rounded bg-black/85 px-1.5 font-mono text-[9px] font-bold text-slate-300 group-hover:text-fuchsia-300">
                    <span className="board:hidden">EX</span>
                    <span className="hidden board:inline">EXÍLIO</span> {seat.exile.length}
                  </span>
                  <div className="flex aspect-[5/7] w-[26px] board:w-[clamp(38px,5.6dvh,60px)] items-center justify-center overflow-hidden rounded-[5px] border border-white/20 bg-black/60">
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

              {/* Fanned hand (expands full-width over bottom edge on touch without blocking the battlefield) */}
              {isTouch && handExpanded && (
                <div
                  aria-hidden="true"
                  onClick={() => {
                    setHandExpanded(false);
                    setSelectedHandId(null);
                  }}
                  className="fixed inset-0 z-[52] bg-black/15"
                />
              )}
              <div
                className={`duel-hand ${isTouch && handExpanded ? 'is-expanded' : ''}`}
                style={{
                  '--n': Math.max(
                    1,
                    seat.hand.length +
                      (seat.suspended?.length ?? 0) +
                      (seat.adventureReady?.length ?? 0) +
                      (topPlay ? 1 : 0) +
                      yardLands(arena, 'PLAYER').length
                  ),
                } as React.CSSProperties}
              >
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
                      seat.landsPlayedThisTurn < arenaLandsAllowed(arena, 'PLAYER');
                    const isReadSpell = getSpellScript(card) !== null;
                    const isCounterspellCard = !isReadSpell && isPureCounterspell(card);
                    // A spell read from its text knows by itself whether anything on the table or the stack is a legal target.
                    const noLegalChoice = isReadSpell && !canCastSpellAtTarget(arena, 'PLAYER', card);
                    const hasEnemyOnStack = arena.stack.some(
                      (s) => s.kind !== 'ABILITY' && s.controller !== 'PLAYER' && !s.countered
                    );
                    const canCast =
                      !arena.winnerTeam &&
                      !isPreGamePending &&
                      card.type !== 'LAND' &&
                      !noLegalChoice &&
                      ((isPlayerMain && arena.stack.length === 0) ||
                        (hasFlashSpeedForSeat(arena, 'PLAYER', card) &&
                          (!isCounterspellCard || hasEnemyOnStack))) &&
                      arenaCanAffordWithAutoTap(arena, 'PLAYER', card, {
                        excludeHandInstanceId: handId,
                      });

                    const handPlays =
                      arena.winnerTeam || isPreGamePending ? [] : getHandPlays(arena, 'PLAYER', handId);
                    const playOptions = handPlays.map((play) => ({
                      play,
                      reason: getHandPlayBlock(arena, 'PLAYER', handId, play),
                    }));
                    const canUseAnother = playOptions.some((o) => !o.reason);
                    const castNormally = () => {
                      if (isPreGamePending) return;
                      if (canDrop) {
                        playSfx('LAND');
                        applyArenaUpdate(arenaPlayLand(arena, 'PLAYER', handId));
                        return;
                      }
                      if (canCast) {
                        beginSpell({ handId, card });
                      } else {
                        setHoveredCard((prev) =>
                          prev?.card.id === card.id
                            ? null
                            : { card, seatName: 'Sua Mão' }
                        );
                      }
                    };

                    const normalBlock = canDrop || canCast
                      ? undefined
                      : arena.winnerTeam || isPreGamePending
                        ? 'O duelo não está em andamento.'
                        : isCounterspellCard && !hasEnemyOnStack
                          ? 'Precisa de uma mágica do rival para anular.'
                          : !isPlayerMain && (card.type === 'LAND' || !hasFlashSpeedForSeat(arena, 'PLAYER', card))
                            ? 'Só no seu turno, fora do combate.'
                            : card.type === 'LAND'
                              ? arenaLandsAllowed(arena, 'PLAYER') === 0
                                ? 'Solo Petrificado: sem terrenos neste turno.'
                                : seat.landsPlayedThisTurn >= arenaLandsAllowed(arena, 'PLAYER')
                                ? 'Você já baixou o que podia de terrenos neste turno.'
                                : 'Espere a pilha resolver.'
                              : arena.stack.length > 0 && !hasFlashSpeedForSeat(arena, 'PLAYER', card)
                                ? 'Espere a pilha resolver.'
                                : noLegalChoice
                                ? (castCostBlock(arena, 'PLAYER', card) ?? 'Não há alvo válido agora.')
                                : card.manaCost
                                  ? (arenaTowerCastBlock(arena, 'PLAYER', card) ?? 'Falta mana.')
                                  : 'Esta carta não tem custo de mana: use a outra opção.';
                    const playBlock = canUseAnother ? undefined : normalBlock;
                    const playFromHand = () => {
                      const noTarget = canCast && entersWithoutTarget(arena, 'PLAYER', card);
                      const extraCost = canCast ? describeCastCost(arena, 'PLAYER', card) : null;
                      if (!canUseAnother && !noTarget && !extraCost && !(canCast && handPlays.length > 0)) {
                        castNormally();
                        return;
                      }
                      playSfx('CLICK');
                      setHoveredCard(null);
                      const options: HandPlayOption[] = playOptions.map(({ play, reason }) => ({
                        key: `${play.kind}_${play.label}`,
                        label: play.label,
                        cost: play.cost,
                        note: play.note,
                        reason,
                        use: () => useHandPlay(handId, play),
                      }));
                      // With a cost to choose, each choice is already in the list.
                      if (card.type !== 'LAND' && !hasCastCostChoice(card)) {
                        options.unshift({
                          key: 'NORMAL',
                          label:
                            card.type === 'CREATURE' && !isPlaneswalkerCard(card)
                              ? `Conjurar a criatura ${card.power ?? 0}/${card.toughness ?? 0}`
                              : 'Conjurar',
                          cost: card.manaCost.split('//')[0].trim(),
                          warning: noTarget
                            ? 'Não há alvo válido na mesa agora: a carta entra, mas o efeito de entrada não acontece.'
                            : (extraCost ?? undefined),
                          reason: normalBlock,
                          use: castNormally,
                        });
                      }
                      setHandSheet({ card, options });
                    };
                    handPlayRef.current.set(handId, {
                      label: card.type === 'LAND' ? 'Baixar terreno' : 'Jogar carta',
                      reason: playBlock,
                      play: playFromHand,
                    });

                    return (
                      <div
                        key={handId}
                        onMouseEnter={() =>
                          hoverCard({ card, seatName: 'Sua Mão' })
                        }
                        onMouseLeave={() => hoverCard(null)}
                        onClick={() => {
                          if (isTouch) {
                            if (!handExpanded) {
                              playSfx('CLICK');
                              setHandExpanded(true);
                              setSelectedHandId(handId);
                              return;
                            }
                            if (selectedHandId !== handId) {
                              playSfx('CLICK');
                              setSelectedHandId(handId);
                              return;
                            }
                            // Second tap on already-focused playable card casts/plays immediately (MTG Arena style)
                            if (!playBlock) {
                              triggerHaptic('play');
                              setHandExpanded(false);
                              setSelectedHandId(null);
                              playFromHand();
                            } else {
                              setHoveredCard({ card, seatName: 'Sua mão', handId });
                            }
                          } else {
                            playFromHand();
                          }
                        }}
                        data-hand-id={handId}
                        style={
                          {
                            '--fan': idx - (seat.hand.length - 1) / 2,
                          } as React.CSSProperties
                        }
                        className={`duel-hand-card shrink-0 cursor-grab rounded-[7px] ${handDrag?.handId === handId ? 'is-dragged' : ''} ${
                          isTouch && handExpanded && selectedHandId === handId ? 'is-selected ring-2 ring-[#f2cf84] shadow-[0_0_24px_rgba(242,207,132,0.85)]' : ''
                        } ${
                          canDrop || canCast || canUseAnother
                            ? 'is-playable ring-2 ring-[#38bdf8] shadow-[0_0_18px_rgba(56,189,248,0.75)]'
                            : ''
                        } ${scan?.quality === 'PRISMATIC' ? 'ring-[#d6a954]' : ''}`}
                      >
                        <RealMtgCard card={card} size="normal" />
                      </div>
                    );
                  })}
                  {(seat.suspended ?? []).map(({ cardId, counters }, idx) => {
                    const card = CARDS_BY_ID.get(cardId);
                    if (!card) return null;
                    return (
                      <button
                        key={`sus_${cardId}_${idx}`}
                        type="button"
                        aria-label={`${card.name} suspensa: faltam ${counters} turnos`}
                        onMouseEnter={() => hoverCard({ card, seatName: 'Exílio (suspensa)' })}
                        onMouseLeave={() => hoverCard(null)}
                        onClick={() => setHoveredCard({ card, seatName: 'Exílio (suspensa)' })}
                        style={{ '--fan': (seat.hand.length + 1) / 2 + (seat.adventureReady?.length ?? 0) + idx } as React.CSSProperties}
                        className="duel-hand-card is-exiled relative shrink-0 rounded-[7px]"
                      >
                        <RealMtgCard card={card} size="normal" />
                        <span className="absolute inset-x-1 top-6 rounded bg-indigo-700 px-1 py-0.5 text-center text-[11px] font-bold text-white">
                          Faltam {counters}
                        </span>
                      </button>
                    );
                  })}
                  {(seat.adventureReady ?? []).map((cardId, idx) => {
                    const card = CARDS_BY_ID.get(cardId);
                    if (!card) return null;
                    const ready = !arena.winnerTeam && !isPreGamePending && canCastAdventurer(arena, 'PLAYER', cardId);
                    return (
                      <button
                        key={`adv_${cardId}_${idx}`}
                        type="button"
                        aria-label={`Conjurar ${card.name} do exílio`}
                        onMouseEnter={() => hoverCard({ card, seatName: 'Exílio (aventura)' })}
                        onMouseLeave={() => hoverCard(null)}
                        onClick={() => {
                          if (!ready) {
                            playSfx('SCAN_ALERT');
                            setDropNotice('No exílio: conjure no seu turno, com mana.');
                            return;
                          }
                          playSfx('SPELL');
                          setHoveredCard(null);
                          setArena(arenaCastAdventurerSmart(arena, 'PLAYER', cardId));
                        }}
                        style={{ '--fan': (seat.hand.length + 1) / 2 + idx } as React.CSSProperties}
                        className={`duel-hand-card is-exiled relative shrink-0 rounded-[7px] ${ready ? 'is-playable ring-2 ring-[#38bdf8]' : ''}`}
                      >
                        <RealMtgCard card={card} size="normal" />
                        <span className="absolute inset-x-1 top-6 rounded bg-indigo-700 px-1 py-0.5 text-center text-[11px] font-bold text-white">
                          <span className="board:hidden short:inline">EXÍLIO</span>
                          <span className="hidden board:inline short:hidden">No exílio</span>
                        </span>
                      </button>
                    );
                  })}
                  {topPlay && (
                    <button
                      type="button"
                      aria-label={topPlay.cost === null ? `${topPlay.card.name}, no topo do grimório` : `Jogar ${topPlay.card.name} do topo do grimório`}
                      onMouseEnter={() => hoverCard({ card: topPlay.card, seatName: 'Topo do seu grimório' })}
                      onMouseLeave={() => hoverCard(null)}
                      onClick={() => {
                        if (topPlay.cost !== null && !isPreGamePending) {
                          setHoveredCard(null);
                          playFromZone(LIBRARY_TOP, topPlay.card);
                          return;
                        }
                        playSfx('SCAN_ALERT');
                        setDropNotice('Topo do grimório: você pode ver esta carta, mas não jogá-la agora.');
                      }}
                      style={{ '--fan': (seat.hand.length + 1) / 2 + (seat.adventureReady?.length ?? 0) + (seat.suspended?.length ?? 0) + yardLands(arena, 'PLAYER').length } as React.CSSProperties}
                      className={`duel-hand-card is-exiled relative shrink-0 rounded-[7px] ${topPlay.cost !== null && !isPreGamePending ? 'is-playable ring-2 ring-[#38bdf8]' : ''}`}
                    >
                      <RealMtgCard card={topPlay.card} size="normal" />
                      <span className="absolute inset-x-1 top-6 rounded bg-sky-800 px-1 py-0.5 text-center text-[11px] font-bold text-white">
                        <span className="board:hidden short:inline">TOPO</span>
                        <span className="hidden board:inline short:hidden">Topo do grimório</span>
                      </span>
                    </button>
                  )}
                  {yardLands(arena, 'PLAYER').map((cardId, idx) => {
                    const card = CARDS_BY_ID.get(cardId);
                    if (!card) return null;
                    const ready = !isPreGamePending && canPlayYardLand(arena, 'PLAYER', cardId);
                    return (
                      <button
                        key={`yard_${cardId}`}
                        type="button"
                        aria-label={`Jogar ${card.name} do cemitério`}
                        onMouseEnter={() => hoverCard({ card, seatName: 'Seu cemitério' })}
                        onMouseLeave={() => hoverCard(null)}
                        onClick={() => {
                          if (!ready) {
                            playSfx('SCAN_ALERT');
                            setDropNotice('No cemitério: jogue no seu turno, se ainda puder baixar um terreno.');
                            return;
                          }
                          playSfx('LAND');
                          setHoveredCard(null);
                          applyArenaUpdate(arenaPlayYardLand(arena, 'PLAYER', cardId));
                        }}
                        style={{ '--fan': (seat.hand.length + 1) / 2 + (seat.adventureReady?.length ?? 0) + (seat.suspended?.length ?? 0) + idx } as React.CSSProperties}
                        className={`duel-hand-card is-exiled relative shrink-0 rounded-[7px] ${ready ? 'is-playable ring-2 ring-[#38bdf8]' : ''}`}
                      >
                        <RealMtgCard card={card} size="normal" />
                        <span className="absolute inset-x-1 top-6 rounded bg-emerald-800 px-1 py-0.5 text-center text-[11px] font-bold text-white">
                          <span className="board:hidden short:inline">CEM</span>
                          <span className="hidden board:inline short:hidden">No cemitério</span>
                        </span>
                      </button>
                    );
                  })}
              </div>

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
    <TokenArtsProvider state={arena}>
    <div data-duel-board="true" className={arena ? undefined : 'space-y-2.5'}>
      {/* In-Game Menu Drawer (only during a live match) */}
      {arena && showConfigDrawer && (
        <section className="game-surface-gold fixed inset-x-2 top-2 z-[70] mx-auto max-h-[calc(100dvh-16px)] max-w-[1200px] space-y-3.5 overflow-y-auto rounded-[9px] p-4 shadow-2xl">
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
              <Link
                href="/"
                className="game-btn-bevel inline-flex items-center gap-1.5 rounded-[6px] border-rose-400/50 border-b-[#0a0d13] bg-[#1d1218] px-3 py-1.5 font-display text-[11px] font-bold text-rose-100 hover:border-rose-300"
              >
                Sair do duelo
              </Link>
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
                          : 'border-white/10 bg-well text-slate-400 hover:border-[#6f5322] hover:text-slate-200'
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
                          : 'border-white/10 bg-well text-slate-500 hover:border-slate-600'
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

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1">
                  <span className="block font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                    Formato
                  </span>
                  <select
                    value={mtgFormat}
                    onChange={(e) => {
                      setMtgFormat(e.target.value as MtgFormatId);
                    }}
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well px-2.5 py-1.5 text-xs font-semibold text-[#f4e8ca] focus:border-[#e8be6c] focus:outline-none"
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
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well px-2.5 py-1.5 text-xs font-semibold text-[#7dd3fc] focus:border-[#e8be6c] focus:outline-none"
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
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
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
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#e8be6c] focus:outline-none"
                  >
                    <option value="">Padrão do Desafiante</option>
                    {TOP200_ARCHETYPES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.tier})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
        </section>
      )}

      {!arena ? (
        isLesson ? (
        <p className="p-8 text-center text-base text-slate-300">Preparando a mesa</p>
        ) : storyChapter ? (
        <div className="relative min-h-[calc(100dvh-100px)] overflow-hidden rounded-[10px] border border-[#c99a45]/60 p-5 sm:p-8 text-center shadow-[0_24px_64px_rgba(0,0,0,0.88)] flex flex-col items-center justify-center">
          <PlaymatBackdrop
            theme={storyChapter.playmatTheme}
          />
          <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/55 via-black/35 to-black/82" />
          <div className="game-vignette absolute inset-0 z-[1]" />

          <div className="duel-menu-stagger relative z-10 mx-auto w-full max-w-3xl space-y-6">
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

            <div className="space-y-3">
              <GameButton
                variant="primary"
                size="lg"
                onClick={startArenaMatch}
                className="arena-cta-shimmer w-full max-w-sm py-3.5 text-base tracking-[0.12em]"
              >
                <Swords className="h-5 w-5" />
                Iniciar duelo
              </GameButton>
            </div>
          </div>
        </div>
        ) : (
        <DuelLobby
          ranked={isRankedMode}
          onRanked={setIsRankedMode}
          rankedStatus={rankedStatus}
          cup={activeCupRound && activeCupDef ? { name: activeCupDef.name, roundLabel: activeCupRound.stageLabel } : undefined}
          decks={decks}
          activeDeck={activeDeck}
          onDeck={selectActiveDeck}
          formats={deckFormatEligibility}
          mtgFormat={mtgFormat}
          onMtgFormat={setMtgFormat}
          table={format}
          onTable={setFormat}
          difficulty={difficulty}
          onDifficulty={(level) => {
            setDifficulty(level);
            setSeriesFormat(getRecommendedSeriesForDifficulty(level));
          }}
          series={seriesFormat}
          onSeries={setSeriesFormat}
          opponent={primaryOpponent}
          challengers={allChallengers}
          onChallenger={(id) => {
            setSelectedNpcId(id);
            setCustomArchetypeId('');
          }}
          opponentDecks={TOP200_ARCHETYPES}
          opponentDeckId={customArchetypeId}
          onOpponentDeck={setCustomArchetypeId}
          scene={preferredPlaymatTheme}
          onScene={setPreferredPlaymatTheme}
          avatarId={playerAvatarId}
          historyCount={duelHistory.length}
          onHistory={() => setShowHistoryModal(true)}
          onStart={startArenaMatch}
        />
        )
      ) : (
        /* The table fills the screen; HUD, actions and dialogs float over it */
        <div className="relative flex h-dvh w-full select-none flex-col overflow-clip">
          {/* Top HUD: side-by-side flex bar on portrait phones (zero collision), floating corners on desktop/landscape */}
          <div className="relative z-[46] flex shrink-0 items-center justify-between gap-1.5 px-1.5 py-1.5 board:contents">
          {/* Slim HUD: menu, log, whose turn it is and what just happened */}
          <div className="z-40 flex min-w-0 flex-1 items-center gap-1.5 board:absolute board:left-0 board:top-0 board:max-w-[calc(50%-90px)] board:flex-none board:p-2.5">
              <button
                type="button"
                onClick={() => setShowConfigDrawer((v) => !v)}
                title="Menu / Configurar Mesa"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-black/65 px-2.5 font-display text-xs font-semibold text-slate-200 hover:border-[#d6a954]"
              >
                <Menu className="h-4 w-4" />
                <span className="hidden">Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLogDrawer((v) => !v)}
                title="Abrir Log & Triggers [L]"
                className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-black/65 px-2.5 font-display text-xs font-semibold text-slate-200 hover:border-[#5ec2e6]"
              >
                <MessageSquare className="h-4 w-4" />
                <span className="hidden">Log</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#5ec2e6]">
                  {arena.log.length}
                </span>
              </button>

              <span
                key={`hud-${arena.turn}-${arena.activeSeatId}`}
                title={`Turno ${arena.turn} · ${livePhaseMeta.label}`}
                className={`arena-turn-flash inline-flex h-9 min-w-0 items-center gap-1.5 rounded-lg border px-2.5 font-display text-xs font-bold ${
                  liveActiveIsPlayer
                    ? 'border-sky-300/50 bg-sky-950/75 text-sky-100'
                    : 'border-rose-300/50 bg-rose-950/75 text-rose-100'
                }`}
              >
                <span className="font-mono">T{arena.turn}</span>
                <span className="max-w-[90px] truncate">
                  {arena.activeSeatId === 'PLAYER'
                    ? 'Você'
                    : (liveActiveSeat?.name.split(' ')[0] ?? 'NPC')}
                </span>
                <span className="truncate text-white/70 board:hidden">
                  {livePhaseMeta.short}
                </span>
              </span>
              {arena.towerModifiers?.enabled && !isPreGamePending && rulesSeen && (
                <button
                  type="button"
                  aria-expanded={showTowerEffects}
                  onClick={() => setShowTowerEffects((v) => !v)}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 font-display text-xs font-bold ${
                    showTowerEffects ? 'border-[#f2cf84] bg-[#f2cf84] text-[#140e04]' : 'border-[#f2cf84]/60 bg-black/65 text-[#f2cf84]'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  <span className="sr-only board:not-sr-only">Efeitos</span>
                </button>
              )}
            <div
              className={`hidden min-w-0 max-w-[270px] items-center gap-2 overflow-hidden rounded-full border border-white/10 bg-black/60 px-3 py-1.5 ${
                arena.towerModifiers?.enabled ? 'min-[1800px]:flex' : 'xl:flex'
              }`}
            >
              {llmBossBanner && (
                <span
                  title={
                    llmBossBanner.source === 'LLM'
                      ? `IA ao vivo (${llmBossBanner.provider?.toUpperCase() ?? 'LLM'}) · Nível ${arena.difficulty}★ — "${llmBossBanner.text}"`
                      : 'Fallback tático local (defina OPENROUTER_API_KEY ou GEMINI_API_KEY em .env.local para IA ao vivo)'
                  }
                  className="inline-flex max-w-[175px] shrink-0 items-center gap-1 truncate rounded border border-[#5ec2e6]/45 bg-[#0c1a2a]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9be3ff]"
                >
                  {arena.difficulty}★{' '}
                  {llmBossBanner.source === 'LLM'
                    ? llmBossBanner.provider === 'openrouter'
                      ? 'OPENROUTER'
                      : llmBossBanner.provider === 'deepseek'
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

          </div>

          {/* Automation and speed, tucked behind one button */}
          <div className="relative z-[46] shrink-0 board:absolute board:right-0 board:top-0 board:p-2.5">
            <div className="flex items-center justify-end gap-1.5 short:flex-col-reverse short:items-end">
            <TurnClock waitKey={clock?.key ?? null} seconds={clock?.seconds ?? 0} running={Boolean(clock?.running)} onExpire={handleTimeOver} />
            <button
              type="button"
              aria-expanded={showAutomation}
              title="Automação e velocidade"
              onClick={() => setShowAutomation((v) => !v)}
              className={`flex h-9 items-center gap-1 rounded-lg border px-2 board:gap-1.5 board:px-2.5 font-mono text-[11px] font-bold ${
                showAutomation
                  ? 'border-[#d6a954] bg-[#1a1408] text-[#f0cb7f]'
                  : 'border-white/12 bg-black/65 text-slate-200 hover:border-[#d6a954]'
              }`}
            >
              <Settings2 className="h-4 w-4" />
              <span className="hidden min-[400px]:inline">
              {autoPrefs.holdPriority
                ? 'Prioridade'
                : autoPrefs.autoPassTurn
                  ? 'Auto-Pass'
                  : autoPrefs.speed === 'TURBO'
                    ? 'Turbo'
                    : autoPrefs.speed}
              </span>
            </button>
            </div>
            {showAutomation && (
              <div className="absolute right-0 top-full z-[60] mt-1.5 w-56 rounded-xl border border-white/15 bg-well/97 p-2 shadow-2xl board:static board:ml-auto">
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setAutoPrefs((p) => ({
                    ...p,
                    autoPassTurn: !p.autoPassTurn,
                    holdPriority: !p.autoPassTurn ? false : p.holdPriority,
                  }))
                }
                className={`rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  autoPrefs.autoPassTurn
                    ? 'border-[#5ec2e6]/70 bg-[#5ec2e6]/15 text-[#5ec2e6]'
                    : 'border-white/10 bg-well text-slate-400 hover:text-slate-200'
                }`}
              >
                Auto-Pass
              </button>
              <button
                type="button"
                onClick={() =>
                  setAutoPrefs((p) => ({ ...p, resolveAll: !p.resolveAll }))
                }
                className={`rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  autoPrefs.resolveAll
                    ? 'border-emerald-400/60 bg-emerald-950/50 text-emerald-300'
                    : 'border-white/10 bg-well text-slate-400 hover:text-slate-200'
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
                className={`rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  autoPrefs.autoAbilities
                    ? 'border-amber-400/70 bg-amber-500/15 text-[#f0cb7f]'
                    : 'border-white/10 bg-well text-slate-400 hover:text-slate-200'
                }`}
              >
                ⚡ Auto-Habilidades
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !hapticsOn;
                  setHapticsOn(next);
                  setHapticsEnabled(next);
                  if (next) triggerHaptic('tap');
                }}
                className={`rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  hapticsOn
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-white/10 bg-well text-slate-400 hover:text-slate-200'
                }`}
              >
                📳 Vibração (Celular): {hapticsOn ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleFullscreen();
                  setShowAutomation(false);
                }}
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  isFullscreen
                    ? 'border-[#d6a954]/70 bg-[#d6a954]/15 text-[#f0cb7f]'
                    : 'border-white/10 bg-well text-slate-300 hover:text-white'
                }`}
              >
                <span>{isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}</span>
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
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
                className={`rounded-md border px-3 py-2 text-left font-display text-xs font-semibold transition ${
                  autoPrefs.holdPriority
                    ? 'border-[#d6a954]/70 bg-[#d6a954]/15 text-[#f0cb7f]'
                    : 'border-white/10 bg-well text-slate-400 hover:text-slate-200'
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
                      className={`flex-1 rounded px-1.5 py-1.5 font-mono text-[11px] font-bold transition ${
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

              <p className="mt-1 font-display text-[11px] font-semibold text-slate-400">Tempo por turno</p>
              <div className="flex items-center gap-0.5 rounded-md bg-black/45 p-0.5">
                {TURN_LIMITS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={turnLimit === sec}
                    onClick={() => {
                      setTurnLimit(sec);
                      localStorage.setItem(TURN_LIMIT_KEY, String(sec));
                    }}
                    className={`flex-1 rounded px-1.5 py-1.5 font-mono text-[11px] font-bold transition ${
                      turnLimit === sec ? 'bg-[#d6a954] text-[#0a0d13]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sec === 0 ? 'Livre' : `${sec / 60} min`}
                  </button>
                ))}
              </div>
            </div>
              </div>
            )}
          </div>
          </div>

          {isRevealingRules && <TowerRulesReveal arena={arena} onStart={() => setRulesSeen(true)} />}

          {arena.towerModifiers?.enabled && showTowerEffects && !isPreGamePending && rulesSeen && (
            <TowerEffectsPanel
              arena={arena}
              onClose={() => setShowTowerEffects(false)}
              onUse={(id, permId) => {
                playSfx('SPELL');
                setArena((cur) => (cur ? arenaActivateTowerModifier(cur, 'PLAYER', id, permId) : cur));
              }}
            />
          )}

          {/* Targeting Prompt Floating Top Center */}
          {pendingTarget && (
            <div role="status" className="duel-target-prompt fixed z-50 flex flex-wrap items-center gap-2 rounded-xl border border-rose-400 bg-panel/95 px-3.5 py-2 text-[13px] shadow-2xl">
              <Crosshair className="h-4 w-4 shrink-0 text-rose-400" />
              <span className="font-display font-bold text-white">
                {pendingTarget.kind === 'SPELL'
                  ? `Alvo para ${pendingTarget.card.name}${
                      pendingSpellTargetKind === 'FRIENDLY_CREATURE'
                        ? ' — escolha uma criatura sua'
                        : pendingSpellTargetKind === 'ANY_CREATURE'
                        ? ' — escolha uma criatura, sua ou do rival'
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
                                  ? ' — escolha o jogador'
                                  : pendingSpellTargetKind === 'ENEMY_CREATURE'
                                    ? ' — escolha a criatura'
                                    : ''
                    }`
                  : pendingTarget.kind === 'TRIGGER'
                    ? `${pendingTarget.card.name}: escolha o alvo na mesa. ${getRulesLines(pendingTarget.card).find((l) => /\balvo\b/i.test(l.text))?.text ?? ''}`
                  : pendingTarget.kind === 'LOYALTY'
                    ? `${pendingTarget.card.name} (${pendingTarget.ability.costLabel}): ${getLoyaltyTextPt(pendingTarget.card, pendingTarget.ability.description)} Toque no alvo.`
                  : pendingTarget.kind === 'ACTIVATED_ABILITY'
                    ? `${pendingTarget.card.name}: ${getAbilityDisplay(pendingTarget.ability).title}. Escolha o alvo`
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
              {(pendingTarget.kind === 'ACTIVATED_ABILITY'
                ? pendingTarget.ability.script?.target?.players === 'ANY'
                : pendingTarget.kind === 'SPELL'
                ? pendingTarget.allowOwnFace
                : (pendingTarget.kind === 'LOYALTY' || pendingTarget.kind === 'TRIGGER') &&
                  pendingTarget.targets.some((t) => t.face && t.seatId === 'PLAYER')) && (
                  <button
                    type="button"
                    onClick={() => resolvePendingTarget({ seatId: 'PLAYER', face: true })}
                    className="rounded-md bg-emerald-500 px-2.5 py-1 font-display text-[11px] font-bold text-[#0a0d13]"
                  >
                    Mirar em você
                  </button>
                )}
              {(pendingTarget.kind !== 'TRIGGER' || pendingTarget.optional) && (
                <button
                  type="button"
                  onClick={() => {
                    if (pendingTarget.kind === 'TRIGGER') setArena(arenaChooseTriggerTarget(arena, pendingTarget.itemId));
                    else setPendingTarget(null);
                  }}
                  className="ml-auto min-h-[34px] rounded-lg border border-white/15 bg-slate-800 px-3 py-1 font-display text-xs font-bold text-slate-100 active:bg-slate-700"
                >
                  {pendingTarget.kind === 'TRIGGER' ? 'Não usar' : 'Cancelar'}
                </button>
              )}
            </div>
          )}

          {/* MOBILE SEAT SWITCHER BAR (< md): shows active turn, attacker badge, hand & creature counts */}
          {!isDesktop && arena.format !== '1V1' && (
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto px-1.5 pb-1 board:pt-[62px] short:ml-[215px] short:mr-[80px] short:pt-2.5">
            {orderedQuadrantSeats
              .filter((sid) => sid !== 'PLAYER')
              .map((sid) => {
                const s = arena.seats[sid];
                const focused = mobileFocusSeatId === sid;
                const isTurnHere = arena.activeSeatId === sid && !s.eliminated;
                const isAttackingMe = isPlayerBlocking && arena.activeSeatId === sid;
                const creatureCount = s.battlefield.filter((p) => isPermanentCurrentlyCreature(arena, p)).length;
                const myCmdOnThem = s.commanderDamageTaken?.PLAYER ?? 0;
                const theirCmdOnMe = playerSeat?.commanderDamageTaken?.[sid] ?? 0;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setMobileFocusSeatId(sid);
                      if (s.teamId !== 'A' && !s.eliminated) setTargetSeatId(sid);
                    }}
                    className={`relative flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                      s.eliminated
                        ? 'border-white/5 bg-black/50 text-slate-500 opacity-50'
                        : isAttackingMe
                          ? 'border-orange-400 bg-orange-950/80 text-orange-100 shadow-[0_0_12px_rgba(251,146,60,0.45)]'
                          : isTurnHere
                            ? 'border-rose-400/90 bg-rose-950/65 text-rose-100'
                            : focused
                              ? 'border-[#d6a954] bg-[#241c0d] text-[#f8df9c]'
                              : 'border-white/10 bg-panel text-slate-300'
                    }`}
                  >
                    {isTurnHere && (
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${isAttackingMe ? 'bg-orange-400 animate-ping' : 'bg-rose-400 animate-pulse'}`}
                      />
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.portraitUrl}
                      alt={s.name}
                      loading="lazy"
                      decoding="async"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                    <span className="max-w-[78px] truncate">{s.name.split(' ')[0]}</span>
                    <span className="font-mono font-extrabold text-white">{s.eliminated ? '☠' : s.life}</span>
                    {!s.eliminated && (
                      <span className="hidden min-[360px]:inline-flex items-center gap-1 rounded bg-black/45 px-1 py-0.5 font-mono text-[9.5px] text-slate-300">
                        {isAttackingMe ? '⚔️' : `⚔${creatureCount}`} · ✋{s.hand.length}
                      </span>
                    )}
                    {!s.eliminated && (myCmdOnThem > 0 || theirCmdOnMe > 0) && (
                      <span
                        title={`Dano de Comandante — Você neles: ${myCmdOnThem}/21 · Eles em você: ${theirCmdOnMe}/21`}
                        className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[9.5px] font-extrabold ${
                          theirCmdOnMe >= 15 || myCmdOnThem >= 15
                            ? 'bg-rose-700 text-white'
                            : 'bg-[#2a1d08] text-[#f2cf84]'
                        }`}
                      >
                        👑{myCmdOnThem > 0 ? myCmdOnThem : ''}{myCmdOnThem > 0 && theirCmdOnMe > 0 ? '/' : ''}{theirCmdOnMe > 0 ? `-${theirCmdOnMe}` : '/21'}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
          )}

          {/* ANIMATED TABLETOP STAGE CONTAINER */}
          <div
            ref={stageRef}
            onContextMenu={(e) => isTouch && e.preventDefault()}
            onPointerDownCapture={handleCardPress}
            className={`relative min-h-0 flex-1 overflow-clip bg-black ${
              shaking ? 'arena-shake' : ''
            }`}
          >
            {/* SVG Beams, MTG Mana Popups, Visual Stack ("A Pilha") & NPC Spotlight */}
            <CombatStageFx
              containerRef={stageRef}
              eventQueue={arena.eventQueue}
              stack={arena.stack}
              speed={autoPrefs.speed}
              choosingTarget={Boolean(pendingTarget)}
              playerCanRespondToStack={canRespondToEnemyStack}
              aiSpotlight={aiSpotlight}
              onHeavyImpact={triggerMicroShake}
              onHighlightChange={setActiveFxHighlight}
              onTickerUpdate={setTickerInfo}
              onResolveStackTop={() =>
                stepStack()
              }
              skipNonce={skipNonce}
              lifeShown
            />

            <div
              className={`grid h-full ${
                !isDesktop
                  ? 'absolute inset-0 grid-cols-1 grid-rows-[42%_58%]'
                  : arena.format === '1V1'
                    ? 'grid-cols-1 grid-rows-[43%_57%]'
                    : 'grid-cols-2 grid-rows-[45%_55%]'
              }`}
            >
              {(isDesktop
                ? orderedQuadrantSeats
                : [
                    arena.seats[mobileFocusSeatId] ? mobileFocusSeatId : ('AI_1' as SeatId),
                    'PLAYER' as SeatId,
                  ]
              ).map(renderSeatQuadrant)}
            </div>

            {/* Reactive glowing seam where the mats meet: shifts hue & tempo by phase/turn */}
            <div
              aria-hidden="true"
              className={`duel-seam pointer-events-none absolute inset-x-0 z-[5] h-[2.5px] ${
                PHASE_META[arena.phase]?.tone === 'combat'
                  ? 'duel-seam-combat'
                  : liveActiveIsPlayer
                    ? 'duel-seam-ally'
                    : 'duel-seam-enemy'
              } ${
                !isDesktop ? 'top-[42%]' : arena.format === '1V1' ? 'top-[43%]' : 'top-[45%]'
              }`}
            />
            {isDesktop && arena.format !== '1V1' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 z-[5] w-px bg-gradient-to-b from-transparent via-[#f2cf84]/45 to-transparent"
              />
            )}

            {/* Critical life (<= 5) edge tension vignette */}
            {playerSeat && !playerSeat.eliminated && playerSeat.life <= 5 && !arena.winnerTeam && !isPreGamePending && (
              <div
                aria-hidden="true"
                className="duel-critical-vignette pointer-events-none absolute inset-0 z-[34]"
              />
            )}

            {/* Cards in flight, burning permanents and impact sparks (filled by useBattlefieldMotion) */}
            <div
              ref={motionLayerRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[35] overflow-hidden"
            />

            {!isPreGamePending && !arena.winnerTeam && (
              <TurnBanner
                key={`${arena.turn}-${arena.activeSeatId}`}
                turn={arena.turn}
                name={liveActiveSeat?.name ?? 'Rival'}
                portrait={liveActiveSeat?.portraitUrl}
                isPlayer={arena.activeSeatId === 'PLAYER'}
                isAlly={liveActiveIsPlayer}
              />
            )}
          </div>

          {isLesson && !arena.winnerTeam && (
            <LessonPanel
              learned={learned}
              tip={lessonTip(arena, {
                learned,
                attackers: selectedAttackers.length,
                blocking: isPlayerBlocking,
                blockerPicked: selectedBlockerId !== null,
                blocks: playerBlockPairs.length,
                canBlock: playerHasLegalBlocker(arena),
                aiming: Boolean(pendingTarget),
                canRespond: canRespondToEnemyStack,
              })}
            />
          )}

          {/* Actions: MTG Arena thumb-zone bar — fixed single-row height on portrait (primary CTA always bottom-right!), compact stack on landscape, full column on desktop */}
          <div className="relative z-40 flex shrink-0 items-center justify-between gap-1.5 border-t border-white/10 bg-well px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] board:absolute board:bottom-3 board:right-3 board:w-[236px] board:flex-col short:bottom-1.5 short:right-1.5 short:w-[196px] short:gap-1 board:items-center board:gap-2 board:border-0 board:bg-transparent board:p-0">
            {/* Micro 3px turn-phase progress ribbon on portrait mobile (zero extra vertical space) */}
            {!arena.winnerTeam && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 grid h-[3px] grid-cols-5 gap-[2px] bg-black/70 board:hidden"
              >
                {(
                  [
                    ['UNTAP', 'UPKEEP', 'DRAW'],
                    ['MAIN_1'],
                    ['COMBAT_DECLARE_ATTACKERS', 'COMBAT_DECLARE_BLOCKERS', 'COMBAT_DAMAGE'],
                    ['MAIN_2'],
                    ['END'],
                  ] as const
                ).map((group, idx) => {
                  const activeIdx = ['UNTAP', 'UPKEEP', 'DRAW'].includes(arena.phase)
                    ? 0
                    : arena.phase === 'MAIN_1'
                      ? 1
                      : arena.phase.startsWith('COMBAT')
                        ? 2
                        : arena.phase === 'MAIN_2'
                          ? 3
                          : 4;
                  const isCur = idx === activeIdx;
                  const isPast = idx < activeIdx;
                  return (
                    <span
                      key={group[0]}
                      className={`h-full transition-colors duration-300 ${
                        isCur
                          ? idx === 2
                            ? 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]'
                            : liveActiveIsPlayer
                              ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]'
                              : 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                          : isPast
                            ? 'bg-white/35'
                            : 'bg-white/10'
                      }`}
                    />
                  );
                })}
              </div>
            )}
            {actionPrompt && (
              <p
                key={actionPrompt}
                className="fx-banner-in hidden w-full text-center font-display text-sm font-bold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] board:block short:hidden"
              >
                {actionPrompt}
              </p>
            )}

            {/* Secondary / Left Controls (never steal the bottom-right thumb CTA) */}
            <div className="flex min-w-0 items-center gap-1.5 board:w-full board:flex-col board:items-stretch short:gap-1">
              {isPlayerBlocking && !arena.winnerTeam ? (
                <div className="flex items-center gap-1.5 board:w-full">
                  <GameButton
                    variant="secondary"
                    size="sm"
                    className="!h-9 !px-2.5 board:flex-1 short:!h-8"
                    onClick={() => {
                      playSfx('CLICK');
                      const autoBlocks = arenaChooseSmartBlockers(arena, 'PLAYER');
                      setPlayerBlockPairs(autoBlocks);
                      setSelectedBlockerId(null);
                    }}
                  >
                    <Shield className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Auto</span>
                    <span className="hidden board:inline short:hidden">-Bloquear</span>
                  </GameButton>
                  {playerBlockPairs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerBlockPairs([]);
                        setSelectedBlockerId(null);
                      }}
                      className="inline-flex h-9 items-center rounded-full border border-white/20 bg-[#141923] px-2.5 font-display text-xs font-bold text-slate-200 hover:border-rose-400 short:h-8"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              ) : arena.activeSeatId !== 'PLAYER' && !arena.winnerTeam ? (
                <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-[#d6a954]/40 bg-black/75 px-2.5 py-1.5 board:w-full board:flex-wrap board:justify-center short:px-2 short:py-1">
                  <span className="truncate font-display text-[11px] font-bold text-[#f0cb7f]">
                    {canRespondToEnemyStack
                      ? 'Sua resposta'
                      : `Vez: ${arena.seats[arena.activeSeatId]?.name.split(' ')[0]}`}
                  </span>
                  {!canRespondToEnemyStack && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAiPaused((v) => !v)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-well px-2 font-display text-[11px] font-semibold text-white hover:border-[#d6a954]"
                      >
                        {aiPaused ? (
                          <Play className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Pause className="h-3 w-3 text-amber-300" />
                        )}
                        <span className="hidden sm:inline">{aiPaused ? 'Retomar' : 'Pausar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSkipAiTurn}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-[#d6a954] px-2 font-display text-[11px] font-bold text-[#0a0d13] hover:bg-[#e3ba68]"
                      >
                        <FastForward className="h-3 w-3" />
                        <span>Pular</span>
                      </button>
                    </>
                  )}
                </div>
              ) : (
                !arena.winnerTeam && (
                  <div className="flex items-center gap-1.5 board:w-full board:flex-col short:grid short:grid-cols-[auto_1fr] short:gap-1">
                    {isAttackStep && playerSeat?.battlefield.some((p) => arenaCanAttack(p, arena)) ? (
                      <div className="flex items-center gap-1.5 board:w-full short:col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            setSelectedAttackers(
                              playerSeat.battlefield
                                .filter((p) => arenaCanAttack(p, arena))
                                .slice(0, arenaMaxAttackers(arena, 'PLAYER'))
                                .map((p) => p.instanceId)
                            );
                          }}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-orange-400/70 bg-orange-950/85 px-3 font-display text-xs font-bold text-orange-100 hover:bg-orange-900 short:h-8 short:px-2"
                        >
                          <Swords className="h-3.5 w-3.5" />
                          <span>Atacar Todos</span>
                        </button>
                        {selectedAttackers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              playSfx('CLICK');
                              setSelectedAttackers([]);
                              setPlaneswalkerAttacks({});
                            }}
                            className="inline-flex h-9 items-center rounded-full border border-white/20 bg-[#141923] px-2.5 font-display text-xs font-bold text-slate-200 hover:border-white/40 short:h-8"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('MANA');
                            applyManualManaTap((cur) => arenaAutoTapAll(cur, 'PLAYER'));
                          }}
                          title="Virar todos os terrenos para gerar mana [A]"
                          aria-label="Gerar Mana"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#5ec2e6]/45 bg-black/65 font-display text-xs font-bold text-[#5ec2e6] hover:bg-[#5ec2e6]/20 board:w-full board:px-3 short:h-8 short:w-8 short:px-0"
                        >
                          <Zap className="h-4 w-4" />
                          <span className="hidden board:inline short:hidden">Gerar Mana</span>
                        </button>
                        {arena.activeSeatId === 'PLAYER' && arena.stack.length === 0 && (
                          <button
                            type="button"
                            onClick={handlePassFullTurn}
                            title="Passar Turno [P]"
                            className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full border border-white/20 bg-black/70 px-3 font-display text-xs font-bold text-slate-200 hover:border-white/35 board:hidden short:inline-flex short:h-8 short:px-2"
                          >
                            Passar Turno
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )
              )}
            </div>

            <div className="hidden rounded-full bg-black/55 px-2 py-1.5 board:block short:hidden">
              <PhaseTrack phase={arena.phase} isAllyTurn={liveActiveIsPlayer} />
            </div>

            {/* Primary Thumb-Zone CTA: ALWAYS anchored bottom-right on portrait, landscape & desktop */}
            <div className="ml-auto flex shrink-0 items-center gap-1.5 board:ml-0 board:w-full board:flex-col board:items-stretch">
              {!arena.winnerTeam ? (
                <>
                  {arena.stack.length > 0 && !triggerTarget && (
                    <button
                      type="button"
                      onClick={() => stepStack()}
                      className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[#7dd3fc] bg-gradient-to-b from-[#7dd3fc] to-[#38bdf8] px-4 board:h-12 board:w-full short:h-10 font-display text-xs font-extrabold uppercase text-[#0a0d13] shadow-[0_0_20px_rgba(56,189,248,0.5)] active:scale-95"
                    >
                      {canRespondToEnemyStack
                        ? `Resolver (${arena.stack.length})`
                        : `Resolver (${arena.stack.length})`}
                    </button>
                  )}

                  {isPlayerBlocking && arena.stack.length === 0 && (() => {
                    const atkSeat = arena.seats[arena.activeSeatId];
                    let incoming = 0;
                    if (atkSeat && playerSeat) {
                      for (const aid of arena.combat.attackers) {
                        const atkPerm = atkSeat.battlefield.find((p) => p.instanceId === aid);
                        const atkCard = atkPerm && getArenaPermanentCardDef(atkPerm);
                        if (!atkPerm || !atkCard) continue;
                        const atkStats = arenaGetEffectiveStats(arena, atkPerm);
                        const kws = new Set([...atkCard.keywords, ...(atkPerm.tempKeywords ?? [])].map((k) => k.toLowerCase()));
                        const mult = kws.has('double strike') ? 2 : 1;
                        const blockers = playerBlockPairs
                          .filter((b) => b.attackerId === aid)
                          .map((b) => playerSeat.battlefield.find((p) => p.instanceId === b.blockerId))
                          .filter((p): p is ArenaPermanent => Boolean(p));
                        if (blockers.length === 0) {
                          incoming += Math.max(0, atkStats.power) * mult;
                        } else if (kws.has('trample')) {
                          const absorb = kws.has('deathtouch')
                            ? blockers.length
                            : blockers.reduce((sum, bp) => sum + Math.max(1, arenaGetEffectiveStats(arena, bp).toughness), 0);
                          incoming += Math.max(0, atkStats.power * mult - absorb);
                        }
                      }
                    }
                    const isLethalIncoming = Boolean(playerSeat && incoming >= playerSeat.life && incoming > 0);
                    return (
                      <button
                        type="button"
                        onClick={handleConfirmPlayerBlocks}
                        className={`inline-flex h-11 flex-col items-center justify-center whitespace-nowrap rounded-full border-2 px-4 font-display shadow-lg transition active:scale-95 board:h-12 board:w-full short:h-10 ${
                          isLethalIncoming
                            ? 'border-rose-300 bg-gradient-to-b from-rose-600 to-rose-800 text-white shadow-[0_0_22px_rgba(244,63,94,0.75)]'
                            : playerBlockPairs.length > 0
                              ? 'border-emerald-300 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_0_20px_rgba(16,185,129,0.55)] hover:brightness-110'
                              : 'border-sky-300 bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow-[0_0_20px_rgba(59,130,246,0.6)] hover:brightness-110'
                        }`}
                      >
                        <span className="text-xs font-extrabold leading-none">
                          {playerBlockPairs.length > 0
                            ? `Bloquear (${playerBlockPairs.length})`
                            : 'Sem bloqueios'}
                        </span>
                        <span className={`mt-0.5 font-mono text-[9.5px] font-bold leading-none ${isLethalIncoming ? 'text-rose-100' : 'text-white/85'}`}>
                          {incoming === 0
                            ? '🛡️ 0 dano'
                            : isLethalIncoming
                              ? `💀 LETAL (-${incoming})`
                              : `🩸 Sofre ${incoming}`}
                        </span>
                      </button>
                    );
                  })()}

                  {arena.activeSeatId === 'PLAYER' && arena.stack.length === 0 && (() => {
                    let attackPower = 0;
                    if (isAttackStep && selectedAttackers.length > 0 && playerSeat) {
                      for (const aid of selectedAttackers) {
                        if (planeswalkerAttacks[aid]) continue;
                        const p = playerSeat.battlefield.find((b) => b.instanceId === aid);
                        const c = p && getArenaPermanentCardDef(p);
                        if (!p || !c) continue;
                        const kws = new Set([...c.keywords, ...(p.tempKeywords ?? [])].map((k) => k.toLowerCase()));
                        const mult = kws.has('double strike') ? 2 : 1;
                        attackPower += Math.max(0, arenaGetEffectiveStats(arena, p).power) * mult;
                      }
                    }
                    const defLife = arena.seats[targetSeatId]?.life ?? 999;
                    const attackIsLethal = isAttackStep && attackPower > 0 && attackPower >= defLife;
                    return (
                      <button
                        type="button"
                        onClick={handlePhaseButton}
                        className={`inline-flex h-11 flex-col items-center justify-center whitespace-nowrap rounded-full border-2 px-5 font-display shadow-lg transition active:scale-95 board:h-12 board:w-full short:h-10 ${
                          attackIsLethal
                            ? 'border-amber-200 bg-gradient-to-b from-rose-500 to-red-700 text-white shadow-[0_0_26px_rgba(244,63,94,0.8)] hover:brightness-110'
                            : isAttackStep && selectedAttackers.length > 0
                              ? 'border-orange-300 bg-gradient-to-b from-orange-500 to-rose-600 text-white shadow-[0_0_22px_rgba(249,115,22,0.65)] hover:brightness-110'
                              : 'border-[#ffe2a4] bg-gradient-to-b from-[#f2cf84] to-[#b98632] text-[#1a1003] shadow-[0_0_20px_rgba(214,169,84,0.45)] hover:brightness-110'
                        }`}
                      >
                        <span className="text-sm font-extrabold uppercase leading-none board:text-base short:text-sm">
                          {primaryActionLabel}
                        </span>
                        {isAttackStep && attackPower > 0 && (
                          <span className="mt-0.5 font-mono text-[9.5px] font-bold leading-none text-white/95">
                            {attackIsLethal ? `💀 ${attackPower} dano · LETAL!` : `⚔️ ${attackPower} dano`}
                          </span>
                        )}
                      </button>
                    );
                  })()}

                  {arena.activeSeatId === 'PLAYER' && arena.stack.length === 0 && (
                    <button
                      type="button"
                      onClick={handlePassFullTurn}
                      title="Passar Turno [P]"
                      className="hidden h-9 items-center justify-center rounded-full border border-white/20 bg-black/70 px-3 font-display text-xs font-bold text-slate-200 hover:border-white/35 board:inline-flex short:hidden"
                    >
                      Passar Turno
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#d6a954] px-4 font-display text-xs font-extrabold uppercase text-[#0a0d13]"
                >
                  <Trophy className="h-4 w-4" />
                  Ver Resultado
                </button>
              )}
            </div>
          </div>

          {isCoinPending && (
            <CoinFlipOverlay arena={arena} avatarId={playerAvatarId} onSettled={setArena} onChooseOrder={handleChooseOrder} />
          )}

          {isMulliganPending && playerSeat && (
            <MulliganOverlay
              arena={arena}
              picked={bottomSelectedIds}
              isTouch={isTouch}
              onPointerDown={handleCardPress}
              shouldIgnoreClick={() => suppressClickAfterDragRef.current}
              onRead={(card, textSide) => {
                if (!card) hoverCard(null);
                else if (textSide) hoverCard({ card, seatName: 'Mão inicial', textSide });
                else setHoveredCard({ card, seatName: 'Mão inicial', pinned: true });
              }}
              onPick={(handId) => {
                playSfx('CLICK');
                setBottomSelectedIds((prev) =>
                  prev.includes(handId)
                    ? prev.filter((x) => x !== handId)
                    : prev.length >= arena.mulligan.cardsToBottom
                      ? [...prev.slice(1), handId]
                      : [...prev, handId]
                );
              }}
              onMulligan={() => {
                playSfx('CLICK');
                setHoveredCard(null);
                setBottomSelectedIds([]);
                setArena((cur) => (cur ? arenaPlayerTakeLondonMulligan(cur) : cur));
              }}
              onKeep={(bottom) => {
                playSfx('PORTAL');
                setHoveredCard(null);
                setBottomSelectedIds([]);
                const next = arenaPlayerKeepHand(arena, bottom);
                const swapped = next.mulligan.npcDecisions.filter((d) => d.mulligansTaken > 0);
                if (next.mulligan.status === 'DONE' && swapped.length > 0) {
                  setDropNotice(swapped.map((d) => `${d.seatName} trocou a mão e ficou com ${d.keptHandSize} cartas.`).join(' '));
                }
                setArena(next);
              }}
            />
          )}

          {/* MTG ARENA FULL CARD INSPECTION + STACKED KEYWORD GLOSSARY TOOLTIPS (Screenshot 2!) */}
          {hoveredCard && (
            <ArenaInspectOverlay
              card={hoveredCard.card}
              stats={hoveredCard.stats}
              seatName={hoveredCard.seatName}
              hasShieldCounter={hoveredCard.hasShieldCounter}
              counters={hoveredCard.counters}
              isToken={hoveredCard.isToken}
              tokenArts={hoveredCard.tokenArts}
              equippedInfo={hoveredCard.equippedInfo}
              textSide={hoveredCard.textSide}
              touch={isTouch || Boolean(hoveredCard.pinned)}
              action={
                hoveredCard.handId && playerSeat?.hand.includes(hoveredCard.handId)
                  ? handPlayRef.current.get(hoveredCard.handId)
                  : undefined
              }
              onCloseMobile={() => setHoveredCard(null)}
            />
          )}

          {/* Touch Quick-Card Dock: sits right above the expanded hand so you read & play without blacking out the board */}
          {isTouch && handExpanded && selectedHandId && (() => {
            const card = CARDS_BY_ID.get(extractCardId(selectedHandId));
            const entry = handPlayRef.current.get(selectedHandId);
            if (!card || !entry) return null;
            const rulesPreview = getRulesLines(card)
              .map((l) => (l.cost ? `${l.cost}: ${l.text}` : l.text))
              .join(' · ');
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="fixed inset-x-2.5 top-[44dvh] -translate-y-1/2 short:top-2 short:translate-y-0 z-[56] mx-auto max-w-md rounded-xl border border-[#f2cf84]/70 bg-[#0b101c]/95 px-3 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.9)] backdrop-blur-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-display text-[13px] font-extrabold text-[#fbeecb]">{card.name}</p>
                      {card.manaCost && (
                        <span className="shrink-0 text-[12px]">
                          <ManaText text={card.manaCost.split('//')[0].trim()} />
                        </span>
                      )}
                      {card.type === 'CREATURE' && (
                        <span className="shrink-0 rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {card.power ?? 0}/{card.toughness ?? 0}
                        </span>
                      )}
                    </div>
                    {rulesPreview && (
                      <p className="mt-0.5 line-clamp-2 font-readable text-[11.5px] leading-snug text-slate-200">
                        <ManaText text={rulesPreview} />
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Ler detalhes de ${card.name}`}
                      onClick={() => setHoveredCard({ card, seatName: 'Sua mão', handId: selectedHandId, pinned: true })}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-100 active:bg-white/20"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Recolher mão"
                      onClick={() => {
                        setHandExpanded(false);
                        setSelectedHandId(null);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-200 active:bg-white/20"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {entry.reason ? (
                    <p className="flex-1 rounded-lg border border-rose-400/35 bg-rose-950/60 px-2.5 py-1.5 text-center font-display text-[12px] font-semibold text-rose-200">
                      {entry.reason}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('play');
                        setHandExpanded(false);
                        setSelectedHandId(null);
                        entry.play();
                      }}
                      className="h-10 flex-1 rounded-lg bg-gradient-to-b from-[#f7d894] to-[#cfa046] font-display text-[13px] font-extrabold uppercase tracking-wide text-[#140e04] shadow-[0_4px_16px_rgba(242,207,132,0.4)] active:scale-[0.98]"
                    >
                      {entry.label}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Card following the finger or the mouse */}
          {handDrag && (() => {
            const card = CARDS_BY_ID.get(extractCardId(handDrag.handId));
            const at = handDragRef.current;
            const entry = handPlayRef.current.get(handDrag.handId);
            if (!card || !at) return null;
            return (
              <div
                ref={dragGhostRef}
                className="duel-drag-ghost"
                style={{ transform: `translate3d(${at.x}px, ${at.y}px, 0)` }}
              >
                <div className={`duel-drag-card ${handDrag.ready ? (entry?.reason ? 'is-blocked' : 'is-ready') : ''}`}>
                  <RealMtgCard card={card} size="normal" />
                  {handDrag.ready && (
                    <p className={`duel-drag-label ${entry?.reason ? 'is-blocked' : ''}`}>
                      {entry?.reason ?? (dragAimSpell ? 'Solte no alvo' : card.type === 'LAND' ? 'Solte para baixar' : 'Solte para jogar')}
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
          {dropNotice && (
            <p role="status" className="duel-drop-notice">
              {dropNotice}
            </p>
          )}

          {/* Floating Combat & Triggers Log Drawer */}
          {showLogDrawer && (
            <div className="fixed left-2 top-14 z-[60] w-80 rounded-2xl border border-white/15 bg-well/96 p-3.5 shadow-2xl backdrop-blur-md">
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
              <p className="mb-2 rounded border border-white/[0.08] bg-well px-2 py-1 font-mono text-[10px] text-slate-400">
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
              className="fixed inset-0 z-[66] flex items-center justify-center bg-black/75 p-3 sm:p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Cartas da zona"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-4xl rounded-2xl border border-white/10 bg-panel p-4 shadow-2xl"
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-white">
                    {zoneViewer.zone === 'GRAVEYARD' ? 'Cemitério' : 'Exílio'} de{' '}
                    {arena.seats[zoneViewer.seatId].name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setZoneViewer(null)}
                    aria-label="Fechar"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="mb-3 flex flex-wrap gap-2">
                  {arena.seatOrder.flatMap((sid) =>
                    (['GRAVEYARD', 'EXILE'] as const).map((zone) => {
                      const on = zoneViewer.seatId === sid && zoneViewer.zone === zone;
                      const owner = arena.seats[sid];
                      return (
                        <button
                          key={`${sid}-${zone}`}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setZoneViewer({ seatId: sid, zone })}
                          className={`min-h-9 rounded-lg px-3 text-[13px] font-semibold transition ${
                            on ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-black/45 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {zone === 'GRAVEYARD' ? 'Cemitério' : 'Exílio'} {sid === 'PLAYER' ? 'seu' : `de ${owner.name}`} ({(zone === 'GRAVEYARD' ? owner.graveyard : owner.exile).length})
                        </button>
                      );
                    })
                  )}
                </div>
                {(() => {
                  const list =
                    zoneViewer.zone === 'GRAVEYARD'
                      ? arena.seats[zoneViewer.seatId].graveyard
                      : arena.seats[zoneViewer.seatId].exile;
                  if (list.length === 0) {
                    return (
                      <p className="py-10 text-center text-[15px] text-slate-300">
                        Nenhuma carta aqui.
                      </p>
                    );
                  }
                  return (
                    <div className="grid max-h-[62dvh] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-5">
                      {list.map((gid, i) => {
                        const c = CARDS_BY_ID.get(extractCardId(gid));
                        if (!c) return null;
                        const isOwnGy =
                          zoneViewer.seatId === 'PLAYER' &&
                          zoneViewer.zone === 'GRAVEYARD' &&
                          !arena.winnerTeam;
                        const fbCost = isOwnGy ? getFlashbackCost(arena, 'PLAYER', c) : null;
                        const ueCost = isOwnGy ? parseUnearthCost(c) : null;
                        const escInfo = isOwnGy ? getEscapeCost(arena, 'PLAYER', c) : null;
                        return (
                          <div key={`${gid}-${i}`} className="flex flex-col gap-1">
                            <button
                              type="button"
                              aria-label={`Ler ${c.name}`}
                              onClick={() => setHoveredCard({ card: c, seatName: zoneViewer.zone === 'GRAVEYARD' ? 'Cemitério' : 'Exílio', pinned: true })}
                              className="rounded-lg transition hover:brightness-110"
                            >
                              <RealMtgCard card={c} size="normal" />
                            </button>
                            {fbCost && (
                              <button
                                type="button"
                                onClick={() => castFlashback(i, c)}
                                className="rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-indigo-500"
                              >
                                {getYardCard(c) === c ? 'Recap.' : getYardCard(c).name} <ManaText text={fbCost} />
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
                            {(isOwnGy ? getZoneAbilities(c) : [])
                              .filter((ab) => ab.zone === 'GRAVEYARD')
                              .map((ab) => {
                                const why =
                                  zoneAbilityBlock(arena, 'PLAYER', gid, ab) ??
                                  (getAbilityMaxX(arena, 'PLAYER', ab) < 0 ? 'Falta mana.' : null);
                                return (
                                  <button
                                    key={ab.id}
                                    type="button"
                                    disabled={why !== null}
                                    title={why ?? undefined}
                                    onClick={() => beginAbility({ permId: '', card: c, zone: { index: i } }, ab)}
                                    className="rounded bg-teal-700 px-1.5 py-1 text-left text-[11px] leading-snug text-white hover:bg-teal-600 disabled:opacity-50"
                                  >
                                    <ManaText text={`${getAbilityDisplay(ab).cost ?? ''} ${getAbilityDisplay(ab).title}`.trim()} />
                                    {why && <span className="block text-amber-200">{why}</span>}
                                  </button>
                                );
                              })}
                            {escInfo && (
                              <button
                                type="button"
                                onClick={() => playFromZone(i, c)}
                                className="rounded bg-amber-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-amber-500"
                              >
                                {escInfo.exileCount > 0 ? 'Escapar' : c.type === 'LAND' ? 'Jogar' : 'Conjurar'} <ManaText text={escInfo.manaCost} />
                              </button>
                            )}
                          </div>
                        );
                      }).reverse()}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {isLesson && arena?.winnerTeam && <LessonEnd won={arena.winnerTeam === 'A'} learned={learned} onAgain={startLesson} />}

      {arena?.winnerTeam && showModal && (() => {
        const won = arena.winnerTeam === 'A';
        const series = seriesState && seriesState.format !== 'BO1' ? seriesState : null;
        const myWins = (series?.playerWins ?? 0) + (won ? 1 : 0);
        const theirWins = (series?.opponentWins ?? 0) + (won ? 0 : 1);
        const seriesGoesOn = Boolean(series && myWins < series.winsNeeded && theirWins < series.winsNeeded);
        const linkClass =
          'game-btn-bevel inline-flex min-h-11 items-center gap-2 rounded-lg bg-gradient-to-b from-[#f2cf84] to-[#b8862f] px-5 font-display text-base font-bold text-[#140e04]';
        const seat = arena.seats.PLAYER;
        const colors = new Set(
          [...seat.battlefield.map((p) => getArenaPermanentCardDef(p)), ...[...seat.graveyard, ...seat.hand].map((id) => CARDS_BY_ID.get(extractCardId(id)))].flatMap((c) =>
            c && c.type !== 'LAND' ? c.colors : []
          )
        );
        return (
          <DuelResult
            won={won}
            title={storyChapter && won ? `Capítulo ${storyChapter.chapterNumber} vencido` : won ? 'Vitória' : 'Derrota'}
            subtitle={
              series
                ? `${getSeriesLabel(series.format)}, jogo ${series.currentGame}. Placar: ${myWins} a ${theirWins}`
                : isCareerMode || storyChapter
                  ? playedDeckName
                  : `${playedDeckName}, ${DIFFICULTY_CONFIGS[arena.difficulty].label}`
            }
            mana={getColorsMana([...colors])}
            me={{ name: seat.name, portrait: seat.portraitUrl }}
            rival={{ name: arena.primaryOpponent.name, portrait: arena.seats.AI_1.portraitUrl }}
            facts={[
              { label: arena.turn === 1 ? 'turno' : 'turnos', value: arena.turn },
              { label: 'sua vida', value: Math.max(0, seat.life) },
              { label: 'de dano nos rivais', value: arena.highlights.damageDealtByPlayer },
              { label: 'gatilhos', value: arena.highlights.triggersFired },
            ]}
            spoils={won && !isCareerMode ? spoils : []}
            onClose={() => setShowModal(false)}
            actions={
              <>
                {series && seriesGoesOn && (
                  <GameButton
                    variant="primary"
                    size="lg"
                    onClick={() => {
                      const aiSwap = computeAiSideboardSwap(series.opponentMainIds, series.opponentSideboardIds, series.playerMainIds, !won);
                      setSeriesState({
                        ...series,
                        playerWins: myWins,
                        opponentWins: theirWins,
                        currentGame: series.currentGame + 1,
                        opponentMainIds: aiSwap.nextMainIds,
                        opponentSideboardIds: aiSwap.nextSideboardIds,
                        aiSideboardNote: aiSwap.summaryPt,
                      });
                      setShowSideboardModal(true);
                    }}
                  >
                    Trocar cartas e ir ao jogo {series.currentGame + 1}
                  </GameButton>
                )}
                {storyChapter && (
                  <GameButton
                    variant={won ? 'primary' : 'secondary'}
                    size="lg"
                    onClick={() => {
                      playSfx('PORTAL');
                      const next = won ? getNextStoryChapterId(storyChapter.id) : storyChapter.id;
                      router.push(next ? `/story?chapter=${next}` : '/story');
                    }}
                  >
                    <BookOpen className="h-4 w-4" />
                    {won ? 'Continuar a história' : 'Voltar ao capítulo'}
                  </GameButton>
                )}
                {isDraftMode && (
                  <Link href="/draft" onClick={() => playSfx('PORTAL')} className={linkClass}>
                    Voltar ao torneio
                  </Link>
                )}
                {isCareerMode && careerResult && (() => {
                  const curSave = careerResult.save;
                  const collected = collectCareerPrizes(curSave);
                  const canCollectNow = collected !== curSave;
                  const freeBoosters =
                    (curSave.freeBoosterCredits ?? 0) +
                    Object.values(curSave.editionBoosterCredits ?? {}).reduce((n, q) => n + q, 0);

                  // Find the most natural 1-click "Next Match" in the same mode!
                  let nextEvent: { id: string; label: string } | null = null;
                  if (careerResult.eventType === 'TOUR') {
                    const tv = getCareerTourView(curSave);
                    if (!careerResult.tour?.finished) {
                      const ev = getCareerTourEvent(curSave);
                      if (curSave.gold >= getCareerEventTerms(curSave, ev).entryCost) {
                        nextEvent = {
                          id: ev.id,
                          label: tv.phase === 'ROUND' ? 'Próxima rodada' : 'Próximo jogo (MD3)',
                        };
                      }
                    }
                  } else if (careerResult.eventType === 'RIFT' && won) {
                    const ev = getCareerTowerEvent(curSave);
                    if (ev && curSave.gold >= getCareerEventTerms(curSave, ev).entryCost) {
                      nextEvent = { id: ev.id, label: `Andar ${getCareerTowerProgress(curSave) + 1} da Torre` };
                    }
                  } else if (careerResult.eventType === 'WEEKEND') {
                    const wEv = getCareerWeekendEvent(curSave);
                    if (wEv && curSave.gold >= getCareerEventTerms(curSave, wEv).entryCost) {
                      nextEvent = { id: wEv.id, label: 'Próximo duelo do Sábado' };
                    }
                  } else if (careerResult.eventType === 'ROUND') {
                    const sv = getCareerSeasonView(curSave);
                    if (sv.waiting.length > 0) {
                      const evId = getCareerRoundEventId(curSave, sv.waiting[0].npcId);
                      nextEvent = { id: evId, label: `Próxima rodada (${sv.waiting[0].name.split(',')[0]})` };
                    }
                  }

                  return (
                    <>
                      {nextEvent && (
                        <GameButton
                          variant="primary"
                          size="lg"
                          onClick={() => {
                            const started = startCareerEvent(curSave, nextEvent!.id);
                            if (!started.ok || !started.save) {
                              playSfx('SCAN_ALERT');
                              return;
                            }
                            saveCareerSave(started.save);
                            playSfx('PORTAL');
                            startArenaMatch();
                          }}
                        >
                          <Swords className="h-4 w-4" />
                          {nextEvent.label}
                        </GameButton>
                      )}
                      {canCollectNow && (
                        <GameButton
                          variant={nextEvent ? 'secondary' : 'primary'}
                          size="lg"
                          className="claim-glow"
                          onClick={() => {
                            saveCareerSave(collected);
                            setCareerResult((prev) => (prev ? { ...prev, save: collected } : prev));
                            playSfx('QUEST_CLAIM');
                            triggerHaptic('play');
                          }}
                        >
                          <Sparkles className="h-4 w-4" />
                          Coletar prêmios
                        </GameButton>
                      )}
                      {freeBoosters > 0 && (
                        <Link href="/career?tab=market" onClick={() => playSfx('PORTAL')} className={linkClass}>
                          Abrir Booster ({freeBoosters})
                        </Link>
                      )}
                      <Link
                        href={careerResult.eventType === 'RIFT' ? '/career?tab=tower' : careerResult.eventType === 'TOUR' ? '/career?tab=tour' : '/career'}
                        onClick={() => playSfx('PORTAL')}
                        className={nextEvent ? 'inline-flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-5 font-display text-sm font-bold text-slate-100 hover:bg-white/10' : linkClass}
                      >
                        {careerResult.eventType === 'RIFT' ? 'Voltar à torre' : careerResult.eventType === 'TOUR' ? 'Voltar ao campeonato' : 'Voltar à carreira'}
                      </Link>
                    </>
                  );
                })()}
                {playedCup && won && activeTournament?.completed && (
                  <Link href="/" onClick={() => playSfx('PORTAL')} className={linkClass}>
                    Buscar o troféu
                  </Link>
                )}
                {!isCareerMode && !isDraftMode && !(playedCup && won && activeTournament?.completed) && (
                  <GameButton variant={seriesGoesOn || storyChapter ? 'secondary' : 'primary'} size="lg" onClick={startArenaMatch}>
                    <RefreshCw className="h-4 w-4" />
                    {playedCup && won ? 'Próxima rodada' : 'Revanche'}
                  </GameButton>
                )}
              </>
            }
            tools={
              <>
                <GameButton variant="ghost" size="sm" onClick={() => setShowLastPlays((v) => !v)}>
                  <ScrollText className="h-3.5 w-3.5" />
                  {showLastPlays ? 'Esconder lances' : 'Últimos lances'}
                </GameButton>
                <GameButton
                  variant="ghost"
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
                          won,
                          opponentName: arena.primaryOpponent.name,
                          difficulty: arena.difficulty,
                          format: arena.format,
                          turns: arena.turn,
                          playerFinalLife: seat.life,
                          damageDealt: arena.highlights.damageDealtByPlayer,
                          damageTaken: arena.highlights.damageTakenByPlayer,
                          playerDeckName: playedDeckName,
                          logLines: arena.log,
                        }),
                      });
                      if (res.ok) setCoachReport(await res.json());
                    } finally {
                      setCoachLoading(false);
                    }
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {coachLoading ? 'Analisando' : 'Dicas do treinador'}
                </GameButton>
                <GameButton
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    const text = formatDuelLogForAi({
                      id: 'live',
                      finishedAt: new Date().toISOString(),
                      won,
                      format: arena.format,
                      difficulty: arena.difficulty,
                      turns: arena.turn,
                      opponentName: arena.primaryOpponent.name,
                      playerDeckName: playedDeckName,
                      playerFinalLife: seat.life,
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
                  {endLogCopied ? 'Copiado' : 'Copiar registro'}
                </GameButton>
                <GameButton variant="ghost" size="sm" onClick={() => setShowHistoryModal(true)}>
                  <History className="h-3.5 w-3.5" />
                  Duelos anteriores
                </GameButton>
              </>
            }
          >
            {won && storyChapter && (
              <div className="space-y-2 rounded-xl bg-black/45 p-4 text-[15px] leading-relaxed text-slate-200">
                {storyChapter.postDuelDialogue?.map((dl, idx) => (
                  <p key={idx}>
                    <strong className="font-display text-[#f0cb7f]">{dl.speakerName}:</strong> “{dl.line}”
                  </p>
                ))}
                <p className="flavor text-[#e8dcc0]">{storyChapter.victoryEpilogue}</p>
              </div>
            )}
            {isCareerMode && careerResult && <CareerResultPanel result={careerResult} />}
            {showLastPlays && (
              <ol className="max-h-52 space-y-1 overflow-y-auto rounded-xl bg-black/45 p-4 text-sm leading-snug text-slate-200">
                {arena.log.slice(-18).map((line, i) => (
                  <li key={i}>
                    <ManaText text={line} />
                  </li>
                ))}
              </ol>
            )}
            {coachReport && (
              <div className="space-y-3 rounded-xl bg-black/45 p-4 text-left text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold text-[#fbeecb]">Dicas do treinador</span>
                  <button
                    type="button"
                    onClick={() => setCoachReport(null)}
                    className="px-2 py-1 text-sm text-slate-300 hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
                <p className="font-readable text-slate-200">
                  {coachReport.summary}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded border border-emerald-500/30 bg-emerald-950/30 p-2">
                    <p className="font-semibold text-emerald-300">
                      Pontos Fortes
                    </p>
                    <ul className="mt-1 space-y-1 text-[13px] text-slate-200">
                      {coachReport.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-amber-500/30 bg-amber-950/30 p-2">
                    <p className="font-semibold text-amber-300">
                      Onde Melhorar
                    </p>
                    <ul className="mt-1 space-y-1 text-[13px] text-slate-200">
                      {coachReport.mistakes.map((m, i) => (
                        <li key={i}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-sky-500/30 bg-sky-950/30 p-2">
                    <p className="font-semibold text-sky-300">
                      Dicas de Deck
                    </p>
                    <ul className="mt-1 space-y-1 text-[13px] text-slate-200">
                      {coachReport.deckTips.map((t, i) => (
                        <li key={i}>• {t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </DuelResult>
        );
      })()}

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
                strokeWidth="3.5"
                strokeDasharray={arrow.kind === 'ATTACK_PREVIEW' ? '9 6' : '11 4'}
                strokeLinecap="round"
                markerEnd={markerEnd}
                opacity="0.92"
                className={`duel-arrow-flow ${
                  arrow.kind === 'BLOCK'
                    ? 'drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]'
                    : 'drop-shadow-[0_0_12px_rgba(251,146,60,0.88)]'
                }`}
              />
            );
          })}
        </svg>
      )}

      {/* Live Drag-to-Block Aiming Arrow Overlay */}
      {dragBlock &&
        Math.hypot(
          dragBlock.currX - dragBlock.fromX,
          dragBlock.currY - dragBlock.fromY
        ) > 12 && (
          <svg
            className="pointer-events-none fixed inset-0 z-50 h-screen w-screen overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="drag-block-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0 1 L 10 5 L 0 9 z"
                  fill={dragBlock.hoverAttackerId ? '#34d399' : '#38bdf8'}
                />
              </marker>
            </defs>
            <path
              d={`M ${dragBlock.fromX} ${dragBlock.fromY} Q ${(dragBlock.fromX + dragBlock.currX) / 2} ${Math.min(dragBlock.fromY, dragBlock.currY) - 48} ${dragBlock.currX} ${dragBlock.currY}`}
              fill="none"
              stroke={dragBlock.hoverAttackerId ? '#34d399' : '#38bdf8'}
              strokeWidth="4"
              strokeDasharray="10 5"
              strokeLinecap="round"
              markerEnd="url(#drag-block-arrow)"
              className="duel-arrow-flow drop-shadow-[0_0_12px_rgba(56,189,248,0.85)]"
            />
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
              strokeDasharray="10 5"
              strokeLinecap="round"
              markerEnd="url(#drag-attack-arrow)"
              className="duel-arrow-flow drop-shadow-[0_0_12px_rgba(251,146,60,0.9)]"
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
              startingLifeMode: arena.mtgFormat === 'COMMANDER' ? 'COMMANDER_40' : 'STANDARD',
              playerCommanderId: activeDeck?.commanderCardId,
              playerDeckCardIds: nextMainIds,
              playerTokenArts: arena.seats.PLAYER?.tokenArts,
              primaryOpponent: arena.primaryOpponent,
              activeLocation: null,
              mode: arena.mode,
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
            setSpoils([]);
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
            className="w-full max-w-md rounded-2xl border border-amber-400/70 bg-well/98 p-4 shadow-[0_24px_65px_rgba(0,0,0,0.92)]"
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
                const disabled = !canCastSpellAtTarget(arena, 'PLAYER', pendingModalSpell.card, undefined, idx);
                return (
                  <button
                    key={`${m.label}_${idx}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (disabled) return;
                      const { modes: _modes, ...cast } = pendingModalSpell;
                      setPendingModalSpell(null);
                      beginSpell({ ...cast, modeIndex: idx });
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      disabled
                        ? 'cursor-not-allowed border-white/10 bg-white/5 opacity-45'
                        : 'cursor-pointer border-amber-400/45 bg-amber-500/10 hover:border-amber-300 hover:bg-amber-500/20'
                    }`}
                  >
                    <p className="font-display text-xs font-extrabold text-amber-200">
                      • {m.label}
                      {disabled ? (m.counters ? ' (nada para anular na pilha)' : ' (sem alvo agora)') : ''}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-snug text-slate-200">
                      {m.text}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* An effect stopped to ask something: scry, search, discard, a revealed hand, modes... */}
      {arena && isChoosing && !choiceHidden && (
        <ChoiceDialog
          key={arena.pendingHandReveal?.id ?? arena.pendingScry?.id}
          state={arena}
          busy={false}
          onAnswer={answerChoice}
          onHide={() => setChoiceHidden(true)}
          onRead={(card) => setHoveredCard({ card, seatName: 'Escolha', pinned: true })}
        />
      )}
      {isChoosing && choiceHidden && (
        <div className="fixed inset-x-0 top-1/2 z-[68] flex -translate-y-1/2 justify-center">
          <GameButton variant="primary" onClick={() => setChoiceHidden(false)}>
            Voltar à escolha
          </GameButton>
        </div>
      )}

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

      {abilityPrompt && arena && (
        <AbilityActionMenu
          key={abilityPrompt.permId}
          permId={abilityPrompt.permId}
          cardName={abilityPrompt.cardName}
          actions={abilityPrompt.actions}
          onClose={closeAbilityPrompt}
        />
      )}

      {pendingX && arena && (
        <XValuePicker key={pendingX.card.id} cardName={pendingX.card.name} max={pendingX.max} life={pendingX.kind === 'SPELL' && paysLifeX(pendingX.card)} onPick={pickX} onClose={() => setPendingX(null)} />
      )}

      {handSheet && arena && (
        <HandPlaySheet card={handSheet.card} options={handSheet.options} onClose={() => setHandSheet(null)} />
      )}
      {openPlaneswalker && arena && (
        <LoyaltySheet
          card={openPlaneswalker.card}
          loyalty={openPlaneswalker.loyalty}
          abilities={openPlaneswalker.abilities}
          blocked={openPlaneswalker.blocked}
          hasTarget={(ab) => loyaltyAbilityHasTarget(arena, 'PLAYER', openPlaneswalker.permId, ab.description)}
          onUse={(ab) => activateLoyaltyAbility(openPlaneswalker.permId, openPlaneswalker.card, ab)}
          onClose={closePlaneswalker}
        />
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
            {pendingManaPicker.pairs?.map((out) => (
              <button
                key={out.join('')}
                type="button"
                title={`${pendingManaPicker.cardName}: +${out.join('')}`}
                onClick={() => {
                  playSfx('MANA');
                  applyManualManaTap((cur) => arenaTapMana(cur, 'PLAYER', pendingManaPicker.permId, undefined, { out }));
                  setPendingManaPicker(null);
                }}
                className="flex h-11 items-center justify-center gap-0.5 rounded-full border-2 border-[#d6a954]/80 bg-[#d6a954]/15 px-2 transition-transform hover:scale-110 hover:bg-[#d6a954]/30 active:scale-95"
              >
                {out.map((color, i) => (
                  <MtgManaIcon key={i} color={color} size="lg" />
                ))}
              </button>
            ))}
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
                    applyManualManaTap((cur) => arenaTapMana(cur, 'PLAYER', pendingManaPicker.permId, color));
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
    </TokenArtsProvider>
  );
}
