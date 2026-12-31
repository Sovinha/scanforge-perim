// Falhas vistas em duelos reais: dano como se não tivesse sido bloqueada, Devorar e a ficha do Splintering Wind.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { arenaAiRespondToStack } from '../arenaAutomation';
import { getCanonicalCardData } from '../cardCanonical';
import expanded from '../../data/cards.expanded.json';
import { polishPortuguese } from '../../../scripts/portuguesePolish';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, get, id, isToken, LION, on, play, resolve, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const plus = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.find((p) => p.cardId === id(name))?.counters.plusOne;
/** Ataca, é bloqueada e responde (0 = em quem atacou, 1 = nos bloqueadores); depois o dano. */
const fight = (s: ArenaDuelState, answer: number, attacker = 'a', blocker = 'b') => {
  const declared = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, [attacker], 'AI_1');
  const blocked = duel.arenaAssignBlockers(declared, [{ blockerId: blocker, attackerId: attacker }]);
  assert.ok(duel.arenaAsksBeforeDamage(blocked, 'PLAYER'), 'a pergunta espera na pilha');
  const asked = resolve(blocked);
  assert.ok(asked.pendingHandReveal, 'pergunta ao jogador');
  return resolve(duel.arenaResolveCombat(settle(asked, answer)));
};

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['Tornado Elemental', 'Thorn Elemental', 'Rhox', 'Lone Wolf', 'Siege Behemoth', 'Proud Wildbonder', 'Indomitable Might', 'Garruk, Savage Herald', 'Mycoloth', 'Thromok the Insatiable', 'Skullmulcher', 'Hellkite Hatchling', 'Caprichrome', 'Splintering Wind']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['Rhox bloqueada: todo o dano no jogador, e o bloqueador causa o dele', () => {
    const s = table([on('a', 'Rhox')], [on('b', LION, 'AI_1')], {}, { life: 20 });
    const face = fight(s, 0);
    assert.equal(face.seats.AI_1.life, 15);
    assert.ok(get(face, 'b'), 'o bloqueador não recebe nada');
    assert.equal(get(face, 'a')!.damageMarked, 2);
  }],
  ['Rhox bloqueada: escolhendo os bloqueadores, o dano é o normal', () => {
    const s = fight(table([on('a', 'Rhox')], [on('b', LION, 'AI_1')], {}, { life: 20 }), 1);
    assert.equal(s.seats.AI_1.life, 20);
    assert.equal(get(s, 'b'), undefined);
  }],
  ['Quem dá a habilidade às outras: Siege Behemoth atacando, Proud Wildbonder e Indomitable Might', () => {
    const worn = settle(play(table([on('a', LION)], [on('b', LION, 'AI_1')], {}, { life: 20 }), 'Indomitable Might', at('PLAYER', 'a')));
    assert.equal(fight(worn, 0).seats.AI_1.life, 15, '2/1 com +3/+3');
    const team = table([on('a', LION), on('s', 'Siege Behemoth')], [on('b', LION, 'AI_1')], {}, { life: 20 });
    const declared = duel.arenaDeclareAttackers({ ...team, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'AI_1');
    assert.equal(duel.arenaAsksBeforeDamage(duel.arenaAssignBlockers(declared, [{ blockerId: 'b', attackerId: 'a' }]), 'PLAYER'), false, 'o Behemoth não está atacando');
  }],
  ['O computador também passa pelo bloqueador fraco', () => {
    const base = table([on('b', LION)], [on('a', 'Rhox', 'AI_1')], { life: 20 });
    const s = duel.arenaDeclareAttackers({ ...base, activeSeatId: 'AI_1', phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'PLAYER');
    const after = resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(s, [{ blockerId: 'b', attackerId: 'a' }])));
    assert.equal(after.seats.PLAYER.life, 15);
  }],
  ['Mycoloth: escolhe o que devorar, entra com os marcadores e cria Saprófitas', () => {
    const start = table([on('x', LION), on('y', LION)], [], DECK, DECK);
    const s = settle(play(start, 'Mycoloth'), 0, 0);
    assert.equal(plus(s, 'Mycoloth'), 4);
    assert.equal(count(s, 'PLAYER'), 1);
    assert.equal(s.seats.PLAYER.graveyard.length, 2);
    const one = settle(play(start, 'Mycoloth'), 0, 1);
    assert.equal(plus(one, 'Mycoloth'), 2);
    const none = settle(play(start, 'Mycoloth'), 2);
    assert.equal(plus(none, 'Mycoloth'), 0);
    assert.equal(count(none, 'PLAYER'), 3);
    let turn = settle(duel.arenaEndTurn({ ...s, phase: 'MAIN_2' }));
    turn = settle(duel.arenaEndTurn({ ...turn, phase: 'MAIN_2' }));
    assert.equal(count(turn, 'PLAYER', isToken), 4);
  }],
  ['Thromok 0/0: espera a escolha e entra com N marcadores para cada um dos N', () => {
    const start = table([on('x', LION), on('y', LION), on('z', LION)]);
    assert.equal(plus(settle(play(start, 'Thromok the Insatiable'), 0, 0, 0), 'Thromok the Insatiable'), 9);
    assert.equal(plus(settle(play(start, 'Thromok the Insatiable'), 3), 'Thromok the Insatiable'), undefined, 'sem devorar, morre');
  }],
  ['Skullmulcher compra por criatura devorada; Hatchling voa só se devorou', () => {
    const start = table([on('x', LION), on('y', LION)], [], DECK);
    assert.equal(settle(play(start, 'Skullmulcher'), 0, 0).seats.PLAYER.hand.length - start.seats.PLAYER.hand.length, 2);
    const flies = (s: ArenaDuelState) => duel.arenaHasKeyword(s.seats.PLAYER.battlefield.find((p) => p.cardId === id('Hellkite Hatchling'))!, 'flying');
    assert.equal(flies(settle(play(start, 'Hellkite Hatchling'), 0, 1)), true);
    assert.equal(flies(settle(play(start, 'Hellkite Hatchling'), 2)), false);
  }],
  ['Caprichrome só devora artefatos', () => {
    const s = settle(play(table([on('x', LION), on('y', 'sol-ring')]), 'Caprichrome'), 0);
    assert.equal(plus(s, 'Caprichrome'), 1);
    assert.ok(get(s, 'x'));
  }],
  ['O computador devora só o que vale menos que os marcadores', () => {
    const start = { ...table([], [on('x', LION, 'AI_1'), on('y', 'Rhox', 'AI_1')]), activeSeatId: 'AI_1' as const };
    const s = settle(play(start, 'Mycoloth', undefined, 'AI_1'));
    assert.equal(plus(s, 'Mycoloth', 'AI_1'), 2);
    assert.ok(get(s, 'y'));
  }],
  ['Splintering Wind: 1 de dano, ficha voadora com manutenção, e 1 de dano quando ela sai', () => {
    const start = table([on('w', 'Splintering Wind'), on('x', LION)], [on('b', LION, 'AI_1')], { life: 20, ...DECK }, DECK);
    const [ability] = parseCardActivatedAbilities(CARDS_BY_ID.get(id('Splintering Wind'))!);
    const s = settle(duel.arenaActivateCardAbility(start, 'PLAYER', 'w', ability.id, at('AI_1', 'b')));
    assert.equal(get(s, 'b'), undefined);
    const token = s.seats.PLAYER.battlefield.find((p) => p.isToken)!;
    assert.ok(duel.arenaHasKeyword(token, 'flying'));
    const dead = resolve(cast(s, 'Lightning Bolt', at('PLAYER', token.instanceId)));
    assert.equal(count(dead, 'PLAYER', isToken), 0);
    assert.equal(dead.seats.PLAYER.life, 19);
    assert.equal(get(dead, 'x'), undefined, 'cada criatura sua recebe 1');
  }],
  ["Veto de Dovin: o rival vira só {W}{U}, mesmo com quatro Planícies antes da Ilha", () => {
    const lands = ['plains', 'plains', 'plains', 'plains', 'island', 'island'].map((name, i) => on(`t${i}`, name, 'AI_1'));
    const empty = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    const base = table([], lands, {}, { hand: ['supreme-decree-azorius#v'], manaPool: empty });
    const s = arenaAiRespondToStack(cast(base, 'Divination'));
    assert.equal(s.stack.length, 2, 'respondeu');
    assert.equal(count(s, 'AI_1', (p) => p.tapped), 2);
    assert.equal(CARDS_BY_ID.get('supreme-decree-azorius')!.name, 'Veto de Dovin');
  }],
  ['Pagar um custo não vira terrenos à toa', () => {
    const lands = ['plains', 'plains', 'plains', 'island'].map((name, i) => on(`t${i}`, name));
    const s = table(lands, [], { manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } });
    assert.equal(count(duel.coverCost(s, 'PLAYER', duel.makeCostStub('teste', '{U}'))!, 'PLAYER', (p) => p.tapped), 1);
    assert.equal(duel.coverCost(s, 'PLAYER', duel.makeCostStub('teste', '{B}')), null);
  }],
  ['O catálogo escrito à mão tem o custo oficial', () => {
    for (const card of expanded) {
      const official = getCanonicalCardData(card.id)?.manaCost;
      if (official) assert.equal(card.manaCost, official, card.id);
    }
  }],
  ['O registro conta o dano antes da morte', () => {
    const { log } = settle(play(table([], [on('b', 'serra-angel', 'AI_1')]), 'Tornado Elemental'));
    const hit = log.findIndex((l) => l.includes('6 de dano em Anjo de Serra'));
    const died = log.findIndex((l) => l.startsWith('☠️ Anjo de Serra'));
    assert.ok(hit >= 0 && hit < died);
  }],
  ['Fichas em português na ordem certa', () => {
    assert.equal(polishPortuguese('x', 'Verde 1/1 Splinter ficha de criatura.'), 'Crie uma ficha de criatura Splinter verde 1/1.');
    assert.equal(polishPortuguese('x', 'crie uma ficha de criatura Ally branca 1/1.'), 'crie uma ficha de criatura Aliado branca 1/1.');
    assert.equal(polishPortuguese('x', 'uma ou Klingons alvo e/ou Guerreiros que você controla ganham voar.'), 'um ou dois Klingons e/ou Guerreiros alvo que você controla ganham voar.');
    assert.equal(polishPortuguese('x', 'Vire uma ou duas criaturas alvo.'), 'Vire uma ou duas criaturas alvo.');
    assert.equal(polishPortuguese('Mighty Emergence', 'você pode colocar dois marcadores +1/+1.'), 'você pode colocar dois marcadores +1/+1 nela.');
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`✘ ${name}\n${err instanceof Error ? err.stack?.split('\n').slice(0, 9).join('\n') : err}`);
  }
}
if (failed > 0) process.exit(1);
