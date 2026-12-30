// Frases comuns das cartas: jogador escolhido, contagens, de onde a mágica veio, cópias do cemitério e Presente.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { getCardScripts } from '../cardScripts';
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
const attack = (s: ArenaDuelState, ...keys: string[]) => duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, keys, 'AI_1');
/** Conjura escolhendo o modo pelo nome. */
const mode = (s: ArenaDuelState, name: string, label: RegExp, ...targets: Array<ReturnType<typeof at>>) => {
  const modes = getCardScripts(card(name)).spell!;
  const which = modes.findIndex((m) => label.test(m.label));
  assert.ok(which >= 0, `sem o modo ${label}`);
  const held = hand(s, name);
  let next = duel.arenaPushSpellToStack(held, 'PLAYER', held.seats.PLAYER.hand[0], targets[0], which);
  assert.equal(next.stack.length, 1, next.log.at(-1));
  if (targets.length > 1) next = { ...next, stack: next.stack.map((i) => ({ ...i, picks: targets })) };
  return settle(next);
};

const tests: Array<[string, () => void]> = [
  ['Nenhuma carta deste arquivo tem texto por fazer', () => {
    for (const name of ['Stuffy Doll', 'The Scarab God', 'Kaalia of the Vast', 'Scapeshift', 'Torrential Gearhulk', 'Coat of Arms', 'Angelic Field Marshal', 'Wear Down', 'Scrapshooter', 'Nocturnal Hunger', 'Command Beacon', 'Niv-Mizzet, Visionary', 'Vaultborn Tyrant', 'Forgotten Ancient', 'Esper Sentinel', 'Liquimetal Coating', 'Vexing Bauble', 'Kishla Skimmer', 'The Thirteenth Doctor', 'Banishing Slash', 'Kor Spiritdancer']) {
      assert.deepEqual(getUnplayedText(card(name)), [], name);
    }
  }],
  ['Ghosts of the Innocent: todo dano cai pela metade', () => {
    const s = settle(cast(table([on('g', 'Ghosts of the Innocent')]), 'Lightning Bolt', { seatId: 'AI_1', face: true }));
    assert.equal(table([]).seats.AI_1.life - s.seats.AI_1.life, 1);
  }],
  ['Stuffy Doll: o dano nela vai para o jogador escolhido', () => {
    let s = play(table([], []), 'Stuffy Doll');
    const doll = s.seats.PLAYER.battlefield.find((p) => p.cardId === id('Stuffy Doll'))!;
    assert.equal(doll.chosenSeat, 'AI_1');
    const before = s.seats.AI_1.life;
    s = settle(cast(s, 'Lightning Bolt', at('PLAYER', doll.instanceId)));
    assert.equal(before - s.seats.AI_1.life, 3);
  }],
  ['Kaalia: a criatura entra virada e atacando', () => {
    const s = settle(attack(hand(table([on('k', 'Kaalia of the Vast')], [], DECK, DECK), 'Exalted Angel'), 'k'), 0, 0);
    const angel = s.seats.PLAYER.battlefield.find((p) => p.cardId === id('Exalted Angel'));
    assert.ok(angel?.tapped);
    assert.ok(s.combat.attackers.includes(angel.instanceId));
  }],
  ['The Scarab God: exila do cemitério e cria a cópia 4/4 preta Zumbi', () => {
    const start = table([on('g', 'The Scarab God')], [], {}, { graveyard: [id('Exalted Angel')] });
    const [ability] = parseCardActivatedAbilities(card('The Scarab God'));
    const s = settle(duel.arenaActivateCardAbility(start, 'PLAYER', 'g', ability.id));
    const token = s.seats.PLAYER.battlefield.find(isToken)!;
    assert.deepEqual(stats(s, token.instanceId), [4, 4]);
    assert.deepEqual(token.tokenColors, ['B']);
    assert.ok(duel.arenaHasKeyword(token, 'flying'));
    assert.deepEqual(s.seats.AI_1.graveyard, []);
    assert.ok(s.seats.AI_1.exile.includes(id('Exalted Angel')));
  }],
  ['Scapeshift: sacrifica dois terrenos e busca dois', () => {
    // Um, outro, parar; depois as duas buscas.
    const s = settle(cast(table([1, 2, 3].map((n) => on(`f${n}`, 'forest')), [], DECK), 'Scapeshift'), 0, 0, 1, 0, 0);
    assert.equal(count(s, 'PLAYER', (p) => p.cardId === 'plains' && p.tapped), 2);
    assert.equal(count(s, 'PLAYER', (p) => p.cardId === 'forest'), 1);
  }],
  ['Torrential Gearhulk: conjura do cemitério de graça e exila a carta', () => {
    const start = table([], [on('l', LION, 'AI_1')], { graveyard: [id('Murder')] });
    let s = duel.arenaResolveTopOfStack(cast(start, 'Torrential Gearhulk'));
    while (s.stack.length > 0 && !s.pendingHandReveal) s = duel.arenaResolveTopOfStack(s);
    s = duel.arenaResolveHandReveal(s, 0);
    // Quem conjura escolhe o alvo da mágica de graça.
    s = settle(duel.arenaChooseTriggerTarget(s, s.stack.at(-1)!.id, at('AI_1', 'l')));
    assert.equal(get(s, 'l'), undefined);
    assert.ok(s.seats.PLAYER.exile.includes(id('Murder')));
    assert.ok(!s.seats.PLAYER.graveyard.includes(id('Murder')));
  }],
  ['Coat of Arms: cada criatura conta as outras do mesmo tipo', () => {
    // Elite Vanguard é Humano Soldado; Walking Corpse é Zumbi.
    const s = table([on('a', LION), on('b', LION), on('c', LION), on('z', 'Walking Corpse'), on('x', 'Coat of Arms')]);
    assert.deepEqual(stats(s, 'a'), [4, 3]);
    assert.deepEqual(stats(s, 'z'), [2, 2]);
  }],
  ['Angelic Field Marshal: só com o comandante em campo', () => {
    const without = table([on('m', 'Angelic Field Marshal'), on('l', LION)]);
    const withIt = table([on('m', 'Angelic Field Marshal'), on('l', LION, 'PLAYER', { isCommander: true })]);
    assert.deepEqual(stats(without, 'm'), [3, 3]);
    assert.deepEqual(stats(withIt, 'm'), [5, 5]);
    assert.ok(duel.arenaHasKeyword(get(withIt, 'l')!, 'vigilance'));
    assert.ok(!duel.arenaHasKeyword(get(without, 'l')!, 'vigilance'));
  }],
  ['Alisaie: só a segunda mágica do turno custa 2 a menos', () => {
    const cost = (s: ArenaDuelState) => duel.getManaCostOptions(card('Nocturnal Hunger'), s, 0, 'PLAYER')[0].generic;
    const s = table([on('a', 'Alisaie Leveilleur')], [], DECK);
    const one = play(s, 'Reach Through Mists');
    const two = play(one, 'Reach Through Mists');
    assert.deepEqual([cost(s), cost(one), cost(two)], [2, 0, 2]);
  }],
  ['Presente em mágica: sem prometer, perde 2 de vida; prometendo, o oponente ganha uma Comida', () => {
    const start = table([], [on('l', LION, 'AI_1')]);
    const plain = mode(start, 'Nocturnal Hunger', /^Sem/, at('AI_1', 'l'));
    assert.equal(get(plain, 'l'), undefined);
    assert.equal(start.seats.PLAYER.life - plain.seats.PLAYER.life, 2);
    assert.equal(count(plain, 'AI_1', isToken), 0);
    const given = mode(start, 'Nocturnal Hunger', /^Prometendo/, at('AI_1', 'l'));
    assert.equal(get(given, 'l'), undefined);
    assert.equal(given.seats.PLAYER.life, start.seats.PLAYER.life);
    assert.equal(count(given, 'AI_1', isToken), 1);
  }],
  ['Presente em mágica: Wear Down destrói dois quando promete', () => {
    const start = table([], [on('a', 'Coat of Arms', 'AI_1'), on('b', 'Liquimetal Coating', 'AI_1')], DECK, DECK);
    const s = mode(start, 'Wear Down', /^Prometendo/, at('AI_1', 'a'), at('AI_1', 'b'));
    assert.equal(count(s, 'AI_1'), 0);
    assert.equal(s.seats.AI_1.hand.length - start.seats.AI_1.hand.length, 1);
    assert.equal(count(mode(start, 'Wear Down', /^Sem/, at('AI_1', 'a')), 'AI_1'), 1);
  }],
  ['Presente em criatura: Scrapshooter só destrói quando promete', () => {
    const start = hand(table([], [on('a', 'Coat of Arms', 'AI_1')], DECK, DECK), 'Scrapshooter');
    const held = start.seats.PLAYER.hand[0];
    const plain = settle(duel.arenaPushSpellToStack(start, 'PLAYER', held));
    assert.ok(get(plain, 'a'));
    assert.equal(plain.seats.AI_1.hand.length, start.seats.AI_1.hand.length);
    const promise = duel.getHandPlays(start, 'PLAYER', held).find((p) => p.kind === 'KICKER')!;
    assert.ok(promise, 'sem a opção de prometer');
    const s = settle(duel.arenaUseHandPlay(start, 'PLAYER', held, promise));
    assert.equal(get(s, 'a'), undefined);
    assert.equal(s.seats.AI_1.hand.length - start.seats.AI_1.hand.length, 1);
  }],
  ['Command Beacon: o comandante vai da zona de comando para a mão', () => {
    const start = table([on('b', 'Command Beacon')], [], { commanderCardId: LION, commanderInZone: true });
    const ability = parseCardActivatedAbilities(card('Command Beacon')).at(-1)!;
    const s = settle(duel.arenaActivateCardAbility(start, 'PLAYER', 'b', ability.id));
    assert.equal(s.seats.PLAYER.commanderInZone, false);
    assert.ok(s.seats.PLAYER.hand.some((h) => h.startsWith(LION)));
  }],
  ['Niv-Mizzet, Visionary: dano de mágica compra cartas, dano de combate não', () => {
    const start = table([on('n', 'Niv-Mizzet, Visionary')], [], DECK, DECK);
    const s = settle(cast(start, 'Lightning Bolt', { seatId: 'AI_1', face: true }));
    assert.equal(s.seats.PLAYER.hand.length - start.seats.PLAYER.hand.length, 3);
  }],
  ['Vaultborn Tyrant: a ficha que é cópia não volta de novo', () => {
    let s = settle(cast(table([on('v', 'Vaultborn Tyrant')], [], DECK), 'Murder', at('PLAYER', 'v')));
    const token = s.seats.PLAYER.battlefield.find(isToken)!;
    assert.ok(token);
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', token, { types: ['artifact'], subtypes: [] }));
    s = settle(cast(s, 'Murder', at('PLAYER', token.instanceId)));
    assert.equal(count(s, 'PLAYER', isToken), 0);
  }],
  ['Esper Sentinel: compra se o oponente não pagar, só na primeira mágica que não é criatura', () => {
    const start = seat({ ...table([on('e', 'Esper Sentinel')], [], DECK, DECK), activeSeatId: 'AI_1' }, 'AI_1', { manaPool: { ...NO_MANA, U: 1 } });
    const drawn = (s: ArenaDuelState) => s.seats.PLAYER.hand.length - start.seats.PLAYER.hand.length;
    const one = settle(cast(start, 'Reach Through Mists', undefined, 'AI_1'));
    assert.equal(drawn(one), 1);
    const two = settle(cast(seat(one, 'AI_1', { manaPool: { ...NO_MANA, U: 1 } }), 'Reach Through Mists', undefined, 'AI_1'));
    assert.equal(drawn(two), 1);
  }],
  ['Liquimetal Coating: o alvo vira artefato até o fim do turno', () => {
    const start = table([on('c', 'Liquimetal Coating')], [on('l', LION, 'AI_1')], DECK, DECK);
    const [ability] = parseCardActivatedAbilities(card('Liquimetal Coating'));
    const artifact = (s: ArenaDuelState) => duel.matchesPermFilter(s, 'PLAYER', get(s, 'l')!, { types: ['artifact'], subtypes: [] });
    const s = settle(duel.arenaActivateCardAbility(start, 'PLAYER', 'c', ability.id, at('AI_1', 'l')));
    assert.ok(artifact(s));
    assert.ok(!artifact(settle(duel.arenaEndTurn(s))));
  }],
  ['Vexing Bauble: anula o que foi conjurado sem gastar mana', () => {
    const start = table([on('v', 'Vexing Bauble')], [on('l', LION, 'AI_1')], { graveyard: [id('Murder')] });
    assert.ok(get(settle(cast(start, 'Torrential Gearhulk'), 0), 'l'), 'a mágica de graça é anulada');
    assert.equal(get(settle(cast(start, 'Murder', at('AI_1', 'l'))), 'l'), undefined, 'a paga resolve');
  }],
  ['Kishla Skimmer: carta que sai do cemitério compra uma vez por turno', () => {
    const start = table([on('k', 'Kishla Skimmer')], [], { ...DECK, graveyard: [id('Deep Analysis'), LION] });
    const seen = settle(cast(start, 'Shock', { seatId: 'AI_1', face: true }));
    const s = settle(duel.arenaCastFromGraveyard(seen, 'PLAYER', 0, 'FLASHBACK'));
    // Deep Analysis compra duas (ou o oponente); a terceira é do Skimmer.
    const drawn = (sid: 'PLAYER' | 'AI_1') => s.seats[sid].hand.length - seen.seats[sid].hand.length;
    assert.equal(drawn('PLAYER') + drawn('AI_1'), 3);
  }],
  ['Firmament Sage: fica dia quando ela entra e compra quando anoitece', () => {
    let s = play(table([], [], DECK, DECK), 'Firmament Sage');
    assert.equal(s.dayNight, 'DAY');
    // Meu turno acaba sem mágica: no turno do oponente anoitece.
    s = settle(duel.arenaEndTurn({ ...s, turnFlags: { ...s.turnFlags, spellsCastBySeat: {} } }));
    assert.equal(s.dayNight, 'NIGHT');
    assert.equal(s.seats.PLAYER.hand.length, 1);
  }],
  ['The Thirteenth Doctor: conta mágica do cemitério, não da mão', () => {
    const start = table([on('d', 'The Thirteenth Doctor')], [], { ...DECK, graveyard: [id('Deep Analysis')] }, DECK);
    const marks = (s: ArenaDuelState) => get(s, 'd')!.counters.plusOne;
    assert.equal(marks(settle(cast(start, 'Shock', { seatId: 'AI_1', face: true }))), 0);
    assert.equal(marks(settle(duel.arenaCastFromGraveyard(start, 'PLAYER', 0, 'FLASHBACK'))), 1);
  }],
  ['Banishing Slash: precisa de um artefato e de um encantamento', () => {
    const tokens = (...mine: string[]) => count(settle(cast(table(mine.map((n, i) => on(`p${i}`, n)), [on('l', 'Coat of Arms', 'AI_1')]), 'Banishing Slash', at('AI_1', 'l'))), 'PLAYER', isToken);
    assert.equal(tokens('Liquimetal Coating', 'Lure'), 1);
    assert.equal(tokens('Liquimetal Coating'), 0);
  }],
  ['Kor Spiritdancer: +2/+2 por Aura anexada nela', () => {
    const s = table([on('k', 'Kor Spiritdancer'), on('a', 'Lure', 'PLAYER', { attachedToPermId: 'k' }), on('b', 'Lure', 'PLAYER', { attachedToPermId: 'k' })]);
    assert.deepEqual(stats(s, 'k'), [4, 6]);
  }],
  ['Forgotten Ancient: move os marcadores um a um', () => {
    const start = table([on('f', 'Forgotten Ancient', 'PLAYER', { counters: { plusOne: 3, minusOne: 0, loyalty: 0, charge: 0 } as never }), on('l', LION)], [], DECK, DECK);
    // Sim, dois para a outra criatura e parar.
    const s = settle(duel.arenaEndTurn({ ...start, activeSeatId: 'AI_1' }), 0, 0, 0, 1);
    assert.equal(get(s, 'f')!.counters.plusOne + get(s, 'l')!.counters.plusOne, 3);
    assert.equal(get(s, 'l')!.counters.plusOne, 2);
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
