// Habilidades dadas entre aspas ("A criatura encantada tem ..."), com cartas reais.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState } from '../arenaDuel';
import { permanentAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { fireScriptEvents } from '../scriptRunner';
import { refreshStatics } from '../statics';
import { getUnplayedText } from '../unplayedText';
import { at, count, get, id, isToken, on, play, resolve, settle, table } from './helpers/realCards';

const LIB = { deck: Array.from({ length: 30 }, () => 'plains') };
const given = (s: ArenaDuelState, key: string) => {
  const p = get(s, key)!;
  return permanentAbilities(CARDS_BY_ID.get(p.cardId)!, p);
};
const worn = (name: string, extra = {}) => on('aura', name, 'PLAYER', { attachedToPermId: 'c', ...extra });
const attack = (s: ArenaDuelState, ...ids: string[]) => settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ids, 'AI_1'));

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['Sunbond', 'Presence of Gond', 'Staggering Insight', 'Harmonic Sliver', 'Mindlash Sliver', 'Paradise Mantle', 'Return to Action', "Veteran's Armaments", 'Molting Snakeskin', 'Heat Shimmer', 'Inspiring Leader', 'Cataclysm', "White Mage's Staff"]) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['Presence of Gond: a criatura encantada vira para criar um Elfo; sem a Aura, perde a habilidade', () => {
    const s = table([on('c', 'elite-vanguard'), worn('Presence of Gond')], [], LIB, LIB);
    const [ability] = given(s, 'c');
    assert.ok(ability);
    const made = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'c', ability.id));
    assert.equal(count(made, 'PLAYER', isToken), 1);
    assert.equal(get(made, 'c')!.tapped, true);
    const off = refreshStatics({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: s.seats.PLAYER.battlefield.filter((p) => p.instanceId !== 'aura') } } });
    assert.equal(given(off, 'c').length, 0);
  }],
  ['Staggering Insight: +1/+1 e compra uma carta ao causar dano de combate', () => {
    const s = table([on('c', 'elite-vanguard'), worn('Staggering Insight')], [], { ...LIB, hand: [] }, LIB);
    assert.equal(duel.arenaGetEffectiveStats(s, get(s, 'c')!).power, 3);
    const hit = settle(duel.arenaResolveCombat(attack(s, 'c')));
    assert.deepEqual([hit.seats.AI_1.life, hit.seats.PLAYER.hand.length], [17, 1]);
  }],
  ['Sunbond: a vida ganha vira marcadores na criatura encantada', () => {
    const s = table([on('c', 'elite-vanguard'), worn('Sunbond'), on('g', 'Staggering Insight', 'PLAYER', { attachedToPermId: 'c' })], [], LIB, LIB);
    const hit = settle(duel.arenaResolveCombat(attack(s, 'c')));
    assert.equal(hit.seats.PLAYER.life - s.seats.PLAYER.life, 3);
    assert.equal(get(hit, 'c')!.counters.plusOne, 3);
  }],
  ['Harmonic Sliver: o fractius que entra traz o gatilho; os que já estavam não', () => {
    const s = table([], [on('m', 'Paradise Mantle', 'AI_1')], LIB, LIB);
    const one = play(s, 'Harmonic Sliver');
    assert.equal(get(one, 'm'), undefined);
    const two = play(table([on('h', 'Harmonic Sliver')], [on('m', 'Paradise Mantle', 'AI_1'), on('n', 'Paradise Mantle', 'AI_1')], LIB, LIB), 'Mindlash Sliver');
    assert.equal(count(two, 'AI_1'), 1);
  }],
  ['Mindlash Sliver: cada fractius pode ser sacrificado', () => {
    const s = table([on('c', 'Mindlash Sliver'), on('h', 'Harmonic Sliver')], [], { ...LIB, hand: [] }, { ...LIB, hand: ['plains#1', 'plains#2'] });
    const [ability] = given(s, 'h');
    const done = settle(duel.arenaActivateCardAbility(s, 'PLAYER', 'h', ability.id));
    assert.equal(get(done, 'h'), undefined);
    assert.equal(done.seats.AI_1.hand.length, 1);
  }],
  ['Paradise Mantle: a criatura equipada faz mana de qualquer cor', () => {
    const s = table([on('c', 'elite-vanguard'), on('m', 'Paradise Mantle', 'PLAYER', { equippedToPermId: 'c' })], [], LIB, LIB);
    assert.equal(duel.manaColorsOf(s, get(s, 'c')!).length, 5);
  }],
  ['Return to Action: a criatura que morre neste turno volta virada', () => {
    const s = play(table([on('c', 'elite-vanguard')], [], LIB, LIB), 'Return to Action', at('PLAYER', 'c'));
    const back = settle(fireScriptEvents(duel.killArenaCreature(s, 'PLAYER', 'c', 'teste')));
    const now = back.seats.PLAYER.battlefield.filter((p) => p.cardId.startsWith('elite-vanguard'));
    assert.deepEqual([now.length, now[0]?.tapped], [1, true]);
  }],
  ['Heat Shimmer: a cópia ataca já e é exilada no fim do turno', () => {
    const s = play(table([on('c', 'serra-angel')], [], LIB, LIB), 'Heat Shimmer', at('PLAYER', 'c'));
    const copy = s.seats.PLAYER.battlefield.find(isToken)!;
    assert.ok(copy && duel.arenaHasKeyword(copy, 'haste'));
    const later = settle(duel.arenaPassTurn(s));
    assert.equal(count(later, 'PLAYER', isToken), 0);
    assert.ok(get(later, 'c'));
  }],
  ['Inspiring Leader: só o comandante passa o bônus das fichas', () => {
    const token = (key: string) => on(key, 'elite-vanguard', 'PLAYER', { isToken: true, tokenName: 'Soldado', tokenPower: 1, tokenToughness: 1 });
    const board = (isCommander: boolean) => table([on('c', 'serra-angel', 'PLAYER', { isCommander }), on('l', 'Inspiring Leader'), token('t')], [], LIB, LIB);
    const power = (s: ArenaDuelState) => duel.arenaGetEffectiveStats(s, get(s, 't')!).power;
    assert.equal(power(board(true)) - power(board(false)), 2);
  }],
  ['Cataclysm: cada um fica com um de cada tipo', () => {
    const mine = [on('a', 'serra-angel'), on('b', 'elite-vanguard'), on('p1', 'plains'), on('p2', 'plains'), on('m', 'Paradise Mantle')];
    const theirs = [on('x', 'serra-angel', 'AI_1'), on('y', 'elite-vanguard', 'AI_1'), on('q1', 'plains', 'AI_1'), on('q2', 'plains', 'AI_1')];
    const s = settle(play(table(mine, theirs, LIB, LIB), 'Cataclysm'));
    assert.deepEqual([count(s, 'PLAYER'), count(s, 'AI_1')], [3, 2]);
    assert.ok(get(s, 'x'), 'o oponente fica com o melhor');
  }],
  ["White Mage's Staff: a criatura equipada vira Clérigo e ganha vida ao atacar", () => {
    const s = table([on('c', 'elite-vanguard'), on('m', "White Mage's Staff", 'PLAYER', { equippedToPermId: 'c' })], [], LIB, LIB);
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', get(s, 'c')!, { types: [], subtypes: ['Cleric'] }));
    assert.equal(attack(s, 'c').seats.PLAYER.life - s.seats.PLAYER.life, 1);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL ${name}\n     ${(err as Error).stack?.split('\n').slice(0, 5).join('\n     ')}`);
  }
}
console.log(`${tests.length - failed}/${tests.length}`);
if (failed > 0) process.exit(1);
