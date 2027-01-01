/** Real cards on a small table, for the tests of the rules: cast, resolve and look at what is left. */
import assert from 'node:assert/strict';
import tableCards from './tableCards.json';
import keywordCards from './keywordCards.json';
import duelCards from './duelCards.json';
import preconCards from './preconCards.json';
import * as duel from '../../arenaDuel';
import type { ArenaDuelState, ArenaPermanent, ArenaSeatState, ArenaTarget, SeatId } from '../../arenaDuel';
import { CARDS_BY_ID } from '../../catalog';
import { registerDynamicCards } from '../../dynamicCards';
import { compileScryfallCard, type ScryfallCardRaw } from '../../scryfallCard';
import { refreshStatics } from '../../statics';
import { LOTS, perm, scene } from './duelTrace';

export const IDS = new Map<string, string>();
for (const card of [...tableCards, ...keywordCards, ...duelCards, ...preconCards] as unknown as ScryfallCardRaw[]) {
  const rec = compileScryfallCard(card)!;
  registerDynamicCards([rec], false);
  IDS.set(card.name, rec.card.id);
}
export const id = (name: string) => {
  const found = IDS.get(name) ?? (CARDS_BY_ID.has(name) ? name : undefined);
  assert.ok(found, `carta fora do teste: ${name}`);
  return found;
};
export const LION = 'elite-vanguard'; // 2/1 branca
export const on = (key: string, name: string, seat: SeatId = 'PLAYER', extra: Partial<ArenaPermanent> = {}) => perm(key, id(name), seat, extra);
export const table = (mine: ArenaPermanent[], theirs: ArenaPermanent[] = [], me: Partial<ArenaSeatState> = {}, foe: Partial<ArenaSeatState> = {}) =>
  refreshStatics(scene({ battlefield: mine, manaPool: LOTS, ...me }, { battlefield: theirs, manaPool: LOTS, ...foe }));
export const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
export const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
export const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);
export const tryCast = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => {
  const handId = `${id(name)}#h${s.nextInstanceSeq}`;
  const ready = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], hand: [...s.seats[seat].hand, handId] } } };
  return duel.arenaPushSpellToStack(ready, seat, handId, target);
};
export const cast = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => {
  const next = tryCast(s, name, target, seat);
  assert.ok(next.stack.length > s.stack.length, `${name} não foi conjurada: ${next.log.at(-1)}`);
  return next;
};
export const refused = (s: ArenaDuelState, name: string, seat: SeatId, target?: ArenaTarget) => {
  const next = tryCast(s, name, target, seat);
  assert.equal(next.stack.length, s.stack.length, `${name} devia ser recusada`);
  assert.ok(duel.arenaTowerCastBlock(s, seat, CARDS_BY_ID.get(id(name))!), 'sem explicação para o jogador');
};
export function resolve(start: ArenaDuelState): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 80 && s.stack.length > 0 && !s.winnerTeam && !s.pendingScript; i += 1) {
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    s = choice ? duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets[0]) : duel.arenaResolveTopOfStack(s);
  }
  return s;
}
export const play = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => resolve(cast(s, name, target, seat));
export const hand = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => ({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: names.map((n, i) => `${id(n)}#x${i}`) } } });

/** Resolve tudo respondendo às perguntas do jogador na ordem dada; sem resposta, a primeira opção. */
export const settle = (start: ArenaDuelState, ...picks: number[]): ArenaDuelState => {
  let s = resolve(start);
  for (let i = 0; i < 30 && s.pendingHandReveal; i += 1) s = resolve(duel.arenaResolveHandReveal(s, picks.shift() ?? 0));
  return s;
};
export const seat = (s: ArenaDuelState, sid: SeatId, patch: Partial<ArenaSeatState>): ArenaDuelState => ({ ...s, seats: { ...s.seats, [sid]: { ...s.seats[sid], ...patch } } });
export const count = (s: ArenaDuelState, sid: SeatId, what: (p: ArenaPermanent) => boolean = () => true) => s.seats[sid].battlefield.filter(what).length;
export const isToken = (p: ArenaPermanent) => Boolean(p.isToken);
