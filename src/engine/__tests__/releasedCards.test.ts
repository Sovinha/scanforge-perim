// Cartas que o leitor antigo barrava dos boosters sem motivo: uma de cada família, jogada de verdade.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../arenaDuel';
import { arenaGetEffectiveStats } from '../arenaDuel';
import { getZoneAbilities, parseCardActivatedAbilities } from '../activatedAbilities';
import { isCardComplete } from '../cardIntake';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, LION, on, play, refused, resolve, seat, settle, table, tryCast } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const life = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].life;
const yard = (...names: string[]) => ({ graveyard: names.map(id), ...DECK });
const bolt = (s: ArenaDuelState, target: ArenaTarget, from: SeatId = 'AI_1') => settle(play(s, 'Lightning Bolt', target, from));
const stats = (s: ArenaDuelState, key: string) => { const { power, toughness } = arenaGetEffectiveStats(s, get(s, key)!); return [power, toughness]; };
const fight = (s: ArenaDuelState, attackers: string[], ...blocks: Array<[string, string]>) => {
  const declared = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, attackers, 'AI_1');
  return resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(declared, blocks.map(([blockerId, attackerId]) => ({ blockerId, attackerId })))));
};
const use = (s: ArenaDuelState, key: string, target?: ArenaTarget) => {
  const perm = get(s, key)!;
  const ability = parseCardActivatedAbilities(CARDS_BY_ID.get(perm.cardId)!)[0];
  return settle(duel.arenaActivateCardAbility(s, perm.controller, key, ability.id, target));
};

/** O jogador aponta o gatilho para o rival. */
const aimed = (s: ArenaDuelState) => {
  const choice = duel.getTriggerTargetChoice(s, 'PLAYER')!;
  return duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets.find((t) => t.seatId === 'AI_1')!);
};

const tests: Array<[string, () => void]> = [
  ['"O poder daquele card" é o da carta movida, não o da mágica', () => {
    const lie = settle(play(table([], [on('w', 'serra-angel', 'AI_1')], yard('serra-angel')), 'Lie in Wait', at('AI_1', 'w')));
    assert.equal(get(lie, 'w'), undefined, 'Lie in Wait: 4 de dano');
    const vision = settle(play(table([on('m', LION)], [on('w', 'serra-angel', 'AI_1'), on('l', LION, 'AI_1')], yard('murder')), 'Volcanic Vision'));
    assert.deepEqual([get(vision, 'w')?.damageMarked, get(vision, 'l'), Boolean(get(vision, 'm'))], [3, undefined, true]);
    assert.equal(life(settle(play(table([], [], { life: 20, ...yard('sol-ring') }), 'Razor Hippogriff'))), 21);
    assert.equal(life(settle(play(table([], [], { life: 20, ...yard('serra-angel') }), 'Rotfeaster Maggot'))), 24);
  }],
  ['A carta exilada ou descartada também é medida', () => {
    const lunge = settle(play(table([], [on('w', 'serra-angel', 'AI_1')], yard(LION, 'serra-angel')), 'Corpse Lunge', at('AI_1', 'w')));
    assert.deepEqual([get(lunge, 'w'), lunge.seats.PLAYER.graveyard.includes(LION)], [undefined, true], 'exila a mais forte');
    const rats = settle(aimed(duel.arenaResolveTopOfStack(cast(table([], [], DECK, { life: 20, hand: ['serra-angel#a'] }), 'Hellhole Rats'))));
    assert.deepEqual([rats.seats.AI_1.hand.length, life(rats, 'AI_1')], [0, 15]);
    const s = table([on('d', 'Dread Defiler')], [], yard('serra-angel'), { life: 20 });
    assert.equal(life(use(s, 'd', face('AI_1')), 'AI_1'), 16);
  }],
  ['Cópia de aura é ficha: sem criatura para encantar, some em vez de virar carta', () => {
    const cast1 = cast(table([on('a', LION)], [], DECK), 'Defang', at('PLAYER', 'a'));
    assert.equal(cast1.stack.length, 1);
    const alone = (isCopy: boolean) => resolve({ ...cast1, stack: cast1.stack.map((i) => ({ ...i, isCopy, target: undefined })) });
    assert.deepEqual([alone(true).seats.PLAYER.graveyard.length, alone(false).seats.PLAYER.graveyard.length], [0, 1], 'sem alvo');
    const worn = (isToken: boolean) => bolt(table([on('a', LION), on('c', 'Defang', 'PLAYER', { attachedToPermId: 'a', isToken })], [], DECK), at('PLAYER', 'a'));
    assert.deepEqual([worn(true).seats.PLAYER.graveyard.length, worn(false).seats.PLAYER.graveyard.length], [1, 2], 'criatura morreu');
  }],
  ['Custo adicional: sem criatura no cemitério, Stitched Drake não sai', () => {
    assert.equal(tryCast(table([], [], DECK), 'Stitched Drake').stack.length, 0);
    const s = play(table([], [], yard(LION)), 'Stitched Drake');
    assert.deepEqual([count(s, 'PLAYER'), s.seats.PLAYER.graveyard.length, s.seats.PLAYER.exile.length], [1, 0, 1]);
  }],
  ['Dano trocado por outra coisa', () => {
    const angel = bolt(table([on('a', 'Angel of Suffering')], [], { life: 20, ...DECK }), face('PLAYER'));
    assert.deepEqual([life(angel), angel.seats.PLAYER.graveyard.length], [20, 6]);
    const swans = bolt(table([on('w', 'Swans of Bryn Argoll')], [], DECK, DECK), at('PLAYER', 'w'));
    assert.deepEqual([get(swans, 'w')?.damageMarked ?? 0, swans.seats.AI_1.hand.length], [0, 3]);
    const hydra = bolt(table([on('h', 'Phyrexian Hydra')]), at('PLAYER', 'h'));
    assert.equal(get(hydra, 'h')!.counters.minusOne, 3);
    assert.equal(life(bolt(table([on('p', 'Purity')], [], { life: 20 }), face('PLAYER'))), 23);
    assert.equal(life(bolt(table([on('p', 'Sphere of Law')], [], { life: 20 }), face('PLAYER'))), 19);
  }],
  ['Dano prevenido em combate, conforme quem bate', () => {
    const lancer = fight(table([on('c', 'Champion Lancer')], [on('w', 'serra-angel', 'AI_1')]), ['c'], ['w', 'c']);
    assert.ok(get(lancer, 'c'));
    assert.equal(get(bolt(table([on('c', 'Champion Lancer')]), at('PLAYER', 'c')), 'c'), undefined, 'mágica machuca');
    const defang = fight(table([on('a', LION), on('d', 'Defang', 'AI_1', { attachedToPermId: 'a' })], [], {}, { life: 20 }), ['a']);
    assert.equal(life(defang, 'AI_1'), 20);
    assert.ok(get(bolt(table([on('m', 'Mark of Asylum'), on('l', LION)]), at('PLAYER', 'l')), 'l'));
  }],
  ['Quem morreria é exilado; mágica usada também', () => {
    const pupils = fight(table([on('k', "Kumano's Pupils")], [on('l', LION, 'AI_1')]), ['k'], ['l', 'k']);
    assert.deepEqual([pupils.seats.AI_1.graveyard, pupils.seats.AI_1.exile], [[], [LION]]);
    const militant = bolt(table([on('d', 'Dryad Militant')]), face('PLAYER'));
    assert.deepEqual([militant.seats.AI_1.graveyard.length, militant.seats.AI_1.exile.length], [0, 1]);
  }],
  ['Regras que valem enquanto a condição existe', () => {
    assert.deepEqual(stats(table([on('m', 'Maraxus of Keld'), on('f', 'forest'), on('g', 'forest', 'PLAYER', { tapped: true })]), 'm'), [2, 2]);
    assert.deepEqual(stats(play(table([on('l', 'serra-angel')]), 'Sangrite Backlash', at('PLAYER', 'l')), 'l'), [7, 1]);
    const once = play(table([on('r', 'Rule of Law')], [], DECK), 'Lightning Bolt', face('AI_1'));
    refused(once, 'Lightning Bolt', 'PLAYER', face('AI_1'));
    const brawler = (tapped: boolean) => duel.arenaDeclareAttackers({ ...table([on('b', 'Branded Brawlers')], [on('f', 'forest', 'AI_1', { tapped })]), phase: 'COMBAT_DECLARE_ATTACKERS' }, ['b'], 'AI_1').combat.attackers.length;
    assert.deepEqual([brawler(false), brawler(true)], [0, 1]);
    const homunculus = (tapped: boolean) => fight(table([on('h', 'Hazy Homunculus')], [on('f', 'forest', 'AI_1', { tapped }), on('l', LION, 'AI_1')], {}, { life: 20 }), ['h'], ['l', 'h']).seats.AI_1.life;
    assert.deepEqual([homunculus(false), homunculus(true)], [19, 20]);
  }],
  ['Não desviram: Choke e Crackdown', () => {
    const next = (s: ArenaDuelState) => resolve(duel.arenaPassTurn(s));
    const s = next(table([on('c', 'Choke'), on('k', 'Crackdown')], [on('i', 'island', 'AI_1', { tapped: true }), on('f', 'forest', 'AI_1', { tapped: true }), on('t', 'Maraxus of Keld', 'AI_1', { tapped: true }), on('w', 'serra-angel', 'AI_1', { tapped: true })], DECK, DECK));
    assert.deepEqual(['i', 'f', 'w'].map((k) => get(s, k)!.tapped), [true, false, false]);
  }],
  ['Habilidade dada a outras: Fractius, Ilusões e terreno encantado', () => {
    const base = table([on('c', 'Constricting Sliver')], [on('w', 'serra-angel', 'AI_1')]);
    assert.equal(get(settle(play(base, 'Spiteful Sliver')), 'w'), undefined);
    const spite = settle(aimed(duel.arenaResolveTopOfStack(cast(table([on('c', 'Spiteful Sliver')], [], {}, { life: 20 }), 'Lightning Bolt', at('PLAYER', 'c'), 'AI_1'))));
    assert.equal(life(spite, 'AI_1'), 17);
    const dream = bolt(table([on('d', 'Dismiss into Dream')], [on('w', 'serra-angel', 'AI_1')]), at('AI_1', 'w'), 'PLAYER');
    assert.equal(get(dream, 'w'), undefined);
  }],
  ['Habilidades do cemitério e da mão', () => {
    const zone = (s: ArenaDuelState, name: string, target?: ArenaTarget) => {
      const [ability] = getZoneAbilities(CARDS_BY_ID.get(id(name))!);
      assert.ok(ability, name);
      return settle(duel.arenaActivateZoneAbility(s, 'PLAYER', 0, ability, target));
    };
    const skaab = zone(hand(table([], [], yard('Stitchwing Skaab')), 'shock', 'shock'), 'Stitchwing Skaab');
    assert.deepEqual([skaab.seats.PLAYER.battlefield.map((p) => [p.cardId, p.tapped]), skaab.seats.PLAYER.hand.length], [[[id('Stitchwing Skaab'), true]], 0]);
    const link = zone(table([on('l', LION)], [], yard("Alchemist's Assistant")), "Alchemist's Assistant", at('PLAYER', 'l'));
    assert.ok(duel.arenaHasKeyword(get(link, 'l')!, 'lifelink'));
    const morbius = zone(table([], [], yard('Morbius the Living Vampire')), 'Morbius the Living Vampire');
    assert.deepEqual([morbius.seats.PLAYER.hand.length, morbius.seats.PLAYER.exile.length], [1, 1]);
  }],
  ['Dwarven Mauler: equipar só fica barato nele', () => {
    const s = table([on('m', 'Dwarven Mauler'), on('l', LION), on('e', 'Loxodon Warhammer')]);
    const cost = (key: string) => duel.getEquipmentEquipCost(s, 'PLAYER', CARDS_BY_ID.get(id('Loxodon Warhammer'))!, get(s, key));
    assert.deepEqual([cost('m'), cost('l')], [1, 3]);
  }],
  ['O que o motor ainda não faz continua avisado', () => {
    for (const [name, text] of [['Wormfang Turtle', /exile a land|exile um terreno/i], ['Gurmag Drowner', /exploits|explora/i]] as const) {
      const card = CARDS_BY_ID.get(id(name))!;
      assert.match(getUnplayedText(card).join(' '), text, name);
      assert.ok(!isCardComplete(card), name);
    }
  }],
  ['Todas são completas e podem sair no booster', () => {
    for (const name of ['Lie in Wait', 'Volcanic Vision', 'Corpse Lunge', 'Angel of Suffering', 'Champion Lancer', 'Choke', 'Despoil', 'Living End', 'Misdirection', 'Spiteful Sliver', 'Stitched Drake', 'Wild Growth']) {
      assert.ok(isCardComplete(CARDS_BY_ID.get(id(name))!), name);
    }
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FALHOU  ${name}\n${(error as Error).stack?.split('\n').slice(0, 14).join('\n')}`);
  }
}
if (failed > 0) process.exit(1);
