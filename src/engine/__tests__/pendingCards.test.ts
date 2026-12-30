// Página Pendentes: a lista acompanha o motor, a busca acha pelos dois nomes e cada linha é marcada certo.
import assert from 'node:assert/strict';
import { CARDS_BY_ID } from '../catalog';
import { getDynamicCardRecord } from '../dynamicCards';
import { classifyMissing, markLines, PENDING_PAGE } from '../pendingCards';
import { findPending, loadPending } from '../pendingStore';
import { getUnplayedText } from '../unplayedText';
import { IDS } from './helpers/realCards';

const file = loadPending();
const listed = new Set(file.cards.map((c) => c.name));
const wrong = [...IDS].flatMap(([name, id]) => {
  const record = getDynamicCardRecord(id);
  const legal = record && Object.keys(record.legal ?? {}).length > 0;
  const pending = getUnplayedText(CARDS_BY_ID.get(id)!).length > 0;
  return listed.has(name) && !pending ? [`${name} já funciona`] : legal && pending && !listed.has(name) ? [`${name} falta na lista`] : [];
});
assert.deepEqual(wrong, [], 'lista velha: rode npx tsx scripts/sync-pending.ts <cartas.json>');
assert.ok(file.cards.length > 0 && file.cards.length < file.total);
assert.equal(listed.size, file.cards.length, 'sem carta repetida');
assert.ok(file.cards.every((c) => c.missing.length > 0 && c.why.length > 0));
console.log(`✔ ${file.cards.length} pendentes, e a lista bate com o motor`);

const first = findPending({});
assert.equal(first.cards.length, PENDING_PAGE);
assert.equal(first.found, file.cards.length);
assert.equal(first.pending, file.cards.length);
assert.ok(first.cards.every((c) => c.decks), 'as dos decks vêm primeiro');
assert.notEqual(findPending({ page: 1 }).cards[0].name, first.cards[0].name);
assert.equal(findPending({ onlyDecks: true }).found, first.inDecks);
assert.equal(findPending({ page: 9999 }).cards.length, 0);
console.log('✔ páginas e filtro dos decks');

const sample = file.cards.find((c) => c.pt && /[áéíóúãõç]/i.test(c.pt))!;
for (const q of [sample.name, sample.pt!, sample.pt!.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()]) assert.equal(findPending({ q }).cards[0].name, sample.name, q);
assert.equal(findPending({ q: 'Rhox' }).cards.some((c) => c.name === 'Rhox'), false, 'quem funciona não aparece');
for (const { id, cards } of first.causes.slice(0, 12)) assert.equal(findPending({ cause: id }).found, cards, id);
console.log('✔ busca pelos dois nomes, com ou sem acento, e filtro pelo que falta');

assert.equal(classifyMissing('Backup 1', 'Creature — Human'), 'Backup');
assert.equal(classifyMissing('Kicker {2}', 'Instant'), 'Kicker');
assert.equal(classifyMissing('Whenever you attack, draw a card.', 'Creature'), 'TRIGGER');
assert.equal(classifyMissing('Landfall — Whenever a land you control enters, draw a card.', 'Creature'), 'TRIGGER');
assert.equal(classifyMissing('{T}: Draw a card.', 'Creature'), 'ACTIVATED');
assert.equal(classifyMissing('−7: Draw a card.', 'Legendary Planeswalker'), 'LOYALTY');
assert.equal(classifyMissing('Draw a card.', 'Sorcery'), 'SPELL');
assert.equal(classifyMissing('Players can’t draw cards.', 'Enchantment'), 'STATIC');
assert.deepEqual(markLines('Voar (reminder)\nEscolha um —\n• A\n• B\n{T}: C', ['Escolha um —']), [
  { text: 'Voar', missing: false },
  { text: 'Escolha um —', missing: true },
  { text: '• A', missing: true },
  { text: '• B', missing: true },
  { text: '{T}: C', missing: false },
]);
assert.deepEqual(markLines(undefined, ['Flying']), [{ text: 'Flying', missing: true }]);
console.log('✔ tipo do que falta e linhas marcadas');
