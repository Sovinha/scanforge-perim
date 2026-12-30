// Cartas com duas metades, dois lados ou outro jeito de entrar, cada uma com o texto oficial.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaTarget } from '../arenaDuel';
import * as auto from '../arenaAutomation';
import { CARDS_BY_ID } from '../catalog';
import { getDynamicCardRecord, registerDynamicCards } from '../dynamicCards';
import { getUnplayedText } from '../unplayedText';
import { NO_MANA, withSeed } from './helpers/duelTrace';
import { IDS, LION, at, count, face, get, hand, id, on, play, resolve, seat, settle, table } from './helpers/realCards';

const full = (name: string) => [...IDS.keys()].find((n) => n.split(' // ')[0] === name)!;
const cid = (name: string) => id(full(name));
const put = (s: ArenaDuelState, ...names: string[]) => hand(s, ...names.map((n) => IDS.has(n) ? n : (full(n) ?? n)));
/** Uses the play of the first card in hand whose label has `label`. */
const use = (s: ArenaDuelState, label: string, target?: ArenaTarget) => {
  const held = s.seats.PLAYER.hand[0];
  const option = duel.getHandPlays(s, 'PLAYER', held).find((p) => p.label.includes(label));
  assert.ok(option, `sem a opção ${label}: ${duel.getHandPlays(s, 'PLAYER', held).map((p) => p.label).join(', ')}`);
  const next = duel.arenaUseHandPlay(s, 'PLAYER', held, option, target);
  assert.notEqual(next, s, `${label} recusada: ${next.log.at(-1)}`);
  return next;
};
const mine = (s: ArenaDuelState, name: string) => s.seats.PLAYER.battlefield.find((p) => p.cardId.startsWith(cid(name)));
const prep = (name: string) => `${cid(name)}_prepared`;

const tests: Array<[string, () => void]> = [
  ['Carta separada: as duas metades servem e a carta inteira vai ao cemitério', () => {
    const s = resolve(use(put(table([], [on('x', LION, 'AI_1')]), 'Fire'), 'Ice', at('AI_1', 'x')));
    assert.equal(get(s, 'x')!.tapped, true);
    assert.deepEqual([s.seats.PLAYER.hand.length, s.seats.PLAYER.graveyard], [1, [cid('Fire')]]);
  }],
  ['Fundir faz as duas metades de uma vez, só pagando as duas', () => {
    const start = put(table([], [on('a', 'sol-ring', 'AI_1'), on('e', 'Waterknot', 'AI_1')]), 'Wear');
    let s = use(start, 'Fundir', at('AI_1', 'a'));
    s = settle(s);
    assert.deepEqual([get(s, 'a'), get(s, 'e')], [undefined, undefined]);
    assert.deepEqual(s.seats.PLAYER.graveyard, [cid('Wear')]);
    const poor = seat(start, 'PLAYER', { manaPool: { ...NO_MANA, R: 1, C: 1 } });
    const fuse = duel.getHandPlays(poor, 'PLAYER', poor.seats.PLAYER.hand[0]).find((p) => p.label.startsWith('Fundir'))!;
    assert.equal(duel.arenaUseHandPlay(poor, 'PLAYER', poor.seats.PLAYER.hand[0], fuse, at('AI_1', 'a')).stack.length, 0);
  }],
  ['Consequência: só do cemitério, e vai para o exílio', () => {
    const held = put(table([]), 'Commit');
    assert.equal(duel.getHandPlays(held, 'PLAYER', held.seats.PLAYER.hand[0]).some((p) => p.label.includes('Memory')), false);
    const s = resolve(duel.arenaCastFromGraveyard(seat(table([], [], { deck: Array(12).fill('plains') }, { deck: Array(12).fill('plains') }), 'PLAYER', { graveyard: [cid('Commit')], hand: [] }), 'PLAYER', 0, 'FLASHBACK'));
    assert.deepEqual([s.seats.PLAYER.hand.length, s.seats.AI_1.hand.length, s.seats.PLAYER.exile], [7, 7, [cid('Commit')]]);
  }],
  ['Presságio é embaralhado no grimório; Aventura continua indo para o exílio', () => {
    const omen = put(table([], [], { deck: ['plains', 'plains', 'plains'] }), 'Dirgur Island Dragon');
    const play1 = duel.getHandPlays(omen, 'PLAYER', omen.seats.PLAYER.hand[0]).find((p) => p.label.startsWith('Presságio'))!;
    const s = resolve(duel.arenaUseHandPlay(seat(omen, 'AI_1', { battlefield: [on('x', LION, 'AI_1')] }), 'PLAYER', omen.seats.PLAYER.hand[0], play1, at('AI_1', 'x')));
    assert.equal([...s.seats.PLAYER.deck, ...s.seats.PLAYER.hand].map((c) => c.split('#')[0]).filter((c) => c === cid('Dirgur Island Dragon')).length, 1, JSON.stringify(s.log));
    assert.equal(s.seats.PLAYER.graveyard.length, 0);
  }],
  ['Dupla face modal: o verso entra como terreno ou é conjurado', () => {
    const s = use(put(table([]), 'Bala Ged Recovery'), 'Bala Ged Sanctuary');
    const land = mine(s, 'Bala Ged Recovery')!;
    assert.deepEqual([land.cardId.endsWith('~back'), land.tapped, s.seats.PLAYER.landsPlayedThisTurn], [true, true, 1]);
    const ready = seat(s, 'PLAYER', { battlefield: [{ ...land, tapped: false }], manaPool: NO_MANA });
    assert.equal(duel.arenaTapMana(ready, 'PLAYER', land.instanceId).seats.PLAYER.manaPool.G, 1);
    const bridge = resolve(use(put(table([]), 'Esika, God of the Tree'), 'Prismatic Bridge'));
    assert.equal(CARDS_BY_ID.get(mine(bridge, 'Esika, God of the Tree')!.cardId)!.type, 'ENCHANTMENT');
  }],
  ['Carta salva antes desta regra também oferece o terreno do verso', () => {
    const rec = getDynamicCardRecord(cid('Bala Ged Recovery'))!;
    const { castCost: _cost, ...old } = rec.back!;
    registerDynamicCards([{ ...rec, back: old }], false);
    use(put(table([]), 'Bala Ged Recovery'), 'Bala Ged Sanctuary');
  }],
  ['Agraciar: Aura enquanto a criatura existe, criatura depois', () => {
    const s = resolve(use(put(table([on('m', LION)], [on('r', 'Rattleback Apothecary', 'AI_1')]), 'Boon Satyr'), 'Agraciar', at('PLAYER', 'm')));
    const grown = duel.arenaGetEffectiveStats(s, get(s, 'm')!);
    assert.deepEqual([grown.power, grown.toughness], [6, 3]);
    const satyr = mine(s, 'Boon Satyr')!;
    assert.equal(duel.arenaCanAttack({ ...satyr, summoningSickness: false }, s), false);
    const alone = play(play(s, 'shock', at('PLAYER', 'm')), 'shock', at('PLAYER', 'm'));
    assert.equal(get(alone, 'm'), undefined);
    const awake = mine(alone, 'Boon Satyr')!;
    assert.deepEqual([awake.cardId, duel.arenaGetEffectiveStats(alone, awake).power], [cid('Boon Satyr'), 4]);
    // O alvo sumiu com ela na pilha: entra como criatura.
    const cast = use(put(table([on('m', LION)]), 'Boon Satyr'), 'Agraciar', at('PLAYER', 'm'));
    const late = resolve(seat(cast, 'PLAYER', { battlefield: [] }));
    assert.equal(mine(late, 'Boon Satyr')?.cardId, cid('Boon Satyr'));
  }],
  ['Perturbar: volta pelo outro lado e, se morrer, é exilada', () => {
    const start = seat(table([]), 'PLAYER', { graveyard: [cid('Lunarch Veteran')], hand: [] });
    const s = resolve(duel.arenaCastFromGraveyard(start, 'PLAYER', 0, 'FLASHBACK'));
    const ghost = mine(s, 'Lunarch Veteran')!;
    assert.deepEqual([ghost.cardId.endsWith('~back'), duel.arenaHasKeyword(ghost, 'flying')], [true, true]);
    const dead = play(s, 'shock', at('PLAYER', ghost.instanceId));
    assert.deepEqual([dead.seats.PLAYER.exile, dead.seats.PLAYER.graveyard.map((c) => c.split('#')[0])], [[cid('Lunarch Veteran')], ['shock']]);
  }],
  ['Preparada: conjura a cópia uma vez só, e ela não vai para o cemitério', () => {
    const s = play(table([on('m', LION)]), full('Adventurous Eater'));
    const eater = mine(s, 'Adventurous Eater')!;
    assert.equal(eater.prepared, true);
    const cast = duel.arenaActivateCardAbility(s, 'PLAYER', eater.instanceId, prep('Adventurous Eater'), at('PLAYER', 'm'));
    assert.equal(cast.stack.at(-1)!.isCopy, true);
    const done = resolve(cast);
    assert.deepEqual([get(done, 'm')!.counters.plusOne, done.seats.PLAYER.life, done.seats.PLAYER.graveyard.length], [1, 21, 0]);
    assert.equal(done.turnFlags.spellsCastBySeat?.PLAYER, 2, 'conjurar a cópia conta como conjurar');
    const again = duel.arenaActivateCardAbility(done, 'PLAYER', eater.instanceId, prep('Adventurous Eater'), at('PLAYER', 'm'));
    assert.equal(again.stack.length, 0);
    const ability = auto.canActivateAbilityNow(done, 'PLAYER', eater.instanceId, { id: prep('Adventurous Eater') } as Parameters<typeof auto.canActivateAbilityNow>[3]);
    assert.equal(ability, false);
  }],
  ['Preparada de novo quando a carta manda', () => {
    const s = table([on('e', full('Eiganjo Dynastorian')), on('m', LION)]);
    const hit = settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['e', 'm'], 'AI_1'));
    assert.equal(get(hit, 'e')!.prepared, true);
  }],
  ['O que falta em qualquer metade aparece no aviso', () => {
    for (const name of ['Fire', 'Wear', 'Commit', 'Boon Satyr', 'Lunarch Veteran', 'Adventurous Eater', 'Maelstrom Artisan', 'Eiganjo Dynastorian', 'Bala Ged Recovery']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(cid(name))!), [], name);
    }
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    withSeed(7, run);
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(error as Error).stack!.split('\n').filter((l) => !/node:/.test(l)).slice(0, 14).join('\n   ')}`);
  }
}
console.log(failed === 0 ? `\n✔ ${tests.length} testes de faces` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
void [count, face];
