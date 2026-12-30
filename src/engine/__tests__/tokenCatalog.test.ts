import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createArenaDuel, getArenaPermanentCardDef } from '../arenaDuel';
import { artCopyUrl } from '../artPath';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { ALL_CARDS } from '../catalog';
import { textTokenId, ensureTextToken } from '../dynamicCards';
import { PREDEFINED_TOKEN_SPECS } from '../mtgAdvancedMechanics';
import { cleanTokenChoices, findTokenKinds, getDeckTokens, isTokenCard, setTokenCatalog, tokenArtUrl, tokenImage, type TokenCatalog } from '../tokenCatalog';
import type { CardDef } from '../types';

const catalog = JSON.parse(readFileSync('src/data/tokenCatalog.json', 'utf8')) as TokenCatalog;
const makers = JSON.parse(readFileSync('src/data/tokenMakers.json', 'utf8')) as Record<string, string[]>;
setTokenCatalog(catalog);

const token = (name: string, colors: CardDef['colors'], power: number, toughness: number, keywords: string[] = []) =>
  ensureTextToken(textTokenId({ name, colors, power, toughness, keywords, text: '' }))!;

// Every drawing in the catalog is a picture the site can copy, back faces included.
for (const kind of catalog.kinds) {
  assert.ok(kind.arts.length > 0, kind.name);
  for (const [id, set] of kind.arts) {
    assert.ok(artCopyUrl(tokenArtUrl(id, 'art_crop')), `${kind.name}: ${id}`);
    assert.ok(catalog.sets[set], set);
  }
}
const known = new Set(catalog.kinds.map((k) => k.id));
for (const [name, ids] of Object.entries(makers)) assert.ok(ids.every((id) => known.has(id)), name);
console.log(`✔ catálogo: ${catalog.kinds.length} fichas, todas com arte oficial`);

// The closest official token: same colour, size and abilities.
const best = (card: CardDef) => findTokenKinds(card)[0];
const goblin = best(token('Goblin', ['R'], 1, 1));
assert.deepEqual([goblin.name, goblin.colors, goblin.size], ['Goblin', 'R', '1/1']);
assert.equal(best(token('Zombie', ['B'], 2, 2)).size, '2/2');
assert.match(best(token('Spirit', ['W'], 1, 1, ['Flying'])).text ?? '', /flying/i);
assert.equal(best(token('Wizard Soldier', [], 2, 2)).name, 'Cadet', 'pelo tipo, quando a ficha tem nome próprio');
for (const spec of Object.values(PREDEFINED_TOKEN_SPECS)) {
  if (/land/.test(spec.cardId)) continue;
  const card = getArenaPermanentCardDef({ cardId: spec.cardId, isToken: true } as never)!;
  assert.ok(isTokenCard(card) && tokenImage(card), `${spec.cardId} sem imagem`);
}
console.log('✔ fichas da mesa encontram a oficial mais parecida');

// The choice of the deck wins; a drawing of another token does not.
const red = token('Goblin', ['R'], 1, 1);
const other = goblin.arts[3][0];
assert.equal(tokenImage(red, { [goblin.id]: other }), tokenArtUrl(other));
assert.equal(tokenImage(red, { [goblin.id]: catalog.kinds[0].arts[0][0] }), tokenArtUrl(goblin.arts[0][0]));
const star = catalog.kinds.find((k) => k.name === 'Ooze' && k.size === '*/*' && k.colors === 'G')!;
assert.equal(tokenImage(token('Ooze', ['G'], 5, 5), { [star.id]: star.arts[0][0] }), tokenArtUrl(star.arts[0][0]), 'ficha X/X');

// A "b" after the id is the back of the card; an id that merely ends in "b" is not.
const plainB = '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(11) + 'b';
assert.match(tokenArtUrl(plainB), /\/front\//);
assert.match(tokenArtUrl(`${plainB}b`), /\/back\/.*0b\.jpg$/);

// Choices travel in saves and between players: only well-formed ones stay.
assert.deepEqual(cleanTokenChoices({ [goblin.id]: other, x: other, abcdef01: 'https://evil.example/a.jpg', abcdef02: 3 }), { [goblin.id]: other });
for (const bad of [null, 'x', [], { a: 1 }]) assert.equal(cleanTokenChoices(bad), undefined);
assert.equal(Object.keys(cleanTokenChoices(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i.toString(16).padStart(8, '0'), other])))!).length, 60);
console.log('✔ escolha do deck respeitada e conferida');

// The deck knows its tokens, and the choice reaches the table.
const maker = ALL_CARDS.find((c) => getDeckTokens([c.id], makers).length > 0)!;
const [made] = getDeckTokens([maker.id, maker.id, 'plains'], makers);
assert.deepEqual(made.madeBy, [maker.id]);
assert.ok(CARDS_BY_ID.has(maker.id));
const duel = createArenaDuel({ format: '1V1', difficulty: 2, playerDeckCardIds: Array(60).fill('plains'), playerTokenArts: { [goblin.id]: other }, primaryOpponent: SEED_NPCS[0], activeLocation: null });
assert.deepEqual(duel.seats.PLAYER.tokenArts, { [goblin.id]: other });
assert.equal(duel.seats.AI_1.tokenArts, undefined);
console.log('✔ o deck lista as fichas que cria e a mesa recebe a escolha');
