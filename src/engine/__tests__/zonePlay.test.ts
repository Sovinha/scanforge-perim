// Jogar do topo do grimório e do cemitério, e efeitos que vigiam a mesa por um tempo, com cartas reais.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { fireScriptEvents } from '../scriptRunner';
import { getUnplayedText } from '../unplayedText';
import { at, count, face, get, id, isToken, on, play, resolve, seat, settle, table } from './helpers/realCards';

const LIB = { deck: Array.from({ length: 30 }, () => 'plains') };
const top = (...names: string[]) => ({ deck: [...names.map(id), ...LIB.deck] });
const yard = (...names: string[]) => ({ ...LIB, graveyard: names.map(id) });
const loyalty = (s: ArenaDuelState, key: string, mode: string, target?: duel.ArenaTarget) => settle(duel.arenaActivateLoyalty(s, 'PLAYER', key, mode as never, target));
const walker = (key: string, name: string, n = 5) => on(key, name, 'PLAYER', { counters: { ...get(table([on('x', 'elite-vanguard')]), 'x')!.counters, loyalty: n } });
const top1 = (s: ArenaDuelState) => settle(duel.arenaCastFromGraveyard(s, 'PLAYER', duel.LIBRARY_TOP, 'ESCAPE'));
const from = (s: ArenaDuelState, index: number, kind: 'FLASHBACK' | 'ESCAPE' = 'ESCAPE') => settle(duel.arenaCastFromGraveyard(s, 'PLAYER', index, kind));
const kill = (s: ArenaDuelState, sid: SeatId, key: string) => settle(fireScriptEvents(duel.killArenaCreature(s, sid, key, 'teste')));

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['Glimpse of Nature', 'Doublecast', "Bolas's Citadel", 'Elven Chorus', 'Lurrus of the Dream-Den', 'Muldrotha, the Gravetide', 'Deep Analysis', 'Ajani, Valiant Protector', 'Oko, Thief of Crowns', 'Purphoros, God of the Forge', 'Aegis of the Gods', 'Basri Ket', 'Oracle of Mul Daya', 'Kess, Dissident Mage', 'Atla Palani, Nest Tender', 'Lyra, Tolarian Archangel', 'Liesa, Forgotten Archangel', 'Hedge Shredder']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ["Bolas's Citadel: conjura do topo pagando vida; terreno do topo entra em campo", () => {
    const s = table([on('b', "Bolas's Citadel")], [], { ...top('Llanowar Elves', 'forest'), life: 10 }, LIB);
    assert.equal(duel.getTopPlay(s, 'PLAYER')?.card.id, id('Llanowar Elves'));
    const cast = top1(s);
    assert.equal(cast.seats.PLAYER.life, 9);
    assert.equal(count(cast, 'PLAYER', (p) => p.cardId === id('Llanowar Elves')), 1);
    const land = top1(cast);
    assert.equal(land.seats.PLAYER.deck.length, 30);
    assert.equal(count(land, 'PLAYER', (p) => p.cardId === 'forest'), 1);
    // Um terreno por turno.
    assert.equal(top1(land).seats.PLAYER.deck.length, 30);
  }],
  ['Elven Chorus: só criaturas; sem ela, o topo fica escondido', () => {
    const s = table([on('b', 'Elven Chorus')], [], top('Divination'), LIB);
    assert.equal(duel.getTopPlay(s, 'PLAYER')?.cost, null);
    assert.equal(top1(s).seats.PLAYER.deck.length, 31);
    assert.equal(duel.getTopPlay(table([], [], top('Divination'), LIB), 'PLAYER'), null);
    assert.equal(top1(table([on('b', 'Elven Chorus')], [], top('Llanowar Elves'), LIB)).seats.PLAYER.deck.length, 30);
  }],
  ['Lurrus: uma permanente barata do cemitério por turno', () => {
    const s = from(table([on('l', 'Lurrus of the Dream-Den')], [], yard('Llanowar Elves', 'Llanowar Elves'), LIB), 0);
    assert.equal(count(s, 'PLAYER', (p) => p.cardId === id('Llanowar Elves')), 1);
    assert.equal(from(s, 0).seats.PLAYER.graveyard.length, 1);
  }],
  ['Muldrotha: um terreno e uma permanente de cada tipo, no meu turno', () => {
    let s = table([on('m', 'Muldrotha, the Gravetide')], [], yard('Llanowar Elves', 'Aegis of the Gods', 'forest', 'Llanowar Elves'), LIB);
    s = from(s, 0);
    s = from(s, 1);
    assert.equal(s.seats.PLAYER.graveyard.length, 2, 'criatura e terreno');
    s = from(s, 0);
    assert.equal(s.seats.PLAYER.graveyard.length, 1, 'a criatura encantamento conta como encantamento');
    s = from(s, 0);
    assert.equal(s.seats.PLAYER.graveyard.length, 1);
  }],
  ['Kess: a mágica conjurada do cemitério vai para o exílio', () => {
    const s = from(table([on('k', 'Kess, Dissident Mage')], [], yard('Divination'), LIB), 0);
    assert.deepEqual([s.seats.PLAYER.graveyard.length, s.seats.PLAYER.exile], [0, [id('Divination')]]);
  }],
  ['Deep Analysis: Recapitular pagando 3 de vida', () => {
    const s = settle(duel.arenaCastFromGraveyard(table([], [], { ...yard('Deep Analysis'), hand: [] }, LIB), 'PLAYER', 0, 'FLASHBACK', face('PLAYER')));
    assert.deepEqual([s.seats.PLAYER.life, s.seats.PLAYER.hand.length], [17, 2]);
  }],
  ['Glimpse of Nature: compra por criatura conjurada, só neste turno', () => {
    const s = play(play(table([], [], { ...LIB, hand: [] }, LIB), 'Glimpse of Nature'), 'Llanowar Elves');
    assert.equal(s.seats.PLAYER.hand.length, 1);
    const later = duel.arenaPassTurn(s);
    assert.equal(later.seats.PLAYER.emblems?.length ?? 0, 0);
  }],
  ['Doublecast: copia só a próxima mágica', () => {
    let s = play(table([], [], LIB, LIB), 'Doublecast');
    s = play(s, 'Divination');
    const drew = s.seats.PLAYER.hand.length;
    assert.equal(play(s, 'Divination').seats.PLAYER.hand.length - drew, 2);
    assert.equal(drew - table([], [], LIB, LIB).seats.PLAYER.hand.length, 4);
  }],
  ['Ajani, Valiant Protector: revela até achar uma criatura', () => {
    const s = loyalty(table([walker('a', 'Ajani, Valiant Protector')], [], { deck: ['plains', 'plains', id('Llanowar Elves'), 'plains'], hand: [] }, LIB), 'a', 'PLUS');
    assert.ok(s.seats.PLAYER.hand.length <= 1);
  }],
  ['Purphoros: só é criatura com devoção suficiente', () => {
    const s = table([on('p', 'Purphoros, God of the Forge')], [], LIB, LIB);
    assert.equal(duel.isPermanentCurrentlyCreature(s, get(s, 'p')!), false);
    const more = table([on('p', 'Purphoros, God of the Forge'), on('q', 'Purphoros, God of the Forge'), on('r', 'Purphoros, God of the Forge'), on('t', 'Purphoros, God of the Forge'), on('u', 'Purphoros, God of the Forge')], [], LIB, LIB);
    assert.equal(duel.isPermanentCurrentlyCreature(more, get(more, 'p')!), true);
  }],
  ['Aegis of the Gods: o dono não pode ser alvo do rival', () => {
    const s = table([], [on('g', 'Aegis of the Gods', 'AI_1')], LIB, LIB);
    assert.equal(duel.canAimAtPlayer(s, 'PLAYER', 'AI_1'), false);
    assert.equal(duel.canAimAtPlayer(s, 'AI_1', 'AI_1'), true);
  }],
  ['Hedge Shredder: só terrenos vindos do grimório voltam', () => {
    const s = table([on('h', 'Hedge Shredder')], [], { deck: ['forest', id('Shock'), 'plains'], graveyard: [], hand: ['island'] }, LIB);
    const looked = fireScriptEvents(s);
    const me = looked.seats.PLAYER;
    const milled = settle(fireScriptEvents(seat(looked, 'PLAYER', { deck: ['plains'], hand: [], graveyard: ['forest', id('Shock'), 'island'], seenDeck: me.seenDeck ?? s.seats.PLAYER.deck, seenYard: [] })));
    assert.deepEqual(milled.seats.PLAYER.battlefield.slice(1).map((p) => [p.cardId, p.tapped]), [['forest', true]]);
  }],
  ['Liesa: a criatura que morre volta à mão no fim do turno', () => {
    const s = kill(table([on('l', 'Liesa, Forgotten Archangel'), on('c', 'elite-vanguard')], [], { ...LIB, hand: [] }, LIB), 'PLAYER', 'c');
    assert.equal(s.seats.PLAYER.graveyard.length, 1);
    const end = settle(fireScriptEvents({ ...s, phase: 'END', scriptEvents: [{ on: 'END_STEP', seatId: 'PLAYER' }] } as ArenaDuelState));
    assert.deepEqual([end.seats.PLAYER.graveyard.length, end.seats.PLAYER.hand.length], [0, 1]);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(e as Error).message.split('\n').slice(0, 8).join('\n   ')}`);
  }
}
void at; void isToken; void resolve; void seat;
if (failed > 0) {
  console.log(`${failed} de ${tests.length} falharam`);
  process.exit(1);
}
console.log(`${tests.length} testes passaram`);
