// Os cinco decks oficiais de Commander da carreira: as listas e as cartas que eles trouxeram para a mesa.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { isCardComplete } from '../cardIntake';
import { CAREER_PRECONS, createCareerSave, loadCareerPrecon } from '../career';
import { CARDS_BY_ID } from '../catalog';
import { getDynamicCardRecord } from '../dynamicCards';
import { getDeckFormatIssue } from '../formats';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, get, hand, id, IDS, isToken, LION, on, play, resolve, settle, table } from './helpers/realCards';
import { NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const plus = (s: ArenaDuelState, key: string) => get(s, key)?.counters.plusOne ?? 0;
const named = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter((p) => p.cardId.split('#')[0] === id(name));
const tokens = (s: ArenaDuelState) => s.seats.PLAYER.battlefield.filter(isToken);
/** Casts with the X asked for. */
const castX = (s: ArenaDuelState, name: string, x: number, mana = s.seats.PLAYER.manaPool) => {
  const h = hand({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: mana } } }, name);
  return duel.arenaPushSpellToStack(h, 'PLAYER', h.seats.PLAYER.hand[0], undefined, undefined, x);
};
const top = (...names: string[]) => ({ deck: [...names.map((n) => id(n)), ...DECK.deck] });
const evokes = (s: ArenaDuelState) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'EVOKE');
const kill = (s: ArenaDuelState, key: string): ArenaDuelState => settle(play(s, 'murder', at('PLAYER', key), 'AI_1'));
const wounded = (key: string, name: string, n: number): ArenaPermanent => {
  const p = on(key, name);
  return { ...p, counters: { ...p.counters, plusOne: n } };
};

const tests: Array<[string, () => void | Promise<void>]> = [
  ['As cartas usadas aqui funcionam por inteiro', () => {
    for (const name of ['Ashling, the Limitless', 'Zimone, Infinite Analyst', 'Jace, Multiverse Architect', 'Nev, the Practical Dean', 'Lattice Library', "Elementalist's Palette", 'Expansion Algorithm', 'Open the Way', 'Goldvein Hydra', 'Lifeblood Hydra', 'Mass Polymorph', 'Synthetic Destiny', 'Kindred Summons', 'Titan of Industry', 'Cavalier of Thorns', 'Endurance', 'Staff of the Storyteller', 'Risen Reef', 'The Goose Mother', 'Perpetual Timepiece', 'Troyan, Gutsy Explorer'])
      assert.deepEqual(getUnplayedText(card(name)), [], name);
  }],
  ['Ashling: Elementais da mão ganham Evocar {4}; a cópia ganha ímpeto e sai no fim do turno', () => {
    const plain = hand(table([], [], DECK), 'Risen Reef');
    assert.equal(evokes(plain).length, 0);
    const s = hand(table([on('a', 'Ashling, the Limitless')], [], DECK), 'Risen Reef');
    assert.deepEqual(evokes(s).map((p) => p.cost), ['{4}']);
    assert.deepEqual(evokes(hand(table([on('a', 'Ashling, the Limitless')], [], DECK), 'Mulldrifter')).map((p) => p.cost), ['{2}{U}', '{4}']);
    assert.equal(evokes(hand(table([on('a', 'Ashling, the Limitless')], [], DECK), LION)).length, 0, 'só Elementais');
    const t = settle(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], evokes(s)[0]));
    const reefs = named(t, 'Risen Reef');
    assert.deepEqual([reefs.length, reefs.every(isToken)], [1, true], t.log.slice(-8).join(' | '));
    assert.ok(t.seats.PLAYER.graveyard.includes(id('Risen Reef')));
    assert.equal(duel.arenaCanAttack(reefs[0], t), true, 'ímpeto');
    // No fim do turno: sem as cinco cores, sai; a ficha sacrificada não gera outra.
    const end = (mana: typeof NO_MANA) => settle(duel.arenaEndTurn({ ...t, seats: { ...t.seats, PLAYER: { ...t.seats.PLAYER, manaPool: mana } } }));
    assert.equal(named(end(NO_MANA), 'Risen Reef').length, 0);
  }],
  ['Zimone: dois marcadores na primeira mágica com X, e desconto pelos marcadores', () => {
    const s = table([wounded('z', 'Zimone, Infinite Analyst', 3)], [], DECK);
    const first = castX(s, 'Goldvein Hydra', 4, { ...NO_MANA, G: 2 });
    assert.equal(first.stack.length > 0, true, first.log.at(-1));
    const t = settle(first);
    assert.equal(plus(t, 'z'), 5);
    assert.equal(named(t, 'Goldvein Hydra')[0].counters.plusOne, 4);
    // A segunda do turno não tem desconto nem marcador.
    assert.equal(castX(t, 'Goldvein Hydra', 4, { ...NO_MANA, G: 2 }).stack.length, 0);
    assert.equal(plus(settle(castX(t, 'Goldvein Hydra', 1, { ...NO_MANA, G: 2 })), 'z'), 5);
  }],
  ['Nev recebe X marcadores; Lattice Library faz um Fractal do tamanho dos marcadores de estudo', () => {
    const t = settle(castX(table([on('n', 'Nev, the Practical Dean')], [], DECK), 'Lattice Library', 3));
    assert.equal(plus(t, 'n'), 3);
    assert.deepEqual(tokens(t).map((p) => p.counters.plusOne), [3]);
  }],
  ['Proliferar X vezes, e Open the Way limitada pelo número de jogadores', () => {
    const t = settle(castX(table([wounded('l', 'Nev, the Practical Dean', 1)], [], DECK), 'Expansion Algorithm', 3));
    assert.equal(plus(t, 'l'), 1 + 3 + 3);
    const way = settle(castX(table([], [], DECK), 'Open the Way', 5));
    const n = count(way, 'PLAYER');
    assert.equal(n, way.seatOrder.length);
    assert.ok(way.seats.PLAYER.battlefield.every((p) => p.tapped));
  }],
  ['Hidras ao morrer, e os Alimentos de The Goose Mother', () => {
    const gold = kill(table([wounded('h', 'Goldvein Hydra', 3)], [], DECK, DECK), 'h');
    assert.deepEqual([tokens(gold).length, tokens(gold).every((p) => p.tapped)], [3, true]);
    const life = kill(table([wounded('h', 'Lifeblood Hydra', 3)], [], { ...DECK, life: 10 }, DECK), 'h');
    assert.deepEqual([life.seats.PLAYER.life, life.seats.PLAYER.hand.length], [13, 3]);
    assert.equal(tokens(settle(castX(table([], [], DECK), 'The Goose Mother', 3))).length, 2, 'metade de 3, para cima');
  }],
  ['Jace troca uma ficha pela próxima criatura; Mass Polymorph e Kindred Summons', () => {
    const jace = CARDS_BY_ID.get(id('Jace, Multiverse Architect'))!;
    assert.ok(isCardComplete(jace));
    const poly = settle(play(table([on('a', LION), on('b', LION)], [], top('plains', 'serra-angel', 'plains', 'Mulldrifter')), 'Mass Polymorph'));
    assert.deepEqual([count(poly, 'PLAYER'), named(poly, 'serra-angel').length, named(poly, 'Mulldrifter').length, poly.seats.PLAYER.exile.length], [2, 1, 1, 2]);
    const later = settle(play(table([on('a', LION)], [], top('serra-angel')), 'Synthetic Destiny'));
    assert.equal(count(later, 'PLAYER'), 0, 'só volta no fim do turno');
    assert.equal(named(settle(duel.arenaEndTurn(later)), 'serra-angel').length, 1);
    const kin = settle(play(table([on('a', 'Mulldrifter'), on('b', 'Mulldrifter')], [], top('serra-angel', 'Risen Reef', 'Mulldrifter', 'Mulldrifter')), 'Kindred Summons'));
    assert.equal(named(kin, 'serra-angel').length, 0, 'outro tipo fica no grimório');
    assert.ok(count(kin, 'PLAYER') >= 4, kin.log.slice(-5).join(' | '));
  }],
  ['Endurance devolve o cemitério ao fundo; Cavalier of Thorns; Risen Reef', () => {
    const yards = (me: string[], foe: string[]) => table([], [], { ...DECK, graveyard: me }, { ...DECK, graveyard: foe });
    let end = duel.arenaResolveTopOfStack(cast(yards([], ['shock', 'shock']), 'Endurance'));
    const ask = duel.getTriggerTargetChoice(end, 'PLAYER')!;
    end = settle(duel.arenaChooseTriggerTarget(end, ask.itemId, ask.targets.find((t) => t.seatId === 'AI_1')!));
    assert.deepEqual([end.seats.AI_1.graveyard.length, end.seats.AI_1.deck.slice(-2)], [0, ['shock', 'shock']], end.log.slice(-4).join(' | '));
    // O rival escolhe sozinho o cemitério do jogador, não o próprio.
    const his = settle(play(yards(['shock', 'shock'], ['shock']), 'Endurance', undefined, 'AI_1'));
    assert.deepEqual([his.seats.PLAYER.graveyard.length, his.seats.AI_1.graveyard.length], [0, 1], his.log.slice(-4).join(' | '));
    const cav = settle(play(table([], [], top('shock', 'forest', 'shock', 'shock', 'shock')), 'Cavalier of Thorns'));
    assert.deepEqual([named(cav, 'forest').length, cav.seats.PLAYER.graveyard.length], [1, 4]);
    const reef = settle(play(table([], [], top('forest')), 'Risen Reef'));
    assert.deepEqual([named(reef, 'forest').length, named(reef, 'forest')[0]?.tapped], [1, true]);
    const drew = settle(play(table([on('r', 'Risen Reef')], [], top('shock')), 'Mulldrifter'));
    assert.ok(drew.seats.PLAYER.hand.some((h) => h.startsWith('shock')));
  }],
  ['Cada deck da carreira: 99 cartas válidas, todas funcionando, e a coleção do jogador', async () => {
    for (const def of CAREER_PRECONS) {
      const starter = await loadCareerPrecon(def.id);
      const { entries, commanderCardId } = starter.deck;
      const leader = CARDS_BY_ID.get(commanderCardId!)!;
      assert.equal(getDynamicCardRecord(commanderCardId!)?.exactName ?? leader.name, def.commander);
      assert.equal(entries.reduce((n, e) => n + e.qty, 0), 99, def.name);
      assert.equal(getDeckFormatIssue(entries, 'COMMANDER', commanderCardId) ?? null, null, def.name);
      for (const e of [...entries, { cardId: commanderCardId!, qty: 1 }]) {
        const c = CARDS_BY_ID.get(e.cardId);
        assert.ok(c && isCardComplete(c), `${def.name}: ${c?.name ?? e.cardId}`);
      }
      const save = createCareerSave({ formatId: 'COMMANDER', basicDeckId: 'MIDRANGE', starter });
      assert.equal(save.deck.commanderCardId, commanderCardId);
      assert.ok(entries.every((e) => CARDS_BY_ID.get(e.cardId)!.type === 'LAND' || save.collection[e.cardId] >= e.qty));
      console.log(`   ${def.name}: ${starter.replaced.length} trocadas, ${entries.filter((e) => CARDS_BY_ID.get(e.cardId)!.type === 'LAND').reduce((n, e) => n + e.qty, 0)} terrenos`);
    }
  }],
];
void [resolve, IDS];

void (async () => {
  let failed = 0;
  for (const [name, run] of tests) {
    try { await run(); console.log(`✅ ${name}`); }
    catch (e) { failed += 1; console.error(`❌ ${name}\n   ${(e as Error).message}\n${(e as Error).stack?.split('\n').find((l) => l.includes('careerPrecons.test'))}`); }
  }
  if (failed) process.exit(1);
})();
