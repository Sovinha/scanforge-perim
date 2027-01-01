// Até cinco decks por carreira, feitos da mesma coleção.
import assert from 'node:assert/strict';
import {
  addCareerDeck, CAREER_DECK_MAX, createCareerSave, getCareerDeckIssue, getCareerDeckName, getCareerDecks, getCareerDeckSlot, getCareerSpareCopies,
  normalizeCareerSave, removeCareerDeck, renameCareerDeck, selectCareerDeck, sellCareerCard, setCareerCommander, startCareerEvent, type CareerSave,
} from '../career';

const names = (s: CareerSave) => getCareerDecks(s).map(getCareerDeckName);
const base = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 7, now: new Date('2027-01-04T15:00:00Z') });
const again = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;

// Carreira antiga, sem a lista: um deck só, igual ao de antes.
{
  const old = { ...base };
  delete old.otherDecks;
  delete old.deckSlot;
  assert.deepEqual(names(again(old)), ['Deck 1']);
  assert.deepEqual(again(old).deck.entries, base.deck.entries);
}

// Criar, trocar e voltar: cada deck fica no lugar e com as próprias cartas.
let s = addCareerDeck(base);
assert.deepEqual([names(s), getCareerDeckSlot(s), s.deck.entries.length], [['Deck 1', 'Deck 2'], 1, 0]);
assert.ok(getCareerDeckIssue(s), 'deck vazio não joga');
assert.equal(startCareerEvent(s, s.events[0].id).ok, false);
s = renameCareerDeck(s, 'Meu controle');
s = { ...s, deck: { ...s.deck, entries: [base.deck.entries[0]] } };
s = selectCareerDeck(s, 0);
assert.deepEqual([names(s), getCareerDeckSlot(s)], [['Deck 1', 'Meu controle'], 0]);
assert.deepEqual(s.deck.entries, base.deck.entries);
assert.equal(getCareerDeckIssue(s), null);
assert.deepEqual(again(s).otherDecks![0].entries, [base.deck.entries[0]]);
assert.deepEqual(names(again(s)), names(s));

// No máximo cinco.
let five = s;
for (let i = 0; i < 8; i += 1) five = addCareerDeck(five, true);
assert.equal(getCareerDecks(five).length, CAREER_DECK_MAX);
assert.equal(new Set(names(five)).size, CAREER_DECK_MAX, 'nomes sem repetir');
assert.equal(getCareerDecks(again({ ...five, otherDecks: [...five.otherDecks!, ...five.otherDecks!] })).length, CAREER_DECK_MAX);

// Desmontar não gasta cartas, mantém os nomes e nunca deixa a carreira sem deck.
let fewer = removeCareerDeck(selectCareerDeck(five, 0));
assert.deepEqual([names(fewer), fewer.collection], [names(five).slice(1), five.collection]);
for (let i = 0; i < 8; i += 1) fewer = removeCareerDeck(fewer);
assert.equal(getCareerDecks(fewer).length, 1);

// Carta usada num deck guardado não é vendida; a mesma cópia serve a vários.
const used = base.deck.entries.find((e) => base.collection[e.cardId] === e.qty && getCareerSpareCopies(base, e.cardId) === 0)!;
const apart = addCareerDeck(base);
assert.equal(getCareerSpareCopies(apart, used.cardId), 0);
assert.equal(sellCareerCard(apart, used.cardId), apart);
assert.equal(getCareerSpareCopies(addCareerDeck(base, true), used.cardId), 0);

// Trocar de comandante devolve o anterior às 99.
const cmd = createCareerSave({ formatId: 'COMMANDER', basicDeckId: 'MIDRANGE', seed: 7 });
const first = cmd.deck.commanderCardId!;
const other = cmd.deck.entries[0].cardId;
const led = setCareerCommander(cmd, other);
assert.equal(led.deck.commanderCardId, other);
assert.ok(led.deck.entries.some((e) => e.cardId === first) && !led.deck.entries.some((e) => e.cardId === other));
assert.equal(setCareerCommander(addCareerDeck(cmd), first).deck.entries.length, 0);

console.log('✅ decks da carreira: criar, trocar, nomear, desmontar, limite de cinco e venda protegida');
