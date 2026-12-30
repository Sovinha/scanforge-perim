// Palavras-chave e restrições, cada uma com uma carta real e o texto oficial dela.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import { emptyCounters } from '../arenaDuel';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { NO_MANA, withSeed } from './helpers/duelTrace';
import { LION, at, cast, face, get, hand, id, on, play, resolve, seat, settle, table } from './helpers/realCards';

const LIB = { deck: Array.from({ length: 30 }, () => 'plains') };
const attack = (s: ArenaDuelState, ...ids: string[]) => settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ids, 'AI_1'));
const block = (s: ArenaDuelState, ...pairs: Array<[string, string]>) => resolve(duel.arenaAssignBlockers(s, pairs.map(([blockerId, attackerId]) => ({ blockerId, attackerId }))));
const stats = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key)!);
  return [power, toughness];
};
/** Passa a vez dos dois e responde às perguntas do jogador na ordem dada. */
const round = (s: ArenaDuelState, ...picks: number[]) => settle(duel.arenaPassTurn(settle(duel.arenaPassTurn(s))), ...picks);
const time = (n: number) => ({ ...emptyCounters(), charge: n });
const only = (s: ArenaDuelState, sid: SeatId, what: (p: ArenaPermanent) => boolean) => s.seats[sid].battlefield.find(what);

const tests: Array<[string, () => void]> = [
  ['Nenhuma carta deste arquivo tem texto por fazer', () => {
    for (const name of ['Gideon, Ally of Zendikar', 'Albino Troll', 'Searing Touch', 'Waterknot', 'Craw Giant', 'Lightning Mare', 'Quasiduplicate', 'Soultether Golem', "Lawmage's Binding", 'Loyal Pegasus']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['Gideon, Aliado de Zendikar: +1 vira 5/5, o jogo espera o ataque e ele não perde nada com o dano', () => {
    const gideon = on('g', 'Gideon, Ally of Zendikar', 'PLAYER', { counters: { ...emptyCounters(), loyalty: 4 } });
    const start = table([gideon], [on('b', 'serra-angel', 'AI_1')], { ...LIB, hand: [], manaPool: NO_MANA }, LIB);
    const s = resolve(duel.arenaActivateLoyalty(start, 'PLAYER', 'g', 'ABILITY:0'));
    assert.deepEqual([get(s, 'g')!.counters.loyalty, ...stats(s, 'g')], [5, 5, 5]);
    assert.ok(duel.arenaCanAttack(get(s, 'g')!, s));
    let t = s;
    for (let i = 0; i < 6 && t.phase !== 'COMBAT_DECLARE_ATTACKERS' && t.phase !== 'MAIN_2'; i += 1) t = auto.arenaSmartAutoStep(t, { ...auto.DEFAULT_AUTOMATION_PREFS, autoPassTurn: false, holdPriority: false });
    assert.equal(t.phase === 'MAIN_2', false, 'o combate não pode ser pulado');
    const hit = duel.arenaResolveCombat(attack(s, 'g'));
    assert.equal(hit.seats.AI_1.life, 15);
    const met = duel.arenaResolveCombat(block(attack(s, 'g'), ['b', 'g']));
    assert.equal(get(met, 'g')!.counters.loyalty, 5, 'todo o dano nele é prevenido');
    assert.equal(get(met, 'b'), undefined);
    const later = round(s);
    assert.equal(duel.arenaCanAttack(get(later, 'g')!, later), false, 'acaba no fim do turno');
  }],
  ['Eco: cobra uma vez só, e sem pagar a criatura é sacrificada', () => {
    const mountains = ['a', 'b', 'c'].map((k) => on(k, 'forest'));
    const s = table([on('t', 'Albino Troll'), ...mountains], [], LIB, LIB);
    const paid = round(s, 0);
    assert.ok(get(paid, 't'));
    assert.equal(['a', 'b', 'c'].filter((k) => get(paid, k)!.tapped).length, 2);
    const next = round(paid);
    assert.ok(get(next, 't'));
    assert.equal(next.pendingHandReveal ?? null, null);
    assert.equal(get(round(s, 1), 't'), undefined);
  }],
  ['Manutenção cumulativa sobe a cada turno', () => {
    const lands = ['a', 'b', 'c'].map((k) => on(k, 'plains'));
    let s = table([on('u', 'Revered Unicorn'), ...lands], [], LIB, LIB);
    for (const n of [1, 2]) {
      s = round(s, 0);
      assert.equal(lands.filter((l) => get(s, l.instanceId)!.tapped).length, n);
    }
    assert.equal(get(s, 'u')!.counters.charge, 2);
    assert.equal(get(round(s, 1), 'u'), undefined);
  }],
  ['Desaparecer e Desvanecer contam os turnos certos', () => {
    let s = table([on('g', 'Soultether Golem', 'PLAYER', { counters: time(1) })], [], LIB, LIB);
    s = round(s);
    assert.equal(get(s, 'g'), undefined, 'o último marcador saiu');
    let f = table([on('p', 'Phyrexian Prowler', 'PLAYER', { counters: time(1) })], [], LIB, LIB);
    f = round(f);
    assert.ok(get(f, 'p'), 'com o último marcador ainda fica um turno');
    assert.equal(get(round(f), 'p'), undefined);
    const entered = play(table([], [], LIB, LIB), 'Phyrexian Prowler');
    assert.equal(only(entered, 'PLAYER', (p) => p.cardId.includes(id('Phyrexian Prowler')))!.counters.charge, 3);
  }],
  ['Sede de sangue só depois de dano no rival', () => {
    const size = (s: ArenaDuelState) => only(s, 'PLAYER', (p) => p.cardId.includes(id('Carnage Wurm')))!.counters.plusOne;
    assert.equal(size(play(table([]), 'Carnage Wurm')), 0);
    assert.equal(size(play(play(table([]), 'shock', face('AI_1')), 'Carnage Wurm')), 3);
  }],
  ['Flanquear e Fúria (Rampage) contra os bloqueadores', () => {
    const s = block(attack(table([on('k', 'Burning Shield Askari')], [on('l', 'serra-angel', 'AI_1'), on('q', 'Burning Shield Askari', 'AI_1')]), 'k'), ['l', 'k'], ['q', 'k']);
    assert.deepEqual(stats(s, 'l'), [3, 3]);
    assert.deepEqual(stats(s, 'q'), [2, 2], 'quem também flanqueia não encolhe');
    const giant = (n: number) => stats(block(attack(table([on('c', 'Craw Giant')], ['x', 'y', 'z'].map((k) => on(k, LION, 'AI_1'))), 'c'), ...(['x', 'y', 'z'].slice(0, n).map((k) => [k, 'c']) as Array<[string, string]>)), 'c');
    assert.deepEqual([giant(1), giant(3)], [[6, 4], [10, 8]]);
  }],
  ['Destronar: só contra quem tem mais vida', () => {
    const grown = (life: number) => get(attack(table([on('c', "Grenzo's Cutthroat")], [], {}, { life }), 'c'), 'c')!.counters.plusOne;
    assert.deepEqual([grown(20), grown(19)], [1, 0]);
  }],
  ['Provocar e Isca obrigam o bloqueio', () => {
    const p = block(attack(table([on('c', 'Crested Craghorn')], [on('l', LION, 'AI_1', { tapped: true })]), 'c'));
    assert.deepEqual(p.combat.blockers, [{ attackerId: 'c', blockerId: 'l' }]);
    const lured = table([on('m', LION), on('n', LION), on('a', 'Lure', 'PLAYER', { attachedToPermId: 'm' })], [on('x', LION, 'AI_1'), on('y', LION, 'AI_1')]);
    const s = block(attack(lured, 'm', 'n'), ['x', 'n']);
    assert.deepEqual(s.combat.blockers.map((b) => b.attackerId), ['m', 'm']);
  }],
  ['Não desvira: a própria carta e a encantada', () => {
    const s = round(table([on('c', 'Slumbering Cerberus', 'PLAYER', { tapped: true }), on('m', LION, 'PLAYER', { tapped: true })], [], LIB, LIB));
    assert.deepEqual([get(s, 'c')!.tapped, get(s, 'm')!.tapped], [true, false]);
    const w = play(table([], [on('f', LION, 'AI_1')], LIB, LIB), 'Waterknot', at('AI_1', 'f'));
    assert.equal(get(w, 'f')!.tapped, true);
    assert.equal(get(settle(duel.arenaPassTurn(w)), 'f')!.tapped, true);
  }],
  ['Quem pode bloquear: cor, três criaturas, e atacar só quem tem Ilha', () => {
    const mare = table([on('m', 'Lightning Mare')], [on('w', LION, 'AI_1')]);
    assert.equal(duel.arenaCanBlock(get(mare, 'w')!, get(mare, 'm')!, mare), true);
    const blue = table([on('m', 'Lightning Mare')], [on('b', 'Quasiduplicate', 'AI_1', { isCreatureForever: true, basePower: 1, baseToughness: 1 })]);
    assert.equal(duel.arenaCanBlock(get(blue, 'b')!, get(blue, 'm')!, blue), false);
    const troll = (n: number) => block(attack(table([on('t', 'Troll of Khazad-dûm')], ['x', 'y', 'z'].map((k) => on(k, LION, 'AI_1'))), 't'), ...(['x', 'y', 'z'].slice(0, n).map((k) => [k, 't']) as Array<[string, string]>)).combat.blockers.length;
    assert.deepEqual([troll(2), troll(3)], [0, 3]);
    const sea = (land: string) => { const s = table([on('g', 'Ethereal Whiskergill')], [on('i', land, 'AI_1')]); return duel.arenaCanAttack(get(s, 'g')!, s); };
    assert.deepEqual([sea('island'), sea('swamp')], [true, false]);
    const alone = table([on('p', 'Loyal Pegasus'), on('l', LION)]);
    assert.deepEqual([attack(alone, 'p').combat.attackers, attack(alone, 'p', 'l').combat.attackers.length], [[], 2]);
  }],
  ['Libertar: com o marcador não bloqueia', () => {
    const made = (answer: number) => settle(cast(table([]), 'Grim Roustabout'), answer).seats.PLAYER.battlefield[0];
    assert.deepEqual([made(0).counters.plusOne, made(1).counters.plusOne], [1, 0]);
    const foe = table([on('r', 'Grim Roustabout', 'PLAYER', { counters: { ...emptyCounters(), plusOne: 1 } }), on('s', 'Grim Roustabout')], [on('a', LION, 'AI_1')]);
    assert.deepEqual(['r', 's'].map((k) => duel.arenaCanBlock(get(foe, k)!, get(foe, 'a')!, foe)), [false, true]);
  }],
  ['Recompra: paga a mais e a mágica volta para a mão', () => {
    const s = hand(table([]), 'Searing Touch');
    const plays = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]);
    const back = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], plays.find((p) => p.kind === 'KICKER')!, face('AI_1')));
    assert.deepEqual([back.seats.AI_1.life, back.seats.PLAYER.hand.length, back.seats.PLAYER.graveyard.length], [19, 1, 0]);
    const gone = play(table([]), 'Searing Touch', face('AI_1'));
    assert.deepEqual([gone.seats.PLAYER.hand.length, gone.seats.PLAYER.graveyard.length], [0, 1]);
  }],
  ['Retraçar e Partida Rápida saem do cemitério descartando carta', () => {
    const yard = (name: string, ...held: string[]) => hand(seat(table([on('m', LION)], [], LIB), 'PLAYER', { graveyard: [id(name)] }), ...held);
    const loop = duel.arenaCastFromGraveyard(yard('Decaying Time Loop', 'plains', 'shock'), 'PLAYER', 0, 'ESCAPE');
    assert.equal(loop.stack.length, 1);
    assert.deepEqual(loop.seats.PLAYER.hand.map((h) => h.split('#')[0]), ['shock'], 'descarta o terreno');
    assert.equal(duel.arenaCastFromGraveyard(yard('Decaying Time Loop', 'shock'), 'PLAYER', 0, 'ESCAPE').stack.length, 0);
    const twin = settle(duel.arenaCastFromGraveyard(yard('Quasiduplicate', 'shock'), 'PLAYER', 0, 'FLASHBACK', at('PLAYER', 'm')));
    assert.deepEqual([twin.seats.PLAYER.battlefield.length, twin.seats.PLAYER.exile.includes(id('Quasiduplicate')), twin.seats.PLAYER.hand.length], [2, true, 0]);
  }],
  ['Crime, alvo em criatura, monstruosa e morta por ela', () => {
    const c = play(table([on('r', 'Rattleback Apothecary'), on('m', LION)], [], LIB), 'shock', face('AI_1'));
    assert.ok(duel.arenaHasKeyword(get(c, 'm')!, 'menace') || duel.arenaHasKeyword(get(c, 'm')!, 'lifelink') || c.pendingHandReveal || c.pendingScript, 'o crime dispara');
    const own = play(table([on('r', 'Rattleback Apothecary'), on('m', LION)], [], LIB), 'shock', face('PLAYER'));
    assert.equal(own.log.some((l) => /Rattleback/.test(l)), false, 'mirar em si não é crime');
    const w = play(table([on('l', 'Lecturing Scornmage')], [on('f', LION, 'AI_1')]), 'shock', at('AI_1', 'f'));
    assert.equal(get(w, 'l')!.counters.plusOne, 1);
    assert.equal(get(play(table([on('l', 'Lecturing Scornmage')]), 'shock', face('AI_1')), 'l')!.counters.plusOne, 0);
    const g = resolve(duel.arenaResolveCombat(block(attack(table([on('a', 'Abattoir Ghoul')], [on('f', LION, 'AI_1')]), 'a'), ['f', 'a'])));
    assert.deepEqual([get(g, 'f'), g.seats.PLAYER.life], [undefined, 21]);
  }],
  ['Aura que tira ataque, bloqueio e habilidades; equipamento só no seu turno', () => {
    const s = play(table([], [on('t', 'Albino Troll', 'AI_1')]), "Lawmage's Binding", at('AI_1', 't'));
    const troll = get(s, 't')!;
    assert.equal(duel.arenaCanAttack(troll, s), false);
    assert.ok(Object.values(troll.attachedGrants ?? {}).some((g) => g.keywords.includes('No Abilities')));
    const j = table([on('m', LION), on('j', 'Javelin of Lightning', 'PLAYER', { equippedToPermId: 'm' })]);
    assert.deepEqual([stats(j, 'm')[0], duel.arenaHasKeyword(get(j, 'm')!, 'first strike')], [4, true]);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    withSeed(7, run);
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(error as Error).stack!.split('\n').filter((l) => !/node:/.test(l)).slice(0, 12).join('\n   ')}`);
  }
}
console.log(failed === 0 ? `\n✔ ${tests.length} testes de palavras-chave` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
