// Lote de efeitos implementados seguindo GEMINI.md / PRIORIDADES.md, com cartas reais.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { refreshStatics } from '../statics';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table, tryCast } from './helpers/realCards';
import { LOTS, NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const ability = (name: string, which = 0) => parseCardActivatedAbilities(card(name))[which];
const use = (s: ArenaDuelState, key: string, name: string, which = 0, target?: Parameters<typeof play>[2], sid: SeatId = 'PLAYER') =>
  duel.arenaActivateCardAbility(s, sid, key, ability(name, which).id, target);
const lands = (name: string, n: number, sid: SeatId, from = 0) => Array.from({ length: n }, (_, i) => on(`${name}${sid}${from + i}`, name, sid));
const landFrom = (s: ArenaDuelState, name: string, ...picks: number[]) => {
  const h = hand(s, name);
  return settle(duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
};
const whole = (...names: string[]) => names.forEach((n) => assert.deepEqual(getUnplayedText(card(n)), [], n));

/** The rival plays its whole turn by itself, with the cards given in hand. */
const rival = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => {
  let next: ArenaDuelState = {
    ...s,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: { ...s.seats, AI_1: { ...s.seats.AI_1, manaPool: NO_MANA, hand: names.map((n, i) => `${id(n)}#r${i}`) } },
  };
  let stage: Parameters<typeof auto.arenaExecuteSingleAiStep>[1] = 'LAND';
  let casts = 0;
  for (let i = 0; i < 60 && stage !== 'END_TURN' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, stage, casts);
    next = step.nextState;
    if (next.stack.length > 0) next = resolve(next);
    [stage, casts] = [step.nextStage, step.castsDone];
  }
  // Finish END_TURN post-combat actions (e.g. Outlast with spare mana) before pass.
  for (let i = 0; i < 10 && next.activeSeatId === 'AI_1' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, 'END_TURN', casts);
    next = step.nextState;
    if (next.stack.length > 0) next = resolve(next);
  }
  return next;
};
void [at, cast, count, face, isToken, LION, LOTS, seat, tryCast, landFrom];

const tests: Array<[string, () => void]> = [
  ['Outlast (CR 702.107): vira, paga custo, marcador +1/+1, só como feitiço e rival usa', () => {
    whole('Abzan Falconer', 'Disowned Ancestor');

    // Ativar Outlast na Main 1: vira a criatura, gasta {W}, coloca marcador +1/+1 e ganha Voar via estática própria.
    const base = table([on('f', 'Abzan Falconer', 'PLAYER', { summoningSickness: false })], [], {
      ...DECK,
      manaPool: { ...NO_MANA, W: 1 },
    });
    const after = refreshStatics(resolve(use(base, 'f', 'Abzan Falconer')));
    const falconer = get(after, 'f')!;
    assert.equal(falconer.tapped, true, 'Outlast deve virar a criatura');
    assert.equal(falconer.counters.plusOne, 1, 'Outlast deve colocar 1 marcador +1/+1');
    assert.equal(after.seats.PLAYER.manaPool.W, 0, 'Outlast deve consumir {W}');
    assert.equal(duel.arenaHasKeyword(falconer, 'flying'), true, 'Abzan Falconer com +1/+1 ganha Voar');

    // Não pode ativar duas vezes (já está virada).
    const twice = use(after, 'f', 'Abzan Falconer');
    assert.equal(twice.stack.length, 0, 'não pode ativar Outlast já virada');

    // Não pode ativar com enjoo de invocação (custo inclui {T}).
    const sick = table([on('f', 'Abzan Falconer', 'PLAYER', { summoningSickness: true })], [], {
      ...DECK,
      manaPool: { ...NO_MANA, W: 1 },
    });
    assert.equal(use(sick, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast com enjoo de invocação');

    // Só como feitiço: bloqueado em combate, no turno do oponente ou com a pilha cheia.
    const inCombat = { ...base, phase: 'COMBAT_DECLARE_ATTACKERS' as const };
    assert.equal(use(inCombat, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast no combate');
    const foeTurn = { ...base, activeSeatId: 'AI_1' as const };
    assert.equal(use(foeTurn, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast no turno do oponente');

    // Rival usa Outlast em criatura que não atacou (Disowned Ancestor 0/4) com mana sobrando.
    const his = rival(
      table([], [on('d', 'Disowned Ancestor', 'AI_1', { summoningSickness: false }), ...lands('swamp', 2, 'AI_1')], DECK, DECK)
    );
    const anc = get(his, 'd')!;
    assert.equal(anc.counters.plusOne, 1, 'o rival deve ativar Outlast no Disowned Ancestor');
  }],
  ['Terrenos que entram virados a menos que um jogador tenha 13 ou menos de vida', () => {
    whole('Abandoned Campground', 'Bleeding Woods');
    const drop = (myLife: number, foeLife: number) => {
      const s = landFrom(table([], [], { ...DECK, life: myLife }, { ...DECK, life: foeLife }), 'Abandoned Campground');
      return s.seats.PLAYER.battlefield.find((p) => p.cardId === id('Abandoned Campground'))!.tapped;
    };
    assert.equal(drop(20, 20), true, 'entra virado quando todos têm mais de 13 de vida');
    assert.equal(drop(14, 14), true, 'entra virado com 14 de vida (limite exato)');
    assert.equal(drop(20, 13), false, 'entra desvirado quando um oponente tem 13 ou menos de vida');
    assert.equal(drop(12, 20), false, 'entra desvirado quando você mesmo tem 13 ou menos de vida');

    // Rival joga Bleeding Woods desvirado com 13 de vida e já usa a mana no mesmo turno.
    const his = rival(table([], [], { ...DECK, life: 13 }, { ...DECK, life: 20 }), 'Bleeding Woods');
    const woods = his.seats.AI_1.battlefield.find((p) => p.cardId === id('Bleeding Woods'));
    assert.ok(woods, 'rival baixou Bleeding Woods');
    assert.equal(woods.tapped, false, 'entrou desvirado para o rival quando um jogador tinha 13 de vida');
  }],
];

let bad = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`ok - ${name}`);
  } catch (e) {
    bad += 1;
    console.log(
      `FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`
    );
  }
}
if (bad) process.exit(1);
