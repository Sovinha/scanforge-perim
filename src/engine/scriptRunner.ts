import { CARDS_BY_ID } from './catalog';
import { BACK_SUFFIX, frontFaceId, isBackFace } from './cardFaces';
import { extractCardId } from './duelTypes';
import { isPlaneswalkerCard } from './officialMtgRules';
import { localizeTokenKeywords } from './cardRules';
import { findTrigger, getCardScripts, keywordCounters, madnessCost, MADNESS_ID, WARD_ID, type TriggerEvent } from './cardScripts';
import { findActivatedAbility, parseCardActivatedAbilities } from './activatedAbilities';
import { ensureTextToken, getDynamicCardRecord, textTokenId } from './dynamicCards';
import { getCanonicalCardData } from './cardCanonical';
import { localizeTokenSubtype } from './tokenArt';
import { describeAbilityScript, describeCost } from './abilityScriptText';
import { printedLinePt } from './printedLinePt';
import { nameSourceAsTilde } from './cardScripts';
import type {
  AbilityCost,
  AbilityScript,
  AbilitySort,
  CardFilter,
  CopyChanges,
  Color,
  PermFilter,
  ScriptAmount,
  ScriptCondition,
  ScriptCounter,
  RevealTo,
  ScriptOp,
  ScriptPlayers,
  ScriptRef,
  ScriptTarget,
} from './abilityScript';
import { moodOf } from './abilityScript';
import { entersSilently, extraTriggers, mutedBy, tableDamage } from './tableRules';
import type { ArenaTokenKind } from './mtgAdvancedMechanics';
import type { CardDef, ManaColor } from './types';
import {
  abilityTurnKey,
  addCounterToPermanent,
  applyAllCastTriggers,
  applyEtbTriggers,
  applyHpDelta,
  applyLeaveBattlefieldTriggers,
  arenaAmass,
  arenaCanPlanMana,
  arenaCreateToken,
  arenaEquipArtifact,
  arenaGetEffectiveStats,
  arenaHasKeyword,
  arenaHasProtectionFromCard,
  arenaTokenMultiplier,
  askNextPick,
  askOwnHandPick,
  asksSeat,
  cardNames,
  cardWorth,
  cardsInZone,
  checkArenaWinner,
  costPicks,
  coverCost,
  dealDamageToPermanent,
  dealsWithered,
  delayToEndStep,
  poison,
  fetchCommander,
  destroyPermanent,
  detachAurasFromTarget,
  drawCards,
  emptyCounters,
  enforceLegendRuleSba,
  executeOracleActions,
  fightCreatures,
  getArenaPermanentCardDef,
  getEnemySeatIds,
  getEffectiveArenaKeywords,
  canAimAtPlayer,
  isAllColors,
  isUntouchable,
  manaColorsOf,
  wardCosts,
  YARD_PLAY_TAG,
  getPrintedKeywords,
  impulseExile,
  isPermanentCurrentlyCreature,
  isStackItemCounterable,
  killArenaCreature,
  leavingCardId,
  makeCostStub,
  matchesCardFilter,
  matchesPermFilter,
  payDiscard,
  permanentValue,
  putCardOntoBattlefield,
  removeLoyalty,
  setPermanent,
  shieldPlayer,
  shuffle,
  shuffleLibrary,
  spellMatchesCostFilter,
  towerScry,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaSeatState,
  type ArenaTarget,
  type PendingHandReveal,
  type SeatId,
  type StackItem,
} from './arenaDuel';

/**
 * Carries out what `abilityScript.ts` read. A script may stop to ask the player something: what is
 * left of it waits in `pendingScript` and goes on when the answer comes. Rivals, absent players and
 * trial runs always answer by themselves, so a script can never leave a match waiting.
 */

export interface LastKnown {
  seatId: SeatId;
  perm: ArenaPermanent;
  power: number;
  toughness: number;
  mv: number;
}

/** What happened, for the trigger that is answering to it. */
export interface ScriptEventInfo {
  perm?: LastKnown;
  /** The other player involved: attacked, damaged, whose turn it is, who cast the spell. */
  seatId?: SeatId;
  amount?: number;
  cardId?: string;
  stackId?: string;
  /** The creature on the other side of a block or of combat damage. */
  other?: LastKnown;
}

/** Parts of an ability that wait for a later step. */
export interface DelayedScript {
  at: Extract<ScriptOp, { op: 'DELAY' }>['at'];
  run: ScriptRun;
  ops: ScriptOp[];
}

export interface ScriptRun {
  seatId: SeatId;
  cardId: string;
  permId: string;
  /** The source as it last existed. */
  source?: LastKnown;
  picks: Array<ArenaTarget | null>;
  /** The chosen permanents as they were when the script began. */
  known: Record<string, LastKnown>;
  x: number;
  kicked?: boolean;
  event?: ScriptEventInfo;
  created: string[];
  /** Permanents on the table before the question that is open now. */
  before?: string[];
  /** How many things the last part of the effect touched. */
  done: number;
  paid?: LastKnown;
  /** Mana value of the last card shown. */
  shown?: number;
  /** The spell this effect countered. */
  countered?: { seatId: SeatId; mv: number };
  /** The spell this effect copied. */
  copied?: string;
  /** Reply to the question the first waiting part asked. */
  answer?: number;
  stackId?: string;
  /** The activated ability being resolved. */
  abilityId?: string;
  /** Or the triggered one. */
  triggerId?: string;
  /** A copy of a spell: there is no card behind it. */
  copy?: boolean;
  /** Color of each mana paid for the spell. */
  mana?: ManaColor[];
  /** The spell was cast from a graveyard. */
  fromYard?: boolean;
  /** Waited for a later step: the spell it came from has left the stack. */
  later?: boolean;
  /** Where in the graveyard the card discarded to cast this spell is. */
  discardedAt?: number;
  convokers?: string[];
  /** How many cards each exile zone had before this effect exiled some. */
  exiledFrom?: Partial<Record<SeatId, number>>;
}

/** Parts of an effect that only exist while it runs. */
export type RunOp =
  | ScriptOp
  | { op: 'GIVE_UP'; seatId: SeatId; filter: PermFilter; left: number; to?: 'HAND' }
  | { op: 'PICK'; slot: number; target: ScriptTarget; ops: ScriptOp[] }
  | { op: 'CONNIVED'; seatId: SeatId; permId: string; graveyard: number }
  | { op: 'EXPLORED'; seatId: SeatId; permId: string }
  | { op: 'ORDER_NEXT'; at: number; end: number }
  /** "If you don't": the hand is no bigger than it was. */
  | { op: 'TOOK_NONE'; hand: number; then: ScriptOp[] }
  /** What is left to cast among the cards an effect exiled. */
  | { op: 'CAST_NEXT'; pool: Array<{ cardId: string; owner: SeatId }>; pay?: 'ENERGY' }
  | { op: 'PAID'; then: ScriptOp[]; else: ScriptOp[] }
  /** Whether a commander that went to the hand goes to the command zone instead. */
  | { op: 'COMMANDER_HOME'; seatId: SeatId; cardId: string };

export interface PendingScript {
  run: ScriptRun;
  ops: RunOp[];
  /** Another script that was already waiting. */
  outer?: PendingScript | null;
}

const nameOf = (p: ArenaPermanent) => p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'permanente';
const cardOf = (id: string) => CARDS_BY_ID.get(extractCardId(id));
const COUNTER_PT: Record<ScriptCounter, string> = {
  plusOne: '+1/+1',
  minusOne: '-1/-1',
  charge: 'de carga',
  stun: 'de atordoamento',
  loyalty: 'de lealdade',
  shield: 'de escudo',
};

export function lastKnown(state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent): LastKnown {
  const { power, toughness } = arenaGetEffectiveStats(state, perm);
  const role = state.combat.attackers.includes(perm.instanceId)
    ? ('ATTACKER' as const)
    : state.combat.blockers.some((b) => b.blockerId === perm.instanceId)
      ? ('BLOCKER' as const)
      : undefined;
  if (role) perm = { ...perm, leftCombatAs: role };
  return { seatId, perm, power, toughness, mv: perm.isToken && !cardOf(perm.cardId) ? 0 : (getArenaPermanentCardDef(perm)?.cmc ?? 0) };
}

function findPerm(state: ArenaDuelState, id: string | undefined): { sid: SeatId; perm: ArenaPermanent } | undefined {
  if (!id) return undefined;
  for (const sid of state.seatOrder) {
    const perm = state.seats[sid].battlefield.find((p) => p.instanceId === id);
    if (perm) return { sid, perm };
  }
  return undefined;
}

const everyPerm = (state: ArenaDuelState) =>
  state.seatOrder.flatMap((sid) => (state.seats[sid].eliminated ? [] : state.seats[sid].battlefield.map((perm) => ({ sid, perm }))));

/** Stands for an X nobody has chosen yet: any mana value could still be the right one. */
export const ANY_X = 999;

/** Puts the chosen X in place of the word. */
export function withX<T extends PermFilter | CardFilter>(filter: T, x: number): T {
  if (filter.maxMv !== 'X' && filter.mv !== 'X') return filter;
  if (x === ANY_X && filter.mv === 'X') return { ...filter, mv: undefined };
  return { ...filter, ...(filter.maxMv === 'X' ? { maxMv: x } : {}), ...(filter.mv === 'X' ? { mv: x } : {}) };
}

// ── The script behind an item on the stack ─────────────────────────────────────────────────────

export function scriptOfItem(item: StackItem): AbilityScript | null {
  const card = CARDS_BY_ID.get(item.cardId);
  if (!card) return null;
  const ability = item.ability;
  if (!ability) {
    if (item.kind !== 'SPELL' || (card.type !== 'INSTANT' && card.type !== 'SORCERY')) return null;
    const modes = getCardScripts(card).spell;
    return modes?.[item.chosenModeIndex ?? 0]?.script ?? null;
  }
  if (ability.type === 'ACTIVATED') return findActivatedAbility(card, ability.abilityId)?.script ?? null;
  if (ability.type === 'TRIGGER') {
    if (ability.trigger?.effect !== 'SCRIPT') return null;
    return findTrigger(card, ability.trigger.scriptId)?.script ?? null;
  }
  if (ability.type === 'LOYALTY') return ability.scriptIndex === undefined ? null : (getCardScripts(card).loyalty[ability.scriptIndex] ?? null);
  if (ability.type === 'CHAPTER') return getCardScripts(card).chapters[ability.scriptIndex ?? -1]?.script ?? null;
  return null;
}

// ── Targets ────────────────────────────────────────────────────────────────────────────────────

export interface TargetSource {
  seatId: SeatId;
  card: CardDef;
  permId: string;
  x?: number;
}

export function isLegalPick(state: ArenaDuelState, from: TargetSource, wanted: ScriptTarget, pick: ArenaTarget): boolean {
  const seat = state.seats[pick.seatId];
  if (!seat || seat.eliminated) return false;
  if (wanted.above !== undefined && (from.x ?? 0) <= wanted.above) return false;
  if (!pick.permanentId) {
    return Boolean(wanted.players) && canAimAtPlayer(state, from.seatId, pick.seatId) && (wanted.players === 'ANY' || seat.teamId !== state.seats[from.seatId].teamId);
  }
  const perm = seat.battlefield.find((p) => p.instanceId === pick.permanentId);
  if (!perm || !wanted.filter || arenaHasKeyword(perm, 'shroud')) return false;
  if (seat.teamId !== state.seats[from.seatId].teamId && arenaHasKeyword(perm, 'hexproof')) return false;
  if (arenaHasProtectionFromCard(perm, from.card)) return false;
  return matchesPermFilter(state, from.seatId, perm, withX(wanted.filter, from.x ?? 0), from.permId);
}

/** Every legal choice for one target; the same permanent is never taken twice. */
export function legalPicks(state: ArenaDuelState, from: TargetSource, wanted: ScriptTarget, taken: ReadonlyArray<ArenaTarget | null> = []): ArenaTarget[] {
  return state.seatOrder
    .flatMap((sid): ArenaTarget[] => [
      ...(wanted.players ? [{ seatId: sid, face: true }] : []),
      ...(wanted.filter ? state.seats[sid].battlefield.map((p) => ({ seatId: sid, permanentId: p.instanceId })) : []),
    ])
    .filter(
      (t) =>
        (wanted.rival === undefined || t.seatId === getEnemySeatIds(state, from.seatId)[wanted.rival]) &&
        !taken.some((x) => x && x.permanentId === t.permanentId && x.seatId === t.seatId) && isLegalPick(state, from, wanted, t)
    );
}

function damageAimedAt(ops: ReadonlyArray<ScriptOp>, slot: number, x: number): number | undefined {
  for (const op of ops) {
    if (op.op !== 'DAMAGE') continue;
    const aimed = op.slots?.includes(slot) || (typeof op.to === 'object' && 'ref' in op.to && op.to.ref === 'TARGET' && (op.to.slots ?? [0]).includes(slot));
    if (!aimed) continue;
    if (typeof op.amount === 'number') return op.amount;
    if (op.amount.of === 'X') return x;
  }
  return undefined;
}

/** "Destroy target creature if it has mana value 2 or less": aimed at anything else, nothing happens. */
function missesTarget(state: ArenaDuelState, from: TargetSource, slot: number, ops: ReadonlyArray<ScriptOp>, perm: ArenaPermanent): boolean {
  const about = (ref: ScriptRef) => ref.ref === 'TARGET' && (ref.slots ?? [0]).includes(slot);
  let asked = false;
  const live = (list: ReadonlyArray<ScriptOp>): ScriptOp[] =>
    list.flatMap((op) => {
      if (op.op !== 'IF') return [op];
      if (op.cond.is === 'MATCHES' && about(op.cond.ref)) {
        asked = true;
        const fits = matchesPermFilter(state, from.seatId, perm, withX(op.cond.filter, from.x ?? 0), from.permId) !== Boolean(op.cond.not);
        return live(fits ? op.then : op.else);
      }
      return live(holds(state, looseRun(from.seatId, from.card.id, from.permId), op.cond) ? op.then : op.else);
    });
  const left = live(ops);
  return asked && moodOf(left, slot) === undefined;
}

/** How good a choice is for whoever controls the effect; below zero it only hurts them. */
export function pickScore(state: ArenaDuelState, from: TargetSource, wanted: ScriptTarget, slot: number, ops: ReadonlyArray<ScriptOp>, pick: ArenaTarget): number {
  const friendly = state.seats[pick.seatId].teamId === state.seats[from.seatId].teamId;
  const good = wanted.mood === 'GOOD';
  const side = friendly === good ? 1 : -1;
  const damage = damageAimedAt(ops, slot, from.x ?? 0);
  if (!pick.permanentId) {
    if (damage !== undefined && !friendly && state.seats[pick.seatId].life <= damage) return 1000;
    return side * (4 + (damage ?? 0) + (pick.seatId === from.seatId && good ? 1 : 0));
  }
  const perm = state.seats[pick.seatId].battlefield.find((p) => p.instanceId === pick.permanentId);
  if (!perm) return -1000;
  if (missesTarget(state, from, slot, ops, perm)) return -1;
  let worth = 1 + permanentValue(state, perm);
  if (damage !== undefined && isPermanentCurrentlyCreature(state, perm)) {
    const left = arenaGetEffectiveStats(state, perm).toughness;
    worth = left <= damage ? worth + 8 : Math.max(0.5, damage / Math.max(1, left));
  }
  if (good && isPermanentCurrentlyCreature(state, perm)) worth += state.combat.attackers.includes(perm.instanceId) ? 6 : perm.tapped ? 0 : 1;
  return side * worth;
}

export function bestPick(
  state: ArenaDuelState,
  from: TargetSource,
  wanted: ScriptTarget,
  slot: number,
  ops: ReadonlyArray<ScriptOp>,
  taken: ReadonlyArray<ArenaTarget | null> = []
): ArenaTarget | null {
  let best: { pick: ArenaTarget; score: number } | null = null;
  for (const pick of legalPicks(state, from, wanted, taken)) {
    const score = pickScore(state, from, wanted, slot, ops, pick);
    if (!best || score > best.score) best = { pick, score };
  }
  return best && !(wanted.optional && best.score < 0) ? best.pick : null;
}

const sourceOf = (item: StackItem, card: CardDef): TargetSource => ({
  seatId: item.controller,
  card,
  permId: item.ability?.sourcePermId ?? '',
  x: item.xValue ?? 0,
});

const pickedSoFar = (item: StackItem): Array<ArenaTarget | null> => item.picks ?? (item.target ? [item.target] : []);

/** The next target the controller of `item` has something to decide about. */
export function nextPick(state: ArenaDuelState, item: StackItem): { slot: number; picks: Array<ArenaTarget | null>; options: ArenaTarget[]; optional: boolean } | null {
  const card = CARDS_BY_ID.get(item.cardId);
  const script = card && scriptOfItem(item);
  if (!card || !script) return null;
  const picks = [...pickedSoFar(item)];
  const from = sourceOf(item, card);
  while (picks.length < script.targets.length) {
    const wanted = script.targets[picks.length];
    const options = legalPicks(state, from, wanted, picks);
    if (options.length > 1 || (options.length === 1 && wanted.optional)) {
      return { slot: picks.length, picks, options, optional: Boolean(wanted.optional) };
    }
    picks.push(options[0] ?? null);
  }
  return null;
}

/** Whether every target that isn't optional has something legal to take. */
export function hasLegalTargets(state: ArenaDuelState, from: TargetSource, script: AbilityScript): boolean {
  const taken: ArenaTarget[] = [];
  for (const wanted of script.targets) {
    const [first] = legalPicks(state, from, wanted, taken);
    if (first) taken.push(first);
    else if (!wanted.optional) return false;
  }
  return true;
}

// ── Reading the table for the script ──────────────────────────────────────────────────────────

function permsOf(state: ArenaDuelState, run: ScriptRun, ref: ScriptRef): Array<{ sid: SeatId; perm: ArenaPermanent }> {
  const one = (id: string | undefined) => {
    const found = findPerm(state, id);
    return found ? [found] : [];
  };
  switch (ref.ref) {
    case 'SELF':
      return one(run.permId);
    case 'TARGET':
      return (ref.slots ?? [0]).flatMap((slot) => one(run.picks[slot]?.permanentId));
    case 'EVENT':
      return one(run.event?.perm?.perm.instanceId);
    case 'OTHER':
      return one(run.event?.other?.perm.instanceId);
    case 'ATTACHED': {
      const source = findPerm(state, run.permId)?.perm ?? run.source?.perm;
      return one(source?.attachedToPermId ?? source?.equippedToPermId);
    }
    case 'CREATED':
      return run.created.flatMap((id) => one(id));
    case 'EACH': {
      const only = ref.of && playersOf(state, run, ref.of);
      const filter = withX(ref.filter, run.x);
      const all = everyPerm(state).filter(({ sid, perm }) => (!only || only.includes(sid)) && matchesPermFilter(state, run.seatId, perm, filter, run.permId));
      return ref.upTo === undefined ? all : all.slice(0, amountOf(state, run, ref.upTo));
    }
  }
}

/** The permanents of `ref`, or what is remembered of those already gone (CR 608.2h). */
function knownOf(state: ArenaDuelState, run: ScriptRun, ref: ScriptRef): LastKnown[] {
  const live = permsOf(state, run, ref).map(({ sid, perm }) => lastKnown(state, sid, perm));
  if (live.length > 0) return live;
  if (ref.ref === 'SELF') return run.source ? [run.source] : [];
  if (ref.ref === 'EVENT') return run.event?.perm ? [run.event.perm] : [];
  if (ref.ref === 'OTHER') return run.event?.other ? [run.event.other] : [];
  if (ref.ref === 'TARGET') {
    return (ref.slots ?? [0]).flatMap((slot) => run.known[run.picks[slot]?.permanentId ?? ''] ?? []);
  }
  return [];
}

function playersOf(state: ArenaDuelState, run: ScriptRun, who: ScriptPlayers): SeatId[] {
  const alive = (ids: Array<SeatId | undefined>) => ids.filter((id): id is SeatId => id !== undefined && !state.seats[id].eliminated);
  if (who === 'YOU') return alive([run.seatId]);
  if (who === 'EACH_OPPONENT') return getEnemySeatIds(state, run.seatId);
  if (who === 'EACH_PLAYER') return alive([...state.seatOrder]);
  if (who === 'EVENT') return alive([run.event?.seatId]);
  if (who === 'COUNTERED') return alive([run.countered?.seatId]);
  if ('slot' in who) {
    const pick = run.picks[who.slot];
    return pick && !pick.permanentId ? alive([pick.seatId]) : [];
  }
  return alive([...new Set(knownOf(state, run, who.controllerOf).map((k) => k.seatId))]);
}

const colorsOf = (perm: ArenaPermanent): ManaColor[] =>
  isAllColors(perm) ? ['W', 'U', 'B', 'R', 'G'] : (perm.tokenColors ?? getArenaPermanentCardDef(perm)?.colors ?? []).filter((c) => c !== 'C');

export function amountOf(state: ArenaDuelState, run: ScriptRun, value: ScriptAmount, of: SeatId = run.seatId): number {
  if (typeof value === 'number') return value;
  const seat = state.seats[run.seatId];
  const flags = state.turnFlags;
  const enemies = getEnemySeatIds(state, run.seatId);
  const known = value.ref ? knownOf(state, run, value.ref) : [];
  const matching = () => {
    const filter = value.filter ? withX(value.filter, run.x) : { types: [], subtypes: [] };
    return everyPerm(state).filter(({ perm }) => matchesPermFilter(state, run.seatId, perm, filter, run.permId));
  };
  const most = (list: number[]) => Math.max(0, ...list);
  const read = (): number => {
    switch (value.of) {
      case 'COUNT':
        return matching().length;
      case 'GREATEST_TOUGHNESS':
        return most(matching().map(({ perm }) => arenaGetEffectiveStats(state, perm).toughness));
      case 'GREATEST_POWER':
        return most(matching().map(({ perm }) => arenaGetEffectiveStats(state, perm).power));
      case 'TOTAL_TOUGHNESS':
        return matching().reduce((sum, { perm }) => sum + arenaGetEffectiveStats(state, perm).toughness, 0);
      case 'TOTAL_POWER':
        return matching().reduce((sum, { perm }) => sum + arenaGetEffectiveStats(state, perm).power, 0);
      case 'GREATEST_MV':
        return most(matching().map(({ sid, perm }) => lastKnown(state, sid, perm).mv));
      case 'HAND':
        return seat.hand.length;
      case 'OPPONENT_HAND':
        return (state.seats[run.event?.seatId ?? run.picks.find((p) => p && !p.permanentId)?.seatId ?? enemies[0]] ?? seat).hand.length;
      case 'OPPONENT_LIFE':
        return Math.min(...enemies.map((e) => state.seats[e].life));
      case 'OPPONENT_POISON':
        return most(enemies.map((e) => state.seats[e].poisonCounters));
      case 'DIFFERENT_POWERS':
        return new Set(seat.battlefield.filter((p) => isPermanentCurrentlyCreature(state, p)).map((p) => arenaGetEffectiveStats(state, p).power)).size;
      case 'GRAVEYARD': {
        const filter = value.cards && withX(value.cards, run.x);
        // The spell resolving is still on the stack by the rules, so it isn't counted.
        const itself = run.permId === '' && !run.copy && !run.later && state.seats[run.seatId].graveyard.map((id) => extractCardId(id)).lastIndexOf(run.cardId) >= 0 ? 1 : 0;
        const yards = value.all
          ? state.seatOrder.flatMap((sid) => state.seats[sid].graveyard)
          : value.theirs
            ? enemies.flatMap((sid) => state.seats[sid].graveyard)
            : value.that
              ? state.seats[of].graveyard
              : seat.graveyard;
        const counted = itself && !value.theirs && (!value.that || of === run.seatId) && (!filter || matchesCardFilter(run.cardId, filter)) ? 1 : 0;
        return yards.filter((id) => !filter || matchesCardFilter(id, filter)).length - counted;
      }
      case 'EXPERIENCE':
        return seat.experience ?? 0;
      case 'YOUR_TURNS':
        return seat.turnsTaken ?? 0;
      case 'GRAVEYARD_TYPES':
        return ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'land', 'planeswalker', 'sorcery'].filter((t) =>
          (value.all ? state.seatOrder.flatMap((sid) => state.seats[sid].graveyard) : seat.graveyard).some((id) => matchesCardFilter(id, { types: [t], subtypes: [] }))
        ).length;
      case 'BEARER_POWER': {
        const bearer = seat.battlefield.find((p) => p.instanceId === seat.ring?.bearerId);
        return bearer ? arenaGetEffectiveStats(state, bearer).power : 0;
      }
      case 'SOURCE_POWER':
        return knownOf(state, run, { ref: 'SELF' })[0]?.power ?? 0;
      case 'X':
        return run.x;
      case 'EVENT':
        return run.event?.amount ?? 0;
      case 'DONE':
        return run.done;
      case 'POWER':
        return known.reduce((sum, k) => sum + k.power, 0);
      case 'TOUGHNESS':
        return known.reduce((sum, k) => sum + k.toughness, 0);
      case 'MANA_VALUE':
        return known[0]?.mv ?? (run.event?.cardId ? (cardOf(run.event.cardId)?.cmc ?? 0) : 0);
      case 'CARD_MV':
        return run.shown ?? 0;
      case 'COUNTERED_MV':
        return run.countered?.mv ?? 0;
      case 'DIFFERENT_NAMES':
        return new Set(matching().map(({ perm }) => perm.tokenName ?? extractCardId(perm.cardId))).size;
      case 'SACRIFICED_POWER':
        return run.paid?.power ?? 0;
      case 'SACRIFICED_TOUGHNESS':
        return run.paid?.toughness ?? 0;
      case 'SACRIFICED_MV':
        return run.paid?.mv ?? 0;
      case 'LIFE':
        return Math.max(0, state.seats[of].life);
      case 'COUNTERS':
        return known.reduce((sum, k) => sum + (k.perm.counters[value.counter ?? 'plusOne'] ?? 0), 0);
      case 'OPPONENTS':
        return enemies.length;
      case 'DEVOTION':
        return seat.battlefield.reduce((sum, p) => {
          const cost = p.isToken ? '' : (getArenaPermanentCardDef(p)?.manaCost ?? '');
          return sum + (cost.match(/\{[^}]+\}/g) ?? []).filter((s) => value.colors?.some((c) => s.includes(c))).length;
        }, 0);
      case 'COLORS_SPENT':
        return new Set((run.mana ?? run.source?.perm.cast?.mana ?? []).filter((c) => c !== 'C')).size;
      case 'MANA_SPENT':
        return (run.mana ?? run.source?.perm.cast?.mana ?? []).filter((c) => !value.colors || value.colors.some((k) => k === c)).length;
      case 'SPELL_MANA':
        return state.stack.find((s) => s.id === run.event?.stackId)?.mana?.length ?? 0;
      case 'EMPTY_HANDS':
        return enemies.filter((e) => state.seats[e].hand.length === 0).length;
      case 'HURT_OPPONENTS':
        return enemies.filter((e) => (flags.lifeLostBySeat?.[e] ?? 0) > 0).length;
      case 'ATTACKING_KIN': {
        const [self] = known;
        if (!self) return 0;
        const kin = creatureTypesOf(self.perm);
        return state.combat.attackers.filter((id) => {
          const other = id === self.perm.instanceId ? undefined : findPerm(state, id)?.perm;
          if (!other) return false;
          const types = creatureTypesOf(other);
          return types === 'ALL' ? kin === 'ALL' || kin.length > 0 : kin === 'ALL' ? types.length > 0 : types.some((t) => kin.includes(t));
        }).length;
      }
      case 'DOMAIN':
        return ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter((t) =>
          seat.battlefield.some((p) => matchesPermFilter(state, run.seatId, p, { types: [], subtypes: [t] }))
        ).length;
      case 'COLORS':
        return new Set(seat.battlefield.flatMap(colorsOf)).size;
      case 'TABLE_SPELLS':
        return Object.values(flags.spellsCastBySeat ?? {}).reduce((sum: number, n) => sum + (n ?? 0), 0);
      case 'REPLICATED':
        return state.stack.find((s) => s.id === run.event?.stackId)?.replicated ?? 0;
      case 'SPELLS_CAST':
        return flags.spellsCastBySeat?.[run.seatId] ?? 0;
      case 'CARDS_DRAWN':
        return flags.drawnBySeat?.[run.seatId] ?? 0;
      case 'CREATURES_DIED':
        return flags.creatureDeaths ?? 0;
      case 'LIFE_GAINED':
        return flags.lifeGainedBySeat?.[run.seatId] ?? 0;
      case 'LIFE_LOST':
        return value.ref ? (flags.lifeLostBySeat?.[run.seatId] ?? 0) : value.all ? most(state.seatOrder.map((e) => flags.lifeLostBySeat?.[e] ?? 0)) : most(enemies.map((e) => flags.lifeLostBySeat?.[e] ?? 0));
    }
  };
  let n = read() * value.times;
  if (value.half) n = value.half === 'UP' ? Math.ceil(n / 2) : Math.floor(n / 2);
  return n + (value.plus ?? 0);
}

export function holds(state: ArenaDuelState, run: ScriptRun, cond: ScriptCondition): boolean {
  const flip = (ok: boolean, not?: boolean) => (not ? !ok : ok);
  const source = findPerm(state, run.permId)?.perm;
  switch (cond.is) {
    case 'ALL':
      return cond.of.every((c) => holds(state, run, c));
    case 'ANY':
      return cond.of.some((c) => holds(state, run, c));
    case 'NOT':
      return !holds(state, run, cond.of);
    case 'COMPARE': {
      const n = amountOf(state, run, cond.amount);
      return (cond.min === undefined || n >= amountOf(state, run, cond.min)) && (cond.max === undefined || n <= amountOf(state, run, cond.max));
    }
    case 'MATCHES': {
      const found = knownOf(state, run, cond.ref);
      return flip(found.length > 0 && found.every((k) => matchesPermFilter(state, run.seatId, k.perm, withX(cond.filter, run.x), run.permId)), cond.not);
    }
    case 'COMMANDER':
      return flip(state.seats[run.seatId].battlefield.some((p) => p.isCommander), cond.not);
    case 'TOP_CARD': {
      const [top] = state.seats[run.seatId].deck;
      return Boolean(top) && matchesCardFilter(extractCardId(top), cond.filter);
    }
    case 'MAIN_PHASE':
      return flip(state.phase === 'MAIN_1' || state.phase === 'MAIN_2', cond.not);
    case 'ATTACKED_THIS_TURN':
      return flip(source?.attackedOn === abilityTurnKey(state), cond.not);
    case 'YOUR_TURN':
      return flip(state.activeSeatId === run.seatId, cond.not);
    case 'KICKED':
      return flip(Boolean(run.kicked ?? run.source?.perm.cast?.kicked), cond.not);
    case 'RAID':
      return flip(Boolean(state.turnFlags.attackedBySeat?.[run.seatId]), cond.not);
    case 'MORBID':
      return flip(state.turnFlags.creaturesDiedThisTurn, cond.not);
    case 'REVOLT':
      return flip(Boolean(state.turnFlags.revoltActiveThisTurn), cond.not);
    case 'WAS_CAST':
      // "Whenever a creature you control enters, if you cast it": "it" is the one that entered.
      return flip(Boolean((run.event?.perm?.perm ?? source ?? run.source?.perm)?.cast), cond.not);
    case 'FROM_YARD':
      return flip(Boolean(run.fromYard), cond.not);
    case 'RESOLVED':
      return (state.turnFlags.resolved?.[`${run.permId}|${run.triggerId}`] ?? 0) === cond.times;
    case 'BLESSED':
      return flip(isBlessed(state, run.seatId), cond.not);
    case 'EXILED_CARD':
      return state.seatOrder.some((sid) => state.seats[sid].exile.slice(run.exiledFrom?.[sid] ?? Infinity).some((id) => matchesCardFilter(id, cond.filter)));
    case 'DISCARDED_CARD': {
      const gone = run.discardedAt === undefined ? undefined : state.seats[run.seatId].graveyard[run.discardedAt];
      return Boolean(gone) && flip(matchesCardFilter(gone!, cond.filter), cond.not);
    }
    case 'NONE_IN_HAND':
      return !state.seats[run.seatId].hand.some((id) => matchesCardFilter(id, cond.filter));
    case 'THEIR_TURN':
      return flip(state.activeSeatId === run.event?.seatId, cond.not);
    case 'SOURCE_TAPPED':
      return flip(Boolean(source?.tapped), cond.not);
    case 'SOURCE_ATTACKING':
      return flip(state.combat.attackers.includes(run.permId), cond.not);
    case 'SOURCE_HERE':
      return flip(Boolean(source), cond.not);
    case 'MONARCH':
      return flip(state.monarchSeatId === run.seatId, cond.not);
    case 'BEFORE_COMBAT':
      return state.phase === 'MAIN_1' && !state.turnFlags.attackedBySeat?.[state.activeSeatId];
    case 'IN_COMBAT':
      return state.combat.defenderSeatId !== null || state.phase.startsWith('COMBAT');
    case 'NO_SPELLS_LAST_TURN':
      return (state.lastTurnSpells?.total ?? 1) === 0;
    case 'TWO_SPELLS_LAST_TURN':
      return (state.lastTurnSpells?.most ?? 0) >= 2;
  }
}

// ── Costs paid while something resolves, and the unusual ones of activated abilities ──────────

const costFilterCards = (state: ArenaDuelState, seatId: SeatId, filter: CardFilter, count: number, skip?: string): string[] => {
  const worth = cardWorth(state.seats[seatId]);
  const pool = state.seats[seatId].graveyard.filter((id) => matchesCardFilter(id, filter));
  const at = skip ? pool.findIndex((id) => extractCardId(id) === skip) : -1;
  if (at >= 0) pool.splice(at, 1);
  return [...pool].sort((a, b) => worth(a) - worth(b)).slice(0, count);
};

const ownCreatures = (state: ArenaDuelState, seatId: SeatId) => state.seats[seatId].battlefield.filter((p) => isPermanentCurrentlyCreature(state, p));

/** Blight: the creature that loses the least with a -1/-1 counter. */
const blightPick = (state: ArenaDuelState, seatId: SeatId): ArenaPermanent | undefined =>
  ownCreatures(state, seatId).sort((a, b) => permanentValue(state, a) - permanentValue(state, b))[0];

/** Teamwork: as few creatures as possible with that much power together; null when there isn't enough. */
function teamFor(state: ArenaDuelState, seatId: SeatId, power: number): ArenaPermanent[] | null {
  const pool = ownCreatures(state, seatId)
    .filter((p) => !p.tapped)
    .map((perm) => ({ perm, power: arenaGetEffectiveStats(state, perm).power }))
    .sort((a, b) => a.power - b.power);
  const alone = pool.find((c) => c.power >= power);
  if (alone) return [alone.perm];
  const team: ArenaPermanent[] = [];
  let sum = 0;
  for (const c of pool.reverse()) {
    if (sum >= power) break;
    team.push(c.perm);
    sum += Math.max(0, c.power);
  }
  return sum >= power ? team : null;
}

/** Why the parts of a cost that aren't mana can't be paid now; null when they can. */
export function costBlock(state: ArenaDuelState, seatId: SeatId, permId: string, cost: AbilityCost): string | null {
  const seat = state.seats[seatId];
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  if (cost.life > 0 && (seat.life <= cost.life || isUntouchable(state, seatId, 'life'))) return 'Vida insuficiente.';
  if ((cost.energy ?? 0) > (seat.energy ?? 0)) return `Falta energia: precisa de ${cost.energy}.`;
  if (cost.untap && !perm?.tapped) return 'A carta precisa estar virada.';
  if ((cost.sacrificeSelf || cost.exileSelf || cost.bounceSelf) && !perm) return 'A carta saiu do campo.';
  if (cost.removeCounters && (perm?.counters[cost.removeCounters.counter] ?? 0) < cost.removeCounters.count) return 'Sem marcadores para tirar.';
  if (cost.sacrifice && !costPicks(state, seatId, permId, cost.sacrifice)) return 'Falta o que sacrificar.';
  if (cost.bounce && !costPicks(state, seatId, permId, cost.bounce)) return 'Falta o que devolver para a mão.';
  if (cost.tapOthers && !costPicks(state, seatId, permId, cost.tapOthers)) return 'Falta o que virar.';
  if (cost.discard > 0 && seat.hand.filter((id) => !cost.discardFilter || matchesCardFilter(id, cost.discardFilter)).length < cost.discard) {
    return 'Falta carta na mão para descartar.';
  }
  if (cost.exileFromGraveyard && costFilterCards(state, seatId, cost.exileFromGraveyard.filter, cost.exileFromGraveyard.count).length < cost.exileFromGraveyard.count) {
    return 'Faltam cartas no seu cemitério.';
  }
  if (cost.exileFromHand && seat.hand.filter((id) => matchesCardFilter(id, cost.exileFromHand!.filter)).length < cost.exileFromHand.count) return 'Falta carta na mão para exilar.';
  if (cost.blight && !blightPick(state, seatId)) return 'Falta uma criatura sua para receber o marcador.';
  if (cost.tapPower && !teamFor(state, seatId, cost.tapPower)) return `Faltam criaturas desviradas com poder total ${cost.tapPower}.`;
  if (cost.mill && seat.deck.length < cost.mill) return 'Faltam cartas no grimório.';
  if (cost.lifeX && seat.life <= 1) return 'Vida insuficiente.';
  if (cost.show) {
    const { hand, board } = cost.show;
    const there = seat.hand.some((id) => matchesCardFilter(id, hand)) || (board && costPicks(state, seatId, permId, { filter: board, count: 1 }));
    if (!there) return 'Falta a carta para mostrar.';
  }
  return null;
}

const editSeat = (state: ArenaDuelState, seatId: SeatId, patch: Partial<ArenaSeatState>): ArenaDuelState => ({
  ...state,
  seats: { ...state.seats, [seatId]: { ...state.seats[seatId], ...patch } },
});

/** Energy, exiled cards, milling, returned permanents: costs only the newer reader knows. */
export function payUnusualCosts(state: ArenaDuelState, seatId: SeatId, permId: string, cost: AbilityCost): ArenaDuelState {
  let next = state;
  if (cost.energy) next = editSeat(next, seatId, { energy: (next.seats[seatId].energy ?? 0) - cost.energy });
  if (cost.untap) next = setPermanent(next, seatId, permId, (p) => ({ ...p, tapped: false }));
  if (cost.addCounters) next = addCounterToPermanent(next, seatId, permId, { [cost.addCounters.counter]: cost.addCounters.count });
  if (cost.exileFromGraveyard) {
    const gone = costFilterCards(next, seatId, cost.exileFromGraveyard.filter, cost.exileFromGraveyard.count);
    const graveyard = [...next.seats[seatId].graveyard];
    for (const id of gone) graveyard.splice(graveyard.indexOf(id), 1);
    next = editSeat(next, seatId, { graveyard, exile: [...next.seats[seatId].exile, ...gone.map((id) => extractCardId(id))] });
  }
  if (cost.exileFromHand) {
    const worth = cardWorth(next.seats[seatId]);
    const { hand, exile } = next.seats[seatId];
    const gone = hand.filter((id) => matchesCardFilter(id, cost.exileFromHand!.filter)).sort((a, b) => worth(a) - worth(b)).slice(0, cost.exileFromHand.count);
    next = editSeat(next, seatId, { hand: hand.filter((id) => !gone.includes(id)), exile: [...exile, ...gone.map((id) => extractCardId(id))] });
    next = { ...next, log: [...next.log, `🌀 ${next.seats[seatId].name} exilou ${cardNames(gone)} da mão.`] };
  }
  if (cost.blight) {
    const hit = blightPick(next, seatId);
    if (hit) next = addCounterToPermanent(next, seatId, hit.instanceId, { minusOne: cost.blight });
  }
  for (const p of cost.tapPower ? (teamFor(next, seatId, cost.tapPower) ?? []) : []) next = setPermanent(next, seatId, p.instanceId, (x) => ({ ...x, tapped: true }));
  if (cost.mill) next = millCards(next, seatId, cost.mill).state;
  if (cost.discardHand) next = discardHand(next, seatId);
  for (const p of cost.bounce ? (costPicks(next, seatId, permId, cost.bounce) ?? []) : []) next = bouncePermanent(next, seatId, p);
  if (cost.bounceSelf) {
    const self = findPerm(next, permId);
    if (self) next = bouncePermanent(next, self.sid, self.perm);
  }
  return next;
}

function canPay(state: ArenaDuelState, run: ScriptRun, cost: AbilityCost, payer: SeatId): boolean {
  if (costBlock(state, payer, run.permId, cost)) return false;
  return !cost.mana || arenaCanPlanMana(state, payer, makeCostStub('script_cost', cost.mana.replace(/\{X\}/g, `{${run.x}}`)));
}

/** Pays everything; the caller already checked it can be paid. */
function payAll(state: ArenaDuelState, run: ScriptRun, cost: AbilityCost, payer: SeatId, label: string): { state: ArenaDuelState; paid?: LastKnown } | null {
  let next = state;
  let paid: LastKnown | undefined;
  if (cost.mana) {
    const covered = coverCost(next, payer, makeCostStub('script_cost', cost.mana.replace(/\{X\}/g, `{${run.x}}`)));
    if (!covered) return null;
    next = covered;
  }
  if (cost.removeCounters) next = addCounterToPermanent(next, payer, run.permId, { [cost.removeCounters.counter]: -cost.removeCounters.count });
  const fodder = cost.sacrifice ? (costPicks(next, payer, run.permId, cost.sacrifice) ?? []) : [];
  for (const p of cost.tapOthers ? (costPicks(next, payer, run.permId, cost.tapOthers) ?? []) : []) next = setPermanent(next, payer, p.instanceId, (x) => ({ ...x, tapped: true }));
  for (const p of fodder) {
    paid = lastKnown(next, payer, p);
    next = killArenaCreature(next, payer, p.instanceId, 'sacrifício', false, true, true);
  }
  next = payUnusualCosts(next, payer, run.permId, cost);
  if (cost.sacrificeSelf || cost.exileSelf) next = killArenaCreature(next, payer, run.permId, 'sacrifício', cost.exileSelf, true, true);
  if (cost.life > 0) next = applyHpDelta(next, payer, -cost.life, label);
  if (cost.discard > 0) next = payDiscard(next, payer, label, cost.discard, cost.discardFilter);
  return { state: next, paid };
}

export const looseRun = (seatId: SeatId, cardId: string, permId = ''): ScriptRun => ({ seatId, cardId, permId, picks: [], known: {}, x: 0, created: [], done: 0 });

/** Whether "Activate only if ..." is true for this permanent now. */
export const conditionHolds = (state: ArenaDuelState, seatId: SeatId, card: CardDef, permId: string, cond: ScriptCondition): boolean =>
  holds(state, looseRun(seatId, card.id, permId), cond);

/** Pays what a spell asks for besides mana (sacrifice, discard, life...). */
export const payCastCost = (state: ArenaDuelState, seatId: SeatId, card: CardDef, cost: AbilityCost) =>
  payAll(state, looseRun(seatId, card.id), { ...cost, mana: '' }, seatId, card.name) ?? { state };

// ── Small moves ────────────────────────────────────────────────────────────────────────────────

function millCards(state: ArenaDuelState, seatId: SeatId, count: number): { state: ArenaDuelState; gone: string[] } {
  const seat = state.seats[seatId];
  const gone = seat.deck.slice(0, Math.max(0, count));
  return {
    state: editSeat(state, seatId, { deck: seat.deck.slice(gone.length), graveyard: [...seat.graveyard, ...gone.map((id) => extractCardId(id))] }),
    gone,
  };
}

function discardHand(state: ArenaDuelState, seatId: SeatId): ArenaDuelState {
  const seat = state.seats[seatId];
  const next = editSeat(state, seatId, { hand: [], graveyard: [...seat.graveyard, ...seat.hand.map((id) => extractCardId(id))] });
  return seat.hand.reduce((s, id) => noteEvent(s, { on: 'DISCARDS', seatId, cardId: extractCardId(id) }), next);
}

/** Takes a permanent off the table without destroying it; its card goes where `place` puts it. */
function removePermanent(
  state: ArenaDuelState,
  sid: SeatId,
  perm: ArenaPermanent,
  place: (owner: ArenaSeatState, cardId: string) => Partial<ArenaSeatState>,
  toHand = false
): ArenaDuelState {
  const owner = perm.owner ?? sid;
  let next = editSeat(state, sid, { battlefield: state.seats[sid].battlefield.filter((p) => p.instanceId !== perm.instanceId) });
  next = {
    ...next,
    combat: {
      ...next.combat,
      attackers: next.combat.attackers.filter((id) => id !== perm.instanceId),
      blockers: next.combat.blockers.filter((b) => b.attackerId !== perm.instanceId && b.blockerId !== perm.instanceId),
    },
  };
  // Rule 903.9b: from the table to the hand or library, the command zone is only an option. Nobody wants the
  // library, and the hand is better (no tax), so the owner is only asked there (see BOUNCE).
  if (perm.isCommander && !toHand && next.seats[owner].commanderCardId) next = editSeat(next, owner, { commanderInZone: true });
  else if (!perm.isToken) next = editSeat(next, owner, place(next.seats[owner], extractCardId(leavingCardId(perm))));
  return detachAurasFromTarget(applyLeaveBattlefieldTriggers(next, sid, perm), perm.instanceId);
}

const bouncePermanent = (state: ArenaDuelState, sid: SeatId, perm: ArenaPermanent) =>
  removePermanent(state, sid, perm, (owner, id) => ({ hand: [...owner.hand, id] }), true);

/** Moves a permanent to another player's side of the table. */
export function changeControl(state: ArenaDuelState, permId: string, to: SeatId, until?: ArenaPermanent['controlUntil']): ArenaDuelState {
  const found = findPerm(state, permId);
  if (!found || found.sid === to || state.seats[to].eliminated) return state;
  const { sid, perm } = found;
  const owner = perm.owner ?? sid;
  const moved: ArenaPermanent = {
    ...perm,
    controller: to,
    owner: owner === to ? undefined : owner,
    controlUntil: until,
    summoningSickness: true,
  };
  const next = editSeat(state, sid, { battlefield: state.seats[sid].battlefield.filter((p) => p.instanceId !== permId) });
  return {
    ...editSeat(next, to, { battlefield: [...next.seats[to].battlefield, moved] }),
    combat: {
      ...state.combat,
      attackers: state.combat.attackers.filter((id) => id !== permId),
      blockers: state.combat.blockers.filter((b) => b.attackerId !== permId && b.blockerId !== permId),
    },
  };
}

/** Gives back what was only borrowed: until end of turn, or while its source stays. */
export function returnBorrowed(state: ArenaDuelState, endOfTurn: boolean): ArenaDuelState {
  let next = state;
  for (const { perm } of everyPerm(state)) {
    const until = perm.controlUntil;
    if (!until || !perm.owner) continue;
    if (until === 'TURN' ? endOfTurn : !findPerm(next, until.while)) next = changeControl(next, perm.instanceId, perm.owner);
  }
  for (const { sid, perm } of everyPerm(next)) {
    const { silenced, shaped } = perm;
    const quiet = silenced?.filter((x) => (x.while === 'TURN' ? !endOfTurn : findPerm(next, x.while)));
    if (silenced && quiet!.length < silenced.length) next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, silenced: quiet!.length > 0 ? quiet : undefined }));
    if (shaped && findPerm(next, shaped.while)?.sid !== shaped.seatId) {
      next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, ...shaped.before, shaped: undefined, permanentKeywords: p.permanentKeywords?.filter((k) => !shaped.keywords.includes(k)) }));
    }
  }
  // Whoever leaves or changes sides is no longer the Ring-bearer.
  for (const sid of next.seatOrder) {
    const { ring, battlefield } = next.seats[sid];
    if (ring?.bearerId && !battlefield.some((p) => p.instanceId === ring.bearerId)) next = editSeat(next, sid, { ring: { level: ring.level } });
  }
  return next;
}

// ── Questions ──────────────────────────────────────────────────────────────────────────────────

/** Only somebody at the table is asked, one question at a time. */
export function canAsk(state: ArenaDuelState, seatId: SeatId): boolean {
  return (
    asksSeat(state, seatId) &&
    !state.unattended &&
    !state.probingTrigger &&
    !state.pendingHandReveal &&
    !state.pendingScry
  );
}

/** `seatId` answers; by default, whoever controls the ability. */
type Question = { seatId?: SeatId; title: string; options: NonNullable<PendingHandReveal['options']> };

interface Step {
  state: ArenaDuelState;
  run?: ScriptRun;
  /** Parts to run before what was already waiting. */
  more?: RunOp[];
  ask?: Question;
}

/** Rough value of a position, to compare two ways of resolving the same effect. */
export function quickScore(state: ArenaDuelState, seatId: SeatId): number {
  const team = state.seats[seatId].teamId;
  if (state.winnerTeam) return state.winnerTeam === team ? 10000 : -10000;
  return state.seatOrder.reduce((sum, sid) => {
    const seat = state.seats[sid];
    const own = seat.teamId === team ? 1 : -1;
    const board = seat.battlefield.reduce((s, p) => {
      const stats = isPermanentCurrentlyCreature(state, p) ? arenaGetEffectiveStats(state, p) : { power: 0, toughness: 0 };
      return s + 2 + permanentValue(state, p) + stats.toughness * 0.5 + (p.tapped ? -0.5 : 0) + p.counters.loyalty + p.counters.charge * 0.3;
    }, 0);
    return sum + own * (seat.eliminated ? -500 : seat.life * 0.7 + Math.min(8, seat.hand.length) * 3 + board - seat.poisonCounters * 2 + (seat.energy ?? 0) * 0.3);
  }, 0);
}

/** The card id of the side that isn't showing, when it is known. */
function otherFace(cardId: string): string | undefined {
  const id = extractCardId(cardId);
  const other = isBackFace(id) ? frontFaceId(id) : id + BACK_SUFFIX;
  return CARDS_BY_ID.has(other) ? other : undefined;
}

/** Turns a double-faced permanent over; it stays the same permanent (CR 701.28). */
export function flipFace(state: ArenaDuelState, sid: SeatId, perm: ArenaPermanent): ArenaDuelState {
  const other = perm.isToken ? undefined : otherFace(perm.cardId);
  if (!other) return state;
  const next = setPermanent(state, sid, perm.instanceId, (p) => ({ ...p, cardId: other }));
  return { ...next, log: [...next.log, `🔄 ${nameOf(perm)} se transformou em ${cardOf(other)?.name}.`] };
}

/** Day and night (CR 726): it starts with the first card that cares and changes with the spells of the turn before. */
function settleDayNight(state: ArenaDuelState, newTurn: boolean): ArenaDuelState {
  const cares = everyPerm(state).filter(({ perm }) => /\b(?:daybound|nightbound)\b/i.test(getDynamicCardRecord(extractCardId(perm.cardId))?.oracleText ?? ''));
  if (cares.length === 0 && !state.dayNight) return state;
  let next = state;
  const before = state.dayNight ?? 'DAY';
  const cast = state.lastTurnSpells?.active ?? 1;
  const now = !newTurn || !state.dayNight ? before : before === 'DAY' ? (cast === 0 ? 'NIGHT' : 'DAY') : cast >= 2 ? 'DAY' : 'NIGHT';
  if (now !== state.dayNight) next = { ...next, dayNight: now, log: [...next.log, now === 'DAY' ? '☀️ É dia.' : '🌙 Anoiteceu.'] };
  for (const { sid, perm } of cares) if (isBackFace(perm.cardId) !== (now === 'NIGHT')) next = flipFace(next, sid, perm);
  return next;
}

/** Combat damage steals the crown; the monarch draws at the end of their turn (CR 720). */
function settleMonarch(state: ArenaDuelState, events: ScriptEvent[]): ArenaDuelState {
  let next = state;
  for (const e of events) {
    if (!next.monarchSeatId) return next;
    if (e.on === 'HITS_PLAYER' && e.combat && e.otherSeatId === next.monarchSeatId && e.seatId !== next.monarchSeatId) {
      next = { ...next, monarchSeatId: e.seatId, log: [...next.log, `👑 ${next.seats[e.seatId].name} tomou a coroa: agora é o monarca.`] };
    } else if (e.on === 'END_STEP' && e.seatId === next.monarchSeatId) {
      next = drawCards({ ...next, log: [...next.log, `👑 ${next.seats[e.seatId].name} compra 1 carta por ser o monarca.`] }, e.seatId, 1);
    }
  }
  return next;
}

/** Runs what was waiting for one of these steps. */
function runDelayed(state: ArenaDuelState, events: ScriptEvent[]): ArenaDuelState {
  const due = (d: DelayedScript) =>
    events.some((e) => {
      if (d.at === 'YOUR_MAIN') return (e.on === 'MAIN' || e.on === 'MAIN_2') && e.seatId === d.run.seatId;
      if (d.at === 'YOUR_UPKEEP' || d.at === 'YOUR_END_STEP') return e.on === d.at.slice(5) && e.seatId === d.run.seatId;
      return e.on === d.at;
    });
  const ready = (state.delayedScripts ?? []).filter(due);
  if (ready.length === 0) return state;
  let next: ArenaDuelState = { ...state, delayedScripts: state.delayedScripts!.filter((d) => !due(d)) };
  for (const { run, ops } of ready) if (!next.seats[run.seatId].eliminated) next = checkArenaWinner(runOps(next, { ...run, later: true }, ops));
  return next;
}

function trial(state: ArenaDuelState, run: ScriptRun, ops: RunOp[]): number {
  return quickScore(checkArenaWinner(runOps({ ...state, probingTrigger: true, pendingScript: null }, run, ops)), run.seatId);
}

const scriptLine = (ops: ScriptOp[], targets: ScriptTarget[] = []) => describeAbilityScript({ ops, targets, target: targets[0] }).detail.replace(/\.$/, '');

// ── Running ────────────────────────────────────────────────────────────────────────────────────

const permIds = (state: ArenaDuelState) => state.seatOrder.flatMap((sid) => state.seats[sid].battlefield.map((p) => p.instanceId));
/** More parts than this in one effect means something is feeding itself. */
const MAX_STEPS = 400;

export function runOps(state: ArenaDuelState, first: ScriptRun, ops: RunOp[]): ArenaDuelState {
  let next = state;
  let run = first;
  let queue = ops;
  for (let guard = 0; queue.length > 0 && guard < MAX_STEPS; guard += 1) {
    if (next.winnerTeam) return next;
    const known = new Set(permIds(next));
    const asked = Boolean(next.pendingHandReveal || next.pendingScry);
    const step = runOp(next, run, queue[0]);
    if (step.ask) {
      return {
        ...step.state,
        nextInstanceSeq: step.state.nextInstanceSeq + 1,
        pendingHandReveal: {
          id: `hr_${step.state.nextInstanceSeq}`,
          viewerSeatId: step.ask.seatId ?? run.seatId,
          targetSeatId: step.ask.seatId ?? run.seatId,
          sourceCardName: cardOf(run.cardId)?.name ?? '',
          action: 'OWN_OPTION',
          title: step.ask.title,
          options: step.ask.options,
          remaining: 1,
        },
        pendingScript: { run, ops: queue, outer: step.state.pendingScript },
      };
    }
    next = step.state;
    run = { ...(step.run ?? run), answer: undefined };
    queue = [...(step.more ?? []), ...queue.slice(1)];
    if (!asked && (next.pendingHandReveal || next.pendingScry)) {
      return queue.length > 0 ? { ...next, pendingScript: { run: { ...run, before: [...known] }, ops: queue, outer: next.pendingScript } } : next;
    }
    const made = permIds(next).filter((id) => !known.has(id));
    if (made.length > 0) {
      run = { ...run, created: made };
      const turn = abilityTurnKey(next);
      for (const sid of next.seatOrder) {
        const seat = next.seats[sid];
        if (!seat.battlefield.some((p) => made.includes(p.instanceId))) continue;
        const battlefield = seat.battlefield.map((p) => (made.includes(p.instanceId) ? { ...p, madeOn: turn } : p));
        next = { ...next, seats: { ...next.seats, [sid]: { ...seat, battlefield } } };
      }
    }
  }
  return next;
}

/** Goes on with whatever was waiting for an answer. */
export function resumeScript(state: ArenaDuelState, answer?: number): ArenaDuelState {
  let next = state;
  let reply = answer;
  for (let guard = 0; guard < 50; guard += 1) {
    next = askNextPick(next);
    const waiting = next.pendingScript;
    if (!waiting || next.pendingHandReveal || next.pendingScry || next.winnerTeam) return next;
    let run = waiting.run;
    if (run.before) {
      const known = new Set(run.before);
      const made = permIds(next).filter((id) => !known.has(id));
      run = { ...run, before: undefined, ...(made.length > 0 ? { created: made } : {}) };
    }
    next = checkArenaWinner(runOps({ ...next, pendingScript: waiting.outer ?? null }, { ...run, answer: reply }, waiting.ops));
    reply = undefined;
  }
  return next;
}

function startRun(state: ArenaDuelState, item: StackItem, picks: Array<ArenaTarget | null>): ScriptRun {
  const permId = item.ability?.sourcePermId ?? '';
  const live = findPerm(state, permId);
  const trigger = item.ability?.trigger;
  const source = live
    ? lastKnown(state, live.sid, live.perm)
    : trigger
      ? { ...lastKnown(state, item.controller, trigger.source), ...(trigger.sourceStats ?? {}) }
      : item.ability?.source;
  const known: Record<string, LastKnown> = {};
  for (const pick of picks) {
    const found = findPerm(state, pick?.permanentId);
    if (found) known[found.perm.instanceId] = lastKnown(state, found.sid, found.perm);
  }
  return {
    seatId: item.controller,
    cardId: item.cardId,
    permId,
    source,
    abilityId: item.ability?.abilityId,
    ...(trigger?.scriptId ? { triggerId: trigger.scriptId } : {}),
    picks,
    known,
    x: item.xValue ?? source?.perm.cast?.x ?? 0,
    kicked: item.kicked,
    ...(item.discardedAt !== undefined ? { discardedAt: item.discardedAt } : {}),
    ...(item.convokers ? { convokers: item.convokers } : {}),
    event: trigger?.event,
    created: [],
    done: 0,
    paid: item.ability?.paid ?? item.paid,
    stackId: item.id,
    ...(item.isCopy ? { copy: true } : {}),
    ...(item.kind === 'SPELL' ? { mana: item.isCopy ? [] : (item.mana ?? []) } : {}),
    ...(item.exileOnLeave ? { fromYard: true } : {}),
  };
}

/** Resolves an item read by the strict reader. Null: every target became illegal (CR 608.2b). */
export function runItemScript(state: ArenaDuelState, item: StackItem, script: AbilityScript): ArenaDuelState | null {
  const card = CARDS_BY_ID.get(item.cardId);
  if (!card) return state;
  const from = sourceOf(item, card);
  const picks = [...pickedSoFar(item)];
  let chosen = 0;
  let legal = 0;
  picks.forEach((pick, slot) => {
    if (!pick || !script.targets[slot]) return;
    chosen += 1;
    if (isLegalPick(state, from, script.targets[slot], pick)) legal += 1;
    else picks[slot] = null;
  });
  if (chosen > 0 && legal === 0) return null;
  // Whatever nobody was asked about: rivals, online tables, a single legal choice.
  while (picks.length < script.targets.length) {
    const slot = picks.length;
    const pick = bestPick(state, from, script.targets[slot], slot, script.ops, picks);
    if (!pick && slot === 0 && !script.targets[0].optional) return null;
    picks.push(pick);
  }
  const trigger = item.ability?.trigger;
  const run = startRun(state, item, picks);
  if (trigger?.scriptId) {
    const cond = getCardScripts(card).triggers.find((t) => t.id === trigger.scriptId)?.condition;
    if (cond && !holds(state, run, cond)) return { ...state, log: [...state.log, `💨 ${card.name}: a condição do gatilho não vale mais.`] };
    const key = `${run.permId}|${trigger.scriptId}`;
    const resolved = state.turnFlags.resolved;
    state = { ...state, turnFlags: { ...state.turnFlags, resolved: { ...resolved, [key]: (resolved?.[key] ?? 0) + 1 } } };
  }
  return checkArenaWinner(runOps(state, run, script.ops));
}

/** For effects that never go on the stack. */
export function runLooseScript(state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent, script: AbilityScript): ArenaDuelState {
  const run: ScriptRun = {
    seatId,
    cardId: extractCardId(perm.cardId),
    permId: perm.instanceId,
    source: lastKnown(state, seatId, perm),
    picks: [],
    known: {},
    x: perm.cast?.x ?? 0,
    created: [],
    done: 0,
  };
  const picks: RunOp[] = script.targets.map((target, slot) => ({ op: 'PICK', slot, target, ops: script.ops }));
  return runOps(state, run, [...picks, ...script.ops]);
}

/** "You may draw a card": nobody says no, so nobody is asked. */
function onlyGood(state: ArenaDuelState, seatId: SeatId, ops: ScriptOp[]): boolean {
  return ops.every(
    (o) =>
      (o.op === 'DRAW' && o.who === 'YOU' && typeof o.amount === 'number' && state.seats[seatId].deck.length > o.amount + 5) ||
      (o.op === 'GAIN_LIFE' && o.who === 'YOU') ||
      ((o.op === 'TOKEN' || o.op === 'ARTIFACT_TOKEN') && !o.who) ||
      (o.op === 'COUNTERS' && o.counter === 'plusOne' && o.on.ref === 'SELF')
  );
}

/** Ten permanents with Ascend among them: the blessing is for the rest of the game (CR 702.131). */
const isBlessed = (state: ArenaDuelState, seatId: SeatId): boolean => {
  const { blessed, battlefield } = state.seats[seatId];
  return Boolean(blessed) || (battlefield.length >= 10 && battlefield.some((p) => /^(?:.*, )?ascend\b/im.test(getDynamicCardRecord(extractCardId(p.cardId))?.oracleText ?? '')));
};

/** Whether a rival (or a trial run) says yes to "you may". */
function wantsTo(state: ArenaDuelState, run: ScriptRun, op: Extract<ScriptOp, { op: 'MAY' }>, payer: SeatId): boolean {
  if (state.probingTrigger) return op.then.length > 0 || op.else.length > 0;
  const cost = op.cost;
  if (payer !== run.seatId) return true;
  let paid = state;
  if (cost) {
    const done = payAll({ ...state, probingTrigger: true }, run, cost, payer, '');
    if (!done) return false;
    paid = done.state;
  }
  // Mana not used by the end of the turn is worth nothing, so a paid effect only has to be good.
  return trial(paid, run, op.then) >= trial(state, run, op.else) + (cost?.mana ? 0.5 : -0.01);
}

/** Moves the card a trigger was about out of the graveyard, when it is already there. */
function fromGraveyard(state: ArenaDuelState, run: ScriptRun, ref: ScriptRef, to: 'HAND' | 'EXILE'): ArenaDuelState {
  const was = ref.ref === 'SELF' ? run.source : ref.ref === 'EVENT' ? run.event?.perm : undefined;
  if (!was || was.perm.isToken) return state;
  const owner = was.perm.owner ?? was.seatId;
  const cardId = extractCardId(leavingCardId(was.perm));
  // Its owner lets a commander go only to their own benefit.
  if (to === 'HAND' && ref.ref === 'SELF') state = fetchCommander(state, owner, cardId, 'graveyard');
  const seat = state.seats[owner];
  const at = seat.graveyard.map((id) => extractCardId(id)).lastIndexOf(cardId);
  if (at < 0) return state;
  const graveyard = seat.graveyard.filter((_, i) => i !== at);
  const moved = editSeat(state, owner, to === 'HAND' ? { graveyard, hand: [...seat.hand, cardId] } : { graveyard, exile: [...seat.exile, cardId] });
  return { ...moved, log: [...moved.log, `↩️ ${nameOf(was.perm)} ${to === 'HAND' ? `voltou para a mão de ${seat.name}` : 'foi exilada do cemitério'}.`] };
}

/** The instant or sorcery resolving is already in the graveyard: "Exile ~", "Return ~ to its owner's hand". */
function moveSpell(state: ArenaDuelState, run: ScriptRun, place: (seat: ArenaSeatState, id: string) => Partial<ArenaSeatState>): ArenaDuelState {
  const seat = state.seats[run.seatId];
  const at = seat.graveyard.map((id) => extractCardId(id)).lastIndexOf(run.cardId);
  if (run.copy || at < 0) return state;
  const graveyard = seat.graveyard.filter((_, i) => i !== at);
  return editSeat(state, run.seatId, { graveyard, ...place({ ...seat, graveyard }, run.cardId) });
}

function runOp(state: ArenaDuelState, run: ScriptRun, op: RunOp): Step {
  let next = state;
  const { seatId } = run;
  const card = cardOf(run.cardId);
  if (!card) return { state };
  const amount = (value: ScriptAmount, of?: SeatId) => amountOf(next, run, value, of);
  const perms = (ref: ScriptRef) => permsOf(next, run, ref);
  const players = (who: ScriptPlayers) => playersOf(next, run, who);
  const say = (text: string) => (next = { ...next, log: [...next.log, `⚡ ${card.name}: ${text}`] });
  const edit = (sid: SeatId, id: string, fn: (p: ArenaPermanent) => ArenaPermanent) => (next = setPermanent(next, sid, id, fn));
  const list = (found: Array<{ perm: ArenaPermanent }>) => {
    const names = [...new Set(found.map((f) => nameOf(f.perm)))];
    return names.length > 4 ? `${names.slice(0, 4).join(', ')} e mais ${names.length - 4}` : names.join(', ');
  };
  const done = (count: number): Step => ({ state: next, run: { ...run, done: count } });
  const signed = (n: number) => (n < 0 ? `${n}` : `+${n}`);
  const pickBase = (sid: SeatId) => ({ viewerSeatId: sid, targetSeatId: sid, sourceCardName: card.name });

  const aSpell = !run.permId && ['INSTANT', 'SORCERY'].includes(card.type);
  const tuck = op.op === 'TUCK' ? op.to : undefined;
  if (aSpell && (op.op === 'EXILE' || op.op === 'BOUNCE' || op.op === 'TUCK') && op.on.ref === 'SELF') {
    return {
      state: moveSpell(next, run, (seat, id) =>
        op.op === 'EXILE'
          ? { exile: [...seat.exile, id] }
          : op.op === 'BOUNCE'
            ? { hand: [...seat.hand, id] }
            : { deck: tuck === 'TOP' ? [id, ...seat.deck] : tuck === 'BOTTOM' ? [...seat.deck, id] : shuffle([...seat.deck, id]) }
      ),
    };
  }

  switch (op.op) {
    // ── What is created ─────────────────────────────────────────────────────────────────────
    case 'TOKEN': {
      for (const sid of players(op.who ?? 'YOU')) {
        const wanted = amount(op.amount);
        const size = op.token.size === undefined ? undefined : amount(op.token.size);
        if (wanted <= 0 || (size !== undefined && size <= 0)) {
          say('nenhuma ficha para criar.');
          continue;
        }
        const room = TOKEN_LIMIT - next.seats[sid].battlefield.length;
        const count = Math.max(0, Math.min(wanted, Math.floor(room / arenaTokenMultiplier(next, sid))));
        if (count < wanted) say(`a mesa comporta ${TOKEN_LIMIT} permanentes por jogador.`);
        if (count === 0) continue;
        const known = new Set(next.seats[sid].battlefield.map((p) => p.instanceId));
        const { keywords, artifact, subtype, colors, enchantment } = op.token;
        if (op.token.noncreature) {
          const thing = ensureTextToken(textTokenId({ name: subtype, colors: colors ?? [], power: 0, toughness: 0, keywords, artifact, text: op.token.text ?? '', noncreature: true }))!;
          const made = count * arenaTokenMultiplier(next, sid);
          for (let i = 0; i < made; i += 1) {
            const token: ArenaPermanent = { ...emblemPerm(sid, `tok_thing_${next.nextInstanceSeq}`, thing.id), tapped: Boolean(op.tapped), isToken: true, tokenName: subtype, tokenSubtype: subtype, tokenKeywords: ['Artifact'], tokenColors: colors ?? [] };
            next = { ...editSeat(next, sid, { battlefield: [...next.seats[sid].battlefield, token] }), nextInstanceSeq: next.nextInstanceSeq + 1 };
          }
          say(`${next.seats[sid].name} criou ${made} ficha(s) de ${localizeTokenSubtype(subtype)}.`);
          continue;
        }
        next = executeOracleActions(
          next,
          sid,
          card,
          [
            {
              kind: 'CREATE_CREATURE_TOKEN',
              amount: count,
              tokenPower: size ?? op.token.power,
              tokenToughness: size ?? op.token.toughness,
              tokenSubtype: subtype,
              keywords: [...keywords, ...(artifact ? ['Artifact'] : []), ...(enchantment ? ['Enchantment'] : [])],
              tapped: op.tapped,
            },
          ],
          { sourcePermId: run.permId }
        );
        const fresh = next.seats[sid].battlefield.filter((p) => !known.has(p.instanceId)).map((p) => p.instanceId);
        const { text } = op.token;
        const own = text && ensureTextToken(textTokenId({ name: subtype, colors: colors ?? [], power: size ?? op.token.power, toughness: size ?? op.token.toughness, keywords, artifact, text }));
        for (const id of fresh) edit(sid, id, (p) => ({ ...p, tokenColors: colors ?? [], ...(own ? { cardId: own.id } : {}) }));
        if (op.attacking) next = joinAttack(next, sid, fresh);
      }
      return { state: next };
    }
    case 'ARTIFACT_TOKEN':
      for (const sid of players(op.who ?? 'YOU')) {
        const known = new Set(next.seats[sid].battlefield.map((p) => p.instanceId));
        for (let i = 0, n = Math.min(20, amount(op.amount)); i < n; i += 1) next = arenaCreateToken(next, sid, op.kind as ArenaTokenKind);
        if (op.tapped) for (const p of next.seats[sid].battlefield) if (!known.has(p.instanceId)) edit(sid, p.instanceId, (x) => ({ ...x, tapped: true }));
      }
      return { state: next };
    case 'COPY_TOKEN': {
      const found = knownOf(next, run, op.on);
      const models = op.on.ref === 'EACH' ? found.slice(0, 40) : found.slice(0, 1);
      const n = Math.min(20, amount(op.amount));
      if (n <= 0) return { state: next };
      for (const model of models) {
        for (let i = 0; i < n * arenaTokenMultiplier(next, seatId); i += 1) {
          next = copyPermanent(next, seatId, model.perm, { keywords: op.keywords, tapped: op.tapped, notLegendary: op.nonlegendary, attacking: op.attacking, ...(op.size ? { size: op.size } : {}) });
        }
        say(`criou ${n} ficha(s) que são cópia de ${nameOf(model.perm)}.`);
      }
      return { state: next };
    }
    case 'BECOME_COPY': {
      const who = perms(op.who);
      if (who.length === 0) return { state: next };
      let modelId: string | undefined;
      let model: ArenaPermanent | undefined;
      if ('yard' in op.of) {
        const filter = withX(op.of.yard, run.x);
        const pool = [...new Set(next.seats[seatId].graveyard.map((id) => extractCardId(id)))].filter((id) => matchesCardFilter(id, filter) && !['INSTANT', 'SORCERY'].includes(cardOf(id)?.type ?? 'INSTANT'));
        if (pool.length === 0) return { state: next };
        if (run.answer === undefined && pool.length > 1 && canAsk(next, seatId)) {
          return { state: next, ask: { title: 'Virar cópia de qual carta do seu cemitério?', options: pool.map((id) => ({ label: cardNames([id]), cardId: id })) } };
        }
        modelId = pool[run.answer ?? -1] ?? [...pool].sort((a, b) => (cardOf(b)?.cmc ?? 0) - (cardOf(a)?.cmc ?? 0))[0];
      } else {
        const [found] = perms(op.of);
        if (!found) return { state: next };
        if (!canBeCopied(found.perm)) {
          say('não consegue copiar uma ficha sem carta.');
          return { state: next };
        }
        model = found.perm;
        modelId = model.cardId;
      }
      for (const { sid, perm } of who) {
        if (perm.instanceId === model?.instanceId) continue;
        const kept = op.as.keeps ? (run.abilityId ?? perm.copying?.keeps) : undefined;
        edit(sid, perm.instanceId, (p) => {
          const copy = becomeCopy(p, modelId!, op.as, model);
          return kept ? { ...copy, copying: { ...copy.copying!, keeps: kept } } : copy;
        });
      }
      say(`${list(who)} virou cópia de ${cardOf(modelId)?.name}${op.as.until ? ' até o fim do turno' : ''}.`);
      return { state: enforceLegendRuleSba(next, seatId) };
    }
    case 'ENTER_COPY': {
      const self = findPerm(next, run.permId);
      if (!self) return { state: next };
      const enters = (perm: ArenaPermanent, def: CardDef): Step => ({ state: enforceLegendRuleSba(applyEtbTriggers(next, self.sid, perm, def), self.sid) });
      const pool = everyPerm(next)
        .filter(({ perm }) => canBeCopied(perm) && matchesPermFilter(next, seatId, perm, op.filter, run.permId))
        .map(({ perm }) => perm)
        .sort((a, b) => permanentValue(next, b) - permanentValue(next, a));
      if (run.answer === undefined && pool.length > 0 && canAsk(next, seatId)) {
        return {
          state: next,
          ask: { title: 'Entrar como cópia de quê?', options: [...pool.map((p) => ({ label: optionName(next, p), cardId: extractCardId(p.cardId) })), { label: 'Entrar sem copiar nada' }] },
        };
      }
      const model = pool[run.answer ?? 0];
      if (!model) {
        // Marked as settled, so it isn't asked again.
        const plain = { ...self.perm, copying: { printed: self.perm.cardId } };
        edit(self.sid, run.permId, () => plain);
        return enters(plain, card);
      }
      const def = cardOf(model.cardId)!;
      const quick = [...getPrintedKeywords(def), ...(op.as.keywords ?? [])].some((k) => k.toLowerCase() === 'haste');
      const kind = isPlaneswalkerCard(def) ? 'planeswalker' : def.type.toLowerCase();
      const counters = { ...self.perm.counters };
      if (kind === 'planeswalker') counters.loyalty = getDynamicCardRecord(def.id)?.startingLoyalty ?? model.counters.loyalty;
      if (/\b(?:saga|class)\b/i.test(getDynamicCardRecord(def.id)?.typeLine ?? '')) counters.charge = 1;
      for (const c of op.as.counters ?? []) if (!c.if || c.if === kind) counters[c.counter] += 1;
      const copy = { ...becomeCopy(self.perm, model.cardId, op.as, model), counters, tapped: self.perm.tapped || Boolean(op.as.tapped), summoningSickness: kind === 'creature' && !quick };
      edit(self.sid, run.permId, () => copy);
      say(`entrou como cópia de ${def.name}.`);
      return enters(copy, def);
    }
    case 'POPULATE': {
      const best = next.seats[seatId].battlefield
        .filter((p) => p.isToken && isPermanentCurrentlyCreature(next, p))
        .sort((a, b) => permanentValue(next, b) - permanentValue(next, a))[0];
      if (!best) return { state: next };
      next = copyPermanent(next, seatId, best, {});
      say(`criou uma cópia de ${nameOf(best)}.`);
      return { state: next };
    }
    case 'AMASS':
      return { state: arenaAmass(next, seatId, amount(op.amount), card.name, op.orcs ? 'Orc' : 'Zombie') };

    // ── Counters and stats ──────────────────────────────────────────────────────────────────
    case 'COUNTERS': {
      const n = amount(op.amount);
      const found = perms(op.on);
      if (n <= 0 || found.length === 0) return { state: next };
      for (const { sid, perm } of found) next = addCounterToPermanent(next, sid, perm.instanceId, { [op.counter]: n });
      say(`${n} marcador(es) ${COUNTER_PT[op.counter]} em ${list(found)}.`);
      return done(found.length);
    }
    case 'REMOVE_COUNTERS':
      for (const { sid, perm } of perms(op.on)) {
        const has = perm.counters[op.counter] ?? 0;
        const n = Math.min(has, op.amount === 'ALL' ? has : amount(op.amount));
        if (n <= 0) continue;
        next = op.counter === 'loyalty' ? removeLoyalty(next, sid, perm.instanceId, n, card.name) : addCounterToPermanent(next, sid, perm.instanceId, { [op.counter]: -n });
        say(`tirou ${n} marcador(es) ${COUNTER_PT[op.counter]} de ${nameOf(perm)}.`);
      }
      return { state: next };
    case 'DOUBLE_COUNTERS': {
      const found = perms(op.on).filter(({ perm }) => perm.counters.plusOne > 0);
      for (const { sid, perm } of found) next = addCounterToPermanent(next, sid, perm.instanceId, { plusOne: perm.counters.plusOne });
      if (found.length > 0) say(`dobrou os marcadores +1/+1 de ${list(found)}.`);
      return { state: next };
    }
    case 'KEYWORD_COUNTER':
      for (const { sid, perm } of perms(op.on)) {
        edit(sid, perm.instanceId, (p) => ({ ...p, permanentKeywords: [...new Set([...(p.permanentKeywords ?? []), op.keyword])] }));
        say(`${nameOf(perm)} ganhou um marcador de ${localizeTokenKeywords([op.keyword]).join('')}.`);
      }
      return { state: next };
    case 'ADAPT':
    case 'MONSTROSITY': {
      const self = findPerm(next, run.permId);
      if (!self) return { state: next };
      const used = op.op === 'ADAPT' ? self.perm.counters.plusOne > 0 : self.perm.usedAbilities?.monstrous === 'ONCE';
      if (used) say(op.op === 'ADAPT' ? 'já tem marcadores +1/+1, então não se adapta.' : 'já é monstruosa.');
      else {
        const n = amount(op.amount);
        next = addCounterToPermanent(next, self.sid, run.permId, { plusOne: n });
        if (op.op === 'MONSTROSITY') edit(self.sid, run.permId, (p) => ({ ...p, usedAbilities: { ...p.usedAbilities, monstrous: 'ONCE' } }));
        say(`${nameOf(self.perm)} ${op.op === 'ADAPT' ? 'se adaptou' : 'ficou monstruosa'}: ${n} marcador(es) +1/+1.`);
      }
      return { state: next };
    }
    case 'BOLSTER': {
      const weakest = next.seats[seatId].battlefield
        .filter((p) => isPermanentCurrentlyCreature(next, p))
        .sort((a, b) => arenaGetEffectiveStats(next, a).toughness - arenaGetEffectiveStats(next, b).toughness)[0];
      if (!weakest) return { state: next };
      const n = amount(op.amount);
      next = addCounterToPermanent(next, seatId, weakest.instanceId, { plusOne: n });
      say(`${n} marcador(es) +1/+1 em ${nameOf(weakest)}.`);
      return { state: next };
    }
    case 'PROLIFERATE':
      for (const sid of next.seatOrder) {
        const mine = next.seats[sid].teamId === next.seats[seatId].teamId;
        if (!mine && next.seats[sid].poisonCounters > 0) next = editSeat(next, sid, { poisonCounters: next.seats[sid].poisonCounters + 1 });
        for (const p of next.seats[sid].battlefield) {
          const more = mine
            ? { plusOne: Math.sign(p.counters.plusOne), loyalty: Math.sign(p.counters.loyalty), charge: Math.sign(p.counters.charge), shield: Math.sign(p.counters.shield) }
            : { minusOne: Math.sign(p.counters.minusOne), stun: Math.sign(p.counters.stun ?? 0) };
          if (Object.values(more).some((n) => n > 0)) next = addCounterToPermanent(next, sid, p.instanceId, more);
        }
      }
      say('proliferou os marcadores.');
      return { state: next };
    case 'PUMP': {
      const dp = amount(op.power);
      const dt = amount(op.toughness);
      const found = perms(op.on);
      for (const { sid, perm } of found) {
        edit(sid, perm.instanceId, (p) =>
          op.forever
            ? {
                ...p,
                permanentKeywords: [...new Set([...(p.permanentKeywords ?? []), ...op.keywords])],
                summoningSickness: p.summoningSickness && !op.keywords.includes('Haste'),
              }
            : {
                ...p,
                tempPowerMod: p.tempPowerMod + dp,
                tempToughnessMod: p.tempToughnessMod + dt,
                tempKeywords: op.keywords.length > 0 ? [...new Set([...(p.tempKeywords ?? []), ...op.keywords])] : p.tempKeywords,
              }
        );
      }
      const gains = [...(dp !== 0 || dt !== 0 ? [`${signed(dp)}/${signed(dt)}`] : []), ...localizeTokenKeywords(op.keywords)].join(', ');
      if (found.length > 0 && gains) say(`${list(found)}: ${gains}${op.forever ? '' : ' até o fim do turno'}.`);
      return done(found.length);
    }
    case 'DOUBLE_POWER': {
      const found = perms(op.on);
      for (const { sid, perm } of found) {
        const stats = arenaGetEffectiveStats(next, perm);
        edit(sid, perm.instanceId, (p) => ({
          ...p,
          tempPowerMod: p.tempPowerMod + stats.power,
          tempToughnessMod: p.tempToughnessMod + (op.toughness ? stats.toughness : 0),
        }));
      }
      if (found.length > 0) say(`dobrou o poder de ${list(found)} até o fim do turno.`);
      return { state: next };
    }
    case 'SET_BASE': {
      const found = perms(op.on);
      const power = amount(op.power);
      const toughness = amount(op.toughness);
      for (const { sid, perm } of found) {
        const def = getArenaPermanentCardDef(perm);
        edit(sid, perm.instanceId, (p) => ({
          ...p,
          tempPowerMod: p.tempPowerMod + power - (p.tokenPower ?? def?.power ?? 0),
          tempToughnessMod: p.tempToughnessMod + toughness - (p.tokenToughness ?? def?.toughness ?? 0),
          tempKeywords: [...new Set([...(p.tempKeywords ?? []), ...op.keywords])],
        }));
      }
      if (found.length > 0) say(`${list(found)}: base ${power}/${toughness} até o fim do turno.`);
      return { state: next };
    }
    case 'LOSE_KEYWORDS': {
      const found = perms(op.on);
      if (op.keywords === 'ALL') {
        // It never starts when the source is already gone.
        if (op.until && !findPerm(next, run.permId)) return { state: next };
        for (const { sid, perm } of found) {
          edit(sid, perm.instanceId, (p) => ({ ...p, silenced: [...(p.silenced ?? []), { while: op.until ? run.permId : 'TURN', keywords: getEffectiveArenaKeywords(p) }] }));
        }
        if (found.length > 0) say(`${list(found)} perde todas as habilidades ${op.until ? `enquanto ${card.name} estiver no campo` : 'até o fim do turno'}.`);
        return { state: next };
      }
      for (const { sid, perm } of found) {
        edit(sid, perm.instanceId, (p) => ({ ...p, tempSuppressedKeywords: [...new Set([...(p.tempSuppressedKeywords ?? []), ...op.keywords])] }));
      }
      if (found.length > 0) say(`${list(found)} perde ${localizeTokenKeywords(op.keywords).join(', ')} até o fim do turno.`);
      return { state: next };
    }
    case 'RESTRICT': {
      const found = perms(op.on);
      for (const { sid, perm } of found) {
        edit(sid, perm.instanceId, (p) =>
          op.what === 'Skip Untap' ? { ...p, skipsUntap: true } : { ...p, tempKeywords: [...new Set([...(p.tempKeywords ?? []), ...op.what.split('|')])] }
        );
      }
      const what: Record<string, string> = {
        "Can't Block": 'não pode bloquear neste turno',
        "Can't Attack": 'não pode atacar neste turno',
        "Can't Attack|Can't Block": 'não pode atacar nem bloquear neste turno',
        "Can't Be Blocked": 'não pode ser bloqueada neste turno',
        Menace: 'só pode ser bloqueada por duas ou mais criaturas neste turno',
        'Must Attack': 'ataca neste turno se puder',
        'Must Be Blocked': 'precisa ser bloqueada neste turno, se possível',
        'Skip Untap': 'não desvira na próxima vez',
      };
      if (found.length > 0) say(`${list(found)} ${what[op.what] ?? op.what}.`);
      return { state: next };
    }
    case 'ADD_TYPE': {
      const found = perms(op.on);
      for (const { sid, perm } of found) edit(sid, perm.instanceId, (p) => ({ ...p, addedTypes: [...new Set([...(p.addedTypes ?? []), ...op.types])] }));
      if (found.length > 0) say(`${list(found)} também é ${op.types.map((t) => localizeTokenSubtype(t)).join(' e ')}.`);
      return { state: next };
    }
    case 'COMES_BACK':
      for (const { sid, perm } of perms(op.on)) edit(sid, perm.instanceId, (p) => ({ ...p, comesBackTo: seatId }));
      return { state: next };
    case 'TEMPT': {
      const pool = next.seats[seatId].battlefield.filter((p) => isPermanentCurrentlyCreature(next, p));
      const before = next.seats[seatId].ring;
      if (run.answer === undefined && pool.length > 1 && canAsk(next, seatId)) {
        return {
          state: next,
          ask: {
            title: 'O Anel tenta você: quem será o Portador do Anel?',
            options: pool.map((p) => ({ label: `${optionName(next, p)}${p.instanceId === before?.bearerId ? ' (Portador atual)' : ''}`, cardId: extractCardId(p.cardId) })),
          },
        };
      }
      const bearer = pool[run.answer ?? -1] ?? [...pool].sort((a, b) => permanentValue(next, b) - permanentValue(next, a))[0];
      const level = Math.min(RING_LEVELS.length, (before?.level ?? 0) + 1);
      const gained = level > (before?.level ?? 0) ? RING_LEVELS[level - 1] : undefined;
      next = editSeat(next, seatId, {
        ring: { level, ...(bearer ? { bearerId: bearer.instanceId } : {}) },
        ...(gained?.text ? { emblems: [...(next.seats[seatId].emblems ?? []), { id: `${EMBLEM_KEY}ring${level}_${seatId}`, cardId: RING_CARD, text: gained.text }] } : {}),
      });
      say(`💍 o Anel tentou ${next.seats[seatId].name}${bearer ? `: ${nameOf(bearer)} é o Portador do Anel` : ''}.${gained ? ` O Portador agora ${gained.pt}.` : ''}`);
      return { state: noteEvent(next, { on: 'TEMPTED', seatId }) };
    }
    case 'ANIMATE':
      if (op.hold) {
        const source = findPerm(next, run.permId);
        if (!source || source.sid !== seatId) return { state: next };
        const [power, toughness] = [amount(op.power ?? 0), amount(op.toughness ?? 0)];
        for (const { sid, perm } of perms(op.on ?? { ref: 'SELF' })) {
          edit(sid, perm.instanceId, (p) => {
            const own = p.permanentKeywords ?? [];
            const keywords = op.keywords.filter((k) => !own.includes(k));
            return {
              ...p,
              shaped: { while: run.permId, seatId, types: op.hold!.types, keywords, before: { isCreatureForever: p.isCreatureForever, basePower: p.basePower, baseToughness: p.baseToughness } },
              isCreatureForever: true,
              basePower: power,
              baseToughness: toughness,
              permanentKeywords: [...own, ...keywords],
            };
          });
          say(`${nameOf(perm)} é uma ${localizeTokenSubtype(op.hold.types[0])} ${power}/${toughness} enquanto ${next.seats[seatId].name} controlar ${card.name}.`);
        }
        return { state: next };
      }
      for (const { sid, perm } of perms(op.on ?? { ref: 'SELF' })) {
        const def = getArenaPermanentCardDef(perm);
        const vehicle = def?.keywords.some((k) => /vehicle/i.test(k)) || /vehicle/i.test(String((def as { subtype?: string })?.subtype ?? ''));
        const stats = arenaGetEffectiveStats(next, perm);
        const power = op.power === undefined ? undefined : amount(op.power);
        const toughness = op.toughness === undefined ? undefined : amount(op.toughness);
        const again = perm.isCreatureUntilEndOfTurn;
        edit(sid, perm.instanceId, (p) => ({
          ...p,
          isCreatureUntilEndOfTurn: true,
          isCreatureForever: op.forever || p.isCreatureForever,
          isCrewedThisTurn: vehicle ? true : p.isCrewedThisTurn,
          // Its base becomes the printed number; using it again doesn't add up.
          ...(again || op.forever ? {} : {
            tempPowerMod: p.tempPowerMod + (power === undefined ? 0 : power - (def?.power ?? 0)),
            tempToughnessMod: p.tempToughnessMod + (toughness === undefined ? 0 : toughness - (def?.toughness ?? 0)),
          }),
          ...(op.forever ? { basePower: power, baseToughness: toughness, permanentKeywords: [...new Set([...(p.permanentKeywords ?? []), ...op.keywords])] } : {}),
          tempKeywords: [...new Set([...(p.tempKeywords ?? []), ...op.keywords])],
        }));
        say(`${nameOf(perm)} é criatura ${power ?? stats.power}/${toughness ?? stats.toughness}${op.forever ? '' : ' até o fim do turno'}.`);
      }
      return { state: next };

    // ── Cards and life ──────────────────────────────────────────────────────────────────────
    case 'DRAW': {
      let count = 0;
      for (const sid of players(op.who)) {
        const n = amount(op.amount, sid);
        if (n <= 0) continue;
        count += n;
        say(`${next.seats[sid].name} compra ${n} carta(s).`);
        next = drawCards(next, sid, n);
      }
      return done(count);
    }
    case 'DISCARD': {
      let count = 0;
      for (const sid of players(op.who)) {
        const n = Math.min(amount(op.amount, sid), next.seats[sid].hand.length);
        count += Math.max(0, n);
        if (op.random) {
          for (let i = 0; i < n; i += 1) {
            const { hand, graveyard, name } = next.seats[sid];
            const at = Math.floor(Math.random() * hand.length);
            const id = extractCardId(hand[at]);
            next = noteEvent(editSeat(next, sid, { hand: hand.filter((_, j) => j !== at), graveyard: [...graveyard, id] }), { on: 'DISCARDS', seatId: sid, cardId: id });
            say(`${name} descartou ${cardNames([id])}.`);
          }
        } else if (n > 0) next = askOwnHandPick(next, { ...pickBase(sid), action: 'OWN_DISCARD', remaining: n });
      }
      return done(count);
    }
    case 'DISCARD_HAND': {
      let count = 0;
      for (const sid of players(op.who)) {
        count += next.seats[sid].hand.length;
        next = discardHand(next, sid);
        say(`${next.seats[sid].name} descartou a mão.`);
      }
      return done(count);
    }
    case 'MILL': {
      let count = 0;
      for (const sid of players(op.who)) {
        const milled = millCards(next, sid, amount(op.amount, sid));
        next = milled.state;
        count += milled.gone.length;
        if (milled.gone.length > 0) say(`${next.seats[sid].name} triturou ${cardNames(milled.gone)}.`);
      }
      return done(count);
    }
    case 'GAIN_LIFE':
    case 'LOSE_LIFE': {
      let total = 0;
      for (const sid of players(op.who)) {
        const n = amount(op.amount, sid);
        if (n <= 0) continue;
        total += n;
        next = applyHpDelta(next, sid, op.op === 'GAIN_LIFE' ? n : -n, card.name);
      }
      return done(total);
    }
    case 'SET_LIFE':
      for (const sid of players(op.who)) next = applyHpDelta(next, sid, amount(op.amount) - next.seats[sid].life, card.name);
      return { state: next };
    case 'POISON':
      for (const sid of players(op.who)) {
        next = editSeat(next, sid, { poisonCounters: next.seats[sid].poisonCounters + amount(op.amount) });
        say(`${next.seats[sid].name} tem ${next.seats[sid].poisonCounters} marcador(es) de veneno.`);
      }
      return { state: next };
    case 'ENERGY':
      for (const sid of players(op.who)) {
        next = editSeat(next, sid, { energy: (next.seats[sid].energy ?? 0) + amount(op.amount) });
        say(`${next.seats[sid].name} tem ${next.seats[sid].energy} de energia.`);
      }
      return { state: next };
    case 'TAKE_FROM_HAND': {
      const [victim] = players(op.who);
      if (!victim) return { state: next };
      const seat = next.seats[victim];
      const fits = seat.hand.map((id, at) => ({ id, at })).filter(({ id }) => matchesCardFilter(id, withX(op.filter, run.x)));
      if (run.answer === undefined && canAsk(next, seatId)) {
        say(`${seat.name} revelou a mão: ${seat.hand.length > 0 ? cardNames(seat.hand) : 'vazia'}.`);
        if (op.to === 'NOWHERE' || fits.length === 0) return done(0);
        return {
          state: next,
          ask: {
            title: `Mão de ${seat.name}: escolha a carta para ${op.to === 'EXILE' ? 'exilar' : 'descartar'}`,
            options: [...fits.map(({ id }) => ({ label: cardNames([id]), cardId: extractCardId(id) })), ...(op.optional ? [{ label: 'Nenhuma' }] : [])],
          },
        };
      }
      if (op.to === 'NOWHERE' || fits.length === 0 || (op.optional && run.answer === fits.length)) return done(0);
      const chosen = fits[run.answer ?? -1] ?? [...fits].sort((a, b) => (cardOf(b.id)?.cmc ?? 0) - (cardOf(a.id)?.cmc ?? 0))[0];
      const id = extractCardId(chosen.id);
      next = editSeat(next, victim, {
        hand: seat.hand.filter((_, i) => i !== chosen.at),
        ...(op.to === 'EXILE' ? { exile: [...seat.exile, id] } : { graveyard: [...seat.graveyard, id] }),
      });
      if (op.to !== 'EXILE') next = noteEvent(next, { on: 'DISCARDS', seatId: victim, cardId: id });
      // "When ~ leaves the battlefield, return the exiled card" needs to know which one.
      else if (run.permId) edit(seatId, run.permId, (p) => ({ ...p, imprinted: { cardId: id, owner: victim } }));
      say(`${seat.name} ${op.to === 'EXILE' ? 'teve exilada' : 'descartou'} ${cardNames([id])}.`);
      return done(1);
    }
    case 'WHEEL':
      if (op.into === 'GRAVEYARD') run = { ...run, done: Math.max(0, ...players(op.who).map((sid) => next.seats[sid].hand.length)) };
      for (const sid of players(op.who)) {
        const seat = next.seats[sid];
        if (op.into === 'GRAVEYARD') next = discardHand(next, sid);
        else next = editSeat(next, sid, { hand: [], graveyard: [], deck: shuffle([...seat.deck, ...seat.hand, ...seat.graveyard]) });
      }
      for (const sid of players(op.who)) next = drawCards(next, sid, amount(op.draw));
      say('as mãos foram trocadas.');
      return { state: next };
    case 'SCRY':
    case 'SURVEIL':
      for (const sid of players(op.who ?? 'YOU')) next = towerScry(next, sid, amount(op.amount), card.name, op.op);
      return { state: next };
    case 'PICK_TOP': {
      const { deck, hand, name } = next.seats[seatId];
      const top = deck.slice(0, op.among);
      if (top.length === 0) return { state: next };
      if (run.answer === undefined && top.length > 1 && canAsk(next, seatId)) {
        return { state: next, ask: { title: op.to === 'HAND' ? 'Qual carta vai para a sua mão?' : 'Qual carta vai para o fundo do grimório?', options: top.map((id) => ({ label: cardNames([id]), cardId: extractCardId(id) })) } };
      }
      const worth = cardWorth(next.seats[seatId]);
      const order = top.map((_, i) => i).sort((a, b) => worth(top[b]) - worth(top[a]));
      const at = run.answer ?? (op.to === 'HAND' ? order[0] : order[order.length - 1]);
      const rest = deck.filter((_, i) => i !== at);
      next = editSeat(next, seatId, op.to === 'HAND' ? { deck: rest, hand: [...hand, deck[at]] } : { deck: [...rest, deck[at]] });
      say(`${name} pôs uma carta ${op.to === 'HAND' ? 'na mão' : 'no fundo do grimório'}.`);
      return { state: next };
    }
    case 'MILL_PLAY': {
      const seat = next.seats[seatId];
      const top = seat.deck.slice(0, Math.max(0, amount(op.amount)));
      if (top.length === 0) return { state: next };
      const tagged = top.map((id, i) => `${extractCardId(id)}${YARD_PLAY_TAG}${next.nextInstanceSeq + i}`);
      next = { ...editSeat(next, seatId, { deck: seat.deck.slice(top.length), hand: [...seat.hand, ...tagged] }), nextInstanceSeq: next.nextInstanceSeq + top.length };
      say(`${seat.name} triturou ${cardNames(top)} e pode jogar neste turno.`);
      return done(top.length);
    }
    case 'MILL_UNTIL': {
      let count = 0;
      for (const sid of players(op.who)) {
        const at = next.seats[sid].deck.findIndex((id) => matchesCardFilter(id, op.filter));
        const milled = millCards(next, sid, at < 0 ? next.seats[sid].deck.length : at + 1);
        next = milled.state;
        count += milled.gone.length;
        if (milled.gone.length > 0) say(`${next.seats[sid].name} pôs ${milled.gone.length} carta(s) do grimório no cemitério: ${cardNames(milled.gone)}.`);
      }
      return done(count);
    }
    case 'SWAP_WITH_YARDS': {
      const creature: CardFilter = { types: ['creature'], subtypes: [] };
      const back = players('EACH_PLAYER').map((sid) => ({ sid, ids: next.seats[sid].graveyard.filter((id) => matchesCardFilter(id, creature)) }));
      for (const { sid, ids } of back) next = editSeat(next, sid, { graveyard: next.seats[sid].graveyard.filter((id) => !ids.includes(id)) });
      for (const { sid, perm } of everyPerm(next)) {
        if (isPermanentCurrentlyCreature(next, perm) && !(op.other && perm.instanceId === run.permId)) next = killArenaCreature(next, sid, perm.instanceId, 'sacrifício', false, true, true);
      }
      for (const { sid, ids } of back) for (const id of ids) next = putCardOntoBattlefield(next, sid, extractCardId(id), {});
      say('as criaturas em campo deram lugar às dos cemitérios.');
      return { state: next };
    }
    case 'ROLL': {
      const rolled = 1 + Math.floor(Math.random() * op.sides);
      say(`🎲 ${next.seats[seatId].name} rolou ${rolled} no d${op.sides}.`);
      return done(rolled);
    }
    case 'PAY_ENERGY': {
      const has = next.seats[seatId].energy ?? 0;
      const ways = Array.from({ length: Math.min(has, 15) + 1 }, (_, n) => n);
      if (run.answer === undefined && has > 0 && canAsk(next, seatId)) {
        return { state: next, ask: { title: `Pagar quanta energia? Você tem ${has}`, options: ways.map((n) => ({ label: String(n) })) } };
      }
      const after = (n: number) => ({ state: editSeat(next, seatId, { energy: has - n }), run: { ...run, answer: undefined, done: n, x: n } });
      let paid = run.answer ?? 0;
      if (run.answer === undefined && !state.probingTrigger) {
        const scores = ways.map((n) => trial(after(n).state, after(n).run, op.then));
        paid = scores.indexOf(Math.max(...scores));
      } else if (run.answer === undefined) paid = has;
      say(`${next.seats[seatId].name} pagou ${paid} de energia.`);
      return { ...after(paid), more: op.then };
    }
    case 'CAST_FROM_TOPS': {
      const pool: Array<{ cardId: string; owner: SeatId }> = [];
      for (const sid of players(op.who)) {
        const { deck, exile, name } = next.seats[sid];
        const land = (id: string) => cardOf(id)?.type === 'LAND';
        const at = op.until ? deck.findIndex((id) => !land(id)) : 0;
        const gone = (at < 0 ? deck : deck.slice(0, at + 1)).map((id) => extractCardId(id));
        if (gone.length === 0) continue;
        next = editSeat(next, sid, { deck: deck.slice(gone.length), exile: [...exile, ...gone] });
        say(`${name} exilou ${cardNames(gone)}.`);
        const last = gone[gone.length - 1];
        if (!land(last)) pool.push({ cardId: last, owner: sid });
      }
      return { state: next, more: [{ op: 'CAST_NEXT', pool, ...(op.pay ? { pay: op.pay } : {}) }] };
    }
    case 'CAST_NEXT': {
      const energy = next.seats[seatId].energy ?? 0;
      const mv = (id: string) => cardOf(id)?.cmc ?? 0;
      const fits = op.pool.filter(({ cardId }) => (!op.pay || mv(cardId) <= energy) && castForFree({ ...next, probingTrigger: true }, seatId, cardId) !== null);
      if (fits.length === 0) return { state: next };
      if (run.answer === undefined && canAsk(next, seatId)) {
        const title = op.pay ? `Conjurar pagando energia? Você tem ${energy}` : 'Conjurar qual carta sem pagar o custo?';
        return { state: next, ask: { title, options: [...fits.map(({ cardId }) => ({ label: `${cardNames([cardId])}${op.pay ? ` (${mv(cardId)} de energia)` : ''}`, cardId })), { label: 'Nenhuma' }] } };
      }
      const chosen = run.answer === undefined ? [...fits].sort((a, b) => mv(b.cardId) - mv(a.cardId))[0] : fits[run.answer];
      if (!chosen) return { state: next };
      const { exile } = next.seats[chosen.owner];
      const at = exile.lastIndexOf(chosen.cardId);
      next = editSeat(next, chosen.owner, { exile: exile.filter((_, i) => i !== at) });
      if (op.pay) next = editSeat(next, seatId, { energy: energy - mv(chosen.cardId) });
      const cast = castForFree(next, seatId, chosen.cardId);
      return { state: cast ?? next, more: [{ ...op, pool: op.pool.filter((c) => c !== chosen) }] };
    }
    case 'SET_X': {
      const x = Math.max(0, amount(op.amount));
      return { state: next, run: { ...run, x }, more: op.then };
    }
    case 'CAST_DISCARDED': {
      const yard = next.seats[seatId].graveyard;
      const at = yard.map((id) => extractCardId(id)).lastIndexOf(card.id);
      const cast = at < 0 ? null : castForFree(editSeat(next, seatId, { graveyard: yard.filter((_, i) => i !== at) }), seatId, card.id);
      return { state: cast ?? next };
    }
    case 'CONVOKERS_CONNIVE':
      return { state: next, more: (run.convokers ?? []).map((permId) => ({ op: 'CONNIVE', on: { ref: 'SELF' }, permId })) };
    case 'EXPERIENCE': {
      const total = (next.seats[seatId].experience ?? 0) + 1;
      next = editSeat(next, seatId, { experience: total });
      say(`${next.seats[seatId].name} tem ${total} ${total === 1 ? 'marcador' : 'marcadores'} de experiência.`);
      return { state: next };
    }
    case 'YARD_BY_VALUE': {
      const max = amount(op.max);
      const yard = next.seats[seatId].graveyard;
      const comes = (id: string) => (cardOf(id)?.cmc ?? 0) <= max;
      const fits = yard
        .map((id, at) => ({ id, at }))
        .filter(({ id }) => matchesCardFilter(id, op.filter))
        .sort((a, b) => Number(comes(b.id)) - Number(comes(a.id)) || (cardOf(b.id)?.cmc ?? 0) - (cardOf(a.id)?.cmc ?? 0));
      if (fits.length === 0) return { state: next };
      if (run.answer === undefined && fits.length > 1 && canAsk(next, seatId)) {
        return { state: next, ask: { title: 'Escolha uma carta do seu cemitério', options: fits.map(({ id }) => ({ label: `${cardNames([id])}: ${comes(id) ? 'vai para o campo' : 'vai para a mão'}`, cardId: extractCardId(id) })) } };
      }
      const pick = fits[run.answer ?? 0] ?? fits[0];
      const cardId = extractCardId(pick.id);
      next = editSeat(next, seatId, { graveyard: yard.filter((_, i) => i !== pick.at) });
      if (comes(cardId)) next = putCardOntoBattlefield(next, seatId, cardId);
      else next = editSeat(next, seatId, { hand: [...next.seats[seatId].hand, cardId] });
      say(`${cardNames([cardId])} ${comes(cardId) ? 'voltou ao campo' : 'voltou para a mão'}.`);
      return { state: next };
    }
    case 'GRANT_FLASHBACK': {
      const fits = [...new Set(next.seats[seatId].graveyard.map((id) => extractCardId(id)))]
        .filter((id) => matchesCardFilter(id, { types: ['instant', 'sorcery'], subtypes: [] }) && cardOf(id)?.manaCost)
        .sort((a, b) => (cardOf(b)?.cmc ?? 0) - (cardOf(a)?.cmc ?? 0));
      if (fits.length === 0) return { state: next };
      if (run.answer === undefined && fits.length > 1 && canAsk(next, seatId)) {
        return { state: next, ask: { title: 'Qual carta do cemitério ganha Recapitular?', options: fits.map((id) => ({ label: cardNames([id]), cardId: id })) } };
      }
      const cardId = fits[run.answer ?? 0] ?? fits[0];
      next = { ...next, turnFlags: { ...next.turnFlags, flashbackGrantBySeat: { ...next.turnFlags.flashbackGrantBySeat, [seatId]: cardId } } };
      say(`${cardNames([cardId])} pode ser conjurada do cemitério neste turno.`);
      return { state: next };
    }
    case 'CHOOSE_NAME': {
      const self = findPerm(next, run.permId);
      if (!self) return { state: next };
      // What there is to name: the cards everybody can see, the rivals' first and the most troublesome on top.
      const worth = new Map<string, number>();
      for (const sid of next.seatOrder) {
        const rival = next.seats[sid].teamId !== next.seats[seatId].teamId;
        const see = (id: string, value: number) => worth.set(id, Math.max(worth.get(id) ?? 0, value + (rival ? 1000 : 0)));
        for (const p of next.seats[sid].battlefield) {
          const def = p.isToken || p.instanceId === run.permId ? undefined : getArenaPermanentCardDef(p);
          if (def) see(def.id, permanentValue(next, p) + (parseCardActivatedAbilities(def).length > 0 || isPlaneswalkerCard(def) ? 500 : 0) - (/\bbasic\b/i.test(getDynamicCardRecord(def.id)?.typeLine ?? '') || manaColorsOf(next, p).length > 0 ? 400 : 0));
        }
        const { graveyard, exile, commanderCardId } = next.seats[sid];
        for (const id of [...graveyard, ...exile, ...(commanderCardId ? [commanderCardId] : [])]) if (cardOf(id) && cardOf(id)!.type !== 'LAND') see(extractCardId(id), 1);
      }
      const names = [...worth].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 40);
      if (names.length === 0) return { state: next };
      if (run.answer === undefined && names.length > 1 && canAsk(next, seatId)) {
        return { state: next, ask: { title: `${card.name}: escolha o nome de uma carta`, options: names.map((id) => ({ label: cardNames([id]), cardId: id })) } };
      }
      const chosen = names[run.answer ?? 0] ?? names[0];
      edit(self.sid, run.permId, (p) => ({ ...p, chosenName: chosen }));
      say(`nome escolhido, ${cardNames([chosen])}.`);
      return { state: next };
    }
    case 'CHOOSE_LAND_TYPE': {
      const self = findPerm(next, run.permId);
      if (!self) return { state: next };
      const lands = [['Plains', 'Planície', 'W'], ['Island', 'Ilha', 'U'], ['Swamp', 'Pântano', 'B'], ['Mountain', 'Montanha', 'R'], ['Forest', 'Floresta', 'G']] as const;
      if (run.answer === undefined && canAsk(next, seatId)) return { state: next, ask: { title: `${card.name}: escolha um tipo de terreno básico`, options: lands.map(([, label]) => ({ label })) } };
      // Alone: the color the cards ask for the most, counted less for each land that already makes it.
      const { hand, deck, battlefield } = next.seats[seatId];
      const wants = (letter: string) => {
        const pips = (ids: string[]) => ids.reduce((sum, id) => sum + (cardOf(id)?.manaCost.split(letter).length ?? 1) - 1, 0);
        const made = battlefield.filter((p) => p.instanceId !== run.permId && manaColorsOf(next, p).some((c) => c === letter)).length;
        return (pips(hand) * 4 + pips(deck)) / (1 + made);
      };
      const [type, label] = lands[run.answer ?? -1] ?? [...lands].sort((a, b) => wants(b[2]) - wants(a[2]))[0];
      edit(self.sid, run.permId, (p) => ({ ...p, addedTypes: [...new Set([...(p.addedTypes ?? []), type])] }));
      say(`tipo escolhido, ${label}.`);
      return { state: next };
    }
    case 'PLOTTED': {
      const { exile } = next.seats[seatId];
      const at = exile.lastIndexOf(card.id);
      if (at < 0) return { state: next };
      const free = op.since === abilityTurnKey(next) ? null : castForFree(editSeat(next, seatId, { exile: exile.filter((_, i) => i !== at) }), seatId, card.id);
      if (free && run.answer === undefined && canAsk(next, seatId)) return { state: next, ask: { title: `Conjurar ${card.name}, que está planejada, sem pagar o custo?`, options: [{ label: 'Sim', cardId: card.id }, { label: 'Agora não' }] } };
      if (free && (run.answer ?? 0) === 0) return { state: free };
      return { state: { ...next, delayedScripts: [...(next.delayedScripts ?? []), { at: 'YOUR_MAIN', run: { ...run, answer: undefined, before: undefined }, ops: [op] }] } };
    }
    case 'CAST_EXILED': {
      const { exile } = next.seats[seatId];
      const at = exile.lastIndexOf(card.id);
      const cast = at < 0 ? null : castForFree(editSeat(next, seatId, { exile: exile.filter((_, i) => i !== at) }), seatId, card.id);
      return { state: cast ?? next };
    }
    case 'IMPRINT': {
      const { hand } = next.seats[seatId];
      const fits = hand.map((id, at) => ({ id, at })).filter(({ id }) => matchesCardFilter(id, op.filter));
      if (fits.length === 0 || !findPerm(next, run.permId)) return { state: next };
      if (run.answer === undefined && canAsk(next, seatId)) {
        return { state: next, ask: { title: `${card.name}: exilar qual carta da sua mão?`, options: [...fits.map(({ id }) => ({ label: cardNames([id]), cardId: extractCardId(id) })), { label: 'Nenhuma' }] } };
      }
      const worth = cardWorth(next.seats[seatId]);
      const chosen = run.answer === undefined ? [...fits].sort((a, b) => worth(a.id) - worth(b.id))[0] : fits[run.answer];
      if (!chosen) return { state: next };
      const cardId = extractCardId(chosen.id);
      next = editSeat(next, seatId, { hand: hand.filter((_, i) => i !== chosen.at), exile: [...next.seats[seatId].exile, cardId] });
      edit(seatId, run.permId, (p) => ({ ...p, imprinted: { cardId, owner: seatId } }));
      say(`exilou ${cardNames([cardId])} da mão.`);
      return { state: next };
    }
    case 'TAKE_IMPRINTED': {
      const source = findPerm(next, run.permId);
      const kept = source?.perm.imprinted ?? run.source?.perm.imprinted;
      const at = kept ? next.seats[kept.owner].exile.map((id) => extractCardId(id)).lastIndexOf(kept.cardId) : -1;
      if (!kept || at < 0) return { state: next };
      const { exile, hand, name } = next.seats[kept.owner];
      next = editSeat(next, kept.owner, { exile: exile.filter((_, i) => i !== at), hand: [...hand, kept.cardId] });
      if (source) edit(source.sid, run.permId, (p) => ({ ...p, imprinted: undefined }));
      say(`${cardNames([kept.cardId])} voltou para a mão de ${name}.`);
      return { state: next };
    }
    case 'UNTOUCHABLE': {
      const until = op.until === 'TURN' ? abilityTurnKey(next) : 'NEXT_TURN';
      next = editSeat(next, seatId, { untouchable: { ...next.seats[seatId].untouchable, ...(op.protection ? { protection: until } : {}), ...(op.life ? { life: until } : {}), ...(op.hexproof ? { hexproof: until } : {}) } });
      const what = [op.hexproof ? 'tem resistência a magia' : '', op.protection ? 'tem proteção contra tudo' : '', op.life ? 'não tem o total de vida mudado' : ''].filter(Boolean).join(' e ');
      say(`${next.seats[seatId].name} ${what} até ${op.until === 'TURN' ? 'o fim do turno' : 'o próximo turno dele'}.`);
      return { state: next };
    }
    case 'CHOOSE_KEYWORD': {
      if (perms(op.on).length === 0) return { state: next };
      if (run.answer === undefined && canAsk(next, seatId)) return { state: next, ask: { title: 'Escolha a habilidade', options: localizeTokenKeywords(op.keywords).map((label) => ({ label })) } };
      return { state: next, more: [{ op: 'PUMP', power: 0, toughness: 0, keywords: [op.keywords[run.answer ?? 0] ?? op.keywords[0]], on: op.on }] };
    }
    case 'IMPULSE':
      if (op.from) {
        for (const sid of players(op.from)) next = impulseExile(next, seatId, sid, amount(op.amount), card.name, true, op.until === 'NEXT_TURN');
        return { state: next };
      }
      return { state: impulseExile(next, seatId, seatId, amount(op.amount), card.name, false, op.until === 'NEXT_TURN') };
    case 'LOOK': {
      const seat = next.seats[seatId];
      const looked = seat.deck.slice(0, Math.max(0, amount(op.amount)));
      if (op.all && looked.length > 0) say(`revelou ${cardNames(looked)}.`);
      if (looked.length === 0) return { state: next };
      next = editSeat(next, seatId, { deck: seat.deck.slice(looked.length) });
      if (op.perType) {
        say(`revelou ${cardNames(looked)}.`);
        return {
          state: askOwnHandPick(next, { ...pickBase(seatId), action: 'OWN_ZONE', zone: 'LOOKED', to: 'HAND', cards: looked, remaining: looked.length, optional: true, restTo: op.rest, perType: [] }),
        };
      }
      const take = op.take ?? 1;
      if (!op.filter && (op.to ?? 'HAND') === 'HAND') {
        return { state: askOwnHandPick(next, { ...pickBase(seatId), action: 'OWN_LOOKED', cards: looked, remaining: Math.min(take, looked.length), restTo: op.rest }) };
      }
      const fits = looked.filter((id) => !op.filter || matchesCardFilter(id, withX(op.filter, run.x)));
      const rest = [...looked];
      for (const id of fits) rest.splice(rest.indexOf(id), 1);
      if (fits.length === 0) say('nenhuma carta serve.');
      return {
        state: askOwnHandPick(next, {
          ...pickBase(seatId),
          action: 'OWN_ZONE',
          zone: 'LOOKED',
          to: op.to ?? 'HAND',
          cards: fits,
          leftovers: rest,
          remaining: Math.min(take, fits.length),
          optional: !op.all,
          auto: op.all,
          restTo: op.rest,
        }),
        ...(op.else ? { more: [{ op: 'TOOK_NONE', hand: seat.hand.length, then: op.else }] } : {}),
      };
    }
    case 'MOVE_CARD': {
      if (op.from === 'LIBRARY') for (const sid of op.who ? players(op.who) : [seatId]) next = noteEvent(next, { on: 'SEARCHES', seatId: sid });
      if (op.to === 'EXILE') run = { ...run, exiledFrom: Object.fromEntries(next.seatOrder.map((sid) => [sid, next.seats[sid].exile.length])) };
      const filter = withX(op.filter, run.x);
      const wanted = op.all ? 99 : amount(op.amount);
      const hides = op.to.startsWith('LIBRARY') || op.to === 'HAND';
      const secret = hides && (op.from === 'HAND' || (op.from === 'LIBRARY' && !/\breveal/i.test(getDynamicCardRecord(run.cardId)?.oracleText ?? 'reveal')));
      let count = 0;
      for (const sid of op.who ? players(op.who) : [seatId]) {
        const zone = op.orGraveyard && !cardsInZone(next, sid, op.from).some((id) => matchesCardFilter(id, filter)) ? 'GRAVEYARD' : op.from;
        let cards = cardsInZone(next, sid, zone).filter((id) => matchesCardFilter(id, filter));
        if (op.from === 'ANY_GRAVEYARD' && !next.seats[sid].isHuman && op.to === 'EXILE') {
          const theirs = cards.filter((id) => !next.seats[sid].graveyard.includes(id));
          if (theirs.length > 0) cards = theirs;
        }
        // The spell resolving is still on the stack by the rules, so it can't pick itself.
        const spent = op.skipPaid && run.paid && !run.paid.perm.isToken ? cards.map((id) => extractCardId(id)).lastIndexOf(extractCardId(leavingCardId(run.paid.perm))) : -1;
        if (spent >= 0) cards = cards.filter((_, i) => i !== spent);
        const itself = run.permId === '' && op.from !== 'LIBRARY' ? cards.map((id) => extractCardId(id)).lastIndexOf(run.cardId) : -1;
        if (itself >= 0) cards = cards.filter((_, i) => i !== itself);
        const first = op.like ? findPerm(next, run.created[run.created.length - 1])?.perm : undefined;
        if (op.like) {
          const types = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter((t) => first && matchesPermFilter(next, seatId, first, { types: [], subtypes: [t] }));
          cards = types.length > 0 ? cards.filter((id) => matchesCardFilter(id, { types: [], subtypes: types })) : [];
          // Finding only one land is not an error to report.
          if (cards.length === 0) return done(0);
        }
        if (cards.length === 0) say('nenhuma carta serve.');
        const remaining = Math.min(wanted, cards.length);
        count += remaining;
        // Copies of one card: nothing to think about.
        if (op.top && cards.length > 1) cards = cards.slice(-1);
        const alike = !op.optional && new Set(cards.map((id) => extractCardId(id))).size === 1;
        next = askOwnHandPick(next, {
          ...pickBase(sid),
          action: 'OWN_ZONE',
          zone,
          to: op.to,
          cards,
          remaining,
          optional: op.optional,
          secret,
          auto: op.all || alike,
        });
      }
      return done(count);
    }
    case 'RETURN_SELF': {
      // A copy went to the graveyard as the card it really is.
      const cardId = frontFaceId(run.source?.perm.copying ? extractCardId(leavingCardId(run.source.perm)) : run.cardId);
      if (op.to === 'ENCHANTMENT' && (isBackFace(run.cardId) || !cardOf(cardId + BACK_SUFFIX))) return { state: next };
      const holder = next.seatOrder.find((sid) => next.seats[sid].graveyard.some((id) => extractCardId(id) === cardId));
      const mine = next.seats[run.seatId].graveyard.some((id) => extractCardId(id) === cardId) ? run.seatId : undefined;
      const owner = run.source?.perm.owner ?? run.source?.seatId ?? mine ?? holder;
      if (!owner || run.source?.perm.isToken) return { state: next };
      next = fetchCommander(next, owner, cardId, 'graveyard');
      const yard = next.seats[owner].graveyard;
      const at = yard.map((id) => extractCardId(id)).lastIndexOf(cardId);
      if (at < 0) return { state: next };
      next = editSeat(next, owner, { graveyard: yard.filter((_, i) => i !== at) });
      if (op.to === 'HAND') {
        next = editSeat(next, owner, { hand: [...next.seats[owner].hand, cardId] });
        say(`voltou para a mão de ${next.seats[owner].name}.`);
      } else {
        next = putCardOntoBattlefield(next, owner, op.to === 'ENCHANTMENT' ? cardId + BACK_SUFFIX : cardId, {
          ...(op.to === 'BATTLEFIELD_TAPPED' ? { tapped: true } : {}),
          ...(op.counters ? { counters: { ...emptyCounters(), [op.counter ?? 'plusOne']: op.counters } } : {}),
        });
      }
      return { state: next };
    }
    case 'EXILE_GRAVEYARD':
      for (const sid of players(op.who)) {
        const seat = next.seats[sid];
        next = editSeat(next, sid, { graveyard: [], exile: [...seat.exile, ...seat.graveyard.map((id) => extractCardId(id))] });
        say(`o cemitério de ${seat.name} foi exilado.`);
      }
      return { state: next };
    case 'EXILE_TOP':
      for (const sid of players(op.who)) {
        const seat = next.seats[sid];
        const gone = seat.deck.slice(0, amount(op.amount));
        next = editSeat(next, sid, { deck: seat.deck.slice(gone.length), exile: [...seat.exile, ...gone.map((id) => extractCardId(id))] });
        if (gone.length > 0) say(`${seat.name} exilou ${cardNames(gone)} do topo do grimório.`);
      }
      return { state: next };
    case 'SHUFFLE':
      for (const sid of players(op.who)) next = shuffleLibrary(next, sid);
      return { state: next };

    // ── Damage and removal ──────────────────────────────────────────────────────────────────
    case 'DAMAGE': {
      const n = amount(op.amount);
      if (n <= 0) return done(0);
      const hits: Array<{ sid: SeatId; perm: ArenaPermanent }> = [];
      const faces: SeatId[] = [];
      if (op.to === 'ANY') {
        for (const slot of op.slots ?? [0]) {
          const pick = run.picks[slot];
          if (!pick) continue;
          if (pick.permanentId) hits.push(...perms({ ref: 'TARGET', slots: [slot] }));
          else faces.push(...players({ slot }));
        }
      } else if (typeof op.to === 'object' && 'ref' in op.to) hits.push(...perms(op.to));
      else faces.push(...players(op.to));
      const dealer = op.by ? permsOf(next, run, op.by)[0] : findPerm(next, run.permId);
      if (op.by && !dealer) return done(0);
      const deathtouch = dealer ? arenaHasKeyword(dealer.perm, 'deathtouch') : false;
      const reason = op.by && dealer ? nameOf(dealer.perm) : card.name;
      for (const { sid, perm } of hits) {
        if (op.exileIfDies) edit(sid, perm.instanceId, (p) => ({ ...p, exileIfDiesOn: abilityTurnKey(next) }));
        const hurt = tableDamage(next, dealer?.sid ?? seatId, sid, n, card.id);
        next = dealDamageToPermanent(next, sid, perm.instanceId, hurt, reason, { deathtouch, defer: true, exileIfDies: op.exileIfDies, withered: dealer && dealsWithered(dealer.perm) ? hurt : 0 });
      }
      for (const sid of faces) {
        const shielded = shieldPlayer(next, sid, tableDamage(next, dealer?.sid ?? seatId, sid, n, card.id));
        const { state: open, left } = shielded;
        next = left <= 0 ? open : dealer && arenaHasKeyword(dealer.perm, 'infect') ? poison(open, sid, left, reason) : applyHpDelta(open, sid, -left, reason);
      }
      if (hits.length > 0) say(`${n} de dano em ${list(hits)}.`);
      if (dealer && arenaHasKeyword(dealer.perm, 'lifelink') && hits.length + faces.length > 0) {
        next = applyHpDelta(next, dealer.sid, n * (hits.length + faces.length), reason);
      }
      return done(n * (hits.length + faces.length));
    }
    case 'DESTROY':
    case 'EXILE':
    case 'SACRIFICE': {
      const found = perms(op.on);
      if (op.op === 'EXILE' && found.length === 0) next = fromGraveyard(next, run, op.on, 'EXILE');
      for (const { sid, perm } of found) {
        if (op.noRegen) edit(sid, perm.instanceId, (p) => ({ ...p, regeneration: undefined }));
        next =
          op.op === 'SACRIFICE'
            ? killArenaCreature(next, sid, perm.instanceId, 'sacrifício', false, true, true)
            : destroyPermanent(next, sid, perm.instanceId, card.name, op.op === 'EXILE');
      }
      const left = new Set(permIds(next));
      return done(found.filter(({ perm }) => !left.has(perm.instanceId)).length);
    }
    case 'EDICT': {
      const n = amount(op.amount);
      return { state: next, run: { ...run, done: 0 }, more: players(op.who).map((sid): RunOp => ({ op: 'GIVE_UP', seatId: sid, filter: withX(op.filter, run.x), left: n, to: op.to })) };
    }
    case 'GIVE_UP': {
      const filter = { ...op.filter, controller: undefined };
      const pool = next.seats[op.seatId].battlefield
        .filter((p) => matchesPermFilter(next, op.seatId, p, filter, run.permId))
        .sort((a, b) => permanentValue(next, a) - permanentValue(next, b));
      if (op.left <= 0 || pool.length === 0) return { state: next };
      if (run.answer === undefined && pool.length > op.left && canAsk(next, op.seatId)) {
        return {
          state: next,
          ask: { seatId: op.seatId, title: op.to ? 'Escolha o que volta para a mão' : 'Escolha o que você sacrifica', options: pool.map((p) => ({ label: optionName(next, p), cardId: extractCardId(p.cardId) })) },
        };
      }
      const victim = pool[run.answer ?? 0] ?? pool[0];
      const paid = lastKnown(next, op.seatId, victim);
      if (op.to) {
        next = bouncePermanent(next, op.seatId, victim);
        say(`${nameOf(victim)} voltou para a mão.`);
      } else next = killArenaCreature(next, op.seatId, victim.instanceId, 'sacrifício', false, true, true);
      return { state: next, run: { ...run, paid, done: run.done + 1 }, more: op.left > 1 ? [{ ...op, left: op.left - 1 }] : [] };
    }
    case 'BOUNCE': {
      const found = perms(op.on);
      // "When this dies, return it to its owner's hand": by then it is a card in the graveyard.
      if (found.length === 0) next = fromGraveyard(next, run, op.on, 'HAND');
      for (const { sid, perm } of found) {
        next = bouncePermanent(next, sid, perm);
        say(`${nameOf(perm)} voltou para a mão de ${next.seats[perm.owner ?? sid].name}.`);
      }
      const leaders = found.filter(({ perm }) => perm.isCommander && !perm.isToken);
      return {
        ...done(found.length),
        ...(leaders.length > 0 ? { more: leaders.map(({ sid, perm }): RunOp => ({ op: 'COMMANDER_HOME', seatId: perm.owner ?? sid, cardId: frontFaceId(extractCardId(leavingCardId(perm))) })) } : {}),
      };
    }
    case 'COMMANDER_HOME': {
      const owner = next.seats[op.seatId];
      const at = owner.hand.map((id) => frontFaceId(extractCardId(id))).lastIndexOf(op.cardId);
      if (at < 0 || owner.commanderCardId !== op.cardId) return { state: next };
      const name = cardOf(op.cardId)?.name ?? 'Comandante';
      if (run.answer === undefined) {
        if (!canAsk(next, op.seatId)) return { state: next };
        return {
          state: next,
          ask: {
            seatId: op.seatId,
            title: `${name} voltou para a sua mão. Onde a carta fica?`,
            options: [{ label: 'Na mão (preço normal)' }, { label: `Na zona de comando${owner.commanderTax > 0 ? ` (+${owner.commanderTax} de taxa)` : ''}` }],
          },
        };
      }
      if (run.answer !== 1) return { state: next };
      next = editSeat(next, op.seatId, { hand: owner.hand.filter((_, i) => i !== at), commanderInZone: true });
      say(`${name} foi para a zona de comando.`);
      return { state: next };
    }
    case 'TUCK':
      for (const { sid, perm } of perms(op.on)) {
        const holder = perm.owner ?? sid;
        if (op.orBottom && !perm.isToken && run.answer === undefined && canAsk(next, holder)) {
          return { state: next, ask: { seatId: holder, title: `${nameOf(perm)} vai para o seu grimório. Onde?`, options: [{ label: op.to === 'SECOND' ? 'Segunda carta do topo' : 'No topo' }, { label: 'No fundo' }] } };
        }
        if (op.orBottom && run.answer === 1) {
          next = removePermanent(next, sid, perm, (owner, id) => ({ deck: [...owner.deck, id] }));
          say(`${nameOf(perm)} foi para o fundo do grimório de ${next.seats[holder].name}.`);
          continue;
        }
        next = removePermanent(next, sid, perm, (owner, id) => ({ deck: op.to === 'SECOND' ? [...owner.deck.slice(0, 1), id, ...owner.deck.slice(1)] : op.to === 'TOP' ? [id, ...owner.deck] : op.to === 'BOTTOM' ? [...owner.deck, id] : shuffle([...owner.deck, id]) }));
        say(`${nameOf(perm)} foi para o grimório de ${next.seats[perm.owner ?? sid].name}.`);
      }
      return { state: next };
    case 'BLINK':
      for (const { sid, perm } of perms(op.on)) {
        const owner = perm.owner ?? sid;
        // It is already coming back by itself.
        if (perm.comesBackTo) edit(sid, perm.instanceId, (p) => ({ ...p, comesBackTo: undefined }));
        next = destroyPermanent(next, sid, perm.instanceId, card.name, true);
        if (perm.isToken) continue;
        const cardId = frontFaceId(extractCardId(leavingCardId(perm)));
        if (op.later) {
          next = delayToEndStep(next, { seatId: owner, sourceName: card.name, returns: { cardId, from: 'exile' } });
          continue;
        }
        if (perm.isCommander) next = fetchCommander(next, owner, cardId, 'exile');
        const exile = next.seats[owner].exile;
        const at = exile.map((id) => frontFaceId(extractCardId(id))).lastIndexOf(cardId);
        if (at < 0) continue;
        const to = op.yours ? seatId : owner;
        next = putCardOntoBattlefield(editSeat(next, owner, { exile: exile.filter((_, i) => i !== at) }), to, cardId, {
          ...(op.tapped ? { tapped: true } : {}),
          ...(to !== owner ? { owner } : {}),
        });
        say(`exilou e devolveu ${nameOf(perm)}.`);
      }
      return { state: next };
    case 'EXILE_UNTIL_LEAVES': {
      const source = findPerm(next, run.permId);
      // It never starts when the source is already gone (CR 610.3b).
      if (!source) return { state: next };
      for (const { sid, perm } of perms(op.on)) {
        next = destroyPermanent(next, sid, perm.instanceId, card.name, true);
        if (perm.isToken || perm.isCommander) continue;
        const kept = { cardId: frontFaceId(extractCardId(perm.cardId)), owner: perm.owner ?? sid };
        edit(source.sid, run.permId, (p) => ({ ...p, holding: [...(p.holding ?? []), kept] }));
      }
      return { state: next };
    }
    case 'LEAVE_AT_END':
      // "When ~ dies, return it to its owner's hand at the beginning of the next end step."
      if (op.on.ref === 'SELF' && op.to === 'HAND' && !findPerm(next, run.permId)) {
        next = { ...next, delayedScripts: [...(next.delayedScripts ?? []), { at: 'END_STEP', run: { ...run, answer: undefined, before: undefined }, ops: [{ op: 'RETURN_SELF', to: 'HAND' }] }] };
        return { state: next };
      }
      for (const { sid, perm } of perms(op.on)) edit(sid, perm.instanceId, (p) => ({ ...p, leavesAtEndStep: op.to }));
      return { state: next };
    case 'REGENERATE':
      for (const { sid, perm } of perms(op.on)) {
        edit(sid, perm.instanceId, (p) => ({ ...p, regeneration: (p.regeneration ?? 0) + 1 }));
        say(`${nameOf(perm)} vai regenerar na próxima vez que fosse destruída neste turno.`);
      }
      return { state: next };
    case 'GAIN_CONTROL': {
      const [to] = op.who ? players(op.who) : [seatId];
      if (!to) return { state: next };
      const found = perms(op.on).filter(({ sid }) => sid !== to);
      for (const { perm } of found) {
        next = changeControl(next, perm.instanceId, to, op.until === 'TURN' ? 'TURN' : op.until === 'SOURCE' ? { while: run.permId } : undefined);
      }
      if (found.length > 0) say(`${next.seats[to].name} passou a controlar ${list(found)}${op.until === 'TURN' ? ' até o fim do turno' : ''}.`);
      return { state: next };
    }
    case 'TAP':
    case 'UNTAP': {
      const found = perms(op.on);
      for (const { sid, perm } of found) edit(sid, perm.instanceId, (p) => ({ ...p, tapped: op.op === 'TAP' }));
      if (found.length > 0) say(`${op.op === 'TAP' ? 'virou' : 'desvirou'} ${list(found)}.`);
      return done(found.length);
    }
    case 'GOAD': {
      const found = perms(op.on);
      for (const { sid, perm } of found) edit(sid, perm.instanceId, (p) => ({ ...p, goaded: true }));
      if (found.length > 0) say(`${list(found)} precisa atacar na próxima vez que puder.`);
      return { state: next };
    }
    case 'PHASE_OUT':
      for (const { sid, perm } of perms(op.on)) {
        // Already gone with the permanent it was attached to.
        if (!everyPerm(next).some(({ perm: p }) => p.instanceId === perm.instanceId)) continue;
        const riders = everyPerm(next).filter(({ perm: p }) => p.attachedToPermId === perm.instanceId || p.equippedToPermId === perm.instanceId);
        for (const { sid: at, perm: p } of [{ sid, perm }, ...riders]) {
          const seat = next.seats[at];
          next = editSeat(next, at, { battlefield: seat.battlefield.filter((x) => x.instanceId !== p.instanceId), phasedOut: [...(seat.phasedOut ?? []), p] });
        }
        say(`${nameOf(perm)} saiu de fase até a próxima etapa de desvirar de ${next.seats[sid].name}.`);
      }
      return { state: next };
    case 'REMOVE_FROM_COMBAT': {
      const ids = new Set(perms(op.on).map(({ perm }) => perm.instanceId));
      return {
        state: {
          ...next,
          combat: { ...next.combat, attackers: next.combat.attackers.filter((id) => !ids.has(id)), blockers: next.combat.blockers.filter((b) => !ids.has(b.blockerId) && !ids.has(b.attackerId)) },
        },
      };
    }
    case 'FIGHT': {
      const [mine] = op.by ? perms(op.by) : perms({ ref: 'SELF' });
      const [foe] = perms(op.on);
      if (!mine || !foe || mine.perm.instanceId === foe.perm.instanceId) return { state: next };
      say(op.biteOnly ? `${nameOf(mine.perm)} causa dano igual ao seu poder em ${nameOf(foe.perm)}.` : `${nameOf(mine.perm)} luta com ${nameOf(foe.perm)}.`);
      return { state: fightCreatures(next, mine.sid, mine.perm, foe.sid, foe.perm, card.name, op.biteOnly) };
    }
    case 'ATTACH': {
      const [host] = perms(op.on);
      const gear = op.what ? perms(op.what)[0]?.perm.instanceId : run.permId;
      return { state: host && gear && findPerm(next, gear) ? arenaEquipArtifact(next, seatId, gear, host.perm.instanceId, true) : next };
    }
    case 'EXPLORE':
      for (const { sid, perm } of perms(op.on)) {
        const seat = next.seats[sid];
        const top = seat.deck[0];
        if (!top) continue;
        say(`${nameOf(perm)} explorou e revelou ${cardNames([top])}.`);
        if (cardOf(top)?.type === 'LAND') {
          next = editSeat(next, sid, { deck: seat.deck.slice(1), hand: [...seat.hand, top] });
          continue;
        }
        next = addCounterToPermanent(next, sid, perm.instanceId, { plusOne: 1 });
        return { state: next, more: [{ op: 'EXPLORED', seatId: sid, permId: perm.instanceId }] };
      }
      return { state: next };
    case 'TOOK_NONE':
      return { state: next, more: next.seats[seatId].hand.length > op.hand ? [] : op.then };
    case 'EXPLORED': {
      const seat = next.seats[op.seatId];
      const top = seat.deck[0];
      if (!top) return { state: next };
      if (run.answer === undefined && canAsk(next, op.seatId)) {
        return {
          state: next,
          ask: { seatId: op.seatId, title: `${cardNames([top])}: para onde vai?`, options: [{ label: 'Deixar no topo do grimório', cardId: extractCardId(top) }, { label: 'Pôr no cemitério' }] },
        };
      }
      const lands = seat.battlefield.filter((p) => getArenaPermanentCardDef(p)?.type === 'LAND').length;
      const buries = run.answer === undefined ? (cardOf(top)?.cmc ?? 0) > lands + 2 : run.answer === 1;
      return { state: buries ? editSeat(next, op.seatId, { deck: seat.deck.slice(1), graveyard: [...seat.graveyard, extractCardId(top)] }) : next };
    }
    case 'CONNIVE': {
      const named = op.permId ? findPerm(next, op.permId) : null;
      const [who] = op.permId ? (named ? [lastKnown(next, named.sid, named.perm)] : []) : knownOf(next, run, op.on);
      if (!who) return { state: next };
      const n = op.amount === undefined ? 1 : amount(op.amount);
      next = drawCards(next, who.seatId, n);
      const graveyard = next.seats[who.seatId].graveyard.length;
      const count = Math.min(n, next.seats[who.seatId].hand.length);
      if (count > 0) next = askOwnHandPick(next, { ...pickBase(who.seatId), action: 'OWN_DISCARD', remaining: count });
      return { state: next, more: [{ op: 'CONNIVED', seatId: who.seatId, permId: who.perm.instanceId, graveyard }] };
    }
    case 'CONNIVED': {
      const n = next.seats[op.seatId].graveyard.slice(op.graveyard).filter((id) => cardOf(id)?.type !== 'LAND').length;
      const found = findPerm(next, op.permId);
      if (n > 0 && found) {
        next = addCounterToPermanent(next, found.sid, op.permId, { plusOne: n });
        say(`${n} marcador(es) +1/+1 em ${nameOf(found.perm)}.`);
      }
      return { state: next };
    }

    // ── The stack ───────────────────────────────────────────────────────────────────────────
    case 'COUNTER_SPELL': {
      const hit = findCounterable(next, seatId, op.filter, op.abilities ?? false, run.event?.stackId, op.sort);
      if (!hit) {
        say('não havia o que anular.');
        return { state: next };
      }
      if (hit.kind !== 'ABILITY' && !op.bounce && !isStackItemCounterable(next, hit)) {
        say(`${hit.cardName} não pode ser anulada.`);
        return { state: next };
      }
      if (op.pay !== undefined) {
        const cost = makeCostStub('counter_tax', `{${amount(op.pay)}}`);
        const covered = coverCost(next, hit.controller, cost);
        if (covered) {
          next = covered;
          say(`${next.seats[hit.controller].name} pagou {${amount(op.pay)}} e ${hit.cardName} não foi anulada.`);
          return { state: next };
        }
      }
      const countered = { seatId: hit.controller, mv: (cardOf(hit.cardId)?.cmc ?? 0) + (hit.xValue ?? 0) };
      if (op.to && hit.kind === 'SPELL') {
        const id = extractCardId(hit.cardId);
        const seat = next.seats[hit.controller];
        next = { ...next, stack: next.stack.filter((s) => s.id !== hit.id) };
        if (!hit.isCopy) next = editSeat(next, hit.controller, op.to === 'HAND' ? { hand: [...seat.hand, id] } : { deck: [id, ...seat.deck] });
        say(`${hit.cardName} voltou para ${op.to === 'HAND' ? 'a mão' : 'o topo do grimório'} de ${seat.name}.`);
        return { state: next, run: { ...run, countered, done: 1 } };
      }
      next = { ...next, stack: next.stack.map((s) => (s.id === hit.id ? { ...s, countered: true, exileOnLeave: s.exileOnLeave || op.exile } : s)) };
      say(`anulou ${hit.cardName}.`);
      return { state: next, run: { ...run, countered, done: 1 } };
    }
    case 'COPY_SPELL': {
      const wanted = op.what === 'STACK' ? undefined : (run.event?.stackId ?? run.stackId);
      const original = [...next.stack]
        .reverse()
        .find((s) => (wanted ? s.id === wanted : s.kind === 'SPELL' && s.id !== run.stackId && ['INSTANT', 'SORCERY'].includes(CARDS_BY_ID.get(s.cardId)?.type ?? '')));
      const n = Math.min(20, amount(op.amount));
      if (!original || n <= 0) return { state: next };
      for (let i = 0; i < n; i += 1) {
        next = {
          ...next,
          nextInstanceSeq: next.nextInstanceSeq + 1,
          stack: [
            ...next.stack,
            {
              ...original,
              id: `stk_copy_${next.nextInstanceSeq}`,
              controller: seatId,
              isCopy: true,
              countered: undefined,
              description: `Cópia de ${original.cardName}`,
              // New targets may be chosen for a copy; older spells keep the ones they had.
              ...(scriptOfItem(original) ? { target: undefined, picks: undefined } : {}),
            },
          ],
        };
      }
      say(`copiou ${original.cardName}${n > 1 ? ` ${n} vezes` : ''}.`);
      return { state: next, run: { ...run, copied: original.id } };
    }
    case 'RETURN_COPIED': {
      const spell = next.stack.find((s) => s.id === run.copied);
      if (!spell) return { state: next };
      next = { ...next, stack: next.stack.filter((s) => s !== spell) };
      if (!spell.isCopy) next = editSeat(next, spell.controller, { hand: [...next.seats[spell.controller].hand, extractCardId(spell.cardId)] });
      say(`${spell.cardName} voltou para a mão de ${next.seats[spell.controller].name}.`);
      return { state: next };
    }
    case 'DISCOVER':
    case 'CASCADE': {
      const seat = next.seats[seatId];
      const limit = op.op === 'CASCADE' ? (card.cmc ?? 0) - 1 : amount(op.amount);
      const at = seat.deck.findIndex((id) => {
        const c = cardOf(id);
        return c && c.type !== 'LAND' && c.cmc <= limit;
      });
      const seen = at < 0 ? seat.deck : seat.deck.slice(0, at);
      next = editSeat(next, seatId, { deck: [...(at < 0 ? [] : seat.deck.slice(at + 1)), ...shuffle(seen)] });
      if (at < 0) {
        say('não encontrou carta para conjurar.');
        return { state: next };
      }
      const id = extractCardId(seat.deck[at]);
      say(`encontrou ${cardNames([id])}.`);
      const cast = castForFree(next, seatId, id);
      if (cast) return { state: cast };
      return { state: editSeat(next, seatId, op.op === 'DISCOVER' ? { hand: [...next.seats[seatId].hand, id] } : { deck: [...next.seats[seatId].deck, id] }) };
    }

    // ── Turn and game ───────────────────────────────────────────────────────────────────────
    case 'EXTRA_TURN':
      next = { ...next, extraTurns: [...(op.who ? players(op.who) : [seatId]), ...(next.extraTurns ?? [])] };
      say(`${next.seats[seatId].name} vai jogar mais um turno depois deste.`);
      return { state: next };
    case 'EXTRA_COMBAT':
      next =
        next.combat.defenderSeatId !== null
          ? { ...next, turnFlags: { ...next.turnFlags, extraCombatPending: true } }
          : { ...next, phase: 'MAIN_1' };
      say('haverá uma fase de combate adicional.');
      return { state: next };
    case 'EXTRA_LAND':
      next = { ...next, turnFlags: { ...next.turnFlags, extraLandsBySeat: { ...next.turnFlags.extraLandsBySeat, [seatId]: (next.turnFlags.extraLandsBySeat?.[seatId] ?? 0) + 1 } } };
      say('mais um terreno pode ser baixado neste turno.');
      return { state: next };
    case 'FOG':
      next = { ...next, turnFlags: { ...next.turnFlags, noCombatDamage: true } };
      say('todo o dano de combate deste turno será prevenido.');
      return { state: next };
    case 'PREVENT':
      if (op.on === 'YOU') next = editSeat(next, seatId, { preventDamageUntilTurn: next.turn });
      else for (const { sid, perm } of perms(op.on)) edit(sid, perm.instanceId, (p) => ({ ...p, preventDamageUntilTurn: next.turn }));
      say('o dano neste turno será prevenido.');
      return { state: next };
    case 'ADD_MANA': {
      let n = amount(op.amount);
      if (n <= 0) return { state: next };
      const pool = { ...next.seats[seatId].manaPool };
      if (op.perColor === 'EACH') {
        for (const c of new Set(next.seats[seatId].battlefield.flatMap(colorsOf))) pool[c] += n;
        next = editSeat(next, seatId, { manaPool: pool });
        say('gerou mana.');
        return { state: next };
      }
      if (op.mana) for (const [, c] of op.mana.matchAll(/\{([WUBRGC])\}/g)) pool[c as ManaColor] += n;
      else {
        const colors: Color[] = ['W', 'U', 'B', 'R', 'G'];
        if (run.answer === undefined && canAsk(next, seatId)) {
          return { state: next, ask: { title: 'Qual cor de mana?', options: ['Branca', 'Azul', 'Preta', 'Vermelha', 'Verde'].map((label) => ({ label })) } };
        }
        // Rivals take the color their hand asks for the most.
        const wanted = next.seats[seatId].hand.map((id) => cardOf(id)?.manaCost ?? '').join('');
        const devoted = (c: Color) => amount({ of: 'DEVOTION', times: 1, colors: [c] });
        const best = [...colors].sort((a, b) => (op.perColor ? devoted(b) - devoted(a) : 0) || wanted.split(b).length - wanted.split(a).length)[0];
        const color = run.answer === undefined ? best : colors[run.answer];
        if (op.perColor) n = devoted(color);
        pool[color] += n;
      }
      next = editSeat(next, seatId, { manaPool: pool });
      say('gerou mana.');
      return { state: next };
    }
    case 'WIN':
      say(`${next.seats[seatId].name} vence o jogo.`);
      return { state: { ...next, winnerTeam: next.seats[seatId].teamId } };
    case 'LOSE_GAME':
      return { state: checkArenaWinner(next, Object.fromEntries(players(op.who).map((sid) => [sid, card.name]))) };
    case 'FLIP_FACE':
      for (const { sid, perm } of perms(op.on)) next = flipFace(next, sid, perm);
      return { state: next };
    case 'RETURN_TRANSFORMED':
      for (const { sid, perm } of perms(op.on)) {
        const other = perm.isToken ? undefined : otherFace(perm.cardId);
        next = destroyPermanent(next, sid, perm.instanceId, card.name, true);
        if (perm.isToken || perm.isCommander || !other) continue;
        const owner = perm.owner ?? sid;
        const exile = next.seats[owner].exile;
        const at = exile.map((id) => extractCardId(id)).lastIndexOf(extractCardId(perm.cardId));
        if (at < 0) continue;
        const to = op.yours ? seatId : owner;
        next = putCardOntoBattlefield(editSeat(next, owner, { exile: exile.filter((_, i) => i !== at) }), to, other, to === owner ? {} : { owner });
      }
      return { state: next };
    case 'DELAY':
      next = { ...next, delayedScripts: [...(next.delayedScripts ?? []), { at: op.at, run: { ...run, answer: undefined, before: undefined }, ops: op.then }] };
      return { state: next };
    case 'FLIP': {
      if (op.clash) {
        const [foe] = getEnemySeatIds(next, seatId);
        const [mine, theirs] = [next.seats[seatId].deck[0], foe && next.seats[foe].deck[0]];
        const worth = (id: string | undefined) => (id ? (cardOf(id)?.cmc ?? 0) : -1);
        const ahead = worth(mine) > worth(theirs);
        say(`duelo: ${cardNames([mine, theirs].filter((id): id is string => Boolean(id)))}. ${ahead ? 'Você ganhou' : 'Você não ganhou'}.`.replace(/Você/g, next.seats[seatId].name));
        return { state: next, more: ahead ? op.win : op.lose };
      }
      const won = Math.random() < 0.5;
      say(`jogou a moeda e ${won ? 'ganhou' : 'perdeu'}.`);
      return { state: next, more: won ? op.win : op.lose };
    }
    case 'MONARCH': {
      const [who] = players(op.who);
      if (!who || next.monarchSeatId === who) return { state: next };
      next = { ...next, monarchSeatId: who };
      next = { ...next, log: [...next.log, `👑 ${next.seats[who].name} é o monarca: compra 1 carta no fim de cada turno seu, até levar dano de combate.`] };
      return { state: next };
    }
    case 'SWITCH_PT':
      for (const { sid, perm } of perms(op.on)) {
        const { power, toughness } = arenaGetEffectiveStats(next, perm);
        edit(sid, perm.instanceId, (p) => ({ ...p, tempPowerMod: p.tempPowerMod + toughness - power, tempToughnessMod: p.tempToughnessMod + power - toughness }));
        say(`trocou o poder e a resistência de ${nameOf(perm)}.`);
      }
      return { state: next };
    case 'SHIELD': {
      const n = amount(op.amount);
      if (n <= 0) return { state: next };
      const turn = abilityTurnKey(next);
      const more = (old: { turn: string; left: number } | undefined) => ({ turn, left: n + (old?.turn === turn ? old.left : 0) });
      const seats = op.on === 'YOU' ? [seatId] : op.on === 'ANY' ? (op.slots ?? [0]).flatMap((slot) => players({ slot })) : [];
      const hit = op.on === 'YOU' ? [] : perms(op.on === 'ANY' ? { ref: 'TARGET', slots: op.slots } : op.on);
      for (const sid of seats) next = editSeat(next, sid, { damageShield: more(next.seats[sid].damageShield) });
      for (const { sid, perm } of hit) edit(sid, perm.instanceId, (p) => ({ ...p, damageShield: more(p.damageShield) }));
      say(`previne os próximos ${n} de dano em ${[...seats.map((sid) => next.seats[sid].name), ...(hit.length > 0 ? [list(hit)] : [])].join(', ')}.`);
      return { state: next };
    }
    case 'DIES_TO_EXILE':
      for (const { sid, perm } of perms(op.on)) edit(sid, perm.instanceId, (p) => ({ ...p, exileIfDiesOn: abilityTurnKey(next) }));
      return { state: next };
    case 'PEEK': {
      const [owner] = players(op.who);
      const top = owner && next.seats[owner].deck[0];
      if (!top || run.answer !== undefined || !canAsk(next, seatId)) return { state: next };
      return { state: next, ask: { title: `Topo do grimório de ${next.seats[owner].name}`, options: [{ label: cardNames([top]), cardId: extractCardId(top) }] } };
    }
    case 'ORDER_TOP': {
      const end = Math.min(amount(op.amount), next.seats[seatId].deck.length);
      return { state: next, more: end > 1 ? [{ op: 'ORDER_NEXT', at: 0, end }] : [] };
    }
    case 'ORDER_NEXT': {
      const { deck } = next.seats[seatId];
      const open = deck.slice(op.at, op.end);
      let index = run.answer;
      if (index === undefined) {
        if (canAsk(next, seatId)) {
          const title = op.at === 0 ? 'Qual carta fica no topo?' : `Qual carta fica em ${op.at + 1}º lugar?`;
          return { state: next, ask: { title, options: open.map((id) => ({ label: cardNames([extractCardId(id)]), cardId: extractCardId(id) })) } };
        }
        const worth = cardWorth(next.seats[seatId]);
        index = open.map((id, i) => [worth(id), i]).sort((a, b) => b[0] - a[0])[0][1];
      }
      const chosen = open[index] ?? open[0];
      const others = open.filter((_, i) => i !== open.indexOf(chosen));
      next = editSeat(next, seatId, { deck: [...deck.slice(0, op.at), chosen, ...others, ...deck.slice(op.end)] });
      return { state: next, more: op.at + 2 < op.end ? [{ ...op, at: op.at + 1 }] : [] };
    }
    case 'SPLIT': {
      const slots = op.slots.filter((s) => run.picks[s]);
      const share = new Map(slots.map((s) => [s, 1]));
      let left = amount(op.amount) - slots.length;
      if (slots.length === 0) return { state: next };
      // First whatever still lacks damage to die, then the players, then the first one chosen.
      if (op.what === 'DAMAGE') {
        for (const s of slots) {
          const [hit] = perms({ ref: 'TARGET', slots: [s] });
          if (!hit || left <= 0) continue;
          const need = Math.max(0, arenaGetEffectiveStats(next, hit.perm).toughness - 1);
          if (need > left) continue;
          share.set(s, 1 + need);
          left -= need;
        }
        const rest = slots.find((s) => !run.picks[s]?.permanentId) ?? slots[0];
        share.set(rest, share.get(rest)! + Math.max(0, left));
      } else for (let i = 0; left > 0; i += 1, left -= 1) share.set(slots[i % slots.length], share.get(slots[i % slots.length])! + 1);
      return {
        state: next,
        more: slots.map((s): RunOp =>
          op.what === 'DAMAGE'
            ? { op: 'DAMAGE', amount: share.get(s)!, to: 'ANY', slots: [s] }
            : { op: 'COUNTERS', amount: share.get(s)!, counter: 'plusOne', on: { ref: 'TARGET', slots: [s] } }
        ),
      };
    }
    case 'RETARGET': {
      const item = findRetargetable(next, op.abilities, run.stackId);
      const script = item && scriptOfItem(item);
      const source = item && cardOf(item.cardId);
      if (!item || !script || !source) {
        say('não havia alvo para mudar.');
        return { state: next };
      }
      const now = item.picks?.[0] ?? item.target;
      const options = legalPicks(next, sourceOf(item, source), script.targets[0]).filter((t) => t.seatId !== now?.seatId || t.permanentId !== now?.permanentId);
      if (options.length === 0) {
        say(`não há outro alvo para ${item.cardName}.`);
        return { state: next };
      }
      const label = (t: ArenaTarget) => {
        const perm = findPerm(next, t.permanentId)?.perm;
        return perm ? { label: `${optionName(next, perm)} (${next.seats[t.seatId].name})`, cardId: extractCardId(perm.cardId) } : { label: next.seats[t.seatId].name };
      };
      if (run.answer === undefined && canAsk(next, seatId)) return { state: next, ask: { title: `Novo alvo de ${item.cardName}`, options: options.map(label) } };
      const bad = script.targets[0].mood !== 'GOOD';
      const mine = (t: ArenaTarget) => next.seats[t.seatId].teamId === next.seats[seatId].teamId;
      const to = options[run.answer ?? -1] ?? options.find((t) => mine(t) !== bad) ?? options[0];
      next = { ...next, stack: next.stack.map((s) => (s.id === item.id ? { ...s, target: to, picks: [to] } : s)) };
      say(`o novo alvo de ${item.cardName} é ${label(to).label}.`);
      return { state: next };
    }
    case 'SILENCE': {
      const silenced = { ...next.turnFlags.silenced };
      for (const sid of players('EACH_OPPONENT')) silenced[sid] = op.filter && silenced[sid] !== 'ALL' ? op.filter : 'ALL';
      next = { ...next, turnFlags: { ...next.turnFlags, silenced } };
      say(`os oponentes não podem conjurar mágicas${op.filter ? ' que não sejam de criatura' : ''} neste turno.`);
      return { state: next };
    }
    case 'EMBLEM': {
      const id = `${EMBLEM_KEY}${next.nextInstanceSeq}`;
      next = { ...editSeat(next, seatId, { emblems: [...(next.seats[seatId].emblems ?? []), { id, cardId: card.id, text: op.text }] }), nextInstanceSeq: next.nextInstanceSeq + 1 };
      say(`${next.seats[seatId].name} recebeu um emblema.`);
      return { state: next };
    }
    case 'FLASH_TURN':
      if (op.filter) {
        next = editSeat(next, seatId, { flashUntilTurn: [...(next.seats[seatId].flashUntilTurn ?? []), op.filter] });
        say('dá lampejo a mágicas até o próximo turno.');
        return { state: next };
      }
      next = { ...next, turnFlags: { ...next.turnFlags, flashBySeat: { ...next.turnFlags.flashBySeat, [seatId]: true } } };
      say('mágicas podem ser conjuradas a qualquer momento neste turno.');
      return { state: next };
    case 'PROTECT': {
      const found = perms(op.on);
      if (found.length === 0) return { state: next };
      const colors: Array<[Color, string, string]> = [['W', 'White', 'Branco'], ['U', 'Blue', 'Azul'], ['B', 'Black', 'Preto'], ['R', 'Red', 'Vermelho'], ['G', 'Green', 'Verde']];
      if (run.answer === undefined && canAsk(next, seatId)) return { state: next, ask: { title: 'Proteção contra qual cor?', options: colors.map(([, , label]) => ({ label })) } };
      // What is on the stack matters most, then the colors on the other side of the table.
      const threat = (c: Color) =>
        next.stack.filter((s) => next.seats[s.controller].teamId !== next.seats[seatId].teamId && cardOf(s.cardId)?.colors.includes(c)).length * 100 +
        getEnemySeatIds(next, seatId).flatMap((e) => next.seats[e].battlefield).filter((p) => colorsOf(p).includes(c)).length;
      const [, word] = run.answer === undefined ? [...colors].sort((a, b) => threat(b[0]) - threat(a[0]))[0] : colors[run.answer];
      return { state: next, more: [{ op: 'PUMP', power: 0, toughness: 0, keywords: [`Protection From ${word}`], on: op.on }] };
    }
    case 'REVEAL_TOP': {
      const [owner] = op.who ? players(op.who) : [seatId];
      if (!owner) return { state: next };
      const seat = next.seats[owner];
      const top = seat.deck[0];
      if (!top) return { state: next };
      const id = extractCardId(top);
      const shown = { ...run, shown: cardOf(id)?.cmc ?? 0 };
      const fits = !op.filter || matchesCardFilter(id, ofChosenType(withX(op.filter, run.x), findPerm(next, run.permId)?.perm));
      if (run.answer === undefined) {
        say(`revelou ${cardNames([id])}.`);
        if (fits && op.optional && canAsk(next, owner)) {
          return { state: next, ask: { seatId: owner, title: `${cardNames([id])}: ${REVEAL_PT[op.yes]}?`, options: [{ label: 'Sim', cardId: id }, { label: 'Não' }] } };
        }
      }
      const to = fits && (run.answer ?? 0) === 0 ? op.yes : op.no;
      if (to === 'TOP') return { state: next, run: shown };
      next = editSeat(next, owner, { deck: seat.deck.slice(1) });
      const now = next.seats[owner];
      if (to === 'HAND') next = editSeat(next, owner, { hand: [...now.hand, id] });
      else if (to === 'GRAVEYARD') next = editSeat(next, owner, { graveyard: [...now.graveyard, id] });
      else if (to === 'BOTTOM') next = editSeat(next, owner, { deck: [...now.deck, id] });
      else next = putCardOntoBattlefield(next, owner, id, to === 'BATTLEFIELD_TAPPED' ? { tapped: true } : {});
      return { state: next, run: { ...shown, done: 1 } };
    }
    case 'CHOOSE_TYPE': {
      const types = commonCreatureTypes(next, seatId, card.id).slice(0, 8);
      if (run.answer === undefined && types.length > 1 && canAsk(next, seatId)) {
        return { state: next, ask: { title: 'Escolha um tipo de criatura', options: types.map((type) => ({ label: localizeTokenSubtype(type) })) } };
      }
      const type = types[run.answer ?? 0] ?? 'Human';
      say(`tipo escolhido, ${localizeTokenSubtype(type)}.`);
      return { state: next, more: aboutType(op.then, type) };
    }
    case 'LEVEL':
      edit(seatId, run.permId, (p) => ({ ...p, counters: { ...p.counters, charge: op.level } }));
      say(`subiu para o nível ${op.level}.`);
      return { state: noteEvent(next, { on: 'LEVELED', seatId, amount: op.level, cardId: run.permId }) };
    case 'FREE_CAST': {
      const hand = next.seats[seatId].hand;
      const fits = hand.map((id, at) => ({ id, at })).filter(({ id }) => matchesCardFilter(id, withX(op.filter, run.x)) && castForFree({ ...next, probingTrigger: true }, seatId, extractCardId(id)) !== null);
      if (fits.length === 0) return { state: next };
      if (run.answer === undefined && canAsk(next, seatId)) {
        return { state: next, ask: { title: 'Conjurar qual carta sem pagar o custo?', options: [...fits.map(({ id }) => ({ label: cardNames([id]), cardId: extractCardId(id) })), { label: 'Nenhuma' }] } };
      }
      const chosen = run.answer === undefined ? [...fits].sort((a, b) => (cardOf(b.id)?.cmc ?? 0) - (cardOf(a.id)?.cmc ?? 0))[0] : fits[run.answer];
      if (!chosen) return { state: next };
      const cast = castForFree(editSeat(next, seatId, { hand: hand.filter((_, i) => i !== chosen.at) }), seatId, extractCardId(chosen.id));
      return { state: cast ?? next };
    }

    // ── Choices ─────────────────────────────────────────────────────────────────────────────
    case 'IF':
      return { state: next, more: holds(next, run, op.cond) ? op.then : op.else };
    case 'MAY': {
      const [payer] = op.who ? players(op.who) : [seatId];
      if (!payer) return { state: next, more: op.else };
      const cost = op.cost;
      if (cost && !canPay(next, run, cost, payer)) return { state: next, more: op.else };
      let yes: boolean;
      if (run.answer !== undefined) yes = run.answer === 0;
      else if (!cost && op.else.length === 0 && payer === seatId && onlyGood(next, seatId, op.then)) yes = true;
      else if (canAsk(next, payer)) {
        const gain = op.then.length > 0 ? scriptLine(op.then) : '';
        const loss = op.else.length > 0 ? scriptLine(op.else) : '';
        const what = cost ? describeCost(cost) : gain;
        const title = cost && gain ? `${what}? Se fizer: ${gain}` : loss ? `${what || 'Aceitar'}? Se não: ${loss}` : `${what}?`;
        return { state: next, ask: { seatId: payer, title, options: [{ label: 'Sim' }, { label: 'Não' }] } };
      } else yes = wantsTo(next, run, op, payer);
      if (!yes) return { state: next, more: op.else };
      if (!cost) return { state: next, more: op.then };
      const paid = payAll(next, run, cost, payer, card.name);
      return paid ? { state: paid.state, run: { ...run, paid: paid.paid ?? run.paid }, more: op.then } : { state: next, more: op.else };
    }
    case 'CHOOSE': {
      const from: TargetSource = { seatId, card, permId: run.permId, x: run.x };
      const open = op.modes.filter((m) => hasLegalTargets(next, from, m.script));
      if (open.length === 0) return { state: next };
      const base = run.picks.length;
      const partsOf = (mode: (typeof open)[number]): RunOp[] => [
        ...mode.script.targets.map((target, i): RunOp => ({ op: 'PICK', slot: base + i, target, ops: shift(mode.script.ops, base) })),
        ...shift(mode.script.ops, base),
      ];
      let index = run.answer;
      if (index === undefined && open.length > 1) {
        if (canAsk(next, seatId)) {
          return { state: next, ask: { title: 'Escolha um efeito', options: open.map((m) => ({ label: scriptLine(m.script.ops, m.script.targets) || m.label })) } };
        }
        const scores = state.probingTrigger ? [0] : open.map((m) => trial(next, run, partsOf(m)));
        index = scores.indexOf(Math.max(...scores));
      }
      const mode = open[index ?? 0] ?? open[0];
      say(scriptLine(mode.script.ops, mode.script.targets) || mode.label);
      return { state: next, more: partsOf(mode) };
    }
    case 'PICK': {
      const from: TargetSource = { seatId, card, permId: run.permId, x: run.x };
      const options = legalPicks(next, from, op.target, run.picks);
      let pick: ArenaTarget | null;
      if (run.answer !== undefined) pick = options[run.answer] ?? null;
      else if ((options.length > 1 || (options.length === 1 && op.target.optional)) && canAsk(next, seatId)) {
        return {
          state: next,
          ask: {
            title: 'Escolha o alvo',
            options: [
              ...options.map((t) => {
                const perm = findPerm(next, t.permanentId)?.perm;
                return perm ? { label: `${optionName(next, perm)} (${next.seats[t.seatId].name})`, cardId: extractCardId(perm.cardId) } : { label: next.seats[t.seatId].name };
              }),
              ...(op.target.optional ? [{ label: 'Nenhum' }] : []),
            ],
          },
        };
      } else pick = bestPick(next, from, op.target, op.slot, op.ops, run.picks);
      const picks = [...run.picks];
      picks[op.slot] = pick;
      const found = findPerm(next, pick?.permanentId);
      return {
        state: next,
        run: { ...run, picks, known: found ? { ...run.known, [found.perm.instanceId]: lastKnown(next, found.sid, found.perm) } : run.known },
      };
    }
    case 'PAID':
      return { state: next, more: op.then };
  }
}

const REVEAL_PT: Record<RevealTo, string> = {
  HAND: 'pôr na mão',
  BATTLEFIELD: 'pôr em campo',
  BATTLEFIELD_TAPPED: 'pôr em campo virada',
  GRAVEYARD: 'pôr no cemitério',
  BOTTOM: 'pôr no fundo do grimório',
  TOP: 'deixar no topo',
};

/** More tokens than this at once would only freeze the table. */
const TOKEN_LIMIT = 150;

const optionName = (state: ArenaDuelState, p: ArenaPermanent) => {
  if (!isPermanentCurrentlyCreature(state, p)) return nameOf(p);
  const { power, toughness } = arenaGetEffectiveStats(state, p);
  return `${nameOf(p)} ${power}/${toughness}`.replace(/( \d+\/\d+) \d+\/\d+$/, '$1');
};

function shift<T>(value: T, by: number): T {
  if (Array.isArray(value)) return value.map((v) => shift(v, by)) as T;
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = key === 'slot' ? (v as number) + by : key === 'slots' ? (v as number[]).map((n) => n + by) : shift(v, by);
  }
  if (out.ref === 'TARGET' && out.slots === undefined) out.slots = [by];
  return out as T;
}

/** New creatures "tapped and attacking" join a combat that is still open. */
function joinAttack(state: ArenaDuelState, seatId: SeatId, ids: string[]): ArenaDuelState {
  if (state.activeSeatId !== seatId || !state.combat.defenderSeatId) return state;
  let next = state;
  for (const id of ids) next = setPermanent(next, seatId, id, (p) => ({ ...p, tapped: true, summoningSickness: false }));
  return { ...next, combat: { ...next.combat, attackers: [...next.combat.attackers, ...ids] } };
}

/** Until-end-of-turn copies go back to what they were. */
export const endCopy = (perm: ArenaPermanent): ArenaPermanent => {
  const { copying, ...rest } = perm;
  return { ...rest, copying: undefined, ...copying?.before };
};

/** Turns a permanent into a copy of a card; what is on it (counters, Auras, damage) stays. */
function becomeCopy(perm: ArenaPermanent, modelId: string, as: CopyChanges, model?: ArenaPermanent): ArenaPermanent {
  const def = cardOf(modelId);
  const before = { cardId: perm.cardId, copying: perm.copying, notLegendary: perm.notLegendary, permanentKeywords: perm.permanentKeywords };
  return {
    ...perm,
    cardId: extractCardId(modelId),
    ...(perm.isToken
      ? { tokenName: def?.name, tokenSubtype: undefined, tokenPower: def?.power, tokenToughness: def?.toughness, tokenKeywords: def ? getPrintedKeywords(def) : [], tokenColors: def?.colors }
      : {}),
    usedAbilities: undefined,
    notLegendary: as.nonlegendary || model?.notLegendary || undefined,
    permanentKeywords: as.keywords ? [...(perm.permanentKeywords ?? []), ...as.keywords] : perm.permanentKeywords,
    copying: {
      printed: leavingCardId(perm),
      ...(as.types || model?.copying?.types ? { types: [...(model?.copying?.types ?? []), ...(as.types ?? [])] } : {}),
      ...(as.until ? { until: as.until, before } : {}),
    },
  };
}

/** Only what has a card behind it can be copied by a card: plain creature tokens have none. */
const canBeCopied = (perm: ArenaPermanent) => Boolean(cardOf(perm.cardId));

function copyPermanent(
  state: ArenaDuelState,
  seatId: SeatId,
  model: ArenaPermanent,
  extra: { keywords?: string[]; tapped?: boolean; notLegendary?: boolean; attacking?: boolean; size?: [number, number] }
): ArenaDuelState {
  if (state.seats[seatId].battlefield.length >= TOKEN_LIMIT) return state;
  const def = getArenaPermanentCardDef(model);
  const printed = cardOf(model.cardId);
  const id = `tok_copy_${state.nextInstanceSeq}`;
  const loyalty = printed && isPlaneswalkerCard(printed) ? Math.max(model.counters.loyalty, 1) : 0;
  const token: ArenaPermanent = {
    instanceId: id,
    cardId: extractCardId(model.cardId),
    controller: seatId,
    tapped: Boolean(extra.tapped),
    summoningSickness: true,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    isToken: true,
    tokenName: model.tokenName ?? def?.name,
    tokenSubtype: model.tokenSubtype,
    tokenPower: extra.size?.[0] ?? model.tokenPower ?? def?.power,
    tokenToughness: extra.size?.[1] ?? model.tokenToughness ?? def?.toughness,
    tokenKeywords: [...new Set([...(model.tokenKeywords ?? (printed ? getPrintedKeywords(printed) : [])), ...(extra.keywords ?? [])])],
    tokenColors: model.tokenColors,
    notLegendary: extra.notLegendary || model.notLegendary,
    counters: { ...emptyCounters(), loyalty },
  };
  const next: ArenaDuelState = {
    ...editSeat(state, seatId, { battlefield: [...state.seats[seatId].battlefield, token] }),
    nextInstanceSeq: state.nextInstanceSeq + 1,
  };
  const entered = def ? applyEtbTriggers(next, seatId, token, def) : next;
  return extra.attacking ? joinAttack(entered, seatId, [id]) : entered;
}

/** Topmost thing on the stack a "counter target ..." may take. */
export function findCounterable(state: ArenaDuelState, seatId: SeatId, filter: string, abilities: boolean | 'ONLY', stackId?: string, sort?: AbilitySort): StackItem | undefined {
  if (stackId) return state.stack.find((s) => s.id === stackId && !s.countered);
  const team = state.seats[seatId].teamId;
  const cap = filter.match(/mv<=(\d+)/)?.[1];
  const exact = filter.match(/mv=(\d+)/)?.[1];
  const words = filter.replace(/ ?mv<?=\d+/, '').split(/,|\bor\b|\band\b/).map((w) => w.trim()).filter(Boolean);
  const legal = [...state.stack].reverse().filter((s) => {
    if (s.countered || state.seats[s.controller].teamId === team) return false;
    if (s.kind === 'ABILITY') return Boolean(abilities) && (!sort || (sort === 'TRIGGERED') === (s.ability?.type === 'TRIGGER' || s.ability?.type === 'CHAPTER'));
    if (abilities === 'ONLY') return false;
    const def = CARDS_BY_ID.get(s.cardId);
    if (!def || (cap && def.cmc > Number(cap)) || (exact && def.cmc !== Number(exact))) return false;
    return words.length === 0 || words.some((w) => spellMatchesCostFilter(def, w));
  });
  return legal.find((s) => s.kind === 'ABILITY' || isStackItemCounterable(state, s)) ?? legal[0];
}

/** The topmost spell (or ability) with a single target, other than the one resolving. */
export function findRetargetable(state: ArenaDuelState, abilities: boolean, except?: string): StackItem | undefined {
  return [...state.stack].reverse().find((s) => {
    if (s.id === except || s.countered || (s.kind === 'ABILITY' && !abilities)) return false;
    return scriptOfItem(s)?.targets.length === 1 && Boolean(s.picks?.[0] ?? s.target);
  });
}

/** Puts a card on the stack without paying for it; null when nothing legal could be aimed at. */
function castForFree(state: ArenaDuelState, seatId: SeatId, cardId: string): ArenaDuelState | null {
  const card = cardOf(cardId);
  if (!card || card.type === 'LAND') return null;
  const item: StackItem = {
    id: `stk_${state.nextInstanceSeq}`,
    kind: 'SPELL',
    controller: seatId,
    cardId,
    cardName: card.name,
    description: `Conjurar ${card.name} sem pagar o custo`,
    xValue: /\{X\}/i.test(card.manaCost) ? 0 : undefined,
  };
  if (card.type === 'INSTANT' || card.type === 'SORCERY') {
    const modes = getCardScripts(card).spell;
    if (!modes) return null;
    const at = modes.findIndex((m) => hasLegalTargets(state, { seatId, card, permId: '' }, m.script) && !m.script.ops.some((o) => o.op === 'COUNTER_SPELL'));
    if (at < 0) return null;
    item.chosenModeIndex = at;
  }
  const count = (state.turnFlags.spellsCastBySeat?.[seatId] ?? 0) + 1;
  return applyAllCastTriggers(
    {
      ...state,
      nextInstanceSeq: state.nextInstanceSeq + 1,
      stack: [...state.stack, item],
      turnFlags: { ...state.turnFlags, spellsCastBySeat: { ...state.turnFlags.spellsCastBySeat, [seatId]: count } },
      log: [...state.log, `📚 [Pilha] ${state.seats[seatId].name} conjurou ${card.name} sem pagar o custo.`],
    },
    seatId,
    card,
    count,
    item.id
  );
}

// ── Triggers ───────────────────────────────────────────────────────────────────────────────────

/** Something that happened and that an ability may be waiting for. */
export interface ScriptEvent {
  on: TriggerEvent['on'];
  /** Who did it, or whose permanent or turn it is. */
  seatId: SeatId;
  perm?: LastKnown;
  /** The player on the other end (attacked, hit). */
  otherSeatId?: SeatId;
  cardId?: string;
  stackId?: string;
  amount?: number;
  /** Which one it is this turn (second spell, second card drawn). */
  nth?: number;
  /** The card everyone draws in their draw step. */
  drawStep?: boolean;
  alone?: boolean;
  /** How many creatures attacked with it, itself included. */
  together?: number;
  /** Combat damage; for YARD_ENTERED, that it came from the battlefield. */
  combat?: boolean;
  /** HITS_PLAYER: what was hit is a planeswalker of theirs. */
  walker?: boolean;
  other?: LastKnown;
  scry?: 'SCRY' | 'SURVEIL';
}

export function noteEvent(state: ArenaDuelState, event: ScriptEvent): ArenaDuelState {
  if (state.probingTrigger || state.winnerTeam) return state;
  return { ...state, scriptEvents: [...(state.scriptEvents ?? []), event] };
}

const sideOf = (state: ArenaDuelState, me: SeatId, who: 'YOU' | 'OPPONENT' | 'ANY', other: SeatId) =>
  who === 'ANY' || (who === 'YOU' ? other === me : state.seats[other].teamId !== state.seats[me].teamId);

/** "A creature spell of the chosen type" for the type `holder` chose. */
export const ofChosenType = (filter: CardFilter, holder: ArenaPermanent | undefined): CardFilter =>
  filter.chosen && holder?.chosenType ? { ...filter, chosen: undefined, allTypes: [...(filter.allTypes ?? []), holder.chosenType] } : filter;

/** Whether `event` is what `spec` waits for, seen from `holder`. */
function answers(state: ArenaDuelState, me: SeatId, holder: ArenaPermanent, spec: TriggerEvent, event: ScriptEvent): boolean {
  if (spec.on !== event.on) return false;
  switch (spec.on) {
    case 'UPKEEP':
    case 'DRAW_STEP':
    case 'MAIN':
    case 'COMBAT':
    case 'END_COMBAT':
    case 'MAIN_2':
    case 'END_STEP':
      if (spec.whose === 'EACH') return true;
      if (spec.whose === 'ATTACHED') return findPerm(state, holder.attachedToPermId ?? holder.equippedToPermId)?.sid === event.seatId;
      return sideOf(state, me, spec.whose, event.seatId);
    case 'YOU_ATTACK':
      return event.seatId === me && (event.amount ?? 0) >= spec.min;
    case 'SEARCHES':
      return sideOf(state, me, spec.who, event.seatId);
    case 'EMPTIED':
      return event.perm?.perm.instanceId === holder.instanceId;
    case 'CAST':
      if (spec.self || !sideOf(state, me, spec.who, event.seatId)) return false;
      if (spec.turn && (spec.turn === 'YOURS') !== (state.activeSeatId === me)) return false;
      if (spec.nth) return spec.nth === event.nth;
      if (spec.mvCounters) {
        const cast = state.stack.find((s) => s.id === event.stackId);
        return (cardOf(event.cardId ?? '')?.cmc ?? 0) + (cast?.xValue ?? 0) === holder.counters[spec.mvCounters];
      }
      return !spec.filter || matchesCardFilter(event.cardId ?? '', ofChosenType(spec.filter, holder));
    case 'DRAWS':
    case 'DISCARDS':
    case 'GAINS_LIFE':
    case 'LOSES_LIFE':
      return sideOf(state, me, spec.who, event.seatId) && (!spec.nth || spec.nth === event.nth) && !(spec.extra && event.drawStep);
    case 'SACRIFICES':
      return (spec.who ? sideOf(state, me, spec.who, event.seatId) : event.seatId === me) && Boolean(event.perm) && matchesPermFilter(state, me, event.perm!.perm, spec.filter, holder.instanceId);
    case 'CYCLED':
      return event.seatId === me && !spec.self;
    case 'YARD_LEFT':
      return event.seatId === me && matchesCardFilter(event.cardId ?? '', spec.filter);
    case 'YARD_ENTERED':
      return sideOf(state, me, spec.who, event.seatId) && !(spec.elsewhere && event.combat) && matchesCardFilter(event.cardId ?? '', spec.filter);
    case 'PLAYS_LAND':
      return event.seatId === me && event.perm?.perm.instanceId !== holder.instanceId;
    case 'SCRIES':
      return event.seatId === me && (!spec.kind || spec.kind === event.scry);
    case 'TEMPTED':
      return event.seatId === me;
    case 'LEVELED':
      return event.cardId === holder.instanceId && event.amount === spec.level;
    default: {
      const perm = event.perm?.perm;
      if (!perm) return false;
      if ('alone' in spec && spec.alone && !event.alone) return false;
      if (spec.on !== 'HITS_PLAYER') {
        if (spec.withOthers && (event.together ?? 1) <= spec.withOthers) return false;
        if (spec.atYou && event.otherSeatId !== me) return false;
        if (spec.by && (event.otherSeatId === undefined || !sideOf(state, me, spec.by, event.otherSeatId))) return false;
        if (spec.spell && state.stack.find((s) => s.id === event.stackId)?.kind !== 'SPELL') return false;
      }
      if (spec.on === 'HITS_PLAYER' && !spec.anyDamage && !event.combat) return false;
      if (spec.on === 'HITS_PLAYER' && event.walker && !spec.walkers) return false;
      const { what } = spec;
      if ('attached' in what && what.orSelf && perm.instanceId === holder.instanceId) return true;
      if ('attached' in what) return (holder.attachedToPermId ?? holder.equippedToPermId) === perm.instanceId;
      if ('self' in what && perm.instanceId === holder.instanceId) return true;
      const filter = 'self' in what ? what.or : what.filter;
      return Boolean(filter) && matchesPermFilter(state, me, perm, filter!, holder.instanceId);
    }
  }
}

const EMBLEM_KEY = 'emblem_';

/** What the Ring gives its bearer each time it tempts (CR 701.54c). The first line is run by the blocking and type rules. */
const RING_LEVELS: Array<{ text?: string; pt: string }> = [
  { pt: 'é lendário e não pode ser bloqueado por criaturas com poder maior' },
  { text: 'Whenever your Ring-bearer attacks, draw a card, then discard a card.', pt: 'também compra uma carta e descarta uma carta ao atacar' },
  { text: 'Whenever your Ring-bearer becomes blocked by a creature, sacrifice it at end of combat.', pt: 'também faz ser sacrificada, no fim do combate, a criatura que o bloquear' },
  { text: 'Whenever your Ring-bearer deals combat damage to a player, each opponent loses 3 life.', pt: 'também faz cada oponente perder 3 de vida ao causar dano de combate a um jogador' },
];
/** The Ring is written like a token with abilities, so a saved duel finds it again. */
export const RING_CARD = textTokenId({ name: 'O Anel', colors: [], power: 0, toughness: 0, keywords: [], artifact: true, noncreature: true, text: RING_LEVELS.flatMap((l) => l.text ?? []).join('\n') });
ensureTextToken(RING_CARD);

/** Emblems aren't permanents, but their abilities are looked for the same way. */
const emblemPerm = (seatId: SeatId, id: string, cardId: string): ArenaPermanent => ({
  instanceId: id,
  cardId,
  controller: seatId,
  tapped: false,
  summoningSickness: false,
  tempPowerMod: 0,
  tempToughnessMod: 0,
  counters: emptyCounters(),
});

/** So many triggers in one turn only happen when two cards feed each other forever. */
const TRIGGERS_PER_TURN = 300;

/** "Becomes tapped" and "counters are put on" are seen by comparing; only while some card on the table cares. */
function noteChanges(state: ArenaDuelState): ArenaDuelState {
  if (state.probingTrigger || state.winnerTeam) return state;
  const watched = new Set(everyPerm(state).flatMap(({ perm }) => {
    const card = cardOf(perm.cardId);
    return card ? getCardScripts(card).triggers.flatMap((t) => t.events.map((e) => e.on)) : [];
  }));
  let next = state;
  for (const sid of state.seatOrder) {
    const { graveyard } = next.seats[sid];
    const eternal = graveyard.find((id) => /put into a graveyard from anywhere, (?:its owner shuffles (?:their graveyard|it) into their library|reveal|shuffle)/i.test(getDynamicCardRecord(extractCardId(id))?.oracleText ?? ''));
    if (!eternal) continue;
    const whole = /shuffles their graveyard/i.test(getDynamicCardRecord(extractCardId(eternal))?.oracleText ?? '');
    const back = whole ? graveyard : [eternal];
    next = editSeat(next, sid, { graveyard: whole ? [] : graveyard.filter((id) => id !== eternal), deck: shuffle([...next.seats[sid].deck, ...back.map((id) => extractCardId(id))]) });
    next = { ...next, log: [...next.log, `🔀 ${cardNames([extractCardId(eternal)])}: ${whole ? `o cemitério de ${next.seats[sid].name} foi embaralhado` : 'a carta foi embaralhada'} no grimório.`] };
  }
  for (const sid of state.seatOrder) {
    if (state.seats[sid].blessed || !isBlessed(state, sid)) continue;
    next = editSeat(next, sid, { blessed: true });
    next = { ...next, log: [...next.log, `🏙️ ${next.seats[sid].name} recebeu a bênção da cidade.`] };
  }
  if (watched.has('YARD_LEFT') || watched.has('YARD_ENTERED')) {
    const fell = (state.scriptEvents ?? []).flatMap((e) => ((e.on === 'DIES' || e.on === 'LEAVES') && e.perm && !e.perm.perm.isToken ? [extractCardId(leavingCardId(e.perm.perm))] : []));
    for (const sid of state.seatOrder) {
      const { graveyard, seenYard } = state.seats[sid];
      if (seenYard === graveyard) continue;
      const came = [...graveyard];
      for (const id of seenYard ?? graveyard) if (came.includes(id)) came.splice(came.indexOf(id), 1);
      for (const id of came.map((c) => extractCardId(c))) {
        const at = fell.indexOf(id);
        if (at >= 0) fell.splice(at, 1);
        next = noteEvent(next, { on: 'YARD_ENTERED', seatId: sid, cardId: id, ...(at >= 0 ? { combat: true } : {}) });
      }
      next = editSeat(next, sid, { seenYard: graveyard });
      const left = [...(seenYard ?? [])];
      for (const id of graveyard) if (left.includes(id)) left.splice(left.indexOf(id), 1);
      const kinds = new Set(left);
      // One announcement for each kind of card; the ability itself asks for "one or more".
      for (const id of kinds) next = noteEvent(next, { on: 'YARD_LEFT', seatId: sid, cardId: extractCardId(id) });
    }
  }
  for (const { sid, perm } of everyPerm(next)) {
    const holders = mutedBy(next, perm).filter((id) => !perm.silenced?.some((x) => x.while === id));
    if (holders.length === 0) continue;
    const keywords = getEffectiveArenaKeywords(perm);
    next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, silenced: [...(p.silenced ?? []), ...holders.map((id) => ({ while: id, keywords }))] }));
  }
  if (watched.has('EMPTIED')) {
    for (const { sid, perm } of everyPerm(state)) {
      const empty = perm.counters.charge <= 0 && Boolean(cardOf(perm.cardId) && getCardScripts(cardOf(perm.cardId)!).triggers.some((t) => t.events.some((e) => e.on === 'EMPTIED')));
      if (empty === Boolean(perm.emptied)) continue;
      next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, emptied: empty || undefined }));
      if (empty) next = noteEvent(next, { on: 'EMPTIED', seatId: sid, perm: lastKnown(state, sid, perm) });
    }
  }
  if (!watched.has('TAPPED') && !watched.has('UNTAPPED') && !watched.has('COUNTERED')) return next;
  for (const { sid, perm } of everyPerm(state)) {
    const now = { tapped: perm.tapped, plusOne: perm.counters.plusOne };
    const was = perm.seen;
    if (was && was.tapped === now.tapped && was.plusOne === now.plusOne) continue;
    next = setPermanent(next, sid, perm.instanceId, (p) => ({ ...p, seen: now }));
    if (!was) continue;
    const known = lastKnown(state, sid, perm);
    if (was.tapped !== now.tapped) next = noteEvent(next, { on: now.tapped ? 'TAPPED' : 'UNTAPPED', seatId: sid, perm: known });
    if (now.plusOne > was.plusOne) next = noteEvent(next, { on: 'COUNTERED', seatId: sid, perm: known, amount: now.plusOne - was.plusOne });
  }
  return next;
}

/** What made an ability trigger, for the permanents that make it trigger again. */
function causeOf(event: ScriptEvent): Parameters<typeof extraTriggers>[3] {
  if (event.on === 'ENTERS') return { kind: 'ENTERS', perm: event.perm?.perm };
  if (event.on === 'DIES') return { kind: 'DIES', perm: event.perm?.perm };
  if (event.on === 'ATTACKS' || event.on === 'YOU_ATTACK') return { kind: 'ATTACK', perm: event.perm?.perm };
  return event.on === 'CAST' && event.cardId && matchesCardFilter(event.cardId, { types: ['instant', 'sorcery'], subtypes: [] }) ? { kind: 'SPELL' } : undefined;
}

/** Puts on the stack every ability that was waiting for what just happened. */
export function fireScriptEvents(before: ArenaDuelState): ArenaDuelState {
  const state = noteChanges(before);
  const events = state.scriptEvents ?? [];
  if (events.length === 0) return state;
  let next: ArenaDuelState = { ...state, scriptEvents: undefined };
  if (state.winnerTeam) return next;
  if (!state.probingTrigger) {
    const newTurn = events.some((e) => e.on === 'UPKEEP');
    if (newTurn || events.some((e) => e.on === 'ENTERS')) next = settleDayNight(next, newTurn);
    next = runDelayed(settleMonarch(next, events), events);
    if (next.winnerTeam) return next;
  }
  // What left together with something else still sees it leave (CR 603.10a).
  const gone = new Map<string, LastKnown>();
  for (const e of events) if ((e.on === 'LEAVES' || e.on === 'DIES') && e.perm) gone.set(e.perm.perm.instanceId, e.perm);
  const holders: Array<{ sid: SeatId; perm: ArenaPermanent; left?: LastKnown }> = [
    ...everyPerm(next),
    ...next.seatOrder.flatMap((sid) => (next.seats[sid].emblems ?? []).map((e) => ({ sid, perm: emblemPerm(sid, e.id, e.cardId) }))),
    ...[...gone.values()].map((k) => ({ sid: k.seatId, perm: k.perm, left: k })),
  ];
  for (const { sid, perm, left } of holders) {
    if (next.seats[sid].eliminated || perm.silenced) continue;
    const card = cardOf(perm.cardId);
    if (!card) continue;
    const emblem = perm.instanceId.startsWith(EMBLEM_KEY) ? next.seats[sid].emblems?.find((e) => e.id === perm.instanceId) : undefined;
    const own = emblem ? getCardScripts(card).emblems.flatMap((e) => (e.text === emblem.text && e.trigger ? [e.trigger] : [])).concat(getCardScripts(card).triggers.filter((t) => perm.cardId === RING_CARD && t.line === emblem.text)) : getCardScripts(card).triggers;
    for (const trigger of own) {
      const seen = new Set<string>();
      for (const event of events) {
        if (left && event.on !== 'LEAVES' && event.on !== 'DIES' && event.on !== 'SACRIFICES') continue;
        const spec = trigger.events.find((s) => answers(next, sid, perm, s, event));
        if (!spec) continue;
        let amount = event.amount;
        if (('batch' in spec && spec.batch) || spec.on === 'YARD_LEFT') {
          const key = `${spec.on}:${event.seatId}:${event.otherSeatId ?? ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          amount = events.filter((e) => answers(next, sid, perm, spec, e)).length;
        }
        if (event.on === 'ENTERS' && event.perm && entersSilently(next, sid, event.perm.perm)) continue;
        const info: ScriptEventInfo = {
          perm: event.perm,
          seatId: event.otherSeatId ?? event.seatId,
          amount,
          cardId: event.cardId,
          stackId: event.stackId,
          ...(event.other ? { other: event.other } : {}),
        };
        next = queueScript(next, sid, perm, left, card, trigger.id, info);
        for (let n = emblem ? 0 : extraTriggers(next, sid, perm, causeOf(event)); n > 0; n -= 1) next = queueScript(next, sid, perm, left, card, trigger.id, info);
      }
    }
  }
  // Ward: whoever aimed at it pays, or the spell or ability is countered (CR 702.21).
  for (const event of events) {
    if (event.on === 'DISCARDS') {
      const card = cardOf(event.cardId ?? '');
      const cost = card && madnessCost(card);
      if (!card || !cost) continue;
      const stub: ArenaPermanent = { ...emblemPerm(event.seatId, `cast_${next.nextInstanceSeq}`, card.id), cast: {} };
      next = queueScript(next, event.seatId, stub, undefined, card, `${MADNESS_ID}${cost}`, { seatId: event.seatId, cardId: card.id });
      continue;
    }
    if (event.on !== 'TARGETED' || !event.perm || event.otherSeatId === undefined) continue;
    const at = findPerm(next, event.perm.perm.instanceId);
    if (!at || next.seats[event.otherSeatId].teamId === next.seats[at.sid].teamId) continue;
    const card = cardOf(at.perm.cardId);
    if (!card) continue;
    for (const cost of wardCosts(at.perm)) next = queueScript(next, at.sid, at.perm, undefined, card, `${WARD_ID}${cost}`, { perm: event.perm, seatId: event.otherSeatId, stackId: event.stackId });
  }
  // "When you cast this spell": the card itself is on the stack, not on the table.
  for (const event of events) {
    const card = event.on === 'CAST' || event.on === 'CYCLED' ? cardOf(event.cardId ?? '') : undefined;
    if (!card) continue;
    for (const trigger of getCardScripts(card).triggers) {
      if (!trigger.events.some((s) => s.on === event.on && 'self' in s && s.self)) continue;
      const stub: ArenaPermanent = {
        instanceId: `cast_${next.nextInstanceSeq}`,
        cardId: card.id,
        controller: event.seatId,
        tapped: false,
        summoningSickness: false,
        tempPowerMod: 0,
        tempToughnessMod: 0,
        counters: emptyCounters(),
        cast: {},
      };
      next = queueScript(next, event.seatId, stub, undefined, card, trigger.id, { seatId: event.seatId, cardId: event.cardId, stackId: event.stackId });
    }
  }
  return next;
}

function queueScript(
  state: ArenaDuelState,
  seatId: SeatId,
  perm: ArenaPermanent,
  left: LastKnown | undefined,
  card: CardDef,
  scriptId: string,
  event: ScriptEventInfo
): ArenaDuelState {
  const trigger = findTrigger(card, scriptId);
  if (!trigger) return state;
  const count = (state.turnFlags.scriptTriggers ?? 0) + 1;
  if (count > TRIGGERS_PER_TURN) {
    if (count > TRIGGERS_PER_TURN + 1) return state;
    return {
      ...state,
      turnFlags: { ...state.turnFlags, scriptTriggers: count },
      log: [...state.log, '♾️ Gatilhos demais neste turno: a mesa parou a repetição.'],
    };
  }
  let next = state;
  if (trigger.limit) {
    const now = perm.usedAbilities?.[scriptId];
    const live = findPerm(state, perm.instanceId)?.perm.usedAbilities?.[scriptId] ?? now;
    if (live === 'ONCE' || (live && live === abilityTurnKey(state))) return state;
  }
  const source = left ?? lastKnown(state, seatId, perm);
  const run: ScriptRun = {
    seatId,
    cardId: card.id,
    permId: perm.instanceId,
    source,
    picks: [],
    known: {},
    x: perm.cast?.x ?? 0,
    event,
    created: [],
    done: 0,
  };
  if (trigger.condition && !holds(state, run, trigger.condition)) return state;
  // Without a legal target it is taken off the stack at once (CR 603.3d).
  if (!hasLegalTargets(state, { seatId, card, permId: perm.instanceId, x: run.x }, trigger.script)) return state;
  if (trigger.limit) {
    next = setPermanent(next, seatId, perm.instanceId, (p) => ({
      ...p,
      usedAbilities: { ...p.usedAbilities, [scriptId]: trigger.limit === 'ONCE' ? 'ONCE' : abilityTurnKey(state) },
    }));
  }
  const id = `stk_ab_${next.nextInstanceSeq}`;
  return {
    ...next,
    nextInstanceSeq: next.nextInstanceSeq + 1,
    turnFlags: { ...next.turnFlags, scriptTriggers: count },
    stack: [
      ...next.stack,
      {
        id,
        kind: 'ABILITY',
        controller: seatId,
        cardId: card.id,
        cardName: card.name,
        xValue: run.x || undefined,
        ability: {
          type: 'TRIGGER',
          sourcePermId: perm.instanceId,
          trigger: { effect: 'SCRIPT', source: perm, scriptId, event, line: trigger.line, sourceStats: { power: source.power, toughness: source.toughness, mv: source.mv, seatId } },
        },
        description: `Gatilho de ${card.name}: ${printedLinePt(card, (en) => nameSourceAsTilde(card, en) === trigger.line) ?? describeAbilityScript(trigger.script).detail}`,
      },
    ],
  };
}

/** Writes the chosen type where the text says "of the chosen type". */
const aboutType = (ops: ScriptOp[], type: string): ScriptOp[] =>
  JSON.parse(
    JSON.stringify(ops, (_, value) => {
      if (!value || typeof value !== 'object' || typeof value.chosen !== 'boolean') return value;
      const { chosen, ...rest } = value;
      return chosen ? { ...rest, ofType: type } : { ...rest, notSubtypes: [...(rest.notSubtypes ?? []), type] };
    })
  );

/** Creature types printed on it or given to it; every one of them for a changeling. */
function creatureTypesOf(perm: ArenaPermanent): string[] | 'ALL' {
  if (arenaHasKeyword(perm, 'changeling')) return 'ALL';
  const id = extractCardId(perm.cardId);
  const line = perm.isToken ? '' : (getDynamicCardRecord(id)?.typeLine ?? getCanonicalCardData(id)?.typeLine ?? '');
  return [...(line.split('//')[0].split('—')[1]?.trim().split(/\s+/) ?? []), ...(perm.tokenSubtype?.split(' ') ?? []), ...(perm.addedTypes ?? [])];
}

const commonCreatureType = (state: ArenaDuelState, seatId: SeatId, except: string): string | undefined => commonCreatureTypes(state, seatId, except)[0];

/** The creature types of a player's cards, wherever they are, the most common first. */
function commonCreatureTypes(state: ArenaDuelState, seatId: SeatId, except: string): string[] {
  const seat = state.seats[seatId];
  const count = new Map<string, number>();
  for (const id of [...seat.deck, ...seat.hand, ...seat.graveyard, ...seat.battlefield.map((p) => p.cardId)]) {
    const line = getDynamicCardRecord(extractCardId(id))?.typeLine ?? getCanonicalCardData(extractCardId(id))?.typeLine ?? '';
    if (extractCardId(id) === except || !/\bcreature\b/i.test(line)) continue;
    for (const type of line.split('//')[0].split('—')[1]?.trim().split(/\s+/) ?? []) count.set(type, (count.get(type) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([type]) => type);
}

/** Counters and tapped state a permanent enters with (CR 614.1c). */
export function applyEntersWith(state: ArenaDuelState, seatId: SeatId, perm: ArenaPermanent): ArenaDuelState {
  const card = cardOf(perm.cardId);
  if (!card) return state;
  const scripts = getCardScripts(card);
  const counters = [...scripts.entersWith, ...keywordCounters(card)];
  if (counters.length === 0 && !scripts.entersTapped && !scripts.choosesType && !scripts.choosesLandType && !scripts.choosesName) return state;
  let next = state;
  if (scripts.choosesName) next = runOps(next, looseRun(seatId, card.id, perm.instanceId), [{ op: 'CHOOSE_NAME' }]);
  if (scripts.choosesLandType) next = runOps(next, looseRun(seatId, card.id, perm.instanceId), [{ op: 'CHOOSE_LAND_TYPE' }]);
  if (scripts.choosesType) {
    const type = commonCreatureType(state, seatId, card.id);
    if (type) {
      next = setPermanent(next, seatId, perm.instanceId, (p) => ({ ...p, chosenType: type }));
      next = { ...next, log: [...next.log, `🧬 ${card.name}: tipo escolhido, ${localizeTokenSubtype(type)}.`] };
    }
  }
  if (scripts.entersTapped) next = setPermanent(next, seatId, perm.instanceId, (p) => ({ ...p, tapped: true }));
  const run: ScriptRun = {
    seatId,
    cardId: card.id,
    permId: perm.instanceId,
    source: lastKnown(state, seatId, perm),
    picks: [],
    known: {},
    x: perm.cast?.x ?? 0,
    kicked: perm.cast?.kicked,
    created: [],
    done: 0,
  };
  for (const { counter, amount, condition, keywords } of counters) {
    if (condition && !holds(next, run, condition)) continue;
    if (keywords) next = setPermanent(next, seatId, perm.instanceId, (p) => ({ ...p, permanentKeywords: [...new Set([...(p.permanentKeywords ?? []), ...keywords])] }));
    const n = amountOf(next, run, amount);
    if (n > 0) next = addCounterToPermanent(next, seatId, perm.instanceId, { [counter]: n });
  }
  return next;
}
