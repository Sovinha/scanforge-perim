// Predizer, Milagre, Harmonizar, Eternizar, Eminência, cartas que valem no cemitério e habilidades com desconto.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaTarget } from '../arenaDuel';
import { getZoneAbilities, parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { NO_MANA } from './helpers/duelTrace';
import { LION, at, cast, count, get, hand, id, isToken, on, play, seat, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const stats = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key)!);
  return [power, toughness];
};
/** O alvo é escolhido sozinho aqui: conta o dano em qualquer um dos dois. */
const life = (s: ArenaDuelState) => s.seats.AI_1.life + s.seats.PLAYER.life;
const use = (s: ArenaDuelState, kind: duel.HandPlay['kind'], target?: ArenaTarget) => {
  const held = s.seats.PLAYER.hand[0];
  const play1 = duel.getHandPlays(s, 'PLAYER', held).find((p) => p.kind === kind);
  assert.ok(play1, `sem a opção ${kind}`);
  return duel.arenaUseHandPlay(s, 'PLAYER', held, play1, target);
};

const tests: Array<[string, () => void]> = [
  ['Nenhuma carta deste arquivo tem texto por fazer', () => {
    for (const name of ['Harness Infinity', 'Champion of Wits', 'Wild Ride', 'Thunderous Wrath', 'Saw It Coming', 'Dual Strike', 'Dwarven Reinforcements', 'Anger', 'The Ur-Dragon', 'Edgar Markov', 'Sanctum of Tranquil Light']) {
      assert.deepEqual(getUnplayedText(card(name)), [], name);
    }
  }],
  ['Harness Infinity: a mão e o cemitério trocam de lugar e a mágica é exilada', () => {
    const s = play(table([], [], { graveyard: [LION, 'forest'], hand: ['plains#a'] }), 'Harness Infinity');
    assert.deepEqual(s.seats.PLAYER.hand.map((h) => h.split('#')[0]).sort(), [LION, 'forest'].sort());
    assert.deepEqual(s.seats.PLAYER.graveyard, ['plains']);
    assert.ok(s.seats.PLAYER.exile.includes(id('Harness Infinity')));
  }],
  ['Predizer: paga 2, espera o turno passar e depois custa menos', () => {
    const start = hand(table([], [], DECK, DECK), 'Dwarven Reinforcements');
    let s = use(start, 'FORETELL');
    assert.equal(s.seats.PLAYER.hand.length, 0);
    assert.equal(s.seats.PLAYER.foretold?.length, 1);
    s = settle(duel.arenaEndTurn(s));
    const held = s.seats.PLAYER.hand.find((h) => h.includes('~ft'))!;
    assert.ok(held, 'a carta espera ao lado da mão');
    assert.equal(CARDS_BY_ID.get(held.split('#')[0])?.manaCost, '{1}{R}');
    s = settle(duel.arenaEndTurn(s));
    assert.equal(s.activeSeatId, 'PLAYER');
    assert.ok(s.seats.PLAYER.hand.includes(held), 'continua lá nos turnos seguintes');
    s = seat(s, 'PLAYER', { manaPool: { ...NO_MANA, R: 2 } });
    s = settle(duel.arenaPushSpellToStack(s, 'PLAYER', held));
    assert.equal(count(s, 'PLAYER', isToken), 2);
    assert.ok(s.seats.PLAYER.graveyard.includes(id('Dwarven Reinforcements')), 'volta a ser a carta de sempre');
    assert.equal(duel.arenaUseHandPlay({ ...start, activeSeatId: 'AI_1' }, 'PLAYER', start.seats.PLAYER.hand[0], duel.getHandPlays(start, 'PLAYER', start.seats.PLAYER.hand[0]).find((p) => p.kind === 'FORETELL')!).seats.PLAYER.hand.length, 1, 'só no seu turno');
  }],
  ['Milagre: a primeira carta comprada no turno pode sair pelo custo menor', () => {
    const wrath = id('Thunderous Wrath');
    const base = table([on('m', 'mountain')], [], { deck: [wrath, 'plains', 'plains'] }, DECK);
    const s = settle(duel.arenaEndTurn({ ...base, activeSeatId: 'AI_1' }), 0);
    assert.equal(life(base) - life(s), 5);
    assert.ok(s.seats.PLAYER.graveyard.includes(wrath));
    // Comprada por um efeito, no turno do rival, também é a primeira do turno; a segunda não vale.
    const drawn = (deck: string[]) => settle(cast({ ...base, seats: { ...base.seats, PLAYER: { ...base.seats.PLAYER, deck } } }, 'Reach Through Mists'), 0);
    assert.equal(life(base) - life(drawn([wrath, 'plains'])), 5);
    const second = play(play(seat(base, 'PLAYER', { deck: ['plains', 'plains', 'plains', wrath] }), 'Reach Through Mists'), 'Reach Through Mists');
    assert.equal(life(second), life(base));
  }],
  ['Harmonizar: do cemitério, com uma criatura ajudando a pagar', () => {
    // {4}{R}; a criatura 2/1 vira e tira 2.
    const base = table([on('l', LION)], [], { graveyard: [id('Wild Ride')], manaPool: { ...NO_MANA, R: 3 } });
    const s = settle(duel.arenaCastFromGraveyard(base, 'PLAYER', 0, 'FLASHBACK', at('PLAYER', 'l')));
    assert.equal(get(s, 'l')?.tapped, true);
    assert.equal(stats(s, 'l')[0], 5);
    assert.ok(s.seats.PLAYER.exile.includes(id('Wild Ride')));
    const poor = seat(base, 'PLAYER', { manaPool: { ...NO_MANA, R: 2 } });
    assert.equal(duel.arenaCastFromGraveyard(poor, 'PLAYER', 0, 'FLASHBACK', at('PLAYER', 'l')).stack.length, 0);
    const rich = settle(duel.arenaCastFromGraveyard(seat(base, 'PLAYER', { manaPool: { ...NO_MANA, R: 5 } }), 'PLAYER', 0, 'FLASHBACK', at('PLAYER', 'l')));
    assert.equal(get(rich, 'l')?.tapped, false, 'com mana de sobra ninguém vira');
    const lands = table([on('l', LION), ...[1, 2, 3].map((n) => on(`m${n}`, 'mountain'))], [], { graveyard: [id('Wild Ride')], manaPool: NO_MANA });
    assert.equal(auto.arenaCastFromGraveyardSmart(lands, 'PLAYER', 0, 'FLASHBACK', at('PLAYER', 'l')).stack.length, 1, 'com os terrenos virando sozinhos');
  }],
  ['Eternizar: uma ficha 4/4 Zumbi preta com o efeito de entrada', () => {
    const base = table([], [], { ...DECK, graveyard: [id('Champion of Wits')], hand: ['plains#1', 'plains#2'] });
    const [ability] = getZoneAbilities(card('Champion of Wits'));
    const s = settle(duel.arenaActivateZoneAbility(base, 'PLAYER', 0, ability));
    const token = s.seats.PLAYER.battlefield.find(isToken)!;
    assert.deepEqual(stats(s, token.instanceId), [4, 4]);
    assert.deepEqual(token.tokenColors, ['B']);
    assert.ok(s.seats.PLAYER.exile.includes(id('Champion of Wits')));
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', token, { types: [], subtypes: ['Zombie'] }));
    assert.ok(s.seats.PLAYER.hand.length + s.seats.PLAYER.graveyard.length > 2, 'comprou pelo poder 4');
  }],
  ['Anger: do cemitério, dá ímpeto a quem controla uma Montanha', () => {
    const with1 = table([on('l', LION), on('m', 'mountain')], [], { graveyard: [id('Anger')] });
    assert.ok(duel.arenaHasKeyword(get(with1, 'l')!, 'haste'));
    assert.ok(!duel.arenaHasKeyword(get(table([on('l', LION)], [], { graveyard: [id('Anger')] }), 'l')!, 'haste'));
    assert.ok(!duel.arenaHasKeyword(get(table([on('l', LION), on('a', 'Anger'), on('m', 'mountain')]), 'l')!, 'haste'), 'no campo só ela tem');
  }],
  ['Eminência: The Ur-Dragon e Edgar Markov valem da zona de comando', () => {
    const waits = (name: string) => ({ commanderCardId: id(name), commanderInZone: true });
    const cost = (s: ArenaDuelState) => duel.getManaCostOptions(card('Shivan Dragon'), s, 0, 'PLAYER')[0].generic;
    assert.equal(cost(table([])) - cost(table([], [], waits('The Ur-Dragon'))), 1);
    assert.equal(count(settle(cast(table([], [], waits('Edgar Markov')), 'Vampire Nighthawk')), 'PLAYER', isToken), 1);
    assert.equal(count(settle(cast(table([], [], waits('Edgar Markov')), 'Shivan Dragon')), 'PLAYER', isToken), 0);
    // Em campo ele também ataca aumentando os Vampiros; da zona de comando, não.
    const s = table([on('v', 'Vampire Nighthawk')], [], waits('Edgar Markov'));
    assert.deepEqual(stats(settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['v'], 'AI_1')), 'v'), [2, 3]);
  }],
  ['Sanctum of Tranquil Light: custa 1 a menos por Santuário', () => {
    const s = table([on('s', 'Sanctum of Tranquil Light')], [on('l', LION, 'AI_1')], { manaPool: { ...NO_MANA, W: 5 } });
    const [ability] = parseCardActivatedAbilities(card('Sanctum of Tranquil Light'));
    assert.equal(get(settle(duel.arenaActivateCardAbility(s, 'PLAYER', 's', ability.id, at('AI_1', 'l'))), 'l')?.tapped, true);
    const poor = seat(s, 'PLAYER', { manaPool: { ...NO_MANA, W: 4 } });
    assert.equal(duel.arenaActivateCardAbility(poor, 'PLAYER', 's', ability.id, at('AI_1', 'l')).stack.length, 0);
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
