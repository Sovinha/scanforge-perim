import {
  arenaActivateCardAbilitySmart,
  arenaCastCommanderSmart,
  arenaCastSpellSmart,
  arenaExecuteSingleAiStep,
  arenaPushSpellToStackSmart,
  type AiTurnStage,
} from './arenaAutomation';
import {
  arenaAssignBlockers,
  arenaAutoTapAll,
  arenaCreateToken,
  arenaDeclareAttackers,
  arenaEquipArtifact,
  arenaPassTurn,
  arenaPlayLand,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  arenaSettleNewTriggers,
  arenaTapMana,
  checkArenaWinner,
  createArenaDuel,
  emptyCounters,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaTarget,
  type SeatId,
} from './arenaDuel';
import { parseCardActivatedAbilities } from './activatedAbilities';
import { CARDS_BY_ID, LOCATIONS_BY_ID, SEED_NPCS } from './catalog';
import {
  registerDynamicCards,
  unregisterDynamicCards,
  type DynamicMtgCardRecord,
} from './dynamicCards';
import { extractCardId, type DuelPhase } from './duelTypes';
import type { ManaColor } from './types';
import { auditDuelState, type AuditReport } from './logAudit';
import type { ArenaTokenKind } from './mtgAdvancedMechanics';

export type AssertionOp =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'deepEq'
  | 'contains'
  | 'notContains'
  | 'truthy'
  | 'falsy'
  | 'length';

export type FixtureActionOp =
  | 'playLand'
  | 'castSpellSmart'
  | 'pushSpellToStackSmart'
  | 'castCommanderSmart'
  | 'declareAttackers'
  | 'assignBlockers'
  | 'resolveCombat'
  | 'resolveTopOfStack'
  | 'activateAbilitySmart'
  | 'createToken'
  | 'equipArtifact'
  | 'tapMana'
  | 'autoTapAll'
  | 'aiStep'
  | 'passTurn'
  | 'setLife'
  | 'checkWinner';

export interface FixtureCounters {
  plusOne?: number;
  minusOne?: number;
  shield?: number;
  loyalty?: number;
  charge?: number;
  stun?: number;
}

export interface FixturePermanent {
  instanceId: string;
  cardId: string;
  controller: SeatId;
  tapped?: boolean;
  summoningSickness?: boolean;
  isCommander?: boolean;
  isToken?: boolean;
  tokenName?: string;
  tokenPower?: number;
  tokenToughness?: number;
  counters?: FixtureCounters;
}

export interface FixtureSeatOverride {
  life?: number;
  eliminated?: boolean;
  hand?: string[];
  deck?: string[];
  graveyard?: string[];
  exile?: string[];
  commanderInZone?: boolean;
  commanderTax?: number;
  poisonCounters?: number;
  manaPool?: Record<ManaColor, number>;
  battlefield?: FixturePermanent[];
}

export interface FixtureAction {
  op: FixtureActionOp;
  seatId?: SeatId;
  cardInstanceId?: string;
  permanentId?: string;
  targetPermanentId?: string;
  abilityId?: string;
  target?: ArenaTarget;
  attackerIds?: string[];
  defenderSeatId?: SeatId;
  blockerPairs?: Array<{ attackerId: string; blockerId: string }>;
  stage?: AiTurnStage;
  castsDone?: number;
  tokenType?: string;
  amount?: number;
  color?: ManaColor;
}

export interface FixtureAssertion {
  path: string;
  op: AssertionOp;
  value?: unknown;
  message: string;
}

export interface ArenaFixture {
  id: string;
  description: string;
  /** Dynamic cards registered before creating the duel (isolated per fixture). */
  registerCards?: DynamicMtgCardRecord[];
  tags?: string[];
  duel: {
    format: '1V1' | '2V2' | 'FFA4';
    deckMode?: 'TEST_60_CARD' | 'SINGLETON_BRAWL';
    difficulty?: number;
    rulesMode?: 'SCANFORGE_HYBRID' | 'OFFICIAL_MTG';
    startingLifeMode?: 'STANDARD' | 'COMMANDER_40';
    playerDeckCardIds: string[];
    playerCommanderId?: string | null;
    primaryOpponentId?: string;
    twoHeadedGiant?: boolean;
    activeLocationId?: string | null;
    rngSeed?: number;
  };
  setup?: {
    activeSeatId?: SeatId;
    turn?: number;
    phase?: DuelPhase;
    seats?: Partial<Record<SeatId, FixtureSeatOverride>>;
  };
  actions: FixtureAction[];
  assertions: FixtureAssertion[];
  oracleNotes?: string[];
}

export interface FixtureAssertionResult {
  path: string;
  op: AssertionOp;
  message: string;
  expected: unknown;
  actual: unknown;
  passed: boolean;
}

export interface FixtureRunResult {
  id: string;
  passed: boolean;
  actionsExecuted: number;
  audit: AuditReport;
  assertions: FixtureAssertionResult[];
  /** Metadata only — never asserted. */
  oracleNotes: string[];
  finalState: ArenaDuelState;
}

export interface FixtureRunOptions {
  /** Run the Camada 0 auditor in strict mode (SUSPECT also fails). Default false. */
  strictAudit?: boolean;
}

function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toPermanent(p: FixturePermanent, fallbackController: SeatId): ArenaPermanent {
  return {
    instanceId: p.instanceId,
    cardId: p.cardId,
    controller: p.controller ?? fallbackController,
    tapped: p.tapped ?? false,
    summoningSickness: p.summoningSickness ?? false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: { ...emptyCounters(), ...(p.counters ?? {}) },
    ...(p.isCommander ? { isCommander: true } : {}),
    ...(p.isToken
      ? {
          isToken: true,
          tokenName: p.tokenName,
          tokenPower: p.tokenPower,
          tokenToughness: p.tokenToughness,
        }
      : {}),
  };
}

function buildInitialState(fixture: ArenaFixture): ArenaDuelState {
  const primaryOpponent =
    SEED_NPCS.find((n) => n.id === fixture.duel.primaryOpponentId) ?? SEED_NPCS[0];
  const activeLocation = fixture.duel.activeLocationId
    ? LOCATIONS_BY_ID.get(fixture.duel.activeLocationId) ?? null
    : null;

  let state = createArenaDuel({
    format: fixture.duel.format,
    difficulty: (fixture.duel.difficulty ?? 2) as 1 | 2 | 3 | 4 | 5 | 6,
    startingLifeMode: fixture.duel.startingLifeMode ?? 'STANDARD',
    rulesMode: fixture.duel.rulesMode,
    playerCommanderId: fixture.duel.playerCommanderId ?? undefined,
    playerDeckCardIds: fixture.duel.playerDeckCardIds,
    primaryOpponent,
    activeLocation,
    twoHeadedGiant: fixture.duel.twoHeadedGiant ?? false,
    rng: makeRng(fixture.duel.rngSeed ?? 12345),
  });

  state = {
    ...state,
    coinFlip: { ...state.coinFlip, status: 'DONE' },
    mulligan: { ...state.mulligan, status: 'DONE' },
  };

  const setup = fixture.setup;
  if (!setup) return state;

  if (setup.activeSeatId) state = { ...state, activeSeatId: setup.activeSeatId };
  if (setup.turn !== undefined) state = { ...state, turn: setup.turn };
  if (setup.phase) state = { ...state, phase: setup.phase };

  for (const [sid, ov] of Object.entries(setup.seats ?? {})) {
    const seatId = sid as SeatId;
    const seat = state.seats[seatId];
    if (!seat || !ov) continue;

    const nextSeat = { ...seat };
    if (ov.life !== undefined) {
      nextSeat.life = ov.life;
      // Treat an explicit life override as the audit baseline for that seat.
      state = {
        ...state,
        startingHpBySeat: { ...state.startingHpBySeat, [seatId]: ov.life },
      };
    }
    if (ov.eliminated !== undefined) nextSeat.eliminated = ov.eliminated;
    if (ov.hand) nextSeat.hand = ov.hand;
    if (ov.deck) nextSeat.deck = ov.deck;
    if (ov.graveyard) nextSeat.graveyard = ov.graveyard;
    if (ov.exile) nextSeat.exile = ov.exile;
    if (ov.commanderInZone !== undefined) nextSeat.commanderInZone = ov.commanderInZone;
    if (ov.commanderTax !== undefined) nextSeat.commanderTax = ov.commanderTax;
    if (ov.poisonCounters !== undefined) nextSeat.poisonCounters = ov.poisonCounters;
    if (ov.manaPool) nextSeat.manaPool = { ...ov.manaPool };
    if (ov.battlefield) {
      nextSeat.battlefield = ov.battlefield.map((p) => toPermanent(p, seatId));
    }

    state = { ...state, seats: { ...state.seats, [seatId]: nextSeat } };
  }

  return state;
}

function applyFixtureAction(
  state: ArenaDuelState,
  action: FixtureAction
): ArenaDuelState {
  const seatId = action.seatId ?? state.activeSeatId;
  switch (action.op) {
    case 'playLand':
      return arenaPlayLand(state, seatId, action.cardInstanceId ?? '');
    case 'castSpellSmart':
      return arenaCastSpellSmart(state, seatId, action.cardInstanceId ?? '', action.target);
    case 'pushSpellToStackSmart':
      return arenaPushSpellToStackSmart(
        state,
        seatId,
        action.cardInstanceId ?? '',
        action.target
      );
    case 'castCommanderSmart':
      return arenaCastCommanderSmart(state, seatId);
    case 'declareAttackers':
      return arenaDeclareAttackers(
        state,
        action.attackerIds ?? [],
        action.defenderSeatId ?? 'AI_1'
      );
    case 'assignBlockers':
      return arenaAssignBlockers(state, action.blockerPairs ?? []);
    case 'resolveCombat':
      return arenaResolveCombat(state);
    case 'resolveTopOfStack':
      return arenaResolveTopOfStack(state);
    case 'activateAbilitySmart': {
      const perm = state.seats[seatId]?.battlefield.find(
        (p) => p.instanceId === action.permanentId
      );
      const card = perm ? CARDS_BY_ID.get(extractCardId(perm.cardId)) : undefined;
      if (!perm || !card) return state;
      const abilities = parseCardActivatedAbilities(card);
      const ability = action.abilityId
        ? abilities.find((a) => a.id === action.abilityId)
        : abilities[0];
      if (!ability) return state;
      return arenaActivateCardAbilitySmart(state, seatId, perm.instanceId, ability, action.target);
    }
    case 'createToken':
      return arenaCreateToken(state, seatId, action.tokenType as ArenaTokenKind);
    case 'equipArtifact':
      return arenaEquipArtifact(
        state,
        seatId,
        action.permanentId ?? '',
        action.targetPermanentId ?? ''
      );
    case 'tapMana':
      return arenaTapMana(state, seatId, action.permanentId ?? '', action.color);
    case 'autoTapAll':
      return arenaAutoTapAll(state, seatId);
    case 'aiStep': {
      const res = arenaExecuteSingleAiStep(
        state,
        action.stage ?? 'LAND',
        action.castsDone ?? 0,
        'TURBO',
        false
      );
      return res.nextState;
    }
    case 'passTurn':
      return arenaPassTurn(state);
    case 'setLife': {
      const cur = state.seats[seatId]?.life;
      if (cur === undefined || action.amount === undefined) return state;
      return applyLifeDeltaFixture(state, seatId, action.amount - cur);
    }
    case 'checkWinner':
      return checkArenaWinner(state);
    default:
      throw new Error(`Fixture action not supported: ${(action as FixtureAction).op}`);
  }
}

// Local helper to keep hpHistory in sync for setLife (avoid importing a private fn).
function applyLifeDeltaFixture(
  state: ArenaDuelState,
  seatId: SeatId,
  delta: number
): ArenaDuelState {
  if (delta === 0) return state;
  const seat = state.seats[seatId];
  if (!seat) return state;
  const hpAfter = Math.max(0, seat.life + delta);
  return {
    ...state,
    seats: { ...state.seats, [seatId]: { ...seat, life: hpAfter } },
    hpHistory: [
      ...state.hpHistory,
      {
        turn: state.turn,
        source: 'fixture setLife',
        targetSeatId: seatId,
        targetName: seat.name,
        delta: hpAfter - seat.life,
        hpBefore: seat.life,
        hpAfter,
      },
    ],
  };
}

function resolvePath(root: unknown, path: string): unknown {
  const tokens = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let cur: unknown = root;
  for (const t of tokens) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string, unknown>)[t];
  }
  return cur;
}

function resolveFixturePath(state: ArenaDuelState, path: string): unknown {
  // 2HG helper: shared team life total.
  if (path === 'teamLife') {
    const out: Record<string, number> = {};
    for (const sid of state.seatOrder) {
      out[state.seats[sid].teamId] = state.seats[sid].life;
    }
    return out;
  }
  if (path.startsWith('teamLife.')) {
    const team = path.slice('teamLife.'.length);
    const seat = state.seatOrder
      .map((sid) => state.seats[sid])
      .find((s) => s.teamId === team);
    return seat ? seat.life : undefined;
  }
  return resolvePath(state, path);
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function evalAssertion(
  state: ArenaDuelState,
  assertion: FixtureAssertion
): FixtureAssertionResult {
  const actual = resolveFixturePath(state, assertion.path);
  const expected = assertion.value;
  let passed = false;

  switch (assertion.op) {
    case 'eq':
      passed = actual === expected;
      break;
    case 'neq':
      passed = actual !== expected;
      break;
    case 'gt':
      passed = Number(actual) > Number(expected);
      break;
    case 'gte':
      passed = Number(actual) >= Number(expected);
      break;
    case 'lt':
      passed = Number(actual) < Number(expected);
      break;
    case 'lte':
      passed = Number(actual) <= Number(expected);
      break;
    case 'deepEq':
      passed = deepEqual(actual, expected);
      break;
    case 'contains':
      passed = Array.isArray(actual)
        ? actual.some((x) => deepEqual(x, expected))
        : typeof actual === 'string'
          ? actual.includes(String(expected))
          : false;
      break;
    case 'notContains':
      passed = Array.isArray(actual)
        ? !actual.some((x) => deepEqual(x, expected))
        : typeof actual === 'string'
          ? !actual.includes(String(expected))
          : true;
      break;
    case 'truthy':
      passed = Boolean(actual);
      break;
    case 'falsy':
      passed = !actual;
      break;
    case 'length':
      passed =
        (Array.isArray(actual) || typeof actual === 'string') &&
        (assertion.value === undefined
          ? (actual as { length: number }).length > 0
          : (actual as { length: number }).length === Number(assertion.value));
      break;
    default:
      passed = false;
  }

  return {
    path: assertion.path,
    op: assertion.op,
    message: assertion.message,
    expected,
    actual,
    passed,
  };
}

/**
 * Executes one Camada 1 fixture against the real engine:
 *  1. builds the deterministic initial state,
 *  2. replays actions,
 *  3. runs the Camada 0 auditor first (engine invariants),
 *  4. evaluates fixture-specific assertions (state, stack, triggers, teamLife...).
 *
 * `oracleNotes` is metadata only (reported, never asserted).
 */
export function runArenaFixture(
  fixture: ArenaFixture,
  options: FixtureRunOptions = {}
): FixtureRunResult {
  const registeredIds = (fixture.registerCards ?? []).map((r) => r.card.id);
  const preExisting = new Set(registeredIds.filter((id) => CARDS_BY_ID.has(id)));

  if (fixture.registerCards && fixture.registerCards.length > 0) {
    registerDynamicCards(fixture.registerCards, false);
  }

  try {
    let state = buildInitialState(fixture);

    let actionsExecuted = 0;
    for (const action of fixture.actions) {
      state = arenaSettleNewTriggers(state, applyFixtureAction(state, action));
      actionsExecuted += 1;
    }

    // Camada 0 invariants first, then fixture-specific assertions (root-cause ordering).
    const audit = auditDuelState(state, { strict: options.strictAudit ?? false });
    const assertions = fixture.assertions.map((a) => evalAssertion(state, a));
    const passed = audit.passed && assertions.every((a) => a.passed);

    return {
      id: fixture.id,
      passed,
      actionsExecuted,
      audit,
      assertions,
      oracleNotes: fixture.oracleNotes ?? [],
      finalState: state,
    };
  } finally {
    // Isolation: never leak fixture-only dynamic cards into other tests/fixtures.
    const toRemove = registeredIds.filter((id) => !preExisting.has(id));
    if (toRemove.length > 0) unregisterDynamicCards(toRemove);
  }
}
