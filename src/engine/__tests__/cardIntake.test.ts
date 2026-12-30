// Carta nova só chega se a mesa joga o texto todo: boosters, mercado, leilão, trocas, prêmios, decks prontos e rivais.
import assert from 'node:assert/strict';
import intakeCards from './helpers/intakeCards.json';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS, TOP200_ARCHETYPES } from '../catalog';
import { generateDraftPack } from '../boosterDraft';
import { openVirtualSetBooster } from '../boosterEngine';
import { completeOrStandIn, isCardComplete } from '../cardIntake';
import * as career from '../career';
import { getDynamicCardRecord, registerDynamicCards, unregisterDynamicCards } from '../dynamicCards';
import { buildLegalNpcDeckForFormat, filterDeckIdsForFormat, getPlayableArchetype, type MtgFormatId } from '../formats';
import { compileScryfallCard, type ScryfallCardRaw } from '../scryfallCard';
import { STORY_CHAPTERS_BY_ID } from '../storyCampaign';
import { getUnplayedText } from '../unplayedText';

const RAWS = intakeCards as unknown as ScryfallCardRaw[];
const RECORDS = RAWS.map((raw) => compileScryfallCard(raw)!);
const FORMATS: MtgFormatId[] = ['STANDARD', 'MODERN', 'LEGACY', 'PAUPER', 'COMMANDER'];
const incomplete = (ids: Iterable<string>) => [...new Set(ids)].filter((id) => !isCardComplete(CARDS_BY_ID.get(id)!));
const withCards = <T>(run: () => T): T => {
  registerDynamicCards(RECORDS, false);
  try {
    return run();
  } finally {
    unregisterDynamicCards(RECORDS.map((r) => r.card.id));
  }
};

/** O servidor de mentira: a edição pedida tem as cartas de `edition`. */
let edition = RAWS;
globalThis.fetch = (async (url: string, init?: { body: string }) => {
  if (String(url).startsWith('/api/scryfall?')) return new Response(JSON.stringify({ data: edition, has_more: false }));
  assert.equal(url, '/api/scryfall-resolve');
  const { names } = JSON.parse(init!.body) as { names: string[] };
  return new Response(JSON.stringify({ resolved: RECORDS.filter((r) => names.includes(r.exactName)), failed: [] }));
}) as typeof fetch;

const tests: Array<[string, () => void | Promise<void>]> = [
  ['A regra é a mesma do aviso na tela', () => withCards(() => {
    const gaps = RECORDS.filter(({ card }) => getUnplayedText(card).length > 0);
    assert.ok(gaps.length > 10, 'o teste precisa de cartas com lacuna: trocar as que o motor já aprendeu');
    for (const { card } of gaps) assert.equal(career.isCareerCardPlayable(card.id, null), false, card.name);
    // O motor aprendeu esta: ela volta sozinha, sem lista de nomes.
    assert.ok(career.isCareerCardPlayable(RECORDS.find((r) => r.exactName === 'Mycoloth')!.card.id, null));
    for (const { card } of RECORDS) if (isCardComplete(card)) assert.deepEqual(getUnplayedText(card), [], card.name);
    assert.ok(isCardComplete(CARDS_BY_ID.get('lightning-bolt')!));
  })],
  ['Booster da carreira: só cartas completas, e as trocadas saem do catálogo', async () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const made = await career.prepareEditionBooster('ala', { formatId: 'LEGACY', rngSeed: seed, rngCursor: 0 });
      assert.ok(made.ok, made.error);
      assert.deepEqual(incomplete(made.pack.map((c) => c.cardId)), []);
      const kept = RECORDS.filter((r) => getDynamicCardRecord(r.card.id)).map((r) => r.card.id);
      assert.deepEqual(kept.filter((id) => !made.pack.some((c) => c.cardId === id)), []);
      unregisterDynamicCards(kept);
    }
  }],
  ['Booster avulso: só cartas completas, na raridade certa', async () => {
    for (let i = 0; i < 40; i += 1) {
      const { cards } = await openVirtualSetBooster('ala');
      assert.equal(cards.length, 15);
      assert.deepEqual(incomplete(cards.map((c) => c.localCardId!)), []);
      assert.equal(cards.filter((c) => c.slot === 'COMMON' && c.rarity !== 'common').length, 0);
      const kept = RECORDS.filter((r) => getDynamicCardRecord(r.card.id)).map((r) => r.card.id);
      assert.deepEqual(kept.filter((id) => !cards.some((c) => c.localCardId === id)), []);
      unregisterDynamicCards(kept);
    }
  }],
  ['Edição sem carta completa não abre e não deixa nada no catálogo', async () => {
    edition = withCards(() => RAWS.filter((_, i) => !isCardComplete(RECORDS[i].card)));
    const made = await career.prepareEditionBooster('con', { formatId: 'LEGACY', rngSeed: 1, rngCursor: 0 });
    assert.equal(made.ok, false);
    assert.equal(made.tooFew, true);
    await assert.rejects(() => openVirtualSetBooster('con'));
    assert.equal(RECORDS.some((r) => getDynamicCardRecord(r.card.id)), false);
    edition = RAWS;
  }],
  ['Edição pequena enche o booster repetindo as cartas completas que tem', async () => {
    edition = withCards(() => RAWS.filter((_, i) => isCardComplete(RECORDS[i].card)).slice(0, 5));
    for (let seed = 1; seed <= 20; seed += 1) {
      const made = await career.prepareEditionBooster('con', { formatId: 'LEGACY', rngSeed: seed, rngCursor: 0 });
      assert.ok(made.ok, made.error);
      assert.equal(made.pack.length, career.getEditionBoosterProfile(career.getCareerEdition('con')!).cardCount);
      assert.equal(new Set(made.pack.map((c) => c.cardId)).size, edition.length);
      assert.deepEqual(incomplete(made.pack.map((c) => c.cardId)), []);
      unregisterDynamicCards(RECORDS.map((r) => r.card.id));
    }
    edition = RAWS;
  }],
  ['Mercado, trocas, leilão, olheiro e deck inicial', () => withCards(() => {
    for (const formatId of FORMATS) {
      assert.deepEqual(incomplete(career.getCareerNewCardPool(formatId).map((c) => c.id)), [], formatId);
      assert.deepEqual(incomplete(career.getCareerBoosterPool(formatId).map((c) => c.id)), [], formatId);
      for (const id of ['AGGRO', 'MIDRANGE', 'CONTROL'] as career.CareerBasicDeckId[]) {
        const { deck, collection } = career.buildCareerStarterDeck(formatId, id);
        assert.deepEqual(incomplete([...deck.entries.map((e) => e.cardId), ...Object.keys(collection), ...(deck.commanderCardId ? [deck.commanderCardId] : [])]), [], `${formatId} ${id}`);
      }
    }
  })],
  ['Decks dos rivais, decks prontos e draft', () => withCards(() => {
    for (const formatId of FORMATS) {
      for (let i = 0; i < 50; i += 7) assert.deepEqual(incomplete(career.buildCareerOpponentDeck(career.getCareerOpponent(i), formatId)), [], `${formatId} ${i}`);
      const raw = ['goldspan-dragon', 'bonecrusher-giant', 'mountain', 'lightning-bolt'];
      const { deckCardIds, commanderCardId } = buildLegalNpcDeckForFormat(raw, formatId, 'nicol-bolas-dragon-god');
      assert.deepEqual(incomplete([...deckCardIds, ...(commanderCardId ? [commanderCardId] : [])]), [], formatId);
    }
    for (const arch of TOP200_ARCHETYPES.slice(0, 40)) assert.deepEqual(incomplete(getPlayableArchetype(arch).entries.map((e) => e.cardId)), [], arch.id);
    for (let i = 0; i < 30; i += 1) assert.deepEqual(incomplete(generateDraftPack()), []);
    assert.ok(SEED_NPCS.length > 0);
  })],
  ['Prêmios da história: carta completa da mesma raridade', () => {
    for (const { rewardCardId } of STORY_CHAPTERS_BY_ID.values()) {
      const promised = CARDS_BY_ID.get(rewardCardId)!;
      const given = completeOrStandIn(promised);
      assert.ok(isCardComplete(given), rewardCardId);
      assert.equal(given.tierCap, promised.tierCap);
      if (isCardComplete(promised)) assert.equal(given.id, promised.id);
    }
    assert.ok(ALL_CARDS.some((c) => c.tierCap === 'RELIC' && isCardComplete(c)));
  }],
  ['O que o jogador já tem fica: coleção da carreira e deck próprio', () => {
    assert.ok(!isCardComplete(CARDS_BY_ID.get('goldspan-dragon')!));
    assert.ok(career.getCareerCardPool('LEGACY').some((c) => c.id === 'goldspan-dragon'));
    const mine = filterDeckIdsForFormat([...Array(4).fill('goldspan-dragon'), ...Array(4).fill('lightning-bolt'), ...Array(10).fill('mountain')], 'LEGACY');
    assert.ok(mine.includes('goldspan-dragon'));
  }],
];

async function main() {
  let failed = 0;
  for (const [name, run] of tests) {
    try {
      await run();
      console.log(`✔ ${name}`);
    } catch (err) {
      failed += 1;
      console.log(`✘ ${name}\n${err instanceof Error ? err.stack : err}`);
    }
  }
  if (failed > 0) process.exit(1);
}
void main();
