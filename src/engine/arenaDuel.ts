import type { TokenChoices } from './tokenCatalog';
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
import { ensureTextToken, getDynamicCardRecord } from './dynamicCards';
import { LANDS_COULD, tapManaOfCreature } from './scryfallCard';
import { NUMBERS, parseAbilityCost, parseAlternativeCost, parseCardFilter, parsePermFilter, readAmount, readCondition, type AbilityCost, type AbilityScript, type CardFilter, type PermFilter, type ScriptAmount, type ScriptCondition, type ScriptDestination, type ScriptTarget, type ScriptZone } from './abilityScript';
import { describeAbilityScript, describeCost } from './abilityScriptText';
import { getCardScripts, nameSourceAsTilde, stripReminder, type CastFrom } from './cardScripts';
import {
  amountOf,
  applyEntersWith,
  endCopy,
  holds,
  dredgeable,
  costTimes,
  looseRun,
  ofChosenType,
  withX as filterWithX,
  changeControl,
  runOps,
  ANY_X,
  bestPick,
  costBlock,
  findCounterable,
  findRetargetable,
  fireScriptEvents,
  hasLegalTargets,
  isLegalPick,
  lastKnown,
  legalPicks,
  nextPick,
  noteEvent,
  payCastCost,
  payUnusualCosts,
  payAbilityCost,
  returnToHand,
  applyTokenRules,
  speedOf,
  exiledAsCost,
  conditionHolds,
  resumeScript,
  returnBorrowed,
  runItemScript,
  scriptOfItem,
  type LastKnown,
  type DelayedScript,
  type PendingScript,
  type ScriptEvent,
  type ScriptEventInfo,
} from './scriptRunner';
import { refreshStatics, STATIC_KEY } from './statics';
import { combatIsSure, incoming, type LiveShield } from './prevention';
import { readEquip, type EquipOffer } from './equip';
import { getCardColorIdentity } from './officialMtgRules';
import { readManaBonus, type ManaBonus } from './staticText';
import { givesRetrace, oneOfEach, keptMana, weakBlockers, manaInstead, manaTimes, treasureManaAmount, asIfHaste, deathKeeper, drawRules, emptyDrawRule, entersAs, entersWithMore, entersSilently, extraTriggers, isSpellSafe, namedTax, sweepYards, tableAbilityBlock, tableCastBlock, tableCounters, tableLandTypes, tableLife, boastsPerTurn, crewRule, equipRules, equipsAnytime, makesLands, moreUpkeeps, tableMana, tokenRules, untapsNow, usesToughnessForCombat, yardLands } from './tableRules';
import { readFlashback, readZonePermit, TOP_SEEN, type ZonePermit } from './zonePlay';
import { ONLY_COLORS, ONLY_TYPES, TYPE_MARK, ALL_COLORS, IS_CREATURE, NOT_CREATURE, STAYS_TAPPED, protectionOf } from './staticText';
import { getCanonicalCardData } from './cardCanonical';
import { getAdventureHalf, getAwakened, getBestowed, getEntwined, getFused, getHalfKind, getOverloaded, getPlayableBack, getSpliced, getSpreeCasts, isSpree } from './adventure';
import { TEXT_TOKEN, BACK_SUFFIX, CLOAK_SUFFIX, FACE_DOWN_SUFFIX, FORETOLD_SUFFIX, isFaceDown, frontCardId, isAdventureHalf, isBackFace, isBestowed, isVariant, openDoors, printedCardId, roomId } from './cardFaces';
import type { StoryChapterDef, StoryCharacterDef } from './storyCampaign';
import type {
  CombatEvent,
  CombatEventType,
  MatchHighlights,
} from './arenaAutomation';
import {
  ALL_LEGENDARY_CARD_IDS,
  BASIC_LAND_IDS,
  isLegendaryCardId,
  isPlaneswalkerCard,
  isPlaneswalkerCardId,
  type HpDeltaEvent,
  type RulesMode,
} from './officialMtgRules';
import { isCardBannedInFormat } from './banlist';
import { isCardComplete } from './cardIntake';
import { getCardRulesText } from './cardRules';
import { labelMana, NOT_GENERIC, onlyFor, spentSafely, stiffMana, usableMana } from './manaOnly';
import { NOT_GENERIC_LINE } from './manaUse';
import { HAS, grantedTexts } from './grants';
import { reachedText } from './stationText';
import {
  buildLegalNpcDeckForFormat,
  type MtgFormatId,
} from './formats';
import {
  getMobilizeCount,
  abilityDiscount,
  faceUpCost,
  makeAbilityCostCard,
  isManaScript,
  permanentAbilities,
  parseCardActivatedAbilities,
  findActivatedAbility,
  getZoneAbilities,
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
  parseRevealUntil,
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
  getStationCreatureAt,
  getStationGoal,
  hasStation,
  getTransformActivationCost,
  isCaseCard,
  isRoomCard,
  isVorinclexTransformCard,
  parseCyclingCost,
  parseEscapeCost,
  parseFlashbackCost,
  parseNinjutsuCost,
  parseUnearthCost,
  type ArenaTokenKind,
} from './mtgAdvancedMechanics';
import {
  formatStars,
  getSeatCadenceRank,
  getSeatModifierRank,
  towerUsesLeft,
  type ModifierRank,
  buildTableModifiers,
  type TableEffects,
  rollMidMatchAnomaly,
  type TowerMatchModifiersState,
} from './towerModifiers';
import { getRulesLinesPt } from './rulesTextPt';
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
  | 'FRIENDLY_CREATURE'
  /** "Target creature" worth aiming at either side (Polymorph). */
  | 'ANY_CREATURE'
  /** Whatever the text says: see getSpellTargets. */
  | 'SCRIPT';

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
  const script = getSpellScript(card, opts?.modeIndex);
  // A target the text makes optional is asked for once the spell is on the stack.
  if (script) return script.targets[0] && !script.targets[0].optional ? 'SCRIPT' : 'NONE';
  if (getAuraAim(card)) return 'SCRIPT';
  // Animate Dead: the card of the graveyard is chosen as it raises it.
  if (getCardScripts(card).enchantYard) return 'NONE';
  // Auras ("Enchant creature") require a creature target when cast.
  if (getPermanentSubtype(card) === 'AURA') {
    const oracle = getCardRulesText(card).toLowerCase();
    if (
      /enchant creature (?:you don't control|an opponent controls)|encantar criatura que você não controla/i.test(
        oracle
      )
    ) {
      return 'ENEMY_CREATURE';
    }
    // Pacifism-style auras are only ever useful on an opposing creature.
    if (/enchanted creature (?:can't|gets -|doesn't untap|loses)/i.test(oracle)) {
      return 'ENEMY_CREATURE';
    }
    return 'FRIENDLY_CREATURE';
  }
  // Only Instants/Sorceries choose targets at cast time in this engine
  // (ETB triggers from creatures/artifacts/enchantments resolve automatically).
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') return 'NONE';

  if (parseRevealUntil(getFullOracleText(card))) {
    return /target creature/i.test(getFullOracleText(card)) ? 'ANY_CREATURE' : 'NONE';
  }
  if (EXILE_BY_VALUE.test(getFullOracleText(card))) return 'ENEMY_PERMANENT';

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
      if (/target creature you control deals damage equal to its power/i.test(getFullOracleText(card))) {
        return 'ENEMY_CREATURE';
      }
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
  if (/return target nonland permanent/i.test(getFullOracleText(card))) return 'ENEMY_NONLAND_PERMANENT';
  return oracleActionTargetKind(modes[0].actions);
}

/** What the strict reader runs for an instant or sorcery, in the chosen mode; null = the older rules apply. */
export function getSpellScript(card: CardDef, modeIndex = 0): AbilityScript | null {
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') return null;
  return getCardScripts(card).spell?.[modeIndex]?.script ?? null;
}

export interface SpellModeChoice {
  label: string;
  text: string;
  counters: boolean;
}

const MODE_CHOICES = new WeakMap<object, SpellModeChoice[]>();

/** The "choose one" options of a spell; fewer than two = nothing to choose. */
export function getSpellModeChoices(card: CardDef): SpellModeChoice[] {
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') return [];
  const scripted = getCardScripts(card).spell;
  if (scripted) {
    const known = MODE_CHOICES.get(scripted);
    if (known) return known;
    const made = scripted.map((m) => {
      const said = describeAbilityScript(m.script);
      // A label cut from the English line gives way to one in Portuguese; names and the reader's own stay.
      const cut = m.label.split(' + ').every((l) => m.text.includes(l.replace(/…( \(com comandante\))?$/, '')));
      return { label: cut && said.title ? said.title : m.label, text: said.detail || m.text, counters: m.script.ops.some((o) => o.op === 'COUNTER_SPELL') };
    });
    MODE_CHOICES.set(scripted, made);
    return made;
  }
  return parseOracleSpellModes(card).map((m) => ({ label: m.label, text: m.text, counters: m.actions.some((a) => a.kind === 'COUNTER_SPELL') }));
}

/** Whether a read spell has everything it must aim at. */
function scriptCastable(state: ArenaDuelState, seatId: SeatId, card: CardDef, script: AbilityScript, x = ANY_X): boolean {
  const counter = script.ops.find((o) => o.op === 'COUNTER_SPELL');
  if (counter && !findCounterable(state, seatId, counter.filter, counter.abilities ?? false, undefined, counter.sort)) return false;
  const move = script.ops.find((o) => o.op === 'RETARGET');
  if (move && !findRetargetable(state, move.abilities)) return false;
  return hasLegalTargets(state, { seatId, card, permId: '', x }, script);
}

const HOSTILE_AURA = /enchanted \w+(?:'s activated abilities)? (?:can't|gets -|doesn't|loses|is an? |attacks each)|you control enchanted|enchanted \w+'s controller (?:loses|sacrifices)/i;

/** Nearly every Aura for a player is a curse; an extra upkeep is not. */
export const harmsPlayer = (card: CardDef): boolean => !/gets an additional upkeep|additional beginning phase|puts? (?:it )?on the bottom of that player's library/i.test(getFullOracleText(card));

/** What an Aura read from its text is cast on. */
function getAuraAim(card: CardDef): ScriptTarget | undefined {
  const { enchant, enchantPlayer } = getCardScripts(card);
  if (enchantPlayer) return { players: enchantPlayer, mood: harmsPlayer(card) ? 'BAD' : 'GOOD' };
  if (enchant === undefined) return undefined;
  // Not understood: nothing is a legal choice, so it stays in hand.
  if (enchant === null) return {};
  return { filter: enchant, mood: HOSTILE_AURA.test(getCardRulesText(card)) ? 'BAD' : 'GOOD' };
}

/** The first thing a card read from its text aims at. */
export const getSpellAim = (card: CardDef, modeIndex?: number): ScriptTarget | undefined => getSpellScript(card, modeIndex)?.targets[0] ?? getAuraAim(card);

/** Every choice for the first target of a read spell. */
export function getSpellTargets(state: ArenaDuelState, seatId: SeatId, card: CardDef, modeIndex?: number): ArenaTarget[] {
  const wanted = getSpellAim(card, modeIndex);
  return wanted ? legalPicks(state, { seatId, card, permId: '', x: ANY_X }, wanted) : [];
}

/** Despark: "Exile target permanent with mana value 4 or greater." */
const EXILE_BY_VALUE = /^exile target permanent with mana value (\d+) or greater/i;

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

/** "Destroy target artifact, enchantment, or land": whether `def` is one of the types in that phrase. */
function matchesDestroyPhrase(card: CardDef, def: CardDef, wanted: 'ARTIFACT' | 'ENCHANTMENT'): boolean {
  const phrases = [...getFullOracleText(card).matchAll(/destroy target ([^.\n]*)/gi)].map((m) => m[1].toLowerCase());
  const phrase = phrases.find((p) => p.includes(wanted.toLowerCase())) ?? wanted.toLowerCase();
  const is = (type: string) => phrase.includes(type) && matchesPrintedType(def, type);
  return is('artifact') || is('enchantment') || is('land');
}

function matchesPrintedType(def: CardDef, type: string): boolean {
  return def.type.toLowerCase() === type || def.keywords.some((k) => k.toLowerCase() === type);
}

/**
 * "Target creature", "any target", "target player": any side of the table, the caster's included (CR 115.4).
 * The ENEMY_ kinds only say who the spell is meant for; the printed text says who it may aim at.
 */
export const spellReachesOwnSide = (card: CardDef, kind: ArenaSpellTargetKind): boolean =>
  kind.startsWith('ENEMY_') && !/\bopponents?\b|you don't control|\boponentes?\b|não controla/i.test(getFullOracleText(card));

/** Hexproof only stops opponents; shroud and protection stop everyone (702.11, 702.16, 702.18). */
const canBeAimedAt = (perm: ArenaPermanent, seatId: SeatId, owner: SeatId, card: CardDef): boolean =>
  owner === seatId ? !arenaHasKeyword(perm, 'shroud') && !arenaHasProtectionFromCard(perm, card) : isTargetableByEnemy(perm, card);

function isValidSpellTargetChoice(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  target: ArenaTarget | undefined,
  kind: ArenaSpellTargetKind
): boolean {
  if (kind === 'NONE') return true;
  if (!target) return false;
  if (kind === 'SCRIPT') return getSpellTargets(state, seatId, card).some((t) => t.seatId === target.seatId && t.permanentId === target.permanentId);

  if (kind === 'FRIENDLY_CREATURE') {
    if (target.seatId !== seatId || !target.permanentId) return false;
    const perm = state.seats[seatId].battlefield.find(
      (p) => p.instanceId === target.permanentId
    );
    return Boolean(perm && isPermanentCurrentlyCreature(state, perm));
  }

  if (kind === 'ANY_CREATURE') {
    const perm = state.seats[target.seatId]?.battlefield.find((p) => p.instanceId === target.permanentId);
    if (!perm || state.seats[target.seatId].eliminated || !isPermanentCurrentlyCreature(state, perm)) return false;
    return canBeAimedAt(perm, seatId, target.seatId, card);
  }

  if (target.seatId === seatId && !spellReachesOwnSide(card, kind)) return false;
  const tSeat = state.seats[target.seatId];
  if (!tSeat || tSeat.eliminated) return false;
  if (!target.permanentId && !canAimAtPlayer(state, seatId, target.seatId, card)) return false;

  if (kind === 'ENEMY_PLAYER') return !target.permanentId;

  if (!target.permanentId) {
    // Choosing the player's face is only legal for "any target"/"target player" spells
    return kind === 'ENEMY_CREATURE_OR_FACE';
  }

  const perm = tSeat.battlefield.find((p) => p.instanceId === target.permanentId);
  if (!perm) return false;
  const tCard = getArenaPermanentCardDef(perm);
  if (!tCard) return false;
  const totalLimit = getFullOracleText(card).match(/total power and toughness (\d+) or less/i);
  if (totalLimit) {
    const s = arenaGetEffectiveStats(state, perm);
    return (
      isPermanentCurrentlyCreature(state, perm) &&
      canBeAimedAt(perm, seatId, target.seatId, card) &&
      s.power + s.toughness <= Number.parseInt(totalLimit[1], 10)
    );
  }

  if (!canBeAimedAt(perm, seatId, target.seatId, card)) return false;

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
      // "Target player or planeswalker" never hits creatures (Lava Spike, Boros Charm).
      if (/damage to target (?:player|opponent) or planeswalker/i.test(getFullOracleText(card))) {
        return legalOpts.targetIsPlaneswalker;
      }
      return (
        legalOpts.targetIsCurrentlyCreature ||
        legalOpts.targetIsPlaneswalker ||
        tCard.type === 'CREATURE'
      );
    case 'ENEMY_NONLAND_PERMANENT':
      return tCard.type !== 'LAND';
    case 'ENEMY_PERMANENT':
      return (perm.isToken ? 0 : tCard.cmc) >= Number(getFullOracleText(card).match(EXILE_BY_VALUE)?.[1] ?? 0);
    case 'ENEMY_ARTIFACT':
      return matchesDestroyPhrase(card, tCard, 'ARTIFACT');
    case 'ENEMY_ENCHANTMENT':
      return matchesDestroyPhrase(card, tCard, 'ENCHANTMENT');
    default:
      return false;
  }
}

function hasAnyLegalSpellTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  kind: ArenaSpellTargetKind,
  /** Nobody chose a target: the game only picks among rivals by itself. */
  rivalsOnly = false
): boolean {
  if (kind === 'NONE') return true;
  if (kind === 'SCRIPT') return getSpellTargets(state, seatId, card).length > 0;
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
  for (const eid of kind === 'ANY_CREATURE' || (!rivalsOnly && spellReachesOwnSide(card, kind)) ? state.seatOrder : getEnemySeatIds(state, seatId)) {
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
/** Sacrifices, discards and life a card asks for on top of its mana. */
const extraCastCost = (card: CardDef): AbilityCost | undefined =>
  getSpellScript(card) || (card.type !== 'INSTANT' && card.type !== 'SORCERY') ? getCardScripts(card).castCost : undefined;

/** Why the additional cost of a card can't be paid now; null when it can or there is none. */
export function castCostBlock(state: ArenaDuelState, seatId: SeatId, card: CardDef, cost = extraCastCost(card)): string | null {
  const options = cost ? [] : castCostOptions(card);
  if (options.length > 0) return options.some((o) => !castCostBlock(state, seatId, card, o)) ? null : 'Você não consegue pagar nenhum dos custos adicionais.';
  if (!cost) return null;
  const seat = state.seats[seatId];
  // The card being cast can't be discarded to pay for itself.
  const at = seat.hand.findIndex((id) => extractCardId(id) === card.id);
  const without = at < 0 ? state : { ...state, seats: { ...state.seats, [seatId]: { ...seat, hand: seat.hand.filter((_, i) => i !== at) } } };
  return costBlock(without, seatId, '', cost);
}

/** The additional costs to choose from ("discard a card or pay 3 life"); empty when there is no choice. */
const castCostOptions = (card: CardDef): AbilityCost[] =>
  (getSpellScript(card) || (card.type !== 'INSTANT' && card.type !== 'SORCERY') ? getCardScripts(card).castCostOptions : undefined) ?? [];

/** True when casting the card asks for one of several costs, each one a play of `getHandPlays`. */
export const hasCastCostChoice = (card: CardDef): boolean => castCostOptions(card).length > 0 || isSpree(card);

/** True for "pay X life": X is chosen even though the mana cost has none. */
export const paysLifeX = (card: CardDef): boolean => Boolean(extraCastCost(card)?.lifeX);

/** The option that hurts the least among those without extra mana, for casts where nobody was asked. */
function easiestCastCost(state: ArenaDuelState, seatId: SeatId, card: CardDef): AbilityCost | undefined {
  const { life } = state.seats[seatId];
  const pain = (c: AbilityCost): number =>
    c.show || c.tapOthers ? 0 : c.life > 0 ? (c.life * 20) / Math.max(1, life - c.life) : c.sacrifice ? 6 + permanentValue(state, costPicks(state, seatId, '', c.sacrifice)![0]) / 4 : 5;
  return castCostOptions(card)
    .filter((c) => !c.mana && !castCostBlock(state, seatId, card, c))
    .sort((a, b) => pain(a) - pain(b))[0];
}

/** "Pay X life" with nobody to ask: enough for the biggest creature across the table, never the last points. */
function defaultLifeX(state: ArenaDuelState, seatId: SeatId): number {
  const sizes = getEnemySeatIds(state, seatId).flatMap((sid) =>
    state.seats[sid].battlefield.filter((p) => isPermanentCurrentlyCreature(state, p)).map((p) => arenaGetEffectiveStats(state, p).toughness)
  );
  return Math.max(0, Math.min(Math.max(0, ...sizes), state.seats[seatId].life - 4));
}

/** What will be sacrificed to cast the card, so the player knows before casting. */
export function describeCastCost(state: ArenaDuelState, seatId: SeatId, card: CardDef): string | null {
  const cost = extraCastCost(card);
  if (!cost) return null;
  const gone = cost.sacrifice && costPicks(state, seatId, '', cost.sacrifice);
  if (gone) return `Custo adicional: vai sacrificar ${gone.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'uma carta').join(', ')}.`;
  if (cost.lifeX) return 'Custo adicional: pagar X de vida. Você escolhe o X.';
  if (cost.discard) return `Custo adicional: descartar ${cost.discard} ${cost.discard === 1 ? 'carta' : 'cartas'}.`;
  return cost.life ? `Custo adicional: pagar ${cost.life} de vida.` : 'Esta carta tem um custo adicional.';
}

export function canCastSpellAtTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  target?: ArenaTarget,
  chosenModeIndex?: number
): boolean {
  if (castCostBlock(state, seatId, card)) return false;
  const modes = getSpellScript(card) ? getCardScripts(card).spell! : null;
  if (modes) {
    const from = { seatId, card, permId: '', x: ANY_X };
    const works = (script: AbilityScript | undefined): boolean => {
      if (!script || !scriptCastable(state, seatId, card, script)) return false;
      return !target || !script.targets[0] || script.targets[0].optional || isLegalPick(state, from, script.targets[0], target);
    };
    return chosenModeIndex === undefined ? modes.some((m) => works(m.script)) : works(modes[chosenModeIndex]?.script);
  }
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
  | 'COMMANDER'
  /** Drawing, discarding, gaining life...: none of the above. */
  | 'OTHER';

export interface TriggerEvent {
  /** Read from the text: it may well trigger several times in the same step. */
  repeats?: boolean;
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
  /** Keywords from counters (e.g. a flying counter), kept until the permanent leaves. */
  permanentKeywords?: string[];
  /** Keywords removed from the permanent (e.g. Colossus Hammer: "loses flying"). */
  suppressedKeywords?: string[];
  /** Keywords lost until end of turn (Ventos Contrários). */
  tempSuppressedKeywords?: string[];
  /** "Loses all abilities" until end of turn or while that permanent stays, and the keywords it had then. */
  silenced?: Array<{ while: string; keywords: string[] }>;
  /** Turned into a creature for as long as `seatId` controls that permanent. */
  shaped?: { while: string; seatId: SeatId; types: string[]; keywords: string[]; before: Pick<ArenaPermanent, 'isCreatureForever' | 'basePower' | 'baseToughness'> };
  /** Types it gained for good. */
  addedTypes?: string[];
  /** Earthbend: when it dies or is exiled, it comes back tapped to this seat. */
  comesBackTo?: SeatId;
  /** Keywords given by a tower table effect, renewed every turn of its owner. */
  towerKeywords?: string[];
  /** Already counted by the "first creatures of the turn" table effects. */
  towerEntered?: boolean;
  /** Stays tapped during its controller's next untap step (Inércia de Escolta). */
  skipsUntap?: boolean;
  /** Attacks as soon as it can (CR 701.38). */
  goaded?: boolean;
  /** Vow counters: players it can't attack. */
  vows?: SeatId[];
  /** Protection from these colors/white-blue etc. (e.g. Sword of Fire and Ice). */
  protectionColors?: ManaColor[];
  /** "As this enters, choose a creature type." */
  chosenType?: string;
  chosenColor?: 'W' | 'U' | 'B' | 'R' | 'G';
  /** "As this enters, choose a player." */
  chosenSeat?: SeatId;
  /** It is an Aura attached to `chosenSeat`. */
  onPlayer?: boolean;
  /** Id of the card named as this entered. */
  chosenName?: string;
  /** Continuous bonuses from attached Equipment/Auras, keyed by the source's instanceId. */
  attachedGrants?: Record<string, EquipmentGrant>;
  /** Damage marked this turn (cleared at cleanup, CR 514.2). */
  damageMarked?: number;
  /** Planeswalker turned into a creature until end of turn (e.g. Gideon, Ally of Zendikar 0). */
  isCreatureUntilEndOfTurn?: boolean;
  /** No damage from it or to it (Dovin). */
  preventDamageUntilTurn?: number;
  /** "If it would die this turn, exile it instead": that turn; ALWAYS with a finality counter. */
  exileIfDiesOn?: string;
  /** Turn it last attacked in. */
  attackedOn?: string;
  /** Only on what is remembered of a permanent that left: the part it had in the combat (CR 608.2h). */
  leftCombatAs?: 'ATTACKER' | 'BLOCKER';
  /** What the "becomes tapped" and "counters are put on" abilities already saw. */
  seen?: { tapped: boolean; plusOne: number };
  isCrewedThisTurn?: boolean;
  isTransformed?: boolean;
  /** A token the rules about tokens have already seen. */
  ruled?: boolean;
  /** It would enter, but something has to be given up first (Mox Diamond). */
  notYet?: boolean;
  /** Doors of a Room already announced as unlocked. */
  doorsSeen?: number;
  isCaseSolved?: boolean;
  attachedToPermId?: string;
  /** How many times it attacked in that turn. */
  attacks?: { turn: string; times: number };
  loyaltyActivatedTurn?: number;
  /** Turn of the second activation Oath of Teferi allows. */
  loyaltySecondTurn?: number;
  counters: PermanentCounters;
  isArmy?: boolean;
  /** Its "has no counters on it" ability already saw that. */
  emptied?: boolean;
  /** Its "there are N or more counters on it" ability already saw that. */
  filled?: boolean;
  /** Cards it exiled and can still use (Currency Converter, Quintorius). */
  exiledWith?: Array<{ cardId: string; owner: SeatId }>;
  /** Entered via Escape (Kroxa stays only in that case). */
  escaped?: boolean;
  /** A copy of the spell printed on it may be cast, once. */
  prepared?: boolean;
  /** Put face down by an effect: a creature card may be turned up for its mana cost. */
  manifested?: boolean;
  /** Abilities that may be used once ("ONCE") or once each turn (when they were last used). */
  usedAbilities?: Record<string, string>;
  /** Where it goes at the beginning of the next end step (Dash, Unearth, "sacrifice it at ..."). */
  leavesAtEndStep?: 'HAND' | 'EXILE' | 'SACRIFICE' | 'WARP';
  /** Time counters of Impending: it isn't a creature until the last one is gone. */
  impending?: number;
  /** Turn it entered on; also says its enter event was already announced. */
  enteredOn?: string;
  /** Same, for what was made by something that is still resolving. */
  madeOn?: string;
  /** How it was cast; absent when it was put onto the battlefield some other way. */
  cast?: { x?: number; kicked?: boolean; replicated?: number; mana?: ManaColor[] };
  tokenColors?: ManaColor[];
  /** Who the card belongs to, only while someone else controls it. */
  owner?: SeatId;
  /** When control goes back to the owner; absent = never. */
  controlUntil?: 'TURN' | { while: string };
  /** Regeneration shields left this turn (CR 701.15). */
  regeneration?: number;
  /** Became a creature for good, with this base power and toughness. */
  isCreatureForever?: boolean;
  basePower?: number;
  baseToughness?: number;
  /** CR 718.3b: mana value of a prototyped permanent (and copies of it) on the battlefield. */
  prototypeMv?: number;
  /** Cards exiled until this permanent leaves the battlefield. */
  holding?: Array<{ cardId: string; owner: SeatId }>;
  /** Hideaway: cards it keeps face down in exile. Only its controller may look at them. */
  hidden?: Array<{ cardId: string; owner: SeatId }>;
  /** Card it exiled from a hand and still knows about (Imprint). */
  imprinted?: { cardId: string; owner: SeatId };
  /** Set while it is a copy: the card it really is, and what to go back to when the copy ends. */
  copying?: { printed: string; ownName?: boolean; keeps?: string; types?: string[]; until?: 'TURN'; before?: Pick<ArenaPermanent, 'cardId' | 'copying' | 'notLegendary' | 'permanentKeywords'> };
  /** How many it sacrificed as it entered (Devour). */
  devoured?: number;
  /** Copy effects such as Spark Double ("and it isn't legendary"). */
  notLegendary?: boolean;
  isCommander?: boolean;
  exiledMv?: number;
  exiledOwnerSeatId?: SeatId;
  /** Card id exiled "until this permanent leaves the battlefield" (e.g. Banisher Priest) */
  exiledReturnCardId?: string;
}

/** The card that changes zones when this permanent leaves: a copy goes back to being itself. */
/** "If ~ would be put into a graveyard from anywhere, exile it instead": the back of cards with Disturb, mostly. */
export const SELF_SHUFFLE = /^if (?!an? |another |one or more |the )[^.]+ would be put into a graveyard from anywhere, reveal [^.]+ and shuffle it into its owner's library instead\.?$/im;
export const SELF_EXILE = /^if (?!an? |another |one or more |the )[^.]+ would (?:be put into a graveyard from anywhere|die), exile (?:it|him|her) instead\.?$/im;

export const leavingCardId = (perm: ArenaPermanent): string => frontCardId(extractCardId(perm.copying?.printed ?? perm.cardId));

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
  /** Cards foretold this turn, face down in exile; from the next turn on they wait beside the hand. */
  foretold?: string[];
  /** Spells that ask how many times their name was cast this game. */
  castNames?: Record<string, number>;
  /** Creatures exiled by their own Adventure: their owner may cast them from exile. */
  adventureReady?: string[];
  /** Suspended cards (also in `exile`) and the time counters left on them. */
  suspended?: Array<{ cardId: string; counters: number }>;
  /** Token drawings chosen in the deck; only the screen uses it. */
  tokenArts?: TokenChoices;
  commanderCardId: string | null;
  commanderInZone: boolean;
  commanderTax: number;
  commanderDamageTaken: Partial<Record<SeatId, number>>;
  poisonCounters: number;
  energy?: number;
  experience?: number;
  /** Tapped for Convoke since the last spell. */
  helpers?: string[];
  /** `until`: not an emblem but an effect that watches the table for a while. */
  /** Damage prevention that lasts a while. */
  shields?: LiveShield[];
  emblems?: Array<{ id: string; cardId: string; text: string; until?: 'TURN' | 'NEXT_TURN'; once?: boolean }>;
  /** How often the Ring tempted this seat (up to 4) and who carries it. */
  ring?: { level: number; bearerId?: string };
  /** Permanents that come back in this seat's next untap step (CR 702.26). */
  phasedOut?: ArenaPermanent[];
  /** The city's blessing (Ascend): for the rest of the game. */
  blessed?: boolean;
  /** Start your engines!: from 1 to 4, never lost. */
  speed?: number;
  /** "You have protection from everything" and "your life total can't change": the turn it lasts, or until the next one of this seat. */
  untouchable?: { protection?: string; life?: string; hexproof?: string };
  /** These cards have flash until this player's next turn. */
  flashUntilTurn?: CardFilter[];
  /** How many turns of the game were theirs. */
  turnsTaken?: number;
  avatarGearId?: string;
  creatureGearId?: string;
  preventDamageUntilTurn?: number;
  /** What the "cards leave your graveyard" abilities already saw. */
  seenYard?: string[];
  /** The library the same look found, kept only while a card asks what was milled. */
  seenDeck?: string[];
  /** The zones as they were, while somebody watches what goes from them to exile. */
  seenOff?: { deck: string[]; graveyard: string[]; exile: string[]; loose: string[] };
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
  /** Attackers aimed at a planeswalker the defender controls (attackerId -> planeswalker id). */
  planeswalkerTargets?: Record<string, string>;
  /** Myriad: creatures attacking somebody else, who defends right after this one. */
  aside?: Partial<Record<SeatId, string[]>>;
}

/** A triggered ability waiting on the stack (CR 603.3). Plain data, so a saved duel can resume. */
export interface StackTrigger {
  effect:
    | 'ETB'
    | 'ATTACK'
    | 'HELLRIDER'
    | 'DEATH'
    | 'LEAVE'
    | 'ALLY_DEATH_DRAW'
    | 'RETURN_FLYING'
    | 'EQUIPMENT_DRAW'
    | 'EQUIPMENT_ATTACH'
    | 'EVOKE'
    /** "When you cast this spell, exile target permanent(s)": one item on the stack per target. */
    | 'CAST_EXILE'
    | 'TEXT'
    /** Read word by word from the card (see cardScripts.ts). */
    | 'SCRIPT';
  /** The source as it last existed: it may be gone when the ability resolves (CR 603.10). */
  source: ArenaPermanent;
  /** The other permanent the event was about (the creature that died, the Equipment that entered). */
  subject?: ArenaPermanent;
  /** Printed line, for effect TEXT. */
  line?: string;
  kind?: TriggerKind;
  defenderSeatId?: SeatId;
  amount?: number;
  /** Only for effect SCRIPT. */
  scriptId?: string;
  event?: ScriptEventInfo;
  sourceStats?: Omit<LastKnown, 'perm'>;
}

/** What a non-mana ability needs to resolve after its cost was paid (CR 602.2, 606). */
export interface StackAbility {
  type:
    | 'ACTIVATED'
    | 'LOYALTY'
    | 'EQUIP'
    | 'TOKEN'
    | 'FIREBREATHING'
    | 'CREW'
    | 'CYCLING'
    | 'CLASS_LEVEL'
    | 'STATION'
    | 'TRANSFORM'
    | 'CHAPTER'
    | 'TRIGGER';
  /** Only for type TRIGGER. */
  trigger?: StackTrigger;
  sourcePermId?: string;
  abilityId?: string;
  loyalty?: { mode: string; delta: number; label: string; text?: string; official: boolean };
  /** Power, level or cost fixed when the ability was activated. */
  amount?: number;
  /** Last known information about a source that may be gone at resolution (CR 608.2h). */
  chargeCounters?: number;
  creaturesControlled?: number;
  source?: LastKnown;
  /** What was sacrificed to pay for it. */
  paid?: LastKnown;
  /** Place of the effect in the card's loyalty abilities or chapters. */
  scriptIndex?: number;
}

export interface StackItem {
  /** Paid with mana that keeps it from being countered (Delighted Halfling). */
  safe?: boolean;
  id: string;
  kind: 'SPELL' | 'COMMANDER' | 'ABILITY';
  /** Only for kind ABILITY: it is not a card, so it never goes to any zone afterwards. */
  ability?: StackAbility;
  controller: SeatId;
  cardId: string;
  cardName: string;
  target?: ArenaTarget;
  chosenModeIndex?: number;
  /** Chosen X value for spells with {X} in the mana cost. */
  xValue?: number;
  /** Color of each mana paid for it. */
  mana?: ManaColor[];
  description: string;
  countered?: boolean;
  /** Cast from the graveyard via Flashback: exiled instead of going anywhere else (CR 702.34a). */
  exileOnLeave?: boolean;
  /** Goes to the bottom of its owner's library instead of the graveyard (Quintorius, Loremaster). */
  bottomOnLeave?: boolean;
  /** An ability the permanent has because of how it was cast (Serra Paragon). */
  gains?: string;
  /** Cast from hand with Rebound: exiled as it resolves and cast again next turn (CR 702.88). */
  rebounds?: boolean;
  /** Alternative way this card was cast from hand: Evoke, Dash, Prototype... */
  castAs?: 'SNEAK' | 'EVOKE' | 'DASH' | 'BLITZ' | 'WARP' | 'IMPENDING' | 'ESCAPE' | 'PROTOTYPE';
  /** Place in the graveyard of the card discarded to cast it. */
  discardedAt?: number;
  /** Creatures tapped for Convoke. */
  convokers?: string[];
  /** The controller already picked the target of this trigger. */
  targetChosen?: boolean;
  /** Instants/sorceries exiled while paying delve (Murktide Regent). */
  delvedSpells?: number;
  /** Every target chosen so far, in the order the text asks; null = declined. `target` is the first. */
  picks?: Array<ArenaTarget | null>;
  kicked?: boolean;
  /** How many times its replicate cost was paid. */
  replicated?: number;
  /** Where the spell was cast from; missing = a hand. */
  from?: CastFrom;
  /** What was sacrificed to cast it. */
  paid?: LastKnown;
  /** A copy: it goes nowhere when it leaves the stack (CR 707.10a). */
  isCopy?: boolean;
}

export interface PendingScryState {
  id: string;
  seatId: SeatId;
  sourceCardName: string;
  kind: 'SCRY' | 'SURVEIL';
  cardIds: string[];
  drawAfter?: number;
}

interface DelayedEndStep {
  seatId: SeatId;
  sourceName: string;
  /** Card that comes back, and the zone it waits in. */
  returns?: { cardId: string; from: 'graveyard' | 'exile' };
  /** Rules text and number of creatures of a delayed Polymorph (Synthetic Destiny). */
  reveal?: { text: string; count: number };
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
    | 'REVEAL_ONLY'
    /** The viewer's own hand: put a card back into the library, or discard it. */
    | 'OWN_TO_BOTTOM'
    | 'OWN_TO_TOP'
    | 'OWN_DISCARD'
    /** Cards looked at from the library: some go to hand, the rest elsewhere. */
    | 'OWN_LOOKED'
    /** Fact or Fiction: one of the two piles goes to hand. */
    | 'OWN_PILE'
    /** Cards shown from `zone`: the chosen one goes to `to`, the others stay where they are. */
    | 'OWN_ZONE'
    /** A plain choice between `options`. */
    | 'OWN_OPTION';
  title?: string;
  options?: Array<{ label: string; cardId?: string }>;
  /** The other player isn't told which card it was. */
  secret?: boolean;
  /** LOOKED: `cards` were already taken off the library. */
  zone?: ScriptZone | 'LOOKED';
  to?: ScriptDestination;
  /** Looked at but not among the choices: they go where the rest goes. */
  leftovers?: string[];
  /** One card for each card type: the ones already taken. */
  perType?: string[];
  /** Everything goes, nothing to choose. */
  auto?: boolean;
  /** Cards to choose from when they are not the hand; already taken off the library. */
  cards?: string[];
  restTo?: 'BOTTOM' | 'GRAVEYARD';
  /** The first `pileSize` cards are pile 1. */
  pileSize?: number;
  /** Cards still to pick, this one included. */
  remaining?: number;
  /** Occult Epiphany: card types discarded so far, one Spirit for each. */
  spiritTypes?: string[];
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
  /** Target fixed when the trigger was put on the stack; set only while that trigger resolves. */
  resolvingTarget?: ArenaTarget;
  /** Set only on the throwaway copy used to see what a trigger would do. */
  probingTrigger?: boolean;
  /** Nobody is there to answer: questions are settled by what looks best. */
  unattended?: boolean | 'STACK';
  /** Both seats belong to people, each at their own screen: either can be asked something. */
  online?: boolean;
  /** Somebody who took too long: this seat's questions are settled by what looks best. */
  absentSeatId?: SeatId;
  /** Solo: the turn ends as soon as the open question is answered. */
  endingTurn?: boolean;
  /** Online: picks waiting for the open question to be answered. */
  pickQueue?: Array<Omit<PendingHandReveal, 'id'>>;
  turnFlags: {
    firstInstantCast: boolean;
    /** How many times each triggered ability resolved, by permanent and ability. */
    resolved?: Record<string, number>;
    creaturesDiedThisTurn: boolean;
    revoltActiveThisTurn?: boolean;
    /** Permissions to play from another zone already used, when each may be used once a turn. */
    permitsUsed?: string[];
    spellsCastBySeat?: Partial<Record<SeatId, number>>;
    /** Total mana spent to cast spells this turn (CR 700.12 Expend). */
    spellManaSpentBySeat?: Partial<Record<SeatId, number>>;
    /** CR 702.173 Freerunning: dealt combat damage to a player this turn with an Assassin or commander. */
    freerunBySeat?: Partial<Record<SeatId, boolean>>;
    creatureSpellsBySeat?: Partial<Record<SeatId, number>>;
    /** Cards drawn this turn; counted only under Sombra da Desconfiança. */
    drawnBySeat?: Partial<Record<SeatId, number>>;
    etbPlusOneHasteBySeat?: Partial<Record<SeatId, boolean>>;
    /** An additional combat phase follows the current one (Aurelia). */
    extraCombatPending?: boolean;
    /** Combat phases still to come after the next one, and how many of them begin by untapping creatures. */
    moreCombats?: number;
    untapCombats?: number;
    /** Conduit of Worlds: the card of the graveyard that may be cast, and who can't cast anything else. */
    lentCard?: { seatId: SeatId; cardId: string };
    lastSpellOf?: SeatId[];
    /** Permanents that already used their "first time each turn" attack trigger. */
    attackedThisTurn?: string[];
    /** Graveyard card granted flashback until end of turn (Snapcaster Mage). */
    flashbackGrantBySeat?: Partial<Record<SeatId, string>>;
    /** "Creature spells you cast this turn can't be countered" (Domri). */
    uncounterableCreaturesBySeat?: Partial<Record<SeatId, boolean>>;
    /** "The next [filter] spell you cast this turn can't be countered" (Mistrise Village, Insist, Overmaster). */
    nextSafeSpellsBySeat?: Partial<Record<SeatId, (CardFilter | null)[]>>;
    /** Final Fortune / Last Chance / Warrior's Oath: this seat loses the game at the beginning of this turn's end step. */
    loseAtEndStep?: SeatId;
    lifeLostBySeat?: Partial<Record<SeatId, number>>;
    /** Abilities that act only the first time they resolve each turn (Nissa, Leyline Tamer). */
    resolvedOnce?: string[];
    creatureDeaths?: number;
    /** What each player did this turn, as "CRIME|PLAYER". */
    did?: string[];
    /** Players dealt damage this turn, and "source|creature" for each creature that was. */
    damagedBySeat?: Partial<Record<SeatId, boolean>>;
    /** How much, all together. */
    damageBySeat?: Partial<Record<SeatId, number>>;
    /** Tokens being made by a rule about tokens: no rule about tokens touches them. */
    plainTokens?: boolean;
    /** The speed of the player whose turn it is already went up. */
    spedUp?: boolean;
    /** How many creatures each player attacked with. */
    attackersBySeat?: Partial<Record<SeatId, number>>;
    /** Combat phases with attackers so far this turn. */
    combats?: number;
    hurt?: string[];
    /** Every spell each seat cast this turn. */
    castBySeat?: Partial<Record<SeatId, string[]>>;
    lifeGainedBySeat?: Partial<Record<SeatId, number>>;
    attackedBySeat?: Partial<Record<SeatId, boolean>>;
    extraLandsBySeat?: Partial<Record<SeatId, number>>;
    /** Who can't cast spells (or only creature ones) this turn. */
    silenced?: Partial<Record<SeatId, 'ALL' | 'NONCREATURE'>>;
    /** Whose spells can all be cast as though they had flash this turn. */
    flashBySeat?: Partial<Record<SeatId, boolean>>;
    /** Equip abilities activated this turn. */
    equipsBySeat?: Partial<Record<SeatId, number>>;
    /** High Tide: mana bonuses that last until end of turn. */
    manaBonus?: Array<{ seatId: SeatId; line: string }>;
    noCombatDamage?: boolean;
    /** Players who can't gain life this turn. */
    noGain?: SeatId[];
    /** Abilities a rival already used this turn: past a point it moves on. */
    rivalAbilities?: number;
    /** How many read triggers went on the stack this turn. */
    scriptTriggers?: number;
    /** The second main phase of this turn was already announced. */
    mainTwo?: boolean;
    endCombat?: boolean;
  };
  monarchSeatId?: SeatId;
  dayNight?: 'DAY' | 'NIGHT';
  /** Spells cast in the turn before this one: by everybody, and by whoever cast the most. */
  lastTurnSpells?: { total: number; most: number; active: number };
  /** Parts of abilities that wait for a later step. */
  delayedScripts?: DelayedScript[];
  /** What waits for the beginning of the next end step. */
  delayedEndStep?: DelayedEndStep[];
  rulesMode: RulesMode;
  mtgFormat?: MtgFormatId;
  twoHeadedGiant?: boolean;
  towerModifiers?: TowerMatchModifiersState;
  pendingHandReveal?: PendingHandReveal | null;
  /** What is left of an ability that stopped to ask its controller something. */
  pendingScript?: PendingScript | null;
  /** What just happened and no ability has looked at yet. */
  scriptEvents?: ScriptEvent[];
  /** Who plays the next turns before the order goes on. */
  extraTurns?: SeatId[];
  /** Parallel to `extraTurns`: whether that extra turn ends with its player losing the game. */
  extraTurnLose?: boolean[];
  pendingScry?: PendingScryState | null;
  /** Tower scry and surveil waiting for the open one to be answered. */
  scryQueue?: Array<{ seatId: SeatId; amount: number; sourceCardName: string; kind: 'SCRY' | 'SURVEIL' }>;
  /** Controller of the spell or ability resolving right now: life lost to it is credited to them. */
  resolvingSeatId?: SeatId;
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
  playerTokenArts?: TokenChoices;
  /** `deckCardIds`: the exact list this rival brings (career, draft) instead of an archetype. */
  primaryOpponent: NpcDef & { deckCardIds?: string[]; commanderCardId?: string };
  activeLocation: LocationDef | null;
  playerGearId?: string;
  mode?: 'FREE' | 'STORY' | 'CUP';
  rulesMode?: RulesMode;
  /** Effects announced before the duel, instead of a random draw. */
  tableEffects?: TableEffects;
  /** Another person's deck (PvP), already checked: play it exactly as sent. */
  exactRivalDeck?: boolean;
  mtgFormat?: MtgFormatId;
  twoHeadedGiant?: boolean;
  storyChapterId?: string;
  requireCoinFlip?: boolean;
  customAlly?: StoryCharacterDef;
  /** One per rival seat; an empty first entry keeps `primaryOpponent` in the first seat. */
  customOpponents?: Array<StoryCharacterDef | undefined>;
  rng?: () => number;
}

export interface ArenaTarget {
  seatId: SeatId;
  permanentId?: string;
  /** Explicitly targets the player's face (e.g. "any target" damage), not a permanent. */
  face?: boolean;
}

const ALL_MANA: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

/** Neutral stand-in so text lookups never need a null check. */
const EMPTY_CARD: CardDef = {
  id: 'token-empty',
  name: '',
  colors: [],
  manaCost: '',
  cmc: 0,
  type: 'ARTIFACT',
  keywords: [],
  rulesId: 'VANILLA_KEYWORDS',
  realBrlRef: 0,
  goldPrice: 0,
  tierCap: 'COMMON',
  regionTag: 'TOKEN',
};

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
  meta?: { seatId?: SeatId; sourcePermId?: string; targetSeatId?: SeatId; popupText?: string; repeats?: boolean }
): ArenaDuelState {
  const ev: TriggerEvent = {
    ...(meta?.repeats ? { repeats: true } : {}),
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
    log: [...state.log, `⚡ [Trigger${kind === 'OTHER' ? '' : ` ${kind}`}] ${sourceName} (${seatName}): ${description}`],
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

export function shuffle<T>(items: T[], rng: () => number = defaultRandom): T[] {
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
    // Cards the table doesn't run whole never enter NPC/Story decks.
    if (!card || !isCardComplete(card)) continue;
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
    } else if (holder.teamId !== next.seats[drawerSeatId].teamId) {
      next = applyHpDelta(next, drawerSeatId, -delta, 'Sheoldred (compra)');
    }
  }
  return next;
}

/** Most cards this seat may draw in the current turn (Sombra da Desconfiança). */
function towerMaxDraws(state: ArenaDuelState, seatId: SeatId): number {
  const rank = getSeatModifierRank(state.towerModifiers, seatId, 'N21', state.turn);
  if (rank < 2) return Infinity;
  return rank === 2 ? 2 : state.activeSeatId === seatId ? 1 : 0;
}

/** Every effect that draws goes through here so "whenever ... draws a card" triggers always fire. */
export function drawCards(
  state: ArenaDuelState,
  seatId: SeatId,
  count: number,
  isTriggeredBySphinx = false,
  /** Taken from another player's draw: nobody takes it again. */
  stolen = false
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated || count <= 0) return state;
  const before = state.turnFlags.drawnBySeat?.[seatId] ?? 0;
  const allowed = Math.max(0, towerMaxDraws(state, seatId) - before);
  if (count > allowed) {
    state = { ...state, log: [...state.log, `🌑 [Sombra da Desconfiança] ${seat.name} não pode comprar mais ${count - allowed} carta(s) neste turno.`] };
    count = allowed;
    if (count === 0) return state;
  }
  for (const { seatId: holder, perm, rule } of state.rulesMode === 'OFFICIAL_MTG' && !stolen ? drawRules(state, seatId, false) : []) {
    const name = getArenaPermanentCardDef(perm)?.name ?? '';
    if (rule.to === 'TWO') {
      count = Math.min(count * 2, Math.max(count, seat.deck.length));
      continue;
    }
    const told = { ...state, log: [...state.log, `🔁 ${name}: ${seat.name} não compra ${count} carta(s); ${state.seats[holder].name} ${rule.to === 'MINE' ? 'compra no lugar' : 'cria Tesouro'}.`] };
    if (rule.to === 'MINE') return drawCards(told, holder, count, isTriggeredBySphinx, true);
    return Array.from({ length: Math.min(count, 20) }).reduce((s: ArenaDuelState) => arenaCreateToken(s, holder, 'TREASURE'), told);
  }
  if (seat.hand.length <= 1) count += seat.battlefield.filter((p) => !p.silenced && /as long as you have one or fewer cards in hand, if you would draw one or more cards, you draw that many cards plus one instead/i.test(getDynamicCardRecord(extractCardId(p.cardId))?.oracleText ?? '')).length;
  const drawn = Math.min(count, seat.deck.length);
  const paysFrom = Math.max(2, before);
  const toll = getSeatModifierRank(state.towerModifiers, seatId, 'N21', state.turn) === 1 ? Math.max(0, before + drawn - paysFrom) : 0;
  let next: ArenaDuelState = {
    ...state,
    seats: { ...state.seats, [seatId]: drawFromSeat(seat, count) },
    turnFlags: { ...state.turnFlags, drawnBySeat: { ...state.turnFlags.drawnBySeat, [seatId]: before + drawn } },
  };
  if (toll > 0) next = applyHpDelta(next, seatId, -toll, 'Sombra da Desconfiança');
  if (state.rulesMode === 'OFFICIAL_MTG' && drawn < count) {
    const empty = emptyDrawRule(next, seatId);
    const hasJace = seat.battlefield.some(
      (p) => !p.isToken && extractCardId(p.cardId) === 'jace-wielder-of-mysteries'
    );
    if (empty?.rule.mode === 'WIN' || hasJace) {
      const winnerCard = empty ? (getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito') : 'Jace, Manipulador de Mistérios';
      return {
        ...next,
        winnerTeam: seat.teamId,
        log: [
          ...next.log,
          `🏆 [${winnerCard}] ${seat.name} comprou com o grimório vazio e venceu!`,
        ],
      };
    }
    if (empty?.rule.mode === 'COUNTERS') {
      const missed = count - drawn;
      const gain = missed * (empty.rule.counters ?? 1);
      next = addCounterToPermanent(next, seatId, empty.perm.instanceId, { plusOne: gain });
      next = { ...next, log: [...next.log, `🔁 [${getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito'}] +${gain} marcadores +1/+1 em vez de comprar com grimório vazio.`] };
    } else if (empty?.rule.mode === 'SKIP') {
      next = { ...next, log: [...next.log, `🔁 [${getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito'}] ${seat.name} pulou a compra com o grimório vazio.`] };
    } else {
      // Rule 704.5b
      return checkArenaWinner(
        {
          ...next,
          log: [...next.log, `📚 [Regra 704.5b] ${seat.name} comprou com o grimório vazio!`],
        },
        { [seatId]: 'grimório vazio (Regra 704.5b)' }
      );
    }
  }
  const hand = next.seats[seatId].hand;
  for (let i = 1; i <= drawn; i += 1) next = noteEvent(next, { on: 'DRAWS', seatId, amount: 1, nth: before + i, cardId: extractCardId(hand[hand.length - drawn + i - 1] ?? '') });
  next = applySheoldredOnDraw(next, seatId, drawn);
  // Consecrated Sphinx: draws two whenever an opponent draws. Two opposing Sphinxes would loop
  // forever ("you may"), so a draw made by a Sphinx never feeds another one.
  if (!isTriggeredBySphinx && drawn > 0) {
    for (const eid of getEnemySeatIds(next, seatId)) {
      const sphinxes = next.seats[eid].battlefield.filter(
        (p) => !p.isToken && extractCardId(p.cardId) === 'consecrated-sphinx'
      ).length;
      // "You may": never draws itself out of the game.
      const qty = Math.min(2 * drawn * sphinxes, next.seats[eid].deck.length - 1);
      if (qty <= 0) continue;
      next = pushTrigger(
        drawCards(next, eid, qty, true),
        'CAST',
        'Consecrated Sphinx',
        next.seats[eid].name,
        `Comprou ${qty} carta(s) porque um oponente comprou!`
      );
    }
  }
  return next;
}

export const IMPULSE_TAG = '#impulse_';
/** A foretold card: it lies in exile, castable from there on any later turn. */
const FORETOLD_TAG = `${IMPULSE_TAG}foretold_`;
/** Playable from the graveyard this turn: goes back there when it isn't played. */
export const YARD_PLAY_TAG = `${IMPULSE_TAG}yard_`;
/** Marks an exiled card its holder may play: this turn, or until the end of their next one. */
const impulseTag = (state: ArenaDuelState, seatId: SeatId, longer: boolean): string =>
  longer ? `${IMPULSE_TAG}${state.activeSeatId === seatId ? 'keep2_' : 'keep1_'}` : IMPULSE_TAG;

/**
 * "Exile the top N cards. You may play them this turn": the cards become playable from hand
 * for the turn (tagged instance ids); whatever is left goes to exile when the turn ends.
 */
export function impulseExile(
  state: ArenaDuelState,
  seatId: SeatId,
  fromSeatId: SeatId,
  count: number,
  sourceName: string,
  castOnly = false,
  /** Playable until the end of this seat's next turn instead. */
  longer = false,
  /** Only cards like these can be played. */
  fits?: CardFilter
): ArenaDuelState {
  const from = state.seats[fromSeatId];
  const top = from.deck.slice(0, count);
  if (top.length === 0) return state;
  const playable = top.filter(
    (id) => (!castOnly || CARDS_BY_ID.get(extractCardId(id))?.type !== 'LAND') && (!fits || matchesCardFilter(id, fits))
  );
  const lost = top.filter((id) => !playable.includes(id)).map((id) => extractCardId(id));
  let seq = state.nextInstanceSeq;
  const tag = impulseTag(state, seatId, longer);
  const tagged = playable.map((id) => `${extractCardId(id)}${tag}${seq++}`);
  const seats = {
    ...state.seats,
    [fromSeatId]: { ...from, deck: from.deck.slice(count), exile: [...from.exile, ...lost] },
  };
  seats[seatId] = { ...seats[seatId], hand: [...seats[seatId].hand, ...tagged] };
  const names = top.map((id) => CARDS_BY_ID.get(extractCardId(id))?.name ?? 'carta').join(', ');
  return {
    ...state,
    nextInstanceSeq: seq,
    seats,
    log: [
      ...state.log,
      `🔥 ${sourceName}: exilou ${names} — jogável por ${state.seats[seatId].name} ${longer ? 'até o fim do próximo turno' : 'só neste turno'}.`,
    ],
  };
}

export function getEnemySeatIds(state: ArenaDuelState, seatId: SeatId): SeatId[] {
  const myTeam = state.seats[seatId]?.teamId;
  return state.seatOrder.filter((id) => {
    const s = state.seats[id];
    return s && !s.eliminated && s.teamId !== myTeam;
  });
}

/** A mark left by a static ability (see staticText.ts). */
const grantsMark = (perm: ArenaPermanent, mark: string): boolean => Object.values(perm.attachedGrants ?? {}).some((g) => g.keywords.includes(mark));
/** What an Aura says it is and nothing else, after the given label. */
const onlyMark = (perm: ArenaPermanent, label: string): string | undefined => allMarks(perm).findLast((k) => k.startsWith(label))?.slice(label.length);
export const permanentColors = (perm: ArenaPermanent): ManaColor[] => {
  if (isAllColors(perm)) return ['W', 'U', 'B', 'R', 'G'];
  const only = onlyMark(perm, ONLY_COLORS);
  if (only) return only.split(' and ').flatMap((c) => ({ white: ['W' as const], blue: ['U' as const], black: ['B' as const], red: ['R' as const], green: ['G' as const] })[c] ?? []);
  return (perm.tokenColors ?? getArenaPermanentCardDef(perm)?.colors ?? []).filter((c) => c !== 'C');
};
export const isAllColors = (perm: ArenaPermanent): boolean => grantsMark(perm, ALL_COLORS);

export function isPermanentCurrentlyCreature(
  state: ArenaDuelState,
  perm: ArenaPermanent
): boolean {
  if (hasMark(perm, NOT_CREATURE)) return false;
  if (perm.equippedToPermId) {
    const gear = getArenaPermanentCardDef(perm);
    if (gear && hasReconfigure(gear)) return false;
  }
  if (perm.isToken) {
    if (perm.isCreatureForever) return true;
    // An Incubator has +1/+1 counters on it long before it is a creature.
    if (perm.cardId.startsWith(TEXT_TOKEN) && getArenaPermanentCardDef(perm)?.type === 'ARTIFACT') return Boolean(perm.isCreatureUntilEndOfTurn) || hasMark(perm, IS_CREATURE);
    const netCounters =
      (perm.counters?.plusOne ?? 0) - (perm.counters?.minusOne ?? 0);
    return (perm.tokenToughness ?? 0) + netCounters > 0;
  }
  const cid = extractCardId(perm.cardId);
  const card = CARDS_BY_ID.get(cid);
  if (!card) return false;
  if (perm.isCreatureUntilEndOfTurn || perm.isCreatureForever) return true;
  if (perm.impending) return false;
  if (hasMark(perm, IS_CREATURE)) return true;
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
  if (card.type !== 'CREATURE' && hasStation(card)) {
    const need = getStationCreatureAt(card);
    return need !== null && (perm.counters?.charge ?? 0) >= need;
  }
  return card.type === 'CREATURE';
}

export const isUntouchable = (state: ArenaDuelState, seatId: SeatId, how: 'protection' | 'life' | 'hexproof'): boolean => {
  const until = state.seats[seatId]?.untouchable?.[how];
  return until === 'NEXT_TURN' || (until !== undefined && until === abilityTurnKey(state));
};

/** "You have hexproof." */
export const PLAYER_HEXPROOF = /^you have (?:hexproof|shroud)\.?(?: \(|$)/im;

/** Serra's Emissary: "You and creatures you control have protection from the chosen card type." */
const KIND_SHIELD = /^you and creatures you control have protection from the chosen card type/im;
/** Whether a player has protection from a card because of its type. */
export const playerProtectedFrom = (state: ArenaDuelState, seatId: SeatId, card: CardDef | undefined): boolean => {
  const kinds = card ? `${card.type} ${getDynamicCardRecord(card.id)?.typeLine ?? ''}`.toLowerCase() : '';
  return (
    kinds !== '' &&
    (state.seats[seatId]?.battlefield ?? []).some((p) => {
      const def = p.chosenType && !p.silenced && !p.isToken ? getArenaPermanentCardDef(p) : undefined;
      return Boolean(def && kinds.includes(p.chosenType!.toLowerCase()) && KIND_SHIELD.test(getFullOracleText(def)));
    })
  );
};

/** Whether a spell or ability of `from` may have this player as its target. */
export const canAimAtPlayer = (state: ArenaDuelState, from: SeatId, seatId: SeatId, card?: CardDef): boolean =>
  !isUntouchable(state, seatId, 'protection') &&
  !playerProtectedFrom(state, seatId, card) && !(state.seats[from]?.teamId !== state.seats[seatId]?.teamId && (isUntouchable(state, seatId, 'hexproof') || hasOwnPermanent(state, seatId, PLAYER_HEXPROOF)));

export function applyHpDelta(
  state: ArenaDuelState,
  targetSeatId: SeatId,
  delta: number,
  source: string
): ArenaDuelState {
  if (delta === 0) return state;
  const target = state.seats[targetSeatId];
  if (!target) return state;
  if (isUntouchable(state, targetSeatId, 'life')) return { ...state, log: [...state.log, `🛡️ A vida de ${target.name} não pode mudar (${source}).`] };

  if (delta > 0 && (state.turnFlags.noGain?.includes(targetSeatId) || hasRivalPermanent(state, targetSeatId, /your opponents can't gain life/i))) {
    return { ...state, log: [...state.log, `🚫 ${target.name} não pode ganhar pontos de vida (${source}).`] };
  }

  const ruled = tableLife(state, targetSeatId, delta);
  if (ruled === 0) return { ...state, log: [...state.log, `🚫 ${target.name} não pode ganhar pontos de vida (${source}).`] };
  delta = ruled;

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
          `🚫 [Interferência de Cura] Ganho de vida de ${target.name} bloqueado!`,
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
  const by = state.resolvingSeatId;
  if (effectiveDelta < 0 && by && state.seats[by].teamId !== target.teamId) {
    updatedSeats[targetSeatId] = {
      ...updatedSeats[targetSeatId],
      lastDamageSourceSeatId: by,
      lastDamageSourceTurn: state.turn,
    };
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
    ...(effectiveDelta > 0
      ? {
          turnFlags: {
            ...state.turnFlags,
            lifeGainedBySeat: {
              ...state.turnFlags.lifeGainedBySeat,
              [targetSeatId]: (state.turnFlags.lifeGainedBySeat?.[targetSeatId] ?? 0) + effectiveDelta,
            },
          },
        }
      : {}),
    ...(effectiveDelta < 0
      ? {
          turnFlags: {
            ...state.turnFlags,
            lifeLostBySeat: {
              ...state.turnFlags.lifeLostBySeat,
              [targetSeatId]: (state.turnFlags.lifeLostBySeat?.[targetSeatId] ?? 0) - effectiveDelta,
            },
          },
        }
      : {}),
    hpHistory: [...(state.hpHistory ?? []), ev],
    log: [
      ...state.log,
      `📊 [HP] ${target.name}: ${hpBefore} -> ${hpAfter} (${effectiveDelta > 0 ? '+' : ''}${effectiveDelta} · ${source})`,
    ],
  };

  // Speed goes up once on each of your turns, when an opponent loses life.
  const racer = state.activeSeatId;
  const speed = effectiveDelta < 0 && state.seats[racer].teamId !== target.teamId ? speedOf(state, racer) : 0;
  if (speed > 0 && speed < 4 && !state.turnFlags.spedUp) {
    nextState = {
      ...nextState,
      turnFlags: { ...nextState.turnFlags, spedUp: true },
      seats: { ...nextState.seats, [racer]: { ...nextState.seats[racer], speed: speed + 1 } },
      log: [...nextState.log, `🏁 ${state.seats[racer].name}: velocidade ${speed + 1}${speed === 3 ? ' (máxima)' : ''}.`],
    };
  }

  nextState = noteEvent(nextState, {
    on: effectiveDelta > 0 ? 'GAINS_LIFE' : 'LOSES_LIFE',
    seatId: targetSeatId,
    amount: Math.abs(effectiveDelta),
  });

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

function createTreasures(state: ArenaDuelState, seatId: SeatId, amount: number): ArenaDuelState {
  let next = state;
  for (let i = 0; i < amount; i += 1) next = arenaCreateToken(next, seatId, 'TREASURE');
  return next;
}

/** Somebody is at this seat to answer questions: the player at this screen or, online, either one. */
export function asksSeat(state: ArenaDuelState, seatId: SeatId): boolean {
  if (state.online) return state.seats[seatId].isHuman && state.absentSeatId !== seatId;
  return seatId === 'PLAYER' && !state.seatOrder.some((sid) => sid !== 'PLAYER' && state.seats[sid].isHuman);
}

/** Older card effects, that stop to show a hand or the top of the library. */
const showsTo = (state: ArenaDuelState, seatId: SeatId): boolean =>
  state.online ? !state.unattended && !state.probingTrigger && !state.pendingHandReveal && !state.pendingScry && asksSeat(state, seatId) : seatId === 'PLAYER';

/** The player chooses; the computer buries lands it no longer needs and spells it cannot cast yet. */
export function towerScry(
  state: ArenaDuelState,
  seatId: SeatId,
  amount: number,
  sourceCardName = 'Visão do Oráculo',
  kind: 'SCRY' | 'SURVEIL' = 'SCRY'
): ArenaDuelState {
  const seat = state.seats[seatId];
  const cardIds = seat.deck.slice(0, amount);
  if (cardIds.length === 0 || seat.eliminated) return state;
  if (seat.isHuman && (state.pendingScry || (state.online && state.pendingHandReveal && asksSeat(state, seatId)))) {
    return { ...state, scryQueue: [...(state.scryQueue ?? []), { seatId, amount, sourceCardName, kind }] };
  }
  state = noteEvent(state, { on: 'SCRIES', seatId, scry: kind, amount: cardIds.length });
  const log = [...state.log, `🔮 [${sourceCardName}] ${seat.name} ${kind === 'SURVEIL' ? 'vigiou' : 'fez vidência'} ${cardIds.length}.`];
  if (state.online ? !state.unattended && !state.probingTrigger && asksSeat(state, seatId) : seat.isHuman && state.unattended !== true) {
    return {
      ...state,
      nextInstanceSeq: state.nextInstanceSeq + 1,
      pendingScry: { id: `scry_${state.nextInstanceSeq}`, seatId, sourceCardName, kind, cardIds },
      log,
    };
  }
  const lands = seat.battlefield.filter((p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND').length;
  const wanted = (id: string) => {
    const card = CARDS_BY_ID.get(extractCardId(id));
    return card?.type === 'LAND' ? lands < 5 : (card?.cmc ?? 0) <= lands + 2;
  };
  const away = cardIds.filter((id) => !wanted(id));
  const deck = [...cardIds.filter(wanted), ...seat.deck.slice(cardIds.length)];
  const sorted =
    kind === 'SURVEIL'
      ? { ...seat, deck, graveyard: [...seat.graveyard, ...away.map((id) => extractCardId(id))] }
      : { ...seat, deck: [...deck, ...away] };
  return { ...state, seats: { ...state.seats, [seatId]: sorted }, log };
}

function towerUse(state: ArenaDuelState, modifierId: string, times = 1): ArenaDuelState {
  const mods = state.towerModifiers;
  if (!mods) return state;
  return { ...state, towerModifiers: { ...mods, usedThisTurn: { ...mods.usedThisTurn, [modifierId]: (mods.usedThisTurn[modifierId] ?? 0) + times } } };
}

/** Cards of this seat that still go to exile instead of the graveyard this turn (Túmulo Selado). */
const sealedCardsLeft = (state: ArenaDuelState, seatId: SeatId) =>
  towerUsesLeft(state.towerModifiers, seatId, 'N08', state.turn, (rank) => (rank === 3 ? Infinity : rank));

/**
 * Table effects about creatures that entered and cards that reached the graveyard between two
 * states. Running it twice over the same step changes nothing.
 */
function settleTower(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  if (!after.towerModifiers?.enabled || after === before) return after;
  let next = after;
  const known = new Set(before.seatOrder.flatMap((sid) => before.seats[sid].battlefield.map((p) => p.instanceId)));
  for (const sid of after.seatOrder) {
    for (const perm of next.seats[sid].battlefield) {
      if (known.has(perm.instanceId) || perm.towerEntered || !isPermanentCurrentlyCreature(next, perm)) continue;
      const has = (id: string, limit?: (rank: ModifierRank) => number) =>
        towerUsesLeft(next.towerModifiers, sid, id, next.turn, limit) > 0;
      const haste = has('P02');
      const counter = has('P08');
      const tapped = has('N04', (rank) => (rank === 3 ? Infinity : rank));
      next = setPermanent(next, sid, perm.instanceId, (p) => ({
        ...p,
        towerEntered: true,
        tapped: p.tapped || tapped,
        tempKeywords: haste ? [...(p.tempKeywords ?? []), 'Haste'] : p.tempKeywords,
      }));
      if (counter) next = addCounterToPermanent(next, sid, perm.instanceId, { plusOne: 1 });
      const name = perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'Criatura';
      for (const [on, id, text] of [
        [haste, 'P02', `💨 [Sopro de Ímpeto] ${name} ganhou ímpeto.`],
        [counter, 'P08', `🔥 [Forja de Sangue Jovem] ${name} entrou com um marcador +1/+1.`],
        [tapped, 'N04', `⛓️ [Aterrissagem Pesada] ${name} entrou virada.`],
      ] as const) {
        if (on) next = { ...towerUse(next, id), log: [...next.log, text] };
      }
    }
    const room = sealedCardsLeft(next, sid);
    if (room <= 0) continue;
    const seat = next.seats[sid];
    const old = new Map<string, number>();
    for (const id of before.seats[sid].graveyard) old.set(id, (old.get(id) ?? 0) + 1);
    const arrived = seat.graveyard.flatMap((id, i) => {
      const had = old.get(id) ?? 0;
      if (had > 0) old.set(id, had - 1);
      return had > 0 ? [] : [i];
    });
    const sealed = new Set(arrived.slice(0, room));
    if (sealed.size === 0) continue;
    const gone = seat.graveyard.filter((_, i) => sealed.has(i));
    next = towerUse(
      {
        ...next,
        seats: {
          ...next.seats,
          [sid]: { ...seat, graveyard: seat.graveyard.filter((_, i) => !sealed.has(i)), exile: [...seat.exile, ...gone.map((id) => extractCardId(id))] },
        },
        log: [...next.log, `⚰️ [Túmulo Selado] ${cardNames(gone)}: exílio em vez do cemitério.`],
      },
      'N08',
      sealed.size
    );
  }
  return next;
}

/** Wraps an action that does not go through the stack so `settleTower` sees what it moved. */
function settled<Args extends unknown[]>(run: (state: ArenaDuelState, ...args: Args) => ArenaDuelState) {
  return (state: ArenaDuelState, ...args: Args): ArenaDuelState => raiseTriggers(state, settleTower(state, run(state, ...args)));
}

/** P12 and P19 pick their creatures again at both ends of their owner's turn. */
function renewTowerKeywords(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  const mods = state.towerModifiers;
  if (!mods?.enabled) return state;
  const reach = getSeatModifierRank(mods, seatId, 'P12', state.turn);
  const ward = getSeatModifierRank(mods, seatId, 'P19', state.turn);
  const seat = state.seats[seatId];
  if (reach + ward === 0 && !seat.battlefield.some((p) => p.towerKeywords)) return state;
  const creatures = seat.battlefield.filter((p) => isPermanentCurrentlyCreature(state, p));
  const best = (list: ArenaPermanent[], amount: number, worth: (p: ArenaPermanent) => number) =>
    new Set([...list].sort((a, b) => worth(b) - worth(a)).slice(0, amount).map((p) => p.instanceId));
  const reaching = best(
    creatures.filter((p) => !arenaHasKeyword({ ...p, towerKeywords: undefined }, 'reach') && !arenaHasKeyword(p, 'flying')),
    reach,
    (p) => arenaGetEffectiveStats(state, p).toughness - (p.tapped ? 50 : 0)
  );
  const warded = best(creatures, ward, (p) => permanentValue(state, p));
  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          const given = [...(reaching.has(p.instanceId) ? ['Reach'] : []), ...(warded.has(p.instanceId) ? [TOWER_WARD] : [])];
          return given.length > 0 || p.towerKeywords ? { ...p, towerKeywords: given.length > 0 ? given : undefined } : p;
        }),
      },
    },
  };
}

const TOWER_WARD = 'Ward {1}';

export const arenaCanPlanMana = (state: ArenaDuelState, seatId: SeatId, cost: CardDef): boolean => coverCost(state, seatId, cost) !== null;

/** Taps sources, lands first, until `cost` can be paid, and pays it. Null when it cannot. */
export function coverCost(state: ArenaDuelState, seatId: SeatId, cost: CardDef, keepPermId?: string, asAbility = false): ArenaDuelState | null {
  const payer = asAbility ? seatId : undefined;
  const isLand = (p: ArenaPermanent) => getArenaPermanentCardDef(p)?.type === 'LAND';
  const sources = state.seats[seatId].battlefield
    .filter((p) => p.instanceId !== keepPermId && arenaCanTapMana(state, p))
    .sort((a, b) => Number(isLand(b)) - Number(isLand(a)));
  const tapping = (from: ArenaPermanent[]): { paid: ArenaDuelState; used: ArenaPermanent[] } | null => {
    let next = state;
    for (let i = 0; ; i += 1) {
      const pool = arenaCanPayMana(next.seats[seatId].manaPool, cost, next, 0, payer);
      if (pool) return { paid: { ...next, seats: { ...next.seats, [seatId]: { ...next.seats[seatId], manaPool: pool } } }, used: from.slice(0, i) };
      if (i >= from.length) return null;
      next = arenaTapMana(next, seatId, from[i].instanceId);
    }
  };
  let best = tapping(sources);
  // Four Plains tapped on the way to the Island that was missing go back.
  for (const extra of best && best.used.length > 1 ? best.used.slice(0, -1) : []) {
    if (best!.used.includes(extra)) best = tapping(best!.used.filter((p) => p !== extra)) ?? best;
  }
  return best?.paid ?? null;
}

/** What each activated ability of this seat costs on top of its price (Fadiga de Relíquias). */
export function arenaAbilityTax(state: ArenaDuelState, seatId: SeatId): number {
  return getSeatModifierRank(state.towerModifiers, seatId, 'N06', state.turn);
}

/** Abilities with no mana cost of their own (crew, loyalty...) pay the table tax on the spot. */
function withAbilityTax(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  run: (state: ArenaDuelState) => ArenaDuelState
): ArenaDuelState {
  const tax = arenaAbilityTax(state, seatId);
  if (tax === 0) return run(state);
  const paid = coverCost(state, seatId, makeCostStub('ability_tax', '{0}'), permId, true);
  if (!paid) {
    if (!state.seats[seatId]?.isHuman || run(state) === state) return state;
    return { ...state, log: [...state.log, `⚠️ [Fadiga de Relíquias] Falta {${tax}} para ativar esta habilidade.`] };
  }
  const done = run(paid);
  return done === paid ? state : done;
}

const isWarded = (state: ArenaDuelState, seatId: SeatId, target?: ArenaTarget): boolean => {
  if (!target?.permanentId || state.seats[target.seatId]?.teamId === state.seats[seatId]?.teamId) return false;
  const perm = state.seats[target.seatId]?.battlefield.find((p) => p.instanceId === target.permanentId);
  return Boolean(perm?.towerKeywords?.includes(TOWER_WARD));
};

/** The costs of every "Ward {2}" / "Ward—Pay 2 life" this permanent has, printed or given. */
export function wardCosts(perm: ArenaPermanent): string[] {
  if (perm.silenced) return [];
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  const printed = card ? getFullOracleText(card).split('\n//\n')[0].replace(/\([^)]*\)/g, '') : '';
  const given = [...(perm.tokenKeywords ?? []), ...(perm.permanentKeywords ?? []), ...(perm.tempKeywords ?? []), ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.keywords)];
  const own = printed.split('\n').flatMap((l) => (/^(?:[a-z ]+, )*ward(?: \{|—)/i.test(l) ? [l.slice(l.search(/ward(?: \{|—)/i))] : []));
  return [...own, ...given].flatMap((k) => {
    const m = k.match(/^ward(?: ((?:\{[^}]+\})+)|—(.+?)\.?\s*$)/i);
    return m ? [m[1] ?? m[2]] : [];
  });
}

/** Mana that aiming at this target costs on top of the spell or ability. */
export const arenaWardCost = (state: ArenaDuelState, seatId: SeatId, target?: ArenaTarget): number => {
  const perm = target?.permanentId && state.seats[target.seatId]?.teamId !== state.seats[seatId]?.teamId ? state.seats[target.seatId]?.battlefield.find((p) => p.instanceId === target.permanentId) : undefined;
  if (!perm) return 0;
  return (isWarded(state, seatId, target) ? 1 : 0) + wardCosts(perm).reduce((sum, cost) => sum + (cost.startsWith('{') ? manaValueOf(cost) : 0), 0);
};

/** Ward (CR 702.21): the spell or ability is countered unless its controller pays. */
function payWard(state: ArenaDuelState, seatId: SeatId, stackId: string, target?: ArenaTarget): ArenaDuelState {
  if (!isWarded(state, seatId, target)) return state;
  const name = state.seats[seatId].name;
  const paid = coverCost(state, seatId, makeCostStub('ward', '{1}'));
  if (paid) return { ...paid, log: [...paid.log, `🛡️ [Manto de Escudo] ${name} pagou {1} pela salvaguarda.`] };
  return {
    ...state,
    stack: state.stack.map((s) => (s.id === stackId ? { ...s, countered: true } : s)),
    log: [...state.log, `🛡️ [Manto de Escudo] ${name} não pagou {1}: anulada pela salvaguarda.`],
  };
}

/** Why the table forbids casting this card right now; null when it does not. */
export function arenaTowerCastBlock(state: ArenaDuelState, seatId: SeatId, card: CardDef): string | null {
  const ruled = tableCastBlock(state, seatId, card);
  if (ruled) return ruled;
  const mods = state.towerModifiers;
  if (!mods?.enabled) return null;
  const creatures = state.turnFlags.creatureSpellsBySeat?.[seatId] ?? 0;
  if (spellMatchesCostFilter(card, 'creature')) {
    const peace = getSeatModifierRank(mods, seatId, 'N01', state.turn);
    if (peace > 1) return 'Pacto da Paz: sem criaturas neste turno.';
    return peace === 1 && creatures >= 1 ? 'Pacto da Paz: só uma criatura neste turno.' : null;
  }
  const silence = getSeatModifierRank(mods, seatId, 'N16', state.turn);
  if (silence === 0) return null;
  const others = (state.turnFlags.spellsCastBySeat?.[seatId] ?? 0) - creatures;
  return others >= 3 - silence ? `Selo de Silêncio: ${silence === 3 ? 'nenhuma mágica' : silence === 2 ? 'só uma mágica' : 'só duas mágicas'} não-criatura neste turno.` : null;
}

/** What the table adds to (or takes from) the generic cost of a spell. */
function towerSpellCost(state: ArenaDuelState, seatId: SeatId, card: CardDef): number {
  const mods = state.towerModifiers;
  if (!mods?.enabled) return 0;
  const rank = (id: string) => getSeatModifierRank(mods, seatId, id, state.turn);
  const creatures = state.turnFlags.creatureSpellsBySeat?.[seatId] ?? 0;
  const others = (state.turnFlags.spellsCastBySeat?.[seatId] ?? 0) - creatures;
  const isCreature = spellMatchesCostFilter(card, 'creature');
  const ownMain = state.activeSeatId === seatId && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  return (
    (isCreature ? (creatures < rank('P20') ? -1 : 0) + (creatures >= 1 ? rank('N07') : 0) : others < rank('P03') ? -1 : 0) +
    (ownMain ? 0 : rank('N05')) +
    (card.cmc >= 4 ? rank('N18') : 0)
  );
}

/** Creature abilities are off under a full Pacto da Paz. */
export function arenaTowerAbilityBlock(state: ArenaDuelState, seatId: SeatId, permId: string): string | null {
  const perm = state.seats[seatId]?.battlefield.find((p) => p.instanceId === permId);
  const ruled = perm && tableAbilityBlock(state, perm);
  if (ruled) return ruled;
  if (getSeatModifierRank(state.towerModifiers, seatId, 'N01', state.turn) !== 3) return null;
  return perm && isPermanentCurrentlyCreature(state, perm) ? 'Pacto da Paz: criaturas sem habilidades neste turno.' : null;
}

/** P05 and N12 on the creatures declared as blockers. */
export function applyTowerBlockEffects(state: ArenaDuelState, pairs: BlockerAssignment[]): ArenaDuelState {
  const seatId = state.combat.defenderSeatId;
  if (!seatId || pairs.length === 0) return state;
  const wall = getSeatModifierRank(state.towerModifiers, seatId, 'P05', state.turn);
  let cracks: number = getSeatModifierRank(state.towerModifiers, seatId, 'N12', state.turn);
  if (wall + cracks === 0) return state;
  let next = state;
  for (const { blockerId } of pairs) {
    const perm = state.seats[seatId].battlefield.find((p) => p.instanceId === blockerId);
    if (!perm) continue;
    let delta: number = wall;
    if (cracks > 0 && arenaGetEffectiveStats(state, perm).toughness + wall > 1) {
      delta -= 1;
      cracks -= 1;
    }
    if (delta !== 0) next = setPermanent(next, seatId, blockerId, (p) => ({ ...p, tempToughnessMod: p.tempToughnessMod + delta }));
  }
  return next;
}

/** How many creatures this seat may block with in one combat (Bloqueio Hesitante). */
export function arenaMaxBlockers(state: ArenaDuelState, seatId: SeatId): number {
  const rank = getSeatModifierRank(state.towerModifiers, seatId, 'N20', state.turn);
  return rank > 0 ? 4 - rank : Infinity;
}

/** Creatures that still have to attack this turn (Investida Forçada); paying to attack is never forced. */
export function arenaForcedAttackers(state: ArenaDuelState, seatId: SeatId): number {
  const rank = getSeatModifierRank(state.towerModifiers, seatId, 'N25', state.turn);
  if (rank === 0 || state.activeSeatId !== seatId || state.towerModifiers?.usedThisTurn.N25) return 0;
  if (state.phase !== 'MAIN_1' && state.phase !== 'COMBAT_DECLARE_ATTACKERS') return 0;
  const free = getEnemySeatIds(state, seatId).some((eid) => getAttackTaxPerCreature(state, eid) === 0);
  if (!free) return 0;
  const able = state.seats[seatId].battlefield.filter((p) => arenaCanAttack(p, state)).length;
  return Math.min(rank, able, arenaMaxAttackers(state, seatId));
}

/** End step of the seat that is finishing its turn. */
function towerEndStep(state: ArenaDuelState): ArenaDuelState {
  const mods = state.towerModifiers;
  if (!mods?.enabled) return state;
  const seatId = state.activeSeatId;
  let next = renewTowerKeywords(state, seatId);
  const p23Rank = getSeatModifierRank(mods, seatId, 'P23', state.turn);
  if (p23Rank > 0) {
    let untapped = 0;
    const seat = next.seats[seatId];
    const battlefield = seat.battlefield.map((p) => {
      if (untapped >= p23Rank || !p.tapped || getArenaPermanentCardDef(p)?.type !== 'LAND') return p;
      untapped += 1;
      return { ...p, tapped: false };
    });
    if (untapped > 0) {
      next = {
        ...next,
        seats: { ...next.seats, [seatId]: { ...seat, battlefield } },
        log: [...next.log, `🌊 [Maré Residual] ${seat.name} desvirou ${untapped} terreno(s) na etapa final.`],
      };
    }
  }
  const n10Rank = getSeatModifierRank(mods, seatId, 'N10', state.turn);
  if (n10Rank > 0) {
    const maxHand = 7 - n10Rank;
    const seat = next.seats[seatId];
    // Cards borrowed for the turn leave by themselves.
    const own = seat.hand.filter((h) => !h.includes(IMPULSE_TAG));
    const dropped = own.slice(maxHand);
    if (dropped.length > 0) {
      next = settleTower(next, {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...seat,
            hand: seat.hand.filter((h) => !dropped.includes(h)),
            graveyard: [...seat.graveyard, ...dropped.map((h) => extractCardId(h))],
          },
        },
        log: [...next.log, `✋ [Mão Apertada] ${seat.name} descartou ${dropped.length} carta(s) (limite ${maxHand}).`],
      });
    }
  }
  return next;
}

/**
 * Triggers Slot 3 (Mid-Match Wildcard Anomaly) and executes immediate [Pulso] effects if applicable.
 */
function triggerTowerMidMatchAnomaly(
  state: ArenaDuelState,
  reason: string,
  atTurnStart = false
): ArenaDuelState {
  if (!state.towerModifiers?.enabled || state.towerModifiers.slot3Triggered) {
    return state;
  }
  const aliveLives = state.seatOrder
    .filter((sid) => !state.seats[sid].eliminated)
    .map((sid) => ({ seatId: sid, life: state.seats[sid].life }));
  if (aliveLives.length === 0) return state;

  const rolledMods = rollMidMatchAnomaly(
    state.towerModifiers,
    state.turn,
    aliveLives,
    reason
  );
  if (!rolledMods.slot3) return state;
  // Effects that cover a whole turn wait for the next turn of whoever got them.
  const roundPos = (sid: SeatId) =>
    (state.seatOrder.indexOf(sid) - state.seatOrder.indexOf(state.startingSeatId) + state.seatOrder.length) % state.seatOrder.length;
  const ahead = roundPos(rolledMods.slot3.seatId) - roundPos(state.activeSeatId);
  const s3 = {
    ...rolledMods.slot3,
    ...(rolledMods.slot3.kind === 'PULSE'
      ? { expiresAfterTurn: ahead > 0 || (ahead === 0 && atTurnStart) ? state.turn : state.turn + 1 }
      : {}),
  };
  const updatedMods = { ...rolledMods, slot3: s3 };

  const targetSeat = state.seats[s3.seatId];
  let next: ArenaDuelState = emitEvent(
    {
      ...state,
      towerModifiers: updatedMods,
      log: [
        ...state.log,
        `⚡ [ANOMALIA · ${reason}] Caiu em ${targetSeat.name}: ${s3.name} ${formatStars(s3.rank)} [${s3.kind === 'PULSE' ? 'Pulso' : 'Fixo'}] — ${s3.effectText}!`,
      ],
    },
    {
      type: 'PHASE_CHANGE',
      seatId: s3.seatId,
      label: `⚡ Anomalia: ${s3.name} ${formatStars(s3.rank)} (${targetSeat.name})`,
      popupText: `⚡ ${s3.name} ${formatStars(s3.rank)}`,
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
      next = createTreasures(next, s3.seatId, s3.rank);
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
            `🌫️ [Névoa da Hesitação] ${s.name} descartou ${canDiscard} carta(s) (piso de 1 na mão).`,
          ],
        };
      }
    }
  }

  return next;
}

function unbestow(state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent): ArenaDuelState {
  const cardId = frontCardId(extractCardId(perm.cardId));
  return {
    ...setPermanent(state, seatId, perm.instanceId, (p) => ({ ...p, cardId, attachedToPermId: undefined })),
    log: [...state.log, `✨ ${CARDS_BY_ID.get(cardId)?.name} não está presa a nada: voltou a ser criatura.`],
  };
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
  // A bestowed Aura with nothing to enchant is a creature again (CR 702.103f).
  for (const p of state.seats[seatId].battlefield) {
    if (isBestowed(p.cardId) && !(p.attachedToPermId && allLiveIds.has(p.attachedToPermId))) state = unbestow(state, seatId, p);
  }
  const sCur = state.seats[seatId];
  const orphanedAuras = sCur.battlefield.filter(
    (p) => (p.attachedToPermId && !allLiveIds.has(p.attachedToPermId)) || (p.onPlayer && p.chosenSeat && state.seats[p.chosenSeat].eliminated)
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
          graveyard: [...sCur.graveyard, ...orphanedAuras.filter((p) => !p.isToken).map((p) => extractCardId(leavingCardId(p)))],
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
    if (perm.notLegendary) continue;
    const cid = extractCardId(perm.cardId);
    if (!isLegendaryCardId(cid) && !perm.copying?.types?.includes('legendary')) continue;
    const name = perm.copying?.ownName ? printedCardId(perm.copying.printed) : cid;
    const list = byName.get(name) ?? [];
    list.push(perm);
    byName.set(name, list);
  }

  const toGraveyard: ArenaPermanent[] = [];
  for (const list of byName.values()) {
    if (list.length <= 1) continue;
    // Always preserve the actual Commander instance (Rule 704.5j + 903.10a)!
    const sorted = [...list].sort((a, b) => {
      if (Boolean(a.isCommander) !== Boolean(b.isCommander)) {
        return a.isCommander ? -1 : 1;
      }
      return Number(Boolean(a.isToken)) - Number(Boolean(b.isToken));
    });
    for (let i = 1; i < sorted.length; i += 1) {
      toGraveyard.push(sorted[i]);
    }
  }

  if (toGraveyard.length === 0) return state;
  const extraLogs = toGraveyard.map((p) => {
    const name = CARDS_BY_ID.get(extractCardId(p.cardId))?.name ?? p.cardId;
    return `👑 [Regra das Lendas 704.5j] ${seat.name} manteve 1 cópia de ${name} e enviou a duplicata ao cemitério.`;
  });

  // Put into its owner's graveyard: a creature dies, but nothing is destroyed or sacrificed.
  let out: ArenaDuelState = { ...state, log: [...state.log, ...extraLogs] };
  for (const p of toGraveyard) out = killArenaCreature(out, seatId, p.instanceId, 'regra das lendas', false, true, true);
  return out;
}

/** Drops Equipment/Aura links and bonuses whose source or host left the battlefield (704.5m/n). */
function pruneAttachments(state: ArenaDuelState): ArenaDuelState {
  const live = new Set<string>();
  const hostBySource = new Map<string, string>();
  for (const sid of state.seatOrder) {
    for (const p of state.seats[sid].battlefield) {
      live.add(p.instanceId);
      const host = p.equippedToPermId ?? p.attachedToPermId;
      if (host) hostBySource.set(p.instanceId, host);
    }
  }
  let seats = state.seats;
  for (const sid of state.seatOrder) {
    let changed = false;
    const battlefield = state.seats[sid].battlefield.map((p) => {
      let out = p;
      if (p.equippedToPermId && !live.has(p.equippedToPermId)) {
        out = { ...out, equippedToPermId: undefined };
      }
      if (p.attachedGrants) {
        const kept = Object.entries(p.attachedGrants).filter(
          ([src]) => src.startsWith(STATIC_KEY) || hostBySource.get(src) === p.instanceId
        );
        if (kept.length !== Object.keys(p.attachedGrants).length) {
          out = {
            ...out,
            attachedGrants: kept.length > 0 ? Object.fromEntries(kept) : undefined,
          };
        }
      }
      if (out !== p) changed = true;
      return out;
    });
    if (changed) seats = { ...seats, [sid]: { ...seats[sid], battlefield } };
  }
  return seats === state.seats ? state : { ...state, seats };
}

/** The commander a player owns, whoever controls it now. */
export function commanderPermanent(state: ArenaDuelState, owner: SeatId): ArenaPermanent | undefined {
  for (const sid of state.seatOrder) {
    const found = [...state.seats[sid].battlefield, ...(state.seats[sid].phasedOut ?? [])].find((p) => p.isCommander && (p.owner ?? sid) === owner);
    if (found) return found;
  }
  return undefined;
}

/**
 * Takes a commander out of the command zone, when it is the card an effect is about to bring back. It goes
 * there at once when it dies or is exiled, but its owner may leave it where it fell (CR 903.9a) and always
 * would when the same effect returns it.
 */
export function fetchCommander(state: ArenaDuelState, owner: SeatId, cardId: string, zone: 'graveyard' | 'exile'): ArenaDuelState {
  const seat = state.seats[owner];
  if (!seat.commanderInZone || seat.commanderCardId !== cardId || seat[zone].some((id) => extractCardId(id) === cardId)) return state;
  return { ...state, seats: { ...state.seats, [owner]: { ...seat, commanderInZone: false, [zone]: [...seat[zone], cardId] } } };
}

/** Rule 903.3: the card keeps its designation however it got to the battlefield. */
function markCommanders(state: ArenaDuelState): ArenaDuelState {
  let next = state;
  for (const owner of state.seatOrder) {
    const { commanderCardId, commanderInZone } = next.seats[owner];
    if (!commanderCardId || commanderInZone || commanderPermanent(next, owner)) continue;
    for (const sid of next.seatOrder) {
      const perm = next.seats[sid].battlefield.find(
        (p) => !p.isToken && (p.owner ?? sid) === owner && printedCardId(leavingCardId(p)) === commanderCardId
      );
      if (!perm) continue;
      next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, isCommander: true }));
      break;
    }
  }
  return next;
}

/** CR 800.4a: everything a player owns leaves the game with them, and what they had borrowed goes back. */
function leaveGame(state: ArenaDuelState, gone: SeatId[]): ArenaDuelState {
  let next = state;
  for (const sid of gone) {
    for (const p of next.seats[sid].battlefield) {
      if (p.owner && p.owner !== sid && !gone.includes(p.owner)) next = changeControl(next, p.instanceId, p.owner);
    }
  }
  const left = next.seatOrder.flatMap((sid) => next.seats[sid].battlefield.filter((p) => gone.includes(p.owner ?? sid)).map((perm) => ({ sid, perm })));
  const ids = new Set(left.map(({ perm }) => perm.instanceId));
  next = {
    ...next,
    stack: next.stack.filter((s) => !gone.includes(s.controller)),
    combat: {
      ...next.combat,
      attackers: next.combat.attackers.filter((id) => !ids.has(id)),
      blockers: next.combat.blockers.filter((b) => !ids.has(b.attackerId) && !ids.has(b.blockerId)),
    },
    seats: Object.fromEntries(
      Object.entries(next.seats).map(([sid, seat]) => [sid, seat && gone.includes(sid as SeatId) ? { ...seat, battlefield: [], phasedOut: [], hand: [], deck: [], graveyard: [], exile: [] } : { ...seat, battlefield: seat.battlefield.filter((p) => !ids.has(p.instanceId)) }])
    ) as ArenaDuelState['seats'],
  };
  // What their cards were keeping in exile comes back, and Auras on them fall off.
  for (const { sid, perm } of left) next = detachAurasFromTarget(applyLeaveBattlefieldTriggers(next, sid, perm), perm.instanceId);
  return next;
}

/** Rule 903.9a: a commander that reached the graveyard or exile goes back to the command zone. */
function returnCommandersToZone(state: ArenaDuelState): ArenaDuelState {
  let next = state;
  for (const sid of state.seatOrder) {
    const seat = next.seats[sid];
    if (seat.eliminated || !seat.commanderCardId || seat.commanderInZone) continue;
    if (
      commanderPermanent(next, sid) ||
      next.stack.some(
        (s) => s.kind !== 'ABILITY' && !s.isCopy && s.controller === sid && s.cardId === seat.commanderCardId
      )
    ) {
      continue;
    }
    const isCmd = (id: string) => extractCardId(id) === seat.commanderCardId;
    const gyIdx = seat.graveyard.findIndex(isCmd);
    const exIdx = gyIdx >= 0 ? -1 : seat.exile.findIndex(isCmd);
    if (gyIdx < 0 && exIdx < 0) continue;
    next = {
      ...next,
      seats: {
        ...next.seats,
        [sid]: {
          ...seat,
          graveyard: seat.graveyard.filter((_, i) => i !== gyIdx),
          exile: seat.exile.filter((_, i) => i !== exIdx),
          commanderInZone: true,
        },
      },
      log: [
        ...next.log,
        `👑 ${CARDS_BY_ID.get(seat.commanderCardId)?.name ?? 'Comandante'} (${seat.name}) retornou à Zona de Comando.`,
      ],
    };
  }
  return next;
}

/**
 * State-based actions (Rule 704): zero toughness, lethal marked damage, legend rule,
 * orphaned attachments and commander zone changes, repeated until nothing changes.
 */
export function runStateBasedActions(state: ArenaDuelState): ArenaDuelState {
  let next = state;
  for (let pass = 0; pass < 10; pass += 1) {
    next = refreshStatics(returnBorrowed(next, false));
    const before = next;
    const staticDebuff = next.seatOrder.some(
      (sid) =>
        !next.seats[sid].eliminated &&
        next.seats[sid].battlefield.some((p) => {
          const c = getArenaPermanentCardDef(p);
          return Boolean(c && !getDynamicCardRecord(c.id) && parseStaticStatModifiers(c).some((m) => m.toughness < 0));
        })
    );
    for (const sid of next.seatOrder) {
      if (next.seats[sid].eliminated) continue;
      for (const { instanceId } of next.seats[sid].battlefield) {
        const p = next.seats[sid].battlefield.find((x) => x.instanceId === instanceId);
        if (!p) continue;
        const net = (p.counters?.plusOne ?? 0) - (p.counters?.minusOne ?? 0);
        if (p.isToken && ((p.tokenToughness ?? 0) > 0 || p.isArmy) && (p.tokenToughness ?? 0) + net <= 0) {
          next = killArenaCreature(next, sid, instanceId, 'resistência 0', false, true, true);
          continue;
        }
        const marked = p.damageMarked ?? 0;
        // A printed 0/0 dies unless something makes it bigger (CR 704.5f).
        const printed = getArenaPermanentCardDef(p);
        const prints0 =
          printed &&
          !p.isToken &&
          printed.toughness === 0 &&
          // A size the game can't work out is no reason to lose the card.
          !/(?:power and toughness are each|toughness is) equal to/i.test(getCardScripts(printed).rest);
        const grantDebuff = Object.values(p.attachedGrants ?? {}).some((g) => g.toughness < 0);
        if (
          !(
            marked > 0 ||
            staticDebuff ||
            grantDebuff ||
            prints0 ||
            (p.isCreatureForever && p.baseToughness === 0) ||
            p.copying ||
            p.tempToughnessMod < 0 ||
            (p.counters?.minusOne ?? 0) > 0
          ) ||
          // Still choosing how it enters.
          instanceId === awaitingCopy(next) ||
          !isPermanentCurrentlyCreature(next, p)
        ) {
          continue;
        }
        const toughness = computeArenaStats(next, p).toughness;
        if (toughness <= 0) {
          next = killArenaCreature(next, sid, instanceId, 'resistência 0', false, true, true);
        } else if (marked >= toughness && !arenaHasKeyword(p, 'indestructible')) {
          next = killArenaCreature(next, sid, instanceId, 'dano letal', false, true);
        }
      }
      next = enforceLegendRuleSba(next, sid);
    }
    next = returnCommandersToZone(pruneAttachments(next));
    if (next === before) break;
  }
  return next;
}

const EVERGREEN_KEYWORDS = new Set([
  'flying',
  'lifelink',
  'deathtouch',
  'trample',
  'vigilance',
  'haste',
  'first strike',
  'double strike',
  'reach',
  'menace',
  'hexproof',
  'indestructible',
  'defender',
  'flash',
  'prowess',
]);
const PRINTED_KEYWORDS_CACHE = new Map<string, string[]>();

/**
 * Keywords a card really has. For official cards the canonical Oracle text decides the evergreen
 * ones, because the catalog's hand-written list adds or misses some of them.
 */
export function getPrintedKeywords(card: CardDef): string[] {
  const cached = PRINTED_KEYWORDS_CACHE.get(card.id);
  if (cached) return cached;
  const inferred = inferKeywordsFromOracle(getFullOracleText(card).split('\n//\n')[0]);
  // What a level of Station gives is not printed on the card as a whole.
  const official = hasStation(card) || (Boolean(getCanonicalCardData(card.id)) && !isPlaneswalkerCard(card));
  const printed = new Set(inferred.map((k) => k.toLowerCase()));
  const listed = card.keywords.filter((k) => {
    const low = k.toLowerCase().replace(/_/g, ' ');
    return !official || !EVERGREEN_KEYWORDS.has(low) || printed.has(low);
  });
  const out = Array.from(new Set([...listed, ...inferred]));
  PRINTED_KEYWORDS_CACHE.set(card.id, out);
  return out;
}

export function getEffectiveArenaKeywords(perm: ArenaPermanent): string[] {
  const kw = new Set<string>(perm.tokenKeywords ?? []);
  if (!perm.isToken) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (card) for (const k of getPrintedKeywords(card)) kw.add(k);
  }
  for (const k of perm.permanentKeywords ?? []) kw.add(k);
  for (const k of perm.tempKeywords ?? []) kw.add(k);
  for (const k of perm.towerKeywords ?? []) kw.add(k);
  for (const g of Object.values(perm.attachedGrants ?? {})) {
    for (const k of g.keywords) kw.add(k);
  }
  const gear = perm.attachedGearId ? GEARS_BY_ID.get(perm.attachedGearId) : undefined;
  if (gear?.rulesId === 'GEAR_CREATURE_PLUS_2_0_FIRST_STRIKE') {
    kw.add('First Strike');
  }
  for (const k of perm.silenced?.flatMap((x) => x.keywords) ?? []) kw.delete(k);
  // "Has indestructible and loses all other abilities": what the same Aura gives stays.
  for (const { while: by } of perm.silenced ?? []) {
    for (const [key, g] of Object.entries(perm.attachedGrants ?? {})) if (by !== 'TURN' && key.includes(by)) for (const k of g.keywords) kw.add(k);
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
    'double strike': ['double strike', 'double_strike', 'golpe duplo'],
    defender: ['defender', 'defensor'],
    menace: ['menace', 'ameaça', 'ameaçar'],
  };
  const targets = aliases[k] ?? [k];
  const suppressed = [
    ...(perm.suppressedKeywords ?? []),
    ...(perm.tempSuppressedKeywords ?? []),
    ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.losesKeywords),
  ].map((x) => x.toLowerCase());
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

/** Power/toughness after every modifier; `toughness` is what is left after marked damage. */
export function arenaGetEffectiveStats(
  state: ArenaDuelState,
  perm: ArenaPermanent
): { power: number; toughness: number } {
  const raw = computeArenaStats(state, perm);
  return {
    power: Math.max(0, raw.power),
    toughness: Math.max(0, raw.toughness - (perm.damageMarked ?? 0)),
  };
}

interface StatSource { src: ArenaPermanent; mods: ReturnType<typeof parseStaticStatModifiers> }
const STAT_SOURCES = new WeakMap<ArenaPermanent[], { size: number; list: StatSource[] }>();
/** Who on this side hands out bonuses. Asked for every creature, so a table full of tokens would search it all again each time. */
function statSourcesOf(battlefield: ArenaPermanent[]): StatSource[] {
  const known = STAT_SOURCES.get(battlefield);
  if (known?.size === battlefield.length) return known.list;
  const list = battlefield.flatMap((src) => {
    const card = src.silenced ? undefined : getArenaPermanentCardDef(src);
    // Cards read line by line have their bonuses in `attachedGrants` (see statics.ts).
    const mods = card && !getDynamicCardRecord(card.id) ? parseStaticStatModifiers(card) : [];
    return mods.length > 0 ? [{ src, mods }] : [];
  });
  STAT_SOURCES.set(battlefield, { size: battlefield.length, list });
  return list;
}

/** Unclamped power/toughness, ignoring marked damage (used by state-based actions). */
function computeArenaStats(
  state: ArenaDuelState,
  perm: ArenaPermanent
): { power: number; toughness: number } {
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  const isCrewedVehicle = Boolean(card && getPermanentSubtype(card) === 'VEHICLE' && perm.isCrewedThisTurn);
  let power = perm.basePower ?? perm.tokenPower ?? card?.power ?? (isCrewedVehicle ? 4 : 0);
  let toughness = perm.baseToughness ?? perm.tokenToughness ?? card?.toughness ?? (isCrewedVehicle ? 4 : 0);
  if (isCrewedVehicle && power === 0 && toughness === 0) {
    power = 4;
    toughness = 4;
  }

  // Dynamic "*" power from Oracle text (e.g. Adeline, Resplendent Cathar:
  // "power is equal to the number of creatures you control").
  if (card && !perm.isToken && !getDynamicCardRecord(card.id)) {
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
      if (state.seats[sid].teamId === state.seats[perm.controller].teamId) continue;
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

    if (isBuffedByLyra(state, perm.controller, perm)) {
      power += 1;
      toughness += 1;
    }
    if (card && !getDynamicCardRecord(card.id) && state.combat.attackers.includes(perm.instanceId)) {
      const m = getFullOracleText(card).match(
        /as long as this creature is attacking, it gets \+(\d+)\/\+(\d+)/i
      );
      if (m) {
        power += Number.parseInt(m[1], 10);
        toughness += Number.parseInt(m[2], 10);
      }
    }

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
      if (!srcSeat || srcSeat.eliminated) continue;
      for (const { src, mods } of statSourcesOf(srcSeat.battlefield)) {
        for (const mod of mods) {
          if (src.instanceId === perm.instanceId && mod.excludeSelf) continue;
          if (mod.requireArtifact && !targetIsArtifact) continue;
          if (mod.requireNonArtifact && targetIsArtifact) continue;
          if (mod.requireToken && !perm.isToken) continue;
          if (
            (mod.scope === 'FRIENDLY_CREATURES' &&
              src.controller === perm.controller) ||
            (mod.scope === 'OPPONENT_CREATURES' &&
              srcSeat.teamId !== owner.teamId) ||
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

  for (const g of Object.values(perm.attachedGrants ?? {})) {
    power += g.power;
    toughness += g.toughness;
  }

  return {
    power: power + counterNet + perm.tempPowerMod,
    toughness: toughness + counterNet + perm.tempToughnessMod,
  };
}

const ZERO_MANA: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

/** One concrete way of paying a mana cost (hybrid, {2/W} and Phyrexian symbols branch). */
export interface ManaCostOption {
  colored: Record<ManaColor, number>;
  generic: number;
  /** Life paid for Phyrexian mana symbols. */
  life: number;
  /** Cards exiled from the graveyard with Delve. */
  delve: number;
}

interface SpellCostModifier {
  who: 'ALL' | 'YOU' | 'OPPONENTS';
  delta: number;
  filters: string[];
  /** For wording the plain list doesn't cover: "Goblin", "creature ... with power 4 or greater", "of the chosen type". */
  only?: CardFilter;
  /** "The first ... spell you cast each turn" / "during each of your turns". */
  first?: 'ANY_TURN' | 'YOUR_TURN';
  /** "The second spell you cast each turn". */
  nth?: number;
  /** Eminence: from the command zone too. */
  fromCommand?: boolean;
  /** "Other Dragon spells": not another copy of itself. */
  other?: boolean;
  /** Only with max speed; and a discount of as much as the speed. */
  fast?: boolean;
  timesSpeed?: boolean;
  /** As many times as the source has +1/+1 counters. */
  perCounter?: boolean;
  /** "Spells you cast from anywhere other than your hand". */
  elsewhere?: boolean;
  /** Only from this level of the Class on. */
  level?: number;
}

/** Cards that wait among those of the hand without being there: exile, graveyard, top of the library. */
const NOT_IN_HAND = /#(?:impulse|flashback|mil|hid|adv|prep|top|yard)_/;
const castFromHand = (state: ArenaDuelState, seatId: SeatId, card: CardDef): boolean =>
  state.seats[seatId].hand.some((id) => !NOT_IN_HAND.test(id) && printedCardId(extractCardId(id)) === printedCardId(card.id));

const COST_MOD_CACHE = new Map<string, SpellCostModifier[]>();
const COST_FILTER_COLORS: Record<string, ManaColor> = {
  white: 'W',
  blue: 'U',
  black: 'B',
  red: 'R',
  green: 'G',
};
const COST_FILTER_TYPES = new Set([
  'creature',
  'noncreature',
  'artifact',
  'enchantment',
  'instant',
  'sorcery',
  'planeswalker',
]);

/** Static "<filter> spells [you/your opponents cast] cost {N} more/less to cast" lines. */
export function parseSpellCostModifiers(card: CardDef): SpellCostModifier[] {
  const cached = COST_MOD_CACHE.get(card.id);
  if (cached) return cached;
  const out: SpellCostModifier[] = [];
  let level = 1;
  for (const line of stripReminder(getCardRulesText(card) ?? '').split('\n')) {
    level = Number(line.match(/^(?:\{[^}]+\})+: Level (\d)/)?.[1] ?? level);
    const away = line.match(/^spells you cast from anywhere other than your hand cost \{(\d+)\} less to cast\.?$/i);
    if (away) out.push({ who: 'YOU', delta: -Number(away[1]), filters: [], elsewhere: true, ...(level > 1 ? { level } : {}) });
  }
  for (const printed of getFullOracleText(card).split('\n')) {
    const eminence = /^Eminence — As long as .+? is in the command zone or on the battlefield, /i;
    const fast = /^max speed — /i.test(printed);
    const line = printed.replace(/^max speed — /i, '').replace(eminence, '').replace(/^each (.*?)spell you cast that's (\w+) or (\w+) costs (?=\{)/i, '$2 or $3 $1spells you cast cost ').replace(/^(\w+ )?(\w+) spells and (\w+) spells (?=you cast |cost )/i, '$1$2 and $3 spells ');
    const extra = { ...(line !== printed && !fast ? { fromCommand: true } : {}), ...(fast ? { fast } : {}), ...(/^other /i.test(line) ? { other: true } : {}) };
    const first = line
      .replace(/ you cast( with .+?) (?=each turn costs )/i, '$1 you cast ')
      .match(/^the first (.*?)spell( with .+?)? you cast (?:during )?each (of your turns|turn) costs \{(\d+)\} less to cast( for each \+1\/\+1 counter on .+?)?\.?$/i);
    const firstOnly = first && parseCardFilter(`${first[1].trim()}${first[2] ?? ''}`.trim());
    if (first && firstOnly) out.push({ who: 'YOU', delta: -Number(first[4]), filters: [], only: firstOnly, first: /your/i.test(first[3]) ? 'YOUR_TURN' : 'ANY_TURN', ...(first[5] ? { perCounter: true } : {}) });
    if (first) continue;
    const later = line.replace(/^[A-Z][\w ]+ — /, '').match(/^the (second|third) spell you cast each turn costs \{(\d+)\} less to cast\.?$/i);
    if (later) {
      out.push({ who: 'YOU', delta: -Number(later[2]), filters: [], nth: /second/i.test(later[1]) ? 2 : 3 });
      continue;
    }
    const m = line.replace(/^other /i, '').match(
      /^([a-z,'\s]*?)spells( you cast| your opponents cast| cast by your opponents)?( of the chosen type| with (?:power|mana value) \d+ or (?:less|greater))? cost \{(\d+|X)\} (more|less) to cast(, where x is your speed)?\.?$/i
    );
    if (!m || /x/i.test(m[4]) !== Boolean(m[6])) continue;
    const filters = m[1]
      .toLowerCase()
      .split(/,|\band\b|\bor\b/)
      .map((w) => w.trim())
      .filter(Boolean);
    const plain = !m[3] && filters.every((f) => COST_FILTER_TYPES.has(f) || f in COST_FILTER_COLORS);
    const only = plain ? null : parseCardFilter(`${m[1].trim()}${m[3] ?? ''}`);
    // Words nobody understood: leave the line alone instead of taxing everything.
    if (!plain && (!only || /^(?:the|each|instant and|first)\b/i.test(m[1]))) continue;
    const n = m[6] ? 1 : Number.parseInt(m[4], 10) || 0;
    out.push({
      ...(m[6] ? { timesSpeed: true } : {}),
      who: !m[2] ? 'ALL' : /opponents/i.test(m[2]) ? 'OPPONENTS' : 'YOU',
      delta: m[5].toLowerCase() === 'more' ? n : -n,
      filters: plain ? filters : [],
      ...(only ? { only } : {}),
      ...extra,
    });
  }
  COST_MOD_CACHE.set(card.id, out);
  return out;
}

/** "This spell costs {1} less to cast for each creature you control", "... {2} less to cast if you control a Wizard". */
interface OwnDiscount {
  each: number;
  amount?: ScriptAmount;
  condition?: ScriptCondition;
}
const OWN_DISCOUNT_CACHE = new Map<string, OwnDiscount[]>();

/** Null when the line isn't about its own cost or isn't understood. */
export function readOwnDiscount(card: CardDef, printed: string): OwnDiscount | null {
  const line = nameSourceAsTilde(card, stripReminder(printed))
    .replace(/\.$/, '')
    .replace(/^[A-Z]\w+ — (?=This spell costs)/, '')
    .replace(/^undaunted$/i, 'this spell costs {1} less to cast for each opponent')
    .replace(/^affinity for (?!artifacts)(.+)$/i, (_, what: string) => `this spell costs {1} less to cast for each ${/^(?:Plains|[A-Z].*)$/.test(what) ? what : what.replace(/s$/, '')} you control`);
  const m = line.match(/^(?:this spell|~) costs \{(\d+|X)\} less to cast(?: (for each|if|as long as) (.+)|, where X is (.+))$/i);
  // The artifact count has a rule of its own (affinity).
  if (!m || /^for each artifact you control$/i.test(`${m[2]} ${m[3]}`)) return null;
  const x = /x/i.test(m[1]);
  if (m[4]) {
    const amount = x ? readAmount(m[4]) : null;
    return amount === null ? null : { each: 1, amount };
  }
  if (x) return null;
  if (/for each/i.test(m[2])) {
    const amount = readAmount(`the number of ${m[3]}`);
    return amount === null ? null : { each: Number(m[1]), amount };
  }
  const condition = readCondition(m[3]);
  return condition && { each: Number(m[1]), condition };
}

function ownDiscount(state: ArenaDuelState, seatId: SeatId, card: CardDef): number {
  let found = OWN_DISCOUNT_CACHE.get(card.id);
  if (!found) {
    found = /costs? \{(?:\d+|X)\} less to cast|\bundaunted\b|\baffinity for\b/i.test(getFullOracleText(card))
      ? getFullOracleText(card).split('\n').flatMap((l) => readOwnDiscount(card, l) ?? [])
      : [];
    OWN_DISCOUNT_CACHE.set(card.id, found);
  }
  if (found.length === 0) return 0;
  const run = looseRun(seatId, card.id);
  return found.reduce((sum, d) => {
    if (d.condition && !holds(state, run, d.condition)) return sum;
    return sum + d.each * (d.amount === undefined ? 1 : Math.max(0, amountOf(state, run, d.amount)));
  }, 0);
}

export function spellMatchesCostFilter(card: CardDef, filter: string): boolean {
  if (filter in COST_FILTER_COLORS) return card.colors.includes(COST_FILTER_COLORS[filter]);
  const isPw = isPlaneswalkerCard(card);
  const isCreature = card.type === 'CREATURE' && !isPw;
  switch (filter) {
    case 'creature':
      return isCreature;
    case 'noncreature':
      return !isCreature;
    case 'planeswalker':
      return isPw;
    case 'artifact':
      return (
        card.type === 'ARTIFACT' || card.keywords.some((k) => k.toLowerCase() === 'artifact')
      );
    case 'colorless':
      return card.colors.every((c) => c === 'C');
    case 'legendary':
      return isLegendaryCardId(card.id);
    default:
      return card.type.toLowerCase() === filter;
  }
}

/** Costs that are neither a spell nor an activated ability (suspend, unlocking a Room, escape). */
export const NO_ABILITY_TAX = 'special_';

/**
 * Every legal way of paying for `card`, cheapest in life first. This is the single source
 * of truth for costs: both the payment and the Smart Auto-Tap planner read it.
 * Cards tagged 'COST' are ability costs, which spell taxes/discounts never touch.
 */
export function getManaCostOptions(
  card: CardDef,
  state: ArenaDuelState,
  extraGeneric = 0,
  casterSeatId?: SeatId
): ManaCostOption[] {
  const isSpell = card.regionTag !== 'COST';
  if (isSpell && casterSeatId && arenaTowerCastBlock(state, casterSeatId, card)) return [];
  const silenced = isSpell && casterSeatId ? state.turnFlags.silenced?.[casterSeatId] : undefined;
  if (silenced === 'ALL' || (silenced && card.type !== 'CREATURE')) return [];
  if (!isSpell && casterSeatId && !card.id.startsWith(NO_ABILITY_TAX)) extraGeneric += arenaAbilityTax(state, casterSeatId);
  let options: ManaCostOption[] = [
    { colored: { ...ZERO_MANA }, generic: extraGeneric, life: 0, delve: 0 },
  ];
  const branch = (alts: Array<(o: ManaCostOption) => ManaCostOption>) => {
    options = options.flatMap((o) => alts.map((alt) => alt(o))).slice(0, 128);
  };
  const addColor = (c: ManaColor) => (o: ManaCostOption) => ({
    ...o,
    colored: { ...o.colored, [c]: o.colored[c] + 1 },
  });
  const addGeneric = (n: number) => (o: ManaCostOption) => ({ ...o, generic: o.generic + n });

  // Split/Adventure cards list both halves ("{1}{U}{U} // {1}{U}"): only the front is being cast.
  const front = card.manaCost.split('//')[0];
  for (const raw of front.match(/\{([^}]+)\}/g) ?? []) {
    const parts = raw.slice(1, -1).toUpperCase().split('/');
    const alts: Array<(o: ManaCostOption) => ManaCostOption> = [];
    for (const part of parts) {
      if (/^\d+$/.test(part)) alts.push(addGeneric(Number.parseInt(part, 10)));
      else if (part === 'S') alts.push(addGeneric(1));
      else if (part === 'P') alts.push((o) => ({ ...o, life: o.life + 2 }));
      else if (ALL_MANA.includes(part as ManaColor)) alts.push(addColor(part as ManaColor));
    }
    if (alts.length > 0) branch(alts);
  }

  let delta = 0;
  let canDelve = false;
  const caster = casterSeatId && state.seats[casterSeatId];
  const cheaper = caster && !isSpell ? abilityDiscount(card.id) : undefined;
  if (cheaper) {
    const run = looseRun(casterSeatId!, card.id);
    if (!cheaper.condition || holds(state, run, cheaper.condition)) delta -= cheaper.each * (cheaper.amount === undefined ? 1 : Math.max(0, amountOf(state, run, cheaper.amount)));
  }
  if (caster && isSpell && caster.battlefield.some((p) => p.isCommander) && /if you control a commander, you may cast this spell without paying its mana cost/i.test(getFullOracleText(card))) {
    return [{ colored: { ...ZERO_MANA }, generic: extraGeneric, life: 0, delve: 0 }];
  }
  if (isSpell) {
    if (
      state.activeLocation?.globalRuleId === 'RULE_SKY_AEGIS' &&
      card.type === 'INSTANT' &&
      !state.turnFlags.firstInstantCast
    ) {
      delta -= 1;
    }
    if (state.rulesMode === 'OFFICIAL_MTG') {
      const casterTeam = casterSeatId ? state.seats[casterSeatId]?.teamId : undefined;
      for (const sid of state.seatOrder) {
        const s = state.seats[sid];
        if (!s || s.eliminated) continue;
        const waits = s.commanderInZone && s.commanderCardId ? CARDS_BY_ID.get(s.commanderCardId) : undefined;
        const sources: Array<{ p?: ArenaPermanent; src?: CardDef }> = [...s.battlefield.map((p) => ({ p, src: getArenaPermanentCardDef(p) })), ...(waits ? [{ src: waits }] : [])];
        for (const { p, src } of sources) {
          if (!src) continue;
          for (const mod of parseSpellCostModifiers(src)) {
            if ((!p && !mod.fromCommand) || (mod.other && src.id === card.id)) continue;
            if (mod.who === 'YOU' && sid !== casterSeatId) continue;
            if (mod.fast && speedOf(state, sid) < 4) continue;
            if (mod.perCounter && p?.silenced) continue;
            if (mod.level && (p?.counters.charge ?? 0) < mod.level) continue;
            if (mod.elsewhere && castFromHand(state, sid, card)) continue;
            const step = mod.timesSpeed ? mod.delta * speedOf(state, sid) : mod.perCounter ? mod.delta * (p?.counters.plusOne ?? 0) : mod.delta;
            if (mod.nth && (!casterSeatId || (state.turnFlags.spellsCastBySeat?.[casterSeatId] ?? 0) + 1 !== mod.nth)) continue;
            if (mod.first === 'YOUR_TURN' && state.activeSeatId !== casterSeatId) continue;
            if (mod.first && casterSeatId && state.turnFlags.castBySeat?.[casterSeatId]?.some((id) => matchesCardFilter(id, mod.only!))) continue;
            if (mod.who === 'OPPONENTS' && (!casterTeam || s.teamId === casterTeam)) continue;
            if (mod.only) {
              const only = p ? ofChosenType(mod.only, p) : mod.only;
              if (!only.chosen && matchesCardFilter(card.id, only)) delta += step;
            } else if (mod.filters.length === 0 || mod.filters.some((f) => spellMatchesCostFilter(card, f))) {
              delta += step;
            }
          }
        }
      }
    }
    if (casterSeatId && state.seats[casterSeatId]) {
      delta += towerSpellCost(state, casterSeatId, card);
      delta += namedTax(state, card.id);
      const oracle = getFullOracleText(card);
      if (
        /affinity for artifacts|costs? \{1\} less to cast for each artifact you control/i.test(oracle) ||
        (card.keywords.some((k) => k.toLowerCase() === 'affinity') && !/affinity for (?!artifacts)/i.test(oracle))
      ) {
        delta -= arenaCountArtifacts(state, casterSeatId);
      }
      delta -= ownDiscount(state, casterSeatId, card);
      // Tezzeret, Master of the Bridge grants affinity to creature and planeswalker spells.
      if (card.type === 'CREATURE' && state.rulesMode === 'OFFICIAL_MTG') {
        const bridges = state.seats[casterSeatId].battlefield.filter(
          (p) => extractCardId(p.cardId) === 'tezzeret-master-of-the-bridge'
        ).length;
        delta -= bridges * arenaCountArtifacts(state, casterSeatId);
      }
      canDelve = /(?:^|\n)delve\b/i.test(oracle);
    }
  }

  const graveyardSize =
    canDelve && casterSeatId ? state.seats[casterSeatId].graveyard.length : 0;
  return options
    .map((o) => {
      const generic = Math.max(0, o.generic + delta);
      const delve = Math.min(generic, graveyardSize);
      return { ...o, generic: generic - delve, delve };
    })
    .sort((x, y) => x.life - y.life);
}

/** Pays one concrete cost option from a pool; null when the pool does not cover it. */
export function payManaCostOption(
  pool: Record<ManaColor, number>,
  option: ManaCostOption
): Record<ManaColor, number> | null {
  const next: Record<ManaColor, number> & { stiff?: Record<ManaColor, number> } = { ...pool };
  // Mana that can't be generic pays the colored symbols first.
  if (next.stiff) next.stiff = Object.fromEntries(ALL_MANA.map((c) => [c, stiffMana(pool, c, option.colored[c])])) as Record<ManaColor, number>;
  for (const c of ALL_MANA) {
    if (next[c] < option.colored[c]) return null;
    next[c] -= option.colored[c];
  }
  let generic = option.generic;
  for (const c of ['C', 'W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
    if (generic <= 0) break;
    const take = Math.min(next[c] - stiffMana(next, c), generic);
    next[c] -= take;
    generic -= take;
  }
  return generic > 0 ? null : next;
}

export interface ManaPayment {
  pool: Record<ManaColor, number>;
  life: number;
  delve: number;
}

/** Picks the first cost option the seat can actually pay (mana first, then life). */
export function arenaResolveManaPayment(
  pool: Record<ManaColor, number>,
  card: CardDef,
  state: ArenaDuelState,
  extraGeneric = 0,
  casterSeatId?: SeatId
): ManaPayment | null {
  const usable = usableMana(state, pool, card, casterSeatId);
  for (const option of getManaCostOptions(card, state, extraGeneric, casterSeatId)) {
    if (option.life > 0 && casterSeatId && state.seats[casterSeatId].life <= option.life) continue;
    const paid = payManaCostOption(usable.pool, option);
    if (paid) return { pool: usable.settle(paid), life: option.life, delve: option.delve };
  }
  return null;
}

export function arenaCanPayMana(
  pool: Record<ManaColor, number>,
  card: CardDef,
  state: ArenaDuelState,
  extraGeneric = 0,
  casterSeatId?: SeatId
): Record<ManaColor, number> | null {
  return arenaResolveManaPayment(pool, card, state, extraGeneric, casterSeatId)?.pool ?? null;
}

/** Springleaf Drum: the untapped creature that pays its cost (never another mana source first). */
function pickDrumCreature(
  state: ArenaDuelState,
  drum: ArenaPermanent
): ArenaPermanent | undefined {
  const score = (p: ArenaPermanent) => {
    const rulesId = CARDS_BY_ID.get(extractCardId(p.cardId))?.rulesId ?? '';
    return (
      (rulesId.startsWith('TAP_ADD') ? 100 : 0) +
      (p.summoningSickness ? 0 : 10) +
      arenaGetEffectiveStats(state, p).power
    );
  };
  return state.seats[drum.controller].battlefield
    .filter((p) => !p.tapped && isPermanentCurrentlyCreature(state, p))
    .sort((x, y) => score(x) - score(y))[0];
}

/** Summoning sickness keeps this creature from its {T} abilities (CR 302.6). */
export const waitsToTap = (state: ArenaDuelState, perm: ArenaPermanent): boolean =>
  perm.summoningSickness && isPermanentCurrentlyCreature(state, perm) && !arenaHasKeyword(perm, 'haste') && !asIfHaste(state, perm, 'ABILITIES');

export function arenaCanTapMana(state: ArenaDuelState, perm: ArenaPermanent): boolean {
  if (perm.tapped || perm.silenced) return false;
  if (perm.isToken && perm.cardId === 'token-land-any') return true;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId)) ?? getArenaPermanentCardDef(perm);
  if (!card) return false;
  if (card.type === 'LAND') return true;
  // Rule 302.6: a creature's {T} abilities (mana included) wait for summoning sickness.
  if (waitsToTap(state, perm)) return false;
  if (tableAbilityBlock(state, perm, true)) return false;
  if (tableMana(state, perm, []).length > 0) return true;
  if (card.id === 'aether-vial-scanner') return false;
  if (card.id === 'springleaf-drum') return Boolean(pickDrumCreature(state, perm));
  if (makesManaWithoutTapping(card)) return false;
  if (givesItself(card)) return true;
  if (card.rulesId === 'TAP_ADD_CC') return true;
  if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return true;
  if (card.rulesId === 'TAP_ADD_G') return true;
  if (card.rulesId === 'METALCRAFT_TAP_ADD_ANY_COLOR') {
    return arenaCountArtifacts(state, perm.controller) >= 3;
  }
  if (card.rulesId === 'TAP_ADD_ANY_COLOR') {
    const filter = getManaFilter(card);
    if (filter && !tapsForColorless(card)) {
      const pool = state.seats[perm.controller].manaPool;
      if (!filter.pays.some((c) => pool[c] > 0) && !findFilterFeeder(state, perm, filter)) return false;
    }
    return getProducibleManaColors(card, perm).length > 0;
  }
  return false;
}

/** The state is always needed: what counts as a creature changes with the turn, the crew and the effects on the table. */
export function arenaCanAttack(perm: ArenaPermanent, state: ArenaDuelState): boolean {
  if (!isPermanentCurrentlyCreature(state, perm)) return false;
  if (perm.tapped) return false;
  if (perm.summoningSickness && !arenaHasKeyword(perm, 'haste') && !asIfHaste(state, perm, 'ATTACK')) return false;
  if (arenaHasKeyword(perm, 'defender') || permHasRestriction(perm, 'ATTACK')) return false;
  const enemies = getEnemySeatIds(state, perm.controller);
  if (enemies.length > 0 && enemies.every((sid) => lacksToAttack(state, perm, sid))) return false;
  if (!perm.isToken) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    // Lovestruck Beast: "can't attack unless you control a 1/1 creature".
    if (card && /can't attack unless you control a 1\/1 creature/i.test(getFullOracleText(card))) {
      return state.seats[perm.controller].battlefield.some((p) => {
        if (p.instanceId === perm.instanceId || !isPermanentCurrentlyCreature(state, p)) return false;
        const st = arenaGetEffectiveStats(state, p);
        return st.power === 1 && st.toughness === 1;
      });
    }
  }
  return true;
}

/** Left for the turn on a creature that chose to deal its damage "as though it weren't blocked". */
export const AS_UNBLOCKED = 'As Though Unblocked';

/** The player still has to say where a blocked creature deals its damage. */
export const arenaAsksBeforeDamage = (state: ArenaDuelState, seatId: SeatId): boolean =>
  holdsCombatPlay(state, seatId) ||
  state.stack.some((item) => item.controller === seatId && Boolean(scriptOfItem(item)?.ops.some((op) => op.op === 'AS_UNBLOCKED')));

/** A restriction that travels as a keyword: for the turn, or from something on the table. */
const hasMark = (perm: ArenaPermanent, mark: string): boolean =>
  Boolean(perm.tempKeywords?.includes(mark)) || Object.values(perm.attachedGrants ?? {}).some((g) => g.keywords.includes(mark));

/** "Can't attack" / "can't block" from the card itself or from an attached Aura (Pacifism). */
function permHasRestriction(perm: ArenaPermanent, what: 'ATTACK' | 'BLOCK'): boolean {
  const temp = what === 'ATTACK' ? "can't attack" : "can't block";
  if ((perm.tempKeywords ?? []).some((k) => k.toLowerCase() === temp)) return true;
  if (
    Object.values(perm.attachedGrants ?? {}).some((g) =>
      what === 'ATTACK' ? g.cantAttack : g.cantBlock
    )
  ) {
    return true;
  }
  if (what === 'ATTACK' || perm.isToken) return false;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  return Boolean(
    card && /(?:^|\n)(?:this creature|[^\n.]{1,40}) can't block\.(?:\n|$)/i.test(getFullOracleText(card))
  );
}

/** "Can't be blocked by creatures with ...": the marks a creature carries, from its text or from someone else's. */
const PHRASES = new Map<string, PermFilter | null>();
const phraseFilter = (phrase: string): PermFilter | null => {
  const known = PHRASES.get(phrase);
  if (known !== undefined) return known;
  const found = parsePermFilter(phrase);
  PHRASES.set(phrase, found);
  return found;
};

/** "Can't attack unless defending player controls an Island": what `defender` lacks; null when nothing. */
const lacksToAttack = (state: ArenaDuelState, perm: ArenaPermanent, defender: SeatId): string | null => {
  if (perm.vows?.includes(defender)) return 'juramento';
  for (const mark of allMarks(perm)) {
    const phrase = mark.match(/^Needs Defender With: (.+)$/)?.[1];
    const filter = phrase && phraseFilter(phrase);
    if (filter && !state.seats[defender].battlefield.some((p) => matchesPermFilter(state, defender, p, filter, perm.instanceId))) return phrase;
  }
  return null;
};

const allMarks = (perm: ArenaPermanent): string[] => [...(perm.tempKeywords ?? []), ...(perm.permanentKeywords ?? []), ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.keywords)];

/** How many creatures it takes to block this one: two with menace, three when it says so. */
const blockersNeeded = (perm: ArenaPermanent): number => Math.max(arenaHasKeyword(perm, 'menace') ? 2 : 1, ...allMarks(perm).map((k) => Number(k.match(/^Needs (\d) Blockers$/)?.[1] ?? 0)));

const blockMarks = (perm: ArenaPermanent): string[] =>
  [...(perm.tempKeywords ?? []), ...(perm.permanentKeywords ?? []), ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.keywords)].filter((k) => k.startsWith("Can't Be Blocked "));

export function arenaCanBlock(
  blocker: ArenaPermanent,
  attacker: ArenaPermanent,
  state: ArenaDuelState
): boolean {
  if (blocker.tapped || !isPermanentCurrentlyCreature(state, blocker)) return false;
  if (
    arenaHasKeyword(attacker, 'flying') &&
    !arenaHasKeyword(blocker, 'flying') &&
    !arenaHasKeyword(blocker, 'reach')
  ) {
    return false;
  }
  if (permHasRestriction(blocker, 'BLOCK')) return false;
  if (hasMark(attacker, "Can't Be Blocked")) return false;
  if (hasMark(blocker, `Can't Block ${attacker.instanceId}`)) return false;
  for (const mark of blockMarks(attacker)) {
    const [, not, phrase] = mark.match(/^Can't Be Blocked (By|But By): (.+)$/) ?? [];
    const filter = phrase && phraseFilter(phrase);
    if (filter && matchesPermFilter(state, attacker.controller, blocker, filter, attacker.instanceId) === (not === 'By')) return false;
    const except = mark.match(/^Can't Be Blocked Except By (.+)$/)?.[1];
    if (except && !arenaHasKeyword(blocker, except) && !(except === 'Flying' && arenaHasKeyword(blocker, 'reach'))) return false;
    const power = state ? arenaGetEffectiveStats(state, blocker).power : (blocker.tokenPower ?? CARDS_BY_ID.get(extractCardId(blocker.cardId))?.power ?? 0);
    const wide = mark.match(/^Can't Be Blocked By Power (\d+) Or (Less|Greater)$/);
    if (wide && (wide[2] === 'Less' ? power <= Number(wide[1]) : power >= Number(wide[1]))) return false;
    if (state && mark === "Can't Be Blocked By Lesser Power" && power < arenaGetEffectiveStats(state, attacker).power) return false;
  }
  if (state && arenaGetEffectiveStats(state, blocker).power < weakBlockers(state, attacker)) return false;
  // Rule 702.16f: a creature with protection can't be blocked by what it is protected from.
  if (permProtectedFromPerm(attacker, blocker)) return false;
  const evasion = attacker.isToken
    ? ''
    : getFullOracleText(CARDS_BY_ID.get(extractCardId(attacker.cardId)) ?? EMPTY_CARD).toLowerCase();
  if (/(?:^|\n)(?:this creature|[^\n.]{1,40}) can't be blocked\.?(?:\n|$)/.test(evasion)) return false;
  // Fear (702.36) and intimidate (702.13): only artifact creatures, or black ones / ones sharing a color.
  const fear = arenaHasKeyword(attacker, 'fear') || /(?:^|\n)fear\b/.test(evasion);
  if (fear || arenaHasKeyword(attacker, 'intimidate')) {
    const bDef = getArenaPermanentCardDef(blocker);
    const isArtifact =
      bDef?.type === 'ARTIFACT' || bDef?.keywords.some((k) => k.toLowerCase() === 'artifact');
    const colors = getArenaPermanentCardDef(attacker)?.colors.filter((c) => c !== 'C') ?? [];
    if (!isArtifact && fear && !bDef?.colors.includes('B')) return false;
    if (!isArtifact && !fear && !colors.some((c) => bDef?.colors.includes(c))) return false;
  }
  // Shadow (702.28) works both ways; horsemanship (702.31) only stops blockers without it.
  if (arenaHasKeyword(attacker, 'shadow') !== arenaHasKeyword(blocker, 'shadow')) return false;
  if (arenaHasKeyword(attacker, 'horsemanship') && !arenaHasKeyword(blocker, 'horsemanship')) return false;
  if (state && (arenaHasKeyword(attacker, 'skulk') || isRingBearer(state, attacker)) && arenaGetEffectiveStats(state, blocker).power > arenaGetEffectiveStats(state, attacker).power) return false;
  // Landwalk (702.14).
  if (state) {
    const walks = ['plains', 'island', 'swamp', 'mountain', 'forest'].some(
      (land) =>
        arenaHasKeyword(attacker, `${land}walk`) &&
        state.seats[blocker.controller].battlefield.some((p) => !p.isToken && matchesCardFilter(p.cardId, { types: [], subtypes: [land] }))
    );
    if (walks) return false;
  }
  if (
    [getFullOracleText(CARDS_BY_ID.get(extractCardId(blocker.cardId)) ?? EMPTY_CARD), ...grantedTexts(blocker)].some((text) => /can block only creatures with flying/i.test(text)) &&
    !arenaHasKeyword(attacker, 'flying')
  ) {
    return false;
  }
  // Questing Beast / Steel Leaf Champion: can't be blocked by creatures with power 2 or less.
  if (/can't be blocked by creatures with power 2 or less/.test(evasion)) {
    const blockerPower = state
      ? arenaGetEffectiveStats(state, blocker).power
      : (blocker.tokenPower ?? CARDS_BY_ID.get(extractCardId(blocker.cardId))?.power ?? 0);
    if (blockerPower <= 2) return false;
  }
  return true;
}

export function checkArenaWinner(
  state: ArenaDuelState,
  /** Seats that lose for a reason other than life/poison/commander damage (e.g. empty library). */
  forcedLosses: Partial<Record<SeatId, string>> = {}
): ArenaDuelState {
  if (state.winnerTeam) return state;
  state = runStateBasedActions(state);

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
    if (seat.eliminated || hasOwnPermanent(state, sid, CANT_LOSE)) continue;
    const lethalCommander = Object.values(seat.commanderDamageTaken ?? {}).some(
      (dmg) => (dmg ?? 0) >= 21
    );
    const lethalPoison = seat.poisonCounters >= 10;
    const preventsZeroLifeLoss = seat.battlefield.some((p) => {
      const c = getArenaPermanentCardDef(p);
      return Boolean(c && cardPreventsZeroLifeLoss(c));
    });
    const forced = forcedLosses[sid];
    if ((seat.life <= 0 && !preventsZeroLifeLoss) || lethalCommander || lethalPoison || forced) {
      const reason = forced
        ? forced
        : lethalCommander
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
  const gone = state.seatOrder.filter((sid) => out.seats[sid].eliminated && !state.seats[sid].eliminated);
  if (!winnerTeam && gone.length > 0) out = leaveGame(out, gone);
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

/** Applies `fn` to a single permanent. */
export function setPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  fn: (p: ArenaPermanent) => ArenaPermanent
): ArenaDuelState {
  const seat = state.seats[seatId];
  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => (p.instanceId === instanceId ? fn(p) : p)),
      },
    },
  };
}

const UMBRA_ARMOR = /^umbra armor\b/im;
/** The Aura that would be destroyed instead of what it is attached to. */
function umbraOn(state: ArenaDuelState, hostSeat: SeatId, hostId: string): { sid: SeatId; perm: ArenaPermanent } | undefined {
  const given = state.seats[hostSeat].battlefield.some((p) => !p.silenced && /auras attached to permanents you control have umbra armor/i.test(getFullOracleText(getArenaPermanentCardDef(p) ?? EMPTY_CARD)));
  for (const sid of state.seatOrder) {
    const perm = state.seats[sid].battlefield.find((p) => p.attachedToPermId === hostId && !p.silenced && (given || UMBRA_ARMOR.test(getFullOracleText(CARDS_BY_ID.get(extractCardId(p.cardId)) ?? EMPTY_CARD))));
    if (perm) return { sid, perm };
  }
  return undefined;
}

/** "Destroy"/"exile" effects: honours indestructible and works for any permanent type. */
export function destroyPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  reason: string,
  exile = false
): ArenaDuelState {
  const perm = state.seats[seatId]?.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm) return state;
  if (!exile && arenaHasKeyword(perm, 'indestructible')) {
    return {
      ...state,
      log: [
        ...state.log,
        `🛡️ ${perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'Permanente'} é indestrutível e resistiu a ${reason}.`,
      ],
    };
  }
  return killArenaCreature(state, seatId, instanceId, reason, exile);
}

/** Loyalty change that also handles the zero-loyalty state-based action (704.5i). */
export function removeLoyalty(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  amount: number,
  reason: string
): ArenaDuelState {
  const perm = state.seats[seatId]?.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm || amount <= 0) return state;
  const before = perm.counters.loyalty;
  const removed = Math.min(before, amount);
  const after = before - removed;
  const name = getArenaPermanentCardDef(perm)?.name ?? 'Planeswalker';
  let next = setPermanent(state, seatId, instanceId, (p) => ({
    ...p,
    counters: { ...p.counters, loyalty: after },
  }));
  next = {
    ...next,
    log: [...next.log, `🔻 ${name} perdeu ${removed} de lealdade (${before} → ${after}) por ${reason}.`],
  };
  next = applyLoyaltyRemovedTriggers(next, seatId, perm, removed);
  return after <= 0
    ? killArenaCreature(next, seatId, instanceId, 'lealdade 0', false, true, true)
    : next;
}

/** Chandra, Fire Artisan: loyalty counters removed from her become damage to an opponent. */
function applyLoyaltyRemovedTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  removed: number
): ArenaDuelState {
  const card = getArenaPermanentCardDef(perm);
  if (
    removed <= 0 ||
    !card ||
    !/whenever one or more loyalty counters are removed from [^,]+, she deals that much damage/i.test(
      getFullOracleText(card)
    )
  ) {
    return state;
  }
  const enemyId = getEnemySeatIds(state, seatId)[0];
  if (!enemyId) return state;
  return pushTrigger(
    applyHpDelta(state, enemyId, -removed, card.name),
    'CAST',
    card.name,
    state.seats[seatId].name,
    `${removed} de dano em ${state.seats[enemyId].name} pela lealdade removida!`
  );
}

/**
 * Noncombat or combat damage to a permanent (Rule 120.3): marks damage on creatures,
 * removes loyalty from planeswalkers, and respects prevention/indestructible.
 */
export function dealDamageToPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  amount: number,
  reason: string,
  /** `withered`: how much of it comes from infect or wither, as -1/-1 counters (CR 120.3d). */
  opts?: { deathtouch?: boolean; exileIfDies?: boolean; defer?: boolean; withered?: number; /** It can't be prevented. */ sure?: boolean }
): ArenaDuelState {
  const perm = state.seats[seatId]?.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm || amount <= 0) return state;
  const card = getArenaPermanentCardDef(perm);
  const name = perm.tokenName ?? card?.name ?? 'Permanente';
  const gideonShielded =
    state.rulesMode === 'OFFICIAL_MTG' &&
    extractCardId(perm.cardId) === 'gideon-blackblade' &&
    state.activeSeatId === seatId;
  if (!opts?.sure && (gideonShielded || (perm.preventDamageUntilTurn ?? -1) >= state.turn)) {
    return {
      ...state,
      log: [...state.log, `⚖️ O dano em ${name} foi prevenido!`],
    };
  }
  state = noteEvent(state, { on: 'DAMAGED', seatId, perm: lastKnown(state, seatId, perm), amount });
  if (!isPermanentCurrentlyCreature(state, perm)) {
    return card && isPlaneswalkerCard(card)
      ? removeLoyalty(state, seatId, instanceId, amount, reason)
      : state;
  }
  const counters = Math.min(amount, opts?.withered ?? 0);
  if (counters > 0) {
    // Counters make it smaller, even when it can't be destroyed.
    state = addCounterToPermanent(state, seatId, instanceId, { minusOne: counters });
    amount -= counters;
    if (amount <= 0 && !opts?.deathtouch) {
      return arenaGetEffectiveStats(state, state.seats[seatId].battlefield.find((p) => p.instanceId === instanceId) ?? perm).toughness > 0
        ? state
        : killArenaCreature(state, seatId, instanceId, reason, Boolean(opts?.exileIfDies), Boolean(opts?.defer), true);
    }
  }
  const lethal =
    (opts?.deathtouch || amount >= arenaGetEffectiveStats(state, perm).toughness) &&
    !arenaHasKeyword(perm, 'indestructible');
  if (lethal) {
    return killArenaCreature(
      state,
      seatId,
      instanceId,
      reason,
      Boolean(opts?.exileIfDies),
      Boolean(opts?.defer)
    );
  }
  const marked = setPermanent(state, seatId, instanceId, (p) => ({
    ...p,
    damageMarked: (p.damageMarked ?? 0) + amount,
  }));
  // A planeswalker that is a creature too also loses that much loyalty (CR 120.3c).
  return card && isPlaneswalkerCard(card) ? removeLoyalty(marked, seatId, instanceId, amount, reason) : marked;
}

export function addCounterToPermanent(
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
          const more = (kind: keyof PermanentCounters) => tableCounters(state, p, kind, patch[kind] ?? 0);
          return {
            ...p,
            counters: normalizeCounters({
              plusOne: p.counters.plusOne + more('plusOne'),
              minusOne: p.counters.minusOne + more('minusOne'),
              shield: p.counters.shield + more('shield'),
              loyalty: p.counters.loyalty + more('loyalty'),
              charge: p.counters.charge + more('charge'),
              stun: (p.counters.stun ?? 0) + more('stun'),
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
export function arenaAmass(
  state: ArenaDuelState,
  seatId: SeatId,
  amount: number,
  sourceName: string,
  kind: 'Zombie' | 'Orc' = 'Zombie'
): ArenaDuelState {
  const seat = state.seats[seatId];
  const existingArmy = seat.battlefield.find(
    (p) => p.isArmy || extractCardId(p.cardId) === 'token-zombie-army'
  );

  if (existingArmy) {
    let updated = addCounterToPermanent(state, seatId, existingArmy.instanceId, {
      plusOne: amount,
    });
    // The Army also becomes a Zombie or an Orc (CR 701.47a).
    const types = existingArmy.tokenSubtype ?? 'Zombie Army';
    if (!types.includes(kind)) {
      const grown = updated.seats[seatId];
      const battlefield = grown.battlefield.map((p) => (p.instanceId === existingArmy.instanceId ? { ...p, tokenSubtype: `${kind} ${types}` } : p));
      updated = { ...updated, seats: { ...updated.seats, [seatId]: { ...grown, battlefield } } };
    }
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
    cardId: kind === 'Orc' ? 'token-orc-army' : 'token-zombie-army',
    controller: seatId,
    tapped: false,
    summoningSickness: true,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    isToken: true,
    tokenName: kind === 'Orc' ? 'Exército Orc' : 'Exército Zumbi',
    tokenSubtype: `${kind} Army`,
    tokenColors: ['B'],
    tokenPower: 0,
    tokenToughness: 0,
    tokenKeywords: kind === 'Orc' ? [] : ['Zombie'],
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
    `Arregimentar ${amount}: invocou ${armyPerm.tokenName} (${amount}/${amount})!`
  );
}

/**
 * "Leaves the battlefield" triggers (death, exile, bounce or mass exile):
 * - Thragtusk creates a 3/3 Beast token
 * - Banisher Priest returns its temporarily exiled card to the battlefield
 * - Skyclave Apparition gives the exiled card's owner an X/X Illusion token
 */
/** "When this leaves the battlefield": Thragtusk, Skyclave Apparition, Keldon Marauders. */
function resolveLeaveTrigger(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent
): ArenaDuelState {
  let next = state;
  const permCard = CARDS_BY_ID.get(extractCardId(perm.cardId));

  if (!perm.isToken && extractCardId(perm.cardId) === 'thragtusk') {
    next = arenaCreateToken(next, seatId, 'BEAST');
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

  if (!perm.isToken && extractCardId(perm.cardId) === 'keldon-marauders') {
    const eid = getEnemySeatIds(next, seatId)[0];
    if (eid) next = applyHpDelta(next, eid, -1, permCard?.name ?? 'Keldon Marauders');
  }

  return next;
}

const permanentSeat = (state: ArenaDuelState, instanceId: string): SeatId | undefined =>
  state.seatOrder.find((sid) => state.seats[sid].battlefield.some((p) => p.instanceId === instanceId));

/** "Until this leaves the battlefield" never starts if the source already left (CR 610.3b). */
function exileNeverStarts(state: ArenaDuelState, card: CardDef, sourcePermId?: string): boolean {
  return (
    Boolean(sourcePermId) &&
    /until [^.]*leaves the battlefield/i.test(getFullOracleText(card)) &&
    !permanentSeat(state, sourcePermId!)
  );
}

/** Notes on the source which card comes back when it leaves the battlefield. */
function rememberExiled(
  state: ArenaDuelState,
  card: CardDef,
  sourcePermId: string | undefined,
  ownerSeatId: SeatId,
  exiled: ArenaPermanent
): ArenaDuelState {
  if (!sourcePermId || exiled.isToken) return state;
  if (!/leaves the battlefield|deixe o campo de batalha/i.test(getFullOracleText(card))) return state;
  const sid = permanentSeat(state, sourcePermId);
  return sid
    ? setPermanent(state, sid, sourcePermId, (p) => ({
        ...p,
        exiledReturnCardId: extractCardId(exiled.cardId),
        exiledOwnerSeatId: ownerSeatId,
      }))
    : state;
}

export function applyLeaveBattlefieldTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent
): ArenaDuelState {
  let next = noteEvent(state, { on: 'LEAVES', seatId, perm: lastKnown(state, seatId, perm) });
  const permCard = CARDS_BY_ID.get(extractCardId(perm.cardId));
  for (const { cardId, owner } of perm.hidden ?? []) next = { ...next, seats: { ...next.seats, [owner]: { ...next.seats[owner], exile: [...next.seats[owner].exile, cardId] } } };
  for (const { cardId, owner } of perm.holding ?? []) {
    const exile = next.seats[owner].exile;
    const at = exile.map((id) => extractCardId(id)).lastIndexOf(cardId);
    if (at < 0 || next.seats[owner].eliminated) continue;
    next = putCardOntoBattlefield(
      { ...next, seats: { ...next.seats, [owner]: { ...next.seats[owner], exile: exile.filter((_, i) => i !== at) } } },
      owner,
      cardId
    );
  }

  // Aura leaving the battlefield: revert its granted P/T, keywords and protection.
  if (perm.attachedToPermId && permCard) {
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
                p.instanceId === perm.attachedToPermId ? revertEquipmentGrant(p, perm.instanceId) : p
              ),
            },
          },
        };
      }
    }
  }

  // The card must still be in exile (a commander may have gone back to the command zone).
  const exileIdx =
    perm.exiledReturnCardId && perm.exiledOwnerSeatId
      ? (next.seats[perm.exiledOwnerSeatId]?.exile.findIndex(
          (id) => extractCardId(id) === perm.exiledReturnCardId
        ) ?? -1)
      : -1;
  if (
    exileIdx >= 0 &&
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
          exile: ownerSeat.exile.filter((_, i) => i !== exileIdx),
          battlefield: [...ownerSeat.battlefield, returnPerm],
        },
      },
      log: [
        ...next.log,
        `🔁 ${CARDS_BY_ID.get(returnedId)?.name ?? returnedId} retornou ao campo de batalha sob controle de ${ownerSeat.name}.`,
      ],
    };
    const returnedDef = CARDS_BY_ID.get(returnedId);
    if (returnedDef) next = applyEtbTriggers(next, ownerId, returnPerm, returnedDef);
  }

  const leaveId = perm.isToken ? '' : extractCardId(perm.cardId);
  if (
    permCard &&
    (perm.exiledMv !== undefined || leaveId === 'thragtusk' || leaveId === 'keldon-marauders')
  ) {
    next = queueTrigger(next, seatId, permCard, { effect: 'LEAVE', source: perm });
  }

  // God-Eternals: "you may put it into its owner's library third from the top".
  if (
    !perm.isToken &&
    !perm.isCommander &&
    permCard &&
    next.rulesMode === 'OFFICIAL_MTG' &&
    /put (?:it|her|him) into (?:its|her|his) owner's library third from the top/i.test(getFullOracleText(permCard))
  ) {
    const s = next.seats[seatId];
    const zone = s.graveyard.lastIndexOf(perm.cardId) >= 0 ? 'graveyard' : 'exile';
    const at = s[zone].lastIndexOf(perm.cardId);
    if (at >= 0) {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: {
            ...s,
            [zone]: s[zone].filter((_, i) => i !== at),
            deck: [...s.deck.slice(0, 2), permCard.id, ...s.deck.slice(2)],
          },
        },
        log: [...next.log, `📚 ${permCard.name} foi para o grimório de ${s.name}, terceira do topo.`],
      };
    }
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

export function detachAurasFromTarget(
  state: ArenaDuelState,
  targetPermId: string
): ArenaDuelState {
  let next = state;
  for (const sid of state.seatOrder) {
    const seat = next.seats[sid];
    if (!seat) continue;
    const auras = seat.battlefield.filter((p) => p.attachedToPermId === targetPermId);
    for (const aura of auras) {
      if (isBestowed(aura.cardId)) {
        next = unbestow(next, sid, aura);
        continue;
      }
      const cur = next.seats[sid];
      next = {
        ...next,
        seats: {
          ...next.seats,
          [sid]: {
            ...cur,
            battlefield: cur.battlefield.filter((p) => p.instanceId !== aura.instanceId),
            graveyard: aura.isToken ? cur.graveyard : [...cur.graveyard, extractCardId(aura.cardId)],
          },
        },
      };
      next = noteEvent(next, { on: 'DIES', seatId: sid, perm: lastKnown(state, sid, aura) });
      next = applyLeaveBattlefieldTriggers(next, sid, aura);
    }
  }
  return next;
}

export function killArenaCreature(
  state: ArenaDuelState,
  seatId: SeatId,
  instanceId: string,
  reason: string,
  exileInstead = false,
  deferWinnerCheck = false,
  /** Sacrifice, zero toughness or zero loyalty: shield counters don't stop these. */
  ignoreShield = false
): ArenaDuelState {
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  const wasCreature =
    isPermanentCurrentlyCreature(state, perm) || Boolean(perm.isArmy) || (perm.tokenToughness ?? 0) > 0;

  // AUTOMATIC SHIELD COUNTER PROTECTION (non-exile destruction/damage)
  if (!exileInstead && !ignoreShield && perm.counters.shield > 0 && card?.type !== 'ENCHANTMENT') {
    const shielded = setPermanent(
      addCounterToPermanent(state, seatId, instanceId, { shield: -1 }),
      seatId,
      instanceId,
      (p) => ({ ...p, damageMarked: undefined })
    );
    return pushTrigger(
      shielded,
      'SHIELD',
      card?.name ?? perm.cardId,
      seat.name,
      `Marcador de Escudo absorveu ${reason} e salvou a criatura!`,
      { seatId, sourcePermId: instanceId, targetSeatId: seatId, popupText: 'ESCUDO!' }
    );
  }

  // Umbra armor (CR 702.89): the Aura is destroyed in its place.
  const umbra = !exileInstead && !ignoreShield ? umbraOn(state, seatId, instanceId) : undefined;
  if (umbra) {
    const healed = setPermanent(state, seatId, instanceId, (p) => ({ ...p, damageMarked: undefined }));
    const name = getArenaPermanentCardDef(umbra.perm)?.name ?? 'Aura';
    return killArenaCreature({ ...healed, log: [...healed.log, `🛡️ ${name} foi destruída no lugar de ${perm.tokenName ?? card?.name ?? 'permanente'} (${reason}).`] }, umbra.sid, umbra.perm.instanceId, 'armadura de umbra');
  }

  // Regeneration (CR 701.15): tapped, healed and out of combat instead of destroyed.
  if (!exileInstead && !ignoreShield && (perm.regeneration ?? 0) > 0) {
    const saved = setPermanent(state, seatId, instanceId, (p) => ({ ...p, tapped: true, damageMarked: undefined, regeneration: (p.regeneration ?? 1) - 1 }));
    return {
      ...saved,
      combat: {
        ...saved.combat,
        attackers: saved.combat.attackers.filter((id) => id !== instanceId),
        blockers: saved.combat.blockers.filter((b) => b.attackerId !== instanceId && b.blockerId !== instanceId),
      },
      log: [...saved.log, `♻️ ${perm.tokenName ?? card?.name ?? 'Criatura'} regenerou em vez de morrer (${reason}).`],
    };
  }

  if (!exileInstead && (perm.exileIfDiesOn === 'ALWAYS' || perm.exileIfDiesOn === abilityTurnKey(state))) exileInstead = true;
  if (!exileInstead && !perm.isToken && card && SELF_EXILE.test(getFullOracleText(card))) exileInstead = true;
  // Blightsteel Colossus never gets to the graveyard, so it doesn't die either.
  if (!exileInstead && !perm.isToken && !perm.isCommander && card && SELF_SHUFFLE.test(getFullOracleText(card))) {
    const gone = destroyPermanent(state, seatId, instanceId, reason, true);
    const owner = perm.owner ?? seatId;
    const { exile, deck } = gone.seats[owner];
    const at = exile.map((id) => extractCardId(id)).lastIndexOf(extractCardId(leavingCardId(perm)));
    if (at < 0) return gone;
    const back = { ...gone, seats: { ...gone.seats, [owner]: { ...gone.seats[owner], exile: exile.filter((_, i) => i !== at), deck: [...deck, extractCardId(exile[at])] } } };
    return { ...shuffleLibrary(back, owner), log: [...back.log, `🔀 ${card.name} voltou embaralhada para o grimório.`] };
  }

  // Under Túmulo Selado the card never reaches the graveyard, so nothing "dies".
  if (!exileInstead && !perm.isToken && !perm.isCommander && extractCardId(perm.cardId) !== 'murderous-rider' && sealedCardsLeft(state, seatId) > 0) {
    exileInstead = true;
    state = towerUse({ ...state, log: [...state.log, `⚰️ [Túmulo Selado] ${card?.name ?? 'Carta'}: exílio em vez do cemitério.`] }, 'N08');
  }

  // Rest in Peace and the like: it never dies.
  if (!exileInstead && deathKeeper(state, perm)) exileInstead = true;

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
          : wasCreature
            ? `☠️ ${displayName} (${seat.name}) morreu (${reason}).`
            : `💥 ${displayName} (${seat.name}) foi ao cemitério (${reason}).`,
  ];

  if (wasCreature && !exileInstead && state.activeLocation?.globalRuleId === 'RULE_SWAMP_MIASMA') {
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
              ? [...seat.deck, leavingCardId(perm)]
              : seat.deck,
          graveyard:
            perm.isToken || isCommander || exileInstead || isMurderousRider
              ? seat.graveyard
              : [...seat.graveyard, leavingCardId(perm)],
          exile:
            !perm.isToken && !isCommander && exileInstead
              ? [...seat.exile, leavingCardId(perm)]
              : seat.exile,
          commanderInZone: isCommander ? true : seat.commanderInZone,
        },
      },
      turnFlags: {
        ...state.turnFlags,
        creaturesDiedThisTurn:
          state.turnFlags.creaturesDiedThisTurn || (wasCreature && !exileInstead),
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

  // The card goes to its owner, not to whoever controlled it (CR 400.3).
  if (perm.owner && perm.owner !== seatId && !perm.isToken) {
    const { [seatId]: held, [perm.owner]: home } = next.seats;
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: { ...held, graveyard: seat.graveyard, exile: seat.exile, commanderInZone: seat.commanderInZone, deck: seat.deck },
        [perm.owner]: isCommander
          ? { ...home, commanderInZone: true }
          : exileInstead
            ? { ...home, exile: [...home.exile, extractCardId(leavingCardId(perm))] }
            : { ...home, graveyard: [...home.graveyard, extractCardId(leavingCardId(perm))] },
      },
    };
  }
  const known = lastKnown(state, seatId, perm);
  if (/sacrif/i.test(reason)) next = noteEvent(next, { on: 'SACRIFICES', seatId, perm: known });
  if (!exileInstead) {
    if (wasCreature) next = { ...next, turnFlags: { ...next.turnFlags, creatureDeaths: (next.turnFlags.creatureDeaths ?? 0) + 1 } };
    next = noteEvent(next, { on: 'DIES', seatId, perm: known });
  }

  // Leaves-the-battlefield triggers (death OR exile!): Thragtusk, Banisher Priest, Skyclave Apparition
  next = applyLeaveBattlefieldTriggers(next, seatId, perm);
  if (perm.comesBackTo && !perm.isToken && !next.seats[perm.comesBackTo].eliminated) {
    const owner = perm.owner ?? seatId;
    const zone = exileInstead ? 'exile' : 'graveyard';
    const cardId = extractCardId(leavingCardId(perm));
    const at = next.seats[owner][zone].map((id) => extractCardId(id)).lastIndexOf(cardId);
    if (at >= 0) {
      next = { ...next, seats: { ...next.seats, [owner]: { ...next.seats[owner], [zone]: next.seats[owner][zone].filter((_, i) => i !== at) } } };
      next = putCardOntoBattlefield(next, perm.comesBackTo, cardId, { tapped: true, ...(owner === perm.comesBackTo ? {} : { owner }) });
      next = { ...next, log: [...next.log, `⛰️ ${displayName} voltou ao campo virado (dobra de terra).`] };
    }
  }
  // Auras attached to the departing creature fall off (Rule 704.5m).
  next = detachAurasFromTarget(next, instanceId);

  if (!exileInstead && card && !perm.isToken && extractCardId(perm.cardId) === 'wurmcoil-engine-perim') {
    next = queueTrigger(next, seatId, card, { effect: 'DEATH', source: perm });
  }

  // AUTOMATIC DEATH TRIGGERS (when not exiled)
  if (!exileInstead && wasCreature) {
    if (!perm.isToken && [...next.seats[seatId].battlefield, perm].some((p) => !p.isToken && RETURNS_THE_DEAD.test(getFullOracleText(getArenaPermanentCardDef(p) ?? EMPTY_CARD)))) {
      next = delayToEndStep(next, { seatId, sourceName: displayName, returns: { cardId: extractCardId(perm.cardId), from: 'graveyard' } });
    }
    // 1. Dreadhorde Butcher deals damage equal to its power on death!
    if (card?.rulesId === 'WOTS_DREADHORDE_BUTCHER' && statsBeforeDeath.power > 0) {
      next = queueTrigger(next, seatId, card, {
        effect: 'DEATH',
        source: perm,
        amount: statsBeforeDeath.power,
      });
    }

    // 2. Liliana, Dreadhorde General draws 1 card whenever a friendly creature (including tokens!) dies!
    const liliana = next.seats[seatId].battlefield.find(
      (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.rulesId === 'WOTS_LILIANA_DREADHORDE'
    );
    const lilianaCard = liliana && getArenaPermanentCardDef(liliana);
    if (liliana && lilianaCard) {
      next = queueTrigger(next, seatId, lilianaCard, {
        effect: 'ALLY_DEATH_DRAW',
        source: liliana,
        subject: perm,
      });
    }
    next = applyPrintedDeathTriggers(next, seatId, perm);
    if (towerUsesLeft(next.towerModifiers, seatId, 'P24', next.turn) > 0) {
      next = towerScry(applyHpDelta(towerUse(next, 'P24'), seatId, 1, 'Eco da Destruição'), seatId, 1, 'Eco da Destruição');
    }
  }

  return deferWinnerCheck ? next : checkArenaWinner(next);
}

/** Effect of a "dies" trigger with its own script: Wurmcoil Engine and Dreadhorde Butcher. */
function resolveDeathTrigger(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef,
  amount = 0
): ArenaDuelState {
  if (extractCardId(perm.cardId) === 'wurmcoil-engine-perim') {
    return arenaCreateToken(arenaCreateToken(state, seatId, 'WURM_DEATHTOUCH'), seatId, 'WURM_LIFELINK');
  }
  const targetId = getEnemySeatIds(state, seatId)[0];
  if (!targetId || amount <= 0) return state;
  return pushTrigger(
    applyHpDelta(state, targetId, -amount, `${card.name} (morte)`),
    'DEATH',
    card.name,
    state.seats[seatId].name,
    `Explosão ao morrer: ${amount} de dano em ${state.seats[targetId].name}!`
  );
}

/** Hexproof, shroud and protection against an opposing source (702.11, 702.16, 702.18). */
function isTargetableByEnemy(perm: ArenaPermanent, sourceCard: CardDef): boolean {
  return (
    !arenaHasKeyword(perm, 'hexproof') &&
    !arenaHasKeyword(perm, 'shroud') &&
    !arenaHasProtectionFromCard(perm, sourceCard)
  );
}

/** Best legal enemy permanent for an automatic trigger: highest power/mana value first. */
function pickEnemyPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  sourceCard: CardDef,
  accepts: (perm: ArenaPermanent, def: CardDef) => boolean
): { eid: SeatId; perm: ArenaPermanent } | null {
  let best: { eid: SeatId; perm: ArenaPermanent; score: number } | null = null;
  for (const eid of getEnemySeatIds(state, seatId)) {
    for (const perm of state.seats[eid].battlefield) {
      const def = getArenaPermanentCardDef(perm);
      if (!def || !isTargetableByEnemy(perm, sourceCard) || !accepts(perm, def)) continue;
      const fixed = state.resolvingTarget?.permanentId;
      if (fixed && fixed !== perm.instanceId) continue;
      const score =
        def.cmc +
        (def.type === 'LAND' ? -5 : 0) +
        (isPlaneswalkerCard(def) ? 6 : 0) +
        (isPermanentCurrentlyCreature(state, perm) ? arenaGetEffectiveStats(state, perm).power : 0);
      if (!best || score > best.score) best = { eid, perm, score };
    }
  }
  return best;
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
  let next = state;
  for (const enabler of state.seats[seatId].battlefield) {
    const enablerCard = getArenaPermanentCardDef(enabler);
    if (!enablerCard || enabler.instanceId === enteredPerm.instanceId || !isSigardaAidPermanent(enabler)) continue;
    next = queueTrigger(next, seatId, enablerCard, {
      effect: 'EQUIPMENT_ATTACH',
      source: enabler,
      subject: enteredPerm,
    });
  }
  return next;
}

function resolveSigardaAidAttach(
  state: ArenaDuelState,
  seatId: SeatId,
  source: ArenaPermanent,
  enteredPerm: ArenaPermanent
): ArenaDuelState {
  const enteredCard = getArenaPermanentCardDef(enteredPerm);
  if (!enteredCard) return state;
  let next = state;
  for (const enabler of [source]) {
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
      next = queueTrigger(next, seatId, c, { effect: 'EQUIPMENT_DRAW', source: p, subject: enteredPerm });
    }
  }
  return next;
}

/** "Enters with N counters" is a replacement effect, not a trigger: it never uses the stack. */
const ENTERS_WITH_RULES = new Set([
  'WOTS_SPARK_DOUBLE',
  'WOTS_GIDEON_BLACKBLADE',
  'WOTS_DOVIN_CONTROL',
  'WOTS_CHANDRA_FIRE_ARTISAN',
  'WOTS_JACE_MYSTERIES',
  'WOTS_DOMRI_ANARCH',
  'WOTS_LILIANA_DREADHORDE',
  'WOTS_BOLAS_DRAGON_GOD',
]);

/** A permanent entered: applies what it enters with, then puts its enter trigger on the stack. */
export function applyEtbTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef
): ArenaDuelState {
  const asCopy = !perm.copying && !card.id.startsWith('token-') ? getCardScripts(card).entersAsCopy : undefined;
  if (asCopy) {
    const run = looseRun(seatId, card.id, perm.instanceId);
    const { spent, filter, as } = asCopy;
    return runOps(state, run, [{ op: 'ENTER_COPY', as, filter: spent ? { ...filter, maxMv: perm.cast?.mana?.length ?? 0 } : filter }]);
  }
  const eats = perm.devoured === undefined ? getCardScripts(card).devour : undefined;
  if (eats) return runOps(state, looseRun(seatId, card.id, perm.instanceId), [{ op: 'DEVOUR', ...eats, eaten: [] }]);
  const cardId = perm.isToken ? '' : extractCardId(card.id);
  state = applyEntersWith(state, seatId, perm);
  if (ENTERS_WITH_RULES.has(card.rulesId) || cardId === 'rakdos-cackler-blade') {
    return resolveEtbTrigger(state, seatId, perm, card);
  }
  let next = state;
  if (card.rulesId === 'WOTS_TEZZERET_BRIDGE') {
    next = addCounterToPermanent(next, seatId, perm.instanceId, { loyalty: 5 });
  } else if (cardId === 'keldon-marauders') {
    next = addCounterToPermanent(next, seatId, perm.instanceId, { charge: 2 });
  }
  return queueTrigger(next, seatId, card, { effect: 'ETB', source: perm });
}

function resolveEtbTrigger(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef
): ArenaDuelState {
  if (ARCHON_TRIGGER.test(getFullOracleText(card))) return archonTrigger(state, seatId, card, getEnemySeatIds(state, seatId)[0]);
  if (/enters, exile another target permanent you control\. return it to the battlefield under its owner's control at the beginning of the next end step/i.test(getFullOracleText(card))) {
    const others = state.seats[seatId].battlefield.filter((p) => p.instanceId !== perm.instanceId);
    const chosen = state.resolvingTarget
      ? others.find((p) => p.instanceId === state.resolvingTarget?.permanentId)
      : // By itself: something that does its "enters" effect again, otherwise a land, which comes back untapped.
        others.find((p) => !p.isToken && /\benters\b/i.test(getFullOracleText(getArenaPermanentCardDef(p) ?? EMPTY_CARD))) ??
        others.find((p) => getArenaPermanentCardDef(p)?.type === 'LAND');
    if (!chosen) return state;
    const gone = destroyPermanent(state, seatId, chosen.instanceId, card.name, true);
    return chosen.isToken
      ? gone
      : delayToEndStep(gone, { seatId, sourceName: card.name, returns: { cardId: extractCardId(chosen.cardId), from: 'exile' } });
  }
  let next = state;
  const priorTriggerIds = new Set((state.triggerHistory ?? []).map((t) => t.id));
  const seat = next.seats[seatId];
  const enemies = getEnemySeatIds(next, seatId);

  const scripted = runCardScript(next, seatId, perm, card, 'ETB');
  if (scripted) next = scripted;
  else switch (card.rulesId) {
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
      const best = pickEnemyPermanent(next, seatId, card, (_p, d) =>
        ['ARTIFACT', 'ENCHANTMENT', 'LAND'].includes(d.type)
      );
      if (best) {
        const name = best.perm.tokenName ?? getArenaPermanentCardDef(best.perm)?.name ?? 'permanente';
        next = {
          ...next,
          log: [...next.log, `🧪 ${card.name} destruiu ${name} de ${next.seats[best.eid].name}!`],
        };
        next = destroyPermanent(next, best.eid, best.perm.instanceId, card.name);
        next = pushTrigger(next, 'ETB', card.name, seat.name, `Destruiu ${name}!`);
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
      // "Until this leaves the battlefield" never starts if it already left (CR 610.3b).
      if (
        /until .*?leaves the battlefield/i.test(getFullOracleText(card)) &&
        !seat.battlefield.some((p) => p.instanceId === perm.instanceId)
      ) {
        break;
      }
      // Which permanents the printed text allows (Skyclave: nonland, nontoken, MV ≤ 4...).
      const exileText = getFullOracleText(card).toLowerCase();
      const maxMv = Number.parseInt(exileText.match(/mana value (\d+) or less/)?.[1] ?? '99', 10);
      const anyNonland = /nonland/.test(exileText);
      const bestExile = pickEnemyPermanent(next, seatId, card, (p, d) => {
        if (d.type === 'LAND' || d.cmc > maxMv) return false;
        if (p.isToken && /nontoken/.test(exileText)) return false;
        return anyNonland || isPermanentCurrentlyCreature(next, p);
      });
      if (bestExile) exiledTarget = { enemyId: bestExile.eid, perm: bestExile.perm };
      if (exiledTarget) {
        const targetDef = CARDS_BY_ID.get(extractCardId(exiledTarget.perm.cardId));
        const tName = exiledTarget.perm.tokenName ?? targetDef?.name ?? 'criatura';
        const isSkyclave = extractCardId(card.id).includes('skyclave');
        const cardIdForEtb = extractCardId(card.id);
        const isBanisher =
          cardIdForEtb === 'banisher-priest' ||
          (!cardIdForEtb.includes('skyclave') &&
            // Newer wording, or Oblivion Ring's separate "when this leaves ..., return the exiled card".
            /until .*?leaves the battlefield|return the exiled card to the battlefield|até que .*?deixe o campo de batalha/i.test(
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
                        ...(isSkyclave ? { exiledMv } : {}),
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
          if (!isTargetableByEnemy(p, card) || arenaHasKeyword(p, 'indestructible')) continue;
          if (next.resolvingTarget?.permanentId && next.resolvingTarget.permanentId !== p.instanceId) continue;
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
        next = drawCards(next, seatId, 1);
        next = pushTrigger(next, 'ETB', card.name, seat.name, 'Comprou 1 carta de vantagem tática!');
      } else {
        // Best instant/sorcery in the graveyard (highest mana value) gains flashback this turn.
        const granted = next.seats[seatId].graveyard
          .map((gid) => CARDS_BY_ID.get(extractCardId(gid)))
          .filter(
            (d): d is CardDef =>
              Boolean(d) && (d!.type === 'INSTANT' || d!.type === 'SORCERY') && !isPureCounterspell(d!)
          )
          .sort((a, b) => b.cmc - a.cmc)[0];
        if (granted) {
          next = {
            ...next,
            turnFlags: {
              ...next.turnFlags,
              flashbackGrantBySeat: { ...next.turnFlags.flashbackGrantBySeat, [seatId]: granted.id },
            },
          };
          next = pushTrigger(
            next,
            'ETB',
            card.name,
            seat.name,
            `Concedeu Recapitular (Flashback) a ${granted.name} até o fim do turno!`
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
        next = drawCards(next, seatId, 1);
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
        next = drawCards(next, seatId, 2);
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
        next = drawCards(next, seatId, 1);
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
        next = drawCards(next, seatId, 1);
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
        const drawnQty = Math.min(2, next.seats[seatId].deck.length);
        next = drawCards(next, seatId, 2);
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
      const etbLoss = getFullOracleText(card).match(
        /^when(?:ever)? this \w+ enters[^.]*?you lose (\d+) life/im
      );
      if (etbLoss) {
        next = applyHpDelta(next, seatId, -Number.parseInt(etbLoss[1], 10), card.name);
      }
      break;
    }
  }

  // Bind any ETB triggers fired during this call to the permanent that entered.
  if (next === state) return state;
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

/** Splits N damage among opposing creatures/planeswalkers: kills first, the rest to the face. */
function dealDividedDamage(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  total: number,
  canHitPlayers: boolean
): ArenaDuelState {
  let next = state;
  let left = total;
  const lifeOf = (s: ArenaDuelState, p: ArenaPermanent) =>
    isPermanentCurrentlyCreature(s, p) ? arenaGetEffectiveStats(s, p).toughness : p.counters.loyalty;
  const targets = () =>
    getEnemySeatIds(next, seatId)
      .flatMap((eid) => next.seats[eid].battlefield.map((perm) => ({ eid, perm })))
      .filter(
        ({ perm }) =>
          (isPermanentCurrentlyCreature(next, perm) ||
            isPlaneswalkerCard(getArenaPermanentCardDef(perm))) &&
          isTargetableByEnemy(perm, card) &&
          !arenaHasKeyword(perm, 'indestructible')
      )
      .sort((a, b) => permanentValue(next, b.perm) - permanentValue(next, a.perm));
  while (left > 0 && !next.winnerTeam) {
    const kill = targets().find(({ perm }) => lifeOf(next, perm) <= left && lifeOf(next, perm) > 0);
    if (!kill) break;
    const dmg = lifeOf(next, kill.perm);
    const before = next;
    next = dealDamageToPermanent(next, kill.eid, kill.perm.instanceId, dmg, card.name);
    left -= dmg;
    if (next === before) break;
  }
  if (left > 0 && !next.winnerTeam) {
    if (canHitPlayers) {
      const eid = [...getEnemySeatIds(next, seatId)].sort(
        (a, b) => next.seats[a].life - next.seats[b].life
      )[0];
      if (eid) next = applyHpDelta(hurtPlayer(next, eid, left), eid, -left, card.name);
    } else {
      const rest = targets()[0];
      if (rest) next = dealDamageToPermanent(next, rest.eid, rest.perm.instanceId, left, card.name);
    }
  }
  return checkArenaWinner(next);
}

function applyClueSacrificeTriggers(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  let next = state;
  for (const p of [...state.seats[seatId].battlefield]) {
    const c = getArenaPermanentCardDef(p);
    const line =
      c &&
      !p.isToken &&
      getFullOracleText(c)
        .split('\n')
        .find((l) => /^whenever you sacrifice a clue/i.test(l));
    if (c && line) next = runTriggeredText(next, seatId, p, c, line, 'CAST');
  }
  return next;
}

/**
 * Enter/attack abilities the Oracle action parser cannot express, one entry per printed card.
 * Returns null when the card has no script, so the generic path handles it.
 */
function runCardScript(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef,
  event: 'ETB' | 'ATTACK',
  defenderSeatId?: SeatId
): ArenaDuelState | null {
  if (perm.isToken) return null;
  const seat = state.seats[seatId];
  const say = (s: ArenaDuelState, text: string) =>
    pushTrigger(s, event, card.name, seat.name, text, { seatId, sourcePermId: perm.instanceId });

  switch (extractCardId(card.id)) {
    case 'sun-titan-warden': {
      const pick = seat.graveyard
        .map((id, i) => ({ i, d: CARDS_BY_ID.get(extractCardId(id)) }))
        .filter(({ d }) => d && d.type !== 'INSTANT' && d.type !== 'SORCERY' && d.cmc <= 3)
        .sort((a, b) => (b.d?.cmc ?? 0) - (a.d?.cmc ?? 0))[0];
      if (!pick?.d) return state;
      const next: ArenaDuelState = {
        ...state,
        seats: {
          ...state.seats,
          [seatId]: { ...seat, graveyard: seat.graveyard.filter((_, i) => i !== pick.i) },
        },
      };
      return putCardOntoBattlefield(say(next, `Devolveu ${pick.d.name} do cemitério ao campo!`), seatId, pick.d.id);
    }
    case 'inferno-titan':
      return dealDividedDamage(say(state, '3 de dano divididos entre os alvos!'), seatId, card, 3, true);
    case 'fury-incarnation':
      return event === 'ETB'
        ? dealDividedDamage(say(state, '4 de dano divididos entre criaturas inimigas!'), seatId, card, 4, false)
        : null;
    case 'kroxa-flame-titan': {
      let next = state;
      for (const eid of getEnemySeatIds(next, seatId)) {
        const opp = next.seats[eid];
        const cheapest = opp.hand
          .map((h, i) => ({ i, d: CARDS_BY_ID.get(extractCardId(h)) }))
          .sort(
            (a, b) =>
              Number(a.d?.type === 'LAND') - Number(b.d?.type === 'LAND') ||
              (a.d?.cmc ?? 0) - (b.d?.cmc ?? 0)
          )[0];
        const nonland = Boolean(cheapest?.d && cheapest.d.type !== 'LAND');
        if (cheapest) {
          next = {
            ...next,
            seats: {
              ...next.seats,
              [eid]: {
                ...opp,
                hand: opp.hand.filter((_, i) => i !== cheapest.i),
                graveyard: [...opp.graveyard, extractCardId(opp.hand[cheapest.i])],
              },
            },
          };
        }
        if (!nonland) next = applyHpDelta(next, eid, -3, card.name);
      }
      next = say(next, 'Cada oponente descartou uma carta (ou perdeu 3 de vida)!');
      if (event === 'ETB' && !perm.escaped) {
        next = killArenaCreature(next, seatId, perm.instanceId, 'sacrificada: não escapou', false, false, true);
      }
      return checkArenaWinner(next);
    }
    case 'keldon-marauders': {
      if (event !== 'ETB') return null;
      const eid = getEnemySeatIds(state, seatId)[0];
      return eid ? checkArenaWinner(applyHpDelta(hurtPlayer(say(state, 'Causou 1 de dano ao entrar!'), eid, 1), eid, -1, card.name)) : state;
    }
    case 'craterhoof-behemoth': {
      if (event !== 'ETB') return null;
      const x = seat.battlefield.filter((p) => isPermanentCurrentlyCreature(state, p)).length;
      return say(
        {
          ...state,
          seats: {
            ...state.seats,
            [seatId]: {
              ...seat,
              battlefield: seat.battlefield.map((p) =>
                isPermanentCurrentlyCreature(state, p)
                  ? {
                      ...p,
                      tempPowerMod: p.tempPowerMod + x,
                      tempToughnessMod: p.tempToughnessMod + x,
                      tempKeywords: [...(p.tempKeywords ?? []), 'Trample'],
                    }
                  : p
              ),
            },
          },
        },
        `Suas criaturas ganharam Atropelar e +${x}/+${x} até o fim do turno!`
      );
    }
    case 'earthshaker-khenra': {
      if (event !== 'ETB') return null;
      const power = arenaGetEffectiveStats(state, perm).power;
      const best = pickEnemyPermanent(
        state,
        seatId,
        card,
        (p) =>
          isPermanentCurrentlyCreature(state, p) &&
          !p.tapped &&
          arenaGetEffectiveStats(state, p).power <= power
      );
      if (!best) return state;
      return say(
        setPermanent(state, best.eid, best.perm.instanceId, (p) => ({
          ...p,
          tempKeywords: [...(p.tempKeywords ?? []), "Can't Block"],
        })),
        `${best.perm.tokenName ?? getArenaPermanentCardDef(best.perm)?.name} não pode bloquear neste turno!`
      );
    }
    case 'rakdos-cackler-blade':
      return event === 'ETB'
        ? say(
            addCounterToPermanent(state, seatId, perm.instanceId, { plusOne: 1 }),
            'Desencadear: entrou com marcador +1/+1 (não pode bloquear).'
          )
        : null;
    case 'glorybringer': {
      if (event !== 'ATTACK') return null;
      const best = pickEnemyPermanent(state, seatId, card, (p, d) => {
        if (!isPermanentCurrentlyCreature(state, p)) return false;
        const types = `${getCanonicalCardData(d.id)?.typeLine ?? ''} ${p.tokenSubtype ?? ''}`;
        return !/dragon/i.test(types);
      });
      if (!best) return state;
      // Exerting is only worth the lost untap when the 4 damage actually kills something.
      if (arenaGetEffectiveStats(state, best.perm).toughness > 4) return state;
      return dealDamageToPermanent(
        say(
          addCounterToPermanent(state, seatId, perm.instanceId, { stun: 1 }),
          `Esforço: 4 de dano em ${best.perm.tokenName ?? getArenaPermanentCardDef(best.perm)?.name}!`
        ),
        best.eid,
        best.perm.instanceId,
        4,
        card.name
      );
    }
    case 'goldspan-dragon':
      return event === 'ATTACK'
        ? say(arenaCreateToken(state, seatId, 'TREASURE'), 'Criou um Tesouro ao atacar!')
        : null;
    case 'elder-gargaroth':
      return event === 'ATTACK'
        ? say(arenaCreateToken(state, seatId, 'BEAST'), 'Criou uma ficha de Besta 3/3!')
        : null;
    case 'boros-aurelia-vanguard': {
      if (event !== 'ATTACK') return null;
      const done = state.turnFlags.attackedThisTurn ?? [];
      if (done.includes(perm.instanceId)) return state;
      return say(
        {
          ...state,
          seats: {
            ...state.seats,
            [seatId]: {
              ...seat,
              battlefield: seat.battlefield.map((p) =>
                isPermanentCurrentlyCreature(state, p) ? { ...p, tapped: false } : p
              ),
            },
          },
          turnFlags: {
            ...state.turnFlags,
            extraCombatPending: true,
            attackedThisTurn: [...done, perm.instanceId],
          },
        },
        'Desvirou suas criaturas: haverá uma fase de combate adicional!'
      );
    }
    case 'questing-beast-perim':
    case 'azorius-sky-judge':
    case 'simic-hydroid-krasis':
      return state;
    case 'bo-staff-technician':
    case 'twin-tail-mechanic':
      return event === 'ETB' ? say(drawCards(state, seatId, 1), 'Comprou 1 carta!') : null;
    case 'primeval-titan':
      return event === 'ATTACK' && defenderSeatId
        ? say(arenaTutorBasicLands(state, seatId, 2, false), 'Buscou 2 terrenos ao atacar!')
        : null;
    default:
      return null;
  }
}

const COLOR_WORDS: Record<string, ManaColor> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** "When this creature dies" and "Whenever [another] creature [you control] dies" from Oracle text. */
function applyPrintedDeathTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  dead: ArenaPermanent
): ArenaDuelState {
  let next = state;
  const deadId = extractCardId(dead.cardId);
  const deadCard = getArenaPermanentCardDef(dead);
  const HANDLED = ['wurmcoil-engine-perim', 'dreadhorde-butcher', 'murderous-rider', 'thragtusk'];
  if (deadCard && !dead.isToken && !HANDLED.includes(deadId)) {
    const line = getFullOracleText(deadCard)
      .split('\n')
      .find((l) => /^when(?:ever)? (?:this creature|[^,]{2,40}) dies,/i.test(l) && !/^whenever an?(?:other)? /i.test(l));
    if (line) next = queueTrigger(next, seatId, deadCard, { effect: 'TEXT', source: dead, line, kind: 'DEATH' });
  }
  for (const sid of next.seatOrder) {
    const holder = next.seats[sid];
    if (holder.eliminated) continue;
    for (const p of [...holder.battlefield]) {
      if (p.isToken || p.instanceId === dead.instanceId) continue;
      const c = getArenaPermanentCardDef(p);
      if (!c) continue;
      if (c.id === 'luminous-broodmoth') {
        if (sid !== seatId || dead.isToken || dead.isCommander || arenaHasKeyword(dead, 'flying')) continue;
        next = queueTrigger(next, sid, c, { effect: 'RETURN_FLYING', source: p, subject: dead });
        continue;
      }
      const line = getFullOracleText(c)
        .split('\n')
        .find((l) => /^whenever an?(?:other)? (?:\w+ )?creature(?: you control)? dies,/i.test(l));
      const m = line?.match(/^whenever an?(?:other)? (\w+ )?creature( you control)? dies,/i);
      if (!line || !m || c.rulesId === 'WOTS_LILIANA_DREADHORDE') continue;
      if (m[2] && sid !== seatId) continue;
      const word = m[1]?.trim().toLowerCase();
      if (word === 'nontoken' ? dead.isToken : word && !deadCard?.colors.includes(COLOR_WORDS[word])) continue;
      next = queueTrigger(next, sid, c, { effect: 'TEXT', source: p, subject: dead, line, kind: 'DEATH' });
    }
  }
  return next;
}

/** Upkeep abilities read from the card text, plus Aether Vial, vanishing and "each upkeep". */
function applyPrintedUpkeepTriggers(state: ArenaDuelState, activeSeatId: SeatId): ArenaDuelState {
  let next = tickSuspended(state, activeSeatId);
  const HANDLED = ['dark-confidant', 'mana-crypt-relic', 'delver-of-secrets', 'dreadhorde-invasion'];
  for (const sid of next.seatOrder) {
    const s = next.seats[sid];
    if (s.eliminated) continue;
    for (const p of [...s.battlefield]) {
      if (p.isToken || next.winnerTeam) continue;
      const c = getArenaPermanentCardDef(p);
      if (!c || HANDLED.includes(c.id)) continue;
      const mine = sid === activeSeatId;
      if (mine && c.id === 'aether-vial-scanner') {
        const best = Math.max(
          0,
          ...next.seats[sid].hand.map((h) => {
            const d = CARDS_BY_ID.get(extractCardId(h));
            return d?.type === 'CREATURE' && !isPlaneswalkerCard(d) ? d.cmc : 0;
          })
        );
        if (p.counters.charge < Math.max(2, best)) {
          next = pushTrigger(
            addCounterToPermanent(next, sid, p.instanceId, { charge: 1 }),
            'UPKEEP',
            c.name,
            s.name,
            `Agora com ${p.counters.charge + 1} marcador(es) de carga.`
          );
        }
        continue;
      }
      if (mine && c.id === 'keldon-marauders') {
        next =
          p.counters.charge > 1
            ? addCounterToPermanent(next, sid, p.instanceId, { charge: -1 })
            : killArenaCreature(next, sid, p.instanceId, 'último marcador de tempo removido', false, false, true);
        continue;
      }
      const line = getFullOracleText(c)
        .split('\n')
        .find((l) =>
          mine ? /^at the beginning of (?:your|each) upkeep,/i.test(l) : /^at the beginning of each upkeep,/i.test(l)
        );
      if (line) next = creditedTo(next, sid, (s) => runTriggeredText(s, sid, p, c, line, 'UPKEEP'));
    }
  }
  return checkArenaWinner(next);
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
        next = applyHpDelta(next, seatId, -3, card.name);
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
  exactDeck?: boolean;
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
  const normalizedNpc = !params.isHuman && !params.exactDeck
    ? buildLegalNpcDeckForFormat(
        params.rawCardIds,
        params.mtgFormat ?? (params.enableCommanderZone ? 'COMMANDER' : 'LEGACY'),
        params.preferredCommanderId
      )
    : {
        deckCardIds: params.rawCardIds,
        commanderCardId: params.preferredCommanderId,
      };
  // The commander waits in the command zone, so a list that counts it among its cards gives it up here.
  const commanderAt = params.enableCommanderZone
    ? normalizedNpc.deckCardIds.findIndex((id) => extractCardId(id) === normalizedNpc.commanderCardId)
    : -1;
  if (commanderAt >= 0) normalizedNpc.deckCardIds = normalizedNpc.deckCardIds.filter((_, i) => i !== commanderAt);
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
  playerTokenArts,
  primaryOpponent,
  activeLocation,
  playerGearId,
  mode = 'FREE',
  rulesMode = 'OFFICIAL_MTG',
  mtgFormat,
  twoHeadedGiant = false,
  tableEffects,
  exactRivalDeck = false,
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
  const enableCommanderZone = isCommander40;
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
    : primaryOpponent.deckCardIds?.length
      ? primaryOpponent.deckCardIds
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
    exactDeck: exactRivalDeck,
    life: aiLife,
    mugic: effAiMugic,
    maxMugic: isOfficial ? 0 : Math.max(4, effAiMugic),
    creatureGearId: effAiGear,
    preferredCommanderId: opp1Custom ? opp1Custom.commanderCardId : primaryOpponent.commanderCardId,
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
    PLAYER: playerTokenArts ? { ...pBuilt.seat, tokenArts: playerTokenArts } : pBuilt.seat,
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
  const towerModifiers = (tableEffects && buildTableModifiers(tableEffects)) || undefined;

  if (towerModifiers && !requireCoinFlip) log.push(...tableRulesLog(towerModifiers, seats.PLAYER.name, seats.AI_1.name));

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
  playerTokenArts?: TokenChoices;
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
    startingLifeMode: params.startingLifeMode ?? 'STANDARD',
    playerCommanderId: params.playerCommanderId,
    playerDeckCardIds: params.playerDeckCardIds,
    playerTokenArts: params.playerTokenArts,
    primaryOpponent,
    activeLocation: location,
    playerGearId: params.playerGearId,
    mode: 'STORY',
    mtgFormat: 'LEGACY',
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

  for (const sid of finalized.seatOrder) finalized = beginWithLeylines(finalized, sid);
  const mods = finalized.towerModifiers;
  return {
    ...finalized,
    activeSeatId: starter,
    mulligan: {
      ...finalized.mulligan,
      status: 'DONE',
    },
    // Until now not even the log told what the rules of the table are.
    log: mods?.enabled ? [...finalized.log, ...tableRulesLog(mods, finalized.seats.PLAYER.name, finalized.seats.AI_1.name)] : finalized.log,
  };
}

/** "If this card is in your opening hand, you may begin the game with it on the battlefield." */
export function beginWithLeylines(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  if (state.rulesMode !== 'OFFICIAL_MTG') return state;
  let next = state;
  for (const handId of state.seats[seatId].hand) {
    const card = CARDS_BY_ID.get(extractCardId(handId));
    if (card && LUCKY_START.test(getFullOracleText(card)) && next.startingSeatId !== seatId && next.seats[seatId].hand.length > 1) {
      next = runOps(next, looseRun(seatId, card.id), [{ op: 'CAVERNS', handId }]);
      continue;
    }
    if (!card || !BEGINS_ON_TABLE.test(getFullOracleText(card))) continue;
    const seat = next.seats[seatId];
    const perm: ArenaPermanent = {
      instanceId: `ap_${seatId.toLowerCase()}_${next.nextInstanceSeq}`,
      cardId: card.id,
      controller: seatId,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    };
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: { ...next.seats, [seatId]: { ...seat, hand: seat.hand.filter((id) => id !== handId), battlefield: [...seat.battlefield, perm] } },
      log: [...next.log, `🌟 ${seat.name} começou o jogo com ${card.name} no campo de batalha.`],
    };
  }
  return next;
}
export const LUCKY_START = /(?:^|\n)If this card is in your opening hand and you're not the starting player, you may begin the game with [^.]+ on the battlefield with a luck counter on it\. If you do, exile a card from your hand\./i;
const BEGINS_ON_TABLE = /(?:^|\n)If this card is in your opening hand, you may begin the game with it on the battlefield\./i;

function tableRulesLog(mods: TowerMatchModifiersState, playerName: string, rivalName: string): string[] {
  const line = (who: string, m: TowerMatchModifiersState['slot1']) =>
    `🎲 [Efeito da mesa] ${who}: ${m.name} ${formatStars(m.rank)} [${m.kind === 'PULSE' ? 'Pulso' : 'Fixo'}] — ${m.effectText}`;
  return [
    line(playerName, mods.slot1),
    line(rivalName, mods.slot2),
    '⚡ [Anomalia selada] Dispara de surpresa entre os turnos 2 e 7, ou antes se alguém perder muita vida.',
  ];
}

/** The card's text with the Station levels this permanent has reached. */
const textInPlay = (card: CardDef, perm: ArenaPermanent): string => {
  const gained = reachedText(getCardRulesText(card) ?? '', perm.counters?.charge ?? 0);
  return gained ? `${getFullOracleText(card)}\n${gained}` : getFullOracleText(card);
};

/** Exploration, Azusa: more land drops for as long as the card is on the table. */
export const EXTRA_LANDS = /(?:^|\n)(You|Each player) may play (an additional land|two additional lands) (?:on|during) each of (?:your|their) turns\./i;

/** Land drops of the turn: one, plus the table effects of the tower (none under a full Solo Petrificado). */
export function arenaLandsAllowed(state: ArenaDuelState, seatId: SeatId): number {
  if (getSeatModifierRank(state.towerModifiers, seatId, 'N02', state.turn) === 3) return 0;
  const extra = state.seatOrder.reduce(
    (sum, sid) =>
      state.seats[sid].eliminated
        ? sum
        : sum +
          state.seats[sid].battlefield.reduce((n, p) => {
            const card = p.isToken ? undefined : getArenaPermanentCardDef(p);
            const m = card && textInPlay(card, p).match(EXTRA_LANDS);
            return m && (sid === seatId || /^each player/i.test(m[1])) ? n + (/two/i.test(m[2]) ? 2 : 1) : n;
          }, 0),
    0
  );
  return 1 + extra + getSeatModifierRank(state.towerModifiers, seatId, 'P01', state.turn) + (state.turnFlags.extraLandsBySeat?.[seatId] ?? 0);
}

/** How many creatures this seat may send in one combat (Fadiga de Marcha). */
export function arenaMaxAttackers(state: ArenaDuelState, seatId: SeatId): number {
  const rank = getSeatModifierRank(state.towerModifiers, seatId, 'N03', state.turn);
  return rank > 0 ? 4 - rank : Infinity;
}

/** Plays a land from the graveyard (Ramunap Excavator, Icetill Explorer). Unchanged state = refused. */
export function arenaPlayYardLand(state: ArenaDuelState, seatId: SeatId, cardId: string): ArenaDuelState {
  const seat = state.seats[seatId];
  const at = seat.graveyard.map((id) => extractCardId(id)).lastIndexOf(cardId);
  if (at < 0 || !yardLands(state, seatId).includes(cardId)) return state;
  const handId = `${cardId}#yard_${state.nextInstanceSeq}`;
  const staged = { ...state, seats: { ...state.seats, [seatId]: { ...seat, graveyard: seat.graveyard.filter((_, i) => i !== at), hand: [...seat.hand, handId] } } };
  const played = arenaPlayLand(staged, seatId, handId);
  return played === staged ? state : { ...played, log: [...played.log, `🪦 ${seat.name} jogou ${CARDS_BY_ID.get(cardId)?.name ?? 'um terreno'} do cemitério.`] };
}

export const canPlayYardLand = (state: ArenaDuelState, seatId: SeatId, cardId: string): boolean =>
  !state.winnerTeam &&
  state.activeSeatId === seatId &&
  state.stack.length === 0 &&
  (state.phase === 'MAIN_1' || state.phase === 'MAIN_2') &&
  state.seats[seatId].landsPlayedThisTurn < arenaLandsAllowed(state, seatId) &&
  yardLands(state, seatId).includes(cardId);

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
  if (seat.landsPlayedThisTurn >= arenaLandsAllowed(state, seatId)) return state;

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
  const landText = landEntryRule(state, seatId, card);
  const entersTapped =
    (isFastland && existingLands >= 3) ||
    (!isFastland && !isShockland && landText.tapped) ||
    (isShockland && !payShock) ||
    n02Rank > 0 ||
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
  if (n02Rank === 2 && nextState.seats[seatId].life > 1) {
    nextState = applyHpDelta(nextState, seatId, -1, 'Solo Petrificado');
  }
  if (!isShockland && !isFastland && landText.life > 0) {
    nextState = applyHpDelta(nextState, seatId, -landText.life, card.name);
  }
  const landCopy = state.rulesMode === 'OFFICIAL_MTG' && Boolean(getCardScripts(card).entersAsCopy);
  nextState = landCopy ? applyEtbTriggers(nextState, seatId, perm, card) : applyEntersWith(nextState, seatId, perm);
  nextState = noteEvent(nextState, { on: 'PLAYS_LAND', seatId, perm: lastKnown(nextState, seatId, perm) });
  if (!landCopy && state.rulesMode === 'OFFICIAL_MTG' && !card.rulesId.startsWith('LAND_ADD_')) {
    nextState = queueTrigger(nextState, seatId, card, { effect: 'ETB', source: perm });
  }
  return orderNewTriggers(state, checkArenaWinner(applyLandfallTriggers(nextState, seatId)));
}

/** The words of a condition as printed: creature types are told by their capital letter. */
const printedCase = (card: CardDef, lower: string): string => {
  const full = getFullOracleText(card);
  const at = full.toLowerCase().indexOf(lower);
  return at < 0 ? lower : full.slice(at, at + lower.length);
};

/** "This land enters tapped [unless ...]" / "you may pay N life" for any imported land. */
function landEntryRule(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef
): { tapped: boolean; life: number } {
  if (state.rulesMode !== 'OFFICIAL_MTG') return { tapped: false, life: 0 };
  const text = getFullOracleText(card).toLowerCase();
  const seat = state.seats[seatId];
  const pay = text.match(/you may pay (\d+) life\. if you don't, it enters(?: the battlefield)? tapped/);
  if (pay) {
    const cost = Number.parseInt(pay[1], 10);
    return seat.life > cost ? { tapped: false, life: cost } : { tapped: true, life: 0 };
  }
  const shown = text.match(/you may reveal an? (.+?) card from your hand\. if you don't, [^.]*enters(?: the battlefield)? tapped/);
  if (shown) {
    const wanted = parseCardFilter(printedCase(card, shown[1]).replace(/ or an? /i, ' or '));
    return { tapped: Boolean(wanted) && !seat.hand.some((id) => extractCardId(id) !== card.id && matchesCardFilter(id, wanted!)), life: 0 };
  }
  const line = text.split('\n').find((l) => /enters(?: the battlefield)? tapped/.test(l));
  if (!line) return { tapped: false, life: 0 };
  const unless = line.match(/unless (.+?)\.?$/)?.[1];
  const when = line.match(/^if (.+?), [^,]*enters(?: the battlefield)? tapped\.?$/)?.[1];
  const asked = (unless ?? when) && readCondition(printedCase(card, (unless ?? when)!));
  if (asked && !/basic lands?|opponents$|other lands/.test(unless ?? '')) return { tapped: holds(state, looseRun(seatId, card.id), asked) === Boolean(when), life: 0 };
  if (!unless) return { tapped: true, life: 0 };
  const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
  const lands = seat.battlefield
    .map((p) => getArenaPermanentCardDef(p))
    .filter((d): d is CardDef => d?.type === 'LAND');
  let met = false;
  const orFewer = unless.match(/you control (\w+) or fewer other lands/);
  const orMore = unless.match(/you control (\w+) or more other lands/);
  if (orFewer) met = lands.length <= (words[orFewer[1]] ?? 2);
  else if (orMore) met = lands.length >= (words[orMore[1]] ?? 2);
  else if (/two or more opponents/.test(unless)) met = getEnemySeatIds(state, seatId).length >= 2;
  else if (/your opponents control eight or more lands/.test(unless)) {
    met = getEnemySeatIds(state, seatId).reduce((n, sid) => n + state.seats[sid].battlefield.filter((p) => getArenaPermanentCardDef(p)?.type === 'LAND').length, 0) >= 8;
  }
  else if (/basic lands?/.test(unless)) {
    const basics = lands.filter((d) => /^(plains|island|swamp|mountain|forest)$/.test(d.id)).length;
    met = basics >= (words[unless.match(/you control (\w+)/)?.[1] ?? 'a'] ?? 1);
  } else if (/you control an? /.test(unless)) {
    const typeText = (d: CardDef) =>
      `${d.id} ${getCanonicalCardData(d.id)?.typeLine ?? getDynamicCardRecord(d.id)?.typeLine ?? ''}`.toLowerCase();
    met = ['plains', 'island', 'swamp', 'mountain', 'forest'].some(
      (b) => unless.includes(b) && lands.some((d) => typeText(d).includes(b))
    );
  } else met = true; // Unknown condition: never punish the player for it.
  return { tapped: !met, life: 0 };
}

function applyLandfallTriggers(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  if (state.rulesMode !== 'OFFICIAL_MTG') return state;
  let next = state;
  for (const perm of [...state.seats[seatId].battlefield]) {
    const card = getArenaPermanentCardDef(perm);
    if (!card || perm.isToken) continue;
    const line = getFullOracleText(card)
      .split('\n')
      .find((l) => /whenever a land (?:you control enters|enters(?: the battlefield)? under your control)/i.test(l));
    if (!line) continue;
    next = queueTrigger(next, seatId, card, { effect: 'TEXT', source: perm, line, kind: 'ETB' });
  }
  return next;
}

/** Words that make a trigger conditional or variable: those are never auto-resolved from text. */
const TRIGGER_UNSUPPORTED =
  /\b(?:if|unless|may pay|where x|equal to|for each|instead|loses the game|copy|each player|choose one)\b/i;

/**
 * Resolves "When/Whenever/At ..., <effect>" straight from the Oracle text. Only plain effects
 * the action parser fully understands are run; anything conditional is left to a card script.
 */
function runTriggeredText(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef,
  line: string,
  kind: TriggerKind
): ArenaDuelState {
  const effect = line.replace(/^[^,]*,\s*/, '').replace(/\([^)]*\)/g, '').trim();
  if (/^draw a card\. then if this is the first time this ability has resolved this turn, reveal cards/i.test(effect)) {
    const drawn = drawCards(
      pushTrigger(state, kind, card.name, state.seats[seatId].name, 'Comprou 1 carta.', { seatId, sourcePermId: perm.instanceId }),
      seatId,
      1
    );
    if (state.turnFlags.resolvedOnce?.includes(perm.instanceId)) return drawn;
    return revealUntil(
      { ...drawn, turnFlags: { ...drawn.turnFlags, resolvedOnce: [...(drawn.turnFlags.resolvedOnce ?? []), perm.instanceId] } },
      seatId,
      effect,
      1,
      card.name
    );
  }
  if (!effect || TRIGGER_UNSUPPORTED.test(effect)) return state;
  const seat = state.seats[seatId];
  const self = `(?:this creature|this artifact|this enchantment|it|${card.name
    .split(/,| \/\//)[0]
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`;
  const announce = (s: ArenaDuelState, text: string) =>
    pushTrigger(s, kind, card.name, seat.name, text, { seatId, sourcePermId: perm.instanceId });

  const counter = effect.match(
    new RegExp(`^(?:you may )?put (a|an|one|two|three) \\+1/\\+1 counters? on ${self}\\.?$`, 'i')
  );
  if (counter) {
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[counter[1].toLowerCase()] ?? 1;
    return announce(
      addCounterToPermanent(state, seatId, perm.instanceId, { plusOne: n }),
      `Ganhou ${n} marcador(es) +1/+1!`
    );
  }
  const selfPump = effect.match(
    new RegExp(`^${self} gets \\+(\\d+)/\\+(\\d+) until end of turn\\.?$`, 'i')
  );
  if (selfPump) {
    const dp = Number.parseInt(selfPump[1], 10);
    const dt = Number.parseInt(selfPump[2], 10);
    return announce(
      setPermanent(state, seatId, perm.instanceId, (p) => ({
        ...p,
        tempPowerMod: p.tempPowerMod + dp,
        tempToughnessMod: p.tempToughnessMod + dt,
      })),
      `Ganhou +${dp}/+${dt} até o fim do turno!`
    );
  }
  const eachOpp = effect.match(
    /(?:deals (\d+) damage to each opponent|each opponent loses (\d+) life)(?:[^.]*?you gain (\d+) life)?/i
  );
  if (eachOpp) {
    const dmg = Number.parseInt(eachOpp[1] ?? eachOpp[2], 10);
    let next = state;
    for (const eid of getEnemySeatIds(next, seatId)) next = eachOpp[1] ? burnPlayer(next, seatId, eid, dmg, card.id, card.name).state : applyHpDelta(next, eid, -dmg, card.name);
    if (eachOpp[3]) next = applyHpDelta(next, seatId, Number.parseInt(eachOpp[3], 10), card.name);
    return announce(next, `${dmg} de dano/perda de vida em cada oponente!`);
  }
  if (/investigate|create a clue token/i.test(effect)) {
    return announce(arenaCreateToken(state, seatId, 'CLUE'), 'Investigou: criou uma ficha de Pista!');
  }
  const loseLife = effect.match(/you lose (\d+) life/i);
  const actions = parseOracleActionsFromText(effect);
  if (actions.length === 0 && !loseLife) return state;
  let next = announce(state, 'habilidade desencadeada!');
  if (loseLife) next = applyHpDelta(next, seatId, -Number.parseInt(loseLife[1], 10), card.name);
  return executeOracleActions(next, seatId, card, actions, {
    sourcePermId: perm.instanceId,
    labelPrefix: `[${card.name}]`,
  });
}

const WUBRG_ORDER: ManaColor[] = ['W', 'U', 'B', 'R', 'G'];

/**
 * Returns the exact list of mana colors a card can legally produce when tapped for mana.
 * Handles basic lands, dual/shock/fast/surveil/verge lands, dynamic Scryfall lands
 * (even if cached earlier with colors=['C']), and any-color mana sources.
 */
/** "{1}, {T}: Add {W}{U}" (Signets) and "{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}": mana in, two mana out. */
export interface ManaFilter {
  /** Colors that may pay; every kind for a generic cost. */
  pays: ManaColor[];
  outputs: ManaColor[][];
}

/** Convoke (CR 702.51) taps creatures and Improvise (CR 702.126) artifacts to pay for a spell. */
export function getPayHelper(card: CardDef): 'CONVOKE' | 'IMPROVISE' | undefined {
  if (card.regionTag === 'COST' || !/convoke|improvise/i.test(getFullOracleText(card))) return undefined;
  const text = stripReminder(getFullOracleText(card));
  return /^(?:.*, )?convoke\b/im.test(text) ? 'CONVOKE' : /^(?:.*, )?improvise\b/im.test(text) ? 'IMPROVISE' : undefined;
}

export interface ManaFilterUse {
  /** Tapped for Convoke or Improvise: any untapped permanent pays one mana. */
  helps?: true;
  /** Picked automatically when absent, tapping another source if the pool can't pay. */
  pay?: ManaColor;
  out: ManaColor[];
}

export function getManaFilter(card: CardDef): ManaFilter | null {
  const m = getFullOracleText(card).match(/(?:^|\n)\{(1|[WUBRG]\/[WUBRG])\}, \{T\}: Add ([^.\n]+)\./);
  if (!m) return null;
  const outputs = m[2]
    .split(/,| or /)
    .map((part) => [...part.matchAll(/\{([WUBRGC])\}/g)].map((x) => x[1] as ManaColor))
    .filter((out) => out.length > 0);
  if (outputs.length === 0) return null;
  return { pays: m[1] === '1' ? ALL_MANA : (m[1].split('/') as ManaColor[]), outputs };
}

/** Also taps for {C} at no cost: filter lands, Talismans and pain lands. */
const tapsForColorless = (card: CardDef): boolean => /(?:^|\n)\{T\}: Add \{C\}\./.test(getFullOracleText(card));

/** Talismans and pain lands: their colored mana costs 1 damage. */
export const coloredManaHurts = (card: CardDef): boolean =>
  /\{T\}: Add [^\n]*\. (?:This \w+|~) deals 1 damage to you\./.test(getFullOracleText(card));

/** An untapped source with no cost that can pay for a filter, least flexible first. */
function findFilterFeeder(state: ArenaDuelState, perm: ArenaPermanent, filter: ManaFilter) {
  return state.seats[perm.controller].battlefield
    .flatMap((p) => {
      const card = getArenaPermanentCardDef(p);
      if (!card || p.instanceId === perm.instanceId || p.tapped || getManaFilter(card)) return [];
      if (card.type === 'CREATURE' || card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR' || !arenaCanTapMana(state, p)) return [];
      const colors = manaColorsOf(state, p);
      const color = colors.find((c) => filter.pays.includes(c));
      return color ? [{ permId: p.instanceId, color, options: colors.length }] : [];
    })
    .sort((a, b) => a.options - b.options)[0];
}

/** Pairs of mana a filter land can give right now; none when nothing can pay for it. */
export function getFilterOutputs(state: ArenaDuelState, perm: ArenaPermanent): ManaColor[][] {
  const card = getArenaPermanentCardDef(perm);
  const filter = card && getManaFilter(card);
  if (!filter) return [];
  const pool = state.seats[perm.controller].manaPool;
  return filter.pays.some((c) => pool[c] > 0) || findFilterFeeder(state, perm, filter) ? filter.outputs : [];
}

/** "{T}, Sacrifice this artifact: Add one mana of any color": made once, and the card is gone. */
interface LastMana {
  /** What it still makes just by tapping. */
  free: ManaColor[];
  /** Mana of the sacrifice for each color, when there is no other way to tap it. */
  gives: (color: ManaColor) => ManaColor[];
  colors: ManaColor[];
}
const LAST_MANA = new Map<string, LastMana | null>();
function lastMana(card: CardDef): LastMana | null {
  const known = LAST_MANA.get(card.id);
  if (known !== undefined) return known;
  const text = getDynamicCardRecord(card.id)?.oracleText;
  const m = text ? stripReminder(text).match(/^\{T\}, Sacrifice this (?:land|artifact|creature|enchantment): Add (?:((?:\{[WUBRGC]\})+)|(one|two|three) mana of any (?:one )?color)\./im) : null;
  let out: LastMana | null = null;
  if (m) {
    const plain = [...stripReminder(text!).matchAll(/^\{T\}: Add ([^.\n]+)/gim)].map((l) => l[1]).join();
    const free = /any (?:one )?color/i.test(plain) ? [...WUBRG_ORDER] : ([...WUBRG_ORDER, 'C'] as ManaColor[]).filter((c) => plain.includes(`{${c}}`));
    const symbols = [...(m[1] ?? '').matchAll(/\{(.)\}/g)].map((s) => s[1] as ManaColor);
    const n = { one: 1, two: 2, three: 3 }[(m[2] ?? 'one').toLowerCase()] ?? 1;
    out = { free, colors: symbols.length > 0 ? [...new Set(symbols)] : [...WUBRG_ORDER], gives: (c) => (symbols.length > 0 ? symbols : Array.from({ length: n }, () => c)) };
  }
  LAST_MANA.set(card.id, out);
  return out;
}
/** The sacrifice is its only mana, so tapping it for mana is that. A land with a mana of its own keeps the two apart. */
export const givesItself = (card: CardDef): LastMana | null => {
  const last = lastMana(card);
  return last && last.free.length === 0 && card.type !== 'LAND' ? last : null;
};

/** "Sacrifice a creature: Add {C}{C}" and nothing about {T}: the card itself never taps for mana. */
function makesManaWithoutTapping(card: CardDef): boolean {
  const text = getDynamicCardRecord(card.id)?.oracleText;
  if (!text) return false;
  const costs = [...text.matchAll(/^([^":\n(]+): Add /gim)].map((m) => m[1]);
  return costs.length > 0 && !costs.some((c) => /\{T\}/i.test(c)) && !/\{T\}[^:\n]*: [^\n]*\badd\b/i.test(text);
}

export function getProducibleManaColors(
  card: CardDef,
  perm?: ArenaPermanent
): ManaColor[] {
  if (card.type !== 'LAND' && makesManaWithoutTapping(card)) return [];
  if (perm && !perm.isToken && /one mana of any of the exiled card's colors/i.test(getDynamicCardRecord(card.id)?.oracleText ?? '')) {
    const kept = perm.imprinted && CARDS_BY_ID.get(perm.imprinted.cardId);
    return kept ? WUBRG_ORDER.filter((c) => kept.colors.includes(c)) : [];
  }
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
      const own = card.type === 'CREATURE' ? tapManaOfCreature(getDynamicCardRecord(card.id)?.oracleText ?? '') : null;
      if (own) return own;
      const explicitWubrg = WUBRG_ORDER.filter((c) => card.colors.includes(c));
      if (explicitWubrg.length >= 1 && tapsForColorless(card) && (getManaFilter(card) || coloredManaHurts(card))) {
        return ['C', ...explicitWubrg];
      }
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
      if (/mana of any (?:one )?color/i.test(getFullOracleText(card))) {
        return ['W', 'U', 'B', 'R', 'G'];
      }
      if (card.colors.length === 1 && card.colors[0] === 'C') return ['C'];
      return ['W', 'U', 'B', 'R', 'G'];
    }
    default:
      return [];
  }
}

/** What the mana of this color from this permanent is for, when it can't pay for everything. */
export function manaLabel(state: ArenaDuelState, perm: ArenaPermanent, color: ManaColor): ReturnType<typeof onlyFor> {
  const card = getArenaPermanentCardDef(perm);
  if (!card || state.rulesMode !== 'OFFICIAL_MTG' || (perm.addedTypes ?? []).some((t) => LAND_COLOR[t] === color)) return undefined;
  const text = stripReminder(getCardRulesText(card));
  if (NOT_GENERIC_LINE.test(text)) return { only: NOT_GENERIC };
  return /spend this mana only/i.test(text) ? onlyFor(text.replace(/^\{T\}, Sacrifice [^:\n]+: Add/gim, '{T}: Add'), color, { type: perm.chosenType, color: perm.chosenColor }) : undefined;
}

/** Colors this permanent can make now: the printed ones and what the table adds to it. */
export function manaColorsOf(state: ArenaDuelState, perm: ArenaPermanent): ManaColor[] {
  const own = ownManaColors(state, perm);
  return own.length > 0 ? manaInstead(state, perm)?.adds ?? own : own;
}

function ownManaColors(state: ArenaDuelState, perm: ArenaPermanent): ManaColor[] {
  const card = getArenaPermanentCardDef(perm);
  if (!card) return [];
  const oracle = getFullOracleText(card);
  // What the lands of the table could make now; those that ask the same thing don't count each other.
  const could = oracle.match(LANDS_COULD);
  if (could) {
    const from = /you control/i.test(could[2]) ? [perm.controller] : getEnemySeatIds(state, perm.controller);
    const made = new Set(from.flatMap((sid) => state.seats[sid].battlefield.filter((p) => p.instanceId !== perm.instanceId && getArenaPermanentCardDef(p)?.type === 'LAND' && !LANDS_COULD.test(getFullOracleText(getArenaPermanentCardDef(p)!))).flatMap((p) => manaColorsOf(state, p))));
    return tableMana(state, perm, [...WUBRG_ORDER, 'C' as const].filter((c) => made.has(c) && (c !== 'C' || /type/i.test(could[1]))));
  }
  if (getCardScripts(card).choosesColor && /mana of the chosen color/i.test(oracle)) {
    const made = new Set<ManaColor>();
    for (const [, what] of stripReminder(oracle).matchAll(/^\{T\}: Add ([^.\n]+)\.$/gm)) {
      for (const [, c] of what.matchAll(/\{([WUBRGC])\}/g)) made.add(c as ManaColor);
      if (/one mana of the chosen color/i.test(what) && perm.chosenColor) made.add(perm.chosenColor);
    }
    return tableMana(state, perm, [...made]);
  }
  // Gemstone Caverns: colourless until it has a luck counter.
  if (LUCKY_LAND.test(oracle)) return tableMana(state, perm, perm.counters.charge > 0 ? [...WUBRG_ORDER] : ['C']);
  // "Max speed — {T}: Add {R}{R}" and nothing else to tap for.
  if (/^max speed — \{T\}: Add/im.test(oracle) && !/^\{T\}: Add/m.test(oracle) && speedOf(state, perm.controller) < 4) return tableMana(state, perm, []);
  const last = perm.isToken ? null : lastMana(card);
  const printed = perm.isToken && perm.cardId === 'token-land-any' ? [...WUBRG_ORDER] : getCardScripts(card).choosesLandType ? [] : last ? (givesItself(card)?.colors ?? last.free) : getProducibleManaColors(card, perm);
  const added = (perm.addedTypes ?? []).flatMap((t) => LAND_COLOR[t] ?? []).filter((c) => !printed.includes(c));
  return tableMana(state, perm, added.length > 0 ? [...printed, ...added] : printed);
}

const LUCKY_LAND = /^\{T\}: Add \{C\}\. If [^,]+ has a luck counter on it, instead add one mana of any color\.$/im;
const LAND_COLOR: Record<string, ManaColor> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
const MANA_WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };

/** What one tap for `color` gives: "{G}{G}{G}", "{G}{W}", "{G} for each Elf you control", "three mana of any one color". */
export function manaYield(state: ArenaDuelState, perm: ArenaPermanent, color: ManaColor): ManaColor[] {
  const card = getArenaPermanentCardDef(perm);
  if (!card || perm.isToken || getManaFilter(card)) return [color];
  const last = givesItself(card);
  if (last) return last.gives(color);
  if (perm.imprinted && /if a card is exiled with [^,]+, add \{C\}\{C\} instead/i.test(getFullOracleText(card))) return ['C', 'C'];
  if (perm.counters.plusOne > 0 && getFullOracleText(card).match(LANDS_COULD)?.[3]) return [color, color, color];
  let best: ManaColor[] = [color];
  const manaText = stripReminder(getFullOracleText(card));
  for (const m of manaText.matchAll(/(?:^|\n)\{T\}: Add (?:((?:\{[WUBRGC]\})+)(?: for each ([^.\n]+?)| or \{[WUBRGC]\}[^.\n]*)?|(two|three|four|five) mana (?:of any one color|in any combination of colors))\.(?=$|\n| (?:~|This \w+) deals 1 damage to you| Activate only if you have max speed\.| Spend this mana only | This mana can't be spent )/gi)) {
    if (/^ Activate only if you have max speed/.test(manaText.slice((m.index ?? 0) + m[0].length)) && speedOf(state, perm.controller) < 4) continue;
    const symbols = [...(m[1] ?? '').matchAll(/\{(.)\}/g)].map((s) => s[1].toUpperCase() as ManaColor);
    if (m[1] && !symbols.includes(color)) continue;
    if (/ or \{/.test(m[0])) continue;
    const each = m[2] ? readAmount(`the number of ${nameSourceAsTilde(card, m[2])}`) : 1;
    if (each === null) continue;
    const made = m[3]
      ? Array.from({ length: MANA_WORDS[m[3].toLowerCase()] }, () => color)
      : Array.from({ length: m[2] ? amountOf(state, looseRun(perm.controller, card.id, perm.instanceId), each) : 1 }, () => symbols).flat();
    if (m[2] || made.length > best.length) best = made;
  }
  return best;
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

/** Taps a permanent for mana, with whatever else the table adds to it (Wild Growth, Mirari's Wake). */
export function arenaTapMana(
  state: ArenaDuelState,
  seatId: SeatId,
  permanentInstanceId: string,
  chosenColor?: ManaColor,
  filterUse?: ManaFilterUse
): ArenaDuelState {
  if (filterUse?.helps) {
    const { manaPool, battlefield } = state.seats[seatId];
    const helper = battlefield.find((p) => p.instanceId === permanentInstanceId && !p.tapped);
    if (!helper || !chosenColor) return state;
    const paid = setPermanent(state, seatId, permanentInstanceId, (p) => ({ ...p, tapped: true }));
    return {
      ...paid,
      seats: { ...paid.seats, [seatId]: { ...paid.seats[seatId], manaPool: { ...manaPool, [chosenColor]: manaPool[chosenColor] + 1 }, helpers: [...(paid.seats[seatId].helpers ?? []), permanentInstanceId] } },
      log: [...paid.log, `🤝 ${state.seats[seatId].name} virou ${helper.tokenName ?? getArenaPermanentCardDef(helper)?.name ?? 'uma permanente'} para ajudar a pagar.`],
    };
  }
  const next = tapForMana(state, seatId, permanentInstanceId, chosenColor, filterUse);
  return next === state ? state : addManaBonus(state, next, seatId, permanentInstanceId);
}

/** What the table adds to mana that was just made, and the damage that comes with it. */
function manaExtras(state: ArenaDuelState, seatId: SeatId, tapped: ArenaPermanent, made: ManaColor[]): { extra: ManaColor[]; hurts: Array<{ by: string; amount: number }> } {
  const extra: ManaColor[] = [];
  const hurts: Array<{ by: string; amount: number }> = [];
  if (made.length === 0) return { extra, hurts };
  // "Twice as much of that mana instead": the extra ones are added to it afterwards.
  const times = manaTimes(state, tapped);
  for (let i = 1; i < times; i += 1) extra.push(...made);
  const add = (sid: SeatId, bonus: ManaBonus, holder?: ArenaPermanent) => {
    const hit =
      bonus.source === 'ENCHANTED'
        ? holder?.attachedToPermId === tapped.instanceId
        : (sid === seatId || bonus.anyone === true) && matchesPermFilter(state, sid, tapped, bonus.source, holder?.instanceId ?? '');
    if (!hit) return;
    const wanted = bonus.made === 'CHOSEN' ? holder?.chosenColor : bonus.made;
    if (bonus.made && !(wanted && made.includes(wanted))) return;
    if (bonus.adds === 'CHOSEN' && !holder?.chosenColor) return;
    if (bonus.sameName && !(holder?.imprinted && getArenaPermanentCardDef(tapped)?.name === CARDS_BY_ID.get(extractCardId(holder.imprinted.cardId))?.name)) return;
    const run = looseRun(sid, holder ? extractCardId(holder.cardId) : '', holder?.instanceId);
    if (bonus.condition && !holds(state, run, bonus.condition)) return;
    const one: ManaColor[] =
      bonus.adds === 'CHOSEN' ? [holder!.chosenColor!]
        : bonus.adds === 'SAME' ? [made[0]]
          : bonus.adds === 'ANY' ? [made.find((c) => c !== 'C') ?? pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], state.seats[seatId])]
            : bonus.adds;
    const n = bonus.times === undefined ? 1 : amountOf(state, run, bonus.times);
    for (let i = 0; i < n; i += 1) extra.push(...one);
    if (bonus.hurts && holder) hurts.push({ by: getArenaPermanentCardDef(holder)?.name ?? '', amount: bonus.hurts });
  };
  for (const sid of state.seatOrder) {
    for (const holder of state.seats[sid].battlefield) {
      const card = getArenaPermanentCardDef(holder);
      for (const bonus of card ? getCardScripts(card).manaBonus : []) add(sid, bonus, holder);
    }
  }
  for (const { seatId: sid, line } of state.turnFlags.manaBonus ?? []) {
    const bonus = readManaBonus(line);
    if (bonus) add(sid, bonus);
  }
  return { extra, hurts };
}

function addManaBonus(before: ArenaDuelState, after: ArenaDuelState, seatId: SeatId, permId: string): ArenaDuelState {
  const tapped = before.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  const [was, now] = [before.seats[seatId].manaPool, after.seats[seatId].manaPool];
  const made = ALL_MANA.flatMap((c) => Array.from({ length: Math.max(0, now[c] - was[c]) }, () => c));
  if (!tapped || made.length === 0) return after;
  const { extra, hurts } = manaExtras(before, seatId, tapped, made);
  let next = after;
  if (extra.length > 0) {
    const pool = { ...now };
    for (const c of extra) pool[c] += 1;
    next = {
      ...next,
      seats: { ...next.seats, [seatId]: { ...next.seats[seatId], manaPool: pool } },
      log: [...next.log, `✨ Mana adicional: ${extra.map((c) => `{${c}}`).join('')}.`],
    };
  }
  for (const { by, amount } of hurts) next = checkArenaWinner(applyHpDelta(next, seatId, -amount, by));
  // Manabarbs, Price of Glory: noted now, on the stack after what is being paid for.
  return watchesManaTaps(before) ? noteEvent(next, { on: 'TAPPED_FOR_MANA', seatId, perm: lastKnown(next, seatId, next.seats[seatId].battlefield.find((p) => p.instanceId === permId) ?? tapped) }) : next;
}

const manaTapTriggers = (state: ArenaDuelState) =>
  state.seatOrder.flatMap((sid) =>
    state.seats[sid].battlefield.flatMap((holder) => {
      const card = getArenaPermanentCardDef(holder);
      return (card ? getCardScripts(card).triggers : []).flatMap((t) => t.events.flatMap((e) => (e.on === 'TAPPED_FOR_MANA' ? [{ sid, holder, trigger: t, event: e }] : [])));
    })
  );
const watchesManaTaps = (state: ArenaDuelState): boolean => manaTapTriggers(state).length > 0;

/** Mana this permanent really gives when tapped for one color, table included. */
export const manaGiven = (state: ArenaDuelState, perm: ArenaPermanent, color: ManaColor): ManaColor[] => {
  const made = manaMade(state, perm, color);
  return [...made, ...manaExtras(state, perm.controller, perm, made).extra];
};

/** Life lost for tapping it for mana (Manabarbs, Overabundance). */
export const manaPain = (state: ArenaDuelState, perm: ArenaPermanent): number => {
  const seatId = perm.controller;
  const now = manaExtras(state, seatId, perm, ['C']).hurts.reduce((n, h) => n + h.amount, 0);
  return manaTapTriggers(state).reduce((n, { sid, holder, trigger, event }) => {
    const about = 'filter' in event.what && matchesPermFilter(state, sid, perm, event.what.filter, holder.instanceId);
    const hits = trigger.script.ops.reduce((k, op) => k + (op.op === 'DAMAGE' && op.to === 'EVENT' && typeof op.amount === 'number' ? op.amount : 0), 0);
    return about ? n + hits : n;
  }, now);
};

/** What it makes by itself, unless the table says it makes something else. */
function manaMade(state: ArenaDuelState, perm: ArenaPermanent, color: ManaColor): ManaColor[] {
  const swap = manaInstead(state, perm);
  if (!swap) return manaYield(state, perm, color);
  const most = swap.one ? 1 : Math.max(0, ...ownManaColors(state, perm).map((c) => manaYield(state, perm, c).length));
  return Array.from({ length: most }, () => color);
}

function tapForMana(
  state: ArenaDuelState,
  seatId: SeatId,
  permanentInstanceId: string,
  chosenColor?: ManaColor,
  /** Which mana goes in and comes out of a Signet or filter land; picked automatically when absent. */
  filterUse?: ManaFilterUse
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permanentInstanceId);
  if (!perm || !arenaCanTapMana(state, perm)) return state;
  const source = getArenaPermanentCardDef(perm);
  const filter = source && getManaFilter(source);
  if (filter && (filterUse || chosenColor !== 'C')) {
    const pay = filterUse?.pay ?? [...filter.pays].sort((a, b) => seat.manaPool[b] - seat.manaPool[a])[0];
    if (seat.manaPool[pay] <= 0) {
      const feeder = filterUse?.pay ? undefined : findFilterFeeder(state, perm, filter);
      if (feeder) {
        const fed = arenaTapMana(state, seatId, feeder.permId, feeder.color);
        return fed === state ? state : tapForMana(fed, seatId, permanentInstanceId, chosenColor, filterUse);
      }
      if (filterUse || !tapsForColorless(source)) return state;
      chosenColor = 'C';
    } else {
      const count = (o: ManaColor[]) => o.filter((c) => c === chosenColor).length;
      const out = filterUse?.out ??
        // The output with most of the color asked for: {B} means {B}{B}, not {W}{B}.
        [...filter.outputs].sort((a, b) => count(b) - count(a))[0];
      return tapManaFilter(state, seat, perm, source, pay, out);
    }
  }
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
      : CARDS_BY_ID.get(extractCardId(perm.cardId)) ?? getArenaPermanentCardDef(perm);
  if (!card) return state;

  // Types it gained ("is an Island in addition", a chosen basic type) make mana too.
  const producible = manaColorsOf(state, perm);
  if (producible.length === 0) return state;

  const drumCreatureId =
    card.id === 'springleaf-drum' ? pickDrumCreature(state, perm)?.instanceId : undefined;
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

  const swapped = manaInstead(state, perm);
  if (!swapped && card.rulesId === 'TAP_ADD_CC') {
    manaColor = 'C';
    // Mana Vault and the Monoliths make three.
    manaAmount = Math.max(2, manaYield(state, perm, 'C').length);
    nextPool.C += manaAmount;
    desc = '{C}'.repeat(manaAmount);
  } else if (
    !swapped &&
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
    const made = manaMade(state, perm, manaColor);
    if (!perm.isToken && givesItself(card)) sacrificed = true;
    // "{G} for each creature you control with defender" can be nothing at all.
    if (made.length === 0) return state;
    for (const c of made) nextPool[c] += 1;
    manaAmount = made.length;
    desc = made.map((c) => `{${c}}`).join('');
  }

  const label = manaLabel(state, perm, manaColor);
  const tapped = emitEvent(
    {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: label ? labelMana(seat.manaPool, nextPool, label) : nextPool,
          battlefield: sacrificed
            ? seat.battlefield.filter((p) => p.instanceId !== permanentInstanceId)
            : seat.battlefield.map((p) =>
                p.instanceId === permanentInstanceId || p.instanceId === drumCreatureId
                  ? { ...p, tapped: true }
                  : p
              ),
          graveyard: sacrificed ? [...seat.graveyard, card.id] : seat.graveyard,
        },
      },
      log: label ? [...logManaTap(state.log, seat.name, desc, card.name), `🔒 A mana de ${card.name} só paga o que a carta diz.`] : logManaTap(state.log, seat.name, desc, card.name),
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
  if (manaColor !== 'C' && coloredManaHurts(card) && !(swapped && tapsForColorless(card))) return checkArenaWinner(applyHpDelta(tapped, seatId, -1, card.name));
  // Noted, not put on the stack: what it triggers waits until the spell being paid for is cast (CR 603.3).
  return sacrificed ? noteEvent(tapped, { on: 'SACRIFICES', seatId, perm: lastKnown(state, seatId, perm) }) : tapped;
}

function tapManaFilter(
  state: ArenaDuelState,
  seat: ArenaSeatState,
  perm: ArenaPermanent,
  card: CardDef,
  pay: ManaColor,
  out: ManaColor[]
): ArenaDuelState {
  const manaPool = { ...seat.manaPool, [pay]: seat.manaPool[pay] - 1 };
  for (const c of out) manaPool[c] += 1;
  const made = out.map((c) => `{${c}}`).join('');
  return emitEvent(
    {
      ...state,
      seats: {
        ...state.seats,
        [perm.controller]: {
          ...seat,
          manaPool,
          battlefield: seat.battlefield.map((p) => (p === perm ? { ...p, tapped: true } : p)),
        },
      },
      log: [...state.log, `✨ ${seat.name} pagou {${pay}} e gerou ${made} com ${card.name}.`],
    },
    {
      type: 'TAP_LAND',
      seatId: perm.controller,
      sourcePermId: perm.instanceId,
      cardId: card.id,
      label: `${seat.name}: ${card.name} → ${made}`,
      popupText: `+${made.replace(/[{}]/g, '')}`,
      manaColor: out[0],
      manaAmount: out.length,
    }
  );
}

/** Consecutive mana taps of a seat share one line: the log is about plays, not about every land. */
function logManaTap(log: string[], seatName: string, made: string, source: string): string[] {
  const last = log[log.length - 1];
  const same = last?.startsWith(`✨ ${seatName} gerou `) && last.match(/^(✨ .+ gerou (?:\{\w+\})+)( com .+)\.$/);
  return same
    ? [...log.slice(0, -1), `${same[1]}${made}${same[2]}, ${source}.`]
    : [...log, `✨ ${seatName} gerou ${made} com ${source}.`];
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
      def.id === 'springleaf-drum' ||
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
  seatId: SeatId,
  castCard?: CardDef
): ArenaDuelState {
  let next = state;
  const seat = next.seats[seatId];
  const enemies = getEnemySeatIds(next, seatId);

  for (const perm of [...seat.battlefield]) {
    if (next.winnerTeam) break;
    const c = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!c) continue;

    if (castCard && castCard.type !== 'CREATURE' && !perm.isToken) {
      const line = getFullOracleText(c)
        .split('\n')
        .find((l) => /^(?:magecraft — )?whenever you cast (?:or copy )?an? /i.test(l));
      const what = line?.match(/whenever you cast (?:or copy )?an? ([a-z, ]*?)\s*spell/i)?.[1]?.toLowerCase();
      const matches =
        what !== undefined &&
        (what === '' ||
          what.split(/,|\bor\b/).some((w) => w.trim() && spellMatchesCostFilter(castCard, w.trim())));
      if (line && matches) next = runTriggeredText(next, seatId, perm, c, line, 'CAST');
    }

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
          applyHpDelta(hurtPlayer(next, targetId, 1), targetId, -1, 'Chandra (cast)'),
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
    const eidolons = seat.battlefield.filter((p) => {
      const c = getArenaPermanentCardDef(p);
      if (!c) return false;
      return (
        c.id === 'eidolon-great-revel' ||
        c.name.toLowerCase().trim() === 'eidolon of the great revel'
      );
    });
    const mv = castCard.cmc;
    if (mv > 3) continue;
    for (const eidolonPerm of eidolons) {
    const eidolonCard = getArenaPermanentCardDef(eidolonPerm);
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
  }
  return next;
}

/** Every "whenever a spell is cast" trigger; shared by hand, command zone and graveyard casts. */
export function applyAllCastTriggers(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  nextCastCount: number,
  stackId = state.stack.findLast((s) => s.kind !== 'ABILITY' && s.controller === seatId)?.id
): ArenaDuelState {
  let next = noteEvent(state, { on: 'CAST', seatId, cardId: card.id, stackId, nth: nextCastCount });
  // Cast triggers fire for ANY non-creature spell (Prowess: Instant, Sorcery, Artifact, Enchantment)
  if (card.type !== 'CREATURE' || isPlaneswalkerCard(card)) {
    next = applySpellCastTriggers(next, seatId, card);
  }

  const castExile = getFullOracleText(card).match(/when you cast this spell, exile (two )?target (?:permanent|nonland permanent)s?/i);
  if (castExile) {
    const picked: string[] = [];
    for (let i = 0; i < (castExile[1] ? 2 : 1); i += 1) {
      const pick = pickEnemyPermanent(next, seatId, card, (p) => !picked.includes(p.instanceId));
      if (!pick) break;
      picked.push(pick.perm.instanceId);
      const source: ArenaPermanent = {
        instanceId: `cast_${next.nextInstanceSeq}`,
        cardId: card.id,
        controller: seatId,
        tapped: false,
        summoningSickness: false,
        tempPowerMod: 0,
        tempToughnessMod: 0,
        counters: emptyCounters(),
      };
      next = pushAbility(
        next,
        { controller: seatId, card, target: { seatId: pick.eid, permanentId: pick.perm.instanceId }, label: TRIGGER_LABEL.CAST_EXILE },
        { type: 'TRIGGER', sourcePermId: source.instanceId, trigger: { effect: 'CAST_EXILE', source } }
      );
    }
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
        next = drawCards(next, sid, 1);
        let updatedSeat = next.seats[sid];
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

  return fireScriptEvents(checkArenaWinner(next));
}

/** Printed restrictions of counterspells ("noncreature", "unless its controller pays {N}"). */
function getCounterRestriction(card: CardDef, text = getFullOracleText(card)) {
  const low = text.toLowerCase();
  const filter = low.match(/counter target ([a-z, ]*?)\s*spell/)?.[1]?.trim() ?? '';
  const pay = low.match(/unless its controller pays \{(\d+)\}/)?.[1];
  return { filter, pay: pay ? Number.parseInt(pay, 10) : 0 };
}

/** Consumes matching "next spell you cast this turn can't be countered" shields for this spell. */
export function consumeSafeSpellShield(
  turnFlags: ArenaDuelState['turnFlags'],
  seatId: SeatId,
  cardId: string
): { safe: boolean; turnFlags: ArenaDuelState['turnFlags'] } {
  const list = turnFlags.nextSafeSpellsBySeat?.[seatId];
  if (!list || list.length === 0) return { safe: false, turnFlags };
  let safe = false;
  const remaining: (CardFilter | null)[] = [];
  for (const filter of list) {
    if (!filter || matchesCardFilter(cardId, filter)) safe = true;
    else remaining.push(filter);
  }
  if (!safe) return { safe: false, turnFlags };
  return {
    safe: true,
    turnFlags: {
      ...turnFlags,
      nextSafeSpellsBySeat: { ...turnFlags.nextSafeSpellsBySeat, [seatId]: remaining },
    },
  };
}

export function isStackItemCounterable(state: ArenaDuelState, item: StackItem): boolean {
  const def = CARDS_BY_ID.get(item.cardId);
  if (!def || state.rulesMode !== 'OFFICIAL_MTG') return true;
  if (item.safe || /this spell can't be countered/i.test(getFullOracleText(def)) || isSpellSafe(state, item.controller, item.cardId)) return false;
  return !(
    state.turnFlags.uncounterableCreaturesBySeat?.[item.controller] &&
    def.type === 'CREATURE' &&
    !isPlaneswalkerCard(def)
  );
}

/**
 * Topmost opposing spell this counterspell may target. "Can't be countered" spells are legal
 * targets (the counter just does nothing), so they are only used when nothing else is available.
 */
export function findCounterTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef
): StackItem | undefined {
  const { filter } = getCounterRestriction(card);
  const teamId = state.seats[seatId]?.teamId;
  const legal = [...state.stack].reverse().filter((s) => {
    // "Counter target spell" never reaches an ability.
    if (s.kind === 'ABILITY' || s.countered || s.controller === seatId) return false;
    if (state.seats[s.controller]?.teamId === teamId) return false;
    const def = CARDS_BY_ID.get(s.cardId);
    if (!def || !filter) return true;
    return filter
      .split(/,|\bor\b/)
      .map((w) => w.trim())
      .filter(Boolean)
      .some((w) => spellMatchesCostFilter(def, w));
  });
  return legal.find((s) => isStackItemCounterable(state, s)) ?? legal[0];
}

/** Resolves a counterspell against the top legal spell, including the Mana Leak payment. */
function resolveCounterspell(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  label = card.name
): ArenaDuelState {
  const item = findCounterTarget(state, seatId, card);
  if (!item) {
    return {
      ...state,
      log: [...state.log, `🚫 ${label} não teve mágica para anular e foi ao cemitério.`],
    };
  }
  if (!isStackItemCounterable(state, item)) {
    return {
      ...state,
      log: [...state.log, `🛡️ ${item.cardName} não pode ser anulada — ${label} não teve efeito.`],
    };
  }
  let next = state;
  const { pay } = getCounterRestriction(card);
  if (pay > 0) {
    const payer = item.controller;
    const stub = makeCostStub('counter_tax', `{${pay}}`);
    let working = next;
    // Drum/creature mana is left alone: the payment only uses plain sources.
    for (const src of working.seats[payer].battlefield) {
      if (arenaCanPayMana(working.seats[payer].manaPool, stub, working)) break;
      const def = CARDS_BY_ID.get(extractCardId(src.cardId));
      if (def?.id === 'springleaf-drum' || def?.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') continue;
      if (arenaCanTapMana(working, src)) working = arenaTapMana(working, payer, src.instanceId);
    }
    const paid = arenaCanPayMana(working.seats[payer].manaPool, stub, working);
    if (paid) {
      return {
        ...working,
        seats: { ...working.seats, [payer]: { ...working.seats[payer], manaPool: paid } },
        log: [
          ...working.log,
          `💰 ${working.seats[payer].name} pagou {${pay}} e ${item.cardName} não foi anulada por ${label}.`,
        ],
      };
    }
  }
  next = {
    ...next,
    stack: next.stack.map((s) => (s.id === item.id ? { ...s, countered: true } : s)),
    log: [...next.log, `🚫 ${label} anulou ${item.cardName} na Pilha!`],
  };
  // Shown like a trigger, but a counterspell is not one: the summary's count stays as it was.
  const shown = emitEvent(next, {
    type: 'TRIGGER_FIRED',
    seatId,
    targetSeatId: item.controller,
    cardId: card.id,
    label: `🚫 ${label} anulou ${item.cardName}!`,
    popupText: 'ANULADA!',
    heavy: true,
  });
  return { ...shown, highlights: next.highlights };
}

/** Applies the non-mana part of a payment: Phyrexian life and delve exile. */
function applyPaymentExtras(
  state: ArenaDuelState,
  seatId: SeatId,
  payment: ManaPayment,
  cardName: string
): ArenaDuelState {
  let next = state;
  if (payment.life > 0) next = applyHpDelta(next, seatId, -payment.life, `Custo de ${cardName}`);
  if (payment.delve > 0) {
    const s = next.seats[seatId];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...s,
          graveyard: s.graveyard.slice(payment.delve),
          exile: [...s.exile, ...s.graveyard.slice(0, payment.delve).map((id) => extractCardId(id))],
        },
      },
      log: [...next.log, `🌀 [Escavar] ${s.name} exilou ${payment.delve} carta(s) do cemitério.`],
    };
  }
  return next;
}

const countCreatureSpell = (state: ArenaDuelState, seatId: SeatId, card: CardDef) => ({
  ...state.turnFlags.creatureSpellsBySeat,
  [seatId]: (state.turnFlags.creatureSpellsBySeat?.[seatId] ?? 0) + (spellMatchesCostFilter(card, 'creature') ? 1 : 0),
});

/**
 * Pushes a spell from hand onto A Pilha (The Stack — LIFO MTG rules).
 * Pays mana & removes card from hand immediately; effect resolves via arenaResolveTopOfStack.
 */
/** The cost with the chosen X in it; X still open counts as nothing. */
export const withX = (manaCost: string, x: number | undefined): string => (x === undefined ? manaCost : manaCost.replace(/\{X\}/gi, `{${x}}`));

/** "Spells your opponents cast that target this creature cost an additional 3 life to cast." */
export const AIM_TOLL = /^spells your opponents cast that target (?:~|this creature|this permanent) cost an additional (\d+) life to cast\.?$/im;
const aimToll = (state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent): number => {
  const card = getArenaPermanentCardDef(perm);
  if (!card || perm.silenced || state.seats[perm.controller].teamId === state.seats[seatId].teamId) return 0;
  return Number(getFullOracleText(card).match(AIM_TOLL)?.[1] ?? 0);
};

/** Marks the hand entry a commander passes through while it is being cast. */
const COMMAND_ZONE = '#command';

/** Cards from other zones pass through the hand marked with where they came from. */
const castFrom = (handId: string): CastFrom =>
  handId.endsWith(COMMAND_ZONE) ? 'COMMAND' : handId.includes('top_') ? 'LIBRARY' : /#(?:flashback|yard)_/.test(handId) || handId.includes(YARD_PLAY_TAG) ? 'GRAVEYARD' : handId.includes(IMPULSE_TAG) || handId.includes('#adv_') ? 'EXILE' : 'HAND';

export function arenaPushSpellToStack(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValueOverride?: number,
  /** Alternative cost (flashback) replacing the printed mana cost. */
  alternativeCost?: string,
  /** Set when the kicker is paid: its part that isn't mana. */
  kicker?: AbilityCost,
  /** Which additional cost is paid, when the card gives a choice. */
  chosenCost?: AbilityCost,
  /** How many times the replicate cost, already in `alternativeCost`, is paid. */
  replicated?: number
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const idx = seat.hand.indexOf(cardInstanceId);
  if (idx < 0) return state;
  const card = CARDS_BY_ID.get(extractCardId(cardInstanceId));
  if (!card || card.type === 'LAND') return state;
  if (isRoomCard(card) && openDoors(card.id) === undefined && CARDS_BY_ID.has(card.id)) {
    // A Room is cast one door at a time (CR 709.5b): this is the left one, the other is a play of its own.
    const left = `${roomId(card.id, 1)}#${state.nextInstanceSeq}`;
    const cast = arenaPushSpellToStack({ ...state, seats: { ...state.seats, [seatId]: { ...seat, hand: seat.hand.map((id, i) => (i === idx ? left : id)) } } }, seatId, left, target, chosenModeIndex, xValueOverride, alternativeCost, kicker, chosenCost, replicated);
    return cast.stack.length > state.stack.length ? cast : { ...state, log: cast.log };
  }
  if (isSpree(card)) return { ...state, log: [...state.log, `⚠️ ${card.name}: escolha pelo menos um modo para conjurar.`] };
  // CR 118.6: a card with no mana cost can't be cast by paying it (Ancestral Vision is suspended instead).
  if (!card.manaCost && !alternativeCost) return state;

  const scripted = getSpellScript(card) ? getCardScripts(card).spell! : null;
  if (scripted && chosenModeIndex === undefined && scripted.length > 1) {
    const at = scripted.findIndex((_, i) => canCastSpellAtTarget(state, seatId, card, target, i));
    if (at >= 0) chosenModeIndex = at;
  }
  const script = getSpellScript(card, chosenModeIndex);

  // Official Rule 702.5a: a counterspell needs a spell on the stack to be cast.
  if (!script && isPureCounterspell(card)) {
    if (!findCounterTarget(state, seatId, card)) {
      return {
        ...state,
        log: [
          ...state.log,
          `⚠️ ${card.name} não pode ser conjurada sem uma mágica inimiga válida na Pilha.`,
        ],
      };
    }
  }

  const forbidden = arenaTowerCastBlock(state, seatId, card);
  if (forbidden) return { ...state, log: [...state.log, `🚫 ${card.name}: ${forbidden}`] };

  // Official targeting rule: spells that require a target cannot be cast without a legal target
  const targetKind = getArenaSpellTargetKind(card, {
    modeIndex: chosenModeIndex,
    rulesMode: state.rulesMode,
  });
  if (script) {
    if (!canCastSpellAtTarget(state, seatId, card, target, chosenModeIndex)) {
      return { ...state, log: [...state.log, `⚠️ ${card.name} não pode ser conjurada: não há alvo legal.`] };
    }
    if (!script.targets[0]) target = undefined;
    else if (target && !isLegalPick(state, { seatId, card, permId: '', x: ANY_X }, script.targets[0], target)) target = undefined;
  } else if (targetKind !== 'NONE') {
    if (target && !isValidSpellTargetChoice(state, seatId, card, target, targetKind)) {
      return {
        ...state,
        log: [...state.log, `⚠️ ${card.name}: alvo escolhido é inválido.`],
      };
    }
    if (!target && targetKind === 'SCRIPT') target = bestPick(state, { seatId, card, permId: '', x: 0 }, getSpellAim(card)!, 0, []) ?? undefined;
    if (!target && (targetKind === 'SCRIPT' || !hasAnyLegalSpellTarget(state, seatId, card, targetKind, true))) {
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
  if (state.rulesMode === 'OFFICIAL_MTG' && state.mtgFormat && isCardBannedInFormat(card.id, state.mtgFormat)) {
    return {
      ...state,
      log: [...state.log, `🚫 ${card.name} está banida neste formato e não pode ser conjurada.`],
    };
  }

  const isMain = state.phase === 'MAIN_1' || state.phase === 'MAIN_2';
  // Sorcery-speed cards require active seat, Main phase, AND empty stack (official MTG timing! Flash / Lampejo can be cast at Instant speed)
  if (
    !hasFlashSpeedForSeat(state, seatId, card) &&
    (state.activeSeatId !== seatId || !isMain || state.stack.length > 0)
  ) {
    return state;
  }

  const aimed = target?.permanentId ? state.seats[target.seatId].battlefield.find((p) => p.instanceId === target.permanentId) : undefined;
  const toll = aimed && target ? aimToll(state, seatId, aimed) : 0;
  if (toll > 0 && seat.life <= toll) return { ...state, log: [...state.log, `⚠️ ${card.name}: esse alvo custa ${toll} de vida a mais, e você não tem.`] };

  const lifeX = paysLifeX(card) ? Math.max(0, Math.min(xValueOverride ?? defaultLifeX(state, seatId), seat.life - 1)) : undefined;
  const picked = chosenCost ?? easiestCastCost(state, seatId, card);
  // Nobody chose and only paying more mana is left.
  const inMana = picked ? undefined : castCostOptions(card).find((o) => o.mana && !castCostBlock(state, seatId, card, o));
  const printedCost = `${alternativeCost ?? card.manaCost.split('//')[0]}${inMana?.mana ?? ''}`;
  const extra = picked ?? inMana ?? extraCastCost(card);
  const blocked = castCostBlock(state, seatId, card, extra) ?? (kicker ? castCostBlock(state, seatId, card, kicker) : null);
  if (blocked) return { ...state, log: [...state.log, `⚠️ ${card.name}: ${blocked}`] };
  const payment = arenaResolveManaPayment(
    seat.manaPool,
    { ...card, manaCost: withX(printedCost, xValueOverride) },
    state,
    0,
    seatId
  );
  if (!payment) return state;
  const nextPool = payment.pool;

  // Official X spells (e.g. March of the Multitudes): pay base colored cost, then spend
  // the remaining mana on X. Without an explicit override the engine auto-maximizes X.
  let paidPool = nextPool;
  let chosenX: number | undefined;
  // "{X}{X}" pays for X twice.
  const xs = printedCost.match(/\{X\}/gi)?.length ?? 0;
  if (xs > 0 && xValueOverride !== undefined) {
    chosenX = Math.max(0, xValueOverride);
    if (script && target && !isLegalPick(state, { seatId, card, permId: '', x: chosenX }, script.targets[0], target)) {
      return { ...state, log: [...state.log, `⚠️ ${card.name}: com X = ${chosenX} esse alvo não serve.`] };
    }
  } else if (xs > 0) {
    const usable = usableMana(state, paidPool, card, seatId);
    paidPool = usable.pool;
    const spare = isWarded(state, seatId, target) ? ALL_MANA.find((c) => paidPool[c] > 0) : undefined;
    const floating = ALL_MANA.reduce((sum, c) => sum + paidPool[c] - stiffMana(paidPool, c), 0) - (spare ? 1 : 0);
    chosenX = Math.max(0, Math.floor(floating / xs));
    let need = chosenX * xs;
    if (need > floating) return state;
    for (const c of ALL_MANA) {
      const take = Math.min(paidPool[c] - stiffMana(paidPool, c) - (c === spare ? 1 : 0), need);
      if (take <= 0) continue;
      paidPool = { ...paidPool, [c]: paidPool[c] - take };
      need -= take;
    }
    paidPool = usable.settle(paidPool);
    if (script && target && !isLegalPick(state, { seatId, card, permId: '', x: chosenX }, script.targets[0], target)) {
      return { ...state, log: [...state.log, `⚠️ ${card.name}: com X = ${chosenX} esse alvo não serve.`] };
    }
  }

  if (lifeX !== undefined) chosenX = lifeX;

  const shield = consumeSafeSpellShield(state.turnFlags, seatId, card.id);
  const asCommander = cardInstanceId.endsWith(COMMAND_ZONE);
  const stackItem: StackItem = {
    id: `stk_${state.nextInstanceSeq}`,
    kind: asCommander ? 'COMMANDER' : 'SPELL',
    controller: seatId,
    cardId: card.id,
    cardName: card.name,
    target,
    ...(chosenModeIndex !== undefined ? { chosenModeIndex } : {}),
    ...(chosenX !== undefined ? { xValue: chosenX } : {}),
    mana: ALL_MANA.flatMap((c) => Array.from({ length: Math.max(0, seat.manaPool[c] - paidPool[c]) }, () => c)),
    ...(spentSafely(seat.manaPool, paidPool) || shield.safe ? { safe: true } : {}),
    ...(kicker ? { kicked: true } : {}),
    ...(extra?.discard ? { discardedAt: seat.graveyard.length } : {}),
    ...(seat.helpers && getPayHelper(card) === 'CONVOKE' ? { convokers: seat.helpers } : {}),
    ...(/^rebound\b/im.test(getFullOracleText(card)) && !/#flashback_|#impulse_/.test(cardInstanceId) ? { rebounds: true } : {}),
    ...(replicated ? { replicated } : {}),
    from: castFrom(cardInstanceId),
    ...(payment.delve > 0
      ? {
          delvedSpells: seat.graveyard.slice(0, payment.delve).filter((id) => {
            const t = CARDS_BY_ID.get(extractCardId(id))?.type;
            return t === 'INSTANT' || t === 'SORCERY';
          }).length,
        }
      : {}),
    description:
      asCommander
        ? `Comandante ${card.name} da Zona de Comando`
        : card.type === 'CREATURE'
        ? `Invocar ${card.name} (${card.power ?? 0}/${card.toughness ?? 0})`
        : card.rulesId === 'COUNTER_TARGET_SPELL' && state.stack.length > 0
          ? `Anular ${(findCounterTarget(state, seatId, card) ?? state.stack[state.stack.length - 1]).cardName} na Pilha!`
          : `Conjurar ${card.name}`,
  };

  const prevCastCount = state.turnFlags.spellsCastBySeat?.[seatId] ?? 0;
  const nextCastCount = prevCastCount + 1;
  const spentMana = stackItem.mana?.length ?? 0;
  const prevSpentMana = state.turnFlags.spellManaSpentBySeat?.[seatId] ?? 0;
  const nextSpentMana = prevSpentMana + spentMana;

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
        helpers: undefined,
      },
    },
    turnFlags: {
      ...shield.turnFlags,
      firstInstantCast:
        state.turnFlags.firstInstantCast || card.type === 'INSTANT',
      castBySeat: { ...state.turnFlags.castBySeat, [seatId]: [...(state.turnFlags.castBySeat?.[seatId] ?? []), card.id] },
      creatureSpellsBySeat: countCreatureSpell(state, seatId, card),
      spellsCastBySeat: {
        ...(state.turnFlags.spellsCastBySeat ?? {}),
        [seatId]: nextCastCount,
      },
      ...(spentMana > 0
        ? {
            spellManaSpentBySeat: {
              ...(state.turnFlags.spellManaSpentBySeat ?? {}),
              [seatId]: nextSpentMana,
            },
          }
        : {}),
    },
    log: [
      ...state.log,
      `📚 [Pilha] ${seat.name} colocou ${asCommander ? 'Comandante ' : ''}${card.name} na pilha.`,
      ...(chosenX !== undefined ? [`🔢 X = ${chosenX} para ${card.name}.`] : []),
    ],
  };

  if (toll > 0) next = applyHpDelta(next, seatId, -toll, getArenaPermanentCardDef(aimed!)?.name ?? card.name);
  next = noteTargeted(payWard(applyPaymentExtras(next, seatId, payment, card.name), seatId, stackItem.id, target), seatId, target, stackItem.id);
  for (const cost of [extra && lifeX !== undefined ? { ...extra, life: lifeX } : extra, kicker]) {
    if (!cost) continue;
    const { state: after, paid } = payCastCost(next, seatId, card, cost);
    next = paid ? { ...after, stack: after.stack.map((s) => (s.id === stackItem.id ? { ...s, paid } : s)) } : after;
  }
  if (card.id === 'simic-hydroid-krasis' && next.rulesMode === 'OFFICIAL_MTG') {
    const half = Math.floor((chosenX ?? 0) / 2);
    if (half > 0) {
      next = drawCards(applyHpDelta(next, seatId, half, card.name), seatId, half);
      next = pushTrigger(next, 'CAST', card.name, seat.name, `Ganhou ${half} de vida e comprou ${half} carta(s)!`);
    }
  }
  if (spentMana > 0) {
    next = noteEvent(next, { on: 'EXPEND', seatId, amount: nextSpentMana, prevAmount: prevSpentMana });
  }
  next = applyAllCastTriggers(next, seatId, card, nextCastCount);

  if (asCommander) {
    return emitEvent(next, {
      type: 'SUMMON_COMMANDER',
      seatId,
      cardId: card.id,
      label: `👑 [Pilha] ${seat.name}: Comandante ${card.name}!`,
      popupText: '👑 COMANDANTE',
      heavy: true,
    });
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
  const item = state.stack[state.stack.length - 1];
  const staged = item ? { ...state, resolvingSeatId: item.controller } : state;
  const raw = resolveTopOfStack(staged);
  const resolved = raw === staged || !item ? state : tallyResolution(state, { ...raw, resolvingSeatId: undefined }, item);
  // Rule 704.3: state-based actions are checked before anyone gets priority again.
  return resolved === state ? state : orderNewTriggers(state, checkArenaWinner(resolved));
}

/** Resolves everything on the stack, including triggers that appear along the way. */
export function arenaResolveWholeStack(state: ArenaDuelState): ArenaDuelState {
  if (state.stack.length === 0) return state;
  // The player is still at this table: what they scry stays for them to order afterwards.
  let next: ArenaDuelState = { ...state, unattended: state.unattended || 'STACK' };
  for (let guard = 0; guard < 500 && next.stack.length > 0 && !next.winnerTeam; guard += 1) {
    next = arenaResolveTopOfStack(next);
  }
  return { ...next, unattended: state.unattended };
}

/** Resolves only the triggers an action put on the stack, leaving any spell below them waiting. */
export function arenaSettleNewTriggers(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  const known = new Set(before.stack.map((s) => s.id));
  let next = after;
  for (let guard = 0; guard < 500 && !next.winnerTeam; guard += 1) {
    const top = next.stack[next.stack.length - 1];
    if (!top || known.has(top.id) || (top.ability?.type !== 'TRIGGER' && top.ability?.type !== 'CHAPTER')) break;
    next = arenaResolveTopOfStack(next);
  }
  return next;
}

/**
 * Triggers from one event go on the stack together, above anything put there with them: the active
 * player's first, then each other player in turn order, so theirs resolve first (CR 603.3b).
 */
function orderNewTriggers(before: ArenaDuelState, acted: ArenaDuelState): ArenaDuelState {
  return acted === before ? acted : raiseTriggers(before, settleTower(before, countCreatedTokens(before, acted)));
}

/** The permanent whose controller is still choosing how it enters: a copy of what, or what it devours. */
function awaitingCopy(state: ArenaDuelState): string | undefined {
  for (let p = state.pendingScript; p; p = p.outer) if (p.ops[0]?.op === 'ENTER_COPY' || p.ops[0]?.op === 'DEVOUR') return p.run.permId;
  return undefined;
}

/** Permanents that arrived since `before` count as entered, once. */
function noteEntries(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  if (after.probingTrigger || after.winnerTeam) return after;
  after = markCommanders(after);
  const known = new Set(before.seatOrder.flatMap((sid) => before.seats[sid].battlefield.map((p) => p.instanceId)));
  known.delete(awaitingCopy(before) ?? '');
  for (const sid of before.seatOrder) for (const p of before.seats[sid].battlefield) if (p.notYet) known.delete(p.instanceId);
  // Tokens made outside a script.
  after = applyTokenRules(after, after.seatOrder.flatMap((sid) => after.seats[sid].battlefield.filter((p) => p.isToken && !p.ruled && !known.has(p.instanceId)).map((p) => p.instanceId)));
  const waiting = awaitingCopy(after);
  let next = after;
  for (const sid of after.seatOrder) {
    for (const { instanceId, enteredOn, notYet } of after.seats[sid].battlefield) {
      if (enteredOn || notYet || known.has(instanceId) || instanceId === waiting) continue;
      next = setPermanent(next, sid, instanceId, (p) => ({ ...p, enteredOn: abilityTurnKey(after) }));
      const arrived = next.seats[sid].battlefield.find((p) => p.instanceId === instanceId)!;
      const more = entersWithMore(next, arrived);
      if (more > 0) {
        next = addCounterToPermanent(next, sid, instanceId, { plusOne: more });
        next = { ...next, log: [...next.log, `✨ ${arrived.tokenName ?? getArenaPermanentCardDef(arrived)?.name ?? 'Criatura'} entrou com ${more} marcador(es) +1/+1 a mais.`] };
      }
      const how = entersAs(next, arrived);
      if (how && arrived.tapped !== (how === 'TAPPED')) {
        next = setPermanent(next, sid, instanceId, (p) => ({ ...p, tapped: how === 'TAPPED' }));
        next = { ...next, log: [...next.log, `🔄 ${arrived.tokenName ?? getArenaPermanentCardDef(arrived)?.name ?? 'Permanente'} entrou ${how === 'TAPPED' ? 'virada' : 'desvirada'} por uma regra da mesa.`] };
      }
      const perm = next.seats[sid].battlefield.find((p) => p.instanceId === instanceId);
      if (perm) next = noteEvent(next, { on: 'ENTERS', seatId: sid, perm: lastKnown(next, sid, perm) });
    }
    for (const { instanceId, cardId, doorsSeen = 0 } of next.seats[sid].battlefield) {
      const open = openDoors(cardId) ?? 0;
      if (open === doorsSeen) continue;
      next = setPermanent(next, sid, instanceId, (p) => ({ ...p, doorsSeen: open }));
      const perm = next.seats[sid].battlefield.find((p) => p.instanceId === instanceId)!;
      for (const amount of [1, 2]) if (open & amount & ~doorsSeen) next = noteEvent(next, { on: 'UNLOCKED', seatId: sid, perm: lastKnown(next, sid, perm), amount });
      if (open === 3) next = noteEvent(next, { on: 'UNLOCKED', seatId: sid, perm: lastKnown(next, sid, perm), amount: 3 });
    }
  }
  return next;
}

/** Steps the table goes through by itself, announced once each turn. */
function noteSteps(state: ArenaDuelState): ArenaDuelState {
  let next = state;
  if (next.phase !== 'MAIN_2' || next.probingTrigger || next.winnerTeam) return next;
  if (next.turnFlags.attackedBySeat?.[next.activeSeatId] && !next.turnFlags.endCombat) {
    next = noteEvent({ ...next, turnFlags: { ...next.turnFlags, endCombat: true } }, { on: 'END_COMBAT', seatId: next.activeSeatId });
  }
  if (next.turnFlags.mainTwo) return next;
  return noteEvent({ ...next, turnFlags: { ...next.turnFlags, mainTwo: true } }, { on: 'MAIN_2', seatId: next.activeSeatId });
}

/** Only the battlefield shows the back of a card (CR 712.8a), an Aura that was bestowed or a card face down. */
function settleFaces(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  const odd = (id: string) => isBackFace(id) || isVariant(id);
  if (![...before.stack, ...before.seatOrder.flatMap((sid) => before.seats[sid].battlefield)].some((p) => odd(p.cardId))) return after;
  let seats = after.seats;
  for (const sid of after.seatOrder) {
    for (const zone of ['hand', 'graveyard', 'exile', 'deck'] as const) {
      if (seats[sid][zone].some(odd)) seats = { ...seats, [sid]: { ...seats[sid], [zone]: seats[sid][zone].map((id) => (odd(id) ? printedCardId(id) : id)) } };
    }
  }
  return seats === after.seats ? after : { ...after, seats };
}

function raiseTriggers(before: ArenaDuelState, acted: ArenaDuelState): ArenaDuelState {
  if (acted === before) return acted;
  const after = refreshStatics(settleFaces(before, fireScriptEvents(noteSteps(noteEntries(before, refreshStatics(sweepYards(before, acted)))))));
  if (after.stack.length < 2) return after;
  const known = new Set(before.stack.map((s) => s.id));
  const fresh = after.stack.filter((s) => !known.has(s.id));
  if (fresh.length < 2) return after;
  const start = after.seatOrder.indexOf(after.activeSeatId);
  const rank = (s: StackItem) =>
    s.ability?.type === 'TRIGGER'
      ? 1 + ((after.seatOrder.indexOf(s.controller) - start + after.seatOrder.length) % after.seatOrder.length)
      : 0;
  return {
    ...after,
    stack: [
      ...after.stack.filter((s) => known.has(s.id)),
      ...fresh.sort((a, b) => rank(a) - rank(b)),
    ],
  };
}

/** Life the other side lost between two states, credited to `controller` in the summary. */
function tallyLifeLost(before: ArenaDuelState, after: ArenaDuelState, controller: SeatId): ArenaDuelState['highlights'] {
  const was = before.highlights;
  const hl = { ...after.highlights };
  const team = before.seats.PLAYER.teamId;
  const byPlayer = controller === 'PLAYER';
  const lost = (after.hpHistory ?? [])
    .slice(before.hpHistory?.length ?? 0)
    .filter((e) => e.delta < 0 && (byPlayer ? before.seats[e.targetSeatId as SeatId].teamId !== team : e.targetSeatId === 'PLAYER'))
    .reduce((sum, e) => sum - e.delta, 0);
  // The effect may have reported part of it already.
  if (byPlayer) hl.damageDealtByPlayer = Math.max(hl.damageDealtByPlayer, was.damageDealtByPlayer + lost);
  else if (before.seats[controller].teamId !== team) {
    hl.damageTakenByPlayer = Math.max(hl.damageTakenByPlayer, was.damageTakenByPlayer + lost);
  }
  return hl;
}

/** Runs an effect that does not use the stack here (upkeep, end step), crediting what it takes to `seatId`. */
function creditedTo(
  state: ArenaDuelState,
  seatId: SeatId,
  act: (s: ArenaDuelState) => ArenaDuelState
): ArenaDuelState {
  // While something resolves, arenaResolveTopOfStack already does this.
  if (state.resolvingSeatId || state.probingTrigger) return act(state);
  const staged: ArenaDuelState = { ...state, resolvingSeatId: seatId };
  const after = act(staged);
  return after === staged ? state : { ...after, resolvingSeatId: undefined, highlights: tallyLifeLost(state, after, seatId) };
}

/** Counts for the summary what resolving `item` did, when the effect itself did not report it. */
function tallyResolution(before: ArenaDuelState, after: ArenaDuelState, item: StackItem): ArenaDuelState {
  const hl = tallyLifeLost(before, after, item.controller);
  if (item.ability?.type === 'TRIGGER' && hl.triggersFired === before.highlights.triggersFired) hl.triggersFired += 1;
  return { ...after, highlights: hl };
}

/** The one permanent or player a targeted trigger would affect, read from a trial run of it. */
function findTriggerTarget(
  before: ArenaDuelState,
  after: ArenaDuelState,
  seatId: SeatId,
  sourcePermId: string
): ArenaTarget | undefined {
  const changed: Array<{ sid: SeatId; perm: ArenaPermanent }> = [];
  for (const sid of before.seatOrder) {
    const now = new Map(after.seats[sid].battlefield.map((p) => [p.instanceId, p]));
    for (const perm of before.seats[sid].battlefield) {
      const cur = now.get(perm.instanceId);
      if (perm.instanceId === sourcePermId || cur === perm) continue;
      if (!cur || JSON.stringify(cur) !== JSON.stringify(perm)) changed.push({ sid, perm });
    }
  }
  const ids = new Set(changed.map((c) => c.perm.instanceId));
  // What fell off together with the target is not the target.
  const hosts = changed.filter(({ perm }) => !ids.has(perm.attachedToPermId ?? perm.equippedToPermId ?? ''));
  const enemies = hosts.filter((c) => before.seats[c.sid].teamId !== before.seats[seatId].teamId);
  const picks = enemies.length > 0 ? enemies : hosts;
  if (picks.length === 1) return { seatId: picks[0].sid, permanentId: picks[0].perm.instanceId };
  if (picks.length > 1) return undefined;
  const hit = getEnemySeatIds(before, seatId).filter((s) => after.seats[s].life !== before.seats[s].life);
  return hit.length === 1 ? { seatId: hit[0], face: true } : undefined;
}

const TRIGGER_LABEL: Record<StackTrigger['effect'], string> = {
  ETB: 'entrou em campo',
  ATTACK: 'atacou',
  HELLRIDER: 'suas criaturas atacaram',
  DEATH: 'morreu',
  LEAVE: 'saiu do campo',
  ALLY_DEATH_DRAW: 'uma criatura sua morreu',
  RETURN_FLYING: 'uma criatura sua morreu',
  EQUIPMENT_DRAW: 'um Equipamento entrou',
  EQUIPMENT_ATTACH: 'um Equipamento entrou',
  EVOKE: 'foi evocada: sacrifique',
  CAST_EXILE: 'foi conjurada: exile',
  TEXT: 'gatilho',
  SCRIPT: 'gatilho',
};

/** Fields a trigger only writes to report what happened: changing just these is "no effect". */
const TRIGGER_TRACE_FIELDS = new Set<keyof ArenaDuelState>([
  'log',
  'recentTriggers',
  'triggerHistory',
  'eventQueue',
  'nextEventSeq',
  'nextInstanceSeq',
  'highlights',
  'scriptEvents',
]);

/** "When ~ enters, ...": the lines about the card's own arrival. */
const ownEntryLines = (card: CardDef): string[] =>
  getFullOracleText(card)
    .split('\n//\n')[0]
    .split('\n')
    .map((l) => nameSourceAsTilde(card, stripReminder(l)))
    .filter((l) => /^(?:[^."]{2,40} — )?when(?:ever)? ~(?: or [^,]+)? enters\b/i.test(l));

/** Printed line(s) a trigger comes from. */
function triggerText(card: CardDef, trigger: StackTrigger): string {
  const word = { ETB: /enters/i, ATTACK: /attack/i, DEATH: /dies/i, LEAVE: /leaves/i }[trigger.effect as string];
  const lines = getFullOracleText(card).split('\n');
  return trigger.line ?? (word ? lines.filter((l) => word.test(l)) : lines).join('\n');
}

/**
 * Puts a triggered ability on the stack (CR 603.3). A trial run on a copy tells whether it does
 * anything and, for "target ...", which target it locks in now; without a legal target or without
 * any effect nothing goes on the stack (CR 603.3d).
 */
function queueTrigger(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  trigger: StackTrigger
): ArenaDuelState {
  if (state.winnerTeam || state.probingTrigger || state.seats[seatId].eliminated) return state;
  if (trigger.source.silenced && trigger.effect !== 'ETB') return state;
  const trial: ArenaDuelState = { ...state, resolvingTarget: undefined, probingTrigger: true };
  const after = runTriggerEffect(trial, seatId, card, trigger);
  if (trigger.effect === 'ETB' && entersSilently(state, seatId, trigger.source)) return state;
  const acted = (Object.keys(after) as Array<keyof ArenaDuelState>).some(
    (k) => !TRIGGER_TRACE_FIELDS.has(k) && after[k] !== trial[k]
  );
  const text = triggerText(card, trigger).replace(/\([^)]*\)/g, '');
  if (!acted) {
    // Only what the card itself does as it enters: "whenever an artifact enters" waits for something else.
    const own = trigger.effect === 'ETB' ? ownEntryLines(card) : [];
    if (own.some((l) => getCardScripts(card).unread.includes(l))) {
      return { ...state, log: [...after.log, `⚠️ ${card.name}: o efeito de entrada ainda não é executado pelo jogo.`] };
    }
    if (own.some((l) => /\btarget\b/i.test(l))) return { ...state, log: [...after.log, `⚠️ ${card.name}: não há alvo válido, então o efeito de entrada não acontece.`] };
    return after.log === state.log ? state : { ...state, log: after.log };
  }
  const put = (to: ArenaDuelState) => pushAbility(
    to,
    {
      controller: seatId,
      card,
      target: /\btarget\b/i.test(text)
        ? findTriggerTarget(trial, after, seatId, trigger.source.instanceId)
        : undefined,
      label:
        trigger.effect === 'TEXT'
          ? trigger.kind === 'DEATH'
            ? trigger.subject
              ? 'uma criatura morreu'
              : 'morreu'
            : 'um terreno entrou'
          : TRIGGER_LABEL[trigger.effect],
    },
    { type: 'TRIGGER', sourcePermId: trigger.source.instanceId, trigger }
  );
  const cause = trigger.effect === 'ETB' ? { kind: 'ENTERS' as const, perm: trigger.source } : undefined;
  let next = put(state);
  for (let n = extraTriggers(state, seatId, trigger.source, cause); n > 0; n -= 1) next = put(next);
  return next;
}

function runTriggerEffect(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  trigger: StackTrigger
): ArenaDuelState {
  // The rule guessed for an imported card is for the same line the strict reader already runs.
  if (getCardScripts(card).triggers.length > 0) card = { ...card, rulesId: 'VANILLA_KEYWORDS' };
  const seat = state.seats[seatId];
  const source =
    seat.battlefield.find((p) => p.instanceId === trigger.source.instanceId) ?? trigger.source;
  const subject = trigger.subject;
  switch (trigger.effect) {
    case 'ETB':
      return resolveEtbTrigger(state, seatId, source, card);
    case 'ATTACK':
      return resolveAttackTrigger(
        state,
        seatId,
        source,
        card,
        trigger.defenderSeatId ?? getEnemySeatIds(state, seatId)[0]
      );
    case 'HELLRIDER': {
      const def = trigger.defenderSeatId;
      const dmg = trigger.amount ?? 0;
      if (!def || dmg <= 0) return state;
      return pushTrigger(
        burnPlayer(state, seatId, def, dmg, card.id, card.name, trigger.source).state,
        'ATTACK',
        card.name,
        seat.name,
        `${dmg} de dano em ${state.seats[def].name} pelas criaturas atacantes!`
      );
    }
    case 'DEATH':
      return resolveDeathTrigger(state, seatId, trigger.source, card, trigger.amount);
    case 'LEAVE':
      return resolveLeaveTrigger(state, seatId, trigger.source);
    case 'ALLY_DEATH_DRAW':
      return pushTrigger(
        drawCards(state, seatId, 1),
        'DEATH',
        card.name,
        seat.name,
        'Comprou 1 carta pela morte de uma criatura aliada!'
      );
    case 'RETURN_FLYING': {
      const at = subject ? seat.graveyard.lastIndexOf(subject.cardId) : -1;
      if (!subject || at < 0) return state;
      const next: ArenaDuelState = {
        ...state,
        seats: {
          ...state.seats,
          [seatId]: { ...seat, graveyard: seat.graveyard.filter((_, i) => i !== at) },
        },
      };
      return putCardOntoBattlefield(
        pushTrigger(
          next,
          'DEATH',
          card.name,
          seat.name,
          `${getArenaPermanentCardDef(subject)?.name ?? 'Criatura'} voltou ao campo com Voar!`
        ),
        seatId,
        extractCardId(subject.cardId),
        { permanentKeywords: ['Flying'] }
      );
    }
    case 'EQUIPMENT_DRAW':
      return pushTrigger(
        drawCards(state, seatId, 1),
        'ETB',
        card.name,
        seat.name,
        `Equipamento ${(subject && getArenaPermanentCardDef(subject)?.name) ?? ''} entrou — comprou 1 carta!`
      );
    case 'EVOKE':
      return seat.battlefield.some((p) => p.instanceId === source.instanceId)
        ? killArenaCreature(state, seatId, source.instanceId, 'sacrifício por Evocar', false, false, true)
        : state;
    case 'CAST_EXILE': {
      const pick = pickEnemyPermanent(state, seatId, card, () => true);
      return pick ? destroyPermanent(state, pick.eid, pick.perm.instanceId, `${card.name} ao ser conjurado`, true) : state;
    }
    case 'EQUIPMENT_ATTACH':
      return subject ? resolveSigardaAidAttach(state, seatId, source, subject) : state;
    case 'TEXT':
      return runTriggeredText(state, seatId, source, card, trigger.line ?? '', trigger.kind ?? 'ETB');
    case 'SCRIPT':
      return state;
  }
}

/** What the log calls each thing a card may have been waiting for. */
const KIND_OF: Record<string, TriggerKind> = {
  ENTERS: 'ETB',
  ATTACKS: 'ATTACK',
  YOU_ATTACK: 'ATTACK',
  DIES: 'DEATH',
  UPKEEP: 'UPKEEP',
  END_STEP: 'END_STEP',
  CAST: 'CAST',
  HITS_PLAYER: 'COMBAT_DMG',
};

function resolveTriggeredAbility(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const trigger = item.ability?.trigger;
  const card = CARDS_BY_ID.get(item.cardId);
  if (!trigger || !card) return state;
  const script = scriptOfItem(item);
  if (script) {
    const label = item.description.replace(/^Gatilho de [^:]*: /, '');
    const shown = pushTrigger(state, KIND_OF[trigger.event?.on ?? ''] ?? 'OTHER', card.name, state.seats[item.controller].name, label, { seatId: item.controller, sourcePermId: trigger.source.instanceId, repeats: true });
    return runItemScript(shown, item, script) ?? fizzleAbility(state, item);
  }
  const { target } = item;
  if (target) {
    const holder = state.seats[target.seatId];
    const perm = holder?.battlefield.find((p) => p.instanceId === target.permanentId);
    const hostile = holder && holder.teamId !== state.seats[item.controller].teamId;
    // A trigger does nothing when its only target became illegal (CR 608.2b).
    if (
      !holder ||
      holder.eliminated ||
      (target.permanentId && (!perm || (hostile && !isTargetableByEnemy(perm, card))))
    ) {
      return fizzleAbility(state, item);
    }
  }
  const { resolvingTarget: _done, ...rest } = runTriggerEffect(
    { ...state, resolvingTarget: target },
    item.controller,
    card,
    trigger
  );
  return checkArenaWinner(rest);
}

/** Whether the chosen target(s) of a spell are still legal when it resolves (CR 608.2b). */
function spellStillHasTarget(state: ArenaDuelState, item: StackItem, card: CardDef): boolean {
  // The script checks its own targets, one by one.
  if (scriptOfItem(item)) return true;
  const kind = getArenaSpellTargetKind(card, { modeIndex: item.chosenModeIndex, rulesMode: state.rulesMode });
  if (kind === 'NONE') return true;
  return item.target
    ? isValidSpellTargetChoice(state, item.controller, card, item.target, kind)
    : hasAnyLegalSpellTarget(state, item.controller, card, kind, true);
}

function resolveTopOfStack(state: ArenaDuelState): ArenaDuelState {
  const top = state.stack[state.stack.length - 1];
  let resolved = resolveTopItem(state);
  if (!top || resolved === state || top.kind !== 'SPELL') return resolved;
  const spell = CARDS_BY_ID.get(top.cardId);
  const worked = Boolean(spell) && !top.countered && spellStillHasTarget(state, top, spell!);
  // "You lose 2 life" printed as part of the effect of a spell read from its text.
  const lost =
    worked &&
    (spell!.type === 'INSTANT' || spell!.type === 'SORCERY') &&
    (isAdventureHalf(top.cardId) || getDynamicCardRecord(top.cardId)) &&
    !scriptOfItem(top) &&
    parseOracleSpellModes(spell!).length < 2
      ? getFullOracleText(spell!).match(/(?:^|[.\n]\s*)you (?:draw [^.]* and (?:you )?)?lose (\d+) life\b/i)?.[1]
      : undefined;
  if (lost) resolved = checkArenaWinner(applyHpDelta(resolved, top.controller, -Number(lost), spell!.name));
  const kind = worked && !top.isCopy && !top.exileOnLeave && isAdventureHalf(top.cardId) ? getHalfKind(top.cardId) : undefined;
  if (kind !== 'ADVENTURE' && kind !== 'OMEN') return resolved;

  const seat = resolved.seats[top.controller];
  const front = frontCardId(top.cardId);
  const at = seat.graveyard.lastIndexOf(front);
  if (at < 0) return resolved;
  const graveyard = seat.graveyard.filter((_, i) => i !== at);
  const name = CARDS_BY_ID.get(front)?.name;
  // An Omen that resolves is shuffled into its owner's library (CR 720.3d).
  if (kind === 'OMEN') {
    return {
      ...resolved,
      seats: { ...resolved.seats, [top.controller]: { ...seat, graveyard, deck: shuffle([...seat.deck, front]) } },
      log: [...resolved.log, `🔮 ${name} foi embaralhada no grimório de ${seat.name}.`],
    };
  }
  // An Adventure that resolves goes to exile and lets its owner cast the creature later (CR 715.3d).
  return {
    ...resolved,
    seats: { ...resolved.seats, [top.controller]: { ...seat, graveyard, exile: [...seat.exile, front], adventureReady: [...(seat.adventureReady ?? []), front] } },
    log: [...resolved.log, `📖 ${name} partiu em aventura: ${seat.name} pode conjurar a criatura do exílio.`],
  };
}

/** Where a spell goes once it is done with the stack; a copy just stops existing. */
function leaveStack(state: ArenaDuelState, item: StackItem, card: CardDef): ArenaDuelState {
  if (item.isCopy) return state;
  const seat = state.seats[item.controller];
  const back = item.kicked && !item.countered && !item.exileOnLeave && getCardScripts(card).buyback;
  const id = printedCardId(card.id);
  const zone = back ? { hand: [...seat.hand, `${id}#back_${state.nextInstanceSeq}`] } : item.exileOnLeave ? { exile: [...seat.exile, id] } : item.bottomOnLeave ? { deck: [...seat.deck, id] } : { graveyard: [...seat.graveyard, id] };
  return { ...state, seats: { ...state.seats, [item.controller]: { ...seat, ...zone } } };
}

/** What a permanent remembers of the spell it was; a copied spell becomes a token (CR 707.10f). */
const fromStack = (item: StackItem, card: CardDef): Partial<ArenaPermanent> => ({
  cast: { x: item.xValue ?? 0, kicked: item.kicked, ...(item.replicated ? { replicated: item.replicated } : {}), mana: item.isCopy ? undefined : item.mana },
  ...(item.gains ? { permanentKeywords: [HAS + item.gains] } : {}),
  ...(item.isCopy
    ? { isToken: true, tokenName: card.name, tokenPower: card.power, tokenToughness: card.toughness, tokenKeywords: getPrintedKeywords(card) }
    : {}),
});

function resolveTopItem(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam || state.stack.length === 0) return state;

  const stack = [...state.stack];
  const item = stack.pop()!;
  let next: ArenaDuelState = { ...state, stack };
  if (item.kind === 'ABILITY') return resolveStackAbility(next, item);

  const seatId = item.controller;
  const seat = next.seats[seatId];
  let card = CARDS_BY_ID.get(item.cardId);
  if (!seat || !card) return next;
  // Bestowed onto something that is gone: it resolves as the creature it also is (CR 702.103e).
  // Cast some other way (from the exile, without paying): the left door.
  if (isRoomCard(card) && openDoors(card.id) === undefined) card = CARDS_BY_ID.get(roomId(card.id, 1)) ?? card;
  if (!item.countered && isBestowed(card.id) && !(item.target && canCastSpellAtTarget(next, seatId, card, item.target))) card = CARDS_BY_ID.get(frontCardId(card.id))!;

  // If this spell was countered while on the stack, send directly to graveyard!
  if (item.countered) {
    return {
      ...leaveStack(next, item, card),
      log: [
        ...next.log,
        `🚫 ${card.name} foi anulada na Pilha e foi ${item.exileOnLeave ? 'exilada' : 'ao cemitério'}.`,
      ],
    };
  }

  // Resolution-time target contract (CR 608.2b): revalidate the chosen target(s).
  // If the target left the zone or became illegal, the spell fizzles cleanly.
  {
    if (!spellStillHasTarget(next, item, card)) {
      return {
        ...leaveStack(next, item, card),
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
      hasTurnEtbBuff ||
      getPrintedKeywords(card).some((k) => k.toLowerCase() === 'haste');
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
      ...fromStack(item, card),
      tapped: false,
      summoningSickness: !hasHaste,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      attachedGearId,
      tempKeywords: hasTurnEtbBuff ? ['Haste'] : undefined,
      counters: dynamicStartingLoyalty
        ? normalizeCounters({
            ...emptyCounters(),
            loyalty: tableLoyalty(next, seatId, card, dynamicStartingLoyalty),
            ...(hasTurnEtbBuff ? { plusOne: 1 } : {}),
          })
        : hasTurnEtbBuff
          ? normalizeCounters({ ...emptyCounters(), plusOne: 1 })
          : emptyCounters(),
      // Rule 903.3: the commander keeps its designation in every zone (e.g. cast from hand).
      isCommander:
        (item.kind === 'COMMANDER' && !item.isCopy) ||
        (next.rulesMode === 'OFFICIAL_MTG' &&
          !item.isCopy &&
          seat.commanderCardId === card.id &&
          !seat.commanderInZone &&
          !commanderPermanent(next, seatId)),
    };
    const entersWith =
      card.id === 'simic-hydroid-krasis' ? (item.xValue ?? 0) : (item.delvedSpells ?? 0);
    if (item.castAs === 'DASH') {
      perm.summoningSickness = false;
      perm.permanentKeywords = ['Haste'];
      perm.leavesAtEndStep = 'HAND';
    }
    if (item.castAs === 'SNEAK') {
      perm.tapped = true;
      perm.summoningSickness = false;
      // Attacking the same player as the creature that went back to the hand.
      if (next.combat.defenderSeatId && next.activeSeatId === seatId) next = { ...next, combat: { ...next.combat, attackers: [...next.combat.attackers, perm.instanceId] } };
    }
    if (item.castAs === 'BLITZ') {
      perm.summoningSickness = false;
      perm.permanentKeywords = ['Haste', `${HAS}When this creature dies, draw a card.`];
      perm.leavesAtEndStep = 'SACRIFICE';
    }
    if (item.castAs === 'ESCAPE') perm.escaped = true;
    if (item.castAs === 'WARP') perm.leavesAtEndStep = 'WARP';
    if (item.castAs === 'IMPENDING') perm.impending = parseImpending(card)?.time;
    if (item.castAs === 'PROTOTYPE') {
      const proto = parsePrototype(card);
      if (proto) {
        perm.basePower = proto.power;
        perm.baseToughness = proto.toughness;
        perm.tokenColors = proto.colors;
        perm.prototypeMv = proto.mv;
      }
    }
    if (entersWith > 0) {
      perm.counters = normalizeCounters({
        ...perm.counters,
        plusOne: perm.counters.plusOne + entersWith,
      });
    }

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

    // The sacrifice waits under the enter trigger, so that one still resolves first.
    if (item.castAs === 'EVOKE') next = queueTrigger(next, seatId, card, { effect: 'EVOKE', source: perm });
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
      const total = ALL_MANA.reduce((sum, c) => sum + poolAfter[c], 0);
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
      ...fromStack(item, card),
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
      ...fromStack(item, card),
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
    if (item.castAs === 'EVOKE') withEnch = queueTrigger(withEnch, seatId, card, { effect: 'EVOKE', source: perm });

    if (subtype === 'SAGA' && readsChapter(card, 1)) {
      withEnch = tellChapter(withEnch, seatId, perm.instanceId, card, 1);
    } else if (subtype === 'SAGA') {
      withEnch = unreadChapter(withEnch, card, 1);
      const ch1List = looseChapters(card, 1);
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
    } else if (subtype === 'AURA' && getCardScripts(card).enchantPlayer) {
      const cursed = item.target?.seatId ?? getEnemySeatIds(withEnch, seatId)[0];
      if (cursed && !withEnch.seats[cursed].eliminated) {
        withEnch = setPermanent(withEnch, seatId, perm.instanceId, (p) => ({ ...p, chosenSeat: cursed, onPlayer: true }));
        withEnch = { ...withEnch, log: [...withEnch.log, `✨ ${card.name} foi anexada a ${withEnch.seats[cursed].name}.`] };
      }
    } else if (subtype === 'AURA' && !getCardScripts(card).enchantYard) {
      const targetSeatId = item.target?.seatId ?? seatId;
      const targetPermId = item.target?.permanentId;
      const targetSeatNow = withEnch.seats[targetSeatId];
      const targetPermNow = targetPermId
        ? targetSeatNow?.battlefield.find((p) => p.instanceId === targetPermId)
        : undefined;
      const { enchant } = getCardScripts(card);
      const fits = targetPermNow && (enchant ? matchesPermFilter(withEnch, seatId, targetPermNow, enchant, perm.instanceId) : isPermanentCurrentlyCreature(withEnch, targetPermNow));
      if (!targetPermNow || !fits) {
        withEnch = {
          ...withEnch,
          seats: {
            ...withEnch.seats,
            [seatId]: {
              ...withEnch.seats[seatId],
              battlefield: withEnch.seats[seatId].battlefield.filter(
                (p) => p.instanceId !== perm.instanceId
              ),
              // A copied Aura is a token: it just stops existing.
              graveyard: item.isCopy ? withEnch.seats[seatId].graveyard : [...withEnch.seats[seatId].graveyard, card.id],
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
                  ? applyEquipmentGrant(p, grant, perm.instanceId)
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
    // Auras too have things to choose, or counters to bring, as they enter.
    const aura = subtype === 'AURA' ? withEnch.seats[seatId].battlefield.find((p) => p.instanceId === perm.instanceId) : undefined;
    if (aura) withEnch = applyEntersWith(withEnch, seatId, aura);

    return enforceLegendRuleSba(withEnch, seatId);
  }

  // Instant / Sorcery -> graveyard + full automatic MTG rules resolution
  next = leaveStack(next, item.rebounds ? { ...item, exileOnLeave: true } : item, card);
  if (item.rebounds && !item.isCopy) {
    next = {
      ...next,
      delayedScripts: [...(next.delayedScripts ?? []), { at: 'YOUR_UPKEEP', run: looseRun(seatId, card.id), ops: [{ op: 'MAY', then: [{ op: 'CAST_EXILED' }], else: [], text: '' }] }],
    };
  }

  const script = scriptOfItem(item);
  if (script) {
    return (
      runItemScript(next, item, script) ?? { ...next, log: [...next.log, `💨 ${card.name} fez fizzle: o alvo não é mais legal.`] }
    );
  }

  // Real Counterspell resolution on A Pilha!
  if (card.rulesId === 'COUNTER_TARGET_SPELL') {
    return resolveCounterspell(next, seatId, card);
  }

  const scripted = resolvePrintedSpell(next, item, card);
  if (scripted.done) return checkArenaWinner(scripted.state);
  next = scripted.state;

  // Rabid Bite: your creature deals damage equal to its power to the target (one-sided).
  if (/target creature you control deals damage equal to its power to target creature you don't control/i.test(getFullOracleText(card))) {
    const mine = strongestCreature(next, seatId);
    const foe = item.target?.permanentId
      ? next.seats[item.target.seatId].battlefield.find((p) => p.instanceId === item.target?.permanentId)
      : undefined;
    const pick = foe ? { eid: item.target!.seatId, perm: foe } : pickFightTarget(next, seatId, mine);
    if (!mine || !pick) return next;
    return fightCreatures(next, seatId, mine, pick.eid, pick.perm, card.name, true);
  }

  // A chosen mode of a modal spell always resolves from its own printed text.
  const printedModes = parseOracleSpellModes(card);
  const isModal = printedModes.length >= 2;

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
    if (showsTo(state, seatId) && opp.hand.length > 0) {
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

  if (card.rulesId === 'DAMAGE_3_CREATURE_OR_ARTIFACT' && item.chosenModeIndex === undefined) {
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
    if (tDef?.type === 'ARTIFACT' && !isPermanentCurrentlyCreature(next, targetPerm)) {
      return destroyPermanent(
        {
          ...next,
          log: [
            ...next.log,
            `🔥 ${card.name} destruiu artefato ${tDef.name} de ${next.seats[targetSeatId].name}!`,
          ],
        },
        targetSeatId,
        targetPerm.instanceId,
        card.name
      );
    }
    const hit = incoming(next, { seatId, cardId: card.id }, { seatId: targetSeatId, perm: targetPerm }, 3);
    next = {
      ...hit.state,
      log: [
        ...hit.state.log,
        `🔥 ${card.name} causou ${hit.amount} de dano em ${targetPerm.tokenName ?? tDef?.name ?? 'criatura'}!`,
      ],
    };
    return dealDamageToPermanent(next, targetSeatId, targetPerm.instanceId, hit.amount, card.name, { sure: hit.sure });
  }

  if (
    (card.rulesId === 'DEAL_3_ANY_TARGET' || card.rulesId === 'TORCH_DEAL_2_OR_3') &&
    !(
      isModal &&
      (item.chosenModeIndex !== undefined ||
        !printedModes[0].actions.some((a) => a.kind === 'DEAL_DAMAGE'))
    )
  ) {
    const isTorch = card.id === 'torch-the-tower';
    // Bargain is an additional cost: a token is given up when 3 damage kills and 2 does not.
    const bargainTarget =
      isTorch && target?.permanentId
        ? targetSeat.battlefield.find((p) => p.instanceId === target.permanentId)
        : undefined;
    const bargainFodder =
      bargainTarget && arenaGetEffectiveStats(next, bargainTarget).toughness === 3
        ? next.seats[seatId].battlefield.find((p) => p.isToken)
        : undefined;
    if (bargainFodder) {
      next = killArenaCreature(next, seatId, bargainFodder.instanceId, `Barganha (${card.name})`, false, false, true);
    }
    const printedDamage = printedModes[0]?.actions.find((a) => a.kind === 'DEAL_DAMAGE')?.amount;
    const printed =
      (bargainFodder ? 3 : (printedDamage ?? (card.rulesId === 'TORCH_DEAL_2_OR_3' ? 2 : 3))) +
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
      next = applyHpDelta(next, seatId, printed, card.name);
    }

    if (targetPerm) {
      const hit = incoming(next, { seatId, cardId: card.id }, { seatId: targetSeatId, perm: targetPerm }, printed);
      next = hit.state;
      const dmg = hit.amount;
      if (dmg <= 0) return next;
      const targetCard = CARDS_BY_ID.get(extractCardId(targetPerm.cardId));
      const tName = targetPerm.tokenName ?? targetCard?.name ?? 'criatura';
      next = emitEvent(
        {
          ...next,
          log: [...next.log, `🔥 ${card.name} causou ${dmg} de dano em ${tName}!`],
        },
        {
          type: 'STRIKE_DAMAGE',
          seatId,
          targetSeatId,
          targetPermId: targetPerm.instanceId,
          cardId: card.id,
          label: `${card.name} (${dmg} dano em ${tName})`,
          popupText: `-${dmg}`,
          value: -dmg,
          heavy: dmg >= 4,
        }
      );
      return checkArenaWinner(
        dealDamageToPermanent(next, targetSeatId, targetPerm.instanceId, dmg, card.name, {
          exileIfDies: card.id === 'torch-the-tower',
          sure: hit.sure,
        })
      );
    }

    const { state: burnt, dealt: dmg } = burnPlayer(next, seatId, targetSeatId, printed, card.id, card.name);
    next = burnt;
    if (dmg <= 0) return next;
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
        next = killArenaCreature(
          next,
          seatId,
          sacCand.instanceId,
          'Custo de Deadly Precision',
          false,
          false,
          true
        );
        next = {
          ...next,
          log: [...next.log, `💀 ${seat.name} sacrificou ${sacName} para pagar Deadly Precision.`],
        };
      }
    }
    // A chosen target that left makes the spell do nothing: it never moves to another one (CR 608.2b).
    const rawTargetPerm = target?.permanentId
      ? targetSeat.battlefield.find((p) => p.instanceId === target.permanentId)
      : targetSeat.battlefield.find((p) => {
          const def = getArenaPermanentCardDef(p);
          return def && def.type === 'CREATURE' && isLegalRemovalTarget(card, def);
        });

    const rawTargetCard = rawTargetPerm ? getArenaPermanentCardDef(rawTargetPerm) : undefined;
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

    next = destroyPermanent(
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
    const x = item.xValue ?? 0;
    const withGain = drawCards(x > 0 ? applyHpDelta(next, seatId, x, card.name) : next, seatId, x);
    const cur = withGain.seats[seatId];
    return emitEvent(
      {
        ...withGain,
        seats: {
          ...withGain.seats,
          [seatId]: cur,
        },
        log: [...withGain.log, `✨ ${seat.name} ganhou +${x} HP e comprou ${x} carta(s) com ${card.name}!`],
      },
      {
        type: 'LIFE_CHANGE',
        seatId,
        targetSeatId: seatId,
        cardId: card.id,
        label: `${card.name}: +${x} HP e ${x} carta(s)`,
        popupText: `+${x} HP`,
        value: x,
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
    if (showsTo(state, seatId)) {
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

  // Universal Oracle Instant/Sorcery & Modal Spell Resolution (Scryfall / Dynamic / Set Cards)
  if (
    card.id !== 'opt' &&
    card.id !== 'consider' &&
    card.id !== 'ponder-scroll'
  ) {
    const modes = parseOracleSpellModes(card);
    if (modes.length > 0) {
      let chosenMode =
        item.chosenModeIndex !== undefined && modes[item.chosenModeIndex]
          ? modes[item.chosenModeIndex]
          : modes[0];
      if (item.chosenModeIndex === undefined && modes.length >= 2) {
        const hasEnemyOnStack = next.stack.some(
          (s) => s.kind !== 'ABILITY' && s.controller !== seatId && !s.countered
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

      // "Choose two": the second mode picks its own best target.
      if (/^choose two\b/im.test(getFullOracleText(card))) {
        const second = modes.find((m) => m !== chosenMode);
        if (second) {
          next = executeOracleActions(next, seatId, card, second.actions, {
            xValue: item.xValue,
            labelPrefix: `[${card.name} · ${second.label}]`,
          });
        }
      }

      return checkArenaWinner(
        executeOracleActions(next, seatId, card, chosenMode.actions, {
          target: item.target,
          ownSide: spellReachesOwnSide(card, oracleActionTargetKind(chosenMode.actions)),
          xValue: item.xValue,
          labelPrefix: `[${card.name}${modes.length >= 2 ? ` · ${chosenMode.label}` : ''}]`,
        })
      );
    }
  }

  // Interactive Scry 1 / Surveil 1 for Opt / Consider when cast by human PLAYER
  if ((card.id === 'opt' || card.id === 'consider') && showsTo(state, seatId) && next.seats[seatId].deck.length > 0) {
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
  return checkArenaWinner(
    drawCards({ ...next, log: [...next.log, `🧠 ${seat.name} resolveu ${card.name}: compra ${drawCount} carta(s).`] }, seatId, drawCount)
  );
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
    return dealDamageToPermanent(logged, tSeatId, tPerm.instanceId, 2, 'Mugic PING');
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

export const arenaActivateAbility = (state: ArenaDuelState, seatId: SeatId, permanentInstanceId: string): ArenaDuelState =>
  withAbilityTax(state, seatId, permanentInstanceId, (s) => firebreathe(s, seatId, permanentInstanceId));

function firebreathe(
  state: ArenaDuelState,
  seatId: SeatId,
  permanentInstanceId: string
): ArenaDuelState {
  if (state.winnerTeam || arenaTowerAbilityBlock(state, seatId, permanentInstanceId)) return state;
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
    pushAbility({
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: { ...seat.manaPool, R: seat.manaPool.R - 1 },
        },
      },
      log: [...state.log, `🔥 ${seat.name} pagou {R}: ${card.name} (+1/+0).`],
    },
      { controller: seatId, card, label: '+1/+0' },
      { type: 'FIREBREATHING', sourcePermId: permanentInstanceId }
    ),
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
    if (p.tapped && /as long as this creature is untapped, creatures can't attack you/.test(low)) continue;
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

const mustAttack = (state: ArenaDuelState, perm: ArenaPermanent): boolean =>
  Boolean(perm.goaded || hasMark(perm, 'Must Attack')) && arenaCanAttack(perm, state);

/** Goes into combat; "at the beginning of combat" abilities go on the stack before attackers are declared. */
export function arenaBeginCombat(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam || state.phase !== 'MAIN_1' || state.stack.length > 0) return state;
  const seatId = state.activeSeatId;
  const { untapCombats } = state.turnFlags;
  const seat = state.seats[seatId];
  const ready: ArenaDuelState = untapCombats
    ? {
        ...state,
        turnFlags: { ...state.turnFlags, untapCombats: untapCombats - 1 },
        seats: { ...state.seats, [seatId]: { ...seat, battlefield: seat.battlefield.map((p) => (p.tapped && isPermanentCurrentlyCreature(state, p) ? { ...p, tapped: false } : p)) } },
        log: [...state.log, `🔁 As criaturas de ${seat.name} desviraram para o combate adicional.`],
      }
    : state;
  return raiseTriggers(state, noteEvent({ ...ready, phase: 'COMBAT_DECLARE_ATTACKERS' }, { on: 'COMBAT', seatId }));
}

export function arenaDeclareAttackers(
  state: ArenaDuelState,
  attackerIds: string[],
  defenderSeatId: SeatId,
  planeswalkerTargets?: Record<string, string>
): ArenaDuelState {
  if (state.winnerTeam || state.stack.length > 0) return state;
  let active = state.seats[state.activeSeatId];
  let valid = attackerIds
    .filter((id) => {
      const p = active.battlefield.find((x) => x.instanceId === id);
      return p ? arenaCanAttack(p, state) && !lacksToAttack(state, p, defenderSeatId) && (!p.summoningSickness || arenaHasKeyword(p, 'haste') || asIfHaste(state, p, 'ATTACK', defenderSeatId)) : false;
    })
    .slice(0, arenaMaxAttackers(state, state.activeSeatId));
  const missing = getAttackTaxPerCreature(state, defenderSeatId) > 0 ? 0 : arenaForcedAttackers(state, state.activeSeatId) - valid.length;
  const obliged = active.battlefield.filter((p) => !valid.includes(p.instanceId) && mustAttack(state, p));
  if (missing <= 0 && obliged.length > 0 && getAttackTaxPerCreature(state, defenderSeatId) === 0) {
    valid = [...valid, ...obliged.map((p) => p.instanceId)].slice(0, arenaMaxAttackers(state, state.activeSeatId));
    state = { ...state, log: [...state.log, `📯 ${obliged.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name).join(', ')} precisa atacar neste turno.`] };
  }
  if (missing > 0) {
    const pushed = active.battlefield.filter((p) => !valid.includes(p.instanceId) && arenaCanAttack(p, state)).slice(0, missing);
    valid = [...valid, ...pushed.map((p) => p.instanceId)];
    state = {
      ...state,
      log: [...state.log, `📯 [Investida Forçada] ${pushed.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name).join(', ')} teve de atacar.`],
    };
  }
  if (state.towerModifiers) state = towerUse(state, 'N25');
  if (valid.length === 1) {
    const lonely = active.battlefield.find((p) => p.instanceId === valid[0]);
    if (lonely && hasMark(lonely, "Can't Attack Alone")) {
      valid = [];
      state = { ...state, log: [...state.log, `⚠️ ${lonely.tokenName ?? getArenaPermanentCardDef(lonely)?.name} não pode atacar sozinha.`] };
    }
  }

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

  if (planeswalkerTargets) {
    const guarded = payToAttackPlaneswalkers(state, valid, planeswalkerTargets, defenderSeatId);
    state = guarded.state;
    planeswalkerTargets = guarded.targets;
    active = state.seats[state.activeSeatId];
    taxNotes.push(...guarded.notes);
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
  const n14Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'N14', state.turn);
  const n19Rank = getSeatModifierRank(state.towerModifiers, state.activeSeatId, 'N19', state.turn);
  const attacking = valid.flatMap((id) => active.battlefield.filter((p) => p.instanceId === id));
  const grounded = new Set(
    attacking.filter((p) => arenaHasKeyword(p, 'flying')).slice(0, n14Rank === 3 ? undefined : n14Rank).map((p) => p.instanceId)
  );
  const worn = new Set(
    attacking.filter((p) => !arenaHasKeyword(p, 'vigilance') && !p11Set.has(p.instanceId)).slice(0, n19Rank).map((p) => p.instanceId)
  );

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
      skipsUntap: worn.has(p.instanceId) || p.skipsUntap,
      tempSuppressedKeywords: grounded.has(p.instanceId) ? ['flying'] : p.tempSuppressedKeywords,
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
        ...(planeswalkerTargets
          ? {
              planeswalkerTargets: Object.fromEntries(
                Object.entries(planeswalkerTargets).filter(
                  ([aid, pwId]) =>
                    valid.includes(aid) &&
                    state.seats[defenderSeatId].battlefield.some(
                      (p) =>
                        p.instanceId === pwId && isPlaneswalkerCard(getArenaPermanentCardDef(p))
                    )
                )
              ),
            }
          : {}),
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
      next = applyHpDelta(next, state.activeSeatId, -loss, 'Pedágio de Sangue');
    }
  }

  // Dreadhorde Invasion: Zombie tokens with power 6 or greater gain lifelink when attacking.
  if (active.battlefield.some((p) => extractCardId(p.cardId) === 'dreadhorde-invasion')) {
    for (const aid of valid) {
      const z = next.seats[state.activeSeatId].battlefield.find((p) => p.instanceId === aid);
      const isZombie = z && (/zumbi|zombie/i.test(`${z.tokenName ?? ''} ${z.tokenSubtype ?? ''}`));
      if (!z?.isToken || !isZombie || arenaGetEffectiveStats(next, z).power < 6) continue;
      next = setPermanent(next, state.activeSeatId, aid, (p) => ({
        ...p,
        tempKeywords: [...(p.tempKeywords ?? []), 'Lifelink'],
      }));
    }
  }

  for (const rider of active.battlefield) {
    const riderCard = getArenaPermanentCardDef(rider);
    if (rider.isToken || !riderCard || extractCardId(rider.cardId) !== 'hellrider') continue;
    next = queueTrigger(next, state.activeSeatId, riderCard, {
      effect: 'HELLRIDER',
      source: rider,
      defenderSeatId,
      amount: valid.length,
    });
  }

  next = { ...next, turnFlags: { ...next.turnFlags, attackedBySeat: { ...next.turnFlags.attackedBySeat, [state.activeSeatId]: true } } };
  next = noteEvent(next, { on: 'YOU_ATTACK', seatId: state.activeSeatId, otherSeatId: defenderSeatId, amount: valid.length });
  const sent = next.turnFlags.attackersBySeat ?? {};
  next = { ...next, turnFlags: { ...next.turnFlags, combats: (next.turnFlags.combats ?? 0) + 1, attackersBySeat: { ...sent, [state.activeSeatId]: (sent[state.activeSeatId] ?? 0) + valid.length } } };
  for (const aid of valid) {
    const perm = next.seats[state.activeSeatId].battlefield.find((p) => p.instanceId === aid);
    if (perm) {
      next = setPermanent(next, state.activeSeatId, aid, (p) => ({ ...p, goaded: undefined, attackedOn: abilityTurnKey(next), attacks: { turn: abilityTurnKey(next), times: (p.attacks?.turn === abilityTurnKey(next) ? p.attacks.times : 0) + 1 } }));
      next = noteEvent(next, { on: 'ATTACKS', seatId: state.activeSeatId, perm: lastKnown(next, state.activeSeatId, perm), otherSeatId: defenderSeatId, alone: valid.length === 1, together: valid.length });
    }
    const card = perm && CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!perm || !card) continue;
    next = queueTrigger(next, state.activeSeatId, card, { effect: 'ATTACK', source: perm, defenderSeatId });
  }

  return orderNewTriggers(state, checkArenaWinner(next));
}

/** "Whenever this attacks": card scripts first, then the generic Oracle text. */
function resolveAttackTrigger(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  card: CardDef,
  defenderSeatId: SeatId
): ArenaDuelState {
  if (ARCHON_TRIGGER.test(getFullOracleText(card))) return archonTrigger(state, seatId, card, defenderSeatId);
  let next = state;
  const milled = /defending player exiles the top (twenty|\d+) cards of their library/i.exec(getFullOracleText(card))?.[1];
  if (milled) {
    const amount = milled.toLowerCase() === 'twenty' ? 20 : Number(milled);
    const victim = next.seats[defenderSeatId];
    next = pushTrigger(
      {
        ...next,
        seats: {
          ...next.seats,
          [defenderSeatId]: {
            ...victim,
            deck: victim.deck.slice(amount),
            exile: [...victim.exile, ...victim.deck.slice(0, amount).map((id) => extractCardId(id))],
          },
        },
      },
      'ATTACK',
      card.name,
      next.seats[seatId].name,
      `${victim.name} exilou ${Math.min(amount, victim.deck.length)} cartas do topo do grimório.`
    );
  }
  // Tokens created "attacking" only join a combat that is still waiting for blocks.
  const joinsCombat = state.combat.defenderSeatId !== null;
  const def = card;
  if (def) {
    // Cards read from their text have it written out: see KEYWORD_TEXT in cardScripts.ts.
    const mobCount = getDynamicCardRecord(def.id) ? 0 : getMobilizeCount(def);
    for (let m = 0; m < mobCount; m += 1) {
      const beforeIds = new Set(
        next.seats[seatId].battlefield.map((p) => p.instanceId)
      );
      next = arenaCreateToken(next, seatId, 'SOLDIER');
      const createdIds = next.seats[seatId].battlefield
        .filter((p) => !beforeIds.has(p.instanceId))
        .map((p) => p.instanceId);
      if (createdIds.length > 0) {
        next = {
          ...next,
          seats: {
            ...next.seats,
            [seatId]: {
              ...next.seats[seatId],
              battlefield: next.seats[seatId].battlefield.map((p) =>
                createdIds.includes(p.instanceId)
                  ? { ...p, tapped: true, summoningSickness: false }
                  : p
              ),
            },
          },
          combat: {
            ...next.combat,
            attackers: joinsCombat ? [...next.combat.attackers, ...createdIds] : next.combat.attackers,
          },
          log: [
            ...next.log,
            `⚔️ [Mobilize] ${def.name} criou ${createdIds.length} ficha(s) Guerreiro 1/1 atacando!`,
          ],
        };
      }
    }
  }
  const scripted = runCardScript(next, seatId, perm, card, 'ATTACK', defenderSeatId);
  if (scripted) return scripted;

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
          state.seats[seatId].name,
          `${defender.name} revelou ${topCard.name} (Terreno) e colocou na mão.`
        );
      } else {
        next = pushTrigger(
          next,
          'ATTACK',
          card.name,
          state.seats[seatId].name,
          `${defender.name} revelou ${topCard?.name ?? 'carta'} (não é terreno).`
        );
      }
    }
  } else if (card.rulesId === 'ETB_OR_ATTACK_TUTOR_2_LANDS') {
    next = arenaTutorBasicLands(next, seatId, 1, false);
    next = pushTrigger(
      next,
      'ATTACK',
      card.name,
      state.seats[seatId].name,
      'Buscou 1 terreno ao atacar!'
    );
  } else if (card.rulesId === 'ETB_CREATE_TWO_ZOMBIES') {
    next = arenaCreateToken(next, seatId, 'ZOMBIE');
    next = arenaCreateToken(next, seatId, 'ZOMBIE');
    next = pushTrigger(
      next,
      'ATTACK',
      card.name,
      state.seats[seatId].name,
      'Criou 2 fichas de Zumbi 2/2 ao atacar!'
    );
  } else if (
    /whenever you attack, for each opponent, create a 1\/1 white human soldier creature token/i.test(
      getFullOracleText(card)
    )
  ) {
    // Adeline, Resplendent Cathar: create a tapped attacking human soldier per opponent
    const enemyIds = getEnemySeatIds(next, seatId);
    const mult = arenaTokenMultiplier(next, seatId);
    const newTokens: ArenaPermanent[] = [];
    for (const _enemyId of enemyIds) {
      for (let i = 0; i < mult; i += 1) {
        newTokens.push({
          instanceId: `tok_adeline_${next.nextInstanceSeq + newTokens.length}_${Math.random().toString(36).slice(2, 6)}`,
          cardId: 'token-human-soldier',
          controller: seatId,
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
          [seatId]: {
            ...next.seats[seatId],
            battlefield: [
              ...next.seats[seatId].battlefield,
              ...newTokens,
            ],
          },
        },
        combat: {
          ...next.combat,
          attackers: joinsCombat
            ? [...next.combat.attackers, ...attackingIds]
            : next.combat.attackers,
        },
        log: [
          ...next.log,
          `⚔️ [Adeline] ${state.seats[seatId].name} criou ${newTokens.length} ficha(s) Soldado Humano 1/1 atacando!`,
        ],
      };
    }
  } else if (state.rulesMode !== 'OFFICIAL_MTG' && card.rulesId === 'WOTS_GIDEON_BLACKBLADE') {
    const targetId = state.combat.attackers.find((x) => x !== perm.instanceId) ?? perm.instanceId;
    next = addCounterToPermanent(next, seatId, targetId, {
      plusOne: 1,
    });
    next = pushTrigger(
      next,
      'ATTACK',
      card.name,
      state.seats[seatId].name,
      'Colocou marcador +1/+1 em uma criatura atacante!'
    );
  } else if (!perm.isToken && getMobilizeCount(card) === 0) {
    const shortName = card.name.split(/,| \/\//)[0].toLowerCase();
    const line = getFullOracleText(card)
      .split('\n')
      .find((l) => {
        const subject = l.match(/^whenever (.+?)(?: enters or)? attacks,/i)?.[1]?.toLowerCase();
        return subject === 'this creature' || subject === shortName;
      });
    if (line) next = runTriggeredText(next, seatId, perm, card, line, 'ATTACK');
  }

  return next;
}

export const BLOCK_TOLL = /^as long as (?:this creature|~) is attacking, creatures can't block unless their controller pays \{(\d+)\} for each of those creatures\.?$/im;
export function arenaAssignBlockers(
  state: ArenaDuelState,
  pairs: BlockerAssignment[]
): ArenaDuelState {
  // Attack triggers resolve before blocks are declared (CR 508.2, 509.1).
  state = arenaResolveWholeStack(state);
  if (state.winnerTeam || !state.combat.defenderSeatId) return state;
  const defenderSeat = state.combat.defenderSeatId;
  const atkSeat = state.seats[state.activeSeatId];
  const defSeat = state.seats[defenderSeat];
  const used = new Set<string>();
  const valid: BlockerAssignment[] = [];
  /** Archangel of Tithes: a price for each creature that blocks. */
  const toll = atkSeat.battlefield.reduce((n, p) => n + (state.combat.attackers.includes(p.instanceId) ? Number(getFullOracleText(getArenaPermanentCardDef(p) ?? EMPTY_CARD).match(BLOCK_TOLL)?.[1] ?? 0) : 0), 0);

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
    if (used.size >= arenaMaxBlockers(state, defenderSeat)) break;
    if (toll > 0) {
      const paid = payAbilityCost(state, defenderSeat, blk.instanceId, getArenaPermanentCardDef(blk) ?? EMPTY_CARD, parseAbilityCost(`{${toll}}`)!);
      if (!paid) {
        state = { ...state, log: [...state.log, `⚠️ ${blk.tokenName ?? getArenaPermanentCardDef(blk)?.name} não bloqueou: faltou mana para pagar {${toll}}.`] };
        continue;
      }
      state = paid;
    }
    used.add(pair.blockerId);
    valid.push(pair);
  }

  /** A block somebody is obliged to make; it takes the place of the one their controller chose. */
  const oblige = (blocker: ArenaPermanent, attackerId: string): void => {
    if (!used.has(blocker.instanceId) && used.size >= arenaMaxBlockers(state, defenderSeat!)) return;
    const at = valid.findIndex((p) => p.blockerId === blocker.instanceId);
    if (at >= 0) valid.splice(at, 1);
    used.add(blocker.instanceId);
    valid.push({ attackerId, blockerId: blocker.instanceId });
  };
  const attacking = state.combat.attackers.flatMap((id) => atkSeat.battlefield.find((p) => p.instanceId === id) ?? []);
  for (const blocker of defSeat.battlefield) {
    // "Blocks ~ this turn if able", "all creatures able to block ~ do so".
    const wants = (atk: ArenaPermanent) => (hasMark(blocker, `Must Block ${atk.instanceId}`) || hasMark(atk, 'Lure')) && arenaCanBlock(blocker, atk, state);
    const called = attacking.filter(wants);
    if (called.length === 0 || called.some((atk) => valid.some((p) => p.attackerId === atk.instanceId && p.blockerId === blocker.instanceId))) continue;
    oblige(blocker, called[0].instanceId);
  }

  // "Must be blocked this turn if able": an idle creature that can block does so.
  for (const attackerId of state.combat.attackers) {
    const atk = atkSeat.battlefield.find((p) => p.instanceId === attackerId);
    if (!atk || !hasMark(atk, 'Must Be Blocked') || blockersNeeded(atk) > 1 || valid.some((p) => p.attackerId === attackerId)) continue;
    if (used.size >= arenaMaxBlockers(state, defenderSeat)) break;
    const idle = defSeat.battlefield.find((p) => !used.has(p.instanceId) && arenaCanBlock(p, atk, state));
    if (!idle) continue;
    used.add(idle.instanceId);
    valid.push({ attackerId, blockerId: idle.instanceId });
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
  const alone = valid.length === 1 ? defSeat.battlefield.find((p) => p.instanceId === valid[0].blockerId) : undefined;
  const menaceSafeValid = valid.filter((pair) => {
    if (alone && hasMark(alone, "Can't Block Alone")) return false;
    const atk = atkSeat.battlefield.find((p) => p.instanceId === pair.attackerId);
    if (atk && blockMarks(atk).includes("Can't Be Blocked By More Than One") && valid.find((p) => p.attackerId === pair.attackerId) !== pair) return false;
    const need = atk ? blockersNeeded(atk) : 1;
    if (!atk || need < 2) return true;
    const cnt = blockerCountByAtk.get(pair.attackerId) ?? 0;
    if (cnt < need) {
      const atkName =
        atk.tokenName ?? CARDS_BY_ID.get(extractCardId(atk.cardId))?.name ?? 'atacante';
      menaceRejectedLogs.push(
        need === 2 ? `⚠️ ${atkName} tem Ameaçar (Menace) — não pode ser bloqueado por apenas 1 criatura!` : `⚠️ ${atkName} só pode ser bloqueado por ${need} ou mais criaturas.`
      );
      return false;
    }
    return true;
  });

  const blockedIds = new Set(menaceSafeValid.map((b) => b.attackerId));
  const defenderId = defenderSeat;
  let declared: ArenaDuelState = {
    ...applyTowerBlockEffects(state, menaceSafeValid),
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
  const seen = (sid: SeatId, id: string, on: 'BLOCKS' | 'BLOCKED' | 'BLOCKED_BY' | 'UNBLOCKED', otherSeatId: SeatId, otherId?: string) => {
    const perm = declared.seats[sid].battlefield.find((p) => p.instanceId === id);
    const other = declared.seats[otherSeatId].battlefield.find((p) => p.instanceId === otherId);
    if (perm) {
      declared = noteEvent(declared, { on, seatId: sid, perm: lastKnown(declared, sid, perm), otherSeatId, ...(other ? { other: lastKnown(declared, otherSeatId, other) } : {}) });
    }
  };
  for (const { blockerId, attackerId } of menaceSafeValid) {
    seen(defenderId, blockerId, 'BLOCKS', state.activeSeatId, attackerId);
    seen(state.activeSeatId, attackerId, 'BLOCKED_BY', defenderId, blockerId);
  }
  for (const id of blockedIds) seen(state.activeSeatId, id, 'BLOCKED', defenderId);
  for (const id of state.combat.attackers) if (!blockedIds.has(id)) seen(state.activeSeatId, id, 'UNBLOCKED', defenderId);
  return raiseTriggers(state, declared);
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
        p.isCommander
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
  const maxBlockers = arenaMaxBlockers(state, defenderSeatId);
  const tableToughness =
    getSeatModifierRank(state.towerModifiers, defenderSeatId, 'P05', state.turn) -
    (getSeatModifierRank(state.towerModifiers, defenderSeatId, 'N12', state.turn) > 0 ? 1 : 0);
  const pairs: BlockerAssignment[] = [];
  const totalIncoming = attackers.reduce(
    (s, a) =>
      s +
      (state.combat.planeswalkerTargets?.[a.instanceId]
        ? 0
        : arenaGetEffectiveStats(state, a).power * (arenaHasKeyword(a, 'double strike') ? 2 : 1)),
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
      (arenaHasKeyword(b, 'first strike') || arenaHasKeyword(b, 'double strike')) &&
      !arenaHasKeyword(a, 'first strike') &&
      !arenaHasKeyword(a, 'double strike') &&
      canKillAttacker(b, a)
    ) {
      return true;
    }
    if (isTactical && arenaHasKeyword(a, 'deathtouch') && aSt.power > 0) {
      return false;
    }
    return bSt.toughness + tableToughness > aSt.power;
  };

  for (const atk of attackers) {
    if (used.size >= maxBlockers) break;
    const aSt = arenaGetEffectiveStats(state, atk);
    const legal = blockers.filter(
      (b) => !used.has(b.instanceId) && arenaCanBlock(b, atk, state)
    );
    if (legal.length === 0) continue;

    // Official MTG Rule 702.111b (Menace / Ameaçar): requires 2+ blockers
    const need = blockersNeeded(atk);
    if (need > 1) {
      if (legal.length < need || used.size + need > maxBlockers) continue;
      if (emergency || aSt.power >= 3) {
        const sorted = [...legal].sort(
          (a, b) =>
            arenaGetEffectiveStats(state, a).power -
            arenaGetEffectiveStats(state, b).power
        );
        for (const b of sorted.slice(0, need)) {
          used.add(b.instanceId);
          pairs.push({ attackerId: atk.instanceId, blockerId: b.instanceId });
        }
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
  let next = noteEvent(state, { on: 'HITS_PLAYER', seatId: atkSeatId, perm: lastKnown(state, atkSeatId, atk), otherSeatId: defSeatId, amount: dmgDealt, combat: true });
  const atkSeat = next.seats[atkSeatId];
  const card = CARDS_BY_ID.get(extractCardId(atk.cardId));

  // Track Commander Damage automatically (Official Rule 903.10a: ONLY the specific Commander permanent!)
  if (atk.isCommander) {
    const defSeat = next.seats[defSeatId];
    // Rule 903.10a counts by commander, so one that changed sides keeps its tally.
    const leader = atk.owner ?? atkSeatId;
    const prevCmd = defSeat.commanderDamageTaken?.[leader] ?? 0;
    const totalCmd = prevCmd + dmgDealt;
    next = {
      ...next,
      seats: {
        ...next.seats,
        [defSeatId]: {
          ...defSeat,
          commanderDamageTaken: {
            ...defSeat.commanderDamageTaken,
            [leader]: totalCmd,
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
  } else if (
    card?.id === 'ragavan-nimble-pilferer' &&
    next.rulesMode === 'OFFICIAL_MTG'
  ) {
    next = arenaCreateToken(next, atkSeatId, 'TREASURE');
    next = pushTrigger(
      next,
      'COMBAT_DMG',
      card.name,
      atkSeat.name,
      'Criou um Tesouro e exilou o topo do grimório do oponente!'
    );
    next = impulseExile(next, atkSeatId, defSeatId, 1, card.name, true);
  } else if (card?.id === 'questing-beast-perim') {
    const pw = next.seats[defSeatId].battlefield
      .filter((p) => isPlaneswalkerCard(getArenaPermanentCardDef(p)))
      .sort((a, b) => b.counters.loyalty - a.counters.loyalty)[0];
    if (pw) next = dealDamageToPermanent(next, defSeatId, pw.instanceId, dmgDealt, card.name);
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
  } else if (card && !atk.isToken) {
    const line = getFullOracleText(card)
      .split('\n')
      .find((l) => /^whenever (?:this creature|[^,]{2,40}?) deals combat damage to (?:a player|an opponent)(?: or planeswalker)?,/i.test(l));
    if (line) next = runTriggeredText(next, atkSeatId, atk, card, line, 'COMBAT_DMG');
  }

  return next;
}

/** What a rival does by itself between the blocks and the damage; arenaAutomation.ts puts it here. */
export const beforeDamage: { rival?: (state: ArenaDuelState) => ArenaDuelState } = {};

export function arenaResolveCombat(state: ArenaDuelState): ArenaDuelState {
  if (beforeDamage.rival && !state.seats[state.activeSeatId].isHuman && holdsCombatPlay(state, state.activeSeatId)) state = beforeDamage.rival(state);
  state = arenaResolveWholeStack(state);
  return orderNewTriggers(state, resolveCombatDamage(state));
}

/** Infect and wither: damage to a creature becomes -1/-1 counters. */
export const dealsWithered = (perm: ArenaPermanent): boolean => arenaHasKeyword(perm, 'infect') || arenaHasKeyword(perm, 'wither');

/** Damage from a source with infect gives a player poison counters instead of taking life (CR 120.3b). */
export function poison(state: ArenaDuelState, seatId: SeatId, amount: number, source: string): ArenaDuelState {
  const seat = state.seats[seatId];
  return {
    ...state,
    seats: { ...state.seats, [seatId]: { ...seat, poisonCounters: seat.poisonCounters + amount } },
    log: [...state.log, `☣️ ${seat.name} recebeu ${amount} marcador(es) de veneno (${source}): ${seat.poisonCounters + amount}/10.`],
  };
}

/** This player was dealt damage this turn, whatever became of it. */
export const hurtPlayer = (state: ArenaDuelState, seatId: SeatId, amount = 0): ArenaDuelState => ({
  ...state,
  turnFlags: { ...state.turnFlags, damagedBySeat: { ...state.turnFlags.damagedBySeat, [seatId]: true }, damageBySeat: { ...state.turnFlags.damageBySeat, [seatId]: (state.turnFlags.damageBySeat?.[seatId] ?? 0) + amount } },
});

/** Damage that "protection from everything" keeps from a player. */
export function shieldPlayer(state: ArenaDuelState, seatId: SeatId, amount: number, sure = false, from?: CardDef): { state: ArenaDuelState; left: number } {
  if (!sure && amount > 0 && playerProtectedFrom(state, seatId, from)) {
    return { state: { ...state, log: [...state.log, `🛡️ ${amount} de dano de ${from!.name} em ${state.seats[seatId].name} foi prevenido: proteção contra o tipo escolhido.`] }, left: 0 };
  }
  if (sure || amount <= 0 || !isUntouchable(state, seatId, 'protection')) return { state, left: amount };
  return { state: { ...state, log: [...state.log, `🛡️ ${amount} de dano em ${state.seats[seatId].name} foi prevenido: proteção contra tudo.`] }, left: 0 };
}

/** A card deals noncombat damage to a player; `dealt` is what got through. */
function burnPlayer(state: ArenaDuelState, from: SeatId, to: SeatId, amount: number, cardId: string, reason: string, perm?: ArenaPermanent): { state: ArenaDuelState; dealt: number } {
  const hit = incoming(state, { seatId: from, cardId, ...(perm ? { perm } : {}) }, { seatId: to }, amount);
  const { state: open, left } = shieldPlayer(hit.state, to, hit.amount, hit.sure, (perm && getArenaPermanentCardDef(perm)) ?? CARDS_BY_ID.get(cardId));
  return { state: left > 0 ? applyHpDelta(hurtPlayer(open, to, left), to, -left, reason) : open, dealt: left };
}

/** Myriad: with the damage to one player done, the creatures attacking the next one are dealt with. */
function resolveCombatDamage(state: ArenaDuelState): ArenaDuelState {
  const { aside } = state.combat;
  const done = combatDamageTo(state);
  if (!aside || done.winnerTeam) return done;
  const foe = done.seatOrder.find((sid) => aside[sid]?.length && !done.seats[sid].eliminated);
  if (!foe) return done;
  const { [foe]: ids, ...rest } = aside;
  const attackers = ids!.filter((id) => done.seats[done.activeSeatId].battlefield.some((p) => p.instanceId === id));
  const next: ArenaDuelState = {
    ...done,
    phase: 'COMBAT_DECLARE_BLOCKERS',
    turnFlags: { ...done.turnFlags, extraCombatPending: state.turnFlags.extraCombatPending },
    combat: { defenderSeatId: foe, attackers, blockers: [], ...(Object.keys(rest).length > 0 ? { aside: rest } : {}) },
    log: [...done.log, `⚔️ Ataque dividido: ${attackers.length} atacante(s) contra ${done.seats[foe].name}.`],
  };
  if (attackers.length === 0) return resolveCombatDamage({ ...next, phase: 'COMBAT_DAMAGE' });
  // A person chooses the blocks as in any other attack.
  if (done.seats[foe].isHuman) return next;
  return resolveCombatDamage(arenaAssignBlockers(next, arenaChooseSmartBlockers(next, foe)));
}

function combatDamageTo(state: ArenaDuelState): ArenaDuelState {
  // Aurelia-style "additional combat phase": go back to Main 1 so the seat can attack again.
  const owed = state.turnFlags.extraCombatPending ? 0 : (state.turnFlags.moreCombats ?? 0);
  const phaseAfterCombat: DuelPhase = state.turnFlags.extraCombatPending || owed > 0 ? 'MAIN_1' : 'MAIN_2';
  const spent = { extraCombatPending: false, ...(owed > 0 ? { moreCombats: owed - 1 } : {}) };
  const afterFlags = state.turnFlags.extraCombatPending || owed > 0
    ? { ...state.turnFlags, ...spent }
    : state.turnFlags;
  const sureHit = combatIsSure(state);
  if (state.winnerTeam || !state.combat.defenderSeatId || (state.turnFlags.noCombatDamage && !sureHit)) {
    return {
      ...state,
      ...(state.combat.defenderSeatId && !state.winnerTeam ? { log: [...state.log, '🌫️ O dano de combate foi prevenido.'] } : {}),
      phase: phaseAfterCombat,
      turnFlags: afterFlags,
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
    };
  }

  const atkSeatId = state.activeSeatId;
  const defSeatId = state.combat.defenderSeatId;
  let next = state;

  const findPerm = (seatId: SeatId, id: string) =>
    next.seats[seatId].battlefield.find((p) => p.instanceId === id);
  const permName = (p: ArenaPermanent, fallback: string) =>
    p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? fallback;
  const hasLifelink = (seatId: SeatId, p: ArenaPermanent) =>
    arenaHasKeyword(p, 'lifelink') || isBuffedByLyra(next, seatId, p);
  const log = (...lines: string[]) => {
    next = { ...next, log: [...next.log, ...lines] };
  };

  // Rule 509.1f: one blocker blocks one attacker. The assignment layer enforces it; dedupe
  // here too so a stale assignment can never deal damage (or die) twice.
  const usedBlockers = new Set<string>();
  const blockersByAttacker = new Map<string, string[]>();
  for (const atkId of state.combat.attackers) {
    const atk = findPerm(atkSeatId, atkId);
    if (!atk) continue;
    const raw = state.combat.blockers.filter((b) => b.attackerId === atkId).map((b) => b.blockerId);
    const dup = raw.filter((id) => usedBlockers.has(id));
    if (dup.length > 0) {
      const names = dup.map((id) => {
        const p = findPerm(defSeatId, id);
        return p ? permName(p, id) : id;
      });
      log(
        `⚠️ [Combate] Bloqueador reutilizado ilegalmente foi deduplicado (Rule 509.1f): ${names.join(', ')}.`
      );
    }
    const ids = raw.filter((id) => !usedBlockers.has(id));
    ids.forEach((id) => usedBlockers.add(id));
    blockersByAttacker.set(atkId, ids);
    for (const id of ids) {
      const blk = findPerm(defSeatId, id);
      if (blk) log(`🛡️ ${permName(blk, 'Bloqueador')} bloqueou ${permName(atk, 'Criatura')}.`);
    }
    if ((atk.preventDamageUntilTurn ?? -1) >= next.turn) {
      log(`⚖️ [Dovin] Todo o dano de ${permName(atk, 'Criatura')} foi prevenido!`);
    }
  }

  const strikesFirst = (p: ArenaPermanent) =>
    arenaHasKeyword(p, 'first strike') || arenaHasKeyword(p, 'double strike');
  const strikesNormally = (p: ArenaPermanent) =>
    !arenaHasKeyword(p, 'first strike') || arenaHasKeyword(p, 'double strike');

  let playerHit = false;
  /** Unblocked or trampling damage: hits the attacked planeswalker or the defending player. */
  const hitDefender = (atk: ArenaPermanent, amount: number, trample: boolean, first: boolean) => {
    const pwPerm = findPerm(defSeatId, state.combat.planeswalkerTargets?.[atk.instanceId] ?? '');
    const hit = incoming(next, { seatId: atkSeatId, cardId: atk.cardId, perm: atk }, { seatId: defSeatId, ...(pwPerm ? { perm: pwPerm } : {}) }, amount, true);
    next = hit.state;
    amount = hit.amount;
    if (amount <= 0) return;
    const aName = permName(atk, 'Criatura');
    const defName = next.seats[defSeatId].name;
    const pwId = state.combat.planeswalkerTargets?.[atk.instanceId];
    if (pwId) {
      const pw = findPerm(defSeatId, pwId);
      if (!pw) return;
      log(`💥 ${aName} causou ${amount} de dano em ${permName(pw, 'Planeswalker')}!`);
      next = dealDamageToPermanent(next, defSeatId, pwId, amount, aName, { defer: true, sure: hit.sure });
      next = noteEvent(next, { on: 'HITS_PLAYER', seatId: atkSeatId, perm: lastKnown(next, atkSeatId, atk), otherSeatId: defSeatId, amount, combat: true, walker: true });
      if (hasLifelink(atkSeatId, atk)) {
        next = applyHpDelta(next, atkSeatId, amount, `Vínculo com a Vida: ${aName}`);
      }
      return;
    }
    if (!hit.sure && (next.seats[defSeatId].preventDamageUntilTurn ?? -1) >= next.turn) {
      log(`✨ [Proteção] Dano de combate de ${aName} em ${defName} foi prevenido!`);
      return;
    }
    const shielded = shieldPlayer(next, defSeatId, amount, hit.sure, getArenaPermanentCardDef(atk));
    next = shielded.state;
    amount = shielded.left;
    if (amount <= 0) return;
    playerHit = true;
    const lifelink = hasLifelink(atkSeatId, atk);
    next = arenaHasKeyword(atk, 'infect')
      ? poison(next, defSeatId, amount, aName)
      : applyHpDelta(next, defSeatId, -amount, `${trample ? 'Atropelar' : 'Combate'}: ${aName}`);
    if (lifelink) {
      next = applyHpDelta(next, atkSeatId, amount, `Vínculo com a Vida: ${aName}`);
    }
    next = emitEvent(
      {
        ...next,
        log: [
          ...next.log,
          trample
            ? `🦏 Atropelar! ${aName} atravessou ${amount} de dano em ${defName}!`
            : `💥 ${aName} causou ${amount} de dano em ${defName}!`,
          ...(lifelink
            ? [
                `💚 [Vínculo com a Vida] ${next.seats[atkSeatId].name} ganhou +${amount} HP (${aName})!`,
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
        label: trample
          ? `🦏 ${aName} atropelou ${defName} (-${amount} HP)`
          : `${first ? '[Iniciativa] ' : ''}${aName} acertou ${defName} (-${amount} HP)`,
        popupText: `-${amount} HP`,
        value: -amount,
        phaseStep: first ? 'FIRST_STRIKE' : 'NORMAL',
        heavy: amount >= 4,
      }
    );
    next = applyCombatDamageToPlayerTriggers(next, atkSeatId, defSeatId, atk, amount);
  };

  // Rule 510.4: creatures with first/double strike get their own damage step. Everything in
  // a step is computed from the same board, then deaths happen together.
  const fighters = [
    ...state.combat.attackers.map((id) => findPerm(atkSeatId, id)),
    ...[...usedBlockers].map((id) => findPerm(defSeatId, id)),
  ].filter((p): p is ArenaPermanent => Boolean(p));
  const steps: Array<'FIRST_STRIKE' | 'NORMAL'> = fighters.some(strikesFirst)
    ? ['FIRST_STRIKE', 'NORMAL']
    : ['NORMAL'];

  for (const step of steps) {
    const first = step === 'FIRST_STRIKE';
    const actsNow = first ? strikesFirst : strikesNormally;
    const board = next;
    const received = new Map<
      string,
      { seatId: SeatId; amount: number; deathtouch: boolean; reason: string; withered: number; sure: boolean }
    >();
    const strikes: Array<{ from: [SeatId, ArenaPermanent]; to: [SeatId, ArenaPermanent]; amount: number }> = [];
    const deal = (seatId: SeatId, id: string, amount: number, deathtouch: boolean, reason: string, by: ArenaPermanent, sure: boolean) => {
      const cur = received.get(id);
      received.set(id, {
        seatId,
        amount: (cur?.amount ?? 0) + amount,
        deathtouch: Boolean(cur?.deathtouch) || deathtouch,
        reason: cur?.reason ?? reason,
        withered: (cur?.withered ?? 0) + (dealsWithered(by) ? amount : 0),
        sure: Boolean(cur?.sure) || sure,
      });
    };
    const isPrevented = (p: ArenaPermanent) =>
      !sureHit && (p.preventDamageUntilTurn ?? -1) >= board.turn;

    for (const atkId of state.combat.attackers) {
      const atk = board.seats[atkSeatId].battlefield.find((p) => p.instanceId === atkId);
      if (!atk) continue;
      const aName = permName(atk, 'Criatura');
      const aSt = arenaGetEffectiveStats(board, atk);
      const declared = blockersByAttacker.get(atkId) ?? [];
      const blockers = declared
        .map((id) => board.seats[defSeatId].battlefield.find((p) => p.instanceId === id))
        .filter((p): p is ArenaPermanent => Boolean(p));

      // Attacker's damage
      const aDmg = usesToughnessForCombat(board, atk, aSt.power, aSt.toughness) ? aSt.toughness : aSt.power;
      if (actsNow(atk) && !isPrevented(atk) && aDmg > 0) {
        const aTrample = arenaHasKeyword(atk, 'trample');
        const aDeathtouch = arenaHasKeyword(atk, 'deathtouch');
        if (declared.length === 0 || hasMark(atk, AS_UNBLOCKED)) {
          hitDefender(atk, aDmg, false, first);
        } else {
          let remaining = aDmg;
          blockers.forEach((blk, idx) => {
            const bSt = arenaGetEffectiveStats(board, blk);
            const isLast = idx === blockers.length - 1;
            // Deathtouch makes 1 damage lethal (702.2c); a lone/last blocker soaks everything
            // unless the attacker tramples.
            const needed =
              isLast && !aTrample
                ? remaining
                : aDeathtouch
                  ? Math.min(1, bSt.toughness)
                  : bSt.toughness;
            let assigned = Math.min(remaining, needed);
            remaining -= assigned;
            // Damage to a protected blocker is assigned, then prevented (702.16e).
            if (assigned <= 0 || (!sureHit && permProtectedFromPerm(blk, atk))) return;
            const hit = incoming(next, { seatId: atkSeatId, cardId: atk.cardId, perm: atk }, { seatId: defSeatId, perm: blk }, assigned, true);
            next = hit.state;
            assigned = hit.amount;
            if (assigned <= 0) return;
            const bName = permName(blk, 'Bloqueador');
            strikes.push({ from: [atkSeatId, atk], to: [defSeatId, blk], amount: assigned });
            deal(defSeatId, blk.instanceId, assigned, aDeathtouch, `combate vs ${aName}`, atk, hit.sure);
            log(
              `💥 ${aName} causou ${assigned} de dano em ${bName}${aDeathtouch ? ' (Toque Mortífero)' : ''}!`
            );
            next = emitEvent(next, {
              type: 'STRIKE_DAMAGE',
              seatId: atkSeatId,
              targetSeatId: defSeatId,
              sourcePermId: atk.instanceId,
              targetPermId: blk.instanceId,
              cardId: atk.cardId,
              label: `🛡️ ${bName} bloqueou ${aName} (-${assigned})`,
              popupText: `-${assigned}`,
              value: -assigned,
              phaseStep: step,
            });
            if (hasLifelink(atkSeatId, atk)) {
              next = applyHpDelta(next, atkSeatId, assigned, `Vínculo com a Vida: ${aName}`);
              log(
                `💚 [Vínculo com a Vida] ${next.seats[atkSeatId].name} ganhou +${assigned} HP (${aName})!`
              );
            }
          });
          if (aTrample && remaining > 0) hitDefender(atk, remaining, true, first);
        }
      }

      // Blockers' damage
      for (const blk of blockers) {
        const bSt = arenaGetEffectiveStats(board, blk);
        const bDmg = usesToughnessForCombat(board, blk, bSt.power, bSt.toughness) ? bSt.toughness : bSt.power;
        if (
          !actsNow(blk) ||
          bDmg <= 0 ||
          isPrevented(blk) ||
          isPrevented(atk) ||
          (!sureHit && permProtectedFromPerm(atk, blk))
        ) {
          continue;
        }
        const hit = incoming(next, { seatId: defSeatId, cardId: blk.cardId, perm: blk }, { seatId: atkSeatId, perm: atk }, bDmg, true);
        next = hit.state;
        const dealt = hit.amount;
        if (dealt <= 0) continue;
        const bName = permName(blk, 'Bloqueador');
        const bDeathtouch = arenaHasKeyword(blk, 'deathtouch');
        const dtLabel = bDeathtouch ? ' (Toque Mortífero)' : '';
        strikes.push({ from: [defSeatId, blk], to: [atkSeatId, atk], amount: dealt });
        deal(atkSeatId, atk.instanceId, dealt, bDeathtouch, 'dano de combate', blk, hit.sure);
        log(
          first
            ? `⚡ [Iniciativa] ${bName} causou ${dealt} de dano em ${aName} antes do dano normal${dtLabel}!`
            : `💥 ${bName} causou ${dealt} de dano em ${aName}${dtLabel}!`
        );
        if (hasLifelink(defSeatId, blk)) {
          next = applyHpDelta(next, defSeatId, dealt, `Vínculo com a Vida: ${bName}`);
          log(
            `💚 [Vínculo com a Vida] ${next.seats[defSeatId].name} ganhou +${dealt} HP (${bName})!`
          );
        }
      }
    }

    for (const { from, to, amount } of strikes) {
      next = noteEvent(next, { on: 'HITS_CREATURE', seatId: from[0], perm: lastKnown(board, ...from), other: lastKnown(board, ...to), amount });
    }
    for (const [id, hit] of received) {
      next = dealDamageToPermanent(next, hit.seatId, id, hit.amount, hit.reason, {
        deathtouch: hit.deathtouch,
        withered: hit.withered,
        sure: hit.sure,
        defer: true,
      });
    }
    if (steps.length > 1 && first) {
      next = runStateBasedActions(next);
      if (next.seats[defSeatId].life <= 0) break;
      // Triggers of the first-strike step resolve before regular damage (CR 510.4).
      next = arenaResolveWholeStack(orderNewTriggers(state, next));
      if (next.winnerTeam) return next;
    }
  }

  // Whoever dies here dies in combat, so "if it was attacking" still sees it.
  next = runStateBasedActions(next);
  const ended = checkArenaWinner({
    ...next,
    phase: phaseAfterCombat,
    turnFlags: { ...next.turnFlags, ...spent },
    combat: { defenderSeatId: null, attackers: [], blockers: [] },
  });
  return ended.winnerTeam ? ended : towerAfterCombat(ended, atkSeatId, defSeatId, state.combat.attackers, playerHit);
}

/** What the table does once damage is dealt: clues, scry for the attacker and who may retreat. */
function towerAfterCombat(
  state: ArenaDuelState,
  atkSeatId: SeatId,
  defSeatId: SeatId,
  attackers: string[],
  playerHit: boolean
): ArenaDuelState {
  const mods = state.towerModifiers;
  if (!mods?.enabled) return state;
  let next = state;
  if (playerHit) {
    const clues = getSeatModifierRank(mods, atkSeatId, 'P25', state.turn);
    if (clues > 0) {
      next = { ...next, log: [...next.log, `🔎 [Trilha de Pistas] ${next.seats[atkSeatId].name} investigou ${clues}x.`] };
      for (let i = 0; i < clues; i += 1) next = arenaCreateToken(next, atkSeatId, 'CLUE');
    }
    const marked = getSeatModifierRank(mods, defSeatId, 'N23', state.turn);
    if (marked > 0) next = towerScry(next, atkSeatId, marked, 'Alvo Marcado');
  }
  if (getSeatModifierRank(mods, atkSeatId, 'P22', state.turn) === 0) return next;
  const wounded = next.seats[atkSeatId].battlefield
    .filter((p) => attackers.includes(p.instanceId) && !p.isToken && (p.damageMarked ?? 0) > 0)
    .map((p) => p.instanceId);
  return { ...next, towerModifiers: { ...next.towerModifiers!, wounded } };
}

/** Lyra Dawnbringer: "Other Angels you control get +1/+1 and have lifelink." */
function isBuffedByLyra(state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent): boolean {
  const card = getArenaPermanentCardDef(perm);
  if (!card) return false;
  const typeLine = getDynamicCardRecord(card.id)?.typeLine ?? getCanonicalCardData(card.id)?.typeLine ?? '';
  if (!/\bangel\b/i.test(`${typeLine} ${perm.tokenSubtype ?? ''} ${perm.tokenName ?? ''}`)) return false;
  return state.seats[seatId].battlefield.some(
    (p) => p.instanceId !== perm.instanceId && extractCardId(p.cardId) === 'lyra-dawnbringer'
  );
}

/** Loyalty a planeswalker arrives with: Doubling Season counts those counters too. */
const tableLoyalty = (state: ArenaDuelState, seatId: SeatId, card: CardDef, loyalty: number): number =>
  tableCounters(state, { instanceId: '', cardId: card.id, controller: seatId, tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() }, 'loyalty', loyalty);

/** Dashed creatures go back to hand and unearthed ones are exiled at the beginning of the end step. */
function applyEndStepDepartures(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  let next = state;
  if (state.activeSeatId === seatId && state.seats[seatId].battlefield.some((p) => p.impending)) {
    const ticks: string[] = [];
    const battlefield = next.seats[seatId].battlefield.map((p) => {
      if (!p.impending) return p;
      const left = p.impending - 1;
      ticks.push(`⏳ ${getArenaPermanentCardDef(p)?.name}: ${left > 0 ? `faltam ${left} marcador(es) de tempo para virar criatura` : 'agora é uma criatura'}.`);
      return { ...p, impending: left || undefined };
    });
    next = { ...next, seats: { ...next.seats, [seatId]: { ...next.seats[seatId], battlefield } }, log: [...next.log, ...ticks] };
  }
  for (const perm of state.seats[seatId].battlefield.filter((p) => p.leavesAtEndStep)) {
    const seat = next.seats[seatId];
    const cardId = extractCardId(leavingCardId(perm));
    const name = CARDS_BY_ID.get(cardId)?.name ?? 'Criatura';
    if (perm.leavesAtEndStep === 'SACRIFICE' || perm.isToken || perm.owner) {
      next = killArenaCreature(next, seatId, perm.instanceId, perm.leavesAtEndStep === 'SACRIFICE' ? 'sacrifício no fim do turno' : 'fim do turno', perm.leavesAtEndStep !== 'SACRIFICE', true, true);
      continue;
    }
    const toHand = perm.leavesAtEndStep === 'HAND';
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...seat,
          battlefield: seat.battlefield.filter((p) => p.instanceId !== perm.instanceId),
          ...(toHand ? { hand: [...seat.hand, cardId] } : { exile: [...seat.exile, cardId], ...(perm.leavesAtEndStep === 'WARP' ? { adventureReady: [...(seat.adventureReady ?? []), cardId] } : {}) }),
        },
      },
      log: [...next.log, toHand ? `↩️ ${name} voltou para a mão de ${seat.name} (Arremetida).` : perm.leavesAtEndStep === 'WARP' ? `🌀 ${name} foi para o exílio: ${seat.name} pode conjurá-la de lá.` : `🌫️ ${name} foi exilada (Desenterrar).`],
    };
    next = detachAurasFromTarget(applyLeaveBattlefieldTriggers(next, seatId, perm), perm.instanceId);
  }
  return next;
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
  for (const sid of next.seatOrder) next = applyEndStepDepartures(next, sid);
  next = applyDelayedEndStep(next);
  for (const sid of next.seatOrder) {
    if (next.seats[sid].eliminated || !hasOwnPermanent(next, sid, LOSES_AGAIN)) continue;
    for (const eid of getEnemySeatIds(next, sid)) {
      const lost = next.turnFlags.lifeLostBySeat?.[eid] ?? 0;
      if (lost > 0) next = creditedTo(next, sid, (s) => applyHpDelta(s, eid, -lost, 'Archfiend of Despair'));
    }
  }
  for (const perm of [...next.seats[seatId].battlefield]) {
    if (next.winnerTeam) break;
    const card = getArenaPermanentCardDef(perm);
    if (!card) continue;
    const trig = parseEndStepLoseDraw(card);
    if (!trig) {
      const line = perm.isToken
        ? undefined
        : getFullOracleText(card)
            .split('\n')
            .find((l) => /^at the beginning of (?:your|each) end step,/i.test(l));
      if (line) next = creditedTo(next, seatId, (s) => runTriggeredText(s, seatId, perm, card, line, 'END_STEP'));
      continue;
    }
    if (trig.lifeLoss > 0) {
      next = applyHpDelta(next, seatId, -trig.lifeLoss, card.name);
    }
    if (trig.draw > 0) {
      next = drawCards(next, seatId, trig.draw);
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

const NO_HAND_LIMIT = /\byou have no maximum hand size\b/i;
const ALL_NO_HAND_LIMIT = /\bplayers have no maximum hand size\b/i;

function hasNoMaxHandSize(state: ArenaDuelState, seatId: SeatId): boolean {
  const seat = state.seats[seatId];
  if (hasOwnPermanent(state, seatId, NO_HAND_LIMIT) || seat?.emblems?.some((e) => NO_HAND_LIMIT.test(e.text))) return true;
  return state.seatOrder.some((sid) => !state.seats[sid].eliminated && hasOwnPermanent(state, sid, ALL_NO_HAND_LIMIT));
}

/** Cards the active player still has to discard down to the hand limit (CR 514.1). */
export function arenaCleanupExcess(state: ArenaDuelState): number {
  const seat = state.seats[state.activeSeatId];
  const kept = seat.hand.filter((h) => !h.includes(IMPULSE_TAG)).length;
  return hasNoMaxHandSize(state, state.activeSeatId) ? 0 : Math.max(0, kept - 7);
}

/** Online: the end step on its own, so its triggers wait on the stack and can be answered. */
export function arenaBeginEndStep(state: ArenaDuelState): ArenaDuelState {
  const begun = applyEndStepTriggers(noteEvent(state, { on: 'END_STEP', seatId: state.activeSeatId }), state.activeSeatId);
  return begun === state ? state : raiseTriggers(state, checkArenaWinner(begun));
}

/** Asks the active player what to discard down to the hand limit; the same state when nothing is asked. */
export function arenaAskCleanup(state: ArenaDuelState): ArenaDuelState {
  const seatId = state.activeSeatId;
  const excess = arenaCleanupExcess(state);
  // Cards from exile that expire now sit in the same hand: with them there, the engine picks.
  if (excess === 0 || state.seats[seatId].hand.length !== excess + 7) return state;
  const asked = askOwnHandPick(state, { viewerSeatId: seatId, targetSeatId: seatId, sourceCardName: 'Limite de 7 cartas na mão', action: 'OWN_DISCARD', remaining: excess });
  return asked.pendingHandReveal ? asked : state;
}

/** The player's own turn ends: what is asked on the way out is answered before the next turn begins. */
export function arenaEndTurn(state: ArenaDuelState): ArenaDuelState {
  if (state.pendingHandReveal || state.pendingScry) return state;
  const ended = arenaResolveWholeStack(arenaBeginEndStep(arenaResolveWholeStack(state)));
  if (ended.winnerTeam) return ended;
  const asked = arenaAskCleanup(ended);
  return asked.pendingHandReveal || asked.pendingScry ? { ...asked, endingTurn: true } : arenaPassTurn(asked, true);
}

function goOnEndingTurn(state: ArenaDuelState): ArenaDuelState {
  if (!state.endingTurn || state.pendingHandReveal || state.pendingScry) return state;
  return arenaPassTurn({ ...state, endingTurn: undefined }, true);
}

export function arenaPassTurn(state: ArenaDuelState, endStepDone = false): ArenaDuelState {
  // A step only ends with an empty stack (CR 500.2).
  state = arenaResolveWholeStack(state);
  if (state.winnerTeam) return state;
  const withEndStep = endStepDone ? state : applyEndStepTriggers(noteEvent(state, { on: 'END_STEP', seatId: state.activeSeatId }), state.activeSeatId);
  if (withEndStep !== state) {
    // Lethal end-step life loss is checked before the next seat draws/upkeeps (704.3).
    state = arenaResolveWholeStack(raiseTriggers(state, checkArenaWinner(withEndStep)));
    if (state.winnerTeam) return state;
  }
  if (state.turnFlags.loseAtEndStep === state.activeSeatId && !hasOwnPermanent(state, state.activeSeatId, CANT_LOSE)) {
    state = checkArenaWinner(
      { ...state, log: [...state.log, `☠️ ${state.seats[state.activeSeatId].name} perdeu o jogo na etapa final do turno extra!`] },
      { [state.activeSeatId]: 'fim do turno extra' }
    );
    if (state.winnerTeam) return state;
  }
  state = returnBorrowed(towerEndStep(state), true);

  const cleanedSeats = { ...state.seats };
  const cleanupLogs: string[] = [];
  for (const sid of state.seatOrder) {
    const s = cleanedSeats[sid];
    let nextHand = s.hand;
    let nextGy = s.graveyard;
    let nextExile = s.exile;
    // Cards playable "until the end of your next turn" count down only at the end of their player's own turns.
    const own = sid === state.activeSeatId;
    const unplayed = s.hand.filter((h) => h.includes(IMPULSE_TAG) && !h.includes(FORETOLD_TAG) && !h.includes('keep2_') && (own || !h.includes('keep1_')));
    if (own) nextHand = s.hand.map((h) => h.replace('keep2_', 'keep1_'));
    if (unplayed.length > 0) {
      nextHand = nextHand.filter((h) => !unplayed.includes(h));
      const [stay, lost] = [unplayed.filter((h) => h.includes(YARD_PLAY_TAG)), unplayed.filter((h) => !h.includes(YARD_PLAY_TAG))].map((ids) => ids.map((h) => extractCardId(h)));
      nextExile = [...s.exile, ...lost];
      nextGy = [...s.graveyard, ...stay];
      if (lost.length > 0) cleanupLogs.push(`🔥 ${s.name} perdeu ${lost.length} carta(s) exilada(s) não jogada(s) no turno.`);
    }
    // Castable from the next turn on.
    // They wait beside the hand and are no part of it.
    const waiting = [...nextHand.filter((h) => h.includes(IMPULSE_TAG)), ...(s.foretold ?? [])];
    nextHand = nextHand.filter((h) => !h.includes(IMPULSE_TAG));
    // Official MTG Rule 514.1: Cleanup Step max hand size = 7 for active seat ending its turn
    if (
      state.rulesMode === 'OFFICIAL_MTG' &&
      sid === state.activeSeatId &&
      nextHand.length > 7 &&
      !hasNoMaxHandSize(state, sid)
    ) {
      const excess = nextHand.length - 7;
      const dropped = nextHand.slice(-excess);
      nextHand = nextHand.slice(0, 7);
      nextGy = [...nextGy, ...dropped.map((h) => extractCardId(h))];
      cleanupLogs.push(
        `✋ [Limpeza · Regra 514.1] ${s.name} descartou ${excess} carta(s) para o limite de 7 na mão.`
      );
    }
    cleanedSeats[sid] = {
      ...s,
      ...(s.emblems ? { emblems: s.emblems.filter((e) => e.until !== 'TURN') } : {}),
      ...(s.shields ? { shields: s.shields.filter((e) => e.until !== 'TURN') } : {}),
      manaPool: keptMana(state, sid),
      hand: [...nextHand, ...waiting],
      foretold: undefined,
      graveyard: nextGy,
      exile: nextExile,
      battlefield: s.battlefield.map((p) => ({
        ...(p.copying?.until ? endCopy(p) : p),
        tempPowerMod: 0,
        tempToughnessMod: 0,
        tempKeywords: undefined,
        tempSuppressedKeywords: undefined,
        damageMarked: undefined,
        regeneration: undefined,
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

  const extraIdx = state.extraTurns?.findIndex((sid) => !cleanedSeats[sid].eliminated) ?? -1;
  const extra = extraIdx >= 0 ? state.extraTurns![extraIdx] : undefined;
  const doomedExtra = extraIdx >= 0 && Boolean(state.extraTurnLose?.[extraIdx]);
  if (extra) {
    nextSeatId = extra;
    wrappedTurn = true;
    cleanupLogs.push(`⏳ ${cleanedSeats[extra].name} joga um turno extra.`);
  }
  const nextTurn = wrappedTurn ? state.turn + 1 : state.turn;
  const activeSeat = cleanedSeats[nextSeatId];
  let drawQty = Math.min(
    (1 + activeSeat.extraDrawPerTurn) * 2 ** drawRules({ ...state, activeSeatId: nextSeatId }, nextSeatId, true).filter(({ rule }) => rule.to === 'TWO').length,
    towerMaxDraws({ ...state, turn: nextTurn, activeSeatId: nextSeatId }, nextSeatId)
  );
  // Escolha do Destino: the cards are taken off the top now and the choice comes after the upkeep.
  const fate = getSeatModifierRank(state.towerModifiers, nextSeatId, 'P21', nextTurn);
  const looksAhead = fate > 0 && activeSeat.deck.length > 1;

  // Official MTG Rule 704.5b: Drawing from an empty library loses the game
  // (unless a replacement effect replaces drawing from an empty library!)
  if (state.rulesMode === 'OFFICIAL_MTG' && activeSeat.deck.length === 0 && drawQty > 0) {
    const probe: ArenaDuelState = { ...state, seats: cleanedSeats };
    const empty = emptyDrawRule(probe, nextSeatId);
    const hasJaceWin = activeSeat.battlefield.some(
      (p) => !p.isToken && extractCardId(p.cardId) === 'jace-wielder-of-mysteries'
    );
    if (empty?.rule.mode === 'WIN' || hasJaceWin) {
      const winnerCard = empty ? (getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito') : 'Jace, Manipulador de Mistérios';
      return {
        ...state,
        turn: nextTurn,
        activeSeatId: nextSeatId,
        seats: cleanedSeats,
        winnerTeam: activeSeat.teamId,
        log: [
          ...state.log,
          ...cleanupLogs,
          `🏆 [${winnerCard}] ${activeSeat.name} tentou comprar com grimório vazio e VENCEU o jogo!`,
        ],
      };
    }
    if (empty?.rule.mode === 'COUNTERS') {
      const gain = drawQty * (empty.rule.counters ?? 1);
      cleanedSeats[nextSeatId] = {
        ...cleanedSeats[nextSeatId],
        battlefield: cleanedSeats[nextSeatId].battlefield.map((p) =>
          p.instanceId === empty.perm.instanceId
            ? { ...p, counters: { ...p.counters, plusOne: (p.counters.plusOne ?? 0) + gain } }
            : p
        ),
      };
      cleanupLogs.push(`🔁 [${getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito'}] +${gain} marcadores +1/+1 em vez de comprar com grimório vazio.`);
      drawQty = 0;
    } else if (empty?.rule.mode === 'SKIP') {
      cleanupLogs.push(`🔁 [${getArenaPermanentCardDef(empty.perm)?.name ?? 'Efeito'}] ${activeSeat.name} pulou a compra com o grimório vazio.`);
      drawQty = 0;
    } else {
      const deckOutState = checkArenaWinner(
        {
          ...state,
          turn: nextTurn,
          activeSeatId: nextSeatId,
          seats: cleanedSeats,
          log: [
            ...state.log,
            ...cleanupLogs,
            `📚 [Regra 704.5b] ${activeSeat.name} tentou comprar com o grimório vazio e perdeu o jogo!`,
          ],
        },
        { [nextSeatId]: 'grimório vazio (Regra 704.5b)' }
      );
      // Multiplayer: the eliminated seat never gets to act, so hand the turn to the next one.
      return deckOutState.winnerTeam ? deckOutState : arenaPassTurn(deckOutState);
    }
  }

  // Dredge may take the place of the draw, so it is made at the end, card by card.
  const dugLater = !looksAhead && dredgeable({ ...state, seats: cleanedSeats }, nextSeatId).length > 0 ? drawQty : 0;
  if (dugLater > 0) drawQty = 0;

  const stunLogs: string[] = [];
  const fateCards = looksAhead ? activeSeat.deck.slice(0, fate + 1) : [];
  let refreshedSeat = drawFromSeat(
    {
      ...activeSeat,
      deck: activeSeat.deck.slice(fateCards.length),
      landsPlayedThisTurn: 0,
      phasedOut: undefined,
      untouchable: undefined,
      ...(activeSeat.emblems ? { emblems: activeSeat.emblems.filter((e) => e.until !== 'NEXT_TURN') } : {}),
      ...(activeSeat.shields ? { shields: activeSeat.shields.filter((e) => e.until !== 'NEXT_TURN') } : {}),
      flashUntilTurn: undefined,
      turnsTaken: (activeSeat.turnsTaken ?? 0) + 1,
      battlefield: [...activeSeat.battlefield, ...(activeSeat.phasedOut ?? [])].map((p) => {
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
        if (p.skipsUntap && p.tapped) {
          stunLogs.push(`🥾 [Inércia de Escolta] ${p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'Criatura'} não desvirou.`);
        }
        const held = p.tapped && hasMark(p, STAYS_TAPPED);
        if (held) stunLogs.push(`⛓️ ${p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'Permanente'} não desvira.`);
        return {
          ...p,
          tapped: p.tapped && (held || Boolean(p.skipsUntap)),
          skipsUntap: undefined,
          summoningSickness: false,
        };
      }),
    },
    drawQty - (looksAhead ? 1 : 0)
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
  const firstDrawn = drawQty > 0 && !looksAhead ? extractCardId(cleanedSeats[nextSeatId].hand.at(-drawQty) ?? '') : undefined;

  let turnedState: ArenaDuelState = emitEvent(
    {
      ...state,
      turn: nextTurn,
      activeSeatId: nextSeatId,
      phase: 'MAIN_1',
      seats: cleanedSeats,
      lastTurnSpells: {
        total: Object.values(state.turnFlags.spellsCastBySeat ?? {}).reduce((a, b) => a + (b ?? 0), 0),
        most: Math.max(0, ...Object.values(state.turnFlags.spellsCastBySeat ?? {}).map((n) => n ?? 0)),
        active: state.turnFlags.spellsCastBySeat?.[state.activeSeatId] ?? 0,
      },
      extraTurns: extraIdx >= 0 ? state.extraTurns?.filter((_, i) => i !== extraIdx) : state.extraTurns,
      extraTurnLose: extraIdx >= 0 ? state.extraTurnLose?.filter((_, i) => i !== extraIdx) : state.extraTurnLose,
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
      turnFlags: {
        firstInstantCast: false,
        creaturesDiedThisTurn: false,
        revoltActiveThisTurn: false,
        drawnBySeat: { [nextSeatId]: drawQty },
        ...(doomedExtra ? { loseAtEndStep: extra } : {}),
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
  for (const sid of turnedState.seatOrder) {
    for (const p of turnedState.seats[sid].battlefield) {
      if (!p.tapped || !untapsNow(turnedState, sid, p)) continue;
      const stun = p.counters.stun ?? 0;
      turnedState = setPermanent(turnedState, sid, p.instanceId, (x) => (stun > 0 ? { ...x, counters: normalizeCounters({ ...x.counters, stun: stun - 1 }) } : { ...x, tapped: false }));
      turnedState = { ...turnedState, log: [...turnedState.log, `🔄 ${p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'Permanente'} ${stun > 0 ? 'perdeu um marcador de atordoamento' : 'desvirou no turno de outro jogador'}.`] };
    }
  }
  // What the cleanup discarded still belongs to the turn that ended; the counters open again now.
  if (turnedState.towerModifiers) {
    turnedState = settleTower(state, turnedState);
    turnedState = {
      ...turnedState,
      towerModifiers: { ...turnedState.towerModifiers!, usedThisTurn: {}, wounded: undefined },
    };
  }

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

  const afterUpkeep = applyPrintedUpkeepTriggers(
    checkArenaWinner(applyUpkeepTriggers(turnedState, nextSeatId)),
    nextSeatId
  );
  // Apply Roguelike Tower Modifiers (Mid-match Slot 3 check at Turn 5 + Upkeep/End-step modifiers)
  let withTower = afterUpkeep;
  if (withTower.towerModifiers?.enabled && !withTower.winnerTeam) {
    // Slot 3 Unpredictable Mid-Match Anomaly Trigger (secret random turn 2..7!)
    const trigTurn = withTower.towerModifiers?.slot3TriggerTurn ?? 5;
    if (withTower.towerModifiers && !withTower.towerModifiers.slot3Triggered && withTower.turn >= trigTurn) {
      withTower = triggerTowerMidMatchAnomaly(withTower, `Gatilho surpresa no Turno ${withTower.turn}`, true);
    }

    const inSeatId = nextSeatId;
    const t = withTower.turn;
    const p10 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P10', t);
    if (p10 > 0) {
      withTower = applyHpDelta(withTower, inSeatId, p10, 'Reserva de Vitalidade');
    }
    const n09 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'N09', t);
    if (n09 > 0) {
      const curHp = withTower.seats[inSeatId].life;
      const loss = Math.min(n09, Math.max(0, curHp - 1));
      if (loss > 0) {
        withTower = applyHpDelta(withTower, inSeatId, -loss, 'Dreno de Manutenção');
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
            `📖 [Fome do Grimório] ${s.name} triturou ${milled.length} carta(s).`,
          ],
        };
      }
    }
    const p04 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P04', t);
    if (p04 > 0) {
      withTower = towerScry(withTower, inSeatId, p04);
    }
    const p16 = getSeatModifierRank(withTower.towerModifiers, inSeatId, 'P16', t);
    if (p16 > 0) withTower = towerScry(withTower, inSeatId, p16, 'Sussurro do Sepulcro', 'SURVEIL');
    withTower = renewTowerKeywords(withTower, inSeatId);
    if (fateCards.length > 0) {
      withTower = askOwnHandPick(
        { ...withTower, log: [...withTower.log, `🎴 [Escolha do Destino] ${withTower.seats[inSeatId].name} olhou ${fateCards.length} cartas do topo.`] },
        { viewerSeatId: inSeatId, targetSeatId: inSeatId, sourceCardName: 'Escolha do Destino', action: 'OWN_LOOKED', cards: fateCards, remaining: 1, restTo: 'BOTTOM' }
      );
    }
    const p18 = getSeatCadenceRank(withTower.towerModifiers, inSeatId, 'P18', t);
    if (p18 > 0) {
      for (let i = 0; i < p18; i += 1) {
        withTower = arenaCreateToken(withTower, inSeatId, 'SOLDIER');
      }
    }
    const p15 = getSeatCadenceRank(withTower.towerModifiers, inSeatId, 'P15', t);
    if (p15 > 0) withTower = createTreasures(withTower, inSeatId, p15);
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
            `⛓️ [Marcha Exaustiva] ${keepTapped} terreno(s) de ${s.name} não desviraram (mín. 1 livre).`,
          ],
        };
      }
    }
    const n22 = getSeatCadenceRank(withTower.towerModifiers, inSeatId, 'N22', t);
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
            `🌫️ [Névoa da Hesitação] ${s.name} descartou ${dropQty} carta(s) (piso 1).`,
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

    if (readsChapter(sagaCard, nextLore)) {
      withTower = tellChapter(withTower, nextSeatId, sagaPerm.instanceId, sagaCard, nextLore);
      continue;
    }
    withTower = unreadChapter(withTower, sagaCard, nextLore);
    const chapters = looseChapters(sagaCard, nextLore);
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
  let stepped = noteEvent(finalAfterUpkeep, { on: 'UPKEEP', seatId: nextSeatId });
  for (let i = moreUpkeeps(stepped, nextSeatId); i > 0; i -= 1) stepped = noteEvent({ ...stepped, log: [...stepped.log, `🔁 ${stepped.seats[nextSeatId].name}: mais uma manutenção.`] }, { on: 'UPKEEP', seatId: nextSeatId });
  for (let i = 1; i <= drawQty; i += 1) stepped = noteEvent(stepped, { on: 'DRAWS', seatId: nextSeatId, amount: 1, nth: i, ...(i === 1 ? { drawStep: true, cardId: firstDrawn } : {}) });
  stepped = noteEvent(noteEvent(stepped, { on: 'DRAW_STEP', seatId: nextSeatId }), { on: 'MAIN', seatId: nextSeatId });
  if (dugLater > 0) {
    const [first] = dredgeable({ ...state, seats: cleanedSeats }, nextSeatId);
    stepped = runOps(stepped, looseRun(nextSeatId, first.cardId), [{ op: 'DRAW_ONE', seatId: nextSeatId, left: dugLater }]);
  }
  return orderNewTriggers(turnedState, stepped);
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
  modifierId: 'P07' | 'P09' | 'P17' | 'P22',
  permId?: string
): ArenaDuelState {
  if (state.winnerTeam || !state.towerModifiers?.enabled) return state;
  if (state.activeSeatId !== seatId) return state;
  const rank = getSeatModifierRank(state.towerModifiers, seatId, modifierId, state.turn);
  if (rank === 0) return state;

  const used = state.towerModifiers.usedThisTurn[modifierId] ?? 0;
  const seat = state.seats[seatId];

  if (modifierId === 'P22') {
    const perm = seat.battlefield.find((p) => p.instanceId === permId);
    if (!perm || used >= rank || state.stack.length > 0 || !state.towerModifiers.wounded?.includes(perm.instanceId)) return state;
    const left: ArenaDuelState = {
      ...towerUse(state, 'P22'),
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          battlefield: seat.battlefield.filter((p) => p !== perm),
          hand: [...seat.hand, `${extractCardId(leavingCardId(perm))}#recuo_${state.nextInstanceSeq}`],
        },
      },
      nextInstanceSeq: state.nextInstanceSeq + 1,
      log: [...state.log, `↩️ [Recuo Tático] ${getArenaPermanentCardDef(perm)?.name} voltou para a mão de ${seat.name}.`],
    };
    return checkArenaWinner(detachAurasFromTarget(applyLeaveBattlefieldTriggers(left, seatId, perm), perm.instanceId));
  }

  if (modifierId === 'P17') {
    if (used >= rank || seat.life <= 2) return state;
    const bestCol = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], seat);
    let next = applyHpDelta(state, seatId, -2, 'Pacto Favorável');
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
      log: [...next.log, `🩸 [Pacto Favorável] ${cur.name} pagou 2 vida e gerou {${bestCol}}!`],
    };
    return next;
  }

  if (modifierId === 'P07') {
    if (used >= rank || seat.hand.length === 0 || seat.deck.length === 0) return state;
    if ((state.turnFlags.drawnBySeat?.[seatId] ?? 0) >= towerMaxDraws(state, seatId)) return state;
    const dropped = seat.hand[seat.hand.length - 1];
    const afterDiscard = {
      ...seat,
      hand: seat.hand.slice(0, -1),
      graveyard: [...seat.graveyard, extractCardId(dropped)],
    };
    const discarded = settleTower(state, {
      ...towerUse(state, 'P07'),
      seats: { ...state.seats, [seatId]: afterDiscard },
      log: [...state.log, `🍃 [Brisa da Reciclagem] ${seat.name} reciclou 1 carta da mão e comprou 1 nova!`],
    });
    return drawCards(discarded, seatId, 1);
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
        `👻 [Eco Raso] ${seat.name} recuperou ${recoveredName} do cemitério!`,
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

  let next = arenaActivateTowerModifier(state, seatId, 'P09');

  // 1. Play 1 land
  const land = next.seats[seatId].hand.find(
    (id) => CARDS_BY_ID.get(extractCardId(id))?.type === 'LAND'
  );
  if (land) next = arenaPlayLand(next, seatId, land);
  else if (yardLands(next, seatId).length > 0) next = arenaPlayYardLand(next, seatId, yardLands(next, seatId)[0]);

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

    const rivalTargets = (c: CardDef): ArenaTarget[] => [
      { seatId: primaryTargetSeat },
      ...(spellReachesOwnSide(c, getArenaSpellTargetKind(c, { rulesMode: next.rulesMode })) ? enemies : [...enemies, seatId]).flatMap((sid) =>
        next.seats[sid].battlefield.map((p) => ({ seatId: sid, permanentId: p.instanceId }))
      ),
    ];
    const castable = next.seats[seatId].hand.find((hid) => {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      if (!c || c.type === 'LAND' || isPureCounterspell(c)) return false;
      return (
        arenaCanPayMana(next.seats[seatId].manaPool, c, next, 0, seatId) !== null &&
        canCastSpellAtTarget(next, seatId, c) &&
        // A computer never spends a removal spell on its own side.
        (!spellReachesOwnSide(c, getArenaSpellTargetKind(c, { rulesMode: next.rulesMode })) || rivalTargets(c).some((t) => canCastSpellAtTarget(next, seatId, c, t)))
      );
    });

    if (!castable) break;
    const card = CARDS_BY_ID.get(extractCardId(castable))!;
    const aimed = getSpellAim(card);
    const legalTarget = aimed
      ? (bestPick(next, { seatId, card, permId: '', x: ANY_X }, aimed, 0, getSpellScript(card)?.ops ?? []) ?? undefined)
      : rivalTargets(card).find((t) => canCastSpellAtTarget(next, seatId, card, t));
    const updated = arenaCastSpell(next, seatId, castable, legalTarget);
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
      curSeat.battlefield.some((p) => arenaCanAttack(p, next)) &&
      curSeat.mugicCharges >= 2
    ) {
      const atkHost = curSeat.battlefield.find((p) => arenaCanAttack(p, next));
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
  for (let i = 0; i < 12; i += 1) {
    const equipped = arenaAiAutoEquip(next, seatId);
    if (equipped === next) break;
    next = arenaResolveTopOfStack(equipped);
  }

  // 5. Combat
  next = arenaResolveWholeStack(arenaBeginCombat(arenaResolveWholeStack(next)));
  if (next.winnerTeam) return next;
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

    if (chosenAttackers.length > 0 || arenaForcedAttackers(next, seatId) > 0) {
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
  const card = commanderToCast(state, seatId);
  const seat = state.seats[seatId];
  return Boolean(card) && arenaCanPayMana(seat.manaPool, card!, state, seat.commanderTax, seatId) !== null;
}

/** The commander in the command zone, when this is a moment it could be cast (mana aside). */
export function commanderToCast(state: ArenaDuelState, seatId: SeatId): CardDef | undefined {
  const seat = state.seats[seatId];
  const card = seat?.commanderInZone && seat.commanderCardId ? CARDS_BY_ID.get(seat.commanderCardId) : undefined;
  if (!card || state.winnerTeam || seat.eliminated) return undefined;
  const main = state.activeSeatId === seatId && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2') && state.stack.length === 0;
  return main || hasFlashSpeedForSeat(state, seatId, card) ? card : undefined;
}

export function arenaCastCommander(
  state: ArenaDuelState,
  seatId: SeatId,
  xValue?: number
): ArenaDuelState {
  if (!arenaCanCastCommander(state, seatId)) return state;
  const seat = state.seats[seatId];
  const card = CARDS_BY_ID.get(seat.commanderCardId!)!;

  // Rule 903.8: a cast like any other (X, additional costs, triggers), from another zone and with the tax.
  if (state.rulesMode === 'OFFICIAL_MTG') {
    const handId = `${card.id}${COMMAND_ZONE}`;
    const cost = `${card.manaCost.split('//')[0]}${seat.commanderTax > 0 ? `{${seat.commanderTax}}` : ''}`;
    const taken: ArenaDuelState = {
      ...state,
      seats: { ...state.seats, [seatId]: { ...seat, hand: [...seat.hand, handId], commanderInZone: false, commanderTax: seat.commanderTax + 2 } },
    };
    const cast = arenaPushSpellToStack(taken, seatId, handId, undefined, undefined, xValue, cost);
    // Refused: everything stays as it was, except the reason in the log.
    return cast.seats[seatId].hand.includes(handId) ? { ...state, log: cast.log } : cast;
  }

  const payment = arenaResolveManaPayment(
    seat.manaPool,
    card,
    state,
    seat.commanderTax,
    seatId
  );
  if (!payment) return state;
  const nextPool = payment.pool;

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
export function arenaTokenMultiplier(state: ArenaDuelState, seatId: SeatId, kind: { creature?: boolean; artifact?: boolean; treasure?: boolean } = { creature: true }): number {
  if (!state.seats[seatId] || state.turnFlags.plainTokens) return 1;
  const times = tokenRules(state, seatId).reduce((n, rule) => (rule.times && (!rule.only || kind[rule.only]) ? n * rule.times : n), 1);
  return Math.min(times, 12);
}

/**
 * Spawns an authentic MTG Token permanent onto the battlefield (Soldier 1/1, Zombie 2/2, or Treasure).
 */
export function arenaCreateToken(
  state: ArenaDuelState,
  seatId: SeatId,
  tokenKind: ArenaTokenKind,
  plain = false
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;
  const each = !plain && ['CLUE', 'FOOD', 'TREASURE'].includes(tokenKind) ? oneOfEach(state, seatId) : 0;
  if (each > 0) {
    let next = state;
    for (let i = 0, n = Math.min(27, 3 ** (each - 1)); i < n; i += 1) for (const kind of ['CLUE', 'FOOD', 'TREASURE'] as const) next = arenaCreateToken(next, seatId, kind, true);
    return next;
  }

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

  const multiplier = arenaTokenMultiplier(state, seatId, { creature: !nonCreatureTokens.has(tokenKind), artifact: nonCreatureTokens.has(tokenKind) });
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
const TOKEN_DEFS = new Map<string, CardDef>();
/** The card behind a permanent; tokens get one made from what they are. */
export function getArenaPermanentCardDef(
  perm: ArenaPermanent
): CardDef | undefined {
  const direct = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (direct) return direct;
  if (!perm.isToken) return undefined;
  const key = [perm.cardId, perm.tokenName, perm.tokenSubtype, perm.tokenColors, perm.tokenPower, perm.tokenToughness, perm.tokenKeywords].join('|');
  const known = TOKEN_DEFS.get(key);
  if (known) return known;
  const made = makeTokenDef(perm);
  if (TOKEN_DEFS.size > 500) TOKEN_DEFS.clear();
  TOKEN_DEFS.set(key, made);
  return made;
}

function makeTokenDef(perm: ArenaPermanent): CardDef {
  const own = ensureTextToken(extractCardId(perm.cardId));
  if (own) return own;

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
    colors: perm.tokenColors ?? [],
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
/** Portuguese wording of a loyalty ability; the printed text when there is none. */
export function getLoyaltyTextPt(card: CardDef, printed: string): string {
  const index = parsePlaneswalkerLoyaltyAbilities(card).findIndex((ab) => ab.text === printed);
  const lines = (getRulesLinesPt(extractCardId(card.id)) ?? []).filter((l) => /^[+−-]?(?:\d+|X):/.test(l));
  return (index >= 0 && lines[index]?.replace(/^[^:]*:\s*/, '')) || printed;
}

export interface PlaneswalkerAbilityOption {
  mode: string;
  costDelta: number;
  costLabel: string;
  title: string;
  description: string;
  /** "-X": how much is chosen when it is used. */
  x?: boolean;
}

export interface ParsedLoyaltyAbility {
  x?: boolean;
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
    const m = line.match(/^([+−–-]?(?:\d+|X))\s*:\s*(.+)$/);
    if (!m) continue;
    const sym = m[1].replace(/[−–]/g, '-');
    if (/X/.test(sym)) {
      out.push({ delta: 0, costLabel: sym, text: m[2].trim(), x: true });
      continue;
    }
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
  // Imported Scryfall/dynamic planeswalkers: expose their real printed loyalty abilities.
  const parsedLoyalty = parsePlaneswalkerLoyaltyAbilities(card);
  if (parsedLoyalty.length > 0) {
    const scripts = getCardScripts(card).loyalty;
    return parsedLoyalty
      .map((ab, idx) => ({
        mode: `ABILITY:${idx}`,
        costDelta: ab.delta,
        costLabel: ab.costLabel,
        title: summarizeLoyaltyTitle(ab.text, ab.costLabel),
        description: ab.text,
        ...(ab.x ? { x: true } : {}),
      }))
      // X only works in abilities read word by word.
      .filter((ab, idx) => !ab.x || scripts[idx]);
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

/** An Equipment that is a creature until it is attached to another one (CR 702.151). */
const RECONFIGURE = /^reconfigure\b/im;
export const hasReconfigure = (card: CardDef): boolean => card.type === 'CREATURE' && RECONFIGURE.test(getDynamicCardRecord(card.id)?.oracleText ?? '');

export function isEquipmentCard(card: CardDef): boolean {
  if (card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') return true;
  if (hasReconfigure(card)) return true;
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

const flashGrants = (perm: ArenaPermanent) => {
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  return card ? getCardScripts(card).flashFor : [];
};

/** Split second (CR 702.61): while such a spell waits, nobody casts spells or activates non-mana abilities. */
export const stackIsSealed = (state: ArenaDuelState): boolean =>
  state.stack.some((s) => {
    const card = s.kind === 'ABILITY' ? undefined : CARDS_BY_ID.get(s.cardId);
    return card !== undefined && /^split second\b/im.test(getFullOracleText(card));
  });

/**
 * State-aware Flash check: Instants/keywords, plus Equipment spells cast by a
 * player who controls Sigarda's Aid.
 */
export function hasFlashSpeedForSeat(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef
): boolean {
  if (stackIsSealed(state)) return false;
  if (hasFlashSpeed(card) || (state.turnFlags.flashBySeat?.[seatId] && card.type !== 'LAND')) return true;
  if (card.type !== 'LAND' && state.seats[seatId]?.flashUntilTurn?.some((f) => matchesCardFilter(card.id, f))) return true;
  if (card.type !== 'LAND' && state.seats[seatId]?.battlefield.some((p) => flashGrants(p).some((f) => matchesCardFilter(card.id, f)))) return true;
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
  /** Pacifism-style Auras. */
  cantAttack?: boolean;
  cantBlock?: boolean;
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
  // What the strict reader runs by itself isn't counted twice.
  const oracle = getCardScripts(card).attachedLines.reduce((text, line) => text.replace(line, ''), getFullOracleText(card));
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

  return {
    equipCost,
    power,
    toughness,
    keywords,
    losesKeywords,
    protectionColors,
    ...(/can't attack/i.test(clauses) ? { cantAttack: true } : {}),
    ...(/can't (?:attack or )?block/i.test(clauses) ? { cantBlock: true } : {}),
  };
}

/**
 * Computes the actual Equip cost after static cost reductions (Puresteel Paladin
 * metalcraft {0}, Fervent Champion -{1}, etc.).
 */
export const getEquipmentEquipCost = (state: ArenaDuelState, seatId: SeatId, equipCard: CardDef, target?: ArenaPermanent): number =>
  Math.min(...equipOffers(state, seatId, equipCard, undefined, target).map((o) => manaValueOf(o.mana)), 99);

const EQUIPS = new Map<string, EquipOffer[]>();
/** What is printed about equipping with this card. */
function printedEquips(card: CardDef): EquipOffer[] {
  let out = EQUIPS.get(card.id);
  if (!out) {
    const lines = nameSourceAsTilde(card, stripReminder(getFullOracleText(card))).split('\n').map((l) => readEquip(l.trim()));
    out = lines.flatMap((o) => o ?? []);
    // Older cards, whose text is written some other way.
    if (out.length === 0 && !/^reconfigure\b/im.test(getFullOracleText(card))) out = [{ mana: `{${parseEquipmentGrant(card).equipCost}}` }];
    EQUIPS.set(card.id, out);
  }
  return out;
}

/** Less generic mana: "{3}{R}" with 2 less is "{1}{R}". */
const lessGeneric = (mana: string, less: number): string =>
  mana.replace(/\{(\d+)\}/g, (_, n: string) => {
    const left = Math.max(0, Number(n) - less);
    less = Math.max(0, less - Number(n));
    return left > 0 ? `{${left}}` : '';
  });

export interface EquipPrice extends EquipOffer {
  /** Tells one way of paying from another, to know which was used this turn. */
  key: string;
}

/** The ways of equipping with this now, with what the table changes in the price. Without `target`, for any creature at all. */
export function equipOffers(state: ArenaDuelState, seatId: SeatId, card: CardDef, equip?: ArenaPermanent, target?: ArenaPermanent): EquipPrice[] {
  const seat = state.seats[seatId];
  if (!seat) return [];
  const permId = equip?.instanceId ?? '';
  const tax = arenaAbilityTax(state, seatId);
  let off = 0;
  for (const p of seat.battlefield) {
    const c = getArenaPermanentCardDef(p);
    const oracle = c ? getFullOracleText(c) : '';
    if (/equip abilities you activate[^.\n]*cost \{0\}/i.test(oracle) && (!/three or more artifacts|3 or more artifacts/i.test(oracle) || arenaCountArtifacts(state, seatId) >= 3)) off = 99;
    const lessMatch = oracle.match(/equip abilities you activate( of other equipment)?(?: that target ([^.\n]+?))? cost \{(\d+)\} less/i);
    if (!lessMatch || (lessMatch[1] && p.instanceId === permId)) continue;
    if (/^during your turn, [^\n]*equip abilities you activate/im.test(oracle) && state.activeSeatId !== seatId) continue;
    const onto = lessMatch[2];
    if (!onto || !target || /^a creature you control$/i.test(onto) || target.instanceId === (/^enchanted creature$/i.test(onto) ? p.attachedToPermId : p.instanceId)) off += Number(lessMatch[3]);
  }
  const run = looseRun(seatId, card.id, permId);
  const all: EquipPrice[] = [...printedEquips(card).map((o, i) => ({ ...o, key: `equip${i}` })), ...equipRules(state, seatId).map((o, i) => ({ ...o, key: `equipR${i}` }))];
  return all.flatMap((offer) => {
    if (offer.filter && target && !matchesPermFilter(state, seatId, target, offer.filter, permId)) return [];
    if (offer.filter && !target && !seat.battlefield.some((p) => matchesPermFilter(state, seatId, p, offer.filter!, permId))) return [];
    if (offer.once && equip?.usedAbilities?.[offer.key] === abilityTurnKey(state)) return [];
    const { less } = offer;
    let saved = off;
    if (less && !(less.condition && !holds(state, run, less.condition))) {
      const colors = target ? (target.tokenColors ?? getArenaPermanentCardDef(target)?.colors ?? []).filter((c) => c !== 'C').length : 0;
      const times = less.by === 'POWER' ? (target ? arenaGetEffectiveStats(state, target).power : 0)
        : less.by === 'COLORS' ? colors
        : less.by === 'PLUS_COUNTERS' ? (target?.counters.plusOne ?? 0)
        : less.amount !== undefined ? amountOf(state, run, less.amount) : 1;
      saved += less.each * Math.max(0, times);
    }
    const mana = lessGeneric(offer.mana, saved) + (tax > 0 ? `{${tax}}` : '');
    return [{ ...offer, mana }];
  }).sort((a, b) => equipPain(a) - equipPain(b));
}

/** Mana first, and as little of it as possible; then life, cards, permanents. */
/** Life an ability asks for, with what is only known at the table (War Room). */
export const lifeToPay = (state: ArenaDuelState, seatId: SeatId, ab: { lifeCost: number; cost?: AbilityCost }): number => {
  const commander = ab.cost?.lifePerColor && state.seats[seatId].commanderCardId ? CARDS_BY_ID.get(state.seats[seatId].commanderCardId!) : undefined;
  return ab.lifeCost + (commander ? [...getCardColorIdentity(commander)].filter((c) => c !== 'C').length : 0);
};

const equipPain = (o: EquipOffer): number => (o.cost ? 10 + o.cost.life + (o.cost.sacrifice ? 20 : 0) + o.cost.discard * 15 : 0) + manaValueOf(o.mana);

/** The power it takes to crew this Vehicle now. */
export const crewCost = (state: ArenaDuelState, seatId: SeatId, card: CardDef): number => Math.min(getVehicleCrewCost(card), crewRule(state, seatId));

/** In words: "{2}", "Pagar 3 de vida". */
export const describeEquip = (offer: EquipOffer): string => {
  const rest = offer.cost ? describeCost(offer.cost) : '';
  return [offer.mana || (rest ? '' : '{0}'), rest].filter(Boolean).join(' + ');
};

/** Whether this player may equip now: a sorcery's timing, or an instant's with Leonin Shikari. */
export const canEquipNow = (state: ArenaDuelState, seatId: SeatId): boolean =>
  !state.winnerTeam && ((state.activeSeatId === seatId && state.stack.length === 0 && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2')) || equipsAnytime(state, seatId));

/** Creatures this Equipment can go to now, for a price its controller can pay. */
export const equipTargets = (state: ArenaDuelState, seatId: SeatId, permId: string): string[] => {
  const equip = state.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  if (!equip || !canEquipNow(state, seatId)) return [];
  return state.seats[seatId].battlefield
    .filter((p) => p.instanceId !== permId && p.instanceId !== equip.equippedToPermId && isPermanentCurrentlyCreature(state, p) && arenaEquipArtifact(state, seatId, permId, p.instanceId).stack.length > state.stack.length)
    .map((p) => p.instanceId);
};

const PRINTED_PROTECTION = new Map<string, string[]>();
function printedProtection(perm: ArenaPermanent): string[] {
  const record = perm.isToken ? undefined : getDynamicCardRecord(extractCardId(perm.cardId));
  if (!record) return [];
  let out = PRINTED_PROTECTION.get(record.card.id);
  if (!out) {
    // Only lines made of keywords: "Flying, protection from red and from white".
    const lines = record.oracleText.split('\n//\n')[0].replace(/\([^)]*\)/g, '').split('\n').filter((l) => !/[.:"]/.test(l));
    out = lines.flatMap((l) => l.match(/protection from .+$/i) ?? []).flatMap((l) => l.split(/, (?=protection)/i)).map((l) => l.replace(/,? (?:flying|haste|trample|vigilance|lifelink|first strike|ward .*)$/i, '').trim());
    PRINTED_PROTECTION.set(record.card.id, out);
  }
  return out;
}

/** Protection from a source card's colors (e.g. Sword of Fire and Ice vs Fatal Push). */
export function arenaHasProtectionFromCard(
  perm: ArenaPermanent,
  sourceCard: CardDef
): boolean {
  const prot = [
    ...(perm.protectionColors ?? []),
    ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.protectionColors),
  ];
  const read = protectionOf([...(perm.tempKeywords ?? []), ...(perm.permanentKeywords ?? []), ...(perm.tokenKeywords ?? []), ...Object.values(perm.attachedGrants ?? {}).flatMap((g) => g.keywords.filter((k) => /^protection from/i.test(k))), ...printedProtection(perm)]);
  if (read.everything || read.types.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(`${sourceCard.type} ${getDynamicCardRecord(sourceCard.id)?.typeLine ?? ''}`))) return true;
  prot.push(...read.colors);
  if (prot.length === 0) return false;
  if (prot.includes('C') && sourceCard.colors.length === 0) return true;
  return sourceCard.colors.some((c) => prot.includes(c));
}

function permProtectedFromPerm(
  perm: ArenaPermanent,
  sourcePerm: ArenaPermanent
): boolean {
  const srcCard = getArenaPermanentCardDef(sourcePerm);
  if (!srcCard) return false;
  return arenaHasProtectionFromCard(perm, srcCard);
}

/**
 * Target legality for activated abilities (checked BEFORE any cost is paid).
 * ANY_TARGET without a target keeps defaulting to the first enemy's face.
 */
export function isLegalAbilityTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  sourceCard: CardDef,
  ability: ParsedActivatedAbility,
  target?: ArenaTarget,
  sourcePermId?: string,
  x = ANY_X
): boolean {
  if (ability.targetMode === 'NONE') return true;
  if (ability.targetMode === 'SCRIPT_TARGET') return isLegalScriptTarget(state, seatId, sourceCard, ability, target, sourcePermId, x);
  if (!target?.permanentId) {
    if (ability.targetMode !== 'ANY_TARGET') return false;
    return !target?.seatId || (state.seats[target.seatId]?.eliminated === false && canAimAtPlayer(state, seatId, target.seatId, sourceCard));
  }
  const tSeat = state.seats[target.seatId];
  if (!tSeat || tSeat.eliminated) return false;
  const perm = tSeat.battlefield.find((p) => p.instanceId === target.permanentId);
  if (!perm) return false;
  const isCreature = isPermanentCurrentlyCreature(state, perm);
  if (ability.targetMode === 'OWN_CREATURE_OR_PLANESWALKER' && target.seatId !== seatId) return false;
  if (
    !isCreature &&
    (ability.targetMode === 'TARGET_CREATURE' ||
      !isPlaneswalkerCard(getArenaPermanentCardDef(perm)))
  ) {
    return false;
  }
  if (arenaHasKeyword(perm, 'shroud')) return false;
  if (target.seatId !== seatId && arenaHasKeyword(perm, 'hexproof')) return false;
  return !arenaHasProtectionFromCard(perm, sourceCard);
}

/** Aether Vial: a creature card with exactly that mana value in hand. */
function pickVialCreature(
  state: ArenaDuelState,
  seatId: SeatId,
  manaValue: number
): string | undefined {
  return state.seats[seatId].hand.find((h) => {
    const d = CARDS_BY_ID.get(extractCardId(h));
    return (
      d?.type === 'CREATURE' &&
      !isPlaneswalkerCard(d) &&
      d.cmc === manaValue &&
      (d.toughness ?? 0) > 0
    );
  });
}

/** "Becomes the target of a spell or ability." */
function noteTargeted(state: ArenaDuelState, seatId: SeatId, target: ArenaTarget | null | undefined, stackId: string): ArenaDuelState {
  const perm = target?.permanentId && state.seats[target.seatId]?.battlefield.find((p) => p.instanceId === target.permanentId);
  // Aiming at an opponent or at something of theirs is a crime, one for each spell or ability (CR 701.65).
  if (target && state.seats[target.seatId] && state.seats[target.seatId].teamId !== state.seats[seatId].teamId && !state.scriptEvents?.some((e) => e.on === 'CRIME' && e.stackId === stackId)) {
    state = noteEvent(state, { on: 'CRIME', seatId, stackId });
  }
  return perm ? noteEvent(state, { on: 'TARGETED', seatId: target.seatId, perm: lastKnown(state, target.seatId, perm), otherSeatId: seatId, stackId }) : state;
}

/** Puts a non-mana ability on the stack; its cost must already be paid. */
function pushAbility(
  state: ArenaDuelState,
  info: { controller: SeatId; card: CardDef; target?: ArenaTarget; label: string; name?: string; x?: number },
  ability: StackAbility
): ArenaDuelState {
  const name = info.name ?? info.card.name;
  const targetSeat = info.target && state.seats[info.target.seatId];
  const targetPerm = targetSeat?.battlefield.find(
    (p) => p.instanceId === info.target?.permanentId
  );
  const targetName = targetPerm
    ? (targetPerm.tokenName ?? getArenaPermanentCardDef(targetPerm)?.name)
    : targetSeat?.name;
  const stackId = `stk_ab_${state.nextInstanceSeq}`;
  const pushed: ArenaDuelState = {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    stack: [
      ...state.stack,
      {
        id: stackId,
        kind: 'ABILITY',
        ability,
        controller: info.controller,
        cardId: info.card.id,
        cardName: name,
        target: info.target,
        ...(info.x !== undefined ? { xValue: info.x } : {}),
        description: `${ability.type === 'TRIGGER' ? 'Gatilho' : 'Habilidade'} de ${name}: ${info.label}${targetName ? ` → ${targetName}` : ''}`,
      },
    ],
  };
  return noteTargeted(ability.type === 'TRIGGER' ? pushed : payWard(pushed, info.controller, stackId, info.target), info.controller, info.target, stackId);
}

function fizzleAbility(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  return {
    ...state,
    log: [...state.log, `💨 Habilidade de ${item.cardName} fez fizzle: o alvo não é mais legal.`],
  };
}

/** Resolves an ability already removed from the stack. It exists independently of its source. */
/** True when everything a saga does at this lore counter was read from its text. */
function readsChapter(card: CardDef, lore: number): boolean {
  const here = getCardScripts(card).chapters.filter((c) => c.at === lore);
  return here.length > 0 && here.every((c) => c.script);
}

/** The older reading of a chapter. For cards read from their text only the one effect it gets exactly right counts. */
const looseChapters = (card: CardDef, lore: number) =>
  parseSagaChapters(card).filter((c) => c.chapter === lore && (!getDynamicCardRecord(card.id) || c.effectKind === 'GRANT_ETB_PLUS_ONE_HASTE_TURN'));

/** Says so when a chapter wasn't understood: it does nothing instead of something else. */
function unreadChapter(state: ArenaDuelState, card: CardDef, lore: number): ArenaDuelState {
  if (!getDynamicCardRecord(card.id) || looseChapters(card, lore).length > 0) return state;
  return { ...state, log: [...state.log, `⚠️ ${card.name}: o capítulo ${formatRomanChapter(lore)} ainda não é executado pelo jogo.`] };
}

/** Puts the chapter abilities for this lore counter on the stack (CR 714.2b). */
function tellChapter(state: ArenaDuelState, seatId: SeatId, permId: string, card: CardDef, lore: number): ArenaDuelState {
  let next = state;
  const perm = state.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  getCardScripts(card).chapters.forEach(({ at, script }, scriptIndex) => {
    if (at !== lore || !script || !perm || !hasLegalTargets(next, { seatId, card, permId }, script)) return;
    next = pushAbility(
      next,
      { controller: seatId, card, label: `capítulo ${formatRomanChapter(lore)}` },
      { type: 'CHAPTER', sourcePermId: permId, scriptIndex, source: lastKnown(next, seatId, perm) }
    );
  });
  return finishSaga(next, seatId, permId, card);
}

/** A saga is sacrificed once its last chapter has left the stack (CR 714.4). */
function finishSaga(state: ArenaDuelState, seatId: SeatId, permId: string, card: CardDef): ArenaDuelState {
  const perm = state.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  if (!perm || perm.isTransformed || perm.counters.charge < getSagaMaxChapter(card)) return state;
  if (state.stack.some((s) => s.ability?.type === 'CHAPTER' && s.ability.sourcePermId === permId)) return state;
  const told = { ...state, log: [...state.log, `📖 [Saga] ${card.name} concluiu o capítulo final e foi sacrificada.`] };
  return killArenaCreature(told, seatId, permId, 'sacrifício', false, true, true);
}

function resolveStackAbility(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const after = resolveAbilityEffect(state, item);
  const card = item.ability?.type === 'CHAPTER' ? CARDS_BY_ID.get(item.cardId) : undefined;
  return card ? finishSaga(after, item.controller, item.ability?.sourcePermId ?? '', card) : after;
}

function resolveAbilityEffect(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seat = state.seats[item.controller];
  if (!item.ability || !seat || seat.eliminated) return state;
  if (item.countered) {
    return { ...state, log: [...state.log, `🚫 Habilidade de ${item.cardName} foi anulada.`] };
  }
  switch (item.ability.type) {
    case 'ACTIVATED':
      return resolveActivatedAbility(state, item);
    case 'LOYALTY': {
      const script = scriptOfItem(item);
      return script ? (runItemScript(state, item, script) ?? fizzleAbility(state, item)) : resolveLoyaltyAbility(state, item);
    }
    case 'EQUIP':
      return resolveEquip(state, item);
    case 'TOKEN':
      return resolveTokenAbility(state, item);
    case 'FIREBREATHING':
      return {
        ...setPermanent(state, item.controller, item.ability.sourcePermId ?? '', (p) => ({
          ...p,
          tempPowerMod: p.tempPowerMod + 1,
        })),
        log: [...state.log, `🔥 ${item.cardName} ganhou +1/+0!`],
      };
    case 'CREW':
      return {
        ...setPermanent(state, item.controller, item.ability.sourcePermId ?? '', (p) => ({
          ...p,
          isCrewedThisTurn: true,
        })),
        log: [...state.log, `🚗 ${item.cardName} é criatura até o fim do turno.`],
      };
    case 'CYCLING':
      return drawCards(
        { ...state, log: [...state.log, `♻️ ${seat.name} comprou 1 carta (Reciclar ${item.cardName}).`] },
        item.controller,
        1
      );
    case 'CLASS_LEVEL':
      return resolveClassLevel(state, item);
    case 'STATION':
      return resolveStation(state, item);
    case 'TRANSFORM':
      return resolveTransform(state, item);
    case 'CHAPTER': {
      const script = scriptOfItem(item);
      return script ? (runItemScript(state, item, script) ?? fizzleAbility(state, item)) : state;
    }
    case 'TRIGGER':
      return resolveTriggeredAbility(state, item);
  }
}

export function arenaActivateCardAbility(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  abilityId: string,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return state;

  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return state;
  const copied = perm.prepared ? permanentAbilities(card, perm).find((a) => a.id === abilityId)?.castsCopy : undefined;
  if (copied) return castPrepared(state, seatId, permId, copied, target, xValue);

  const abilities = permanentAbilities(card, perm);
  const ab: ParsedActivatedAbility | undefined = abilities.find(
    (a) => a.id === abilityId
  );
  if (!ab || (stackIsSealed(state) && !isManaScript(ab) && !ab.turnsUp)) return state;

  // "Activate only during your turn" restriction
  if (ab.ownTurnOnly && state.activeSeatId !== seatId) return state;

  // Validate tap & summoning sickness
  if (ab.requiresTap) {
    if (perm.tapped) return state;
    if (waitsToTap(state, perm)) return state;
  }

  if (!arenaMeetsAbilityTiming(state, seatId, permId, ab, target?.permanentId)) return state;

  // Aether Vial: needs a creature card with exactly that mana value in hand.
  const vialPick =
    ab.effectKind === 'PUT_CREATURE_FROM_HAND'
      ? pickVialCreature(state, seatId, perm.counters.charge)
      : undefined;
  if (ab.effectKind === 'PUT_CREATURE_FROM_HAND' && !vialPick) return state;

  // Validate life cost
  const lifeCost = lifeToPay(state, seatId, ab);
  if (lifeCost > 0 && seat.life <= lifeCost) return state;

  // Validate target before paying any cost
  if (!isLegalAbilityTarget(state, seatId, card, ab, target, permId)) return state;

  // Pay mana cost from floating pool
  let nextPool = seat.manaPool;
  let payment: ManaPayment | null = null;
  let x: number | undefined;
  if (/\{X\}/i.test(ab.manaCost)) {
    x = xValue ?? ALL_MANA.reduce((sum, c) => sum + seat.manaPool[c], 0);
    while (xValue === undefined && x > 0 && !arenaCanPayMana(seat.manaPool, makeAbilityCostCard(ab, x), state, 0, seatId)) x -= 1;
    if (target && ab.script?.targets[0] && !isLegalPick(state, { seatId, card, permId, x }, ab.script.targets[0], target)) return state;
  }
  if (ab.manaCost || (arenaAbilityTax(state, seatId) > 0 && !ab.turnsUp)) {
    payment = arenaResolveManaPayment(seat.manaPool, makeAbilityCostCard(ab, x), state, 0, seatId);
    if (!payment) return state;
    nextPool = payment.pool;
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
        battlefield: ab.requiresTap
          ? seat.battlefield.map((p) => (p.instanceId === permId ? { ...p, tapped: true } : p))
          : seat.battlefield,
      },
    },
    log: [
      ...state.log,
      ...(ab.turnsUp ? [] : [`⚡ ${seat.name} ativou habilidade de ${card.name} (${ab.shortLabel})!`]),
    ],
  };

  // Phyrexian mana paid with life.
  if (payment) next = applyPaymentExtras(next, seatId, payment, card.name);
  const sourcePower = arenaGetEffectiveStats(state, perm).power;
  if (ab.once || ab.oncePerTurn) {
    next = setPermanent(next, seatId, permId, (p) => ({
      ...p,
      usedAbilities: { ...p.usedAbilities, [ab.id]: ab.once ? 'ONCE' : `${abilityTurnKey(state)}${p.usedAbilities?.[ab.id] === abilityTurnKey(state) ? ' x2' : ''}` },
    }));
  }
  const cost = ab.cost;
  if (cost?.removeCounters) {
    next = addCounterToPermanent(next, seatId, permId, { [cost.removeCounters.counter]: -cost.removeCounters.count });
  }
  // What pays is chosen before anything leaves, so a cost never counts the same permanent twice.
  const fodder = cost?.sacrifice ? (costPicks(state, seatId, permId, cost.sacrifice, target?.permanentId) ?? []) : [];
  const helpers = cost?.tapOthers ? (costPicks(state, seatId, permId, cost.tapOthers) ?? []) : [];
  if (cost) next = payUnusualCosts(next, seatId, permId, cost);
  const paidWith = fodder[0] ? lastKnown(state, seatId, fodder[0]) : exiledAsCost(next, seatId, cost);
  for (const p of helpers) next = setPermanent(next, seatId, p.instanceId, (x) => ({ ...x, tapped: true }));
  for (const p of fodder) next = killArenaCreature(next, seatId, p.instanceId, 'sacrifício', false, true, true);
  if (ab.requiresSacrificeSelf) {
    next = killArenaCreature(next, seatId, permId, cost?.exileSelf ? 'custo' : 'sacrifício', Boolean(cost?.exileSelf), true, true);
  }
  if (lifeCost > 0) {
    next = applyHpDelta(next, seatId, -lifeCost, `${card.name} (custo de vida)`);
  }

  if (ab.turnsUp) {
    if (cost?.discard) next = payDiscard(next, seatId, card.name, cost.discard, cost.discardFilter);
    return orderNewTriggers(state, checkArenaWinner(turnFaceUp(next, seatId, permId, ab.turnsUp === 'MEGAMORPH')));
  }
  next = pushAbility(
    next,
    { controller: seatId, card, target, label: ab.shortLabel, x },
    {
      type: 'ACTIVATED',
      sourcePermId: permId,
      abilityId: ab.id,
      chargeCounters: perm.counters.charge,
      creaturesControlled: controlledCreaturesBefore,
      amount: sourcePower,
      source: lastKnown(state, seatId, perm),
      paid: paidWith,
    }
  );
  if (isManaScript(ab)) {
    const item = next.stack[next.stack.length - 1];
    next = resolveStackAbility({ ...next, stack: next.stack.slice(0, -1) }, item);
  } else if (/\{X\}/i.test(ab.manaCost)) next = noteEvent(next, { on: 'ACTIVATED_X', seatId, stackId: next.stack[next.stack.length - 1].id });
  if (cost?.discard) next = payDiscard(next, seatId, card.name, cost.discard, cost.discardFilter);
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

  return orderNewTriggers(state, checkArenaWinner(next));
}

export const FACE_UP_COUNTERS = /^as [^,.]+ is turned face up, put (an?|one|two|three|four|five|six|seven) \+1\/\+1 counters? on it\.?$/im;

/** Turns a face-down permanent up (CR 708.8): the same permanent, so nothing enters. Instants and sorceries stay down. */
export function turnFaceUp(state: ArenaDuelState, seatId: SeatId, permId: string, counter = false): ArenaDuelState {
  const perm = state.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  const real = perm && isFaceDown(perm.cardId) && !perm.isToken ? CARDS_BY_ID.get(frontCardId(extractCardId(perm.cardId))) : undefined;
  if (!perm || !real || real.type === 'INSTANT' || real.type === 'SORCERY') return state;
  let next = setPermanent(state, seatId, permId, (p) => ({
    ...p,
    cardId: real.id,
    manifested: undefined,
    counters: isPlaneswalkerCard(real) ? { ...p.counters, loyalty: getDynamicCardRecord(real.id)?.startingLoyalty ?? 0 } : p.counters,
  }));
  const grown = getFullOracleText(real).match(FACE_UP_COUNTERS)?.[1].toLowerCase();
  const more = (counter ? 1 : 0) + (grown ? (NUMBERS[grown] ?? 0) : 0);
  if (more > 0) next = addCounterToPermanent(next, seatId, permId, { plusOne: more });
  next = { ...next, log: [...next.log, `🔄 ${state.seats[seatId].name} desvirou ${real.name}.`] };
  const up = next.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  return up ? enforceLegendRuleSba(noteEvent(next, { on: 'FACE_UP', seatId, perm: lastKnown(next, seatId, up) }), seatId) : next;
}

/** Casts a copy of the spell printed on a prepared creature, which stops being prepared. */
function castPrepared(state: ArenaDuelState, seatId: SeatId, permId: string, spellId: string, target?: ArenaTarget, xValue?: number): ArenaDuelState {
  const seat = state.seats[seatId];
  const handId = `${spellId}#prep_${state.nextInstanceSeq}`;
  const staged = { ...state, seats: { ...state.seats, [seatId]: { ...seat, hand: [...seat.hand, handId] } } };
  const cast = arenaPushSpellToStack(staged, seatId, handId, target, undefined, xValue);
  if (cast.stack.length <= state.stack.length) return cast === staged ? state : { ...state, log: cast.log };
  const stackId = `stk_${state.nextInstanceSeq}`;
  return setPermanent({ ...cast, stack: cast.stack.map((s) => (s.id === stackId ? { ...s, isCopy: true } : s)) }, seatId, permId, (p) => ({ ...p, prepared: false }));
}

function resolveActivatedAbility(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seatId = item.controller;
  const permId = item.ability?.sourcePermId ?? '';
  const target = item.target;
  const card = CARDS_BY_ID.get(item.cardId);
  const ab = card && findActivatedAbility(card, item.ability?.abilityId);
  if (!card || !ab) return state;
  if (ab.script) return runItemScript(state, item, ab.script) ?? fizzleAbility(state, item);
  if (!isLegalAbilityTarget(state, seatId, card, ab, target, permId)) return fizzleAbility(state, item);
  const controlledCreaturesBefore = item.ability?.creaturesControlled ?? 0;
  let next = state;
  // Aether Vial: the creature is chosen on resolution, using the last known charge counters.
  const vial = state.seats[seatId].battlefield.find((p) => p.instanceId === permId);
  const vialPick =
    ab.effectKind === 'PUT_CREATURE_FROM_HAND'
      ? pickVialCreature(
          state,
          seatId,
          vial?.counters.charge ?? item.ability?.chargeCounters ?? 0
        )
      : undefined;
  if (ab.effectKind === 'PUT_CREATURE_FROM_HAND' && !vialPick) return state;

  const enemies = getEnemySeatIds(next, seatId);
  const defaultEnemyId = target?.seatId ?? enemies[0];

  switch (ab.effectKind) {
    case 'REVEAL_UNTIL':
      next = revealScript(next, seatId, ab.effectText, card.name, target);
      break;

    case 'PUT_CREATURE_FROM_HAND': {
      const s = next.seats[seatId];
      const at = s.hand.indexOf(vialPick!);
      next = putCardOntoBattlefield(
        {
          ...next,
          seats: { ...next.seats, [seatId]: { ...s, hand: s.hand.filter((_, i) => i !== at) } },
        },
        seatId,
        vialPick!
      );
      break;
    }

    case 'GAIN_KEYWORD_SELF': {
      next = setPermanent(next, seatId, permId, (p) => ({
        ...p,
        tempKeywords: [...(p.tempKeywords ?? []), ab.keyword ?? 'Indestructible'],
      }));
      break;
    }

    case 'DAMAGE_CREATURES_COUNT':
    case 'DAMAGE_FIXED': {
      const base =
        ab.effectKind === 'DAMAGE_CREATURES_COUNT'
          ? Math.max(
              1,
              next.seats[seatId].battlefield.filter((p) =>
                isPermanentCurrentlyCreature(next, p)
              ).length || controlledCreaturesBefore
            )
          : ab.amount;
      const from = next.seats[seatId].battlefield.find((p) => p.instanceId === permId);

      if (target?.permanentId && defaultEnemyId) {
        const tSeat = next.seats[defaultEnemyId];
        const tPerm = tSeat?.battlefield.find((p) => p.instanceId === target.permanentId);
        if (tPerm) {
          const tName = tPerm.tokenName ?? getArenaPermanentCardDef(tPerm)?.name ?? 'Criatura';
          const { state: open, amount: dmg } = incoming(next, { seatId, cardId: card.id, ...(from ? { perm: from } : {}) }, { seatId: defaultEnemyId, perm: tPerm }, base);
          next = {
            ...open,
            log: [...open.log, `🔥 ${card.name} causou ${dmg} de dano em ${tName}!`],
          };
          next = dealDamageToPermanent(
            next,
            defaultEnemyId,
            tPerm.instanceId,
            dmg,
            `${card.name} (${dmg} dano)`
          );
        }
      } else if (ab.targetMode !== 'TARGET_CREATURE' && defaultEnemyId) {
        next = burnPlayer(next, seatId, defaultEnemyId, base, card.id, `${card.name} (habilidade)`, from).state;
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
      const isCreatureCard = (id: string) => CARDS_BY_ID.get(extractCardId(id))?.type === 'CREATURE';
      const targetGySeatId =
        next.seatOrder.find((sid) => next.seats[sid].graveyard.some(isCreatureCard)) ??
        next.seatOrder.find((sid) => next.seats[sid].graveyard.length > 0) ??
        seatId;
      const gySeat = next.seats[targetGySeatId];
      if (gySeat && gySeat.graveyard.length > 0) {
        const exiled = gySeat.graveyard.findLast(isCreatureCard) ?? gySeat.graveyard[gySeat.graveyard.length - 1];
        const at = gySeat.graveyard.lastIndexOf(exiled);
        const wasCreature =
          CARDS_BY_ID.get(extractCardId(exiled))?.type === 'CREATURE';
        next = {
          ...next,
          seats: {
            ...next.seats,
            [targetGySeatId]: {
              ...gySeat,
              graveyard: gySeat.graveyard.filter((_, i) => i !== at),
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
      next = drawCards(
        {
          ...next,
          log: [...next.log, `📖 ${cur.name} comprou ${ab.amount} carta(s) com ${card.name}!`],
        },
        seatId,
        ab.amount
      );
      break;
    }

    case 'DESTROY_TARGET_CREATURE': {
      if (target?.permanentId && defaultEnemyId) {
        next = destroyPermanent(next, defaultEnemyId, target.permanentId, card.name);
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
      next = drawCards(next, seatId, 1);
      let updatedSeat = next.seats[seatId];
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

  return next;
}

/* ------------------------------------------------------------------------------------------- *
 * Activated abilities read word by word from the printed text (see abilityScript.ts)
 * ------------------------------------------------------------------------------------------- */

/** Every type and subtype of a permanent, in lower case. */
export const isRingBearer = (state: ArenaDuelState, perm: ArenaPermanent): boolean =>
  state.seats[perm.controller]?.ring?.bearerId === perm.instanceId;

/** What the card itself says it is, kept while the permanent is the same object. */
const OWN_WORDS = new WeakMap<ArenaPermanent, string>();
function permTypeWords(perm: ArenaPermanent, state?: ArenaDuelState): string {
  let own = OWN_WORDS.get(perm);
  if (own === undefined) OWN_WORDS.set(perm, (own = ownTypeWords(perm)));
  if (!state) return own;
  const land = getArenaPermanentCardDef(perm)?.type === 'LAND' || makesLands(state) ? ` ${tableLandTypes(state, perm)}`.toLowerCase() : '';
  return `${own}${isRingBearer(state, perm) ? ' legendary' : ''}${land}`;
}

function ownTypeWords(perm: ArenaPermanent): string {
  const id = extractCardId(perm.cardId);
  const def = getArenaPermanentCardDef(perm);
  const printed = getCanonicalCardData(id)?.typeLine ?? getDynamicCardRecord(id)?.typeLine ?? '';
  const token = perm.isToken ? `${def && isEquipmentCard(def) ? 'equipment ' : ''}${perm.tokenSubtype ?? ''} ${id.replace(/^token-|[\d-]+/g, ' ')} ${(perm.tokenKeywords ?? []).join(' ')}` : '';
  const only = onlyMark(perm, ONLY_TYPES);
  if (only) {
    // Without a card type of its own ("is a Citizen"), only the creature types change.
    const [card, subtypes] = only.split('/');
    const front = printed.split('//')[0].split(/[—–]/)[0] || def?.type || '';
    return `${/legendary/i.test(printed) ? 'legendary ' : ''}${card.trim() || front} ${subtypes}`.toLowerCase();
  }
  const chosen = perm.chosenType && def && /\bis the chosen type\b/i.test(getFullOracleText(def)) ? perm.chosenType : '';
  return `${chosen} ${printed.split('//')[0] || def?.type || ''} ${def?.type ?? ''} ${def?.keywords.join(' ') ?? ''} ${token} ${perm.copying?.types?.join(' ') ?? ''} ${[...(perm.addedTypes ?? []), ...(perm.shaped?.types ?? []), ...allMarks(perm).flatMap((k) => (k.startsWith(TYPE_MARK) ? [k.slice(TYPE_MARK.length)] : []))].join(' ')}`.toLowerCase();
}

const WORD_TESTS = new Map<string, RegExp>();
/** `word` on its own; asked thousands of times per turn, always about the same few words. */
function wholeWord(word: string): RegExp {
  let test = WORD_TESTS.get(word);
  if (!test) WORD_TESTS.set(word, (test = new RegExp(`\\b${word.toLowerCase()}\\b`)));
  return test;
}

export function matchesPermFilter(
  state: ArenaDuelState,
  youSeatId: SeatId,
  perm: ArenaPermanent,
  filter: PermFilter,
  sourcePermId?: string
): boolean {
  // The cheap questions first: this runs for every permanent and every filter on the table.
  if (filter.controller === 'YOU' && perm.controller !== youSeatId) return false;
  if (filter.controller === 'CHOSEN' && perm.controller !== state.seats[youSeatId].battlefield.find((p) => p.instanceId === sourcePermId)?.chosenSeat) return false;
  if (filter.controller === 'OPPONENT' && state.seats[perm.controller].teamId === state.seats[youSeatId].teamId) return false;
  if (filter.other && perm.instanceId === sourcePermId) return false;
  if (filter.tapped !== undefined && perm.tapped !== filter.tapped) return false;
  if (filter.nontoken && perm.isToken) return false;
  if (filter.token && !perm.isToken) return false;
  if (filter.commander && !perm.isCommander) return false;
  const words = permTypeWords(perm, state);
  const has = (word: string) => wholeWord(word).test(words);
  const creature = isPermanentCurrentlyCreature(state, perm);
  const isType = (type: string) => (type === 'creature' ? creature : has(type));
  const def = getArenaPermanentCardDef(perm);
  const sized = filter.maxPower ?? filter.minPower ?? filter.maxToughness ?? filter.minToughness ?? filter.maxTotal ?? filter.than;
  const stats = sized === undefined ? { power: 0, toughness: 0 } : arenaGetEffectiveStats(state, perm);
  const mv = perm.prototypeMv ?? def?.cmc ?? 0;
  // The old catalog writes the mana a land makes as its colour; a land has none (CR 202.2).
  const landOnly = def?.type === 'LAND' && !getDynamicCardRecord(def.id) && !perm.tokenColors;
  const colors: ManaColor[] = landOnly && !onlyMark(perm, ONLY_COLORS) && !isAllColors(perm) ? [] : permanentColors(perm);
  // An X nobody chose is 0 (CR 107.3).
  const num = (value: number | 'X') => (value === 'X' ? 0 : value);
  const worn = (key: 'equippedToPermId' | 'attachedToPermId') =>
    state.seatOrder.some((sid) => state.seats[sid].battlefield.some((p) => p[key] === perm.instanceId));
  const changeling = creature && (/changeling/.test(words) || arenaHasKeyword(perm, 'changeling'));
  if (filter.anyOf && !filter.anyOf.some((one) => matchesPermFilter(state, youSeatId, perm, one, sourcePermId))) return false;
  if (filter.ofType && !(has(filter.ofType) || changeling)) return false;
  if (filter.bearer && !isRingBearer(state, perm)) return false;
  if (filter.chosenColor) {
    const wanted = state.seatOrder.flatMap((sid) => state.seats[sid].battlefield).find((p) => p.instanceId === sourcePermId)?.chosenColor;
    if (!wanted || !colors.includes(wanted)) return false;
  }
  if (filter.chosen !== undefined) {
    const type = state.seatOrder.flatMap((sid) => state.seats[sid].battlefield).find((p) => p.instanceId === sourcePermId)?.chosenType;
    if (!type || (has(type) || changeling) !== filter.chosen) return false;
  }
  if (filter.types.length + filter.subtypes.length > 0) {
    if (!filter.types.some(isType) && !filter.subtypes.some((sub) => has(sub) || changeling)) return false;
  }
  if (filter.allTypes && !filter.allTypes.every(isType)) return false;
  if (filter.attacking || filter.blocking) {
    const attacks = filter.attacking && (perm.leftCombatAs === 'ATTACKER' || state.combat.attackers.includes(perm.instanceId));
    const blocks = filter.blocking && (perm.leftCombatAs === 'BLOCKER' || state.combat.blockers.some((b) => b.blockerId === perm.instanceId));
    if (!attacks && !blocks) return false;
  }
  if (filter.snow && !has('snow')) return false;
  if (filter.modified) {
    const helped = state.seatOrder.some((sid) => state.seats[sid].battlefield.some((p) => p.equippedToPermId === perm.instanceId || (p.attachedToPermId === perm.instanceId && p.controller === perm.controller)));
    if (!helped && !Object.values(perm.counters).some((n) => n > 0)) return false;
  }
  if (filter.nonland && has('land')) return false;
  if (filter.noncreature && creature) return false;
  if (filter.legendary && !has('legendary') && !isLegendaryCardId(extractCardId(perm.cardId))) return false;
  if (filter.nonlegendary && (has('legendary') || isLegendaryCardId(extractCardId(perm.cardId)))) return false;
  if (filter.nonartifact && has('artifact')) return false;
  if (filter.basic && !has('basic')) return false;
  if (filter.nonbasic && has('basic')) return false;
  if (filter.notSubtypes?.some((sub) => has(sub) || changeling)) return false;
  if (filter.colors && !filter.colors.some((c) => colors.includes(c))) return false;
  if (filter.notColors?.some((c) => colors.includes(c))) return false;
  if (filter.colorless && colors.length > 0) return false;
  if (filter.multicolored && colors.length < 2) return false;
  if (filter.maxPower !== undefined && stats.power > filter.maxPower) return false;
  if (filter.basePower !== undefined && (!creature || (perm.basePower ?? perm.tokenPower ?? def?.power ?? 0) !== filter.basePower)) return false;
  if (filter.parity && Math.abs(arenaGetEffectiveStats(state, perm).power) % 2 !== (filter.parity === 'ODD' ? 1 : 0)) return false;
  if (filter.hitBySource && !state.turnFlags.hurt?.includes(`${sourcePermId}|seat:${perm.controller}`)) return false;
  if (filter.toxic && !allMarks(perm).some((k) => /^toxic\b/i.test(k)) && !/\btoxic \d/i.test(getDynamicCardRecord(extractCardId(perm.cardId))?.oracleText ?? '')) return false;
  if (filter.minPower !== undefined && stats.power < filter.minPower) return false;
  if (filter.maxToughness !== undefined && stats.toughness > filter.maxToughness) return false;
  if (filter.minToughness !== undefined && stats.toughness < filter.minToughness) return false;
  if (filter.maxTotal !== undefined && stats.power + stats.toughness > filter.maxTotal) return false;
  if (filter.maxMv !== undefined && mv > num(filter.maxMv)) return false;
  if (filter.minMv !== undefined && mv < filter.minMv) return false;
  if (filter.mv !== undefined && mv !== num(filter.mv)) return false;
  if (filter.counter === 'ANY' ? !Object.values(perm.counters).some((n) => n > 0) : filter.counter && !perm.counters[filter.counter]) return false;
  if (filter.equipped && !worn('equippedToPermId')) return false;
  if (filter.enchanted && !worn('attachedToPermId')) return false;
  if (filter.attackedThisTurn && perm.attackedOn !== abilityTurnKey(state)) return false;
  if (filter.noCounters && Object.values(perm.counters).some((n) => n > 0)) return false;
  if (filter.faceDown !== undefined && isFaceDown(perm.cardId) !== filter.faceDown) return false;
  if (filter.enteredThisTurn && (perm.enteredOn ?? perm.madeOn) !== abilityTurnKey(state)) return false;
  if (filter.than) {
    const source = state.seatOrder.flatMap((sid) => state.seats[sid].battlefield).find((p) => p.instanceId === sourcePermId);
    if (!source) return false;
    const own = arenaGetEffectiveStats(state, source);
    if (filter.than === 'LESSER' && stats.power >= own.power) return false;
    if (filter.than === 'GREATER' && stats.power <= own.power) return false;
    if (filter.than === 'OUTGROWS' && stats.power <= own.power && stats.toughness <= own.toughness) return false;
  }
  if (filter.dealtDamage && !perm.damageMarked) return false;
  if (filter.aboveBase && arenaGetEffectiveStats(state, perm).power <= (perm.isToken ? (perm.tokenPower ?? 0) : (getArenaPermanentCardDef(perm)?.power ?? 0))) return false;
  if (filter.withKeyword && !arenaHasKeyword(perm, filter.withKeyword)) return false;
  return !(filter.withoutKeyword && arenaHasKeyword(perm, filter.withoutKeyword));
}

export function matchesCardFilter(cardId: string, filter: CardFilter): boolean {
  const id = extractCardId(cardId);
  const card = CARDS_BY_ID.get(id);
  if (!card) return false;
  const printed = getCanonicalCardData(id)?.typeLine ?? getDynamicCardRecord(id)?.typeLine ?? '';
  const words = `${printed.split('//')[0]} ${isPlaneswalkerCard(card) ? 'planeswalker' : card.type}`.toLowerCase();
  const has = (word: string) => new RegExp(`\\b${word.toLowerCase()}\\b`).test(words);
  // Whoever asks has to know which type was chosen.
  if (filter.chosen || filter.chosenColor) return false;
  if (filter.anyOf && !filter.anyOf.some((one) => matchesCardFilter(cardId, one))) return false;
  if (filter.notSubtypes?.some(has)) return false;
  if (filter.ofType && !has(filter.ofType) && !getPrintedKeywords(card).some((k) => /^changeling$/i.test(k))) return false;
  if (filter.withKeyword && !getPrintedKeywords(card).some((k) => k.toLowerCase() === filter.withKeyword!.toLowerCase())) return false;
  if (filter.basic && !has('basic')) return false;
  if (filter.permanent && (has('instant') || has('sorcery'))) return false;
  const num = (value: number | 'X') => (value === 'X' ? 0 : value);
  if (filter.maxMv !== undefined && card.cmc > num(filter.maxMv)) return false;
  if (filter.minMv !== undefined && card.cmc < filter.minMv) return false;
  if (filter.mv !== undefined && card.cmc !== num(filter.mv)) return false;
  if (filter.nonland && has('land')) return false;
  if (filter.nonartifact && has('artifact')) return false;
  if (filter.noncreature && has('creature')) return false;
  if (filter.legendary && !has('legendary')) return false;
  if (filter.name && ![getDynamicCardRecord(id)?.exactName, getCanonicalCardData(id)?.englishName, card.name].some((n) => n?.split(' // ')[0].toLowerCase() === filter.name!.toLowerCase())) return false;
  if (filter.multicolored && card.colors.filter((c) => c !== 'C').length < 2) return false;
  if (filter.colorless && card.colors.some((c) => c !== 'C')) return false;
  if (filter.historic && !has('artifact') && !has('legendary') && !has('saga')) return false;
  if (filter.costs && !filter.costs.includes(card.manaCost)) return false;
  if (filter.withX && !/\{X\}/i.test(card.manaCost)) return false;
  if (filter.colors && !filter.colors.some((c) => card.colors.includes(c))) return false;
  if (filter.allTypes && !filter.allTypes.every(has)) return false;
  if (filter.maxPower !== undefined && (card.power ?? 0) > filter.maxPower) return false;
  if (filter.minPower !== undefined && (card.power ?? 0) < filter.minPower) return false;
  return filter.types.length + filter.subtypes.length === 0 || [...filter.types, ...filter.subtypes].some(has);
}

const FILTER_PT: Record<string, [string, string]> = {
  creature: ['criatura', 'criaturas'],
  artifact: ['artefato', 'artefatos'],
  enchantment: ['encantamento', 'encantamentos'],
  land: ['terreno', 'terrenos'],
  planeswalker: ['planeswalker', 'planeswalkers'],
  battle: ['batalha', 'batalhas'],
};

/** "1 criatura", "2 artefatos", "outro Goblin": for costs and reasons shown on the table. */
export function describeFilter(filter: PermFilter, count: number): string {
  const at = count === 1 ? 0 : 1;
  const names = [
    ...(filter.allTypes ? ['criatura(s) artefato'] : []),
    ...filter.types.map((t) => FILTER_PT[t]?.[at] ?? t),
    ...filter.subtypes.map((s) => localizeTokenSubtype(s)),
  ];
  const what = names.length > 0 ? names.join(' ou ') : filter.token ? ['ficha', 'fichas'][at] : ['permanente', 'permanentes'][at];
  return `${count} ${what}${filter.other ? ' além desta carta' : ''}`;
}

function isLegalScriptTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  sourceCard: CardDef,
  ability: ParsedActivatedAbility,
  target?: ArenaTarget,
  sourcePermId?: string,
  x = ANY_X
): boolean {
  const wanted = ability.script?.target;
  if (!wanted) return true;
  if (!target) return Boolean(wanted.optional);
  const tSeat = state.seats[target.seatId];
  if (!tSeat || tSeat.eliminated) return false;
  if (!target.permanentId) {
    if (!wanted.players || !canAimAtPlayer(state, seatId, target.seatId, sourceCard)) return false;
    return wanted.players === 'ANY' || tSeat.teamId !== state.seats[seatId].teamId;
  }
  const perm = tSeat.battlefield.find((p) => p.instanceId === target.permanentId);
  if (!perm || !wanted.filter) return false;
  if (arenaHasKeyword(perm, 'shroud')) return false;
  if (target.seatId !== seatId && arenaHasKeyword(perm, 'hexproof')) return false;
  if (arenaHasProtectionFromCard(perm, sourceCard)) return false;
  return matchesPermFilter(state, seatId, perm, filterWithX(wanted.filter, x), sourcePermId);
}

/** Every legal choice for an ability's target, players included. */
export function getAbilityTargets(
  state: ArenaDuelState,
  seatId: SeatId,
  sourceCard: CardDef,
  ability: ParsedActivatedAbility,
  sourcePermId: string
): ArenaTarget[] {
  if (ability.targetMode === 'NONE') return [];
  return state.seatOrder
    .filter((sid) => !state.seats[sid].eliminated)
    .flatMap((sid): ArenaTarget[] => [
      { seatId: sid, face: true },
      ...state.seats[sid].battlefield.map((p) => ({ seatId: sid, permanentId: p.instanceId })),
    ])
    .filter((t) => isLegalAbilityTarget(state, seatId, sourceCard, ability, t, sourcePermId));
}

export const cardsInZone = (state: ArenaDuelState, seatId: SeatId, zone: NonNullable<PendingHandReveal['zone']>): string[] => {
  const seat = state.seats[seatId];
  if (zone === 'LIBRARY') return seat.deck;
  if (zone === 'HAND') return seat.hand;
  if (zone === 'GRAVEYARD') return seat.graveyard;
  if (zone === 'LOOKED') return [];
  if (zone === 'OPPONENT_GRAVEYARD') return getEnemySeatIds(state, seatId).flatMap((sid) => state.seats[sid].graveyard);
  return state.seatOrder.flatMap((sid) => state.seats[sid].graveyard);
};

export function shuffleLibrary(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  const seat = state.seats[seatId];
  return { ...state, seats: { ...state.seats, [seatId]: { ...seat, deck: shuffle(seat.deck) } } };
}

/** Moves the chosen card of an OWN_ZONE question; nothing chosen ends the question. */
/** Whether each of these cards can stand for a card type of its own. */
function oneOfEachType(ids: string[], types = ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'land', 'planeswalker', 'sorcery']): boolean {
  const [first, ...others] = ids;
  return first === undefined || types.some((t) => matchesCardFilter(first, { types: [t], subtypes: [] }) && oneOfEachType(others, types.filter((o) => o !== t)));
}

function resolveZonePick(state: ArenaDuelState, rev: PendingHandReveal, picked?: string): ArenaDuelState {
  if (picked === undefined) return rev.optional ? finishOwnHandPick(state, rev) : state;
  const seatId = rev.targetSeatId;
  const looked = rev.zone === 'LOOKED';
  const key = rev.zone === 'LIBRARY' ? 'deck' : rev.zone === 'HAND' ? 'hand' : 'graveyard';
  const anyYard = rev.zone === 'ANY_GRAVEYARD' || rev.zone === 'OPPONENT_GRAVEYARD';
  const yards = rev.zone === 'OPPONENT_GRAVEYARD' ? getEnemySeatIds(state, seatId) : state.seatOrder;
  const owner = anyYard ? yards.find((sid) => state.seats[sid].graveyard.includes(picked)) : seatId;
  if (!owner) return state;
  const from = state.seats[owner];
  const at = looked ? -1 : from[key].indexOf(picked);
  if (at < 0 && !looked) return state;
  const id = extractCardId(picked);
  let next: ArenaDuelState = {
    ...state,
    pendingHandReveal: entryQuestion(state),
    seats: { ...state.seats, [owner]: { ...from, [key]: from[key].filter((_, i) => i !== at) } },
  };
  const name = CARDS_BY_ID.get(id)?.name ?? id;
  const shown = state.online && rev.secret ? 'uma carta' : name;
  const say = (what: string) => (next = { ...next, log: [...next.log, `🃏 ${rev.sourceCardName}: ${state.seats[seatId].name} ${what} ${shown}.`] });
  const put = (sid: SeatId, patch: Partial<ArenaSeatState>) => (next = { ...next, seats: { ...next.seats, [sid]: { ...next.seats[sid], ...patch } } });
  if (rev.to === 'HAND') {
    put(owner, { hand: [...next.seats[owner].hand, id] });
    say('pôs na mão');
  } else if (rev.to === 'EXILE') {
    put(owner, { exile: [...next.seats[owner].exile, id] });
    say('exilou');
  } else if (rev.to === 'PLAY_TURN' || rev.to === 'PLAY_NEXT_TURN') {
    const longer = rev.to === 'PLAY_NEXT_TURN';
    put(seatId, { hand: [...next.seats[seatId].hand, `${id}${impulseTag(state, seatId, longer)}${next.nextInstanceSeq}`] });
    next = { ...next, nextInstanceSeq: next.nextInstanceSeq + 1 };
    say(`exilou e pode jogar ${longer ? 'até o fim do próximo turno' : 'neste turno'}:`);
  } else if (rev.to === 'PLAY_YARD') {
    put(seatId, { hand: [...next.seats[seatId].hand, `${id}${YARD_PLAY_TAG}${next.nextInstanceSeq}`] });
    next = { ...next, nextInstanceSeq: next.nextInstanceSeq + 1 };
    say('pode conjurar do cemitério neste turno:');
  } else if (rev.to === 'LIBRARY_BOTTOM') {
    put(owner, { deck: [...next.seats[owner].deck, id] });
    say('pôs no fundo do grimório');
  } else if (rev.to === 'LIBRARY_TOP') {
    // A search shuffles first: the card goes on top when the question ends.
    put(owner, { deck: [id, ...(rev.zone === 'LIBRARY' ? shuffle(next.seats[owner].deck) : next.seats[owner].deck)] });
    say('pôs no topo do grimório');
  } else if (rev.to === 'LIBRARY_SHUFFLE') {
    put(owner, { deck: shuffle([...next.seats[owner].deck, id]) });
    say('embaralhou no grimório');
  } else if (rev.to === 'GRAVEYARD') {
    put(owner, { graveyard: [...next.seats[owner].graveyard, id] });
    say('pôs no cemitério');
  } else {
    next = putCardOntoBattlefield(next, seatId, id, {
      ...(rev.to === 'BATTLEFIELD_TAPPED' ? { tapped: true } : {}),
      ...(owner === seatId ? {} : { owner }),
    });
  }
  let cards = [...(rev.cards ?? [])];
  cards.splice(cards.indexOf(picked), 1);
  if (rev.perType) {
    const perType = [...rev.perType, id];
    const fits = cards.filter((c) => oneOfEachType([...perType, c]));
    const leftovers = [...(rev.leftovers ?? []), ...cards.filter((c) => !fits.includes(c))];
    cards = fits;
    return askOwnHandPick(next, { ...rev, perType, cards, leftovers, remaining: cards.length });
  }
  return askOwnHandPick(next, { ...rev, cards, remaining: (rev.remaining ?? 1) - 1 });
}

export function payDiscard(state: ArenaDuelState, seatId: SeatId, sourceCardName: string, count: number, filter?: CardFilter): ArenaDuelState {
  if (!filter) {
    return askOwnHandPick(state, { viewerSeatId: seatId, targetSeatId: seatId, sourceCardName, action: 'OWN_DISCARD', remaining: count });
  }
  const seat = state.seats[seatId];
  const worth = cardWorth(seat);
  const gone = seat.hand
    .map((id, i) => ({ id, i }))
    .filter(({ id }) => matchesCardFilter(id, filter))
    .sort((a, b) => worth(a.id) - worth(b.id))
    .slice(0, count);
  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        hand: seat.hand.filter((_, i) => !gone.some((g) => g.i === i)),
        graveyard: [...seat.graveyard, ...gone.map((g) => extractCardId(g.id))],
      },
    },
    log: [...state.log, `🃏 ${sourceCardName}: ${seat.name} descartou ${cardNames(gone.map((g) => g.id))}.`],
    scriptEvents: state.probingTrigger
      ? state.scriptEvents
      : [...(state.scriptEvents ?? []), ...gone.map((g): ScriptEvent => ({ on: 'DISCARDS', seatId, cardId: extractCardId(g.id) }))],
  };
}

/**
 * Universal Oracle Action Executor for dynamic/Scryfall ETBs, Modal Instants,
 * Flash tricks, Stun counters, Hexproof grants, Hand Exile, Kicker/Bargain, and Token Spells.
 */
export function executeOracleActions(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  actions: OracleEffectAction[],
  opts?: {
    sourcePermId?: string;
    target?: ArenaTarget;
    /** The caster may have aimed at their own side: see spellReachesOwnSide. */
    ownSide?: boolean;
    labelPrefix?: string;
    xValue?: number;
  }
): ArenaDuelState {
  let next = state;
  const prefix = opts?.labelPrefix ?? `[${card.name}]`;
  if (!opts?.target && state.resolvingTarget) opts = { ...opts, target: state.resolvingTarget };

  for (const act of actions) {
    if (next.winnerTeam) break;
    const seat = next.seats[seatId];
    if (!seat || seat.eliminated) break;
    const enemies = getEnemySeatIds(next, seatId);
    const enemyId =
      opts?.target?.seatId &&
      (opts.target.seatId !== seatId || opts.ownSide) &&
      !next.seats[opts.target.seatId]?.eliminated
        ? opts.target.seatId
        : enemies[0];

    // Damage also reaches planeswalkers; "target nonland permanent" and the like reach what they say.
    const fitsPrintedTarget = (p: ArenaPermanent) => {
      if (isPermanentCurrentlyCreature(next, p)) return true;
      const def = getArenaPermanentCardDef(p);
      if (act.kind === 'DEAL_DAMAGE') return isPlaneswalkerCard(def);
      const text = getFullOracleText(card);
      return !/target [^.]*creature/i.test(text) && !(/nonland/i.test(text) && def?.type === 'LAND');
    };
    const pickTargetEnemyCreature = (): { eid: SeatId; perm: ArenaPermanent } | null => {
      if (opts?.target?.permanentId && enemyId) {
        const p = next.seats[enemyId].battlefield.find(
          (x) => x.instanceId === opts.target?.permanentId
        );
        if (
          p &&
          (enemyId === seatId || !arenaHasKeyword(p, 'hexproof')) &&
          !arenaHasProtectionFromCard(p, card) &&
          fitsPrintedTarget(p)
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
        next = resolveCounterspell(next, seatId, card, prefix);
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
          if (showsTo(next, seatId)) {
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
            next = killArenaCreature(next, eid, tPerm.instanceId, card.name, false, false, true);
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
        const explicitFace =
          Boolean(opts?.target?.face) ||
          act.playerOnly ||
          Boolean(act.canTargetPlayer && opts?.target && !opts.target.permanentId);
        const found = explicitFace ? null : pickTargetEnemyCreature();
        if (found) {
          const { eid, perm: tPerm } = found;
          const tName = tPerm.tokenName ?? getArenaPermanentCardDef(tPerm)?.name ?? 'criatura';
          const { state: open, amount: dmg } = incoming(next, { seatId, cardId: card.id }, { seatId: eid, perm: tPerm }, act.amount ?? 2);
          next = open;
          const dies =
            isPermanentCurrentlyCreature(next, tPerm) &&
            !arenaHasKeyword(tPerm, 'indestructible') &&
            dmg >= arenaGetEffectiveStats(next, tPerm).toughness;
          next = {
            ...next,
            log: [
              ...next.log,
              `🔥 ${prefix} causou ${dmg} de dano ${dies ? 'e destruiu' : 'em'} ${tName}!`,
            ],
          };
          next = dealDamageToPermanent(next, eid, tPerm.instanceId, dmg, card.name);
        } else if (act.canTargetPlayer && enemyId) {
          next = burnPlayer(next, seatId, enemyId, act.amount ?? 2, card.id, card.name).state;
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
          if (arenaHasKeyword(tPerm, 'indestructible')) {
            next = {
              ...next,
              log: [
                ...next.log,
                `🛡️ ${prefix} tentou destruir ${tName}, mas ele é indestrutível.`,
              ],
            };
          } else {
            if (!isPermanentCurrentlyCreature(next, tPerm)) {
              next = { ...next, log: [...next.log, `💥 ${prefix} destruiu ${tName}!`] };
            }
            next = destroyPermanent(next, eid, tPerm.instanceId, card.name);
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
          const options = eSeat.battlefield.filter((p) => {
            const def = getArenaPermanentCardDef(p);
            return def && matchesDestroyPhrase(card, def, wantType) && (enemyId === seatId || !arenaHasKeyword(p, 'hexproof'));
          });
          const targetPerm =
            options.find((p) => p.instanceId === opts?.target?.permanentId) ??
            [...options].sort((a, b) => permanentValue(next, b) - permanentValue(next, a))[0];
          if (targetPerm) {
            const pName = targetPerm.tokenName ?? getArenaPermanentCardDef(targetPerm)?.name ?? 'permanente';
            next = { ...next, log: [...next.log, `💥 ${prefix} destruiu ${pName}!`] };
            next = destroyPermanent(next, enemyId, targetPerm.instanceId, card.name);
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
        if (exileNeverStarts(next, card, opts?.sourcePermId)) {
          next = { ...next, log: [...next.log, `↩️ ${card.name} já saiu de campo: nada é exilado.`] };
          break;
        }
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
          next = rememberExiled(next, card, opts?.sourcePermId, eid, tPerm);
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
        if (act.kind === 'EXILE_CREATURE' && exileNeverStarts(next, card, opts?.sourcePermId)) {
          next = { ...next, log: [...next.log, `↩️ ${card.name} já saiu de campo: nada é exilado.`] };
          break;
        }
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
            next = rememberExiled(next, card, opts?.sourcePermId, eid, tPerm);
          } else {
            next = destroyPermanent(next, eid, tPerm.instanceId, card.name);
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
            if (p.instanceId === opts?.sourcePermId || p.isToken) return false;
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
        // A token that leaves the battlefield is gone (CR 111.7).
        if (blinkPerm.isToken || !blinkDef) {
          next = killArenaCreature(next, seatId, blinkPerm.instanceId, prefix, true, true);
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
          damageMarked: undefined,
          attachedGrants: undefined,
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
        const qty = baseQty * arenaTokenMultiplier(next, seatId, { creature: true, artifact: (act.keywords ?? []).includes('Artifact') });
        const pwr = act.tokenPower ?? 1;
        const tgh = act.tokenToughness ?? 1;
        const tokenKeywords = act.keywords ?? (act.keyword ? [act.keyword] : []);
        const shownKeywords = localizeTokenKeywords(tokenKeywords);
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
            `✨ ${prefix} criou ${qty} ficha(s) de ${tokenName}${shownKeywords.length ? ` (${shownKeywords.join(', ')})` : ''}${act.tapped ? ' virada(s)' : ''}!`,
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
        next = drawCards(
          { ...next, log: [...next.log, `📖 ${prefix} ${curSeat.name} comprou ${qty} carta(s)!`] },
          seatId,
          qty
        );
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
        if (next.online) next = towerScry(next, seatId, qty, card.name, isSurveil ? 'SURVEIL' : 'SCRY');
        else if (seatId === 'PLAYER' && curSeat.deck.length > 0) {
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
  if (action.startsWith('OWN_')) return true;
  if (action === 'DISCARD_NONCREATURE_NONLAND') {
    return card.type !== 'LAND' && card.type !== 'CREATURE';
  }
  return card.type !== 'LAND';
}

/**
 * Resolves an active opponent hand reveal modal (Thoughtseize, Duress, Zero, Deep-Cavern Bat, Peek, etc.).
 * Pass chosenHandIndex = null to finish without picking (when optional, reveal-only, or no legal cards exist).
 */
export const arenaResolveHandReveal = (state: ArenaDuelState, chosen?: number | null): ArenaDuelState => goOnEndingTurn(answerHandReveal(state, chosen));

const answerHandReveal = settled((state: ArenaDuelState, chosen?: number | null) => {
  const rev = state.pendingHandReveal;
  if (rev?.action === 'OWN_OPTION') {
    return rev.options?.[chosen ?? -1] ? resumeScript({ ...state, pendingHandReveal: null }, chosen!) : state;
  }
  const next = resolveHandReveal(state, chosen);
  if (next === state) return state;
  const done = resumeScript(next);
  // A commander discarded to a question goes home once nothing else is being asked (CR 903.9a).
  return done.pendingHandReveal || done.pendingScript ? done : checkArenaWinner(done);
});

function resolveHandReveal(
  state: ArenaDuelState,
  chosenHandIndex?: number | null
): ArenaDuelState {
  const rev = state.pendingHandReveal;
  if (!rev) return state;

  if (rev.action.startsWith('OWN_')) return resolveOwnHandPick(state, rev, chosenHandIndex);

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
  decisions: Record<number, 'TOP' | 'BOTTOM' | 'GRAVEYARD'>,
  /** Positions of the looked at cards, first the one that ends up above the others. */
  order: number[] = []
): ArenaDuelState {
  return goOnEndingTurn(raiseTriggers(state, resolveScry(state, decisions, order)));
}

function resolveScry(state: ArenaDuelState, decisions: Record<number, 'TOP' | 'BOTTOM' | 'GRAVEYARD'>, order: number[]): ArenaDuelState {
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

  const sequence = [...new Set([...order.filter((i) => Number.isInteger(i) && i >= 0 && i < count), ...inspected.keys()])];
  sequence.forEach((idx) => {
    const cid = inspected[idx];
    const choice = decisions[idx] ?? 'TOP';
    if (choice === 'GRAVEYARD' && scry.kind === 'SURVEIL') {
      toGy.push(extractCardId(cid));
    } else if (choice === 'BOTTOM') {
      toBottom.push(cid);
    } else {
      toTop.push(cid);
    }
  });

  const updatedSeat: ArenaSeatState = {
    ...seat,
    deck: [...toTop, ...restDeck, ...toBottom],
    graveyard: [...seat.graveyard, ...toGy],
  };

  const afterScry: ArenaDuelState = {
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
  const [queued, ...rest] = state.scryQueue ?? [];
  const done = drawCards(settleTower(state, afterScry), scry.seatId, scry.drawAfter ?? 0);
  return resumeScript(queued ? towerScry({ ...done, scryQueue: rest }, queued.seatId, queued.amount, queued.sourceCardName, queued.kind) : done);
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
      return drawCards(
        { ...next, log: [...next.log, `${label} ${seat.name} comprou ${amount} carta(s)!`] },
        seatId,
        Math.max(1, amount)
      );
    }
    case 'DEAL_DAMAGE': {
      if (!enemyId) return next;
      const eSeat = next.seats[enemyId];
      const enemyCreatures = eSeat.battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      if (enemyCreatures.length > 0) {
        const t = enemyCreatures[0];
        return dealDamageToPermanent(
          { ...next, log: [...next.log, `${label} causou ${amount} de dano a uma criatura inimiga!`] },
          enemyId,
          t.instanceId,
          amount,
          label
        );
      }
      return applyHpDelta(next, enemyId, -amount, label);
    }
    case 'DESTROY_OR_EXILE': {
      if (!enemyId) return next;
      const eSeat = next.seats[enemyId];
      const enemyCreatures = eSeat.battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      if (enemyCreatures.length > 0) {
        return destroyPermanent(next, enemyId, enemyCreatures[0].instanceId, label);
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
export const arenaCrewVehicle = (state: ArenaDuelState, seatId: SeatId, vehiclePermId: string): ArenaDuelState =>
  withAbilityTax(state, seatId, vehiclePermId, (s) => crewVehicle(s, seatId, vehiclePermId));

function crewVehicle(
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

  const crewNeed = crewCost(state, seatId, card);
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

  const crewed: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          if (chosenIds.has(p.instanceId)) {
            return { ...p, tapped: true };
          }
          return p;
        }),
      },
    },
    log: [
      ...state.log,
      `🚗 ${seat.name} tripulou ${card.name} (Tripular ${crewNeed} · poder ${sum})!`,
    ],
  };
  return pushAbility(
    crewed,
    { controller: seatId, card, label: `Tripular ${crewNeed}` },
    { type: 'CREW', sourcePermId: vehiclePermId }
  );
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
  if (state.stack.length > 0) return state;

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
    regionTag: 'COST',
  };
  const paidPool = arenaCanPayMana(seat.manaPool, costCard, state, 0, seatId);
  if (!paidPool) return state;

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paidPool,
      },
    },
    log: [
      ...state.log,
      `🎓 ${seat.name} ativou o Nível ${nextDef.level} de ${card.name} (${nextDef.manaCost}).`,
    ],
  };
  return pushAbility(
    next,
    { controller: seatId, card, label: `Nível ${nextDef.level}` },
    { type: 'CLASS_LEVEL', sourcePermId: classPermId, amount: nextDef.level }
  );
}

function resolveClassLevel(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seatId = item.controller;
  const card = CARDS_BY_ID.get(item.cardId);
  const classPermId = item.ability?.sourcePermId ?? '';
  const nextDef = card && parseClassLevels(card).find((l) => l.level === item.ability?.amount);
  if (
    !card ||
    !nextDef ||
    !state.seats[seatId].battlefield.some((p) => p.instanceId === classPermId)
  ) {
    return state;
  }
  let next = setPermanent(state, seatId, classPermId, (p) => ({
    ...p,
    counters: normalizeCounters({ ...p.counters, charge: nextDef.level }),
  }));
  next = {
    ...next,
    log: [
      ...next.log,
      `🎓 ${state.seats[seatId].name} evoluiu ${card.name} para Nível ${nextDef.level} (${nextDef.manaCost})!`,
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

export function applyEquipmentGrant(
  perm: ArenaPermanent,
  grant: EquipmentGrant,
  sourcePermId: string
): ArenaPermanent {
  return { ...perm, attachedGrants: { ...perm.attachedGrants, [sourcePermId]: grant } };
}

function revertEquipmentGrant(perm: ArenaPermanent, sourcePermId: string): ArenaPermanent {
  if (!perm.attachedGrants?.[sourcePermId]) return perm;
  const { [sourcePermId]: _removed, ...rest } = perm.attachedGrants;
  return { ...perm, attachedGrants: Object.keys(rest).length > 0 ? rest : undefined };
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
  if (freeAttach) return attachEquipment(working, seatId, equip, target, '');
  // Equip is activated only as a sorcery (702.6a).
  if (state.stack.length > 0 && !equipsAnytime(state, seatId)) return state;
  const paid = payEquip(state, seatId, equip, equipCard, target);
  if (!paid) {
    const least = equipOffers(state, seatId, equipCard, equip, target)[0];
    return { ...state, log: [...state.log, `⚠️ ${seat.name} não consegue pagar Equipar${least ? ` (${describeEquip(least)})` : ''} de ${equipCard.name}.`] };
  }
  const { offer } = paid;
  working = paid.state;
  const word = offer.reconfigure ? 'Reconfigurar' : 'Equipar';
  return pushAbility(
    { ...working, log: [...working.log, `⚔️ ${seat.name} ativou ${word} (${describeEquip(offer)}) de ${equipCard.name}.`] },
    { controller: seatId, card: equipCard, target: { seatId, permanentId: targetCreaturePermId }, label: `${word} ${describeEquip(offer)}` },
    { type: 'EQUIP', sourcePermId: equipmentPermId, amount: manaValueOf(offer.mana) }
  );
}

/** Pays the easiest of the prices for this creature, tapping what it takes; null when none can be paid. */
function payEquip(state: ArenaDuelState, seatId: SeatId, equip: ArenaPermanent, card: CardDef, target: ArenaPermanent): { state: ArenaDuelState; offer: EquipPrice } | null {
  const { isHuman } = state.seats[seatId];
  for (const offer of equipOffers(state, seatId, card, equip, target)) {
    // By itself a rival never gives up a card, or most of its life, for this.
    if (!isHuman && offer.cost && (offer.cost.sacrifice || offer.cost.discard > 0 || offer.cost.discardHand || offer.cost.life * 4 > state.seats[seatId].life)) continue;
    if (offer.cost && costBlock(state, seatId, equip.instanceId, offer.cost)) continue;
    let next = state;
    if (offer.mana) {
      // Equip is an activated ability, not a spell: no spell tax counts.
      const stub: CardDef = { ...makeCostStub('equip_cost', offer.mana), type: 'CREATURE' };
      // Lands first; what only pays for some things, or is gone once used (Lotus Petal), comes last.
      const late = (p: ArenaPermanent) => {
        const def = getArenaPermanentCardDef(p);
        return (p.isToken || (def && givesItself(def)) ? 4 : 0) + (def && /spend this mana only/i.test(getCardRulesText(def)) ? 2 : 0) + (isPermanentCurrentlyCreature(state, p) ? 1 : 0);
      };
      for (const source of [...state.seats[seatId].battlefield].sort((a, b) => late(a) - late(b))) {
        if (arenaCanPayMana(next.seats[seatId].manaPool, stub, next) !== null) break;
        if (source.instanceId !== equip.instanceId && source.instanceId !== target.instanceId && arenaCanTapMana(next, source)) next = arenaTapMana(next, seatId, source.instanceId);
      }
      const pool = arenaCanPayMana(next.seats[seatId].manaPool, stub, next);
      if (!pool) continue;
      next = { ...next, seats: { ...next.seats, [seatId]: { ...next.seats[seatId], manaPool: pool } } };
    }
    if (offer.cost) {
      // Whoever is going to wear it isn't what gets sacrificed for it.
      const gone = offer.cost.sacrifice ? costPicks(next, seatId, equip.instanceId, offer.cost.sacrifice, target.instanceId) : [];
      const paid = gone && !gone.some((p) => p.instanceId === target.instanceId) ? payAbilityCost(next, seatId, equip.instanceId, card, { ...offer.cost, sacrifice: undefined }) : null;
      if (!paid) continue;
      next = gone!.reduce((s, p) => killArenaCreature(s, seatId, p.instanceId, 'sacrifício', false, true, true), paid);
    }
    if (offer.once) next = setPermanent(next, seatId, equip.instanceId, (p) => ({ ...p, usedAbilities: { ...p.usedAbilities, [offer.key]: abilityTurnKey(state) } }));
    const done = next.turnFlags.equipsBySeat?.[seatId] ?? 0;
    return { state: { ...next, turnFlags: { ...next.turnFlags, equipsBySeat: { ...next.turnFlags.equipsBySeat, [seatId]: done + 1 } } }, offer };
  }
  return null;
}

function resolveEquip(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seatId = item.controller;
  const board = state.seats[seatId].battlefield;
  const equip = board.find((p) => p.instanceId === item.ability?.sourcePermId);
  const target = board.find((p) => p.instanceId === item.target?.permanentId);
  if (
    !target ||
    !isPermanentCurrentlyCreature(state, target) ||
    arenaHasKeyword(target, 'shroud')
  ) {
    return fizzleAbility(state, item);
  }
  if (!equip) return state;
  return attachEquipment(state, seatId, equip, target, ` [Equipar {${item.ability?.amount ?? 0}}]`);
}

function attachEquipment(
  working: ArenaDuelState,
  seatId: SeatId,
  equip: ArenaPermanent,
  target: ArenaPermanent,
  note: string
): ArenaDuelState {
  const seat = working.seats[seatId];
  const equipCard = CARDS_BY_ID.get(extractCardId(equip.cardId));
  if (!equipCard) return working;
  const equipmentPermId = equip.instanceId;
  const targetCreaturePermId = target.instanceId;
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
      if (p.attachedGearId === 'cranial-plating' && p.instanceId === prevTargetId) {
        return { ...p, attachedGearId: undefined };
      }
      return p;
    }
    let updated = p;
    if (prevTargetId && prevTargetId !== targetCreaturePermId && updated.instanceId === prevTargetId) {
      updated = revertEquipmentGrant(updated, equipmentPermId);
    }
    if (updated.instanceId === targetCreaturePermId && prevTargetId !== targetCreaturePermId) {
      updated = applyEquipmentGrant(updated, grant, equipmentPermId);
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
  const prevHost = prevTargetId && prevTargetId !== targetCreaturePermId ? seat.battlefield.find((p) => p.instanceId === prevTargetId) : undefined;
  let result: ArenaDuelState = {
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
      `⚔️ ${seat.name} equipou ${equipCard.name} em ${targetName} (${bonusLabel})${note}.`,
    ],
  };
  if (prevHost) {
    result = noteEvent(result, {
      on: 'UNATTACHED',
      seatId,
      perm: lastKnown(working, seatId, equip),
      other: lastKnown(working, seatId, prevHost),
    });
  }
  return result;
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
  if (next.stack.length > 0) return next;
  const alreadyEquipped = new Set(
    seat.battlefield.map((p) => p.equippedToPermId).filter((id): id is string => Boolean(id))
  );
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
    // A creature that can fight is worth more on its own feet than on another's back.
    const gear = getArenaPermanentCardDef(eqNow);
    if (gear && hasReconfigure(gear) && (arenaCanAttack(eqNow, next) || !candidates.some((p) => arenaCanAttack(p, next)))) continue;
    const [first, ...others] = [...candidates].sort((a, b) => {
      const sa = arenaGetEffectiveStats(next, a);
      const sb = arenaGetEffectiveStats(next, b);
      const ta = alreadyEquipped.has(a.instanceId) ? 1 : 0;
      const tb = alreadyEquipped.has(b.instanceId) ? 1 : 0;
      return ta - tb || sb.power - sa.power || sb.toughness - sa.toughness;
    });
    // The price may only be for some of them ("Equip Wizard {1}").
    for (const best of [first, ...others]) {
      const after = arenaEquipArtifact(next, seatId, eq.instanceId, best.instanceId);
      // The next Equipment waits for this activation to resolve (sorcery timing).
      if (after.stack.length > next.stack.length) return after;
    }
  }
  return next;
}

/** Best creature of `seatId` by power (untapped first), used when the caller gave no target. */
function strongestCreature(
  state: ArenaDuelState,
  seatId: SeatId,
  filter: (p: ArenaPermanent) => boolean = () => true
): ArenaPermanent | undefined {
  return state.seats[seatId].battlefield
    .filter((p) => isPermanentCurrentlyCreature(state, p) && filter(p))
    .sort((a, b) => arenaGetEffectiveStats(state, b).power - arenaGetEffectiveStats(state, a).power)[0];
}

export function permanentValue(state: ArenaDuelState, p: ArenaPermanent): number {
  const def = getArenaPermanentCardDef(p);
  return (p.isToken ? 0 : 2) + (def?.cmc ?? 0) * 2 + arenaGetEffectiveStats(state, p).power;
}

/** Each creature deals damage equal to its power to the other (701.12), simultaneously. */
export function fightCreatures(
  state: ArenaDuelState,
  aSeat: SeatId,
  a: ArenaPermanent,
  bSeat: SeatId,
  b: ArenaPermanent,
  reason: string,
  oneSided = false
): ArenaDuelState {
  const one = incoming(state, { seatId: aSeat, cardId: a.cardId, perm: a }, { seatId: bSeat, perm: b }, arenaGetEffectiveStats(state, a).power);
  const two = oneSided ? one : incoming(one.state, { seatId: bSeat, cardId: b.cardId, perm: b }, { seatId: aSeat, perm: a }, arenaGetEffectiveStats(state, b).power);
  const [aPower, bPower] = [one.amount, two.amount];
  let next = dealDamageToPermanent(two.state, bSeat, b.instanceId, aPower, reason, {
    deathtouch: arenaHasKeyword(a, 'deathtouch'),
    sure: one.sure,
    defer: true,
  });
  if (!oneSided) {
    next = dealDamageToPermanent(next, aSeat, a.instanceId, bPower, reason, {
      deathtouch: arenaHasKeyword(b, 'deathtouch'),
      sure: two.sure,
      defer: true,
    });
  }
  if (arenaHasKeyword(a, 'lifelink') && aPower > 0) next = applyHpDelta(next, aSeat, aPower, reason);
  if (!oneSided && arenaHasKeyword(b, 'lifelink') && bPower > 0) {
    next = applyHpDelta(next, bSeat, bPower, reason);
  }
  return checkArenaWinner(next);
}

/** Loyalty abilities the generic action parser cannot express. Null = not one of them. */
function applyPrintedLoyaltyScript(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  pwName: string,
  text: string,
  target?: ArenaTarget
): ArenaDuelState | null {
  let next = state;
  const low = text.toLowerCase();
  const enemies = getEnemySeatIds(next, seatId);
  const seat = next.seats[seatId];
  const note = (s: ArenaDuelState, msg: string): ArenaDuelState => ({
    ...s,
    log: [...s.log, `🌟 ${pwName}: ${msg}`],
  });
  const targeted =
    target?.permanentId && next.seats[target.seatId]
      ? next.seats[target.seatId].battlefield.find((p) => p.instanceId === target.permanentId)
      : undefined;

  if (parseRevealUntil(text)) return revealScript(next, seatId, text, pwName, target);
  const looked = drawThenPutBack(next, seatId, text, pwName);
  if (looked) return looked;

  const sacrificeEach = low.match(/each player sacrifices (a|one|two|three) creatures?/);
  if (sacrificeEach) {
    const qty = { a: 1, one: 1, two: 2, three: 3 }[sacrificeEach[1]] ?? 2;
    const victims = next.seatOrder.flatMap((sid) =>
      next.seats[sid].eliminated
        ? []
        : next.seats[sid].battlefield
            .filter((p) => isPermanentCurrentlyCreature(next, p))
            .sort((a, b) => permanentValue(next, a) - permanentValue(next, b))
            .slice(0, qty)
            .map((p) => ({ sid, id: p.instanceId }))
    );
    for (const v of victims) {
      next = killArenaCreature(next, v.sid, v.id, `sacrifício (${pwName})`, false, true, true);
    }
    return checkArenaWinner(next);
  }

  if (/each opponent chooses a permanent they control of each permanent type/.test(low)) {
    for (const eid of enemies) {
      const keep = new Set<string>();
      const bf = next.seats[eid].battlefield;
      for (const type of ['LAND', 'CREATURE', 'ARTIFACT', 'ENCHANTMENT', 'PLANESWALKER']) {
        const best = bf
          .filter((p) => {
            const d = getArenaPermanentCardDef(p);
            const kind = d && isPlaneswalkerCard(d) ? 'PLANESWALKER' : d?.type;
            return kind === type;
          })
          .sort((a, b) => permanentValue(next, b) - permanentValue(next, a))[0];
        if (best) keep.add(best.instanceId);
      }
      for (const p of bf) {
        if (keep.has(p.instanceId)) continue;
        next = killArenaCreature(next, eid, p.instanceId, `sacrifício (${pwName})`, false, true, true);
      }
    }
    return checkArenaWinner(next);
  }

  const impulse = low.match(/exile the top (?:(\w+) )?cards? of your library\. you may play/);
  if (impulse) {
    const qty = impulse[1] === 'seven' ? 7 : impulse[1] === 'two' ? 2 : impulse[1] === 'three' ? 3 : 1;
    return impulseExile(next, seatId, seatId, qty, pwName);
  }

  if (/deals x damage to each opponent, where x is the number of artifacts you control/.test(low)) {
    const x = arenaCountArtifacts(next, seatId);
    if (x === 0) return note(next, 'nenhum artefato em campo (X = 0).');
    for (const eid of enemies) next = applyHpDelta(next, eid, -x, pwName);
    next = applyHpDelta(next, seatId, x, pwName);
    return checkArenaWinner(note(next, `${x} de dano em cada oponente e +${x} de vida.`));
  }

  if (/return target artifact card from your graveyard to your hand/.test(low)) {
    const idx = seat.graveyard
      .map((id, i) => ({ i, d: CARDS_BY_ID.get(extractCardId(id)) }))
      .filter(({ d }) => d && (d.type === 'ARTIFACT' || d.keywords.some((k) => k.toLowerCase() === 'artifact')))
      .sort((a, b) => (b.d?.cmc ?? 0) - (a.d?.cmc ?? 0))[0]?.i;
    if (idx === undefined) return note(next, 'nenhum artefato no cemitério.');
    const id = extractCardId(seat.graveyard[idx]);
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...seat,
          graveyard: seat.graveyard.filter((_, i) => i !== idx),
          hand: [...seat.hand, id],
        },
      },
    };
    return note(next, `devolveu ${CARDS_BY_ID.get(id)?.name ?? id} para a mão.`);
  }

  if (/exile the top ten cards of your library\. put all artifact cards/.test(low)) {
    const top = seat.deck.slice(0, 10).map((id) => extractCardId(id));
    const isArtifact = (id: string) => {
      const d = CARDS_BY_ID.get(id);
      return Boolean(d && (d.type === 'ARTIFACT' || d.keywords.some((k) => k.toLowerCase() === 'artifact')));
    };
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: {
          ...seat,
          deck: seat.deck.slice(10),
          exile: [...seat.exile, ...top.filter((id) => !isArtifact(id))],
        },
      },
    };
    const found = top.filter(isArtifact);
    for (const id of found) next = putCardOntoBattlefield(next, seatId, id);
    return note(next, `colocou ${found.length} artefato(s) no campo de batalha.`);
  }

  if (/^add \{r\} or \{g\}\. creature spells you cast this turn can't be countered/.test(low)) {
    const wants = (c: ManaColor) =>
      seat.hand.reduce(
        (n, h) => n + (CARDS_BY_ID.get(extractCardId(h))?.manaCost.split(`{${c}}`).length ?? 1) - 1,
        0
      );
    const color: ManaColor = wants('G') > wants('R') ? 'G' : 'R';
    next = {
      ...next,
      seats: {
        ...next.seats,
        [seatId]: { ...seat, manaPool: { ...seat.manaPool, [color]: seat.manaPool[color] + 1 } },
      },
      turnFlags: {
        ...next.turnFlags,
        uncounterableCreaturesBySeat: {
          ...next.turnFlags.uncounterableCreaturesBySeat,
          [seatId]: true,
        },
      },
    };
    return note(next, `gerou {${color}}; suas criaturas não podem ser anuladas neste turno.`);
  }

  if (/target creature you control fights target creature you don't control/.test(low)) {
    const mine = strongestCreature(next, seatId, (p) => p.instanceId !== pwPermId);
    const foe =
      targeted && target?.seatId !== seatId && isPermanentCurrentlyCreature(next, targeted)
        ? { eid: target!.seatId, perm: targeted }
        : pickFightTarget(next, seatId, mine);
    if (!mine || !foe) return note(next, 'faltam criaturas para lutar.');
    const names = [mine, foe.perm].map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name);
    return fightCreatures(
      note(next, `${names[0]} luta contra ${names[1]}!`),
      seatId,
      mine,
      foe.eid,
      foe.perm,
      `luta (${pwName})`
    );
  }

  if (/each opponent exiles a card from their hand or a permanent they control/.test(low)) {
    next = drawCards(next, seatId, 1);
    for (const eid of enemies) {
      const opp = next.seats[eid];
      if (opp.eliminated) continue;
      if (opp.hand.length > 0) {
        const pick = [...opp.hand].sort(
          (a, b) =>
            (CARDS_BY_ID.get(extractCardId(a))?.cmc ?? 0) - (CARDS_BY_ID.get(extractCardId(b))?.cmc ?? 0)
        )[0];
        const at = opp.hand.indexOf(pick);
        next = {
          ...next,
          seats: {
            ...next.seats,
            [eid]: {
              ...opp,
              hand: opp.hand.filter((_, i) => i !== at),
              exile: [...opp.exile, extractCardId(pick)],
            },
          },
        };
      } else {
        const worst = [...opp.battlefield].sort((a, b) => permanentValue(next, a) - permanentValue(next, b))[0];
        if (worst) next = killArenaCreature(next, eid, worst.instanceId, pwName, true, true);
      }
    }
    return checkArenaWinner(note(next, 'comprou 1 carta e cada oponente exilou uma carta ou permanente.'));
  }

  if (/^destroy target creature or planeswalker/.test(low)) {
    const src = CARDS_BY_ID.get('nicol-bolas-dragon-god') ?? EMPTY_CARD;
    const legal = (p: ArenaPermanent) =>
      isPermanentCurrentlyCreature(next, p) || isPlaneswalkerCard(getArenaPermanentCardDef(p));
    const pick =
      targeted && target?.seatId !== seatId && legal(targeted) && isTargetableByEnemy(targeted, src)
        ? { eid: target!.seatId, perm: targeted }
        : pickEnemyPermanent(next, seatId, src, legal);
    return pick
      ? destroyPermanent(next, pick.eid, pick.perm.instanceId, pwName)
      : note(next, 'sem alvo legal.');
  }

  if (/each opponent who doesn't control a legendary creature or planeswalker loses the game/.test(low)) {
    const losses: Partial<Record<SeatId, string>> = {};
    for (const eid of enemies) {
      const safe = next.seats[eid].battlefield.some((p) => {
        const d = getArenaPermanentCardDef(p);
        return (
          d &&
          (isPlaneswalkerCard(d) ||
            (isPermanentCurrentlyCreature(next, p) && !p.isToken && isLegendaryCardId(d.id)))
        );
      });
      if (!safe) losses[eid] = `${pwName} (−8)`;
    }
    return checkArenaWinner(next, losses);
  }

  if (/^target player mills two cards\. draw a card/.test(low)) {
    // Mills the controller by default (fuels the empty-library win) unless a player was chosen.
    const victim = target?.seatId && !target.permanentId ? target.seatId : seatId;
    const v = next.seats[victim];
    next = {
      ...next,
      seats: {
        ...next.seats,
        [victim]: {
          ...v,
          deck: v.deck.slice(2),
          graveyard: [...v.graveyard, ...v.deck.slice(0, 2).map((id) => extractCardId(id))],
        },
      },
    };
    return drawCards(note(next, `${v.name} triturou ${Math.min(2, v.deck.length)} carta(s).`), seatId, 1);
  }

  if (/gains your choice of vigilance, lifelink, or indestructible/.test(low)) {
    const host =
      targeted && target?.seatId === seatId && targeted.instanceId !== pwPermId
        ? targeted
        : strongestCreature(next, seatId, (p) => p.instanceId !== pwPermId && !p.tapped);
    if (!host) return note(next, 'sem outra criatura para receber o bônus.');
    const kw = arenaHasKeyword(host, 'lifelink') ? 'Indestructible' : 'Lifelink';
    next = setPermanent(next, seatId, host.instanceId, (p) => ({
      ...p,
      tempKeywords: [...(p.tempKeywords ?? []), kw],
    }));
    return note(next, `${host.tokenName ?? getArenaPermanentCardDef(host)?.name} ganhou ${kw} até o fim do turno.`);
  }

  return null;
}

/** Enemy creature your fighter beats most profitably (kills it, preferably surviving). */
function pickFightTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  mine: ArenaPermanent | undefined
): { eid: SeatId; perm: ArenaPermanent } | null {
  if (!mine) return null;
  const card = getArenaPermanentCardDef(mine) ?? EMPTY_CARD;
  const my = arenaGetEffectiveStats(state, mine);
  const score = (p: ArenaPermanent) => {
    const s = arenaGetEffectiveStats(state, p);
    return (my.power >= s.toughness ? 100 : 0) + (s.power < my.toughness ? 50 : 0) + s.power;
  };
  return (
    getEnemySeatIds(state, seatId)
      .flatMap((eid) => state.seats[eid].battlefield.map((perm) => ({ eid, perm })))
      .filter(({ perm }) => isPermanentCurrentlyCreature(state, perm) && isTargetableByEnemy(perm, card))
      .sort((a, b) => score(b.perm) - score(a.perm))[0] ?? null
  );
}

/** Puts a card directly onto the battlefield (no casting), with its enter triggers. */
export function putCardOntoBattlefield(
  state: ArenaDuelState,
  seatId: SeatId,
  cardId: string,
  extra: Partial<ArenaPermanent> = {}
): ArenaDuelState {
  let card = CARDS_BY_ID.get(extractCardId(cardId));
  if (!card) return state;
  // Put there without being cast, a Room has both doors locked.
  if (isRoomCard(card) && openDoors(card.id) === undefined) card = CARDS_BY_ID.get(roomId(card.id, 0)) ?? card;
  const haste = getPrintedKeywords(card).some((k) => k.toLowerCase() === 'haste');
  const perm: ArenaPermanent = {
    instanceId: `ap_put_${seatId.toLowerCase()}_${state.nextInstanceSeq}`,
    cardId: card.id,
    controller: seatId,
    tapped: false,
    summoningSickness: card.type === 'CREATURE' && !haste,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: { ...emptyCounters(), loyalty: (isPlaneswalkerCard(card) && getDynamicCardRecord(card.id)?.startingLoyalty) || 0 },
    ...extra,
  };
  const seat = state.seats[seatId];
  const next: ArenaDuelState = {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    seats: { ...state.seats, [seatId]: { ...seat, battlefield: [...seat.battlefield, perm] } },
    log: [...state.log, `✨ ${card.name} entrou em campo sob controle de ${seat.name}.`],
  };
  return enforceLegendRuleSba(applyEtbTriggers(next, seatId, perm, card), seatId);
}

/**
 * Legal choices for a loyalty ability's target (empty when it has no target to choose).
 * The board offers exactly these; without a choice the effect picks the best one itself.
 */
export function getLoyaltyAbilityTargets(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  abilityText: string
): ArenaTarget[] {
  return loyaltyTargetOptions(state, seatId, pwPermId, abilityText) ?? [];
}

/** CR 602.2b: an ability that needs a target can't be activated without a legal one. */
export function loyaltyAbilityHasTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  abilityText: string
): boolean {
  const read = loyaltyScript(state, seatId, pwPermId, abilityText);
  if (read) return hasLegalTargets(state, { seatId, card: read.card, permId: pwPermId, x: ANY_X }, read.script);
  const options = loyaltyTargetOptions(state, seatId, pwPermId, abilityText);
  return !options || options.length > 0 || /up to (?:one|two|three) target/i.test(abilityText);
}

/** Target announced with the ability: the given one when legal, otherwise the best legal choice. */
function chooseLoyaltyTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  abilityText: string | undefined,
  requested?: ArenaTarget
): ArenaTarget | undefined | 'NONE_LEGAL' {
  if (abilityText === undefined) return requested;
  const read = loyaltyScript(state, seatId, pwPermId, abilityText);
  if (read) {
    const from = { seatId, card: read.card, permId: pwPermId, x: ANY_X };
    if (!hasLegalTargets(state, from, read.script)) return 'NONE_LEGAL';
    const [wanted] = read.script.targets;
    if (!wanted) return undefined;
    if (requested && isLegalPick(state, from, wanted, requested)) return requested;
    // An optional one is asked about, or settled, on the stack.
    return wanted.optional ? undefined : (bestPick(state, from, wanted, 0, read.script.ops) ?? undefined);
  }
  const options = loyaltyTargetOptions(state, seatId, pwPermId, abilityText);
  if (!options) return requested;
  if (!loyaltyAbilityHasTarget(state, seatId, pwPermId, abilityText)) return 'NONE_LEGAL';
  const given = requested && options.find(
    (t) => t.seatId === requested.seatId && t.permanentId === requested.permanentId
  );
  if (given) return given;
  if (/fights target creature you don't control/i.test(abilityText)) {
    const foe = pickFightTarget(
      state,
      seatId,
      strongestCreature(state, seatId, (p) => p.instanceId !== pwPermId)
    );
    if (foe) return { seatId: foe.eid, permanentId: foe.perm.instanceId };
  }
  const score = (t: ArenaTarget) => {
    const perm = state.seats[t.seatId].battlefield.find((p) => p.instanceId === t.permanentId);
    if (!perm) return -1;
    if (t.seatId === seatId && /^exile another target/i.test(abilityText)) return -permanentValue(state, perm);
    if (t.seatId === seatId) {
      return arenaGetEffectiveStats(state, perm).power - (perm.tapped ? 100 : 0) + 100;
    }
    return permanentValue(state, perm);
  };
  return [...options].sort((x, y) => score(y) - score(x))[0];
}

/** The loyalty ability with this text, when the strict reader understood it. */
function loyaltyScript(state: ArenaDuelState, seatId: SeatId, pwPermId: string, abilityText: string) {
  const pw = state.seats[seatId]?.battlefield.find((p) => p.instanceId === pwPermId);
  const card = pw && getArenaPermanentCardDef(pw);
  if (!card) return null;
  const at = parsePlaneswalkerLoyaltyAbilities(card).findIndex((a) => a.text === abilityText);
  const script = getCardScripts(card).loyalty[at];
  return script ? { card, script, at } : null;
}

/** null = the ability has no target at all; [] = it needs one and none is legal. */
function loyaltyTargetOptions(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  abilityText: string,
  sourceCard?: CardDef
): ArenaTarget[] | null {
  const pw = state.seats[seatId]?.battlefield.find((p) => p.instanceId === pwPermId);
  const source = (pw && getArenaPermanentCardDef(pw)) ?? sourceCard;
  if (!source) return null;
  const read = loyaltyScript(state, seatId, pwPermId, abilityText);
  if (read) {
    const [wanted] = read.script.targets;
    return wanted && !wanted.optional ? legalPicks(state, { seatId, card: source, permId: pwPermId, x: ANY_X }, wanted) : null;
  }
  const low = abilityText.toLowerCase();
  const enemySeats = getEnemySeatIds(state, seatId).filter((eid) => !state.seats[eid].eliminated);
  const enemyPermanents = (accepts: (p: ArenaPermanent, def: CardDef) => boolean): ArenaTarget[] =>
    enemySeats.flatMap((eid) =>
      state.seats[eid].battlefield
        .filter((p) => {
          const def = getArenaPermanentCardDef(p);
          return Boolean(def && isTargetableByEnemy(p, source) && accepts(p, def));
        })
        .map((p) => ({ seatId: eid, permanentId: p.instanceId }))
    );
  const ownCreatures = (): ArenaTarget[] =>
    state.seats[seatId].battlefield
      .filter((p) => p.instanceId !== pwPermId && isPermanentCurrentlyCreature(state, p))
      .map((p) => ({ seatId, permanentId: p.instanceId }));
  const enemyFaces = (): ArenaTarget[] => enemySeats.map((eid) => ({ seatId: eid, face: true }));

  if (/fights target creature you don't control/.test(low)) {
    return ownCreatures().length > 0
      ? enemyPermanents((p) => isPermanentCurrentlyCreature(state, p))
      : [];
  }
  if (/^destroy target creature or planeswalker/.test(low)) {
    return enemyPermanents((p, def) => isPermanentCurrentlyCreature(state, p) || isPlaneswalkerCard(def));
  }
  if (/exile another target (?:planeswalker or creature|creature or planeswalker) you control/.test(low)) {
    return state.seats[seatId].battlefield
      .filter((p) => p.instanceId !== pwPermId && (isPermanentCurrentlyCreature(state, p) || isPlaneswalkerCard(getArenaPermanentCardDef(p))))
      .map((p) => ({ seatId, permanentId: p.instanceId }));
  }
  if (/dealt by target permanent/.test(low)) return enemyPermanents(() => true);
  if (/gains your choice of vigilance/.test(low)) return ownCreatures();
  if (/^target player mills/.test(low)) return [{ seatId, face: true }, ...enemyFaces()];
  if (/from target player'?s library/.test(low)) return enemyFaces();

  const kind = oracleActionTargetKind(parseOracleActionsFromText(abilityText));
  if (!/\btarget\b/.test(low) || kind === 'NONE') return null;
  if (kind === 'FRIENDLY_CREATURE') return ownCreatures();
  if (kind === 'ENEMY_PLAYER') return enemyFaces();
  const permanents = enemyPermanents((p, def) => {
    if (kind === 'ENEMY_PERMANENT') return true;
    if (kind === 'ENEMY_NONLAND_PERMANENT') return def.type !== 'LAND';
    if (kind === 'ENEMY_ARTIFACT') return def.type === 'ARTIFACT';
    if (kind === 'ENEMY_ENCHANTMENT') return def.type === 'ENCHANTMENT';
    return (
      isPermanentCurrentlyCreature(state, p) ||
      (kind === 'ENEMY_CREATURE_OR_ARTIFACT' && def.type === 'ARTIFACT') ||
      (isPlaneswalkerCard(def) && /any target|planeswalker/.test(low))
    );
  });
  return kind === 'ENEMY_CREATURE_OR_FACE' ? [...permanents, ...enemyFaces()] : permanents;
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
    log: [...state.log, `🌌 ${pwName} (${label}): ${getLoyaltyTextPt(pwCard, oracleAbilityText)}`],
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

  const printed = applyPrintedLoyaltyScript(next, seatId, pwPermId, pwName, oracleAbilityText, target);
  if (printed) return printed;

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
        next = destroyPermanent(next, sid, v.instanceId, `${pwName} (${label})`);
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
export const arenaActivateLoyalty = (
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  mode: string,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState =>
  settleTower(state, withAbilityTax(state, seatId, pwPermId, (s) => activateLoyalty(s, seatId, pwPermId, mode, target, xValue)));

function activateLoyalty(
  state: ArenaDuelState,
  seatId: SeatId,
  pwPermId: string,
  mode: string,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  if (state.stack.length > 0) return state;

  const pw = seat.battlefield.find((p) => p.instanceId === pwPermId);
  if (!pw || !canUseLoyaltyNow(state, pw)) return state;
  if (getDynamicCardRecord(extractCardId(pw.cardId)) && !isPlaneswalkerCard(getArenaPermanentCardDef(pw))) return state;
  const secondUse = pw.loyaltyActivatedTurn === state.turn ? { loyaltySecondTurn: state.turn } : {};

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
    let x: number | undefined;
    if (mode.startsWith('ABILITY:') && parsedLoyalty.length > 0) {
      const idx = Number.parseInt(mode.slice('ABILITY:'.length), 10);
      const ab = parsedLoyalty[idx];
      if (!ab) return state;
      delta = ab.delta;
      label = ab.costLabel;
      oracleAbilityText = ab.text;
      if (ab.x) {
        const hit = target?.permanentId ? state.seats[target.seatId].battlefield.find((p) => p.instanceId === target.permanentId) : undefined;
        const enough = hit && /damage/i.test(ab.text) && isPermanentCurrentlyCreature(state, hit) ? arenaGetEffectiveStats(state, hit).toughness : curLoyalty;
        x = Math.max(0, Math.min(curLoyalty, xValue ?? enough));
        delta = ab.costLabel.startsWith('-') ? -x : x;
        label = ab.costLabel.replace('X', String(x));
      }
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
    if (mode === 'MINUS_2' && delta > 0 && parsedLoyalty.length === 0) return state;
    const picked = chooseLoyaltyTarget(state, seatId, pwPermId, oracleAbilityText, target);
    if (picked === 'NONE_LEGAL') return state;
    const chosenTarget = picked;
    const nextLoyalty = curLoyalty + delta;

    const updatedBoard =
      nextLoyalty <= 0
        ? seat.battlefield.filter((p) => p.instanceId !== pwPermId)
        : seat.battlefield.map((p) =>
            p.instanceId === pwPermId
              ? {
                  ...p,
                  loyaltyActivatedTurn: state.turn,
                  ...secondUse,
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

    if (delta < 0) next = applyLoyaltyRemovedTriggers(next, seatId, pw, -delta);

  next = pushAbility(
    next,
    { controller: seatId, card: pwCard ?? EMPTY_CARD, target: chosenTarget, label: label, x },
    {
      type: 'LOYALTY',
      sourcePermId: pwPermId,
      loyalty: { mode, delta, label: label, text: oracleAbilityText, official: true },
      scriptIndex: oracleAbilityText === undefined ? undefined : loyaltyScript(state, seatId, pwPermId, oracleAbilityText)?.at,
      source: lastKnown(state, seatId, pw),
    }
  );
    next = emitEvent(next, {
      type: 'ABILITY_ACTIVATED',
      seatId,
      sourcePermId: pwPermId,
      targetSeatId: chosenTarget?.seatId,
      targetPermId: chosenTarget?.permanentId,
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
  const picked = chooseLoyaltyTarget(state, seatId, pwPermId, casualText, target);
  if (picked === 'NONE_LEGAL') return state;
  const chosenTarget = picked;
  const nextLoyalty = curLoyalty + delta;

  const updatedBoard =
    nextLoyalty <= 0
      ? seat.battlefield.filter((p) => p.instanceId !== pwPermId)
      : seat.battlefield.map((p) =>
          p.instanceId === pwPermId
            ? {
                ...p,
                loyaltyActivatedTurn: state.turn,
                  ...secondUse,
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

  next = pushAbility(
    next,
    { controller: seatId, card: pwCard ?? EMPTY_CARD, target: chosenTarget, label: casualLabel },
    {
      type: 'LOYALTY',
      sourcePermId: pwPermId,
      loyalty: { mode, delta, label: casualLabel, text: casualText, official: false },
    }
  );
  return next;
}

/** Loyalty effect at resolution; the cost was paid on activation. */
function resolveLoyaltyAbility(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seatId = item.controller;
  const pwPermId = item.ability?.sourcePermId ?? '';
  const loyalty = item.ability?.loyalty;
  const pwCard = CARDS_BY_ID.get(item.cardId);
  if (!loyalty || !pwCard) return state;
  const target = item.target;
  const { mode, delta, label } = loyalty;
  const cid = pwCard.id;
  const pwName = pwCard.name;
  if (loyalty.text !== undefined && target?.permanentId) {
    const options = loyaltyTargetOptions(state, seatId, pwPermId, loyalty.text, pwCard);
    if (options && !options.some((t) => t.permanentId === target.permanentId)) {
      return fizzleAbility(state, item);
    }
  }
  let next = state;
  const enemies = getEnemySeatIds(next, seatId);
  const enemyId = enemies[0];

  if (loyalty.official) {
    const oracleAbilityText = loyalty.text;
    const lowPwName = pwName.toLowerCase();
    const isLiliana =
      cid === 'liliana-dreadhorde-general' ||
      pwCard.rulesId === 'WOTS_LILIANA_DREADHORDE' ||
      lowPwName.includes('liliana, dreadhorde') ||
      lowPwName.includes('liliana, general da horda');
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
    return next;
  }

  const casualText = loyalty.text;
  const casualLabel = label;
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
  state: ArenaDuelState,
  /** Casts a card from the hand paying with just the sources it needs. */
  castSmart: (state: ArenaDuelState, seatId: SeatId, handId: string) => ArenaDuelState
): ArenaDuelState {
  if (state.winnerTeam || state.stack.length === 0) return state;
  const top = state.stack[state.stack.length - 1];
  const topCard = CARDS_BY_ID.get(top.cardId);
  if (top.kind === 'ABILITY' || !topCard || isPureCounterspell(topCard)) return state;
  if (topCard.cmc < 2 && topCard.type !== 'INSTANT') return state;

  for (const sid of state.seatOrder) {
    if (sid === top.controller) continue;
    const seat = state.seats[sid];
    if (!seat || seat.isHuman || seat.eliminated) continue;
    if (seat.teamId === state.seats[top.controller]?.teamId) continue;

    const counterHandId = seat.hand.find((hid) => {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      if (!c || !isPureCounterspell(c)) return false;
      const counter = getSpellScript(c)?.ops.find((o) => o.op === 'COUNTER_SPELL');
      const found = counter ? findCounterable(state, sid, counter.filter, false) : findCounterTarget(state, sid, c);
      return found?.id === top.id && isStackItemCounterable(state, top);
    });
    if (!counterHandId) continue;

    const answered = castSmart(state, sid, counterHandId);
    if (answered.stack.length > state.stack.length) return answered;
  }

  return state;
}

/**
 * Helper to create a minimal cost-only CardDef for paying arbitrary mana cost strings.
 */
export function makeCostStub(id: string, manaCost: string): CardDef {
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
export const arenaActivateToken = settled(activateToken);

function activateToken(
  state: ArenaDuelState,
  seatId: SeatId,
  tokenPermId: string
): ArenaDuelState {
  if (state.winnerTeam) return state;
  let seat = state.seats[seatId];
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

  const makesMana = spec.activationEffect === 'ADD_ANY_COLOR' || spec.activationEffect === 'ADD_COLORLESS_ARTIFACT';
  if (spec.manaCost || (!makesMana && arenaAbilityTax(state, seatId) > 0)) {
    const paid = coverCost(state, seatId, makeCostStub(`tok_cost_${perm.cardId}`, spec.manaCost ?? ''), tokenPermId, !makesMana);
    if (!paid) return state;
    state = paid;
    seat = state.seats[seatId];
  }
  const nextPool = seat.manaPool;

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

  // Juri, Eloise, Captain Lannery Storm: a Treasure or a Clue used this way was sacrificed.
  if (spec.requiresSacrifice) {
    const known = lastKnown(state, seatId, perm);
    next = noteEvent(noteEvent(next, { on: 'SACRIFICES', seatId, perm: known }), { on: 'LEAVES', seatId, perm: known });
  }
  if (spec.requiresSacrifice && spec.cardId === PREDEFINED_TOKEN_SPECS.CLUE.cardId) {
    next = applyClueSacrificeTriggers(next, seatId);
  }
  const item: Omit<StackItem, 'id' | 'description'> = {
    kind: 'ABILITY',
    controller: seatId,
    cardId: perm.cardId,
    cardName: spec.label,
    ability: { type: 'TOKEN', sourcePermId: tokenPermId },
  };
  // Mana abilities don't use the stack (605.3b).
  if (makesMana) {
    return checkArenaWinner(resolveTokenAbility(next, item));
  }
  return pushAbility(
    { ...next, log: [...next.log, `⚡ ${seat.name} ativou ${spec.label}.`] },
    { controller: seatId, card: { ...EMPTY_CARD, id: perm.cardId }, name: spec.label, label: 'ativada' },
    { type: 'TOKEN', sourcePermId: tokenPermId }
  );
}

function resolveTokenAbility(
  state: ArenaDuelState,
  item: Omit<StackItem, 'id' | 'description'>
): ArenaDuelState {
  const seatId = item.controller;
  const seat = state.seats[seatId];
  const tokenPermId = item.ability?.sourcePermId ?? '';
  const entry = getActivatableTokenSpec(item.cardId);
  if (!entry) return state;
  const { spec } = entry;
  let next = state;

  switch (spec.activationEffect) {
    case 'ADD_ANY_COLOR': {
      const col = pickBestDefaultManaColor(['W', 'U', 'B', 'R', 'G'], next.seats[seatId]);
      const s = next.seats[seatId];
      const qty = spec.cardId === PREDEFINED_TOKEN_SPECS.TREASURE.cardId ? treasureManaAmount(next, seatId) : 1;
      next = {
        ...next,
        seats: {
          ...next.seats,
          [seatId]: { ...s, manaPool: { ...s.manaPool, [col]: s.manaPool[col] + qty } },
        },
        log: [...next.log, `💰 ${seat.name} sacrificou ${spec.label} para +${qty > 1 ? qty : ''}{${col}}!`],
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
      next = drawCards(
        { ...next, log: [...next.log, `🔍 ${seat.name} ativou ${spec.label} e comprou 1 carta!`] },
        seatId,
        1
      );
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
      next = drawCards({ ...next, log: [...next.log, `⚙️ ${seat.name} sacrificou ${spec.label} (acesso ao topo do grimório)!`] }, seatId, 1);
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

  return next;
}

/**
 * Package 2 — Off-Board Actions: Cycling (from hand), Flashback/Unearth/Escape (from graveyard), Ninjutsu.
 */
export const arenaCycleCard = settled(cycleCard);

function cycleCard(
  state: ArenaDuelState,
  seatId: SeatId,
  handCardInstanceId: string,
  xValue = 0
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const idx = seat.hand.indexOf(handCardInstanceId);
  if (idx < 0) return state;
  const card = CARDS_BY_ID.get(extractCardId(handCardInstanceId));
  if (!card) return state;
  const printedCost = parseCyclingCost(card);
  if (!printedCost) return state;
  const cycleCost = withX(printedCost, xValue);
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`cyc_${card.id}`, cycleCost), state, 0, seatId);
  if (!paid) return state;

  const noted = [{ on: 'CYCLED' as const, seatId, cardId: card.id, amount: xValue }, { on: 'DISCARDS' as const, seatId, cardId: card.id }].reduce(noteEvent, state);
  return pushAbility(
    {
      ...noted,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          manaPool: paid,
          hand: [...seat.hand.slice(0, idx), ...seat.hand.slice(idx + 1)],
          graveyard: [...seat.graveyard, card.id],
        },
      },
      log: [...state.log, `♻️ ${seat.name} reciclou ${card.name} (${cycleCost}).`],
    },
    { controller: seatId, card, label: 'Reciclar' },
    { type: 'CYCLING' }
  );
}

const parseDisturb = (card: CardDef): string | null => getFullOracleText(card).match(/^Disturb ((?:\{[^}]+\})+)/im)?.[1] ?? null;

/** What a card is while cast from the graveyard: its Aftermath half, its other side (Disturb) or itself. */
export function getYardCard(card: CardDef): CardDef {
  if (isVariant(card.id) || isBackFace(card.id)) return card;
  if (parseDisturb(card)) return CARDS_BY_ID.get(card.id + BACK_SUFFIX) ?? card;
  return getHalfKind(card.id) === 'AFTERMATH' ? (getAdventureHalf(card) ?? card) : card;
}

/** Printed flashback cost, or the one granted until end of turn by Snapcaster Mage. */
export function getFlashbackCost(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef
): string | null {
  const sung = card.type === 'INSTANT' || card.type === 'SORCERY' ? harmonizeCost(card) : undefined;
  if (sung) return sung;
  const other = getYardCard(card);
  if (other !== card) return isBackFace(other.id) ? parseDisturb(card) : other.manaCost;
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') return null;
  const printed = parseFlashbackCost(card);
  if (printed) return printed;
  const paidOtherwise = getSpellScript(card) ? readFlashback(getFullOracleText(card)) : null;
  if (paidOtherwise) return paidOtherwise.mana || '{0}';
  if (JUMP_START.test(getFullOracleText(card)) && getSpellScript(card)) return state.seats[seatId].hand.length > 0 ? card.manaCost : null;
  return state.turnFlags.flashbackGrantBySeat?.[seatId] === card.id ? card.manaCost : null;
}

const harmonizeCost = (card: CardDef): string | undefined => getFullOracleText(card).match(/^Harmonize ((?:\{[^}]+\})+)/im)?.[1];

/**
 * What a card can be cast from the graveyard for: with Harmonize, one untapped creature may be tapped to
 * take its power off the generic part. The weakest creature that helps comes first.
 */
export function yardCastOptions(state: ArenaDuelState, seatId: SeatId, card: CardDef, cost: string): Array<{ cost: string; permId?: string }> {
  const generic = Number(cost.match(/\{(\d+)\}/)?.[1] ?? 0);
  if (!harmonizeCost(card) || generic === 0) return [{ cost }];
  const helpers = state.seats[seatId].battlefield
    .filter((p) => !p.tapped && isPermanentCurrentlyCreature(state, p))
    .map((p) => ({ permId: p.instanceId, power: arenaGetEffectiveStats(state, p).power }))
    .filter((p) => p.power > 0)
    .sort((a, b) => a.power - b.power);
  return [{ cost }, ...helpers.map(({ permId, power }) => ({ permId, cost: cost.replace(/\{\d+\}/, generic > power ? `{${generic - power}}` : '') || '{0}' }))];
}

const JUMP_START = /^jump-start\b/im;
const RETRACE = /^retrace\b/im;
/** What casting it from the graveyard asks for besides mana. */
const yardCastCost = (state: ArenaDuelState, seatId: SeatId, card: CardDef, kind: 'FLASHBACK' | 'UNEARTH' | 'ESCAPE'): AbilityCost | undefined => {
  const text = getFullOracleText(card);
  const flashback = kind === 'FLASHBACK' && !parseFlashbackCost(card) ? readFlashback(text) : null;
  if (flashback) return { ...flashback, mana: '' };
  if (kind === 'FLASHBACK' && !parseFlashbackCost(card) && JUMP_START.test(text)) return parseAbilityCost('Discard a card') ?? undefined;
  return kind === 'ESCAPE' && !parseEscapeCost(card) && !givenEscape(state, seatId, card) && (RETRACE.test(text) || givesRetrace(state, seatId, card.id)) ? (parseAbilityCost('Discard a land card') ?? undefined) : undefined;
};

/** Printed Escape, or "you may cast this card from your graveyard as long as ...". */
export function getEscapeCost(state: ArenaDuelState, seatId: SeatId, card: CardDef): { manaCost: string; exileCount: number; permit?: GivenPermit } | null {
  if (card.type === 'LAND') return permitted(state, seatId, card, 'GRAVEYARD');
  const printed = parseEscapeCost(card) ?? givenEscape(state, seatId, card);
  if (printed) return printed;
  if (RETRACE.test(getFullOracleText(card)) ? getSpellScript(card) : givesRetrace(state, seatId, card.id) && (getSpellScript(card) || !['INSTANT', 'SORCERY'].includes(card.type))) {
    return state.seats[seatId].hand.some((id) => CARDS_BY_ID.get(extractCardId(id))?.type === 'LAND') ? { manaCost: card.manaCost, exileCount: 0 } : null;
  }
  const when = getFullOracleText(card).match(YARD_CAST)?.[1];
  const condition = when ? readCondition(when) : null;
  if (condition && holds(state, looseRun(seatId, card.id), condition)) return { manaCost: card.manaCost, exileCount: 0 };
  return permitted(state, seatId, card, 'GRAVEYARD');
}

/** Stands for the top of the library where a place in the graveyard is expected. */
export const LIBRARY_TOP = -1;

const LENT = 'carta emprestada';
interface GivenPermit extends ZonePermit {
  /** What marks it as used this turn, when it may only be used once. */
  key?: string;
}

/** What it costs to play `card` from there because some card says so; null when none does. */
function permitted(state: ArenaDuelState, seatId: SeatId, card: CardDef, zone: ZonePermit['zone']): { manaCost: string; exileCount: number; permit: GivenPermit } | null {
  if (state.winnerTeam) return null;
  const land = card.type === 'LAND';
  const lent = state.turnFlags.lentCard;
  if (lent && zone === 'GRAVEYARD' && lent.seatId === seatId && lent.cardId === card.id && !(state.turnFlags.spellsCastBySeat?.[seatId] ?? 0)) {
    return { manaCost: card.manaCost || '{0}', exileCount: 0, permit: { zone: 'GRAVEYARD', key: LENT } };
  }
  // Shown next to the hand already.
  if (land && zone === 'GRAVEYARD' && yardLands(state, seatId).includes(card.id)) return null;
  const sources: Array<{ def: CardDef; perm?: ArenaPermanent }> = zone === 'GRAVEYARD' ? [{ def: card }] : [];
  for (const perm of state.seats[seatId].battlefield) {
    const def = perm.isToken || perm.silenced ? undefined : getArenaPermanentCardDef(perm);
    if (def) sources.push({ def, perm });
  }
  for (const { def, perm } of sources) {
    const text = perm ? textInPlay(def, perm) : getFullOracleText(def);
    if (!/ from (?:your graveyard|the top of your library)/i.test(text)) continue;
    for (const line of nameSourceAsTilde(def, stripReminder(text)).split('\n')) {
      const permit = readZonePermit(line);
      if (!permit || permit.zone !== zone || Boolean(permit.self) !== !perm) continue;
      const filter = land ? permit.lands : permit.spells;
      if (!permit.self && !(filter && matchesCardFilter(card.id, ofChosenType(filter, perm)))) continue;
      if (permit.ownTurn && state.activeSeatId !== seatId) continue;
      if (permit.condition && !holds(state, looseRun(seatId, def.id), permit.condition)) continue;
      const used = state.turnFlags.permitsUsed ?? [];
      const keys = permit.perType
        ? PERMANENT_TYPES.filter((type) => (land ? type === 'land' : matchesCardFilter(card.id, { types: [type], subtypes: [] }))).map((type) => `${perm!.instanceId}:${type}`)
        : [permit.once ? (perm?.instanceId ?? card.id) : ''];
      const key = keys.find((k) => !k || !used.includes(k));
      if (key === undefined) continue;
      const life = permit.lifeForMana && !land ? parseAbilityCost(`Pay ${card.cmc} life`) : null;
      if (life && state.seats[seatId].life <= card.cmc) continue;
      if (!permit.lifeForMana && !land && !card.manaCost) continue;
      return { manaCost: land ? '' : permit.lifeForMana ? '{0}' : card.manaCost, exileCount: 0, permit: { ...permit, ...(key ? { key } : {}), ...(life && card.cmc > 0 ? { extra: life } : {}) } };
    }
  }
  return null;
}
const PERMANENT_TYPES = ['creature', 'artifact', 'enchantment', 'planeswalker', 'land', 'battle'];

/** The card on top of the library when this player may see it, and what playing it costs (null: not now). */
export function getTopPlay(state: ArenaDuelState, seatId: SeatId): { card: CardDef; cost: string | null } | null {
  const top = state.seats[seatId].deck[0];
  const card = top ? CARDS_BY_ID.get(extractCardId(top)) : undefined;
  if (!card || !hasOwnPermanent(state, seatId, TOP_SEEN)) return null;
  return { card, cost: permitted(state, seatId, card, 'LIBRARY')?.manaCost ?? null };
}

/** The card in that place, or on top of the library. */
export const cardFromZone = (state: ArenaDuelState, seatId: SeatId, index: number): CardDef | undefined =>
  CARDS_BY_ID.get(extractCardId((index === LIBRARY_TOP ? state.seats[seatId].deck[0] : state.seats[seatId].graveyard[index]) ?? ''));

/** Mana cost of casting it from there with ESCAPE; null when it can't be. */
export const zoneCastCost = (state: ArenaDuelState, seatId: SeatId, card: CardDef, index: number) =>
  index === LIBRARY_TOP ? permitted(state, seatId, card, 'LIBRARY') : getEscapeCost(state, seatId, card);
/** Underworld Breach, Jurassic Park: cards in your graveyard have escape while this is on the table. */
export const GIVES_ESCAPE = /^each (.+?) card in your graveyard has escape\. the escape cost is equal to the card's mana cost plus exile (\w+) other cards from your graveyard\.?$/im;
function givenEscape(state: ArenaDuelState, seatId: SeatId, card: CardDef): { manaCost: string; exileCount: number } | null {
  if (card.type === 'LAND') return null;
  for (const perm of state.seats[seatId].battlefield) {
    const def = perm.isToken || perm.silenced ? undefined : getArenaPermanentCardDef(perm);
    const m = def && getFullOracleText(def).match(GIVES_ESCAPE);
    const filter = m && parseCardFilter(m[1]);
    if (filter && matchesCardFilter(card.id, filter)) return { manaCost: card.manaCost, exileCount: ({ two: 2, three: 3, four: 4, five: 5 } as Record<string, number>)[m[2].toLowerCase()] ?? 3 };
  }
  return null;
}
/** Ashling, the Limitless: permanents of this type cast from the hand gain evoke. */
export const GIVES_EVOKE = /^(\w+) permanent spells you cast from your hand gain evoke ((?:\{[^}]+\})+) as you cast them\.?(?: \(.*\))?$/im;
function givenEvoke(state: ArenaDuelState, seatId: SeatId, card: CardDef): string | undefined {
  if (card.type === 'LAND' || card.type === 'INSTANT' || card.type === 'SORCERY') return undefined;
  for (const perm of state.seats[seatId].battlefield) {
    const def = perm.silenced ? undefined : getArenaPermanentCardDef(perm);
    const m = def && getFullOracleText(def).match(GIVES_EVOKE);
    const filter = m && parseCardFilter(m[1]);
    if (filter && matchesCardFilter(card.id, filter)) return m[2];
  }
  return undefined;
}
export const YARD_CAST = /^you may cast (?:this card|~) from your graveyard as long as (.+?)\.?$/im;

function playPermittedLand(state: ArenaDuelState, seatId: SeatId, index: number, card: CardDef, permit: GivenPermit): ArenaDuelState {
  const seat = state.seats[seatId];
  const top = index === LIBRARY_TOP;
  const handId = `${card.id}#${top ? 'top' : 'yard'}_${state.nextInstanceSeq}`;
  const staged = {
    ...state,
    seats: { ...state.seats, [seatId]: { ...seat, ...(top ? { deck: seat.deck.slice(1) } : { graveyard: seat.graveyard.filter((_, i) => i !== index) }), hand: [...seat.hand, handId] } },
  };
  const done = arenaPlayLand(staged, seatId, handId);
  if (done === staged) return state;
  const here = new Set(seat.battlefield.map((p) => p.instanceId));
  const gains = permit.gains;
  const battlefield = gains ? done.seats[seatId].battlefield.map((p) => (here.has(p.instanceId) || p.isToken ? p : { ...p, permanentKeywords: [...(p.permanentKeywords ?? []), HAS + gains] })) : undefined;
  return {
    ...done,
    ...(battlefield ? { seats: { ...done.seats, [seatId]: { ...done.seats[seatId], battlefield } } } : {}),
    ...(permit.key ? { turnFlags: { ...done.turnFlags, permitsUsed: [...(done.turnFlags.permitsUsed ?? []), permit.key] } } : {}),
    log: [...done.log, `🪦 ${seat.name} jogou ${card.name} ${top ? 'do topo do grimório' : 'do cemitério'}.`],
  };
}

export const arenaCastFromGraveyard = settled(castFromGraveyard);

function castFromGraveyard(
  state: ArenaDuelState,
  seatId: SeatId,
  graveyardIndex: number,
  kind: 'FLASHBACK' | 'UNEARTH' | 'ESCAPE',
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  if (state.winnerTeam) return state;
  const seat = state.seats[seatId];
  const fromTop = graveyardIndex === LIBRARY_TOP && kind === 'ESCAPE';
  if (!fromTop && (graveyardIndex < 0 || graveyardIndex >= seat.graveyard.length)) return state;
  const card = cardFromZone(state, seatId, graveyardIndex);
  if (!card) return state;

  let permit: GivenPermit | undefined;
  let costStr: string | null = null;
  let exileOthers = 0;
  if (kind === 'FLASHBACK') costStr = getFlashbackCost(state, seatId, card);
  else if (kind === 'UNEARTH') costStr = parseUnearthCost(card);
  else if (kind === 'ESCAPE') {
    const esc = zoneCastCost(state, seatId, card, graveyardIndex);
    permit = esc?.permit;
    costStr = esc?.manaCost ?? null;
    if (permit && card.type === 'LAND') return playPermittedLand(state, seatId, graveyardIndex, card, permit);
    exileOthers = esc?.exileCount ?? 0;
  }
  if (!costStr) return state;
  if (exileOthers > 0 && seat.graveyard.length - 1 < exileOthers) return state;
  const sorcerySpeed =
    state.activeSeatId === seatId &&
    (state.phase === 'MAIN_1' || state.phase === 'MAIN_2') &&
    state.stack.length === 0;
  const asCast = kind === 'FLASHBACK' ? getYardCard(card) : card;
  if (!sorcerySpeed && !(kind !== 'UNEARTH' && hasFlashSpeedForSeat(state, seatId, asCast))) return state;

  // Flashback goes on the stack like any other spell (702.34a) and is exiled afterwards. The hand
  // path already validates targets, X, taxes and triggers, so it is reused with the new cost.
  let helper: string | undefined;
  if (kind === 'FLASHBACK') {
    const paid = yardCastOptions(state, seatId, card, costStr).find((o) => arenaCanPayMana(seat.manaPool, { ...asCast, manaCost: o.cost.replace(/\{X\}/gi, xValue ? `{${xValue}}` : '') }, state, 0, seatId));
    if (paid) [costStr, helper] = [paid.cost, paid.permId];
  }
  if (kind !== 'UNEARTH') {
    const handId = `${asCast.id}#flashback_${fromTop ? 'top_' : ''}${state.nextInstanceSeq}`;
    const left = seat.graveyard.filter((_, i) => fromTop || i !== graveyardIndex);
    const staged: ArenaDuelState = {
      ...state,
      seats: {
        ...state.seats,
        [seatId]: {
          ...seat,
          battlefield: helper ? seat.battlefield.map((p) => (p.instanceId === helper ? { ...p, tapped: true } : p)) : seat.battlefield,
          deck: fromTop ? seat.deck.slice(1) : seat.deck,
          graveyard: left.slice(exileOthers),
          exile: [...seat.exile, ...left.slice(0, exileOthers).map((id) => extractCardId(id))],
          hand: [...seat.hand, handId],
        },
      },
    };
    const cast = arenaPushSpellToStack(
      staged,
      seatId,
      handId,
      target,
      chosenModeIndex,
      xValue,
      costStr,
      undefined,
      permit ? permit.extra : yardCastCost(state, seatId, card, kind)
    );
    if (cast.stack.length <= state.stack.length) {
      const reason = cast.log[cast.log.length - 1];
      return cast === staged ? state : { ...state, log: [...state.log, reason] };
    }
    const stackId = `stk_${staged.nextInstanceSeq}`;
    return {
      ...cast,
      turnFlags: {
        ...cast.turnFlags,
        ...(permit?.key === LENT ? { lentCard: undefined, lastSpellOf: [...(cast.turnFlags.lastSpellOf ?? []), seatId] } : {}),
        ...(permit?.key ? { permitsUsed: [...(cast.turnFlags.permitsUsed ?? []), permit.key] } : {}),
        ...(kind === 'FLASHBACK' ? { flashbackGrantBySeat: { ...cast.turnFlags.flashbackGrantBySeat, [seatId]: undefined } } : {}),
      },
      stack: cast.stack.map((s) => (s.id !== stackId ? s : kind === 'FLASHBACK' || permit?.exileAfter ? { ...s, exileOnLeave: true } : permit ? (permit.gains ? { ...s, gains: permit.gains } : s) : { ...s, castAs: 'ESCAPE' as const })),
      log: [...cast.log, `⚰️ ${seat.name} ${kind === 'FLASHBACK' && asCast === card ? `usou ${harmonizeCost(card) ? 'Harmonizar' : 'Recapitular'} em` : fromTop ? 'conjurou do topo do grimório' : 'conjurou do cemitério'} ${asCast.name} (${costStr}).`],
    };
  }

  // Unearth is an ability: the card comes back without being cast.
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`gy_${kind}_${card.id}`, costStr), state, 0, seatId);
  if (!paid) return state;

  const nextGy = seat.graveyard.filter((_, i) => i !== graveyardIndex);

  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: paid,
        graveyard: nextGy,
      },
    },
    log: [
      ...state.log,
      `⚰️ ${seat.name} desenterrou ${card.name} (${costStr}).`,
    ],
  };

  {
    const enterId = `ap_gy_${next.nextInstanceSeq}`;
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
              instanceId: enterId,
              cardId: card.id,
              controller: seatId,
              tapped: false,
              leavesAtEndStep: 'EXILE' as const,
              summoningSickness: false,
              tempPowerMod: 0,
              tempToughnessMod: 0,
              permanentKeywords: ['Haste'],
              counters: emptyCounters(),
            },
          ],
        },
      },
    };
    const entered = next.seats[seatId].battlefield.find((p) => p.instanceId === enterId);
    if (entered) next = applyEtbTriggers(next, seatId, entered, card);
  }
  return checkArenaWinner(enforceLegendRuleSba(next, seatId));
}

export const arenaNinjutsuSwap = settled(ninjutsuSwap);

function ninjutsuSwap(
  state: ArenaDuelState,
  seatId: SeatId,
  handCardInstanceId: string,
  unblockedAttackerPermId: string
): ArenaDuelState {
  if (
    state.winnerTeam ||
    state.activeSeatId !== seatId ||
    (state.phase !== 'COMBAT_DECLARE_BLOCKERS' && state.phase !== 'COMBAT_DAMAGE')
  ) {
    return state;
  }
  // Rule 702.49a: only an attacking creature that was not blocked can be returned.
  if (
    !state.combat.attackers.includes(unblockedAttackerPermId) ||
    state.combat.blockers.some((b) => b.attackerId === unblockedAttackerPermId)
  ) {
    return state;
  }
  const seat = state.seats[seatId];
  const hIdx = seat.hand.indexOf(handCardInstanceId);
  const attacker = seat.battlefield.find((p) => p.instanceId === unblockedAttackerPermId);
  if (hIdx < 0 || !attacker) return state;
  const ninjaCard = CARDS_BY_ID.get(extractCardId(handCardInstanceId));
  if (!ninjaCard) return state;
  const nCost = parseNinjutsuCost(ninjaCard);
  if (!nCost) return state;
  const paid = arenaCanPayMana(seat.manaPool, makeCostStub(`nin_${ninjaCard.id}`, nCost), state, 0, seatId);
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

  const swapped: ArenaDuelState = {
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
        hand: [...seat.hand.slice(0, hIdx), ...seat.hand.slice(hIdx + 1)],
        battlefield: [...seat.battlefield, ninjaPerm],
      },
    },
    log: [
      ...state.log,
      `🥷 [Ninjutsu] ${seat.name} trocou atacante não bloqueado por ${ninjaCard.name} (${nCost}) virado e atacando!`,
    ],
  };
  return checkArenaWinner(enforceLegendRuleSba(returnToHand(swapped, seatId, attacker), seatId));
}

/**
 * Package 3 — 2025–2026 Subtypes: Station (Spacecraft/Planet), Room Unlock, and Case Solve.
 */
export const arenaStationPermanent = (state: ArenaDuelState, seatId: SeatId, stationPermId: string): ArenaDuelState =>
  withAbilityTax(state, seatId, stationPermId, (s) => stationPermanent(s, seatId, stationPermId));

function stationPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  stationPermId: string
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  if (state.stack.length > 0) return state;
  const seat = state.seats[seatId];
  const stPerm = seat.battlefield.find((p) => p.instanceId === stationPermId);
  if (!stPerm) return state;
  const card = CARDS_BY_ID.get(extractCardId(stPerm.cardId));
  if (!card || !hasStation(card)) return state;

  const pilot = seat.battlefield.find(
    (p) =>
      p.instanceId !== stationPermId &&
      !p.tapped &&
      isPermanentCurrentlyCreature(state, p) &&
      arenaGetEffectiveStats(state, p).power > 0
  );
  if (!pilot) return state;
  const pwr = arenaGetEffectiveStats(state, pilot).power;

  const tapped: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        battlefield: seat.battlefield.map((p) => {
          return p.instanceId === pilot.instanceId ? { ...p, tapped: true } : p;
        }),
      },
    },
    log: [
      ...state.log,
      `🛸 [Station] ${seat.name} virou criatura de poder ${pwr} para ${card.name}.`,
    ],
  };
  return pushAbility(
    tapped,
    { controller: seatId, card, label: `Station ${pwr}` },
    { type: 'STATION', sourcePermId: stationPermId, amount: pwr }
  );
}

function resolveStation(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const card = CARDS_BY_ID.get(item.cardId);
  const station = state.seats[item.controller].battlefield.find(
    (p) => p.instanceId === item.ability?.sourcePermId
  );
  if (!card || !station) return state;
  const charge = station.counters.charge + (item.ability?.amount ?? 0);
  const next = setPermanent(state, item.controller, station.instanceId, (p) => ({
    ...p,
    counters: normalizeCounters({ ...p.counters, charge }),
  }));
  return {
    ...next,
    log: [
      ...next.log,
      `🛸 [Station] ${card.name} agora tem ${charge}/${getStationGoal(card, charge)} cargas!`,
    ],
  };
}

/** The doors of a Room still locked, with what each one costs. */
export function lockedDoors(cardId: string): Array<{ door: 1 | 2; name: string; cost: string }> {
  const id = extractCardId(cardId);
  const card = CARDS_BY_ID.get(id);
  if (!card || !isRoomCard(card)) return [];
  // A duel saved before doors were told apart has the left one open.
  const open = openDoors(id) ?? 1;
  return ([1, 2] as const).flatMap((door) => {
    const half = open & door ? undefined : CARDS_BY_ID.get(roomId(id, door));
    return half ? [{ door, name: half.name, cost: half.manaCost }] : [];
  });
}

/** What unlocking costs, as a cost no ability tax applies to. */
export const doorCost = (cost: string): CardDef => makeCostStub(`${NO_ABILITY_TAX}room`, cost);

/** Unlocks a door (CR 116.2m): a special action of your main phase with the stack empty. */
export function arenaUnlockRoom(state: ArenaDuelState, seatId: SeatId, roomPermId: string, door?: number): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== seatId) return state;
  if ((state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') || state.stack.length > 0) return state;
  const perm = state.seats[seatId].battlefield.find((p) => p.instanceId === roomPermId);
  const locked = perm && lockedDoors(perm.cardId).find((d) => !door || d.door === door);
  const paid = locked && coverCost(state, seatId, doorCost(locked.cost));
  if (!perm || !locked || !paid) return state;
  const id = extractCardId(perm.cardId);
  const was = openDoors(id) ?? 1;
  const next = setPermanent(paid, seatId, roomPermId, (p) => ({ ...p, cardId: roomId(id, was | locked.door), ...(openDoors(id) === undefined ? { doorsSeen: 1 } : {}) }));
  return orderNewTriggers(state, { ...next, log: [...next.log, `🚪 ${next.seats[seatId].name} destrancou ${locked.name} (${locked.cost}).`] });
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

  const payment = arenaResolveManaPayment(seat.manaPool, makeCostStub(`trf_${card.id}`, costStr), state, 0, seatId);
  if (!payment) return state;
  return pushAbility(
    applyPaymentExtras(
      {
        ...state,
        seats: { ...state.seats, [seatId]: { ...seat, manaPool: payment.pool } },
        log: [...state.log, `🔄 ${seat.name} pagou ${costStr} para transformar ${card.name}.`],
      },
      seatId,
      payment,
      card.name
    ),
    { controller: seatId, card, label: 'Transformar' },
    { type: 'TRANSFORM', sourcePermId: permId }
  );
}

function resolveTransform(state: ArenaDuelState, item: StackItem): ArenaDuelState {
  const seatId = item.controller;
  const seat = state.seats[seatId];
  const permId = item.ability?.sourcePermId ?? '';
  const card = CARDS_BY_ID.get(item.cardId);
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!card || !perm || perm.isTransformed) return state;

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
        battlefield: seat.battlefield.map((p) =>
          p.instanceId === permId
            ? { ...p, isTransformed: true, counters: normalizeCounters({ ...p.counters, charge: 1 }) }
            : p
        ),
      },
    },
    log: [...state.log, `🔄 ${seat.name} transformou ${card.name}!`],
  };
}

/** Another way of using a card besides casting its front face for its printed cost. */
export interface HandPlay {
  kind: 'ADVENTURE' | 'LAND' | 'BESTOW' | 'EVOKE' | 'DASH' | 'BLITZ' | 'WARP' | 'IMPENDING' | 'PROTOTYPE' | 'PLOT' | 'FORETELL' | 'FACE_DOWN' | 'OVERLOAD' | 'SPLICE' | 'SPREE' | 'NINJUTSU' | 'SNEAK' | 'WEB_SLINGING' | 'SPECTACLE' | 'FREERUNNING' | 'PITCH' | 'CYCLING' | 'SUSPEND' | 'KICKER' | 'ENTWINE' | 'AWAKEN' | 'REPLICATE' | 'COST' | 'ABILITY' | 'MANA';
  label: string;
  /** Mana to pay, or '{0}'. */
  cost: string;
  /** What it does, in Portuguese. */
  note: string;
  /** What is cast: the Adventure half, or the card itself. */
  card: CardDef;
  /** Card exiled from hand as part of the cost. */
  exileHandId?: string;
  lifeCost?: number;
  /** COST: the additional cost this play pays. */
  castCost?: AbilityCost;
  /** NINJUTSU, SNEAK: the unblocked attacker that goes back to the hand. */
  attackerId?: string;
  /** WEB_SLINGING: the tapped creature you control that goes back to its owner's hand. */
  returnPermId?: string;
  /** REPLICATE: how many times the cost is paid. */
  times?: number;
  /** ABILITY: Channel, Bloodrush and others that discard the card. */
  ability?: ParsedActivatedAbility;
}

const COLOR_NAME: Record<string, { letter: ManaColor; pt: string }> = {
  white: { letter: 'W', pt: 'branca' },
  blue: { letter: 'U', pt: 'azul' },
  black: { letter: 'B', pt: 'preta' },
  red: { letter: 'R', pt: 'vermelha' },
  green: { letter: 'G', pt: 'verde' },
};

export const HAND_MANA = /^exile (?:this card|~|[^\n:]+) from your hand: add ((?:\{[WUBRGC]\})+)\.?$/im;

/** The alternative plays printed on a card in hand. It does not look at mana or timing. */
export function getHandPlays(state: ArenaDuelState, seatId: SeatId, handId: string): HandPlay[] {
  const card = CARDS_BY_ID.get(extractCardId(handId));
  const seat = state.seats[seatId];
  if (!card || !seat) return [];
  const plays: HandPlay[] = [];
  const says = (def: CardDef) => getRulesLinesPt(def.id)?.join(' ') ?? getFullOracleText(def);
  const half = getAdventureHalf(card);
  const halved = half && getHalfKind(card.id);
  if (half && halved !== 'PREPARE' && halved !== 'AFTERMATH') {
    plays.push({
      kind: 'ADVENTURE',
      label: `${halved === 'SPLIT' ? 'Outra metade' : halved === 'OMEN' ? 'Presságio' : 'Aventura'}: ${half.name}`,
      cost: half.manaCost,
      note: `${says(half)}${halved === 'SPLIT' ? '' : halved === 'OMEN' ? ' Depois é embaralhada no seu grimório.' : ' Depois vai para o exílio e a criatura pode ser conjurada de lá.'}`,
      card: half,
    });
  }
  const fused = getFused(card);
  if (fused) plays.push({ kind: 'ADVENTURE', label: 'Fundir as duas metades', cost: fused.manaCost, note: says(fused), card: fused });
  const right = isRoomCard(card) ? CARDS_BY_ID.get(roomId(card.id, 2)) : undefined;
  if (right) plays.push({ kind: 'ADVENTURE', label: `Outra porta: ${right.name}`, cost: right.manaCost, note: says(right), card: right });
  const behind = getPlayableBack(card);
  if (behind) {
    plays.push(
      behind.type === 'LAND'
        ? { kind: 'LAND', label: `Baixar o terreno ${behind.name}`, cost: '{0}', note: says(behind), card: behind }
        : { kind: 'ADVENTURE', label: `Outro lado: ${behind.name}`, cost: behind.manaCost, note: says(behind), card: behind }
    );
  }
  const aura = getBestowed(card);
  if (aura) {
    plays.push({ kind: 'BESTOW', label: 'Agraciar', cost: aura.cost, note: 'Entra como Aura presa a uma criatura. Se essa criatura sair, volta a ser criatura.', card: aura.card });
  }
  const text = getFullOracleText(card);
  // The cheapest card of the color pays; the card being cast can't pay for itself.
  const pitch = (word: string) =>
    seat.hand
      .filter((id) => id !== handId)
      .map((id) => ({ id, def: CARDS_BY_ID.get(extractCardId(id)) }))
      .filter(({ def }) => def && def.type !== 'LAND' && def.colors.includes(COLOR_NAME[word].letter))
      .sort((a, b) => a.def!.cmc - b.def!.cmc)[0];

  const evoke = text.match(/(?:^|\n)Evoke ((?:\{[^}]+\})+)/)?.[1];
  const evokePitch = text.match(/(?:^|\n)Evoke—Exile an? (white|blue|black|red|green) card from your hand/)?.[1];
  const paid = evokePitch ? pitch(evokePitch) : undefined;
  if (evoke || paid) {
    plays.push({
      kind: 'EVOKE',
      label: 'Evocar',
      cost: evoke ?? '{0}',
      note: `${paid ? `Exila ${paid.def!.name} da sua mão. ` : ''}O efeito de entrada acontece e a criatura é sacrificada.`,
      card,
      exileHandId: paid?.id,
    });
  }
  const lent = castFrom(handId) === 'HAND' ? givenEvoke(state, seatId, card) : undefined;
  if (lent && lent !== evoke) {
    plays.push({ kind: 'EVOKE', label: evoke || paid ? `Evocar por ${lent}` : 'Evocar', cost: lent, note: 'O efeito de entrada acontece e ela é sacrificada.', card });
  }
  const dash = text.match(/(?:^|\n)Dash ((?:\{[^}]+\})+)/)?.[1];
  if (dash) {
    plays.push({
      kind: 'DASH',
      label: 'Arremetida',
      cost: dash,
      note: 'Entra com ímpeto e volta para a sua mão no final do turno.',
      card,
    });
  }
  const blitz = card.type === 'CREATURE' ? text.match(/(?:^|\n)Blitz ((?:\{[^}]+\})+)/)?.[1] : undefined;
  if (blitz) {
    plays.push({ kind: 'BLITZ', label: 'Blitz', cost: blitz, note: 'Entra com ímpeto e é sacrificada no fim do turno. Quando morre, você compra uma carta.', card });
  }
  const warp = card.type === 'CREATURE' ? text.match(/(?:^|\n)Warp ((?:\{[^}]+\})+)/)?.[1] : undefined;
  if (warp) {
    plays.push({ kind: 'WARP', label: 'Dobra', cost: warp, note: 'Entra agora e vai para o exílio no fim do turno. Depois você pode conjurá-la do exílio pelo custo normal.', card });
  }
  const later = parseImpending(card);
  if (later) {
    plays.push({ kind: 'IMPENDING', label: 'Iminente', cost: later.cost, note: `Entra com ${later.time} marcadores de tempo e só vira criatura quando o último sair: sai um no fim de cada turno seu.`, card });
  }
  const proto = parsePrototype(card);
  if (proto) {
    plays.push({
      kind: 'PROTOTYPE',
      label: `Protótipo ${proto.power}/${proto.toughness}`,
      cost: proto.cost,
      note: `Conjure como protótipo ${proto.power}/${proto.toughness} com as cores deste custo, mantendo tipos e habilidades.`,
      card,
    });
  }
  const plot = plotCost(card);
  if (plot) {
    plays.push({ kind: 'PLOT', label: 'Planejar', cost: plot, note: 'Vai para o exílio. Num turno seu mais adiante, a mesa pergunta se você quer conjurá-la sem pagar o custo.', card });
  }
  const hidden = isVariant(card.id) ? null : faceUpCost(card);
  const lying = hidden && CARDS_BY_ID.get(card.id + (hidden.kind === 'Disguise' ? CLOAK_SUFFIX : FACE_DOWN_SUFFIX));
  if (hidden && lying) {
    plays.push({
      kind: 'FACE_DOWN',
      label: 'Virada para baixo',
      cost: '{3}',
      note: `Entra como criatura 2/2 sem nome${hidden.kind === 'Disguise' ? ', com Salvaguarda {2}' : ''}. Depois você pode desvirá-la a qualquer momento por ${hidden.text}.`,
      card: lying,
    });
  }
  const later2 = CARDS_BY_ID.get(card.id + FORETOLD_SUFFIX);
  if (later2 && !isVariant(card.id)) {
    plays.push({ kind: 'FORETELL', label: 'Predizer', cost: '{2}', note: `Vai para o exílio virada para baixo. A partir do próximo turno você pode conjurá-la por ${later2.manaCost}.`, card });
  }
  const wide = getOverloaded(card);
  if (wide) {
    plays.push({ kind: 'OVERLOAD', label: 'Sobrecarga', cost: wide.manaCost, note: 'Sem escolher alvo: vale para cada permanente que a mágica poderia ter como alvo.', card: wide });
  }
  const alternative = text.match(/You may pay (\d+) life and exile an? (white|blue|black|red|green) card from your hand rather than pay/i);
  const altPitch = alternative ? pitch(alternative[2].toLowerCase()) : undefined;
  if (alternative && altPitch && seat.life > Number(alternative[1])) {
    plays.push({
      kind: 'PITCH',
      label: 'Sem pagar mana',
      cost: '{0}',
      note: `Pague ${alternative[1]} de vida e exile ${altPitch.def!.name} da sua mão.`,
      card,
      exileHandId: altPitch.id,
      lifeCost: Number(alternative[1]),
    });
  }
  for (const printed of alternative ? [] : text.split('\n')) {
    const other = / rather than pay | without paying its mana cost/i.test(printed) && !/if you control a commander/i.test(printed) ? parseAlternativeCost(stripReminder(printed)) : null;
    if (!other || (other.condition && !holds(state, looseRun(seatId, card.id), other.condition))) continue;
    const asks = describeCost({ ...other.cost, mana: '' });
    plays.push({ kind: 'PITCH', label: 'Custo alternativo', cost: other.cost.mana || '{0}', note: asks ? `${asks}, em vez do custo de mana.` : 'Sem pagar o custo de mana.', card, castCost: other.cost });
  }
  const ritual = text.match(HAND_MANA)?.[1];
  if (ritual) plays.push({ kind: 'MANA', label: 'Exilar por mana', cost: '{0}', note: `Exila esta carta da sua mão e gera ${ritual}.`, card });
  const { kicker } = getCardScripts(card);
  if (kicker && kickerWorks(card)) {
    const extra = describeKicker(state, seatId, kicker);
    plays.push({
      kind: 'KICKER',
      label: 'Conjurar com reforço',
      cost: `${card.manaCost.split('//')[0].trim()}${kicker.mana}`,
      note: `Paga o custo de reforço (${[kicker.mana, extra].filter(Boolean).join(' e ')}) para o efeito extra.`,
      card,
    });
  }
  const awake = getAwakened(card);
  if (awake) plays.push({ kind: 'AWAKEN', label: 'Despertar', cost: awake.manaCost, note: 'Faz o efeito e também transforma um terreno seu em criatura com marcadores +1/+1 e ímpeto.', card: awake });
  const all = getEntwined(card);
  if (all) {
    const extra = getCardScripts(all).castCost;
    plays.push({ kind: 'ENTWINE', label: 'Entrelaçar', cost: all.manaCost, note: `Paga também o custo de entrelaçar${extra ? ` (${describeCost(extra)})` : ''} e faz todos os efeitos.`, card: all });
  }
  // In the step where blocks were declared, for an attacker nobody blocked.
  const swap = parseNinjutsuCost(card) ?? parseSneakCost(card);
  if (swap && state.activeSeatId === seatId) {
    const sneak = parseSneakCost(card) !== null;
    const back = state.phase === 'COMBAT_DAMAGE' ? unblockedAttackers(state, seatId) : [];
    for (const perm of back.length > 0 ? back.slice(0, 5) : [undefined]) {
      const who = perm && (perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'atacante');
      plays.push({
        kind: sneak ? 'SNEAK' : 'NINJUTSU',
        label: `${sneak ? 'Furtivo' : 'Ninjutsu'}${who ? `: volta ${who}` : ''}`,
        cost: swap,
        note: sneak
          ? `Depois dos bloqueios, devolva um atacante seu não bloqueado para a mão e conjure por este custo.${card.type === 'CREATURE' ? ' Entra virada e atacando.' : ''}`
          : 'Depois dos bloqueios, devolva um atacante seu não bloqueado para a mão: esta carta entra virada e atacando.',
        card,
        ...(perm ? { attackerId: perm.instanceId } : {}),
      });
    }
  }
  const webSling = parseWebSlingingCost(card);
  if (webSling) {
    const tapped = tappedCreaturesYouControl(state, seatId);
    for (const perm of tapped.length > 0 ? tapped.slice(0, 5) : [undefined]) {
      const who = perm && (perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'criatura');
      plays.push({
        kind: 'WEB_SLINGING',
        label: `Lançar teia${who ? `: volta ${who}` : ''}`,
        cost: webSling,
        note: 'Conjure por este custo devolvendo uma criatura virada que você controla para a mão do dono.',
        card,
        ...(perm ? { returnPermId: perm.instanceId } : {}),
      });
    }
  }
  const spectacle = parseSpectacleCost(card);
  if (spectacle) {
    plays.push({
      kind: 'SPECTACLE',
      label: 'Espetáculo',
      cost: spectacle,
      note: 'Conjure por este custo se um oponente perdeu pontos de vida neste turno.',
      card,
    });
  }
  const freerunning = parseFreerunningCost(card);
  if (freerunning) {
    plays.push({
      kind: 'FREERUNNING',
      label: 'Parkour',
      cost: freerunning,
      note: 'Conjure por este custo se você causou dano de combate a um jogador neste turno com um Assassino ou comandante.',
      card,
    });
  }
  const told = (def: CardDef) => describeAbilityScript(getCardScripts(def).spell![0].script).detail;
  for (const { card: joined, others } of getSpliced(card, seat.hand.filter((h) => h !== handId).map((h) => extractCardId(h)))) {
    const extra = getCardScripts(joined).castCost;
    plays.push({ kind: 'SPLICE', label: `Unir ${others.map((o) => o.name).join(' e ')}`, cost: joined.manaCost, note: `${told(joined)}${extra ? ` Custo a mais: ${describeCost(extra)}.` : ''} A carta unida continua na sua mão.`, card: joined });
  }
  for (const { card: chosen, modes } of getSpreeCasts(card)) {
    plays.push({ kind: 'SPREE', label: `Farra: ${modes.length === 1 ? 'modo' : 'modos'} ${modes.map((i) => i + 1).join(' e ')}`, cost: chosen.manaCost, note: told(chosen), card: chosen });
  }
  const { squad } = getCardScripts(card);
  if (squad) {
    const printed = card.manaCost.split('//')[0].trim();
    const each = manaValueOf(squad.mana);
    const most = each > 0 ? Math.floor((manaWithinReach(state, seatId) - manaValueOf(printed)) / each) : 10;
    for (let times = 1; times <= Math.max(1, Math.min(10, most)); times += 1) {
      const whole = costTimes(squad, times);
      const { mana: _mana, ...rest } = whole;
      const asks = describeCost({ ...rest, mana: '' });
      if (times > 1 && castCostBlock(state, seatId, card, whole)) break;
      plays.push({
        kind: 'REPLICATE',
        label: `Esquadrão ${times}×`,
        cost: `${printed}${whole.mana}`,
        note: `Paga o custo de esquadrão ${times === 1 ? 'uma vez' : `${times} vezes`}${asks ? ` (${asks})` : ''}: ao entrar, cria ${times === 1 ? 'uma ficha que é cópia dela' : `${times} fichas que são cópias dela`}.`,
        card,
        times,
        ...(asks ? { castCost: whole } : {}),
      });
    }
  }
  const { replicate } = getCardScripts(card);
  if (replicate) {
    const printed = card.manaCost.split('//')[0].trim();
    const most = Math.floor((manaWithinReach(state, seatId) - manaValueOf(printed)) / Math.max(1, manaValueOf(replicate)));
    for (let times = 1; times <= Math.max(1, Math.min(10, most)); times += 1) {
      plays.push({
        kind: 'REPLICATE',
        label: `Replicar ${times}×`,
        cost: `${printed}${replicate.repeat(times)}`,
        note: `Paga ${replicate} ${times === 1 ? 'uma vez' : `${times} vezes`}: a mágica vem com ${times === 1 ? 'uma cópia, que pode' : `${times} cópias, que podem`} ter outro alvo.`,
        card,
        times,
      });
    }
  }
  for (const option of castCostOptions(card)) {
    const gone = option.sacrifice && costPicks(state, seatId, '', option.sacrifice);
    plays.push({
      kind: 'COST',
      label: describeCost(option),
      cost: `${card.manaCost.split('//')[0].trim()}${option.mana}`,
      note: gone ? `Vai sacrificar ${gone.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'uma carta').join(', ')}.` : 'Custo adicional para conjurar esta carta.',
      card,
      castCost: option,
    });
  }
  for (const ability of getZoneAbilities(card)) {
    if (ability.zone !== 'HAND') continue;
    plays.push({
      kind: 'ABILITY',
      label: ability.shortLabel,
      cost: ability.manaCost || '{0}',
      note: `${describeAbilityScript(ability.script!).detail} Descarta esta carta.`,
      card,
      ability,
    });
  }
  const suspend = parseSuspend(card);
  if (suspend) {
    plays.push({
      kind: 'SUSPEND',
      label: 'Suspender',
      cost: suspend.cost,
      note: `Vai para o exílio com ${suspend.counters} marcadores de tempo. Sai um por turno seu; no último, é conjurada de graça.`,
      card,
    });
  }
  const cycling = parseCyclingCost(card);
  if (cycling) {
    plays.push({ kind: 'CYCLING', label: 'Reciclar', cost: cycling, note: 'Descarte esta carta e compre uma carta.', card });
  }
  return plays;
}

/** "Spectacle {R}" (CR 702.137): alternative cost if an opponent lost life this turn. */
export const parseSpectacleCost = (card: CardDef): string | null =>
  getFullOracleText(card).match(/^Spectacle ((?:\{[^}]+\})+)/im)?.[1] ?? null;

export const opponentLostLifeThisTurn = (state: ArenaDuelState, seatId: SeatId): boolean =>
  getEnemySeatIds(state, seatId).some((eid) => (state.turnFlags.lifeLostBySeat?.[eid] ?? 0) > 0);

/** "Freerunning {1}{U}" (CR 702.173): alternative cost if an Assassin or commander dealt combat damage to a player this turn. */
export const parseFreerunningCost = (card: CardDef): string | null =>
  getFullOracleText(card).match(/^Freerunning ((?:\{[^}]+\})+)/im)?.[1] ?? null;

export const hasFreerunningThisTurn = (state: ArenaDuelState, seatId: SeatId): boolean =>
  Boolean(state.turnFlags.freerunBySeat?.[seatId]);

/** "Sneak {1}{B}". */
export const parseSneakCost = (card: CardDef): string | null => getFullOracleText(card).match(/^Sneak ((?:\{[^}]+\})+)/m)?.[1] ?? null;

/** "Web-slinging {2}{G}": alternative cost + return a tapped creature you control to its owner's hand. */
export const parseWebSlingingCost = (card: CardDef): string | null =>
  getFullOracleText(card).match(/^Web-slinging ((?:\{[^}]+\})+)/im)?.[1] ?? null;

/** Tapped creatures controlled by this player, least valuable first. */
const tappedCreaturesYouControl = (state: ArenaDuelState, seatId: SeatId): ArenaPermanent[] =>
  state.seats[seatId].battlefield
    .filter((p) => p.tapped && isPermanentCurrentlyCreature(state, p))
    .sort((a, b) => permanentValue(state, a) - permanentValue(state, b));

function webSlingCast(
  state: ArenaDuelState,
  seatId: SeatId,
  handId: string,
  play: HandPlay,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  const bounced = play.returnPermId
    ? state.seats[seatId].battlefield.find(
        (p) => p.instanceId === play.returnPermId && p.tapped && isPermanentCurrentlyCreature(state, p)
      )
    : undefined;
  if (!bounced) return state;
  const cast = arenaPushSpellToStack(state, seatId, handId, target, chosenModeIndex, xValue, play.cost);
  if (cast.stack.length <= state.stack.length) {
    return cast === state ? state : { ...state, log: [...state.log, ...cast.log.slice(state.log.length)] };
  }
  const stackId = `stk_${state.nextInstanceSeq}`;
  const who = bounced.tokenName ?? getArenaPermanentCardDef(bounced)?.name ?? 'uma criatura';
  const marked: ArenaDuelState = {
    ...cast,
    stack: cast.stack.map((s) => (s.id === stackId ? { ...s, kicked: true } : s)),
    log: [...cast.log, `🕸️ ${state.seats[seatId].name} usou Lançar teia em ${play.card.name}: ${who} voltou para a mão.`],
  };
  return returnToHand(marked, seatId, bounced);
}

/** Attackers of this player nobody blocked, the least worth keeping first. */
export const unblockedAttackers = (state: ArenaDuelState, seatId: SeatId): ArenaPermanent[] =>
  state.activeSeatId !== seatId || !state.combat.defenderSeatId
    ? []
    : state.seats[seatId].battlefield
        .filter((p) => state.combat.attackers.includes(p.instanceId) && !state.combat.blockers.some((b) => b.attackerId === p.instanceId))
        .sort((a, b) => permanentValue(state, a) - permanentValue(state, b));

/** Whether this player holds something that can still join the attack before the damage. */
export const holdsCombatPlay = (state: ArenaDuelState, seatId: SeatId): boolean =>
  state.phase === 'COMBAT_DAMAGE' && unblockedAttackers(state, seatId).length > 0 && state.seats[seatId].hand.some((h) => {
    const card = CARDS_BY_ID.get(extractCardId(h));
    return Boolean(card && (parseNinjutsuCost(card) ?? parseSneakCost(card)));
  });

/** Sneak: the attacker goes back and the spell is cast for its other cost, even a sorcery. */
function sneakCast(state: ArenaDuelState, seatId: SeatId, handId: string, play: HandPlay, target?: ArenaTarget, modeIndex?: number): ArenaDuelState {
  const attacker = unblockedAttackers(state, seatId).find((p) => p.instanceId === play.attackerId);
  if (!attacker || state.phase !== 'COMBAT_DAMAGE' || state.stack.length > 0) return state;
  const flash = state.turnFlags.flashBySeat;
  const open: ArenaDuelState = { ...state, turnFlags: { ...state.turnFlags, flashBySeat: { ...flash, [seatId]: true } } };
  const cast = arenaPushSpellToStack(open, seatId, handId, target, modeIndex, undefined, play.cost);
  if (cast.stack.length <= state.stack.length) return { ...state, log: [...state.log, ...cast.log.slice(state.log.length)] };
  const stackId = `stk_${state.nextInstanceSeq}`;
  const next: ArenaDuelState = {
    ...cast,
    turnFlags: { ...cast.turnFlags, flashBySeat: flash },
    stack: cast.stack.map((s) => (s.id === stackId ? { ...s, castAs: 'SNEAK' as const, kicked: true } : s)),
    log: [...cast.log, `🥷 ${state.seats[seatId].name} usou Furtivo em ${play.card.name}: ${attacker.tokenName ?? getArenaPermanentCardDef(attacker)?.name ?? 'o atacante'} voltou para a mão.`],
  };
  return returnToHand({ ...next, combat: { ...next.combat, attackers: next.combat.attackers.filter((x) => x !== attacker.instanceId) } }, seatId, attacker);
}

const manaValueOf = (cost: string): number => (cost.match(/\{[^}]+\}/g) ?? []).reduce((sum, s) => sum + (/^\{\d+\}$/.test(s) ? Number(s.slice(1, -1)) : /X/i.test(s) ? 0 : 1), 0);

/** Roughly the most mana a seat could still spend, only to know how many options are worth listing. */
function manaWithinReach(state: ArenaDuelState, seatId: SeatId): number {
  const { manaPool, battlefield } = state.seats[seatId];
  const sources = battlefield.filter((p) => arenaCanTapMana(state, p));
  return ALL_MANA.reduce((sum, c) => sum + manaPool[c], 0) + sources.reduce((sum, p) => sum + (getArenaPermanentCardDef(p)?.type === 'LAND' ? 1 : 2), 0);
}

/** "Impending 5—{1}{B}". */
function parseImpending(card: CardDef): { time: number; cost: string } | null {
  const m = card.type === 'CREATURE' ? getFullOracleText(card).match(/^Impending (\d+)—((?:\{[^}]+\})+)/im) : null;
  return m && { time: Number(m[1]), cost: m[2] };
}

export interface PrototypeSpec {
  cost: string;
  power: number;
  toughness: number;
  colors: ManaColor[];
  mv: number;
}

/** CR 702.160 / 718: "Prototype {2}{G} — 1/3". */
export function parsePrototype(card: CardDef): PrototypeSpec | null {
  const m = getFullOracleText(card).match(/^Prototype ((?:\{[^}]+\})+) — (\d+)\/(\d+)/im);
  if (!m) return null;
  const cost = m[1];
  const colors: ManaColor[] = [];
  for (const sym of cost.match(/\{([^}]+)\}/g) ?? []) {
    for (const ch of sym.slice(1, -1).toUpperCase()) {
      if (['W', 'U', 'B', 'R', 'G'].includes(ch) && !colors.includes(ch as ManaColor)) {
        colors.push(ch as ManaColor);
      }
    }
  }
  return { cost, power: Number(m[2]), toughness: Number(m[3]), colors, mv: manaValueOf(cost) };
}

const plotCost = (card: CardDef): string | undefined => getFullOracleText(card).match(/^Plot ((?:\{[^}]+\})+)/im)?.[1];

/** Foretell (CR 702.143): a special action any time you have priority on your turn. */
function foretellCard(state: ArenaDuelState, seatId: SeatId, handId: string, card: CardDef): ArenaDuelState {
  const seat = state.seats[seatId];
  const pool = state.activeSeatId === seatId && arenaCanPayMana(seat.manaPool, makeCostStub(`${NO_ABILITY_TAX}foretell`, '{2}'), state);
  if (!pool) return state;
  const waits = `${card.id}${FORETOLD_SUFFIX}${FORETOLD_TAG}${state.nextInstanceSeq}`;
  return {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    seats: { ...state.seats, [seatId]: { ...seat, manaPool: pool, hand: seat.hand.filter((id) => id !== handId), foretold: [...(seat.foretold ?? []), waits] } },
    log: [...state.log, `🔮 ${seat.name} predisse uma carta: ela fica virada para baixo no exílio até um turno mais adiante.`],
  };
}

/** Plot (CR 702.170): a special action of your main phase; the card is cast for nothing on a later turn. */
function plotCard(state: ArenaDuelState, seatId: SeatId, handId: string, card: CardDef): ArenaDuelState {
  const seat = state.seats[seatId];
  const cost = plotCost(card);
  const main = state.activeSeatId === seatId && state.stack.length === 0 && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  const pool = cost && main && arenaCanPayMana(seat.manaPool, makeCostStub(`${NO_ABILITY_TAX}plot`, cost), state);
  if (!pool) return state;
  return {
    ...state,
    seats: { ...state.seats, [seatId]: { ...seat, manaPool: pool, hand: seat.hand.filter((id) => id !== handId), exile: [...seat.exile, card.id] } },
    delayedScripts: [...(state.delayedScripts ?? []), { at: 'YOUR_MAIN', run: looseRun(seatId, card.id), ops: [{ op: 'PLOTTED', since: abilityTurnKey(state) }] }],
    log: [...state.log, `🗺️ ${seat.name} planejou ${card.name}: pode conjurá-la de graça num turno seu mais adiante.`],
  };
}

/** The kicker is offered only when the part it changes was understood. */
function kickerWorks(card: CardDef): boolean {
  const scripts = getCardScripts(card);
  if (card.type === 'INSTANT' || card.type === 'SORCERY') return getSpellScript(card) !== null;
  return scripts.triggers.length + scripts.entersWith.length > 0 && !scripts.unread.some((l) => /kicked/i.test(l)) && !/was kicked/i.test(scripts.rest);
}

function describeKicker(state: ArenaDuelState, seatId: SeatId, cost: AbilityCost): string {
  const gone = cost.sacrifice && costPicks(state, seatId, '', cost.sacrifice);
  if (gone) return `sacrificar ${gone.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'uma carta').join(', ')}`;
  if (cost.sacrifice) return 'sacrificar uma permanente';
  if (cost.discard) return `descartar ${cost.discard}`;
  return cost.life ? `pagar ${cost.life} de vida` : '';
}

/** Why an ability used from the hand or the graveyard is not available; null when it is (mana aside). */
export function zoneAbilityBlock(state: ArenaDuelState, seatId: SeatId, cardId: string, ability: ParsedActivatedAbility): string | null {
  const card = CARDS_BY_ID.get(extractCardId(cardId));
  const ownMain = state.activeSeatId === seatId && state.stack.length === 0 && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  if (!card || state.winnerTeam) return 'O duelo acabou.';
  if (ability.sorceryOnly && !ownMain) return 'Só no seu turno, fora do combate.';
  if (ability.ownTurnOnly && state.activeSeatId !== seatId) return 'Só no seu turno.';
  if (ability.condition && !conditionHolds(state, seatId, card, '', ability.condition)) return 'A condição para ativar não está valendo agora.';
  const blocked = ability.cost && (ability.zone === 'HAND' ? castCostBlock(state, seatId, card, ability.cost) : costBlock(state, seatId, '', ability.cost));
  if (blocked) return blocked;
  const [wanted] = ability.script?.targets ?? [];
  if (wanted && !wanted.optional && getAbilityTargets(state, seatId, card, ability, '').length === 0) return 'Não há alvo válido agora.';
  return null;
}

/** Channel, Bloodrush, Scavenge and the like: the card pays for its own ability from the hand or the graveyard. */
export const arenaActivateZoneAbility = settled(activateZoneAbility);

function activateZoneAbility(
  state: ArenaDuelState,
  seatId: SeatId,
  /** Place of the card in its zone. */
  index: number,
  ability: ParsedActivatedAbility,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState {
  const seat = state.seats[seatId];
  const zone = ability.zone === 'HAND' ? 'hand' : 'graveyard';
  const held = seat[zone][index];
  const card = held === undefined ? undefined : CARDS_BY_ID.get(extractCardId(held));
  if (!held || !card || !getZoneAbilities(card).some((a) => a.id === ability.id)) return state;
  if (zoneAbilityBlock(state, seatId, held, ability)) return state;
  if (target && !isLegalAbilityTarget(state, seatId, card, ability, target, '')) return state;
  const payment = arenaResolveManaPayment(seat.manaPool, makeAbilityCostCard(ability, xValue ?? 0), state, 0, seatId);
  if (!payment) return state;
  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: payment.pool,
        ...(ability.selfCost ? { [zone]: seat[zone].filter((_, i) => i !== index) } : {}),
      },
    },
    log: [...state.log, `⚡ ${seat.name} usou ${ability.shortLabel} de ${card.name}.`],
  };
  const after = next.seats[seatId];
  if (ability.selfCost === 'DISCARD') {
    next = noteEvent({ ...next, seats: { ...next.seats, [seatId]: { ...after, graveyard: [...after.graveyard, card.id] } } }, { on: 'DISCARDS', seatId, cardId: card.id });
  } else if (ability.selfCost === 'EXILE') {
    next = { ...next, seats: { ...next.seats, [seatId]: { ...after, exile: [...after.exile, card.id] } } };
  }
  next = applyPaymentExtras(next, seatId, payment, card.name);
  // The card stands in for a source the effect can still ask about (its power, its copy).
  const ghost: ArenaPermanent = {
    instanceId: `zone_${state.nextInstanceSeq}`,
    cardId: card.id,
    controller: seatId,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
  };
  next = pushAbility(
    next,
    { controller: seatId, card, target, label: ability.shortLabel, x: xValue },
    { type: 'ACTIVATED', abilityId: ability.id, source: lastKnown(state, seatId, ghost) }
  );
  const stackId = next.stack[next.stack.length - 1].id;
  if (/\{X\}/i.test(ability.manaCost)) next = noteEvent(next, { on: 'ACTIVATED_X', seatId, stackId });
  const paid = ability.cost ? payCastCost(next, seatId, card, ability.cost) : { state: next };
  next = 'paid' in paid && paid.paid ? { ...paid.state, stack: paid.state.stack.map((s) => (s.id === stackId ? { ...s, paid: paid.paid } : s)) } : paid.state;
  return checkArenaWinner(next);
}

/** "Suspend 4—{U}" on instants and sorceries that need no target. */
function parseSuspend(card: CardDef): { counters: number; cost: string } | null {
  const m = getFullOracleText(card).match(/(?:^|\n)Suspend (\d+)—((?:\{[^}]+\})+)/);
  if (!m || (card.type !== 'INSTANT' && card.type !== 'SORCERY')) return null;
  // Read spells ask for their targets on the stack, once they are finally cast.
  if (!getSpellScript(card) && getArenaSpellTargetKind(card) !== 'NONE') return null;
  return { counters: Number(m[1]), cost: m[2] };
}

function suspendCard(state: ArenaDuelState, seatId: SeatId, handId: string, card: CardDef): ArenaDuelState {
  const suspend = parseSuspend(card);
  const seat = state.seats[seatId];
  const pool = suspend && arenaCanPayMana(seat.manaPool, makeCostStub(`suspend_${card.id}`, suspend.cost), state);
  if (!suspend || !pool) return state;
  return {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        manaPool: pool,
        hand: seat.hand.filter((id) => id !== handId),
        exile: [...seat.exile, card.id],
        suspended: [...(seat.suspended ?? []), { cardId: card.id, counters: suspend.counters }],
      },
    },
    log: [...state.log, `⏳ ${seat.name} suspendeu ${card.name} com ${suspend.counters} marcadores de tempo.`],
  };
}

/** Upkeep: one time counter less; a card that loses its last one is cast without paying. */
function tickSuspended(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat.suspended?.length) return state;
  const left = seat.suspended.map((c) => ({ ...c, counters: c.counters - 1 }));
  let next: ArenaDuelState = {
    ...state,
    seats: { ...state.seats, [seatId]: { ...seat, suspended: left.filter((c) => c.counters > 0) } },
  };
  for (const { cardId, counters } of left) {
    const card = CARDS_BY_ID.get(cardId);
    if (!card) continue;
    if (counters > 0) {
      next = { ...next, log: [...next.log, `⏳ ${card.name}: faltam ${counters} marcador(es) de tempo.`] };
      continue;
    }
    const owner = next.seats[seatId];
    const at = owner.exile.lastIndexOf(cardId);
    if (at < 0) continue;
    next = {
      ...next,
      nextInstanceSeq: next.nextInstanceSeq + 1,
      seats: { ...next.seats, [seatId]: { ...owner, exile: owner.exile.filter((_, i) => i !== at) } },
      stack: [
        ...next.stack,
        {
          id: `stk_${next.nextInstanceSeq}`,
          kind: 'SPELL',
          controller: seatId,
          cardId,
          cardName: card.name,
          description: `${card.name} (suspensa, sem pagar mana)`,
        },
      ],
      log: [...next.log, `✨ ${owner.name} conjura ${card.name} sem pagar: saiu o último marcador de tempo.`],
    };
  }
  return next;
}

/** The card with the cost this play asks for, to check mana with the usual planner. */
export function getHandPlayCostCard(play: HandPlay): CardDef {
  if (play.kind === 'PLOT') return makeCostStub(`${NO_ABILITY_TAX}plot`, play.cost);
  if (play.kind === 'FORETELL') return makeCostStub(`${NO_ABILITY_TAX}foretell`, play.cost);
  if (play.kind === 'MANA' || play.kind === 'LAND') return makeCostStub(`${NO_ABILITY_TAX}mana`, '{0}');
  if (play.kind === 'SUSPEND') return makeCostStub(`${NO_ABILITY_TAX}suspend`, play.cost);
  if (play.ability) return makeAbilityCostCard(play.ability);
  if (play.kind === 'NINJUTSU') return makeCostStub(`${NO_ABILITY_TAX}ninjutsu`, play.cost);
  return play.kind === 'CYCLING' ? makeCostStub(`cyc_${play.card.id}`, play.cost) : { ...play.card, manaCost: play.cost };
}

/** Uses one of the plays of `getHandPlays`, paying from the mana pool. Unchanged state = refused. */
export function arenaUseHandPlay(
  state: ArenaDuelState,
  seatId: SeatId,
  handId: string,
  play: HandPlay,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat.hand.includes(handId)) return state;
  if (play.ability) return arenaActivateZoneAbility(state, seatId, seat.hand.indexOf(handId), play.ability, target, xValue);
  if (play.kind === 'CYCLING') return arenaCycleCard(state, seatId, handId, xValue);
  if (play.kind === 'NINJUTSU') return play.attackerId ? arenaNinjutsuSwap(state, seatId, handId, play.attackerId) : state;
  if (play.kind === 'SNEAK') return sneakCast(state, seatId, handId, play, target, chosenModeIndex);
  if (play.kind === 'WEB_SLINGING') return webSlingCast(state, seatId, handId, play, target, chosenModeIndex, xValue);
  if (play.kind === 'SPECTACLE' && !opponentLostLifeThisTurn(state, seatId)) return state;
  if (play.kind === 'FREERUNNING' && !hasFreerunningThisTurn(state, seatId)) return state;
  if (play.kind === 'SUSPEND') return suspendCard(state, seatId, handId, play.card);
  if (play.kind === 'PLOT') return plotCard(state, seatId, handId, play.card);
  if (play.kind === 'FORETELL') return foretellCard(state, seatId, handId, play.card);
  if (play.kind === 'MANA') {
    const made = [...(getFullOracleText(play.card).match(HAND_MANA)?.[1] ?? '').matchAll(/\{(.)\}/g)].map((m) => m[1].toUpperCase() as ManaColor);
    const manaPool = { ...seat.manaPool };
    for (const c of made) manaPool[c] += 1;
    return {
      ...state,
      seats: { ...state.seats, [seatId]: { ...seat, manaPool, hand: seat.hand.filter((id) => id !== handId), exile: [...seat.exile, play.card.id] } },
      log: [...state.log, `🔥 ${seat.name} exilou ${play.card.name} da mão para gerar ${made.map((c) => `{${c}}`).join('')}.`],
    };
  }

  const castId = play.kind === 'ADVENTURE' || play.kind === 'OVERLOAD' || play.kind === 'ENTWINE' || play.kind === 'AWAKEN' || play.kind === 'SPLICE' || play.kind === 'SPREE' || play.kind === 'BESTOW' || play.kind === 'FACE_DOWN' || play.kind === 'LAND' ? `${play.card.id}#${state.nextInstanceSeq}` : handId;
  const staged: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        hand: seat.hand.filter((id) => id !== play.exileHandId).map((id) => (id === handId ? castId : id)),
        exile: play.exileHandId ? [...seat.exile, extractCardId(play.exileHandId)] : seat.exile,
      },
    },
  };
  if (play.kind === 'LAND') {
    const played = arenaPlayLand(staged, seatId, castId);
    return played === staged ? state : played;
  }
  const kicker = play.kind === 'KICKER' ? getCardScripts(play.card).kicker : undefined;
  const cast = arenaPushSpellToStack(staged, seatId, castId, target, chosenModeIndex, xValue, play.cost, kicker, play.castCost, play.times);
  if (cast.stack.length <= state.stack.length) {
    return cast === staged ? state : { ...state, log: [...state.log, cast.log[cast.log.length - 1]] };
  }
  const stackId = `stk_${staged.nextInstanceSeq}`;
  const next: ArenaDuelState = {
    ...cast,
    stack: cast.stack.map((s) =>
      s.id === stackId
        ? play.kind === 'EVOKE' || play.kind === 'DASH' || play.kind === 'BLITZ' || play.kind === 'WARP' || play.kind === 'IMPENDING' || play.kind === 'PROTOTYPE'
          ? { ...s, castAs: play.kind }
          : play.kind === 'SPECTACLE' || play.kind === 'FREERUNNING'
            ? { ...s, kicked: true }
            : s
        : s
    ),
    log: play.kind === 'ADVENTURE' || play.kind === 'COST' ? cast.log : [...cast.log, `🃏 ${seat.name} usou ${play.label} em ${play.card.name}.`],
  };
  return play.lifeCost ? checkArenaWinner(applyHpDelta(next, seatId, -play.lifeCost, play.card.name)) : next;
}

/** Casts a creature that is waiting in exile after its Adventure. */
export function arenaCastAdventurer(state: ArenaDuelState, seatId: SeatId, cardId: string): ArenaDuelState {
  const seat = state.seats[seatId];
  const ready = seat.adventureReady?.indexOf(cardId) ?? -1;
  const at = seat.exile.lastIndexOf(cardId);
  if (ready < 0 || at < 0) return state;
  const handId = `${cardId}#adv_${state.nextInstanceSeq}`;
  const staged: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: {
        ...seat,
        exile: seat.exile.filter((_, i) => i !== at),
        adventureReady: seat.adventureReady!.filter((_, i) => i !== ready),
        hand: [...seat.hand, handId],
      },
    },
  };
  const cast = arenaPushSpellToStack(staged, seatId, handId);
  return cast.stack.length > state.stack.length ? cast : state;
}

/** Triggers whose controller still has to be asked for the target, with every legal choice. */
export function getTriggerTargetChoice(
  state: ArenaDuelState,
  seatId: SeatId
): { itemId: string; card: CardDef; targets: ArenaTarget[]; optional: boolean } | null {
  const item = state.stack[state.stack.length - 1];
  if (item && item.controller === seatId && !item.countered && scriptOfItem(item)) {
    const ask = nextPick(state, item);
    const source = CARDS_BY_ID.get(item.cardId);
    return ask && source ? { itemId: item.id, card: source, targets: ask.options, optional: ask.optional } : null;
  }
  const trigger = item?.ability?.trigger;
  if (!item || !trigger || item.controller !== seatId || item.targetChosen || !item.target) return null;
  const card = CARDS_BY_ID.get(item.cardId);
  if (!card) return null;
  const targets: ArenaTarget[] = [];
  for (const sid of state.seatOrder) {
    if (state.seats[sid].eliminated) continue;
    const options: ArenaTarget[] = [
      { seatId: sid, face: true },
      ...state.seats[sid].battlefield.map((p) => ({ seatId: sid, permanentId: p.instanceId })),
    ];
    for (const option of options) {
      if (option.permanentId === trigger.source.instanceId) continue;
      // Trying it on a copy keeps this in step with whatever the effect really accepts.
      const trial: ArenaDuelState = { ...state, resolvingTarget: option, probingTrigger: true };
      const after = runTriggerEffect(trial, seatId, card, trigger);
      const hit = findTriggerTarget(trial, after, seatId, trigger.source.instanceId);
      const left = option.permanentId && !after.seats[sid].battlefield.some((p) => p.instanceId === option.permanentId);
      if (left || (hit && hit.seatId === option.seatId && hit.permanentId === option.permanentId)) targets.push(option);
    }
  }
  const text = triggerText(card, trigger).replace(/\([^)]*\)/g, '');
  const optional = /\byou may\b|\bup to one\b/i.test(text);
  return targets.length > 1 || (optional && targets.length === 1) ? { itemId: item.id, card, targets, optional } : null;
}

/** Fixes the target of a trigger on the stack; no target = the "may"/"up to one" is declined. */
export function arenaChooseTriggerTarget(
  state: ArenaDuelState,
  itemId: string,
  target?: ArenaTarget
): ArenaDuelState {
  const item = state.stack.find((s) => s.id === itemId);
  if (!item) return state;
  if (scriptOfItem(item)) {
    const ask = nextPick(state, item);
    if (!ask || (!target && !ask.optional)) return state;
    if (target && !ask.options.some((o) => o.seatId === target.seatId && o.permanentId === target.permanentId)) return state;
    const hit = target && state.seats[target.seatId].battlefield.find((p) => p.instanceId === target.permanentId);
    const named = target && (hit ? (hit.tokenName ?? getArenaPermanentCardDef(hit)?.name) : state.seats[target.seatId].name);
    const picks = [...ask.picks, target ?? null];
    const chosen: ArenaDuelState = {
      ...state,
      stack: state.stack.map((s) =>
        s.id === itemId
          ? { ...s, picks, target: picks[0] ?? undefined, description: named ? `${s.description} → ${named}` : s.description }
          : s
      ),
      log: [...state.log, named ? `🎯 ${item.cardName}: alvo ${named}.` : `↩️ ${item.cardName}: sem alvo aqui.`],
    };
    return target ? raiseTriggers(state, noteTargeted(chosen, item.controller, target, itemId)) : chosen;
  }
  if (!target) {
    return {
      ...state,
      stack: state.stack.filter((s) => s.id !== itemId),
      log: [...state.log, `↩️ ${state.seats[item.controller].name} não usou o efeito de ${item.cardName}.`],
    };
  }
  const seat = state.seats[target.seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === target.permanentId);
  const name = perm ? (perm.tokenName ?? getArenaPermanentCardDef(perm)?.name) : seat.name;
  return {
    ...state,
    stack: state.stack.map((s) =>
      s.id === itemId
        ? { ...s, target, targetChosen: true, description: `${s.description.split(' → ')[0]} → ${name}` }
        : s
    ),
    log: [...state.log, `🎯 ${item.cardName}: alvo ${name}.`],
  };
}

/** True when the card's "when this enters ... target" would find nothing to target right now. */
export function entersWithoutTarget(state: ArenaDuelState, seatId: SeatId, card: CardDef): boolean {
  if (card.type === 'LAND' || card.type === 'INSTANT' || card.type === 'SORCERY') return false;
  const lines = getFullOracleText(card)
    .split('\n')
    .filter((l) => /^when (?:this|[^,]*?) enters\b/i.test(l) && /\btarget\b/i.test(l));
  // A line the game doesn't run yet is not a matter of targets.
  if (lines.length === 0 || ownEntryLines(card).some((l) => getCardScripts(card).unread.includes(l))) return false;
  const entered = putCardOntoBattlefield({ ...state, stack: [] }, seatId, card.id);
  return !entered.stack.some((s) => s.ability?.trigger?.effect === 'ETB' && s.cardId === card.id);
}

// ── Printed effects shared by spells, abilities and loyalty ──────────────────────────────────

const RETURNS_THE_DEAD = /or another nontoken creature you control dies, return that card to the battlefield under your control at the beginning of the next end step/i;
// At the start of a line: a card that gives this to another one doesn't have it itself.
export const CANT_LOSE = /^you can't lose the game and your opponents can't win the game/im;
const LOSES_AGAIN = /at the beginning of each end step, each opponent loses life equal to the life that player lost this turn/i;
const TWO_LOYALTY = /activate the loyalty abilities of planeswalkers you control twice each turn/i;

function hasOwnPermanent(state: ArenaDuelState, seatId: SeatId, text: RegExp): boolean {
  return state.seats[seatId].battlefield.some((p) => {
    const card = p.isToken ? undefined : getArenaPermanentCardDef(p);
    return card !== undefined && text.test(getFullOracleText(card));
  });
}

const hasRivalPermanent = (state: ArenaDuelState, seatId: SeatId, text: RegExp): boolean =>
  getEnemySeatIds(state, seatId).some((eid) => hasOwnPermanent(state, eid, text));

/** Once per turn, or twice under Oath of Teferi. */
export function canUseLoyaltyNow(state: ArenaDuelState, perm: ArenaPermanent): boolean {
  if (tableAbilityBlock(state, perm)) return false;
  if (perm.loyaltyActivatedTurn !== state.turn) return true;
  return perm.loyaltySecondTurn !== state.turn && hasOwnPermanent(state, perm.controller, TWO_LOYALTY);
}

/** Sorcery timing and "sacrifice another creature": checked before any mana is spent. */
export function arenaMeetsAbilityTiming(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  ability: ParsedActivatedAbility,
  targetPermId?: string
): boolean {
  if (
    ability.sorceryOnly &&
    (state.activeSeatId !== seatId || state.stack.length > 0 || (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2'))
  ) {
    return false;
  }
  if (arenaTowerAbilityBlock(state, seatId, permId)) return false;
  return !arenaAbilityCostBlock(state, seatId, permId, ability, targetPermId);
}

export const abilityTurnKey = (state: ArenaDuelState) => `${state.turn}:${state.activeSeatId}`;

/** Permanents that will pay "sacrifice N ..." or "tap N untapped ...": the least useful ones, the source last; null when there aren't enough. */
export function costPicks(
  state: ArenaDuelState,
  seatId: SeatId,
  sourcePermId: string,
  cost: { filter: PermFilter; count: number },
  keepId?: string
): ArenaPermanent[] | null {
  const pool = state.seats[seatId].battlefield
    .filter((p) => p.instanceId !== keepId && matchesPermFilter(state, seatId, p, { ...cost.filter, controller: 'YOU' }, sourcePermId))
    .sort(
      (a, b) =>
        Number(a.instanceId === sourcePermId) - Number(b.instanceId === sourcePermId) || permanentValue(state, a) - permanentValue(state, b)
    );
  return pool.length >= cost.count ? pool.slice(0, cost.count) : null;
}

/** What the table will use up to pay for the ability, so the player knows before touching it. */
export function describeCostPicks(state: ArenaDuelState, seatId: SeatId, permId: string, ability: ParsedActivatedAbility): string | null {
  const names = (list: ArenaPermanent[]) => list.map((p) => p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'uma carta').join(', ');
  const { sacrifice, tapOthers } = ability.cost ?? {};
  const gone = sacrifice && costPicks(state, seatId, permId, sacrifice);
  const helpers = tapOthers && costPicks(state, seatId, permId, tapOthers);
  if (gone) return `Vai sacrificar: ${names(gone)}.`;
  return helpers ? `Vai virar: ${names(helpers)}.` : null;
}

/** Why the rest of an ability's cost (not mana) can't be paid now, or a card it needs is missing. */
export function arenaAbilityCostBlock(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  ability: ParsedActivatedAbility,
  targetPermId?: string
): string | null {
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm) return 'A carta saiu do campo.';
  const used = perm.usedAbilities?.[ability.id];
  const again = ability.boast ? boastsPerTurn(state, seatId) : 1;
  if (used === 'ONCE') return 'Só pode ser usada uma vez.';
  if (used && used === `${abilityTurnKey(state)}${again > 1 ? ' x2' : ''}`) return 'Já foi usada neste turno.';
  if (again === 1 && used === `${abilityTurnKey(state)} x2`) return 'Já foi usada neste turno.';
  const source = ability.condition && getArenaPermanentCardDef(perm);
  if (ability.condition && source && !conditionHolds(state, seatId, source, permId, ability.condition)) return 'A condição para ativar não está valendo agora.';
  const cost = ability.cost;
  if (cost?.removeCounters && (perm.counters[cost.removeCounters.counter] ?? 0) < cost.removeCounters.count) {
    return 'Sem marcadores para tirar.';
  }
  const blocked = cost && costBlock(state, seatId, permId, { ...cost, sacrifice: undefined, tapOthers: undefined, discard: 0 });
  if (blocked) return blocked;
  // A Class goes up one level at a time (CR 717.2).
  const level = ability.script?.ops[0];
  if (level?.op === 'LEVEL' && level.level !== Math.max(1, perm.counters.charge ?? 0) + 1) return 'Classe sobe um nível por vez.';
  if (cost?.sacrifice) {
    const picks = costPicks(state, seatId, permId, cost.sacrifice, targetPermId);
    if (!picks) return `Você precisa de ${describeFilter(cost.sacrifice.filter, cost.sacrifice.count)} para sacrificar.`;
  }
  if (cost?.tapOthers) {
    const usable = costPicks(state, seatId, permId, cost.tapOthers);
    // The source can't pay twice when it also taps itself.
    if (!usable || (cost.tap && usable.some((p) => p.instanceId === permId))) {
      return `Você precisa de ${describeFilter(cost.tapOthers.filter, cost.tapOthers.count)} para virar.`;
    }
  }
  if (cost?.discard) {
    const ok = seat.hand.filter((h) => !cost.discardFilter || matchesCardFilter(h, cost.discardFilter));
    if (ok.length < cost.discard) return 'Falta carta na mão para descartar.';
  }
  for (const op of ability.script?.ops ?? []) {
    if (op.op !== 'MOVE_CARD' || op.optional || op.from === 'LIBRARY' || op.from === 'HAND') continue;
    if (cardsInZone(state, seatId, op.from).some((id) => matchesCardFilter(id, op.filter))) continue;
    return 'Nenhuma carta no cemitério serve de alvo.';
  }
  return null;
}

export const cardNames = (ids: ReadonlyArray<string>) => ids.map((id) => CARDS_BY_ID.get(extractCardId(id))?.name ?? id).join(', ');

/** Turns cards over until `count` of the wanted ones show up and puts those onto the battlefield. */
function revealUntil(state: ArenaDuelState, seatId: SeatId, text: string, count: number, sourceName: string): ArenaDuelState {
  const wanted = parseRevealUntil(text);
  const seat = state.seats[seatId];
  if (!wanted || count <= 0 || seat.eliminated) return state;
  const found: string[] = [];
  const rest: string[] = [];
  let seen = 0;
  while (seen < seat.deck.length && found.length < count) {
    const id = seat.deck[seen];
    const card = CARDS_BY_ID.get(extractCardId(id));
    (card && wanted.accepts(card) ? found : rest).push(id);
    seen += 1;
  }
  const untouched = seat.deck.slice(seen);
  let next: ArenaDuelState = {
    ...state,
    seats: {
      ...state.seats,
      [seatId]: { ...seat, deck: wanted.shuffles ? shuffle([...untouched, ...rest]) : [...untouched, ...shuffle(rest)] },
    },
    log: [
      ...state.log,
      found.length > 0
        ? `🔮 ${sourceName}: ${seat.name} revelou ${seen} carta(s) e encontrou ${cardNames(found)}.`
        : `🔮 ${sourceName}: ${seat.name} revelou o grimório inteiro e não encontrou nada.`,
    ],
  };
  for (const id of found) next = putCardOntoBattlefield(next, seatId, extractCardId(id));
  return next;
}

/** Polymorph and kin: what leaves first, then what its controller turns over. */
function revealScript(state: ArenaDuelState, seatId: SeatId, text: string, sourceName: string, target?: ArenaTarget): ArenaDuelState {
  const low = text.toLowerCase();
  if (/exile all creatures you control/.test(low)) {
    const mine = state.seats[seatId].battlefield.filter((p) => isPermanentCurrentlyCreature(state, p));
    let next = state;
    for (const p of mine) next = killArenaCreature(next, seatId, p.instanceId, sourceName, true, true);
    return /at the beginning of the next end step/.test(low)
      ? delayToEndStep(next, { seatId, sourceName, reveal: { text, count: mine.length } })
      : revealUntil(next, seatId, text, mine.length, sourceName);
  }
  if (!target?.permanentId) return /\btarget\b/.test(low) ? state : revealUntil(state, seatId, text, 1, sourceName);
  const perm = state.seats[target.seatId].battlefield.find((p) => p.instanceId === target.permanentId);
  if (!perm) return state;
  const tucks = /on the bottom of its owner's library\. that creature/.test(low);
  let next = destroyPermanent(state, target.seatId, perm.instanceId, sourceName, !/^destroy/.test(low));
  if (tucks && !perm.isToken) {
    const owner = next.seats[target.seatId];
    const at = owner.exile.lastIndexOf(leavingCardId(perm));
    if (at >= 0) {
      next = {
        ...next,
        seats: {
          ...next.seats,
          [target.seatId]: { ...owner, exile: owner.exile.filter((_, i) => i !== at), deck: [...owner.deck, extractCardId(leavingCardId(perm))] },
        },
      };
    }
  }
  return revealUntil(next, target.seatId, text, 1, sourceName);
}

export const delayToEndStep = (state: ArenaDuelState, what: DelayedEndStep): ArenaDuelState => ({
  ...state,
  delayedEndStep: [...(state.delayedEndStep ?? []), what],
});

function applyDelayedEndStep(state: ArenaDuelState): ArenaDuelState {
  if (!state.delayedEndStep?.length) return state;
  let next: ArenaDuelState = { ...state, delayedEndStep: undefined };
  for (const { seatId, sourceName, returns, reveal } of state.delayedEndStep) {
    if (returns) next = fetchCommander(next, seatId, returns.cardId, returns.from);
    const seat = next.seats[seatId];
    if (seat.eliminated) continue;
    if (reveal) next = revealUntil(next, seatId, reveal.text, reveal.count, sourceName);
    if (!returns) continue;
    // It stays where it is if something moved it in the meantime.
    const at = seat[returns.from].map((id) => extractCardId(id)).lastIndexOf(returns.cardId);
    if (at < 0) continue;
    next = putCardOntoBattlefield(
      { ...next, seats: { ...next.seats, [seatId]: { ...seat, [returns.from]: seat[returns.from].filter((_, i) => i !== at) } } },
      seatId,
      returns.cardId
    );
  }
  return next;
}

const WORD_NUMBER: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

/** "Draw N cards, then put M cards from your hand on the bottom/top of your library." */
function drawThenPutBack(state: ArenaDuelState, seatId: SeatId, text: string, sourceName: string): ArenaDuelState | null {
  const m = text.toLowerCase().match(/^draw (\w+) cards?, then put (\w+) cards? from your hand on (?:the )?(bottom|top) of your library/);
  if (!m) return null;
  return askOwnHandPick(drawCards(state, seatId, WORD_NUMBER[m[1]] ?? 1), {
    viewerSeatId: seatId,
    targetSeatId: seatId,
    sourceCardName: sourceName,
    action: m[3] === 'top' ? 'OWN_TO_TOP' : 'OWN_TO_BOTTOM',
    remaining: WORD_NUMBER[m[2]] ?? 1,
  });
}

/** How much a seat wants a card now: spare lands least, then what it cannot cast for a long time. */
export function cardWorth(seat: ArenaSeatState): (id: string) => number {
  const lands = seat.battlefield.filter((p) => getArenaPermanentCardDef(p)?.type === 'LAND').length;
  return (id) => {
    const card = CARDS_BY_ID.get(extractCardId(id));
    if (card?.type === 'LAND') return lands >= 5 ? 0 : 6;
    return 5 - Math.max(0, (card?.cmc ?? 0) - lands - 1);
  };
}

/** Index a rival picks: the best card when gaining one, the least useful when giving one up. */
function autoOwnPick(seat: ArenaSeatState, pick: Pick<PendingHandReveal, 'action' | 'cards' | 'pileSize'>): number {
  const worth = cardWorth(seat);
  const cards = pick.cards ?? seat.hand;
  if (pick.action === 'OWN_PILE') {
    const total = (ids: string[]) => ids.reduce((sum, id) => sum + worth(id), 0);
    const size = pick.pileSize ?? 0;
    return total(cards.slice(0, size)) >= total(cards.slice(size)) ? 0 : size;
  }
  const sign = pick.action === 'OWN_LOOKED' || pick.action === 'OWN_ZONE' ? -1 : 1;
  return cards.reduce((best, id, i) => (sign * worth(id) < sign * worth(cards[best]) ? i : best), 0);
}

/** Opens the next question that was waiting for its turn; the same state when there is none. */
export function askNextPick(state: ArenaDuelState): ArenaDuelState {
  if (state.pendingHandReveal || state.pendingScry) return state;
  const [pick, ...picks] = state.pickQueue ?? [];
  if (pick) {
    const left = (pick.cards ?? state.seats[pick.targetSeatId].hand).length;
    return askNextPick(askOwnHandPick({ ...state, pickQueue: picks }, { ...pick, remaining: Math.min(pick.remaining ?? 1, left) }));
  }
  const [scry, ...scries] = state.scryQueue ?? [];
  if (!state.online || !scry) return state;
  return askNextPick(towerScry({ ...state, scryQueue: scries }, scry.seatId, scry.amount, scry.sourceCardName, scry.kind));
}

/** Answers the open question for somebody who took too long. */
export function arenaAnswerForAbsent(state: ArenaDuelState): ArenaDuelState {
  const rev = state.pendingHandReveal;
  const seatId = rev?.viewerSeatId ?? state.pendingScry?.seatId;
  if (!seatId) return state;
  const away: ArenaDuelState = { ...state, absentSeatId: seatId };
  let next: ArenaDuelState;
  if (!rev) next = arenaResolveScry(away, {});
  // Asked again with nobody there, the effect takes what looks best.
  else if (rev.action === 'OWN_OPTION') next = raiseTriggers(away, resumeScript({ ...away, pendingHandReveal: null }));
  else if (rev.action.startsWith('OWN_')) next = arenaResolveHandReveal(away, autoOwnPick(state.seats[seatId], rev));
  else {
    const at = state.seats[rev.targetSeatId].hand.findIndex((id) => {
      const card = CARDS_BY_ID.get(extractCardId(id));
      return card && isCardEligibleForHandReveal(card, rev.action);
    });
    next = arenaResolveHandReveal(away, at >= 0 ? at : null);
  }
  return { ...next, absentSeatId: undefined };
}

/** The player picks on screen; rivals pick by themselves. */
export function askOwnHandPick(state: ArenaDuelState, pick: Omit<PendingHandReveal, 'id'>): ArenaDuelState {
  const pending: PendingHandReveal = { ...pick, id: `hr_${state.nextInstanceSeq}` };
  const seat = state.seats[pick.targetSeatId];
  if ((pick.remaining ?? 0) <= 0 || (pick.cards ?? seat.hand).length === 0) return finishOwnHandPick(state, pending);
  if (asksSeat(state, pick.targetSeatId) && !state.probingTrigger && !state.unattended && !pick.auto) {
    // One question at a time. Online the next one waits (each player discards...); solo it is answered by itself.
    if (state.online && (state.pendingHandReveal || state.pendingScry)) return { ...state, pickQueue: [...(state.pickQueue ?? []), pick] };
    if (!state.pendingHandReveal) return { ...state, nextInstanceSeq: state.nextInstanceSeq + 1, pendingHandReveal: pending };
  }
  // Someone else's question stays open while this player answers by themselves.
  const open = state.pendingHandReveal && state.pendingHandReveal.targetSeatId !== pick.targetSeatId ? state.pendingHandReveal : null;
  const done = resolveOwnHandPick(open ? { ...state, pendingHandReveal: null } : state, pending, autoOwnPick(seat, pending));
  return open && !done.pendingHandReveal ? { ...done, pendingHandReveal: open } : done;
}

function resolveOwnHandPick(state: ArenaDuelState, rev: PendingHandReveal, index?: number | null): ArenaDuelState {
  const seat = state.seats[rev.targetSeatId];
  const picked = (rev.cards ?? seat.hand)[index ?? -1];
  if (rev.action === 'OWN_ZONE') return resolveZonePick(state, rev, picked);
  if (picked === undefined || index === null || index === undefined) return state;
  if (rev.cards) {
    const size = rev.pileSize ?? 0;
    const goes = (i: number) => (rev.action === 'OWN_PILE' ? i < size === index < size : i === index);
    const taken = rev.cards.filter((_, i) => goes(i));
    const what = rev.action === 'OWN_PILE' ? `ficou com ${cardNames(taken)}` : 'pôs uma carta na mão';
    return askOwnHandPick(
      {
        ...state,
        pendingHandReveal: null,
        seats: { ...state.seats, [rev.targetSeatId]: { ...seat, hand: [...seat.hand, ...taken] } },
        log: [...state.log, `🃏 ${rev.sourceCardName}: ${seat.name} ${what}.`],
      },
      { ...rev, cards: rev.cards.filter((_, i) => !goes(i)), remaining: (rev.remaining ?? 1) - 1 }
    );
  }
  const card = CARDS_BY_ID.get(extractCardId(picked));
  const hand = seat.hand.filter((_, i) => i !== index);
  const moved: ArenaSeatState =
    rev.action === 'OWN_DISCARD'
      ? { ...seat, hand, graveyard: [...seat.graveyard, extractCardId(picked)] }
      : { ...seat, hand, deck: rev.action === 'OWN_TO_TOP' ? [picked, ...seat.deck] : [...seat.deck, picked] };
  const type = card && (isPlaneswalkerCard(card) ? 'PLANESWALKER' : card.type);
  if (rev.action === 'OWN_DISCARD') state = noteEvent(state, { on: 'DISCARDS', seatId: rev.targetSeatId, cardId: extractCardId(picked) });
  const where = rev.action === 'OWN_DISCARD' ? 'descartou' : rev.action === 'OWN_TO_TOP' ? 'devolveu ao topo do grimório' : 'pôs no fundo do grimório';
  return askOwnHandPick(
    {
      ...state,
      pendingHandReveal: null,
      seats: { ...state.seats, [rev.targetSeatId]: moved },
      // What went back into the library is only for its owner to know.
      log: [...state.log, `🃏 ${rev.sourceCardName}: ${seat.name} ${where} ${rev.action === 'OWN_DISCARD' ? card?.name : 'uma carta'}.`],
    },
    {
      ...rev,
      remaining: (rev.remaining ?? 1) - 1,
      spiritTypes: rev.spiritTypes && type ? [...new Set([...rev.spiritTypes, type])] : rev.spiritTypes,
    }
  );
}

/** What a card just put onto the battlefield asks ("choose a color") outlives the pick that brought it. */
const entryQuestion = (state: ArenaDuelState): PendingHandReveal | null =>
  state.pendingScript && state.pendingHandReveal?.action === 'OWN_OPTION' ? state.pendingHandReveal : null;

function finishOwnHandPick(state: ArenaDuelState, rev: PendingHandReveal): ArenaDuelState {
  let next: ArenaDuelState = { ...state, pendingHandReveal: entryQuestion(state) };
  if (rev.action === 'OWN_ZONE' && rev.zone !== 'LOOKED') {
    return rev.zone === 'LIBRARY' && rev.to !== 'LIBRARY_TOP' ? shuffleLibrary(next, rev.targetSeatId) : next;
  }
  const left = [...(rev.cards ?? []), ...(rev.leftovers ?? [])];
  if (left.length > 0) {
    const seat = next.seats[rev.targetSeatId];
    const rest =
      rev.restTo === 'GRAVEYARD'
        ? { graveyard: [...seat.graveyard, ...left.map((id) => extractCardId(id))] }
        : { deck: [...seat.deck, ...shuffle(left)] };
    next = { ...next, seats: { ...next.seats, [rev.targetSeatId]: { ...seat, ...rest } } };
  }
  const spirit = parseOracleActionsFromText('Create a 1/1 white Spirit creature token with flying.');
  for (const _ of rev.spiritTypes ?? []) next = executeOracleActions(next, rev.targetSeatId, EMPTY_CARD, spirit, { labelPrefix: `[${rev.sourceCardName}]` });
  return next;
}

/** "Look at the top N cards, put M into your hand and the rest ..." and Fact or Fiction. */
function lookAtTop(state: ArenaDuelState, item: StackItem, card: CardDef, text: string): ArenaDuelState | null {
  const seatId = item.controller;
  const seat = state.seats[seatId];
  const piles = /reveal the top five cards of your library\. an opponent separates those cards into two piles\. put one pile into your hand and the other into your graveyard/i.test(text);
  const m = text.match(
    /look at the top (\w+) cards of your library(, where x is the amount of mana spent to cast this spell)?\. put (\w+) of them into your hand and the rest (on the bottom of your library|into your graveyard)/i
  );
  if (!piles && !m) return null;
  const flashback = item.exileOnLeave ? parseFlashbackCost(card) : null;
  const spent = flashback
    ? [...flashback.matchAll(/\{([^}]+)\}/g)].reduce((sum, [, symbol]) => sum + (Number(symbol) || (symbol === '0' ? 0 : 1)), 0)
    : card.cmc;
  const count = piles ? 5 : m![2] ? spent : (WORD_NUMBER[m![1].toLowerCase()] ?? 0);
  let cards = seat.deck.slice(0, count);
  const next: ArenaDuelState = { ...state, seats: { ...state.seats, [seatId]: { ...seat, deck: seat.deck.slice(count) } } };
  const base = { viewerSeatId: seatId, targetSeatId: seatId, sourceCardName: card.name };
  if (!piles) {
    return askOwnHandPick(next, {
      ...base,
      action: 'OWN_LOOKED',
      cards,
      remaining: WORD_NUMBER[m![3].toLowerCase()] ?? 1,
      restTo: /graveyard/i.test(m![4]) ? 'GRAVEYARD' : 'BOTTOM',
    });
  }
  // The opponent makes the piles as even as possible.
  const worth = cardWorth(seat);
  const halves: [string[], string[]] = [[], []];
  const total = [0, 0];
  for (const id of [...cards].sort((a, b) => worth(b) - worth(a))) {
    const side = total[0] <= total[1] ? 0 : 1;
    halves[side].push(id);
    total[side] += worth(id);
  }
  cards = [...halves[0], ...halves[1]];
  return askOwnHandPick(
    { ...next, log: [...next.log, `🃏 ${card.name}: ${seat.name} revelou ${cardNames(cards)}.`] },
    { ...base, action: 'OWN_PILE', cards, pileSize: halves[0].length, remaining: 1, restTo: 'GRAVEYARD' }
  );
}

/** Instants and sorceries with wording the generic parser cannot follow. `done` = fully resolved. */
function resolvePrintedSpell(state: ArenaDuelState, item: StackItem, card: CardDef): { state: ArenaDuelState; done: boolean } {
  const text = getFullOracleText(card);
  const seatId = item.controller;
  const x = item.xValue ?? 0;
  if (parseRevealUntil(text)) return { state: revealScript(state, seatId, text, card.name, item.target), done: true };

  if (EXILE_BY_VALUE.test(text)) {
    const target = item.target;
    return { state: target?.permanentId ? destroyPermanent(state, target.seatId, target.permanentId, card.name, true) : state, done: true };
  }

  if (card.rulesId === 'VANILLA_KEYWORDS') {
    const looked = lookAtTop(state, item, card, text);
    if (looked) return { state: looked, done: true };
    const draws = text.match(/(?:^|\n)target player draws (\w+) cards?\.$/im);
    if (draws) return { state: drawCards(state, seatId, WORD_NUMBER[draws[1].toLowerCase()] ?? 1), done: true };
  }

  const looked = drawThenPutBack(state, seatId, text, card.name);
  if (looked) return { state: looked, done: true };

  if (/^draw x cards, then discard x cards\. create a 1\/1 white spirit creature token with flying for each card type/i.test(text)) {
    return {
      state: askOwnHandPick(drawCards(state, seatId, x), {
        viewerSeatId: seatId,
        targetSeatId: seatId,
        sourceCardName: card.name,
        action: 'OWN_DISCARD',
        remaining: x,
        spiritTypes: [],
      }),
      done: true,
    };
  }

  // Martial Coup, White Sun's Twilight: the tokens come after, so they are not among the "other" creatures.
  if (x >= 5 && /if x is 5 or more, destroy all other creatures/i.test(text)) {
    let next = state;
    for (const sid of next.seatOrder) {
      for (const p of next.seats[sid].battlefield.filter((c) => isPermanentCurrentlyCreature(next, c))) {
        next = destroyPermanent(next, sid, p.instanceId, card.name);
      }
    }
    return { state: next, done: false };
  }
  return { state, done: false };
}

/** Jace, Multiverse Architect: attacking Jaces costs {2}, paid once; otherwise those attackers go for the player. */
function payToAttackPlaneswalkers(
  state: ArenaDuelState,
  attackers: ReadonlyArray<string>,
  targets: Record<string, string>,
  defenderSeatId: SeatId
): { state: ArenaDuelState; targets: Record<string, string>; notes: string[] } {
  const defender = state.seats[defenderSeatId];
  const toll = defender.battlefield
    .map((p) => getFullOracleText(getArenaPermanentCardDef(p) ?? EMPTY_CARD).match(/they may pay \{(\d+)\}\. if they don't, creatures they control can't attack (\w+?)s? you control this turn/i))
    .find((m) => m);
  if (!toll) return { state, targets, notes: [] };
  const guarded = new Set(
    defender.battlefield.filter((p) => getArenaPermanentCardDef(p)?.name.includes(toll[2])).map((p) => p.instanceId)
  );
  if (!attackers.some((id) => guarded.has(targets[id]))) return { state, targets, notes: [] };
  const seatId = state.activeSeatId;
  const cost = makeCostStub('planeswalker_toll', `{${toll[1]}}`);
  let paying = state;
  for (const source of state.seats[seatId].battlefield) {
    if (arenaCanPayMana(paying.seats[seatId].manaPool, cost, paying)) break;
    if (!attackers.includes(source.instanceId) && arenaCanTapMana(paying, source)) paying = arenaTapMana(paying, seatId, source.instanceId);
  }
  const pool = arenaCanPayMana(paying.seats[seatId].manaPool, cost, paying);
  if (pool) {
    return {
      state: { ...paying, seats: { ...paying.seats, [seatId]: { ...paying.seats[seatId], manaPool: pool } } },
      targets,
      notes: [`💰 ${state.seats[seatId].name} pagou {${toll[1]}} para poder atacar ${toll[2]}.`],
    };
  }
  return {
    state,
    targets: Object.fromEntries(Object.entries(targets).filter(([, id]) => !guarded.has(id))),
    notes: [`🛡️ ${state.seats[seatId].name} não pagou {${toll[1]}}: o ataque vai para ${defender.name}, não para ${toll[2]}.`],
  };
}

const ARCHON_TRIGGER =
  /enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life\. you draw a card and gain 3 life/i;

/** Archon of Cruelty: the opponent gives up what is worth least to them. */
function archonTrigger(state: ArenaDuelState, seatId: SeatId, card: CardDef, victimId: SeatId | undefined): ArenaDuelState {
  if (!victimId) return state;
  let next = state;
  const least = state.seats[victimId].battlefield
    .filter((p) => isPermanentCurrentlyCreature(state, p) || isPlaneswalkerCard(getArenaPermanentCardDef(p)))
    .sort((a, b) => permanentValue(state, a) - permanentValue(state, b))[0];
  if (least) next = killArenaCreature(next, victimId, least.instanceId, 'sacrifício', false, true, true);
  if (next.seats[victimId].hand.length > 0) {
    next = askOwnHandPick(next, {
      viewerSeatId: victimId,
      targetSeatId: victimId,
      sourceCardName: card.name,
      action: 'OWN_DISCARD',
      remaining: 1,
    });
  }
  next = applyHpDelta(next, victimId, -3, card.name);
  return applyHpDelta(drawCards(next, seatId, 1), seatId, 3, card.name);
}

/** Staff of the Storyteller: "whenever you create one or more creature tokens, put a story counter". */
function countCreatedTokens(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  let next = after;
  for (const sid of after.seatOrder) {
    const counting = after.seats[sid].battlefield.filter((p) => {
      const card = p.isToken ? undefined : getArenaPermanentCardDef(p);
      return card && /whenever you create one or more creature tokens, put an? \w+ counter on this/i.test(getFullOracleText(card));
    });
    if (counting.length === 0) continue;
    const known = new Set(before.seats[sid].battlefield.map((p) => p.instanceId));
    const made = after.seats[sid].battlefield.some(
      (p) => p.isToken && !known.has(p.instanceId) && isPermanentCurrentlyCreature(after, p)
    );
    if (made) for (const p of counting) next = addCounterToPermanent(next, sid, p.instanceId, { charge: 1 });
  }
  return next;
}
