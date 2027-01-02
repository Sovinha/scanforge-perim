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
  ['Web-slinging: devolve criatura virada, paga custo alternativo, bônus de web-slinging, instantânea e rival', () => {
    whole('Spider-Man, Web-Slinger', 'Spiders-Man, Heroic Horde', 'Spider-Sense');

    // Com criatura virada: paga só {W} em vez de {2}{W} e devolve a criatura virada para a mão.
    const withTapped = hand(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, manaPool: { ...NO_MANA, W: 1 } }),
      'Spider-Man, Web-Slinger'
    );
    const hid = withTapped.seats.PLAYER.hand[0];
    const webPlay = duel.getHandPlays(withTapped, 'PLAYER', hid).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.ok(webPlay?.returnPermId === 'l', 'deve oferecer devolver a criatura virada');
    assert.equal(auto.getHandPlayBlock(withTapped, 'PLAYER', hid, webPlay), undefined);
    const slung = resolve(duel.arenaUseHandPlay(withTapped, 'PLAYER', hid, webPlay));
    assert.equal(get(slung, 'l'), undefined, 'criatura virada saiu do campo');
    assert.equal(slung.seats.PLAYER.hand.some((h) => h.startsWith(LION)), true, 'criatura virada voltou para a mão');
    assert.equal(slung.seats.PLAYER.battlefield.some((p) => p.cardId === id('Spider-Man, Web-Slinger')), true, 'Spider-Man entrou');
    assert.equal(slung.seats.PLAYER.manaPool.W, 0, 'pagou {W}');

    // Sem criatura virada (só desvirada): bloqueado.
    const onlyUntapped = hand(
      table([on('l', LION, 'PLAYER', { tapped: false })], [], { ...DECK, manaPool: { ...NO_MANA, W: 1 } }),
      'Spider-Man, Web-Slinger'
    );
    const hid2 = onlyUntapped.seats.PLAYER.hand[0];
    const blockedPlay = duel.getHandPlays(onlyUntapped, 'PLAYER', hid2).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.equal(blockedPlay.returnPermId, undefined, 'criatura desvirada não paga web-slinging');
    assert.ok(auto.getHandPlayBlock(onlyUntapped, 'PLAYER', hid2, blockedPlay), 'deve recusar sem criatura virada');
    assert.equal(duel.arenaUseHandPlay(onlyUntapped, 'PLAYER', hid2, blockedPlay).stack.length, 0);

    // No turno do oponente, criatura sem lampejo não pode usar web-slinging.
    const foeTurn = { ...withTapped, activeSeatId: 'AI_1' as const };
    assert.ok(auto.getHandPlayBlock(foeTurn, 'PLAYER', hid, webPlay), 'criatura sem flash não conjura no turno do rival');

    // Spiders-Man, Heroic Horde: normal não ganha vida nem fichas; por web-slinging ganha 3 de vida e 2 aranhas 2/1.
    const normalSpiders = play(table([], [], { ...DECK, life: 20 }), 'Spiders-Man, Heroic Horde');
    assert.equal(normalSpiders.seats.PLAYER.life, 20, 'normal não ganha vida');
    assert.equal(normalSpiders.seats.PLAYER.battlefield.filter(isToken).length, 0, 'normal não cria fichas');

    const hordeBase = hand(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, life: 20 }),
      'Spiders-Man, Heroic Horde'
    );
    const hordeId = hordeBase.seats.PLAYER.hand[0];
    const hordePlay = duel.getHandPlays(hordeBase, 'PLAYER', hordeId).find((p) => p.kind === 'WEB_SLINGING')!;
    const hordeDone = settle(duel.arenaUseHandPlay(hordeBase, 'PLAYER', hordeId, hordePlay));
    assert.equal(hordeDone.seats.PLAYER.life, 23, 'com web-slinging ganha 3 de vida');
    assert.equal(hordeDone.seats.PLAYER.battlefield.filter(isToken).length, 2, 'com web-slinging cria 2 aranhas');

    // Spider-Sense (instantânea): anula feitiço do rival pagando {U} + devolvendo criatura virada no turno dele.
    const stackState = cast(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, manaPool: { ...NO_MANA, U: 1 } }, { ...DECK, manaPool: LOTS }),
      'shock',
      face('PLAYER'),
      'AI_1'
    );
    const withSense = hand({ ...stackState, activeSeatId: 'AI_1' }, 'Spider-Sense');
    const senseId = withSense.seats.PLAYER.hand[0];
    const sensePlay = duel.getHandPlays(withSense, 'PLAYER', senseId).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.equal(auto.getHandPlayBlock(withSense, 'PLAYER', senseId, sensePlay), undefined);
    const countered = resolve(duel.arenaUseHandPlay(withSense, 'PLAYER', senseId, sensePlay));
    assert.equal(countered.seats.PLAYER.life, 20, 'Shock foi anulado por Spider-Sense via web-slinging');
    assert.equal(get(countered, 'l'), undefined, 'criatura virada voltou para a mão');

    // Rival com 1 Planície e criatura virada usa Web-slinging {W} para baixar Spider-Man, Web-Slinger.
    const his = rival(
      table([], [on('l', LION, 'AI_1', { tapped: true }), ...lands('plains', 1, 'AI_1')], DECK, DECK),
      'Spider-Man, Web-Slinger'
    );
    assert.equal(his.seats.AI_1.battlefield.some((p) => p.cardId === id('Spider-Man, Web-Slinger')), true, 'rival usou web-slinging');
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
