// Salas: uma porta por vez, a outra destrancada depois, e o que está atrás de porta trancada não conta.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaTarget } from '../arenaDuel';
import { arenaExecuteSingleAiStep, arenaPushSpellToStackSmart } from '../arenaAutomation';
import { openDoors } from '../cardFaces';
import { isCardComplete } from '../cardIntake';
import { CARDS_BY_ID } from '../catalog';
import { isRoomCard } from '../mtgAdvancedMechanics';
import { at, count, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table } from './helpers/realCards';
import { NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const room = (s: ArenaDuelState, sid: 'PLAYER' | 'AI_1' = 'PLAYER') => s.seats[sid].battlefield.find((p) => isRoomCard(CARDS_BY_ID.get(p.cardId)!))!;
const doors = (s: ArenaDuelState) => openDoors(room(s).cardId);
/** O jogador aponta cada gatilho para o alvo pedido. */
const aim = (s: ArenaDuelState, target?: ArenaTarget) => {
  const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
  return settle(choice && target ? duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets.find((t) => t.permanentId === target.permanentId)!) : s);
};
const left = (s: ArenaDuelState, name: string, target?: ArenaTarget) => {
  const h = hand(s, name);
  const cast = duel.arenaPushSpellToStack(h, 'PLAYER', h.seats.PLAYER.hand[0]);
  assert.equal(cast.stack.length, 1, cast.log.at(-1));
  return aim(duel.arenaResolveTopOfStack(cast), target);
};
const right = (s: ArenaDuelState, name: string, target?: ArenaTarget) => {
  const h = hand(s, name);
  const option = duel.getHandPlays(h, 'PLAYER', h.seats.PLAYER.hand[0]).find((p) => /Outra porta/.test(p.label));
  assert.ok(option, `sem a outra porta: ${name}`);
  return aim(duel.arenaResolveTopOfStack(duel.arenaUseHandPlay(h, 'PLAYER', h.seats.PLAYER.hand[0], option)), target);
};
const unlock = (s: ArenaDuelState, target?: ArenaTarget) => {
  const next = duel.arenaUnlockRoom(s, 'PLAYER', room(s).instanceId);
  assert.notEqual(next, s, 'não destrancou');
  return aim(next, target);
};

const tests: Array<[string, () => void]> = [
  ['Só a porta conjurada abre; a outra custa o preço dela', () => {
    const s = left(table([], [on('w', LION, 'AI_1')], DECK), 'Glassworks // Shattered Yard', at('AI_1', 'w'));
    assert.deepEqual([doors(s), get(s, 'w')], [1, undefined]);
    assert.deepEqual(duel.lockedDoors(room(s).cardId).map((d) => [d.door, d.cost]), [[2, '{4}{R}']]);
    const poor = seat(s, 'PLAYER', { manaPool: { ...NO_MANA, C: 4 } });
    assert.equal(duel.arenaUnlockRoom(poor, 'PLAYER', room(s).instanceId), poor, 'sem mana não abre');
    const open = unlock(seat(s, 'PLAYER', { manaPool: { ...NO_MANA, C: 4, R: 1 } }));
    assert.deepEqual([doors(open), Object.values(open.seats.PLAYER.manaPool).reduce((a, b) => a + b, 0)], [3, 0]);
    assert.equal(duel.arenaUnlockRoom(open, 'PLAYER', room(open).instanceId), open, 'já está toda aberta');
  }],
  ['O fim do turno de Shattered Yard só vale com a porta aberta', () => {
    const base = left(table([], [on('w', LION, 'AI_1')], DECK, { life: 20, ...DECK }), 'Glassworks // Shattered Yard', at('AI_1', 'w'));
    const end = (s: ArenaDuelState) => resolve(duel.arenaBeginEndStep({ ...s, phase: 'MAIN_2' })).seats.AI_1.life;
    assert.deepEqual([end(base), end(unlock(base))], [20, 19]);
  }],
  ['Destrancar dispara o gatilho da porta certa, uma vez', () => {
    const attic = right(table([], [], { life: 20, ...DECK }), "Derelict Attic // Widow's Walk");
    assert.deepEqual([doors(attic), attic.seats.PLAYER.life, attic.seats.PLAYER.hand.length], [2, 20, 0]);
    const both = unlock(attic);
    assert.deepEqual([doors(both), both.seats.PLAYER.life, both.seats.PLAYER.hand.length], [3, 18, 2]);
    const entry = left(table([on('l', LION)], [], DECK), 'Grand Entryway // Elegant Rotunda');
    assert.equal(count(entry, 'PLAYER', isToken), 1);
    const rotunda = unlock(entry, at('PLAYER', 'l'));
    assert.deepEqual([count(rotunda, 'PLAYER', isToken), get(rotunda, 'l')!.counters.plusOne], [1, 1]);
    const hall = unlock(left(table([], [], { ...DECK, graveyard: [LION, 'serra-angel', 'shock'] }), 'Funeral Room // Awakening Hall'));
    assert.deepEqual(hall.seats.PLAYER.graveyard, ['shock']);
  }],
  ['Efeito contínuo só atrás de porta aberta', () => {
    const s = left(table([on('l', LION)], [], DECK), 'Restricted Office // Lecture Hall');
    const safe = (x: ArenaDuelState) => duel.arenaHasKeyword(get(x, 'l')!, 'hexproof');
    assert.deepEqual([safe(s), safe(unlock(s))], [false, true]);
  }],
  ['Posta em campo sem conjurar entra toda trancada, e cada porta pode ser aberta', () => {
    const put = duel.putCardOntoBattlefield(table([], [], { life: 20, ...DECK }), 'PLAYER', id("Derelict Attic // Widow's Walk"));
    assert.deepEqual([doors(put), duel.lockedDoors(room(put).cardId).length, put.seats.PLAYER.hand.length], [0, 2, 0]);
    const second = settle(duel.arenaUnlockRoom(put, 'PLAYER', room(put).instanceId, 2));
    assert.deepEqual([doors(second), second.seats.PLAYER.hand.length], [2, 0]);
  }],
  ['Fora do campo volta a ser a carta inteira', () => {
    const name = 'Unholy Annex // Ritual Chamber';
    const s = unlock(left(table([], [], DECK), name));
    assert.equal(count(s, 'PLAYER', isToken), 1);
    const gone = play(s, 'Cyclonic Rift', at('PLAYER', room(s).instanceId), 'AI_1');
    assert.deepEqual(gone.seats.PLAYER.hand, [id(name)]);
  }],
  ['Fantasmagórico conta a Sala toda aberta; Rampaging Soulrager conta as portas', () => {
    const base = table([on('d', 'Dashing Bloodsucker'), on('r', 'Rampaging Soulrager')], [], DECK);
    const power = (s: ArenaDuelState, key: string) => duel.arenaGetEffectiveStats(s, get(s, key)!).power;
    const was = [power(base, 'd'), power(base, 'r')];
    const one = left(base, "Derelict Attic // Widow's Walk");
    assert.deepEqual([power(one, 'd') - was[0], power(one, 'r') - was[1]], [2, 0], 'entrou um encantamento');
    const two = unlock(one);
    assert.deepEqual([power(two, 'd') - was[0], power(two, 'r') - was[1]], [4, 3]);
  }],
  ['Central Elevator busca Sala de outro nome; Rickety Gazebo devolve permanentes trituradas', () => {
    const lift = 'Central Elevator // Promising Stairs';
    const s = left(table([], [], { deck: [id(lift), 'plains', id('Glassworks // Shattered Yard'), 'plains'] }), lift);
    assert.deepEqual(s.seats.PLAYER.hand, [id('Glassworks // Shattered Yard')]);
    const g = unlock(left(table([], [], { deck: [LION, 'shock', 'forest', 'shock', 'plains'] }), 'Greenhouse // Rickety Gazebo'));
    assert.deepEqual([g.seats.PLAYER.hand.length, g.seats.PLAYER.deck.length], [2, 1]);
    assert.ok(!g.seats.PLAYER.hand.some((h) => h.startsWith('shock')));
  }],
  ['Os terrenos pagam sozinhos a conjuração e a porta', () => {
    const lands = Array.from({ length: 5 }, (_, i) => on(`m${i}`, 'mountain'));
    const base = seat(hand(table(lands, [on('w', LION, 'AI_1')], DECK), 'Glassworks // Shattered Yard'), 'PLAYER', { manaPool: NO_MANA });
    const cast = arenaPushSpellToStackSmart(base, 'PLAYER', base.seats.PLAYER.hand[0]);
    assert.equal(cast.stack.length, 1, cast.log.at(-1));
    assert.equal(cast.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 3);
    const s = seat(aim(duel.arenaResolveTopOfStack(cast), at('AI_1', 'w')), 'PLAYER', { battlefield: [...lands, room(aim(duel.arenaResolveTopOfStack(cast), at('AI_1', 'w')))] });
    assert.equal(doors(unlock(s)), 3);
  }],
  ['O computador abre a outra porta quando sobra mana', () => {
    const base = duel.putCardOntoBattlefield(table([], [], DECK, DECK), 'AI_1', id("Derelict Attic // Widow's Walk"));
    const turn: ArenaDuelState = { ...base, activeSeatId: 'AI_1', phase: 'MAIN_1' };
    const step = arenaExecuteSingleAiStep(turn, 'DECLARE_ATTACK', 0, 'NORMAL' as never);
    assert.ok((openDoors(room(step.nextState, 'AI_1').cardId) ?? 0) > 0, step.actionLabel ?? undefined);
  }],
  ['Cogumelo não é Sala; as Salas lidas por inteiro podem ser distribuídas', () => {
    assert.ok(!isRoomCard({ ...CARDS_BY_ID.get(LION)!, name: 'Mushroom' }));
    for (const name of ['Glassworks // Shattered Yard', 'Unholy Annex // Ritual Chamber', 'Experimental Lab // Staff Room', 'Bottomless Pool // Locker Room', 'Roaring Furnace // Steaming Sauna']) assert.ok(isCardComplete(CARDS_BY_ID.get(id(name))!), name);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`✘ ${name}\n${err instanceof Error ? err.stack?.split('\n').slice(0, 16).join('\n') : err}`);
  }
}
if (failed > 0) process.exit(1);
