// Os Brackets oficiais do Commander na carreira: limites, decks dos rivais e jeito de jogar.
import assert from 'node:assert/strict';
import DATA from '@/data/commanderBrackets.json';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { isCardComplete } from '../cardIntake';
import { COMMANDER_BRACKETS, getFightLevel, isFastManaChanger, readDeckBracket } from '../commanderBrackets';
import { buildCareerTableDeck, createCareerSave, getCareerEventOpponent, getCareerEventTerms, getCareerNewCardPool, getCareerOpponent, getCareerSeasonDeck, CAREER_SEASON_NPCS, type CareerOpponentDef } from '../career';
import { pickPlannedCast } from '../arenaAutomation';
import { createArenaDuel } from '../arenaDuel';
import { getRivalOnlyCards, registerDynamicCards, resolveDynamicAliasCard, unregisterDynamicCards } from '../dynamicCards';
import { getExactCardName } from '../banlist';
import { buildLegalNpcDeckForFormat, getDeckFormatIssue } from '../formats';
import { hand, on, table } from './helpers/realCards';
import { NO_MANA } from './helpers/duelTrace';

const idOf = (name: string) => getRivalOnlyCards().find((r) => r.exactName === name)!.card.id;
const entries = (ids: string[]) => [...new Set(ids)].map((cardId) => ({ cardId, qty: ids.filter((x) => x === cardId).length }));
const season = (level: number): CareerOpponentDef[] =>
  CAREER_SEASON_NPCS.map((n) => {
    const d = getCareerSeasonDeck(n.id, 1, 'COMMANDER')!;
    return { id: n.id, name: n.name, title: '', style: d.style, colors: d.colors, commander: d.commander, seed: d.seed, difficulty: level };
  });

const tests: Array<[string, () => void]> = [
  ['A lista oficial tem 59 Game Changers, 12 de mana rápida', () => {
    assert.deepEqual([new Set(DATA.gameChangers).size, new Set(DATA.fastMana).size], [59, 12]);
    assert.ok(DATA.fastMana.every((n) => DATA.gameChangers.includes(n)));
  }],
  ['Um deck é lido pelos limites oficiais', () => {
    const read = (...names: string[]) => readDeckBracket(names.map(idOf)).minimum;
    assert.equal(readDeckBracket(['plains']).minimum, 2);
    assert.equal(read('Rhystic Study', 'Smothering Tithe', 'Cyclonic Rift'), 3);
    assert.equal(read('Rhystic Study', 'Smothering Tithe', 'Cyclonic Rift', 'Demonic Tutor'), 4);
    assert.equal(read('Mana Vault'), 4, 'mana rápida só a partir do 4');
    assert.equal(read('Mana Vault', 'Chrome Mox', 'Mox Diamond', 'Ancient Tomb'), 5);
    assert.equal(read('Rhystic Study', 'Smothering Tithe', 'Cyclonic Rift', 'Demonic Tutor', 'Vampiric Tutor', 'Gamble', 'Mystical Tutor'), 5);
  }],
  ['Todo rival de Commander leva 99 cartas legais dentro do Bracket dele', () => {
    for (const rule of COMMANDER_BRACKETS) {
      const level = rule.bracket;
      const rivals = [...season(level), ...Array.from({ length: 10 }, (_, i) => getCareerOpponent((level - 1) * 10 + i))];
      const lists = new Set<string>();
      let changers = 0;
      for (const rival of rivals) {
        const { deckCardIds, commanderCardId, gameChangers } = buildCareerTableDeck(rival, 'COMMANDER');
        const who = `${rival.id}, Bracket ${level}`;
        assert.equal(deckCardIds.length, 99, who);
        assert.equal(getDeckFormatIssue(entries(deckCardIds), 'COMMANDER', commanderCardId), undefined, who);
        assert.ok(deckCardIds.every((id) => isCardComplete(CARDS_BY_ID.get(id)!)), who);
        const facts = readDeckBracket([...deckCardIds, commanderCardId!]);
        assert.ok(facts.minimum <= Math.max(2, level), `${who}: ${JSON.stringify(facts)}`);
        assert.ok(gameChangers.length <= rule.gameChangers && gameChangers.filter(isFastManaChanger).length <= rule.fastMana, who);
        if (level >= 3) assert.ok(gameChangers.length >= 2, `${who}: ${gameChangers.length}`);
        // A mesa não troca nada na lista.
        const seated = buildLegalNpcDeckForFormat(deckCardIds, 'COMMANDER', commanderCardId);
        assert.deepEqual([seated.commanderCardId, [...seated.deckCardIds].sort()], [commanderCardId, [...deckCardIds].sort()], who);
        if (rival.commander) assert.equal(commanderCardId, rival.commander, who);
        lists.add([...deckCardIds].sort().join());
        changers += gameChangers.length;
      }
      assert.equal(lists.size, rivals.length, `Bracket ${level}: decks repetidos`);
      console.log(`    Bracket ${level}: ${(changers / rivals.length).toFixed(1)} Game Changers por deck`);
    }
  }],
  ['As cartas só dos rivais não aparecem para o jogador até ele ganhar uma', () => {
    const study = getRivalOnlyCards().find((r) => r.exactName === 'Rhystic Study')!;
    const listed = () => ALL_CARDS.some((c) => c.id === study.card.id);
    assert.ok(!listed() && !getCareerNewCardPool('COMMANDER').some((c) => c.id === study.card.id) && !resolveDynamicAliasCard('Rhystic Study'));
    registerDynamicCards([study], false);
    assert.ok(listed() && resolveDynamicAliasCard('Rhystic Study')?.id === study.card.id);
    unregisterDynamicCards([study.card.id]);
    assert.ok(!listed() && CARDS_BY_ID.has(study.card.id));
    assert.equal(getExactCardName(study.card.id), 'Rhystic Study');
  }],
  ['O nível mostrado é o do deck e o do jeito de jogar', () => {
    const save = createCareerSave({ formatId: 'COMMANDER', basicDeckId: 'MIDRANGE', seed: 5, now: new Date('2027-01-04T15:00:00Z') });
    for (const hardness of ['EASY', 'NORMAL', 'LEGEND'] as const) {
      for (const league of [0, 5]) {
        const at = { ...save, hardness, league };
        for (const event of at.events) assert.equal(getCareerEventOpponent(at, event).difficulty, Math.min(5, getCareerEventTerms(at, event).difficulty), event.id);
      }
    }
    assert.equal(getFightLevel(3, 'COMMANDER').label, 'Bracket 3, Clash');
    assert.equal(getFightLevel(6, 'COMMANDER').level, 5);
    assert.equal(getFightLevel(3, 'MODERN').label, 'Nível 3, Veterano', 'Brackets só existem no Commander');
  }],
  ['Um duelo de Commander começa com esse deck', () => {
    const rival = season(4)[0];
    const deck = buildCareerTableDeck(rival, 'COMMANDER');
    const s = createArenaDuel({ format: '1V1', difficulty: 4, startingLifeMode: 'COMMANDER_40', activeLocation: null, mtgFormat: 'COMMANDER', playerDeckCardIds: Array(99).fill('plains'), primaryOpponent: { ...SEED_NPCS[0], ...deck } });
    const foe = s.seats.AI_1;
    assert.equal(foe.commanderCardId, rival.commander);
    assert.equal(foe.deck.length + foe.hand.length + foe.battlefield.length, 99);
  }],
  ['Pedra de mana antes da carta cara, e mana guardada para anular', () => {
    const lands = (n: number, land: string) => Array.from({ length: n }, (_, i) => on(`l${i}`, land));
    const s = { ...hand(table(lands(2, 'island'), [], { manaPool: NO_MANA }), 'sol-ring', 'air-elemental'), difficulty: 3 as const };
    assert.equal(pickPlannedCast(s, 'PLAYER', [s.seats.PLAYER.hand[0]]), s.seats.PLAYER.hand[0]);
    const five = (difficulty: 3 | 4) => {
      const t = { ...hand(table(lands(5, 'island'), [], { manaPool: NO_MANA }), 'counterspell', 'air-elemental', 'phantom-monster', 'spectral-sailor'), difficulty };
      const pick = pickPlannedCast(t, 'PLAYER', t.seats.PLAYER.hand.slice(1));
      return pick && t.seats.PLAYER.hand.indexOf(pick);
    };
    assert.deepEqual([five(3), five(4)], [undefined, 3], 'com 5 terrenos e uma anulação de 2, sobra para a carta barata');
  }],
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').slice(0, 14).join('\n')}`); }
}
if (bad) process.exit(1);
