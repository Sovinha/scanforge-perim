import {
  arenaResolveTopOfStack,
  createArenaDuel,
  emptyCounters,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaSeatState,
  type ArenaTarget,
  type SeatId,
} from '../../arenaDuel';
import { CARDS_BY_ID, LOCATIONS_BY_ID, SEED_NPCS } from '../../catalog';
import type { ManaColor } from '../../types';

/** Board builder and turn-by-turn recorder for scenarios that run without the UI. */

const COLORS: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];
export const NO_MANA: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
export const LOTS: Record<ManaColor, number> = { W: 20, U: 20, B: 20, R: 20, G: 20, C: 20 };

/**
 * The engine shuffles with crypto and names some tokens with Math.random. Both read from one seeded
 * sequence while `run` lasts, so the same scenario always gives the same game.
 */
export function withSeed<T>(seed: number, run: () => T): T {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const realRandom = Math.random;
  Math.random = next;
  Object.defineProperty(globalThis.crypto, 'getRandomValues', {
    configurable: true,
    value: (buf: Uint32Array) => {
      for (let i = 0; i < buf.length; i += 1) buf[i] = Math.floor(next() * 4294967296);
      return buf;
    },
  });
  try {
    return run();
  } finally {
    Math.random = realRandom;
    // Removes the override; the native method lives on the prototype.
    delete (globalThis.crypto as { getRandomValues?: unknown }).getRandomValues;
  }
}

export function perm(
  instanceId: string,
  cardId: string,
  controller: SeatId,
  extra: Partial<ArenaPermanent> = {}
): ArenaPermanent {
  return {
    instanceId,
    cardId,
    controller,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
    ...extra,
  };
}

export function scene(
  player: Partial<ArenaSeatState> = {},
  rival: Partial<ArenaSeatState> = {},
  extra: Partial<ArenaDuelState> = {}
): ArenaDuelState {
  const s = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    rulesMode: 'OFFICIAL_MTG',
    startingLifeMode: 'STANDARD',
    playerDeckCardIds: ['mountain', 'forest', 'shock'],
    primaryOpponent: SEED_NPCS[0],
    activeLocation: Array.from(LOCATIONS_BY_ID.values())[0],
    rng: () => 0.42,
  });
  const clean = { life: 20, creatureAuraBonus: 0, creatureGearId: undefined, hand: [], battlefield: [], graveyard: [], exile: [] };
  const deck = Array.from({ length: 30 }, () => 'mountain');
  return {
    ...s,
    turn: 1,
    log: [],
    hpHistory: [],
    triggerHistory: [],
    activeLocation: null,
    coinFlip: { ...s.coinFlip, status: 'DONE' },
    mulligan: { ...s.mulligan, status: 'DONE' },
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...s.seats,
      PLAYER: { ...s.seats.PLAYER, ...clean, name: 'Jogador', deck, manaPool: LOTS, ...player },
      AI_1: { ...s.seats.AI_1, ...clean, name: 'Rival', deck, manaPool: LOTS, ...rival },
    },
    ...extra,
  };
}

const cardName = (id: string) => CARDS_BY_ID.get(id.split('#')[0])?.name ?? id.split('#')[0];
const permName = (p: ArenaPermanent) => p.tokenName ?? cardName(p.cardId);

function targetName(s: ArenaDuelState, t?: ArenaTarget): string {
  if (!t) return '';
  const seat = s.seats[t.seatId];
  const hit = seat.battlefield.find((p) => p.instanceId === t.permanentId);
  if (t.permanentId) return hit ? `${permName(hit)} [${hit.instanceId}] de ${seat.name}` : `${t.permanentId} (já saiu)`;
  return seat.name;
}

/** Entries of `now` that `was` does not have, counting repeats. */
function added(was: string[], now: string[]): string[] {
  const left = [...was];
  return now.filter((x) => {
    const i = left.indexOf(x);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
}

export interface TraceEntry {
  turn: number;
  active: string;
  phase: string;
  action: string;
  details: string[];
}

/** Keeps the current state and writes down, for each action, only what it changed. */
export class DuelTrace {
  readonly entries: TraceEntry[] = [];

  constructor(public state: ArenaDuelState) {}

  do(action: string, act: (s: ArenaDuelState) => ArenaDuelState): this {
    const was = this.state;
    const now = act(was);
    this.entries.push({
      turn: was.turn,
      active: was.seats[was.activeSeatId].name,
      phase: was.phase,
      action,
      details: now === was ? ['(o motor recusou: nada mudou)'] : describeChange(was, now),
    });
    this.state = now;
    return this;
  }

  /** Resolves the top item, or everything while `all`. */
  resolve(all = false): this {
    for (let i = 0; i < 50 && this.state.stack.length > 0 && !this.state.winnerTeam; i += 1) {
      const top = this.state.stack[this.state.stack.length - 1];
      this.do(`resolve: ${top.cardName}${top.ability ? ' (habilidade)' : ''}`, arenaResolveTopOfStack);
      if (!all) break;
    }
    return this;
  }

  zone(seat: SeatId, zone: 'hand' | 'graveyard' | 'exile' | 'deck'): string[] {
    return this.state.seats[seat][zone].map((id) => id.split('#')[0]);
  }

  field(seat: SeatId): string[] {
    return this.state.seats[seat].battlefield.map((p) => p.tokenName ?? p.cardId);
  }

  text(): string {
    const out: string[] = [];
    let head = '';
    for (const e of this.entries) {
      const title = `Turno ${e.turn} (${e.active})`;
      if (title !== head) out.push(`  ${title}`);
      head = title;
      out.push(`    [${e.phase}] ${e.action}`, ...e.details.map((d) => `        ${d}`));
    }
    const { highlights: h, seats, winnerTeam } = this.state;
    out.push(
      `  Fim: ${this.state.seatOrder.map((id) => `${seats[id].name} ${seats[id].life}`).join(' | ')}` +
        ` | vida tirada ${h.damageDealtByPlayer}, sofrida ${h.damageTakenByPlayer}, gatilhos ${h.triggersFired}, eliminações ${h.eliminations}` +
        (winnerTeam ? ` | venceu o time ${winnerTeam}` : '')
    );
    return out.join('\n');
  }
}

function describeChange(was: ArenaDuelState, now: ArenaDuelState): string[] {
  const out: string[] = [];
  const known = new Map(was.stack.map((i) => [i.id, i]));
  for (const item of now.stack) {
    const old = known.get(item.id);
    const target = item.target ? ` -> ${targetName(now, item.target)}` : '';
    const kind = item.ability?.type === 'TRIGGER' ? 'gatilho' : item.ability ? 'habilidade' : 'mágica';
    if (!old) out.push(`pilha + ${kind} ${item.cardName} (${now.seats[item.controller].name})${target}`);
    else if (item.target !== old.target) out.push(`alvo escolhido: ${item.cardName}${target}`);
  }
  for (const item of was.stack) {
    if (!now.stack.some((i) => i.id === item.id)) out.push(`pilha - ${item.cardName}`);
  }
  for (const ev of (now.triggerHistory ?? []).slice(was.triggerHistory?.length ?? 0)) {
    out.push(`registro ${ev.kind}: ${ev.sourceName}: ${ev.description}`);
  }
  for (const ev of now.hpHistory.slice(was.hpHistory.length)) {
    out.push(`vida ${ev.targetName}: ${ev.hpBefore} -> ${ev.hpAfter} (${ev.source})`);
  }
  for (const sid of now.seatOrder) {
    const a = was.seats[sid];
    const b = now.seats[sid];
    const list = (perms: ArenaPermanent[], others: ArenaPermanent[]) =>
      perms.filter((p) => !others.some((o) => o.instanceId === p.instanceId)).map(permName);
    const came = list(b.battlefield, a.battlefield);
    const left = list(a.battlefield, b.battlefield);
    if (came.length) out.push(`${b.name}: entrou em campo ${came.join(', ')}`);
    if (left.length) out.push(`${b.name}: saiu de campo ${left.join(', ')}`);
    for (const [zone, label] of [['graveyard', 'cemitério'], ['exile', 'exílio'], ['hand', 'mão']] as const) {
      const plus = added(a[zone], b[zone]).map(cardName);
      const minus = added(b[zone], a[zone]).map(cardName);
      if (plus.length) out.push(`${b.name}: ${label} + ${summarize(plus)}`);
      if (minus.length) out.push(`${b.name}: ${label} - ${summarize(minus)}`);
    }
    if (a.deck.length !== b.deck.length) out.push(`${b.name}: grimório ${a.deck.length} -> ${b.deck.length}`);
    const pool = (seat: ArenaSeatState) => COLORS.map((c) => `{${c}}`.repeat(seat.manaPool[c])).join('') || 'vazia';
    // Scenarios that are not about mana start with a full pool, which would only be noise.
    if (pool(a) !== pool(b) && COLORS.every((c) => a.manaPool[c] < 9 && b.manaPool[c] < 9)) out.push(`${b.name}: mana ${pool(a)} -> ${pool(b)}`);
    if (!a.eliminated && b.eliminated) out.push(`${b.name}: eliminado`);
  }
  if (now.pendingHandReveal && now.pendingHandReveal !== was.pendingHandReveal) {
    const p = now.pendingHandReveal;
    out.push(`espera ${now.seats[p.viewerSeatId].name} escolher (${p.action}, faltam ${p.remaining ?? 1})`);
  }
  // Nothing moved: the engine's own message says why (an illegal target, for instance).
  return out.length > 0 ? out : now.log.slice(was.log.length);
}

function summarize(names: string[]): string {
  const count = new Map<string, number>();
  for (const n of names) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count].map(([n, q]) => (q > 1 ? `${q}x ${n}` : n)).join(', ');
}
