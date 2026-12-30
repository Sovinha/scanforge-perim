/**
 * Finds endless combos and ends the duel for whoever built them.
 *
 * It never counts "too many" of something: a long turn is not a combo. It keeps small pictures of the
 * table each time an ability or spell comes to the top of the stack, and compares them. When the same
 * thing comes back and its controller has spent nothing since (no life, card, mana, counter, untapped
 * permanent...), the sequence can be repeated forever. A few repetitions in a row confirm it.
 */
import { CARDS_BY_ID } from './catalog';
import { extractCardId } from './duelTypes';
import { arenaGetEffectiveStats, getArenaPermanentCardDef, type ArenaDuelState, type ArenaPermanent, type ArenaSeatState, type SeatId, type StackItem } from './arenaDuel';

export interface InfiniteCombo {
  seatId: SeatId;
  /** What the loop is made of, by name. */
  cards: string[];
  /** The stack fed itself; otherwise the player was repeating abilities or spells. */
  automatic: boolean;
}

/** One permanent, as far as a loop could spend it. */
interface PermShot {
  id: string;
  name: string;
  tapped: boolean;
  sick: boolean;
  power: number;
  toughness: number;
  used: string;
  counters: Record<string, number>;
}
interface SeatShot {
  life: number;
  library: number;
  mana: Record<string, number>;
  hand: string[];
  graveyard: string[];
  exile: string[];
  energy: number;
  poison: number;
  lands: number;
  perms: PermShot[];
}
interface Shot {
  key: string;
  itemId: string;
  /** Items under the one on top. */
  under: string[];
  name: string;
  step: number;
  /** Repetitions in a row that ended here, and how many of them gained something. */
  depth: number;
  gains: number;
  once: string;
  seats: Partial<Record<SeatId, SeatShot>>;
}
export interface ComboWatch {
  turn: string;
  steps: number;
  /** Last step in which somebody chose to act, instead of an ability triggering by itself. */
  chosenAt: number;
  shots: Shot[];
}

/** Ordinary turns never get here, so they cost nothing. */
const QUIET_STEPS = 6;
const MEMORY = 60;
/** Repetitions that gain something, before calling it endless. */
const REPEATS = 4;
/** The stack going round without gaining anything (three Oblivion Rings) is given more time. */
const IDLE_REPEATS = 12;

const nameOf = (perm: ArenaPermanent) => perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? perm.cardId;

function shootSeat(state: ArenaDuelState, seat: ArenaSeatState): SeatShot {
  return {
    life: seat.life,
    library: seat.deck.length,
    mana: { ...seat.manaPool },
    hand: seat.hand.map(extractCardId),
    graveyard: seat.graveyard.map(extractCardId),
    exile: seat.exile.map(extractCardId),
    energy: seat.energy ?? 0,
    poison: seat.poisonCounters,
    lands: seat.landsPlayedThisTurn,
    perms: seat.battlefield.map((perm) => ({
      id: perm.instanceId,
      name: nameOf(perm),
      tapped: perm.tapped,
      sick: perm.summoningSickness,
      ...arenaGetEffectiveStats(state, perm),
      used: `${JSON.stringify(perm.usedAbilities ?? {})}${perm.loyaltyActivatedTurn ?? ''}`,
      counters: { ...(perm.counters as unknown as Record<string, number>) },
    })),
  };
}

/** Every card of `less` is also in `more`, as many times. */
function holdsAll(more: string[], less: string[]): boolean {
  if (more.length < less.length) return false;
  const left = new Map<string, number>();
  for (const id of more) left.set(id, (left.get(id) ?? 0) + 1);
  return less.every((id) => {
    const n = left.get(id) ?? 0;
    left.set(id, n - 1);
    return n > 0;
  });
}

const BAD_COUNTERS = new Set(['minusOne', 'stun']);

/** `now` can do everything `then` could. */
function asGood(then: PermShot, now: PermShot): boolean {
  return (
    now.name === then.name &&
    (then.tapped || !now.tapped) &&
    (then.sick || !now.sick) &&
    now.power >= then.power &&
    now.toughness >= then.toughness &&
    now.used === then.used &&
    Object.keys({ ...then.counters, ...now.counters }).every((k) => {
      const more = (now.counters[k] ?? 0) - (then.counters[k] ?? 0);
      return BAD_COUNTERS.has(k) ? more <= 0 : more >= 0;
    })
  );
}

function spentNothing(then: SeatShot, now: SeatShot): boolean {
  if (now.life < then.life || now.library < then.library || now.energy < then.energy || now.poison > then.poison || now.lands !== then.lands) return false;
  if (Object.keys(then.mana).some((c) => (now.mana[c] ?? 0) < then.mana[c])) return false;
  if (!holdsAll(now.hand, then.hand) || !holdsAll(now.graveyard, then.graveyard) || !holdsAll(now.exile, then.exile)) return false;
  const free = new Map(now.perms.map((p) => [p.id, p]));
  const gone: PermShot[] = [];
  for (const perm of then.perms) {
    const same = free.get(perm.id);
    if (!same) gone.push(perm);
    else if (!asGood(perm, same)) return false;
    else free.delete(perm.id);
  }
  // What left and came back, or was made again, is another object that does the same.
  return gone.every((perm) => {
    const again = [...free.values()].find((p) => asGood(perm, p));
    return again !== undefined && free.delete(again.id);
  });
}

/** The loop doesn't live on something the others are running out of. Life and library may go: that is the win. */
function leavesRivalAlone(then: SeatShot, now: SeatShot): boolean {
  return (
    now.hand.length >= then.hand.length &&
    now.graveyard.length >= then.graveyard.length &&
    now.perms.length >= then.perms.length &&
    then.perms.every((perm) => {
      const same = now.perms.find((p) => p.id === perm.id);
      return same !== undefined && same.tapped === perm.tapped && same.toughness === perm.toughness && JSON.stringify(same.counters) === JSON.stringify(perm.counters);
    })
  );
}

const total = (list: number[]) => list.reduce((sum, n) => sum + n, 0);
const worth = (s: SeatShot) => [
  s.life,
  total(Object.values(s.mana)),
  s.hand.length,
  s.energy,
  s.perms.length,
  total(s.perms.map((p) => p.power + p.toughness)),
  total(s.perms.flatMap((p) => Object.entries(p.counters).map(([k, n]) => (BAD_COUNTERS.has(k) ? 0 : n)))),
];

function gained(me: SeatId, then: Shot, now: Shot): boolean {
  return (Object.keys(now.seats) as SeatId[]).some((sid) => {
    const [a, b] = [then.seats[sid], now.seats[sid]];
    if (!a || !b) return false;
    if (sid !== me) return b.life < a.life || b.library < a.library || b.poison > a.poison;
    const before = worth(a);
    return worth(b).some((n, i) => n > before[i]);
  });
}

function repeats(state: ArenaDuelState, me: SeatId, then: Shot, now: Shot): boolean {
  if (then.key !== now.key || then.itemId === now.itemId || then.once !== now.once) return false;
  // Nothing below was touched: these are not the same triggers of one event, resolving one by one.
  if (now.under.length < then.under.length || then.under.some((id, i) => now.under[i] !== id)) return false;
  return (Object.keys(now.seats) as SeatId[]).every((sid) => {
    const [a, b] = [then.seats[sid], now.seats[sid]];
    if (!a || !b) return false;
    return state.seats[sid].teamId === state.seats[me].teamId ? spentNothing(a, b) : leavesRivalAlone(a, b);
  });
}

const actsByItself = (item: StackItem) => item.kind === 'ABILITY' && (item.ability?.type === 'TRIGGER' || item.ability?.type === 'CHAPTER');

const keyOf = (state: ArenaDuelState, item: StackItem) =>
  [
    state.phase,
    item.controller,
    item.kind,
    extractCardId(item.cardId),
    item.ability?.type ?? '',
    item.ability?.abilityId ?? '',
    item.ability?.trigger?.effect ?? '',
    item.ability?.trigger?.scriptId ?? item.ability?.trigger?.line ?? '',
    item.ability?.loyalty?.mode ?? '',
  ].join('|');

/** Looks at the table after something happened. Ends the duel when a loop is proven. */
export function watchForCombo(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  const top = after.stack[after.stack.length - 1];
  if (!top || after.winnerTeam || after.probingTrigger || top.id === before.stack[before.stack.length - 1]?.id) return after;
  const turn = `${after.turn}:${after.activeSeatId}`;
  const old = after.comboWatch?.turn === turn ? after.comboWatch : undefined;
  const steps = (old?.steps ?? 0) + 1;
  const isNew = !before.stack.some((s) => s.id === top.id);
  const chosenAt = isNew && !actsByItself(top) ? steps : (old?.chosenAt ?? 0);
  const watch: ComboWatch = { turn, steps, chosenAt, shots: old?.shots ?? [] };
  if (steps <= QUIET_STEPS) return { ...after, comboWatch: watch };

  const me = top.controller;
  const now: Shot = {
    key: keyOf(after, top),
    itemId: top.id,
    under: after.stack.slice(0, -1).map((s) => s.id),
    name: CARDS_BY_ID.get(extractCardId(top.cardId))?.name ?? top.cardName,
    step: steps,
    depth: 0,
    gains: 0,
    once: JSON.stringify(after.turnFlags.resolvedOnce ?? []),
    seats: Object.fromEntries(after.seatOrder.filter((sid) => !after.seats[sid].eliminated).map((sid) => [sid, shootSeat(after, after.seats[sid])])),
  };
  let since: Shot | undefined;
  for (const then of watch.shots) {
    if (!repeats(after, me, then, now)) continue;
    const gains = then.gains + (gained(me, then, now) ? 1 : 0);
    if (then.depth + 1 < now.depth || (then.depth + 1 === now.depth && gains < now.gains)) continue;
    [now.depth, now.gains, since] = [then.depth + 1, gains, then];
  }
  watch.shots = [...watch.shots, now].slice(-MEMORY);
  const automatic = Boolean(since) && since!.step > chosenAt;
  if (!since || !(now.gains >= REPEATS || (automatic && now.depth >= IDLE_REPEATS))) return { ...after, comboWatch: watch };

  const cards = [...new Set(watch.shots.filter((s) => s.step > since!.step).map((s) => s.name))];
  const seat = after.seats[me];
  return {
    ...after,
    comboWatch: undefined,
    infiniteCombo: { seatId: me, cards, automatic },
    winnerTeam: seat.teamId,
    log: [
      ...after.log,
      `♾️ COMBO INFINITO: ${cards.join(' + ')}. A sequência se repete sem gastar nada.`,
      `🏆 A partida termina: vitória de ${seat.name}, que montou o combo.`,
    ],
  };
}
