// Cada efeito de mesa da Torre, nas três forças e nos dois lados: faz o que o texto promete?
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { arenaPushSpellToStackSmart, canPayWardToo } from '../arenaAutomation';
import {
  ALL_TOWER_MODIFIERS,
  buildTableModifiers,
  isTowerModifierActiveOnTurn,
  rollMidMatchAnomaly,
  TOWER_MODIFIERS_BY_ID,
  type ModifierRank,
} from '../towerModifiers';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

const RANKS: ModifierRank[] = [1, 2, 3];
const SEATS: SeatId[] = ['PLAYER', 'AI_1'];
const PLAYER_ONLY = ['P01', 'P07', 'P17', 'P22'];
const other = (seat: SeatId): SeatId => (seat === 'PLAYER' ? 'AI_1' : 'PLAYER');
const ANGELS = ['a1', 'a2', 'a3', 'a4'];
const LANDS = ['l1', 'l2', 'l3', 'l4', 'l5'];

/** A board where `seat` carries the effect and the other side one that does not get in the way. */
function board(id: string, rank: ModifierRank, seat: SeatId, own: object = {}, extra: Partial<ArenaDuelState> = {}): ArenaDuelState {
  const mine = { id, rank };
  // Mão Apertada never matters here: both hands start small.
  const idle = { id: id === 'N10' ? 'N03' : 'N10', rank: 1 as const };
  const mods = buildTableModifiers(seat === 'PLAYER' ? { player: mine, rival: idle } : { player: idle, rival: mine })!;
  const s = scene(seat === 'PLAYER' ? own : {}, seat === 'PLAYER' ? {} : own, {
    turn: 3,
    activeSeatId: seat,
    startingHpBySeat: { PLAYER: 20, AI_1: 20 } as ArenaDuelState['startingHpBySeat'],
    towerModifiers: { ...mods, slot3Triggered: true },
    ...extra,
  });
  return s;
}

/** The turn right before the one where `seat` becomes active on turn 3, then passes to it. */
function upkeep(id: string, rank: ModifierRank, seat: SeatId, own: object = {}): { before: ArenaDuelState; after: ArenaDuelState } {
  const before = board(id, rank, seat, own, { activeSeatId: other(seat), turn: seat === 'PLAYER' ? 2 : 3 });
  const after = duel.arenaPassTurn(before);
  assert.equal(after.activeSeatId, seat);
  assert.equal(after.turn, 3);
  return { before, after };
}

const angels = (seat: SeatId) => ANGELS.map((a) => perm(a, 'serra-angel', seat));
const lands = (seat: SeatId, tapped = false) => LANDS.map((l) => perm(l, 'forest', seat, { tapped }));

function attack(id: string, rank: ModifierRank, seat: SeatId, own: object = {}) {
  const start = board(id, rank, seat, { life: 10, battlefield: angels(seat), ...own });
  const declared = duel.arenaDeclareAttackers(start, ANGELS, other(seat));
  const after = duel.arenaResolveCombat(duel.arenaAssignBlockers(declared, []));
  return { declared, dealt: 20 - after.seats[other(seat)].life, life: after.seats[seat].life };
}
/** Four angels attack `seat`, which carries the effect and blocks with its first `n` creatures. */
function blocked(id: string, rank: ModifierRank, seat: SeatId, n: number): ArenaDuelState {
  const foe = other(seat);
  const mine = ANGELS.map((_, i) => perm(`w${i}`, 'serra-angel', seat));
  const start = board(id, rank, seat, { battlefield: mine }, { activeSeatId: foe });
  const armed = { ...start, seats: { ...start.seats, [foe]: { ...start.seats[foe], battlefield: angels(foe) } } };
  const declared = duel.arenaDeclareAttackers(armed, ANGELS, seat);
  return duel.arenaAssignBlockers(declared, ANGELS.slice(0, n).map((a, i) => ({ attackerId: a, blockerId: `w${i}` })));
}
/** Attackers wear their keywords from the start, so only the effect under test can add one. */
const wearing = (s: ArenaDuelState, seat: SeatId, keyword: RegExp) =>
  s.seats[seat].battlefield.filter((p) => (p.tempKeywords ?? []).some((k) => keyword.test(k))).length;

const total = (s: ArenaDuelState, seat: SeatId) => Object.values(s.seats[seat].manaPool).reduce((a, b) => a + b, 0);
/** Creatures without any text, so only the table can change how they enter. */
const BEAR = [...CARDS_BY_ID.values()].find((c) => c.type === 'CREATURE' && c.cmc === 2 && c.keywords.length === 0 && c.rulesId === 'VANILLA_KEYWORDS')!.id;
const BEARS = Array.from({ length: 5 }, (_, i) => `${BEAR}#${i}`);
const SHOCKS = Array.from({ length: 5 }, (_, i) => `shock#${i}`);
/** Casts and resolves each card in turn; gives the mana every one took (null when it was refused). */
function castAll(start: ArenaDuelState, seat: SeatId, cards: string[]) {
  let s = start;
  const paid = cards.map((id) => {
    const aim = id.startsWith('shock') ? { seatId: other(seat), face: true } : undefined;
    const cast = arenaPushSpellToStackSmart(s, seat, id, aim);
    if (cast === s) return null;
    const cost = total(s, seat) - total(cast, seat);
    s = duel.arenaResolveWholeStack(cast);
    return cost;
  });
  return { s, paid };
}
const first = (rank: number, n: number, yes: number, no: number) => Array.from({ length: n }, (_, i) => (i < rank ? yes : no));

const CHECKS: Record<string, (rank: ModifierRank, seat: SeatId) => void> = {
  P01(rank, seat) {
    let s = board('P01', rank, seat, { hand: LANDS.map((_, i) => `forest#${i}`) });
    assert.equal(duel.arenaLandsAllowed(s, seat), 1 + rank);
    for (let i = 0; i < 5; i += 1) if (s.seats[seat].hand[0]) s = duel.arenaPlayLand(s, seat, s.seats[seat].hand[0]);
    const bf = s.seats[seat].battlefield;
    assert.equal(bf.length, 1 + rank);
    assert.equal(bf.filter((p) => p.tapped).length, rank === 1 ? 0 : rank, 'a partir da força 2, só os extras entram virados');
  },
  P04(rank, seat) {
    const { after } = upkeep('P04', rank, seat, { deck: Array(20).fill('serra-angel') });
    if (seat === 'PLAYER') assert.equal(after.pendingScry?.cardIds.length, rank);
    else {
      assert.equal(after.pendingScry ?? null, null, 'o computador não abre janela');
      assert.match(after.log.join('\n'), new RegExp(`fez vidência ${rank}`));
    }
  },
  P06: (rank, seat) => assert.equal(attack('P06', rank, seat).dealt, 16 + rank),
  P07(rank, seat) {
    let s = board('P07', rank, seat, { hand: ['shock#1', 'serra-angel#2'] });
    for (let i = 0; i < 5; i += 1) s = duel.arenaActivateTowerModifier(s, seat, 'P07');
    assert.equal(s.seats[seat].hand.length, 2);
    assert.equal(s.seats[seat].graveyard.length, rank);
    assert.equal(s.seats[seat].deck.length, 30 - rank);
    assert.equal(s.seats[seat].graveyard[0], 'serra-angel', 'sai a última da mão');
  },
  P09(rank, seat) {
    const byCost = ['forest', 'serra-angel', ...[3, 2, 1].map((cmc) => [...CARDS_BY_ID.values()].find((c) => c.type === 'CREATURE' && c.cmc === cmc)!.id)];
    let s = board('P09', rank, seat, { graveyard: byCost });
    for (let i = 0; i < 3; i += 1) s = duel.arenaActivateTowerModifier(s, seat, 'P09');
    assert.equal(s.seats[seat].hand.length, 1, 'uma vez por turno');
    assert.equal(CARDS_BY_ID.get(s.seats[seat].hand[0].split('#')[0])!.cmc, rank);
    assert.equal(s.seats[seat].graveyard.length, 4);
  },
  P10: (rank, seat) => assert.equal(upkeep('P10', rank, seat).after.seats[seat].life, 20 + rank),
  P11(rank, seat) {
    const { declared } = attack('P11', rank, seat, { battlefield: ANGELS.map((a) => perm(a, 'grizzly-test', seat, { isToken: true, tokenName: 'Urso', tokenPower: 2, tokenToughness: 2 } as never)) });
    assert.equal(declared.seats[seat].battlefield.filter((p) => !p.tapped).length, rank);
  },
  P13: (rank, seat) => assert.equal(wearing(attack('P13', rank, seat).declared, seat, /trample/i), rank),
  P14(rank, seat) {
    const { life } = attack('P14', rank, seat);
    assert.equal(life, 10 + rank * 4);
  },
  P15: (rank, seat) => assert.equal(upkeep('P15', rank, seat).after.seats[seat].battlefield.filter((p) => p.isToken).length, rank),
  P17(rank, seat) {
    let s = board('P17', rank, seat, { manaPool: { ...NO_MANA } });
    for (let i = 0; i < 5; i += 1) s = duel.arenaActivateTowerModifier(s, seat, 'P17');
    assert.equal(s.seats[seat].life, 20 - rank * 2);
    assert.equal(Object.values(s.seats[seat].manaPool).reduce((a, b) => a + b, 0), rank);
  },
  P18(rank, seat) {
    const tokens = upkeep('P18', rank, seat).after.seats[seat].battlefield.filter((p) => p.isToken);
    assert.equal(tokens.length, rank);
  },
  P23(rank, seat) {
    const s = duel.arenaPassTurn(board('P23', rank, seat, { battlefield: lands(seat, true) }));
    assert.equal(s.seats[seat].battlefield.filter((p) => !p.tapped).length, rank);
  },
  N02(rank, seat) {
    let s = board('N02', rank, seat, { hand: ['forest#1'] });
    s = duel.arenaPlayLand(s, seat, 'forest#1');
    assert.equal(s.seats[seat].battlefield.length, rank === 3 ? 0 : 1);
    assert.equal(duel.arenaLandsAllowed(s, seat), rank === 3 ? 0 : 1);
    if (rank < 3) assert.equal(s.seats[seat].battlefield[0].tapped, true);
    assert.equal(s.seats[seat].life, rank === 2 ? 19 : 20);
    const quiet = duel.arenaPlayLand({ ...board('N02', rank, seat, { hand: ['forest#1'] }), turn: 4 }, seat, 'forest#1');
    assert.equal(quiet.seats[seat].battlefield[0]?.tapped, false, 'fora do pulso o terreno entra normal');
  },
  N03(rank, seat) {
    const { declared } = attack('N03', rank, seat);
    assert.equal(declared.combat.attackers.length, 4 - rank);
    assert.equal(duel.arenaMaxAttackers(declared, seat), 4 - rank);
  },
  N09(rank, seat) {
    assert.equal(upkeep('N09', rank, seat).after.seats[seat].life, 20 - rank);
    assert.equal(upkeep('N09', rank, seat, { life: 2 }).after.seats[seat].life, 1, 'para em 1');
  },
  N10(rank, seat) {
    const hand = Array.from({ length: 7 }, (_, i) => `shock#${i}`);
    const s = duel.arenaPassTurn(board('N10', rank, seat, { hand }));
    assert.equal(s.seats[seat].hand.length, 7 - rank);
    assert.equal(s.seats[seat].graveyard.length, rank);
  },
  N11: (rank, seat) => assert.equal(attack('N11', rank, seat).dealt, 16 - rank),
  N13(rank, seat) {
    const { after } = upkeep('N13', rank, seat);
    assert.equal(after.seats[seat].graveyard.length, rank);
    assert.equal(after.seats[seat].deck.length, 30 - 1 - rank);
  },
  N15(rank, seat) {
    assert.equal(upkeep('N15', rank, seat, { battlefield: lands(seat, true) }).after.seats[seat].battlefield.filter((p) => p.tapped).length, rank);
    const two = upkeep('N15', rank, seat, { battlefield: lands(seat, true).slice(0, 2) }).after;
    assert.equal(two.seats[seat].battlefield.filter((p) => !p.tapped).length, 1, 'sempre sobra um terreno');
  },
  N17(rank, seat) {
    assert.equal(attack('N17', rank, seat).life, 10 - rank);
    assert.equal(attack('N17', rank, seat, { life: 1 }).life, 1, 'para em 1');
  },
  N22(rank, seat) {
    const hand = Array.from({ length: 5 }, (_, i) => `shock#${i}`);
    assert.equal(upkeep('N22', rank, seat, { hand }).after.seats[seat].hand.length, 6 - rank);
    assert.equal(upkeep('N22', rank, seat, { hand: [] }).after.seats[seat].hand.length, 1, 'sobra a carta comprada');
  },
  P02(rank, seat) {
    const { s } = castAll(board('P02', rank, seat, { hand: BEARS }), seat, BEARS);
    assert.deepEqual(s.seats[seat].battlefield.map((p) => (duel.arenaHasKeyword(p, 'haste') ? 1 : 0)), first(rank, 5, 1, 0));
    assert.equal(s.seats[seat].battlefield.filter((p) => duel.arenaCanAttack(p, s)).length, rank);
  },
  P03(rank, seat) {
    const three = [...CARDS_BY_ID.values()].find((c) => c.id !== 'shock' && ['SORCERY', 'INSTANT'].includes(c.type) && c.cmc >= 2 && /^\{\d\}/.test(c.manaCost))!;
    const cost = (n: number) => duel.arenaCanPayMana(LOTS, three, { ...board('P03', rank, seat), turnFlags: { ...board('P03', rank, seat).turnFlags, spellsCastBySeat: { [seat]: n } } } as ArenaDuelState, 0, seat);
    const spent = [0, 1, 2, 3].map((n) => 120 - Object.values(cost(n)!).reduce((a, b) => a + b, 0));
    assert.deepEqual(spent, first(rank, 4, three.cmc - 1, three.cmc));
  },
  P05(rank, seat) {
    // The effect belongs to the side that is defending.
    const s = blocked('P05', rank, seat, 2);
    for (const p of s.seats[seat].battlefield.slice(0, 2)) assert.equal(p.tempToughnessMod, rank);
    assert.equal(s.seats[seat].battlefield[2].tempToughnessMod, 0, 'quem não bloqueia não ganha');
  },
  P08(rank, seat) {
    const { s } = castAll(board('P08', rank, seat, { hand: BEARS }), seat, BEARS);
    assert.deepEqual(s.seats[seat].battlefield.map((p) => p.counters.plusOne), first(rank, 5, 1, 0));
  },
  P12(rank, seat) {
    const bears = ANGELS.map((a) => perm(a, BEAR, seat));
    const { after } = upkeep('P12', rank, seat, { battlefield: bears });
    assert.equal(after.seats[seat].battlefield.filter((p) => duel.arenaHasKeyword(p, 'reach')).length, rank);
    const later = duel.arenaPassTurn({ ...after, pendingScry: null });
    assert.equal(later.seats[seat].battlefield.filter((p) => duel.arenaHasKeyword(p, 'reach')).length, rank, 'continua no turno do rival');
  },
  P16(rank, seat) {
    const { after } = upkeep('P16', rank, seat, { deck: Array(20).fill('serra-angel') });
    if (seat === 'PLAYER') assert.deepEqual([after.pendingScry?.kind, after.pendingScry?.cardIds.length], ['SURVEIL', rank]);
    else {
      assert.equal(after.pendingScry ?? null, null);
      assert.equal(after.seats[seat].graveyard.length, rank, 'cartas caras demais vão para o cemitério');
    }
  },
  P19(rank, seat) {
    const { after } = upkeep('P19', rank, seat, { battlefield: angels(seat) });
    const foe = other(seat);
    const aim = (id: string) => ({ seatId: seat, permanentId: id });
    const warded = after.seats[seat].battlefield.filter((p) => duel.arenaWardCost(after, foe, aim(p.instanceId)) === 1);
    assert.equal(warded.length, rank);
    const shot = (pool: typeof NO_MANA) => {
      const s = { ...after, seats: { ...after.seats, [foe]: { ...after.seats[foe], hand: ['shock#1'], manaPool: pool } } };
      return duel.arenaPushSpellToStack(s, foe, 'shock#1', aim(warded[0].instanceId));
    };
    assert.equal(shot({ ...NO_MANA, R: 1 }).stack.at(-1)?.countered, true, 'sem {1} a mais, é anulada');
    const paid = shot({ ...NO_MANA, R: 2 });
    assert.ok(!paid.stack.at(-1)?.countered && total(paid, foe) === 0, 'com {1} a mais, resolve');
    assert.equal(duel.arenaWardCost(after, seat, aim(warded[0].instanceId)), 0, 'não cobra do dono');
    assert.equal(canPayWardToo({ ...after, seats: { ...after.seats, [foe]: { ...after.seats[foe], manaPool: { ...NO_MANA, R: 1 } } } }, foe, CARDS_BY_ID.get('shock')!, aim(warded[0].instanceId)), false);
  },
  P20(rank, seat) {
    assert.deepEqual(castAll(board('P20', rank, seat, { hand: BEARS }), seat, BEARS).paid, first(rank, 5, 1, 2));
  },
  P21(rank, seat) {
    const cheap = ['forest', BEAR, 'shock', 'serra-angel', 'mountain', 'mountain'];
    const { after } = upkeep('P21', rank, seat, { deck: cheap });
    if (seat === 'PLAYER') {
      assert.deepEqual(after.pendingHandReveal?.cards, cheap.slice(0, rank + 1));
      const picked = duel.arenaResolveHandReveal(after, 1);
      assert.deepEqual(picked.seats[seat].hand.map((h) => h.split('#')[0]), [BEAR]);
      assert.equal(picked.seats[seat].deck.length, 5, 'o resto volta para o grimório');
      assert.equal(picked.seats[seat].deck[0], cheap[rank + 1], 'e vai para o fundo');
    } else {
      assert.equal(after.pendingHandReveal ?? null, null);
      assert.deepEqual([after.seats[seat].hand.length, after.seats[seat].deck.length], [1, 5]);
    }
  },
  P22(rank, seat) {
    const start = board('P22', rank, seat, { battlefield: angels(seat) });
    const walls = ANGELS.map((_, i) => perm(`w${i}`, BEAR, other(seat), { counters: { ...duel.emptyCounters(), plusOne: 0 } }));
    const ready = { ...start, seats: { ...start.seats, [other(seat)]: { ...start.seats[other(seat)], battlefield: walls.map((w) => ({ ...w, tempKeywords: ['Reach'] })) } } };
    const declared = duel.arenaDeclareAttackers(ready, ANGELS, other(seat));
    let s = duel.arenaResolveCombat(duel.arenaAssignBlockers(declared, ANGELS.map((a, i) => ({ attackerId: a, blockerId: `w${i}` }))));
    assert.equal(s.towerModifiers?.wounded?.length, 4);
    for (const a of ANGELS) s = duel.arenaActivateTowerModifier(s, seat, 'P22', a);
    assert.equal(s.seats[seat].hand.length, rank);
    assert.equal(s.seats[seat].battlefield.length, 4 - rank);
  },
  P24(rank, seat) {
    let s = board('P24', rank, seat, { life: 20, deck: Array(20).fill('forest'), battlefield: ANGELS.map((a) => perm(a, BEAR, seat)) });
    s = { ...s, seats: { ...s.seats, [other(seat)]: { ...s.seats[other(seat)], hand: SHOCKS } } };
    for (const [i, a] of ANGELS.entries()) s = duel.arenaResolveWholeStack(duel.arenaPushSpellToStack(s, other(seat), SHOCKS[i], { seatId: seat, permanentId: a }));
    assert.equal(s.seats[seat].battlefield.length, 0);
    assert.equal(s.seats[seat].life, 20 + rank);
    if (seat === 'PLAYER') assert.equal(1 + (s.scryQueue?.length ?? 0), rank, 'uma vidência por morte contada');
  },
  P25(rank, seat) {
    const start = board('P25', rank, seat, { battlefield: angels(seat) });
    const hit = duel.arenaResolveCombat(duel.arenaAssignBlockers(duel.arenaDeclareAttackers(start, ANGELS, other(seat)), []));
    assert.equal(hit.seats[seat].battlefield.filter((p) => /clue/.test(p.cardId)).length, rank);
  },
  N01(rank, seat) {
    const spells = [...BEARS.slice(0, 2), 'shock#1'];
    const { s, paid } = castAll(board('N01', rank, seat, { hand: spells }), seat, spells);
    assert.deepEqual(paid.map((c) => c !== null), [rank === 1, false, true]);
    assert.equal(Boolean(duel.arenaTowerCastBlock(s, seat, CARDS_BY_ID.get(BEAR)!)), true);
    const calm = { ...board('N01', rank, seat, { hand: BEARS }), turn: 4 };
    assert.equal(castAll(calm, seat, BEARS.slice(0, 2)).paid.includes(null), false, 'fora do pulso conjura normal');
    const dragon = board('N01', rank, seat, { battlefield: [perm('t1', 'inferno-titan', seat)] });
    assert.equal(Boolean(duel.arenaTowerAbilityBlock(dragon, seat, 't1')), rank === 3);
  },
  N04(rank, seat) {
    const { s } = castAll(board('N04', rank, seat, { hand: BEARS }), seat, BEARS);
    assert.equal(s.seats[seat].battlefield.filter((p) => p.tapped).length, rank === 3 ? 5 : rank);
  },
  N05(rank, seat) {
    assert.deepEqual(castAll(board('N05', rank, seat, { hand: SHOCKS }), seat, SHOCKS.slice(0, 1)).paid, [1], 'na própria fase principal, preço normal');
    const theirs = board('N05', rank, seat, { hand: SHOCKS }, { activeSeatId: other(seat) });
    assert.deepEqual(castAll(theirs, seat, SHOCKS.slice(0, 1)).paid, [1 + rank]);
  },
  N06(rank, seat) {
    const s = board('N06', rank, seat, { battlefield: [perm('t1', 'spectral-sailor', seat), ...lands(seat)] });
    const ability = { id: 'spectral-sailor_act_0' };
    const used = duel.arenaActivateCardAbility(s, seat, 't1', ability.id);
    assert.equal(total(s, seat) - total(used, seat), 4 + rank);
    const poor = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], manaPool: { ...NO_MANA, U: 4 } } } };
    assert.equal(duel.arenaActivateCardAbility(poor, seat, 't1', ability.id), poor);
    const tapped = duel.arenaTapMana(poor, seat, 'l1');
    assert.equal(total(tapped, seat), 5, 'habilidade de mana não paga taxa');
  },
  N07(rank, seat) {
    assert.deepEqual(castAll(board('N07', rank, seat, { hand: BEARS }), seat, BEARS.slice(0, 3)).paid, [2, 2 + rank, 2 + rank]);
  },
  N08(rank, seat) {
    const { s } = castAll(board('N08', rank, seat, { hand: SHOCKS }), seat, SHOCKS);
    assert.equal(s.seats[seat].exile.length, rank === 3 ? 5 : rank);
    assert.equal(s.seats[seat].graveyard.length, rank === 3 ? 0 : 5 - rank);
  },
  N12(rank, seat) {
    const s = blocked('N12', rank, seat, 4);
    assert.equal(s.seats[seat].battlefield.filter((p) => p.tempToughnessMod === -1).length, rank);
  },
  N14(rank, seat) {
    const { declared } = attack('N14', rank, seat);
    const flying = declared.seats[seat].battlefield.filter((p) => duel.arenaHasKeyword(p, 'flying')).length;
    assert.equal(flying, rank === 3 ? 0 : 4 - rank);
    const later = duel.arenaPassTurn(duel.arenaResolveCombat(duel.arenaAssignBlockers(declared, [])));
    assert.equal(later.seats[seat].battlefield.filter((p) => duel.arenaHasKeyword(p, 'flying')).length, 4, 'voltam a voar depois do turno');
  },
  N16(rank, seat) {
    const all = [...SHOCKS.slice(0, 4), BEARS[0]];
    const { paid } = castAll(board('N16', rank, seat, { hand: all }), seat, all);
    assert.equal(paid.slice(0, 4).filter((c) => c !== null).length, 3 - rank);
    assert.notEqual(paid[4], null, 'criatura continua liberada');
  },
  N18(rank, seat) {
    const { paid } = castAll(board('N18', rank, seat, { hand: ['serra-angel#1', BEARS[0]] }), seat, ['serra-angel#1', BEARS[0]]);
    assert.deepEqual(paid, [5 + rank, 2]);
  },
  N19(rank, seat) {
    const bears = ANGELS.map((a) => perm(a, BEAR, seat));
    const start = board('N19', rank, seat, { battlefield: bears });
    let s = duel.arenaResolveCombat(duel.arenaAssignBlockers(duel.arenaDeclareAttackers(start, ANGELS, other(seat)), []));
    s = duel.arenaPassTurn(duel.arenaPassTurn(s));
    assert.equal(s.activeSeatId, seat);
    assert.equal(s.seats[seat].battlefield.filter((p) => p.tapped).length, rank);
    s = duel.arenaPassTurn(duel.arenaPassTurn(s));
    assert.equal(s.seats[seat].battlefield.filter((p) => p.tapped).length, 0, 'só um turno');
  },
  N20(rank, seat) {
    const s = blocked('N20', rank, seat, 4);
    assert.equal(duel.arenaMaxBlockers(s, seat), 4 - rank);
    assert.equal(s.combat.blockers.length, 4 - rank);
  },
  N21(rank, seat) {
    let s = board('N21', rank, seat, { hand: [], battlefield: [perm('t1', 'spectral-sailor', seat)] });
    s = { ...upkeep('N21', rank, seat, { battlefield: [perm('t1', 'spectral-sailor', seat)] }).after };
    s = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], manaPool: LOTS } } };
    for (let i = 0; i < 3; i += 1) s = duel.arenaResolveWholeStack(duel.arenaActivateCardAbility(s, seat, 't1', 'spectral-sailor_act_0'));
    assert.equal(s.seats[seat].hand.length, [4, 2, 1][rank - 1]);
    assert.equal(s.seats[seat].life, rank === 1 ? 18 : 20);
  },
  N23(rank, seat) {
    // The marked side takes the damage; whoever hit it scries.
    const foe = other(seat);
    const start = board('N23', rank, seat, {}, { activeSeatId: foe });
    const armed = { ...start, seats: { ...start.seats, [foe]: { ...start.seats[foe], battlefield: angels(foe) } } };
    const hit = duel.arenaResolveCombat(duel.arenaAssignBlockers(duel.arenaDeclareAttackers(armed, ANGELS, seat), []));
    if (foe === 'PLAYER') assert.equal(hit.pendingScry?.cardIds.length, rank);
    else assert.match(hit.log.join('\n'), new RegExp(`fez vidência ${rank}`));
  },
  N25(rank, seat) {
    const start = board('N25', rank, seat, { battlefield: angels(seat) });
    assert.equal(duel.arenaForcedAttackers(start, seat), rank);
    const none = duel.arenaDeclareAttackers({ ...start, phase: 'COMBAT_DECLARE_ATTACKERS' }, [], other(seat));
    assert.equal(none.combat.attackers.length, rank, 'sem escolher ninguém, o mínimo ataca assim mesmo');
    const tired = board('N25', rank, seat, { battlefield: angels(seat).map((p) => ({ ...p, tapped: true })) });
    assert.equal(duel.arenaForcedAttackers(tired, seat), 0, 'quem não pode atacar não é forçado');
  },
  N24(rank, seat) {
    const s = duel.applyHpDelta(board('N24', rank, seat), seat, 5, 'teste');
    assert.equal(s.seats[seat].life, 20 + [4, 2, 0][rank - 1]);
    assert.equal(duel.applyHpDelta(s, seat, -3, 'teste').seats[seat].life, s.seats[seat].life - 3, 'dano não muda');
  },
};

let failures = 0;
function check(label: string, run: () => void) {
  try {
    withSeed(7, run);
    console.log(`  ✔ ${label}`);
  } catch (error) {
    failures += 1;
    console.error(`  ✘ ${label}\n      ${(error as Error).message.split('\n').slice(0, 6).join('\n      ')}`);
  }
}

console.log('[1] Efeitos conhecidos: três forças, nos dois lados');
assert.deepEqual(Object.keys(CHECKS).sort(), ALL_TOWER_MODIFIERS.map((m) => m.id).sort(), 'todo efeito que pode ser sorteado tem teste');
for (const [id, run] of Object.entries(CHECKS)) {
  const seats = PLAYER_ONLY.includes(id) ? SEATS.slice(0, 1) : SEATS;
  check(`${id} ${TOWER_MODIFIERS_BY_ID.get(id)!.name}`, () => {
    for (const seat of seats) for (const rank of RANKS) {
      try {
        run(rank, seat);
      } catch (error) {
        throw new Error(`força ${rank}, ${seat}: ${(error as Error).message}`);
      }
    }
  });
}

console.log('[2] O efeito não atinge o outro lado');
check('manutenção do rival não sofre o efeito do jogador', () => {
  const s = board('N09', 3, 'PLAYER');
  const passed = duel.arenaPassTurn(s);
  assert.equal(passed.seats.AI_1.life, 20);
});

console.log('[3] Anomalia');
check('cai uma vez só, nunca repete um efeito da mesa, e o computador não recebe os que só servem ao jogador', () => {
  for (let i = 0; i < 400; i += 1) {
    const mods = buildTableModifiers({ player: { id: 'P10', rank: 1 }, rival: { id: 'N10', rank: 1 } })!;
    const rolled = rollMidMatchAnomaly(mods, 4, [{ seatId: 'PLAYER', life: 12 }, { seatId: 'AI_1', life: 9 }], 'teste');
    const { slot3 } = rolled;
    assert.ok(slot3 && TOWER_MODIFIERS_BY_ID.has(slot3.modifierId) && !['P10', 'N10'].includes(slot3.modifierId));
    assert.ok(slot3.seatId === 'PLAYER' || !PLAYER_ONLY.includes(slot3.modifierId));
    assert.equal(rollMidMatchAnomaly(rolled, 5, [{ seatId: 'PLAYER', life: 1 }], 'de novo'), rolled);
  }
});
check('pulso da anomalia acontece uma vez e vale um turno inteiro do dono', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 1500 && seen.size < 10; i += 1) {
    const s = board('P10', 1, 'PLAYER', { hand: ['forest#1', 'shock#1', 'shock#2', 'shock#3', 'shock#4'], battlefield: lands('PLAYER') });
    const armed: ArenaDuelState = { ...s, towerModifiers: { ...s.towerModifiers!, slot3Triggered: false, slot3TriggerHpRatio: 0.5 } };
    const hit = duel.applyHpDelta(armed, i % 2 ? 'PLAYER' : 'AI_1', -11, 'teste');
    const slot3 = hit.towerModifiers!.slot3!;
    if (slot3.kind !== 'PULSE') continue;
    seen.add(`${slot3.modifierId}:${slot3.seatId}`);
    const me = hit.seats[slot3.seatId];
    if (slot3.modifierId === 'P18' || slot3.modifierId === 'P15') {
      assert.equal(me.battlefield.filter((p) => p.isToken).length, slot3.rank, slot3.modifierId);
      let later = hit;
      for (let k = 0; k < 6; k += 1) later = duel.arenaPassTurn({ ...later, phase: 'MAIN_2', pendingScry: null });
      assert.equal(later.seats[slot3.seatId].battlefield.filter((p) => p.isToken).length, slot3.rank, 'não repete');
    }
    if (slot3.modifierId === 'N22' && slot3.seatId === 'PLAYER') assert.equal(me.hand.length, 5 - slot3.rank);
    if (slot3.modifierId === 'N02' || slot3.modifierId === 'N15') {
      // The turn it covers must be one that its owner still has ahead.
      const turn = slot3.expiresAfterTurn!;
      assert.equal(turn, slot3.seatId === 'PLAYER' ? 4 : 3, `${slot3.modifierId} em ${slot3.seatId}`);
      assert.ok(isTowerModifierActiveOnTurn(slot3, turn) && !isTowerModifierActiveOnTurn(slot3, turn + 1));
    }
  }
  assert.ok(seen.size >= 9, `sorteios vistos: ${[...seen].join()}`);
});

if (failures > 0) {
  console.error(`\n${failures} efeito(s) com problema.`);
  process.exit(1);
}
console.log('=== TODOS OS EFEITOS DE MESA DA TORRE PASSARAM ===');

