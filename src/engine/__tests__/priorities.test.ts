// Os primeiros efeitos e cartas do PRIORIDADES.md, cada um com carta real.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { refreshStatics } from '../statics';
import { at, cast, count, face, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table } from './helpers/realCards';
import { LOTS, NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const cards = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].hand.length;
const named = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => count(s, sid, (p) => (p.tokenName ?? CARDS_BY_ID.get(p.cardId)?.name) === name);
const tokens = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter(isToken);
const landFrom = (s: ArenaDuelState, name: string, ...picks: number[]) => {
  const h = hand(s, name);
  return settle(duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
};
void face; void cast; void refreshStatics; void resolve;

const tests: Array<[string, () => void]> = [
  ['1. Fichas: dobrar, trocar e somar', () => {
    const alarm = (...mine: string[]) => play(table(mine.map((n, i) => on(`m${i}`, n)), [], DECK), 'Raise the Alarm');
    assert.equal(tokens(alarm()).length, 2);
    assert.equal(tokens(alarm('Elspeth, Storm Slayer')).length, 4);
    assert.equal(tokens(alarm('Mondrak, Glory Dominus', 'Adrix and Nev, Twincasters')).length, 8);
    assert.equal(tokens(alarm('Peregrin Took')).length, 3, 'uma Comida a mais, só uma');
    const angelTable = alarm('Divine Visitation');
    const angels = tokens(angelTable);
    assert.deepEqual(angels.map((p) => [p.tokenName, duel.arenaGetEffectiveStats(angelTable, p).power]), [['Ficha Anjo 4/4', 4], ['Ficha Anjo 4/4', 4]]);
    // Primal Vigor vale para o rival também; a do rival comum não vale para mim.
    const theirs = (n: string) => tokens(play(table([], [on('r', n, 'AI_1')], DECK), 'Raise the Alarm')).length;
    assert.deepEqual([theirs('Primal Vigor'), theirs('Doubling Season')], [4, 2]);
  }],
  ['2. Velocidade: começa em 1, sobe uma vez por turno seu, e a máxima libera o resto', () => {
    const speed = (s: ArenaDuelState) => s.seats.PLAYER.speed;
    let s = play(table([], [], DECK), 'Howlsquad Heavy');
    assert.equal(speed(s), 1);
    s = play(s, 'Lava Spike', face('AI_1'));
    assert.equal(speed(s), 2);
    s = play(s, 'Lava Spike', face('AI_1'));
    assert.equal(speed(s), 2, 'uma vez por turno');
    const later = resolve(duel.arenaPassTurn(resolve(duel.arenaPassTurn(seat(s, 'AI_1', DECK)))));
    assert.equal(later.activeSeatId, 'PLAYER');
    assert.equal(speed(play(seat(later, 'PLAYER', { manaPool: LOTS }), 'Lava Spike', face('AI_1'))), 3);
    // A própria perda de vida não conta.
    assert.equal(speed(play(table([on('r', 'Muraganda Raceway')], [], { ...DECK, speed: 1 }), 'Lava Spike', face('PLAYER'))), 1);
    const at4 = (n: number, ...mine: string[]) => table(mine.map((c, i) => on(`m${i}`, c)), [], { ...DECK, speed: n });
    const mana = (n: number, name: string) => {
      const t = at4(n, name);
      const colors = duel.manaColorsOf(t, get(t, 'm0')!);
      return colors.flatMap((c) => duel.manaYield(t, get(t, 'm0')!, c)).join('');
    };
    assert.deepEqual([mana(3, 'Muraganda Raceway'), mana(4, 'Muraganda Raceway')], ['C', 'CC']);
    assert.deepEqual([mana(3, 'Endrider Catalyzer'), mana(4, 'Endrider Catalyzer')], ['', 'RR']);
    assert.deepEqual([mana(3, 'Howlsquad Heavy'), mana(4, 'Howlsquad Heavy')], ['', 'R']);
    const drew = (n: number) => cards(play(at4(n, 'Vnwxt, Verbose Host'), 'Divination'));
    assert.deepEqual([drew(3), drew(4)], [2, 4]);
    const milled = (n: number) => play(seat(at4(n, 'Aether Syphon'), 'AI_1', DECK), 'Divination').seats.AI_1.graveyard.length;
    assert.deepEqual([milled(3), milled(4)], [0, 4]);
    const linked = (n: number) => duel.arenaHasKeyword(get(refreshStatics(at4(n, 'Streaking Oilgorger')), 'm0')!, 'lifelink');
    assert.deepEqual([linked(3), linked(4)], [false, true]);
    const pays = (n: number) => {
      const t = play(seat(at4(n, "Racers' Scoreboard"), 'PLAYER', { manaPool: { ...NO_MANA, U: 3 } }), 'Divination');
      return t.seats.PLAYER.manaPool.U;
    };
    assert.deepEqual([pays(3), pays(4)], [0, 1]);
  }],
  ['5. Miríade: cópias atacam os outros oponentes e somem no fim do combate', () => {
    const three = (s: ArenaDuelState): ArenaDuelState => ({
      ...s,
      seatOrder: ['PLAYER', 'AI_1', 'AI_2'],
      seats: { ...s.seats, AI_2: { ...s.seats.AI_1, seatId: 'AI_2', name: 'Outro', teamId: 'C', battlefield: [], ...DECK } },
    });
    const start = three(table([on('g', 'Warchief Giant')], [], { ...DECK, life: 20 }, { ...DECK, life: 20 }));
    let s = duel.arenaDeclareAttackers({ ...start, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['g'], 'AI_1');
    s = resolve(s);
    assert.equal(tokens(s).length, 1, s.log.slice(-4).join(' | '));
    s = resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(s, [])));
    assert.deepEqual([s.seats.AI_1.life, s.seats.AI_2.life, tokens(s).length, s.phase], [15, 15, 0, 'MAIN_2']);
    // Só um oponente: nada acontece.
    let two = resolve(duel.arenaDeclareAttackers({ ...table([on('g', 'Warchief Giant')], [], DECK, { ...DECK, life: 20 }), phase: 'COMBAT_DECLARE_ATTACKERS' }, ['g'], 'AI_1'));
    assert.equal(tokens(two).length, 0);
    two = resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(two, [])));
    assert.deepEqual([two.seats.AI_1.life, two.phase], [15, 'MAIN_2']);
  }],
  ['8. Encantar jogador: maldições presas a ele', () => {
    const curse = (s: ArenaDuelState, name: string, on: SeatId = 'AI_1') => play(s, name, face(on));
    const held = curse(table([], [on('f', LION, 'AI_1')], DECK, DECK), "Curse of Death's Hold");
    assert.equal(held.seats.PLAYER.battlefield[0]?.chosenSeat, 'AI_1');
    const lion = get(refreshStatics(held), 'f');
    assert.ok(!lion || duel.arenaGetEffectiveStats(held, lion).power === 1, 'a 2/1 perde -1/-1');
    const burn = curse(table([], [], { ...DECK, life: 20 }, { ...DECK, life: 20 }), 'Curse of Bloodletting');
    assert.equal(play(burn, 'Lava Spike', face('AI_1')).seats.AI_1.life, 14);
    assert.equal(play(burn, 'Lava Spike', face('PLAYER')).seats.PLAYER.life, 17);
    const attack = (name: string) => {
      const t = curse(table([on('l', LION)], [], { ...DECK, life: 20 }, { ...DECK, life: 20 }), name);
      return resolve(duel.arenaDeclareAttackers({ ...t, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['l'], 'AI_1'));
    };
    assert.equal(tokens(attack('Curse of Opulence')).length, 1, 'uma ficha de Ouro');
    assert.equal(attack('Curse of Vitality').seats.PLAYER.life, 22);
    assert.equal(get(attack('Curse of Predation'), 'l')!.counters.plusOne, 1);
    const turn = (s: ArenaDuelState) => resolve(duel.arenaPassTurn(s));
    assert.equal(turn(curse(table([], [], DECK, DECK), 'Curse of the Bloody Tome')).seats.AI_1.graveyard.length, 2);
    // Paradox Haze: a manutenção acontece duas vezes.
    const haze = (extra: boolean) => {
      const t = table([on('a', 'Phyrexian Arena')], [], { ...DECK, life: 20 }, DECK);
      return turn({ ...(extra ? curse(t, 'Paradox Haze', 'PLAYER') : t), activeSeatId: 'AI_1' }).seats.PLAYER.life;
    };
    assert.deepEqual([haze(false), haze(true)], [19, 18]);
  }],
  ['3. Armadura de umbra: a Aura vai no lugar', () => {
    const s = play(table([on('l', LION), on('u', 'Hyena Umbra', 'PLAYER', { attachedToPermId: 'l' })], [], DECK), 'Murder', at('PLAYER', 'l'));
    assert.ok(get(s, 'l') && !get(s, 'u'));
    assert.ok(s.seats.PLAYER.graveyard.includes(id('Hyena Umbra')));
    const again = play(s, 'Murder', at('PLAYER', 'l'));
    assert.equal(get(again, 'l'), undefined, 'sem a Aura morre');
    const mystic = play(table([on('l', LION), on('m', 'Umbra Mystic'), on('u', 'Holy Strength', 'PLAYER', { attachedToPermId: 'l' })], [], DECK), 'Murder', at('PLAYER', 'l'));
    assert.ok(get(mystic, 'l') && !get(mystic, 'u'), 'Umbra Mystic dá armadura às outras Auras');
  }],
  ['4. Turbulent Fen entra virado até os oponentes terem oito terrenos', () => {
    const lands = (n: number) => Array.from({ length: n }, (_, i) => on(`r${i}`, 'plains', 'AI_1'));
    const enters = (n: number) => landFrom(table([], lands(n)), 'Turbulent Fen').seats.PLAYER.battlefield[0].tapped;
    assert.deepEqual([enters(7), enters(8)], [true, false]);
  }],
  ['6. Transmutar busca carta do mesmo valor de mana', () => {
    const s = hand(table([], [], { deck: ['plains', 'shock', id('Hyena Umbra'), id('Counterspell'), id('Murder')] }), 'Muddle the Mixture');
    const option = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => /Transmutar/.test(p.label));
    assert.ok(option);
    const done = settle(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], option));
    assert.deepEqual(done.seats.PLAYER.hand.map((c) => c.split('#')[0]), [id('Counterspell')]);
    assert.ok(done.seats.PLAYER.graveyard.includes(id('Muddle the Mixture')));
  }],
  ['7. Mox Diamond e Lotus Vale: paga para entrar ou vai ao cemitério', () => {
    const mox = (land: boolean, ...picks: number[]) => {
      const h = hand(table([], []), 'Mox Diamond', ...(land ? ['plains'] : []));
      return settle(duel.arenaPushSpellToStack(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
    };
    const paid = mox(true, 0);
    assert.deepEqual([named(paid, 'Mox Diamond'), cards(paid), paid.seats.PLAYER.graveyard], [1, 0, ['plains']]);
    const no = mox(true, 1);
    assert.deepEqual([named(no, 'Mox Diamond'), cards(no), no.seats.PLAYER.graveyard], [0, 1, [id('Mox Diamond')]]);
    assert.equal(named(mox(false), 'Mox Diamond'), 0, 'sem terreno na mão');
    const vale = landFrom(table([on('a', 'plains'), on('b', 'plains'), on('c', 'plains')]), 'Lotus Vale', 0, 0);
    assert.deepEqual([named(vale, 'Lotus Vale'), count(vale, 'PLAYER')], [1, 2]);
    const poor = landFrom(table([on('a', 'plains'), on('b', 'plains', 'PLAYER', { tapped: true })]), 'Lotus Vale');
    assert.deepEqual([named(poor, 'Lotus Vale'), count(poor, 'PLAYER'), poor.seats.PLAYER.graveyard.length], [0, 2, 1]);
  }],
  ['9. Comprar em dobro, e a compra do rival que vira sua', () => {
    const draw = (mine: string[], theirs: string[] = []) => play(table(mine.map((n, i) => on(`m${i}`, n)), theirs.map((n, i) => on(`r${i}`, n, 'AI_1')), DECK, DECK), 'Divination');
    assert.equal(cards(draw([])), 2);
    assert.equal(cards(draw(["Teferi's Ageless Insight"])), 4);
    assert.equal(cards(draw(["Teferi's Ageless Insight", "Alhammarret's Archive"])), 8);
    const thief = draw([], ['Notion Thief']);
    assert.deepEqual([cards(thief), cards(thief, 'AI_1')], [0, 2]);
    const hull = draw([], ['Hullbreacher']);
    assert.deepEqual([cards(hull), tokens(hull, 'AI_1').length], [0, 2]);
    // A do passo de compra não muda.
    const mine = resolve(duel.arenaPassTurn({ ...table([on('t', "Teferi's Ageless Insight")], [], DECK, DECK), activeSeatId: 'AI_1' }));
    assert.equal(cards(mine), 1);
  }],
  ['10. Mágica do tipo escolhido', () => {
    const door = on('d', 'Door of Destinies', 'PLAYER', { chosenType: 'human' } as Partial<ArenaPermanent>);
    const human = play(table([door], [], DECK), LION);
    assert.equal(get(human, 'd')!.counters?.charge ?? 0, 1);
    const goblin = play(table([door], [], DECK), 'Goblin Piker');
    assert.equal(get(goblin, 'd')!.counters?.charge ?? 0, 0);
  }],
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').slice(0, 14).join('\n')}`); }
}
void seat; void NO_MANA; void getUnplayedText;
if (bad) process.exit(1);
