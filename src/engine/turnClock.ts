import {
  abilityTurnKey,
  arenaAnswerForAbsent,
  arenaBeginCombat,
  arenaCanAttack,
  arenaChooseTriggerTarget,
  arenaDeclareAttackers,
  arenaEndTurn,
  arenaForcedAttackers,
  getEnemySeatIds,
  getTriggerTargetChoice,
  type ArenaDuelState,
} from './arenaDuel';
import { arenaStepStack } from './arenaAutomation';

/** Seconds a player may choose for each turn; 0 plays without a clock. */
export const TURN_LIMITS = [0, 60, 120, 180] as const;
export const DEFAULT_TURN_LIMIT = 120;
/** Longest wait for one decision (a block, an answer) during somebody else's turn. */
const RIVAL_TURN_SECONDS = 45;

export interface ClockWait {
  /** The time starts over when this changes. */
  key: string;
  seconds: number;
  /** The table is waiting for the player right now, not playing something out. */
  running: boolean;
}

/** What the player still has to decide before anything else can happen. */
function openQuestion(state: ArenaDuelState): string | null {
  if (state.pendingHandReveal) return state.pendingHandReveal.viewerSeatId === 'PLAYER' ? state.pendingHandReveal.id : null;
  if (state.pendingScry) return state.pendingScry.seatId === 'PLAYER' ? `scry:${state.pendingScry.cardIds.join()}` : null;
  return getTriggerTargetChoice(state, 'PLAYER')?.itemId ?? null;
}

/** `waiting`: the table stopped for the player to block or to answer the stack. */
export function playerClock(state: ArenaDuelState, limit: number, waiting: boolean): ClockWait | null {
  if (limit <= 0 || state.winnerTeam || state.coinFlip.status !== 'DONE' || state.mulligan.status !== 'DONE') return null;
  const question = openQuestion(state);
  const turn = abilityTurnKey(state);
  if (state.activeSeatId === 'PLAYER') return { key: turn, seconds: limit, running: Boolean(question) || waiting || state.stack.length === 0 };
  if (!question && !waiting) return null;
  return { key: `${turn}:${question ?? `${state.phase}:${state.stack.at(-1)?.id ?? ''}`}`, seconds: Math.min(limit, RIVAL_TURN_SECONDS), running: true };
}

/** One step for a player whose time is over: the open question first, then the stack, then the turn itself. */
export function arenaActForSlowPlayer(state: ArenaDuelState): ArenaDuelState {
  if (state.winnerTeam) return state;
  if (state.pendingHandReveal || state.pendingScry) return openQuestion(state) ? arenaAnswerForAbsent(state) : state;
  const ask = getTriggerTargetChoice(state, 'PLAYER');
  if (ask) return arenaChooseTriggerTarget(state, ask.itemId, ask.optional ? undefined : ask.targets[0]);
  if (state.stack.length > 0) return arenaStepStack(state);
  if (state.activeSeatId !== 'PLAYER') return state;
  const forced = arenaForcedAttackers(state, 'PLAYER');
  if (forced > 0) {
    if (state.phase === 'MAIN_1') return arenaBeginCombat(state);
    const able = state.seats.PLAYER.battlefield.filter((p) => arenaCanAttack(p, state)).slice(0, forced);
    const declared = arenaDeclareAttackers(state, able.map((p) => p.instanceId), getEnemySeatIds(state, 'PLAYER')[0]);
    if (declared !== state && declared.phase !== state.phase) return declared;
  }
  const ended = arenaEndTurn(state);
  return ended === state ? state : { ...ended, log: [...ended.log, '⏳ O tempo do seu turno acabou.'] };
}
