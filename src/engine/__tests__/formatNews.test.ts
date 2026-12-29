import assert from 'node:assert/strict';
import { getBannedNames, getStandardSetCodes, LEGALITY_UPDATED_AT, type LegalityFormat } from '../banlist';
import { describeCardStatus, FORMAT_ANNOUNCEMENTS, NEWS_VERSION, SITE_NEWS, STANDARD_ROTATION } from '../formatNews';
import { MTG_FORMATS } from '../formats';

const dates = FORMAT_ANNOUNCEMENTS.map((a) => a.date);
assert.deepEqual(dates, [...dates].sort().reverse(), 'anúncios do mais novo para o mais antigo');
assert.ok(dates[0] <= LEGALITY_UPDATED_AT, 'há anúncio mais novo que as listas: rode scripts/sync-legalities.ts');
assert.ok(FORMAT_ANNOUNCEMENTS.every((a) => a.url.startsWith('https://magic.wizards.com/') && a.changes.length > 0));

// The latest word about each card has to match the official list in use.
const seen = new Set<string>();
for (const change of FORMAT_ANNOUNCEMENTS.flatMap((a) => a.changes)) {
  const key = `${change.card}|${change.format}`;
  if (seen.has(key)) continue;
  seen.add(key);
  assert.equal(getBannedNames(change.format).includes(change.card), change.kind === 'BANNED', `${key} não bate com a lista oficial`);
  assert.ok(change.why.length > 10 && change.why.length < 160, `${key}: motivo curto`);
}
console.log(`✔ ${seen.size} mudanças batem com as listas oficiais`);

for (const { id } of MTG_FORMATS) {
  const names = getBannedNames(id as LegalityFormat);
  assert.ok(names.length > 0 && new Set(names).size === names.length, `${id} tem lista sem repetição`);
}
assert.equal(STANDARD_ROTATION.sets.length, 6);
const standard = getStandardSetCodes();
assert.ok(STANDARD_ROTATION.sets.every((c) => standard.includes(c)) || STANDARD_ROTATION.sets.every((c) => !standard.includes(c)), 'a rotação sai inteira ou não saiu');
console.log('✔ listas de banidas e rotação do Padrão');

assert.equal(describeCardStatus('legal', 'COMMANDER').text, 'Pode usar 1 cópia');
assert.equal(describeCardStatus('banned', 'LEGACY').status, 'BANNED');
assert.equal(describeCardStatus('not_legal', 'PAUPER').status, 'OUT');
assert.equal(describeCardStatus(undefined, 'MODERN').status, 'OUT');
assert.ok(NEWS_VERSION.startsWith([dates[0], SITE_NEWS[0].date].sort()[1]));
console.log('✔ resposta de "posso usar esta carta" e aviso de novidade');
