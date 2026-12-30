// Estação (Station): cada nível só vale com as cargas dele, e a nave só vira criatura no número da carta.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import { permanentAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { get, id, LION, on, resolve, settle, table } from './helpers/realCards';

const charged = (name: string, charge: number, extra: Parameters<typeof table>[0] = []) =>
  table([on('nave', name, 'PLAYER', { counters: { plusOne: 0, minusOne: 0, charge, stun: 0, loyalty: 0 } as never }), ...extra], [on('alvo', LION, 'AI_1')]);
const ship = (name: string, charge: number) => {
  const s = charged(name, charge);
  return { s, perm: get(s, 'nave')! };
};
const isCreature = (name: string, charge: number) => {
  const { s, perm } = ship(name, charge);
  return duel.isPermanentCurrentlyCreature(s, perm);
};
const buttons = (name: string, charge: number) => {
  const { perm } = ship(name, charge);
  return permanentAbilities(CARDS_BY_ID.get(id(name))!, perm).map((a) => a.costText);
};

const tests: Array<[string, () => void]> = [
  ["K't'inga: voa só com 4 cargas, e quem não voa nem tem alcance não bloqueia", () => {
    const name = "K't'inga-Class Battle Cruiser";
    assert.equal(duel.arenaHasKeyword(ship(name, 3).perm, 'flying'), false);
    assert.equal(isCreature(name, 3), false);
    const { s, perm } = ship(name, 4);
    assert.equal(duel.arenaHasKeyword(perm, 'flying'), true);
    assert.equal(isCreature(name, 4), true);
    assert.equal(duel.arenaCanBlock(get(s, 'alvo')!, perm, s), false);
  }],
  ['Dois níveis: vira criatura no número da carta, não no primeiro', () => {
    const cases: Array<[string, number]> = [['Lumen-Class Frigate', 12], ['D-7 Battle Cruiser', 8], ['Exploration Broodship', 8], ['Hearthhull, the Worldseed', 8], ['Uthros Research Craft', 12]];
    for (const [name, need] of cases) {
      assert.equal(isCreature(name, need - 1), false, name);
      assert.equal(isCreature(name, need), true, name);
      assert.equal(duel.arenaHasKeyword(ship(name, need - 1).perm, 'flying'), false, name);
      assert.equal(duel.arenaHasKeyword(ship(name, need).perm, 'flying'), true, name);
    }
  }],
  ['Planetas e naves sem a frase nunca viram criatura', () => {
    for (const name of ['The Eternity Elevator', 'Deep Space 9', 'Transwarp Hub', 'Kavaron, Memorial World', 'Evendo, Waking Haven']) assert.equal(isCreature(name, 99), false, name);
  }],
  ['Sem reminder impresso, vale o último nível', () => {
    assert.equal(isCreature('Squadron Carrier', 9), false);
    assert.equal(isCreature('Squadron Carrier', 10), true);
  }],
  ['Lumen-Class Frigate: o bônus às outras criaturas só com 2 cargas', () => {
    const power = (charge: number) => {
      const s = charged('Lumen-Class Frigate', charge, [on('leao', LION)]);
      return duel.arenaGetEffectiveStats(s, get(s, 'leao')!).power;
    };
    assert.deepEqual([power(1), power(2)], [2, 3]);
  }],
  ['Habilidades de nível não aparecem antes das cargas', () => {
    const cases: Array<[string, number]> = [['Transwarp Hub', 3], ['Kavaron, Memorial World', 12], ['Evendo, Waking Haven', 12], ['The Eternity Elevator', 20], ['Hearthhull, the Worldseed', 2], ['Debris Field Crusher', 8]];
    for (const [name, need] of cases) assert.deepEqual([buttons(name, need - 1).length, buttons(name, need).length], [0, 1], name);
  }],
  ['Evendo: {G}, {T} dá um {G} por criatura', () => {
    const s = charged('Evendo, Waking Haven', 12, [on('a', LION), on('b', LION)]);
    const before = s.seats.PLAYER.manaPool.G;
    const ability = permanentAbilities(CARDS_BY_ID.get(id('Evendo, Waking Haven'))!, get(s, 'nave')!)[0];
    const after = settle(duel.arenaActivateCardAbility(s, 'PLAYER', 'nave', ability.id));
    assert.equal(after.seats.PLAYER.manaPool.G, before - 1 + 2);
    assert.equal(get(after, 'nave')!.tapped, true);
  }],
  ['The Eternity Elevator: com 20 cargas, tantas manas quantas cargas', () => {
    const s = charged('The Eternity Elevator', 21);
    const total = (x: typeof s) => Object.values(x.seats.PLAYER.manaPool).reduce((a, b) => a + b, 0);
    const ability = permanentAbilities(CARDS_BY_ID.get(id('The Eternity Elevator'))!, get(s, 'nave')!)[0];
    assert.equal(total(settle(duel.arenaActivateCardAbility(s, 'PLAYER', 'nave', ability.id))) - total(s), 21);
  }],
  ['D-7: no combate cria o Klingon só com 3 cargas', () => {
    const tokens = (charge: number) => {
      const s = resolve(duel.arenaBeginCombat({ ...charged('D-7 Battle Cruiser', charge), phase: 'MAIN_1' }));
      return s.seats.PLAYER.battlefield.filter((p) => p.isToken).length;
    };
    assert.deepEqual([tokens(2), tokens(3)], [0, 1]);
  }],
  ['Exploration Broodship: terreno extra só com 3 cargas', () => {
    assert.equal(duel.arenaLandsAllowed(charged('Exploration Broodship', 2), 'PLAYER'), 1);
    assert.equal(duel.arenaLandsAllowed(charged('Exploration Broodship', 3), 'PLAYER'), 2);
  }],
  ['Carregar funciona num planeta, e o registro mostra o próximo nível', () => {
    const s = { ...charged('Kavaron, Memorial World', 0, [on('leao', LION)]), phase: 'MAIN_1' as const };
    const after = resolve(duel.arenaStationPermanent(s, 'PLAYER', 'nave'));
    assert.equal(get(after, 'nave')!.counters.charge, 2);
    assert.ok(after.log.some((l) => l.includes('2/12 cargas')));
  }],
  ['Exploration Broodship: conjura do cemitério só com 8 cargas', () => {
    const castable = (charge: number) => {
      const s = charged('Exploration Broodship', charge, [on('t', 'forest')]);
      return duel.getEscapeCost(s, 'PLAYER', CARDS_BY_ID.get('serra-angel')!) !== null;
    };
    assert.deepEqual([castable(7), castable(8)], [false, true]);
  }],
  ['O aviso só aparece no que falta', () => {
    for (const name of ["K't'inga-Class Battle Cruiser", 'Exploration Broodship', 'Evendo, Waking Haven']) assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    assert.equal(getUnplayedText(CARDS_BY_ID.get(id('Deep Space 9'))!).length, 1);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`✘ ${name}\n${err instanceof Error ? err.message : err}`);
  }
}

if (failed > 0) process.exit(1);
