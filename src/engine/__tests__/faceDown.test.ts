// Cartas viradas para baixo: Metamorfose, Megametamorfose, Disfarce, Manifestar e Manifestar pavor.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaTarget } from '../arenaDuel';
import { permanentAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { hideFaceDown } from '../pvpRooms';
import { getScryfallCardImageUrl } from '../scryfallArt';
import { getUnplayedText } from '../unplayedText';
import { NO_MANA } from './helpers/duelTrace';
import { LION, at, cast, count, face, get, hand, id, on, play, seat, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const stats = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key)!);
  return [power, toughness];
};
const lying = (s: ArenaDuelState) => s.seats.PLAYER.battlefield.find((p) => /~(?:fd|cl)$/.test(p.cardId))!;
const castDown = (s: ArenaDuelState) => {
  const held = s.seats.PLAYER.hand[0];
  const play1 = duel.getHandPlays(s, 'PLAYER', held).find((p) => p.kind === 'FACE_DOWN')!;
  assert.equal(play1.cost, '{3}');
  return settle(duel.arenaUseHandPlay(s, 'PLAYER', held, play1));
};
const ways = (s: ArenaDuelState, key: string) => {
  const perm = get(s, key)!;
  return permanentAbilities(CARDS_BY_ID.get(perm.cardId)!, perm);
};
const turnUp = (s: ArenaDuelState, key: string, way = 0, target?: ArenaTarget) => duel.arenaActivateCardAbility(s, 'PLAYER', key, ways(s, key)[way].id, target);

const tests: Array<[string, () => void]> = [
  ['Virada para baixo, a imagem é só o verso da carta', () => {
    assert.equal(getScryfallCardImageUrl(`${id('Exalted Angel')}~fd`, 'art_crop'), '/mtg-card-back.webp');
    assert.notEqual(getScryfallCardImageUrl(id('Exalted Angel'), 'art_crop'), '/mtg-card-back.webp');
  }],
  ['Nenhuma carta deste arquivo tem texto por fazer', () => {
    for (const name of ['Willbender', 'Exalted Angel', 'Aerie Bowmasters', 'Putrid Raptor', 'Museum Nightwatch', 'Soul Summons', 'Innocuous Rat', 'Hooded Hydra', 'Under the Skin', 'Trail of Mystery', 'Break Open']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
  ['Metamorfose: entra 2/2 sem nada, desvira sem usar a pilha', () => {
    let s = castDown(hand(table([], [], { manaPool: { ...NO_MANA, C: 3 } }), 'Exalted Angel'));
    const down = lying(s);
    assert.deepEqual(stats(s, down.instanceId), [2, 2]);
    assert.ok(!duel.arenaHasKeyword(down, 'flying'));
    assert.equal(turnUp(s, down.instanceId), s, 'sem mana não desvira');
    s = turnUp(seat(s, 'PLAYER', { manaPool: { ...NO_MANA, W: 4 } }), down.instanceId);
    assert.equal(s.stack.length, 0);
    assert.equal(get(s, down.instanceId)?.cardId, id('Exalted Angel'));
    assert.deepEqual(stats(s, down.instanceId), [4, 5]);
    assert.ok(duel.arenaHasKeyword(get(s, down.instanceId)!, 'flying'));
    assert.equal(s.seats.PLAYER.manaPool.W, 0);
  }],
  ['Quem morre virada para baixo vai para o cemitério como a carta que é', () => {
    const s = castDown(hand(table([], [], DECK, DECK), 'Exalted Angel'));
    const t = settle(play(s, 'Murder', at('PLAYER', lying(s).instanceId), 'AI_1'));
    assert.ok(t.seats.PLAYER.graveyard.includes(id('Exalted Angel')));
  }],
  ['Megametamorfose dá um marcador; Hooded Hydra ganha cinco', () => {
    const bow = turnUp(table([on('b', `${id('Aerie Bowmasters')}`)].map((p) => ({ ...p, cardId: `${p.cardId}~fd` }))), 'b');
    assert.equal(get(bow, 'b')?.counters.plusOne, 1);
    const hydra = turnUp(table([on('h', 'Hooded Hydra')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` }))), 'h');
    assert.equal(get(hydra, 'h')?.counters.plusOne, 5);
  }],
  ['Custo que não é mana: Putrid Raptor descarta um Zumbi', () => {
    const s = table([on('r', 'Putrid Raptor')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` })), [], { hand: [`${id('Walking Corpse')}#1`, `${LION}#2`] });
    const up = turnUp(s, 'r');
    assert.deepEqual(up.seats.PLAYER.hand, [`${LION}#2`]);
    assert.equal(turnUp(seat(s, 'PLAYER', { hand: [`${LION}#2`] }), 'r').seats.PLAYER.hand.length, 1);
    assert.match(get(turnUp(seat(s, 'PLAYER', { hand: [`${LION}#2`] }), 'r'), 'r')!.cardId, /~fd$/);
  }],
  ['Willbender: ao desvirar, muda o alvo do raio', () => {
    const s = table([on('w', 'Willbender')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` })), [], { life: 20 });
    const aimed = cast(s, 'Lightning Strike', face('PLAYER'), 'AI_1');
    const done = settle(turnUp(aimed, 'w'), 0, 0);
    assert.equal(done.seats.PLAYER.life, 20);
    assert.ok(done.log.some((l) => /alvo/i.test(l)));
  }],
  ['Disfarce: tem Salvaguarda 2 enquanto está virada', () => {
    const s = castDown(hand(table([]), 'Museum Nightwatch'));
    const down = lying(s);
    assert.match(down.cardId, /~cl$/);
    const poor = seat(s, 'AI_1', { manaPool: { ...NO_MANA, B: 2, C: 1 } });
    const saved = settle(play(poor, 'Murder', at('PLAYER', down.instanceId), 'AI_1'));
    assert.ok(get(saved, down.instanceId), 'sem 2 a mais a mágica é anulada');
  }],
  ['Manifestar: a carta do topo vira 2/2 e só a criatura desvira pelo custo de mana', () => {
    const s = play(table([], [], { deck: [LION, 'plains'] }), 'Soul Summons');
    const down = lying(s);
    assert.equal(down.manifested, true);
    assert.equal(s.seats.PLAYER.deck.length, 1);
    assert.equal(get(turnUp(s, down.instanceId), down.instanceId)?.cardId, LION);
    const land = play(table([], [], { deck: ['plains', 'plains'] }), 'Soul Summons');
    assert.equal(ways(land, lying(land).instanceId).length, 0);
    assert.deepEqual(stats(land, lying(land).instanceId), [2, 2]);
    // Conjurada por metamorfose, o custo de mana impresso não serve.
    const morph = castDown(hand(table([]), 'Exalted Angel'));
    assert.equal(ways(morph, lying(morph).instanceId).length, 1);
  }],
  ['Manifestar pavor: escolhe entre as duas do topo, a outra vai para o cemitério', () => {
    const base = table([on('l', LION)], [], { deck: ['plains', id('Exalted Angel'), 'forest'] });
    const s = settle(play(base, 'Under the Skin'), 1);
    assert.equal(lying(s).cardId, `${id('Exalted Angel')}~fd`);
    // Under the Skin ainda devolve uma permanente do cemitério para a mão.
    assert.ok([...s.seats.PLAYER.graveyard, ...s.seats.PLAYER.hand].some((c) => c.startsWith('plains')));
    assert.deepEqual(s.seats.PLAYER.deck, ['forest']);
  }],
  ['Trail of Mystery: outra carta reage a quem entra virada e a quem desvira', () => {
    const base = table([on('t', 'Trail of Mystery')], [], { deck: ['forest', 'forest', LION, LION] });
    const s = settle(castDown(hand(base, 'Exalted Angel')), 0);
    assert.ok(s.seats.PLAYER.hand.some((h) => h.startsWith('forest')), 'buscou um terreno básico');
    const up = settle(turnUp(s, lying(s).instanceId));
    assert.deepEqual(stats(up, s.seats.PLAYER.battlefield.at(-1)!.instanceId), [6, 7]);
  }],
  ['Break Open: desvira a criatura do rival', () => {
    const s = settle(play(table([], [on('a', 'Exalted Angel', 'AI_1')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` }))), 'Break Open', at('AI_1', 'a')));
    assert.equal(get(s, 'a')?.cardId, id('Exalted Angel'));
  }],
  ['O rival não vê qual carta está virada; o dono vê', () => {
    const s = table([on('a', 'Exalted Angel')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` })), [on('b', 'Willbender', 'AI_1')].map((p) => ({ ...p, cardId: `${p.cardId}~fd` })));
    const seen = JSON.stringify(hideFaceDown(s, 'PLAYER').seats);
    assert.ok(seen.includes(id('Exalted Angel')));
    assert.ok(!seen.includes(id('Willbender')));
    assert.deepEqual(stats(hideFaceDown(s, 'PLAYER'), 'b'), [2, 2]);
  }],
  ['Com os terrenos virando sozinhos, desvirar também paga sozinho', () => {
    const s = table([on('a', 'Exalted Angel'), ...[1, 2, 3, 4].map((n) => on(`p${n}`, 'plains'))].map((p, i) => (i ? p : { ...p, cardId: `${p.cardId}~fd` })), [], { manaPool: NO_MANA });
    const done = auto.arenaActivateCardAbilitySmart(s, 'PLAYER', 'a', ways(s, 'a')[0]);
    assert.equal(get(done, 'a')?.cardId, id('Exalted Angel'));
    assert.equal(count(done, 'PLAYER', (p) => p.tapped), 4);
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
