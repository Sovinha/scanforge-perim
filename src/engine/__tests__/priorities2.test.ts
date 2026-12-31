// Segunda leva do PRIORIDADES.md: cada efeito com carta real, e o rival usando.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { refreshStatics } from '../statics';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table, tryCast } from './helpers/realCards';
import { LOTS, NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const cards = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].hand.length;
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const named = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter((p) => p.cardId === id(name));
const tokens = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter(isToken);
const ability = (name: string, which = 0) => parseCardActivatedAbilities(card(name))[which];
const use = (s: ArenaDuelState, key: string, name: string, which = 0, target?: Parameters<typeof play>[2], sid: SeatId = 'PLAYER') =>
  duel.arenaActivateCardAbility(s, sid, key, ability(name, which).id, target);
const landFrom = (s: ArenaDuelState, name: string, ...picks: number[]) => {
  const h = hand(s, name);
  return settle(duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
};
const attack = (s: ArenaDuelState, ids: string[], foe: SeatId = 'AI_1', ...picks: number[]) => settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ids, foe), ...picks);
const lands = (name: string, n: number, sid: SeatId, from = 0) => Array.from({ length: n }, (_, i) => on(`${name}${sid}${from + i}`, name, sid));
/** The rival plays its whole turn by itself, with the cards given in hand. */
const rival = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => {
  let next: ArenaDuelState = {
    ...s, activeSeatId: 'AI_1', phase: 'MAIN_1',
    seats: { ...s.seats, AI_1: { ...s.seats.AI_1, manaPool: NO_MANA, hand: names.map((n, i) => `${id(n)}#r${i}`) } },
  };
  let stage: Parameters<typeof auto.arenaExecuteSingleAiStep>[1] = 'LAND';
  let casts = 0;
  for (let i = 0; i < 60 && stage !== 'END_TURN' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, stage, casts);
    next = step.nextState.stack.length > 0 && stage === step.nextStage ? step.nextState : step.nextState;
    if (next.stack.length > 0) next = resolve(next);
    [stage, casts] = [step.nextStage, step.castsDone];
  }
  return next;
};
/** Every card used here has to be whole: nothing printed left out. */
const whole = (...names: string[]) => names.forEach((n) => assert.deepEqual(getUnplayedText(card(n)), [], n));
void [LOTS, at, cast, count, face, get, play, refreshStatics, tryCast, cards, named, tokens, use, landFrom, attack, lands, seat, DECK];

const tests: Array<[string, () => void]> = [
  ['1. Ativar habilidades como se tivesse ímpeto', () => {
    whole('Thousand-Year Elixir', 'Frenzied Saddlebrute', 'Tyvar, Jubilant Brawler');
    const ping = (sid: SeatId, elixir: boolean) => table(
      [on('p', 'Prodigal Pyromancer', 'PLAYER', { summoningSickness: true }), ...(elixir && sid === 'PLAYER' ? [on('e', 'Thousand-Year Elixir')] : [])],
      [on('q', 'Prodigal Pyromancer', 'AI_1', { summoningSickness: true }), ...(elixir && sid === 'AI_1' ? [on('e', 'Thousand-Year Elixir', 'AI_1')] : [])], { ...DECK, life: 20 }, { ...DECK, life: 20 });
    const hit = (elixir: boolean) => resolve(use(ping('PLAYER', elixir), 'p', 'Prodigal Pyromancer', 0, face('AI_1'))).seats.AI_1.life;
    assert.deepEqual([hit(false), hit(true)], [20, 19]);
    // Mana de criatura recém-chegada também; atacar, não.
    const elf = table([on('m', 'Elvish Mystic', 'PLAYER', { summoningSickness: true }), on('e', 'Thousand-Year Elixir')], []);
    assert.equal(duel.arenaTapMana({ ...elf, seats: { ...elf.seats, PLAYER: { ...elf.seats.PLAYER, manaPool: NO_MANA } } }, 'PLAYER', 'm').seats.PLAYER.manaPool.G, 1);
    assert.equal(duel.arenaCanAttack(get(elf, 'm')!, elf), false);
    // O rival usa no turno em que ela entrou.
    const his = (elixir: boolean) => get(rival(ping('AI_1', elixir)), 'q')!.tapped;
    assert.deepEqual([his(false), his(true)], [false, true]);
    const brute = table([on('l', LION, 'PLAYER', { summoningSickness: true }), on('b', 'Frenzied Saddlebrute')], []);
    assert.equal(duel.arenaCanAttack(get(brute, 'l')!, brute), true);
  }],
  ['2. Unir (Splice): a carta unida soma o efeito e fica na mão', () => {
    whole('Glacial Ray', 'Desperate Ritual', 'Torrent of Stone', 'Evermind', "Kodama's Might", 'Psychic Puppetry', 'Shifting Borders');
    const plays = (s: ArenaDuelState, i = 0) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[i]).filter((p) => p.kind === 'SPLICE');
    // Might + Ray: +2/+2 na minha e 2 de dano no rival, por {G}{1}{R}.
    const s = hand(table([on('l', LION)], [], { ...DECK, manaPool: { ...NO_MANA, G: 1, R: 1, C: 1 } }, { life: 20 }), "Kodama's Might", 'Glacial Ray', 'shock');
    const [join] = plays(s);
    assert.deepEqual([plays(s).length, join.cost], [1, '{G}{1}{R}']);
    let t = duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], join, at('PLAYER', 'l'));
    assert.equal(t.stack.length, 1, t.log.at(-1));
    t = duel.arenaResolveTopOfStack(t);
    for (let i = 0; i < 4 && t.pendingHandReveal; i += 1) t = duel.arenaResolveHandReveal(t, Math.max(0, t.pendingHandReveal.options?.findIndex((o) => /Rival|AI/i.test(o.label)) ?? 0));
    t = settle(t);
    assert.equal(duel.arenaGetEffectiveStats(t, get(t, 'l')!).power, 4);
    assert.deepEqual(t.seats.PLAYER.hand.map((h) => h.split('#')[0]).sort(), [id('Glacial Ray'), 'shock'].sort());
    assert.deepEqual(t.seats.PLAYER.graveyard, [id("Kodama's Might")], 'vai a carta impressa para o cemitério');
    // Só em mágica Arcana; "instant or sorcery" em qualquer uma.
    assert.equal(plays(hand(table([], []), 'shock', 'Glacial Ray')).length, 0);
    assert.equal(plays(hand(table([], []), 'Divination', 'Everdream')).length, 1);
    // Evermind não tem custo: só serve unida.
    const mind = hand(table([], [], DECK), 'Desperate Ritual', 'Evermind');
    const drew = settle(duel.arenaUseHandPlay(mind, 'PLAYER', mind.seats.PLAYER.hand[0], plays(mind)[0]));
    assert.equal(cards(drew), 2, 'Evermind na mão e a carta comprada');
    assert.equal(tryCast(table([], [], DECK), 'Evermind').stack.length, 0);
    // Custo que não é mana: sacrificar duas Montanhas.
    const stone = (n: number) => hand(table(lands('mountain', n, 'PLAYER'), [on('w', 'serra-angel', 'AI_1')]), 'Desperate Ritual', 'Torrent of Stone');
    const paid = (n: number) => { const h = stone(n); return settle(duel.arenaUseHandPlay(h, 'PLAYER', h.seats.PLAYER.hand[0], plays(h)[0], at('AI_1', 'w'))); };
    assert.deepEqual([get(paid(2), 'w'), count(paid(2), 'PLAYER')], [undefined, 0]);
    assert.ok(get(paid(1), 'w'), 'sem duas Montanhas não dá');
    // O rival une quando compensa.
    const foe = rival(table([on('v', LION)], lands('mountain', 4, 'AI_1'), { ...DECK, life: 20 }, DECK), 'Glacial Ray', 'Glacial Ray');
    assert.ok(foe.log.some((l) => /Unir/.test(l)), foe.log.slice(-6).join(' | '));
  }],
  ['3. Farra (Spree): cada modo com o próprio custo', () => {
    whole('Explosive Derailment', 'Final Showdown', 'Shifting Grift', 'Phantom Interference', 'Unfortunate Accident', 'Requisition Raid');
    const plays = (s: ArenaDuelState) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'SPREE');
    const go = (s: ArenaDuelState, modes: string, target?: Parameters<typeof play>[2], ...picks: number[]) => {
      const p = plays(s).find((x) => x.label.endsWith(modes));
      assert.ok(p, `${modes}: ${plays(s).map((x) => x.label)}`);
      return settle(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], p, target), ...picks);
    };
    const board = (mana: number) => hand(table([], [on('w', 'serra-angel', 'AI_1'), on('r', 'Sol Ring', 'AI_1')], { ...DECK, manaPool: { ...NO_MANA, R: 1, C: mana } }), 'Explosive Derailment');
    assert.deepEqual(plays(board(9)).map((p) => p.cost), ['{R}{2}', '{R}{2}', '{R}{2}{2}']);
    const both = go(board(4), '1 e 2', at('AI_1', 'w'));
    assert.deepEqual([get(both, 'w'), get(both, 'r')], [undefined, undefined]);
    assert.ok(get(go(board(4), 'modo 2', at('AI_1', 'r')), 'w'), 'só o artefato');
    assert.ok(get(go(board(2), '1 e 2', at('AI_1', 'w')), 'w'), 'sem mana para os dois');
    const none = duel.arenaPushSpellToStack(board(9), 'PLAYER', board(9).seats.PLAYER.hand[0]);
    assert.equal(none.stack.length, 0, 'sem modo não conjura');
    // Final Showdown: a escolhida sobrevive.
    const wrath = go(hand(table([on('a', 'serra-angel'), on('l', LION)], [on('x', LION, 'AI_1')], DECK), 'Final Showdown'), '2 e 3', undefined, 0);
    assert.deepEqual([Boolean(get(wrath, 'a')), get(wrath, 'l'), get(wrath, 'x')], [true, undefined, undefined]);
    // O rival escolhe os modos.
    const foe = rival(table([on('v', 'serra-angel'), on('s', 'Sol Ring')], lands('mountain', 6, 'AI_1'), DECK, DECK), 'Explosive Derailment');
    assert.deepEqual([get(foe, 'v'), get(foe, 's')], [undefined, undefined], foe.log.slice(-6).join(' | '));
  }],
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`); }
}
if (bad) process.exit(1);
