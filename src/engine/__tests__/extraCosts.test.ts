// Entrelaçar (Entwine), Esquadrão (Squad), Dragar (Dredge), Despertar (Awaken), Encore e Blitz com cartas reais.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import { getZoneAbilities } from '../activatedAbilities';
import { arenaUseHandPlaySmart, getHandPlayBlock } from '../arenaAutomation';
import type { ArenaDuelState } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { count, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const plays = (s: ArenaDuelState, kind: duel.HandPlay['kind']) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === kind);
const use = (s: ArenaDuelState, kind: duel.HandPlay['kind'], at = 0) => {
  const option = plays(s, kind)[at];
  assert.ok(option, `sem a opção ${kind}`);
  const next = duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], option);
  assert.ok(next.stack.length > s.stack.length, next.log.at(-1));
  return next;
};
const lands = (n: number, name = 'forest') => Array.from({ length: n }, (_, i) => on(`t${i}`, name));
const yard = (...names: string[]) => ({ graveyard: names.map(id), ...DECK });
const draw = (s: ArenaDuelState) => play(s, 'Divination');

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['One Dozen Eyes', 'Solar Tide', 'Barbed Lightning', "Kaya's Guile", 'Tooth and Nail', 'Galadhrim Brigade', 'Ruthless Radrat', 'Thrill-Kill Disciple', 'Sicarian Infiltrator', 'Stinkweed Imp', 'Life from the Loam', 'Dakmor Salvage', 'Clutch of Currents', 'Coastal Discovery', 'Planar Outburst', 'Briarblade Adept', 'Belonging', 'Night Clubber', 'Workshop Warchief']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['One Dozen Eyes: um efeito pelo custo normal, os dois entrelaçada', () => {
    const start = hand(table([]), 'One Dozen Eyes');
    assert.equal(count(settle(play(table([]), 'One Dozen Eyes')), 'PLAYER', isToken), 1);
    const both = settle(use(start, 'ENTWINE'));
    assert.equal(count(both, 'PLAYER', isToken), 6);
    assert.deepEqual(both.seats.PLAYER.graveyard, [id('One Dozen Eyes')], 'volta a ser a carta impressa');
  }],
  ['Entrelaçar cobra o custo a mais em mana', () => {
    const poor = { manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } };
    const blocked = (n: number) => {
      const s = seat(hand(table(lands(n)), 'One Dozen Eyes'), 'PLAYER', poor);
      return getHandPlayBlock(s, 'PLAYER', s.seats.PLAYER.hand[0], plays(s, 'ENTWINE')[0]);
    };
    assert.equal(blocked(8), 'Falta mana.');
    assert.equal(blocked(9), undefined);
  }],
  ['Solar Tide: entrelaçar sacrifica dois terrenos e destrói todas', () => {
    const board = [on('a', LION), on('b', 'serra-angel')];
    const none = hand(table([on('l', 'forest'), ...board]), 'Solar Tide');
    assert.ok(getHandPlayBlock(none, 'PLAYER', none.seats.PLAYER.hand[0], plays(none, 'ENTWINE')[0]), 'com um terreno não dá');
    const s = settle(use(hand(table([...lands(3), ...board]), 'Solar Tide'), 'ENTWINE'));
    assert.equal(count(s, 'PLAYER'), 1);
    assert.equal(s.seats.PLAYER.graveyard.filter((c) => c === 'forest').length, 2);
  }],
  ['Barbed Lightning: entrelaçada acerta a criatura e o jogador', () => {
    const start = hand(table([], [on('b', LION, 'AI_1')], {}, { life: 20 }), 'Barbed Lightning');
    let s = use(start, 'ENTWINE');
    // Um alvo por efeito: a criatura e depois o rival.
    for (let i = 0; i < 2; i += 1) {
      const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
      if (choice) s = duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets.find((t) => t.seatId === 'AI_1'));
    }
    s = settle(s);
    assert.equal(get(s, 'b'), undefined);
    assert.equal(s.seats.AI_1.life, 17);
  }],
  ["Kaya's Guile: escolhe dois, ou os quatro entrelaçada", () => {
    const start = hand(table([], [on('b', LION, 'AI_1')], { life: 20 }, { graveyard: [LION] }), "Kaya's Guile");
    const s = settle(use(start, 'ENTWINE'));
    assert.deepEqual([count(s, 'AI_1'), s.seats.AI_1.exile.length, count(s, 'PLAYER', isToken), s.seats.PLAYER.life], [0, 2, 1, 24]);
  }],
  ['Galadhrim Brigade: paga duas vezes, vem com duas cópias; sem pagar, nenhuma', () => {
    const start = hand(table([]), 'Galadhrim Brigade');
    const seven = seat(start, 'PLAYER', { manaPool: { W: 0, U: 0, B: 0, R: 0, G: 7, C: 0 } });
    assert.equal(plays(seven, 'REPLICATE').length, 2, 'com 7 manas dá para pagar no máximo duas');
    const s = settle(use(seven, 'REPLICATE', 1));
    assert.equal(count(s, 'PLAYER', isToken), 2);
    assert.equal(count(s, 'PLAYER'), 3);
    assert.equal(s.seats.PLAYER.manaPool.G, 0);
    const [first] = s.seats.PLAYER.battlefield;
    assert.equal(duel.arenaGetEffectiveStats(s, first).power, CARDS_BY_ID.get(first.cardId)!.power! + 2, 'cada Elfo ajuda os outros');
    assert.equal(count(settle(play(table([]), 'Galadhrim Brigade')), 'PLAYER', isToken), 0);
  }],
  ['Ruthless Radrat: o custo exila quatro cartas do cemitério por vez', () => {
    const start = hand(table([], [], { graveyard: Array.from({ length: 9 }, () => LION) }), 'Ruthless Radrat');
    assert.equal(plays(start, 'REPLICATE').length, 2);
    const s = settle(use(start, 'REPLICATE', 1));
    assert.equal(count(s, 'PLAYER', isToken), 2);
    assert.equal(s.seats.PLAYER.exile.length, 8);
  }],
  ['Pagar com os terrenos vira só o necessário', () => {
    const s = seat(hand(table(lands(8)), 'Galadhrim Brigade'), 'PLAYER', { manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } });
    const next = settle(arenaUseHandPlaySmart(s, 'PLAYER', s.seats.PLAYER.hand[0], plays(s, 'REPLICATE')[0]));
    assert.equal(count(next, 'PLAYER', (p) => p.tapped), 5);
    assert.equal(count(next, 'PLAYER', isToken), 1);
  }],
  ['Dragar numa mágica: pergunta a cada carta', () => {
    const start = table([], [], yard('Stinkweed Imp'));
    const asked = draw(start);
    assert.ok(asked.pendingHandReveal);
    const s = settle(asked, 1);
    // A primeira compra virou Dragar 5; sem outra carta com Dragar, a segunda é normal.
    assert.equal(s.seats.PLAYER.deck.length, 30 - 5 - 1);
    assert.equal(s.seats.PLAYER.hand.length, 2);
    assert.ok(s.seats.PLAYER.hand.some((h) => h.startsWith(id('Stinkweed Imp'))));
    const plain = settle(asked, 0, 0);
    assert.equal(plain.seats.PLAYER.deck.length, 28);
    assert.ok(plain.seats.PLAYER.graveyard.includes(id('Stinkweed Imp')));
  }],
  ['Dragar na compra do turno', () => {
    const start = { ...table([], [], yard('Life from the Loam'), DECK), activeSeatId: 'AI_1' as const, phase: 'MAIN_2' as const };
    const asked = duel.arenaEndTurn(start);
    assert.ok(asked.pendingHandReveal, 'pergunta no começo do turno');
    assert.equal(asked.seats.PLAYER.hand.length, start.seats.PLAYER.hand.length);
    const dug = settle(asked, 1);
    assert.equal(dug.seats.PLAYER.deck.length, 27);
    assert.equal(dug.seats.PLAYER.hand.length, start.seats.PLAYER.hand.length + 1);
    assert.equal(dug.turnFlags.drawnBySeat?.PLAYER ?? 0, 0, 'Dragar não é comprar');
    const drew = settle(asked, 0);
    assert.equal(drew.seats.PLAYER.deck.length, 29);
    assert.equal(drew.turnFlags.drawnBySeat?.PLAYER, 1);
  }],
  ['Dragar pede cartas suficientes no grimório', () => {
    const s = draw(table([], [], { graveyard: [id('Stinkweed Imp')], deck: ['plains', 'plains', 'plains', 'plains'] }));
    assert.ok(!s.pendingHandReveal);
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  ['Sem carta com Dragar, a compra do turno é a de sempre', () => {
    const start = { ...table([], [], DECK, DECK), activeSeatId: 'AI_1' as const, phase: 'MAIN_2' as const };
    const s = resolve(duel.arenaEndTurn(start));
    assert.equal(s.seats.PLAYER.deck.length, 29);
  }],
  ['Despertar: compra as cartas e o terreno vira criatura 4/4 que continua terreno', () => {
    const s = settle(use(hand(table([on('t', 'forest')], [], DECK), 'Coastal Discovery'), 'AWAKEN'));
    assert.equal(s.seats.PLAYER.hand.length, 2);
    const land = get(s, 't')!;
    assert.ok(duel.isPermanentCurrentlyCreature(s, land));
    assert.equal(duel.arenaGetEffectiveStats(s, land).power, 4);
    assert.ok(duel.arenaCanAttack(land, s), 'tem ímpeto');
    assert.ok(duel.arenaCanTapMana(s, land), 'ainda dá mana');
    assert.ok(s.seats.PLAYER.graveyard.includes(id('Coastal Discovery')));
    const plain = settle(play(table([on('t', 'forest')], [], DECK), 'Coastal Discovery'));
    assert.equal(duel.isPermanentCurrentlyCreature(plain, get(plain, 't')!), false);
  }],
  ['Encore: uma cópia por oponente, com ímpeto, sacrificada no fim do turno', () => {
    const start = table([], [], yard('Belonging'), DECK);
    const [ability] = getZoneAbilities(CARDS_BY_ID.get(id('Belonging'))!);
    const s = settle(duel.arenaActivateZoneAbility(start, 'PLAYER', 0, ability));
    const copies = (x: ArenaDuelState) => x.seats.PLAYER.battlefield.filter((p) => p.cardId === id('Belonging'));
    assert.equal(copies(s).length, 1);
    assert.ok(copies(s)[0].isToken && duel.arenaHasKeyword(copies(s)[0], 'haste'));
    assert.equal(count(s, 'PLAYER', isToken), 4, 'a cópia entra e cria três fichas');
    assert.deepEqual([s.seats.PLAYER.graveyard.length, s.seats.PLAYER.exile.length], [0, 1]);
    const after = settle(duel.arenaEndTurn({ ...s, phase: 'MAIN_2' }));
    assert.equal(copies(after).length, 0);
    assert.equal(count(after, 'PLAYER', isToken), 3);
  }],
  ['Blitz: ímpeto, sacrifício no fim do turno e uma carta ao morrer', () => {
    const s = settle(use(hand(table([], [], DECK, DECK), 'Workshop Warchief'), 'BLITZ'));
    const [rhino] = s.seats.PLAYER.battlefield;
    assert.ok(duel.arenaCanAttack(rhino, s));
    const after = settle(duel.arenaEndTurn({ ...s, phase: 'MAIN_2' }));
    assert.ok(after.seats.PLAYER.graveyard.includes(id('Workshop Warchief')));
    assert.equal(after.seats.PLAYER.hand.length, 1);
    assert.equal(count(after, 'PLAYER', isToken), 1, 'o próprio gatilho dela também acontece');
    const plain = settle(duel.arenaEndTurn({ ...settle(play(table([], [], DECK, DECK), 'Workshop Warchief')), phase: 'MAIN_2' }));
    assert.equal(count(plain, 'PLAYER'), 1);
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
