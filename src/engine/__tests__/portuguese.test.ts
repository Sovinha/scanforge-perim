// Toda carta tem nome e texto em português na tela, sem mudar o que o motor lê.
import assert from 'node:assert/strict';
import { getAbilityDisplay, getRulesLines } from '../abilityText';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { getCanonicalOracleText } from '../cardCanonical';
import { englishNameOf, portugueseOf, withPortuguese } from '../cardsPt';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { applyPortuguese, cardsWithoutPortuguese, getDynamicCardRecord, registerDynamicCards, resolveDynamicAliasCard } from '../dynamicCards';
import { getCardScripts, stripReminder } from '../cardScripts';
import { describeAbilityScript } from '../abilityScriptText';
import { getRulesLinesPt, isRulesTextAuto } from '../rulesTextPt';
import { compileScryfallCard } from '../scryfallCard';

let passed = 0;
let failed = 0;
const check = (name: string, run: () => void) => {
  try {
    run();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n  ${(error as Error).message}`);
  }
};
const raw = (name: string, type_line: string, oracle_text: string, extra: Record<string, unknown> = {}) =>
  ({ name, type_line, mana_cost: '{2}{R}', oracle_text, cmc: 3, colors: ['R'], color_identity: ['R'], keywords: [], rarity: 'rare', set: 'tst', power: '2', toughness: '2', image_uris: { normal: 'x' }, ...extra }) as never;

check('Nenhuma carta do catálogo fica com o texto só em inglês', () => {
  const missing = ALL_CARDS.filter((c) => {
    const oracle = getDynamicCardRecord(c.id)?.oracleText ?? getCanonicalOracleText(c.id) ?? '';
    return stripReminder(oracle) && !getRulesLinesPt(c.id);
  });
  assert.deepEqual(missing.map((c) => c.name), []);
});
check('Nome e texto oficiais das mais jogadas', () => {
  assert.equal(portugueseOf('Sol Ring')?.name, 'Anel Solar');
  assert.equal(portugueseOf('Lightning Bolt')?.text, 'Raio causa 3 pontos de dano a qualquer alvo.');
  assert.equal(portugueseOf('Constructor'), undefined);
  assert.equal(portugueseOf('constructor'), undefined);
  assert.equal(englishNameOf('anel solar'), 'Sol Ring');
  assert.equal(englishNameOf('Sol Ring'), undefined);
});
check('Carta importada mostra português e o motor continua lendo o inglês', () => {
  const card = raw('Dockside Extortionist', 'Creature — Goblin Pirate', 'When this creature enters, create X Treasure tokens, where X is the number of artifacts and enchantments your opponents control. (They\'re artifacts.)');
  const rec = compileScryfallCard(withPortuguese(card as { name: string }) as never)!;
  registerDynamicCards([rec], false);
  assert.equal(CARDS_BY_ID.get(rec.card.id)!.name, 'Extorsionista das Docas');
  assert.equal(rec.exactName, 'Dockside Extortionist');
  assert.equal(resolveDynamicAliasCard('Dockside Extortionist')?.id, rec.card.id);
  assert.equal(resolveDynamicAliasCard('Extorsionista das Docas')?.id, rec.card.id);
  assert.equal(getCardScripts(rec.card).unread.length, 0);
  assert.match(getRulesLines(rec.card)[0].text, /^Quando Extorsionista das Docas entrar no campo de batalha/);
  assert.equal(isRulesTextAuto(rec.card.id), false);
});
check('Carta salva antes da tradução ganha nome e texto', () => {
  const rec = compileScryfallCard(raw('Krenko, Mob Boss', 'Legendary Creature — Goblin Warrior', '{T}: Create X 1/1 red Goblin creature tokens, where X is the number of Goblins you control.'))!;
  registerDynamicCards([rec], false);
  assert.ok(cardsWithoutPortuguese().includes('Krenko, Mob Boss'));
  applyPortuguese({ 'Krenko, Mob Boss': portugueseOf('Krenko, Mob Boss')! });
  assert.ok(!cardsWithoutPortuguese().includes('Krenko, Mob Boss'));
  const card = CARDS_BY_ID.get(rec.card.id)!;
  assert.equal(card.name, 'Krenko, Chefe da Turba');
  assert.match(getAbilityDisplay(parseCardActivatedAbilities(card)[0]).detail, /^Crie X fichas de criatura Goblin/);
});
check('Descrição montada pelo motor usa as contrações e o infinitivo', () => {
  const rec = compileScryfallCard(raw('Teste Gramatica', 'Creature — Goblin', 'When this creature enters, you may draw a card.\nWhenever you gain life, put a +1/+1 counter on this creature.'))!;
  registerDynamicCards([rec], false);
  const said = getCardScripts(rec.card).triggers.map((t) => describeAbilityScript(t.script).detail).join(' ');
  assert.match(said, /pode comprar/);
  assert.doesNotMatch(said, /\bem (?:a|o|esta|este)\b|\bde (?:as?|os?|esta)\b/);
});

console.log(`${passed} verificações do português passaram`);
if (failed > 0) {
  console.log(`${failed} FALHARAM`);
  process.exit(1);
}
