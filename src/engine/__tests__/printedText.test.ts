// O que está impresso vale na mesa: palavras-chave iguais às oficiais, custos, evasões e o aviso do que ainda não funciona.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState } from '../arenaDuel';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { getCanonicalCardData, officialKeywords } from '../cardCanonical';
import { isBuiltInCard, registerDynamicCards } from '../dynamicCards';
import { compileScryfallCard } from '../scryfallCard';
import { getUnplayedText } from '../unplayedText';
import { refreshStatics } from '../statics';
import { perm, scene } from './helpers/duelTrace';

let passed = 0;
const failures: string[] = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    passed += 1;
  } catch (error) {
    failures.push(`${name}: ${(error as Error).message}`);
    console.log(`✘ ${name}\n  ${(error as Error).message}`);
  }
};

/** A card made from its printed text, as if it had come from Scryfall. */
const make = (name: string, type_line: string, mana_cost: string, oracle_text: string, extra: Record<string, unknown> = {}) => {
  const cmc = [...mana_cost.matchAll(/\{(\w+)\}/g)].reduce((n, m) => n + (Number(m[1]) || (m[1] === 'X' ? 0 : 1)), 0);
  const record = compileScryfallCard({ name, type_line, mana_cost, oracle_text, cmc, colors: [], color_identity: [], keywords: [], rarity: 'rare', set: 'tst', image_uris: { normal: 'x' }, ...extra } as never);
  assert.ok(record, name);
  registerDynamicCards([record], false);
  return record.card;
};
const creature = (name: string, tribe: string, text: string, extra: Record<string, unknown> = {}) =>
  make(name, `Creature — ${tribe}`, '{4}{R}', text, { power: '3', toughness: '3', colors: ['R'], ...extra });
const table = (mine: ReturnType<typeof perm>[], theirs: ReturnType<typeof perm>[] = []): ArenaDuelState =>
  refreshStatics(scene({ battlefield: mine }, { battlefield: theirs }));
const generic = (state: ArenaDuelState, id: string, seat: 'PLAYER' | 'AI_1' = 'PLAYER') =>
  duel.getManaCostOptions(CARDS_BY_ID.get(id)!, state, 0, seat)[0].generic;

// ---- Palavras-chave das cartas antigas
for (const [id, want] of Object.entries({
  'savannah-lions': [],
  'spirited-companion': [],
  'banisher-priest': [],
  'inspiring-overseer': ['Flying'],
  'adanto-vanguard': [],
  'eidolon-great-revel': [],
  'god-eternal-bontu': ['Menace'],
  'spark-double': [],
  shriekmaw: ['Fear'],
  'steel-leaf-champion': [],
  'fury-incarnation': ['Double Strike'],
  'craterhoof-behemoth': ['Haste'],
  'delver-of-secrets': [],
})) {
  check(`palavras-chave de ${id}`, () => {
    const rules = ['flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'lifelink', 'menace', 'trample', 'vigilance', 'fear', 'reach'];
    assert.deepEqual(CARDS_BY_ID.get(id)!.keywords.filter((k) => rules.includes(k.toLowerCase())), want);
    const printed = duel.getPrintedKeywords(CARDS_BY_ID.get(id)!).filter((k) => rules.includes(k.toLowerCase()));
    assert.deepEqual(printed.sort(), [...want].sort());
  });
}
check('todas as cartas antigas têm só o que está impresso', () => {
  for (const card of ALL_CARDS) {
    const official = getCanonicalCardData(card.id);
    if (!official || isBuiltInCard(card.id)) continue;
    assert.deepEqual(card.keywords, officialKeywords(card.keywords, official.oracleText), card.id);
  }
});

// ---- Custos
const ogre = creature('Teste Ogro', 'Ogre', '');
const goblin = creature('Teste Goblin', 'Goblin Warrior', '');
const warchief = creature('Teste Chefe', 'Goblin', 'Goblin spells you cast cost {1} less to cast.');
const horn = make('Teste Trompa', 'Artifact', '{3}', 'As this artifact enters, choose a creature type.\nCreature spells you cast of the chosen type cost {1} less to cast.');
const strong = creature('Teste Força', 'Bear', 'Creature spells you cast with power 4 or greater cost {2} less to cast.');
const giant = creature('Teste Gigante', 'Giant', '', { power: '6', toughness: '6' });
const tax = make('Teste Taxa', 'Enchantment', '{2}{W}', 'Artifact and enchantment spells your opponents cast cost {2} more to cast.');
const ghalta = make('Teste Fome', 'Creature — Dinosaur', '{10}{G}{G}', 'This spell costs {X} less to cast, where X is the total power of creatures you control.\nTrample', { power: '12', toughness: '12', keywords: ['Trample'], colors: ['G'] });
const each = make('Teste Cada', 'Sorcery', '{6}{W}', 'This spell costs {1} less to cast for each creature you control.\nDraw two cards.', { colors: ['W'] });
const wizard = make('Teste Se', 'Instant', '{3}{U}', 'This spell costs {2} less to cast if you control a Wizard.\nDraw a card.', { colors: ['U'] });
const mage = creature('Teste Mago', 'Human Wizard', '');

check('desconto só para a tribo escrita', () => {
  const s = table([perm('w', warchief.id, 'PLAYER')]);
  assert.equal(generic(s, goblin.id), 3);
  assert.equal(generic(s, ogre.id), 4);
  assert.equal(generic(s, goblin.id, 'AI_1'), 4);
});
check('desconto do tipo escolhido', () => {
  const s = table([perm('h', horn.id, 'PLAYER', { chosenType: 'Goblin' })]);
  assert.equal(generic(s, goblin.id), 3);
  assert.equal(generic(s, ogre.id), 4);
  assert.equal(generic(table([perm('h', horn.id, 'PLAYER')]), goblin.id), 4, 'sem tipo escolhido não há desconto');
});
check('desconto por poder', () => {
  const s = table([perm('f', strong.id, 'PLAYER')]);
  assert.equal(generic(s, giant.id), 2);
  assert.equal(generic(s, ogre.id), 4);
});
check('taxa só nas mágicas do oponente', () => {
  const s = table([perm('t', tax.id, 'PLAYER')]);
  assert.equal(generic(s, horn.id, 'AI_1'), 5);
  assert.equal(generic(s, horn.id), 3);
  assert.equal(generic(s, ogre.id, 'AI_1'), 4);
});
check('mágica que se barateia pela mesa', () => {
  const two = table([perm('a', ogre.id, 'PLAYER'), perm('b', giant.id, 'PLAYER')]);
  assert.equal(generic(two, ghalta.id), 1);
  assert.equal(generic(two, each.id), 4);
  assert.equal(generic(two, wizard.id), 3);
  assert.equal(generic(table([perm('m', mage.id, 'PLAYER')]), wizard.id), 1);
  assert.equal(generic(table([]), ghalta.id), 10);
});

// ---- Terrenos
check('terrenos a mais por turno', () => {
  const explore = make('Teste Explorar', 'Enchantment', '{G}', 'You may play an additional land on each of your turns.');
  const all = make('Teste Todos', 'Enchantment', '{G}', 'Each player may play an additional land on each of their turns.');
  assert.equal(duel.arenaLandsAllowed(table([]), 'PLAYER'), 1);
  const s = table([perm('e', explore.id, 'PLAYER'), perm('t', all.id, 'PLAYER')]);
  assert.equal(duel.arenaLandsAllowed(s, 'PLAYER'), 3);
  assert.equal(duel.arenaLandsAllowed(s, 'AI_1'), 2);
});

// ---- Evasão
const blocks = (attacker: string, blocker: string, extra: ReturnType<typeof perm>[] = []) => {
  const s = table([perm('at', attacker, 'PLAYER')], [perm('bl', blocker, 'AI_1'), ...extra]);
  return duel.arenaCanBlock(s.seats.AI_1.battlefield[0], s.seats.PLAYER.battlefield[0], s);
};
check('sombra, intimidar, esquiva, cavalaria e travessia', () => {
  const kw = (name: string) => creature(`Teste ${name}`, 'Rogue', name, { keywords: [name] }).id;
  const green = creature('Teste Verde', 'Elf', '', { colors: ['G'] }).id;
  assert.equal(blocks(kw('Shadow'), ogre.id), false);
  assert.equal(blocks(ogre.id, kw('Shadow')), false);
  assert.equal(blocks(kw('Shadow'), kw('Shadow')), true);
  assert.equal(blocks(kw('Intimidate'), green), false);
  assert.equal(blocks(kw('Intimidate'), ogre.id), true);
  assert.equal(blocks(kw('Skulk'), giant.id), false);
  assert.equal(blocks(kw('Skulk'), ogre.id), true);
  assert.equal(blocks(kw('Horsemanship'), ogre.id), false);
  assert.equal(blocks(kw('Swampwalk'), ogre.id), true);
  assert.equal(blocks(kw('Swampwalk'), ogre.id, [perm('sw', 'swamp', 'AI_1')]), false);
});

// ---- Aviso
check('as cartas de sempre do site não têm aviso', () => {
  for (const card of ALL_CARDS.filter((c) => isBuiltInCard(c.id))) assert.deepEqual(getUnplayedText(card), [], card.id);
});
check('o que funciona não ganha aviso', () => {
  for (const card of [warchief, horn, strong, tax, ghalta, each, wizard, ogre]) assert.deepEqual(getUnplayedText(card), [], card.name);
  assert.deepEqual(getUnplayedText(CARDS_BY_ID.get('savannah-lions')!), []);
  assert.deepEqual(getUnplayedText(make('Teste Mana', 'Creature — Frog', '{1}{G}', '{T}: Add one mana of any color.', { power: '1', toughness: '1' })), []);
});
check('linha passiva que ninguém faz ganha aviso', () => {
  const line = 'Creatures your opponents control enter with a stun counter on them.';
  assert.deepEqual(getUnplayedText(make('Teste Virado', 'Enchantment', '{W}', line)), [line]);
  assert.deepEqual(getUnplayedText(make('Teste Convocar', 'Creature — Elf', '{6}{G}', 'Convoke\nReach', { power: '5', toughness: '5', keywords: ['Convoke', 'Reach'] })), []);
  assert.deepEqual(getUnplayedText(make('Teste Myriad', 'Creature — Elf', '{1}{G}', 'Myriad', { power: '1', toughness: '1', keywords: ['Myriad'] })), ['Myriad']);
  assert.deepEqual(getUnplayedText(make('Teste Evoluir', 'Creature — Elf', '{1}{G}', 'Evolve', { power: '1', toughness: '1', keywords: ['Evolve'] })), []);
  const first = 'The first creature spell you cast each turn costs {2} less to cast.';
  assert.deepEqual(getUnplayedText(make('Teste Primeira', 'Artifact', '{2}', first)), []);
  const equip = 'Equipped creature gets +1/+1 for each artifact you control.';
  assert.deepEqual(getUnplayedText(make('Teste Espada', 'Artifact — Equipment', '{2}', `${equip}\nEquip {2}`)), [equip]);
  assert.equal(getUnplayedText(CARDS_BY_ID.get('spark-double')!).length, 1);
});

console.log(`${passed} verificações do texto impresso passaram`);
if (failures.length > 0) {
  console.log(`${failures.length} FALHARAM`);
  process.exit(1);
}
