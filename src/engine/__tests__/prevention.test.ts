// Prevenção de dano com cartas reais: impressa no campo, criada por mágica, com fonte escolhida e "não pode ser prevenido".
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { getUnplayedText } from '../unplayedText';
import { at, face, get, hand, id, LION, on, play, resolve, seat, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const life = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].life;
const bolt = (s: ArenaDuelState, target: ArenaTarget, from: SeatId = 'AI_1') => settle(play(s, 'Lightning Bolt', target, from));
/** Ataca com `attackers` (da PLAYER) e bloqueia com os pares [bloqueador, atacante]. */
const fight = (s: ArenaDuelState, attackers: string[], ...blocks: Array<[string, string]>) => {
  const declared = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, attackers, 'AI_1');
  return resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(declared, blocks.map(([blockerId, attackerId]) => ({ blockerId, attackerId })))));
};
const use = (s: ArenaDuelState, key: string, target?: ArenaTarget, ...picks: number[]) => {
  const perm = get(s, key)!;
  const [ability] = parseCardActivatedAbilities(CARDS_BY_ID.get(perm.cardId)!).filter((a) => !/^\{T\}: Add /i.test(a.id));
  return settle(duel.arenaActivateCardAbility(s, perm.controller, key, ability.id, target), ...picks);
};

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['Circle of Protection: Red', 'Fog Bank', 'Deflecting Palm', 'Phantom Centaur', 'Leyline of Punishment', 'Skullcrack', 'Test of Faith', 'Healing Salve', "Urza's Armor", 'Ajani Steadfast', 'Maze of Ith', 'Vigor', 'Guardian Seraph', 'Everdawn Champion', 'Gaseous Form', 'Commit // Memory']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['Fog Bank: não causa nem recebe dano de combate, mas um raio funciona', () => {
    const s = table([on('a', LION)], [on('f', 'Fog Bank', 'AI_1')]);
    const t = fight(s, ['a'], ['f', 'a']);
    assert.ok(get(t, 'f') && get(t, 'a'));
    assert.equal(get(bolt(s, at('AI_1', 'f'), 'PLAYER'), 'f'), undefined);
  }],
  ["Urza's Armor e Guardian Seraph tiram 1 de cada fonte; só o do Serafim olha quem causou", () => {
    assert.equal(life(bolt(table([on('u', "Urza's Armor")], [], { life: 20 }), face('PLAYER'))), 18);
    assert.equal(life(bolt(table([on('u', 'Guardian Seraph')], [], { life: 20 }), face('PLAYER'))), 18);
    assert.equal(life(bolt(table([on('u', 'Guardian Seraph')], [], { life: 20 }), face('PLAYER'), 'PLAYER')), 17);
  }],
  ['Vigor: o dano nas outras criaturas vira marcadores', () => {
    const t = bolt(table([on('v', 'Vigor'), on('l', LION)]), at('PLAYER', 'l'));
    assert.equal(get(t, 'l')!.counters.plusOne, 3);
    assert.equal(get(bolt(t, at('PLAYER', 'v')), 'v')!.damageMarked, 3);
  }],
  ['Phantom Centaur: cada dano tira um marcador', () => {
    const base = table([on('p', 'Phantom Centaur')]);
    const s = seat(base, 'PLAYER', { battlefield: base.seats.PLAYER.battlefield.map((p) => ({ ...p, counters: { ...p.counters, plusOne: 3 } })) });
    const t = bolt(s, at('PLAYER', 'p'));
    assert.deepEqual([get(t, 'p')!.counters.plusOne, get(t, 'p')!.damageMarked ?? 0], [2, 0]);
  }],
  ['Gaseous Form: a criatura encantada bate e apanha sem dano de combate', () => {
    const s = table([on('a', LION), on('g', 'Gaseous Form', 'PLAYER', { attachedToPermId: 'a' })], [on('b', LION, 'AI_1')]);
    const t = fight(s, ['a'], ['b', 'a']);
    assert.ok(get(t, 'a') && get(t, 'b'));
  }],
  ['Círculo de Proteção: a próxima fonte vermelha escolhida, uma vez só', () => {
    const s = table([on('c', 'Circle of Protection: Red')], [on('r', 'Bonecrusher Giant // Stomp', 'AI_1'), on('w', LION, 'AI_1')], { life: 20 });
    const t = use(s, 'c');
    assert.equal(t.seats.PLAYER.shields?.length, 1);
    assert.deepEqual(t.seats.PLAYER.shields![0].byIds, ['r'], 'a branca não é opção');
    const turned: ArenaDuelState = { ...t, activeSeatId: 'AI_1', phase: 'COMBAT_DECLARE_ATTACKERS' };
    const hit = resolve(duel.arenaResolveCombat(duel.arenaDeclareAttackers(turned, ['r', 'w'], 'PLAYER')));
    assert.equal(life(hit), 18);
    assert.equal(hit.seats.PLAYER.shields?.length, 0);
  }],
  ['Deflecting Palm em resposta a um raio: previne e devolve', () => {
    let s = table([], [], { life: 20 }, { life: 20 });
    s = hand(s, 'Deflecting Palm');
    const foe = { ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, hand: [`${id('Lightning Bolt')}#b`] } } };
    const onStack = duel.arenaPushSpellToStack(foe, 'AI_1', `${id('Lightning Bolt')}#b`, face('PLAYER'));
    const t = settle(duel.arenaPushSpellToStack(onStack, 'PLAYER', onStack.seats.PLAYER.hand[0]));
    assert.deepEqual([life(t), life(t, 'AI_1')], [20, 17]);
  }],
  ['Test of Faith: previne os próximos 3 e põe um marcador por ponto', () => {
    const s = settle(play(table([on('l', LION)]), 'Test of Faith', at('PLAYER', 'l')));
    const t = bolt(s, at('PLAYER', 'l'));
    assert.equal(get(t, 'l')!.counters.plusOne, 3);
    assert.equal(t.seats.PLAYER.shields?.length, 0);
  }],
  ['Maze of Ith: desvira o atacante e o combate não machuca ninguém', () => {
    const s = table([on('a', LION)], [on('m', 'Maze of Ith', 'AI_1')], {}, { life: 20 });
    const attacking = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'AI_1');
    const t = use(attacking, 'm', at('PLAYER', 'a'));
    assert.equal(get(t, 'a')!.tapped, false);
    assert.equal(life(resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(t, []))), 'AI_1'), 20);
  }],
  ['Leyline of Punishment e Skullcrack: o dano passa e ninguém ganha vida', () => {
    const s = table([on('u', "Urza's Armor")], [on('l', 'Leyline of Punishment', 'AI_1')], { life: 20 });
    assert.equal(life(bolt(s, face('PLAYER'))), 17);
    const t = settle(play(table([on('u', "Urza's Armor")], [], { life: 20 }), 'Skullcrack', face('PLAYER'), 'AI_1'));
    assert.equal(life(t), 17);
    assert.equal(life(duel.applyHpDelta(t, 'PLAYER', 5, 'teste')), 17);
  }],
  ['Emblema da Ajani: tudo menos 1 é prevenido', () => {
    const s = table([], [], { life: 20, emblems: [{ id: 'e', cardId: id('Ajani Steadfast'), text: 'If a source would deal damage to you or a planeswalker you control, prevent all but 1 of that damage.' }] });
    assert.equal(life(bolt(s, face('PLAYER'))), 19);
  }],
  ['A proteção deste turno acaba com o turno', () => {
    let s = settle(play(table([on('l', LION)], [], DECK, DECK), 'Test of Faith', at('PLAYER', 'l')));
    assert.equal(s.seats.PLAYER.shields?.length, 1);
    s = duel.arenaEndTurn(s);
    assert.equal(s.seats.PLAYER.shields?.length, 0);
  }],
  ['Commit: a permanente vira a segunda do grimório do dono', () => {
    const s = table([], [on('l', LION, 'AI_1')], DECK, DECK);
    const pushed = hand(s, 'Commit // Memory');
    const t = settle(duel.arenaPushSpellToStack(pushed, 'PLAYER', pushed.seats.PLAYER.hand[0], at('AI_1', 'l'), 0));
    assert.equal(get(t, 'l'), undefined);
    assert.equal(t.seats.AI_1.deck[1], LION);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(error as Error).stack?.split('\n').slice(0, 9).join('\n   ')}`);
  }
}
console.log(`\n${failed ? `✘ ${failed} de ${tests.length} falharam` : `${tests.length} verificações passaram`}`);
if (failed) process.exit(1);
