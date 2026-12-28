'use client';

import {
  arenaGetEffectiveStats,
  type ArenaDuelState,
  type SeatId,
} from './arenaDuel';
import { buildAiMemorySummary } from './aiMemory';
import { CARDS_BY_ID } from './catalog';
import { extractCardId } from './duelTypes';

export type AiProviderName =
  | 'deepseek'
  | 'gemini'
  | 'openai'
  | 'openrouter'
  | 'local';
export type AiActionHint =
  | 'AGGRESSIVE'
  | 'DEFENSIVE'
  | 'TEMPO'
  | 'HOLD_INTERACTION'
  | 'PASS';
export type AiAttackPlan = 'ALL_IN' | 'SAFE_ONLY' | 'HOLD_BLOCKERS';

export interface LlmBossDecision {
  source: 'LLM' | 'LOCAL_FALLBACK';
  provider?: AiProviderName;
  commentary: string;
  actionHint: AiActionHint;
  preferredCardName?: string;
  attackPlan: AiAttackPlan;
}

export interface AiEngineStatus {
  configured: boolean;
  provider: AiProviderName;
  model: string;
}

export async function fetchAiEngineStatus(): Promise<AiEngineStatus | null> {
  try {
    const res = await fetch('/api/ai-move', { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as AiEngineStatus;
  } catch {
    return null;
  }
}

export interface LlmDecisionOptions {
  mode?: 'DUEL' | 'RANKED' | 'STORY';
  storyTitle?: string;
  storyLore?: string;
}

export async function requestLlmBossDecision(
  state: ArenaDuelState,
  bossSeatId: SeatId,
  options: LlmDecisionOptions = {}
): Promise<LlmBossDecision | null> {
  const boss = state.seats[bossSeatId];
  const player = state.seats.PLAYER;
  if (!boss || !player) return null;

  const formatBoard = (seat: typeof boss) =>
    seat.battlefield.slice(0, 10).map((p) => {
      const def = CARDS_BY_ID.get(extractCardId(p.cardId));
      const name = def?.name ?? p.cardId;
      if (def?.type === 'CREATURE') {
        const stats = arenaGetEffectiveStats(state, p);
        const kws = def.keywords.slice(0, 2).join('/');
        const tapFlag = p.tapped ? ' [virada]' : '';
        return `${name} (${stats.power}/${stats.toughness}${kws ? ` ${kws}` : ''})${tapFlag}`;
      }
      return p.tapped ? `${name} [virada]` : name;
    });

  const bossHandNames = boss.hand
    .map((hid) => CARDS_BY_ID.get(extractCardId(hid)))
    .filter((c): c is NonNullable<typeof c> => Boolean(c && c.type !== 'LAND'))
    .slice(0, 8)
    .map((c) => c.name);

  const untappedLands = boss.battlefield.filter((p) => {
    const def = CARDS_BY_ID.get(extractCardId(p.cardId));
    return def?.type === 'LAND' && !p.tapped;
  }).length;
  const hasLandInHand = boss.hand.some(
    (hid) => CARDS_BY_ID.get(extractCardId(hid))?.type === 'LAND'
  );
  const availableMana = untappedLands + (hasLandInHand ? 1 : 0);

  try {
    const res = await fetch('/api/ai-move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        turn: state.turn,
        phase: state.phase,
        difficulty: state.difficulty,
        mode: options.mode ?? 'DUEL',
        storyTitle: options.storyTitle,
        storyLore: options.storyLore,
        bossName: boss.name,
        bossLife: boss.life,
        playerLife: player.life,
        availableMana,
        bossHand: bossHandNames,
        bossBoard: formatBoard(boss),
        playerBoard: formatBoard(player),
        stackTop:
          state.stack.length > 0
            ? state.stack[state.stack.length - 1].cardName
            : undefined,
        learnedMemory:
          state.difficulty >= 3 ? buildAiMemorySummary() : undefined,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as LlmBossDecision;
  } catch {
    return null;
  }
}
