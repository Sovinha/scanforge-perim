// Planeswalkers, terrenos e deuses que viram criatura (e deixam de ser), e o fim da partida por combo infinito.
import assert from 'node:assert/strict';
import raws from './helpers/creatureWalkers.json';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { compileScryfallCard } from '../scryfallCard';
import { refreshStatics } from '../statics';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

type Raw = Parameters<typeof compileScryfallCard>[0];
const records = (raws as unknown as Array<Partial<Raw> & { colors: string[] }>).map((raw, i) =>
  compileScryfallCard({ id: `walker-${i}`, oracle_id: `walker-o-${i}`, set: 'tst', collector_number: String(i), rarity: 'rare', layout: 'normal', keywords: [], color_identity: raw.colors, ...raw, image_uris: { normal: 'x' } } as unknown as Raw)
) as DynamicMtgCardRecord[];
registerDynamicCards(records, false);

const id = (name: string): string => {
  const found = records.find((r) => r.exactName === name);
  assert.ok(found, `carta fora da lista de teste: ${name}`);
  return found.card.id;
};
const loyal = (loyalty: number) => ({ counters: { ...duel.emptyCounters(), loyalty } });
const on = (key: string, name: string, seat: SeatId = 'PLAYER', extra = {}) => perm(key, id(name), seat, extra);
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key)!;
const size = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key));
  return `${power}/${toughness}`;
};
const isCreature = (s: ArenaDuelState, key: string) => duel.isPermanentCurrentlyCreature(s, get(s, key));
const canAttack = (s: ArenaDuelState, key: string) => duel.arenaCanAttack(get(s, key), s);

function resolve(start: ArenaDuelState, prefer?: ArenaTarget): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 900 && !s.winnerTeam; i += 1) {
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    if (s.pendingHandReveal) s = duel.arenaResolveHandReveal(s, 0);
    else if (s.pendingScry) s = duel.arenaResolveScry(s, s.pendingScry.cardIds.map(() => 'TOP' as const));
    else if (choice) {
      const wanted = choice.targets.find((t) => t.seatId === prefer?.seatId && t.permanentId === prefer?.permanentId);
      s = duel.arenaChooseTriggerTarget(s, choice.itemId, wanted ?? choice.targets[0]);
    } else if (s.stack.length === 0) return s;
    else s = duel.arenaResolveTopOfStack(s);
  }
  return s;
}
/** The continuous effects are worked out by every action; a table made by hand needs a push. */
const table = (mine: Parameters<typeof scene>[0] = {}, theirs: Parameters<typeof scene>[1] = {}, extra: Parameters<typeof scene>[2] = {}) =>
  duel.arenaResolveWholeStack(scene({ manaPool: LOTS, ...mine }, { manaPool: LOTS, ...theirs }, extra));
const settled = (...args: Parameters<typeof table>) => refreshStatics(table(...args));
const loyalty = (s: ArenaDuelState, key: string, index: number, target?: ArenaTarget) => {
  const next = duel.arenaActivateLoyalty(s, 'PLAYER', key, `ABILITY:${index}`, target);
  assert.ok(next.stack.length > 0, `não ativou: ${next.log.at(-1)}`);
  return resolve(next);
};
const PREFS = { autoPassTurn: false, holdPriority: false, resolveAll: false, autoAbilities: false, speed: '1x' } as unknown as auto.AutomationPrefs;

/** Goes to the attack the way the game does it, automatic steps included. */
function swing(s: ArenaDuelState, key: string): ArenaDuelState {
  const step = auto.arenaSmartAutoStep(duel.arenaBeginCombat(s), PREFS);
  assert.equal(step.phase, 'COMBAT_DECLARE_ATTACKERS', 'o jogo pulou o ataque');
  const sent = duel.arenaDeclareAttackers(step, [key], 'AI_1');
  assert.deepEqual(sent.combat.attackers, [key]);
  return sent;
}
const use = (s: ArenaDuelState, key: string, index = 0, target?: ArenaTarget) => {
  const card = CARDS_BY_ID.get(get(s, key).cardId)!;
  const list = parseCardActivatedAbilities(card).filter((a) => a.script?.ops[0]?.op !== 'ADD_MANA');
  const next = duel.arenaActivateCardAbility(s, 'PLAYER', key, list[index].id, target);
  assert.notEqual(next, s, `${card.name}: não ativou`);
  return next;
};

const tests: Array<[string, () => void]> = [
  ['Gideon, Ally of Zendikar vira 5/5, o jogo não pula o ataque e ele bate', () => {
    let s = loyalty(settled({ battlefield: [on('gid', 'Gideon, Ally of Zendikar', 'PLAYER', loyal(4))] }), 'gid', 0);
    assert.equal(size(s, 'gid'), '5/5');
    assert.ok(duel.arenaHasKeyword(get(s, 'gid'), 'indestructible'));
    s = duel.arenaResolveCombat(duel.arenaAssignBlockers(swing(s, 'gid'), []));
    assert.equal(s.seats.AI_1.life, 15);
    s = resolve(duel.arenaPassTurn(s));
    assert.ok(!isCreature(s, 'gid'), 'no fim do turno volta a ser só planeswalker');
    assert.equal(get(s, 'gid').counters.loyalty, 5);
  }],
  ['Gideon Jura vira 6/6 e o dano do bloqueador é prevenido, sem perder lealdade', () => {
    let s = loyalty(settled({ battlefield: [on('gid', 'Gideon Jura', 'PLAYER', loyal(6))] }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] }), 'gid', 2);
    assert.equal(size(s, 'gid'), '6/6');
    s = duel.arenaResolveCombat(duel.arenaAssignBlockers(swing(s, 'gid'), [{ attackerId: 'gid', blockerId: 'bear' }]));
    assert.equal(get(s, 'gid').counters.loyalty, 6);
    assert.equal(s.seats.AI_1.battlefield.length, 0);
  }],
  ['Gideon, Champion of Justice tem o tamanho da própria lealdade', () => {
    const s = loyalty(settled({ battlefield: [on('gid', 'Gideon, Champion of Justice', 'PLAYER', loyal(7))] }), 'gid', 1);
    assert.equal(size(s, 'gid'), '7/7');
  }],
  ['Quem acabou de entrar não ataca, a não ser com ímpeto (Sarkhan)', () => {
    const fresh = { summoningSickness: true, ...loyal(4) };
    let s = loyalty(settled({ battlefield: [on('gid', 'Gideon, Ally of Zendikar', 'PLAYER', fresh)] }), 'gid', 0);
    assert.ok(isCreature(s, 'gid') && !canAttack(s, 'gid'));
    s = loyalty(settled({ battlefield: [on('sar', 'Sarkhan, the Dragonspeaker', 'PLAYER', fresh)] }), 'sar', 0);
    assert.ok(canAttack(s, 'sar'));
    assert.ok(duel.arenaHasKeyword(get(s, 'sar'), 'flying'));
  }],
  ['Sarkhan Dragão não é planeswalker: o dano não tira lealdade', () => {
    let s = loyalty(settled({ battlefield: [on('sar', 'Sarkhan, the Dragonspeaker', 'PLAYER', loyal(4))] }), 'sar', 0);
    s = duel.dealDamageToPermanent(s, 'PLAYER', 'sar', 3, 'teste');
    assert.equal(get(s, 'sar').counters.loyalty, 5);
  }],
  ['Sarkhan the Masterless transforma todos os seus planeswalkers em Dragões 4/4', () => {
    const s = loyalty(settled({ battlefield: [on('sar', 'Sarkhan the Masterless', 'PLAYER', loyal(5)), on('jura', 'Gideon Jura', 'PLAYER', loyal(6))] }), 'sar', 0);
    for (const key of ['sar', 'jura']) {
      assert.equal(size(s, key), '4/4');
      assert.ok(duel.arenaHasKeyword(get(s, key), 'flying') && canAttack(s, key));
    }
  }],
  ['Kaito é 3/4 só no seu turno', () => {
    let s = settled({ battlefield: [on('kai', 'Kaito, Bane of Nightmares', 'PLAYER', loyal(4))] });
    assert.equal(size(s, 'kai'), '3/4');
    s = duel.arenaResolveCombat(duel.arenaAssignBlockers(swing(s, 'kai'), []));
    assert.equal(s.seats.AI_1.life, 17);
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(s.activeSeatId, 'AI_1');
    assert.ok(!isCreature(s, 'kai'));
  }],
  ['Gideon Blackblade importado também é criatura no seu turno, e o dano nele é prevenido', () => {
    let s = settled({ battlefield: [on('gid', 'Gideon Blackblade', 'PLAYER', loyal(4))] });
    assert.equal(size(s, 'gid'), '4/4');
    s = duel.dealDamageToPermanent(s, 'PLAYER', 'gid', 9, 'teste');
    assert.equal(get(s, 'gid').counters.loyalty, 4);
    swing(s, 'gid');
  }],
  ['Heliod só é criatura com devoção 5', () => {
    assert.ok(!isCreature(settled({ battlefield: [on('hel', 'Heliod, Sun-Crowned')] }), 'hel'));
    const friends = ['a', 'b', 'c', 'd'].map((key) => on(key, "Ajani's Welcome"));
    const s = settled({ battlefield: [on('hel', 'Heliod, Sun-Crowned'), ...friends] });
    assert.ok(isCreature(s, 'hel') && size(s, 'hel') === '5/5');
  }],
  ['Mutavault: ativar duas vezes não soma, e no turno em que entra não ataca', () => {
    let s = settled({ battlefield: [on('mut', 'Mutavault')] });
    s = resolve(use(resolve(use(s, 'mut')), 'mut'));
    assert.equal(size(s, 'mut'), '2/2');
    swing(s, 'mut');
    s = settled({ battlefield: [on('mut', 'Mutavault', 'PLAYER', { enteredOn: '1:PLAYER' })] });
    assert.ok(!canAttack(resolve(use(s, 'mut')), 'mut'));
  }],
  ['Tezzeret: os artefatos viram 5/5 e o terreno não', () => {
    const s = loyalty(settled({ battlefield: [on('tez', 'Tezzeret the Seeker', 'PLAYER', loyal(6)), on('mono', 'Basalt Monolith'), on('mut', 'Mutavault')] }), 'tez', 2);
    assert.equal(size(s, 'mono'), '5/5');
    assert.ok(canAttack(s, 'mono') && !isCreature(s, 'mut') && !isCreature(s, 'tez'));
  }],

  ['O rival também usa o Gideon e ataca com ele', () => {
    let s = settled({ hand: [] }, { hand: [], battlefield: [on('gid', 'Gideon, Ally of Zendikar', 'AI_1', loyal(4))] }, { activeSeatId: 'AI_1' });
    let stage: auto.AiTurnStage = 'LAND';
    for (let i = 0; i < 40 && s.activeSeatId === 'AI_1'; i += 1) {
      const step = auto.arenaExecuteSingleAiStep(s, stage, 0);
      s = resolve(step.nextState);
      stage = step.nextStage;
    }
    assert.equal(s.seats.PLAYER.life, 15);
  }],

  // ── Combos ──
  ['Exquisite Blood + Sanguine Bond: a pilha se alimenta, o jogo avisa e termina', () => {
    let s = settled({ battlefield: [on('eb', 'Exquisite Blood'), on('sb', 'Sanguine Bond')], hand: [`${id('Lightning Bolt')}#h`] }, { life: 5000 });
    s = resolve(duel.arenaPushSpellToStack(s, 'PLAYER', `${id('Lightning Bolt')}#h`, face('AI_1')));
    assert.equal(s.winnerTeam, s.seats.PLAYER.teamId);
    assert.deepEqual([...s.infiniteCombo!.cards].sort(), ['Exquisite Blood', 'Sanguine Bond']);
    assert.ok(s.infiniteCombo!.automatic);
    assert.ok(s.log.some((l) => l.includes('COMBO INFINITO')));
    assert.ok(s.seats.AI_1.life > 4000, 'não precisou repetir centenas de vezes');
  }],
  ['O combo do rival dá a vitória ao rival', () => {
    let s = settled({ life: 5000, hand: [`${id('Lightning Bolt')}#h`] }, { life: 5000, battlefield: [on('eb', 'Exquisite Blood', 'AI_1'), on('sb', 'Sanguine Bond', 'AI_1')], hand: [`${id('Lightning Bolt')}#r`] });
    s = resolve(duel.arenaPushSpellToStack(s, 'AI_1', `${id('Lightning Bolt')}#r`, face('PLAYER')));
    assert.equal(s.winnerTeam, s.seats.AI_1.teamId);
    assert.equal(s.infiniteCombo?.seatId, 'AI_1');
  }],
  ['Kiki-Jiki + Zealous Conscripts, repetido à mão', () => {
    let s = settled({ manaPool: NO_MANA, battlefield: [on('kiki', 'Kiki-Jiki, Mirror Breaker'), on('zc', 'Zealous Conscripts')] });
    let uses = 0;
    for (; uses < 40 && !s.winnerTeam; uses += 1) s = resolve(use(s, 'kiki', 0, at('PLAYER', 'zc')), at('PLAYER', 'kiki'));
    assert.equal(s.winnerTeam, s.seats.PLAYER.teamId);
    assert.ok(s.infiniteCombo!.cards.includes('Kiki-Jiki, Mirror Breaker'));
    assert.ok(uses < 12, `${uses} repetições`);
  }],
  ['Três Oblivion Rings não travam a mesa', () => {
    let s = settled({ battlefield: [on('r1', 'Oblivion Ring'), on('bear', 'Grizzly Bears')], hand: [] });
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [] } } };
    s = resolve(duel.putCardOntoBattlefield(s, 'PLAYER', id('Oblivion Ring')));
    s = resolve(duel.arenaPushSpellToStack({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: [`${id('Oblivion Ring')}#a`], manaPool: LOTS } } }, 'PLAYER', `${id('Oblivion Ring')}#a`));
    s = resolve(duel.arenaPushSpellToStack({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: [`${id('Oblivion Ring')}#b`], manaPool: LOTS } } }, 'PLAYER', `${id('Oblivion Ring')}#b`));
    assert.ok(s.stack.length === 0 || s.winnerTeam, 'a pilha terminou');
    assert.ok(s.infiniteCombo, 'o laço foi reconhecido');
  }],
  ['Heliod + Walking Ballista com vínculo com a vida', () => {
    let s = settled({
      manaPool: NO_MANA,
      battlefield: [on('hel', 'Heliod, Sun-Crowned'), on('bal', 'Walking Ballista', 'PLAYER', { counters: { ...duel.emptyCounters(), plusOne: 2 }, tempKeywords: ['Lifelink'] })],
    }, { life: 500 });
    const ab = parseCardActivatedAbilities(CARDS_BY_ID.get(id('Walking Ballista'))!).findIndex((a) => a.cost?.removeCounters);
    for (let i = 0; i < 40 && !s.winnerTeam; i += 1) s = resolve(use(s, 'bal', ab, face('AI_1')), at('PLAYER', 'bal'));
    assert.equal(s.winnerTeam, s.seats.PLAYER.teamId);
    assert.ok(s.seats.AI_1.life > 400);
  }],

  // ── O que não é combo ──
  ['Gastar 20 marcadores da Ballista não é combo', () => {
    let s = settled({ battlefield: [on('bal', 'Walking Ballista', 'PLAYER', { counters: { ...duel.emptyCounters(), plusOne: 20 } })] }, { life: 500 });
    const ab = parseCardActivatedAbilities(CARDS_BY_ID.get(id('Walking Ballista'))!).findIndex((a) => a.cost?.removeCounters);
    for (let i = 0; i < 19; i += 1) s = resolve(use(s, 'bal', ab, face('AI_1')));
    assert.equal(s.winnerTeam, null);
    assert.equal(s.seats.AI_1.life, 481);
  }],
  ['Gastar mana muitas vezes não é combo', () => {
    let s = settled({ manaPool: { ...NO_MANA, C: 100 }, battlefield: [on('bal', 'Walking Ballista', 'PLAYER', { counters: { ...duel.emptyCounters(), plusOne: 1 } })] });
    for (let i = 0; i < 25; i += 1) s = resolve(use(s, 'bal', 0));
    assert.equal(s.winnerTeam, null);
    assert.equal(size(s, 'bal'), '26/26');
  }],
  ['Passar as Grevas de graça de uma criatura para outra não é combo', () => {
    let s = settled({ battlefield: [on('gre', 'Lightning Greaves'), on('a', 'Grizzly Bears'), on('b', 'Grizzly Bears')] });
    for (let i = 0; i < 40; i += 1) s = resolve(duel.arenaEquipArtifact(s, 'PLAYER', 'gre', i % 2 ? 'a' : 'b'));
    assert.equal(s.winnerTeam, null);
  }],
  ['Grevas não equipam quem já tem manto, e o rival não fica tentando para sempre', () => {
    let s = settled({ battlefield: [on('a', 'Grizzly Bears'), on('g1', 'Lightning Greaves'), on('g2', 'Lightning Greaves')] });
    s = resolve(duel.arenaEquipArtifact(s, 'PLAYER', 'g1', 'a'));
    assert.ok(duel.arenaHasKeyword(get(s, 'a'), 'shroud'));
    assert.equal(duel.arenaEquipArtifact(s, 'PLAYER', 'g2', 'a'), s);
    assert.equal(duel.arenaAiAutoEquip(s, 'PLAYER'), s);
  }],
  ['Muitos gatilhos de um só evento não são combo', () => {
    const many = Array.from({ length: 30 }, (_, i) => on(`w${i}`, "Ajani's Welcome"));
    const s = resolve(duel.arenaPushSpellToStack(settled({ battlefield: many, hand: [`${id('Grizzly Bears')}#h`] }), 'PLAYER', `${id('Grizzly Bears')}#h`));
    assert.equal(s.seats.PLAYER.life, 50);
    assert.equal(s.winnerTeam, null);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    withSeed(7, run);
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${((error as Error).stack ?? '').split('\n').slice(0, 9).join('\n   ')}`);
  }
}
console.log(failed === 0 ? `\n✔ ${tests.length} testes de criaturas-planeswalker e combos` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
