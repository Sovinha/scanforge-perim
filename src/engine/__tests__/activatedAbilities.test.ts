// Habilidades ativadas de cartas reais: o texto oficial vira ação na mesa, com custo, alvo e limite certos.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../arenaDuel';
import { getUnsupportedAbilities, parseCardActivatedAbilities } from '../activatedAbilities';
import { arenaExecuteSingleAiStep, type AiTurnStage } from '../arenaAutomation';
import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

const real = (id: string, name: string, typeLine: string, oracleText: string, pt = 2, cmc = 2): DynamicMtgCardRecord => ({
  card: {
    id, name, colors: ['R'], manaCost: `{${cmc - 1}}{R}`, cmc,
    type: (/Creature/.test(typeLine) ? 'CREATURE' : /Land/.test(typeLine) ? 'LAND' : /Artifact/.test(typeLine) ? 'ARTIFACT' : 'ENCHANTMENT') as never,
    ...(/Creature/.test(typeLine) ? { power: pt, toughness: pt } : {}),
    keywords: [], rulesId: 'VANILLA_KEYWORDS', realBrlRef: 1, goldPrice: 1, tierCap: 'RARE', regionTag: 'TST',
  } as never,
  exactName: name, imageSmall: '', imageNormal: '', imageArtCrop: '', setCode: 'TST', collectorNumber: '1', oracleText, typeLine,
});

registerDynamicCards([
  real('sf_t-krenko', 'Krenko, Mob Boss', 'Legendary Creature — Goblin Warrior', '{T}: Create X 1/1 red Goblin creature tokens, where X is the number of Goblins you control.', 3, 4),
  real('sf_t-goblin', 'Test Goblin', 'Creature — Goblin', '', 1),
  real('sf_t-elf', 'Test Elf', 'Creature — Elf', '', 1),
  real('sf_t-assassin', 'Royal Assassin', 'Creature — Human Assassin', '{T}: Destroy target tapped creature.', 1, 3),
  real('sf_t-seer', 'Viscera Seer', 'Creature — Vampire Wizard', 'Sacrifice a creature: Scry 1. (Look at the top card of your library. You may put that card on the bottom.)', 1, 1),
  real('sf_t-bomb', 'Goblin Bombardment', 'Enchantment', 'Sacrifice a creature: This enchantment deals 1 damage to any target.'),
  real('sf_t-ballista', 'Triskelion', 'Artifact Creature — Construct', 'This creature enters with three +1/+1 counters on it.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.', 1, 6),
  real('sf_t-looter', 'Merfolk Looter', 'Creature — Merfolk Rogue', '{T}: Draw a card, then discard a card.', 1),
  real('sf_t-feeder', 'Carrion Feeder', 'Creature — Zombie', "This creature can't block.\nSacrifice a creature: Put a +1/+1 counter on this creature.", 1, 1),
  real('sf_t-yahenni', 'Yahenni, Undying Partisan', 'Legendary Creature — Aetherborn Vampire', 'Haste\nSacrifice another creature: Yahenni gains indestructible until end of turn.', 2, 3),
  real('sf_t-elder', 'Sakura-Tribe Elder', 'Creature — Snake Shaman', 'Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.', 1),
  real('sf_t-fauna', 'Fauna Shaman', 'Creature — Elf Shaman', '{G}, {T}, Discard a creature card: Search your library for a creature card, reveal it, put it into your hand, then shuffle.'),
  real('sf_t-ezuri', 'Ezuri, Renegade Leader', 'Legendary Creature — Elf Warrior', '{G}: Regenerate another target Elf.\n{2}{G}{G}{G}: Elf creatures you control get +3/+3 and gain trample until end of turn.', 2, 3),
  real('sf_t-vault', 'Mutavault', 'Land', "{T}: Add {C}.\n{1}: This land becomes a 2/2 creature with all creature types until end of turn. It's still a land."),
  real('sf_t-tapper', 'Test Heritage', 'Creature — Elf', 'Tap two untapped Elves you control: Draw a card.', 1),
  real('sf_t-omens', 'Test Oracle', 'Creature — Human Wizard', '{2}: Scry 2, then draw a card. Activate only once each turn.', 1),
  real('sf_t-odd', 'Test Oddity', 'Creature — Elf', '{G}: The next frobnicated spell you cast this turn has rampage 7.\n{T}: You gain 1 life.', 1),
  real('sf_t-stone', 'Mind Stone', 'Artifact', '{T}: Add {C}.\n{1}, {T}, Sacrifice this artifact: Draw a card.'),
], false);

const other = (seat: SeatId): SeatId => (seat === 'PLAYER' ? 'AI_1' : 'PLAYER');
const ability = (cardId: string, i = 0) => parseCardActivatedAbilities(CARDS_BY_ID.get(cardId)!)[i];
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
const get = (s: ArenaDuelState, seat: SeatId, id: string) => s.seats[seat].battlefield.find((p) => p.instanceId === id);
const mana = (s: ArenaDuelState, seat: SeatId) => Object.values(s.seats[seat].manaPool).reduce((a, b) => a + b, 0);
/** Pays for the ability; the state comes back untouched when it was refused. */
const pay = (s: ArenaDuelState, seat: SeatId, id: string, target?: ArenaTarget, nth = 0) => {
  const p = get(s, seat, id)!;
  return duel.arenaActivateCardAbility(s, seat, id, ability(p.cardId, nth).id, target);
};
const use = (s: ArenaDuelState, seat: SeatId, id: string, target?: ArenaTarget, nth = 0) => {
  const paid = pay(s, seat, id, target, nth);
  assert.notEqual(paid, s, 'a habilidade foi recusada');
  // Step by step, as on screen: resolving everything at once would answer the questions too.
  let next = paid;
  for (let i = 0; i < 20 && next.stack.length > 0; i += 1) next = duel.arenaResolveTopOfStack(next);
  return next;
};
const refused = (s: ArenaDuelState, seat: SeatId, id: string, target?: ArenaTarget, nth = 0) => assert.equal(pay(s, seat, id, target, nth), s);
const table = (seat: SeatId, own: object, foe: object = {}, extra: Partial<ArenaDuelState> = {}) =>
  scene(seat === 'PLAYER' ? own : foe, seat === 'PLAYER' ? foe : own, { turn: 3, activeSeatId: seat, ...extra });

const CHECKS: Record<string, (seat: SeatId) => void> = {
  'Krenko conta a si mesmo e dobra a cada turno'(seat) {
    const goblins = (s: ArenaDuelState) => s.seats[seat].battlefield.length;
    let s = table(seat, { battlefield: [perm('k', 'sf_t-krenko', seat)] });
    s = use(s, seat, 'k');
    assert.equal(goblins(s), 2, 'sozinho cria um');
    const made = s.seats[seat].battlefield[1];
    assert.deepEqual([made.isToken, made.tokenPower, made.tokenToughness, made.controller, made.summoningSickness], [true, 1, 1, seat, true]);
    assert.equal(get(s, seat, 'k')!.tapped, true);
    refused(s, seat, 'k');
    s = duel.arenaPassTurn(duel.arenaPassTurn(s));
    s = use(s, seat, 'k');
    assert.equal(goblins(s), 4, 'com dois Goblins cria dois');
  },
  'Krenko: só Goblins seus contam, e enjoado não usa'(seat) {
    const foe = other(seat);
    const s = table(seat, { battlefield: [perm('k', 'sf_t-krenko', seat), perm('g', 'sf_t-goblin', seat), perm('e', 'sf_t-elf', seat)] }, { battlefield: [perm('x', 'sf_t-goblin', foe)] });
    assert.equal(use(s, seat, 'k').seats[seat].battlefield.length, 5);
    refused(table(seat, { battlefield: [perm('k', 'sf_t-krenko', seat, { summoningSickness: true })] }), seat, 'k');
  },
  'Royal Assassin só mira criatura virada'(seat) {
    const foe = other(seat);
    const s = table(seat, { battlefield: [perm('a', 'sf_t-assassin', seat)] }, { battlefield: [perm('up', 'sf_t-elf', foe), perm('tap', 'sf_t-elf', foe, { tapped: true })] });
    assert.deepEqual(duel.getAbilityTargets(s, seat, CARDS_BY_ID.get('sf_t-assassin')!, ability('sf_t-assassin'), 'a').map((t) => t.permanentId), ['tap']);
    refused(s, seat, 'a', at(foe, 'up'));
    const done = use(s, seat, 'a', at(foe, 'tap'));
    assert.deepEqual(done.seats[foe].battlefield.map((p) => p.instanceId), ['up']);
    // The target untaps in response: the ability does nothing (CR 608.2b).
    const waiting = pay(s, seat, 'a', at(foe, 'tap'));
    const untapped = { ...waiting, seats: { ...waiting.seats, [foe]: { ...waiting.seats[foe], battlefield: waiting.seats[foe].battlefield.map((p) => ({ ...p, tapped: false })) } } };
    assert.equal(duel.arenaResolveWholeStack(untapped).seats[foe].battlefield.length, 2);
  },
  'sacrificar criatura: dano em jogador e em criatura, e recusa sem criatura'(seat) {
    const foe = other(seat);
    const s = table(seat, { battlefield: [perm('b', 'sf_t-bomb', seat), perm('g1', 'sf_t-goblin', seat), perm('g2', 'sf_t-goblin', seat)] }, { battlefield: [perm('e', 'sf_t-elf', foe)] });
    const hit = use(s, seat, 'b', face(foe));
    assert.deepEqual([hit.seats[foe].life, hit.seats[seat].battlefield.length, hit.seats[seat].graveyard.length], [19, 2, 1]);
    const shot = use(hit, seat, 'b', at(foe, 'e'));
    assert.deepEqual([shot.seats[foe].battlefield.length, shot.seats[seat].battlefield.length], [0, 1]);
    refused(shot, seat, 'b', face(foe));
  },
  'o custo é pago na hora, antes de resolver'(seat) {
    const s = pay(table(seat, { battlefield: [perm('b', 'sf_t-bomb', seat), perm('g1', 'sf_t-goblin', seat)] }), seat, 'b', face(other(seat)));
    assert.deepEqual([s.stack.length, s.seats[seat].battlefield.length, s.seats[other(seat)].life], [1, 1, 20]);
  },
  'tirar marcador: três disparos e acabou'(seat) {
    const foe = other(seat);
    let s = table(seat, { battlefield: [perm('t', 'sf_t-ballista', seat, { counters: { ...duel.emptyCounters(), plusOne: 3 } })] });
    for (let i = 0; i < 3; i += 1) s = use(s, seat, 't', face(foe));
    assert.deepEqual([s.seats[foe].life, get(s, seat, 't')!.counters.plusOne], [17, 0]);
    refused(s, seat, 't', face(foe));
  },
  'marcador +1/+1 ao sacrificar, e "another" não sacrifica a si mesmo'(seat) {
    const s = use(table(seat, { battlefield: [perm('f', 'sf_t-feeder', seat), perm('g', 'sf_t-goblin', seat)] }), seat, 'f');
    assert.deepEqual([get(s, seat, 'f')?.counters.plusOne, s.seats[seat].battlefield.length], [1, 1]);
    refused(table(seat, { battlefield: [perm('y', 'sf_t-yahenni', seat)] }), seat, 'y');
    // Tokens and cards of equal worth: the source itself is always the last choice.
    const alone = use(table(seat, { battlefield: [perm('f', 'sf_t-feeder', seat)] }), seat, 'f');
    assert.equal(alone.seats[seat].battlefield.length, 0, 'sozinho, a regra deixa sacrificar a si mesmo');
    const y = use(table(seat, { battlefield: [perm('y', 'sf_t-yahenni', seat), perm('g', 'sf_t-goblin', seat)] }), seat, 'y');
    assert.equal(duel.arenaHasKeyword(get(y, seat, 'y')!, 'indestructible'), true);
    assert.equal(duel.arenaHasKeyword(get(duel.arenaPassTurn(y), seat, 'y')!, 'indestructible'), false, 'só até o fim do turno');
  },
  'comprar e descartar: a carta descartada é escolhida'(seat) {
    const s = use(table(seat, { battlefield: [perm('l', 'sf_t-looter', seat)], hand: ['forest', 'shock'], deck: ['mountain', 'forest'] }), seat, 'l');
    const done = seat === 'PLAYER' ? duel.arenaResolveHandReveal(s, s.seats[seat].hand.findIndex((h) => h.startsWith('forest'))) : s;
    assert.deepEqual([done.seats[seat].hand.length, done.seats[seat].graveyard.length, done.pendingHandReveal ?? null], [2, 1, null]);
    if (seat === 'PLAYER') assert.equal(done.seats[seat].graveyard[0], 'forest');
  },
  'buscar terreno básico: entra virado e o resto fica no grimório'(seat) {
    let s = use(table(seat, { battlefield: [perm('e', 'sf_t-elder', seat)], deck: ['shock', 'forest', 'sf_t-elf'] }), seat, 'e');
    if (seat === 'PLAYER') {
      assert.deepEqual(s.pendingHandReveal?.cards, ['forest']);
      s = duel.arenaResolveHandReveal(s, 0);
    }
    assert.deepEqual(s.seats[seat].battlefield.map((p) => [p.cardId.split('#')[0], p.tapped]), [['forest', true]]);
    assert.deepEqual([[...s.seats[seat].deck].sort(), s.pendingHandReveal ?? null], [['sf_t-elf', 'shock'], null]);
  },
  'descarte com tipo certo e busca de criatura'(seat) {
    const board = (hand: string[]) => table(seat, { battlefield: [perm('f', 'sf_t-fauna', seat)], hand, deck: ['shock', 'sf_t-krenko'] });
    refused(board(['shock']), seat, 'f');
    let s = use(board(['shock', 'sf_t-elf']), seat, 'f');
    if (seat === 'PLAYER') s = duel.arenaResolveHandReveal(s, 0);
    assert.deepEqual([[...s.seats[seat].hand].sort(), s.seats[seat].graveyard, s.seats[seat].deck], [['sf_t-krenko', 'shock'], ['sf_t-elf'], ['shock']]);
  },
  'bônus para o tipo inteiro, só até o fim do turno'(seat) {
    const s = use(table(seat, { battlefield: [perm('z', 'sf_t-ezuri', seat), perm('e', 'sf_t-elf', seat), perm('g', 'sf_t-goblin', seat)] }), seat, 'z', undefined, 1);
    assert.deepEqual(['z', 'e', 'g'].map((id) => get(s, seat, id)!.tempPowerMod), [3, 3, 0]);
    assert.equal(duel.arenaHasKeyword(get(s, seat, 'e')!, 'trample'), true);
    assert.equal(get(duel.arenaPassTurn(s), seat, 'e')!.tempPowerMod, 0);
    assert.equal(120 - mana(s, seat), 5);
    refused({ ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], manaPool: NO_MANA } } }, seat, 'z', undefined, 1);
  },
  'terreno que vira criatura ataca e volta a ser terreno'(seat) {
    const foe = other(seat);
    const s = use(table(seat, { battlefield: [perm('v', 'sf_t-vault', seat)] }), seat, 'v');
    assert.equal(duel.arenaCanAttack(get(s, seat, 'v')!, s), true);
    const hit = duel.arenaResolveCombat(duel.arenaAssignBlockers(duel.arenaDeclareAttackers(s, ['v'], foe), []));
    assert.equal(hit.seats[foe].life, 18);
    const later = duel.arenaPassTurn(hit);
    assert.equal(duel.arenaCanAttack({ ...get(later, seat, 'v')!, tapped: false }, later), false);
  },
  'virar outras criaturas como custo'(seat) {
    const s = use(table(seat, { battlefield: [perm('h', 'sf_t-tapper', seat, { summoningSickness: true }), perm('e', 'sf_t-elf', seat), perm('g', 'sf_t-goblin', seat)] }), seat, 'h');
    assert.deepEqual([s.seats[seat].hand.length, s.seats[seat].battlefield.map((p) => p.tapped)], [1, [true, true, false]]);
    refused(s, seat, 'h');
  },
  'vidência e depois compra: espera a resposta; uma vez por turno'(seat) {
    let s = use(table(seat, { battlefield: [perm('o', 'sf_t-omens', seat)], deck: ['forest', 'shock', 'mountain'] }), seat, 'o');
    if (seat === 'PLAYER') {
      assert.deepEqual([s.pendingScry?.cardIds.length, s.seats[seat].hand.length], [2, 0], 'a compra espera a vidência');
      s = duel.arenaResolveScry(s, { 0: 'BOTTOM', 1: 'TOP' });
      assert.deepEqual([s.seats[seat].hand.map((h) => h.split('#')[0]), s.pendingScript ?? null], [['shock'], null]);
    } else assert.equal(s.seats[seat].hand.length, 1);
    refused(s, seat, 'o');
    s = duel.arenaPassTurn(s);
    assert.notEqual(pay({ ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], manaPool: LOTS } } }, seat, 'o'), s, 'no turno seguinte volta a valer');
  },
  'artefato que se sacrifica para comprar'(seat) {
    const s = use(table(seat, { battlefield: [perm('m', 'sf_t-stone', seat)] }), seat, 'm');
    assert.deepEqual([s.seats[seat].battlefield.length, s.seats[seat].hand.length, s.seats[seat].graveyard], [0, 1, ['sf_t-stone']]);
  },
};

let failed = 0;
const check = (label: string, run: () => void) => {
  try {
    run();
    console.log(`  ✔ ${label}`);
  } catch (e) {
    failed += 1;
    console.log(`  ✘ ${label}\n    ${(e as Error).message.split('\n').slice(0, 12).join('\n    ')}`);
  }
};

console.log('[1] Habilidades na mesa, dos dois lados');
for (const [label, run] of Object.entries(CHECKS)) for (const seat of ['PLAYER', 'AI_1'] as SeatId[]) check(`${label} (${seat})`, () => withSeed(5, () => run(seat)));

console.log('[2] O que ainda não é lido fica avisado, nunca vira outra coisa');
check('uma habilidade não lida aparece como não suportada e a outra continua valendo', () => {
  const odd = CARDS_BY_ID.get('sf_t-odd')!;
  assert.equal(parseCardActivatedAbilities(odd).length, 1);
  assert.deepEqual(getUnsupportedAbilities(odd).map((u) => u.cost), ['{G}']);
});
check('mana não vira botão de habilidade', () => assert.equal(parseCardActivatedAbilities(CARDS_BY_ID.get('sf_t-stone')!).length, 1));

console.log('[3] O computador também usa');
check('Krenko do rival cria Goblins no turno dele', () => withSeed(9, () => {
  let s = table('AI_1', { battlefield: [perm('k', 'sf_t-krenko', 'AI_1')] });
  let stage: AiTurnStage = 'LAND';
  let casts = 0;
  for (let i = 0; i < 30 && s.activeSeatId === 'AI_1' && !s.winnerTeam; i += 1) {
    const step = arenaExecuteSingleAiStep(s, stage, casts);
    s = duel.arenaResolveWholeStack(step.nextState);
    stage = step.nextStage;
    casts = step.castsDone;
    if (s.seats.AI_1.battlefield.length > 1) return;
  }
  assert.fail('não usou');
}));

if (failed) {
  console.log(`=== ${failed} VERIFICAÇÃO(ÕES) FALHARAM ===`);
  process.exit(1);
}
console.log('=== TODAS AS HABILIDADES ATIVADAS PASSARAM ===');
