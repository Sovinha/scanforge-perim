/**
 * Damage prevention on the table: one question for every place that deals damage. The sentences are
 * read in preventionText.ts.
 */
import { readPrintedShields, type ScriptRef } from './abilityScript';
import { extractCardId } from './duelTypes';
import { getArenaPermanentCardDef, matchesCardFilter, matchesPermFilter, type ArenaDuelState, type ArenaPermanent, type SeatId } from './arenaDuel';
import type { Shield, ShieldBy } from './preventionText';
import { amountOf, holds, lastKnown, looseRun, noteEvent, ofChosenType, runOps, type LastKnown, type RunOp } from './scriptRunner';
import { shieldRules, tableDamage } from './tableRules';

/** A shield that lasts a while, with what it is about already chosen. */
export interface LiveShield extends Shield {
  id: string;
  seatId: SeatId;
  cardId: string;
  permId: string;
  until: 'TURN' | 'NEXT_TURN';
  toIds?: string[];
  toSeats?: SeatId[];
  /** Permanents, or `cardKey` of a spell. */
  byIds?: string[];
  notId?: string;
  left?: number;
}

export const cardKey = (seatId: SeatId, cardId: string) => `${seatId}:${extractCardId(cardId)}`;

// ── Asking ──────────────────────────────────────────────────────────────────────────────────

export interface DamageSource {
  seatId: SeatId;
  cardId?: string;
  /** Absent for a spell. */
  perm?: ArenaPermanent;
}

const EMBLEMS = new Map<string, Shield[]>();
/** The prevention an emblem gives, read once. */
const emblemShields = (text: string): Shield[] => {
  const known = EMBLEMS.get(text);
  if (known) return known;
  const read = readPrintedShields(text) ?? [];
  EMBLEMS.set(text, read);
  return read;
};

interface Held {
  shield: Shield;
  seatId: SeatId;
  cardId: string;
  permId: string;
  /** The permanent it is printed on. */
  holder?: ArenaPermanent;
  live?: LiveShield;
}

function everyShield(state: ArenaDuelState): Held[] {
  const out: Held[] = shieldRules(state).map(({ seatId, perm, shield }) => ({ shield, seatId, cardId: extractCardId(perm.cardId), permId: perm.instanceId, holder: perm }));
  for (const sid of state.seatOrder) for (const e of state.seats[sid].emblems ?? []) if (!e.until) for (const shield of emblemShields(e.text)) out.push({ shield, seatId: sid, cardId: e.cardId, permId: '' });
  for (const sid of state.seatOrder) for (const live of state.seats[sid].shields ?? []) out.push({ shield: live, seatId: live.seatId, cardId: live.cardId, permId: live.permId, live });
  return out;
}

const isOf = (refs: ScriptRef[] | undefined, held: Held, perm: ArenaPermanent): boolean =>
  Boolean(
    refs?.some((r) =>
      r.ref === 'SELF'
        ? perm.instanceId === held.permId
        : r.ref === 'ATTACHED' && perm.instanceId === (held.holder?.attachedToPermId ?? held.holder?.equippedToPermId)
    )
  );

const inBlock = (state: ArenaDuelState, a: string, b: string) =>
  state.combat.blockers.some((x) => (x.attackerId === a && x.blockerId === b) || (x.attackerId === b && x.blockerId === a));

function comesFrom(state: ArenaDuelState, held: Held, source: DamageSource, target?: ArenaPermanent): boolean {
  const { by } = held.shield;
  if (!by) return true;
  const { perm } = source;
  const same = state.seats[held.seatId].teamId === state.seats[source.seatId].teamId;
  if (by.controller && (by.controller === 'YOU' ? source.seatId !== held.seatId : same)) return false;
  if (held.live?.byIds) return held.live.byIds.includes(perm ? perm.instanceId : cardKey(source.seatId, source.cardId ?? ''));
  if (perm && held.live?.notId === perm.instanceId) return false;
  if (by.refs) return Boolean(perm && isOf(by.refs, held, perm));
  if (by.facing && !(perm && target && inBlock(state, perm.instanceId, target.instanceId))) return false;
  if (perm) return Boolean(by.perms && matchesPermFilter(state, held.seatId, perm, by.perms, held.permId));
  return Boolean(by.cards && source.cardId && matchesCardFilter(source.cardId, ofChosenType(by.cards, held.holder)));
}

function goesTo(state: ArenaDuelState, held: Held, seatId: SeatId, perm?: ArenaPermanent): boolean {
  const { to } = held.shield;
  if (perm && held.shield.while && !matchesPermFilter(state, held.seatId, perm, held.shield.while, held.permId)) return false;
  if (!to) return true;
  if (perm) {
    if (held.live?.toIds?.includes(perm.instanceId)) return true;
    return isOf(held.live ? undefined : to.refs, held, perm) || Boolean(to.perms?.some((f) => matchesPermFilter(state, held.seatId, perm, f, held.permId)));
  }
  if (held.live?.toSeats?.includes(seatId)) return true;
  if (!to.player) return false;
  return to.player === 'ANY' || (to.player === 'YOU' ? seatId === held.seatId : state.seats[seatId].teamId !== state.seats[held.seatId].teamId);
}

const nameOf = (perm: ArenaPermanent) => perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'permanente';

/**
 * Damage about to be dealt, after what the table adds to it and what it prevents. `sure`: nothing
 * else may prevent it either.
 */
export function incoming(
  state: ArenaDuelState,
  source: DamageSource,
  target: { seatId: SeatId; perm?: ArenaPermanent },
  printed: number,
  combat = false,
  certain = false
): { state: ArenaDuelState; amount: number; sure: boolean } {
  let left = tableDamage(state, source.seatId, target.seatId, printed, source.cardId ?? source.perm?.cardId, combat, Boolean(target.perm));
  if (left <= 0 || state.rulesMode !== 'OFFICIAL_MTG') return { state, amount: left, sure: certain };
  const all = everyShield(state);
  if (all.length === 0) return { state, amount: left, sure: certain };
  const fits = (held: Held) => {
    const { shield } = held;
    if (shield.combat !== undefined && shield.combat !== combat) return false;
    if (shield.condition && !holds(state, looseRun(held.seatId, held.cardId, held.permId), shield.condition)) return false;
    return comesFrom(state, held, source, target.perm) && goesTo(state, held, target.seatId, target.perm);
  };
  if (certain || all.some((h) => h.shield.sure && fits(h))) return { state, amount: left, sure: true };
  let next = state;
  const hurt: LastKnown | undefined = target.perm && lastKnown(state, target.seatId, target.perm);
  const striker: LastKnown | undefined = source.perm && lastKnown(state, source.seatId, source.perm);
  // The ones that stay go first, so what is used up isn't spent for nothing.
  for (const held of all.filter((h) => !h.shield.sure).sort((a, b) => Number(Boolean(a.live)) - Number(Boolean(b.live)))) {
    if (left <= 0) break;
    const { shield, live } = held;
    if (shield.atMost !== undefined && left > shield.atMost) continue;
    if (!fits(held)) continue;
    const { stops } = shield;
    let gone = left;
    if (live?.left !== undefined) gone = Math.min(left, live.left);
    else if (stops !== 'ALL') {
      if ('some' in stops) gone = Math.min(left, amountOf(next, looseRun(held.seatId, held.cardId, held.permId), stops.some));
      else if ('allBut' in stops) gone = left - stops.allBut;
      else gone = stops.half === 'UP' ? Math.ceil(left / 2) : Math.floor(left / 2);
    }
    if (live && (shield.once || live.left !== undefined)) {
      const spent = shield.once || live.left! <= gone;
      const seat = next.seats[live.seatId];
      const shields = (seat.shields ?? []).flatMap((s) => (s.id !== live.id ? [s] : spent ? [] : [{ ...s, left: live.left! - gone }]));
      next = { ...next, seats: { ...next.seats, [live.seatId]: { ...seat, shields } } };
    }
    if (gone <= 0) continue;
    left -= gone;
    const what = target.perm ? nameOf(target.perm) : next.seats[target.seatId].name;
    next = { ...next, log: [...next.log, `🛡️ ${gone} de dano em ${what} foi prevenido.`] };
    if (!target.perm) next = noteEvent(next, { on: 'PREVENTED', seatId: target.seatId, amount: gone });
    if (shield.then && !next.winnerTeam) {
      const { ops, targets } = shield.then;
      const picks: RunOp[] = targets.map((wanted, slot) => ({ op: 'PICK', slot, target: wanted, ops }));
      const run = {
        ...looseRun(held.seatId, held.cardId, held.permId),
        ...(held.holder ? { source: lastKnown(next, held.seatId, held.holder) } : {}),
        event: { ...(hurt ? { perm: hurt } : {}), ...(striker ? { other: striker } : {}), seatId: source.seatId, amount: gone },
      };
      next = runOps(next, run, [...picks, ...ops]);
    }
  }
  return { state: next, amount: left, sure: false };
}

/** Whether some rule makes every kind of prevention useless against combat damage now. */
export const combatIsSure = (state: ArenaDuelState): boolean =>
  state.rulesMode === 'OFFICIAL_MTG' && everyShield(state).some((h) => h.shield.sure && !h.shield.by && h.shield.combat !== false);

/** What a source chooser is offered, the most dangerous first. */
export function sourcesFor(state: ArenaDuelState, seatId: SeatId, by: ShieldBy, permId: string): Array<{ key: string; name: string; cardId: string }> {
  const held: Held = { shield: { stops: 'ALL', by }, seatId, cardId: '', permId };
  const foe = (sid: SeatId) => state.seats[sid].teamId !== state.seats[seatId].teamId;
  const spells = [...state.stack].reverse().flatMap((item) => {
    if (item.kind !== 'SPELL' || !comesFrom(state, held, { seatId: item.controller, cardId: item.cardId })) return [];
    return [{ key: cardKey(item.controller, item.cardId), name: item.cardName, cardId: extractCardId(item.cardId), danger: foe(item.controller) ? 1000 : -10 }];
  });
  const perms = state.seatOrder.flatMap((sid) =>
    state.seats[sid].battlefield.flatMap((perm) => {
      if (!comesFrom(state, held, { seatId: sid, perm })) return [];
      const danger = (foe(sid) ? 100 : 0) + (state.combat.attackers.includes(perm.instanceId) ? 100 : 0) + lastKnown(state, sid, perm).power;
      return [{ key: perm.instanceId, name: nameOf(perm), cardId: extractCardId(perm.cardId), danger }];
    })
  );
  return [...spells, ...perms].sort((a, b) => b.danger - a.danger).map(({ key, name, cardId }) => ({ key, name, cardId }));
}
