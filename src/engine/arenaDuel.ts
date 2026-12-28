import {
  ALL_REGION_NPCS,
  ARCHETYPES_BY_ID,
  CARDS_BY_ID,
  GEARS_BY_ID,
  LOCATIONS_BY_ID,
  TOP200_ARCHETYPES,
} from './catalog';
import {
  createEmptyManaPool,
  extractCardId,
  type BlockerAssignment,
  type DuelPhase,
  type MugicAbility,
} from './duelTypes';
import {
  getCharacterPortraitUrl,
  isOfficialMtgCard,
} from './scryfallArt';
import { getDynamicCardRecord } from './dynamicCards';
import type { StoryChapterDef, StoryCharacterDef } from './storyCampaign';
import type {
  CombatEvent,
  CombatEventType,
  MatchHighlights,
} from './arenaAutomation';
import {
  ALL_LEGENDARY_CARD_IDS,
  BASIC_LAND_IDS,
  isPlaneswalkerCard,
  isPlaneswalkerCardId,
  type HpDeltaEvent,
  type RulesMode,
} from './officialMtgRules';
import { getCardBanInfo } from './banlist';
import { isCardGloballySupported } from './cardAudit';
import {
  buildLegalNpcDeckForFormat,
  type MtgFormatId,
} from './formats';
import {
  getMobilizeCount,
  makeAbilityCostCard,
  parseCardActivatedAbilities,
  type ParsedActivatedAbility,
} from './activatedAbilities';
import {
  formatRomanChapter,
  getBattleStartingDefense,
  getPermanentSubtype,
  getSagaMaxChapter,
  getVehicleCrewCost,
  parseClassLevels,
  parseSagaChapters,
  type ChapterEffectKind,
} from './permanentTypes';
import {
  hasFlashSpeed,
  isPureCounterspell,
  parseOracleActionsFromText,
  parseOracleEtbEffects,
  parseOracleSpellModes,
  getFullOracleText,
  type OracleEffectAction,
} from './oracleEffects';
import {
  parseStaticStatModifiers,
  inferKeywordsFromOracle,
  parseEndStepLoseDraw,
  parseMultikickerChargeArtifact,
  cardPreventsZeroLifeLoss,
} from './cardEffects';
import { localizeTokenSubtype } from './tokenArt';
import { localizeTokenKeywords } from './cardRules';
import {
  PREDEFINED_TOKEN_SPECS,
  getActivatableTokenSpec,
  getStationThreshold,
  getTransformActivationCost,
  isCaseCard,
  isRoomCard,
  isVorinclexTransformCard,
  parseCyclingCost,
  parseEscapeCost,
  parseFlashbackCost,
  parseNinjutsuCost,
  parseRoomUnlockCost,
  parseUnearthCost,
  type ArenaTokenKind,
} from './mtgAdvancedMechanics';
import {
  formatStars,
  getSeatModifierRank,
  rollInitialTowerModifiers,
  rollMidMatchAnomaly,
  type TowerMatchModifiersState,
} from './towerModifiers';
import type {
  AiProfile,
  CardDef,
  LocationDef,
  ManaColor,
  NpcDef,
} from './types';

export type { RulesMode, HpDeltaEvent };
export type ArenaFormat = '1V1' | '2V2' | 'FFA4';
export type DuelDifficulty = 1 | 2 | 3 | 4 | 5 | 6;
export type SeatId = 'PLAYER' | 'ALLY' | 'AI_1' | 'AI_2' | 'AI_3';
export type TeamId = 'A' | 'B' | 'C' | 'D';
export type CoinFace = 'CARA' | 'COROA';

export const LEGENDARY_CARD_IDS = ALL_LEGENDARY_CARD_IDS;

const ARTIFACT_CREATURE_IDS = new Set<string>([
  'ornithopter',
  'steel-overseer-bot',
  'myr-enforcer-perim',
  'wurmcoil-engine-perim',
]);

/**
 * Official MTG targeting legality check for removal/damage spells:
 * - Go for the Throat: nonartifact creatures only
 * - Doom Blade: nonblack creatures only
 * - Fatal Push: creature CMC <= 2 (or <= 4 ONLY if revoltActiveThisTurn)
 * - Torch the Tower: creature or planeswalker only (NEVER player)
 * - Abrade: currently-a-creature (NEVER non-creature PW like Gideon on opp turn) OR artifact
 * - Swords / Path / Banisher Priest / Deadly Precision: creature only (NEVER non-creature PW)
 */
export function isLegalRemovalTarget(
  spellCard: CardDef,
  targetCard: CardDef,
  opts?: {
    revoltActive?: boolean;
    targetIsCurrentlyCreature?: boolean;
    targetIsPlaneswalker?: boolean;
  }
): boolean {
  const isPw = opts?.targetIsPlaneswalker ?? isPlaneswalkerCard(targetCard);
  const isCurrentlyCreature =
    opts?.targetIsCurrentlyCreature ??
    (targetCard.type === 'CREATURE' && !isPw);

  if (spellCard.id === 'abrade' || spellCard.rulesId === 'DAMAGE_3_CREATURE_OR_ARTIFACT') {
    if (targetCard.type === 'ARTIFACT') return true;
    return isCurrentlyCreature;
  }

  if (spellCard.id === 'torch-the-tower') {
    return isCurrentlyCreature || isPw;
  }

  if (spellCard.id === 'bitter-triumph' || spellCard.rulesId === 'BITTER_TRIUMPH_DESTROY') {
    return isCurrentlyCreature || isPw;
  }

  // Official Shriekmaw: destroy target NONARTIFACT, NONBLACK creature.
  if (spellCard.id === 'shriekmaw') {
    const isArtifact =
      targetCard.type === 'ARTIFACT' ||
      ARTIFACT_CREATURE_IDS.has(targetCard.id) ||
      targetCard.keywords.some((k) => k.toUpperCase() === 'ARTIFACT');
    if (isArtifact) return false;
    if (targetCard.colors.includes('B')) return false;
    return isCurrentlyCreature;
  }

  if (!isCurrentlyCreature) return false;

  if (spellCard.id === 'go-for-the-throat') {
    const isArtifact =
      ARTIFACT_CREATURE_IDS.has(targetCard.id) ||
      targetCard.keywords.some((k) => k.toUpperCase() === 'ARTIFACT');
    if (isArtifact) return false;
  }
  if (spellCard.id === 'doom-blade' && targetCard.colors.includes('B')) {
    return false;
  }
  if (spellCard.id === 'fatal-push') {
    const maxCmc = opts?.revoltActive ? 4 : 2;
    if (targetCard.cmc > maxCmc) return false;
  } else if (
    spellCard.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4' &&
    targetCard.cmc > 4
  ) {
    return false;
  }
  return true;
}

export type ArenaSpellTargetKind =
  | 'NONE'
  | 'ENEMY_CREATURE'
  | 'ENEMY_ARTIFACT'
  | 'ENEMY_ENCHANTMENT'
  | 'ENEMY_CREATURE_OR_ARTIFACT'
  | 'ENEMY_CREATURE_OR_FACE'
  | 'ENEMY_NONLAND_PERMANENT'
  | 'ENEMY_PERMANENT'
  | 'ENEMY_PLAYER'
  | 'FRIENDLY_CREATURE';

function oracleActionTargetKind(
  actions: OracleEffectAction[]
): ArenaSpellTargetKind {
  let enemyCreature = false;
  let enemyArtifact = false;
  let enemyEnchantment = false;
  let nonlandPermanent = false;
  let anyPermanent = false;
  let face = false;
  let enemyPlayer = false;
  let friendly = false;
  for (const a of actions) {
    switch (a.kind) {
      case 'DEAL_DAMAGE':
        enemyCreature = true;
        if (a.canTargetPlayer) face = true;
        break;
      case 'EXILE_CREATURE_OR_ARTIFACT':
        enemyCreature = true;
        enemyArtifact = true;
        break;
      case 'EXILE_NONLAND_PERMANENT':
        enemyCreature = true;
        enemyArtifact = true;
        enemyEnchantment = true;
        nonlandPermanent = true;
        break;
      case 'DESTROY_PERMANENT':
        anyPermanent = true;
        break;
      case 'DESTROY_CREATURE':
      case 'EXILE_CREATURE':
      case 'BOUNCE_CREATURE':
      case 'TAP_ENEMY_CREATURE':
      case 'SHRINK_CREATURE':
        enemyCreature = true;
        break;
      case 'DESTROY_ARTIFACT':
        enemyArtifact = true;
        break;
      case 'DESTROY_ENCHANTMENT':
        enemyEnchantment = true;
        break;
      case 'PUMP_CREATURE':
      case 'GRANT_TEMP_KEYWORD':
      case 'ADD_PLUS_ONE':
      case 'BLINK_CREATURE':
        friendly = true;
        break;
      case 'EXILE_OPPONENT_HAND_NONLAND':
      case 'DISCARD_OPPONENT_HAND_NONLAND':
      case 'REVEAL_OPPONENT_HAND':
      case 'EXILE_OPPONENT_CREATURE_AND_GRAVEYARD':
        enemyPlayer = true;
        break;
      default:
        break;
    }
  }
  if (anyPermanent) return 'ENEMY_PERMANENT';
  if (nonlandPermanent) return 'ENEMY_NONLAND_PERMANENT';
  if (enemyCreature && face) return 'ENEMY_CREATURE_OR_FACE';
  if (enemyCreature && enemyArtifact) return 'ENEMY_CREATURE_OR_ARTIFACT';
  if (enemyCreature) return 'ENEMY_CREATURE';
  if (enemyArtifact) return 'ENEMY_ARTIFACT';
  if (enemyEnchantment) return 'ENEMY_ENCHANTMENT';
  if (enemyPlayer) return 'ENEMY_PLAYER';
  if (friendly) return 'FRIENDLY_CREATURE';
  return 'NONE';
}

/**
 * Determines whether a spell requires the player to choose a target (and which
 * kind of target is legal). Used by the battlefield UI so spells never resolve
 * with an automatically chosen target — the player always picks.
 */
export function getArenaSpellTargetKind(
  card: CardDef,
  opts?: { modeIndex?: number; rulesMode?: RulesMode }
): ArenaSpellTargetKind {
  if (card.type === 'LAND') return 'NONE';
  // Auras ("Enchant creature") require a creature target when cast.
  if (getPermanentSubtype(card) === 'AURA' || /\benchant creature\b/i.test(getFullOracleText(card))) {
    const oracle = getFullOracleText(card).toLowerCase();
    if (
      /enchant creature (?:you don't control|an opponent controls)|encantar criatura que você não controla/i.test(
        oracle
      )
    ) {
      return 'ENEMY_CREATURE';
    }
    return 'FRIENDLY_CREATURE';
  }
  // Only Instants/Sorceries choose targets at cast time in this engine
  // (ETB triggers from creatures/artifacts/enchantments resolve automatically).
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') return 'NONE';

  // Modal spells ("Choose one — • ... • ..."): the target depends on the chosen mode
  const modes = parseOracleSpellModes(card);
  if (modes.length >= 2) {
    const chosen = modes[opts?.modeIndex ?? 0];
    if (!chosen) return 'NONE';
    return oracleActionTargetKind(chosen.actions);
  }

  switch (card.rulesId) {
    case 'COUNTER_TARGET_SPELL':
    case 'SEARCH_TWO_BASIC_LANDS':
    case 'ADD_BBB':
    case 'DRAW_3_PUT_2_TOP':
      return 'NONE';
    case 'DURESS_DISCARD_NONCREATURE':
    case 'THOUGHTSEIZE_DISCARD_NONLAND':
      return 'ENEMY_PLAYER';
    case 'DEAL_3_ANY_TARGET':
      return 'ENEMY_CREATURE_OR_FACE';
    case 'TORCH_DEAL_2_OR_3':
      // Torch the Tower has the official creature/planeswalker-only restriction in this engine,
      // while Shock / Play with Fire ("any target") may hit the opponent's face.
      return card.id === 'torch-the-tower' && opts?.rulesMode === 'OFFICIAL_MTG'
        ? 'ENEMY_CREATURE'
        : 'ENEMY_CREATURE_OR_FACE';
    case 'DAMAGE_3_CREATURE_OR_ARTIFACT':
      return 'ENEMY_CREATURE_OR_ARTIFACT';
    case 'EXILE_CREATURE_GAIN_POWER_LIFE':
    case 'DESTROY_CREATURE_CMC_2_OR_4':
    case 'BITTER_TRIUMPH_DESTROY':
      return 'ENEMY_CREATURE';
    case 'DESTROY_TARGET_CREATURE': {
      // Dynamic cards cached with this rulesId may actually be board wipes (no single target)
      if (
        modes.some((m) =>
          m.actions.some(
            (a) =>
              a.kind === 'DESTROY_ALL_CREATURES' ||
              a.kind === 'EXILE_ALL_CREATURES'
          )
        )
      ) {
        return 'NONE';
      }
      return 'ENEMY_CREATURE';
    }
    default:
      break;
  }

  // Dynamic / Oracle-only spells: inspect the parsed mode actions
  if (modes.length === 0) return 'NONE';
  return oracleActionTargetKind(modes[0].actions);
}

function spellRequiresRemovalLegality(card: CardDef): boolean {
  if (
    card.id === 'shriekmaw' ||
    card.id === 'abrade' ||
    card.id === 'torch-the-tower' ||
    card.id === 'bitter-triumph' ||
    card.id === 'fatal-push' ||
    card.id === 'go-for-the-throat' ||
    card.id === 'doom-blade' ||
    card.id === 'swords-to-plowshares' ||
    card.id === 'path-to-exile'
  ) {
    return true;
  }
  return (
    card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE' ||
    card.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4' ||
    card.rulesId === 'BITTER_TRIUMPH_DESTROY' ||
    card.rulesId === 'DESTROY_TARGET_CREATURE' ||
    card.rulesId === 'TORCH_DEAL_2_OR_3'
  );
}

function isValidSpellTargetChoice(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  target: ArenaTarget | undefined,
  kind: ArenaSpellTargetKind
): boolean {
  if (kind === 'NONE') return true;
  if (!target) return false;

  if (kind === 'FRIENDLY_CREATURE') {
    if (target.seatId !== seatId || !target.permanentId) return false;
    const perm = state.seats[seatId].battlefield.find(
      (p) => p.instanceId === target.permanentId
    );
    return Boolean(perm && isPermanentCurrentlyCreature(state, perm));
  }

  if (target.seatId === seatId) return false;
  const tSeat = state.seats[target.seatId];
  if (!tSeat || tSeat.eliminated) return false;

  if (kind === 'ENEMY_PLAYER') return !target.permanentId;

  if (!target.permanentId) {
    // Choosing the player's face is only legal for "any target"/"target player" spells
    return kind === 'ENEMY_CREATURE_OR_FACE';
  }

  const perm = tSeat.battlefield.find((p) => p.instanceId === target.permanentId);
  if (!perm) return false;
  const tCard = getArenaPermanentCardDef(perm);
  if (!tCard) return false;

  // Official Rule 702.11/702.16: hexproof and protection prevent opponent targeting.
  if (perm.controller !== seatId && arenaHasKeyword(perm, 'hexproof')) return false;
  if (perm.controller !== seatId && arenaHasProtectionFromCard(perm, card)) return false;

  const legalOpts = {
    revoltActive:
      state.rulesMode !== 'OFFICIAL_MTG' ||
      Boolean(state.turnFlags.revoltActiveThisTurn),
    targetIsCurrentlyCreature: isPermanentCurrentlyCreature(state, perm),
    targetIsPlaneswalker: isPlaneswalkerCard(tCard),
  };

  switch (kind) {
    case 'ENEMY_CREATURE':
      if (spellRequiresRemovalLegality(card)) {
        return isLegalRemovalTarget(card, tCard, legalOpts);
      }
      return (
        legalOpts.targetIsCurrentlyCreature ||
        legalOpts.targetIsPlaneswalker
      );
    case 'ENEMY_CREATURE_OR_ARTIFACT':
      if (tCard.type === 'ARTIFACT') return true;
      return isLegalRemovalTarget(card, tCard, legalOpts);
    case 'ENEMY_CREATURE_OR_FACE':
      return (
        legalOpts.targetIsCurrentlyCreature ||
        legalOpts.targetIsPlaneswalker ||
        tCard.type === 'CREATURE'
      );
    case 'ENEMY_NONLAND_PERMANENT':
      return tCard.type !== 'LAND';
    case 'ENEMY_PERMANENT':
      return true;
    case 'ENEMY_ARTIFACT':
      return tCard.type === 'ARTIFACT';
    case 'ENEMY_ENCHANTMENT':
      return tCard.type === 'ENCHANTMENT';
    default:
      return false;
  }
}

function hasAnyLegalSpellTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  kind: ArenaSpellTargetKind
): boolean {
  if (kind === 'NONE') return true;
  if (kind === 'ENEMY_PLAYER' || kind === 'ENEMY_CREATURE_OR_FACE') {
    return getEnemySeatIds(state, seatId).some(
      (eid) => state.seats[eid] && !state.seats[eid].eliminated
    );
  }
  if (kind === 'FRIENDLY_CREATURE') {
    return state.seats[seatId].battlefield.some((p) =>
      isValidSpellTargetChoice(
        state,
        seatId,
        card,
        { seatId, permanentId: p.instanceId },
        kind
      )
    );
  }
  for (const eid of getEnemySeatIds(state, seatId)) {
    const eSeat = state.seats[eid];
    if (!eSeat || eSeat.eliminated) continue;
    for (const p of eSeat.battlefield) {
      if (
        isValidSpellTargetChoice(
          state,
          seatId,
          card,
          { seatId: eid, permanentId: p.instanceId },
          kind
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns whether `card` can legally be cast right now with the given target
 * (or, when target is omitted, whether any legal target exists on the board).
 * Prevents spells from being put on the stack without a legal target.
 */
export function canCastSpellAtTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  target?: ArenaTarget,
  chosenModeIndex?: number
): boolean {
  const kind = getArenaSpellTargetKind(card, {
    modeIndex: chosenModeIndex,
    rulesMode: state.rulesMode,
  });
  if (kind === 'NONE') return true;
  if (target) {
    return isValidSpellTargetChoice(state, seatId, card, target, kind);
  }
  return hasAnyLegalSpellTarget(state, seatId, card, kind);
}

export interface PermanentCounters {
  plusOne: number;
  minusOne: number;
  shield: number;
  loyalty: number;
  charge: number;
  stun?: number;
}

export type TriggerKind =
  | 'ETB'
  | 'UPKEEP'
  | 'END_STEP'
  | 'CAST'
  | 'ATTACK'
  | 'COMBAT_DMG'
  | 'DEATH'
  | 'SHIELD'
  | 'AMASS'
  | 'COMMANDER';

export interface TriggerEvent {
  id: string;
  kind: TriggerKind;
  sourceName: string;
  seatName: string;
  description: string;
  /** Structured trace fields used by the deterministic log auditor (Camada 0). */
  turn?: number;
  phase?: DuelPhase;
  seatId?: SeatId;
  sourcePermId?: string;
}

/** Persistent, structured record of an elimination with its killer attribution. */
export interface ArenaEliminationRecord {
  turn: number;
  victimSeatId: SeatId;
  victimName: string;
  killerSeatId?: SeatId;
  reason: string;
  viaCommanderDamage?: boolean;
}

export interface CoinFlipState {
  status: 'PENDING' | 'CHOOSE_ORDER' | 'DONE';
  playerCall?: CoinFace;
  result?: CoinFace;
  winner?: 'PLAYER' | 'AI';
  firstSeatId?: SeatId;
}

export interface NpcMulliganDecision {
  seatId: SeatId;
  seatName: string;
  mulligansTaken: number;
  keptHandSize: number;
  usedFreeMulligan: boolean;
}

export interface MulliganState {
  status: 'WAIT_COIN' | 'PLAYER_DECIDE' | 'PLAYER_BOTTOM' | 'DONE';
  freeMulliganAvailable: boolean;
  playerMulligans: number;
  cardsToBottom: number;
  npcDecisions: NpcMulliganDecision[];
}

export interface DifficultyConfig {
  stars: DuelDifficulty;
  label: string;
  subtitle: string;
  secret?: boolean;
  aiStartingLife: number;
  aiStartingMugic: number;
  aiBonusLands: number;
  aiStartsWithSolRing: boolean;
  aiExtraOpeningCards: number;
  aiExtraDrawPerTurn: number;
  aiCreatureAura: number;
  rewardMultiplier: number;
}

export const DIFFICULTY_CONFIGS: Record<DuelDifficulty, DifficultyConfig> = {
  1: {
    stars: 1,
    label: '1★ Iniciante',
    subtitle: 'IA moderada · ideal para testar novos decks',
    aiStartingLife: 18,
    aiStartingMugic: 1,
    aiBonusLands: 0,
    aiStartsWithSolRing: false,
    aiExtraOpeningCards: 0,
    aiExtraDrawPerTurn: 0,
    aiCreatureAura: 0,
    rewardMultiplier: 0.9,
  },
  2: {
    stars: 2,
    label: '2★ Desafiante',
    subtitle: 'Equilíbrio clássico de Perim',
    aiStartingLife: 20,
    aiStartingMugic: 2,
    aiBonusLands: 0,
    aiStartsWithSolRing: false,
    aiExtraOpeningCards: 0,
    aiExtraDrawPerTurn: 0,
    aiCreatureAura: 0,
    rewardMultiplier: 1.2,
  },
  3: {
    stars: 3,
    label: '3★ Veterano',
    subtitle: 'IA começa com +1 terreno em campo',
    aiStartingLife: 22,
    aiStartingMugic: 2,
    aiBonusLands: 1,
    aiStartsWithSolRing: false,
    aiExtraOpeningCards: 0,
    aiExtraDrawPerTurn: 0,
    aiCreatureAura: 0,
    rewardMultiplier: 1.55,
  },
  4: {
    stars: 4,
    label: '4★ Mestre',
    subtitle: 'IA com +1 terreno, +1 carta e 3 Mugic',
    aiStartingLife: 25,
    aiStartingMugic: 3,
    aiBonusLands: 1,
    aiStartsWithSolRing: false,
    aiExtraOpeningCards: 1,
    aiExtraDrawPerTurn: 0,
    aiCreatureAura: 0,
    rewardMultiplier: 2.0,
  },
  5: {
    stars: 5,
    label: '5★ Lendário',
    subtitle: 'IA impiedosa: 28 HP, +2 terrenos e 4 Mugic',
    aiStartingLife: 28,
    aiStartingMugic: 4,
    aiBonusLands: 2,
    aiStartsWithSolRing: false,
    aiExtraOpeningCards: 1,
    aiExtraDrawPerTurn: 0,
    aiCreatureAura: 0,
    rewardMultiplier: 2.75,
  },
  6: {
    stars: 6,
    label: '6★ ECLIPSE ÔMEGA (SECRETO)',
    subtitle:
      'DIFICULDADE EXTREMA: 36 HP, Sol Ring + 2 terrenos, +1/+1 Ômega e compra dupla!',
    secret: true,
    aiStartingLife: 36,
    aiStartingMugic: 5,
    aiBonusLands: 2,
    aiStartsWithSolRing: true,
    aiExtraOpeningCards: 1,
    aiExtraDrawPerTurn: 1,
    aiCreatureAura: 1,
    rewardMultiplier: 5.0,
  },
};

export interface ArenaPermanent {
  instanceId: string;
  cardId: string;
  controller: SeatId;
  tapped: boolean;
  summoningSickness: boolean;
  tempPowerMod: number;
  tempToughnessMod: number;
  attachedGearId?: string;
  equippedToPermId?: string;
  isToken?: boolean;
  tokenName?: string;
  tokenSubtype?: string;
  tokenPower?: number;
  tokenToughness?: number;
  tokenKeywords?: string[];
  tempKeywords?: string[];
  /** Keywords removed from the permanent (e.g. Colossus Hammer: "loses flying"). */
  suppressedKeywords?: string[];
  /** Protection from these colors/white-blue etc. (e.g. Sword of Fire and Ice). */
  protectionColors?: ManaColor[];
  /** Planeswalker turned into a creature until end of turn (e.g. Gideon, Ally of Zendikar 0). */
  isCreatureUntilEndOfTurn?: boolean;
  preventDamageUntilTurn?: number;
  isCrewedThisTurn?: boolean;
  isTransformed?: boolean;
  isRoomUnlocked?: boolean;
  isCaseSolved?: boolean;
  attachedToPermId?: string;
  loyaltyActivatedTurn?: number;
  counters: PermanentCounters;
  isArmy?: boolean;
  isCommander?: boolean;
  exiledMv?: number;
  exiledOwnerSeatId?: SeatId;
  /** Card id exiled "until this permanent leaves the battlefield" (e.g. Banisher Priest) */
  exiledReturnCardId?: string;
}

export interface ArenaSeatState {
  seatId: SeatId;
  teamId: TeamId;
  isHuman: boolean;
  name: string;
  title: string;
  portraitUrl: string;
  deckId: string;
  aiProfile: AiProfile;
  avatarTint: string;
  life: number;
  maxLife: number;
  eliminated: boolean;
  mugicCharges: number;
  maxMugicCharges: number;
  manaPool: Record<ManaColor, number>;
  landsPlayedThisTurn: number;
  deck: string[];
  hand: string[];
  battlefield: ArenaPermanent[];
  graveyard: string[];
  exile: string[];
  commanderCardId: string | null;
  commanderInZone: boolean;
  commanderTax: number;
  commanderDamageTaken: Partial<Record<SeatId, number>>;
  poisonCounters: number;
  avatarGearId?: string;
  creatureGearId?: string;
  preventDamageUntilTurn?: number;
  extraDrawPerTurn: number;
  creatureAuraBonus: number;
  /** Seat that most recently dealt life-total damage to this seat (kill attribution). */
  lastDamageSourceSeatId?: SeatId;
  /** Turn on which that damage happened. */
  lastDamageSourceTurn?: number;
}

export interface ArenaCombatState {
  defenderSeatId: SeatId | null;
  attackers: string[];
  blockers: BlockerAssignment[];
}

export interface StackItem {
  id: string;
  kind: 'SPELL' | 'COMMANDER';
  controller: SeatId;
  cardId: string;
  cardName: string;
  target?: ArenaTarget;
  chosenModeIndex?: number;
  /** Chosen X value for spells with {X} in the mana cost. */
  xValue?: number;
  description: string;
  countered?: boolean;
}

export interface PendingScryState {
  id: string;
  seatId: SeatId;
  sourceCardName: string;
  kind: 'SCRY' | 'SURVEIL';
  cardIds: string[];
  drawAfter?: number;
}

export interface PendingHandReveal {
  id: string;
  viewerSeatId: SeatId;
  targetSeatId: SeatId;
  sourceCardName: string;
  action:
    | 'EXILE_NONLAND'
    | 'DISCARD_NONLAND'
    | 'DISCARD_NONCREATURE_NONLAND'
    | 'REVEAL_ONLY';
  optional?: boolean;
  lifeLossOnPick?: number;
}

export interface ArenaDuelState {
  format: ArenaFormat;
  difficulty: DuelDifficulty;
  mode: 'FREE' | 'STORY' | 'CUP';
  storyChapterId?: string;
  turn: number;
  seatOrder: SeatId[];
  startingSeatId: SeatId;
  activeSeatId: SeatId;
  phase: DuelPhase;
  activeLocation: LocationDef | null;
  seats: Record<SeatId, ArenaSeatState>;
  combat: ArenaCombatState;
  stack: StackItem[];
  turnFlags: {
    firstInstantCast: boolean;
    creaturesDiedThisTurn: boolean;
    revoltActiveThisTurn?: boolean;
    spellsCastBySeat?: Partial<Record<SeatId, number>>;
    etbPlusOneHasteBySeat?: Partial<Record<SeatId, boolean>>;
  };
  rulesMode: RulesMode;
  mtgFormat?: MtgFormatId;
  twoHeadedGiant?: boolean;
  towerModifiers?: TowerMatchModifiersState;
  pendingHandReveal?: PendingHandReveal | null;
  pendingScry?: PendingScryState | null;
  startingHpBySeat?: Partial<Record<SeatId, number>>;
  hpHistory: HpDeltaEvent[];
  coinFlip: CoinFlipState;
  mulligan: MulliganState;
  recentTriggers: TriggerEvent[];
  /** Persistent trigger trace for deterministic post-match invariants (unbounded within a match). */
  triggerHistory?: TriggerEvent[];
  /** Persistent elimination trace with kill attribution for deterministic post-match invariants. */
  eliminationHistory?: ArenaEliminationRecord[];
  eventQueue: CombatEvent[];
  nextEventSeq: number;
  highlights: MatchHighlights;
  primaryOpponent: NpcDef;
  nextInstanceSeq: number;
  log: string[];
  winnerTeam: TeamId | null;
  bountyClaimed: boolean;
}

export interface CreateArenaDuelOptions {
  format: ArenaFormat;
  difficulty: DuelDifficulty;
  startingLifeMode?: 'STANDARD' | 'COMMANDER_40';
  playerCommanderId?: string;
  playerDeckCardIds: string[];
  primaryOpponent: NpcDef;
  activeLocation: LocationDef | null;
  playerGearId?: string;
  mode?: 'FREE' | 'STORY' | 'CUP';
  rulesMode?: RulesMode;
  mtgFormat?: MtgFormatId;
  twoHeadedGiant?: boolean;
  enableTowerModifiers?: boolean;
  storyChapterId?: string;
  requireCoinFlip?: boolean;
  customAlly?: StoryCharacterDef;
  customOpponents?: StoryCharacterDef[];
  rng?: () => number;
}

export interface ArenaTarget {
  seatId: SeatId;
  permanentId?: string;
  /** Explicitly targets the player's face (e.g. "any target" damage), not a permanent. */
  face?: boolean;
}

const ALL_MANA: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

export function emptyCounters(): PermanentCounters {
  return { plusOne: 0, minusOne: 0, shield: 0, loyalty: 0, charge: 0 };
}

function normalizeCounters(c: PermanentCounters): PermanentCounters {
  const cancel = Math.min(c.plusOne, c.minusOne);
  return {
    plusOne: Math.max(0, c.plusOne - cancel),
    minusOne: Math.max(0, c.minusOne - cancel),
    shield: Math.max(0, c.shield),
    loyalty: Math.max(0, c.loyalty),
    charge: Math.max(0, c.charge),
    ...(c.stun && c.stun > 0 ? { stun: Math.max(0, c.stun) } : {}),
  };
}

function emitEvent(
  state: ArenaDuelState,
  ev: Omit<CombatEvent, 'id'>
): ArenaDuelState {
  const seq = state.nextEventSeq + 1;
  const fullEvent: CombatEvent = {
    ...ev,
    id: `cev_${seq}`,
    phase: ev.phase ?? state.phase,
    turn: ev.turn ?? state.turn,
  };
  // Keep rolling window of last 48 events so UI queue cursor stays lightweight
  const eventQueue = [...state.eventQueue, fullEvent].slice(-48);
  const hl = { ...state.highlights };
  let seats = state.seats;

  if (ev.type === 'TRIGGER_FIRED') hl.triggersFired += 1;
  if (ev.type === 'SHIELD_ABSORB') hl.shieldsAbsorbed += 1;
  if (ev.type === 'ELIMINATION') {
    const victim = ev.targetSeatId ? state.seats[ev.targetSeatId] : undefined;
    const killer = ev.seatId ? state.seats[ev.seatId] : undefined;
    const playerTeam = state.seats.PLAYER?.teamId;
    // Count only eliminations of opponents actually caused by the player's side.
    const victimIsOpponent = !victim || victim.teamId !== playerTeam;
    const killerIsPlayerSide = Boolean(killer && killer.teamId === playerTeam);
    if (victimIsOpponent && killerIsPlayerSide) {
      hl.eliminations += 1;
    }
  }
  if (ev.type === 'SUMMON_COMMANDER') hl.commandersCast += 1;
  if (ev.type === 'CAST_SPELL' && ev.seatId === 'PLAYER') {
    hl.spellsCastByPlayer += 1;
  }
  if (
    (ev.type === 'STRIKE_DAMAGE' || ev.type === 'LIFE_CHANGE') &&
    typeof ev.value === 'number' &&
    ev.value < 0
  ) {
    const dmg = Math.abs(ev.value);
    // Only damage/life loss to a seat's life total counts (not damage to creatures/planeswalkers).
    if (!ev.targetPermId) {
      if (ev.seatId === 'PLAYER' && ev.targetSeatId && ev.targetSeatId !== 'PLAYER') {
        hl.damageDealtByPlayer += dmg;
      } else if (ev.targetSeatId === 'PLAYER') {
        hl.damageTakenByPlayer += dmg;
      }
      // Remember who dealt the last life-total damage to each seat (used for kill attribution).
      if (ev.seatId && ev.targetSeatId && ev.seatId !== ev.targetSeatId) {
        const victimSeat = seats[ev.targetSeatId];
        if (victimSeat) {
          seats = {
            ...seats,
            [ev.targetSeatId]: {
              ...victimSeat,
              lastDamageSourceSeatId: ev.seatId,
              lastDamageSourceTurn: state.turn,
            },
          };
        }
      }
    }
  }

  return {
    ...state,
    seats,
    nextEventSeq: seq,
    eventQueue,
    highlights: hl,
  };
}

function pushTrigger(
  state: ArenaDuelState,
  kind: TriggerKind,
  sourceName: string,
  seatName: string,
  description: string,
  meta?: { seatId?: SeatId; sourcePermId?: string; targetSeatId?: SeatId; popupText?: string }
): ArenaDuelState {
  const ev: TriggerEvent = {
    id: `trg_${state.nextInstanceSeq}_${state.triggerHistory?.length ?? state.recentTriggers.length}`,
    kind,
    sourceName,
    seatName,
    description,
    turn: state.turn,
    phase: state.phase,
    seatId: meta?.seatId,
    sourcePermId: meta?.sourcePermId,
  };
  const next: ArenaDuelState = {
    ...state,
    recentTriggers: [ev, ...state.recentTriggers].slice(0, 8),
    triggerHistory: [...(state.triggerHistory ?? []), ev],
    log: [...state.log, `⚡ [Trigger ${kind}] ${sourceName} (${seatName}): ${description}`],
  };
  const eventType: CombatEventType =
    kind === 'SHIELD'
      ? 'SHIELD_ABSORB'
      : kind === 'COMMANDER'
        ? 'CMD_DAMAGE'
        : 'TRIGGER_FIRED';
  return emitEvent(next, {
    type: eventType,
    seatId: meta?.seatId,
    sourcePermId: meta?.sourcePermId,
    targetSeatId: meta?.targetSeatId,
    label: `${sourceName}: ${description}`,
    popupText:
      meta?.popupText ??
      (kind === 'SHIELD'
        ? 'ESCUDO!'
        : kind === 'AMASS'
          ? '+1/+1 EXÉRCITO'
          : kind === 'COMMANDER'
            ? 'CMD DMG'
            : `⚡ ${kind}`),
    heavy: kind === 'SHIELD' || kind === 'COMMANDER',
  });
}

function defaultRandom(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

function shuffle<T>(items: T[], rng: () => number = defaultRandom): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildDeckIds(rawIds: string[], tag: string, minSize = 26): string[] {
  const valid = rawIds.filter((id) => CARDS_BY_ID.has(extractCardId(id)));
  const base =
    valid.length > 0
      ? valid
      : ['mountain', 'forest', 'lightning-bolt', 'llanowar-elves', 'goblin-guide'];
  const out: string[] = [];
  while (out.length < minSize) {
    out.push(...base);
    if (base.length >= minSize) break;
  }
  return out.map((id, i) => `${extractCardId(id)}#${tag}${i + 1}`);
}

function expandArchetype(deckId: string): string[] {
  const arch = ARCHETYPES_BY_ID.get(deckId);
  if (!arch) return ['mountain', 'goblin-guide', 'lightning-bolt', 'shivan-dragon'];
  const out: string[] = [];
  for (const e of arch.entries) {
    if (!isOfficialMtgCard(e.cardId)) continue;
    const card = CARDS_BY_ID.get(extractCardId(e.cardId));
    // Global quarantine: quarantined/unsupported cards never enter NPC/Story decks.
    if (!card || !isCardGloballySupported(card)) continue;
    for (let i = 0; i < e.qty; i += 1) out.push(e.cardId);
  }
  return out.length > 0
    ? out
    : ['mountain', 'goblin-guide', 'lightning-bolt', 'shivan-dragon'];
}

function drawFromSeat(seat: ArenaSeatState, count: number): ArenaSeatState {
  const deck = [...seat.deck];
  const hand = [...seat.hand];
  for (let i = 0; i < count; i += 1) {
    const c = deck.shift();
    if (!c) break;
    hand.push(c);
  }
  return { ...seat, deck, hand };
}

/**
 * Triggers Sheoldred, the Apocalypse (+2 life for controller / -2 life for opponents) on ANY card draw.
 */
function applySheoldredOnDraw(
  state: ArenaDuelState,
  drawerSeatId: SeatId,
  drawQty: number
): ArenaDuelState {
  if (drawQty <= 0) return state;
  let next = state;
  for (const sid of next.seatOrder) {
    const holder = next.seats[sid];
    if (!holder || holder.eliminated) continue;
    const sheoldredCount = holder.battlefield.filter(
      (p) => !p.isToken && extractCardId(p.cardId) === 'sheoldred-apocalypse'
    ).length;
    if (sheoldredCount === 0) continue;
    const delta = 2 * drawQty * sheoldredCount;
    if (sid === drawerSeatId) {
      next = applyHpDelta(next, drawerSeatId, delta, 'Sheoldred (compra)');
    } else {
      next = applyHpDelta(next, drawerSeatId, -delta, 'Sheoldred (compra)');
    }
  }
  return next;
}

export function getEnemySeatIds(state: ArenaDuelState, seatId: SeatId): SeatId[] {
  const myTeam = state.seats[seatId]?.teamId;
  return state.seatOrder.filter((id) => {
    const s = state.seats[id];
    return s && !s.eliminated && s.teamId !== myTeam;
  });
}

export function isPermanentCurrentlyCreature(
  state: ArenaDuelState,
  perm: ArenaPermanent
): boolean {
  if (perm.isToken) {
    const netCounters =
      (perm.counters?.plusOne ?? 0) - (perm.counters?.minusOne ?? 0);
    return (perm.tokenToughness ?? 0) + netCounters > 0;
  }
  const cid = extractCardId(perm.cardId);
  const card = CARDS_BY_ID.get(cid);
  if (!card) return false;
  if (perm.isCreatureUntilEndOfTurn) return true;
  if (state.rulesMode === 'OFFICIAL_MTG' && isPlaneswalkerCard(card)) {
    // Gideon Blackblade is a 4/4 Indestructible creature ONLY during its controller's turn!
    return cid === 'gideon-blackblade' && state.activeSeatId === perm.controller;
  }
  if (getPermanentSubtype(card) === 'VEHICLE') {
    return Boolean(perm.isCrewedThisTurn);
  }
  if (perm.isTransformed && isVorinclexTransformCard(card)) {
    return false; // Back face "A Grande Evolução" is an Enchantment — Saga
  }
  const stationNeed = getStationThreshold(card);
  if (stationNeed !== null && !card.type.includes('CREATURE')) {
    return (perm.counters?.charge ?? 0) >= stationNeed;
  }
  return card.type === 'CREATURE';
}

export function applyHpDelta(
  state: ArenaDuelState,
  targetSeatId: SeatId,
  delta: number,
  source: string
): ArenaDuelState {
  if (delta === 0) return state;
  const target = state.seats[targetSeatId];
  if (!target) return state;

  // Tower Modifier N24 — Interferência de Cura
  let effectiveDelta = delta;
  if (effectiveDelta > 0 && state.towerModifiers?.enabled) {
    const n24 = getSeatModifierRank(state.towerModifiers, targetSeatId, 'N24', state.turn);
    if (n24 === 1) effectiveDelta = Math.max(0, effectiveDelta - 1);
    else if (n24 === 2) effectiveDelta = Math.floor(effectiveDelta / 2);
    else if (n24 === 3) effectiveDelta = 0;
    if (effectiveDelta === 0) {
      return {
        ...state,
        log: [
          ...state.log,
          `🚫 [N24 Interferência de Cura] Ganho de vida de ${target.name} bloqueado!`,
        ],
      };
    }
  }

  const hpBefore = target.life;
  const hpAfter = hpBefore + effectiveDelta;
  const updatedSeats = { ...state.seats };

  if (state.twoHeadedGiant) {
    // Official MTG Rule 810.4: Two-Headed Giant shares a single team life total!
    for (const sid of state.seatOrder) {
      if (updatedSeats[sid]?.teamId === target.teamId) {
        updatedSeats[sid] = { ...updatedSeats[sid], life: hpAfter };
      }
    }
  } else {
    updatedSeats[targetSeatId] = { ...target, life: hpAfter };
  }

  const ev: HpDeltaEvent = {
    turn: state.turn,
    source,
    targetSeatId,
    targetName: target.name,
    delta: effectiveDelta,
    hpBefore,
    hpAfter,
  };

  let nextState: ArenaDuelState = {
    ...state,
    seats: updatedSeats,
    hpHistory: [...(state.hpHistory ?? []), ev],
    log: [
      ...state.log,
      `📊 [HP] ${target.name}: ${hpBefore} -> ${hpAfter} (${effectiveDelta > 0 ? '+' : ''}${effectiveDelta} · ${source})`,
    ],
  };

  // Trigger Slot 3 Mid-Match Anomaly immediately if any player drops to <= 50% starting HP!
  if (
    nextState.towerModifiers?.enabled &&
    !nextState.towerModifiers.slot3Triggered &&
    hpAfter > 0
  ) {
    const startHp = nextState.startingHpBySeat?.[targetSeatId] ?? target.maxLife;
    const ratio = nextState.towerModifiers.slot3TriggerHpRatio ?? 0.5;
    if (hpAfter <= Math.floor(startHp * ratio)) {
      nextState = triggerTowerMidMatchAnomaly(
        nextState,
        `Gatilho surpresa: ${target.name} caiu para ${hpAfter}/${startHp} HP`
      );
    }
  }

  return nextState;
}

/**
 * Triggers Slot 3 (Mid-Match Wildcard Anomaly) and executes immediate [Pulso] effects if applicable.
 */
function triggerTowerMidMatchAnomaly(
  state: ArenaDuelState,
  reason: string
): ArenaDuelState {
  if (!state.towerModifiers?.enabled || state.towerModifiers.slot3Triggered) {
    return state;
  }
  const aliveLives = state.seatOrder
    .filter((sid) => !state.seats[sid].eliminated)
    .map((sid) => ({ seatId: sid, life: state.seats[sid].life }));
  if (aliveLives.length === 0) return state;

  const updatedMods = rollMidMatchAnomaly(
    state.towerModifiers,
    state.turn,
    aliveLives,
    reason
  );
  const s3 = updatedMods.slot3;
  if (!s3) return state;

  const targetSeat = state.seats[s3.seatId];
  let next: ArenaDuelState = emitEvent(
    {
      ...state,
      towerModifiers: updatedMods,
      log: [
        ...state.log,
        `⚡ [ANOMALIA SLOT 3 · ${reason}] Caiu em ${targetSeat.name}: ${s3.modifierId} ${s3.name} ${formatStars(s3.rank)} [${s3.kind === 'PULSE' ? 'Pulso' : 'Fixo'}] — ${s3.effectText}!`,
      ],
    },
    {
      type: 'PHASE_CHANGE',
      seatId: s3.seatId,
      label: `⚡ Anomalia: ${s3.name} ${formatStars(s3.rank)} (${targetSeat.name})`,
      popupText: `⚡ ${s3.modifierId} ${formatStars(s3.rank)}`,
      heavy: true,
    }
  );

  // Execute immediate one-shot [Pulso] effects right when Slot 3 drops
  if (s3.kind === 'PULSE') {
    if (s3.modifierId === 'P18') {
      for (let i = 0; i < s3.rank; i += 1) {
        next = arenaCreateToken(next, s3.seatId, 'SOLDIER');
      }
    } else if (s3.modifierId === 'P15') {
      const s = next.seats[s3.seatId];
      const bestCol = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], s);
      next = {
        ...next,
        seats: {
          ...next.seats,
          [s3.seatId]: {
            ...s,
            manaPool: { ...s.manaPool, [bestCol]: s.manaPool[bestCol] + s3.rank },
          },
        },
        log: [
          ...next.log,
          `💰 [P15 Mão de Tesouros] ${s.name} recebeu +${s3.rank}{${bestCol}}!`,
        ],
      };
    } else if (s3.modifierId === 'N22') {
      const s = next.seats[s3.seatId];
      const canDiscard = Math.max(0, Math.min(s3.rank, s.hand.length - 1));
      if (canDiscard > 0) {
        const discarded = s.hand.slice(-canDiscard);
        next = {
          ...next,
          seats: {
            ...next.seats,
            [s3.seatId]: {
              ...s,
              hand: s.hand.slice(0, s.hand.length - canDiscard),
              graveyard: [...s.graveyard, ...discarded.map((h) => extractCardId(h))],
            },
          },
          log: [
            ...next.log,
            `🌫️ [N22 Névoa da Hesitação] ${s.name} descartou ${canDiscard} carta(s) (piso de 1 na mão).`,
          ],
        };
      }
    }
  }

  return next;
}

export function enforceLegendRuleSba(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  // Also enforce Rule 704.5m: unattached/orphaned Auras go to their owner's graveyard
  const allLiveIds = new Set<string>();
  for (const sid of state.seatOrder) {
    for (const p of state.seats[sid].battlefield) {
      allLiveIds.add(p.instanceId);
    }
  }
  const sCur = state.seats[seatId];
  const orphanedAuras = sCur.battlefield.filter(
    (p) => p.attachedToPermId && !allLiveIds.has(p.attachedToPermId)
  );
  if (orphanedAuras.length > 0) {
    const orphanIds = new Set(orphanedAuras.map((p) => p.instanceId));
    state = {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...sCur,
          battlefield: sCur.battlefield.filter((p) => !orphanIds.has(p.instanceId)),
          graveyard: [...sCur.graveyard, ...orphanedAuras.map((p) => extractCardId(p.cardId))],
        },
      },
      log: [
        ...state.log,
        `⚖️ [Aura · Regra 704.5m] ${orphanedAuras.length} Aura(s) sem criatura anexada foi(ram) ao cemitério.`,
      ],
    };
    for (const aura of orphanedAuras) {
      state = applyLeaveBattlefieldTriggers(state, seatId, aura);
    }
  }

  const seat = state.seats[seatId];
  if (!seat) return state;
  const byName = new Map<string, ArenaPermanent[]>();

  for (const perm of seat.battlefield) {
    if (perm.isToken) continue;
    const cid = extractCardId(perm.cardId);
    if (!LEGENDARY_CARD_IDS.has(cid)) continue;
    const list = byName.get(cid) ?? [];
    list.push(perm);
    byName.set(cid, list);
  }

  const toGraveyard: ArenaPermanent[] = [];
  for (const list of byName.values()) {
    if (list.length <= 1) continue;
    // Always preserve the actual Commander instance (Rule 704.5j + 903.10a)!
    const sorted = [...list].sort((a, b) => {
      if (Boolean(a.isCommander) !== Boolean(b.isCommander)) {
        return a.isCommander ? -1 : 1;
      }
      return 0;
    });
    for (let i = 1; i < sorted.length; i += 1) {
      toGraveyard.push(sorted[i]);
    }
  }

  if (toGraveyard.length === 0) return state;
  const removeIds = new Set(toGraveyard.map((p) => p.instanceId));
  const extraLogs = toGraveyard.map((p) => {
    const name = CARDS_BY_ID.get(extractCardId(p.cardId))?.name ?? p.cardId;
    return `👑 [Regra das Lendas 704.5j] ${seat.name} manteve 1 cópia de ${name} e enviou a duplicata ao cemitério.`;
  });

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.filter((p) => !removeIds.has(p.instanceId)),
        graveyard: [...seat.graveyard, ...toGraveyard.map((p) => p.cardId)],
      },
    },
    turnFlags: {
      ...state.turnFlags,
      revoltActiveThisTurn: true,
    },
    log: [...state.log, ...extraLogs],
  };
}

export function getEffectiveArenaKeywords(perm: ArenaPermanent): string[] {
  const kw = new Set<string>(perm.tokenKeywords ?? []);
  if (!perm.isToken) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    for (const k of card?.keywords ?? []) kw.add(k);
    if (card) {
      for (const k of inferKeywordsFromOracle(getFullOracleText(card))) kw.add(k);
    }
  }
  for (const k of perm.tempKeywords ?? []) kw.add(k);
  const gear = perm.attachedGearId ? GEARS_BY_ID.get(perm.attachedGearId) : undefined;
  if (gear?.rulesId === 'GEAR_CREATURE_PLUS_2_0_FIRST_STRIKE') {
    kw.add('First Strike');
  }
  return Array.from(kw);
}

export function arenaHasKeyword(perm: ArenaPermanent, keyword: string): boolean {
  const k = keyword.toLowerCase();
  const aliases: Record<string, string[]> = {
    flying: ['flying', 'voar'],
    trample: ['trample', 'atropelar'],
    'first strike': ['first strike', 'first_strike', 'iniciativa'],
    lifelink: ['lifelink', 'vínculo com a vida'],
    deathtouch: ['deathtouch', 'toque mortífero'],
    vigilance: ['vigilance', 'vigilância'],
    haste: ['haste', 'ímpeto'],
    reach: ['reach', 'alcance'],
    prowess: ['prowess', 'destreza'],
    indestructible: ['indestructible', 'indestrutível'],
    hexproof: ['hexproof', 'resistência a magia'],
    flash: ['flash', 'lampejo'],
  };
  const targets = aliases[k] ?? [k];
  const suppressed = (perm.suppressedKeywords ?? []).map((x) => x.toLowerCase());
  if (suppressed.some((s) => s === k || targets.includes(s))) return false;
  if (
    !perm.isToken &&
    extractCardId(perm.cardId) === 'delver-of-secrets' &&
    perm.isTransformed &&
    k === 'flying'
  ) {
    return true;
  }
  return getEffectiveArenaKeywords(perm)
    .map((x) => x.toLowerCase())
    .some((x) => targets.includes(x));
}

export function arenaCountArtifacts(state: ArenaDuelState, seatId: SeatId): number {
  return state.seats[seatId].battlefield.filter((p) => {
    const d = CARDS_BY_ID.get(extractCardId(p.cardId));
    return (
      d?.type === 'ARTIFACT' ||
      d?.keywords.some((k) => k.toLowerCase() === 'artifact')
    );
  }).length;
}

export function arenaGetEffectiveStats(
  state: ArenaDuelState,
  perm: ArenaPermanent
): { power: number; toughness: number } {
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  const isCrewedVehicle = Boolean(card && getPermanentSubtype(card) === 'VEHICLE' && perm.isCrewedThisTurn);
  let power = perm.tokenPower ?? card?.power ?? (isCrewedVehicle ? 4 : 0);
  let toughness = perm.tokenToughness ?? card?.toughness ?? (isCrewedVehicle ? 4 : 0);
  if (isCrewedVehicle && power === 0 && toughness === 0) {
    power = 4;
    toughness = 4;
  }

  // Dynamic "*" power from Oracle text (e.g. Adeline, Resplendent Cathar:
  // "power is equal to the number of creatures you control").
  if (card && !perm.isToken) {
    const oracleStats = getFullOracleText(card);
    if (
      /power is equal to the number of creatures you control/i.test(oracleStats) ||
      /poder (?:é|e) igual ao número de criaturas que você controla/i.test(oracleStats)
    ) {
      power = state.seats[perm.controller].battlefield.filter((p) =>
        isPermanentCurrentlyCreature(state, p)
      ).length;
    }
  }

  if (card?.rulesId === 'CDA_CARD_TYPES_IN_GRAVEYARDS') {
    const types = new Set<string>();
    for (const sid of state.seatOrder) {
      for (const gid of state.seats[sid].graveyard) {
        const d = CARDS_BY_ID.get(extractCardId(gid));
        if (d) types.add(d.type);
      }
    }
    power = types.size;
    toughness = types.size + 1;
  }

  // Official Nighthawk Scavenger: power = 1 + number of card types in opponents' graveyards.
  if (!perm.isToken && extractCardId(perm.cardId) === 'nighthawk-scavenger') {
    const oppTypes = new Set<string>();
    for (const sid of state.seatOrder) {
      if (sid === perm.controller) continue;
      for (const gid of state.seats[sid].graveyard) {
        const d = CARDS_BY_ID.get(extractCardId(gid));
        if (d) oppTypes.add(d.type);
      }
    }
    power = 1 + oppTypes.size;
  }

  // Official Delver of Secrets // Insectile Aberration transform (1/1 -> 3/2 Flying)
  if (!perm.isToken && extractCardId(perm.cardId) === 'delver-of-secrets' && perm.isTransformed) {
    power = 3;
    toughness = 2;
  }

  const owner = state.seats[perm.controller];
  if (isPermanentCurrentlyCreature(state, perm)) {
    power += owner.creatureAuraBonus;
    toughness += owner.creatureAuraBonus;

    // Official Domri, Anarch of Bolas static ability: Creatures you control get +1/+0
    const domriCount = owner.battlefield.filter(
      (p) => !p.isToken && extractCardId(p.cardId) === 'domri-anarch-of-bolas'
    ).length;
    if (domriCount > 0) {
      power += domriCount;
    }

    const locRule = state.activeLocation?.globalRuleId;
    if (locRule === 'RULE_FOREST_OVERGROWTH' && card?.colors.includes('G')) {
      toughness += 1;
    }
    if (locRule === 'RULE_SKY_AEGIS' && arenaHasKeyword(perm, 'flying')) {
      power += 1;
    }
    if (
      locRule === 'RULE_MAGMA_SURGE' &&
      state.combat.attackers.includes(perm.instanceId)
    ) {
      power += 1;
    }

    // Generic continuous Oracle P/T modifiers from any battlefield permanent
    // (e.g. M.O.D.O.K.: "Creatures your opponents control get -1/-1")
    const targetCard = getArenaPermanentCardDef(perm);
    const targetIsArtifact = Boolean(
      targetCard &&
        (targetCard.type === 'ARTIFACT' ||
          targetCard.keywords.some((k) => k.toLowerCase() === 'artifact'))
    );
    for (const sid of state.seatOrder) {
      const srcSeat = state.seats[sid];
      if (!srcSeat) continue;
      for (const src of srcSeat.battlefield) {
        const srcCard = getArenaPermanentCardDef(src);
        if (!srcCard) continue;
        for (const mod of parseStaticStatModifiers(srcCard)) {
          if (src.instanceId === perm.instanceId && mod.excludeSelf) continue;
          if (mod.requireArtifact && !targetIsArtifact) continue;
          if (mod.requireNonArtifact && targetIsArtifact) continue;
          if (mod.requireToken && !perm.isToken) continue;
          if (
            (mod.scope === 'FRIENDLY_CREATURES' &&
              src.controller === perm.controller) ||
            (mod.scope === 'OPPONENT_CREATURES' &&
              src.controller !== perm.controller) ||
            mod.scope === 'ALL_CREATURES'
          ) {
            power += mod.power;
            toughness += mod.toughness;
          }
        }
      }
    }
  }

  const gear = perm.attachedGearId ? GEARS_BY_ID.get(perm.attachedGearId) : undefined;
  if (gear?.rulesId === 'GEAR_CREATURE_PLUS_2_0_FIRST_STRIKE') power += 2;
  if (gear?.rulesId === 'GEAR_CREATURE_PLUS_0_3_WARD') toughness += 3;
  if (perm.attachedGearId === 'cranial-plating') {
    power += arenaCountArtifacts(state, perm.controller);
  }

  const counterNet = (perm.counters?.plusOne ?? 0) - (perm.counters?.minusOne ?? 0);

  return {
    power: Math.max(0, power + counterNet + perm.tempPowerMod),
    toughness: Math.max(0, toughness + counterNet + perm.tempToughnessMod),
  };
}

export function arenaCanPayMana(
  pool: Record<ManaColor, number>,
  card: CardDef,
  state: ArenaDuelState,
  extraGeneric = 0
): Record<ManaColor, number> | null {
  const discount =
    state.activeLocation?.globalRuleId === 'RULE_SKY_AEGIS' &&
    card.type === 'INSTANT' &&
    !state.turnFlags.firstInstantCast
      ? 1
      : 0;

  const colored: Partial<Record<ManaColor, number>> = {};
  let generic = extraGeneric;

  // Official Thalia, Guardian of Thraben tax (CR 601.2f): ALL noncreature spells cost {1} more per Thalia!
  if (state.rulesMode === 'OFFICIAL_MTG' && card.type !== 'CREATURE') {
    let thaliaCount = 0;
    for (const sid of state.seatOrder) {
      const s = state.seats[sid];
      if (!s || s.eliminated) continue;
      for (const p of s.battlefield) {
        if (!p.isToken && extractCardId(p.cardId) === 'thalia-guardian') {
          thaliaCount += 1;
        }
      }
    }
    generic += thaliaCount;
  }
  for (const raw of card.manaCost.match(/\{([^}]+)\}/g) ?? []) {
    const sym = raw.slice(1, -1).toUpperCase();
    if (/^\d+$/.test(sym)) generic += Number.parseInt(sym, 10);
    else if (ALL_MANA.includes(sym as ManaColor)) {
      const c = sym as ManaColor;
      colored[c] = (colored[c] ?? 0) + 1;
    }
  }
  generic = Math.max(0, generic - discount);

  const next = { ...pool };
  for (const c of ALL_MANA) {
    const need = colored[c] ?? 0;
    if (need > 0) {
      if (next[c] < need) return null;
      next[c] -= need;
    }
  }

  for (const c of ['C', 'W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
    if (generic <= 0) break;
    const take = Math.min(next[c], generic);
    next[c] -= take;
    generic -= take;
  }

  return generic > 0 ? null : next;
}

export function arenaCanTapMana(state: ArenaDuelState, perm: ArenaPermanent): boolean {
  if (perm.tapped) return false;
  if (perm.isToken && perm.cardId === 'token-land-any') return true;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return false;
  if (card.type === 'LAND') return true;
  if (card.rulesId === 'TAP_ADD_CC') return true;
  if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return true;
  if (card.rulesId === 'TAP_ADD_G') return !perm.summoningSickness;
  if (card.rulesId === 'METALCRAFT_TAP_ADD_ANY_COLOR') {
    return arenaCountArtifacts(state, perm.controller) >= 3;
  }
  if (card.rulesId === 'TAP_ADD_ANY_COLOR') {
    return getProducibleManaColors(card, perm).length > 0;
  }
  return false;
}

export function arenaCanAttack(
  perm: ArenaPermanent,
  state?: ArenaDuelState
): boolean {
  if (state) {
    if (!isPermanentCurrentlyCreature(state, perm)) return false;
  } else if (!perm.isToken) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!card) return false;
    const cid = extractCardId(perm.cardId);
    if (isPlaneswalkerCard(card) && cid !== 'gideon-blackblade') return false;
    if (getPermanentSubtype(card) === 'VEHICLE') {
      if (!perm.isCrewedThisTurn) return false;
    } else if (card.type !== 'CREATURE') {
      return false;
    }
  } else if ((perm.tokenToughness ?? 0) <= 0) {
    return false;
  }
  if (perm.tapped) return false;
  if (perm.summoningSickness && !arenaHasKeyword(perm, 'haste')) return false;
  return true;
}

export function arenaCanBlock(
  blocker: ArenaPermanent,
  attacker: ArenaPermanent,
  state?: ArenaDuelState
): boolean {
  if (blocker.tapped) return false;
  if (state) {
    if (!isPermanentCurrentlyCreature(state, blocker)) return false;
  } else if (!blocker.isToken) {
    const bc = CARDS_BY_ID.get(extractCardId(blocker.cardId));
    if (!bc) return false;
    const bcid = extractCardId(blocker.cardId);
    if (isPlaneswalkerCard(bc) && bcid !== 'gideon-blackblade') return false;
    if (getPermanentSubtype(bc) === 'VEHICLE') {
      if (!blocker.isCrewedThisTurn) return false;
    } else if (bc.type !== 'CREATURE') {
      return false;
    }
  } else if ((blocker.tokenToughness ?? 0) <= 0) {
    return false;
  }
  if (
    arenaHasKeyword(attacker, 'flying') &&
    !arenaHasKeyword(blocker, 'flying') &&
    !arenaHasKeyword(blocker, 'reach')
  ) {
    return false;
  }
  // Official Questing Beast rule: can't be blocked by creatures with power 2 or less!
  if (
    !attacker.isToken &&
    extractCardId(attacker.cardId) === 'questing-beast-perim'
  ) {
    const blockerPower = state
      ? arenaGetEffectiveStats(state, blocker).power
      : (blocker.tokenPower ?? CARDS_BY_ID.get(extractCardId(blocker.cardId))?.power ?? 0);
    if (blockerPower <= 2) return false;
  }
  return true;
}

export function checkArenaWinner(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam) return state;

  const updatedSeats = { ...state.seats };
  const logs = [...state.log];
  const newlyEliminated: Array<{
    seatId: SeatId;
    name: string;
    reason: string;
    killerSeatId?: SeatId;
    viaCommanderDamage?: boolean;
  }> = [];

  for (const sid of state.seatOrder) {
    const seat = updatedSeats[sid];
    if (seat.eliminated) continue;
    const lethalCommander = Object.values(seat.commanderDamageTaken ?? {}).some(
      (dmg) => (dmg ?? 0) >= 21
    );
    const lethalPoison = seat.poisonCounters >= 10;
    const preventsZeroLifeLoss = seat.battlefield.some((p) => {
      const c = getArenaPermanentCardDef(p);
      return Boolean(c && cardPreventsZeroLifeLoss(c));
    });
    if ((seat.life <= 0 && !preventsZeroLifeLoss) || lethalCommander || lethalPoison) {
      const reason = lethalCommander
        ? '21+ dano de Comandante'
        : lethalPoison
          ? '10 marcadores de Veneno'
          : '0 de vida';
      // Attribute the elimination to the seat that caused it (for honest kill stats).
      let killerSeatId: SeatId | undefined;
      if (lethalCommander) {
        killerSeatId = (Object.entries(seat.commanderDamageTaken ?? {}) as Array<
          [SeatId, number | undefined]
        >).find(([, dmg]) => (dmg ?? 0) >= 21)?.[0];
      } else if (
        !lethalPoison &&
        seat.lastDamageSourceTurn === state.turn &&
        seat.lastDamageSourceSeatId
      ) {
        killerSeatId = seat.lastDamageSourceSeatId;
      }
      updatedSeats[sid] = {
        ...seat,
        eliminated: true,
        life: Math.max(0, seat.life),
      };
      logs.push(`💀 ${seat.name} foi eliminado da arena (${reason})!`);
      newlyEliminated.push({
        seatId: sid,
        name: seat.name,
        reason,
        killerSeatId,
        viaCommanderDamage: lethalCommander,
      });
    }
  }

  // Team modes: a fallen teammate takes the whole team down.
  // - Two-Headed Giant (Official MTG Rule 810.8a): any teammate falling wipes the team.
  // - 2v2 (individual life totals): the human Planeswalker falling ends the duel for
  //   their team, so a dead player is never credited a team victory.
  const teamWipeTeams = new Set<TeamId>();
  if (state.twoHeadedGiant && newlyEliminated.length > 0) {
    for (const e of newlyEliminated) {
      teamWipeTeams.add(updatedSeats[e.seatId].teamId);
    }
  } else if (
    state.format === '2V2' &&
    newlyEliminated.some((e) => e.seatId === 'PLAYER')
  ) {
    const playerTeam = state.seats.PLAYER?.teamId;
    if (playerTeam) teamWipeTeams.add(playerTeam);
  }
  if (teamWipeTeams.size > 0) {
    const wipeReason = state.twoHeadedGiant
      ? '[2HG 810.8a]'
      : '[2v2]';
    for (const sid of state.seatOrder) {
      const s = updatedSeats[sid];
      if (!s.eliminated && teamWipeTeams.has(s.teamId)) {
        updatedSeats[sid] = { ...s, eliminated: true, life: 0 };
        logs.push(
          `💀 ${wipeReason} ${s.name} caiu junto com sua dupla (derrota compartilhada)!`
        );
      }
    }
  }

  const newlySeenElim = new Set(newlyEliminated.map((e) => e.seatId));
  const elimRecords: ArenaEliminationRecord[] = newlyEliminated.map((e) => ({
    turn: state.turn,
    victimSeatId: e.seatId,
    victimName: e.name,
    killerSeatId: e.killerSeatId,
    reason: e.reason,
    viaCommanderDamage: e.viaCommanderDamage,
  }));
  if (teamWipeTeams.size > 0) {
    for (const sid of state.seatOrder) {
      if (
        updatedSeats[sid].eliminated &&
        !state.seats[sid].eliminated &&
        !newlySeenElim.has(sid)
      ) {
        elimRecords.push({
          turn: state.turn,
          victimSeatId: sid,
          victimName: updatedSeats[sid].name,
          killerSeatId: undefined,
          reason: `${state.twoHeadedGiant ? '2HG 810.8a' : '2v2'} (derrota compartilhada)`,
          viaCommanderDamage: false,
        });
      }
    }
  }

  const aliveTeams = new Set<TeamId>();
  for (const sid of state.seatOrder) {
    if (!updatedSeats[sid].eliminated) {
      aliveTeams.add(updatedSeats[sid].teamId);
    }
  }

  let winnerTeam: TeamId | null = null;
  if (aliveTeams.size === 1) {
    winnerTeam = Array.from(aliveTeams)[0];
    const winners = state.seatOrder
      .filter((sid) => updatedSeats[sid].teamId === winnerTeam)
      .map((sid) => updatedSeats[sid].name)
      .join(' & ');
    logs.push(`🏆 VITÓRIA DO TIME ${winnerTeam} (${winners})!`);
  } else if (aliveTeams.size === 0) {
    winnerTeam = 'B';
    logs.push('💀 Empate trágico — Arena encerrada.');
  }

  let out: ArenaDuelState = {
    ...state,
    seats: updatedSeats,
    log: logs,
    winnerTeam,
    eliminationHistory: [...(state.eliminationHistory ?? []), ...elimRecords],
  };
  for (const elim of newlyEliminated) {
    out = emitEvent(out, {
      type: 'ELIMINATION',
      seatId: elim.killerSeatId,
      targetSeatId: elim.seatId,
      label: `💀 ${elim.name} eliminado (${elim.reason})!`,
      popupText: 'KO!',
      heavy: true,
    });
  }
  return out;
}

function addCounterToPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  patch: Partial<PermanentCounters>
): ArenaDuelState {
  const seat = state.seats[seatId];
  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          if (p.instanceId !== instanceId) return p;
          return {
            ...p,
            counters: normalizeCounters({
              plusOne: p.counters.plusOne + (patch.plusOne ?? 0),
              minusOne: p.counters.minusOne + (patch.minusOne ?? 0),
              shield: p.counters.shield + (patch.shield ?? 0),
              loyalty: p.counters.loyalty + (patch.loyalty ?? 0),
              charge: p.counters.charge + (patch.charge ?? 0),
            }),
          };
        }),
      },
    },
  };
}

/**
 * Automatic War of the Spark "Amass N" mechanic:
 * Puts N +1/+1 counters on an existing Army creature you control, or creates a Zombie Army first!
 */
function arenaAmass(
  state: ArenaDuelState,
  seatId: SeatId,
  amount: number,
  sourceName: string
): ArenaDuelState {
  const seat = state.seats[seatId];
  const existingArmy = seat.battlefield.find(
    (p) => p.isArmy || extractCardId(p.cardId) === 'token-zombie-army'
  );

  if (existingArmy) {
    const updated = addCounterToPermanent(state, seatId, existingArmy.instanceId, {
      plusOne: amount,
    });
    return pushTrigger(
      updated,
      'AMASS',
      sourceName,
      seat.name,
      `Arregimentar ${amount}: +${amount}/+${amount} em marcadores no Exército!`
    );
  }

  const armyPerm: ArenaPermanent = {
    instanceId: `ap_army_${seatId.toLowerCase()}_${state.nextInstanceSeq}`,
    cardId: 'token-zombie-army',
    controller: seatId,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    isToken: true,
    tokenName: 'Exército Zumbi',
    tokenPower: 0,
    tokenToughness: 0,
    tokenKeywords: ['Zombie'],
    counters: {
      ...emptyCounters(),
      plusOne: Math.max(0, amount),
    },
    isArmy: true,
  };

  const withArmy: ArenaDuelState = {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: [...seat.battlefield, armyPerm],
      },
    },
  };

  return pushTrigger(
    withArmy,
    'AMASS',
    sourceName,
    seat.name,
    `Arregimentar ${amount}: invocou Exército Zumbi (${amount}/${amount})!`
  );
}

/**
 * "Leaves the battlefield" triggers (death, exile, bounce or mass exile):
 * - Thragtusk creates a 3/3 Beast token
 * - Banisher Priest returns its temporarily exiled card to the battlefield
 * - Skyclave Apparition gives the exiled card's owner an X/X Illusion token
 */
function applyLeaveBattlefieldTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent
): ArenaDuelState {
  let next = state;
  const permCard = CARDS_BY_ID.get(extractCardId(perm.cardId));

  // Aura leaving the battlefield: revert its granted P/T, keywords and protection.
  if (perm.attachedToPermId && permCard) {
    const grant = parseEquipmentGrant(permCard);
    for (const sid of next.seatOrder) {
      const s = next.seats[sid];
      if (!s) continue;
      if (s.battlefield.some((p) => p.instanceId === perm.attachedToPermId)) {
        next = {
          ...next,
          seats: {
            ...next.seats,
            [sid]: {
              ...s,
              battlefield: s.battlefield.map((p) =>
                p.instanceId === perm.attachedToPermId ? revertEquipmentGrant(p, grant) : p
              ),
            },
          },
        };
      }
    }
  }

  if (!perm.isToken && extractCardId(perm.cardId) === 'thragtusk') {
    next = arenaCreateToken(next, seatId, 'BEAST');
  }

  if (
    perm.exiledReturnCardId &&
    perm.exiledOwnerSeatId &&
    next.seats[perm.exiledOwnerSeatId] &&
    !next.seats[perm.exiledOwnerSeatId].eliminated
  ) {
    const ownerId = perm.exiledOwnerSeatId;
    const ownerSeat = next.seats[ownerId];
    const returnedId = perm.exiledReturnCardId;
    const returnPerm: ArenaPermanent = {
      instanceId: `ap_ret_${ownerId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: returnedId,
      controller: ownerId,
      tapped: false,
      summoningSickness: true,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    };
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [ownerId]: {
          ...ownerSeat,
          battlefield: [...ownerSeat.battlefield, returnPerm],
        },
      },
      log: [
        ...next.log,
        `🔁 ${CARDS_BY_ID.get(returnedId)?.name ?? returnedId} retornou ao campo de batalha sob controle de ${ownerSeat.name}.`,
      ],
    };
  }

  if (
    perm.exiledMv !== undefined &&
    perm.exiledOwnerSeatId &&
    next.seats[perm.exiledOwnerSeatId] &&
    !next.seats[perm.exiledOwnerSeatId].eliminated
  ) {
    const ownerId = perm.exiledOwnerSeatId;
    const xVal = Math.max(1, perm.exiledMv);
    const ownerSeat = next.seats[ownerId];
    const illusionPerm: ArenaPermanent = {
      instanceId: `tok_ill_${ownerId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: 'token-illusion',
      controller: ownerId,
      tapped: false,
      summoningSickness: true,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      isToken: true,
      tokenName: `Ficha Ilusão ${xVal}/${xVal}`,
      tokenPower: xVal,
      tokenToughness: xVal,
      tokenKeywords: [],
      counters: emptyCounters(),
    };
    const srcName =
      CARDS_BY_ID.get(extractCardId(perm.cardId))?.name ?? perm.cardId;
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [ownerId]: {
          ...ownerSeat,
          battlefield: [...ownerSeat.battlefield, illusionPerm],
        },
      },
      log: [
        ...next.log,
        `👻 [LTB ${srcName}] ${ownerSeat.name} criou Ficha Ilusão ${xVal}/${xVal}!`,
      ],
    };
  }

  // Rancor-style "When this is put into a graveyard from the battlefield, return it
  // to its owner's hand" trigger.
  if (!perm.isToken && permCard) {
    const oracle = getFullOracleText(permCard);
    if (
      /put into a graveyard from (?:the battlefield|your graveyard)[^.]*return [^.]* to (?:its owner's|your) hand/i.test(
        oracle
      ) ||
      /colocad[oa] no cemitério[^.]*devolv[^.]*para a mão/i.test(oracle)
    ) {
      const ownerSeat = next.seats[seatId];
      const gyIdx = ownerSeat?.graveyard.lastIndexOf(permCard.id) ?? -1;
      if (ownerSeat && gyIdx >= 0) {
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...ownerSeat,
              graveyard: [
                ...ownerSeat.graveyard.slice(0, gyIdx),
                ...ownerSeat.graveyard.slice(gyIdx + 1),
              ],
              hand: [...ownerSeat.hand, permCard.id],
            },
          },
          log: [
            ...next.log,
            `↩️ ${permCard.name} voltou para a mão de ${ownerSeat.name} ao ir para o cemitério.`,
          ],
        };
      }
    }
  }

  return next;
}

function detachAurasFromTarget(
  state: ArenaDuelState,
  targetPermId: string
): ArenaDuelState {
  let next = state;
  for (const sid of state.seatOrder) {
    const seat = next.seats[sid];
    if (!seat) continue;
    const auras = seat.battlefield.filter((p) => p.attachedToPermId === targetPermId);
    for (const aura of auras) {
      const cur = next.seats[sid];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [sid]: {
            ...cur,
            battlefield: cur.battlefield.filter((p) => p.instanceId !== aura.instanceId),
            graveyard: [...cur.graveyard, extractCardId(aura.cardId)],
          },
        },
      };
      next = applyLeaveBattlefieldTriggers(next, sid, aura);
    }
  }
  return next;
}

function killArenaCreature(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  reason: string,
  exileInstead = false,
  deferWinnerCheck = false
): ArenaDuelState {
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));

  // AUTOMATIC SHIELD COUNTER PROTECTION (non-exile destruction/damage)
  if (!exileInstead && perm.counters.shield > 0) {
    const shielded = addCounterToPermanent(state, seatId, instanceId, {
      shield: -1,
    });
    return pushTrigger(
      shielded,
      'SHIELD',
      card?.name ?? perm.cardId,
      seat.name,
      `Marcador de Escudo absorveu ${reason} e salvou a criatura!`,
      { seatId, sourcePermId: instanceId, targetSeatId: seatId, popupText: 'ESCUDO!' }
    );
  }

  const statsBeforeDeath = arenaGetEffectiveStats(state, perm);
  const isCommander = Boolean(perm.isCommander);
  const displayName = perm.isToken
    ? (perm.tokenName ?? 'Ficha')
    : (card?.name ?? perm.cardId);
  const isMurderousRider = !perm.isToken && extractCardId(perm.cardId) === 'murderous-rider';

  let life = seat.life;
  let mugic = seat.mugicCharges;
  const logs = [
    ...state.log,
    isCommander
      ? `👑 ${displayName} (${seat.name}) retornou à Zona de Comando (${reason})!`
      : exileInstead
        ? `✨ ${displayName} (${seat.name}) foi exilado (${reason}).`
        : isMurderousRider
          ? `☠️ ${displayName} (${seat.name}) morreu (${reason}) e foi para o fundo do grimório.`
          : `☠️ ${displayName} (${seat.name}) morreu (${reason}).`,
  ];

  if (!exileInstead && state.activeLocation?.globalRuleId === 'RULE_SWAMP_MIASMA') {
    life -= 1;
    mugic = Math.min(seat.maxMugicCharges, mugic + 1);
    logs.push(`[Pântano Sombrio] ${seat.name} perdeu 1 HP e ganhou +1 Mugic.`);
  }

  let next: ArenaDuelState = emitEvent(
    {
      ...state,
      combat: {
        ...state.combat,
        attackers: state.combat.attackers.filter((id) => id !== instanceId),
        blockers: state.combat.blockers.filter(
          (b) => b.attackerId !== instanceId && b.blockerId !== instanceId
        ),
      },
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          life,
          mugicCharges: mugic,
          battlefield: seat.battlefield.filter((p) => p.instanceId !== instanceId),
          deck:
            !exileInstead && isMurderousRider
              ? [...seat.deck, perm.cardId]
              : seat.deck,
          graveyard:
            perm.isToken || isCommander || exileInstead || isMurderousRider
              ? seat.graveyard
              : [...seat.graveyard, perm.cardId],
          exile:
            !perm.isToken && !isCommander && exileInstead
              ? [...seat.exile, perm.cardId]
              : seat.exile,
          commanderInZone: isCommander ? true : seat.commanderInZone,
        },
      },
      turnFlags: {
        ...state.turnFlags,
        creaturesDiedThisTurn: true,
        revoltActiveThisTurn: true,
      },
      log: logs,
    },
    {
      type: 'ZONE_MOVE',
      seatId,
      targetSeatId: seatId,
      sourcePermId: instanceId,
      cardId: perm.cardId,
      label: isCommander
        ? `${displayName} retornou à Zona COM`
        : exileInstead
          ? `${displayName} exilado`
          : `${displayName} foi ao cemitério`,
      popupText: isCommander ? '→ COM' : exileInstead ? 'EXÍLIO' : '☠',
    }
  );

  // Leaves-the-battlefield triggers (death OR exile!): Thragtusk, Banisher Priest, Skyclave Apparition
  next = applyLeaveBattlefieldTriggers(next, seatId, perm);
  // Auras attached to the departing creature fall off (Rule 704.5m).
  next = detachAurasFromTarget(next, instanceId);

  // Wurmcoil Engine death trigger: 3/3 Wurm Deathtouch + 3/3 Wurm Lifelink
  if (!exileInstead && !perm.isToken && extractCardId(perm.cardId) === 'wurmcoil-engine-perim') {
    next = arenaCreateToken(next, seatId, 'WURM_DEATHTOUCH');
    next = arenaCreateToken(next, seatId, 'WURM_LIFELINK');
  }

  // AUTOMATIC DEATH TRIGGERS (when not exiled)
  if (!exileInstead) {
    // 1. Dreadhorde Butcher deals damage equal to its power on death!
    if (card?.rulesId === 'WOTS_DREADHORDE_BUTCHER' && statsBeforeDeath.power > 0) {
      const enemies = getEnemySeatIds(next, seatId);
      if (enemies.length > 0) {
        const targetId = enemies[0];
        next = applyHpDelta(next, targetId, -statsBeforeDeath.power, 'Dreadhorde Butcher (morte)');
        next = pushTrigger(
          next,
          'DEATH',
          card.name,
          seat.name,
          `Explosão ao morrer: ${statsBeforeDeath.power} de dano em ${next.seats[targetId].name}!`
        );
      }
    }

    // 2. Liliana, Dreadhorde General draws 1 card whenever a friendly creature (including tokens!) dies!
    const hasLiliana = next.seats[seatId].battlefield.some(
      (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.rulesId === 'WOTS_LILIANA_DREADHORDE'
    );
    if (hasLiliana) {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: drawFromSeat(next.seats[seatId], 1),
        },
      };
      next = applySheoldredOnDraw(next, seatId, 1);
      next = pushTrigger(
        next,
        'DEATH',
        'Liliana, General da Horda Medonha',
        seat.name,
        'Comprou 1 carta pela morte de uma criatura aliada!'
      );
    }
  }

  return deferWinnerCheck ? next : checkArenaWinner(next);
}

/**
 * Automatic ETB (Enters The Battlefield) Triggers for creatures & Planeswalker avatars.
 */
function applySigardaAidAttach(
  state: ArenaDuelState,
  seatId: SeatId,
  enteredPerm: ArenaPermanent
): ArenaDuelState {
  const enteredCard = getArenaPermanentCardDef(enteredPerm);
  if (!enteredCard || !isEquipmentCard(enteredCard)) return state;
  const enablers = state.seats[seatId].battlefield.filter(
    (p) => p.instanceId !== enteredPerm.instanceId && isSigardaAidPermanent(p)
  );
  if (enablers.length === 0) return state;
  let next = state;
  for (const enabler of enablers) {
    const enablerCard = getArenaPermanentCardDef(enabler);
    if (!enablerCard) continue;
    const candidates = next.seats[seatId].battlefield.filter(
      (t) =>
        t.instanceId !== enteredPerm.instanceId &&
        isPermanentCurrentlyCreature(next, t) &&
        !arenaHasKeyword(t, 'hexproof') &&
        !arenaHasKeyword(t, 'shroud') &&
        !arenaHasProtectionFromCard(t, enablerCard)
    );
    if (candidates.length === 0) {
      next = pushTrigger(
        next,
        'ETB',
        enablerCard.name,
        next.seats[seatId].name,
        `Sem criatura legal para anexar ${enteredCard.name}.`
      );
      continue;
    }
    const best = [...candidates].sort((a, b) => {
      const sa = arenaGetEffectiveStats(next, a);
      const sb = arenaGetEffectiveStats(next, b);
      return sb.power - sa.power || sb.toughness - sa.toughness;
    })[0];
    const bestName =
      best.tokenName ?? getArenaPermanentCardDef(best)?.name ?? 'Criatura';
    const after = arenaEquipArtifact(
      next,
      seatId,
      enteredPerm.instanceId,
      best.instanceId,
      true
    );
    const attached = after.seats[seatId].battlefield.find(
      (p) => p.instanceId === enteredPerm.instanceId
    )?.equippedToPermId;
    if (attached === best.instanceId) {
      next = pushTrigger(
        after,
        'ETB',
        enablerCard.name,
        after.seats[seatId].name,
        `Anexou ${enteredCard.name} a ${bestName} gratuitamente!`
      );
    }
  }
  return next;
}

function applyEquipmentEntryTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  enteredPerm: ArenaPermanent
): ArenaDuelState {
  const enteredCard = getArenaPermanentCardDef(enteredPerm);
  if (!enteredCard || !isEquipmentCard(enteredCard)) return state;
  let next = state;
  for (const p of [...state.seats[seatId].battlefield]) {
    if (p.instanceId === enteredPerm.instanceId) continue;
    const c = getArenaPermanentCardDef(p);
    if (!c) continue;
    const oracle = getFullOracleText(c).toLowerCase();
    if (
      /whenever an equipment you control enters/.test(oracle) &&
      /draw a card/.test(oracle)
    ) {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: drawFromSeat(next.seats[seatId], 1),
        },
      };
      next = pushTrigger(
        next,
        'ETB',
        c.name,
        next.seats[seatId].name,
        `Equipamento ${enteredCard.name} entrou — comprou 1 carta!`
      );
    }
  }
  return next;
}

function applyEtbTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef
): ArenaDuelState {
  let next = state;
  const priorTriggerIds = new Set((state.triggerHistory ?? []).map((t) => t.id));
  const seat = next.seats[seatId];
  const enemies = getEnemySeatIds(next, seatId);

  switch (card.rulesId) {
    case 'ETB_OR_ATTACK_TUTOR_2_LANDS': {
      next = arenaTutorBasicLands(next, seatId, 2, false);
      next = pushTrigger(next, 'ETB', card.name, seat.name, 'Buscou 2 terrenos para o campo!');
      break;
    }
    case 'ETB_CREATE_TWO_ZOMBIES': {
      next = arenaCreateToken(next, seatId, 'ZOMBIE');
      next = arenaCreateToken(next, seatId, 'ZOMBIE');
      next = pushTrigger(next, 'ETB', card.name, seat.name, 'Criou 2 fichas de Zumbi 2/2!');
      break;
    }
    case 'ETB_DESTROY_ARTIFACT_OR_LAND': {
      let target: { enemyId: SeatId; perm: ArenaPermanent; name: string } | null = null;
      for (const eid of enemies) {
        const opp = next.seats[eid];
        if (!opp) continue;
        const art = opp.battlefield.find(
          (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'ARTIFACT'
        );
        if (art) {
          target = {
            enemyId: eid,
            perm: art,
            name: CARDS_BY_ID.get(extractCardId(art.cardId))?.name ?? 'artefato',
          };
          break;
        }
        const land = opp.battlefield.find(
          (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
        );
        if (land) {
          target = {
            enemyId: eid,
            perm: land,
            name: CARDS_BY_ID.get(extractCardId(land.cardId))?.name ?? 'terreno',
          };
          break;
        }
      }
      if (target) {
        const oppSeat = next.seats[target.enemyId];
        next = {
          ...next,
          seats: {
            ...next.seats,
            [target.enemyId]: {
              ...oppSeat,
              battlefield: oppSeat.battlefield.filter((p) => p.instanceId !== target!.perm.instanceId),
              graveyard: [...oppSeat.graveyard, target.perm.cardId],
            },
          },
          log: [
            ...next.log,
            `🧪 ${card.name} destruiu ${target.name} de ${oppSeat.name}!`,
          ],
        };
        next = pushTrigger(next, 'ETB', card.name, seat.name, `Destruiu ${target.name}!`);
      }
      break;
    }
    case 'ETB_GAIN_5_LIFE':
    case 'ETB_GAIN_7_LIFE': {
      const gain = card.rulesId === 'ETB_GAIN_7_LIFE' ? 7 : 5;
      next = applyHpDelta(next, seatId, gain, card.name);
      next = {
        ...next,
        log: [
          ...next.log,
          `💚 [Trigger ETB] ${card.name}: ${seat.name} ganhou +${gain} HP!`,
        ],
      };
      break;
    }
    case 'EXILE_CREATURE_GAIN_POWER_LIFE': {
      // Banisher Priest / Skyclave Apparition ETB exile enemy creature
      let exiledTarget: { enemyId: SeatId; perm: ArenaPermanent } | null = null;
      for (const eid of enemies) {
        const opp = next.seats[eid];
        const cand = opp?.battlefield.find(
          (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'CREATURE'
        );
        if (cand) {
          exiledTarget = { enemyId: eid, perm: cand };
          break;
        }
      }
      if (exiledTarget) {
        const targetDef = CARDS_BY_ID.get(extractCardId(exiledTarget.perm.cardId));
        const tName = exiledTarget.perm.tokenName ?? targetDef?.name ?? 'criatura';
        const isSkyclave = extractCardId(card.id).includes('skyclave');
        const cardIdForEtb = extractCardId(card.id);
        const isBanisher =
          cardIdForEtb === 'banisher-priest' ||
          (!cardIdForEtb.includes('skyclave') &&
            /until .*?leaves the battlefield|até que .*?deixe o campo de batalha/i.test(
              getFullOracleText(card)
            ));
        const exiledMv = Math.max(1, targetDef?.cmc ?? 1);
        const exiledCardRef = extractCardId(exiledTarget.perm.cardId);
        next = killArenaCreature(
          next,
          exiledTarget.enemyId,
          exiledTarget.perm.instanceId,
          card.name,
          true
        );
        if ((isSkyclave || isBanisher) && !exiledTarget.perm.isToken) {
          const curSeat = next.seats[seatId];
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...curSeat,
                battlefield: curSeat.battlefield.map((p) =>
                  p.instanceId === perm.instanceId
                    ? {
                        ...p,
                        exiledMv,
                        exiledOwnerSeatId: exiledTarget.enemyId,
                        ...(isBanisher
                          ? { exiledReturnCardId: exiledCardRef }
                          : {}),
                      }
                    : p
                ),
              },
            },
          };
        }
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          `Exilou ${tName} ao entrar em campo!`
        );
      }
      break;
    }
    case 'DESTROY_TARGET_CREATURE': {
      // Ravenous Chupacabra / Shriekmaw ETB destroy highest-threat legal enemy creature
      let bestTarget: { enemyId: SeatId; perm: ArenaPermanent; power: number } | null = null;
      for (const eid of enemies) {
        const opp = next.seats[eid];
        if (!opp) continue;
        for (const p of opp.battlefield) {
          const d = getArenaPermanentCardDef(p);
          if (!d) continue;
          if (!isPermanentCurrentlyCreature(next, p)) continue;
          if (
            !isLegalRemovalTarget(card, d, {
              targetIsCurrentlyCreature: true,
              targetIsPlaneswalker: false,
            })
          ) {
            continue;
          }
          const pwr = arenaGetEffectiveStats(next, p).power;
          if (!bestTarget || pwr > bestTarget.power) {
            bestTarget = { enemyId: eid, perm: p, power: pwr };
          }
        }
      }
      if (bestTarget) {
        const tName =
          bestTarget.perm.tokenName ??
          CARDS_BY_ID.get(extractCardId(bestTarget.perm.cardId))?.name ??
          'criatura';
        next = killArenaCreature(
          next,
          bestTarget.enemyId,
          bestTarget.perm.instanceId,
          card.name,
          false
        );
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          `Destruiu ${tName} ao entrar em campo!`
        );
      }
      break;
    }
    case 'ETB_GRANT_FLASHBACK_GRAVEYARD': {
      if (next.rulesMode !== 'OFFICIAL_MTG') {
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawFromSeat(next.seats[seatId], 1) },
        };
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Comprou 1 carta de vantagem tática!');
      } else {
        const hasInstantOrSorcery = next.seats[seatId].graveyard.some((gid) => {
          const gDef = CARDS_BY_ID.get(extractCardId(gid));
          return gDef?.type === 'INSTANT' || gDef?.type === 'SORCERY';
        });
        if (hasInstantOrSorcery) {
          next = pushTrigger(
            next,
            'ETB',
            card.name,
            seat.name,
            'Concedeu Recapitular (Flashback) à instantânea/feitiço alvo no cemitério!'
          );
        }
      }
      break;
    }
    case 'WOTS_SPARK_DOUBLE': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { plusOne: 1 });
      next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com marcador +1/+1!');
      break;
    }
    case 'WOTS_GIDEON_BLACKBLADE': {
      if (next.rulesMode === 'OFFICIAL_MTG') {
        next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 4 });
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Entrou com 4 marcadores de Lealdade (4/4 Indestrutível no turno do controlador).'
        );
      } else {
        next = addCounterToPermanent(next, seatId, perm.instanceId, {
          shield: 1,
          loyalty: 4,
        });
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Entrou com 1 marcador de Escudo e 4 de Lealdade!'
        );
      }
      break;
    }
    case 'WOTS_DOVIN_CONTROL': {
      if (next.rulesMode === 'OFFICIAL_MTG') {
        next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 5 });
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Entrou com 5 de Lealdade (artefatos/instantâneas/feitiços inimigos custam +{1}).'
        );
      } else {
        next = addCounterToPermanent(next, seatId, perm.instanceId, {
          shield: 1,
          loyalty: 5,
        });
        next = applyHpDelta(next, seatId, 2, 'Dovin (ETB)');
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: drawFromSeat(next.seats[seatId], 1),
          },
        };
        next = emitEvent(next, {
          type: 'LIFE_CHANGE',
          seatId,
          targetSeatId: seatId,
          cardId: card.id,
          label: `${card.name}: +2 HP e 1 carta`,
          popupText: '+2 HP',
          value: 2,
        });
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Ganhou Escudo, 5 Lealdade, +2 HP e comprou 1 carta!'
        );
      }
      break;
    }
    case 'WOTS_CHANDRA_FIRE_ARTISAN': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 4 });
      next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com 4 marcadores de Lealdade!');
      break;
    }
    case 'WOTS_JACE_MYSTERIES': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 4 });
      if (next.rulesMode !== 'OFFICIAL_MTG') {
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawFromSeat(next.seats[seatId], 2) },
        };
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com 4 Lealdade e comprou 2 cartas!');
      } else {
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com 4 marcadores de Lealdade.');
      }
      break;
    }
    case 'WOTS_DOMRI_ANARCH': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 3 });
      if (next.rulesMode !== 'OFFICIAL_MTG') {
        for (const allyCreature of next.seats[seatId].battlefield) {
          if (CARDS_BY_ID.get(extractCardId(allyCreature.cardId))?.type === 'CREATURE') {
            next = addCounterToPermanent(next, seatId, allyCreature.instanceId, {
              plusOne: 1,
            });
          }
        }
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Colocou marcador +1/+1 em todas as suas criaturas!'
        );
      } else {
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Entrou com 3 de Lealdade (criaturas aliadas recebem +1/+0).'
        );
      }
      break;
    }
    case 'WOTS_LILIANA_DREADHORDE': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 6 });
      if (next.rulesMode !== 'OFFICIAL_MTG') {
        next = arenaAmass(next, seatId, 2, card.name);
      } else {
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com 6 marcadores de Lealdade.');
      }
      break;
    }
    case 'WOTS_TEZZERET_BRIDGE': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 5 });
      const drain = Math.max(2, arenaCountArtifacts(next, seatId));
      for (const eid of enemies) {
        const enemyName = next.seats[eid].name;
        next = emitEvent(
          applyHpDelta(next, eid, -drain, 'Tezzeret (ETB)'),
          {
            type: 'LIFE_CHANGE',
            seatId,
            targetSeatId: eid,
            cardId: card.id,
            label: `${card.name}: drenou ${drain} de ${enemyName}`,
            popupText: `-${drain} HP`,
            value: -drain,
          }
        );
      }
      next = applyHpDelta(next, seatId, drain, 'Tezzeret (ETB)');
      next = checkArenaWinner(next);
      next = pushTrigger(
        next,
        'ETB',
        card.name,
        seat.name,
        `Drenou ${drain} HP de cada inimigo (Afinidade por Artefatos)!`
      );
      break;
    }
    case 'WOTS_BONTU_ETERNAL': {
      if (enemies.length > 0) {
        const eid = enemies[0];
        const enemyName = next.seats[eid].name;
        next = emitEvent(
          applyHpDelta(next, eid, -2, 'Bontu (ETB)'),
          {
            type: 'LIFE_CHANGE',
            seatId,
            targetSeatId: eid,
            cardId: card.id,
            label: `${card.name}: -2 em ${enemyName}`,
            popupText: '-2 HP',
            value: -2,
          }
        );
        next = applyHpDelta(next, seatId, 2, 'Bontu (ETB)');
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: drawFromSeat(next.seats[seatId], 1),
          },
        };
        next = checkArenaWinner(next);
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          `Drenou 2 HP de ${next.seats[eid].name} e comprou 1 carta!`
        );
      }
      break;
    }
    case 'WOTS_BOLAS_DRAGON_GOD': {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 4 });
      if (next.rulesMode !== 'OFFICIAL_MTG') {
        for (const eid of enemies) {
          const enemyName = next.seats[eid].name;
          next = emitEvent(
            applyHpDelta(next, eid, -2, 'Bolas (ETB)'),
            {
              type: 'LIFE_CHANGE',
              seatId,
              targetSeatId: eid,
              cardId: card.id,
              label: `${card.name}: -2 em ${enemyName}`,
              popupText: '-2 HP',
              value: -2,
            }
          );
        }
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: drawFromSeat(next.seats[seatId], 1),
          },
        };
        next = checkArenaWinner(next);
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          'Entrou com 4 Lealdade, drenou 2 HP de todos inimigos e comprou 1 carta!'
        );
      } else {
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Entrou com 4 marcadores de Lealdade.');
      }
      break;
    }
    default: {
      if (card.id === 'mulldrifter') {
        const beforeDeck = next.seats[seatId].deck.length;
        const drawnSeat = drawFromSeat(next.seats[seatId], 2);
        const drawnQty = Math.max(0, beforeDeck - drawnSeat.deck.length);
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawnSeat },
        };
        if (drawnQty > 0) {
          next = applySheoldredOnDraw(next, seatId, drawnQty);
        }
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          `Comprou ${drawnQty} carta(s) ao entrar em campo!`
        );
        break;
      }
      if (isVorinclexTransformCard(card)) {
        // Official Vorinclex ETB: search library for up to 2 Forest cards and put them into your hand
        const curSeat = next.seats[seatId];
        const deckCopy = [...curSeat.deck];
        const foundForests: string[] = [];
        for (let i = 0; i < 2; i += 1) {
          const fIdx = deckCopy.findIndex((cid) => {
            const base = extractCardId(cid);
            const cDef = CARDS_BY_ID.get(base);
            return (
              cDef?.type === 'LAND' &&
              (base === 'forest' || cDef.name.toLowerCase().includes('forest'))
            );
          });
          if (fIdx < 0) break;
          foundForests.push(deckCopy.splice(fIdx, 1)[0]);
        }
        if (foundForests.length > 0) {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...curSeat,
                deck: deckCopy,
                hand: [...curSeat.hand, ...foundForests],
              },
            },
          };
        }
        next = pushTrigger(
          next,
          'ETB',
          card.name,
          seat.name,
          `Buscou ${foundForests.length} card(s) de Floresta no grimório para a mão!`
        );
        break;
      }
      const oracleEtbs = parseOracleEtbEffects(card);
      if (oracleEtbs.length > 0) {
        next = executeOracleActions(next, seatId, card, oracleEtbs, {
          sourcePermId: perm.instanceId,
          labelPrefix: `[ETB ${card.name}]`,
        });
      }
      break;
    }
  }

  // Bind any ETB triggers fired during this call to the permanent that entered.
  if (next.triggerHistory && next.triggerHistory.length > 0) {
    next = {
      ...next,
      triggerHistory: next.triggerHistory.map((t) =>
        !priorTriggerIds.has(t.id) && t.kind === 'ETB' && !t.sourcePermId
          ? { ...t, sourcePermId: perm.instanceId }
          : t
      ),
    };
  }

  return next;
}

/**
 * Automatic Upkeep Triggers executed at the start of a seat's turn.
 */
function applyUpkeepTriggers(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  if (!seat || seat.eliminated) return next;

  const bfSnapshot = [...seat.battlefield];
  for (const perm of bfSnapshot) {
    if (next.winnerTeam) break;
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!card) continue;

    if (card.rulesId === 'WOTS_DREADHORDE_INVASION') {
      next = applyHpDelta(next, seatId, -1, card.name);
      if (!next.winnerTeam) {
        next = arenaAmass(next, seatId, 1, card.name);
      }
    } else if (
      card.rulesId === 'UPKEEP_DARK_CONFIDANT' ||
      (!perm.isToken && extractCardId(perm.cardId) === 'dark-confidant')
    ) {
      // Official Dark Confidant upkeep trigger: reveal top card, put in hand, lose life equal to MV
      const curSeat = next.seats[seatId];
      if (curSeat.deck.length > 0) {
        const topId = curSeat.deck[0];
        const topDef = CARDS_BY_ID.get(extractCardId(topId));
        const mv = Math.max(0, topDef?.cmc ?? 0);
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...curSeat,
              deck: curSeat.deck.slice(1),
              hand: [...curSeat.hand, topId],
            },
          },
        };
        if (mv > 0) {
          next = applyHpDelta(next, seatId, -mv, 'Confidente Sombrio');
        }
        next = pushTrigger(
          next,
          'UPKEEP',
          card.name,
          seat.name,
          `Revelou ${topDef?.name ?? topId} (MV ${mv}), colocou na mão e perdeu ${mv} de vida!`
        );
      }
    } else if (!perm.isToken && extractCardId(perm.cardId) === 'mana-crypt-relic') {
      // Official Mana Crypt upkeep trigger: flip a coin; if you lose, Mana Crypt deals 3 damage to you
      const wonFlip = Math.random() < 0.5;
      if (!wonFlip) {
        next = applyHpDelta(next, seatId, -3, 'Cripta de Mana');
        next = pushTrigger(
          next,
          'UPKEEP',
          card.name,
          seat.name,
          'Perdeu no cara ou coroa — sofreu 3 de dano!'
        );
      } else {
        next = pushTrigger(
          next,
          'UPKEEP',
          card.name,
          seat.name,
          'Venceu no cara ou coroa (0 dano).'
        );
      }
    } else if (
      !perm.isToken &&
      extractCardId(perm.cardId) === 'delver-of-secrets' &&
      !perm.isTransformed
    ) {
      // Official Delver of Secrets upkeep trigger: look at top card; if instant or sorcery, transform!
      const curSeat = next.seats[seatId];
      if (curSeat.deck.length > 0) {
        const topId = curSeat.deck[0];
        const topDef = CARDS_BY_ID.get(extractCardId(topId));
        if (topDef?.type === 'INSTANT' || topDef?.type === 'SORCERY') {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...curSeat,
                battlefield: curSeat.battlefield.map((p) =>
                  p.instanceId === perm.instanceId
                    ? { ...p, isTransformed: true }
                    : p
                ),
              },
            },
          };
          next = pushTrigger(
            next,
            'UPKEEP',
            card.name,
            seat.name,
            `Revelou ${topDef.name} e transformou-se em Aberração Insetídea (3/2 Voar)!`
          );
        } else {
          next = pushTrigger(
            next,
            'UPKEEP',
            card.name,
            seat.name,
            `Olhou o topo (${topDef?.name ?? topId} — não é instantânea/feitiço).`
          );
        }
      }
    } else if (next.rulesMode !== 'OFFICIAL_MTG' && card.rulesId === 'WOTS_BOLAS_DRAGON_GOD') {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 1 });
      const enemies = getEnemySeatIds(next, seatId);
      for (const eid of enemies) {
        const enemyName = next.seats[eid].name;
        next = emitEvent(
          applyHpDelta(next, eid, -1, 'Bolas (upkeep)'),
          {
            type: 'LIFE_CHANGE',
            seatId,
            targetSeatId: eid,
            cardId: card.id,
            label: `${card.name}: drenou 1 de ${enemyName}`,
            popupText: '-1 HP',
            value: -1,
          }
        );
      }
      next = checkArenaWinner(next);
      next = pushTrigger(
        next,
        'UPKEEP',
        card.name,
        seat.name,
        '+1 Lealdade e drenou 1 HP de cada oponente!'
      );
    } else if (next.rulesMode !== 'OFFICIAL_MTG' && card.rulesId === 'WOTS_JACE_MYSTERIES') {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 1 });
      next = pushTrigger(next, 'UPKEEP', card.name, seat.name, '+1 marcador de Lealdade!');
    } else if (next.rulesMode !== 'OFFICIAL_MTG' && card.id === 'steel-overseer-bot') {
      let boosted = 0;
      for (const ally of next.seats[seatId].battlefield) {
        const ac = CARDS_BY_ID.get(extractCardId(ally.cardId));
        if (
          ac?.type === 'CREATURE' &&
          ac.keywords.some((k) => k.toLowerCase() === 'artifact')
        ) {
          next = addCounterToPermanent(next, seatId, ally.instanceId, { plusOne: 1 });
          boosted += 1;
        }
      }
      if (boosted > 0) {
        next = pushTrigger(
          next,
          'UPKEEP',
          card.name,
          seat.name,
          `+1/+1 em ${boosted} criatura(s) artefato!`
        );
      }
    }
  }

  return next;
}

function buildSeat(params: {
  seatId: SeatId;
  teamId: TeamId;
  isHuman: boolean;
  name: string;
  title: string;
  portraitUrl: string;
  deckId: string;
  aiProfile: AiProfile;
  avatarTint: string;
  rawCardIds: string[];
  life: number;
  mugic: number;
  maxMugic: number;
  avatarGearId?: string;
  creatureGearId?: string;
  preventDamageUntilTurn?: number;
  preferredCommanderId?: string;
  enableCommanderZone?: boolean;
  mtgFormat?: MtgFormatId;
  bonusLands: number;
  startsWithSolRing: boolean;
  extraOpeningCards: number;
  extraDrawPerTurn: number;
  creatureAuraBonus: number;
  rng: () => number;
  seqStart: number;
}): { seat: ArenaSeatState; nextSeq: number } {
  let seq = params.seqStart;
  const normalizedNpc = !params.isHuman
    ? buildLegalNpcDeckForFormat(
        params.rawCardIds,
        params.mtgFormat ?? 'CASUAL',
        params.preferredCommanderId
      )
    : {
        deckCardIds: params.rawCardIds,
        commanderCardId: params.preferredCommanderId,
      };
  const shuffled = shuffle(
    buildDeckIds(normalizedNpc.deckCardIds, params.seatId.toLowerCase()),
    params.rng
  );
  const battlefield: ArenaPermanent[] = [];
  const deck = [...shuffled];

  for (let b = 0; b < params.bonusLands; b += 1) {
    const lIdx = deck.findIndex(
      (id) => CARDS_BY_ID.get(extractCardId(id))?.type === 'LAND'
    );
    if (lIdx < 0) break;
    const picked = deck.splice(lIdx, 1)[0];
    battlefield.push({
      instanceId: `ap_${params.seatId.toLowerCase()}_${seq++}`,
      cardId: extractCardId(picked),
      controller: params.seatId,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    });
  }

  if (params.startsWithSolRing) {
    battlefield.push({
      instanceId: `ap_${params.seatId.toLowerCase()}_${seq++}`,
      cardId: 'sol-ring',
      controller: params.seatId,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    });
  }

  const pickCommander = (): string | null => {
    const prefCmd = normalizedNpc.commanderCardId ?? params.preferredCommanderId;
    if (prefCmd && CARDS_BY_ID.has(prefCmd)) {
      return prefCmd;
    }
    const creatures = normalizedNpc.deckCardIds
      .map((id) => CARDS_BY_ID.get(extractCardId(id)))
      .filter((c): c is CardDef => Boolean(c && c.type === 'CREATURE'))
      .sort((a, b) => b.cmc - a.cmc || (b.power ?? 0) - (a.power ?? 0));
    return creatures[0]?.id ?? 'shivan-dragon';
  };
  const commanderCardId =
    params.enableCommanderZone === false ? null : pickCommander();

  let seat: ArenaSeatState = {
    seatId: params.seatId,
    teamId: params.teamId,
    isHuman: params.isHuman,
    name: params.name,
    title: params.title,
    portraitUrl: params.portraitUrl,
    deckId: params.deckId,
    aiProfile: params.aiProfile,
    avatarTint: params.avatarTint,
    life: params.life,
    maxLife: params.life,
    eliminated: false,
    mugicCharges: params.mugic,
    maxMugicCharges: params.maxMugic,
    manaPool: createEmptyManaPool(),
    landsPlayedThisTurn: 0,
    deck,
    hand: [],
    battlefield,
    graveyard: [],
    exile: [],
    commanderCardId,
    commanderInZone: Boolean(commanderCardId),
    commanderTax: 0,
    commanderDamageTaken: {},
    poisonCounters: 0,
    avatarGearId: params.avatarGearId,
    creatureGearId: params.creatureGearId,
    extraDrawPerTurn: params.extraDrawPerTurn,
    creatureAuraBonus: params.creatureAuraBonus,
  };

  seat = drawFromSeat(seat, 7 + params.extraOpeningCards);
  return { seat, nextSeq: seq };
}

/**
 * Creates a full MTG Arena / EDHPlay 1v1, 2v2, or 1v1v1v1 (FFA4) duel scaled by 1★–6★ difficulty.
 */
export function createArenaDuel({
  format,
  difficulty,
  startingLifeMode = 'COMMANDER_40',
  playerCommanderId,
  playerDeckCardIds,
  primaryOpponent,
  activeLocation,
  playerGearId,
  mode = 'FREE',
  rulesMode = 'SCANFORGE_HYBRID',
  mtgFormat,
  twoHeadedGiant = false,
  enableTowerModifiers = false,
  storyChapterId,
  requireCoinFlip = false,
  customAlly,
  customOpponents,
  rng = defaultRandom,
}: CreateArenaDuelOptions): ArenaDuelState {
  const isOfficial = rulesMode === 'OFFICIAL_MTG';
  const diff = DIFFICULTY_CONFIGS[difficulty];
  const playerGear = !isOfficial && playerGearId ? GEARS_BY_ID.get(playerGearId) : undefined;
  const effectiveLocation = isOfficial ? null : activeLocation;
  const isCommander40 = startingLifeMode === 'COMMANDER_40';
  const basePlayerLife = isOfficial
    ? twoHeadedGiant
      ? 30
      : isCommander40
        ? 40
        : 20
    : isCommander40
      ? 40
      : format === '1V1'
        ? 20
        : 25;
  const aiLife = isOfficial
    ? basePlayerLife
    : isCommander40
      ? 40 + (diff.stars >= 5 ? (diff.stars - 4) * 6 : 0)
      : diff.aiStartingLife + (format === '1V1' ? 0 : 4);
  const effBonusLands = isOfficial ? 0 : diff.aiBonusLands;
  const effSolRing = isOfficial ? false : diff.aiStartsWithSolRing;
  const effExtraOpen = isOfficial ? 0 : diff.aiExtraOpeningCards;
  const effExtraDraw = isOfficial ? 0 : diff.aiExtraDrawPerTurn;
  const effAura = isOfficial ? 0 : diff.aiCreatureAura;
  const effAiMugic = isOfficial ? 0 : diff.aiStartingMugic;
  const effAiGear = !isOfficial && difficulty >= 5 ? 'gear-perim-blade' : undefined;

  const playerExtraMugic = playerGear?.rulesId === 'GEAR_START_EXTRA_MUGIC';
  const enableCommanderZone =
    startingLifeMode === 'COMMANDER_40' || mode === 'STORY';
  let seq = 1;

  const pBuilt = buildSeat({
    seatId: 'PLAYER',
    teamId: 'A',
    isHuman: true,
    name: 'Você (Planeswalker)',
    title: mode === 'STORY' ? 'Sentinela de Ravnica' : 'Portador do Scanner',
    portraitUrl: getCharacterPortraitUrl('PLAYER'),
    deckId: 'player',
    aiProfile: 'AGGRO',
    avatarTint: '#5ec2e6',
    rawCardIds: playerDeckCardIds,
    life: basePlayerLife,
    mugic: isOfficial ? 0 : playerExtraMugic ? 3 : 2,
    maxMugic: isOfficial ? 0 : playerExtraMugic ? 5 : 4,
    avatarGearId: playerGear?.slot === 'AVATAR' ? playerGear.id : undefined,
    creatureGearId: playerGear?.slot === 'CREATURE' ? playerGear.id : undefined,
    preferredCommanderId: playerCommanderId,
    enableCommanderZone,
    bonusLands: 0,
    startsWithSolRing: false,
    extraOpeningCards: 0,
    extraDrawPerTurn: 0,
    creatureAuraBonus: 0,
    rng,
    seqStart: seq,
  });
  seq = pBuilt.nextSeq;

  const opp1Custom = customOpponents?.[0];
  const ai1DeckId =
    opp1Custom ? opp1Custom.id : difficulty === 6 ? 'arch-200' : primaryOpponent.deckId;
  const ai1RawCards = opp1Custom
    ? opp1Custom.deckCardIds
    : expandArchetype(ai1DeckId);
  const ai1Name = opp1Custom
    ? opp1Custom.name
    : difficulty === 6
      ? `Ω ${primaryOpponent.name} [ECLIPSE]`
      : primaryOpponent.name;

  const ai1Built = buildSeat({
    seatId: 'AI_1',
    teamId: 'B',
    isHuman: false,
    name: ai1Name,
    title: opp1Custom
      ? opp1Custom.title
      : difficulty === 6
        ? 'Entidade Ômega 6★'
        : primaryOpponent.title,
    portraitUrl: opp1Custom
      ? getCharacterPortraitUrl(opp1Custom.id, opp1Custom.scryfallPortraitName)
      : getCharacterPortraitUrl(primaryOpponent.id || primaryOpponent.name),
    deckId: ai1DeckId,
    aiProfile: opp1Custom?.aiProfile ?? primaryOpponent.aiProfile,
    avatarTint: opp1Custom?.avatarTint ?? (difficulty === 6 ? '#f43f5e' : '#fb7185'),
    rawCardIds: ai1RawCards,
    life: aiLife,
    mugic: effAiMugic,
    maxMugic: isOfficial ? 0 : Math.max(4, effAiMugic),
    creatureGearId: effAiGear,
    preferredCommanderId: opp1Custom?.commanderCardId,
    enableCommanderZone,
    mtgFormat,
    bonusLands: effBonusLands,
    startsWithSolRing: effSolRing,
    extraOpeningCards: effExtraOpen,
    extraDrawPerTurn: effExtraDraw,
    creatureAuraBonus: effAura,
    rng,
    seqStart: seq,
  });
  seq = ai1Built.nextSeq;

  const seats = {
    PLAYER: pBuilt.seat,
    AI_1: ai1Built.seat,
  } as Record<SeatId, ArenaSeatState>;

  let seatOrder: SeatId[] = ['PLAYER', 'AI_1'];

  const poolNpcs = ALL_REGION_NPCS.filter((n) => n.id !== primaryOpponent.id);
  const pickExtra = (idx: number) =>
    poolNpcs[idx % poolNpcs.length] ?? ALL_REGION_NPCS[0];

  if (format === '2V2') {
    const allyNpc = pickExtra(2);
    const enemy2Npc = pickExtra(5);
    const opp2Custom = customOpponents?.[1];

    const allyBuilt = buildSeat({
      seatId: 'ALLY',
      teamId: 'A',
      isHuman: false,
      name: customAlly ? customAlly.name : `${allyNpc.name} (Aliado)`,
      title: customAlly ? customAlly.title : allyNpc.title,
      portraitUrl: customAlly
        ? getCharacterPortraitUrl(customAlly.id, customAlly.scryfallPortraitName)
        : getCharacterPortraitUrl(allyNpc.id || allyNpc.name),
      deckId: customAlly ? customAlly.id : allyNpc.archetypeId,
      aiProfile: customAlly?.aiProfile ?? allyNpc.aiProfile,
      avatarTint: customAlly?.avatarTint ?? '#34d399',
      rawCardIds: customAlly
        ? customAlly.deckCardIds
        : expandArchetype(allyNpc.archetypeId),
      life: basePlayerLife,
      mugic: isOfficial ? 0 : 2,
      maxMugic: isOfficial ? 0 : 4,
      preferredCommanderId: customAlly?.commanderCardId,
      enableCommanderZone,
      mtgFormat,
      bonusLands: isOfficial ? 0 : difficulty >= 4 ? 1 : 0,
      startsWithSolRing: false,
      extraOpeningCards: 0,
      extraDrawPerTurn: 0,
      creatureAuraBonus: 0,
      rng,
      seqStart: seq,
    });
    seq = allyBuilt.nextSeq;

    const ai2DeckId = opp2Custom
      ? opp2Custom.id
      : difficulty === 6
        ? TOP200_ARCHETYPES[159].id
        : enemy2Npc.archetypeId;
    const ai2Built = buildSeat({
      seatId: 'AI_2',
      teamId: 'B',
      isHuman: false,
      name: opp2Custom
        ? opp2Custom.name
        : difficulty === 6
          ? `Ω ${enemy2Npc.name}`
          : enemy2Npc.name,
      title: opp2Custom ? opp2Custom.title : enemy2Npc.title,
      portraitUrl: opp2Custom
        ? getCharacterPortraitUrl(opp2Custom.id, opp2Custom.scryfallPortraitName)
        : getCharacterPortraitUrl(enemy2Npc.id || enemy2Npc.name),
      deckId: ai2DeckId,
      aiProfile: opp2Custom?.aiProfile ?? enemy2Npc.aiProfile,
      avatarTint: opp2Custom?.avatarTint ?? '#f97316',
      rawCardIds: opp2Custom
        ? opp2Custom.deckCardIds
        : expandArchetype(ai2DeckId),
      life: aiLife,
      mugic: effAiMugic,
      maxMugic: isOfficial ? 0 : Math.max(4, effAiMugic),
      preferredCommanderId: opp2Custom?.commanderCardId,
      enableCommanderZone,
      mtgFormat,
      bonusLands: effBonusLands,
      startsWithSolRing: effSolRing,
      extraOpeningCards: effExtraOpen,
      extraDrawPerTurn: effExtraDraw,
      creatureAuraBonus: effAura,
      rng,
      seqStart: seq,
    });
    seq = ai2Built.nextSeq;

    seats.ALLY = allyBuilt.seat;
    seats.AI_2 = ai2Built.seat;
    seatOrder = ['PLAYER', 'AI_1', 'ALLY', 'AI_2'];
  } else if (format === 'FFA4') {
    const e2 = pickExtra(3);
    const e3 = pickExtra(7);
    const opp2Custom = customOpponents?.[1];
    const opp3Custom = customOpponents?.[2];

    const ai2Built = buildSeat({
      seatId: 'AI_2',
      teamId: 'C',
      isHuman: false,
      name: opp2Custom
        ? opp2Custom.name
        : difficulty === 6
          ? `Ω ${e2.name}`
          : e2.name,
      title: opp2Custom ? opp2Custom.title : e2.title,
      portraitUrl: opp2Custom
        ? getCharacterPortraitUrl(opp2Custom.id, opp2Custom.scryfallPortraitName)
        : getCharacterPortraitUrl(e2.id || e2.name),
      deckId: opp2Custom ? opp2Custom.id : e2.archetypeId,
      aiProfile: opp2Custom?.aiProfile ?? e2.aiProfile,
      avatarTint: opp2Custom?.avatarTint ?? '#a855f7',
      rawCardIds: opp2Custom
        ? opp2Custom.deckCardIds
        : expandArchetype(e2.archetypeId),
      life: aiLife,
      mugic: effAiMugic,
      maxMugic: isOfficial ? 0 : Math.max(4, effAiMugic),
      preferredCommanderId: opp2Custom?.commanderCardId,
      enableCommanderZone,
      mtgFormat,
      bonusLands: effBonusLands,
      startsWithSolRing: effSolRing,
      extraOpeningCards: effExtraOpen,
      extraDrawPerTurn: effExtraDraw,
      creatureAuraBonus: effAura,
      rng,
      seqStart: seq,
    });
    seq = ai2Built.nextSeq;

    const ai3Built = buildSeat({
      seatId: 'AI_3',
      teamId: 'D',
      isHuman: false,
      name: opp3Custom
        ? opp3Custom.name
        : difficulty === 6
          ? `Ω ${e3.name}`
          : e3.name,
      title: opp3Custom ? opp3Custom.title : e3.title,
      portraitUrl: opp3Custom
        ? getCharacterPortraitUrl(opp3Custom.id, opp3Custom.scryfallPortraitName)
        : getCharacterPortraitUrl(e3.id || e3.name),
      deckId: opp3Custom ? opp3Custom.id : e3.archetypeId,
      aiProfile: opp3Custom?.aiProfile ?? e3.aiProfile,
      avatarTint: opp3Custom?.avatarTint ?? '#facc15',
      rawCardIds: opp3Custom
        ? opp3Custom.deckCardIds
        : expandArchetype(e3.archetypeId),
      life: aiLife,
      mugic: effAiMugic,
      maxMugic: isOfficial ? 0 : Math.max(4, effAiMugic),
      preferredCommanderId: opp3Custom?.commanderCardId,
      enableCommanderZone,
      mtgFormat,
      bonusLands: effBonusLands,
      startsWithSolRing: effSolRing,
      extraOpeningCards: effExtraOpen,
      extraDrawPerTurn: effExtraDraw,
      creatureAuraBonus: effAura,
      rng,
      seqStart: seq,
    });
    seq = ai3Built.nextSeq;

    seats.AI_2 = ai2Built.seat;
    seats.AI_3 = ai3Built.seat;
    seatOrder = ['PLAYER', 'AI_1', 'AI_2', 'AI_3'];
  }

  const startingHpBySeat: Partial<Record<SeatId, number>> = {};
  for (const sid of seatOrder) {
    startingHpBySeat[sid] = seats[sid].life;
  }

  const formatLabel =
    format === '1V1'
      ? '1v1 Duelo Clássico'
      : format === '2V2'
        ? twoHeadedGiant
          ? '2HG Two-Headed Giant (810)'
          : '2v2 Batalha em Duplas'
        : '1v1v1v1 Caos de 4 Jogadores';

  const hpStartSummary = twoHeadedGiant
    ? `Time A=${basePlayerLife} | Time B=${basePlayerLife}`
    : seatOrder.map((sid) => `${seats[sid].name}=${seats[sid].life}`).join(' | ');

  const log: string[] = [
    `⚔️ [${formatLabel} · ${diff.label} · ${rulesMode}] Todos os ${seatOrder.length} grimórios embaralhados aleatoriamente!`,
    `❤️ [HP_START] ${hpStartSummary}`,
    effectiveLocation
      ? `🗺️ Local Ativo: ${effectiveLocation.name} — ${effectiveLocation.description}`
      : '🗺️ Regras Oficiais MTG 2026 (sem Locais/Mugic).',
  ];

  if (!isOfficial && difficulty === 6) {
    log.push(
      '🌑 ALERTA NÍVEL SECRETO 6★: Oponentes iniciam com 36+ HP, Sol Ring, +2 terrenos, Aura +1/+1 Ômega e compra dupla!'
    );
  }

  const freeMulliganAvailable = isCommander40 || format !== '1V1';
  const towerModifiers = enableTowerModifiers
    ? rollInitialTowerModifiers('PLAYER', 'AI_1')
    : undefined;

  if (towerModifiers) {
    const s1 = towerModifiers.slot1;
    const s2 = towerModifiers.slot2;
    log.push(
      `🎲 [Torre · Slot 1] ${seats.PLAYER.name}: ${s1.modifierId} ${s1.name} ${formatStars(s1.rank)} [${s1.kind === 'PULSE' ? 'Pulso' : 'Fixo'}] — ${s1.effectText}`,
      `🎲 [Torre · Slot 2] ${seats.AI_1.name}: ${s2.modifierId} ${s2.name} ${formatStars(s2.rank)} [${s2.kind === 'PULSE' ? 'Pulso' : 'Fixo'}] — ${s2.effectText}`,
      `⚡ [Torre · Slot 3] Anomalia selada: dispara no Turno 5 ou quando alguém cair para ≤ 50% de vida!`
    );
  }

  return {
    format,
    difficulty,
    mode,
    rulesMode,
    mtgFormat,
    twoHeadedGiant,
    towerModifiers,
    startingHpBySeat,
    hpHistory: [],
    storyChapterId,
    turn: 1,
    seatOrder,
    startingSeatId: 'PLAYER',
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    activeLocation: effectiveLocation,
    seats,
    combat: { defenderSeatId: null, attackers: [], blockers: [] },
    stack: [],
    turnFlags: { firstInstantCast: false, creaturesDiedThisTurn: false },
    coinFlip: {
      status: requireCoinFlip ? 'PENDING' : 'DONE',
      firstSeatId: requireCoinFlip ? undefined : 'PLAYER',
    },
    mulligan: {
      status: requireCoinFlip ? 'WAIT_COIN' : 'DONE',
      freeMulliganAvailable,
      playerMulligans: 0,
      cardsToBottom: 0,
      npcDecisions: [],
    },
    recentTriggers: [],
    triggerHistory: [],
    eliminationHistory: [],
    eventQueue: [],
    nextEventSeq: 0,
    highlights: {
      damageDealtByPlayer: 0,
      damageTakenByPlayer: 0,
      triggersFired: 0,
      eliminations: 0,
      spellsCastByPlayer: 0,
      commandersCast: 0,
      shieldsAbsorbed: 0,
      lastRoundSummary: null,
    },
    primaryOpponent,
    nextInstanceSeq: seq,
    log,
    winnerTeam: null,
    bountyClaimed: false,
  };
}

/**
 * Convenience builder for launching an official Story Campaign battle (e.g., War of the Spark).
 */
export function createStoryArenaDuel(params: {
  chapter: StoryChapterDef;
  playerDeckCardIds: string[];
  playerCommanderId?: string;
  playerGearId?: string;
  startingLifeMode?: 'STANDARD' | 'COMMANDER_40';
  requireCoinFlip?: boolean;
  rng?: () => number;
}): ArenaDuelState {
  const leadOpp = params.chapter.opponents[0];
  const primaryOpponent: NpcDef = {
    id: leadOpp.id,
    name: leadOpp.name,
    title: leadOpp.title,
    deckId: leadOpp.id,
    aiProfile: leadOpp.aiProfile,
    rewardGold: params.chapter.rewardGold,
  };
  const location = LOCATIONS_BY_ID.get(params.chapter.locationId) ?? null;

  return createArenaDuel({
    format: params.chapter.format,
    difficulty: params.chapter.difficulty,
    startingLifeMode: params.startingLifeMode ?? 'COMMANDER_40',
    playerCommanderId: params.playerCommanderId,
    playerDeckCardIds: params.playerDeckCardIds,
    primaryOpponent,
    activeLocation: location,
    playerGearId: params.playerGearId,
    mode: 'STORY',
    storyChapterId: params.chapter.id,
    requireCoinFlip: params.requireCoinFlip ?? true,
    customAlly: params.chapter.ally,
    customOpponents: params.chapter.opponents,
    rng: params.rng,
  });
}

/**
 * Official MTG London Mulligan rule (103.5 & 103.5c):
 * - Commander / Multiplayer (2v2 / 4P): 1st mulligan is FREE (0 cards bottomed); 2nd puts 1, 3rd puts 2...
 * - 1v1 Standard (20 HP): 1st mulligan puts 1 card on bottom, 2nd puts 2, etc.
 */
export function getCardsToBottomForMulligan(
  mulligansTaken: number,
  freeMulliganAvailable: boolean
): number {
  if (mulligansTaken <= 0) return 0;
  return freeMulliganAvailable
    ? Math.max(0, mulligansTaken - 1)
    : mulligansTaken;
}

/**
 * Step 1 of Coin Flip (Cara ou Coroa — MTG Rule 103.2):
 * Decides starting player BEFORE London Mulligan so everyone knows Play vs Draw.
 */
export function arenaFlipCoin(
  state: ArenaDuelState,
  playerCall: CoinFace,
  rng: () => number = defaultRandom
): ArenaDuelState {
  const result: CoinFace = rng() < 0.5 ? 'CARA' : 'COROA';
  const winner: 'PLAYER' | 'AI' = result === playerCall ? 'PLAYER' : 'AI';

  if (winner === 'PLAYER') {
    return {
      ...state,
      coinFlip: {
        status: 'CHOOSE_ORDER',
        playerCall,
        result,
        winner: 'PLAYER',
      },
      log: [
        ...state.log,
        `🪙 Cara ou Coroa: caiu ${result}! Você venceu o sorteio — escolha jogar 1º ou 2º.`,
      ],
    };
  }

  // AI won the flip and chooses to play first (On the Play)
  const aiFirstState: ArenaDuelState = {
    ...state,
    startingSeatId: 'AI_1',
    activeSeatId: 'AI_1',
    coinFlip: {
      status: 'DONE',
      playerCall,
      result,
      winner: 'AI',
      firstSeatId: 'AI_1',
    },
    mulligan:
      state.mulligan.status === 'WAIT_COIN'
        ? { ...state.mulligan, status: 'PLAYER_DECIDE' }
        : state.mulligan,
    log: [
      ...state.log,
      `🪙 Cara ou Coroa: caiu ${result}! ${state.seats.AI_1.name} venceu e escolheu começar jogando.`,
    ],
  };

  // If mulligan phase is active, wait for Player & NPCs to finish London Mulligan before Turn 1 starts!
  if (aiFirstState.mulligan.status !== 'DONE') {
    return aiFirstState;
  }
  return arenaAdvanceUntilPlayerTurn(aiFirstState);
}

/**
 * Step 2 of Coin Flip: Player chooses On the Play (go first) or On the Draw (go second).
 * Transitions into the official London Mulligan phase when `mulligan.status === 'WAIT_COIN'`.
 */
export function arenaChooseStartingOrder(
  state: ArenaDuelState,
  playerGoesFirst: boolean
): ArenaDuelState {
  const nextMulligan: MulliganState =
    state.mulligan.status === 'WAIT_COIN'
      ? { ...state.mulligan, status: 'PLAYER_DECIDE' }
      : state.mulligan;

  if (playerGoesFirst) {
    return {
      ...state,
      startingSeatId: 'PLAYER',
      activeSeatId: 'PLAYER',
      coinFlip: {
        ...state.coinFlip,
        status: 'DONE',
        firstSeatId: 'PLAYER',
      },
      mulligan: nextMulligan,
      log: [
        ...state.log,
        `🪙 Você escolheu Jogar Primeiro (On the Play)${
          state.format === '1V1' ? ' — pula a compra do Turno 1.' : '.'
        }`,
      ],
    };
  }

  const aiFirstState: ArenaDuelState = {
    ...state,
    startingSeatId: 'AI_1',
    activeSeatId: 'AI_1',
    coinFlip: {
      ...state.coinFlip,
      status: 'DONE',
      firstSeatId: 'AI_1',
    },
    mulligan: nextMulligan,
    log: [
      ...state.log,
      `🪙 Você escolheu Comprar Primeiro (On the Draw). ${state.seats.AI_1.name} abrirá o Turno 1 após os Mulligans.`,
    ],
  };
  if (aiFirstState.mulligan.status !== 'DONE') {
    return aiFirstState;
  }
  return arenaAdvanceUntilPlayerTurn(aiFirstState);
}

/**
 * Player takes a London Mulligan:
 * Shuffles entire hand back into library, draws 7 fresh random cards, and updates cardsToBottom.
 */
export function arenaPlayerTakeLondonMulligan(
  state: ArenaDuelState,
  rng: () => number = defaultRandom
): ArenaDuelState {
  if (state.mulligan.status !== 'PLAYER_DECIDE') return state;
  if (state.mulligan.playerMulligans >= 6) return state;

  const p = state.seats.PLAYER;
  const nextMulligans = state.mulligan.playerMulligans + 1;
  const cardsToBottom = getCardsToBottomForMulligan(
    nextMulligans,
    state.mulligan.freeMulliganAvailable
  );

  const reshuffled = shuffle([...p.deck, ...p.hand], rng);
  const refreshed = drawFromSeat({ ...p, deck: reshuffled, hand: [] }, 7);

  const isFree = state.mulligan.freeMulliganAvailable && nextMulligans === 1;
  return {
    ...state,
    seats: { ...state.seats, PLAYER: refreshed },
    mulligan: {
      ...state.mulligan,
      playerMulligans: nextMulligans,
      cardsToBottom,
    },
    log: [
      ...state.log,
      isFree
        ? '🔄 Você fez 1º Mulligan GRATUITO (regra Commander/Multiplayer): embaralhou e comprou 7 cartas!'
        : `🔄 Você fez London Mulligan (${nextMulligans}×): embaralhou, comprou 7 (enviará ${cardsToBottom} ao fundo ao manter).`,
    ],
  };
}

/**
 * Evaluates and resolves official London Mulligans for EVERY NPC / Ally in the match!
 * NPCs mulligan if mana-screwed (<= 1 land) or mana-flooded (>= 6 lands), up to 2 times,
 * shuffling randomly and placing excess lands or highest-CMC cards on the bottom of their deck.
 */
export function arenaResolveNpcMulligans(
  state: ArenaDuelState,
  rng: () => number = defaultRandom
): ArenaDuelState {
  const updatedSeats = { ...state.seats };
  const logs = [...state.log];
  const decisions: NpcMulliganDecision[] = [];
  const freeAvail = state.mulligan.freeMulliganAvailable;

  for (const sid of state.seatOrder) {
    const seat = updatedSeats[sid];
    if (!seat || seat.isHuman) continue;

    let current = seat;
    let mulligansTaken = 0;

    const countLands = (hand: string[]) =>
      hand.filter((id) => CARDS_BY_ID.get(extractCardId(id))?.type === 'LAND')
        .length;

    while (mulligansTaken < 2) {
      const lands = countLands(current.hand);
      const isBadHand = lands <= 1 || lands >= 6;
      if (!isBadHand) break;

      mulligansTaken += 1;
      const openingSize = current.hand.length;
      const reshuffled = shuffle([...current.deck, ...current.hand], rng);
      current = drawFromSeat({ ...current, deck: reshuffled, hand: [] }, openingSize);
    }

    const toBottom = getCardsToBottomForMulligan(mulligansTaken, freeAvail);
    if (toBottom > 0 && current.hand.length > toBottom) {
      const landsNow = countLands(current.hand);
      // Choose worst cards to put on bottom: excess lands if flooded, else highest-CMC non-lands
      const scored = current.hand.map((hid) => {
        const c = CARDS_BY_ID.get(extractCardId(hid));
        let dropPriority = 0;
        if (c?.type === 'LAND') {
          dropPriority = landsNow >= 5 ? 100 : -20;
        } else {
          dropPriority = (c?.cmc ?? 3) * 10;
        }
        return { hid, dropPriority };
      });
      scored.sort((a, b) => b.dropPriority - a.dropPriority);
      const bottomIds = new Set(scored.slice(0, toBottom).map((x) => x.hid));
      const keptHand = current.hand.filter((hid) => !bottomIds.has(hid));
      const bottomList = current.hand.filter((hid) => bottomIds.has(hid));
      current = {
        ...current,
        hand: keptHand,
        deck: [...current.deck, ...bottomList],
      };
    }

    updatedSeats[sid] = current;
    const usedFree = freeAvail && mulligansTaken === 1;
    decisions.push({
      seatId: sid,
      seatName: current.name,
      mulligansTaken,
      keptHandSize: current.hand.length,
      usedFreeMulligan: usedFree,
    });

    if (mulligansTaken === 0) {
      logs.push(`✋ ${current.name} manteve a mão inicial (${current.hand.length} cartas).`);
    } else if (usedFree) {
      logs.push(
        `🔄 ${current.name} fez 1º Mulligan gratuito e manteve ${current.hand.length} cartas.`
      );
    } else {
      logs.push(
        `🔄 ${current.name} fez Mulligan (${mulligansTaken}×) e manteve ${current.hand.length} cartas (${toBottom} no fundo).`
      );
    }
  }

  return {
    ...state,
    seats: updatedSeats,
    mulligan: {
      ...state.mulligan,
      npcDecisions: decisions,
    },
    log: logs,
  };
}

/**
 * Player keeps their opening hand (and sends `bottomCardInstanceIds` to the bottom of their library
 * when required by the London Mulligan rule), then resolves all NPC mulligans and begins Turn 1!
 */
export function arenaPlayerKeepHand(
  state: ArenaDuelState,
  bottomCardInstanceIds?: string[],
  rng: () => number = defaultRandom
): ArenaDuelState {
  if (
    state.mulligan.status !== 'PLAYER_DECIDE' &&
    state.mulligan.status !== 'PLAYER_BOTTOM'
  ) {
    return state;
  }

  const needBottom = state.mulligan.cardsToBottom;
  const p = state.seats.PLAYER;

  // If player needs to choose cards to bottom and hasn't picked them yet -> enter PLAYER_BOTTOM step
  if (needBottom > 0) {
    const validIds = (bottomCardInstanceIds ?? []).filter((id) =>
      p.hand.includes(id)
    );
    const uniqueValid = Array.from(new Set(validIds));
    if (uniqueValid.length !== needBottom) {
      return {
        ...state,
        mulligan: {
          ...state.mulligan,
          status: 'PLAYER_BOTTOM',
        },
      };
    }

    const bottomSet = new Set(uniqueValid);
    const keptHand = p.hand.filter((id) => !bottomSet.has(id));
    state = {
      ...state,
      seats: {
        ...state.seats,
        PLAYER: {
          ...p,
          hand: keptHand,
          deck: [...p.deck, ...uniqueValid],
        },
      },
      log: [
        ...state.log,
        `✋ Você manteve ${keptHand.length} cartas e enviou ${uniqueValid.length} ao fundo do grimório.`,
      ],
    };
  } else {
    state = {
      ...state,
      log: [
        ...state.log,
        `✋ Você manteve a mão inicial (${p.hand.length} cartas).`,
      ],
    };
  }

  // Now all NPCs / Allies evaluate and resolve their London Mulligans!
  let finalized = arenaResolveNpcMulligans(state, rng);

  // Official MTG Rule 103.8c: In Multiplayer (2v2 / 4P), the starting player draws on Turn 1!
  // In 1v1 (Rule 103.8a), the starting player skips Turn 1 draw.
  const starter = finalized.startingSeatId;
  if (finalized.format !== '1V1') {
    finalized = {
      ...finalized,
      seats: {
        ...finalized.seats,
        [starter]: drawFromSeat(finalized.seats[starter], 1),
      },
      log: [
        ...finalized.log,
        `🃏 [Regra Multiplayer] ${finalized.seats[starter].name} comprou 1 carta no Turno 1.`,
      ],
    };
  }

  return {
    ...finalized,
    activeSeatId: starter,
    mulligan: {
      ...finalized.mulligan,
      status: 'DONE',
    },
  };
}

export function arenaPlayLand(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  const seat = state.seats[seatId];
  const p01Rank = getSeatModifierRank(state.towerModifiers, seatId, 'P01', state.turn);
  const n02Rank = getSeatModifierRank(state.towerModifiers, seatId, 'N02', state.turn);
  if (n02Rank === 3) return state; // N02 3★: cannot play lands this turn
  const maxLandsPerTurn = n02Rank === 1 ? 1 : 1 + p01Rank;
  if (seat.landsPlayedThisTurn >= maxLandsPerTurn) return state;

  const idx = seat.hand.indexOf(cardInstanceId);
  if (idx < 0) return state;
  const card = CARDS_BY_ID.get(extractCardId(cardInstanceId));
  if (!card || card.type !== 'LAND') return state;

  // Official Shockland rule (e.g., Overgrown Tomb, Stomping Ground, Blood Crypt):
  // Must pay 2 life to enter untapped, otherwise enters tapped!
  const isShockland =
    card.rulesId.startsWith('SHOCK_LAND_') && state.rulesMode === 'OFFICIAL_MTG';
  const payShock = isShockland && seat.life > 2;

  // Official Fastland rule (e.g., Blooming Marsh): enters tapped if you control 3+ other lands
  const existingLands = seat.battlefield.filter(
    (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
  ).length;
  const isFastland =
    card.rulesId.startsWith('FAST_LAND_') || card.id === 'blooming-marsh';
  const p01ExtraTapped = p01Rank >= 2 && seat.landsPlayedThisTurn >= 1;
  const entersTapped =
    (isFastland && existingLands >= 3) ||
    (isShockland && !payShock) ||
    n02Rank === 2 ||
    p01ExtraTapped;

  const perm: ArenaPermanent = {
    instanceId: `ap_${seatId.toLowerCase()}_${state.nextInstanceSeq}`,
    cardId: card.id,
    controller: seatId,
    tapped: entersTapped,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
  };

  let nextState: ArenaDuelState = {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        hand: seat.hand.filter((_, i) => i !== idx),
        landsPlayedThisTurn: seat.landsPlayedThisTurn + 1,
        battlefield: [...seat.battlefield, perm],
      },
    },
    log: [
      ...state.log,
      payShock
        ? `🌿 ${seat.name} baixou ${card.name} desvirada (pagou 2 HP).`
        : entersTapped
          ? `🌿 ${seat.name} baixou ${card.name} (entrou virada).`
          : `🌿 ${seat.name} baixou ${card.name}.`,
    ],
  };

  if (payShock) {
    nextState = applyHpDelta(nextState, seatId, -2, `Shockland: ${card.name}`);
  }
  return nextState;
}

const WUBRG_ORDER: ManaColor[] = ['W', 'U', 'B', 'R', 'G'];

/**
 * Returns the exact list of mana colors a card can legally produce when tapped for mana.
 * Handles basic lands, dual/shock/fast/surveil/verge lands, dynamic Scryfall lands
 * (even if cached earlier with colors=['C']), and any-color mana sources.
 */
export function getProducibleManaColors(
  card: CardDef,
  perm?: ArenaPermanent
): ManaColor[] {
  switch (card.rulesId) {
    case 'LAND_ADD_W':
      return ['W'];
    case 'LAND_ADD_U':
      return ['U'];
    case 'LAND_ADD_B':
      return ['B'];
    case 'LAND_ADD_R':
      return ['R'];
    case 'LAND_ADD_G':
    case 'TAP_ADD_G':
      return ['G'];
    case 'TAP_ADD_CC':
      return ['C'];
    case 'SHOCK_LAND_BR':
      return ['B', 'R'];
    case 'SHOCK_LAND_BG':
    case 'FAST_LAND_BG':
      return ['B', 'G'];
    case 'SHOCK_LAND_RG':
      return ['R', 'G'];
    case 'METALCRAFT_TAP_ADD_ANY_COLOR':
    case 'SACRIFICE_ADD_THREE_ANY_COLOR':
      return ['W', 'U', 'B', 'R', 'G'];
    case 'TAP_ADD_ANY_COLOR': {
      const explicitWubrg = WUBRG_ORDER.filter((c) => card.colors.includes(c));
      if (explicitWubrg.length >= 2) return explicitWubrg;

      // Fallback for dynamic Scryfall cards cached with colors=['C']: inspect oracleText & typeLine
      const dyn = getDynamicCardRecord(card.id);
      if (dyn) {
        const oracleText = dyn.oracleText ?? '';
        const oracleLow = oracleText.toLowerCase();

        // Everflowing Chalice & similar charge-counter mana rocks: 0 mana without charge counters!
        if (
          oracleLow.includes('for each charge counter') &&
          /add[^.\n]*\{c\}/i.test(oracleText)
        ) {
          if (perm && (perm.counters?.charge ?? 0) <= 0) {
            return [];
          }
          return ['C'];
        }

        // DFC front face Artifact // Land (e.g., Treasure Map // Treasure Cove): don't produce mana until transformed
        const frontFaceType = (dyn.typeLine ?? '').split('//')[0]?.toLowerCase() ?? '';
        if (
          frontFaceType.includes('artifact') &&
          (dyn.typeLine ?? '').includes('//') &&
          !oracleLow.split('//')[0]?.includes('{t}: add')
        ) {
          return [];
        }

        if (oracleLow.includes('any color') || oracleLow.includes('any one color')) {
          return ['W', 'U', 'B', 'R', 'G'];
        }
        const found = new Set<ManaColor>();
        const tl = frontFaceType;
        if (tl.includes('plains') || /add[^.\n]*\{w\}/i.test(oracleText)) found.add('W');
        if (tl.includes('island') || /add[^.\n]*\{u\}/i.test(oracleText)) found.add('U');
        if (tl.includes('swamp') || /add[^.\n]*\{b\}/i.test(oracleText)) found.add('B');
        if (tl.includes('mountain') || /add[^.\n]*\{r\}/i.test(oracleText)) found.add('R');
        if (tl.includes('forest') || /add[^.\n]*\{g\}/i.test(oracleText)) found.add('G');
        if (found.size > 0) {
          return WUBRG_ORDER.filter((c) => found.has(c));
        }

        // Colorless mana rocks (Mind Stone, Worn Powerstone, Reliquary Tower, etc.)
        if (/add[^.\n]*\{c\}/i.test(oracleText)) {
          return ['C'];
        }
      }

      if (explicitWubrg.length === 1) return explicitWubrg;
      if (card.colors.length === 1 && card.colors[0] === 'C') return ['C'];
      return ['W', 'U', 'B', 'R', 'G'];
    }
    default:
      return [];
  }
}

function pickBestDefaultManaColor(
  producible: ManaColor[],
  seat: ArenaSeatState
): ManaColor {
  if (producible.length === 0) return 'C';
  if (producible.length === 1) return producible[0];

  // Demand-aware default: pick the producible color most needed by uncast spells in hand
  const demand: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  for (const hid of seat.hand) {
    const c = CARDS_BY_ID.get(extractCardId(hid));
    if (!c || c.type === 'LAND') continue;
    for (const raw of c.manaCost.match(/\{([^}]+)\}/g) ?? []) {
      const sym = raw.slice(1, -1).toUpperCase() as ManaColor;
      if (sym in demand) demand[sym] += 1;
    }
  }
  if (seat.commanderInZone && seat.commanderCardId) {
    const cmd = CARDS_BY_ID.get(seat.commanderCardId);
    if (cmd) {
      for (const raw of cmd.manaCost.match(/\{([^}]+)\}/g) ?? []) {
        const sym = raw.slice(1, -1).toUpperCase() as ManaColor;
        if (sym in demand) demand[sym] += 0.75;
      }
    }
  }

  let best = producible[0];
  let bestScore = -Infinity;
  for (const col of producible) {
    const deficit = demand[col] - seat.manaPool[col];
    // Prefer color with highest unfulfilled demand; tie-break by lowest current pool
    const score = deficit * 10 - seat.manaPool[col] * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = col;
    }
  }
  return best;
}

export function arenaTapMana(
  state: ArenaDuelState,
  seatId: SeatId,
  permanentInstanceId: string,
  chosenColor?: ManaColor
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permanentInstanceId);
  if (!perm || !arenaCanTapMana(state, perm)) return state;
  const card: CardDef | undefined =
    perm.isToken && perm.cardId === 'token-land-any'
      ? {
          id: 'token-land-any',
          name: perm.tokenName ?? 'Novo Planeta',
          colors: ['C'],
          manaCost: '',
          cmc: 0,
          type: 'LAND',
          keywords: [],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 0,
          goldPrice: 0,
          tierCap: 'COMMON',
          regionTag: 'TOKEN',
        }
      : CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return state;

  const producible = getProducibleManaColors(card, perm);
  if (producible.length === 0) return state;

  const nextPool = { ...seat.manaPool };
  let sacrificed = false;
  let manaColor: ManaColor =
    chosenColor && producible.includes(chosenColor)
      ? chosenColor
      : pickBestDefaultManaColor(producible, seat);
  let manaAmount = 1;
  let desc = `{${manaColor}}`;

  const dynRec = getDynamicCardRecord(card.id);
  const dynOracleLow = (dynRec?.oracleText ?? '').toLowerCase();

  if (card.rulesId === 'TAP_ADD_CC') {
    manaColor = 'C';
    manaAmount = 2;
    nextPool.C += 2;
    desc = '{C}{C}';
  } else if (
    dynOracleLow.includes('for each charge counter') &&
    /add[^.\n]*\{c\}/i.test(dynRec?.oracleText ?? '')
  ) {
    const charges = Math.max(0, perm.counters?.charge ?? 0);
    if (charges <= 0) return state;
    manaColor = 'C';
    manaAmount = charges;
    nextPool.C += charges;
    desc = '{C}'.repeat(charges);
  } else if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') {
    manaAmount = 3;
    nextPool[manaColor] += 3;
    desc = `{${manaColor}}{${manaColor}}{${manaColor}}`;
    sacrificed = true;
  } else {
    nextPool[manaColor] += 1;
  }

  return emitEvent(
    {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: nextPool,
          battlefield: sacrificed
            ? seat.battlefield.filter((p) => p.instanceId !== permanentInstanceId)
            : seat.battlefield.map((p) =>
                p.instanceId === permanentInstanceId ? { ...p, tapped: true } : p
              ),
          graveyard: sacrificed ? [...seat.graveyard, card.id] : seat.graveyard,
        },
      },
      log: [...state.log, `✨ ${seat.name} gerou ${desc} com ${card.name}.`],
    },
    {
      type: 'TAP_LAND',
      seatId,
      sourcePermId: permanentInstanceId,
      cardId: card.id,
      label: `${seat.name}: ${card.name} → ${desc}`,
      popupText: `+${manaAmount}${manaColor}`,
      manaColor,
      manaAmount,
    }
  );
}

export function arenaAutoTapAll(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  let next = state;
  for (const perm of next.seats[seatId].battlefield) {
    const def = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (
      !def ||
      def.type === 'CREATURE' ||
      def.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR'
    ) {
      continue;
    }
    if (arenaCanTapMana(next, perm)) {
      next = arenaTapMana(next, seatId, perm.instanceId);
    }
  }
  return next;
}

/**
 * Automatic Cast Triggers (Prowess, Chandra Fire Artisan, God-Eternal Kefnet) when casting Instant/Sorcery.
 */
function applySpellCastTriggers(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  const enemies = getEnemySeatIds(next, seatId);

  for (const perm of [...seat.battlefield]) {
    if (next.winnerTeam) break;
    const c = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!c) continue;

    if (arenaHasKeyword(perm, 'prowess') || c.id === 'monastery-swiftspear') {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...next.seats[seatId],
            battlefield: next.seats[seatId].battlefield.map((p) =>
              p.instanceId === perm.instanceId
                ? {
                    ...p,
                    tempPowerMod: p.tempPowerMod + 1,
                    tempToughnessMod: p.tempToughnessMod + 1,
                  }
                : p
            ),
          },
        },
      };
      next = pushTrigger(next, 'CAST', c.name, seat.name, 'Destreza: ganhou +1/+1 até o fim do turno!');
    } else if (next.rulesMode !== 'OFFICIAL_MTG' && c.rulesId === 'WOTS_KEFNET_ETERNAL') {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { plusOne: 1 });
      next = pushTrigger(next, 'CAST', c.name, seat.name, 'Ganhou marcador +1/+1 ao conjurar mágica!');
    } else if (
      next.rulesMode !== 'OFFICIAL_MTG' &&
      c.rulesId === 'WOTS_CHANDRA_FIRE_ARTISAN' &&
      enemies.length > 0
    ) {
      next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 1 });
      const targetId = enemies[0];
      const targetName = next.seats[targetId].name;
      next = checkArenaWinner(
        emitEvent(
          applyHpDelta(next, targetId, -1, 'Chandra (cast)'),
          {
            type: 'LIFE_CHANGE',
            seatId,
            targetSeatId: targetId,
            cardId: c.id,
            label: `${c.name}: 1 de dano em ${targetName}`,
            popupText: '-1 HP',
            value: -1,
          }
        )
      );
      next = pushTrigger(
        next,
        'CAST',
        c.name,
        seat.name,
        `+1 Lealdade e 1 dano flamejante em ${next.seats[targetId].name}!`
      );
    }
  }

  return next;
}

/**
 * Official Eidolon of the Great Revel: whenever a player casts a spell with
 * mana value 3 or less, Eidolon deals 2 damage to that player.
 */
function applyEidolonTriggers(
  state: ArenaDuelState,
  casterSeatId: SeatId,
  castCard: CardDef
): ArenaDuelState {
  if (castCard.type === 'LAND') return state;
  let next = state;
  for (const sid of next.seatOrder) {
    const seat = next.seats[sid];
    if (!seat || seat.eliminated) continue;
    const eidolonPerm = seat.battlefield.find((p) => {
      const c = getArenaPermanentCardDef(p);
      if (!c) return false;
      return (
        c.id === 'eidolon-great-revel' ||
        c.name.toLowerCase().trim() === 'eidolon of the great revel'
      );
    });
    if (!eidolonPerm) continue;
    const eidolonCard = getArenaPermanentCardDef(eidolonPerm);
    const mv = castCard.cmc;
    if (mv > 3) continue;
    next = applyHpDelta(
      next,
      casterSeatId,
      -2,
      `${eidolonCard?.name ?? 'Eidolon of the Great Revel'} (${castCard.name})`
    );
    next = pushTrigger(
      next,
      'CAST',
      eidolonCard?.name ?? 'Eidolon of the Great Revel',
      seat.name,
      `${next.seats[casterSeatId]?.name ?? 'Jogador'} conjurou ${castCard.name} (MV ${mv}) — sofreu 2 de dano!`
    );
  }
  return next;
}

/**
 * Pushes a spell from hand onto A Pilha (The Stack — LIFO MTG rules).
 * Pays mana & removes card from hand immediately; effect resolves via arenaResolveTopOfStack.
 */
export function arenaPushSpellToStack(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValueOverride?: number
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const idx = seat.hand.indexOf(cardInstanceId);
  if (idx < 0) return state;
  const card = CARDS_BY_ID.get(extractCardId(cardInstanceId));
  if (!card || card.type === 'LAND') return state;

  // Official Rule 702.5a: a counterspell needs a spell on the stack to be cast.
  if (isPureCounterspell(card)) {
    const hasEnemySpell = state.stack.some(
      (s) => s.controller !== seatId && !s.countered
    );
    if (!hasEnemySpell) {
      return {
        ...state,
        log: [
          ...state.log,
          `⚠️ ${card.name} não pode ser conjurada sem uma mágica inimiga na Pilha.`,
        ],
      };
    }
  }

  // Official targeting rule: spells that require a target cannot be cast without a legal target
  const targetKind = getArenaSpellTargetKind(card, {
    modeIndex: chosenModeIndex,
    rulesMode: state.rulesMode,
  });
  if (targetKind !== 'NONE') {
    if (target && !isValidSpellTargetChoice(state, seatId, card, target, targetKind)) {
      return {
        ...state,
        log: [...state.log, `⚠️ ${card.name}: alvo escolhido é inválido.`],
      };
    }
    if (!target && !hasAnyLegalSpellTarget(state, seatId, card, targetKind)) {
      return {
        ...state,
        log: [
          ...state.log,
          `⚠️ ${card.name} não pode ser conjurada: não há alvo legal em campo.`,
        ],
      };
    }
  }

  // Enforce Official Format Banlist at cast time (banned cards cannot be cast in official formats!)
  if (state.rulesMode === 'OFFICIAL_MTG' && state.mtgFormat && state.mtgFormat !== 'CASUAL') {
    const ban = getCardBanInfo(card.id);
    const isBanned =
      (state.mtgFormat === 'COMMANDER' && ban.bannedInCommander) ||
      ((state.mtgFormat === 'MODERN' || state.mtgFormat === 'STANDARD') && ban.bannedInModern) ||
      ((state.mtgFormat === 'LEGACY' || state.mtgFormat === 'PAUPER') && ban.bannedInLegacy);
    if (isBanned) {
      return {
        ...state,
        log: [
          ...state.log,
          `🚫 [Banlist ${state.mtgFormat}] ${card.name} está banida neste formato e não pode ser conjurada!`,
        ],
      };
    }
  }

  const isMain = state.phase === 'MAIN_1' || state.phase === 'MAIN_2';
  // Sorcery-speed cards require active seat, Main phase, AND empty stack (official MTG timing! Flash / Lampejo can be cast at Instant speed)
  if (
    !hasFlashSpeedForSeat(state, seatId, card) &&
    (state.activeSeatId !== seatId || !isMain || state.stack.length > 0)
  ) {
    return state;
  }

  const nextPool = arenaCanPayMana(seat.manaPool, card, state);
  if (!nextPool) return state;

  // Official X spells (e.g. March of the Multitudes): pay base colored cost, then spend
  // the remaining mana on X. Without an explicit override the engine auto-maximizes X.
  let paidPool = nextPool;
  let chosenX: number | undefined;
  if (/\{X\}/i.test(card.manaCost)) {
    if (xValueOverride !== undefined) {
      let need = Math.max(0, xValueOverride);
      for (const c of ALL_MANA) {
        if (need <= 0) break;
        const take = Math.min(paidPool[c], need);
        if (take > 0) {
          paidPool = { ...paidPool, [c]: paidPool[c] - take };
          need -= take;
        }
      }
      if (need > 0) return state;
      chosenX = xValueOverride;
    } else {
      chosenX = ALL_MANA.reduce((sum, c) => sum + paidPool[c], 0);
      paidPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    }
  }

  const stackItem: StackItem = {
    id: `stk_${state.nextInstanceSeq}`,
    kind: 'SPELL',
    controller: seatId,
    cardId: card.id,
    cardName: card.name,
    target,
    ...(chosenModeIndex !== undefined ? { chosenModeIndex } : {}),
    ...(chosenX !== undefined ? { xValue: chosenX } : {}),
    description:
      card.type === 'CREATURE'
        ? `Invocar ${card.name} (${card.power ?? 0}/${card.toughness ?? 0})`
        : card.rulesId === 'COUNTER_TARGET_SPELL' && state.stack.length > 0
          ? `Anular ${state.stack[state.stack.length - 1].cardName} na Pilha!`
          : `Conjurar ${card.name}`,
  };

  const prevCastCount = state.turnFlags.spellsCastBySeat?.[seatId] ?? 0;
  const nextCastCount = prevCastCount + 1;

  let next: ArenaDuelState = {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    stack: [...state.stack, stackItem],
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        hand: seat.hand.filter((_, i) => i !== idx),
        manaPool: paidPool,
      },
    },
    turnFlags: {
      ...state.turnFlags,
      firstInstantCast:
        state.turnFlags.firstInstantCast || card.type === 'INSTANT',
      spellsCastBySeat: {
        ...(state.turnFlags.spellsCastBySeat ?? {}),
        [seatId]: nextCastCount,
      },
    },
    log: [
      ...state.log,
      `📚 [Pilha] ${seat.name} colocou ${card.name} na pilha.`,
      ...(chosenX !== undefined ? [`🔢 X = ${chosenX} para ${card.name}.`] : []),
    ],
  };

  // Cast triggers fire for ANY non-creature spell (Prowess: Instant, Sorcery, Artifact, Enchantment)
  if (card.type !== 'CREATURE') {
    next = applySpellCastTriggers(next, seatId);
  }

  // Official Eidolon of the Great Revel: 2 damage to any player casting a spell with MV <= 3
  next = applyEidolonTriggers(next, seatId, card);

  // Official Ledger Shredder Connive trigger: whenever ANY player casts their 2nd spell each turn
  if (nextCastCount === 2) {
    for (const sid of next.seatOrder) {
      const holder = next.seats[sid];
      if (!holder || holder.eliminated) continue;
      const shredders = holder.battlefield.filter(
        (p) => extractCardId(p.cardId) === 'ledger-shredder'
      );
      for (const shredder of shredders) {
        let updatedSeat = drawFromSeat(next.seats[sid], 1);
        let discardedNonLand = false;
        let discardedName = '';
        if (updatedSeat.hand.length > 0) {
          // Discard lowest-priority card (prefer excess lands if >3 lands, else last card)
          const discardIdx = updatedSeat.hand.length - 1;
          const discId = updatedSeat.hand[discardIdx];
          const discDef = CARDS_BY_ID.get(extractCardId(discId));
          discardedNonLand = discDef?.type !== 'LAND';
          discardedName = discDef?.name ?? discId;
          updatedSeat = {
            ...updatedSeat,
            hand: updatedSeat.hand.filter((_, i) => i !== discardIdx),
            graveyard: [...updatedSeat.graveyard, discId],
          };
        }
        next = {
          ...next,
          seats: { ...next.seats, [sid]: updatedSeat },
        };
        if (discardedNonLand) {
          next = addCounterToPermanent(next, sid, shredder.instanceId, { plusOne: 1 });
        }
        next = pushTrigger(
          next,
          'CAST',
          'Ledger Shredder',
          updatedSeat.name,
          `Acobertar (Connive): comprou 1, descartou ${discardedName || '1 carta'}${discardedNonLand ? ' e ganhou +1/+1!' : '.'}`
        );
      }
    }
  }

  return emitEvent(next, {
    type: 'CAST_SPELL',
    seatId,
    targetSeatId: target?.seatId,
    targetPermId: target?.permanentId,
    cardId: card.id,
    label: `📚 [Pilha] ${seat.name}: ${card.name}`,
    popupText: card.name,
  });
}

/**
 * Resolves the TOP (Last-In, First-Out) item of A Pilha (The Stack) following official MTG rules.
 */
export function arenaResolveTopOfStack(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam || state.stack.length === 0) return state;

  const stack = [...state.stack];
  const item = stack.pop()!;
  let next: ArenaDuelState = { ...state, stack };

  const seatId = item.controller;
  const seat = next.seats[seatId];
  const card = CARDS_BY_ID.get(item.cardId);
  if (!seat || !card) return next;

  // If this spell was countered while on the stack, send directly to graveyard!
  if (item.countered) {
    return {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...seat,
          graveyard: [...seat.graveyard, card.id],
        },
      },
      log: [...next.log, `🚫 ${card.name} foi anulada na Pilha e foi ao cemitério.`],
    };
  }

  // Resolution-time target contract (CR 608.2b): revalidate the chosen target(s).
  // If the target left the zone or became illegal, the spell fizzles cleanly.
  const spellTargetKind = getArenaSpellTargetKind(card, {
    modeIndex: item.chosenModeIndex,
    rulesMode: next.rulesMode,
  });
  if (spellTargetKind !== 'NONE') {
    const hasLegalTarget = item.target
      ? isValidSpellTargetChoice(next, seatId, card, item.target, spellTargetKind)
      : hasAnyLegalSpellTarget(next, seatId, card, spellTargetKind);
    if (!hasLegalTarget) {
      return {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            graveyard: [...seat.graveyard, card.id],
          },
        },
        log: [
          ...next.log,
          `💨 ${card.name} fez fizzle: o alvo não é mais legal.`,
        ],
      };
    }
  }

  if (card.type === 'CREATURE') {
    const hasTurnEtbBuff = Boolean(next.turnFlags.etbPlusOneHasteBySeat?.[seatId]);
    const hasHaste =
      hasTurnEtbBuff || card.keywords.some((k) => k.toLowerCase() === 'haste');
    const alreadyEquipped = next.seats[seatId].battlefield.some(
      (p) => p.attachedGearId === seat.creatureGearId
    );
    const attachedGearId =
      seat.creatureGearId && !alreadyEquipped ? seat.creatureGearId : undefined;
    // Dynamic Planeswalkers from Scryfall enter with their printed starting loyalty
    const dynamicStartingLoyalty =
      next.rulesMode === 'OFFICIAL_MTG' && isPlaneswalkerCard(card)
        ? getDynamicCardRecord(card.id)?.startingLoyalty
        : undefined;

    const perm: ArenaPermanent = {
      instanceId:
        item.kind === 'COMMANDER'
          ? `ap_cmd_${seatId.toLowerCase()}_${next.nextInstanceSeq}`
          : `ap_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: card.id,
      controller: seatId,
      tapped: false,
      summoningSickness: !hasHaste,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      attachedGearId,
      tempKeywords: hasTurnEtbBuff ? ['Haste'] : undefined,
      counters: dynamicStartingLoyalty
        ? normalizeCounters({
            ...emptyCounters(),
            loyalty: dynamicStartingLoyalty,
            ...(hasTurnEtbBuff ? { plusOne: 1 } : {}),
          })
        : hasTurnEtbBuff
          ? normalizeCounters({ ...emptyCounters(), plusOne: 1 })
          : emptyCounters(),
      isCommander: item.kind === 'COMMANDER',
    };

    const liveStats = arenaGetEffectiveStats(next, perm);
    const isPw = next.rulesMode === 'OFFICIAL_MTG' && isPlaneswalkerCard(card);
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [seatId]: {
          ...next.seats[seatId],
          battlefield: [...next.seats[seatId].battlefield, perm],
        },
      },
      log: [
        ...next.log,
        isPw
          ? `🌟 Planeswalker ${card.name} entrou em campo sob controle de ${seat.name}.`
          : `🐉 ${card.name} (${liveStats.power}/${liveStats.toughness}) entrou em campo sob controle de ${seat.name}.`,
      ],
    };

    next = applyEtbTriggers(next, seatId, perm, card);
    return enforceLegendRuleSba(next, seatId);
  }

  if (card.type === 'ARTIFACT') {
    const subtype = getPermanentSubtype(card);
    // Multikicker artifacts (e.g. Everflowing Chalice): auto-invest leftover mana into charge counters
    const mk = parseMultikickerChargeArtifact(card);
    let extraCharge = 0;
    let poolAfter = next.seats[seatId].manaPool;
    if (mk) {
      const total = Object.values(poolAfter).reduce((a, b) => a + b, 0);
      const kicks = Math.min(20, Math.floor(total / mk.kickCost));
      if (kicks > 0) {
        extraCharge = kicks;
        let toPay = kicks * mk.kickCost;
        poolAfter = { ...poolAfter };
        for (const col of ALL_MANA) {
          const take = Math.min(poolAfter[col] ?? 0, toPay);
          poolAfter[col] -= take;
          toPay -= take;
          if (toPay <= 0) break;
        }
      }
    }
    const perm: ArenaPermanent = {
      instanceId: `ap_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: card.id,
      controller: seatId,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: normalizeCounters({ ...emptyCounters(), charge: extraCharge }),
    };
    const enterLog =
      subtype === 'VEHICLE'
        ? `🚗 Veículo ${card.name} (${card.power ?? 4}/${card.toughness ?? 4}, Tripular ${getVehicleCrewCost(card)}) entrou no campo de ${seat.name}.`
        : `⚙️ ${card.name} entrou no campo de ${seat.name}.`;

    const withArt: ArenaDuelState = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [seatId]: {
          ...next.seats[seatId],
          manaPool: poolAfter,
          battlefield: [...next.seats[seatId].battlefield, perm],
        },
      },
      log: [
        ...next.log,
        enterLog,
        ...(extraCharge > 0
          ? [
              `⚡ [Multikicker] ${card.name} entrou com ${extraCharge} marcador(es) de carga.`,
            ]
          : []),
      ],
    };
    const withEtb = applyEtbTriggers(withArt, seatId, perm, card);
    const withEquipTriggers = applyEquipmentEntryTriggers(withEtb, seatId, perm);
    const withSigarda = applySigardaAidAttach(withEquipTriggers, seatId, perm);
    return enforceLegendRuleSba(withSigarda, seatId);
  }

  if (card.type === 'ENCHANTMENT') {
    const subtype = getPermanentSubtype(card);
    const startingCounters = emptyCounters();
    if (subtype === 'SAGA' || subtype === 'CLASS') {
      startingCounters.charge = 1;
    } else if (subtype === 'BATTLE') {
      startingCounters.shield = getBattleStartingDefense(card);
    }

    const perm: ArenaPermanent = {
      instanceId: `ap_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: card.id,
      controller: seatId,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: startingCounters,
    };

    const enterLog =
      subtype === 'SAGA'
        ? `📖 Saga ${card.name} entrou no campo de ${seat.name} com 1 marcador de Conhecimento (Cap. I/${formatRomanChapter(getSagaMaxChapter(card))}).`
        : subtype === 'CLASS'
        ? `🎓 Classe ${card.name} entrou no campo de ${seat.name} no Nível 1.`
        : subtype === 'AURA'
        ? `✨ Aura ${card.name} entrou no campo de ${seat.name}.`
        : subtype === 'BATTLE'
        ? `⚔️ Batalha ${card.name} entrou no campo com ${startingCounters.shield} de Defesa.`
        : `✨ Encantamento ${card.name} entrou no campo de ${seat.name}.`;

    let withEnch: ArenaDuelState = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [seatId]: {
          ...next.seats[seatId],
          battlefield: [...next.seats[seatId].battlefield, perm],
        },
      },
      log: [...next.log, enterLog],
    };

    if (subtype === 'SAGA') {
      const chapters = parseSagaChapters(card);
      const ch1List = chapters.filter((c) => c.chapter === 1);
      for (const ch of ch1List) {
        withEnch = executeChapterOrEtbEffect(
          withEnch,
          seatId,
          card,
          ch.effectKind,
          ch.amount,
          `📖 [${card.name} · Cap. I]`,
          { tapped: ch.tapped, landSubtype: ch.landSubtype }
        );
      }
      if (getSagaMaxChapter(card) <= 1) {
        const s = withEnch.seats[seatId];
        withEnch = {
          ...withEnch,
          seats: {
            ...withEnch.seats,
            [seatId]: {
              ...s,
              battlefield: s.battlefield.filter((p) => p.instanceId !== perm.instanceId),
              graveyard: [...s.graveyard, card.id],
            },
          },
          log: [...withEnch.log, `📖 [Saga] ${card.name} concluiu o capítulo final e foi sacrificada.`],
        };
      }
    } else if (subtype === 'AURA') {
      const targetSeatId = item.target?.seatId ?? seatId;
      const targetPermId = item.target?.permanentId;
      const targetSeatNow = withEnch.seats[targetSeatId];
      const targetPermNow = targetPermId
        ? targetSeatNow?.battlefield.find((p) => p.instanceId === targetPermId)
        : undefined;
      if (!targetPermNow || !isPermanentCurrentlyCreature(withEnch, targetPermNow)) {
        withEnch = {
          ...withEnch,
          seats: {
            ...withEnch.seats,
            [seatId]: {
              ...withEnch.seats[seatId],
              battlefield: withEnch.seats[seatId].battlefield.filter(
                (p) => p.instanceId !== perm.instanceId
              ),
              graveyard: [...withEnch.seats[seatId].graveyard, card.id],
            },
          },
          log: [
            ...withEnch.log,
            `✨ ${card.name} ficou sem criatura alvo legal e foi ao cemitério.`,
          ],
        };
      } else {
        const grant = parseEquipmentGrant(card);
        const targetName =
          targetPermNow.tokenName ??
          CARDS_BY_ID.get(extractCardId(targetPermNow.cardId))?.name ??
          'Criatura';
        withEnch = {
          ...withEnch,
          seats: {
            ...withEnch.seats,
            [seatId]: {
              ...withEnch.seats[seatId],
              battlefield: withEnch.seats[seatId].battlefield.map((p) =>
                p.instanceId === perm.instanceId
                  ? { ...p, attachedToPermId: targetPermNow.instanceId }
                  : p
              ),
            },
          },
        };
        const grantLabel = [
          grant.power !== 0 || grant.toughness !== 0
            ? `+${grant.power}/+${grant.toughness}`
            : '',
          grant.keywords.length > 0 ? grant.keywords.join(', ') : '',
        ]
          .filter(Boolean)
          .join(', ');
        withEnch = {
          ...withEnch,
          seats: {
            ...withEnch.seats,
            [targetSeatId]: {
              ...withEnch.seats[targetSeatId],
              battlefield: withEnch.seats[targetSeatId].battlefield.map((p) =>
                p.instanceId === targetPermNow.instanceId
                  ? applyEquipmentGrant(p, grant)
                  : p
              ),
            },
          },
          log: [
            ...withEnch.log,
            `✨ ${card.name} anexou em ${targetName}${grantLabel ? ` (${grantLabel})` : ''}.`,
          ],
        };
      }
    } else {
      withEnch = applyEtbTriggers(withEnch, seatId, perm, card);
    }

    return enforceLegendRuleSba(withEnch, seatId);
  }

  // Instant / Sorcery -> graveyard + full automatic MTG rules resolution
  next = {
    ...next,
    seats: {
      ...next.seats,
      [seatId]: {
        ...next.seats[seatId],
        graveyard: [...next.seats[seatId].graveyard, card.id],
      },
    },
  };

  // Real Counterspell resolution on A Pilha!
  if (card.rulesId === 'COUNTER_TARGET_SPELL') {
    if (next.stack.length > 0) {
      const targetIdx = next.stack.length - 1;
      const counteredItem = next.stack[targetIdx];
      const updatedStack = next.stack.map((s, i) =>
        i === targetIdx ? { ...s, countered: true } : s
      );
      return emitEvent(
        {
          ...next,
          stack: updatedStack,
          log: [
            ...next.log,
            `🚫 ${card.name} anulou ${counteredItem.cardName} na Pilha!`,
          ],
        },
        {
          type: 'TRIGGER_FIRED',
          seatId,
          targetSeatId: counteredItem.controller,
          cardId: card.id,
          label: `🚫 ${card.name} anulou ${counteredItem.cardName}!`,
          popupText: 'ANULADA!',
          heavy: true,
        }
      );
    }
    // No enemy spell on the stack: the counterspell simply fizzles (no card draw!).
    return {
      ...next,
      log: [...next.log, `🚫 ${card.name} não teve mágica para anular e foi ao cemitério.`],
    };
  }

  const target = item.target;
  const enemies = getEnemySeatIds(next, seatId);
  const targetSeatId =
    target?.seatId && !next.seats[target.seatId]?.eliminated
      ? target.seatId
      : enemies[0];

  if (!targetSeatId) return next;
  const targetSeat = next.seats[targetSeatId];

  if (card.rulesId === 'DURESS_DISCARD_NONCREATURE') {
    const opp = next.seats[targetSeatId];
    if (seatId === 'PLAYER' && opp.hand.length > 0) {
      return {
        ...next,
        pendingHandReveal: {
          id: `hr_${next.nextInstanceSeq}`,
          viewerSeatId: seatId,
          targetSeatId,
          sourceCardName: card.name,
          action: 'DISCARD_NONCREATURE_NONLAND',
          optional: false,
        },
        log: [
          ...next.log,
          `👁️ ${card.name}: ${opp.name} revelou a mão (${opp.hand.length} carta(s)) para ${seat.name} escolher.`,
        ],
      };
    }
    const discardIdx = opp.hand.findIndex((hid) => {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      return c && c.type !== 'CREATURE' && c.type !== 'LAND';
    });
    if (discardIdx >= 0) {
      const discardedId = opp.hand[discardIdx];
      const discardedCard = CARDS_BY_ID.get(extractCardId(discardedId));
      const nextHand = [...opp.hand];
      nextHand.splice(discardIdx, 1);
      return emitEvent(
        {
          ...next,
          seats: {
            ...next.seats,
            [targetSeatId]: {
              ...opp,
              hand: nextHand,
              graveyard: [...opp.graveyard, discardedId],
            },
          },
          log: [
            ...next.log,
            `👁️ ${card.name}: ${opp.name} revelou a mão e descartou ${discardedCard?.name ?? 'uma mágica'}.`,
          ],
        },
        {
          type: 'ZONE_MOVE',
          seatId,
          targetSeatId,
          cardId: discardedCard?.id,
          label: `👁️ Duress descartou ${discardedCard?.name ?? 'mágica'}`,
          popupText: 'DESCARTE',
        }
      );
    }
    return {
      ...next,
      log: [
        ...next.log,
        `👁️ ${card.name}: ${opp.name} não tinha não-criaturas/não-terrenos na mão.`,
      ],
    };
  }

  if (card.rulesId === 'DAMAGE_3_CREATURE_OR_ARTIFACT') {
    // Official Abrade: deals 3 damage to target creature OR destroys target artifact (NEVER hits players!)
    const targetPerm = target?.permanentId
      ? targetSeat.battlefield.find((p) => p.instanceId === target.permanentId)
      : targetSeat.battlefield.find((p) => {
          const d = CARDS_BY_ID.get(extractCardId(p.cardId));
          return d?.type === 'ARTIFACT' || d?.type === 'CREATURE';
        });
    if (!targetPerm) {
      return {
        ...next,
        log: [...next.log, `⚠️ ${card.name} não encontrou criatura ou artefato alvo válido.`],
      };
    }
    const tDef = CARDS_BY_ID.get(extractCardId(targetPerm.cardId));
    if (tDef?.type === 'ARTIFACT') {
      const oppSeat = next.seats[targetSeatId];
      return {
        ...next,
        seats: {
          ...next.seats,
          [targetSeatId]: {
            ...oppSeat,
            battlefield: oppSeat.battlefield.filter((p) => p.instanceId !== targetPerm.instanceId),
            graveyard: [...oppSeat.graveyard, targetPerm.cardId],
          },
        },
        log: [...next.log, `🔥 ${card.name} destruiu artefato ${tDef.name} de ${oppSeat.name}!`],
      };
    }
    const st = arenaGetEffectiveStats(next, targetPerm);
    next = {
      ...next,
      log: [
        ...next.log,
        `🔥 ${card.name} causou 3 de dano em ${tDef?.name ?? 'criatura'}!`,
      ],
    };
    if (3 >= st.toughness) {
      return killArenaCreature(next, targetSeatId, targetPerm.instanceId, card.name);
    }
    return next;
  }

  if (
    card.rulesId === 'DEAL_3_ANY_TARGET' ||
    card.rulesId === 'TORCH_DEAL_2_OR_3'
  ) {
    const isTorch = card.rulesId === 'TORCH_DEAL_2_OR_3';
    const hasBargain = isTorch && arenaCountArtifacts(next, seatId) > 0;
    const dmg =
      (card.id === 'boros-charm-flare'
        ? 4
        : isTorch
          ? hasBargain
            ? 3
            : 2
          : 3) +
      (next.activeLocation?.globalRuleId === 'RULE_MAGMA_SURGE' ? 1 : 0);
    const hasLifelinkSpell =
      card.id === 'boros-lightning-helix' ||
      card.keywords.some((k) => k.toLowerCase() === 'lifelink');
    const targetPerm = target?.permanentId
      ? targetSeat.battlefield.find((p) => p.instanceId === target.permanentId)
      : undefined;

    if (card.id === 'torch-the-tower' && next.rulesMode === 'OFFICIAL_MTG' && !targetPerm) {
      return {
        ...next,
        log: [...next.log, `⚠️ ${card.name} só pode dar alvo em criatura ou planeswalker.`],
      };
    }

    if (hasLifelinkSpell) {
      next = applyHpDelta(next, seatId, dmg, card.name);
    }

    if (targetPerm) {
      const targetCard = CARDS_BY_ID.get(extractCardId(targetPerm.cardId));
      const isNonCreaturePw =
        next.rulesMode === 'OFFICIAL_MTG' &&
        targetCard &&
        isPlaneswalkerCard(targetCard) &&
        !isPermanentCurrentlyCreature(next, targetPerm);

      // Official MTG Rule 120.3c: Damage dealt to a Planeswalker removes that many loyalty counters!
      if (isNonCreaturePw) {
        const curLoy = targetPerm.counters?.loyalty ?? 0;
        const nextLoy = Math.max(0, curLoy - dmg);
        const pwName = targetCard?.name ?? 'Planeswalker';
        const tSeat = next.seats[targetSeatId];
        const nextBf =
          nextLoy <= 0
            ? tSeat.battlefield.filter((p) => p.instanceId !== targetPerm.instanceId)
            : tSeat.battlefield.map((p) =>
                p.instanceId === targetPerm.instanceId
                  ? { ...p, counters: normalizeCounters({ ...p.counters, loyalty: nextLoy }) }
                  : p
              );
        const nextGy =
          nextLoy <= 0 && !targetPerm.isToken
            ? [...tSeat.graveyard, targetPerm.cardId]
            : tSeat.graveyard;
        return emitEvent(
          {
            ...next,
            seats: {
              ...next.seats,
              [targetSeatId]: { ...tSeat, battlefield: nextBf, graveyard: nextGy },
            },
            log: [
              ...next.log,
              `🔥 ${card.name} causou ${dmg} de dano em ${pwName} (Lealdade: ${curLoy} → ${nextLoy})${nextLoy <= 0 ? ' — enviado ao cemitério!' : ''}!`,
            ],
          },
          {
            type: 'STRIKE_DAMAGE',
            seatId,
            targetSeatId,
            targetPermId: targetPerm.instanceId,
            cardId: card.id,
            label: `${card.name} (${dmg} dano em ${pwName})`,
            popupText: `-${dmg}`,
            value: -dmg,
            heavy: dmg >= 4,
          }
        );
      }

      const st = arenaGetEffectiveStats(next, targetPerm);
      next = emitEvent(
        {
          ...next,
          log: [
            ...next.log,
            `🔥 ${card.name} causou ${dmg} de dano em ${CARDS_BY_ID.get(targetPerm.cardId)?.name ?? 'criatura'}!`,
          ],
        },
        {
          type: 'STRIKE_DAMAGE',
          seatId,
          targetSeatId,
          targetPermId: targetPerm.instanceId,
          cardId: card.id,
          label: `${card.name} (${dmg} dano)`,
          popupText: `-${dmg}`,
          value: -dmg,
          heavy: dmg >= 4,
        }
      );
      if (dmg >= st.toughness) {
        return killArenaCreature(
          next,
          targetSeatId,
          targetPerm.instanceId,
          card.name,
          card.id === 'torch-the-tower'
        );
      }
      return {
        ...next,
        seats: {
          ...next.seats,
          [targetSeatId]: {
            ...next.seats[targetSeatId],
            battlefield: next.seats[targetSeatId].battlefield.map((p) =>
              p.instanceId === targetPerm.instanceId
                ? { ...p, tempToughnessMod: p.tempToughnessMod - dmg }
                : p
            ),
          },
        },
      };
    }

    next = applyHpDelta(next, targetSeatId, -dmg, card.name);
    return checkArenaWinner(
      emitEvent(
        {
          ...next,
          log: [
            ...next.log,
            `🔥 ${card.name} causou ${dmg} de dano em ${targetSeat.name}!`,
          ],
        },
        {
          type: 'LIFE_CHANGE',
          seatId,
          targetSeatId,
          cardId: card.id,
          label: `${card.name} em ${targetSeat.name} (-${dmg} HP)`,
          popupText: `-${dmg} HP`,
          value: -dmg,
          heavy: dmg >= 4,
        }
      )
    );
  }

  if (
    card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE' ||
    card.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4' ||
    card.rulesId === 'BITTER_TRIUMPH_DESTROY' ||
    card.rulesId === 'DESTROY_TARGET_CREATURE'
  ) {
    // Allow dynamic board wipes cached with DESTROY_TARGET_CREATURE to resolve via Oracle effects (e.g. Starfall Invocation)
    const wipeModes = parseOracleSpellModes(card);
    const wipeMode = wipeModes.find((m) =>
      m.actions.some(
        (a) => a.kind === 'DESTROY_ALL_CREATURES' || a.kind === 'EXILE_ALL_CREATURES'
      )
    );
    if (wipeMode) {
      return checkArenaWinner(
        executeOracleActions(next, seatId, card, wipeMode.actions, {
          target: item.target,
          labelPrefix: `[${card.name}]`,
        })
      );
    }

    if (card.rulesId === 'BITTER_TRIUMPH_DESTROY') {
      next = applyHpDelta(next, seatId, -3, 'Bitter Triumph');
      next = {
        ...next,
        log: [...next.log, `🩸 ${card.name}: ${seat.name} pagou 3 pontos de vida.`],
      };
    } else if (card.id === 'deadly-precision' && next.rulesMode === 'OFFICIAL_MTG') {
      const sacCand = next.seats[seatId].battlefield.find((p) => {
        const d = CARDS_BY_ID.get(extractCardId(p.cardId));
        return d?.type === 'ARTIFACT' || isPermanentCurrentlyCreature(next, p);
      });
      if (sacCand) {
        const sacName = sacCand.isToken
          ? (sacCand.tokenName ?? 'Ficha')
          : (CARDS_BY_ID.get(extractCardId(sacCand.cardId))?.name ?? sacCand.cardId);
        next = killArenaCreature(next, seatId, sacCand.instanceId, 'Custo de Deadly Precision');
        next = {
          ...next,
          log: [...next.log, `💀 ${seat.name} sacrificou ${sacName} para pagar Deadly Precision.`],
        };
      }
    }
    const rawTargetPerm =
      (target?.permanentId
        ? targetSeat.battlefield.find(
            (p) => p.instanceId === target.permanentId
          )
        : undefined) ??
      targetSeat.battlefield.find((p) => {
        const def = CARDS_BY_ID.get(extractCardId(p.cardId));
        return def && def.type === 'CREATURE' && isLegalRemovalTarget(card, def);
      });

    const rawTargetCard = rawTargetPerm
      ? CARDS_BY_ID.get(extractCardId(rawTargetPerm.cardId))
      : undefined;
    const targetPerm =
      rawTargetPerm &&
      rawTargetCard &&
      isLegalRemovalTarget(card, rawTargetCard, {
        revoltActive:
          next.rulesMode !== 'OFFICIAL_MTG' ||
          Boolean(next.turnFlags.revoltActiveThisTurn),
        targetIsCurrentlyCreature: isPermanentCurrentlyCreature(next, rawTargetPerm),
        targetIsPlaneswalker: isPlaneswalkerCard(rawTargetCard),
      })
        ? rawTargetPerm
        : undefined;

    if (!targetPerm) {
      return {
        ...next,
        log: [
          ...next.log,
          `✨ ${card.name} resolveu sem alvo legal válido.`,
        ],
      };
    }

    const isExileSpell = card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE';
    const powerBeforeExile = arenaGetEffectiveStats(next, targetPerm).power;

    next = killArenaCreature(
      next,
      targetSeatId,
      targetPerm.instanceId,
      card.name,
      isExileSpell
    );

    // Official Swords to Plowshares rule: controller gains life equal to exiled creature's power!
    if (card.id === 'swords-to-plowshares' && powerBeforeExile > 0) {
      next = applyHpDelta(next, targetSeatId, powerBeforeExile, 'Swords to Plowshares');
      next = emitEvent(
        {
          ...next,
          log: [
            ...next.log,
            `❤️ [Swords to Plowshares] ${targetSeat.name} ganhou +${powerBeforeExile} HP.`,
          ],
        },
        {
          type: 'LIFE_CHANGE',
          seatId,
          targetSeatId,
          cardId: card.id,
          label: `${targetSeat.name} ganhou +${powerBeforeExile} HP`,
          popupText: `+${powerBeforeExile} HP`,
          value: powerBeforeExile,
        }
      );
    } else if (card.id === 'path-to-exile') {
      // Official Path to Exile rule: controller searches 1 basic land onto battlefield tapped!
      next = arenaTutorBasicLands(next, targetSeatId, 1);
    }

    return next;
  }

  if (card.rulesId === 'SEARCH_TWO_BASIC_LANDS') {
    if (card.id === 'rampant-growth') {
      // Official Rampant Growth: 1 basic land onto battlefield tapped
      return arenaTutorBasicLands(next, seatId, 1);
    }
    if (card.id === 'cultivate') {
      // Official Cultivate: 1 BASIC land onto battlefield tapped + 1 BASIC land to hand
      const afterField = arenaTutorBasicLands(next, seatId, 1, true);
      const curSeat = afterField.seats[seatId];
      const deckCopy = [...curSeat.deck];
      const basicIds = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);
      const landIdx = deckCopy.findIndex((id) => basicIds.has(extractCardId(id)));
      if (landIdx >= 0) {
        const pickedToHand = deckCopy.splice(landIdx, 1)[0];
        const landName =
          CARDS_BY_ID.get(extractCardId(pickedToHand))?.name ?? 'terreno básico';
        return {
          ...afterField,
          seats: {
            ...afterField.seats,
            [seatId]: {
              ...curSeat,
              deck: deckCopy,
              hand: [...curSeat.hand, pickedToHand],
            },
          },
          log: [
            ...afterField.log,
            `🌲 ${curSeat.name} colocou terreno básico ${landName} na mão (Cultivate).`,
          ],
        };
      }
      return afterField;
    }
    return arenaTutorBasicLands(next, seatId, 2);
  }

  if (card.rulesId === 'ADD_BBB') {
    const cur = next.seats[seatId];
    return emitEvent(
      {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...cur,
            manaPool: { ...cur.manaPool, B: cur.manaPool.B + 3 },
          },
        },
        log: [...next.log, `🌑 ${seat.name} gerou {B}{B}{B} com ${card.name}.`],
      },
      {
        type: 'TAP_LAND',
        seatId,
        cardId: card.id,
        label: `${seat.name}: ${card.name} → {B}{B}{B}`,
        popupText: '+3B',
        manaColor: 'B',
        manaAmount: 3,
      }
    );
  }

  if (card.id === 'sphinx-revelation-echo') {
    const withGain = applyHpDelta(next, seatId, 4, card.name);
    const cur = drawFromSeat(withGain.seats[seatId], 3);
    return emitEvent(
      {
        ...withGain,
        seats: {
          ...withGain.seats,
          [seatId]: cur,
        },
        log: [...withGain.log, `✨ ${seat.name} ganhou +4 HP e comprou 3 cartas com ${card.name}!`],
      },
      {
        type: 'LIFE_CHANGE',
        seatId,
        targetSeatId: seatId,
        cardId: card.id,
        label: `${card.name}: +4 HP e 3 cartas`,
        popupText: '+4 HP',
        value: 4,
      }
    );
  }

  if (card.id === 'thoughtseize-echo') {
    if (targetSeat.hand.length === 0) {
      next = applyHpDelta(next, seatId, -2, card.name);
      return checkArenaWinner({
        ...next,
        log: [
          ...next.log,
          `👁️ ${card.name}: ${targetSeat.name} não tinha cartas na mão — ${seat.name} perdeu 2 de vida.`,
        ],
      });
    }
    if (seatId === 'PLAYER') {
      return {
        ...next,
        pendingHandReveal: {
          id: `hr_${next.nextInstanceSeq}`,
          viewerSeatId: seatId,
          targetSeatId,
          sourceCardName: card.name,
          action: 'DISCARD_NONLAND',
          optional: false,
          lifeLossOnPick: 2,
        },
        log: [
          ...next.log,
          `👁️ ${card.name}: ${targetSeat.name} revelou a mão (${targetSeat.hand.length} carta(s)) para ${seat.name} escolher.`,
        ],
      };
    }
    const nonLandIdx = targetSeat.hand.findIndex((h) => {
      const c = CARDS_BY_ID.get(extractCardId(h));
      return c && c.type !== 'LAND';
    });
    const pickIdx = nonLandIdx >= 0 ? nonLandIdx : 0;
    const discarded = targetSeat.hand[pickIdx];
    const discCard = CARDS_BY_ID.get(extractCardId(discarded));
    const afterLoss = applyHpDelta(next, seatId, -2, card.name);
    const curTarget = afterLoss.seats[targetSeatId];
    return checkArenaWinner(
      emitEvent(
        {
          ...afterLoss,
          seats: {
            ...afterLoss.seats,
            [targetSeatId]: {
              ...curTarget,
              hand: [
                ...curTarget.hand.slice(0, pickIdx),
                ...curTarget.hand.slice(pickIdx + 1),
              ],
              graveyard: [...curTarget.graveyard, extractCardId(discarded)],
            },
          },
          log: [
            ...afterLoss.log,
            `🌑 ${card.name}: ${curTarget.name} descartou ${discCard?.name ?? 'carta'} e ${seat.name} perdeu 2 HP.`,
          ],
        },
        {
          type: 'LIFE_CHANGE',
          seatId,
          targetSeatId: seatId,
          cardId: card.id,
          label: `${card.name}: descarte + -2 HP`,
          popupText: '-2 HP',
          value: -2,
        }
      )
    );
  }

  // Draw spells (Official Brainstorm: draw 3, put 2 back on top of library; Opt/Consider/Ponder: draw 1)
  if (card.id === 'brainstorm') {
    const beforeDeck = next.seats[seatId].deck.length;
    const afterDraw = drawFromSeat(next.seats[seatId], 3);
    const drawnQty = Math.max(0, beforeDeck - afterDraw.deck.length);
    const putBackCount = Math.min(2, afterDraw.hand.length);
    const putBack = afterDraw.hand.slice(-putBackCount);
    const keptHand = afterDraw.hand.slice(0, afterDraw.hand.length - putBackCount);
    const updated = {
      ...afterDraw,
      hand: keptHand,
      deck: [...putBack, ...afterDraw.deck],
    };
    let bsState: ArenaDuelState = {
      ...next,
      seats: { ...next.seats, [seatId]: updated },
      log: [
        ...next.log,
        `🧠 ${seat.name} resolveu Brainstorm: comprou ${drawnQty} cartas e devolveu ${putBackCount} ao topo do grimório.`,
      ],
    };
    if (drawnQty > 0) {
      bsState = applySheoldredOnDraw(bsState, seatId, drawnQty);
    }
    return checkArenaWinner(bsState);
  }

  // Universal Oracle Instant/Sorcery & Modal Spell Resolution (Scryfall / Dynamic / Set Cards)
  if (
    card.id !== 'opt' &&
    card.id !== 'consider' &&
    card.id !== 'ponder-scroll' &&
    card.id !== 'brainstorm'
  ) {
    const modes = parseOracleSpellModes(card);
    if (modes.length > 0) {
      let chosenMode =
        item.chosenModeIndex !== undefined && modes[item.chosenModeIndex]
          ? modes[item.chosenModeIndex]
          : modes[0];
      if (item.chosenModeIndex === undefined && modes.length >= 2) {
        const hasEnemyOnStack = next.stack.some(
          (s) => s.controller !== seatId && !s.countered
        );
        const enemies = getEnemySeatIds(next, seatId);
        const enemyHasArtifact = enemies.some((eid) =>
          next.seats[eid].battlefield.some(
            (p) => !p.isToken && CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'ARTIFACT'
          )
        );
        const myHasCreature = next.seats[seatId].battlefield.some((p) =>
          isPermanentCurrentlyCreature(next, p)
        );

        const counterMode = modes.find((m) =>
          m.actions.some((a) => a.kind === 'COUNTER_SPELL')
        );
        const artifactMode = modes.find((m) =>
          m.actions.some((a) => a.kind === 'DESTROY_ARTIFACT')
        );
        const pumpMode = modes.find((m) =>
          m.actions.some((a) => a.kind === 'PUMP_CREATURE')
        );
        const nonCounterMode = modes.find(
          (m) => !m.actions.some((a) => a.kind === 'COUNTER_SPELL')
        );

        if (counterMode && hasEnemyOnStack) {
          chosenMode = counterMode;
        } else if (counterMode && !hasEnemyOnStack && nonCounterMode) {
          chosenMode = nonCounterMode;
        } else if (artifactMode && enemyHasArtifact && !myHasCreature) {
          chosenMode = artifactMode;
        } else if (pumpMode && myHasCreature) {
          chosenMode = pumpMode;
        } else if (artifactMode && enemyHasArtifact) {
          chosenMode = artifactMode;
        }
      }

      return checkArenaWinner(
        executeOracleActions(next, seatId, card, chosenMode.actions, {
          target: item.target,
          xValue: item.xValue,
          labelPrefix: `[${card.name}${modes.length >= 2 ? ` · ${chosenMode.label}` : ''}]`,
        })
      );
    }
  }

  // Interactive Scry 1 / Surveil 1 for Opt / Consider when cast by human PLAYER
  if ((card.id === 'opt' || card.id === 'consider') && seatId === 'PLAYER' && next.seats[seatId].deck.length > 0) {
    const isSurveil = card.id === 'consider';
    const topCard = next.seats[seatId].deck[0];
    return {
      ...next,
      pendingScry: {
        id: `scry_${next.nextInstanceSeq}`,
        seatId,
        sourceCardName: card.name,
        kind: isSurveil ? 'SURVEIL' : 'SCRY',
        cardIds: [topCard],
        drawAfter: 1,
      },
      log: [
        ...next.log,
        `🔮 ${seat.name} conjurou ${card.name}: escolha Topo ou ${isSurveil ? 'Cemitério' : 'Fundo'} (e depois compra 1).`,
      ],
    };
  }

  const isKnownDrawSpell =
    card.id === 'opt' ||
    card.id === 'consider' ||
    card.id === 'ponder-scroll' ||
    card.id === 'divination' ||
    (card.rulesId === 'DRAW_3_PUT_2_TOP' && !getDynamicCardRecord(card.id));

  if (!isKnownDrawSpell && next.rulesMode === 'OFFICIAL_MTG') {
    return {
      ...next,
      log: [...next.log, `✨ ${seat.name} resolveu ${card.name}.`],
    };
  }

  const drawCount =
    card.id === 'opt' || card.id === 'consider' || card.id === 'ponder-scroll'
      ? 1
      : 2;
  const beforeDeck = next.seats[seatId].deck.length;
  const updated = drawFromSeat(next.seats[seatId], drawCount);
  const drawnQty = Math.max(0, beforeDeck - updated.deck.length);
  let drawnState: ArenaDuelState = {
    ...next,
    seats: { ...next.seats, [seatId]: updated },
    log: [
      ...next.log,
      `🧠 ${seat.name} resolveu ${card.name} e comprou ${drawnQty} carta(s).`,
    ],
  };
  if (drawnQty > 0) {
    drawnState = applySheoldredOnDraw(drawnState, seatId, drawnQty);
  }
  return checkArenaWinner(drawnState);
}

/**
 * Convenience synchronous cast (pushes to Stack and resolves top immediately — used by AI & unit tests).
 */
export function arenaCastSpell(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string,
  target?: ArenaTarget
): ArenaDuelState {
  const pushed = arenaPushSpellToStack(state, seatId, cardInstanceId, target);
  if (pushed === state) return state;
  return arenaResolveTopOfStack(pushed);
}

function arenaTutorBasicLands(
  state: ArenaDuelState,
  seatId: SeatId,
  count: number,
  onlyBasic = true
): ArenaDuelState {
  const seat = state.seats[seatId];
  const deck = [...seat.deck];
  const added: ArenaPermanent[] = [];
  let seq = state.nextInstanceSeq;
  const basicIds = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);

  for (let i = 0; i < count; i += 1) {
    const idx = deck.findIndex((id) => {
      const cid = extractCardId(id);
      if (onlyBasic) return basicIds.has(cid);
      return CARDS_BY_ID.get(cid)?.type === 'LAND';
    });
    if (idx < 0) break;
    const picked = deck.splice(idx, 1)[0];
    added.push({
      instanceId: `ap_${seatId.toLowerCase()}_${seq++}`,
      cardId: extractCardId(picked),
      controller: seatId,
      tapped: true,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    });
  }

  if (added.length === 0) return state;
  return {
    ...state,
    nextInstanceSeq: seq,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        deck,
        battlefield: [...seat.battlefield, ...added],
      },
    },
    log: [
      ...state.log,
      `🌲 ${seat.name} buscou ${added.length} terreno(s)${onlyBasic ? ' básico(s)' : ''} para o campo.`,
    ],
  };
}

export function arenaSpendMugic(
  state: ArenaDuelState,
  seatId: SeatId,
  ability: MugicAbility,
  target?: ArenaTarget
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (seat.mugicCharges < 1) return state;

  const base: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: { ...seat, mugicCharges: seat.mugicCharges - 1 },
    },
  };

  if (ability === 'HEAL') {
    const healed = applyHpDelta(base, seatId, 3, 'Mugic HEAL');
    return emitEvent(
      {
        ...healed,
        log: [...healed.log, `🎵 [Mugic HEAL] ${seat.name} recuperou +3 HP!`],
      },
      {
        type: 'LIFE_CHANGE',
        seatId,
        targetSeatId: seatId,
        label: `${seat.name} (Mugic HEAL) ganhou +3 HP`,
        popupText: '+3 HP',
        value: 3,
      }
    );
  }

  if (ability === 'PUMP') {
    const host =
      (target?.permanentId
        ? base.seats[seatId].battlefield.find(
            (p) => p.instanceId === target.permanentId
          )
        : undefined) ??
      base.seats[seatId].battlefield.find(
        (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'CREATURE'
      );
    if (!host) return state;
    return {
      ...base,
      seats: {
        ...base.seats,
        [seatId]: {
          ...base.seats[seatId],
          battlefield: base.seats[seatId].battlefield.map((p) =>
            p.instanceId === host.instanceId
              ? {
                  ...p,
                  tempPowerMod: p.tempPowerMod + 2,
                  tempToughnessMod: p.tempToughnessMod + 2,
                }
              : p
          ),
        },
      },
      log: [
        ...base.log,
        `🎵 [Mugic PUMP] ${seat.name} fortaleceu ${CARDS_BY_ID.get(host.cardId)?.name ?? 'criatura'} (+2/+2)!`,
      ],
    };
  }

  const enemies = getEnemySeatIds(base, seatId);
  const tSeatId =
    target?.seatId && !base.seats[target.seatId]?.eliminated
      ? target.seatId
      : enemies[0];
  if (!tSeatId) return state;
  const tSeat = base.seats[tSeatId];
  const tPerm = target?.permanentId
    ? tSeat.battlefield.find((p) => p.instanceId === target.permanentId)
    : undefined;

  if (tPerm) {
    const st = arenaGetEffectiveStats(base, tPerm);
    const logged = {
      ...base,
      log: [
        ...base.log,
        `🎵 [Mugic PING] ${seat.name} causou 2 de dano em ${CARDS_BY_ID.get(tPerm.cardId)?.name ?? 'criatura'}!`,
      ],
    };
    if (2 >= st.toughness) {
      return killArenaCreature(logged, tSeatId, tPerm.instanceId, 'Mugic PING');
    }
    return {
      ...logged,
      seats: {
        ...logged.seats,
        [tSeatId]: {
          ...tSeat,
          battlefield: tSeat.battlefield.map((p) =>
            p.instanceId === tPerm.instanceId
              ? { ...p, tempToughnessMod: p.tempToughnessMod - 2 }
              : p
          ),
        },
      },
    };
  }

  const pinged = applyHpDelta(base, tSeatId, -2, 'Mugic PING');
  return checkArenaWinner(
    emitEvent(
      {
        ...pinged,
        log: [
          ...pinged.log,
          `🎵 [Mugic PING] ${seat.name} causou 2 de dano direto em ${tSeat.name}!`,
        ],
      },
      {
        type: 'LIFE_CHANGE',
        seatId,
        targetSeatId: tSeatId,
        label: `${seat.name} (Mugic PING) em ${tSeat.name} (-2 HP)`,
        popupText: '-2 HP',
        value: -2,
      }
    )
  );
}

export function arenaActivateAbility(
  state: ArenaDuelState,
  seatId: SeatId,
  permanentInstanceId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permanentInstanceId);
  const card = perm ? CARDS_BY_ID.get(extractCardId(perm.cardId)) : undefined;
  if (
    !perm ||
    !card ||
    card.rulesId !== 'PAY_R_PLUS_1_0' ||
    seat.manaPool.R < 1
  ) {
    return state;
  }
  return emitEvent(
    {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: { ...seat.manaPool, R: seat.manaPool.R - 1 },
          battlefield: seat.battlefield.map((p) =>
            p.instanceId === permanentInstanceId
              ? { ...p, tempPowerMod: p.tempPowerMod + 1 }
              : p
          ),
        },
      },
      log: [...state.log, `🔥 ${seat.name} pagou {R}: ${card.name} ganhou +1/+0!`],
    },
    {
      type: 'ABILITY_ACTIVATED',
      seatId,
      sourcePermId: permanentInstanceId,
      cardId: card.id,
      label: `🔥 ${seat.name} ativou ${card.name} ({R}: +1/+0)`,
      popupText: '+1/+0',
    }
  );
}

export function arenaMulligan(
  state: ArenaDuelState,
  rng: () => number = Math.random
): ArenaDuelState {
  const p = state.seats.PLAYER;
  if (
    state.turn !== 1 ||
    state.activeSeatId !== 'PLAYER' ||
    p.landsPlayedThisTurn > 0 ||
    p.battlefield.length > 0
  ) {
    return state;
  }
  const combined = shuffle([...p.deck, ...p.hand], rng);
  const refreshed = drawFromSeat({ ...p, deck: combined, hand: [] }, 7);
  return {
    ...state,
    seats: { ...state.seats, PLAYER: refreshed },
    log: [...state.log, '🔄 Mulligan executado: 7 novas cartas compradas!'],
  };
}

/**
 * Official Ghostly Prison / Propaganda attack tax: {N} per attacking creature.
 * Stacks additively for each taxing permanent the defender controls.
 */
export function getAttackTaxPerCreature(
  state: ArenaDuelState,
  defenderSeatId: SeatId
): number {
  const def = state.seats[defenderSeatId];
  if (!def) return 0;
  let tax = 0;
  for (const p of def.battlefield) {
    const c = getArenaPermanentCardDef(p);
    if (!c) continue;
    const oracle = getFullOracleText(c);
    const low = oracle.toLowerCase();
    const m =
      low.match(/can't attack you[^.]*?(?:pay|pays|paying)\s*\{(\d+)\}/i) ??
      low.match(/não (?:podem|pode) atacar você[^.]*?\{(\d+)\}/i);
    if (m) {
      tax += Number.parseInt(m[1], 10) || 0;
    } else if (
      /ghostly prison|propaganda/.test(low) &&
      /can't attack you|não pode ser atacado/.test(low)
    ) {
      tax += 2;
    }
  }
  return tax;
}

export function arenaDeclareAttackers(
  state: ArenaDuelState,
  attackerIds: string[],
  defenderSeatId: SeatId
): ArenaDuelState {
  if (state.winnerTeam) return state;
  let active = state.seats[state.activeSeatId];
  const n03Rank = getSeatModifierRank(
    state.towerModifiers,
    state.activeSeatId,
    'N03',
    state.turn
  );
  const maxAttackers = n03Rank > 0 ? Math.max(1, 4 - n03Rank) : 99;
  let valid = attackerIds
    .filter((id) => {
      const p = active.battlefield.find((x) => x.instanceId === id);
      return p ? arenaCanAttack(p, state) : false;
    })
    .slice(0, maxAttackers);

  const taxNotes: string[] = [];
  const attackTax = getAttackTaxPerCreature(state, defenderSeatId);
  if (attackTax > 0 && valid.length > 0 && !state.seats[defenderSeatId]?.eliminated) {
    const attackerSeatId = state.activeSeatId;
    const maxCount = valid.length;
    let chosenState: ArenaDuelState | null = null;
    let chosenCount = 0;
    // Try the largest affordable attacker count first, tapping only the mana sources
    // needed for it (respects multi-mana sources like Sol Ring producing {C}{C}).
    for (let count = maxCount; count >= 1; count -= 1) {
      const stub: CardDef = {
        ...makeCostStub('attack_tax', `{${attackTax * count}}`),
        type: 'CREATURE',
      };
      let working = state;
      if (arenaCanPayMana(working.seats[attackerSeatId].manaPool, stub, working) === null) {
        const sources = working.seats[attackerSeatId].battlefield.filter(
          (p) => !valid.includes(p.instanceId) && arenaCanTapMana(working, p)
        );
        for (const source of sources) {
          working = arenaTapMana(working, attackerSeatId, source.instanceId);
          if (arenaCanPayMana(working.seats[attackerSeatId].manaPool, stub, working) !== null) {
            break;
          }
        }
      }
      const paidPool = arenaCanPayMana(working.seats[attackerSeatId].manaPool, stub, working);
      if (paidPool) {
        chosenState = {
          ...working,
          seats: {
            ...working.seats,
            [attackerSeatId]: {
              ...working.seats[attackerSeatId],
              manaPool: paidPool,
            },
          },
        };
        chosenCount = count;
        break;
      }
    }
    if (chosenCount < maxCount) {
      taxNotes.push(
        `⚠️ [Ghostly Prison] ${active.name} não tem mana para taxar ${maxCount} atacante(s) — apenas ${chosenCount} atacou(aram).`
      );
    }
    if (chosenCount > 0 && chosenState) {
      state = chosenState;
      active = state.seats[attackerSeatId];
      valid = valid.slice(0, chosenCount);
      taxNotes.push(
        `💰 [Ghostly Prison] ${active.name} pagou {${attackTax * chosenCount}} para atacar (${attackTax} por criatura).`
      );
    } else {
      valid = [];
    }
  }

  if (valid.length === 0 || state.seats[defenderSeatId]?.eliminated) {
    return {
      ...state,
      phase: 'MAIN_2',
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
      log: [...state.log, ...taxNotes, `🛡️ ${active.name} pulou o combate.`],
    };
  }

  const p06Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'P06', state.turn);
  const p11Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'P11', state.turn);
  const p13Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'P13', state.turn);
  const p14Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'P14', state.turn);
  const n11Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'N11', state.turn);
  const n17Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'N17', state.turn);

  const p06Set = new Set(valid.slice(0, p06Rank));
  const p11Set = new Set(valid.slice(0, p11Rank));
  const p13Set = new Set(valid.slice(0, p13Rank));
  const p14Set = new Set(valid.slice(0, p14Rank));
  const n11Set = new Set(valid.slice(0, n11Rank));

  const nextBf = active.battlefield.map((p) => {
    if (!valid.includes(p.instanceId)) return p;
    const hasVig = arenaHasKeyword(p, 'vigilance') || p11Set.has(p.instanceId);
    const extraKw = [...(p.tempKeywords ?? [])];
    if (p13Set.has(p.instanceId)) extraKw.push('Trample');
    if (p14Set.has(p.instanceId)) extraKw.push('Lifelink');
    const powerDelta = (p06Set.has(p.instanceId) ? 1 : 0) - (n11Set.has(p.instanceId) ? 1 : 0);
    return {
      ...p,
      tapped: !hasVig,
      tempPowerMod: p.tempPowerMod + powerDelta,
      tempKeywords: extraKw.length > 0 ? extraKw : p.tempKeywords,
    };
  });

  let next: ArenaDuelState = emitEvent(
    {
      ...state,
      phase: 'COMBAT_DECLARE_BLOCKERS',
      seats: {
        ...state.seats,
        [state.activeSeatId]: { ...active, battlefield: nextBf },
      },
      combat: {
        defenderSeatId,
        attackers: valid,
        blockers: [],
      },
      log: [
        ...state.log,
        ...taxNotes,
        `⚔️ ${active.name} atacou ${state.seats[defenderSeatId].name} com ${valid.length} criatura(s)!`,
      ],
    },
    {
      type: 'DECLARE_ATTACKERS',
      seatId: state.activeSeatId,
      targetSeatId: defenderSeatId,
      sourcePermId: valid[0],
      label: `⚔️ ${active.name} atacou ${state.seats[defenderSeatId].name} (${valid.length})`,
      popupText: `ATK ×${valid.length}`,
    }
  );

  // Tower Modifier N17 — Pedágio de Sangue (1x/combate ao atacar, perde 1/2/3 vida, para em 1)
  if (n17Rank > 0 && valid.length > 0) {
    const curLife = next.seats[state.activeSeatId].life;
    const loss = Math.min(n17Rank, Math.max(0, curLife - 1));
    if (loss > 0) {
      next = applyHpDelta(next, state.activeSeatId, -loss, 'N17 Pedágio de Sangue');
    }
  }

  // AUTOMATIC ATTACK TRIGGERS
  for (const aid of valid) {
    const perm = next.seats[state.activeSeatId].battlefield.find(
      (p) => p.instanceId === aid
    );
    if (!perm) continue;
    const def = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (def) {
      const mobCount = getMobilizeCount(def);
      for (let m = 0; m < mobCount; m += 1) {
        const beforeIds = new Set(
          next.seats[state.activeSeatId].battlefield.map((p) => p.instanceId)
        );
        next = arenaCreateToken(next, state.activeSeatId, 'SOLDIER');
        const createdIds = next.seats[state.activeSeatId].battlefield
          .filter((p) => !beforeIds.has(p.instanceId))
          .map((p) => p.instanceId);
        if (createdIds.length > 0) {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [state.activeSeatId]: {
                ...next.seats[state.activeSeatId],
                battlefield: next.seats[state.activeSeatId].battlefield.map((p) =>
                  createdIds.includes(p.instanceId)
                    ? { ...p, tapped: true, summoningSickness: false }
                    : p
                ),
              },
            },
            combat: {
              ...next.combat,
              attackers: [...next.combat.attackers, ...createdIds],
            },
            log: [
              ...next.log,
              `⚔️ [Mobilize] ${def.name} criou ${createdIds.length} ficha(s) Guerreiro 1/1 atacando!`,
            ],
          };
        }
      }
    }
    const card = perm ? CARDS_BY_ID.get(extractCardId(perm.cardId)) : undefined;
    if (!perm || !card) continue;

    if (card.rulesId === 'ATTACK_REVEAL_OPPONENT_TOP_LAND') {
      const defender = next.seats[defenderSeatId];
      if (defender && defender.deck.length > 0) {
        const topId = defender.deck[0];
        const topCard = CARDS_BY_ID.get(extractCardId(topId));
        if (topCard?.type === 'LAND') {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [defenderSeatId]: {
                ...defender,
                deck: defender.deck.slice(1),
                hand: [...defender.hand, topId],
              },
            },
          };
          next = pushTrigger(
            next,
            'ATTACK',
            card.name,
            active.name,
            `${defender.name} revelou ${topCard.name} (Terreno) e colocou na mão.`
          );
        } else {
          next = pushTrigger(
            next,
            'ATTACK',
            card.name,
            active.name,
            `${defender.name} revelou ${topCard?.name ?? 'carta'} (não é terreno).`
          );
        }
      }
    } else if (card.rulesId === 'ETB_OR_ATTACK_TUTOR_2_LANDS') {
      next = arenaTutorBasicLands(next, state.activeSeatId, 1, false);
      next = pushTrigger(
        next,
        'ATTACK',
        card.name,
        active.name,
        'Buscou 1 terreno ao atacar!'
      );
    } else if (card.rulesId === 'ETB_CREATE_TWO_ZOMBIES') {
      next = arenaCreateToken(next, state.activeSeatId, 'ZOMBIE');
      next = arenaCreateToken(next, state.activeSeatId, 'ZOMBIE');
      next = pushTrigger(
        next,
        'ATTACK',
        card.name,
        active.name,
        'Criou 2 fichas de Zumbi 2/2 ao atacar!'
      );
    } else if (
      /whenever you attack, for each opponent, create a 1\/1 white human soldier creature token/i.test(
        getFullOracleText(card)
      )
    ) {
      // Adeline, Resplendent Cathar: create a tapped attacking human soldier per opponent
      const enemyIds = getEnemySeatIds(next, state.activeSeatId);
      const mult = arenaTokenMultiplier(next, state.activeSeatId);
      const newTokens: ArenaPermanent[] = [];
      for (const _enemyId of enemyIds) {
        for (let i = 0; i < mult; i += 1) {
          newTokens.push({
            instanceId: `tok_adeline_${next.nextInstanceSeq + newTokens.length}_${Math.random().toString(36).slice(2, 6)}`,
            cardId: 'token-human-soldier',
            controller: state.activeSeatId,
            tapped: true,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            isToken: true,
            tokenName: 'Ficha Soldado Humano 1/1',
            tokenSubtype: 'Human Soldier',
            tokenPower: 1,
            tokenToughness: 1,
            tokenKeywords: [],
            counters: emptyCounters(),
          });
        }
      }
      if (newTokens.length > 0) {
        const attackingIds = newTokens
          .filter((_, idx) => enemyIds[Math.floor(idx / mult)] === defenderSeatId)
          .map((t) => t.instanceId);
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + newTokens.length,
          seats: {
            ...next.seats,
            [state.activeSeatId]: {
              ...next.seats[state.activeSeatId],
              battlefield: [
                ...next.seats[state.activeSeatId].battlefield,
                ...newTokens,
              ],
            },
          },
          combat: {
            ...next.combat,
            attackers: [...next.combat.attackers, ...attackingIds],
          },
          log: [
            ...next.log,
            `⚔️ [Adeline] ${active.name} criou ${newTokens.length} ficha(s) Soldado Humano 1/1 atacando!`,
          ],
        };
      }
    } else if (state.rulesMode !== 'OFFICIAL_MTG' && card.rulesId === 'WOTS_GIDEON_BLACKBLADE') {
      const targetId = valid.find((x) => x !== aid) ?? aid;
      next = addCounterToPermanent(next, state.activeSeatId, targetId, {
        plusOne: 1,
      });
      next = pushTrigger(
        next,
        'ATTACK',
        card.name,
        active.name,
        'Colocou marcador +1/+1 em uma criatura atacante!'
      );
    }
  }

  return next;
}

export function arenaAssignBlockers(
  state: ArenaDuelState,
  pairs: BlockerAssignment[]
): ArenaDuelState {
  if (state.winnerTeam || !state.combat.defenderSeatId) return state;
  const atkSeat = state.seats[state.activeSeatId];
  const defSeat = state.seats[state.combat.defenderSeatId];
  const used = new Set<string>();
  const valid: BlockerAssignment[] = [];

  for (const pair of pairs) {
    if (!state.combat.attackers.includes(pair.attackerId)) continue;
    if (used.has(pair.blockerId)) continue;
    const atk = atkSeat.battlefield.find(
      (p) => p.instanceId === pair.attackerId
    );
    const blk = defSeat.battlefield.find(
      (p) => p.instanceId === pair.blockerId
    );
    if (!atk || !blk || !arenaCanBlock(blk, atk, state)) continue;
    used.add(pair.blockerId);
    valid.push(pair);
  }

  // Official MTG Rule 702.111b (Menace / Ameaçar): can't be blocked except by 2+ creatures!
  const menaceRejectedLogs: string[] = [];
  const blockerCountByAtk = new Map<string, number>();
  for (const pair of valid) {
    blockerCountByAtk.set(
      pair.attackerId,
      (blockerCountByAtk.get(pair.attackerId) ?? 0) + 1
    );
  }
  const menaceSafeValid = valid.filter((pair) => {
    const atk = atkSeat.battlefield.find((p) => p.instanceId === pair.attackerId);
    if (!atk || !arenaHasKeyword(atk, 'menace')) return true;
    const cnt = blockerCountByAtk.get(pair.attackerId) ?? 0;
    if (cnt === 1) {
      const atkName =
        atk.tokenName ?? CARDS_BY_ID.get(extractCardId(atk.cardId))?.name ?? 'atacante';
      menaceRejectedLogs.push(
        `⚠️ ${atkName} tem Ameaçar (Menace) — não pode ser bloqueado por apenas 1 criatura!`
      );
      return false;
    }
    return true;
  });

  return {
    ...state,
    phase: 'COMBAT_DAMAGE',
    combat: { ...state.combat, blockers: menaceSafeValid },
    log: [
      ...state.log,
      ...menaceRejectedLogs,
      menaceSafeValid.length > 0
        ? `🛡️ ${defSeat.name} declarou ${menaceSafeValid.length} bloqueio(s).`
        : `⚡ ${defSeat.name} não bloqueou.`,
    ],
  };
}

export function arenaChooseSmartBlockers(
  state: ArenaDuelState,
  defenderSeatId: SeatId
): BlockerAssignment[] {
  const atkSeat = state.seats[state.activeSeatId];
  const defSeat = state.seats[defenderSeatId];
  if (!atkSeat || !defSeat) return [];

  const stars = state.difficulty;
  const isTactical = stars >= 3; // 3★+ respects Deathtouch, First Strike & Shield
  const isMaster = stars >= 5; // 5★–6★ prioritizes Lifelink/Trample/Commander threats

  const attackerThreatScore = (p: ArenaPermanent) => {
    const st = arenaGetEffectiveStats(state, p);
    let score = st.power * 10;
    if (isMaster) {
      if (arenaHasKeyword(p, 'trample')) score += 14;
      if (arenaHasKeyword(p, 'lifelink')) score += 12;
      if (arenaHasKeyword(p, 'deathtouch')) score += 8;
      if (
        atkSeat.commanderCardId &&
        extractCardId(p.cardId) === atkSeat.commanderCardId
      ) {
        score += 18;
      }
    }
    return score;
  };

  const attackers = state.combat.attackers
    .map((id) => atkSeat.battlefield.find((p) => p.instanceId === id))
    .filter((p): p is ArenaPermanent => Boolean(p))
    .sort((a, b) => attackerThreatScore(b) - attackerThreatScore(a));

  const blockers = defSeat.battlefield.filter(
    (p) => !p.tapped && isPermanentCurrentlyCreature(state, p)
  );
  const used = new Set<string>();
  const pairs: BlockerAssignment[] = [];
  const totalIncoming = attackers.reduce(
    (s, a) => s + arenaGetEffectiveStats(state, a).power,
    0
  );
  const emergency =
    totalIncoming >= defSeat.life || defSeat.life <= (isMaster ? 12 : 8);

  const canKillAttacker = (b: ArenaPermanent, a: ArenaPermanent): boolean => {
    const bSt = arenaGetEffectiveStats(state, b);
    const aSt = arenaGetEffectiveStats(state, a);
    if (isTactical && arenaHasKeyword(b, 'deathtouch') && bSt.power > 0) {
      return true;
    }
    return bSt.power >= aSt.toughness;
  };

  const blockerSurvives = (b: ArenaPermanent, a: ArenaPermanent): boolean => {
    const bSt = arenaGetEffectiveStats(state, b);
    const aSt = arenaGetEffectiveStats(state, a);
    if (isTactical && (b.counters?.shield ?? 0) > 0) return true;
    if (
      isTactical &&
      arenaHasKeyword(b, 'first strike') &&
      !arenaHasKeyword(a, 'first strike') &&
      canKillAttacker(b, a)
    ) {
      return true;
    }
    if (isTactical && arenaHasKeyword(a, 'deathtouch') && aSt.power > 0) {
      return false;
    }
    return bSt.toughness > aSt.power;
  };

  for (const atk of attackers) {
    const aSt = arenaGetEffectiveStats(state, atk);
    const legal = blockers.filter(
      (b) => !used.has(b.instanceId) && arenaCanBlock(b, atk, state)
    );
    if (legal.length === 0) continue;

    // Official MTG Rule 702.111b (Menace / Ameaçar): requires 2+ blockers
    if (arenaHasKeyword(atk, 'menace')) {
      if (legal.length < 2) continue;
      if (emergency || aSt.power >= 3) {
        const sorted = [...legal].sort(
          (a, b) =>
            arenaGetEffectiveStats(state, a).power -
            arenaGetEffectiveStats(state, b).power
        );
        used.add(sorted[0].instanceId);
        used.add(sorted[1].instanceId);
        pairs.push({ attackerId: atk.instanceId, blockerId: sorted[0].instanceId });
        pairs.push({ attackerId: atk.instanceId, blockerId: sorted[1].instanceId });
      }
      continue;
    }

    // 1. Free kill (respects First Strike, Shield & Deathtouch at 3★+)
    const freeKill = legal.find(
      (b) => canKillAttacker(b, atk) && blockerSurvives(b, atk)
    );
    if (freeKill) {
      used.add(freeKill.instanceId);
      pairs.push({ attackerId: atk.instanceId, blockerId: freeKill.instanceId });
      continue;
    }

    // 2. Profitable trade (Deathtouch / higher threat attacker / emergency)
    const trade = legal.find((b) => {
      const bSt = arenaGetEffectiveStats(state, b);
      const kills = canKillAttacker(b, atk);
      if (!kills) return false;
      if (isTactical && arenaHasKeyword(b, 'deathtouch') && aSt.power >= 3) {
        return true;
      }
      return aSt.power >= bSt.power || emergency;
    });
    if (trade) {
      used.add(trade.instanceId);
      pairs.push({ attackerId: atk.instanceId, blockerId: trade.instanceId });
      continue;
    }

    // 3. Emergency chump-block (or 1★–2★ basic block when low on HP)
    if (emergency && aSt.power >= 2) {
      // Pick the smallest blocker first at 3★+ to save key creatures
      const chump = isTactical
        ? [...legal].sort(
            (a, b) =>
              arenaGetEffectiveStats(state, a).power -
              arenaGetEffectiveStats(state, b).power
          )[0]
        : legal[0];
      used.add(chump.instanceId);
      pairs.push({ attackerId: atk.instanceId, blockerId: chump.instanceId });
    }
  }

  return pairs;
}

function applyCombatDamageToPlayerTriggers(
  state: ArenaDuelState,
  atkSeatId: SeatId,
  defSeatId: SeatId,
  atk: ArenaPermanent,
  dmgDealt: number
): ArenaDuelState {
  if (dmgDealt <= 0) return state;
  let next = state;
  const atkSeat = next.seats[atkSeatId];
  const card = CARDS_BY_ID.get(extractCardId(atk.cardId));

  // Track Commander Damage automatically (Official Rule 903.10a: ONLY the specific Commander permanent!)
  if (atk.isCommander) {
    const defSeat = next.seats[defSeatId];
    const prevCmd = defSeat.commanderDamageTaken?.[atkSeatId] ?? 0;
    const totalCmd = prevCmd + dmgDealt;
    next = {
      ...next,
      seats: {
        ...next.seats,
        [defSeatId]: {
          ...defSeat,
          commanderDamageTaken: {
            ...defSeat.commanderDamageTaken,
            [atkSeatId]: totalCmd,
          },
        },
      },
    };
    next = pushTrigger(
      next,
      'COMMANDER',
      card?.name ?? 'Comandante',
      atkSeat.name,
      `Dano de Comandante em ${defSeat.name}: ${totalCmd}/21!`,
      {
        seatId: atkSeatId,
        sourcePermId: atk.instanceId,
        targetSeatId: defSeatId,
        popupText: `👑 CMD ${totalCmd}/21`,
      }
    );
  }

  if (card?.rulesId === 'WOTS_DREADHORDE_BUTCHER') {
    next = addCounterToPermanent(next, atkSeatId, atk.instanceId, { plusOne: 1 });
    next = pushTrigger(
      next,
      'COMBAT_DMG',
      card.name,
      atkSeat.name,
      'Ganhou marcador +1/+1 ao causar dano de combate!'
    );
  } else if (card?.rulesId === 'COMBAT_DAMAGE_TREASURE_AND_EXILE_PLAY') {
    next = addCounterToPermanent(next, atkSeatId, atk.instanceId, { charge: 1 });
    const curSeat = next.seats[atkSeatId];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [atkSeatId]: {
          ...curSeat,
          manaPool: { ...curSeat.manaPool, R: curSeat.manaPool.R + 1 },
        },
      },
    };
    next = pushTrigger(
      next,
      'COMBAT_DMG',
      card.name,
      atkSeat.name,
      'Criou Tesouro ({R}) + 1 marcador de Carga!'
    );
  }

  return next;
}

export function arenaResolveCombat(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam || !state.combat.defenderSeatId) {
    return {
      ...state,
      phase: 'MAIN_2',
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
    };
  }

  const atkSeatId = state.activeSeatId;
  const defSeatId = state.combat.defenderSeatId;
  let next = state;
  const deaths: Array<{ seatId: SeatId; instanceId: string; reason: string }> =
    [];

  // Official Rule 509.1f: a blocker can be assigned to only ONE attacker unless an
  // ability explicitly allows multi-blocking. The assignment layer already enforces
  // this, but resolve defensively so a stale/duplicated assignment can never deal
  // redundant damage to, or kill twice, the same blocker.
  const processedBlockers = new Set<string>();

  // Order combat resolution visually in 2 clear steps: First Strike creatures first, then Normal!
  const orderedAttackers = [...state.combat.attackers].sort((idA, idB) => {
    const permA = next.seats[atkSeatId].battlefield.find((p) => p.instanceId === idA);
    const permB = next.seats[atkSeatId].battlefield.find((p) => p.instanceId === idB);
    const fsA = permA && arenaHasKeyword(permA, 'first strike') ? 0 : 1;
    const fsB = permB && arenaHasKeyword(permB, 'first strike') ? 0 : 1;
    return fsA - fsB;
  });

  for (const atkId of orderedAttackers) {
    const atk = next.seats[atkSeatId].battlefield.find(
      (p) => p.instanceId === atkId
    );
    if (!atk) continue;

    const aSt = arenaGetEffectiveStats(next, atk);
    const aCard = CARDS_BY_ID.get(extractCardId(atk.cardId));
    const aName = atk.isToken ? (atk.tokenName ?? 'Ficha') : (aCard?.name ?? 'Criatura');
    const aFirst = arenaHasKeyword(atk, 'first strike');
    const aTrample = arenaHasKeyword(atk, 'trample');
    const aLifelink = arenaHasKeyword(atk, 'lifelink');
    const aDeathtouch = arenaHasKeyword(atk, 'deathtouch');
    const isGideonOnOwnTurn =
      next.rulesMode === 'OFFICIAL_MTG' &&
      !atk.isToken &&
      extractCardId(atk.cardId) === 'gideon-blackblade' &&
      next.activeSeatId === atk.controller;

    const rawBlkIds = state.combat.blockers
      .filter((b) => b.attackerId === atkId)
      .map((b) => b.blockerId);
    const duplicateIds = rawBlkIds.filter((id) => processedBlockers.has(id));
    if (duplicateIds.length > 0) {
      const dupNames = duplicateIds.map((id) => {
        const p = next.seats[defSeatId].battlefield.find(
          (x) => x.instanceId === id
        );
        const d = p ? getArenaPermanentCardDef(p) : undefined;
        return d?.name ?? id;
      });
      next = {
        ...next,
        log: [
          ...next.log,
          `⚠️ [Combate] Bloqueador reutilizado ilegalmente foi deduplicado (Rule 509.1f): ${dupNames.join(', ')}.`,
        ],
      };
    }
    const blkIds = rawBlkIds.filter((id) => !processedBlockers.has(id));

    // Dovin, Hand of Control (-1) damage prevention
    if (
      atk.preventDamageUntilTurn !== undefined &&
      atk.preventDamageUntilTurn >= next.turn
    ) {
      next = {
        ...next,
        log: [
          ...next.log,
          `⚖️ [Dovin] Todo o dano de ${aName} foi prevenido!`,
        ],
      };
      continue;
    }

    if (blkIds.length === 0) {
      const defProtectedByLight =
        (next.seats[defSeatId].preventDamageUntilTurn ?? -1) >= next.turn;
      if (defProtectedByLight) {
        next = {
          ...next,
          log: [
            ...next.log,
            `✨ [Proteção] Dano de combate de ${aName} em ${next.seats[defSeatId].name} foi prevenido!`,
          ],
        };
      } else if (aSt.power > 0) {
        next = applyHpDelta(next, defSeatId, -aSt.power, `Combate: ${aName}`);
        if (aLifelink) {
          next = applyHpDelta(next, atkSeatId, aSt.power, `Vínculo com a Vida: ${aName}`);
        }
        next = emitEvent(
          {
            ...next,
            log: [
              ...next.log,
              `💥 ${aName} causou ${aSt.power} de dano em ${next.seats[defSeatId].name}!`,
              ...(aLifelink
                ? [
                    `💚 [Vínculo com a Vida] ${next.seats[atkSeatId].name} ganhou +${aSt.power} HP (${aName})!`,
                  ]
                : []),
            ],
          },
          {
            type: 'STRIKE_DAMAGE',
            seatId: atkSeatId,
            targetSeatId: defSeatId,
            sourcePermId: atk.instanceId,
            cardId: atk.cardId,
            label: `${aFirst ? '[Iniciativa] ' : ''}${aName} acertou ${next.seats[defSeatId].name} (-${aSt.power} HP)`,
            popupText: `-${aSt.power} HP`,
            value: -aSt.power,
            phaseStep: aFirst ? 'FIRST_STRIKE' : 'NORMAL',
            heavy: aSt.power >= 4,
          }
        );
        next = applyCombatDamageToPlayerTriggers(
          next,
          atkSeatId,
          defSeatId,
          atk,
          aSt.power
        );
      }
      continue;
    }

    let remDmg = aSt.power;
    let dmgToAtk = 0;
    let atkHitDeathtouch = false;

    let atkKilledFirst = false;
    for (let bIdx = 0; bIdx < blkIds.length; bIdx += 1) {
      const blkId = blkIds[bIdx];
      const isLastBlocker = bIdx === blkIds.length - 1;
      const blk = next.seats[defSeatId].battlefield.find(
        (p) => p.instanceId === blkId
      );
      if (!blk) continue;
      processedBlockers.add(blkId);
      const bSt = arenaGetEffectiveStats(next, blk);
      const bCard = CARDS_BY_ID.get(extractCardId(blk.cardId));
      const bName = blk.isToken ? (blk.tokenName ?? 'Ficha') : (bCard?.name ?? 'Bloqueador');
      const bFirst = arenaHasKeyword(blk, 'first strike');
      const bLifelink = arenaHasKeyword(blk, 'lifelink');
      const bDeathtouch = arenaHasKeyword(blk, 'deathtouch');
      const blkProtectedFromAtk = permProtectedFromPerm(blk, atk);
      const atkProtectedFromBlk = permProtectedFromPerm(atk, blk);

      next = {
        ...next,
        log: [
          ...next.log,
          `🛡️ ${bName} bloqueou ${aName}.`,
        ],
      };

      // Official MTG Rule 510.4 (First Strike): if blocker has First Strike and attacker does NOT,
      // blocker deals lethal damage first and attacker deals 0 damage (NO Trample, NO Commander dmg!) if it dies!
      const blockerStrikesFirst = bFirst && !aFirst;
      const blockerKillsAtkFirst =
        blockerStrikesFirst &&
        !isGideonOnOwnTurn &&
        !arenaHasKeyword(atk, 'indestructible') &&
        bSt.power > 0 &&
        (bDeathtouch || bSt.power >= aSt.toughness);

      if (blockerKillsAtkFirst) {
        atkKilledFirst = true;
        next = {
          ...next,
          log: [
            ...next.log,
            `⚡ [Iniciativa] ${bName} causou ${bSt.power} de dano em ${aName} antes do dano normal${bDeathtouch ? ' (Toque Mortífero)' : ''}!`,
          ],
        };
      }

      // Only assign minimum 1 deathtouch damage if attacker has Trample OR more blockers remain;
      // otherwise assign ALL remaining power so Lifelink heals the exact full damage dealt!
      const needed =
        aDeathtouch && (aTrample || !isLastBlocker)
          ? 1
          : !aTrample && isLastBlocker
            ? remDmg
            : bSt.toughness;
      const dealt = atkKilledFirst || blkProtectedFromAtk ? 0 : Math.min(remDmg, needed);
      remDmg = atkKilledFirst ? 0 : remDmg - dealt;

      if (dealt > 0) {
        next = emitEvent(next, {
          type: 'STRIKE_DAMAGE',
          seatId: atkSeatId,
          targetSeatId: defSeatId,
          sourcePermId: atk.instanceId,
          targetPermId: blk.instanceId,
          cardId: atk.cardId,
          label: `🛡️ ${bName} bloqueou ${aName} (-${dealt})`,
          popupText: `-${dealt}`,
          value: -dealt,
          phaseStep: aFirst ? 'FIRST_STRIKE' : 'NORMAL',
        });
        next = {
          ...next,
          log: [
            ...next.log,
            `💥 ${aName} causou ${dealt} de dano em ${bName}${aDeathtouch ? ' (Toque Mortífero)' : ''}!`,
          ],
        };
      }

      const blkDies =
        dealt > 0 &&
        !arenaHasKeyword(blk, 'indestructible') &&
        (aDeathtouch || dealt >= bSt.toughness);
      if (aLifelink && dealt > 0) {
        next = applyHpDelta(next, atkSeatId, dealt, `Vínculo com a Vida: ${aName}`);
        next = {
          ...next,
          log: [
            ...next.log,
            `💚 [Vínculo com a Vida] ${next.seats[atkSeatId].name} ganhou +${dealt} HP (${aName})!`,
          ],
        };
      }

      const strikesBack = !(aFirst && !bFirst && blkDies) && !atkProtectedFromBlk;
      if (strikesBack && bSt.power > 0) {
        if (!isGideonOnOwnTurn) {
          dmgToAtk += bSt.power;
          if (bDeathtouch) atkHitDeathtouch = true;
          if (!blockerKillsAtkFirst) {
            next = {
              ...next,
              log: [
                ...next.log,
                `💥 ${bName} causou ${bSt.power} de dano em ${aName}${bDeathtouch ? ' (Toque Mortífero)' : ''}!`,
              ],
            };
          }
          if (bLifelink) {
            next = applyHpDelta(next, defSeatId, bSt.power, `Vínculo com a Vida: ${bName}`);
            next = {
              ...next,
              log: [
                ...next.log,
                `💚 [Vínculo com a Vida] ${next.seats[defSeatId].name} ganhou +${bSt.power} HP (${bName})!`,
              ],
            };
          }
        }
      }

      if (blkDies) {
        deaths.push({
          seatId: defSeatId,
          instanceId: blk.instanceId,
          reason: `combate vs ${aName}`,
        });
      }
    }

    if (aTrample && !atkKilledFirst && remDmg > 0) {
      next = applyHpDelta(next, defSeatId, -remDmg, `Atropelar: ${aName}`);
      if (aLifelink) {
        next = applyHpDelta(next, atkSeatId, remDmg, `Vínculo com a Vida: ${aName}`);
      }
      next = emitEvent(
        {
          ...next,
          log: [
            ...next.log,
            `🦏 Atropelar! ${aName} atravessou ${remDmg} de dano em ${next.seats[defSeatId].name}!`,
          ],
        },
        {
          type: 'STRIKE_DAMAGE',
          seatId: atkSeatId,
          targetSeatId: defSeatId,
          sourcePermId: atk.instanceId,
          cardId: atk.cardId,
          label: `🦏 ${aName} atropelou ${next.seats[defSeatId].name} (-${remDmg} HP)`,
          popupText: `-${remDmg} HP`,
          value: -remDmg,
          phaseStep: aFirst ? 'FIRST_STRIKE' : 'NORMAL',
          heavy: remDmg >= 4,
        }
      );
      next = applyCombatDamageToPlayerTriggers(
        next,
        atkSeatId,
        defSeatId,
        atk,
        remDmg
      );
    }

    if (
      !isGideonOnOwnTurn &&
      !arenaHasKeyword(atk, 'indestructible') &&
      dmgToAtk > 0 &&
      (atkHitDeathtouch || dmgToAtk >= aSt.toughness)
    ) {
      deaths.push({
        seatId: atkSeatId,
        instanceId: atk.instanceId,
        reason: 'dano de combate',
      });
    }
  }

  // Simultaneous Combat State-Based Actions (Rule 704): resolve ALL creature deaths BEFORE checking winner!
  for (const d of deaths) {
    next = killArenaCreature(next, d.seatId, d.instanceId, d.reason, false, true);
  }

  return checkArenaWinner({
    ...next,
    phase: 'MAIN_2',
    combat: { defenderSeatId: null, attackers: [], blockers: [] },
  });
}

/**
 * Generic end-step triggers ("At the beginning of your end step, you lose N life
 * and draw a card", e.g. Georgiou, Terran Emperor). Runs for the seat ending its turn.
 */
function applyEndStepTriggers(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  if (!seat || seat.eliminated) return next;
  for (const perm of [...seat.battlefield]) {
    if (next.winnerTeam) break;
    const card = getArenaPermanentCardDef(perm);
    if (!card) continue;
    const trig = parseEndStepLoseDraw(card);
    if (!trig) continue;
    if (trig.lifeLoss > 0) {
      next = applyHpDelta(next, seatId, -trig.lifeLoss, card.name);
    }
    if (trig.draw > 0) {
      const beforeDeck = next.seats[seatId].deck.length;
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: drawFromSeat(next.seats[seatId], trig.draw),
        },
      };
      next = applySheoldredOnDraw(next, seatId, Math.min(trig.draw, beforeDeck));
    }
    if (trig.createTokensIfZeroLife > 0 && next.seats[seatId].life <= 0) {
      for (let i = 0; i < trig.createTokensIfZeroLife; i += 1) {
        next = arenaCreateToken(next, seatId, 'SOLDIER');
      }
    }
    next = pushTrigger(
      next,
      'END_STEP',
      card.name,
      seat.name,
      `Fim do turno: perdeu ${trig.lifeLoss} de vida e comprou ${trig.draw} carta(s).`
    );
  }
  return next;
}

export function arenaPassTurn(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam) return state;
  const withEndStep = applyEndStepTriggers(state, state.activeSeatId);
  if (withEndStep !== state) {
    state = withEndStep;
    if (state.winnerTeam) return state;
  }

  const cleanedSeats = { ...state.seats };
  const cleanupLogs: string[] = [];
  for (const sid of state.seatOrder) {
    const s = cleanedSeats[sid];
    let nextHand = s.hand;
    let nextGy = s.graveyard;
    // Official MTG Rule 514.1: Cleanup Step max hand size = 7 for active seat ending its turn
    if (
      state.rulesMode === 'OFFICIAL_MTG' &&
      sid === state.activeSeatId &&
      s.hand.length > 7
    ) {
      const excess = s.hand.length - 7;
      const dropped = s.hand.slice(-excess);
      nextHand = s.hand.slice(0, 7);
      nextGy = [...s.graveyard, ...dropped.map((h) => extractCardId(h))];
      cleanupLogs.push(
        `✋ [Limpeza · Regra 514.1] ${s.name} descartou ${excess} carta(s) para o limite de 7 na mão.`
      );
    }
    cleanedSeats[sid] = {
      ...s,
      manaPool: createEmptyManaPool(),
      hand: nextHand,
      graveyard: nextGy,
      battlefield: s.battlefield.map((p) => ({
        ...p,
        tempPowerMod: 0,
        tempToughnessMod: 0,
        tempKeywords: undefined,
        isCreatureUntilEndOfTurn: false,
        isCrewedThisTurn: false,
      })),
    };
  }

  const curIdx = state.seatOrder.indexOf(state.activeSeatId);
  let nextSeatId = state.activeSeatId;
  let wrappedTurn = false;

  for (let step = 1; step <= state.seatOrder.length; step += 1) {
    const idx = (curIdx + step) % state.seatOrder.length;
    if (state.seatOrder[idx] === state.startingSeatId) wrappedTurn = true;
    const candidate = state.seatOrder[idx];
    if (!cleanedSeats[candidate].eliminated) {
      nextSeatId = candidate;
      break;
    }
  }

  const nextTurn = wrappedTurn ? state.turn + 1 : state.turn;
  const activeSeat = cleanedSeats[nextSeatId];
  const drawQty = 1 + activeSeat.extraDrawPerTurn;

  // Official MTG Rule 704.5b: Drawing from an empty library loses the game
  // (unless controlling Jace, Wielder of Mysteries — wins the game instead!)
  if (state.rulesMode === 'OFFICIAL_MTG' && activeSeat.deck.length === 0 && drawQty > 0) {
    const hasJaceWin = activeSeat.battlefield.some(
      (p) => !p.isToken && extractCardId(p.cardId) === 'jace-wielder-of-mysteries'
    );
    if (hasJaceWin) {
      return {
        ...state,
        turn: nextTurn,
        activeSeatId: nextSeatId,
        seats: cleanedSeats,
        winnerTeam: activeSeat.teamId,
        log: [
          ...state.log,
          ...cleanupLogs,
          `🏆 [Jace, Manipulador de Mistérios] ${activeSeat.name} tentou comprar com grimório vazio e VENCEU o jogo!`,
        ],
      };
    }
    const deckOutLoss = -activeSeat.life;
    let deckOutState: ArenaDuelState = {
      ...state,
      turn: nextTurn,
      activeSeatId: nextSeatId,
      seats: {
        ...cleanedSeats,
        [nextSeatId]: { ...activeSeat, eliminated: true },
      },
      log: [
        ...state.log,
        ...cleanupLogs,
        `📚 [Regra 704.5b] ${activeSeat.name} tentou comprar com o grimório vazio e perdeu o jogo!`,
      ],
    };
    if (deckOutLoss < 0) {
      deckOutState = applyHpDelta(deckOutState, nextSeatId, deckOutLoss, 'Regra 704.5b (Grimório Vazio)');
    }
    return checkArenaWinner(deckOutState);
  }

  const stunLogs: string[] = [];
  let refreshedSeat = drawFromSeat(
    {
      ...activeSeat,
      landsPlayedThisTurn: 0,
      battlefield: activeSeat.battlefield.map((p) => {
        const stunCount = p.counters?.stun ?? 0;
        if (p.tapped && stunCount > 0) {
          const pName =
            p.tokenName ?? CARDS_BY_ID.get(extractCardId(p.cardId))?.name ?? 'Criatura';
          stunLogs.push(
            `💫 [Atordoamento] ${pName} removeu 1 marcador de atordoamento e permaneceu virada.`
          );
          return {
            ...p,
            tapped: true,
            summoningSickness: false,
            counters: normalizeCounters({
              ...p.counters,
              stun: Math.max(0, stunCount - 1),
            }),
          };
        }
        return {
          ...p,
          tapped: false,
          summoningSickness: false,
        };
      }),
    },
    drawQty
  );

  const logs = [
    ...state.log,
    ...cleanupLogs,
    `--- Turno ${nextTurn} · Vez de ${refreshedSeat.name} ---`,
    ...stunLogs,
  ];

  if (refreshedSeat.avatarGearId === 'gear-aether-core' && nextTurn === 2) {
    refreshedSeat = {
      ...refreshedSeat,
      manaPool: { ...refreshedSeat.manaPool, C: refreshedSeat.manaPool.C + 2 },
    };
    logs.push(
      `[BattleGear] Núcleo de Éter concedeu {C}{C} para ${refreshedSeat.name}!`
    );
  }

  if (drawQty > 1) {
    logs.push(`🌑 [Aura 6★] ${refreshedSeat.name} comprou ${drawQty} cartas!`);
  }

  cleanedSeats[nextSeatId] = refreshedSeat;

  let turnedState: ArenaDuelState = emitEvent(
    {
      ...state,
      turn: nextTurn,
      activeSeatId: nextSeatId,
      phase: 'MAIN_1',
      seats: cleanedSeats,
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
      turnFlags: {
        firstInstantCast: false,
        creaturesDiedThisTurn: false,
        revoltActiveThisTurn: false,
      },
      highlights: wrappedTurn
        ? {
            ...state.highlights,
            lastRoundSummary: {
              turn: state.turn,
              damageDealt: state.highlights.damageDealtByPlayer,
              triggersFired: state.highlights.triggersFired,
              eliminations: state.highlights.eliminations,
            },
          }
        : state.highlights,
      log: logs,
    },
    {
      type: 'PHASE_CHANGE',
      seatId: nextSeatId,
      label: `Turno ${nextTurn} · ${refreshedSeat.name}`,
      popupText: `T${nextTurn}`,
    }
  );

  // Official Sheoldred, the Apocalypse triggered ability on draw step:
  for (const sid of turnedState.seatOrder) {
    const holder = turnedState.seats[sid];
    if (!holder || holder.eliminated) continue;
    const sheoldredCount = holder.battlefield.filter(
      (p) => !p.isToken && extractCardId(p.cardId) === 'sheoldred-apocalypse'
    ).length;
    if (sheoldredCount === 0) continue;

    const delta = 2 * drawQty * sheoldredCount;
    if (sid === nextSeatId) {
      turnedState = applyHpDelta(turnedState, nextSeatId, delta, 'Sheoldred (compra)');
      turnedState = {
        ...turnedState,
        log: [
          ...turnedState.log,
          `🩸 [Sheoldred] ${turnedState.seats[nextSeatId].name} ganhou +${delta} HP ao comprar carta!`,
        ],
      };
    } else if (holder.teamId !== turnedState.seats[nextSeatId].teamId) {
      turnedState = applyHpDelta(turnedState, nextSeatId, -delta, 'Sheoldred (compra)');
      turnedState = {
        ...turnedState,
        log: [
          ...turnedState.log,
          `🩸 [Sheoldred] ${turnedState.seats[nextSeatId].name} perdeu ${delta} HP ao comprar carta!`,
        ],
      };
    }
  }

  const afterUpkeep = checkArenaWinner(applyUpkeepTriggers(turnedState, nextSeatId));
  // Apply Roguelike Tower Modifiers (Mid-match Slot 3 check at Turn 5 + Upkeep/End-step modifiers)
  let withTower = afterUpkeep;
  if (withTower.towerModifiers?.enabled && !withTower.winnerTeam) {
    withTower = {
      ...withTower,
      towerModifiers: { ...withTower.towerModifiers, usedThisTurn: {} },
    };

    const outSeatId = state.activeSeatId;
    const p23Rank = getSeatModifierRank(withTower.towerModifiers, outSeatId, 'P23', state.turn);
    if (p23Rank > 0) {
      let untapped = 0;
      const outSeat = withTower.seats[outSeatId];
      const nextBf = outSeat.battlefield.map((p) => {
        if (
          untapped < p23Rank &&
          p.tapped &&
          CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
        ) {
          untapped += 1;
          return { ...p, tapped: false };
        }
        return p;
      });
      if (untapped > 0) {
        withTower = {
          ...withTower,
          seats: { ...withTower.seats, [outSeatId]: { ...outSeat, battlefield: nextBf } },
          log: [
            ...withTower.log,
            `🌊 [P23 Maré Residual] ${outSeat.name} desvirou ${untapped} terreno(s) na etapa final.`,
          ],
        };
      }
    }
    const n10Rank = getSeatModifierRank(withTower.towerModifiers, outSeatId, 'N10', state.turn);
    if (n10Rank > 0) {
      const maxHand = Math.max(4, 7 - n10Rank);
      const outSeat = withTower.seats[outSeatId];
      if (outSeat.hand.length > maxHand) {
        const dropCount = outSeat.hand.length - maxHand;
        const dropped = outSeat.hand.slice(-dropCount);
        withTower = {
          ...withTower,
          seats: {
            ...withTower.seats,
            [outSeatId]: {
              ...outSeat,
              hand: outSeat.hand.slice(0, maxHand),
              graveyard: [...outSeat.graveyard, ...dropped.map((h) => extractCardId(h))],
            },
          },
          log: [
            ...withTower.log,
            `✋ [N10 Mão Apertada] ${outSeat.name} descartou ${dropCount} carta(s) (limite ${maxHand}).`,
          ],
        };
      }
    }

    // Slot 3 Unpredictable Mid-Match Anomaly Trigger (secret random turn 2..7!)
    const trigTurn = withTower.towerModifiers?.slot3TriggerTurn ?? 5;
    if (withTower.towerModifiers && !withTower.towerModifiers.slot3Triggered && withTower.turn >= trigTurn) {
      withTower = triggerTowerMidMatchAnomaly(withTower, `Gatilho surpresa no Turno ${withTower.turn}`);
    }

    const inSeatId = nextSeatId;
    const t = withTower.turn;
    const p10 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P10', t);
    if (p10 > 0) {
      withTower = applyHpDelta(withTower, inSeatId, p10, 'P10 Reserva de Vitalidade');
    }
    const n09 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'N09', t);
    if (n09 > 0) {
      const curHp = withTower.seats[inSeatId].life;
      const loss = Math.min(n09, Math.max(0, curHp - 1));
      if (loss > 0) {
        withTower = applyHpDelta(withTower, inSeatId, -loss, 'N09 Dreno de Manutenção');
      }
    }
    const n13 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'N13', t);
    if (n13 > 0) {
      const s = withTower.seats[inSeatId];
      const milled = s.deck.slice(0, n13);
      if (milled.length > 0) {
        withTower = {
          ...withTower,
          seats: {
            ...withTower.seats,
            [inSeatId]: {
              ...s,
              deck: s.deck.slice(milled.length),
              graveyard: [...s.graveyard, ...milled.map((h) => extractCardId(h))],
            },
          },
          log: [
            ...withTower.log,
            `📖 [N13 Fome do Grimório] ${s.name} triturou ${milled.length} carta(s).`,
          ],
        };
      }
    }
    const p04 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P04', t);
    if (p04 > 0) {
      const s = withTower.seats[inSeatId];
      if (s.deck.length >= 2) {
        withTower = {
          ...withTower,
          log: [...withTower.log, `🔮 [P04 Visão do Oráculo] ${s.name} fez Vidência ${p04}.`],
        };
      }
    }
    const p18 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P18', t);
    if (p18 > 0) {
      for (let i = 0; i < p18; i += 1) {
        withTower = arenaCreateToken(withTower, inSeatId, 'SOLDIER');
      }
    }
    const p15 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P15', t);
    if (p15 > 0) {
      const s = withTower.seats[inSeatId];
      const bestCol = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], s);
      withTower = {
        ...withTower,
        seats: {
          ...withTower.seats,
          [inSeatId]: {
            ...s,
            manaPool: { ...s.manaPool, [bestCol]: s.manaPool[bestCol] + p15 },
          },
        },
        log: [
          ...withTower.log,
          `💰 [P15 Mão de Tesouros] ${s.name} recebeu +${p15}{${bestCol}}!`,
        ],
      };
    }
    const n15 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'N15', t);
    if (n15 > 0) {
      const s = withTower.seats[inSeatId];
      const untappedLands = s.battlefield.filter(
        (p) => !p.tapped && CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
      );
      const keepTapped = Math.min(n15, Math.max(0, untappedLands.length - 1));
      if (keepTapped > 0) {
        const tapIds = new Set(untappedLands.slice(0, keepTapped).map((p) => p.instanceId));
        withTower = {
          ...withTower,
          seats: {
            ...withTower.seats,
            [inSeatId]: {
              ...s,
              battlefield: s.battlefield.map((p) =>
                tapIds.has(p.instanceId) ? { ...p, tapped: true } : p
              ),
            },
          },
          log: [
            ...withTower.log,
            `⛓️ [N15 Marcha Exaustiva] ${keepTapped} terreno(s) de ${s.name} não desviraram (mín. 1 livre).`,
          ],
        };
      }
    }
    const n22 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'N22', t);
    if (n22 > 0) {
      const s = withTower.seats[inSeatId];
      const dropQty = Math.max(0, Math.min(n22, s.hand.length - 1));
      if (dropQty > 0) {
        const dropped = s.hand.slice(-dropQty);
        withTower = {
          ...withTower,
          seats: {
            ...withTower.seats,
            [inSeatId]: {
              ...s,
              hand: s.hand.slice(0, s.hand.length - dropQty),
              graveyard: [...s.graveyard, ...dropped.map((h) => extractCardId(h))],
            },
          },
          log: [
            ...withTower.log,
            `🌫️ [N22 Névoa da Hesitação] ${s.name} descartou ${dropQty} carta(s) (piso 1).`,
          ],
        };
      }
    }
  }

  // Official MTG Saga Lore Counter progression (Rule 714.3b — Precombat Main / Upkeep)
  const sagasToAdvance = withTower.seats[nextSeatId].battlefield.filter((p) => {
    if (p.isToken) return false;
    const c = CARDS_BY_ID.get(extractCardId(p.cardId));
    if (!c) return false;
    if (p.isTransformed && isVorinclexTransformCard(c)) return true;
    return getPermanentSubtype(c) === 'SAGA';
  });

  for (const sagaPerm of sagasToAdvance) {
    const sagaCard = CARDS_BY_ID.get(extractCardId(sagaPerm.cardId));
    if (!sagaCard) continue;
    const curSeat = withTower.seats[nextSeatId];
    const livePerm = curSeat.battlefield.find((p) => p.instanceId === sagaPerm.instanceId);
    if (!livePerm) continue;

    // Special TDFC Saga back face: Vorinclex // A Grande Evolução (The Grand Evolution)
    if (livePerm.isTransformed && isVorinclexTransformCard(sagaCard)) {
      const nextLore = (livePerm.counters?.charge ?? 0) + 1;
      withTower = {
        ...withTower,
        seats: {
          ...withTower.seats,
          [nextSeatId]: {
            ...curSeat,
            battlefield: curSeat.battlefield.map((p) =>
              p.instanceId === sagaPerm.instanceId
                ? {
                    ...p,
                    counters: normalizeCounters({ ...p.counters, charge: nextLore }),
                  }
                : p
            ),
          },
        },
        log: [
          ...withTower.log,
          `📖 [A Grande Evolução] Capítulo ${formatRomanChapter(nextLore)}/III!`,
        ],
      };

      if (nextLore === 2) {
        // Chapter II: Distribute seven +1/+1 counters among creatures you control
        const s2 = withTower.seats[nextSeatId];
        const myCreatures = s2.battlefield.filter((p) =>
          isPermanentCurrentlyCreature(withTower, p)
        );
        if (myCreatures.length > 0) {
          const per = Math.floor(7 / myCreatures.length);
          let rem = 7 % myCreatures.length;
          const addMap = new Map<string, number>();
          for (const cr of myCreatures) {
            const add = per + (rem > 0 ? 1 : 0);
            if (rem > 0) rem -= 1;
            addMap.set(cr.instanceId, add);
          }
          withTower = {
            ...withTower,
            seats: {
              ...withTower.seats,
              [nextSeatId]: {
                ...s2,
                battlefield: s2.battlefield.map((p) =>
                  addMap.has(p.instanceId)
                    ? {
                        ...p,
                        counters: normalizeCounters({
                          ...p.counters,
                          plusOne: p.counters.plusOne + (addMap.get(p.instanceId) ?? 0),
                        }),
                      }
                    : p
                ),
              },
            },
            log: [
              ...withTower.log,
              `💚 [A Grande Evolução · Cap. II] Distribuiu 7 marcadores +1/+1 entre ${myCreatures.length} criatura(s)!`,
            ],
          };
        }
      } else if (nextLore >= 3) {
        // Chapter III: Exile this Saga, return front-face up (Vorinclex)
        const s3 = withTower.seats[nextSeatId];
        withTower = {
          ...withTower,
          seats: {
            ...withTower.seats,
            [nextSeatId]: {
              ...s3,
              battlefield: s3.battlefield.map((p) =>
                p.instanceId === sagaPerm.instanceId
                  ? {
                      ...p,
                      isTransformed: false,
                      summoningSickness: true,
                      counters: normalizeCounters({ ...p.counters, charge: 0 }),
                    }
                  : p
              ),
            },
          },
          log: [
            ...withTower.log,
            `⚔️ [A Grande Evolução · Cap. III] Criaturas ganharam Luta! A Saga foi exilada e retornou como Vorinclex (6/6)!`,
          ],
        };
      }
      continue;
    }

    const nextLore = (livePerm.counters?.charge ?? 0) + 1;
    const maxChap = getSagaMaxChapter(sagaCard);

    withTower = {
      ...withTower,
      seats: {
        ...withTower.seats,
        [nextSeatId]: {
          ...curSeat,
          battlefield: curSeat.battlefield.map((p) =>
            p.instanceId === sagaPerm.instanceId
              ? {
                  ...p,
                  counters: normalizeCounters({
                    ...p.counters,
                    charge: nextLore,
                  }),
                }
              : p
          ),
        },
      },
      log: [
        ...withTower.log,
        `📖 [Saga] ${sagaCard.name} avançou para Capítulo ${formatRomanChapter(nextLore)}/${formatRomanChapter(maxChap)}!`,
      ],
    };

    const chapters = parseSagaChapters(sagaCard).filter((c) => c.chapter === nextLore);
    for (const ch of chapters) {
      withTower = executeChapterOrEtbEffect(
        withTower,
        nextSeatId,
        sagaCard,
        ch.effectKind,
        ch.amount,
        `📖 [${sagaCard.name} · Cap. ${formatRomanChapter(nextLore)}]`,
        { tapped: ch.tapped, landSubtype: ch.landSubtype }
      );
    }

    // Rule 704.5s — Sacrifice Saga after final chapter resolves
    if (nextLore >= maxChap) {
      const postSeat = withTower.seats[nextSeatId];
      withTower = {
        ...withTower,
        seats: {
          ...withTower.seats,
          [nextSeatId]: {
            ...postSeat,
            battlefield: postSeat.battlefield.filter((p) => p.instanceId !== sagaPerm.instanceId),
            graveyard: [...postSeat.graveyard, sagaCard.id],
          },
        },
        log: [
          ...withTower.log,
          `📖 [Saga] ${sagaCard.name} concluiu o capítulo final (${formatRomanChapter(maxChap)}) e foi sacrificada.`,
        ],
      };
    }
  }

  const finalAfterUpkeep = checkArenaWinner(withTower);
  // If the newly active seat died on its own draw/upkeep step (e.g. Sheoldred) and game continues, advance!
  if (!finalAfterUpkeep.winnerTeam && finalAfterUpkeep.seats[nextSeatId]?.eliminated) {
    return arenaPassTurn(finalAfterUpkeep);
  }
  return finalAfterUpkeep;
}

/**
 * Interactive player activation for Tower Modifiers with manual triggers:
 * - P07 Brisa da Reciclagem: discard 1 -> draw 1 (up to rank×/turn)
 * - P09 Eco Raso: return 1 card with MV <= rank from graveyard to hand (1×/turn)
 * - P17 Pacto Favorável: pay 2 life -> +1 mana of needed color (up to rank×/turn)
 */
export function arenaActivateTowerModifier(
  state: ArenaDuelState,
  seatId: SeatId,
  modifierId: 'P07' | 'P09' | 'P17'
): ArenaDuelState {
  if (state.winnerTeam || !state.towerModifiers?.enabled) return state;
  if (state.activeSeatId !== seatId) return state;
  const rank = getSeatModifierRank(state.towerModifiers, seatId, modifierId, state.turn);
  if (rank === 0) return state;

  const used = state.towerModifiers.usedThisTurn[modifierId] ?? 0;
  const seat = state.seats[seatId];

  if (modifierId === 'P17') {
    if (used >= rank || seat.life <= 2) return state;
    const bestCol = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], seat);
    let next = applyHpDelta(state, seatId, -2, 'P17 Pacto Favorável');
    const cur = next.seats[seatId];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...cur,
          manaPool: { ...cur.manaPool, [bestCol]: cur.manaPool[bestCol] + 1 },
        },
      },
      towerModifiers: {
        ...next.towerModifiers!,
        usedThisTurn: { ...next.towerModifiers!.usedThisTurn, P17: used + 1 },
      },
      log: [...next.log, `🩸 [P17 Pacto Favorável] ${cur.name} pagou 2 vida e gerou {${bestCol}}!`],
    };
    return next;
  }

  if (modifierId === 'P07') {
    if (used >= rank || seat.hand.length === 0 || seat.deck.length === 0) return state;
    const dropped = seat.hand[seat.hand.length - 1];
    const afterDiscard = {
      ...seat,
      hand: seat.hand.slice(0, -1),
      graveyard: [...seat.graveyard, extractCardId(dropped)],
    };
    const afterDraw = drawFromSeat(afterDiscard, 1);
    return {
      ...state,
      seats: { ...state.seats, [seatId]: afterDraw },
      towerModifiers: {
        ...state.towerModifiers,
        usedThisTurn: { ...state.towerModifiers.usedThisTurn, P07: used + 1 },
      },
      log: [
        ...state.log,
        `🍃 [P07 Brisa da Reciclagem] ${seat.name} reciclou 1 carta da mão e comprou 1 nova!`,
      ],
    };
  }

  if (modifierId === 'P09') {
    if (used >= 1) return state;
    const gyIdx = seat.graveyard.findIndex((cid) => {
      const def = CARDS_BY_ID.get(extractCardId(cid));
      return def && def.type !== 'LAND' && def.cmc <= rank;
    });
    if (gyIdx < 0) return state;
    const recoveredId = seat.graveyard[gyIdx];
    const recoveredName = CARDS_BY_ID.get(extractCardId(recoveredId))?.name ?? recoveredId;
    return {
      ...state,
      nextInstanceSeq: state.nextInstanceSeq + 1,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          graveyard: seat.graveyard.filter((_, i) => i !== gyIdx),
          hand: [...seat.hand, `${extractCardId(recoveredId)}#eco_${state.nextInstanceSeq}`],
        },
      },
      towerModifiers: {
        ...state.towerModifiers,
        usedThisTurn: { ...state.towerModifiers.usedThisTurn, P09: used + 1 },
      },
      log: [
        ...state.log,
        `👻 [P09 Eco Raso] ${seat.name} recuperou ${recoveredName} (MV ≤ ${rank}) do cemitério!`,
      ],
    };
  }

  return state;
}


export function arenaRunAiSeatTurn(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seatId = state.activeSeatId;
  const seat = state.seats[seatId];
  if (!seat || seat.isHuman || seat.eliminated) return state;

  let next = state;

  // 1. Play 1 land
  const land = next.seats[seatId].hand.find(
    (id) => CARDS_BY_ID.get(extractCardId(id))?.type === 'LAND'
  );
  if (land) next = arenaPlayLand(next, seatId, land);

  // 2. Tap mana sources
  next = arenaAutoTapAll(next, seatId);

  // 2b. Cast Commander from Command Zone if affordable
  if (arenaCanCastCommander(next, seatId)) {
    next = arenaCastCommander(next, seatId);
  }

  // 3. Cast affordable spells
  const maxCasts = next.difficulty === 1 ? 1 : next.difficulty <= 3 ? 2 : 5;
  let casts = 0;
  while (!next.winnerTeam && casts < maxCasts) {
    const enemies = getEnemySeatIds(next, seatId);
    if (enemies.length === 0) break;
    const primaryTargetSeat = [...enemies].sort(
      (a, b) => next.seats[a].life - next.seats[b].life
    )[0];

    const castable = next.seats[seatId].hand.find((hid) => {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      if (!c || c.type === 'LAND') return false;
      return arenaCanPayMana(next.seats[seatId].manaPool, c, next) !== null;
    });

    if (!castable) break;
    const card = CARDS_BY_ID.get(extractCardId(castable))!;
    const enemyCreature = next.seats[primaryTargetSeat].battlefield.find(
      (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'CREATURE'
    );
    const updated = arenaCastSpell(next, seatId, castable, {
      seatId: primaryTargetSeat,
      permanentId:
        card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE' ||
        card.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4'
          ? enemyCreature?.instanceId
          : undefined,
    });
    if (updated === next) break;
    next = arenaAutoTapAll(updated, seatId);
    casts += 1;
  }

  if (next.winnerTeam) return next;

  // 4. Tactical Mugic
  const curSeat = next.seats[seatId];
  const enemiesNow = getEnemySeatIds(next, seatId);
  if (
    curSeat.mugicCharges > 0 &&
    enemiesNow.length > 0 &&
    next.difficulty >= 2
  ) {
    const lowTarget = [...enemiesNow].sort(
      (a, b) => next.seats[a].life - next.seats[b].life
    )[0];
    if (next.seats[lowTarget].life <= 2) {
      next = arenaSpendMugic(next, seatId, 'PING', { seatId: lowTarget });
    } else if (curSeat.life <= 10) {
      next = arenaSpendMugic(next, seatId, 'HEAL');
    } else if (
      curSeat.battlefield.some((p) => arenaCanAttack(p)) &&
      curSeat.mugicCharges >= 2
    ) {
      const atkHost = curSeat.battlefield.find((p) => arenaCanAttack(p));
      if (atkHost) {
        next = arenaSpendMugic(next, seatId, 'PUMP', {
          seatId,
          permanentId: atkHost.instanceId,
        });
      }
    }
  }
  if (next.winnerTeam) return next;

  // 4b. Equip artifacts before combat (spend available mana on real Equip costs)
  next = arenaAiAutoEquip(next, seatId);

  // 5. Combat
  const enemiesCombat = getEnemySeatIds(next, seatId);
  if (enemiesCombat.length > 0) {
    const targetDefSeat = [...enemiesCombat].sort(
      (a, b) => next.seats[a].life - next.seats[b].life
    )[0];
    const readyAttackers = next.seats[seatId].battlefield
      .filter(
        (p) =>
          arenaCanAttack(p, next) && arenaGetEffectiveStats(next, p).power > 0
      )
      .map((p) => p.instanceId);

    const chosenAttackers =
      next.difficulty === 1 ? readyAttackers.slice(0, 1) : readyAttackers;

    if (chosenAttackers.length > 0) {
      next = arenaDeclareAttackers(next, chosenAttackers, targetDefSeat);
      const blockers = arenaChooseSmartBlockers(next, targetDefSeat);
      next = arenaAssignBlockers(next, blockers);
      next = arenaResolveCombat(next);
    }
  }

  if (next.winnerTeam) return next;
  return arenaPassTurn(next);
}

export function arenaCanCastCommander(
  state: ArenaDuelState,
  seatId: SeatId
): boolean {
  if (state.winnerTeam || state.activeSeatId !== seatId) return false;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return false;
  const seat = state.seats[seatId];
  if (!seat.commanderCardId || !seat.commanderInZone) return false;
  const card = CARDS_BY_ID.get(seat.commanderCardId);
  if (!card) return false;
  return (
    arenaCanPayMana(seat.manaPool, card, state, seat.commanderTax) !== null
  );
}

export function arenaCastCommander(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  if (!arenaCanCastCommander(state, seatId)) return state;
  const seat = state.seats[seatId];
  const card = CARDS_BY_ID.get(seat.commanderCardId!)!;
  const nextPool = arenaCanPayMana(
    seat.manaPool,
    card,
    state,
    seat.commanderTax
  );
  if (!nextPool) return state;

  // Official MTG Rule 903.8: Commander casts MUST go onto The Stack (allows Counterspell / Ledger Shredder!)
  if (state.rulesMode === 'OFFICIAL_MTG') {
    const prevCastCount = state.turnFlags.spellsCastBySeat?.[seatId] ?? 0;
    const stackItem: StackItem = {
      id: `stk_cmd_${state.nextInstanceSeq}`,
      kind: 'COMMANDER',
      controller: seatId,
      cardId: card.id,
      cardName: card.name,
      description: `Comandante ${card.name} da Zona de Comando${
        seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
      }`,
    };
    return emitEvent(
      {
        ...state,
        nextInstanceSeq: state.nextInstanceSeq + 1,
        stack: [...state.stack, stackItem],
        seats: {
          ...state.seats,
          [seatId]: {
            ...seat,
            manaPool: nextPool,
            commanderInZone: false,
            commanderTax: seat.commanderTax + 2,
          },
        },
        turnFlags: {
          ...state.turnFlags,
          spellsCastBySeat: {
            ...(state.turnFlags.spellsCastBySeat ?? {}),
            [seatId]: prevCastCount + 1,
          },
        },
        log: [
          ...state.log,
          `📚 [Pilha] ${seat.name} colocou Comandante ${card.name} na pilha${
            seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
          }!`,
        ],
      },
      {
        type: 'SUMMON_COMMANDER',
        seatId,
        cardId: card.id,
        label: `👑 [Pilha] ${seat.name}: Comandante ${card.name}!`,
        popupText: '👑 COMANDANTE',
        heavy: true,
      }
    );
  }

  const hasHaste = card.keywords.some((k) => k.toLowerCase() === 'haste');
  const perm: ArenaPermanent = {
    instanceId: `ap_cmd_${seatId.toLowerCase()}_${state.nextInstanceSeq}`,
    cardId: card.id,
    controller: seatId,
    tapped: false,
    summoningSickness: !hasHaste,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
    isCommander: true,
  };

  const castState: ArenaDuelState = emitEvent(
    {
      ...state,
      nextInstanceSeq: state.nextInstanceSeq + 1,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: nextPool,
          commanderInZone: false,
          commanderTax: seat.commanderTax + 2,
          battlefield: [...seat.battlefield, perm],
        },
      },
      log: [
        ...state.log,
        `👑 ${seat.name} conjurou seu Comandante ${card.name} direto da Zona de Comando${
          seat.commanderTax > 0 ? ` (+${seat.commanderTax} taxa)` : ''
        }!`,
      ],
    },
    {
      type: 'SUMMON_COMMANDER',
      seatId,
      sourcePermId: perm.instanceId,
      cardId: card.id,
      label: `👑 ${seat.name} invocou Comandante ${card.name}!`,
      popupText: '👑 COMANDANTE',
      heavy: true,
    }
  );

  return applyEtbTriggers(castState, seatId, perm, card);
}

export function arenaAdvanceUntilPlayerTurn(
  state: ArenaDuelState
): ArenaDuelState {
  let next = state;
  let guard = 0;
  while (
    !next.winnerTeam &&
    next.activeSeatId !== 'PLAYER' &&
    guard < 8
  ) {
    next = arenaRunAiSeatTurn(next);
    guard += 1;
  }
  return next;
}

/**
 * Official token-doubling replacement effects (Parallel Lives, Doubling Season,
 * Anointed Procession, Primal Vigor, Mondrak): each copy doubles tokens you create.
 */
export function arenaTokenMultiplier(state: ArenaDuelState, seatId: SeatId): number {
  const seat = state.seats[seatId];
  if (!seat) return 1;
  let multiplier = 1;
  for (const perm of seat.battlefield) {
    const def = getArenaPermanentCardDef(perm);
    if (!def) continue;
    const oracle = getFullOracleText(def).toLowerCase();
    if (
      /twice that many/.test(oracle) &&
      /token/.test(oracle) &&
      /create|put/.test(oracle)
    ) {
      multiplier *= 2;
    }
  }
  return Math.min(multiplier, 8);
}

/**
 * Spawns an authentic MTG Token permanent onto the battlefield (Soldier 1/1, Zombie 2/2, or Treasure).
 */
export function arenaCreateToken(
  state: ArenaDuelState,
  seatId: SeatId,
  tokenKind: ArenaTokenKind
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;

  const spec = PREDEFINED_TOKEN_SPECS[tokenKind];
  const nonCreatureTokens = new Set<ArenaTokenKind>([
    'TREASURE',
    'FOOD',
    'CLUE',
    'BLOOD',
    'MAP',
    'JUNK',
    'POWERSTONE',
    'GOLD',
    'INCUBATOR',
    'LANDER',
  ]);

  const multiplier = arenaTokenMultiplier(state, seatId);
  const createdTokens: ArenaPermanent[] = [];
  for (let i = 0; i < multiplier; i += 1) {
    createdTokens.push({
      instanceId: `tok_${tokenKind.toLowerCase()}_${state.turn}_${Math.random().toString(36).slice(2, 7)}_${i}`,
      cardId: spec.cardId,
      controller: seatId,
      tapped: false,
      summoningSickness: !nonCreatureTokens.has(tokenKind),
      tempPowerMod: 0,
      tempToughnessMod: 0,
      isToken: true,
      tokenName: spec.label,
      tokenPower: spec.power,
      tokenToughness: spec.toughness,
      tokenKeywords: spec.keywords,
      counters:
        tokenKind === 'INCUBATOR'
          ? normalizeCounters({ ...emptyCounters(), plusOne: 2 })
          : emptyCounters(),
    });
  }

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: [...seat.battlefield, ...createdTokens],
      },
    },
    log: [
      ...state.log,
      multiplier > 1
        ? `✨ ${seat.name} criou ${multiplier}x ${spec.label}.`
        : `✨ ${seat.name} criou ${spec.label}.`,
    ],
  };
}

/**
 * Resolves the CardDef backing any battlefield permanent, including tokens.
 * Token permanents have no entry in the static catalog, so we synthesize a
 * faithful CardDef from the permanent's token metadata (power/toughness/name).
 */
export function getArenaPermanentCardDef(
  perm: ArenaPermanent
): CardDef | undefined {
  const direct = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (direct) return direct;
  if (!perm.isToken) return undefined;

  const cardId = extractCardId(perm.cardId);
  const spec = Object.values(PREDEFINED_TOKEN_SPECS).find(
    (s) => s.cardId === cardId
  );
  const isLand = cardId.startsWith('token-land');
  const isArtifactToken =
    Boolean(spec?.keywords.some((k) => k.toLowerCase() === 'artifact')) ||
    /^token-(treasure|gold|food|clue|blood|map|junk|powerstone|incubator|lander)/.test(
      cardId
    );
  const power = perm.tokenPower ?? spec?.power ?? 0;
  const toughness = perm.tokenToughness ?? spec?.toughness ?? 0;
  const isCreatureToken =
    !isLand && (!isArtifactToken || power > 0 || toughness > 0);
  return {
    id: perm.cardId,
    name: perm.tokenName ?? spec?.label ?? 'Ficha',
    tokenSubtype: perm.tokenSubtype,
    colors: [],
    manaCost: '',
    cmc: 0,
    type: isLand ? 'LAND' : isCreatureToken ? 'CREATURE' : 'ARTIFACT',
    power: isCreatureToken ? power : undefined,
    toughness: isCreatureToken ? toughness : undefined,
    keywords: perm.tokenKeywords ?? spec?.keywords ?? [],
    rulesId: isLand ? 'TOKEN_LAND_ANY_COLOR' : 'VANILLA_KEYWORDS',
    realBrlRef: 0,
    goldPrice: 0,
    tierCap: 'COMMON',
    regionTag: 'TOKEN',
  };
}

/**
 * Official MTG Equip mechanic: attaches an Equipment artifact to a target creature
 * you control (costs 1 generic mana from the current pool).
 */
export interface PlaneswalkerAbilityOption {
  mode: string;
  costDelta: number;
  costLabel: string;
  title: string;
  description: string;
}

export interface ParsedLoyaltyAbility {
  delta: number;
  costLabel: string;
  text: string;
}

/**
 * Parses per-line Planeswalker Loyalty abilities straight from the Oracle text
 * ("+2: ...", "0: ...", "−1: ..."), enabling every imported Scryfall planeswalker
 * to expose its real loyalty costs and effects.
 */
export function parsePlaneswalkerLoyaltyAbilities(
  card: CardDef
): ParsedLoyaltyAbility[] {
  const oracle = getFullOracleText(card);
  if (!oracle) return [];
  const out: ParsedLoyaltyAbility[] = [];
  for (const rawLine of oracle.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(/^([+−–-]?\d+|0)\s*:\s*(.+)$/);
    if (!m) continue;
    const sym = m[1].replace(/[−–]/g, '-');
    const delta = Number.parseInt(sym, 10);
    if (!Number.isFinite(delta)) continue;
    out.push({
      delta,
      costLabel: delta > 0 ? `+${delta}` : `${delta}`,
      text: m[2].trim(),
    });
  }
  return out;
}

function summarizeLoyaltyTitle(text: string, costLabel: string): string {
  const firstSentence = text.split(/[.\n]/)[0]?.trim() ?? text;
  const short = firstSentence.length > 42 ? `${firstSentence.slice(0, 40)}…` : firstSentence;
  return `${costLabel}: ${short}`;
}

/**
 * Returns the selectable Loyalty abilities for a Planeswalker card (used by both
 * the Duel UI picker and AI).
 */
export function getPlaneswalkerAbilities(
  card: CardDef,
  rulesMode: RulesMode = 'OFFICIAL_MTG'
): PlaneswalkerAbilityOption[] {
  const cid = extractCardId(card.id);
  const lowName = card.name.toLowerCase();
  const isLiliana =
    cid === 'liliana-dreadhorde-general' ||
    card.rulesId === 'WOTS_LILIANA_DREADHORDE' ||
    lowName.includes('liliana, dreadhorde') ||
    lowName.includes('liliana, general da horda');
  if (isLiliana && rulesMode === 'OFFICIAL_MTG') {
    return [
      {
        mode: 'PLUS_1',
        costDelta: 1,
        costLabel: '+1',
        title: 'Criar Zumbi 2/2',
        description: 'Cria uma ficha de criatura Zumbi preta 2/2 no campo de batalha.',
      },
      {
        mode: 'MINUS_2',
        costDelta: -4,
        costLabel: '-4',
        title: 'Cada Jogador Sacrifica 2',
        description: 'Cada jogador sacrifica até duas criaturas que controla (dispara compra da Liliana!).',
      },
    ];
  }
  // Imported Scryfall/dynamic planeswalkers: expose their real printed loyalty abilities.
  const parsedLoyalty = parsePlaneswalkerLoyaltyAbilities(card);
  if (parsedLoyalty.length > 0) {
    return parsedLoyalty.map((ab, idx) => ({
      mode: `ABILITY:${idx}`,
      costDelta: ab.delta,
      costLabel: ab.costLabel,
      title: summarizeLoyaltyTitle(ab.text, ab.costLabel),
      description: ab.text,
    }));
  }

  if (rulesMode !== 'OFFICIAL_MTG') {
    return [
      {
        mode: 'PLUS_1',
        costDelta: 1,
        costLabel: '+1',
        title: 'Criar Ficha Soldado 1/1',
        description: 'Cria uma ficha de criatura Soldado branca 1/1.',
      },
      {
        mode: 'MINUS_2',
        costDelta: -2,
        costLabel: '-2',
        title: 'Comprar 1 & 2 de Dano',
        description: 'Compre 1 carta e cause 2 pontos de dano ao oponente.',
      },
    ];
  }

  switch (cid) {
    case 'gideon-blackblade':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Vínculo com a Vida',
          description: 'Concede Vínculo com a Vida a outra criatura que você controla até o fim do turno.',
        },
        {
          mode: 'MINUS_2',
          costDelta: -6,
          costLabel: '-6',
          title: 'Exilar Permanente',
          description: 'Exila uma permanente não-terreno controlada por um oponente.',
        },
      ];
    case 'chandra-fire-artisan':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Impulso do Topo',
          description: 'Exila o topo do grimório para jogar neste turno (compra 1 carta).',
        },
        {
          mode: 'MINUS_2',
          costDelta: -7,
          costLabel: '-7',
          title: 'Explosão de Lealdade',
          description: 'Remove 7 lealdade e dispara 7 de dano direto ao oponente.',
        },
      ];
    case 'dovin-hand-of-control':
      return [
        {
          mode: 'MINUS_2',
          costDelta: -1,
          costLabel: '-1',
          title: 'Prevenir Dano',
          description: 'Previne todo dano causado pela ameaça alvo do oponente até seu próximo turno.',
        },
      ];
    case 'domri-anarch-of-bolas':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Mana {R} Inanulável',
          description: 'Adiciona {R} à sua reserva; criaturas neste turno não podem ser anuladas.',
        },
        {
          mode: 'MINUS_2',
          costDelta: -2,
          costLabel: '-2',
          title: 'Lutar (Fight)',
          description: 'Sua criatura luta contra uma criatura controlada pelo oponente.',
        },
      ];
    case 'liliana-dreadhorde-general':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Criar Ficha Zumbi 2/2',
          description: 'Cria uma ficha de criatura Zumbi preta 2/2 no campo de batalha.',
        },
        {
          mode: 'MINUS_2',
          costDelta: -4,
          costLabel: '-4',
          title: 'Sacrifício em Massa',
          description: 'Cada jogador sacrifica até duas criaturas.',
        },
      ];
    case 'jace-wielder-of-mysteries':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Triturar 2 & Comprar 1',
          description: 'Triture 2 cartas do grimório e compre 1 carta (vence se o grimório esvaziar).',
        },
        {
          mode: 'MINUS_2',
          costDelta: -8,
          costLabel: '-8',
          title: 'Ultimate: Comprar 7',
          description: 'Compre 7 cartas. Se o seu grimório estiver vazio, você vence o jogo!',
        },
      ];
    case 'nicol-bolas-dragon-god':
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Comprar & Exilar',
          description: 'Você compra 1 carta; cada oponente exila 1 carta da mão ou permanente.',
        },
        {
          mode: 'MINUS_2',
          costDelta: -3,
          costLabel: '-3',
          title: 'Destruir Criatura/PW',
          description: 'Destrói a criatura ou planeswalker alvo do oponente.',
        },
      ];
    default:
      return [
        {
          mode: 'PLUS_1',
          costDelta: 1,
          costLabel: '+1',
          title: 'Habilidade de Lealdade (+1)',
          description: 'Aumenta a lealdade em +1 e ativa o efeito principal do Planeswalker.',
        },
        {
          mode: 'MINUS_2',
          costDelta: -2,
          costLabel: '-2',
          title: 'Habilidade de Lealdade (-2)',
          description: 'Gasta 2 de lealdade para um efeito de alto impacto.',
        },
      ];
  }
}

export function isEquipmentCard(card: CardDef): boolean {
  if (card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') return true;
  if (card.type !== 'ARTIFACT') return false;
  const dyn = getDynamicCardRecord(card.id);
  if (dyn?.typeLine?.toLowerCase().includes('equipment')) return true;
  if (dyn?.oracleText?.toLowerCase().includes('equip {')) return true;
  return false;
}

function isSigardaAidPermanent(perm: ArenaPermanent): boolean {
  const c = getArenaPermanentCardDef(perm);
  if (!c) return false;
  const oracle = getFullOracleText(c).toLowerCase();
  return (
    c.name.toLowerCase().includes("sigarda's aid") ||
    (/equipment spells.*flash/i.test(oracle) &&
      /attach it to target creature you control/i.test(oracle))
  );
}

/**
 * State-aware Flash check: Instants/keywords, plus Equipment spells cast by a
 * player who controls Sigarda's Aid.
 */
export function hasFlashSpeedForSeat(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef
): boolean {
  if (hasFlashSpeed(card)) return true;
  if (!isEquipmentCard(card)) return false;
  const seat = state.seats[seatId];
  if (!seat) return false;
  return seat.battlefield.some((p) => isSigardaAidPermanent(p));
}

export interface EquipmentGrant {
  equipCost: number;
  power: number;
  toughness: number;
  keywords: string[];
  losesKeywords: string[];
  protectionColors: ManaColor[];
}

const EQUIP_KEYWORD_PATTERNS: Array<[RegExp, string]> = [
  [/\bflying\b/i, 'Flying'],
  [/\bdeathtouch\b/i, 'Deathtouch'],
  [/\bdouble strike\b/i, 'Double Strike'],
  [/\bfirst strike\b/i, 'First Strike'],
  [/\btrample\b/i, 'Trample'],
  [/\blifelink\b/i, 'Lifelink'],
  [/\bvigilance\b/i, 'Vigilance'],
  [/\bhaste\b/i, 'Haste'],
  [/\bhexproof\b/i, 'Hexproof'],
  [/\bshroud\b/i, 'Shroud'],
  [/\bindestructible\b/i, 'Indestructible'],
  [/\breach\b/i, 'Reach'],
  [/\bmenace\b/i, 'Menace'],
];

const PROTECTION_COLOR_WORDS: Array<[RegExp, ManaColor]> = [
  [/\bwhite\b|\bbranc[oa]\b/i, 'W'],
  [/\bblue\b|\bazul\b/i, 'U'],
  [/\bblack\b|\bpret[oa]\b/i, 'B'],
  [/\bred\b|\bvermelh[oa]\b/i, 'R'],
  [/\bgreen\b|\bverde\b/i, 'G'],
];

/** Parses an Equip cost from the Oracle text, falling back to legacy {1}. */
export function parseEquipmentGrant(card: CardDef): EquipmentGrant {
  if (card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') {
    return {
      equipCost: 1,
      power: 0,
      toughness: 0,
      keywords: [],
      losesKeywords: [],
      protectionColors: [],
    };
  }
  const oracle = getFullOracleText(card);
  const costMatch = oracle.match(/^equip\s*(?:[—–-]\s*)?((?:\{[^}]+\})+|\d+)/im);
  let equipCost = 1;
  if (costMatch) {
    const raw = costMatch[1];
    if (/^\d+$/.test(raw)) {
      equipCost = Number.parseInt(raw, 10);
    } else {
      let total = 0;
      for (const symRaw of raw.match(/\{[^}]+\}/g) ?? []) {
        const sym = symRaw.slice(1, -1).toUpperCase();
        if (/^\d+$/.test(sym)) total += Number.parseInt(sym, 10);
        else if (ALL_MANA.includes(sym as ManaColor)) total += 1;
      }
      equipCost = total;
    }
  }

  const clauses = [
    ...(oracle.match(/equipped creature[^.]*\./gi) ?? []),
    ...(oracle.match(/enchanted creature[^.]*\./gi) ?? []),
    ...(oracle.match(/criatura equipada[^.]*\./gi) ?? []),
    ...(oracle.match(/criatura encantada[^.]*\./gi) ?? []),
  ].join(' ');

  let power = 0;
  let toughness = 0;
  const ptMatch = clauses.match(/([+-]\d+)\s*\/\s*([+-]\d+)/);
  if (ptMatch) {
    power = Number.parseInt(ptMatch[1], 10) || 0;
    toughness = Number.parseInt(ptMatch[2], 10) || 0;
  }

  const keywords: string[] = [];
  for (const [rx, kw] of EQUIP_KEYWORD_PATTERNS) {
    if (rx.test(clauses)) keywords.push(kw);
  }
  const losesKeywords: string[] = [];
  const losesMatch = clauses.match(/loses?\s+(.+?)(?:\.|$)/i);
  if (losesMatch) {
    for (const [rx, kw] of EQUIP_KEYWORD_PATTERNS) {
      if (rx.test(losesMatch[1]) && !losesKeywords.includes(kw)) losesKeywords.push(kw);
    }
  }
  for (const kw of losesKeywords) {
    const idx = keywords.indexOf(kw);
    if (idx >= 0) keywords.splice(idx, 1);
  }

  const protectionColors: ManaColor[] = [];
  for (const protClause of clauses.match(/protection from[^.\n]*/gi) ?? []) {
    if (/everything|tudo/i.test(protClause)) {
      protectionColors.push('W', 'U', 'B', 'R', 'G');
      continue;
    }
    for (const [rx, color] of PROTECTION_COLOR_WORDS) {
      if (rx.test(protClause) && !protectionColors.includes(color)) {
        protectionColors.push(color);
      }
    }
  }

  return { equipCost, power, toughness, keywords, losesKeywords, protectionColors };
}

/**
 * Computes the actual Equip cost after static cost reductions (Puresteel Paladin
 * metalcraft {0}, Fervent Champion -{1}, etc.).
 */
export function getEquipmentEquipCost(
  state: ArenaDuelState,
  seatId: SeatId,
  equipCard: CardDef
): number {
  let cost = parseEquipmentGrant(equipCard).equipCost;
  if (cost <= 0) return 0;
  const seat = state.seats[seatId];
  if (!seat) return cost;
  const artifacts = arenaCountArtifacts(state, seatId);
  for (const p of seat.battlefield) {
    const c = getArenaPermanentCardDef(p);
    if (!c) continue;
    const oracle = getFullOracleText(c);
    if (/equip abilities you activate[^.\n]*cost \{0\}/i.test(oracle)) {
      if (/three or more artifacts|3 or more artifacts/i.test(oracle)) {
        if (artifacts >= 3) return 0;
      } else {
        return 0;
      }
    }
    const lessMatch = oracle.match(/equip abilities you activate[^.\n]*cost \{(\d+)\} less/i);
    if (lessMatch) {
      cost = Math.max(0, cost - Number.parseInt(lessMatch[1], 10));
    }
  }
  return cost;
}

/** Protection from a source card's colors (e.g. Sword of Fire and Ice vs Fatal Push). */
export function arenaHasProtectionFromCard(
  perm: ArenaPermanent,
  sourceCard: CardDef
): boolean {
  const prot = perm.protectionColors;
  if (!prot || prot.length === 0) return false;
  if (prot.includes('C') && sourceCard.colors.length === 0) return true;
  return sourceCard.colors.some((c) => prot.includes(c));
}

function permProtectedFromPerm(
  perm: ArenaPermanent,
  sourcePerm: ArenaPermanent
): boolean {
  const prot = perm.protectionColors;
  if (!prot || prot.length === 0) return false;
  const srcCard = getArenaPermanentCardDef(sourcePerm);
  if (!srcCard) return false;
  return arenaHasProtectionFromCard(perm, srcCard);
}

export function arenaActivateCardAbility(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  abilityId: string,
  target?: ArenaTarget
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;

  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return state;

  const abilities = parseCardActivatedAbilities(card);
  const ab: ParsedActivatedAbility | undefined = abilities.find(
    (a) => a.id === abilityId
  );
  if (!ab) return state;

  // "Activate only during your turn" restriction
  if (ab.ownTurnOnly && state.activeSeatId !== seatId) return state;

  // Validate tap & summoning sickness
  if (ab.requiresTap) {
    if (perm.tapped) return state;
    if (
      card.type === 'CREATURE' &&
      perm.summoningSickness &&
      !arenaHasKeyword(perm, 'haste')
    ) {
      return state;
    }
  }

  // Validate life cost
  if (ab.lifeCost > 0 && seat.life <= ab.lifeCost) return state;

  // Pay mana cost from floating pool
  let nextPool = seat.manaPool;
  if (ab.manaCost) {
    const paid = arenaCanPayMana(seat.manaPool, makeAbilityCostCard(ab), state);
    if (!paid) return state;
    nextPool = paid;
  }

  // Count creatures BEFORE sacrificing self (for Stadium Headliner: "number of creatures you control" at resolution/LKI)
  const controlledCreaturesBefore = seat.battlefield.filter((p) =>
    isPermanentCurrentlyCreature(state, p)
  ).length;

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: nextPool,
        battlefield: ab.requiresSacrificeSelf
          ? seat.battlefield.filter((p) => p.instanceId !== permId)
          : ab.requiresTap
            ? seat.battlefield.map((p) =>
                p.instanceId === permId ? { ...p, tapped: true } : p
              )
            : seat.battlefield,
        graveyard: ab.requiresSacrificeSelf
          ? [...seat.graveyard, perm.cardId]
          : seat.graveyard,
      },
    },
    turnFlags: ab.requiresSacrificeSelf
      ? { ...state.turnFlags, creaturesDiedThisTurn: true, revoltActiveThisTurn: true }
      : state.turnFlags,
    log: [
      ...state.log,
      `⚡ ${seat.name} ativou habilidade de ${card.name} (${ab.shortLabel})!`,
    ],
  };

  if (ab.lifeCost > 0) {
    next = applyHpDelta(next, seatId, -ab.lifeCost, `${card.name} (custo de vida)`);
  }

  const enemies = getEnemySeatIds(next, seatId);
  const defaultEnemyId = target?.seatId ?? enemies[0];

  switch (ab.effectKind) {
    case 'DAMAGE_CREATURES_COUNT':
    case 'DAMAGE_FIXED': {
      const dmg =
        ab.effectKind === 'DAMAGE_CREATURES_COUNT'
          ? Math.max(
              1,
              next.seats[seatId].battlefield.filter((p) =>
                isPermanentCurrentlyCreature(next, p)
              ).length || controlledCreaturesBefore
            )
          : ab.amount;

      if (target?.permanentId && defaultEnemyId) {
        const tSeat = next.seats[defaultEnemyId];
        const tPerm = tSeat?.battlefield.find((p) => p.instanceId === target.permanentId);
        if (tPerm) {
          const st = arenaGetEffectiveStats(next, tPerm);
          const tName = CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'Criatura';
          if (dmg >= st.toughness) {
            next = killArenaCreature(
              next,
              defaultEnemyId,
              tPerm.instanceId,
              `${card.name} (${dmg} dano)`
            );
          } else {
            next = {
              ...next,
              seats: {
                ...next.seats,
                [defaultEnemyId]: {
                  ...tSeat,
                  battlefield: tSeat.battlefield.map((p) =>
                    p.instanceId === tPerm.instanceId
                      ? { ...p, tempToughnessMod: p.tempToughnessMod - dmg }
                      : p
                  ),
                },
              },
              log: [
                ...next.log,
                `🔥 ${card.name} causou ${dmg} de dano em ${tName}!`,
              ],
            };
          }
        }
      } else if (ab.targetMode !== 'TARGET_CREATURE' && defaultEnemyId) {
        next = applyHpDelta(next, defaultEnemyId, -dmg, `${card.name} (habilidade)`);
      }
      break;
    }

    case 'PUMP_SELF': {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...next.seats[seatId],
            battlefield: next.seats[seatId].battlefield.map((p) =>
              p.instanceId === permId
                ? {
                    ...p,
                    tempPowerMod: p.tempPowerMod + (ab.powerMod ?? 1),
                    tempToughnessMod: p.tempToughnessMod + (ab.toughnessMod ?? 0),
                  }
                : p
            ),
          },
        },
        log: [
          ...next.log,
          `🔥 ${card.name} recebeu +${ab.powerMod ?? 1}/+${ab.toughnessMod ?? 0} até o fim do turno!`,
        ],
      };
      break;
    }

    case 'ADD_PLUS_ONE_ALL_ARTIFACTS': {
      const s = next.seats[seatId];
      let boosted = 0;
      const nextBf = s.battlefield.map((p) => {
        const c = CARDS_BY_ID.get(extractCardId(p.cardId));
        if (
          c &&
          c.type === 'CREATURE' &&
          (c.keywords.some((k) => k.toLowerCase() === 'artifact') || c.colors.includes('C'))
        ) {
          boosted += 1;
          return {
            ...p,
            counters: normalizeCounters({
              ...p.counters,
              plusOne: p.counters.plusOne + 1,
            }),
          };
        }
        return p;
      });
      next = {
        ...next,
        seats: { ...next.seats, [seatId]: { ...s, battlefield: nextBf } },
        log: [
          ...next.log,
          `⚙️ ${card.name} colocou marcador +1/+1 em ${boosted} criatura(s) artefato!`,
        ],
      };
      break;
    }

    case 'ADD_PLUS_ONE_SELF': {
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...s,
            battlefield: s.battlefield.map((p) =>
              p.instanceId === permId
                ? {
                    ...p,
                    counters: normalizeCounters({
                      ...p.counters,
                      plusOne: p.counters.plusOne + ab.amount,
                    }),
                  }
                : p
            ),
          },
        },
      };
      break;
    }

    case 'EXILE_GRAVEYARD_PUMP': {
      const targetGySeatId =
        next.seatOrder.find((sid) => next.seats[sid].graveyard.length > 0) ?? seatId;
      const gySeat = next.seats[targetGySeatId];
      if (gySeat && gySeat.graveyard.length > 0) {
        const exiled = gySeat.graveyard[gySeat.graveyard.length - 1];
        const wasCreature =
          CARDS_BY_ID.get(extractCardId(exiled))?.type === 'CREATURE';
        next = {
          ...next,
          seats: {
            ...next.seats,
            [targetGySeatId]: {
              ...gySeat,
              graveyard: gySeat.graveyard.slice(0, -1),
              exile: [...gySeat.exile, exiled],
            },
          },
          log: [
            ...next.log,
            `✨ ${card.name} exilou ${CARDS_BY_ID.get(extractCardId(exiled))?.name ?? exiled} do cemitério!`,
          ],
        };
        if (wasCreature) {
          const cur = next.seats[seatId];
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...cur,
                battlefield: cur.battlefield.map((p) =>
                  p.instanceId === permId
                    ? {
                        ...p,
                        counters: normalizeCounters({
                          ...p.counters,
                          plusOne: p.counters.plusOne + 1,
                        }),
                      }
                    : p
                ),
              },
            },
          };
          next = applyHpDelta(next, seatId, 1, card.name);
        }
      }
      break;
    }

    case 'DRAW_CARD': {
      const cur = next.seats[seatId];
      next = {
        ...next,
        seats: { ...next.seats, [seatId]: drawFromSeat(cur, ab.amount) },
        log: [...next.log, `📖 ${cur.name} comprou ${ab.amount} carta(s) com ${card.name}!`],
      };
      break;
    }

    case 'DESTROY_TARGET_CREATURE': {
      if (target?.permanentId && defaultEnemyId) {
        next = killArenaCreature(next, defaultEnemyId, target.permanentId, card.name);
      }
      break;
    }

    case 'CREATE_TOKEN': {
      next = arenaCreateToken(next, seatId, 'SOLDIER');
      break;
    }

    case 'GAIN_LIFE': {
      next = applyHpDelta(next, seatId, ab.amount, card.name);
      break;
    }

    case 'ANIMATE_SELF': {
      const cur = next.seats[seatId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...cur,
            battlefield: cur.battlefield.map((p) =>
              p.instanceId === permId
                ? {
                    ...p,
                    tempPowerMod: p.tempPowerMod + (ab.powerMod ?? 3),
                    tempToughnessMod: p.tempToughnessMod + (ab.toughnessMod ?? 3),
                  }
                : p
            ),
          },
        },
        log: [
          ...next.log,
          `✨ ${card.name} animou-se como criatura ${ab.powerMod ?? 3}/${ab.toughnessMod ?? 3} até o fim do turno!`,
        ],
      };
      break;
    }

    case 'CONNIVE': {
      const cur = next.seats[seatId];
      let updatedSeat = drawFromSeat(cur, 1);
      if (updatedSeat.hand.length > 0) {
        // Prefer discarding a nonland card (maximizes the +1/+1 counter)
        let discardIdx = -1;
        for (let i = updatedSeat.hand.length - 1; i >= 0; i -= 1) {
          const hCard = CARDS_BY_ID.get(extractCardId(updatedSeat.hand[i]));
          if (hCard && hCard.type !== 'LAND') {
            discardIdx = i;
            break;
          }
        }
        if (discardIdx < 0) discardIdx = updatedSeat.hand.length - 1;
        const dropped = updatedSeat.hand[discardIdx];
        const droppedCard = CARDS_BY_ID.get(extractCardId(dropped));
        const discardedNonland = Boolean(
          droppedCard && droppedCard.type !== 'LAND'
        );
        updatedSeat = {
          ...updatedSeat,
          hand: updatedSeat.hand.filter((_, i) => i !== discardIdx),
          graveyard: [...updatedSeat.graveyard, extractCardId(dropped)],
        };
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: updatedSeat },
          log: [
            ...next.log,
            `🧠 ${card.name} connive: comprou 1 e descartou ${droppedCard?.name ?? 'carta'}${
              discardedNonland ? ' (não-terreno → +1/+1!)' : '.'
            }`,
          ],
        };
        if (discardedNonland) {
          next = addCounterToPermanent(next, seatId, permId, { plusOne: 1 });
        }
      } else {
        next = { ...next, seats: { ...next.seats, [seatId]: updatedSeat } };
      }
      break;
    }
  }

  next = emitEvent(next, {
    type: 'ABILITY_ACTIVATED',
    seatId,
    sourcePermId: permId,
    targetSeatId: target?.seatId,
    targetPermId: target?.permanentId,
    cardId: card.id,
    label: `⚡ ${seat.name} ativou ${card.name} (${ab.shortLabel})`,
    popupText: ab.shortLabel,
  });

  return checkArenaWinner(next);
}

/**
 * Universal Oracle Action Executor for dynamic/Scryfall ETBs, Modal Instants,
 * Flash tricks, Stun counters, Hexproof grants, Hand Exile, Kicker/Bargain, and Token Spells.
 */
function executeOracleActions(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  actions: OracleEffectAction[],
  opts?: {
    sourcePermId?: string;
    target?: ArenaTarget;
    labelPrefix?: string;
    xValue?: number;
  }
): ArenaDuelState {
  let next = state;
  const prefix = opts?.labelPrefix ?? `[${card.name}]`;

  for (const act of actions) {
    if (next.winnerTeam) break;
    const seat = next.seats[seatId];
    if (!seat || seat.eliminated) break;
    const enemies = getEnemySeatIds(next, seatId);
    const enemyId =
      opts?.target?.seatId &&
      opts.target.seatId !== seatId &&
      !next.seats[opts.target.seatId]?.eliminated
        ? opts.target.seatId
        : enemies[0];

    const pickTargetEnemyCreature = (): { eid: SeatId; perm: ArenaPermanent } | null => {
      if (opts?.target?.permanentId && enemyId) {
        const p = next.seats[enemyId].battlefield.find(
          (x) => x.instanceId === opts.target?.permanentId
        );
        if (
          p &&
          !arenaHasKeyword(p, 'hexproof') &&
          !arenaHasProtectionFromCard(p, card)
        ) {
          return { eid: enemyId, perm: p };
        }
      }
      for (const eid of enemyId ? [enemyId, ...enemies.filter((e) => e !== enemyId)] : enemies) {
        const candidates = next.seats[eid].battlefield.filter(
          (p) =>
            isPermanentCurrentlyCreature(next, p) &&
            !arenaHasKeyword(p, 'hexproof') &&
            !arenaHasProtectionFromCard(p, card)
        );
        if (candidates.length > 0) {
          // Prefer untapped / highest-power threat
          const best = [...candidates].sort((a, b) => {
            if (a.tapped !== b.tapped) return a.tapped ? 1 : -1;
            return (
              arenaGetEffectiveStats(next, b).power - arenaGetEffectiveStats(next, a).power
            );
          })[0];
          return { eid, perm: best };
        }
      }
      return null;
    };

    switch (act.kind) {
      case 'COUNTER_SPELL': {
        const idx = [...next.stack]
          .reverse()
          .findIndex((s) => s.controller !== seatId && !s.countered);
        if (idx >= 0) {
          const realIdx = next.stack.length - 1 - idx;
          const targetItem = next.stack[realIdx];
          next = {
            ...next,
            stack: next.stack.map((s, i) =>
              i === realIdx ? { ...s, countered: true } : s
            ),
            log: [...next.log, `🚫 ${prefix} anulou ${targetItem.cardName} na Pilha!`],
          };
        }
        break;
      }

      case 'TAP_ENEMY_CREATURE': {
        const found = pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          const eSeat = next.seats[eid];
          const stunAdd = act.stunCounters ?? 0;
          const tName =
            tPerm.tokenName ?? CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'criatura';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [eid]: {
                ...eSeat,
                battlefield: eSeat.battlefield.map((p) =>
                  p.instanceId === tPerm.instanceId
                    ? {
                        ...p,
                        tapped: true,
                        counters:
                          stunAdd > 0
                            ? normalizeCounters({
                                ...p.counters,
                                stun: (p.counters.stun ?? 0) + stunAdd,
                              })
                            : p.counters,
                      }
                    : p
                ),
              },
            },
            log: [
              ...next.log,
              `⏳ ${prefix} virou ${tName}${stunAdd > 0 ? ` e colocou ${stunAdd} marcador(es) de atordoamento` : ''}!`,
            ],
          };
        }
        break;
      }

      case 'PREVENT_PLAYER_DAMAGE_UNTIL_NEXT_TURN': {
        const curSeat = next.seats[seatId];
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...curSeat,
              preventDamageUntilTurn: next.turn + 1,
            },
          },
          log: [
            ...next.log,
            `✨ ${prefix} previne todo o dano que seria causado a ${curSeat.name} até seu próximo turno!`,
          ],
        };
        break;
      }

      case 'GRANT_TEMP_KEYWORD': {
        const kw = act.keyword ?? 'Hexproof';
        const myCreatures = seat.battlefield.filter(
          (p) =>
            p.instanceId !== opts?.sourcePermId && isPermanentCurrentlyCreature(next, p)
        );
        const host =
          (opts?.target?.seatId === seatId && opts.target.permanentId
            ? myCreatures.find((p) => p.instanceId === opts.target?.permanentId)
            : undefined) ?? myCreatures[0];
        if (host) {
          const hName =
            host.tokenName ?? CARDS_BY_ID.get(extractCardId(host.cardId))?.name ?? 'criatura';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...seat,
                battlefield: seat.battlefield.map((p) =>
                  p.instanceId === host.instanceId
                    ? {
                        ...p,
                        tempKeywords: Array.from(new Set([...(p.tempKeywords ?? []), kw])),
                      }
                    : p
                ),
              },
            },
            log: [...next.log, `🛡️ ${prefix} concedeu ${kw} a ${hName} até o fim do turno!`],
          };
        }
        break;
      }

      case 'EXILE_OPPONENT_HAND_NONLAND':
      case 'DISCARD_OPPONENT_HAND_NONLAND':
      case 'REVEAL_OPPONENT_HAND': {
        if (enemyId) {
          const eSeat = next.seats[enemyId];
          if (eSeat.hand.length === 0) {
            next = {
              ...next,
              log: [...next.log, `👁️ ${prefix} olhou a mão de ${eSeat.name}, mas ela está vazia.`],
            };
            break;
          }
          if (seatId === 'PLAYER') {
            const actionType =
              act.kind === 'EXILE_OPPONENT_HAND_NONLAND'
                ? 'EXILE_NONLAND'
                : act.kind === 'DISCARD_OPPONENT_HAND_NONLAND'
                  ? 'DISCARD_NONLAND'
                  : 'REVEAL_ONLY';
            next = {
              ...next,
              pendingHandReveal: {
                id: `hr_${next.nextInstanceSeq}`,
                viewerSeatId: seatId,
                targetSeatId: enemyId,
                sourceCardName: card.name,
                action: actionType,
                optional: actionType === 'EXILE_NONLAND' || actionType === 'REVEAL_ONLY',
              },
              log: [
                ...next.log,
                `👁️ ${prefix} revelou a mão de ${eSeat.name} (${eSeat.hand.length} carta(s)) para ${seat.name} inspecionar!`,
              ],
            };
            break;
          }
          if (act.kind === 'REVEAL_OPPONENT_HAND') {
            next = {
              ...next,
              log: [...next.log, `👁️ ${prefix} observou a mão de ${eSeat.name} (${eSeat.hand.length} carta(s)).`],
            };
            break;
          }
          // AI automatically chooses the highest-CMC legal nonland card
          let bestIdx = -1;
          let bestCmc = -1;
          eSeat.hand.forEach((h, idx) => {
            const c = CARDS_BY_ID.get(extractCardId(h));
            if (c && c.type !== 'LAND' && c.cmc > bestCmc) {
              bestCmc = c.cmc;
              bestIdx = idx;
            }
          });
          if (bestIdx >= 0) {
            const pickedId = eSeat.hand[bestIdx];
            const pickedName = CARDS_BY_ID.get(extractCardId(pickedId))?.name ?? 'carta';
            const isExile = act.kind === 'EXILE_OPPONENT_HAND_NONLAND';
            next = {
              ...next,
              seats: {
                ...next.seats,
                [enemyId]: {
                  ...eSeat,
                  hand: [
                    ...eSeat.hand.slice(0, bestIdx),
                    ...eSeat.hand.slice(bestIdx + 1),
                  ],
                  exile: isExile
                    ? [...eSeat.exile, extractCardId(pickedId)]
                    : eSeat.exile,
                  graveyard: !isExile
                    ? [...eSeat.graveyard, extractCardId(pickedId)]
                    : eSeat.graveyard,
                },
              },
              log: [
                ...next.log,
                `👁️ ${prefix} olhou a mão de ${eSeat.name} e ${isExile ? 'exilou' : 'fez descartar'} ${pickedName}!`,
              ],
            };
          }
        }
        break;
      }

      case 'PUMP_CREATURE': {
        const myCreatures = seat.battlefield.filter((p) =>
          isPermanentCurrentlyCreature(next, p)
        );
        const host =
          (opts?.target?.seatId === seatId && opts.target.permanentId
            ? myCreatures.find((p) => p.instanceId === opts.target?.permanentId)
            : undefined) ?? myCreatures[0];
        if (host) {
          const dp = act.powerMod ?? 2;
          const dt = act.toughnessMod ?? 2;
          const hName =
            host.tokenName ?? CARDS_BY_ID.get(extractCardId(host.cardId))?.name ?? 'criatura';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...seat,
                battlefield: seat.battlefield.map((p) =>
                  p.instanceId === host.instanceId
                    ? {
                        ...p,
                        tempPowerMod: p.tempPowerMod + dp,
                        tempToughnessMod: p.tempToughnessMod + dt,
                      }
                    : p
                ),
              },
            },
            log: [...next.log, `💪 ${prefix} concedeu +${dp}/+${dt} a ${hName} até o fim do turno!`],
          };
        }
        break;
      }

      case 'SHRINK_CREATURE': {
        const found = pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          const stats = arenaGetEffectiveStats(next, tPerm);
          let dp = act.powerMod ?? -2;
          let dt = act.toughnessMod ?? -2;
          let kickedLog = '';

          // Optional Kicker / Bargain / Reforçar sacrifice upgrade if needed to kill a bigger creature!
          if (
            act.kickerRequiresSacrifice &&
            act.kickerPowerMod !== undefined &&
            act.kickerToughnessMod !== undefined &&
            stats.toughness + dt > 0
          ) {
            const sacCandidate = seat.battlefield.find(
              (p) =>
                p.isToken ||
                CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'ARTIFACT' ||
                (isPermanentCurrentlyCreature(next, p) &&
                  arenaGetEffectiveStats(next, p).power <= 1)
            );
            if (sacCandidate) {
              const sacName =
                sacCandidate.tokenName ??
                CARDS_BY_ID.get(extractCardId(sacCandidate.cardId))?.name ??
                'permanente';
              next = {
                ...next,
                seats: {
                  ...next.seats,
                  [seatId]: {
                    ...seat,
                    battlefield: seat.battlefield.filter(
                      (p) => p.instanceId !== sacCandidate.instanceId
                    ),
                    graveyard: sacCandidate.isToken
                      ? seat.graveyard
                      : [...seat.graveyard, sacCandidate.cardId],
                  },
                },
                turnFlags: {
                  ...next.turnFlags,
                  revoltActiveThisTurn: true,
                },
              };
              dp = act.kickerPowerMod;
              dt = act.kickerToughnessMod;
              kickedLog = ` (Reforçado sacrificando ${sacName})`;
            }
          }

          const tName =
            tPerm.tokenName ?? CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'criatura';
          if (stats.toughness + dt <= 0) {
            next = {
              ...next,
              log: [...next.log, `💀 ${prefix} aplicou ${dp}/${dt}${kickedLog} e eliminou ${tName}!`],
            };
            next = killArenaCreature(next, eid, tPerm.instanceId, card.name);
          } else {
            const eSeat = next.seats[eid];
            next = {
              ...next,
              seats: {
                ...next.seats,
                [eid]: {
                  ...eSeat,
                  battlefield: eSeat.battlefield.map((p) =>
                    p.instanceId === tPerm.instanceId
                      ? {
                          ...p,
                          tempPowerMod: p.tempPowerMod + dp,
                          tempToughnessMod: p.tempToughnessMod + dt,
                        }
                      : p
                  ),
                },
              },
              log: [...next.log, `🌑 ${prefix} aplicou ${dp}/${dt}${kickedLog} em ${tName}!`],
            };
          }
        }
        break;
      }

      case 'DEAL_DAMAGE': {
        const dmg = act.amount ?? 2;
        const explicitFace = Boolean(opts?.target?.face);
        const found = explicitFace ? null : pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          const stats = arenaGetEffectiveStats(next, tPerm);
          const tName =
            tPerm.tokenName ?? CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'criatura';
          if (dmg >= stats.toughness) {
            next = {
              ...next,
              log: [...next.log, `🔥 ${prefix} causou ${dmg} de dano e destruiu ${tName}!`],
            };
            next = killArenaCreature(next, eid, tPerm.instanceId, card.name);
          } else {
            const eSeat = next.seats[eid];
            next = {
              ...next,
              seats: {
                ...next.seats,
                [eid]: {
                  ...eSeat,
                  battlefield: eSeat.battlefield.map((p) =>
                    p.instanceId === tPerm.instanceId
                      ? { ...p, tempToughnessMod: p.tempToughnessMod - dmg }
                      : p
                  ),
                },
              },
              log: [...next.log, `🔥 ${prefix} causou ${dmg} de dano em ${tName}!`],
            };
          }
        } else if (act.canTargetPlayer && enemyId) {
          next = applyHpDelta(next, enemyId, -dmg, card.name);
        }
        break;
      }

      case 'DESTROY_OWN_LAND': {
        const myLand = seat.battlefield.find(
          (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
        );
        if (myLand) {
          const lName =
            myLand.tokenName ?? CARDS_BY_ID.get(extractCardId(myLand.cardId))?.name ?? 'terreno';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...seat,
                battlefield: seat.battlefield.filter((p) => p.instanceId !== myLand.instanceId),
                graveyard: myLand.isToken ? seat.graveyard : [...seat.graveyard, myLand.cardId],
              },
            },
            log: [...next.log, `🌋 ${prefix} destruiu o terreno ${lName} de ${seat.name}.`],
          };
        }
        break;
      }

      case 'DESTROY_PERMANENT': {
        let picked: { eid: SeatId; perm: ArenaPermanent } | null = null;
        const targetSeatId = opts?.target?.seatId;
        if (opts?.target?.permanentId && targetSeatId) {
          const cand = next.seats[targetSeatId]?.battlefield.find(
            (p) => p.instanceId === opts.target?.permanentId
          );
          if (cand) picked = { eid: targetSeatId, perm: cand };
        }
        if (!picked) {
          const candidates: Array<{ eid: SeatId; perm: ArenaPermanent }> = [];
          for (const eid of enemies) {
            const opp = next.seats[eid];
            if (!opp || opp.eliminated) continue;
            for (const p of opp.battlefield) {
              if (arenaHasKeyword(p, 'hexproof')) continue;
              if (arenaHasProtectionFromCard(p, card)) continue;
              candidates.push({ eid, perm: p });
            }
          }
          candidates.sort((a, b) => {
            const ac = getArenaPermanentCardDef(a.perm)?.cmc ?? 0;
            const bc = getArenaPermanentCardDef(b.perm)?.cmc ?? 0;
            return bc - ac;
          });
          picked = candidates[0] ?? null;
        }
        if (picked) {
          const { eid, perm: tPerm } = picked;
          const tDef = getArenaPermanentCardDef(tPerm);
          const tName = tPerm.tokenName ?? tDef?.name ?? 'permanente';
          const isCreature = isPermanentCurrentlyCreature(next, tPerm);
          if (isCreature && arenaHasKeyword(tPerm, 'indestructible')) {
            next = {
              ...next,
              log: [
                ...next.log,
                `🛡️ ${prefix} tentou destruir ${tName}, mas ele é indestrutível.`,
              ],
            };
          } else if (isCreature) {
            next = killArenaCreature(next, eid, tPerm.instanceId, card.name);
          } else {
            const ownerSeat = next.seats[eid];
            next = {
              ...next,
              seats: {
                ...next.seats,
                [eid]: {
                  ...ownerSeat,
                  battlefield: ownerSeat.battlefield.filter(
                    (p) => p.instanceId !== tPerm.instanceId
                  ),
                  graveyard: tPerm.isToken
                    ? ownerSeat.graveyard
                    : [...ownerSeat.graveyard, extractCardId(tPerm.cardId)],
                },
              },
              log: [...next.log, `💥 ${prefix} destruiu ${tName}!`],
            };
            next = applyLeaveBattlefieldTriggers(next, eid, tPerm);
            next = detachAurasFromTarget(next, tPerm.instanceId);
          }
        } else {
          next = {
            ...next,
            log: [...next.log, `💥 ${prefix} não encontrou permanente alvo legal.`],
          };
        }
        break;
      }

      case 'DESTROY_ARTIFACT':
      case 'DESTROY_ENCHANTMENT': {
        const wantType = act.kind === 'DESTROY_ARTIFACT' ? 'ARTIFACT' : 'ENCHANTMENT';
        if (enemyId) {
          const eSeat = next.seats[enemyId];
          const chosenPerm = opts?.target?.permanentId
            ? eSeat.battlefield.find(
                (p) =>
                  p.instanceId === opts.target?.permanentId &&
                  CARDS_BY_ID.get(extractCardId(p.cardId))?.type === wantType &&
                  !arenaHasKeyword(p, 'hexproof')
              )
            : undefined;
          const targetPerm = chosenPerm ?? eSeat.battlefield.find(
            (p) =>
              !p.isToken &&
              CARDS_BY_ID.get(extractCardId(p.cardId))?.type === wantType &&
              !arenaHasKeyword(p, 'hexproof')
          );
          if (targetPerm) {
            const pName = CARDS_BY_ID.get(extractCardId(targetPerm.cardId))?.name ?? 'permanente';
            next = {
              ...next,
              seats: {
                ...next.seats,
                [enemyId]: {
                  ...eSeat,
                  battlefield: eSeat.battlefield.filter(
                    (p) => p.instanceId !== targetPerm.instanceId
                  ),
                  graveyard: [...eSeat.graveyard, targetPerm.cardId],
                },
              },
              log: [...next.log, `💥 ${prefix} destruiu ${pName}!`],
            };
            next = applyLeaveBattlefieldTriggers(next, enemyId, targetPerm);
            next = detachAurasFromTarget(next, targetPerm.instanceId);
          }
        }
        break;
      }

      case 'EXILE_OPPONENT_CREATURE_AND_GRAVEYARD': {
        if (!enemyId) break;
        const eSeat = next.seats[enemyId];
        if (!eSeat) break;
        const victim = [...eSeat.battlefield]
          .filter(
            (p) =>
              isPermanentCurrentlyCreature(next, p) &&
              !arenaHasKeyword(p, 'hexproof')
          )
          .sort(
            (a, b) =>
              arenaGetEffectiveStats(next, b).power -
              arenaGetEffectiveStats(next, a).power
          )[0];
        const exileAdds: string[] = [];
        let newBf = eSeat.battlefield;
        if (victim) {
          newBf = eSeat.battlefield.filter(
            (p) => p.instanceId !== victim.instanceId
          );
          if (!victim.isToken) exileAdds.push(extractCardId(victim.cardId));
        }
        const gyExile = eSeat.graveyard;
        const victimName = victim
          ? victim.tokenName ??
            getArenaPermanentCardDef(victim)?.name ??
            'criatura'
          : 'nenhuma criatura';
        next = {
          ...next,
          seats: {
            ...next.seats,
            [enemyId]: {
              ...eSeat,
              battlefield: newBf,
              graveyard: [],
              exile: [...eSeat.exile, ...exileAdds, ...gyExile],
            },
          },
          log: [
            ...next.log,
            `🌑 ${prefix} ${eSeat.name} exilou ${victimName} e o cemitério inteiro (${gyExile.length} carta(s)).`,
          ],
        };
        break;
      }

      case 'DESTROY_ALL_CREATURES':
      case 'EXILE_ALL_CREATURES': {
        const isExileWipe = act.kind === 'EXILE_ALL_CREATURES';
        let affected = 0;
        const allSeatIds = (Object.keys(next.seats) as SeatId[]).filter(
          (sid) => !next.seats[sid]?.eliminated
        );
        // Snapshot the victims first: leave-battlefield triggers (e.g. Banisher Priest)
        // can return a creature during the wipe, and that returned creature must not
        // be swallowed by the same board wipe.
        const wipeVictims = allSeatIds.flatMap((sid) =>
          next.seats[sid].battlefield
            .filter((p) => isPermanentCurrentlyCreature(next, p))
            .map((perm) => ({ sid, perm }))
        );
        for (const { sid, perm: cPerm } of wipeVictims) {
          if (!next.seats[sid]?.battlefield.some((p) => p.instanceId === cPerm.instanceId)) {
            continue;
          }
          if (!isExileWipe && arenaHasKeyword(cPerm, 'indestructible')) continue;
          if (isExileWipe) {
            const sNow = next.seats[sid];
            next = {
              ...next,
              seats: {
                ...next.seats,
                [sid]: {
                  ...sNow,
                  battlefield: sNow.battlefield.filter((p) => p.instanceId !== cPerm.instanceId),
                  exile: cPerm.isToken
                    ? sNow.exile
                    : [...sNow.exile, extractCardId(cPerm.cardId)],
                },
              },
            };
            next = applyLeaveBattlefieldTriggers(next, sid, cPerm);
          } else {
            next = killArenaCreature(next, sid, cPerm.instanceId, card.name);
          }
          affected += 1;
        }
        next = {
          ...next,
          log: [
            ...next.log,
            `${isExileWipe ? '✨' : '💀'} ${prefix} ${isExileWipe ? 'exilou' : 'destruiu'} ${affected} criatura(s) em campo!`,
          ],
        };
        break;
      }

      case 'EXILE_CREATURE_OR_ARTIFACT':
      case 'EXILE_NONLAND_PERMANENT': {
        const xLimit =
          act.maxManaValueX && opts?.xValue !== undefined ? opts.xValue : undefined;
        let picked: { eid: SeatId; perm: ArenaPermanent } | null = null;
        if (opts?.target?.permanentId) {
          const tid =
            opts.target.seatId && opts.target.seatId !== seatId
              ? opts.target.seatId
              : enemyId;
          const cand = tid
            ? next.seats[tid]?.battlefield.find(
                (p) => p.instanceId === opts.target?.permanentId
              )
            : undefined;
          if (
            cand &&
            !arenaHasKeyword(cand, 'hexproof') &&
            !arenaHasProtectionFromCard(cand, card)
          ) {
            const candDef = getArenaPermanentCardDef(cand);
            const legalType =
              act.kind === 'EXILE_NONLAND_PERMANENT'
                ? candDef?.type !== 'LAND'
                : Boolean(
                    candDef &&
                      (isPermanentCurrentlyCreature(next, cand) ||
                        candDef.type === 'ARTIFACT')
                  );
            const legalMv =
              xLimit === undefined || (candDef?.cmc ?? 0) <= xLimit;
            if (legalType && legalMv) picked = { eid: tid!, perm: cand };
          }
        }
        if (!picked) {
          for (const eid of enemies) {
            const opp = next.seats[eid];
            if (!opp || opp.eliminated) continue;
            for (const p of opp.battlefield) {
              const pDef = getArenaPermanentCardDef(p);
              if (!pDef) continue;
              if (arenaHasKeyword(p, 'hexproof')) continue;
              if (arenaHasProtectionFromCard(p, card)) continue;
              if (
                act.kind === 'EXILE_NONLAND_PERMANENT'
                  ? pDef.type === 'LAND'
                  : !(
                      isPermanentCurrentlyCreature(next, p) ||
                      pDef.type === 'ARTIFACT'
                    )
              ) {
                continue;
              }
              if (xLimit !== undefined && (pDef.cmc ?? 0) > xLimit) continue;
              picked = { eid, perm: p };
              break;
            }
            if (picked) break;
          }
        }
        if (picked) {
          const { eid, perm: tPerm } = picked;
          const tDef = getArenaPermanentCardDef(tPerm);
          const tName = tPerm.tokenName ?? tDef?.name ?? 'permanente';
          const tSeat = next.seats[eid];
          next = {
            ...next,
            seats: {
              ...next.seats,
              [eid]: {
                ...tSeat,
                battlefield: tSeat.battlefield.filter(
                  (p) => p.instanceId !== tPerm.instanceId
                ),
                exile: tPerm.isToken
                  ? tSeat.exile
                  : [...tSeat.exile, extractCardId(tPerm.cardId)],
              },
            },
            log: [...next.log, `✨ ${prefix} exilou ${tName}!`],
          };
          next = applyLeaveBattlefieldTriggers(next, eid, tPerm);
          next = detachAurasFromTarget(next, tPerm.instanceId);
          // Oblivion Ring-style "until this leaves the battlefield" exile: remember the card.
          const srcOracle = getFullOracleText(card).toLowerCase();
          if (
            opts?.sourcePermId &&
            !tPerm.isToken &&
            /leaves the battlefield|deixe o campo de batalha/.test(srcOracle)
          ) {
            for (const sid of next.seatOrder) {
              const s = next.seats[sid];
              if (!s) continue;
              if (s.battlefield.some((p) => p.instanceId === opts.sourcePermId)) {
                next = {
                  ...next,
                  seats: {
                    ...next.seats,
                    [sid]: {
                      ...s,
                      battlefield: s.battlefield.map((p) =>
                        p.instanceId === opts.sourcePermId
                          ? {
                              ...p,
                              exiledReturnCardId: extractCardId(tPerm.cardId),
                              exiledOwnerSeatId: eid,
                            }
                          : p
                      ),
                    },
                  },
                };
                break;
              }
            }
          }
          next = pushTrigger(
            next,
            'ETB',
            card.name,
            next.seats[seatId].name,
            `Exilou ${tName}!`
          );
        } else {
          next = {
            ...next,
            log: [
              ...next.log,
              `✨ ${prefix} não encontrou permanente alvo legal${xLimit !== undefined ? ` com valor de mana ≤ ${xLimit}` : ''}.`,
            ],
          };
        }
        break;
      }

      case 'DESTROY_CREATURE':
      case 'EXILE_CREATURE': {
        let found: { eid: SeatId; perm: ArenaPermanent } | null = null;
        if (act.tappedOnly) {
          for (const eid of enemies) {
            const opp = next.seats[eid];
            if (!opp || opp.eliminated) continue;
            const tappedCreature = opp.battlefield.find(
              (p) =>
                p.tapped &&
                isPermanentCurrentlyCreature(next, p) &&
                !arenaHasKeyword(p, 'hexproof') &&
                !arenaHasProtectionFromCard(p, card)
            );
            if (tappedCreature) {
              found = { eid, perm: tappedCreature };
              break;
            }
          }
        }
        if (!found) found = pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          if (act.kind === 'EXILE_CREATURE') {
            const eSeat = next.seats[eid];
            const tName =
              tPerm.tokenName ?? CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'criatura';
            next = {
              ...next,
              seats: {
                ...next.seats,
                [eid]: {
                  ...eSeat,
                  battlefield: eSeat.battlefield.filter((p) => p.instanceId !== tPerm.instanceId),
                  exile: tPerm.isToken ? eSeat.exile : [...eSeat.exile, extractCardId(tPerm.cardId)],
                },
              },
              log: [...next.log, `✨ ${prefix} exilou ${tName}!`],
            };
            next = applyLeaveBattlefieldTriggers(next, eid, tPerm);
          } else {
            next = killArenaCreature(next, eid, tPerm.instanceId, card.name);
          }
        }
        break;
      }

      case 'BOUNCE_CREATURE': {
        const found = pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          const eSeat = next.seats[eid];
          const tName =
            tPerm.tokenName ?? CARDS_BY_ID.get(extractCardId(tPerm.cardId))?.name ?? 'criatura';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [eid]: {
                ...eSeat,
                battlefield: eSeat.battlefield.filter((p) => p.instanceId !== tPerm.instanceId),
                hand: tPerm.isToken ? eSeat.hand : [...eSeat.hand, tPerm.cardId],
              },
            },
            log: [...next.log, `🌀 ${prefix} devolveu ${tName} à mão de ${eSeat.name}!`],
          };
          // Leaving the battlefield via bounce also triggers LTB abilities
          next = applyLeaveBattlefieldTriggers(next, eid, tPerm);
          next = detachAurasFromTarget(next, tPerm.instanceId);
        }
        break;
      }

      case 'BLINK_CREATURE': {
        // "Exile target creature you control, then return it to the battlefield under its owner's control."
        const skipAngels = card.name.toLowerCase().includes('angel');
        let blinkPerm: ArenaPermanent | undefined;
        if (opts?.target?.permanentId && opts.target.seatId === seatId) {
          blinkPerm = next.seats[seatId].battlefield.find(
            (p) => p.instanceId === opts.target?.permanentId
          );
        }
        if (!blinkPerm) {
          const candidates = next.seats[seatId].battlefield.filter((p) => {
            if (p.instanceId === opts?.sourcePermId) return false;
            if (!isPermanentCurrentlyCreature(next, p)) return false;
            if (skipAngels) {
              const d = getArenaPermanentCardDef(p);
              if (d?.name.toLowerCase().includes('angel')) return false;
            }
            return true;
          });
          blinkPerm = [...candidates].sort(
            (a, b) =>
              arenaGetEffectiveStats(next, b).power - arenaGetEffectiveStats(next, a).power
          )[0];
        }
        if (!blinkPerm) break;
        const blinkDef = getArenaPermanentCardDef(blinkPerm);
        const blinkName = blinkPerm.tokenName ?? blinkDef?.name ?? 'criatura';
        if (blinkPerm.isToken || !blinkDef) {
          next = {
            ...next,
            log: [
              ...next.log,
              `✨ ${prefix} piscou ${blinkName} (ficha) e ela permaneceu em campo.`,
            ],
          };
          break;
        }
        const leavingPerm = blinkPerm;
        const returnedPerm: ArenaPermanent = {
          ...leavingPerm,
          instanceId: `ap_blink_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
          tapped: false,
          summoningSickness: true,
          tempPowerMod: 0,
          tempToughnessMod: 0,
          tempKeywords: undefined,
          counters: emptyCounters(),
          loyaltyActivatedTurn: undefined,
          attachedGearId: undefined,
          equippedToPermId: undefined,
          attachedToPermId: undefined,
          exiledMv: undefined,
          exiledOwnerSeatId: undefined,
          exiledReturnCardId: undefined,
        };
        const leavingSeat = next.seats[seatId];
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + 1,
          seats: {
            ...next.seats,
            [seatId]: {
              ...leavingSeat,
              battlefield: leavingSeat.battlefield.filter(
                (p) => p.instanceId !== leavingPerm.instanceId
              ),
            },
          },
        };
        next = applyLeaveBattlefieldTriggers(next, seatId, leavingPerm);
        const seatAfterLeave = next.seats[seatId];
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...seatAfterLeave,
              battlefield: [...seatAfterLeave.battlefield, returnedPerm],
            },
          },
          log: [
            ...next.log,
            `✨ ${prefix} exilou e devolveu ${blinkName} ao campo de batalha (ETB dispara novamente)!`,
          ],
        };
        next = applyEtbTriggers(next, seatId, returnedPerm, blinkDef);
        break;
      }

      case 'CREATE_CREATURE_TOKEN': {
        const baseQty = act.scaleWithX
          ? Math.max(0, opts?.xValue ?? 1)
          : Math.max(1, act.amount ?? 1);
        if (baseQty <= 0) break;
        const qty = baseQty * arenaTokenMultiplier(next, seatId);
        const pwr = act.tokenPower ?? 1;
        const tgh = act.tokenToughness ?? 1;
        const tokenKeywords = act.keywords ?? (act.keyword ? [act.keyword] : []);
        const tokenSubtype = act.tokenSubtype;
        const tokenCardId = tokenSubtype
          ? `token-${tokenSubtype.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
          : 'token-soldier-1-1';
        const tokenName =
          act.tokenName ?? (tokenSubtype ? `Ficha ${localizeTokenSubtype(tokenSubtype)} ${pwr}/${tgh}` : `Ficha ${pwr}/${tgh}`);
        const curSeat = next.seats[seatId];
        const newTokens: ArenaPermanent[] = [];
        for (let i = 0; i < qty; i += 1) {
          newTokens.push({
            instanceId: `tok_ora_${next.nextInstanceSeq + i}_${Math.random().toString(36).slice(2, 6)}`,
            cardId: tokenCardId,
            controller: seatId,
            tapped: Boolean(act.tapped),
            summoningSickness: true,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            isToken: true,
            tokenName,
            tokenSubtype,
            tokenPower: pwr,
            tokenToughness: tgh,
            tokenKeywords,
            counters: emptyCounters(),
          });
        }
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + qty,
          seats: {
            ...next.seats,
            [seatId]: {
              ...curSeat,
              battlefield: [...curSeat.battlefield, ...newTokens],
            },
          },
          log: [
            ...next.log,
            `✨ ${prefix} criou ${qty} ficha(s) de ${tokenName}${tokenKeywords.length ? ` (${localizeTokenKeywords(tokenKeywords).join(', ')})` : ''}${act.tapped ? ' virada(s)' : ''}!`,
          ],
        };
        break;
      }

      case 'CREATE_LAND_TOKEN_ANY_COLOR': {
        const curSeat = next.seats[seatId];
        const landToken: ArenaPermanent = {
          instanceId: `tok_land_${next.nextInstanceSeq}_${Math.random().toString(36).slice(2, 6)}`,
          cardId: 'token-land-any',
          controller: seatId,
          tapped: Boolean(act.tapped),
          summoningSickness: false,
          tempPowerMod: 0,
          tempToughnessMod: 0,
          isToken: true,
          tokenName: act.tokenName ?? 'Novo Planeta',
          tokenPower: 0,
          tokenToughness: 0,
          tokenKeywords: [],
          counters: emptyCounters(),
        };
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + 1,
          seats: {
            ...next.seats,
            [seatId]: {
              ...curSeat,
              battlefield: [...curSeat.battlefield, landToken],
            },
          },
          log: [
            ...next.log,
            `🪐 ${prefix} criou a ficha de terreno ${landToken.tokenName} (${act.tapped ? 'virada, ' : ''}{T}: qualquer cor)!`,
          ],
        };
        break;
      }

      case 'CREATE_TREASURE_TOKEN': {
        const qty = Math.max(1, act.amount ?? 1);
        for (let i = 0; i < qty; i += 1) {
          next = arenaCreateToken(next, seatId, 'TREASURE');
        }
        break;
      }

      case 'ADD_PLUS_ONE': {
        const myCreatures = seat.battlefield.filter((p) =>
          isPermanentCurrentlyCreature(next, p)
        );
        if (myCreatures.length > 0) {
          const targetPerm = myCreatures[0];
          const amt = Math.max(1, act.amount ?? 1);
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...seat,
                battlefield: seat.battlefield.map((p) =>
                  p.instanceId === targetPerm.instanceId
                    ? {
                        ...p,
                        counters: normalizeCounters({
                          ...p.counters,
                          plusOne: p.counters.plusOne + amt,
                        }),
                      }
                    : p
                ),
              },
            },
            log: [...next.log, `✨ ${prefix} colocou +${amt}/+${amt} em uma criatura!`],
          };
        }
        break;
      }

      case 'DRAW_CARD': {
        const curSeat = next.seats[seatId];
        const qty = Math.max(1, act.amount ?? 1);
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawFromSeat(curSeat, qty) },
          log: [...next.log, `📖 ${prefix} ${curSeat.name} comprou ${qty} carta(s)!`],
        };
        break;
      }

      case 'GAIN_LIFE': {
        next = applyHpDelta(next, seatId, Math.max(1, act.amount ?? 2), card.name);
        break;
      }

      case 'SEARCH_LIBRARY': {
        const curSeat = next.seats[seatId];
        const filter = act.tutorFilter ?? 'any';
        const deckCopy = [...curSeat.deck];
        const idx = deckCopy.findIndex((cid) => {
          const def = CARDS_BY_ID.get(extractCardId(cid));
          if (!def) return false;
          if (filter === 'land') return def.type === 'LAND';
          if (filter === 'creature') return def.type === 'CREATURE';
          return true;
        });
        if (idx >= 0) {
          const picked = deckCopy.splice(idx, 1)[0];
          const pickedDef = CARDS_BY_ID.get(extractCardId(picked));
          const pickedName = pickedDef?.name ?? picked;
          if (act.tutorToBattlefield && pickedDef && (pickedDef.type === 'LAND' || pickedDef.type === 'CREATURE')) {
            const newPerm: ArenaPermanent = {
              instanceId: `tut_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
              cardId: pickedDef.id,
              controller: seatId,
              tapped: Boolean(act.tapped),
              summoningSickness: pickedDef.type === 'CREATURE',
              tempPowerMod: 0,
              tempToughnessMod: 0,
              counters: emptyCounters(),
            };
            next = {
              ...next,
              nextInstanceSeq: next.nextInstanceSeq + 1,
              seats: {
                ...next.seats,
                [seatId]: {
                  ...curSeat,
                  deck: deckCopy,
                  battlefield: [...curSeat.battlefield, newPerm],
                },
              },
              log: [
                ...next.log,
                `🔎 ${prefix} buscou ${pickedName} no grimório e colocou em campo${act.tapped ? ' (virada)' : ''}!`,
              ],
            };
          } else {
            next = {
              ...next,
              seats: {
                ...next.seats,
                [seatId]: {
                  ...curSeat,
                  deck: deckCopy,
                  hand: [...curSeat.hand, picked],
                },
              },
              log: [...next.log, `🔎 ${prefix} buscou ${pickedName} no grimório e colocou na mão!`],
            };
          }
        }
        break;
      }

      case 'SCRY_OR_SURVEIL': {
        const qty = Math.min(4, Math.max(1, act.amount ?? 1));
        const curSeat = next.seats[seatId];
        const isSurveil = /surveil|vigiar/i.test(card.name + ' ' + (getDynamicCardRecord(card.id)?.oracleText ?? ''));
        if (seatId === 'PLAYER' && curSeat.deck.length > 0) {
          const topCards = curSeat.deck.slice(0, qty);
          next = {
            ...next,
            pendingScry: {
              id: `scry_${next.nextInstanceSeq}`,
              seatId,
              sourceCardName: card.name,
              kind: isSurveil ? 'SURVEIL' : 'SCRY',
              cardIds: topCards,
            },
            log: [
              ...next.log,
              `🔮 ${prefix} ${seat.name} abriu ${isSurveil ? 'Vigiar' : 'Vidência'} ${topCards.length}.`,
            ],
          };
        } else {
          next = {
            ...next,
            log: [...next.log, `🔮 ${prefix} ${seat.name} fez ${isSurveil ? 'Vigiar' : 'Vidência'} ${qty}.`],
          };
        }
        break;
      }
    }
  }

  return next;
}

/**
 * Checks whether a card in the revealed opponent hand is a legal pick for the active Hand Reveal modal.
 */
export function isCardEligibleForHandReveal(
  card: CardDef,
  action: PendingHandReveal['action']
): boolean {
  if (action === 'REVEAL_ONLY') return false;
  if (action === 'DISCARD_NONCREATURE_NONLAND') {
    return card.type !== 'LAND' && card.type !== 'CREATURE';
  }
  return card.type !== 'LAND';
}

/**
 * Resolves an active opponent hand reveal modal (Thoughtseize, Duress, Zero, Deep-Cavern Bat, Peek, etc.).
 * Pass chosenHandIndex = null to finish without picking (when optional, reveal-only, or no legal cards exist).
 */
export function arenaResolveHandReveal(
  state: ArenaDuelState,
  chosenHandIndex?: number | null
): ArenaDuelState {
  const rev = state.pendingHandReveal;
  if (!rev) return state;

  const viewer = state.seats[rev.viewerSeatId];
  const target = state.seats[rev.targetSeatId];
  if (!viewer || !target) {
    return { ...state, pendingHandReveal: null };
  }

  let next: ArenaDuelState = { ...state, pendingHandReveal: null };

  if (
    rev.action === 'REVEAL_ONLY' ||
    chosenHandIndex === null ||
    chosenHandIndex === undefined ||
    chosenHandIndex < 0 ||
    chosenHandIndex >= target.hand.length
  ) {
    if (rev.lifeLossOnPick && rev.lifeLossOnPick > 0) {
      next = applyHpDelta(next, rev.viewerSeatId, -rev.lifeLossOnPick, rev.sourceCardName);
    }
    return checkArenaWinner({
      ...next,
      log: [
        ...next.log,
        `👁️ ${viewer.name} concluiu a inspeção da mão de ${target.name} (${rev.sourceCardName}).`,
      ],
    });
  }

  const pickedHandId = target.hand[chosenHandIndex];
  const pickedCard = CARDS_BY_ID.get(extractCardId(pickedHandId));
  if (!pickedCard || !isCardEligibleForHandReveal(pickedCard, rev.action)) {
    return state;
  }

  const isExile = rev.action === 'EXILE_NONLAND';
  const updatedHand = [
    ...target.hand.slice(0, chosenHandIndex),
    ...target.hand.slice(chosenHandIndex + 1),
  ];

  next = {
    ...next,
    seats: {
      ...next.seats,
      [rev.targetSeatId]: {
        ...target,
        hand: updatedHand,
        exile: isExile ? [...target.exile, pickedCard.id] : target.exile,
        graveyard: !isExile ? [...target.graveyard, pickedCard.id] : target.graveyard,
      },
    },
    log: [
      ...next.log,
      `👁️ [${rev.sourceCardName}] ${viewer.name} escolheu e ${isExile ? 'exilou' : 'fez descartar'} ${pickedCard.name} da mão de ${target.name}!`,
    ],
  };

  if (rev.lifeLossOnPick && rev.lifeLossOnPick > 0) {
    next = applyHpDelta(next, rev.viewerSeatId, -rev.lifeLossOnPick, rev.sourceCardName);
  }

  return checkArenaWinner(next);
}

/**
 * Resolves an interactive Scry N (Topo / Fundo) or Surveil N (Topo / Cemitério) modal,
 * and performs any queued drawAfter (e.g. Opt / Consider).
 */
export function arenaResolveScry(
  state: ArenaDuelState,
  decisions: Record<number, 'TOP' | 'BOTTOM' | 'GRAVEYARD'>
): ArenaDuelState {
  const scry = state.pendingScry;
  if (!scry) return state;
  const seat = state.seats[scry.seatId];
  if (!seat) return { ...state, pendingScry: null };

  const count = Math.min(scry.cardIds.length, seat.deck.length);
  const inspected = seat.deck.slice(0, count);
  const restDeck = seat.deck.slice(count);

  const toTop: string[] = [];
  const toBottom: string[] = [];
  const toGy: string[] = [];

  inspected.forEach((cid, idx) => {
    const choice = decisions[idx] ?? 'TOP';
    if (choice === 'GRAVEYARD' && scry.kind === 'SURVEIL') {
      toGy.push(extractCardId(cid));
    } else if (choice === 'BOTTOM') {
      toBottom.push(cid);
    } else {
      toTop.push(cid);
    }
  });

  let updatedSeat: ArenaSeatState = {
    ...seat,
    deck: [...toTop, ...restDeck, ...toBottom],
    graveyard: [...seat.graveyard, ...toGy],
  };

  if (scry.drawAfter && scry.drawAfter > 0) {
    updatedSeat = drawFromSeat(updatedSeat, scry.drawAfter);
  }

  return {
    ...state,
    pendingScry: null,
    seats: {
      ...state.seats,
      [scry.seatId]: updatedSeat,
    },
    log: [
      ...state.log,
      `🔮 [${scry.sourceCardName}] ${seat.name} concluiu ${scry.kind === 'SURVEIL' ? 'Vigiar' : 'Vidência'}: ${toTop.length} no topo${toBottom.length > 0 ? `, ${toBottom.length} no fundo` : ''}${toGy.length > 0 ? `, ${toGy.length} no cemitério` : ''}${scry.drawAfter ? ` e comprou ${scry.drawAfter} carta(s)` : ''}.`,
    ],
  };
}

/**
 * Shared executor for Saga chapters, Class levels, Aura effects, and Enchantment/Battle ETBs.
 */
function executeChapterOrEtbEffect(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  effectKind: ChapterEffectKind,
  amount: number,
  label: string,
  extra?: { tapped?: boolean; landSubtype?: string }
): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  if (!seat || seat.eliminated) return state;
  const enemyId = getEnemySeatIds(next, seatId)[0];

  switch (effectKind) {
    case 'CREATE_TOKEN': {
      for (let i = 0; i < Math.max(1, amount); i += 1) {
        next = arenaCreateToken(next, seatId, 'SOLDIER');
      }
      return {
        ...next,
        log: [...next.log, `${label} criou ${amount} ficha(s) 1/1 para ${seat.name}!`],
      };
    }
    case 'DRAW_CARD': {
      const cur = next.seats[seatId];
      return {
        ...next,
        seats: { ...next.seats, [seatId]: drawFromSeat(cur, Math.max(1, amount)) },
        log: [...next.log, `${label} ${seat.name} comprou ${amount} carta(s)!`],
      };
    }
    case 'DEAL_DAMAGE': {
      if (!enemyId) return next;
      const eSeat = next.seats[enemyId];
      const enemyCreatures = eSeat.battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      if (enemyCreatures.length > 0) {
        const t = enemyCreatures[0];
        const stats = arenaGetEffectiveStats(next, t);
        if (amount >= stats.toughness) {
          return killArenaCreature(next, enemyId, t.instanceId, label);
        }
        return {
          ...next,
          seats: {
            ...next.seats,
            [enemyId]: {
              ...eSeat,
              battlefield: eSeat.battlefield.map((p) =>
                p.instanceId === t.instanceId
                  ? { ...p, tempToughnessMod: p.tempToughnessMod - amount }
                  : p
              ),
            },
          },
          log: [...next.log, `${label} causou ${amount} de dano a uma criatura inimiga!`],
        };
      }
      return applyHpDelta(next, enemyId, -amount, label);
    }
    case 'DESTROY_OR_EXILE': {
      if (!enemyId) return next;
      const eSeat = next.seats[enemyId];
      const enemyCreatures = eSeat.battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      if (enemyCreatures.length > 0) {
        return killArenaCreature(next, enemyId, enemyCreatures[0].instanceId, label);
      }
      return next;
    }
    case 'ADD_PLUS_ONE': {
      const myCreatures = seat.battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      if (myCreatures.length === 0) return next;
      const targetPerm = myCreatures[0];
      return {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            battlefield: seat.battlefield.map((p) =>
              p.instanceId === targetPerm.instanceId
                ? {
                    ...p,
                    counters: normalizeCounters({
                      ...p.counters,
                      plusOne: p.counters.plusOne + Math.max(1, amount),
                    }),
                  }
                : p
            ),
          },
        },
        log: [...next.log, `${label} colocou +${amount}/+${amount} em uma criatura de ${seat.name}!`],
      };
    }
    case 'GAIN_LIFE': {
      return applyHpDelta(next, seatId, Math.max(1, amount), label);
    }
    case 'DISCARD_OPPONENT': {
      if (!enemyId) return next;
      const eSeat = next.seats[enemyId];
      if (eSeat.hand.length === 0) return next;
      const dropped = eSeat.hand[eSeat.hand.length - 1];
      return {
        ...next,
        seats: {
          ...next.seats,
          [enemyId]: {
            ...eSeat,
            hand: eSeat.hand.slice(0, -1),
            graveyard: [...eSeat.graveyard, extractCardId(dropped)],
          },
        },
        log: [...next.log, `${label} fez ${eSeat.name} descartar 1 carta!`],
      };
    }
    case 'RETURN_FROM_GY': {
      if (seat.graveyard.length === 0) return next;
      const recovered = seat.graveyard[seat.graveyard.length - 1];
      return {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            graveyard: seat.graveyard.slice(0, -1),
            hand: [...seat.hand, recovered],
          },
        },
        log: [...next.log, `${label} retornou 1 carta do cemitério para a mão de ${seat.name}!`],
      };
    }
    case 'SEARCH_LAND':
    case 'SEARCH_LAND_TO_BATTLEFIELD': {
      const sub = extra?.landSubtype?.toLowerCase();
      let landIdx = -1;
      if (sub) {
        landIdx = seat.deck.findIndex((cid) => {
          const base = extractCardId(cid);
          const d = CARDS_BY_ID.get(base);
          return (
            d?.type === 'LAND' &&
            (base === sub || d.name.toLowerCase().includes(sub))
          );
        });
      }
      if (landIdx < 0) {
        landIdx = seat.deck.findIndex((cid) => {
          const d = CARDS_BY_ID.get(extractCardId(cid));
          return d?.type === 'LAND';
        });
      }
      if (landIdx < 0) return next;
      const foundId = seat.deck[landIdx];
      const foundCard = CARDS_BY_ID.get(extractCardId(foundId));
      const nextDeck = [...seat.deck.slice(0, landIdx), ...seat.deck.slice(landIdx + 1)];
      if (effectKind === 'SEARCH_LAND_TO_BATTLEFIELD') {
        const landPerm: ArenaPermanent = {
          instanceId: `ap_saga_land_${next.nextInstanceSeq}`,
          cardId: extractCardId(foundId),
          controller: seatId,
          tapped: Boolean(extra?.tapped),
          summoningSickness: false,
          tempPowerMod: 0,
          tempToughnessMod: 0,
          counters: emptyCounters(),
        };
        return {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + 1,
          seats: {
            ...next.seats,
            [seatId]: {
              ...seat,
              deck: nextDeck,
              battlefield: [...seat.battlefield, landPerm],
            },
          },
          log: [
            ...next.log,
            `🏔️ ${label} buscou ${foundCard?.name ?? 'terreno'} no grimório e colocou no campo${extra?.tapped ? ' virado' : ''}!`,
          ],
        };
      }
      return {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            deck: nextDeck,
            hand: [...seat.hand, foundId],
          },
        },
        log: [...next.log, `${label} buscou ${foundCard?.name ?? '1 terreno'} no grimório para a mão de ${seat.name}!`],
      };
    }
    case 'SACRIFICE_OWN_LAND': {
      const myLand = seat.battlefield.find(
        (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
      );
      if (!myLand) return next;
      const lName =
        myLand.tokenName ?? CARDS_BY_ID.get(extractCardId(myLand.cardId))?.name ?? 'terreno';
      return {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            battlefield: seat.battlefield.filter((p) => p.instanceId !== myLand.instanceId),
            graveyard: myLand.isToken ? seat.graveyard : [...seat.graveyard, myLand.cardId],
          },
        },
        log: [...next.log, `🌋 ${label} ${seat.name} sacrificou ${lName}.`],
      };
    }
    case 'GRANT_ETB_PLUS_ONE_HASTE_TURN': {
      return {
        ...next,
        turnFlags: {
          ...next.turnFlags,
          etbPlusOneHasteBySeat: {
            ...(next.turnFlags.etbPlusOneHasteBySeat ?? {}),
            [seatId]: true,
          },
        },
        log: [
          ...next.log,
          `⚡ ${label} criaturas que entrarem sob controle de ${seat.name} neste turno ganham +1/+1 e Ímpeto!`,
        ],
      };
    }
    default:
      return next;
  }
}

/**
 * Official MTG Crew N (Rule 702.122):
 * Tap any number of untapped creatures you control (other than the Vehicle) with total power >= N;
 * the Vehicle becomes an artifact creature until end of turn!
 */
export function arenaCrewVehicle(
  state: ArenaDuelState,
  seatId: SeatId,
  vehiclePermId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;

  const vehicle = seat.battlefield.find((p) => p.instanceId === vehiclePermId);
  if (!vehicle || vehicle.isCrewedThisTurn) return state;
  const card = CARDS_BY_ID.get(extractCardId(vehicle.cardId));
  if (!card || getPermanentSubtype(card) !== 'VEHICLE') return state;

  const crewNeed = getVehicleCrewCost(card);
  const candidates = seat.battlefield
    .filter(
      (p) =>
        p.instanceId !== vehiclePermId &&
        !p.tapped &&
        isPermanentCurrentlyCreature(state, p)
    )
    .map((p) => ({ perm: p, power: arenaGetEffectiveStats(state, p).power }))
    .filter((c) => c.power > 0)
    .sort((a, b) => a.power - b.power);

  let sum = 0;
  const chosenIds = new Set<string>();
  for (const c of candidates) {
    if (sum >= crewNeed) break;
    chosenIds.add(c.perm.instanceId);
    sum += c.power;
  }
  if (sum < crewNeed) return state;

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          if (p.instanceId === vehiclePermId) {
            return { ...p, isCrewedThisTurn: true };
          }
          if (chosenIds.has(p.instanceId)) {
            return { ...p, tapped: true };
          }
          return p;
        }),
      },
    },
    log: [
      ...state.log,
      `🚗 ${seat.name} tripulou ${card.name} (Tripular ${crewNeed} · poder ${sum})! Agora é criatura até o fim do turno.`,
    ],
  };
}

/**
 * Official MTG Class Level Up (Sorcery speed):
 * Pays the mana cost for the next level (Level 2 / Level 3) from seat.manaPool,
 * increments counters.charge, and resolves that level's effect.
 */
export function arenaLevelUpClass(
  state: ArenaDuelState,
  seatId: SeatId,
  classPermId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  if (state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;

  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;
  const perm = seat.battlefield.find((p) => p.instanceId === classPermId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card || getPermanentSubtype(card) !== 'CLASS') return state;

  const curLevel = Math.max(1, perm.counters?.charge ?? 1);
  const levels = parseClassLevels(card);
  const nextDef = levels.find((l) => l.level === curLevel + 1);
  if (!nextDef) return state;

  const costCard: CardDef = {
    ...card,
    id: `class_lvl_${card.id}_${nextDef.level}`,
    manaCost: nextDef.manaCost,
    cmc: 0,
  };
  const paidPool = arenaCanPayMana(seat.manaPool, costCard, state);
  if (!paidPool) return state;

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paidPool,
        battlefield: seat.battlefield.map((p) =>
          p.instanceId === classPermId
            ? {
                ...p,
                counters: normalizeCounters({
                  ...p.counters,
                  charge: nextDef.level,
                }),
              }
            : p
        ),
      },
    },
    log: [
      ...state.log,
      `🎓 ${seat.name} evoluiu ${card.name} para Nível ${nextDef.level} (${nextDef.manaCost})!`,
    ],
  };

  if (nextDef.effectKind !== 'GENERIC') {
    next = executeChapterOrEtbEffect(
      next,
      seatId,
      card,
      nextDef.effectKind,
      nextDef.amount,
      `🎓 [${card.name} · Nv. ${nextDef.level}]`
    );
  }

  return checkArenaWinner(next);
}

function applyEquipmentGrant(perm: ArenaPermanent, grant: EquipmentGrant): ArenaPermanent {
  const kw = new Set(perm.tempKeywords ?? []);
  for (const k of grant.keywords) kw.add(k);
  return {
    ...perm,
    tempPowerMod: perm.tempPowerMod + grant.power,
    tempToughnessMod: perm.tempToughnessMod + grant.toughness,
    tempKeywords: kw.size > 0 ? Array.from(kw) : undefined,
    suppressedKeywords: Array.from(
      new Set([...(perm.suppressedKeywords ?? []), ...grant.losesKeywords])
    ),
    protectionColors: Array.from(
      new Set([...(perm.protectionColors ?? []), ...grant.protectionColors])
    ),
  };
}

function revertEquipmentGrant(perm: ArenaPermanent, grant: EquipmentGrant): ArenaPermanent {
  const kw = new Set(perm.tempKeywords ?? []);
  for (const k of grant.keywords) kw.delete(k);
  return {
    ...perm,
    tempPowerMod: perm.tempPowerMod - grant.power,
    tempToughnessMod: perm.tempToughnessMod - grant.toughness,
    tempKeywords: kw.size > 0 ? Array.from(kw) : undefined,
    suppressedKeywords: (perm.suppressedKeywords ?? []).filter(
      (k) => !grant.losesKeywords.includes(k)
    ),
    protectionColors: (perm.protectionColors ?? []).filter(
      (c) => !grant.protectionColors.includes(c)
    ),
  };
}

export function arenaEquipArtifact(
  state: ArenaDuelState,
  seatId: SeatId,
  equipmentPermId: string,
  targetCreaturePermId: string,
  freeAttach = false
): ArenaDuelState {
  let working = state;
  let seat = working.seats[seatId];
  if (!seat || seat.eliminated) return state;
  const equip = seat.battlefield.find((p) => p.instanceId === equipmentPermId);
  const target = seat.battlefield.find((p) => p.instanceId === targetCreaturePermId);
  if (!equip || !target) return state;
  const equipCard = CARDS_BY_ID.get(extractCardId(equip.cardId));
  if (!equipCard || !isEquipmentCard(equipCard)) return state;
  if (!isPermanentCurrentlyCreature(working, target)) return state;

  // Official Equip: validate and pay the full parsed cost (reduced by Puresteel/Fervent).
  // freeAttach is used by Sigarda's Aid-style ETB triggers (no Equip cost).
  const equipCost = freeAttach ? 0 : getEquipmentEquipCost(working, seatId, equipCard);
  if (equipCost > 0) {
    // Equip is an activated ability, not a spell — bypass the Thalia noncreature tax.
    const costStub: CardDef = {
      ...makeCostStub('equip_cost', `{${equipCost}}`),
      type: 'CREATURE',
    };
    if (arenaCanPayMana(seat.manaPool, costStub, working) === null) {
      const sources = seat.battlefield.filter(
        (p) => p.instanceId !== equipmentPermId && arenaCanTapMana(working, p)
      );
      for (const source of sources) {
        working = arenaTapMana(working, seatId, source.instanceId);
        seat = working.seats[seatId];
        if (arenaCanPayMana(seat.manaPool, costStub, working) !== null) break;
      }
    }
    const paidPool = arenaCanPayMana(seat.manaPool, costStub, working);
    if (!paidPool) {
      return {
        ...state,
        log: [
          ...state.log,
          `⚠️ ${seat.name} não tem mana para pagar Equipar {${equipCost}} de ${equipCard.name}.`,
        ],
      };
    }
    working = {
      ...working,
      seats: {
        ...working.seats,
        [seatId]: { ...working.seats[seatId], manaPool: paidPool },
      },
    };
    seat = working.seats[seatId];
  }

  const grant = parseEquipmentGrant(equipCard);
  const artifactCount = arenaCountArtifacts(working, seatId);
  const isPlating = equipCard.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT';
  const prevTargetId = equip.equippedToPermId;

  const nextBoard = seat.battlefield.map((p) => {
    if (p.instanceId === equipmentPermId) {
      return { ...p, equippedToPermId: targetCreaturePermId };
    }
    if (isPlating) {
      // Cranial Plating: single source of truth via attachedGearId (+1/+0 per artifact)
      if (p.instanceId === targetCreaturePermId) {
        return { ...p, attachedGearId: 'cranial-plating' };
      }
      if (p.attachedGearId === 'cranial-plating') {
        return { ...p, attachedGearId: undefined };
      }
      return p;
    }
    let updated = p;
    if (prevTargetId && prevTargetId !== targetCreaturePermId && updated.instanceId === prevTargetId) {
      updated = revertEquipmentGrant(updated, grant);
    }
    if (updated.instanceId === targetCreaturePermId && prevTargetId !== targetCreaturePermId) {
      updated = applyEquipmentGrant(updated, grant);
    }
    return updated;
  });

  const targetName =
    CARDS_BY_ID.get(extractCardId(target.cardId))?.name ??
    target.tokenName ??
    'Criatura';
  const extras: string[] = [];
  if (isPlating) extras.push(`+${Math.max(1, artifactCount)}/+0`);
  else {
    if (grant.power !== 0 || grant.toughness !== 0) {
      extras.push(`+${grant.power}/+${grant.toughness}`);
    }
    if (grant.keywords.length > 0) extras.push(grant.keywords.join(', '));
    if (grant.losesKeywords.length > 0) extras.push(`perde ${grant.losesKeywords.join(', ')}`);
  }
  if (grant.protectionColors.length > 0) extras.push('proteção');
  const bonusLabel = extras.length > 0 ? extras.join(', ') : 'sem bônus';
  return {
    ...working,
    seats: {
      ...working.seats,
      [seatId]: {
        ...seat,
        battlefield: nextBoard,
      },
    },
    log: [
      ...working.log,
      `⚔️ ${seat.name} equipou ${equipCard.name} em ${targetName} (${bonusLabel})${freeAttach ? " [Sigarda's Aid]" : equipCost > 0 ? ` [Equipar {${equipCost}}]` : ' [Equipar {0}]'}.`,
    ],
  };
}

/**
 * AI auto-equip: attaches each Equipment to the best friendly creature before combat,
 * paying the real Equip cost (so Cranial Plating/Colossus Hammer/Sword actually matter).
 */
export function arenaAiAutoEquip(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  if (!seat || seat.eliminated) return next;
  const equipments = seat.battlefield.filter((p) => {
    const c = getArenaPermanentCardDef(p);
    return Boolean(c && isEquipmentCard(c));
  });
  const usedTargets = new Set<string>();
  for (const eq of equipments) {
    const eqNow = next.seats[seatId].battlefield.find(
      (p) => p.instanceId === eq.instanceId
    );
    if (!eqNow) continue;
    if (eqNow.equippedToPermId) {
      const cur = next.seats[seatId].battlefield.find(
        (p) => p.instanceId === eqNow.equippedToPermId
      );
      if (cur && isPermanentCurrentlyCreature(next, cur)) continue;
    }
    const candidates = next.seats[seatId].battlefield.filter(
      (p) => p.instanceId !== eq.instanceId && isPermanentCurrentlyCreature(next, p)
    );
    if (candidates.length === 0) continue;
    const best = [...candidates].sort((a, b) => {
      const sa = arenaGetEffectiveStats(next, a);
      const sb = arenaGetEffectiveStats(next, b);
      const ta = usedTargets.has(a.instanceId) ? 1 : 0;
      const tb = usedTargets.has(b.instanceId) ? 1 : 0;
      return ta - tb || sb.power - sa.power || sb.toughness - sa.toughness;
    })[0];
    const after = arenaEquipArtifact(next, seatId, eq.instanceId, best.instanceId);
    const attached = after.seats[seatId].battlefield.find(
      (p) => p.instanceId === eq.instanceId
    )?.equippedToPermId;
    if (attached === best.instanceId) {
      usedTargets.add(best.instanceId);
      next = after;
    }
  }
  return next;
}

function applyLoyaltyOracleEffect(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  pwName: string,
  label: string,
  pwCard: CardDef,
  oracleAbilityText: string,
  target?: ArenaTarget
): ArenaDuelState {
  let next: ArenaDuelState = {
    ...state,
    log: [...state.log, `🌌 ${pwName} (${label}): ${oracleAbilityText}`],
  };
  const enemies = getEnemySeatIds(next, seatId);
  const enemyId = enemies[0];

  // Jace, Wielder of Mysteries (−8): draw seven cards; if the library is empty
  // afterwards (or fewer than seven cards remain), the player wins the game.
  if (/draw seven cards/i.test(oracleAbilityText)) {
    const curSeat = next.seats[seatId];
    const beforeDeck = curSeat.deck.length;
    const afterDraw = drawFromSeat(curSeat, 7);
    const drawnQty = Math.max(0, beforeDeck - afterDraw.deck.length);
    const deckEmptyNow = beforeDeck < 7 || afterDraw.deck.length === 0;
    next = {
      ...next,
      seats: { ...next.seats, [seatId]: afterDraw },
      log: [...next.log, `📘 ${pwName} (${label}): comprou ${drawnQty} carta(s)!`],
    };
    if (drawnQty > 0) next = applySheoldredOnDraw(next, seatId, drawnQty);
    if (deckEmptyNow && !next.winnerTeam) {
      return {
        ...next,
        winnerTeam: curSeat.teamId,
        log: [
          ...next.log,
          `🏆 [${pwName} ${label}] ${curSeat.name} venceu com o grimório vazio!`,
        ],
      };
    }
    return next;
  }

  const becomeCreature = oracleAbilityText.match(
    /becomes a (\d+)\/(\d+)[^.]*?creature/i
  );
  const massPower = oracleAbilityText.match(
    /destroy all creatures with power (\d+) or greater/i
  );
  const libraryExile = /exile all cards from target player'?s library/i.test(
    oracleAbilityText
  );
  if (becomeCreature) {
    const newPower = Number.parseInt(becomeCreature[1], 10) || 5;
    const newToughness = Number.parseInt(becomeCreature[2], 10) || 5;
    const gainedKw = /indestructible/i.test(oracleAbilityText)
      ? ['Indestructible']
      : [];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...next.seats[seatId],
          battlefield: next.seats[seatId].battlefield.map((p) =>
            p.instanceId === pwPermId
              ? {
                  ...p,
                  isCreatureUntilEndOfTurn: true,
                  tempPowerMod: p.tempPowerMod + newPower,
                  tempToughnessMod: p.tempToughnessMod + newToughness,
                  tempKeywords:
                    gainedKw.length > 0
                      ? Array.from(new Set([...(p.tempKeywords ?? []), ...gainedKw]))
                      : p.tempKeywords,
                }
              : p
          ),
        },
      },
      log: [
        ...next.log,
        `🌌 ${pwName} (${label}) tornou-se criatura ${newPower}/${newToughness}${gainedKw.length ? ' com Indestrutível' : ''} até o fim do turno!`,
      ],
    };
  } else if (massPower) {
    const minPower = Number.parseInt(massPower[1], 10) || 4;
    for (const sid of [...next.seatOrder]) {
      const victims = next.seats[sid].battlefield.filter(
        (p) =>
          isPermanentCurrentlyCreature(next, p) &&
          arenaGetEffectiveStats(next, p).power >= minPower
      );
      for (const v of victims) {
        next = killArenaCreature(next, sid, v.instanceId, `${pwName} (${label})`);
      }
    }
  } else if (
    /prevent all damage that would be dealt to and dealt by target permanent|previne todo o dano.*permanente alvo/i.test(
      oracleAbilityText
    )
  ) {
    // Dovin, Hand of Control (-1): prevent all damage to and dealt by target
    // permanent an opponent controls until your next turn.
    const targetSeatId =
      target?.seatId && !next.seats[target.seatId]?.eliminated
        ? target.seatId
        : enemyId;
    if (targetSeatId) {
      const eSeat = next.seats[targetSeatId];
      const targetPerm =
        (target?.permanentId
          ? eSeat.battlefield.find((p) => p.instanceId === target?.permanentId)
          : undefined) ?? eSeat.battlefield.find((p) => isPermanentCurrentlyCreature(next, p));
      if (targetPerm) {
        const tName =
          targetPerm.tokenName ??
          CARDS_BY_ID.get(extractCardId(targetPerm.cardId))?.name ??
          'permanente';
        next = {
          ...next,
          seats: {
            ...next.seats,
            [targetSeatId]: {
              ...eSeat,
              battlefield: eSeat.battlefield.map((p) =>
                p.instanceId === targetPerm.instanceId
                  ? { ...p, preventDamageUntilTurn: next.turn + 1 }
                  : p
              ),
            },
          },
          log: [
            ...next.log,
            `⚖️ ${pwName} (${label}): preveniu todo dano de ${tName} até seu próximo turno.`,
          ],
        };
      } else {
        next = {
          ...next,
          log: [...next.log, `⚖️ ${pwName} (${label}): sem alvo válido para prevenir dano.`],
        };
      }
    }
  } else if (libraryExile) {
    const victimId =
      target?.seatId && target.seatId !== seatId && !next.seats[target.seatId]?.eliminated
        ? target.seatId
        : enemyId;
    if (victimId) {
      const vs = next.seats[victimId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [victimId]: {
            ...vs,
            exile: [...vs.exile, ...vs.deck],
            deck: [...vs.hand],
            hand: [],
          },
        },
        log: [
          ...next.log,
          `📚 ${pwName} (${label}): ${vs.name} exilou o grimório e embaralhou a mão no grimório!`,
        ],
      };
    }
  } else {
    const actions = parseOracleActionsFromText(oracleAbilityText);
    if (actions.length > 0) {
      next = executeOracleActions(next, seatId, pwCard, actions, {
        sourcePermId: pwPermId,
        target,
        labelPrefix: `🌌 [${pwName} ${label}]`,
      });
    }
  }
  return next;
}

/**
 * Official MTG Planeswalker Loyalty Ability activation (once per turn during Main Phase).
 * - PLUS_1: +1 Loyalty and creates a 1/1 Soldier token.
 * - MINUS_2: -2 Loyalty (checks SBA <= 0), draws 1 card and deals 2 damage to an opponent.
 */
export function arenaActivateLoyalty(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  mode: string,
  target?: ArenaTarget
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  if (state.stack.length > 0) return state;

  const pw = seat.battlefield.find((p) => p.instanceId === pwPermId);
  if (!pw || pw.loyaltyActivatedTurn === state.turn) return state;

  const curLoyalty = pw.counters.loyalty;
  const cid = extractCardId(pw.cardId);
  const pwCard = CARDS_BY_ID.get(cid);
  const pwName = pwCard?.name ?? 'Planeswalker';
  const lowPwName = pwName.toLowerCase();
  const isLiliana =
    cid === 'liliana-dreadhorde-general' ||
    pwCard?.rulesId === 'WOTS_LILIANA_DREADHORDE' ||
    lowPwName.includes('liliana, dreadhorde') ||
    lowPwName.includes('liliana, general da horda');

  // Official MTG 2026 Oracle Loyalty Abilities per Planeswalker!
  if (state.rulesMode === 'OFFICIAL_MTG') {
    const parsedLoyalty = pwCard ? parsePlaneswalkerLoyaltyAbilities(pwCard) : [];
    let delta = 1;
    let label = '+1';
    let oracleAbilityText: string | undefined;
    if (mode.startsWith('ABILITY:') && parsedLoyalty.length > 0) {
      const idx = Number.parseInt(mode.slice('ABILITY:'.length), 10);
      const ab = parsedLoyalty[idx];
      if (!ab) return state;
      delta = ab.delta;
      label = ab.costLabel;
      oracleAbilityText = ab.text;
    } else {
      if (isLiliana) {
        delta = mode === 'MINUS_2' && curLoyalty >= 4 ? -4 : 1;
        label = delta === -4 ? '-4' : '+1';
      } else if (cid === 'dovin-hand-of-control') {
        delta = -1;
        label = '-1';
      } else if (cid === 'gideon-blackblade') {
        delta = mode === 'MINUS_2' && curLoyalty >= 6 ? -6 : 1;
        label = delta === -6 ? '-6' : '+1';
      } else if (cid === 'chandra-fire-artisan') {
        delta = mode === 'MINUS_2' && curLoyalty >= 7 ? -7 : 1;
        label = delta === -7 ? '-7' : '+1';
      } else if (cid === 'domri-anarch-of-bolas') {
        delta = mode === 'MINUS_2' && curLoyalty >= 2 ? -2 : 1;
        label = delta === -2 ? '-2' : '+1';
      } else if (cid === 'jace-wielder-of-mysteries') {
        delta = mode === 'MINUS_2' && curLoyalty >= 8 ? -8 : 1;
        label = delta === -8 ? '-8' : '+1';
      } else if (cid === 'nicol-bolas-dragon-god') {
        delta = mode === 'MINUS_2' && curLoyalty >= 3 ? -3 : 1;
        label = delta === -3 ? '-3' : '+1';
      } else {
        delta = mode === 'MINUS_2' && curLoyalty >= 2 ? -2 : 1;
        label = delta < 0 ? `${delta}` : '+1';
      }
      // Legacy callers (AI / PvP send PLUS_1 or MINUS_2): map to the real parsed
      // Scryfall abilities so imported planeswalkers still use their printed costs.
      if (parsedLoyalty.length > 0) {
        const idx = mode === 'MINUS_2' && parsedLoyalty.length > 1 ? 1 : 0;
        const ab = parsedLoyalty[idx];
        delta = ab.delta;
        label = ab.costLabel;
        oracleAbilityText = ab.text;
      }
    }

    if (delta < 0 && curLoyalty < Math.abs(delta)) return state;
    const nextLoyalty = curLoyalty + delta;

    const updatedBoard =
      nextLoyalty <= 0
        ? seat.battlefield.filter((p) => p.instanceId !== pwPermId)
        : seat.battlefield.map((p) =>
            p.instanceId === pwPermId
              ? {
                  ...p,
                  loyaltyActivatedTurn: state.turn,
                  counters: { ...p.counters, loyalty: nextLoyalty },
                }
              : p
          );

    let next: ArenaDuelState = {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          battlefield: updatedBoard,
          graveyard: nextLoyalty <= 0 ? [...seat.graveyard, pw.cardId] : seat.graveyard,
        },
      },
      log: [
        ...state.log,
        `🌟 ${seat.name} ativou Lealdade (${label}) de ${pwName} (${nextLoyalty} lealdade).`,
      ],
    };

    const enemies = getEnemySeatIds(next, seatId);
    const enemyId = enemies[0];

    if (oracleAbilityText !== undefined && pwCard) {
      next = applyLoyaltyOracleEffect(
        next,
        seatId,
        pwPermId,
        pwName,
        label,
        pwCard,
        oracleAbilityText,
        target
      );
    } else if (isLiliana) {
      if (delta === 1) {
        next = arenaCreateToken(next, seatId, 'ZOMBIE');
      } else {
        for (const sid of next.seatOrder) {
          const s = next.seats[sid];
          if (!s || s.eliminated) continue;
          const victims = s.battlefield
            .filter((p) => isPermanentCurrentlyCreature(next, p))
            .slice(0, 2);
          for (const v of victims) {
            next = killArenaCreature(next, sid, v.instanceId, 'Liliana (-4)');
          }
        }
      }
    } else if (cid === 'gideon-blackblade') {
      if (delta === 1) {
        const allyCreature = next.seats[seatId].battlefield.find(
          (p) => p.instanceId !== pwPermId && isPermanentCurrentlyCreature(next, p)
        );
        if (allyCreature) {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...next.seats[seatId],
                battlefield: next.seats[seatId].battlefield.map((p) =>
                  p.instanceId === allyCreature.instanceId
                    ? { ...p, tempKeywords: [...(p.tempKeywords ?? []), 'Lifelink'] }
                    : p
                ),
              },
            },
            log: [...next.log, `🌟 Gideon (+1) concedeu Vínculo com a Vida até o fim do turno.`],
          };
        }
      } else if (enemyId) {
        const nonland = next.seats[enemyId].battlefield.find(
          (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type !== 'LAND'
        );
        if (nonland) {
          next = killArenaCreature(next, enemyId, nonland.instanceId, 'Gideon (-6)', true);
        }
      }
    } else if (cid === 'chandra-fire-artisan') {
      if (delta === 1) {
        const curSeat = next.seats[seatId];
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawFromSeat(curSeat, 1) },
          log: [...next.log, `🔥 Chandra (+1): exilou o topo do grimório (jogável neste turno).`],
        };
      } else if (delta === -7 && enemyId) {
        next = applyHpDelta(next, enemyId, -7, 'Chandra (gatilho de lealdade)');
      }
    } else if (cid === 'domri-anarch-of-bolas') {
      if (delta === 1) {
        const curSeat = next.seats[seatId];
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...curSeat,
              manaPool: { ...curSeat.manaPool, R: curSeat.manaPool.R + 1 },
            },
          },
          log: [...next.log, `🔥 Domri (+1): gerou {R} (criaturas não podem ser anuladas neste turno).`],
        };
      } else if (enemyId) {
        const myCr = next.seats[seatId].battlefield.find((p) =>
          isPermanentCurrentlyCreature(next, p)
        );
        const oppCr = next.seats[enemyId].battlefield.find((p) =>
          isPermanentCurrentlyCreature(next, p)
        );
        if (myCr && oppCr) {
          const mySt = arenaGetEffectiveStats(next, myCr);
          const oppSt = arenaGetEffectiveStats(next, oppCr);
          if (mySt.power >= oppSt.toughness) {
            next = killArenaCreature(next, enemyId, oppCr.instanceId, 'Luta de Domri (-2)');
          }
          if (oppSt.power >= mySt.toughness) {
            next = killArenaCreature(next, seatId, myCr.instanceId, 'Luta de Domri (-2)');
          }
        }
      }
    } else if (cid === 'jace-wielder-of-mysteries') {
      const curSeat = next.seats[seatId];
      if (delta === -8) {
        const beforeDeck = curSeat.deck.length;
        const afterDraw = drawFromSeat(curSeat, 7);
        const drawnQty = Math.max(0, beforeDeck - afterDraw.deck.length);
        const deckEmptyNow = beforeDeck < 7 || afterDraw.deck.length === 0;
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: afterDraw },
          log: [
            ...next.log,
            `📘 Jace (-8): comprou ${drawnQty} carta(s)!`,
          ],
        };
        if (drawnQty > 0) {
          next = applySheoldredOnDraw(next, seatId, drawnQty);
        }
        if (deckEmptyNow && !next.winnerTeam) {
          return {
            ...next,
            winnerTeam: curSeat.teamId,
            log: [
              ...next.log,
              `🏆 [Jace, Manipulador de Mistérios -8] ${curSeat.name} venceu com o grimório vazio!`,
            ],
          };
        }
      } else {
        const milled = curSeat.deck.slice(0, 2);
        const afterMill = {
          ...curSeat,
          deck: curSeat.deck.slice(2),
          graveyard: [...curSeat.graveyard, ...milled],
        };
        if (afterMill.deck.length === 0) {
          return {
            ...next,
            winnerTeam: curSeat.teamId,
            log: [
              ...next.log,
              `🏆 [Jace, Manipulador de Mistérios] ${curSeat.name} venceu ao comprar com grimório vazio!`,
            ],
          };
        }
        next = {
          ...next,
          seats: { ...next.seats, [seatId]: drawFromSeat(afterMill, 1) },
          log: [...next.log, `📘 Jace (+1): triturou ${milled.length} e comprou 1 carta.`],
        };
        next = applySheoldredOnDraw(next, seatId, 1);
      }
    } else if (cid === 'nicol-bolas-dragon-god') {
      if (delta === 1) {
        const updatedSeats = { ...next.seats };
        updatedSeats[seatId] = drawFromSeat(updatedSeats[seatId], 1);
        for (const eid of enemies) {
          const opp = updatedSeats[eid];
          if (opp.hand.length > 0) {
            const exiledCard = opp.hand[opp.hand.length - 1];
            updatedSeats[eid] = {
              ...opp,
              hand: opp.hand.slice(0, -1),
              exile: [...opp.exile, exiledCard],
            };
          }
        }
        next = {
          ...next,
          seats: updatedSeats,
          log: [...next.log, `🐉 Nicol Bolas (+1): comprou 1 carta e cada oponente exilou 1 carta.`],
        };
      } else if (enemyId) {
        const target = next.seats[enemyId].battlefield.find(
          (p) =>
            isPermanentCurrentlyCreature(next, p) ||
            isPlaneswalkerCardId(p.cardId)
        );
        if (target) {
          next = killArenaCreature(next, enemyId, target.instanceId, 'Nicol Bolas (-3)');
        }
      }
    } else if (cid === 'dovin-hand-of-control') {
      const targetSeatId =
        target?.seatId && !next.seats[target.seatId]?.eliminated
          ? target.seatId
          : enemyId;
      if (targetSeatId) {
        const eSeat = next.seats[targetSeatId];
        const targetPerm =
          (target?.permanentId
            ? eSeat.battlefield.find((p) => p.instanceId === target.permanentId)
            : undefined) ??
          eSeat.battlefield.find((p) => isPermanentCurrentlyCreature(next, p));
        if (targetPerm) {
          const tName =
            targetPerm.tokenName ??
            CARDS_BY_ID.get(extractCardId(targetPerm.cardId))?.name ??
            'permanente';
          next = {
            ...next,
            seats: {
              ...next.seats,
              [targetSeatId]: {
                ...eSeat,
                battlefield: eSeat.battlefield.map((p) =>
                  p.instanceId === targetPerm.instanceId
                    ? { ...p, preventDamageUntilTurn: state.turn + 1 }
                    : p
                ),
              },
            },
            log: [
              ...next.log,
              `⚖️ Dovin (-1): preveniu todo dano de ${tName} até seu próximo turno.`,
            ],
          };
        } else {
          next = {
            ...next,
            log: [...next.log, `⚖️ Dovin (-1): sem alvo válido para prevenir dano.`],
          };
        }
      }
    }

    next = emitEvent(next, {
      type: 'ABILITY_ACTIVATED',
      seatId,
      sourcePermId: pwPermId,
      targetSeatId: target?.seatId,
      targetPermId: target?.permanentId,
      cardId: pwCard?.id,
      label: `🌟 ${seat.name} ativou Lealdade (${label}) de ${pwName}`,
      popupText: `◈ ${label}`,
    });

    return checkArenaWinner(next);
  }

  const parsedCasual = pwCard ? parsePlaneswalkerLoyaltyAbilities(pwCard) : [];
  let delta = mode === 'PLUS_1' ? 1 : -2;
  let casualLabel = mode === 'PLUS_1' ? '+1' : '-2';
  let casualText: string | undefined;
  if (parsedCasual.length > 0 && mode.startsWith('ABILITY:')) {
    const ab = parsedCasual[Number.parseInt(mode.slice('ABILITY:'.length), 10)];
    if (!ab) return state;
    delta = ab.delta;
    casualLabel = ab.costLabel;
    casualText = ab.text;
    if (delta < 0 && curLoyalty < Math.abs(delta)) return state;
  } else if (mode === 'MINUS_2' && curLoyalty < 2) {
    return state;
  }
  const nextLoyalty = curLoyalty + delta;

  const updatedBoard =
    nextLoyalty <= 0
      ? seat.battlefield.filter((p) => p.instanceId !== pwPermId)
      : seat.battlefield.map((p) =>
          p.instanceId === pwPermId
            ? {
                ...p,
                loyaltyActivatedTurn: state.turn,
                counters: { ...p.counters, loyalty: nextLoyalty },
              }
            : p
        );

  const updatedGraveyard =
    nextLoyalty <= 0 ? [...seat.graveyard, pw.cardId] : seat.graveyard;

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: updatedBoard,
        graveyard: updatedGraveyard,
      },
    },
    log: [
      ...state.log,
      `🌟 ${seat.name} ativou Lealdade (${casualLabel}) de ${pwName} (${nextLoyalty} lealdade).`,
    ],
  };

  if (casualText !== undefined && pwCard) {
    next = applyLoyaltyOracleEffect(
      next,
      seatId,
      pwPermId,
      pwName,
      casualLabel,
      pwCard,
      casualText,
      target
    );
  } else if (mode === 'PLUS_1') {
    next = arenaCreateToken(next, seatId, 'SOLDIER');
  } else {
    const curSeat = next.seats[seatId];
    const [drawn, ...restDeck] = curSeat.deck;
    const enemies = getEnemySeatIds(next, seatId);
    const enemyId = enemies[0];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...curSeat,
          hand: drawn ? [...curSeat.hand, drawn] : curSeat.hand,
          deck: drawn ? restDeck : curSeat.deck,
        },
      },
    };
    if (enemyId && next.seats[enemyId]) {
      const enemyName = next.seats[enemyId].name;
      next = emitEvent(
        applyHpDelta(next, enemyId, -2, `Lealdade -2 (${pwName})`),
        {
          type: 'LIFE_CHANGE',
          seatId,
          targetSeatId: enemyId,
          label: `${pwName}: 2 de dano em ${enemyName}`,
          popupText: '-2 HP',
          value: -2,
        }
      );
      next = checkArenaWinner(next);
    }
    next = {
      ...next,
      log: [
        ...next.log,
        `🌟 Habilidade -2 de ${pwName}: comprou 1 carta e causou 2 de dano!`,
      ],
    };
  }

  return next;
}

/**
 * Allows non-human AI opponents with open blue mana and Counterspell/Mana Leak/Negate
 * in hand to respond on top of A Pilha (LIFO Stack) against high-impact spells!
 */
export function arenaCheckAiStackResponses(
  state: ArenaDuelState
): ArenaDuelState {
  if (state.winnerTeam || state.stack.length === 0) return state;
  const top = state.stack[state.stack.length - 1];
  const topCard = CARDS_BY_ID.get(top.cardId);
  if (!topCard || topCard.rulesId === 'COUNTER_TARGET_SPELL') return state;
  if (topCard.cmc < 2 && topCard.type !== 'INSTANT') return state;

  for (const sid of state.seatOrder) {
    if (sid === top.controller) continue;
    const seat = state.seats[sid];
    if (!seat || seat.isHuman || seat.eliminated) continue;
    if (seat.teamId === state.seats[top.controller]?.teamId) continue;

    const counterHandId = seat.hand.find((hid) => {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      return c?.rulesId === 'COUNTER_TARGET_SPELL';
    });
    if (!counterHandId) continue;

    const counterDef = CARDS_BY_ID.get(extractCardId(counterHandId));
    if (!counterDef) continue;

    // Smart mana tap: only tap enough sources to pay for the counterspell (keep rest open!)
    const neededColors = new Set(counterDef.colors);
    const untappedSources = seat.battlefield
      .filter((p) => arenaCanTapMana(state, p))
      .sort((a, b) => {
        const ca = CARDS_BY_ID.get(extractCardId(a.cardId));
        const cb = CARDS_BY_ID.get(extractCardId(b.cardId));
        const aMatches = ca?.colors.some((c) => neededColors.has(c)) ? 1 : 0;
        const bMatches = cb?.colors.some((c) => neededColors.has(c)) ? 1 : 0;
        return bMatches - aMatches;
      });

    let tapped = state;
    for (const src of untappedSources) {
      if (arenaCanPayMana(tapped.seats[sid].manaPool, counterDef, tapped) !== null) {
        break;
      }
      const srcCard = CARDS_BY_ID.get(extractCardId(src.cardId));
      const producible = srcCard ? getProducibleManaColors(srcCard) : [];
      const preferred = producible.find((c) => neededColors.has(c));
      tapped = arenaTapMana(tapped, sid, src.instanceId, preferred);
    }

    if (arenaCanPayMana(tapped.seats[sid].manaPool, counterDef, tapped) !== null) {
      const counteredState = arenaPushSpellToStack(tapped, sid, counterHandId);
      if (counteredState !== tapped) {
        return counteredState;
      }
    }
  }

  return state;
}

/**
 * Helper to create a minimal cost-only CardDef for paying arbitrary mana cost strings.
 */
function makeCostStub(id: string, manaCost: string): CardDef {
  return {
    id,
    name: id,
    colors: ['C'],
    manaCost,
    cmc: 0,
    type: 'ARTIFACT',
    keywords: [],
    rulesId: 'VANILLA_KEYWORDS',
    realBrlRef: 0,
    goldPrice: 0,
    tierCap: 'COMMON',
    regionTag: 'COST',
  };
}

/**
 * Package 1 — Predefined Tokens (CR 111.10) activation:
 * Supports Treasure, Gold, Powerstone, Food, Clue, Blood, Map, Junk, Incubator, Lander.
 */
export function arenaActivateToken(
  state: ArenaDuelState,
  seatId: SeatId,
  tokenPermId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;
  const perm = seat.battlefield.find((p) => p.instanceId === tokenPermId);
  if (!perm || !perm.isToken) return state;
  const entry = getActivatableTokenSpec(perm.cardId);
  if (!entry) return state;
  const { spec } = entry;
  if (spec.requiresTap && perm.tapped) return state;
  if (
    spec.sorceryOnly &&
    (state.activeSeatId !== seatId ||
      (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') ||
      state.stack.length > 0)
  ) {
    return state;
  }
  if (spec.requiresDiscard && seat.hand.length === 0) return state;

  let nextPool = seat.manaPool;
  if (spec.manaCost) {
    const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`tok_cost_${perm.cardId}`, spec.manaCost), state);
    if (!paid) return state;
    nextPool = paid;
  }

  let nextBf = spec.requiresSacrifice
    ? seat.battlefield.filter((p) => p.instanceId !== tokenPermId)
    : seat.battlefield.map((p) =>
        p.instanceId === tokenPermId && spec.requiresTap ? { ...p, tapped: true } : p
      );
  let nextHand = seat.hand;
  let nextGy = seat.graveyard;
  if (spec.requiresDiscard && nextHand.length > 0) {
    const dropped = nextHand[nextHand.length - 1];
    nextHand = nextHand.slice(0, -1);
    nextGy = [...nextGy, extractCardId(dropped)];
  }

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: nextPool,
        battlefield: nextBf,
        hand: nextHand,
        graveyard: nextGy,
      },
    },
    turnFlags: spec.requiresSacrifice
      ? { ...state.turnFlags, revoltActiveThisTurn: true }
      : state.turnFlags,
  };

  switch (spec.activationEffect) {
    case 'ADD_ANY_COLOR': {
      const col = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], next.seats[seatId]);
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: { ...s, manaPool: { ...s.manaPool, [col]: s.manaPool[col] + 1 } },
        },
        log: [...next.log, `💰 ${seat.name} sacrificou ${spec.label} para +{${col}}!`],
      };
      break;
    }
    case 'ADD_COLORLESS_ARTIFACT': {
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: { ...s, manaPool: { ...s.manaPool, C: s.manaPool.C + 1 } },
        },
        log: [...next.log, `💎 ${seat.name} virou ${spec.label} para +{C} (artefatos/habilidades)!`],
      };
      break;
    }
    case 'GAIN_3_LIFE': {
      next = applyHpDelta(next, seatId, 3, spec.label);
      break;
    }
    case 'DRAW_1': {
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: { ...next.seats, [seatId]: drawFromSeat(s, 1) },
        log: [...next.log, `🔍 ${seat.name} ativou ${spec.label} e comprou 1 carta!`],
      };
      break;
    }
    case 'EXPLORE': {
      const s = next.seats[seatId];
      const creature = s.battlefield.find((p) => isPermanentCurrentlyCreature(next, p));
      if (s.deck.length > 0 && creature) {
        const top = s.deck[0];
        const topCard = CARDS_BY_ID.get(extractCardId(top));
        if (topCard?.type === 'LAND') {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: { ...s, deck: s.deck.slice(1), hand: [...s.hand, top] },
            },
            log: [...next.log, `🗺️ [Explorar] Revelou terreno ${topCard.name} e colocou na mão!`],
          };
        } else {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [seatId]: {
                ...s,
                battlefield: s.battlefield.map((p) =>
                  p.instanceId === creature.instanceId
                    ? { ...p, counters: normalizeCounters({ ...p.counters, plusOne: p.counters.plusOne + 1 }) }
                    : p
                ),
              },
            },
            log: [...next.log, `🗺️ [Explorar] Colocou +1/+1 em uma criatura!`],
          };
        }
      }
      break;
    }
    case 'EXILE_TOP_DRAW': {
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: { ...next.seats, [seatId]: drawFromSeat(s, 1) },
        log: [...next.log, `⚙️ ${seat.name} sacrificou ${spec.label} (acesso ao topo do grimório)!`],
      };
      break;
    }
    case 'TRANSFORM_PHYREXIAN': {
      const s = next.seats[seatId];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...s,
            battlefield: s.battlefield.map((p) =>
              p.instanceId === tokenPermId
                ? {
                    ...p,
                    tokenName: 'Ficha Phyrexiano 0/0',
                    tokenPower: 0,
                    tokenToughness: 0,
                    isTransformed: true,
                    summoningSickness: false,
                  }
                : p
            ),
          },
        },
        log: [...next.log, `🥚 ${seat.name} transformou ${spec.label} em criatura Phyrexiano!`],
      };
      break;
    }
    case 'FETCH_BASIC_LAND_TAPPED': {
      const s = next.seats[seatId];
      const landIdx = s.deck.findIndex((cid) => CARDS_BY_ID.get(extractCardId(cid))?.type === 'LAND');
      if (landIdx >= 0) {
        const foundId = s.deck[landIdx];
        const foundCard = CARDS_BY_ID.get(extractCardId(foundId));
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + 1,
          seats: {
            ...next.seats,
            [seatId]: {
              ...s,
              deck: [...s.deck.slice(0, landIdx), ...s.deck.slice(landIdx + 1)],
              battlefield: [
                ...s.battlefield,
                {
                  instanceId: `ap_lander_${next.nextInstanceSeq}`,
                  cardId: extractCardId(foundId),
                  controller: seatId,
                  tapped: true,
                  summoningSickness: false,
                  tempPowerMod: 0,
                  tempToughnessMod: 0,
                  counters: emptyCounters(),
                },
              ],
            },
          },
          log: [...next.log, `🚀 ${seat.name} ativou Lander e buscou ${foundCard?.name ?? 'terreno básico'} virado!`],
        };
      }
      break;
    }
  }

  return checkArenaWinner(next);
}

/**
 * Package 2 — Off-Board Actions: Cycling (from hand), Flashback/Unearth/Escape (from graveyard), Ninjutsu.
 */
export function arenaCycleCard(
  state: ArenaDuelState,
  seatId: SeatId,
  handCardInstanceId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const idx = seat.hand.indexOf(handCardInstanceId);
  if (idx < 0) return state;
  const card = CARDS_BY_ID.get(extractCardId(handCardInstanceId));
  if (!card) return state;
  const cycleCost = parseCyclingCost(card);
  if (!cycleCost) return state;
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`cyc_${card.id}`, cycleCost), state);
  if (!paid) return state;

  const updatedSeat = drawFromSeat(
    {
      ...seat,
      manaPool: paid,
      hand: [...seat.hand.slice(0, idx), ...seat.hand.slice(idx + 1)],
      graveyard: [...seat.graveyard, card.id],
    },
    1
  );
  return {
    ...state,
    seats: { ...state.seats, [seatId]: updatedSeat },
    log: [...state.log, `♻️ ${seat.name} reciclou ${card.name} (${cycleCost}) e comprou 1 carta!`],
  };
}

export function arenaCastFromGraveyard(
  state: ArenaDuelState,
  seatId: SeatId,
  graveyardIndex: number,
  kind: 'FLASHBACK' | 'UNEARTH' | 'ESCAPE'
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (graveyardIndex < 0 || graveyardIndex >= seat.graveyard.length) return state;
  const cardId = extractCardId(seat.graveyard[graveyardIndex]);
  const card = CARDS_BY_ID.get(cardId);
  if (!card) return state;

  let costStr: string | null = null;
  let exileOthers = 0;
  if (kind === 'FLASHBACK') costStr = parseFlashbackCost(card);
  else if (kind === 'UNEARTH') costStr = parseUnearthCost(card);
  else if (kind === 'ESCAPE') {
    const esc = parseEscapeCost(card);
    costStr = esc?.manaCost ?? null;
    exileOthers = esc?.exileCount ?? 0;
  }
  if (!costStr) return state;
  if (exileOthers > 0 && seat.graveyard.length - 1 < exileOthers) return state;

  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`gy_${kind}_${card.id}`, costStr), state);
  if (!paid) return state;

  // Remove target card from graveyard (+ optional Escape exiles)
  const remaining = seat.graveyard.filter((_, i) => i !== graveyardIndex);
  const exiled = exileOthers > 0 ? remaining.slice(0, exileOthers) : [];
  const nextGy = exileOthers > 0 ? remaining.slice(exileOthers) : remaining;

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paid,
        graveyard: nextGy,
        exile:
          kind === 'FLASHBACK'
            ? [...seat.exile, ...exiled, card.id]
            : [...seat.exile, ...exiled],
        hand: kind === 'FLASHBACK' ? [...seat.hand, card.id] : seat.hand,
      },
    },
    log: [
      ...state.log,
      `⚰️ ${seat.name} ativou ${kind} em ${card.name} (${costStr}) do cemitério!`,
    ],
  };

  if (kind === 'UNEARTH' || kind === 'ESCAPE') {
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: {
        ...next.seats,
        [seatId]: {
          ...next.seats[seatId],
          battlefield: [
            ...next.seats[seatId].battlefield,
            {
              instanceId: `ap_gy_${next.nextInstanceSeq}`,
              cardId: card.id,
              controller: seatId,
              tapped: false,
              summoningSickness: kind !== 'UNEARTH',
              tempPowerMod: 0,
              tempToughnessMod: 0,
              tempKeywords: kind === 'UNEARTH' ? ['Haste'] : undefined,
              counters: emptyCounters(),
            },
          ],
        },
      },
    };
  }
  return checkArenaWinner(next);
}

export function arenaNinjutsuSwap(
  state: ArenaDuelState,
  seatId: SeatId,
  handCardInstanceId: string,
  unblockedAttackerPermId: string
): ArenaDuelState {
  if (state.winnerTeam || state.phase !== 'COMBAT_DECLARE_BLOCKERS') return state;
  const seat = state.seats[seatId];
  const hIdx = seat.hand.indexOf(handCardInstanceId);
  const attacker = seat.battlefield.find((p) => p.instanceId === unblockedAttackerPermId);
  if (hIdx < 0 || !attacker) return state;
  const ninjaCard = CARDS_BY_ID.get(extractCardId(handCardInstanceId));
  if (!ninjaCard) return state;
  const nCost = parseNinjutsuCost(ninjaCard);
  if (!nCost) return state;
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`nin_${ninjaCard.id}`, nCost), state);
  if (!paid) return state;

  const ninjaPerm: ArenaPermanent = {
    instanceId: `ap_nin_${state.nextInstanceSeq}`,
    cardId: ninjaCard.id,
    controller: seatId,
    tapped: true,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
  };

  return {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    combat: {
      ...state.combat,
      attackers: state.combat.attackers.map((id) =>
        id === unblockedAttackerPermId ? ninjaPerm.instanceId : id
      ),
    },
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paid,
        hand: [
          ...seat.hand.slice(0, hIdx),
          ...seat.hand.slice(hIdx + 1),
          extractCardId(attacker.cardId),
        ],
        battlefield: [
          ...seat.battlefield.filter((p) => p.instanceId !== unblockedAttackerPermId),
          ninjaPerm,
        ],
      },
    },
    log: [
      ...state.log,
      `🥷 [Ninjutsu] ${seat.name} trocou atacante não bloqueado por ${ninjaCard.name} (${nCost}) virado e atacando!`,
    ],
  };
}

/**
 * Package 3 — 2025–2026 Subtypes: Station (Spacecraft/Planet), Room Unlock, and Case Solve.
 */
export function arenaStationPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  stationPermId: string
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  const seat = state.seats[seatId];
  const stPerm = seat.battlefield.find((p) => p.instanceId === stationPermId);
  if (!stPerm) return state;
  const card = CARDS_BY_ID.get(extractCardId(stPerm.cardId));
  if (!card || getStationThreshold(card) === null) return state;

  const pilot = seat.battlefield.find(
    (p) =>
      p.instanceId !== stationPermId &&
      !p.tapped &&
      isPermanentCurrentlyCreature(state, p) &&
      arenaGetEffectiveStats(state, p).power > 0
  );
  if (!pilot) return state;
  const pwr = arenaGetEffectiveStats(state, pilot).power;
  const threshold = getStationThreshold(card) ?? 8;
  const nextCharge = (stPerm.counters?.charge ?? 0) + pwr;

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          if (p.instanceId === pilot.instanceId) return { ...p, tapped: true };
          if (p.instanceId === stationPermId) {
            return {
              ...p,
              counters: normalizeCounters({ ...p.counters, charge: nextCharge }),
            };
          }
          return p;
        }),
      },
    },
    log: [
      ...state.log,
      `🛸 [Station] ${seat.name} virou criatura de poder ${pwr}: ${card.name} agora tem ${nextCharge}/${threshold} cargas!`,
    ],
  };
}

export function arenaUnlockRoom(
  state: ArenaDuelState,
  seatId: SeatId,
  roomPermId: string
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2' || state.stack.length > 0) {
    return state;
  }
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === roomPermId);
  if (!perm || perm.isRoomUnlocked) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card || !isRoomCard(card)) return state;
  const unlockCost = parseRoomUnlockCost(card);
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`room_${card.id}`, unlockCost), state);
  if (!paid) return state;

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paid,
        battlefield: seat.battlefield.map((p) =>
          p.instanceId === roomPermId ? { ...p, isRoomUnlocked: true } : p
        ),
      },
    },
    log: [...state.log, `🚪 [Sala · 116.2m] ${seat.name} destrancou a outra metade de ${card.name} (${unlockCost})!`],
  };
}

/**
 * Transforming Double-Faced Card (TDFC) Activation — e.g. Vorinclex // A Grande Evolução:
 * - Pays {6}{G}{G} at sorcery speed.
 * - Exiles Vorinclex and returns it transformed as Saga "A Grande Evolução" (Lore = 1).
 * - Immediately triggers Chapter I: Mill 10 cards, put up to 2 creature cards onto the battlefield!
 */
export function arenaTransformPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2' || state.stack.length > 0) {
    return state;
  }
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm || perm.isTransformed) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return state;
  const costStr = getTransformActivationCost(card);
  if (!costStr) return state;

  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`trf_${card.id}`, costStr), state);
  if (!paid) return state;

  if (isVorinclexTransformCard(card)) {
    // Mill 10 cards -> put up to 2 creature cards from among the milled cards onto the battlefield!
    const millCount = Math.min(10, seat.deck.length);
    const milledIds = seat.deck.slice(0, millCount);
    const remainingDeck = seat.deck.slice(millCount);
    const putOnBf: ArenaPermanent[] = [];
    const stayInGy: string[] = [];
    let seq = state.nextInstanceSeq;
    const putNames: string[] = [];

    for (const mid of milledIds) {
      const base = extractCardId(mid);
      const mc = CARDS_BY_ID.get(base);
      if (mc?.type === 'CREATURE' && putOnBf.length < 2) {
        const hasHaste = mc.keywords.some((k) => k.toLowerCase() === 'haste');
        putOnBf.push({
          instanceId: `ap_evo_${seq}`,
          cardId: base,
          controller: seatId,
          tapped: false,
          summoningSickness: !hasHaste,
          tempPowerMod: 0,
          tempToughnessMod: 0,
          counters: emptyCounters(),
        });
        putNames.push(mc.name);
        seq += 1;
      } else {
        stayInGy.push(base);
      }
    }

    return {
      ...state,
      nextInstanceSeq: seq,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: paid,
          deck: remainingDeck,
          graveyard: [...seat.graveyard, ...stayInGy],
          battlefield: [
            ...seat.battlefield.map((p) =>
              p.instanceId === permId
                ? {
                    ...p,
                    isTransformed: true,
                    tapped: false,
                    counters: normalizeCounters({ ...p.counters, charge: 1 }),
                  }
                : p
            ),
            ...putOnBf,
          ],
        },
      },
      log: [
        ...state.log,
        `🔄 ${seat.name} transformou ${card.name} em 📖 A Grande Evolução (Cap. I/III)!`,
        `📖 [A Grande Evolução · Cap. I] Triturou ${millCount} carta(s) e colocou ${putOnBf.length} criatura(s) em campo${putNames.length > 0 ? `: ${putNames.join(', ')}` : ''}.`,
      ],
    };
  }

  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paid,
        battlefield: seat.battlefield.map((p) =>
          p.instanceId === permId
            ? { ...p, isTransformed: true, counters: normalizeCounters({ ...p.counters, charge: 1 }) }
            : p
        ),
      },
    },
    log: [...state.log, `🔄 ${seat.name} transformou ${card.name} (${costStr})!`],
  };
}
