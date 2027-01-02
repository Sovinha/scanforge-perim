import { CARDS_BY_ID } from './catalog';
import { manaFits, NOT_GENERIC, stiffMana, usableMana } from './manaOnly';
import { extractCardId, type DuelPhase } from './duelTypes';
import {
  makeAbilityCostCard,
  isManaScript,
  parseCardActivatedAbilities,
  getZoneAbilities,
  type ParsedActivatedAbility,
  permanentAbilities,
} from './activatedAbilities';
import {
  getPermanentSubtype,
  getVehicleCrewCost,
  parseClassLevels,
} from './permanentTypes';
import { hasFlashSpeed, isPureCounterspell, getFullOracleText, parseOracleActionsFromText } from './oracleEffects';
import type {
  ArenaDuelState,
  ArenaPermanent,
  SeatId,
} from './arenaDuel';
import {
  matchesPermFilter,
  arenaActivateCardAbility,
  getAbilityTargets,
  isLegalAbilityTarget,
  arenaActivateLoyalty,
  arenaAiAutoEquip,
  arenaAssignBlockers,
  arenaMeetsAbilityTiming,
  canUseLoyaltyNow,
  arenaAutoTapAll,
  arenaCanAttack,
  arenaCanBlock,
  commanderToCast,
  getPayHelper,
  arenaCanPayMana,
  getManaCostOptions,
  payManaCostOption,
  findCounterTarget,
  type ManaCostOption,
  arenaCanTapMana,
  arenaCastCommander,
  arenaCastFromGraveyard,
  cardFromZone,
  LIBRARY_TOP,
  zoneCastCost,
  arenaCastSpell,
  arenaCheckAiStackResponses,
  arenaChooseSmartBlockers,
  arenaCountArtifacts,
  arenaCrewVehicle,
  arenaDeclareAttackers,
  arenaGetEffectiveStats,
  arenaHasKeyword,
  getPlaneswalkerAbilities,
  arenaLevelUpClass,
  canCastSpellAtTarget,
  spellReachesOwnSide,
  getSpellAim,
  getArenaPermanentCardDef,
  arenaEndTurn,
  arenaPassTurn,
  arenaLandsAllowed,
  arenaAbilityTax,
  arenaForcedAttackers,
  arenaWardCost,
  applyTowerBlockEffects,
  NO_ABILITY_TAX,
  arenaPlayLand,
  arenaPushSpellToStack,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  arenaResolveWholeStack,
  arenaSpendMugic,
  arenaTapMana,
  getProducibleManaColors,
  manaColorsOf,
  lifeToPay,
  givesItself,
  manaGiven,
  manaLabel,
  manaPain,
  arenaPlayYardLand,
  canPlayYardLand,
  getManaFilter,
  coloredManaHurts,
  type ManaFilter,
  type ManaFilterUse,
  getArenaSpellTargetKind,
  getEnemySeatIds,
  getFlashbackCost,
  yardCastOptions,
  makeCostStub,
  isLegalRemovalTarget,
  isPermanentCurrentlyCreature,
  loyaltyAbilityHasTarget,
  arenaCastAdventurer,
  arenaUseHandPlay,
  waitsToTap,
  crewCost,
  beforeDamage,
  holdsCombatPlay,
  unblockedAttackers,
  entersWithoutTarget,
  getHandPlayCostCard,
  getEscapeCost,
  arenaUnlockRoom,
  hasCastCostChoice,
  getHandPlays,
  lockedDoors,
  hasFlashSpeedForSeat,
  hasFreerunningThisTurn,
  opponentLostLifeThisTurn,
  type ArenaTarget,
  type HandPlay,
  arenaBeginCombat,
  getSpellModeChoices,
  getSpellScript,
  castCostBlock,
  paysLifeX,
  getSpellTargets,
  arenaActivateZoneAbility,
  withX,
  zoneAbilityBlock,
} from './arenaDuel';
import { getCardScripts } from './cardScripts';
import { bestPick, pickScore } from './scriptRunner';
import { isPlaneswalkerCard } from './officialMtgRules';
import { parseUnearthCost } from './mtgAdvancedMechanics';
import { yardLands } from './tableRules';
import type { CardDef, ManaColor } from './types';

export type CombatEventType =
  | 'TAP_LAND'
  | 'CAST_SPELL'
  | 'SUMMON_COMMANDER'
  | 'DECLARE_ATTACKERS'
  | 'DECLARE_BLOCKERS'
  | 'STRIKE_DAMAGE'
  | 'TRIGGER_FIRED'
  | 'COUNTER_CHANGED'
  | 'SHIELD_ABSORB'
  | 'LIFE_CHANGE'
  | 'CMD_DAMAGE'
  | 'POISON_TICK'
  | 'ZONE_MOVE'
  | 'ELIMINATION'
  | 'PHASE_CHANGE'
  | 'ABILITY_ACTIVATED';

export interface CombatEvent {
  id: string;
  type: CombatEventType;
  seatId?: SeatId;
  targetSeatId?: SeatId;
  sourcePermId?: string;
  targetPermId?: string;
  cardId?: string;
  label: string;
  popupText?: string;
  value?: number;
  manaColor?: ManaColor;
  manaAmount?: number;
  phaseStep?: 'FIRST_STRIKE' | 'NORMAL';
  /** Phase active when the event was emitted (structured trace for deterministic log audits). */
  phase?: DuelPhase;
  /** Turn number active when the event was emitted (structured trace for deterministic log audits). */
  turn?: number;
  heavy?: boolean;
}

export type AnimationSpeed = '0.75x' | '1x' | '1.5x' | 'TURBO';

export interface AutomationPrefs {
  autoPassTurn: boolean;
  resolveAll: boolean;
  holdPriority: boolean;
  autoAbilities: boolean;
  speed: AnimationSpeed;
}

export const DEFAULT_AUTOMATION_PREFS: AutomationPrefs = {
  autoPassTurn: false,
  resolveAll: false,
  holdPriority: false,
  autoAbilities: false,
  speed: '1x',
};

export interface MatchHighlights {
  damageDealtByPlayer: number;
  damageTakenByPlayer: number;
  triggersFired: number;
  eliminations: number;
  spellsCastByPlayer: number;
  commandersCast: number;
  shieldsAbsorbed: number;
  lastRoundSummary: {
    turn: number;
    damageDealt: number;
    triggersFired: number;
    eliminations: number;
  } | null;
}

export function createInitialMatchHighlights(): MatchHighlights {
  return {
    damageDealtByPlayer: 0,
    damageTakenByPlayer: 0,
    triggersFired: 0,
    eliminations: 0,
    spellsCastByPlayer: 0,
    commandersCast: 0,
    shieldsAbsorbed: 0,
    lastRoundSummary: null,
  };
}

/**
 * Computes comfortable, readable animation duration for FX popups & ticker:
 * - 0.75x (Lento): ~850–1450ms (maximum readability)
 * - 1x (Normal): ~550–1050ms (smooth MTG Arena feel)
 * - 1.5x (Rápido): ~360–680ms
 * - TURBO: ~110–190ms
 */
export function getEventDurationMs(
  event: CombatEvent,
  speed: AnimationSpeed
): number {
  let base = 680;
  switch (event.type) {
    case 'TAP_LAND':
      base = 420;
      break;
    case 'PHASE_CHANGE':
      base = 540;
      break;
    case 'DECLARE_ATTACKERS':
    case 'DECLARE_BLOCKERS':
      base = 860;
      break;
    case 'STRIKE_DAMAGE':
      base = event.heavy ? 980 : 780;
      break;
    case 'SHIELD_ABSORB':
    case 'CMD_DAMAGE':
    case 'TRIGGER_FIRED':
      base = 880;
      break;
    case 'ABILITY_ACTIVATED':
      base = 720;
      break;
    case 'ELIMINATION':
    case 'SUMMON_COMMANDER':
      base = 1050;
      break;
    default:
      base = 660;
  }

  if (speed === 'TURBO') return Math.max(110, Math.round(base * 0.22));
  if (speed === '1.5x') return Math.max(260, Math.round(base * 0.65));
  if (speed === '0.75x') return Math.round(base * 1.38);
  return base;
}

export type AiTurnStage =
  | 'LAND'
  | 'CAST'
  | 'MUGIC'
  | 'DECLARE_ATTACK'
  | 'RESOLVE_COMBAT'
  | 'END_TURN';

export interface AiStepResult {
  nextState: ArenaDuelState;
  nextStage: AiTurnStage;
  castsDone: number;
  acted: boolean;
  actionLabel: string | null;
  spotlightCardId?: string;
  actorSeatId: SeatId;
  delayMs: number;
  waitingForPlayer?: boolean;
}

export function getAiStepDelayMs(
  stage: AiTurnStage,
  speed: AnimationSpeed
): number {
  const baseByStage: Record<AiTurnStage, number> = {
    LAND: 680,
    CAST: 1120,
    MUGIC: 920,
    DECLARE_ATTACK: 1180,
    RESOLVE_COMBAT: 1080,
    END_TURN: 620,
  };
  const base = baseByStage[stage];
  if (speed === 'TURBO') return 110;
  if (speed === '1.5x') return Math.round(base * 0.65);
  if (speed === '0.75x') return Math.round(base * 1.4);
  return base;
}

function getAiDamageSpellAmount(card: CardDef): number {
  if (card.rulesId === 'DEAL_3_ANY_TARGET' || card.rulesId === 'DAMAGE_3_CREATURE_OR_ARTIFACT') {
    return 3;
  }
  if (card.rulesId === 'TORCH_DEAL_2_OR_3') return 2;
  const actions = parseOracleActionsFromText(getFullOracleText(card));
  const dmg = actions.find((a) => a.kind === 'DEAL_DAMAGE');
  return dmg && dmg.kind === 'DEAL_DAMAGE' ? dmg.amount ?? 0 : 0;
}

/**
 * Chooses the target for a "damage to any target" spell: prefer killing a real
 * creature threat over burning the opponent's face, unless the damage is lethal.
 */
function chooseAiDamageSpellTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  primaryTargetSeat: SeatId,
  bestEnemyTarget: { seatId: SeatId; perm: ArenaPermanent } | undefined
): ArenaTarget | undefined {
  const faceTarget: ArenaTarget = { seatId: primaryTargetSeat };
  const amount = getAiDamageSpellAmount(card);
  const kind = getArenaSpellTargetKind(card, { rulesMode: state.rulesMode });
  if (amount <= 0) return undefined;
  const canHitPermanent =
    kind === 'ENEMY_CREATURE_OR_FACE' || kind === 'ENEMY_CREATURE_OR_ARTIFACT';
  if (!canHitPermanent) return undefined;
  if (state.seats[primaryTargetSeat].life <= amount) return faceTarget;
  if (!bestEnemyTarget) return faceTarget;

  const target = bestEnemyTarget.perm;
  const stats = arenaGetEffectiveStats(state, target);
  const isCreature = isPermanentCurrentlyCreature(state, target);
  const targetCard = getArenaPermanentCardDef(target);
  const isWalker = targetCard ? isPlaneswalkerCard(targetCard) : false;
  if (state.seats[bestEnemyTarget.seatId].life <= 0) return faceTarget;

  const finishesThreat = stats.toughness <= amount;
  const highThreat =
    isWalker ||
    (isCreature &&
      (stats.power >= 2 ||
        arenaHasKeyword(target, 'FLYING') ||
        arenaHasKeyword(target, 'DEATHTOUCH') ||
        arenaHasKeyword(target, 'LIFELINK')));
  if (finishesThreat && highThreat) {
    return { seatId: bestEnemyTarget.seatId, permanentId: target.instanceId };
  }
  // Chip a big unkillable threat only when it swings for real damage next turn.
  if (!finishesThreat && isCreature && stats.power >= amount + 1) {
    return { seatId: bestEnemyTarget.seatId, permanentId: target.instanceId };
  }
  return faceTarget;
}

/**
 * Picks a legal target for an AI spell. Handles burn heuristics, creature/artifact
 * removal, friendly-creature spells (pumps, blink) and general "any legal target"
 * fallbacks by validating candidates with `canCastSpellAtTarget`.
 */
function chooseAiSpellTarget(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  primaryTargetSeat: SeatId,
  bestEnemyTarget: { seatId: SeatId; perm: ArenaPermanent } | undefined
): ArenaTarget | undefined {
  const kind = getArenaSpellTargetKind(card, { rulesMode: state.rulesMode });
  if (kind === 'NONE') return undefined;
  if (kind === 'SCRIPT') {
    return bestPick(state, { seatId, card, permId: '', x: 3 }, { ...getSpellAim(card)!, ...(card.type === 'ENCHANTMENT' ? { optional: true } : {}) }, 0, getSpellScript(card)?.ops ?? []) ?? undefined;
  }
  if (kind === 'ENEMY_PLAYER') return { seatId: primaryTargetSeat };

  if (kind === 'ANY_CREATURE') {
    // The controller gets a new creature: trade away a token of ours, or their best creature.
    const token = state.seats[seatId].battlefield.find((p) => p.isToken && isPermanentCurrentlyCreature(state, p));
    const pick = token ? { seatId, permanentId: token.instanceId } : bestEnemyTarget && { seatId: bestEnemyTarget.seatId, permanentId: bestEnemyTarget.perm.instanceId };
    return pick && canCastSpellAtTarget(state, seatId, card, pick) ? pick : undefined;
  }

  if (kind === 'FRIENDLY_CREATURE') {
    const ownCreatures = state.seats[seatId].battlefield
      .filter((p) => isPermanentCurrentlyCreature(state, p))
      .sort(
        (a, b) =>
          arenaGetEffectiveStats(state, b).power - arenaGetEffectiveStats(state, a).power
      );
    const friendly = ownCreatures.find((p) =>
      canCastSpellAtTarget(state, seatId, card, { seatId, permanentId: p.instanceId })
    );
    return friendly ? { seatId, permanentId: friendly.instanceId } : undefined;
  }

  const burnTarget = chooseAiDamageSpellTarget(
    state,
    seatId,
    card,
    primaryTargetSeat,
    bestEnemyTarget
  );
  if (burnTarget) return burnTarget;

  if (
    bestEnemyTarget &&
    canCastSpellAtTarget(state, seatId, card, {
      seatId: bestEnemyTarget.seatId,
      permanentId: bestEnemyTarget.perm.instanceId,
    })
  ) {
    return { seatId: bestEnemyTarget.seatId, permanentId: bestEnemyTarget.perm.instanceId };
  }
  for (const eid of getEnemySeatIds(state, seatId)) {
    const eSeat = state.seats[eid];
    if (!eSeat || eSeat.eliminated) continue;
    for (const perm of eSeat.battlefield) {
      const candidate: ArenaTarget = { seatId: eid, permanentId: perm.instanceId };
      if (canCastSpellAtTarget(state, seatId, card, candidate)) return candidate;
    }
  }
  return undefined;
}

interface ScriptCast {
  target?: ArenaTarget;
  modeIndex?: number;
  /** Set for "pay X life". */
  xValue?: number;
  gain: number;
}

/** The best way to cast a spell read from its text, each option played out on a copy; null = not worth a card. */
function chooseScriptCast(state: ArenaDuelState, seatId: SeatId, handId: string, play?: HandPlay): ScriptCast | null {
  const card = CARDS_BY_ID.get(extractCardId(handId));
  const modes = card && getSpellScript(card) ? getSpellModeChoices(card) : [];
  if (!card) return null;
  const base = scorePosition(state, seatId);
  let best: ScriptCast | null = null;
  modes.forEach(({ counters }, modeIndex) => {
    const script = getSpellScript(card, modeIndex);
    if (counters || !script || !canCastSpellAtTarget(state, seatId, card, undefined, modeIndex)) return;
    const [wanted] = script.targets;
    const from = { seatId, card, permId: '', x: 3 };
    const targets: Array<ArenaTarget | undefined> =
      wanted && !wanted.optional
        ? getSpellTargets(state, seatId, card, modeIndex)
            .map((t) => ({ t, score: pickScore(state, from, wanted, 0, script.ops, t) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .map(({ t }) => t)
        : [undefined];
    const xs = paysLifeX(card) ? [1, 2, 3, 4, 5, 6, 7].filter((x) => x < state.seats[seatId].life - 2) : [undefined];
    for (const [target, xValue] of targets.flatMap((t) => xs.map((x) => [t, x] as const))) {
      const used = play ? arenaUseHandPlaySmart(state, seatId, handId, play, target, modeIndex, xValue) : arenaPushSpellToStackSmart(state, seatId, handId, target, modeIndex, xValue);
      if (used.stack.length <= state.stack.length) continue;
      const gain = scorePosition(arenaResolveWholeStack(used), seatId) - base;
      if (gain > (best?.gain ?? 0.2)) best = { target, modeIndex, xValue, gain };
    }
  });
  return best;
}

export interface LlmTurnGuidance {
  actionHint?:
    | 'AGGRESSIVE'
    | 'DEFENSIVE'
    | 'TEMPO'
    | 'HOLD_INTERACTION'
    | 'PASS';
  preferredCardName?: string;
  attackPlan?: 'ALL_IN' | 'SAFE_ONLY' | 'HOLD_BLOCKERS';
}

/** The land that helps most: a colour the hand asks for and the table does not make yet. */
function chooseLandToPlay(seat: ArenaDuelState['seats'][SeatId]): string | undefined {
  const cardOf = (id: string) => CARDS_BY_ID.get(extractCardId(id));
  const lands = seat.hand.filter((id) => cardOf(id)?.type === 'LAND');
  if (lands.length < 2) return lands[0];
  const sources: Record<string, number> = {};
  for (const perm of seat.battlefield) {
    const card = cardOf(perm.cardId);
    if (card?.type !== 'LAND') continue;
    for (const color of getProducibleManaColors(card)) sources[color] = (sources[color] ?? 0) + 1;
  }
  const manaNext = seat.battlefield.filter((p) => cardOf(p.cardId)?.type === 'LAND').length + 1;
  const need: Record<string, number> = {};
  for (const id of seat.hand) {
    const card = cardOf(id);
    if (!card || card.type === 'LAND') continue;
    // Cards castable soon weigh more than the ones still far away.
    const weight = card.cmc <= manaNext ? 3 : card.cmc <= manaNext + 2 ? 2 : 1;
    for (const color of new Set(card.colors)) {
      const pips = Math.max(1, card.manaCost.split(color).length - 1);
      if (color !== 'C' && (sources[color] ?? 0) < pips) need[color] = (need[color] ?? 0) + weight;
    }
  }
  const value = (id: string) => {
    const colors = getProducibleManaColors(cardOf(id)!);
    return colors.reduce((sum, c) => sum + (need[c] ?? 0), 0) + colors.length * 0.1;
  };
  return lands.reduce((best, id) => (value(id) > value(best) ? id : best));
}

/** What casting this now changes on the table, played out on a copy. */
function castGain(state: ArenaDuelState, seatId: SeatId, handId: string): number {
  const cast = arenaPushSpellToStackSmart(state, seatId, handId, undefined);
  return cast.stack.length > state.stack.length ? scorePosition(arenaResolveWholeStack(cast), seatId) - scorePosition(state, seatId) : 0;
}

function staysAfterCast(state: ArenaDuelState, seatId: SeatId, handId: string): boolean {
  const done = arenaResolveWholeStack(arenaPushSpellToStackSmart(state, seatId, handId, undefined));
  return done.seats[seatId].battlefield.some((p) => extractCardId(p.cardId) === extractCardId(handId));
}

/** A sweeper in the hand is worth more now than after our own commander is on the table. */
function sweepsFirst(state: ArenaDuelState, seatId: SeatId): boolean {
  const creatures = (s: ArenaDuelState) => getEnemySeatIds(state, seatId).reduce((n, sid) => n + s.seats[sid].battlefield.filter((p) => isPermanentCurrentlyCreature(s, p)).length, 0);
  const before = creatures(state);
  if (before < 2) return false;
  return state.seats[seatId].hand.some((hid) => {
    const card = CARDS_BY_ID.get(extractCardId(hid));
    if (!card || !getSpellScript(card) || !planSmartAutoTap(state, seatId, card, { excludeHandInstanceId: hid }).canAfford) return false;
    const plan = chooseScriptCast(state, seatId, hid);
    if (!plan || plan.gain < 4) return false;
    return creatures(arenaResolveWholeStack(arenaPushSpellToStackSmart(state, seatId, hid, plan.target, plan.modeIndex, plan.xValue))) <= before - 2;
  });
}

/** Tries a few attacks on a copy, blocks included, and weighs what comes back on the next turn. */
function planAttack(state: ArenaDuelState, seatId: SeatId, target: SeatId, ready: ReadonlyArray<ArenaPermanent>, usual: string[]): string[] {
  const outcome = (ids: string[]): number => {
    let after = state;
    if (ids.length > 0) {
      const declared = arenaDeclareAttackers(state, ids, target, chooseAiPlaneswalkerTargets(state, ids, target));
      if (declared === state) return -Infinity;
      const open = arenaResolveWholeStack(declared);
      after = open.phase === 'COMBAT_DECLARE_BLOCKERS' ? arenaResolveWholeStack(arenaResolveCombat(arenaAssignBlockers(open, arenaChooseSmartBlockers(open, target)))) : open;
    }
    if (after.winnerTeam) return scorePosition(after, seatId);
    const me = after.seats[seatId];
    const guards = me.battlefield.filter((p) => isPermanentCurrentlyCreature(after, p) && !p.tapped).length;
    const back = getEnemySeatIds(after, seatId)
      .flatMap((sid) => after.seats[sid].battlefield.filter((p) => isPermanentCurrentlyCreature(after, p)))
      .map((p) => arenaGetEffectiveStats(after, p).power)
      .sort((a, b) => b - a)
      .slice(guards)
      .reduce((n, power) => n + Math.max(0, power), 0);
    return scorePosition(after, seatId) - (back >= me.life ? 60 : back * 0.3);
  };
  const all = ready.map((p) => p.instanceId);
  let best = usual;
  let top = outcome(usual);
  const attempt = (ids: string[]) => {
    const value = outcome(ids);
    if (value > top) [best, top] = [ids, value];
  };
  attempt([]);
  attempt(all);
  // Then one creature in or out at a time, the few that matter most.
  for (const p of [...ready].sort((a, b) => arenaGetEffectiveStats(state, b).power - arenaGetEffectiveStats(state, a).power).slice(0, 6)) {
    attempt(best.includes(p.instanceId) ? best.filter((id) => id !== p.instanceId) : [...best, p.instanceId]);
  }
  return best;
}

/**
 * What a steady deck does before spending everything on its biggest card: a mana stone while something
 * in the hand is still too expensive and, from level 4 on, a spell that leaves the counterspell paid for.
 */
export function pickPlannedCast(state: ArenaDuelState, seatId: SeatId, castable: ReadonlyArray<string>): string | undefined {
  const seat = state.seats[seatId];
  const cardOf = (hid: string) => CARDS_BY_ID.get(extractCardId(hid))!;
  const sources = seat.battlefield.filter((p) => {
    const card = CARDS_BY_ID.get(extractCardId(p.cardId));
    return card && getProducibleManaColors(card).length > 0;
  }).length;
  const waiting = [...seat.hand.map(cardOf), ...(seat.commanderInZone && seat.commanderCardId ? [CARDS_BY_ID.get(seat.commanderCardId)!] : [])];
  if (waiting.some((c) => c && c.type !== 'LAND' && c.cmc > sources)) {
    const stone = castable
      .filter((hid) => cardOf(hid).type === 'ARTIFACT' && cardOf(hid).cmc <= 3 && getProducibleManaColors(cardOf(hid)).length > 0)
      .sort((a, b) => cardOf(a).cmc - cardOf(b).cmc)[0];
    if (stone) return stone;
  }
  if (state.difficulty < 4) return undefined;
  const answer = seat.hand.map(cardOf).filter((c) => c && isPureCounterspell(c)).sort((a, b) => a.cmc - b.cmc)[0];
  if (!answer) return undefined;
  return castable
    .filter((hid) => !isPureCounterspell(cardOf(hid)))
    .sort((a, b) => cardOf(b).cmc - cardOf(a).cmc)
    .find((hid) => planSmartAutoTap(state, seatId, cardOf(hid), { excludeHandInstanceId: hid, extraGeneric: answer.cmc + (/\{X\}/i.test(cardOf(hid).manaCost) ? 2 : 0) }).canAfford);
}

/** The strongest enemy board could take half of this player's life or more: its creatures should stay untapped. */
function needsBlockers(state: ArenaDuelState, seatId: SeatId): boolean {
  const me = state.seats[seatId];
  return Object.values(state.seats).some(
    (foe) =>
      foe.teamId !== me.teamId &&
      !foe.eliminated &&
      foe.battlefield.reduce((sum, p) => sum + (isPermanentCurrentlyCreature(state, p) ? Math.max(0, arenaGetEffectiveStats(state, p).power) : 0), 0) * 2 >= me.life
  );
}

/**
 * Executes ONE visible, readable step of the active AI seat's turn so the player
 * can clearly watch every land drop, spell cast, Mugic, attack declaration, and
 * combat resolution — pausing automatically for official MTG Arena priority windows
 * (Declaring Blockers & casting Instant responses on A Pilha or during Combat).
 */
export function arenaExecuteSingleAiStep(
  state: ArenaDuelState,
  stage: AiTurnStage,
  castsDone: number,
  speed: AnimationSpeed = '1x',
  holdPriority = false,
  llmGuidance?: LlmTurnGuidance | null
): AiStepResult {
  const seatId = state.activeSeatId;
  const seat = state.seats[seatId];

  if (state.winnerTeam || !seat || seat.isHuman) {
    return {
      nextState: state,
      nextStage: 'LAND',
      castsDone: 0,
      acted: false,
      actionLabel: null,
      actorSeatId: seatId,
      delayMs: 0,
    };
  }

  // If the active seat was eliminated on its own draw/upkeep step (e.g. Sheoldred), pass immediately!
  if (seat.eliminated) {
    const passed = arenaPassTurn(state);
    return {
      nextState: passed,
      nextStage: 'LAND',
      castsDone: 0,
      acted: true,
      actionLabel: `Turno ${passed.turn} · Vez de ${passed.seats[passed.activeSeatId]?.name}`,
      actorSeatId: passed.activeSeatId,
      delayMs: getAiStepDelayMs('END_TURN', speed),
    };
  }

  // Official MTG Rule: Wait until A Pilha (The Stack) is empty before acting further!
  if (state.stack.length > 0) {
    return {
      nextState: state,
      nextStage: stage,
      castsDone,
      acted: false,
      actionLabel: null,
      actorSeatId: seatId,
      delayMs: 0,
      waitingForPlayer: true,
    };
  }

  // Stage 1: Play 1 Land
  if (stage === 'LAND') {
    const inHand = seat.landsPlayedThisTurn < arenaLandsAllowed(state, seatId) ? chooseLandToPlay(seat) : undefined;
    const land = inHand ?? yardLands(state, seatId).find((id) => canPlayYardLand(state, seatId, id));
    if (land) {
      const cardId = extractCardId(land);
      const card = CARDS_BY_ID.get(cardId);
      const next = inHand ? arenaPlayLand(state, seatId, inHand) : arenaPlayYardLand(state, seatId, land);
      return {
        nextState: next,
        nextStage: 'CAST',
        castsDone: 0,
        acted: true,
        actionLabel: `${seat.name} baixou ${card?.name ?? 'Terreno'}`,
        spotlightCardId: cardId,
        actorSeatId: seatId,
        delayMs: getAiStepDelayMs('LAND', speed),
      };
    }
    return arenaExecuteSingleAiStep(
      state,
      'CAST',
      0,
      speed,
      holdPriority,
      llmGuidance
    );
  }

  // Stage 2: Cast ONE Commander or Spell per step (pushed onto A Pilha for real Instant responses!)
  if (stage === 'CAST') {
    const maxCasts = state.difficulty === 1 ? 1 : state.difficulty <= 3 ? 2 : 5;
    if (castsDone < maxCasts) {
      const working = state;

      // 2a. Cast Commander from COM if affordable
      const cmdId = working.seats[seatId].commanderCardId ?? undefined;
      const cmdCard = cmdId ? CARDS_BY_ID.get(cmdId) : undefined;
      if (
        cmdCard &&
        !(state.difficulty >= 4 && sweepsFirst(working, seatId)) &&
        working.seats[seatId].commanderInZone &&
        working.activeSeatId === seatId &&
        (working.phase === 'MAIN_1' || working.phase === 'MAIN_2') &&
        planSmartAutoTap(working, seatId, cmdCard, {
          extraGeneric: working.seats[seatId].commanderTax,
        }).canAfford
      ) {
        const next = arenaCastCommanderSmart(working, seatId);
        return {
          nextState: next,
          nextStage: 'CAST',
          castsDone: castsDone + 1,
          acted: true,
          actionLabel: `👑 ${seat.name} conjurou Comandante ${cmdCard?.name ?? ''}!`,
          spotlightCardId: cmdId,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('CAST', speed),
        };
      }

      const adventure = state.difficulty >= 2 ? chooseAiAdventure(working, seatId) : undefined;
      if (adventure) {
        return {
          nextState: adventure.next,
          nextStage: 'CAST',
          castsDone: castsDone + 1,
          acted: true,
          actionLabel: `${seat.name} conjurou ${adventure.card.name}!`,
          spotlightCardId: adventure.card.id,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('CAST', speed),
        };
      }

      const fromZone = state.difficulty >= 2 ? chooseAiZoneAbility(working, seatId) : undefined;
      if (fromZone) {
        return {
          nextState: fromZone.next,
          nextStage: 'CAST',
          castsDone: castsDone + 1,
          acted: true,
          actionLabel: `${seat.name} usou ${fromZone.card.name}!`,
          spotlightCardId: fromZone.card.id,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('CAST', speed),
        };
      }

      // 2b. Cast ONE affordable spell from hand onto A Pilha (Stack)
      const enemies = getEnemySeatIds(working, seatId);
      if (enemies.length > 0) {
        const primaryTargetSeat = [...enemies].sort(
          (a, b) => working.seats[a].life - working.seats[b].life
        )[0];

        const allEnemyCreatures = enemies.flatMap((eid) =>
          working.seats[eid].battlefield
            .filter(
              (p) =>
                isPermanentCurrentlyCreature(working, p) ||
                isPlaneswalkerCard(CARDS_BY_ID.get(extractCardId(p.cardId))) ||
                CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'ARTIFACT'
            )
            .map((perm) => ({ seatId: eid, perm }))
        );

        const isCreatureOnlyRemoval = (rulesId: string, cardId?: string) =>
          rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE' ||
          rulesId === 'DESTROY_CREATURE_CMC_2_OR_4' ||
          rulesId === 'DESTROY_TARGET_CREATURE' ||
          rulesId === 'BITTER_TRIUMPH_DESTROY' ||
          rulesId === 'DAMAGE_3_CREATURE_OR_ARTIFACT' ||
          (working.rulesMode === 'OFFICIAL_MTG' && cardId === 'torch-the-tower');

        const planned = new Map<string, ScriptCast>();
        const castableCandidates = working.seats[seatId].hand.filter((hid) => {
          const c = CARDS_BY_ID.get(extractCardId(hid));
          if (!c || c.type === 'LAND') return false;
          if (getSpellScript(c)) {
            if (/\{X\}/i.test(c.manaCost) && !planSmartAutoTap(working, seatId, c, { excludeHandInstanceId: hid, extraGeneric: 2 }).canAfford) return false;
            const plan = chooseScriptCast(working, seatId, hid);
            if (plan) planned.set(hid, plan);
            return plan !== null;
          }
          if (c.rulesId === 'COUNTER_TARGET_SPELL' && !findCounterTarget(working, seatId, c)) {
            return false;
          }
          // Never try to cast a spell that has no legal target on the current board
          if (!canCastSpellAtTarget(working, seatId, c)) {
            return false;
          }
          // An Aura that helps isn't given to a rival, nor one that harms kept at home.
          if (getSpellAim(c) && !chooseAiSpellTarget(working, seatId, c, seatId, undefined)) return false;
          // Nor a removal spell when only our own creatures could take it.
          const kind = getArenaSpellTargetKind(c, { rulesMode: working.rulesMode });
          if (kind !== 'ENEMY_CREATURE_OR_FACE' && spellReachesOwnSide(c, kind) && !chooseAiSpellTarget(working, seatId, c, getEnemySeatIds(working, seatId)[0], undefined)) return false;
          // Paid on the way in (Mox Diamond): without that it goes straight to the graveyard.
          if (getCardScripts(c).entryToll && !staysAfterCast(working, seatId, hid)) return false;
          // "When this enters, ... target" with nothing to aim at is a wasted card.
          if (c.type !== 'CREATURE' && entersWithoutTarget(working, seatId, c)) return false;
          // Non-suicidal AI: never pay 3 life for Bitter Triumph if life <= 3!
          if (c.rulesId === 'BITTER_TRIUMPH_DESTROY' && working.seats[seatId].life <= 3) {
            return false;
          }
          // Deadly Precision mandatory additional cost: requires creature/artifact to sacrifice in OFFICIAL_MTG
          if (c.id === 'deadly-precision' && working.rulesMode === 'OFFICIAL_MTG') {
            const hasSac = working.seats[seatId].battlefield.some((p) => {
              const d = CARDS_BY_ID.get(extractCardId(p.cardId));
              return d?.type === 'ARTIFACT' || isPermanentCurrentlyCreature(working, p);
            });
            if (!hasSac) return false;
          }
          if (isCreatureOnlyRemoval(c.rulesId, c.id)) {
            const hasLegal = allEnemyCreatures.some(({ perm }) => {
              const tDef = CARDS_BY_ID.get(extractCardId(perm.cardId));
              if (!tDef) return false;
              return isLegalRemovalTarget(c, tDef, {
                revoltActive: Boolean(working.turnFlags.revoltActiveThisTurn),
                targetIsCurrentlyCreature: isPermanentCurrentlyCreature(working, perm),
                targetIsPlaneswalker: isPlaneswalkerCard(tDef),
              });
            });
            if (!hasLegal) return false;
          }
          return planSmartAutoTap(working, seatId, c, {
            excludeHandInstanceId: hid,
            // X = 0 is almost always a wasted card.
            extraGeneric: /\{X\}/i.test(c.manaCost) ? 2 : 0,
          }).canAfford;
        });

        let castable: string | undefined;
        if (castableCandidates.length > 0) {
          // 1. Follow DeepSeek / LLM preferred card choice when legal & affordable
          if (llmGuidance?.preferredCardName) {
            const targetName = llmGuidance.preferredCardName.toLowerCase();
            castable = castableCandidates.find((hid) => {
              const c = CARDS_BY_ID.get(extractCardId(hid));
              return c?.name.toLowerCase() === targetName;
            });
          }

          // 2. If holding interaction (4★+), prefer casting permanents/sorceries over holding instants
          if (
            !castable &&
            llmGuidance?.actionHint === 'HOLD_INTERACTION' &&
            state.difficulty >= 4
          ) {
            castable = castableCandidates.find((hid) => {
              const c = CARDS_BY_ID.get(extractCardId(hid));
              return c && c.type !== 'INSTANT';
            });
          }

          // 3. Otherwise, at 3★+, play highest-impact / highest-CMC card on curve
          if (!castable) {
            if (state.difficulty >= 3) {
              const gains = new Map(state.difficulty >= 4 ? castableCandidates.map((hid) => [hid, planned.get(hid)?.gain ?? castGain(working, seatId, hid)]) : []);
              castable = pickPlannedCast(working, seatId, castableCandidates) ?? [...castableCandidates].sort((a, b) => {
                // The strongest play for this table, not just the most expensive one.
                const better = (gains.get(b) ?? 0) - (gains.get(a) ?? 0);
                if (better !== 0) return better;
                const ca = CARDS_BY_ID.get(extractCardId(a));
                const cb = CARDS_BY_ID.get(extractCardId(b));
                return (cb?.cmc ?? 0) - (ca?.cmc ?? 0);
              })[0];
            } else {
              castable = castableCandidates[0];
            }
          }
        }

        if (castable) {
          const cardId = extractCardId(castable);
          const card = CARDS_BY_ID.get(cardId)!;
          // Pick the highest-threat enemy creature across ALL opponents for targeted removal
          const legalTargetsForCard = isCreatureOnlyRemoval(card.rulesId, card.id)
            ? allEnemyCreatures.filter(({ perm }) => {
                const tDef = CARDS_BY_ID.get(extractCardId(perm.cardId));
                if (!tDef) return false;
                return isLegalRemovalTarget(card, tDef, {
                  revoltActive: Boolean(working.turnFlags.revoltActiveThisTurn),
                  targetIsCurrentlyCreature: isPermanentCurrentlyCreature(working, perm),
                  targetIsPlaneswalker: isPlaneswalkerCard(tDef),
                });
              })
            : allEnemyCreatures;
          const bestEnemyTarget =
            legalTargetsForCard.length > 0
              ? [...legalTargetsForCard].sort((x, y) => {
                  const sa = arenaGetEffectiveStats(working, x.perm);
                  const sb = arenaGetEffectiveStats(working, y.perm);
                  const bonusA =
                    (arenaHasKeyword(x.perm, 'FLYING') ? 2 : 0) +
                    (arenaHasKeyword(x.perm, 'DEATHTOUCH') ? 2 : 0) +
                    (arenaHasKeyword(x.perm, 'LIFELINK') ? 1 : 0);
                  const bonusB =
                    (arenaHasKeyword(y.perm, 'FLYING') ? 2 : 0) +
                    (arenaHasKeyword(y.perm, 'DEATHTOUCH') ? 2 : 0) +
                    (arenaHasKeyword(y.perm, 'LIFELINK') ? 1 : 0);
                  return (
                    sb.power * 2 +
                    sb.toughness +
                    bonusB -
                    (sa.power * 2 + sa.toughness + bonusA)
                  );
                })[0]
              : undefined;
          const needsCreatureTarget = isCreatureOnlyRemoval(card.rulesId, card.id);
          const plan = planned.get(castable);
          const chosenTarget: ArenaTarget | undefined = plan
            ? plan.target
            : needsCreatureTarget && bestEnemyTarget
            ? { seatId: bestEnemyTarget.seatId, permanentId: bestEnemyTarget.perm.instanceId }
            : chooseAiSpellTarget(working, seatId, card, primaryTargetSeat, bestEnemyTarget) ??
              { seatId: primaryTargetSeat };
          // Reinforced when there is mana for it; replicated as many times as it can pay.
          const kick = getHandPlays(working, seatId, castable).findLast((p) => p.kind === 'KICKER' || (p.kind === 'REPLICATE' && !getHandPlayBlock(working, seatId, castable!, p)));
          const kicked =
            kick && !getHandPlayBlock(working, seatId, castable, kick)
              ? arenaUseHandPlaySmart(working, seatId, castable, kick, plan ? chosenTarget : undefined, plan?.modeIndex)
              : working;
          const updated = kicked !== working && kicked.stack.length > working.stack.length ? kicked : arenaPushSpellToStackSmart(working, seatId, castable, chosenTarget, plan?.modeIndex, plan?.xValue);
          if (updated !== working) {
            return {
              nextState: updated,
              nextStage: 'CAST',
              castsDone: castsDone + 1,
              acted: true,
              actionLabel: `${seat.name} conjurou ${card.name}!`,
              spotlightCardId: cardId,
              actorSeatId: seatId,
              delayMs: getAiStepDelayMs('CAST', speed),
            };
          }
        }
      }
    }
    return arenaExecuteSingleAiStep(
      state,
      'MUGIC',
      castsDone,
      speed,
      holdPriority,
      llmGuidance
    );
  }

  // Stage 3: Planeswalker Loyalty & Tactical Mugic
  if (stage === 'MUGIC') {
    // Official MTG Planeswalker Loyalty activation (once per turn in Main Phase)
    const readyPw = seat.battlefield.find(
      (p) =>
        (p.counters?.loyalty ?? 0) > 0 &&
        canUseLoyaltyNow(state, p)
    );
    if (readyPw) {
      const readyPwCard = CARDS_BY_ID.get(extractCardId(readyPw.cardId));
      const abilities = readyPwCard
        ? getPlaneswalkerAbilities(readyPwCard, state.rulesMode)
        : [];
      const loyaltyNow = readyPw.counters?.loyalty ?? 0;
      const affordableAbilities = abilities.filter(
        (ab) =>
          (ab.costDelta >= 0 || loyaltyNow >= Math.abs(ab.costDelta)) &&
          loyaltyAbilityHasTarget(state, seatId, readyPw.instanceId, ab.description)
      );
      const foes = getEnemySeatIds(state, seatId);
      const foeThreats = foes
        .flatMap((eid) => state.seats[eid].battlefield)
        .filter((p) => isPermanentCurrentlyCreature(state, p));
      const bigThreat = foeThreats.some((p) => arenaGetEffectiveStats(state, p).power >= 3);
      const myCreatures = seat.battlefield.filter((p) => isPermanentCurrentlyCreature(state, p));
      // Ultimates always; removal when there is a threat worth it; otherwise build loyalty.
      const scoreAbility = (delta: number, text: string) => {
        const t = text.toLowerCase();
        if (delta <= -6) return 100;
        if (/each player sacrifices/.test(t)) return foeThreats.length >= 2 && myCreatures.length === 0 ? 60 : -1;
        if (/fights/.test(t)) return bigThreat && myCreatures.length > 0 ? 50 : -1;
        if (/destroy|exile target|damage|prevent all damage/.test(t) && delta < 0) return bigThreat ? 60 : -1;
        if (/from your graveyard/.test(t)) return -1;
        if (delta < 0) return 5;
        // With loyalty to spare, a card or a creature is worth more than another point of it.
        if (loyaltyNow >= 8) return /create|draw/.test(t) ? 20 : 10;
        return 10 + delta;
      };
      const chosenAbility = affordableAbilities
        .map((ab) => ({ ab, score: scoreAbility(ab.costDelta, ab.description) }))
        .filter((x) => x.score >= 0)
        .sort((a, b) => b.score - a.score)[0]?.ab;
      const chosenMode = chosenAbility?.mode ?? 'PLUS_1';
      const activated = chosenAbility
        ? arenaActivateLoyalty(state, seatId, readyPw.instanceId, chosenMode)
        : state;
      if (activated !== state) {
        const pwName = readyPwCard?.name ?? 'Planeswalker';
        return {
          nextState: activated,
          nextStage: 'MUGIC',
          castsDone,
          acted: true,
          actionLabel: `🌟 ${seat.name} ativou ${chosenAbility?.costLabel ?? '+1'} de ${pwName}!`,
          spotlightCardId: readyPw.cardId,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('MUGIC', speed),
        };
      }
    }

    const enemiesNow = getEnemySeatIds(state, seatId);

    // AI Activated Abilities (pingers, pumpers, card draw, tokens, graveyard hate...)
    const abilitiesUsed = state.turnFlags.rivalAbilities ?? 0;
    if (state.difficulty >= 2 && enemiesNow.length > 0 && abilitiesUsed < RIVAL_ABILITIES_PER_TURN) {
      const enemyCreatures = enemiesNow.flatMap((eid) =>
        state.seats[eid].battlefield
          .filter(
            (p) =>
              isPermanentCurrentlyCreature(state, p) &&
              !arenaHasKeyword(p, 'hexproof')
          )
          .map((p) => ({ seatId: eid, perm: p }))
      );
      const byThreat = (
        a: { seatId: SeatId; perm: ArenaPermanent },
        b: { seatId: SeatId; perm: ArenaPermanent }
      ) => {
        const sa = arenaGetEffectiveStats(state, a.perm);
        const sb = arenaGetEffectiveStats(state, b.perm);
        return sb.power * 2 + sb.toughness - (sa.power * 2 + sa.toughness);
      };
      for (const perm of seat.battlefield) {
        const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
        if (!card || perm.isToken) continue;
        for (const ab of permanentAbilities(card, perm)) {
          // A land is worth its mana until there is something better to do with it.
          if (card.type === 'LAND' && (!['SCRIPT', 'DRAW_CARD', 'CREATE_TOKEN'].includes(ab.effectKind) || isManaScript(ab) || ab.cost?.sacrifice || ab.lifeCost >= seat.life / 4)) continue;
          if (ab.requiresSacrificeSelf || ab.effectKind === 'GAIN_KEYWORD_SELF') continue;
          // Strength for the turn is only worth buying for a creature about to attack.
          if (ab.effectKind === 'PUMP_SELF' && (!arenaCanAttack(perm, state) || perm.tempPowerMod >= 5)) continue;
          // Life pays for part of it: not when it could be the last of it.
          if (/\/P\}/i.test(ab.manaCost) && seat.life <= 8) continue;
          // Never tap a creature before attacking (keeps the AI's combat plan intact)
          if (ab.requiresTap && card.type === 'CREATURE' && arenaCanAttack(perm, state) && !makesTokens(ab)) continue;
          if (!arenaCanAffordActivatedAbility(state, seatId, perm, ab)) continue;
          let target: ArenaTarget | undefined;
          const legalCreatures = enemyCreatures.filter((e) =>
            isLegalAbilityTarget(state, seatId, card, ab, {
              seatId: e.seatId,
              permanentId: e.perm.instanceId,
            })
          );
          if (ab.targetMode === 'TARGET_CREATURE') {
            if (legalCreatures.length === 0) continue;
            const best = [...legalCreatures].sort(byThreat)[0];
            target = { seatId: best.seatId, permanentId: best.perm.instanceId };
          } else if (ab.targetMode === 'OWN_CREATURE_OR_PLANESWALKER') {
            // Only a token is worth trading for whatever comes next.
            const token = seat.battlefield.find(
              (p) => p.isToken && isLegalAbilityTarget(state, seatId, card, ab, { seatId, permanentId: p.instanceId })
            );
            if (!token) continue;
            target = { seatId, permanentId: token.instanceId };
          } else if (isManaScript(ab) && !ab.requiresTap) {
            // Rivals don't sacrifice or discard for mana they may not need.
            continue;
          } else if (ab.turnsUp) {
            // Being the real card again is always what the 2/2 was waiting for.
          } else if (ab.effectKind === 'SCRIPT') {
            const pick = bestScriptUse(state, seatId, card, perm, ab);
            if (!pick) continue;
            target = pick.target;
          } else if (ab.targetMode === 'ANY_TARGET') {
            const isDamage =
              ab.effectKind === 'DAMAGE_FIXED' ||
              ab.effectKind === 'DAMAGE_CREATURES_COUNT';
            if (!isDamage) continue;
            if (legalCreatures.length > 0) {
              const best = [...legalCreatures].sort(byThreat)[0];
              target = { seatId: best.seatId, permanentId: best.perm.instanceId };
            } else {
              const low = [...enemiesNow].sort(
                (a, b) => state.seats[a].life - state.seats[b].life
              )[0];
              target = { seatId: low };
            }
          }
          const activated = arenaActivateCardAbilitySmart(
            state,
            seatId,
            perm.instanceId,
            ab,
            target
          );
          // Giving up a creature or anything else has to be worth it.
          if (activated !== state && activated.seats[seatId].battlefield.length < seat.battlefield.length && scorePosition(arenaResolveWholeStack(activated), seatId) <= scorePosition(state, seatId)) continue;
          if (activated !== state) {
            return {
              nextState: { ...activated, turnFlags: { ...activated.turnFlags, rivalAbilities: abilitiesUsed + 1 } },
              nextStage: 'MUGIC',
              castsDone,
              acted: true,
              actionLabel: `⚡ ${seat.name} ativou ${card.name} (${ab.shortLabel})`,
              spotlightCardId: card.id,
              actorSeatId: seatId,
              delayMs: getAiStepDelayMs('MUGIC', speed),
            };
          }
        }
      }
    }

    if (
      state.rulesMode !== 'OFFICIAL_MTG' &&
      seat.mugicCharges > 0 &&
      enemiesNow.length > 0 &&
      state.difficulty >= 2
    ) {
      const lowTarget = [...enemiesNow].sort(
        (a, b) => state.seats[a].life - state.seats[b].life
      )[0];
      if (state.seats[lowTarget].life <= 2) {
        return {
          nextState: arenaSpendMugic(state, seatId, 'PING', { seatId: lowTarget }),
          nextStage: 'DECLARE_ATTACK',
          castsDone,
          acted: true,
          actionLabel: `🎵 ${seat.name} usou Mugic PING em ${state.seats[lowTarget].name}!`,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('MUGIC', speed),
        };
      }
      if (seat.life <= 10) {
        return {
          nextState: arenaSpendMugic(state, seatId, 'HEAL'),
          nextStage: 'DECLARE_ATTACK',
          castsDone,
          acted: true,
          actionLabel: `🎵 ${seat.name} usou Mugic HEAL (+3 HP)!`,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('MUGIC', speed),
        };
      }
      if (
        seat.battlefield.some((p) => arenaCanAttack(p, state)) &&
        seat.mugicCharges >= 2
      ) {
        const atkHost = seat.battlefield.find((p) => arenaCanAttack(p, state));
        if (atkHost) {
          return {
            nextState: arenaSpendMugic(state, seatId, 'PUMP', {
              seatId,
              permanentId: atkHost.instanceId,
            }),
            nextStage: 'DECLARE_ATTACK',
            castsDone,
            acted: true,
            actionLabel: `🎵 ${seat.name} fortaleceu criatura (+2/+2)!`,
            spotlightCardId: atkHost.cardId,
            actorSeatId: seatId,
            delayMs: getAiStepDelayMs('MUGIC', speed),
          };
        }
      }
    }
    return arenaExecuteSingleAiStep(
      state,
      'DECLARE_ATTACK',
      castsDone,
      speed,
      holdPriority,
      llmGuidance
    );
  }

  // Stage 4: Declare Attackers (visible pause BEFORE combat damage resolves!)
  if (stage === 'DECLARE_ATTACK') {
    // AI Automation: Level Up affordable Classes & Crew Vehicles before combat!
    let preCombatState = state;
    for (const perm of preCombatState.seats[seatId].battlefield) {
      const nextLvl = arenaGetNextClassLevel(preCombatState, seatId, perm);
      if (nextLvl?.canAfford) {
        preCombatState = arenaLevelUpClassSmart(preCombatState, seatId, perm.instanceId);
      }
    }
    // What is left of the mana opens a door.
    for (const perm of preCombatState.seats[seatId].battlefield) {
      if (preCombatState.stack.length === 0 && lockedDoors(perm.cardId).length > 0) preCombatState = [2, 1].reduce((s, door) => (s.stack.length > 0 ? s : arenaUnlockRoom(s, seatId, perm.instanceId, door)), preCombatState);
    }
    if (preCombatState.stack.length === 0) {
      const vehicle = preCombatState.seats[seatId].battlefield.find((perm) =>
        arenaCanCrewVehicle(preCombatState, seatId, perm)
      );
      if (vehicle) {
        preCombatState = arenaCrewVehicle(preCombatState, seatId, vehicle.instanceId);
      }
    }
    preCombatState = arenaAiAutoEquip(preCombatState, seatId);
    if (preCombatState.stack.length > 0) {
      const top = preCombatState.stack[preCombatState.stack.length - 1];
      return {
        nextState: preCombatState,
        nextStage: 'DECLARE_ATTACK',
        castsDone,
        acted: true,
        actionLabel: `⚡ ${seat.name}: ${top.description}`,
        spotlightCardId: top.cardId,
        actorSeatId: seatId,
        delayMs: getAiStepDelayMs('MUGIC', speed),
      };
    }
    // "At the beginning of combat on your turn": seen on the stack before the attack.
    const begun = arenaBeginCombat(preCombatState);
    if (begun !== preCombatState && begun.stack.length > 0) {
      const top = begun.stack[begun.stack.length - 1];
      return {
        nextState: begun,
        nextStage: 'DECLARE_ATTACK',
        castsDone,
        acted: true,
        actionLabel: `⚡ ${seat.name}: ${top.description}`,
        spotlightCardId: top.cardId,
        actorSeatId: seatId,
        delayMs: getAiStepDelayMs('MUGIC', speed),
      };
    }
    state = preCombatState;
    const activeSeatNow = state.seats[seatId];
    const enemiesCombat = getEnemySeatIds(state, seatId);
    if (enemiesCombat.length > 0) {
      // Brackets 1 and 2: the table stays alive instead of ganging up on whoever is behind.
      const gentle = state.difficulty <= 2 && state.mtgFormat === 'COMMANDER' ? -1 : 1;
      const targetDefSeat = [...enemiesCombat].sort(
        (a, b) => (state.seats[a].life - state.seats[b].life) * gentle
      )[0];
      const readyPerms = activeSeatNow.battlefield.filter(
        (p) =>
          arenaCanAttack(p, state) && arenaGetEffectiveStats(state, p).power > 0
      );
      const readyAttackers = readyPerms.map((p) => p.instanceId);

      // Smart MTG combat math guided by difficulty + DeepSeek attackPlan
      const defSeat = state.seats[targetDefSeat];
      const defUntappedBlockers = defSeat.battlefield.filter(
        (p) => !p.tapped && isPermanentCurrentlyCreature(state, p)
      );

      const effectivePlan =
        llmGuidance?.attackPlan ??
        (llmGuidance?.actionHint === 'DEFENSIVE' && seat.life <= 10
          ? 'HOLD_BLOCKERS'
          : state.difficulty >= 3
            ? 'SAFE_ONLY'
            : 'ALL_IN');

      // Check for guaranteed lethal (e.g. unblocked power >= defender life)
      const totalReadyPower = readyPerms.reduce(
        (sum, p) => sum + arenaGetEffectiveStats(state, p).power,
        0
      );
      const maxBlockableCount = defUntappedBlockers.length;
      const isLikelyLethal =
        maxBlockableCount === 0
          ? totalReadyPower >= defSeat.life
          : readyPerms.length > maxBlockableCount &&
            totalReadyPower - maxBlockableCount * 3 >= defSeat.life;

      let chosenAttackers: string[];
      if (state.difficulty === 1) {
        chosenAttackers = readyAttackers.slice(0, 1);
      } else if (isLikelyLethal || effectivePlan === 'ALL_IN') {
        chosenAttackers = readyAttackers;
      } else if (effectivePlan === 'HOLD_BLOCKERS') {
        // Only send Vigilance or unblockable/evasive attackers; keep blockers home
        chosenAttackers = readyPerms
          .filter((atk) => {
            if (arenaHasKeyword(atk, 'VIGILANCE')) return true;
            const legalBlockers = defUntappedBlockers.filter((blk) =>
              arenaCanBlock(blk, atk, state)
            );
            return legalBlockers.length === 0;
          })
          .map((p) => p.instanceId);
      } else {
        // SAFE_ONLY: attack when unblockable, Vigilance, Deathtouch, or favorable trade
        chosenAttackers = readyPerms
          .filter((atk) => {
            if (arenaHasKeyword(atk, 'VIGILANCE')) return true;
            const legalBlockers = defUntappedBlockers.filter((blk) =>
              arenaCanBlock(blk, atk, state)
            );
            if (legalBlockers.length === 0) return true;
            if (arenaHasKeyword(atk, 'DEATHTOUCH')) return true;
            const atkStats = arenaGetEffectiveStats(state, atk);
            const biggestBlockerPower = Math.max(
              ...legalBlockers.map(
                (b) => arenaGetEffectiveStats(state, b).power
              )
            );
            const biggestBlockerTough = Math.max(
              ...legalBlockers.map(
                (b) => arenaGetEffectiveStats(state, b).toughness
              )
            );
            // Safe if attacker survives biggest blocker OR trades up / kills it
            return (
              atkStats.toughness > biggestBlockerPower ||
              atkStats.power >= biggestBlockerTough
            );
          })
          .map((p) => p.instanceId);
      }

      if (state.difficulty >= 4 && !isLikelyLethal && !llmGuidance?.attackPlan) chosenAttackers = planAttack(state, seatId, targetDefSeat, readyPerms, chosenAttackers);

      if (chosenAttackers.length > 0 || arenaForcedAttackers(state, seatId) > 0) {
        const declared = arenaDeclareAttackers(
          state,
          chosenAttackers,
          targetDefSeat,
          chooseAiPlaneswalkerTargets(state, chosenAttackers, targetDefSeat)
        );
        const firstAtkPerm = seat.battlefield.find(
          (p) => p.instanceId === chosenAttackers[0]
        );
        const needsPlayerBlock =
          Boolean(declared.seats[targetDefSeat]?.isHuman) &&
          playerNeedsCombatResponse(declared, holdPriority);
        return {
          nextState: declared,
          nextStage: 'RESOLVE_COMBAT',
          castsDone,
          acted: true,
          waitingForPlayer: needsPlayerBlock,
          actionLabel: needsPlayerBlock
            ? `🛡️ ${seat.name} atacou você com ${chosenAttackers.length} criatura(s) — declare bloqueadores ou jogue Instantânea!`
            : `⚔️ ${seat.name} atacou ${state.seats[targetDefSeat].name} com ${chosenAttackers.length} criatura(s)!`,
          spotlightCardId: firstAtkPerm?.cardId,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('DECLARE_ATTACK', speed),
        };
      }
    }
    return arenaExecuteSingleAiStep(
      state,
      'END_TURN',
      castsDone,
      speed,
      holdPriority
    );
  }

  // Stage 5: Official MTG Priority Check for Player Blocking, else AI Smart Blockers & Resolve Combat
  if (stage === 'RESOLVE_COMBAT') {
    const defSeatId = state.combat.defenderSeatId;
    if (
      defSeatId &&
      state.seats[defSeatId]?.isHuman &&
      state.combat.attackers.length > 0 &&
      state.phase === 'COMBAT_DECLARE_BLOCKERS' &&
      playerNeedsCombatResponse(state, holdPriority)
    ) {
      return {
        nextState: state,
        nextStage: 'RESOLVE_COMBAT',
        castsDone,
        acted: false,
        waitingForPlayer: true,
        actionLabel:
          '🛡️ Declare seus bloqueadores ou jogue uma Mágica Instantânea!',
        actorSeatId: seatId,
        delayMs: 0,
      };
    }

    let next = state;
    if (defSeatId && state.combat.attackers.length > 0) {
      if (state.phase === 'COMBAT_DECLARE_BLOCKERS') {
        const blockers = state.seats[defSeatId]?.isHuman
          ? []
          : arenaChooseSmartBlockers(state, defSeatId);
        next = arenaAssignBlockers(state, blockers);
      }
      next = arenaResolveCombat(next);
    } else if (state.phase === 'COMBAT_DECLARE_BLOCKERS') {
      // Caltrops: every attacker died on the way, and the combat is over (CR 508.8).
      next = { ...state, phase: 'MAIN_2', combat: { ...state.combat, attackers: [], blockers: [] } };
    }
    return {
      nextState: next,
      // An additional combat phase sends the turn back to the main phase before attacking again.
      nextStage: !next.winnerTeam && next.phase === 'COMBAT_DECLARE_BLOCKERS' ? 'RESOLVE_COMBAT' : !next.winnerTeam && next.phase === 'MAIN_1' ? 'DECLARE_ATTACK' : 'END_TURN',
      castsDone,
      acted: true,
      actionLabel: `💥 Dano de combate resolvido!`,
      actorSeatId: seatId,
      delayMs: getAiStepDelayMs('RESOLVE_COMBAT', speed),
    };
  }

  // Post-combat Main 2: combat damage may have unlocked Spectacle or Freerunning spells.
  if (state.phase === 'MAIN_2' && castsDone < 5) {
    const post = chooseAiAdventure(state, seatId, true);
    if (post) {
      return {
        nextState: post.next,
        nextStage: 'END_TURN',
        castsDone: castsDone + 1,
        acted: true,
        actionLabel: `${seat.name} conjurou ${post.card.name}!`,
        spotlightCardId: post.card.id,
        actorSeatId: seatId,
        delayMs: getAiStepDelayMs('CAST', speed),
      };
    }
  }

  // Windbrisk Heights, Spinerock Knoll: what the combat did may open what was hidden.
  // Outlast creatures that didn't attack can safely grow with spare mana in Main 1/2.
  for (const perm of seat.battlefield) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!card) continue;
    for (const ab of permanentAbilities(card, perm)) {
      if (ab.outlast) {
        if (needsBlockers(state, seatId) || !arenaCanAffordActivatedAbility(state, seatId, perm, ab)) continue;
        return {
          nextState: arenaActivateCardAbilitySmart(state, seatId, perm.instanceId, ab),
          nextStage: 'END_TURN',
          castsDone,
          acted: true,
          actionLabel: `✨ ${seat.name} ativou Outlast de ${card.name}!`,
          spotlightCardId: perm.cardId,
          actorSeatId: seatId,
          delayMs: getAiStepDelayMs('MUGIC', speed),
        };
      }
      if (!perm.hidden?.length) continue;
      if (ab.effectKind !== 'SCRIPT' || ab.targetMode !== 'NONE' || !arenaCanAffordActivatedAbility(state, seatId, perm, ab) || !bestScriptUse(state, seatId, card, perm, ab)) continue;
      return {
        nextState: arenaActivateCardAbilitySmart(state, seatId, perm.instanceId, ab),
        nextStage: 'END_TURN',
        castsDone,
        acted: true,
        actionLabel: `✨ ${seat.name} usou ${card.name}!`,
        spotlightCardId: perm.cardId,
        actorSeatId: seatId,
        delayMs: getAiStepDelayMs('MUGIC', speed),
      };
    }
  }

  // Stage 6: End Turn & Pass to Next Seat
  const passed = arenaPassTurn(state);
  return {
    nextState: passed,
    nextStage: 'LAND',
    castsDone: 0,
    acted: true,
    actionLabel: `Turno ${passed.turn} · Vez de ${passed.seats[passed.activeSeatId]?.name}`,
    actorSeatId: seatId,
    delayMs: getAiStepDelayMs('END_TURN', speed),
  };
}

const ALL_MANA: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

interface ManaSourceCandidate {
  permId: string;
  colors: ManaColor[];
  amount: number;
  isCreature: boolean;
  preciousScore: number;
  /** Gone once used (Lotus Petal): the last thing to reach for. */
  once?: boolean;
}


function getPermanentManaOutput(
  state: ArenaDuelState,
  perm: ArenaPermanent,
  /** What it would pay for. */
  payee: CardDef
): { colors: ManaColor[]; amount: number; isCreature: boolean; once?: boolean } | null {
  if (!arenaCanTapMana(state, perm)) return null;
  if (perm.isToken && perm.cardId === 'token-land-any') {
    return { colors: ['W', 'U', 'B', 'R', 'G'], amount: 1, isCreature: false };
  }
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId)) ?? getArenaPermanentCardDef(perm);
  if (!card) return null;

  // Never auto-sacrifice Black Lotus during Smart Auto-Tap
  if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return null;

  // Signets and filter lands need mana to make mana: the planner looks at them apart.
  const produced = manaColorsOf(state, perm);
  // At 1 life the automatic tap never uses mana that deals damage.
  const onlyColorless = getManaFilter(card) || (state.seats[perm.controller].life <= 1 && coloredManaHurts(card));
  const colors = (onlyColorless ? produced.filter((c) => c === 'C') : produced).filter((c) => {
    const label = manaLabel(state, perm, c);
    return !label || (label.only !== NOT_GENERIC && (Boolean(label.free) || manaFits(state, label.only, payee, perm.controller)));
  });
  if (colors.length === 0) return null;
  const perCharge = /add[^.\n]*\{c\}[^.\n]*for each charge counter/i.test(getFullOracleText(card));
  if (perCharge && !(perm.counters?.charge > 0)) return null;
  // The least any of its colors gives: a plan never counts on mana that may not come.
  const least = Math.min(
    ...colors.map((c) => {
      const given = manaGiven(state, perm, c).filter((made) => made === c).length;
      const label = manaLabel(state, perm, c);
      return label?.free && !manaFits(state, label.only, payee, perm.controller) ? Math.min(given, label.free) : given;
    })
  );
  if (least <= 0) return null;
  const pain = manaPain(state, perm);
  if (pain > 0 && state.seats[perm.controller].life <= pain * 2) return null;

  return {
    colors,
    amount: card.rulesId === 'TAP_ADD_CC' ? Math.max(2, least) : perCharge ? perm.counters.charge : least,
    // Springleaf Drum also taps a creature, so it is as precious as a mana creature.
    isCreature: card.type === 'CREATURE' || card.id === 'springleaf-drum',
    once: !perm.isToken && givesItself(card) !== null,
  };
}

export interface SmartAutoTapChoice {
  permId: string;
  color: ManaColor;
  /** Signets and filter lands: the mana paid and made. */
  filter?: ManaFilterUse;
}

export interface SmartAutoTapPlan {
  canAfford: boolean;
  tapPermanentIds: string[];
  tapChoices: SmartAutoTapChoice[];
}

/**
 * Smart Auto-Tap / Mana Resolver (MTG Arena style):
 * Calculates the exact minimal set of untapped lands/artifacts/dorks needed to cast `card`,
 * supporting multi-color/dual/shock/surveil/any-color lands and prioritizing leaving
 * flexible & scarce colors open for OTHER cards in hand or the Commander.
 */
export function planSmartAutoTap(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  options?: { extraGeneric?: number; excludeHandInstanceId?: string }
): SmartAutoTapPlan {
  const plan = planTaps(state, seatId, card, options);
  if (plan.canAfford || !/\{[WUBRG]/.test(card.manaCost)) return plan;
  // Jegantha makes five colors at once, only for colored symbols: tapped first, the rest is planned around them.
  for (const perm of state.seats[seatId]?.battlefield ?? []) {
    if (perm.tapped || manaLabel(state, perm, 'W')?.only !== NOT_GENERIC) continue;
    const tapped = arenaTapMana(state, seatId, perm.instanceId);
    const rest = tapped === state ? plan : planSmartAutoTap(tapped, seatId, card, options);
    if (rest.canAfford) return { canAfford: true, tapPermanentIds: [perm.instanceId, ...rest.tapPermanentIds], tapChoices: [{ permId: perm.instanceId, color: 'W' }, ...rest.tapChoices] };
  }
  return plan;
}

function planTaps(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  options?: { extraGeneric?: number; excludeHandInstanceId?: string }
): SmartAutoTapPlan {
  const seat = state.seats[seatId];
  if (!seat) return { canAfford: false, tapPermanentIds: [], tapChoices: [] };
  const floating = usableMana(state, seat.manaPool, card, seatId).pool;

  const extraGeneric = options?.extraGeneric ?? 0;

  // Already payable with floating mana alone
  const costOptions = getManaCostOptions(card, state, extraGeneric, seatId).filter(
    (o) => o.life === 0 || seat.life > o.life
  );
  if (costOptions.some((o) => o.life === 0 && payManaCostOption(floating, o))) {
    return { canAfford: true, tapPermanentIds: [], tapChoices: [] };
  }

  // Compute how heavily each color is needed by OTHER cards in hand & Commander
  const handColorDemand: Record<ManaColor, number> = {
    W: 0,
    U: 0,
    B: 0,
    R: 0,
    G: 0,
    C: 0,
  };
  for (const hid of seat.hand) {
    if (hid === options?.excludeHandInstanceId) continue;
    const other = CARDS_BY_ID.get(extractCardId(hid));
    if (!other || other.type === 'LAND') continue;
    for (const raw of other.manaCost.match(/\{([^}]+)\}/g) ?? []) {
      const sym = raw.slice(1, -1).toUpperCase() as ManaColor;
      if (ALL_MANA.includes(sym)) handColorDemand[sym] += 1;
    }
  }
  if (seat.commanderInZone && seat.commanderCardId && seat.commanderCardId !== card.id) {
    const cmd = CARDS_BY_ID.get(seat.commanderCardId);
    if (cmd) {
      for (const raw of cmd.manaCost.match(/\{([^}]+)\}/g) ?? []) {
        const sym = raw.slice(1, -1).toUpperCase() as ManaColor;
        if (ALL_MANA.includes(sym)) handColorDemand[sym] += 0.6;
      }
    }
  }

  // Count how many untapped sources of each color exist (scarcity metric)
  const colorSupply: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const rawSources: ManaSourceCandidate[] = [];
  for (const perm of seat.battlefield) {
    const out = getPermanentManaOutput(state, perm, card);
    if (!out) continue;
    for (const c of out.colors) {
      colorSupply[c] += out.amount;
    }
    rawSources.push({
      permId: perm.instanceId,
      colors: out.colors,
      amount: out.amount,
      isCreature: out.isCreature,
      preciousScore: 0,
      once: out.once,
    });
  }

  // Convoke and Improvise: whatever isn't a mana source already can still help, lands first.
  const helper = getPayHelper(card);
  const helping = new Set<string>();
  for (const perm of helper ? seat.battlefield : []) {
    if (perm.tapped || rawSources.some((s) => s.permId === perm.instanceId)) continue;
    const def = getArenaPermanentCardDef(perm);
    const fits = helper === 'CONVOKE' ? isPermanentCurrentlyCreature(state, perm) : matchesPermFilter(state, seatId, perm, { types: ['artifact'], subtypes: [] });
    if (!fits) continue;
    helping.add(perm.instanceId);
    const own = helper === 'CONVOKE' ? (perm.tokenColors ?? def?.colors ?? []).filter((c) => c !== 'C') : [];
    rawSources.push({ permId: perm.instanceId, colors: [...own, 'C'], amount: 1, isCreature: true, preciousScore: 0 });
  }

  // Score each source: lower score = tap first!
  // Colorless (Sol Ring) is cheapest for generic; mono-color lands are tapped before flexible dual/any-color lands.
  for (const src of rawSources) {
    const maxScarcity = Math.max(
      0,
      ...src.colors.map((c) =>
        c === 'C' ? 0 : handColorDemand[c] / Math.max(1, colorSupply[c])
      )
    );
    const flexibilityPenalty = Math.max(0, src.colors.length - 1) * 3.5;
    const creaturePenalty = src.isCreature ? 2.5 : 0;
    src.preciousScore = maxScarcity * 10 + flexibilityPenalty + creaturePenalty + (helping.has(src.permId) ? 100 : 0) + (src.once ? 60 : 0);
  }

  // Same cost options the payment itself uses: mana-only ones come first, then life.
  for (const option of costOptions) {
    const plan = planForCostOption(option, floating, rawSources, colorSupply);
    if (!plan) continue;
    const simPool = { ...floating };
    for (const c of plan) {
      simPool[c.color] += rawSources.find((s) => s.permId === c.permId)?.amount ?? 0;
    }
    if (arenaCanPayMana(simPool, card, state, extraGeneric, seatId) === null) continue;
    return { canAfford: true, tapPermanentIds: plan.map((c) => c.permId), tapChoices: plan.map((c) => (helping.has(c.permId) ? { ...c, filter: { helps: true, out: [] } } : c)) };
  }

  const filters = seat.battlefield.flatMap((perm) => {
    const def = perm.tapped ? undefined : getArenaPermanentCardDef(perm);
    const filter = def && getManaFilter(def);
    return filter ? [{ permId: perm.instanceId, ...filter }] : [];
  });
  for (const option of filters.length > 0 ? costOptions : []) {
    const plan = planWithManaFilters(option, floating, rawSources, colorSupply, filters);
    if (plan) return { canAfford: true, tapPermanentIds: plan.map((c) => c.permId), tapChoices: plan };
  }
  return { canAfford: false, tapPermanentIds: [], tapChoices: [] };
}

type ManaFilterSource = ManaFilter & { permId: string };

/** Tries one Signet or filter land, then two, and so on, each fed by floating mana or an ordinary source. */
function planWithManaFilters(
  option: ManaCostOption,
  floating: Record<ManaColor, number>,
  sources: ManaSourceCandidate[],
  colorSupply: Record<ManaColor, number>,
  filters: ManaFilterSource[]
): SmartAutoTapChoice[] | null {
  interface Step {
    pool: Record<ManaColor, number>;
    sources: ManaSourceCandidate[];
    filters: ManaFilterSource[];
    done: SmartAutoTapChoice[];
  }
  const needed = option.generic + ALL_MANA.reduce((sum, c) => sum + option.colored[c], 0);
  const total = (step: Step) =>
    ALL_MANA.reduce((sum, c) => sum + step.pool[c], 0) + step.sources.reduce((sum, s) => sum + s.amount, 0) + step.filters.length;
  let level: Step[] = [{ pool: floating, sources: [...sources].sort((a, b) => a.preciousScore - b.preciousScore), filters, done: [] }];
  let budget = 600;
  while (level.length > 0) {
    const deeper: Step[] = [];
    for (const step of level) {
      if (total(step) < needed) continue;
      const seen = new Set<string>();
      for (const f of step.filters) {
        for (const pay of f.pays) {
          const feeder = step.pool[pay] > 0 ? undefined : step.sources.find((s) => s.permId !== f.permId && s.colors.includes(pay));
          if (!feeder && step.pool[pay] <= 0) continue;
          for (const out of f.outputs) {
            const key = `${pay}|${out}|${feeder?.permId ?? ''}`;
            if (seen.has(key)) continue;
            seen.add(key);
            if (--budget < 0) return null;
            const pool = { ...step.pool };
            pool[pay] += (feeder?.amount ?? 0) - 1;
            for (const c of out) pool[c] += 1;
            const next: Step = {
              pool,
              sources: step.sources.filter((s) => s !== feeder && s.permId !== f.permId),
              // A filter land tapped for {C} to feed another one is spent too.
              filters: step.filters.filter((x) => x !== f && x.permId !== feeder?.permId),
              done: [
                ...step.done,
                ...(feeder ? [{ permId: feeder.permId, color: pay }] : []),
                { permId: f.permId, color: out[0], filter: { pay, out } },
              ],
            };
            const rest = planForCostOption(option, pool, next.sources, colorSupply);
            if (rest) return [...next.done, ...rest];
            deeper.push(next);
          }
        }
      }
    }
    level = deeper;
  }
  return null;
}

function planForCostOption(
  { colored, generic }: ManaCostOption,
  floating: Record<ManaColor, number>,
  rawSources: ManaSourceCandidate[],
  colorSupply: Record<ManaColor, number>
): SmartAutoTapChoice[] | null {
  const simPool: Record<ManaColor, number> = { ...floating };
  const chosenChoices: SmartAutoTapChoice[] = [];
  const used = new Set<string>();

  // Phase 1: Satisfy colored mana requirements first (most constrained colors first)
  const coloredOrder = ALL_MANA.filter((c) => colored[c] > 0).sort(
    (a, b) => colorSupply[a] - colorSupply[b]
  );

  for (const color of coloredOrder) {
    const needed = colored[color];
    while (simPool[color] < needed) {
      const candidate = rawSources
        .filter((s) => !used.has(s.permId) && s.colors.includes(color))
        .sort(
          (a, b) =>
            a.colors.length - b.colors.length ||
            a.preciousScore - b.preciousScore ||
            a.amount - b.amount
        )[0];

      if (!candidate) {
        return null;
      }
      used.add(candidate.permId);
      chosenChoices.push({ permId: candidate.permId, color });
      simPool[color] += candidate.amount;
    }
  }

  // Phase 2: Check remaining generic deficit after paying colored costs
  let remainingGeneric = generic;
  const leftoverPool = { ...simPool };
  for (const c of ALL_MANA) {
    leftoverPool[c] = Math.max(0, leftoverPool[c] - colored[c] - stiffMana(floating, c, colored[c]));
  }
  const availableForGeneric = ALL_MANA.reduce((sum, c) => sum + leftoverPool[c], 0);
  remainingGeneric = Math.max(0, remainingGeneric - availableForGeneric);

  // Tap least-precious remaining sources (preferring exact amount / colorless first)
  while (remainingGeneric > 0) {
    const candidates = rawSources
      .filter((s) => !used.has(s.permId))
      .sort((a, b) => {
        const wasteA = a.amount > remainingGeneric ? 4 : 0;
        const wasteB = b.amount > remainingGeneric ? 4 : 0;
        return a.preciousScore + wasteA - (b.preciousScore + wasteB);
      });

    const pick = candidates[0];
    if (!pick) {
      return null;
    }
    const chosenColor = pick.colors[0] ?? 'C';
    used.add(pick.permId);
    chosenChoices.push({ permId: pick.permId, color: chosenColor });
    simPool[chosenColor] += pick.amount;
    remainingGeneric = Math.max(0, remainingGeneric - pick.amount);
  }

  return chosenChoices;
}

export function arenaCanAffordWithAutoTap(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  options?: { extraGeneric?: number; excludeHandInstanceId?: string }
): boolean {
  if (!card.manaCost && card.type !== 'LAND') return false;
  return planSmartAutoTap(state, seatId, card, options).canAfford;
}

/**
 * Checks whether the human PLAYER currently has any meaningful action in their turn/phase.
 * Used by Smart Priority / Auto-Pass to skip empty windows without missing real plays.
 */
export function hasUsefulPlayerAction(state: ArenaDuelState): boolean {
  if (
    state.winnerTeam ||
    state.coinFlip.status !== 'DONE' ||
    state.mulligan.status !== 'DONE'
  ) {
    return false;
  }
  if (state.activeSeatId !== 'PLAYER') return false;
  const p = state.seats.PLAYER;
  if (!p || p.eliminated) return false;

  if (state.phase === 'COMBAT_DECLARE_ATTACKERS') {
    return p.battlefield.some((perm) => arenaCanAttack(perm, state));
  }

  if (state.phase === 'COMBAT_DAMAGE') {
    return true;
  }

  if (state.phase === 'MAIN_1' || state.phase === 'MAIN_2') {
    // Can drop a land?
    if (
      p.landsPlayedThisTurn < arenaLandsAllowed(state, 'PLAYER') &&
      p.hand.some((h) => CARDS_BY_ID.get(extractCardId(h))?.type === 'LAND')
    ) {
      return true;
    }
    // Can cast any spell in hand with Smart Auto-Tap?
    for (const h of p.hand) {
      const c = CARDS_BY_ID.get(extractCardId(h));
      if (!c || c.type === 'LAND') continue;
      if (arenaCanAffordWithAutoTap(state, 'PLAYER', c, { excludeHandInstanceId: h })) {
        return true;
      }
    }
    // A cheaper way of using a card, or a creature back from its Adventure?
    if (
      p.hand.some((h) => getHandPlays(state, 'PLAYER', h).some((play) => !getHandPlayBlock(state, 'PLAYER', h, play))) ||
      (p.adventureReady ?? []).some((id) => canCastAdventurer(state, 'PLAYER', id)) ||
      yardLands(state, 'PLAYER').some((id) => canPlayYardLand(state, 'PLAYER', id))
    ) {
      return true;
    }
    // Can cast Commander from COM with Smart Auto-Tap?
    if (canCastCommanderSmart(state, 'PLAYER')) return true;
    // In MAIN_1, having ready attackers is a useful action (entering Combat)
    if (state.phase === 'MAIN_1' && p.battlefield.some((perm) => arenaCanAttack(perm, state))) {
      return true;
    }
  }

  return false;
}

export type CombatOutcomeBadge =
  | 'SURVIVES'
  | 'TRADE'
  | 'DIES'
  | 'LETHAL'
  | 'SHIELD_SAVED';

export interface AttackerMatchupPreview {
  attackerId: string;
  attackerName: string;
  power: number;
  toughness: number;
  hasFirstStrike: boolean;
  outcome: CombatOutcomeBadge;
  blockerIds: string[];
  projectedPlayerDamage: number;
  isCommander: boolean;
  firstStrikeKill: boolean;
}

/**
 * 2-Step Combat Lethality Preview (Step 1: First Strike -> Step 2: Normal Damage):
 * Gives players instant MTG Arena style badges ("Sobrevive", "Troca", "Fatal", "Escudo")
 * before confirming attacks or resolving combat damage.
 */
export function previewCombatMatchups(
  state: ArenaDuelState,
  attackerIds: string[],
  defenderSeatId: SeatId,
  assignedBlockers?: Array<{ attackerId: string; blockerId: string }>
): AttackerMatchupPreview[] {
  const atkSeat = state.seats[state.activeSeatId];
  if (!atkSeat || !state.seats[defenderSeatId] || state.seats[defenderSeatId].eliminated) return [];

  // Blocks still being chosen already count what the table gives or takes from blockers.
  if (assignedBlockers && state.phase === 'COMBAT_DECLARE_BLOCKERS') state = applyTowerBlockEffects(state, assignedBlockers);
  const blockersList = assignedBlockers ?? state.combat.blockers;
  const defSeat = state.seats[defenderSeatId];
  const results: AttackerMatchupPreview[] = [];
  // Who really dies comes from the combat rules themselves (double strike, indestructible, gear...).
  const resolved =
    blockersList.length > 0
      ? arenaResolveCombat({
          ...state,
          combat: { ...state.combat, defenderSeatId, attackers: attackerIds, blockers: blockersList },
        })
      : null;
  const simulated = resolved && !resolved.winnerTeam && !resolved.seats[defenderSeatId].eliminated ? resolved : null;
  const survives = (seatId: SeatId, permId: string) =>
    Boolean(simulated?.seats[seatId].battlefield.some((p) => p.instanceId === permId));

  for (const aid of attackerIds) {
    const atk = atkSeat.battlefield.find((p) => p.instanceId === aid);
    if (!atk) continue;
    const card = getArenaPermanentCardDef(atk);
    const aSt = arenaGetEffectiveStats(state, atk);
    const aDouble = arenaHasKeyword(atk, 'double strike');
    const aFirst = aDouble || arenaHasKeyword(atk, 'first strike');
    const aTrample = arenaHasKeyword(atk, 'trample');
    const aDeathtouch = arenaHasKeyword(atk, 'deathtouch');
    const isCommander =
      Boolean(atk.isCommander);

    const myBlockers = blockersList
      .filter((b) => b.attackerId === aid)
      .map((b) => defSeat.battlefield.find((p) => p.instanceId === b.blockerId))
      .filter((p): p is ArenaPermanent => Boolean(p));

    if (myBlockers.length === 0) {
      const faceDamage = state.combat.planeswalkerTargets?.[aid]
        ? 0
        : Math.max(0, aSt.power) * (aDouble ? 2 : 1);
      const lethalToDef = faceDamage >= defSeat.life;
      results.push({
        attackerId: aid,
        attackerName: card?.name ?? atk.cardId,
        power: aSt.power,
        toughness: aSt.toughness,
        hasFirstStrike: aFirst,
        outcome: lethalToDef ? 'LETHAL' : 'SURVIVES',
        blockerIds: [],
        projectedPlayerDamage: faceDamage,
        isCommander,
        firstStrikeKill: false,
      });
      continue;
    }

    let remDmg = Math.max(0, aSt.power) * (aDouble ? 2 : 1);
    let dmgBack = 0;
    let hitByDeathtouch = false;
    let anyBlockerDies = false;
    let firstStrikeKill = false;

    for (const blk of myBlockers) {
      const bSt = arenaGetEffectiveStats(state, blk);
      const bFirst = arenaHasKeyword(blk, 'first strike');
      const bDeathtouch = arenaHasKeyword(blk, 'deathtouch');

      const needed = aDeathtouch ? 1 : bSt.toughness;
      const dealt = Math.min(remDmg, needed);
      remDmg -= dealt;

      const blkFatal = dealt > 0 && (aDeathtouch || dealt >= bSt.toughness);
      const blkShieldSaved = blkFatal && (blk.counters?.shield ?? 0) > 0;
      const blkDies = simulated
        ? !survives(defenderSeatId, blk.instanceId)
        : blkFatal && !blkShieldSaved;

      if (blkDies) {
        anyBlockerDies = true;
        if (aFirst && !bFirst) firstStrikeKill = true;
      }

      const strikesBack = !(aFirst && !bFirst && blkDies);
      if (strikesBack) {
        dmgBack += bSt.power;
        if (bDeathtouch && bSt.power > 0) hitByDeathtouch = true;
      }
    }

    const atkFatal = dmgBack > 0 && (hitByDeathtouch || dmgBack >= aSt.toughness);
    const atkShieldSaved = atkFatal && (atk.counters?.shield ?? 0) > 0;
    const atkDies = simulated
      ? !survives(state.activeSeatId, aid)
      : atkFatal && !atkShieldSaved;
    const trampleDmg = aTrample ? Math.max(0, remDmg) : 0;

    let outcome: CombatOutcomeBadge = 'SURVIVES';
    if (trampleDmg >= defSeat.life) {
      outcome = 'LETHAL';
    } else if (atkShieldSaved) {
      outcome = 'SHIELD_SAVED';
    } else if (atkDies && anyBlockerDies) {
      outcome = 'TRADE';
    } else if (atkDies) {
      outcome = 'DIES';
    } else {
      outcome = 'SURVIVES';
    }

    results.push({
      attackerId: aid,
      attackerName: card?.name ?? atk.cardId,
      power: aSt.power,
      toughness: aSt.toughness,
      hasFirstStrike: aFirst,
      outcome,
      blockerIds: myBlockers.map((b) => b.instanceId),
      projectedPlayerDamage: trampleDmg,
      isCommander,
      firstStrikeKill,
    });
  }

  return results;
}

/**
 * 1-Click MTG Arena Smart Spell Cast:
 * Runs Smart Auto-Tap to tap only the minimal required mana sources, then casts & resolves the spell.
 */
export function arenaCastSpellSmart(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string,
  target?: ArenaTarget
): ArenaDuelState {
  const card = CARDS_BY_ID.get(extractCardId(cardInstanceId));
  if (!card || card.type === 'LAND') return state;
  if (!canCastSpellAtTarget(state, seatId, card, target)) return state;
  if (/\{X\}/i.test(card.manaCost)) {
    const tapped = tapAllManaForXSpell(state, seatId);
    if (arenaCanPayMana(tapped.seats[seatId].manaPool, card, tapped, 0, seatId) === null) {
      return state;
    }
    return arenaCastSpell(tapped, seatId, cardInstanceId, target);
  }
  const plan = planSmartAutoTap(state, seatId, card, {
    excludeHandInstanceId: cardInstanceId,
  });
  if (!plan.canAfford) return state;

  let next = state;
  for (const step of plan.tapChoices) {
    next = arenaTapMana(next, seatId, step.permId, step.color, step.filter);
  }
  return arenaCastSpell(next, seatId, cardInstanceId, target);
}

/**
 * Taps every available mana source (lands, rocks and mana creatures) to maximize
 * the X value of an X spell. Returns null when the base cost is still unpayable.
 */
function tapAllManaForXSpell(
  state: ArenaDuelState,
  seatId: SeatId
): ArenaDuelState {
  let next = arenaAutoTapAll(state, seatId);
  for (const perm of next.seats[seatId].battlefield) {
    if (arenaCanTapMana(next, perm)) {
      next = arenaTapMana(next, seatId, perm.instanceId);
    }
  }
  return next;
}

/**
 * 1-Click MTG Arena Stack Cast (for interactive visual Stack LIFO resolution):
 * Automatically taps minimal mana and puts the spell on `state.stack` so the player
 * sees it enter A Pilha (allowing Instant/Counterspell responses or automatic LIFO resolution).
 */
/**
 * Sends just enough attackers at the best planeswalker it can finish off this combat, unless the
 * whole attack could already be lethal for the defending player.
 */
function chooseAiPlaneswalkerTargets(
  state: ArenaDuelState,
  attackerIds: string[],
  defenderSeatId: SeatId
): Record<string, string> | undefined {
  const defender = state.seats[defenderSeatId];
  const attackers = state.seats[state.activeSeatId].battlefield
    .filter((p) => attackerIds.includes(p.instanceId))
    .map((p) => ({ id: p.instanceId, power: arenaGetEffectiveStats(state, p).power }))
    .filter((a) => a.power > 0)
    .sort((a, b) => a.power - b.power);
  const total = attackers.reduce((sum, a) => sum + a.power, 0);
  if (total >= defender.life) return undefined;
  const prey = defender.battlefield
    .filter(
      (p) =>
        isPlaneswalkerCard(getArenaPermanentCardDef(p)) &&
        p.counters.loyalty > 0 &&
        p.counters.loyalty <= total
    )
    .sort((a, b) => b.counters.loyalty - a.counters.loyalty)[0];
  if (!prey) return undefined;
  const single = attackers.find((a) => a.power >= prey.counters.loyalty);
  if (single) return { [single.id]: prey.instanceId };
  const targets: Record<string, string> = {};
  let sent = 0;
  for (const a of [...attackers].reverse()) {
    if (sent >= prey.counters.loyalty) break;
    targets[a.id] = prey.instanceId;
    sent += a.power;
  }
  return targets;
}

/** Aiming at a creature with ward costs {1} more, or the spell or ability is countered for nothing. */
export function canPayWardToo(state: ArenaDuelState, seatId: SeatId, cost: CardDef, target?: ArenaTarget): boolean {
  const extraGeneric = arenaWardCost(state, seatId, target);
  return extraGeneric === 0 || planSmartAutoTap(state, seatId, cost, { extraGeneric }).canAfford;
}

/** Flashback / Unearth / Escape with the same auto-tap used for cards in hand. */
export function arenaCastFromGraveyardSmart(
  state: ArenaDuelState,
  seatId: SeatId,
  graveyardIndex: number,
  kind: 'FLASHBACK' | 'UNEARTH' | 'ESCAPE',
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  const card = cardFromZone(state, seatId, graveyardIndex);
  if (!card) return state;
  if (card.type === 'LAND' && kind === 'ESCAPE') return arenaCastFromGraveyard(state, seatId, graveyardIndex, kind);
  const printed =
    kind === 'FLASHBACK'
      ? getFlashbackCost(state, seatId, card)
      : kind === 'UNEARTH'
        ? parseUnearthCost(card)
        : zoneCastCost(state, seatId, card, graveyardIndex)?.manaCost;
  if (!printed) return state;
  const cost = withX(printed, xValue);
  let tapped = state;
  if (/\{X\}/i.test(cost)) {
    tapped = tapAllManaForXSpell(state, seatId);
  } else {
    const costCard =
      kind !== 'UNEARTH' ? { ...card, manaCost: cost } : makeCostStub('gy_unearth', cost);
    const plan =
      kind === 'FLASHBACK'
        ? yardCastOptions(state, seatId, card, cost)
            .map((o) => planSmartAutoTap(state, seatId, { ...costCard, manaCost: o.cost }))
            .find((p) => p.canAfford)
        : planSmartAutoTap(state, seatId, costCard);
    if (!plan?.canAfford) return state;
    for (const step of plan.tapChoices) {
      tapped = arenaTapMana(tapped, seatId, step.permId, step.color, step.filter);
    }
  }
  const cast = arenaCastFromGraveyard(tapped, seatId, graveyardIndex, kind, target, chosenModeIndex, xValue);
  // A refused cast must not leave the lands tapped.
  const left = graveyardIndex === LIBRARY_TOP ? cast.seats[seatId].deck.length < state.seats[seatId].deck.length : cast.seats[seatId].graveyard.length < state.seats[seatId].graveyard.length;
  if (left || cast.winnerTeam) return cast;
  return cast === tapped ? state : { ...state, log: cast.log };
}

const HAS_X = /\{X\}/i;
const MAX_X = 40;

/** The biggest X the seat can pay for right now; -1 when not even X = 0 fits. */
export function getMaxX(state: ArenaDuelState, seatId: SeatId, costFor: (x: number) => CardDef, excludeHandInstanceId?: string): number {
  let x = -1;
  while (x < MAX_X && planSmartAutoTap(state, seatId, costFor(x + 1), { excludeHandInstanceId }).canAfford) x += 1;
  return x;
}

/** getMaxX for a card, by the cost it is being cast for. */
export const getSpellMaxX = (state: ArenaDuelState, seatId: SeatId, card: CardDef, handId?: string, cost = card.manaCost): number =>
  getMaxX(state, seatId, (x) => ({ ...card, manaCost: withX(cost, x) }), handId);

export const getAbilityMaxX = (state: ArenaDuelState, seatId: SeatId, ability: ParsedActivatedAbility): number =>
  getMaxX(state, seatId, (x) => makeAbilityCostCard(ability, x));

export function arenaPushSpellToStackSmart(
  state: ArenaDuelState,
  seatId: SeatId,
  cardInstanceId: string,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  const card = CARDS_BY_ID.get(extractCardId(cardInstanceId));
  if (!card || card.type === 'LAND') return state;
  if (!canCastSpellAtTarget(state, seatId, card, target, chosenModeIndex)) {
    return state;
  }
  // Only paying more mana is left: that is a play of its own.
  const options = getHandPlays(state, seatId, cardInstanceId).filter((p) => p.kind === 'COST');
  if (options.length > 0 && options.every((p) => p.castCost!.mana || castCostBlock(state, seatId, card, p.castCost))) {
    const play = options.find((p) => p.castCost!.mana && !getHandPlayBlock(state, seatId, cardInstanceId, p));
    return play ? arenaUseHandPlaySmart(state, seatId, cardInstanceId, play, target, chosenModeIndex, xValue) : state;
  }
  if (HAS_X.test(card.manaCost) && xValue !== undefined) {
    const costCard = { ...card, manaCost: withX(card.manaCost, xValue) };
    if (!canPayWardToo(state, seatId, costCard, target)) return state;
    return castWithAutoTap(state, seatId, costCard, cardInstanceId, (tapped) =>
      arenaPushSpellToStack(tapped, seatId, cardInstanceId, target, chosenModeIndex, xValue)
    );
  }
  if (HAS_X.test(card.manaCost)) {
    const tapped = tapAllManaForXSpell(state, seatId);
    if (arenaCanPayMana(tapped.seats[seatId].manaPool, card, tapped, 0, seatId) === null) {
      return state;
    }
    return arenaPushSpellToStack(
      tapped,
      seatId,
      cardInstanceId,
      target,
      chosenModeIndex
    );
  }
  const plan = planSmartAutoTap(state, seatId, card, {
    excludeHandInstanceId: cardInstanceId,
  });
  if (!plan.canAfford || !canPayWardToo(state, seatId, card, target)) return state;

  let next = state;
  for (const step of plan.tapChoices) {
    next = arenaTapMana(next, seatId, step.permId, step.color, step.filter);
  }
  return arenaPushSpellToStack(next, seatId, cardInstanceId, target, chosenModeIndex, xValue);
}

/** Taps what `card` needs and runs `cast`; a refused cast must not leave the lands tapped. */
function castWithAutoTap(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  excludeHandInstanceId: string | undefined,
  cast: (tapped: ArenaDuelState) => ArenaDuelState
): ArenaDuelState {
  const plan = planSmartAutoTap(state, seatId, card, { excludeHandInstanceId });
  if (!plan.canAfford) return state;
  let tapped = state;
  for (const step of plan.tapChoices) tapped = arenaTapMana(tapped, seatId, step.permId, step.color, step.filter);
  const done = cast(tapped);
  // Cycling and Suspend use no stack: the card just leaves the hand for another zone.
  const away = (s: ArenaDuelState) => s.seats[seatId].graveyard.length + s.seats[seatId].exile.length;
  // Ninjutsu puts it straight onto the battlefield.
  const played = excludeHandInstanceId !== undefined && state.seats[seatId].hand.includes(excludeHandInstanceId) && !done.seats[seatId].hand.includes(excludeHandInstanceId);
  if (played || done.stack.length > state.stack.length || away(done) > away(state) || done.winnerTeam) return done;
  return done === tapped ? state : { ...state, log: done.log };
}

/** Why this play can't be made right now, in Portuguese; undefined when it can. */
export function getHandPlayBlock(
  state: ArenaDuelState,
  seatId: SeatId,
  handId: string,
  play: HandPlay
): string | undefined {
  const { card } = play;
  if (play.kind === 'MANA') return state.winnerTeam ? 'O duelo acabou.' : undefined;
  if (play.ability) {
    return (
      zoneAbilityBlock(state, seatId, handId, play.ability) ??
      (arenaCanAffordWithAutoTap(state, seatId, getHandPlayCostCard(play), { excludeHandInstanceId: handId }) ? undefined : 'Falta mana.')
    );
  }
  if (play.kind === 'NINJUTSU' || play.kind === 'SNEAK') {
    if (!play.attackerId) return 'Só depois dos bloqueios, com um atacante seu que não foi bloqueado.';
    if (state.stack.length > 0) return 'Espere a pilha resolver.';
    if (play.kind === 'SNEAK' && !canCastSpellAtTarget(state, seatId, card)) return 'Não há alvo válido agora.';
    return arenaCanAffordWithAutoTap(state, seatId, getHandPlayCostCard(play), { excludeHandInstanceId: handId }) ? undefined : 'Falta mana.';
  }
  if (play.kind === 'WEB_SLINGING' && !play.returnPermId) {
    return 'Precisa de uma criatura virada que você controla para devolver à mão.';
  }
  if (play.kind === 'SPECTACLE' && !opponentLostLifeThisTurn(state, seatId)) {
    return 'Um oponente precisa ter perdido vida neste turno.';
  }
  if (play.kind === 'FREERUNNING' && !hasFreerunningThisTurn(state, seatId)) {
    return 'Um Assassino ou comandante seu precisa ter causado dano de combate a um jogador neste turno.';
  }
  const anytime = play.kind === 'CYCLING' || (play.kind === 'FORETELL' && state.activeSeatId === seatId) || hasFlashSpeedForSeat(state, seatId, card);
  const mainPhase = state.phase === 'MAIN_1' || state.phase === 'MAIN_2';
  if (!anytime && (state.activeSeatId !== seatId || !mainPhase)) return 'Só no seu turno, fora do combate.';
  if (!anytime && state.stack.length > 0) return 'Espere a pilha resolver.';
  if (play.kind === 'FORETELL' && state.activeSeatId !== seatId) return 'Só no seu turno.';
  if (play.kind !== 'CYCLING' && play.kind !== 'FORETELL') {
    if (!getSpellScript(card) && isPureCounterspell(card) && !findCounterTarget(state, seatId, card)) return 'Precisa de uma mágica do rival para anular.';
    if (play.kind === 'KICKER' || play.castCost) {
      const blocked = castCostBlock(state, seatId, card, play.castCost ?? getCardScripts(card).kicker);
      if (blocked) return blocked;
    }
    if (!canCastSpellAtTarget(state, seatId, card)) return 'Não há alvo válido agora.';
  }
  const cost = getHandPlayCostCard(play);
  return arenaCanAffordWithAutoTap(state, seatId, cost, { excludeHandInstanceId: handId }) ? undefined : 'Falta mana.';
}

/** Adventure, Evoke, Dash, Cycling and the like, with the same auto-tap as a normal cast. */
export function arenaUseHandPlaySmart(
  state: ArenaDuelState,
  seatId: SeatId,
  handId: string,
  play: HandPlay,
  target?: ArenaTarget,
  chosenModeIndex?: number,
  xValue?: number
): ArenaDuelState {
  // Without a chosen X everything the seat can pay goes into it.
  const x = HAS_X.test(play.cost) ? (xValue ?? Math.max(0, getHandPlayMaxX(state, seatId, handId, play))) : undefined;
  return castWithAutoTap(state, seatId, handPlayCost(play, x), handId, (tapped) =>
    arenaUseHandPlay(tapped, seatId, handId, play, target, chosenModeIndex, x)
  );
}

const handPlayCost = (play: HandPlay, x: number | undefined): CardDef => {
  if (play.ability) return makeAbilityCostCard(play.ability, x);
  const cost = getHandPlayCostCard(play);
  return { ...cost, manaCost: withX(cost.manaCost, x) };
};

export const getHandPlayMaxX = (state: ArenaDuelState, seatId: SeatId, handId: string, play: HandPlay): number =>
  getMaxX(state, seatId, (x) => handPlayCost(play, x), handId);

/** Uses an ability of a card in the graveyard, tapping what it costs. */
export function arenaActivateZoneAbilitySmart(
  state: ArenaDuelState,
  seatId: SeatId,
  index: number,
  ability: ParsedActivatedAbility,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState {
  const x = HAS_X.test(ability.manaCost) ? (xValue ?? Math.max(0, getAbilityMaxX(state, seatId, ability))) : undefined;
  const cost = makeAbilityCostCard(ability, x);
  if (!canPayWardToo(state, seatId, cost, target)) return state;
  return castWithAutoTap(state, seatId, cost, undefined, (tapped) => arenaActivateZoneAbility(tapped, seatId, index, ability, target, x));
}

export function arenaCastAdventurerSmart(state: ArenaDuelState, seatId: SeatId, cardId: string): ArenaDuelState {
  const card = CARDS_BY_ID.get(cardId);
  if (!card) return state;
  return castWithAutoTap(state, seatId, card, undefined, (tapped) => arenaCastAdventurer(tapped, seatId, cardId));
}

/** Whether a creature waiting in exile after its Adventure can be cast now. */
export function canCastAdventurer(state: ArenaDuelState, seatId: SeatId, cardId: string): boolean {
  const card = CARDS_BY_ID.get(cardId);
  if (!card || !state.seats[seatId].adventureReady?.includes(cardId)) return false;
  const ownMain =
    state.activeSeatId === seatId &&
    (state.phase === 'MAIN_1' || state.phase === 'MAIN_2') &&
    state.stack.length === 0;
  return (ownMain || hasFlashSpeedForSeat(state, seatId, card)) && arenaCanAffordWithAutoTap(state, seatId, card);
}

/** Whether the player still has a Ninjutsu or Sneak to use, and can pay for it. */
const rivalOrMine = (state: ArenaDuelState): boolean =>
  holdsCombatPlay(state, 'PLAYER') && state.seats.PLAYER.hand.some((h) => getHandPlays(state, 'PLAYER', h).some((p) => p.attackerId && !getHandPlayBlock(state, 'PLAYER', h, p)));

/** A rival with an unblocked attacker trades it for something better from its hand (Ninjutsu, Sneak). */
let judgingSwap = false;
beforeDamage.rival = (start) => {
  if (judgingSwap) return start;
  const seatId = start.activeSeatId;
  // Judged by the table after the damage: a Ninja is worth what it does when it connects.
  const worth = (s: ArenaDuelState): number => {
    judgingSwap = true;
    try {
      return scorePosition(arenaResolveWholeStack(arenaResolveCombat(s)), seatId);
    } finally {
      judgingSwap = false;
    }
  };
  let state = start;
  for (let i = 0; i < 3 && state.stack.length === 0; i += 1) {
    let now: number | undefined;
    let best: { next: ArenaDuelState; gain: number } | undefined;
    for (const handId of state.seats[seatId].hand) {
      for (const play of getHandPlays(state, seatId, handId)) {
        if (!play.attackerId || getHandPlayBlock(state, seatId, handId, play)) continue;
        const used = arenaUseHandPlaySmart(state, seatId, handId, play);
        if (used === state || (play.kind === 'SNEAK' && used.stack.length <= state.stack.length)) continue;
        const next = arenaResolveWholeStack(used);
        const gain = worth(next) - (now ??= worth(state));
        if (gain > (best?.gain ?? 1)) best = { next, gain };
      }
    }
    if (!best) break;
    state = best.next;
  }
  return state;
};

/** Spree and Splice: the set of modes, or of cards joined, that leaves the table best; only when it beats casting it plain. */
function bestJoinedCast(state: ArenaDuelState, seatId: SeatId, handId: string, card: CardDef): { next: ArenaDuelState; card: CardDef } | undefined {
  const plays = getHandPlays(state, seatId, handId).filter((p) => (p.kind === 'SPREE' || p.kind === 'SPLICE') && !getHandPlayBlock(state, seatId, handId, p));
  if (plays.length === 0) return undefined;
  const now = scorePosition(state, seatId);
  const plain = hasCastCostChoice(card) ? state : arenaPushSpellToStackSmart(state, seatId, handId);
  let least = now + 1;
  if (plain.stack.length > state.stack.length) least = Math.max(least, scorePosition(arenaResolveTopOfStack(plain), seatId));
  let best: { next: ArenaDuelState; card: CardDef } | undefined;
  for (const play of plays) {
    const next = arenaUseHandPlaySmart(state, seatId, handId, play);
    if (next.stack.length <= state.stack.length) continue;
    const score = scorePosition(arenaResolveTopOfStack(next), seatId);
    if (score > least) [best, least] = [{ next, card: play.card }, score];
  }
  return best;
}

/** The AI goes on an Adventure when its target dies or it just makes a token, then casts the creature. */
function chooseAiAdventure(
  state: ArenaDuelState,
  seatId: SeatId,
  postCombatOnly = false
): { next: ArenaDuelState; card: CardDef } | undefined {
  if (!postCombatOnly) {
    for (const cardId of state.seats[seatId].adventureReady ?? []) {
      if (!canCastAdventurer(state, seatId, cardId)) continue;
      const next = arenaCastAdventurerSmart(state, seatId, cardId);
      if (next.stack.length > state.stack.length) return { next, card: CARDS_BY_ID.get(cardId)! };
    }
  }
  for (const handId of state.seats[seatId].hand) {
    const card = CARDS_BY_ID.get(extractCardId(handId));
    const other = getHandPlays(state, seatId, handId).find((p) =>
      postCombatOnly
        ? p.kind === 'SPECTACLE' || p.kind === 'FREERUNNING'
        : p.kind === 'SPECTACLE' || p.kind === 'FREERUNNING' || p.kind === 'WARP' || p.kind === 'PROTOTYPE' || p.kind === 'WEB_SLINGING' || p.kind === 'OVERLOAD' || p.kind === 'ENTWINE' || p.kind === 'AWAKEN'
    );
    if (card && other && !getHandPlayBlock(state, seatId, handId, other)) {
      const isDiscountCast = other.kind === 'SPECTACLE' || other.kind === 'FREERUNNING';
      const plan = isDiscountCast && getSpellScript(other.card) ? chooseScriptCast(state, seatId, handId, other) : undefined;
      if (isDiscountCast && getSpellScript(other.card) && !plan) continue;
      let target = plan?.target;
      if (!target && isDiscountCast && getArenaSpellTargetKind(other.card, { rulesMode: state.rulesMode }) !== 'NONE') {
        const foe = getEnemySeatIds(state, seatId)[0];
        if (!foe) continue;
        target = chooseAiSpellTarget(state, seatId, other.card, foe, undefined) ?? { seatId: foe, face: true };
      }
      const next = arenaUseHandPlaySmart(state, seatId, handId, other, target, plan?.modeIndex);
      const cast = next.stack.length > state.stack.length;
      // Spectacle/Freerunning when unlocked and worthwhile; Warp/Prototype when full price is out of reach; Web-slinging when it improves the board or saves mana; Overload when table is better for it.
      const worth =
        isDiscountCast
          ? cast
          : other.kind === 'WARP' || other.kind === 'PROTOTYPE'
            ? !arenaCanAffordWithAutoTap(state, seatId, card, { excludeHandInstanceId: handId })
            : other.kind === 'WEB_SLINGING'
              ? cast && (!arenaCanAffordWithAutoTap(state, seatId, card, { excludeHandInstanceId: handId }) || scorePosition(arenaResolveWholeStack(next), seatId) > scorePosition(state, seatId) + 2)
              : cast && scorePosition(arenaResolveTopOfStack(next), seatId) > scorePosition(state, seatId) + 4;
      if (cast && worth) return { next, card: other.card };
    }
    if (postCombatOnly) continue;
    const joined = card && bestJoinedCast(state, seatId, handId, card);
    if (joined) return joined;
    const play = getHandPlays(state, seatId, handId).find((p) => p.kind === 'ADVENTURE');
    if (!play || getHandPlayBlock(state, seatId, handId, play)) continue;
    let target: ArenaTarget | undefined;
    if (getArenaSpellTargetKind(play.card, { rulesMode: state.rulesMode }) !== 'NONE') {
      const damage = Number(getFullOracleText(play.card).match(/deals (\d+) damage/)?.[1] ?? 0);
      const best = getEnemySeatIds(state, seatId)
        .flatMap((sid) => state.seats[sid].battlefield.map((perm) => ({ sid, perm })))
        .filter(({ sid, perm }) => {
          const aim = { seatId: sid, permanentId: perm.instanceId };
          if (!isPermanentCurrentlyCreature(state, perm) || !canCastSpellAtTarget(state, seatId, play.card, aim)) return false;
          return !damage || arenaGetEffectiveStats(state, perm).toughness - (perm.damageMarked ?? 0) <= damage;
        })
        .sort((a, b) => arenaGetEffectiveStats(state, b.perm).power - arenaGetEffectiveStats(state, a.perm).power)[0];
      if (!best) continue;
      target = { seatId: best.sid, permanentId: best.perm.instanceId };
    }
    const next = arenaUseHandPlaySmart(state, seatId, handId, play, target);
    if (next.stack.length > state.stack.length) return { next, card: play.card };
  }
  return undefined;
}

/** An ability of a card in the rival's hand or graveyard worth more than the card that pays for it. */
function chooseAiZoneAbility(state: ArenaDuelState, seatId: SeatId): { next: ArenaDuelState; card: CardDef } | undefined {
  const base = scorePosition(state, seatId);
  let best: { next: ArenaDuelState; card: CardDef; gain: number } | undefined;
  const seen = new Set<string>();
  for (const zone of ['graveyard', 'hand'] as const) {
    state.seats[seatId][zone].forEach((id, index) => {
      const card = CARDS_BY_ID.get(extractCardId(id));
      if (!card || seen.has(`${zone}${card.id}`)) return;
      seen.add(`${zone}${card.id}`);
      for (const ability of getZoneAbilities(card)) {
        if ((ability.zone === 'HAND') !== (zone === 'hand') || zoneAbilityBlock(state, seatId, id, ability)) continue;
        const [wanted] = ability.script!.targets;
        const target = wanted ? (bestPick(state, { seatId, card, permId: '', x: 3 }, wanted, 0, ability.script!.ops) ?? undefined) : undefined;
        if (wanted && !target) continue;
        const next = arenaActivateZoneAbilitySmart(state, seatId, index, ability, target);
        if (next.stack.length <= state.stack.length) continue;
        const gain = scorePosition(arenaResolveWholeStack(next), seatId) - base;
        if (gain > (best?.gain ?? 0.5)) best = { next, card, gain };
      }
    });
  }
  return best;
}

/**
 * Checks whether PLAYER has at least one untapped creature that can legally block
 * at least one declared attacker (respecting Flying / Reach via `arenaCanBlock`).
 */
export function playerHasLegalBlocker(state: ArenaDuelState): boolean {
  if (
    state.winnerTeam ||
    state.phase !== 'COMBAT_DECLARE_BLOCKERS' ||
    state.combat.defenderSeatId !== 'PLAYER' ||
    state.combat.attackers.length === 0
  ) {
    return false;
  }
  const player = state.seats.PLAYER;
  const attackerSeat = state.seats[state.activeSeatId];
  if (!player || player.eliminated || !attackerSeat) return false;

  const attackers = state.combat.attackers
    .map((aid) => attackerSeat.battlefield.find((p) => p.instanceId === aid))
    .filter((p): p is ArenaPermanent => Boolean(p));

  if (attackers.length === 0) return false;

  return player.battlefield.some((blk) =>
    attackers.some((atk) => arenaCanBlock(blk, atk, state))
  );
}

/**
 * Checks whether PLAYER has a castable Instant in hand right now (via floating mana
 * or Smart Auto-Tap). Smartly ignores Counterspell when the Stack is empty so it
 * doesn't create false pauses during combat with an empty stack.
 */
export function playerHasCastableInstant(state: ArenaDuelState): boolean {
  if (
    state.winnerTeam ||
    state.coinFlip.status !== 'DONE' ||
    state.mulligan.status !== 'DONE'
  ) {
    return false;
  }
  const p = state.seats.PLAYER;
  if (!p || p.eliminated) return false;

  const top = state.stack[state.stack.length - 1];
  const leader = top?.kind === 'ABILITY' ? undefined : commanderToCast(state, 'PLAYER');
  if (leader && hasFlashSpeedForSeat(state, 'PLAYER', leader) && canCastCommanderSmart(state, 'PLAYER')) return true;

  for (const hid of p.hand) {
    const c = CARDS_BY_ID.get(extractCardId(hid));
    if (
      top?.kind !== 'ABILITY' &&
      getHandPlays(state, 'PLAYER', hid).some(
        (play) => play.kind !== 'CYCLING' && (hasFlashSpeed(play.card) || Boolean(play.attackerId)) && !getHandPlayBlock(state, 'PLAYER', hid, play)
      )
    ) {
      return true;
    }
    if (!c || !hasFlashSpeed(c)) continue;
    const answers = getSpellScript(c) !== null && getSpellModeChoices(c).some((m) => m.counters);
    if (isPureCounterspell(c) && !answers) {
      if (!findCounterTarget(state, 'PLAYER', c)) continue;
    } else {
      if (!canCastSpellAtTarget(state, 'PLAYER', c)) continue;
      // Abilities are frequent: a card that touches nothing on the board does not hold them up.
      if (
        top?.kind === 'ABILITY' &&
        !answers &&
        getArenaSpellTargetKind(c, { rulesMode: state.rulesMode }) === 'NONE'
      ) {
        continue;
      }
    }
    if (
      arenaCanAffordWithAutoTap(state, 'PLAYER', c, {
        excludeHandInstanceId: hid,
      })
    ) {
      return true;
    }
  }
  return false;
}

export type SimpleCombatOutcome =
  | 'LETHAL'
  | 'TRADE'
  | 'SURVIVES'
  | 'BLOCKED_BAD';

export interface CombatOutcomeEntry {
  attackerId: string;
  attackerName: string;
  outcome: SimpleCombatOutcome;
  projectedPlayerDamage: number;
}

/**
 * Pure combat outcome helper returning standardized MTG Arena outcome badges
 * ('LETHAL' | 'TRADE' | 'SURVIVES' | 'BLOCKED_BAD') for every declared attacker.
 */
export function previewCombatOutcome(
  state: ArenaDuelState,
  attackerIds?: string[],
  defenderSeatId?: SeatId,
  assignedBlockers?: Array<{ attackerId: string; blockerId: string }>
): Record<string, CombatOutcomeEntry> {
  const defId = defenderSeatId ?? state.combat.defenderSeatId;
  const atks = attackerIds ?? state.combat.attackers;
  if (!defId || atks.length === 0) return {};

  const matchups = previewCombatMatchups(state, atks, defId, assignedBlockers);
  const out: Record<string, CombatOutcomeEntry> = {};
  for (const m of matchups) {
    const mapped: SimpleCombatOutcome =
      m.outcome === 'LETHAL'
        ? 'LETHAL'
        : m.outcome === 'TRADE'
          ? 'TRADE'
          : m.outcome === 'DIES'
            ? 'BLOCKED_BAD'
            : 'SURVIVES';
    out[m.attackerId] = {
      attackerId: m.attackerId,
      attackerName: m.attackerName,
      outcome: mapped,
      projectedPlayerDamage: m.projectedPlayerDamage,
    };
  }
  return out;
}

/**
 * Returns true if the active opponent's declared attackers deal lethal damage
 * (total power >= PLAYER's current life) — used to interrupt Auto-Pass immediately.
 */
export function isIncomingAttackLethal(state: ArenaDuelState): boolean {
  if (
    state.winnerTeam ||
    state.combat.defenderSeatId !== 'PLAYER' ||
    state.combat.attackers.length === 0
  ) {
    return false;
  }
  const atkSeat = state.seats[state.activeSeatId];
  const player = state.seats.PLAYER;
  if (!atkSeat || !player || player.eliminated) return false;

  const totalIncoming = state.combat.attackers.reduce((sum, aid) => {
    if (state.combat.planeswalkerTargets?.[aid]) return sum;
    const p = atkSeat.battlefield.find((x) => x.instanceId === aid);
    return sum + (p ? arenaGetEffectiveStats(state, p).power : 0);
  }, 0);

  return totalIncoming >= player.life;
}

/**
 * Returns true when an AI attack against PLAYER must pause for human priority
 * (declaring blockers, casting combat Instants, lethal incoming attack, or Hold Priority).
 */
export function playerNeedsCombatResponse(
  state: ArenaDuelState,
  holdPriority = false
): boolean {
  if (
    state.winnerTeam ||
    state.phase !== 'COMBAT_DECLARE_BLOCKERS' ||
    state.combat.defenderSeatId !== 'PLAYER' ||
    state.combat.attackers.length === 0
  ) {
    return false;
  }
  return (
    holdPriority ||
    isIncomingAttackLethal(state) ||
    playerHasLegalBlocker(state) ||
    playerHasCastableInstant(state)
  );
}

/**
 * Whether an ability of a permanent the player controls could matter right now: one that hits a
 * legal target, or one that acts on its own source when the stack is about to remove that source.
 */
export function playerHasAbilityResponse(state: ArenaDuelState): boolean {
  const seat = state.seats.PLAYER;
  if (state.winnerTeam || state.stack.length === 0 || !seat || seat.eliminated) return false;
  let outcome: ArenaDuelState | undefined;
  for (const perm of seat.battlefield) {
    const card = getArenaPermanentCardDef(perm);
    if (!card || card.type === 'LAND' || perm.isToken) continue;
    for (const ab of permanentAbilities(card, perm)) {
      if (!canActivateAbilityNow(state, 'PLAYER', perm.instanceId, ab)) continue;
      if (ab.targetMode !== 'NONE') {
        const reaches = getEnemySeatIds(state, 'PLAYER').some(
          (eid) =>
            (ab.targetMode === 'ANY_TARGET' && /^DAMAGE/.test(ab.effectKind)) ||
            state.seats[eid].battlefield.some((p) =>
              isLegalAbilityTarget(state, 'PLAYER', card, ab, {
                seatId: eid,
                permanentId: p.instanceId,
              }, perm.instanceId)
            )
        );
        if (reaches) return true;
        continue;
      }
      if (!ab.requiresSacrificeSelf && !/^(?:GAIN_KEYWORD|PUMP)_SELF$/.test(ab.effectKind)) continue;
      outcome ??= arenaResolveWholeStack(state);
      if (!outcome.seats.PLAYER.battlefield.some((p) => p.instanceId === perm.instanceId)) return true;
    }
  }
  return false;
}

/**
 * Checks whether PLAYER can answer what a rival put on A Pilha, with a card or a permanent.
 */
export function playerHasInstantResponse(state: ArenaDuelState): boolean {
  if (state.winnerTeam || state.stack.length === 0) return false;
  if (!state.stack.some((s) => s.controller !== 'PLAYER' && !s.countered)) {
    return false;
  }
  return playerHasCastableInstant(state) || playerHasAbilityResponse(state);
}

/** How good a position is for a seat: what stays on the board, life and cards in hand. */
function scorePosition(state: ArenaDuelState, seatId: SeatId): number {
  const team = state.seats[seatId].teamId;
  if (state.winnerTeam) return state.winnerTeam === team ? 1000 : -1000;
  let total = 0;
  for (const sid of state.seatOrder) {
    const seat = state.seats[sid];
    if (seat.eliminated) continue;
    let own = 10 + seat.life * 0.35 + seat.hand.length * 1.2;
    for (const p of seat.battlefield) {
      const def = getArenaPermanentCardDef(p);
      if (def?.type === 'LAND') own += 2.5;
      else if (isPlaneswalkerCard(def)) own += 3 + (p.counters.loyalty ?? 0);
      else if (isPermanentCurrentlyCreature(state, p)) {
        // Until-end-of-turn bonuses are worth nothing once the turn ends.
        const st = arenaGetEffectiveStats(state, p);
        own += 1.5 + Math.max(0, st.power - p.tempPowerMod) + 0.7 * Math.max(0, st.toughness - p.tempToughnessMod);
      } else own += 1 + (def?.cmc ?? 0) * 0.8;
    }
    total += seat.teamId === team ? own : -own;
  }
  return total;
}

/** A response must beat both doing nothing and playing the same thing later by this much. */
const RESPONSE_MARGIN = 1;

/**
 * Rivals answer what an opponent put on top of the stack: counterspells first, then instants and
 * activated abilities. Every option is played out on a copy and used only when acting now is
 * clearly better than letting the stack resolve and doing the same afterwards.
 * Returns the same state when nobody wants to respond.
 */
/** Above this many waiting effects the rival lets them resolve: playing them all out for every idea takes too long. */
const STACK_LOOKAHEAD = 10;

export function arenaAiRespondToStack(state: ArenaDuelState): ArenaDuelState {
  const top = state.stack[state.stack.length - 1];
  if (!top || state.winnerTeam || state.pendingScry || state.pendingHandReveal) return state;
  const countered = arenaCheckAiStackResponses(state, arenaPushSpellToStackSmart);
  if (countered !== state) return countered;
  if (state.difficulty < 2 || top.countered || state.stack.length > STACK_LOOKAHEAD) return state;

  const topTeam = state.seats[top.controller]?.teamId;
  let ignored: ArenaDuelState | undefined;
  for (const sid of state.seatOrder) {
    const seat = state.seats[sid];
    if (seat.isHuman || seat.eliminated || seat.teamId === topTeam) continue;

    // Only what the stack is about can gain from being answered now rather than later.
    const involved = [top.target?.permanentId, top.ability?.sourcePermId];
    const targets: Array<ArenaTarget | undefined> = [undefined, { seatId: top.controller, face: true }];
    const foes: Array<{ target: ArenaTarget; size: number }> = [];
    for (const owner of state.seatOrder) {
      for (const p of state.seats[owner].battlefield) {
        const target = { seatId: owner, permanentId: p.instanceId };
        if (involved.includes(p.instanceId)) targets.push(target);
        if (state.seats[owner].teamId !== seat.teamId && isPermanentCurrentlyCreature(state, p)) {
          const st = arenaGetEffectiveStats(state, p);
          foes.push({ target, size: st.power + st.toughness });
        }
      }
    }
    const later = [
      ...targets,
      ...foes.sort((a, b) => b.size - a.size).slice(0, 3).map((x) => x.target),
    ];

    type Play = (s: ArenaDuelState, target?: ArenaTarget) => ArenaDuelState;
    const plays: Array<{ name: string; play: Play }> = [];
    const seen = new Set<string>();
    for (const hid of seat.hand) {
      const c = CARDS_BY_ID.get(extractCardId(hid));
      if (!c || seen.has(c.id) || !hasFlashSpeed(c) || isPureCounterspell(c)) continue;
      seen.add(c.id);
      const choices = getSpellScript(c) ? getSpellModeChoices(c) : [];
      for (const mode of choices.length > 1 ? choices.map((_, i) => i) : [undefined]) {
        if (mode !== undefined && choices[mode].counters) continue;
        const needsTarget = getArenaSpellTargetKind(c, { rulesMode: state.rulesMode, modeIndex: mode }) !== 'NONE';
        plays.push({
          name: c.name,
          play: (s, target) =>
            needsTarget === Boolean(target) ? arenaPushSpellToStackSmart(s, sid, hid, target, mode) : s,
        });
      }
    }
    for (const perm of seat.battlefield) {
      const c = getArenaPermanentCardDef(perm);
      if (!c || c.type === 'LAND' || perm.isToken) continue;
      for (const ab of permanentAbilities(c, perm)) {
        plays.push({
          name: c.name,
          play: (s, target) =>
            (ab.targetMode !== 'NONE') === Boolean(target)
              ? arenaActivateCardAbilitySmart(s, sid, perm.instanceId, ab, target)
              : s,
        });
      }
    }

    let best: { state: ArenaDuelState; gain: number; name: string } | undefined;
    for (const { name, play } of plays) {
      const now = targets
        .map((t) => play(state, t))
        .filter((s) => s !== state)
        .map((s) => ({ s, score: scorePosition(arenaResolveWholeStack(s), sid) }))
        .sort((a, b) => b.score - a.score)[0];
      if (!now) continue;
      ignored ??= arenaResolveWholeStack(state);
      const after = ignored;
      let otherwise = scorePosition(after, sid);
      if (now.score - otherwise <= RESPONSE_MARGIN) continue;
      for (const t of after.winnerTeam ? [] : later) {
        const s = play(after, t);
        if (s !== after) otherwise = Math.max(otherwise, scorePosition(arenaResolveWholeStack(s), sid));
      }
      const gain = now.score - otherwise;
      if (gain > RESPONSE_MARGIN && (!best || gain > best.gain)) best = { state: now.s, gain, name };
    }
    if (best) {
      return {
        ...best.state,
        log: [...best.state.log, `↩️ [Resposta] ${seat.name} respondeu a ${top.cardName} com ${best.name}.`],
      };
    }
  }
  return state;
}

/** One beat of the stack: a rival's response when there is a good one, otherwise the top resolves. */
export function arenaStepStack(state: ArenaDuelState): ArenaDuelState {
  // Nothing below resolves while somebody still has a question to answer.
  if (state.pendingHandReveal || state.pendingScry) return state;
  const responded = arenaAiRespondToStack(state);
  return responded === state ? arenaResolveTopOfStack(state) : responded;
}

export { arenaResolveTopOfStack };

/**
 * 1-Click MTG Arena Smart Commander Cast:
 * Automatically taps the minimal mana needed (including cumulative Commander Tax) and casts from COM.
 */
export function arenaCastCommanderSmart(
  state: ArenaDuelState,
  seatId: SeatId,
  xValue?: number
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat?.commanderInZone || !seat.commanderCardId) return state;
  const printed = commanderToCast(state, seatId);
  if (!printed) return state;
  // Without a chosen X everything the seat can pay goes into it.
  const x = HAS_X.test(printed.manaCost) ? (xValue ?? Math.max(0, getCommanderMaxX(state, seatId))) : undefined;
  const cmd = { ...printed, manaCost: withX(printed.manaCost, x) };

  const plan = planSmartAutoTap(state, seatId, cmd, {
    extraGeneric: seat.commanderTax,
  });
  if (!plan.canAfford) return state;

  let next = state;
  for (const step of plan.tapChoices) {
    next = arenaTapMana(next, seatId, step.permId, step.color, step.filter);
  }
  const cast = arenaCastCommander(next, seatId, x);
  return cast.seats[seatId].commanderInZone ? { ...state, log: cast.log } : cast;
}

/** Whether the commander can be cast right now, tapping lands as needed. */
export function canCastCommanderSmart(state: ArenaDuelState, seatId: SeatId): boolean {
  const card = commanderToCast(state, seatId);
  return Boolean(card) && planSmartAutoTap(state, seatId, card!, { extraGeneric: state.seats[seatId].commanderTax }).canAfford;
}

/** The biggest X the seat can pay for its commander right now. */
export const getCommanderMaxX = (state: ArenaDuelState, seatId: SeatId): number => {
  const { commanderCardId, commanderTax } = state.seats[seatId];
  const card = commanderCardId ? CARDS_BY_ID.get(commanderCardId) : undefined;
  return card ? getMaxX(state, seatId, (x) => ({ ...card, manaCost: `${withX(card.manaCost, x)}{${commanderTax}}` })) : 0;
};

/**
 * Checks whether a seat can pay an activated ability's mana cost using floating mana + Smart Auto-Tap.
 */
/** What pays for an ability: a card that taps or sacrifices itself for it can't also make the mana. */
function planAbilityMana(state: ArenaDuelState, seatId: SeatId, permId: string, ability: ParsedActivatedAbility, cost: CardDef): SmartAutoTapPlan {
  if (!ability.requiresTap && !ability.requiresSacrificeSelf) return planSmartAutoTap(state, seatId, cost);
  const seat = state.seats[seatId];
  const battlefield = seat.battlefield.map((p) => (p.instanceId === permId ? { ...p, tapped: true } : p));
  return planSmartAutoTap({ ...state, seats: { ...state.seats, [seatId]: { ...seat, battlefield } } }, seatId, cost);
}

export function arenaCanAffordActivatedAbility(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  ability: ParsedActivatedAbility
): boolean {
  if (ability.requiresTap) {
    if (perm.tapped) return false;
    if (waitsToTap(state, perm)) return false;
  }
  const life = lifeToPay(state, seatId, ability);
  if (life > 0 && state.seats[seatId].life <= life) {
    return false;
  }
  if (ability.ownTurnOnly && state.activeSeatId !== seatId) {
    return false;
  }
  if (!arenaMeetsAbilityTiming(state, seatId, perm.instanceId, ability)) return false;
  if (ability.script?.target && !ability.script.target.optional && getAbilityTargets(state, seatId, getArenaPermanentCardDef(perm)!, ability, perm.instanceId).length === 0) {
    return false;
  }
  if (!ability.manaCost && arenaAbilityTax(state, seatId) === 0) return true;
  return planAbilityMana(state, seatId, perm.instanceId, ability, makeAbilityCostCard(ability)).canAfford;
}

/**
 * Activated Ability execution: automatically taps exact mana colors needed,
 * then resolves the activated ability (with optional target).
 */
/**
 * Pre-payment gate mirroring arenaActivateCardAbility guards (winner/seat/perm/
 * ability/ownTurnOnly/tap/sickness/lifeCost). Prevents Smart Auto-Tap from
 * spending or tapping mana for an activation that would no-op.
 */
export function canActivateAbilityNow(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  ability: ParsedActivatedAbility
): boolean {
  if (state.winnerTeam) return false;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return false;
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm) return false;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card) return false;
  const parsed = permanentAbilities(card, perm).find((a) => a.id === ability.id);
  if (!parsed) return false;
  return arenaCanAffordActivatedAbility(state, seatId, perm, parsed);
}
export function arenaActivateCardAbilitySmart(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string,
  ability: ParsedActivatedAbility,
  target?: ArenaTarget,
  xValue?: number
): ArenaDuelState {
  // Guards run BEFORE payment so a failed activation never leaks tapped mana.
  if (!canActivateAbilityNow(state, seatId, permId, ability)) return state;
  let next = state;
  const x = HAS_X.test(ability.manaCost) ? (xValue ?? getAbilityMaxX(state, seatId, ability)) : undefined;
  // X = 0 does nothing: only the player may ask for that.
  if (x !== undefined && x <= 0 && xValue === undefined) return state;
  const costCard = makeAbilityCostCard(ability, x);
  if (ability.manaCost || arenaAbilityTax(state, seatId) > 0) {
    const plan = planAbilityMana(state, seatId, permId, ability, costCard);
    if (!plan.canAfford) return state;
    for (const step of plan.tapChoices) {
      next = arenaTapMana(next, seatId, step.permId, step.color, step.filter);
    }
  }
  if (!canPayWardToo(state, seatId, costCard, target)) return state;
  // Engine returns the same reference on a rejected activation: roll back the auto-tap too.
  const activated = arenaActivateCardAbility(next, seatId, permId, ability.id, target, x);
  return activated === next ? state : activated;
}

/**
 * Checks whether a Vehicle can be crewed right now by untapped creatures with total power >= Crew N.
 */
export function arenaCanCrewVehicle(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent
): boolean {
  if (state.winnerTeam || perm.isCrewedThisTurn) return false;
  const seat = state.seats[seatId];
  if (!seat || seat.eliminated) return false;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card || getPermanentSubtype(card) !== 'VEHICLE') return false;
  const crewNeed = crewCost(state, seatId, card);
  const availPower = seat.battlefield
    .filter(
      (p) =>
        p.instanceId !== perm.instanceId &&
        !p.tapped &&
        isPermanentCurrentlyCreature(state, p)
    )
    .reduce((acc, p) => acc + arenaGetEffectiveStats(state, p).power, 0);
  return availPower >= crewNeed;
}

/** The level-up ability read from the card's text, when it was. */
export const scriptedLevel = (card: CardDef, level: number): ParsedActivatedAbility | undefined =>
  parseCardActivatedAbilities(card).find((a) => {
    const op = a.script?.ops[0];
    return op?.op === 'LEVEL' && op.level === level;
  });

/**
 * Returns the next Class Level info if the Class can currently level up (including Smart Auto-Tap).
 */
export function arenaGetNextClassLevel(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent
): { level: number; manaCost: string; canAfford: boolean } | null {
  if (state.winnerTeam) return null;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card || getPermanentSubtype(card) !== 'CLASS') return null;
  const curLevel = Math.max(1, perm.counters?.charge ?? 1);
  const nextDef = parseClassLevels(card).find((l) => l.level === curLevel + 1);
  if (!nextDef) return null;
  const isMain =
    state.activeSeatId === seatId &&
    (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  const costCard: CardDef = {
    ...card,
    id: `class_lvl_${card.id}_${nextDef.level}`,
    manaCost: nextDef.manaCost,
    cmc: 0,
    regionTag: 'COST',
  };
  const plan = planSmartAutoTap(state, seatId, costCard);
  return {
    level: nextDef.level,
    manaCost: nextDef.manaCost,
    canAfford: isMain && plan.canAfford,
  };
}

/**
 * Smart 1-Click Class Level Up: taps exact mana colors needed via Smart Auto-Tap and upgrades the Class.
 */
export function arenaLevelUpClassSmart(
  state: ArenaDuelState,
  seatId: SeatId,
  permId: string
): ArenaDuelState {
  const seat = state.seats[seatId];
  if (!seat) return state;
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (!perm) return state;
  const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
  if (!card || getPermanentSubtype(card) !== 'CLASS') return state;
  const read = scriptedLevel(card, Math.max(1, perm.counters?.charge ?? 1) + 1);
  if (read) return arenaActivateCardAbilitySmart(state, seatId, permId, read);
  const curLevel = Math.max(1, perm.counters?.charge ?? 1);
  const nextDef = parseClassLevels(card).find((l) => l.level === curLevel + 1);
  if (!nextDef) return state;

  // Official MTG: level-up is sorcery-speed (own main phase). Guard BEFORE Smart Auto-Tap
  // so a failed level-up never leaks tapped mana.
  const isMain =
    state.activeSeatId === seatId &&
    (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  if (!isMain) return state;

  const costCard: CardDef = {
    ...card,
    id: `class_lvl_${card.id}_${nextDef.level}`,
    manaCost: nextDef.manaCost,
    cmc: 0,
    regionTag: 'COST',
  };
  const plan = planSmartAutoTap(state, seatId, costCard);
  if (!plan.canAfford) return state;
  let next = state;
  for (const step of plan.tapChoices) {
    next = arenaTapMana(next, seatId, step.permId, step.color, step.filter);
  }
  return arenaLevelUpClass(next, seatId, permId);
}

/** More than this in one turn would only keep the player waiting. */
const RIVAL_ABILITIES_PER_TURN = 15;

const makesTokens = (ab: ParsedActivatedAbility): boolean =>
  Boolean(ab.script?.ops.some((op) => op.op === 'TOKEN'));

/** Tries an ability on every legal target and keeps the best result, if it is worth its cost. */
function bestScriptUse(
  state: ArenaDuelState,
  seatId: SeatId,
  card: CardDef,
  perm: ArenaPermanent,
  ab: ParsedActivatedAbility
): { target?: ArenaTarget } | null {
  // Permanents given up and cards discarded are already missing from the resulting position.
  const choices: Array<ArenaTarget | undefined> =
    ab.targetMode === 'NONE' ? [undefined] : getAbilityTargets(state, seatId, card, ab, perm.instanceId).slice(0, 24);
  const base = scorePosition(state, seatId);
  let best: { target?: ArenaTarget; gain: number } | null = null;
  for (const target of choices) {
    const used = arenaActivateCardAbilitySmart(state, seatId, perm.instanceId, ab, target);
    if (used === state) continue;
    const gain = scorePosition(arenaResolveWholeStack(used), seatId) - base;
    if (gain > (best?.gain ?? 0.5)) best = { target, gain };
  }
  return best;
}

const AUTO_SAFE_ABILITY_KINDS: ReadonlySet<ParsedActivatedAbility['effectKind']> =
  new Set([
    'DAMAGE_CREATURES_COUNT',
    'DAMAGE_FIXED',
    'PUMP_SELF',
    'ADD_PLUS_ONE_ALL_ARTIFACTS',
    'ADD_PLUS_ONE_SELF',
    'DRAW_CARD',
    'EXILE_GRAVEYARD_PUMP',
    'CREATE_TOKEN',
    'GAIN_LIFE',
    'ANIMATE_SELF',
  ]);

function playerHasCastableSpell(state: ArenaDuelState): boolean {
  const p = state.seats.PLAYER;
  if (!p || p.eliminated) return false;
  for (const h of p.hand) {
    const c = CARDS_BY_ID.get(extractCardId(h));
    if (!c || c.type === 'LAND') continue;
    if (
      arenaCanAffordWithAutoTap(state, 'PLAYER', c, {
        excludeHandInstanceId: h,
      })
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Auto-Habilidades (opt-in): automatically fires at most ONE safe, beneficial
 * non-targeted activated ability of the human player during a Main phase.
 * Heuristics that protect the player:
 * - Never sacrifices own permanents;
 * - Never spends mana while a spell is still castable from hand;
 * - Never taps a creature during Main 1 (it may be needed to attack/block).
 */
export function arenaAutoActivatePlayerAbilities(
  state: ArenaDuelState
): ArenaDuelState {
  if (state.winnerTeam || state.activeSeatId !== 'PLAYER') return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;
  if (state.stack.length > 0) return state;
  if (
    state.pendingHandReveal ||
    state.pendingScry ||
    state.coinFlip.status !== 'DONE' ||
    state.mulligan.status !== 'DONE'
  ) {
    return state;
  }
  const seat = state.seats.PLAYER;
  if (!seat || seat.eliminated) return state;

  const canSpendMana = !playerHasCastableSpell(state);

  for (const perm of seat.battlefield) {
    const card = CARDS_BY_ID.get(extractCardId(perm.cardId));
    if (!card || card.type === 'LAND' || perm.isToken) continue;
    for (const ab of permanentAbilities(card, perm)) {
      if (ab.targetMode !== 'NONE') continue;
      if (ab.requiresSacrificeSelf) continue;
      const freeGain =
        ab.script?.ops.every((op) => ['TOKEN', 'ARTIFACT_TOKEN', 'DRAW', 'GAIN_LIFE'].includes(op.op)) &&
        !ab.cost?.sacrifice &&
        !ab.cost?.discard &&
        !ab.cost?.tapOthers &&
        ab.lifeCost === 0;
      if (!AUTO_SAFE_ABILITY_KINDS.has(ab.effectKind) && !freeGain) continue;
      if (
        ab.requiresTap &&
        state.phase === 'MAIN_1' &&
        card.type === 'CREATURE'
      ) {
        continue;
      }
      if (ab.manaCost && !canSpendMana) continue;
      if (!arenaCanAffordActivatedAbility(state, 'PLAYER', perm, ab)) continue;
      const next = arenaActivateCardAbilitySmart(
        state,
        'PLAYER',
        perm.instanceId,
        ab
      );
      if (next !== state) return next;
    }
  }
  return state;
}

/**
 * Plays the rivals' turns at once with the SAME decisions as the paced turn. It hands control back
 * on the player's turn or when an attack comes in and the player has a creature able to block:
 * skipping the animation never costs the player a block.
 */
export function arenaFastForwardAiTurns(
  state: ArenaDuelState,
  from: { stage: AiTurnStage; castsDone: number } = { stage: 'LAND', castsDone: 0 }
): { state: ArenaDuelState; stage: AiTurnStage; castsDone: number } {
  let next = state;
  let { stage, castsDone } = from;
  for (let guard = 0; guard < 400; guard += 1) {
    if (next.winnerTeam || next.activeSeatId === 'PLAYER') break;
    if (next.pendingScry || next.pendingHandReveal) break;
    if (next.stack.length > 0) {
      next = arenaStepStack(next);
      continue;
    }
    if (
      next.phase === 'COMBAT_DECLARE_BLOCKERS' &&
      next.combat.defenderSeatId === 'PLAYER' &&
      next.combat.attackers.length > 0
    ) {
      if (playerHasLegalBlocker(next)) return { state: next, stage: 'RESOLVE_COMBAT', castsDone };
      next = arenaResolveCombat(arenaAssignBlockers(next, []));
      stage = 'END_TURN';
      continue;
    }
    const seatId = next.activeSeatId;
    const step = arenaExecuteSingleAiStep(next, stage, castsDone, 'TURBO', false);
    next = step.nextState;
    const changedSeat = next.activeSeatId !== seatId;
    stage = changedSeat ? 'LAND' : step.nextStage;
    castsDone = changedSeat ? 0 : step.castsDone;
  }
  return next.activeSeatId === 'PLAYER'
    ? { state: next, stage: 'LAND', castsDone: 0 }
    : { state: next, stage, castsDone };
}

/**
 * Safe, bounded Smart Priority / Auto-Pass step:
 * - Never runs when holdPriority is active, coinFlip is pending, or match ended.
 * - Skips COMBAT_DECLARE_ATTACKERS automatically if player has 0 legal attackers.
 * - Resolves COMBAT_DAMAGE immediately when resolveAll is enabled.
 * - Passes empty MAIN phases automatically when autoPassTurn is enabled, bounded
 *   to at most 1 full turn cycle so infinite loops are mathematically impossible.
 */
export function arenaSmartAutoStep(
  state: ArenaDuelState,
  prefs: AutomationPrefs
): ArenaDuelState {
  if (
    prefs.holdPriority ||
    isIncomingAttackLethal(state) ||
    state.winnerTeam ||
    state.pendingHandReveal ||
    state.pendingScry ||
    state.stack.length > 0 ||
    state.coinFlip.status !== 'DONE' ||
    state.mulligan.status !== 'DONE'
  ) {
    return state;
  }

  let next = state;
  let guard = 0;
  let fullPasses = 0;
  let autoAbilityUses = 0;

  while (guard < 6 && !next.winnerTeam && next.activeSeatId === 'PLAYER') {
    guard += 1;
    if (next.pendingHandReveal || next.pendingScry) break;
    // Whatever is on the stack resolves before anything else is automated.
    if (next.stack.length > 0) break;

    // 0. Auto-Habilidades: fire safe non-targeted activated abilities (bounded to 2 per settle)
    if (prefs.autoAbilities && autoAbilityUses < 2) {
      const autoActivated = arenaAutoActivatePlayerAbilities(next);
      if (autoActivated !== next) {
        next = autoActivated;
        autoAbilityUses += 1;
        continue;
      }
    }

    // 1. Auto-skip combat if player has 0 legal attackers
    if (
      next.phase === 'COMBAT_DECLARE_ATTACKERS' &&
      !next.seats.PLAYER.battlefield.some((p) => arenaCanAttack(p, next))
    ) {
      next = {
        ...next,
        phase: 'MAIN_2',
        log: [...next.log, '⚡ [Smart Priority] Sem atacantes aptos — avançado para Main 2.'],
      };
      continue;
    }

    // 2. Auto-resolve combat damage when "Resolver Tudo" is ON
    if (next.phase === 'COMBAT_DAMAGE' && prefs.resolveAll && !rivalOrMine(next)) {
      next = arenaResolveCombat(next);
      continue;
    }

    // 3. Auto-Pass Turn when player has no useful legal actions (bounded to 1 rotation!)
    if (
      prefs.autoPassTurn &&
      fullPasses < 1 &&
      (next.phase === 'MAIN_1' || next.phase === 'MAIN_2') &&
      !hasUsefulPlayerAction(next)
    ) {
      fullPasses += 1;
      next = arenaFastForwardAiTurns(arenaEndTurn(next)).state;
      continue;
    }

    break;
  }

  return next;
}

