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
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`); }
}
if (bad) process.exit(1);
