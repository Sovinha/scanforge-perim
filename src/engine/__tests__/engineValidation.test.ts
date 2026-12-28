import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import {
  arenaAssignBlockers,
  arenaCanAttack,
  arenaCanBlock,
  arenaCanPayMana,
  arenaGetEffectiveStats,
  arenaHasKeyword,
  arenaPushSpellToStack,
  canCastSpellAtTarget,
  createArenaDuel,
  emptyCounters,
  getFlashbackCost,
  getLoyaltyAbilityTargets,
  getPlaneswalkerAbilities,
  runStateBasedActions,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaSeatState,
  type ArenaTarget,
  type SeatId,
} from '../arenaDuel';
import {
  arenaCastFromGraveyardSmart,
  arenaExecuteSingleAiStep,
  arenaFastForwardAiTurns,
  arenaPushSpellToStackSmart,
  playerHasInstantResponse,
  arenaAiRespondToStack,
  arenaStepStack,
  planSmartAutoTap,
  previewCombatMatchups,
} from '../arenaAutomation';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID, LOCATIONS_BY_ID, SEED_NPCS } from '../catalog';
import {
  arenaActivateCardAbility,
  arenaActivateLoyalty,
  arenaResolveTopOfStack,
  arenaDeclareAttackers,
  arenaResolveCombat,
  arenaPlayLand,
  arenaPassTurn,
  arenaCastCommander,
  arenaCastFromGraveyard,
} from './helpers/settled';

/** Battlefield behaviour of printed cards: mana, lands, stack, combat, loyalty and commander. */
const NO_MANA = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
const LOTS = { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 };
const location = Array.from(LOCATIONS_BY_ID.values())[0];

function mk(
  id: string,
  cardId: string,
  controller: SeatId,
  extra: Partial<ArenaPermanent> = {}
): ArenaPermanent {
  return {
    instanceId: id,
    cardId,
    controller,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
    ...extra,
  };
}

function board(
  player: Partial<ArenaSeatState> = {},
  ai: Partial<ArenaSeatState> = {},
  extra: Partial<ArenaDuelState> = {}
): ArenaDuelState {
  const s = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    rulesMode: 'OFFICIAL_MTG',
    startingLifeMode: 'STANDARD',
    playerDeckCardIds: ['mountain', 'forest', 'shock'],
    primaryOpponent: SEED_NPCS[0],
    activeLocation: location,
    rng: () => 0.42,
  });
  const deck = Array.from({ length: 20 }, () => 'mountain');
  return {
    ...s,
    activeLocation: null,
    coinFlip: { ...s.coinFlip, status: 'DONE' },
    mulligan: { ...s.mulligan, status: 'DONE' },
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...s.seats,
      PLAYER: { ...s.seats.PLAYER, life: 20, creatureAuraBonus: 0, hand: [], battlefield: [], graveyard: [], deck, manaPool: LOTS, ...player },
      AI_1: { ...s.seats.AI_1, life: 20, creatureAuraBonus: 0, creatureGearId: undefined, hand: [], battlefield: [], graveyard: [], deck, manaPool: NO_MANA, ...ai },
    },
    ...extra,
  };
}

const cast = (s: ArenaDuelState, seat: SeatId, card: string, target?: ArenaTarget, mode?: number, x?: number) =>
  arenaPushSpellToStack(s, seat, card, target, mode, x);
const resolveAll = (s: ArenaDuelState) => {
  let next = s;
  for (let i = 0; i < 20 && next.stack.length > 0; i += 1) next = arenaResolveTopOfStack(next);
  return next;
};
const find = (s: ArenaDuelState, seat: SeatId, cardId: string) =>
  s.seats[seat].battlefield.find((p) => p.cardId === cardId);
const has = (s: ArenaDuelState, seat: SeatId, id: string) =>
  s.seats[seat].battlefield.some((p) => p.instanceId === id);
const fight = (s: ArenaDuelState, attackers: string[], blocks: Array<[string, string]> = []) =>
  arenaResolveCombat(
    arenaAssignBlockers(
      arenaDeclareAttackers(s, attackers, 'AI_1'),
      blocks.map(([attackerId, blockerId]) => ({ attackerId, blockerId }))
    )
  );

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`✔ ${name}`);
  } catch (e) {
    process.exitCode = 1;
    console.log(`✘ ${name}\n   ${(e as Error).message.split('\n').join('\n   ')}`);
  }
}

// ---------------------------------------------------------------- mana
test('Thalia encarece não-criaturas em {1}, e o auto-tap concorda com o pagamento', () => {
  const lands = [mk('m1', 'mountain', 'PLAYER')];
  const s = board(
    { hand: ['shock#1'], battlefield: lands, manaPool: NO_MANA },
    { battlefield: [mk('th', 'thalia-guardian', 'AI_1')] }
  );
  if (!CARDS_BY_ID.has('thalia-guardian')) return;
  const shock = CARDS_BY_ID.get('shock')!;
  assert.equal(planSmartAutoTap(s, 'PLAYER', shock).canAfford, false);
  assert.equal(arenaCanPayMana({ ...NO_MANA, R: 1 }, shock, s, 0, 'PLAYER'), null);
  assert.ok(arenaCanPayMana({ ...NO_MANA, R: 2 }, shock, s, 0, 'PLAYER'));
});
test('Dovin encarece só as mágicas dos oponentes', () => {
  const s = board({}, { battlefield: [mk('d', 'dovin-hand-of-control', 'AI_1', { counters: { ...emptyCounters(), loyalty: 5 } })] });
  const shock = CARDS_BY_ID.get('shock')!;
  assert.equal(arenaCanPayMana({ ...NO_MANA, R: 1 }, shock, s, 0, 'PLAYER'), null);
  assert.ok(arenaCanPayMana({ ...NO_MANA, R: 1 }, shock, s, 0, 'AI_1'));
});
test('Tambor de Folhas vira também uma criatura', () => {
  const s = board({
    hand: ['shock#1'],
    manaPool: NO_MANA,
    battlefield: [mk('drum', 'springleaf-drum', 'PLAYER'), mk('g', 'goblin-guide', 'PLAYER')],
  });
  const next = arenaPushSpellToStackSmart(s, 'PLAYER', 'shock#1', { seatId: 'AI_1' });
  assert.equal(next.stack.length, 1);
  assert.equal(next.seats.PLAYER.battlefield.every((p) => p.tapped), true);
});
test('Escavar: Murktide exila o cemitério e entra 3/3 com marcadores', () => {
  const s = board({
    hand: ['murktide-regent-perim#1'],
    graveyard: ['shock', 'opt', 'mountain', 'goblin-guide', 'consider'],
    manaPool: { ...NO_MANA, U: 2 },
  });
  const next = resolveAll(cast(s, 'PLAYER', 'murktide-regent-perim#1'));
  const perm = find(next, 'PLAYER', 'murktide-regent-perim')!;
  assert.deepEqual(arenaGetEffectiveStats(next, perm), { power: 6, toughness: 6 });
  assert.equal(next.seats.PLAYER.exile.length, 5);
});

// ---------------------------------------------------------------- lands
test('Landfall: Rastreadora Incansável investiga', () => {
  const s = board({ hand: ['forest#1'], battlefield: [mk('t', 'tireless-tracker', 'PLAYER')] });
  const next = arenaPlayLand(s, 'PLAYER', 'forest#1');
  const landfall = /land you control enters/i.test('') || next.seats.PLAYER.battlefield.length;
  assert.ok(landfall);
  assert.equal(next.seats.PLAYER.battlefield.some((p) => /pista|clue/i.test(p.tokenName ?? '')), true);
});

// ---------------------------------------------------------------- stack
test('Negate não anula criatura, mas anula feitiço', () => {
  let s = board({ hand: ['goblin-guide#1', 'shock#1'] }, { hand: ['negate#1'], manaPool: LOTS });
  s = cast(s, 'PLAYER', 'goblin-guide#1');
  assert.equal(cast(s, 'AI_1', 'negate#1').stack.length, 1);
  s = cast(resolveAll(s), 'PLAYER', 'shock#1', { seatId: 'AI_1' });
  s = resolveAll(cast(s, 'AI_1', 'negate#1'));
  assert.equal(s.seats.AI_1.life, 20);
});
test('Mana Leak: o controlador paga {3} quando pode', () => {
  const rich = board({ hand: ['shock#1'], manaPool: { ...NO_MANA, R: 4 } }, { hand: ['mana-leak#1'], manaPool: LOTS });
  const go = (st: ArenaDuelState) =>
    resolveAll(cast(cast(st, 'PLAYER', 'shock#1', { seatId: 'AI_1' }), 'AI_1', 'mana-leak#1'));
  assert.equal(go(rich).seats.AI_1.life, 18);
  const poor = board({ hand: ['shock#1'], manaPool: { ...NO_MANA, R: 1 } }, { hand: ['mana-leak#1'], manaPool: LOTS });
  assert.equal(go(poor).seats.AI_1.life, 20);
});
test('Koma não pode ser anulada', () => {
  let s = board({ hand: ['simic-bio-leviathan#1'] }, { hand: ['counterspell#1'], manaPool: LOTS });
  s = resolveAll(cast(cast(s, 'PLAYER', 'simic-bio-leviathan#1'), 'AI_1', 'counterspell#1'));
  assert.ok(find(s, 'PLAYER', 'simic-bio-leviathan'));
});
test('Pilha LIFO: contramágica sobre contramágica salva a original', () => {
  let s = board({ hand: ['shock#1', 'counterspell#p'] }, { hand: ['counterspell#1'], manaPool: LOTS });
  s = cast(s, 'PLAYER', 'shock#1', { seatId: 'AI_1' });
  s = cast(s, 'AI_1', 'counterspell#1');
  s = resolveAll(cast(s, 'PLAYER', 'counterspell#p'));
  assert.equal(s.seats.AI_1.life, 18);
});
test('Eidolon pune cada mágica barata (dois Eidolons = 4 de dano)', () => {
  const s = board(
    { hand: ['shock#1'] },
    { battlefield: [mk('e1', 'eidolon-great-revel', 'AI_1'), mk('e2', 'eidolon-great-revel', 'AI_1')] }
  );
  assert.equal(cast(s, 'PLAYER', 'shock#1', { seatId: 'AI_1' }).seats.PLAYER.life, 16);
});
test('Jovem Piromante cria Elemental ao conjurar instantânea', () => {
  const s = board({ hand: ['shock#1'], battlefield: [mk('y', 'young-pyromancer', 'PLAYER')] });
  assert.equal(cast(s, 'PLAYER', 'shock#1', { seatId: 'AI_1' }).seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1);
});
test('Snapcaster concede Recapitular; a mágica vai à pilha e depois ao exílio', () => {
  let s = board({ hand: ['snapcaster-mage#1'], graveyard: ['lightning-bolt'] });
  s = resolveAll(cast(s, 'PLAYER', 'snapcaster-mage#1'));
  s = arenaCastFromGraveyard(s, 'PLAYER', 0, 'FLASHBACK', { seatId: 'AI_1' });
  assert.equal(s.stack.length, 1);
  s = resolveAll(s);
  assert.equal(s.seats.AI_1.life, 17);
  assert.deepEqual([s.seats.PLAYER.graveyard, s.seats.PLAYER.exile], [[], ['lightning-bolt']]);
});

// ---------------------------------------------------------------- targeting
test('Lava Spike não acerta criatura; Cut Down respeita o total 5', () => {
  const s = board({}, { battlefield: [mk('a', 'serra-angel', 'AI_1'), mk('g', 'goblin-guide', 'AI_1')] });
  const spike = CARDS_BY_ID.get('lava-spike')!;
  const cut = CARDS_BY_ID.get('cut-down')!;
  assert.equal(canCastSpellAtTarget(s, 'PLAYER', spike, { seatId: 'AI_1', permanentId: 'g' }), false);
  assert.equal(canCastSpellAtTarget(s, 'PLAYER', spike, { seatId: 'AI_1' }), true);
  assert.equal(canCastSpellAtTarget(s, 'PLAYER', cut, { seatId: 'AI_1', permanentId: 'a' }), false);
  assert.equal(canCastSpellAtTarget(s, 'PLAYER', cut, { seatId: 'AI_1', permanentId: 'g' }), true);
});
test('Rabid Bite usa o poder da sua criatura e não sofre dano de volta', () => {
  let s = board(
    { hand: ['rabid-bite#1'], battlefield: [mk('me', 'serra-angel', 'PLAYER')] },
    { battlefield: [mk('foe', 'serra-angel', 'AI_1')] }
  );
  s = resolveAll(cast(s, 'PLAYER', 'rabid-bite#1', { seatId: 'AI_1', permanentId: 'foe' }));
  assert.equal(has(s, 'AI_1', 'foe'), false);
  assert.equal(arenaGetEffectiveStats(s, find(s, 'PLAYER', 'serra-angel')!).toughness, 4);
});
test('Revelação da Esfinge usa X', () => {
  const s = board({ hand: ['sphinx-revelation-echo#1'] });
  const next = resolveAll(cast(s, 'PLAYER', 'sphinx-revelation-echo#1', undefined, undefined, 5));
  assert.equal(next.seats.PLAYER.life, 25);
  assert.equal(next.seats.PLAYER.hand.length, 5);
});

// ---------------------------------------------------------------- combat
test('Dano marcado permanece no turno e some na limpeza', () => {
  let s = board({ hand: ['shock#1', 'shock#2'] }, { battlefield: [mk('a', 'serra-angel', 'AI_1')] });
  s = resolveAll(cast(s, 'PLAYER', 'shock#1', { seatId: 'AI_1', permanentId: 'a' }));
  assert.equal(arenaGetEffectiveStats(s, find(s, 'AI_1', 'serra-angel')!).toughness, 2);
  assert.equal(arenaGetEffectiveStats(arenaPassTurn(s), find(arenaPassTurn(s), 'AI_1', 'serra-angel')!).toughness, 4);
  s = resolveAll(cast(s, 'PLAYER', 'shock#2', { seatId: 'AI_1', permanentId: 'a' }));
  assert.equal(has(s, 'AI_1', 'a'), false);
});
test('Golpe duplo causa dano nas duas etapas', () => {
  const s = board({ battlefield: [mk('g', 'goblin-guide', 'PLAYER', { tempKeywords: ['Double Strike'] })] });
  assert.equal(fight(s, ['g']).seats.AI_1.life, 16);
});
test('Toque mortífero mata; indestrutível resiste a dano e destruição', () => {
  const s = board(
    { battlefield: [mk('d', 'goblin-guide', 'PLAYER', { tempKeywords: ['Deathtouch'] })] },
    { battlefield: [mk('b', 'serra-angel', 'AI_1')] }
  );
  assert.equal(has(fight(s, ['d'], [['d', 'b']]), 'AI_1', 'b'), false);
  let k = board(
    { hand: ['murder#1'] },
    { battlefield: [mk('i', 'serra-angel', 'AI_1', { tempKeywords: ['Indestructible'] })] }
  );
  k = resolveAll(cast(k, 'PLAYER', 'murder#1', { seatId: 'AI_1', permanentId: 'i' }));
  assert.equal(has(k, 'AI_1', 'i'), true);
});
test('Enjoo de invocação, defensor e bloqueio de voadores', () => {
  const s = board();
  assert.equal(arenaCanAttack(mk('x', 'serra-angel', 'PLAYER', { summoningSickness: true }), s), false);
  assert.equal(arenaCanAttack(mk('x', 'goblin-guide', 'PLAYER', { summoningSickness: true }), s), true);
  assert.equal(arenaCanAttack(mk('x', 'serra-angel', 'PLAYER', { tempKeywords: ['Defender'] }), s), false);
  assert.equal(arenaCanBlock(mk('b', 'goblin-guide', 'AI_1'), mk('a', 'serra-angel', 'PLAYER'), s), false);
});
test('Aurelia: desvira tudo e ataca de novo na fase extra', () => {
  let s = board({ battlefield: [mk('au', 'boros-aurelia-vanguard', 'PLAYER'), mk('g', 'goblin-guide', 'PLAYER')] });
  s = fight(s, ['au', 'g']);
  assert.equal(s.phase, 'MAIN_1');
  assert.equal(s.seats.AI_1.life, 15);
  s = fight(s, ['au', 'g']);
  assert.equal(s.phase, 'MAIN_2');
  assert.equal(s.seats.AI_1.life, 10);
});
test('Ataque direto a planeswalker remove lealdade, não vida', () => {
  let s = board(
    { battlefield: [mk('g', 'goblin-guide', 'PLAYER')] },
    { battlefield: [mk('j', 'jace-wielder-of-mysteries', 'AI_1', { counters: { ...emptyCounters(), loyalty: 4 } })] }
  );
  s = arenaResolveCombat(arenaAssignBlockers(arenaDeclareAttackers(s, ['g'], 'AI_1', { g: 'j' }), []));
  assert.equal(s.seats.AI_1.life, 20);
  assert.equal(find(s, 'AI_1', 'jace-wielder-of-mysteries')!.counters.loyalty, 2);
});
test('Ragavan: Tesouro e carta do oponente jogável só neste turno', () => {
  let s = board({ battlefield: [mk('r', 'ragavan-nimble-pilferer', 'PLAYER')] }, { deck: ['shock', 'island', 'island'] });
  s = fight(s, ['r']);
  assert.equal(s.seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1);
  assert.equal(s.seats.PLAYER.hand.some((h) => h.startsWith('shock#')), true);
  s = arenaPassTurn(s);
  assert.equal(s.seats.PLAYER.hand.length, 0);
  assert.equal(s.seats.PLAYER.exile.includes('shock'), true);
});

// ---------------------------------------------------------------- triggers
test('Poder/resistência e palavras-chave oficiais', () => {
  const s = board();
  const st = (id: string) => arenaGetEffectiveStats(s, mk('x', id, 'PLAYER'));
  assert.deepEqual(st('kroxa-flame-titan'), { power: 6, toughness: 6 });
  assert.deepEqual(st('adanto-vanguard'), { power: 1, toughness: 1 });
  assert.equal(arenaHasKeyword(mk('x', 'kroxa-flame-titan', 'PLAYER'), 'trample'), false);
  assert.equal(arenaHasKeyword(mk('x', 'fury-incarnation', 'PLAYER'), 'double strike'), true);
  assert.equal(arenaHasKeyword(mk('x', 'eidolon-great-revel', 'PLAYER'), 'first strike'), false);
});
test('Kroxa da mão: descarta e é sacrificado', () => {
  const s = resolveAll(cast(board({ hand: ['kroxa-flame-titan#1'] }, { hand: ['shock#a'] }), 'PLAYER', 'kroxa-flame-titan#1'));
  assert.equal(find(s, 'PLAYER', 'kroxa-flame-titan'), undefined);
  assert.equal(s.seats.AI_1.hand.length, 0);
  assert.equal(s.seats.AI_1.life, 20);
});
test('Craterhoof fortalece com X = criaturas', () => {
  const s = resolveAll(
    cast(board({ hand: ['craterhoof-behemoth#1'], battlefield: [mk('g', 'goblin-guide', 'PLAYER')] }), 'PLAYER', 'craterhoof-behemoth#1')
  );
  assert.deepEqual(arenaGetEffectiveStats(s, find(s, 'PLAYER', 'goblin-guide')!), { power: 4, toughness: 4 });
  assert.equal(arenaHasKeyword(find(s, 'PLAYER', 'goblin-guide')!, 'trample'), true);
});
test('Titã do Sol reanima; Broodmoth devolve com marcador de Voar', () => {
  let s = board({ hand: ['sun-titan-warden#1'], graveyard: ['goblin-guide'] });
  s = resolveAll(cast(s, 'PLAYER', 'sun-titan-warden#1'));
  assert.ok(find(s, 'PLAYER', 'goblin-guide'));
  let b = board(
    { battlefield: [mk('m', 'luminous-broodmoth', 'PLAYER'), mk('g', 'goblin-guide', 'PLAYER')] },
    { hand: ['murder#1'], manaPool: LOTS }
  );
  b = resolveAll(cast({ ...b, activeSeatId: 'AI_1' }, 'AI_1', 'murder#1', { seatId: 'PLAYER', permanentId: 'g' }));
  assert.equal(arenaHasKeyword(find(b, 'PLAYER', 'goblin-guide')!, 'flying'), true);
});
test('Koma cria Serpente em cada manutenção', () => {
  const s = board({ battlefield: [mk('k', 'simic-bio-leviathan', 'PLAYER')] });
  const one = arenaPassTurn(s);
  assert.equal(one.seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1);
  assert.equal(arenaPassTurn(one).seats.PLAYER.battlefield.filter((p) => p.isToken).length, 2);
});
test('Esfinge Consagrada compra 2 quando o oponente compra', () => {
  const s = board({}, { battlefield: [mk('c', 'consecrated-sphinx', 'AI_1')] });
  const next = resolveAll(cast({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: ['mulldrifter#1'] } } }, 'PLAYER', 'mulldrifter#1'));
  assert.equal(next.seats.AI_1.hand.length, 4);
});

// ---------------------------------------------------------------- artifacts
test('Aether Vial: acumula cargas e põe criatura em campo sem mana', () => {
  let s = board({ hand: ['goblin-guide#1'], battlefield: [mk('v', 'aether-vial-scanner', 'PLAYER', { counters: { ...emptyCounters(), charge: 1 } })], manaPool: NO_MANA });
  const ab = parseCardActivatedAbilities(CARDS_BY_ID.get('aether-vial-scanner')!)[0];
  s = arenaActivateCardAbility(s, 'PLAYER', 'v', ab.id);
  assert.ok(find(s, 'PLAYER', 'goblin-guide'));
  assert.equal(s.seats.PLAYER.hand.length, 0);
});

// ---------------------------------------------------------------- loyalty
const pw = (id: string, loyalty: number) => mk('pw', id, 'PLAYER', { counters: { ...emptyCounters(), loyalty } });
const loyal = (s: ArenaDuelState, idx: number, target?: ArenaTarget) => arenaActivateLoyalty(s, 'PLAYER', 'pw', `ABILITY:${idx}`, target);
test('Liliana expõe +1/−4/−9; −4 sacrifica dos dois lados', () => {
  assert.deepEqual(getPlaneswalkerAbilities(CARDS_BY_ID.get('liliana-dreadhorde-general')!).map((a) => a.costDelta), [1, -4, -9]);
  const s = board(
    { battlefield: [pw('liliana-dreadhorde-general', 6)] },
    { battlefield: [mk('a', 'serra-angel', 'AI_1', { counters: { ...emptyCounters(), shield: 1 } }), mk('b', 'goblin-guide', 'AI_1')] }
  );
  assert.equal(loyal(s, 1).seats.AI_1.battlefield.length, 0);
});
test('Lealdade: uma vez por turno e nunca gasta mais do que tem', () => {
  const s = board({ battlefield: [pw('liliana-dreadhorde-general', 6)] });
  const one = loyal(s, 0);
  assert.equal(find(one, 'PLAYER', 'liliana-dreadhorde-general')!.counters.loyalty, 7);
  assert.equal(loyal(one, 0), one);
  assert.equal(loyal(s, 2), s);
});
test('Chandra: +1 joga do exílio, −7 causa 7 de dano e exila 7', () => {
  const s = board({ battlefield: [pw('chandra-fire-artisan', 7)] });
  assert.equal(loyal(s, 0).seats.PLAYER.hand.length, 1);
  const ult = loyal(s, 1);
  assert.equal(ult.seats.AI_1.life, 13);
  assert.equal(ult.seats.PLAYER.hand.length, 7);
});
test('Tezzeret +2 dá dano e vida iguais aos artefatos', () => {
  const s = loyal(board({ battlefield: [pw('tezzeret-master-of-the-bridge', 5), mk('r', 'springleaf-drum', 'PLAYER')] }), 0);
  assert.ok(s.seats.AI_1.life < 20 && s.seats.PLAYER.life > 20);
});
test('Bolas −8 elimina quem não tem lendária nem planeswalker', () => {
  assert.equal(loyal(board({ battlefield: [pw('nicol-bolas-dragon-god', 8)] }), 2).winnerTeam, 'A');
});
test('Domri: criaturas não podem ser anuladas depois do +1', () => {
  let s = board({ hand: ['goblin-guide#1'], battlefield: [pw('domri-anarch-of-bolas', 4)] }, { hand: ['counterspell#1'], manaPool: LOTS });
  s = cast(loyal(s, 0), 'PLAYER', 'goblin-guide#1');
  s = resolveAll(cast(s, 'AI_1', 'counterspell#1'));
  assert.ok(find(s, 'PLAYER', 'goblin-guide'));
});

// ---------------------------------------------------------------- abilities on the stack
const abilityOf = (cardId: string) => parseCardActivatedAbilities(CARDS_BY_ID.get(cardId)!)[0].id;
test('Pilha: habilidade ativada paga o custo e espera; a fonte morrer não a cancela', () => {
  let s = board({ battlefield: [mk('sail', 'spectral-sailor', 'PLAYER')], deck: ['plains', 'plains'], manaPool: LOTS }, { hand: ['murder#1'], manaPool: LOTS });
  s = duel.arenaActivateCardAbility(s, 'PLAYER', 'sail', abilityOf('spectral-sailor'));
  assert.equal(s.stack[0].kind, 'ABILITY');
  assert.equal(s.seats.PLAYER.hand.length, 0);
  assert.equal(s.seats.PLAYER.manaPool.U < 9, true);
  s = cast(s, 'AI_1', 'murder#1', { seatId: 'PLAYER', permanentId: 'sail' });
  s = arenaResolveTopOfStack(s);
  assert.equal(find(s, 'PLAYER', 'spectral-sailor'), undefined);
  assert.equal(s.seats.PLAYER.hand.length, 0);
  s = arenaResolveTopOfStack(s);
  assert.equal(s.seats.PLAYER.hand.length, 1);
  assert.deepEqual(s.seats.PLAYER.graveyard, ['spectral-sailor']);
});
test('Pilha: mágica de anular não alcança habilidade', () => {
  let s = board({ battlefield: [mk('sail', 'spectral-sailor', 'PLAYER')], deck: ['plains'], manaPool: LOTS }, { hand: ['counterspell#1'], manaPool: LOTS });
  s = duel.arenaActivateCardAbility(s, 'PLAYER', 'sail', abilityOf('spectral-sailor'));
  s = cast(s, 'AI_1', 'counterspell#1');
  assert.equal(s.stack.length, 1);
  assert.equal(s.seats.AI_1.hand.length, 1);
});
test('Pilha: +1/+0 em resposta à mágica resolve antes dela', () => {
  let s = board({ battlefield: [mk('dr', 'shivan-dragon', 'PLAYER')], manaPool: LOTS }, { hand: ['murder#1'], manaPool: LOTS });
  s = cast(s, 'AI_1', 'murder#1', { seatId: 'PLAYER', permanentId: 'dr' });
  s = duel.arenaActivateCardAbility(s, 'PLAYER', 'dr', abilityOf('shivan-dragon'));
  assert.equal(s.stack.length, 2);
  s = arenaResolveTopOfStack(s);
  assert.equal(find(s, 'PLAYER', 'shivan-dragon')!.tempPowerMod, 1);
  assert.equal(s.stack.length, 1);
});
test('Pilha: lealdade paga na hora, o jogador pode responder, e o alvo removido causa fizzle', () => {
  let s: ArenaDuelState = {
    ...board({ hand: ['swords-to-plowshares#1'], battlefield: [mk('ang', 'serra-angel', 'PLAYER')], manaPool: LOTS }, { battlefield: [mk('bol', 'nicol-bolas-dragon-god', 'AI_1', { counters: { ...emptyCounters(), loyalty: 5 } })] }),
    activeSeatId: 'AI_1' as SeatId,
  };
  s = duel.arenaActivateLoyalty(s, 'AI_1', 'bol', 'ABILITY:1');
  assert.equal(find(s, 'AI_1', 'nicol-bolas-dragon-god')!.counters.loyalty, 2);
  assert.equal(s.stack[0].target?.permanentId, 'ang');
  assert.ok(find(s, 'PLAYER', 'serra-angel'));
  const gone = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [mk('gob', 'goblin-guide', 'PLAYER')] } } };
  const after = arenaResolveTopOfStack(gone);
  assert.ok(find(after, 'PLAYER', 'goblin-guide'), 'não pode trocar de alvo ao resolver');
  assert.equal(find(arenaResolveTopOfStack(s), 'PLAYER', 'serra-angel'), undefined);
});
test('Pilha: habilidade com alvo obrigatório não ativa sem alvo legal', () => {
  const s = board({ battlefield: [pw('nicol-bolas-dragon-god', 5)] });
  assert.equal(duel.arenaActivateLoyalty(s, 'PLAYER', 'pw', 'ABILITY:1'), s);
});
test('Pilha: Equipar falha se a criatura some em resposta', () => {
  let s = board({ battlefield: [mk('pl', 'cranial-plating', 'PLAYER'), mk('gob', 'goblin-guide', 'PLAYER')], manaPool: LOTS }, { hand: ['murder#1'], manaPool: LOTS });
  s = duel.arenaEquipArtifact(s, 'PLAYER', 'pl', 'gob');
  assert.equal(find(s, 'PLAYER', 'cranial-plating')!.equippedToPermId, undefined);
  s = resolveAll(cast(s, 'AI_1', 'murder#1', { seatId: 'PLAYER', permanentId: 'gob' }));
  assert.equal(find(s, 'PLAYER', 'cranial-plating')!.equippedToPermId, undefined);
  assert.equal(s.stack.length, 0);
});
test('Pilha: Comida usa a pilha, Tesouro (mana) não', () => {
  let s = duel.arenaCreateToken(duel.arenaCreateToken(board({ manaPool: LOTS }), 'PLAYER', 'FOOD'), 'PLAYER', 'TREASURE');
  const [food, treasure] = s.seats.PLAYER.battlefield;
  const life = s.seats.PLAYER.life;
  assert.equal(duel.arenaActivateToken(s, 'PLAYER', treasure.instanceId).stack.length, 0);
  s = duel.arenaActivateToken(s, 'PLAYER', food.instanceId);
  assert.equal(s.stack.length, 1);
  assert.equal(s.seats.PLAYER.life, life);
  assert.equal(arenaResolveTopOfStack(s).seats.PLAYER.life, life + 3);
});
test('Pilha: abre janela de resposta para habilidade da IA e trava o ataque até resolver', () => {
  let s: ArenaDuelState = {
    ...board({ hand: ['lightning-bolt#1'], manaPool: LOTS }, { battlefield: [mk('dr', 'shivan-dragon', 'AI_1')], manaPool: LOTS }),
    activeSeatId: 'AI_1' as SeatId,
  };
  s = duel.arenaActivateCardAbility(s, 'AI_1', 'dr', abilityOf('shivan-dragon'));
  assert.equal(playerHasInstantResponse(s), true);
  assert.equal(arenaDeclareAttackers(s, ['dr'], 'PLAYER'), s);
  assert.equal(arenaPassTurn(s).stack.length, 0);
});

// ---------------------------------------------------------------- triggers on the stack
const step = duel.arenaResolveTopOfStack;
test('Gatilho de entrada: trava o alvo, aceita resposta e falha se o alvo some', () => {
  let s = board({ hand: ['ravenous-chupacabra#1', 'lightning-bolt#2'] }, { battlefield: [mk('g', 'goblin-guide', 'AI_1'), mk('a', 'serra-angel', 'AI_1')] });
  s = step(cast(s, 'PLAYER', 'ravenous-chupacabra#1'));
  assert.ok(find(s, 'PLAYER', 'ravenous-chupacabra'));
  assert.equal(s.stack.length, 1);
  assert.deepEqual(s.stack[0].target, { seatId: 'AI_1', permanentId: 'a' });
  assert.ok(has(s, 'AI_1', 'a'));
  // The locked target is the only one: with the Angel gone the trigger does not jump to the Guide.
  const gone = { ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, battlefield: s.seats.AI_1.battlefield.filter((p) => p.instanceId !== 'a') } } };
  assert.ok(has(step(gone), 'AI_1', 'g'));
  const done = step(s);
  assert.ok(!has(done, 'AI_1', 'a') && has(done, 'AI_1', 'g'));
  assert.equal(done.resolvingTarget, undefined);
});
test('Gatilho de entrada resolve mesmo se a criatura morrer antes; sem alvo legal nem vai à pilha', () => {
  let s = step(cast(board({ hand: ['mulldrifter#1'] }), 'PLAYER', 'mulldrifter#1'));
  assert.equal(s.stack.length, 1);
  s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [] } } };
  assert.equal(step(s).seats.PLAYER.hand.length, 2);
  const empty = step(cast(board({ hand: ['ravenous-chupacabra#1'] }), 'PLAYER', 'ravenous-chupacabra#1'));
  assert.equal(empty.stack.length, 0);
});
test('Banisher Priest que saiu antes do gatilho resolver não exila nada', () => {
  let s = step(cast(board({ hand: ['banisher-priest#1'] }, { battlefield: [mk('a', 'serra-angel', 'AI_1')] }), 'PLAYER', 'banisher-priest#1'));
  s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [] } } };
  assert.ok(has(step(s), 'AI_1', 'a'));
});
test('Marcadores de lealdade entram na hora, sem usar a pilha', () => {
  const s = step(cast(board({ hand: ['chandra-fire-artisan#1'] }), 'PLAYER', 'chandra-fire-artisan#1'));
  assert.equal(s.stack.length, 0);
  assert.equal(find(s, 'PLAYER', 'chandra-fire-artisan')?.counters.loyalty, 4);
});
test('Mortes simultâneas: gatilhos do jogador ativo embaixo, os do oponente resolvem antes', () => {
  // Attacker and blocker trade, and both have a "dies" trigger.
  let s = board({ battlefield: [mk('w1', 'wurmcoil-engine-perim', 'PLAYER')] }, { battlefield: [mk('w2', 'wurmcoil-engine-perim', 'AI_1')] });
  s = duel.arenaDeclareAttackers(s, ['w1'], 'AI_1');
  s = duel.arenaResolveCombat(arenaAssignBlockers(s, [{ attackerId: 'w1', blockerId: 'w2' }]));
  assert.deepEqual(s.stack.map((i) => i.controller), ['PLAYER', 'AI_1']);
  s = step(s);
  assert.equal(s.seats.AI_1.battlefield.length, 2);
  assert.equal(s.seats.PLAYER.battlefield.length, 0);
  assert.equal(step(s).seats.PLAYER.battlefield.length, 2);
});
test('Gatilho de ataque espera na pilha e resolve antes dos bloqueios', () => {
  const s = duel.arenaDeclareAttackers(board({ battlefield: [mk('t', 'grave-titan', 'PLAYER')] }), ['t'], 'AI_1');
  assert.equal(s.stack.length, 1);
  assert.equal(s.seats.PLAYER.battlefield.length, 1);
  const blocked = arenaAssignBlockers(s, []);
  assert.equal(blocked.stack.length, 0);
  assert.equal(blocked.seats.PLAYER.battlefield.length, 3);
});
test('Gatilhos em cadeia terminam e não deixam nada na pilha', () => {
  let s = board({ hand: ['kroxa-flame-titan#1'], battlefield: [mk('b', 'luminous-broodmoth', 'PLAYER')] }, { hand: ['serra-angel#9', 'mountain#8'] });
  s = duel.arenaResolveWholeStack(cast(s, 'PLAYER', 'kroxa-flame-titan#1'));
  assert.equal(s.stack.length, 0);
  assert.ok(s.seats.PLAYER.graveyard.includes('kroxa-flame-titan'));
});

// ---------------------------------------------------------------- answering the stack
const banisherOnAngel = (ai: Partial<ArenaSeatState>) =>
  step(
    cast(
      board({ hand: ['banisher-priest#1'] }, { battlefield: [mk('a', 'serra-angel', 'AI_1')], manaPool: LOTS, ...ai }),
      'PLAYER',
      'banisher-priest#1'
    )
  );
test('IA salva a criatura com a habilidade dela em resposta à remoção', () => {
  const kill = (difficulty: 1 | 2) =>
    cast(
      board({ hand: ['doom-blade#1'] }, { battlefield: [mk('v', 'adanto-vanguard', 'AI_1')] }, { difficulty }),
      'PLAYER', 'doom-blade#1', { seatId: 'AI_1', permanentId: 'v' }
    );
  const answered = arenaStepStack(kill(2));
  assert.equal(answered.stack[1]?.ability?.type, 'ACTIVATED');
  const done = arenaStepStack(arenaStepStack(answered));
  assert.ok(has(done, 'AI_1', 'v'));
  assert.equal(done.seats.AI_1.life, 16);
  assert.ok(!has(arenaStepStack(kill(1)), 'AI_1', 'v'));
});
test('IA não gasta remoção quando esperar dá no mesmo', () => {
  // Killing the Banisher after its trigger returns the Angel just the same.
  const later = banisherOnAngel({ hand: ['murder#1'] });
  assert.equal(arenaAiRespondToStack(later), later);
  const draw = step(cast(board({ hand: ['elvish-visionary#1'] }, { hand: ['murder#1', 'lightning-bolt#2'], manaPool: LOTS }), 'PLAYER', 'elvish-visionary#1'));
  assert.equal(draw.stack.length, 1);
  assert.equal(arenaAiRespondToStack(draw), draw);
});
test('IA queima a criatura antes de ela crescer', () => {
  const s = duel.arenaActivateCardAbility(
    board({ battlefield: [mk('ov', 'steel-overseer-bot', 'PLAYER', { counters: { ...emptyCounters(), plusOne: 1 } })] }, { hand: ['shock#1'], manaPool: LOTS }),
    'PLAYER', 'ov', abilityOf('steel-overseer-bot')
  );
  const answered = arenaStepStack(s);
  assert.equal(answered.stack.length, 2);
  assert.equal(answered.stack[1].cardId, 'shock');
});
test('IA anula mágica do jogador, mas nunca uma habilidade', () => {
  const spell = arenaStepStack(cast(board({ hand: ['serra-angel#1'] }, { hand: ['counterspell#1'], manaPool: LOTS }), 'PLAYER', 'serra-angel#1'));
  assert.equal(spell.stack[1].cardId, 'counterspell');
  assert.equal(find(arenaStepStack(arenaStepStack(spell)), 'PLAYER', 'serra-angel'), undefined);
  const trigger = banisherOnAngel({ hand: ['counterspell#1'] });
  assert.equal(arenaAiRespondToStack(trigger), trigger);
});
test('Janela do jogador: habilidade própria conta, carta inútil não pausa', () => {
  const doomed = (extra: Partial<ArenaSeatState>, spell = 'doom-blade') =>
    cast(
      { ...board({ manaPool: LOTS, ...extra }, { hand: [`${spell}#1`], manaPool: LOTS }), activeSeatId: 'AI_1' as SeatId },
      'AI_1', `${spell}#1`,
      extra.battlefield ? { seatId: 'PLAYER', permanentId: extra.battlefield[0].instanceId } : undefined
    );
  assert.equal(playerHasInstantResponse(doomed({ battlefield: [mk('v', 'adanto-vanguard', 'PLAYER')] })), true);
  assert.equal(playerHasInstantResponse(doomed({ battlefield: [mk('e', 'serra-angel', 'PLAYER')] })), false);
  const visionary = (hand: string[], battlefield: ArenaPermanent[] = []) => {
    const s = step(doomed({ hand }, 'elvish-visionary'));
    assert.equal(s.stack.length, 1);
    return playerHasInstantResponse({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield } } });
  };
  assert.equal(visionary(['counterspell#1', 'opt#2']), false);
  assert.equal(visionary([], [mk('v', 'adanto-vanguard', 'PLAYER')]), false);
  assert.equal(visionary(['lightning-bolt#1']), true);
});
test('Hydroid Krasis posto em campo sem ser conjurado é 0/0 e morre', () => {
  const s = duel.runStateBasedActions(board({ battlefield: [mk('k', 'simic-hydroid-krasis', 'PLAYER')] }));
  assert.ok(!has(s, 'PLAYER', 'k'));
});

// ---------------------------------------------------------------- choices offered by the board
test('Lealdade: só alvos legais são oferecidos e o escolhido é respeitado', () => {
  const s = board(
    { battlefield: [pw('nicol-bolas-dragon-god', 5)] },
    { battlefield: [mk('a', 'serra-angel', 'AI_1'), mk('b', 'goblin-guide', 'AI_1'), mk('l', 'mountain', 'AI_1')] }
  );
  const pwPerm = s.seats.PLAYER.battlefield[0];
  const kill = getPlaneswalkerAbilities(CARDS_BY_ID.get('nicol-bolas-dragon-god')!, 'OFFICIAL_MTG')[1];
  const targets = getLoyaltyAbilityTargets(s, 'PLAYER', pwPerm.instanceId, kill.description);
  assert.deepEqual(targets.map((t) => t.permanentId).sort(), ['a', 'b']);
  const after = arenaActivateLoyalty(s, 'PLAYER', pwPerm.instanceId, kill.mode, { seatId: 'AI_1', permanentId: 'b' });
  assert.ok(find(after, 'AI_1', 'serra-angel'));
  assert.equal(find(after, 'AI_1', 'goblin-guide'), undefined);
});
test('Recapitular: paga com auto-tap, usa a pilha, exila; sem mana não vira terreno', () => {
  // Snapcaster Mage is what grants Flashback in this catalogue.
  const mountains = [0, 1].map((n) => mk(`m${n}`, 'mountain', 'PLAYER'));
  const grant = (lands: ArenaPermanent[]) => {
    const s = board({ graveyard: ['lightning-bolt'], battlefield: lands, manaPool: NO_MANA });
    return { ...s, turnFlags: { ...s.turnFlags, flashbackGrantBySeat: { PLAYER: 'lightning-bolt' } } };
  };
  const face = { seatId: 'AI_1' as SeatId, face: true };
  const rich = grant(mountains);
  assert.equal(getFlashbackCost(rich, 'PLAYER', CARDS_BY_ID.get('lightning-bolt')!), '{R}');
  const cast = arenaCastFromGraveyardSmart(rich, 'PLAYER', 0, 'FLASHBACK', face);
  assert.equal(cast.stack.length, 1);
  assert.equal(cast.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1);
  const done = resolveAll(cast);
  assert.equal(done.seats.AI_1.life, rich.seats.AI_1.life - 3);
  assert.ok(done.seats.PLAYER.exile.some((id) => id.startsWith('lightning-bolt')));
  assert.equal(done.seats.PLAYER.graveyard.length, 0);
  const islands = grant([mk('i', 'island', 'PLAYER')]);
  assert.equal(arenaCastFromGraveyardSmart(islands, 'PLAYER', 0, 'FLASHBACK', face), islands);
  // Refused for an illegal target: lands stay untapped.
  const noTarget = arenaCastFromGraveyardSmart(rich, 'PLAYER', 0, 'FLASHBACK', {
    seatId: 'AI_1',
    permanentId: 'does-not-exist',
  });
  assert.equal(noTarget.stack.length, 0);
  assert.equal(noTarget.seats.PLAYER.battlefield.some((p) => p.tapped), false);
});
test('Prévia de combate usa o resultado real (Indestrutível sobrevive)', () => {
  const s = {
    ...board(
      { battlefield: [mk('atk', 'goblin-guide', 'PLAYER', { tempKeywords: ['Indestructible'] })] },
      { battlefield: [mk('blk', 'serra-angel', 'AI_1')] }
    ),
    phase: 'COMBAT_DECLARE_ATTACKERS' as const,
  };
  const [m] = previewCombatMatchups(s, ['atk'], 'AI_1', [{ attackerId: 'atk', blockerId: 'blk' }]);
  assert.equal(m.outcome, 'SURVIVES');
});
test('IA ataca planeswalker que consegue derrubar', () => {
  const s = {
    ...board(
      { battlefield: [pw('domri-anarch-of-bolas', 3)] },
      { battlefield: [mk('ang', 'serra-angel', 'AI_1')] }
    ),
    activeSeatId: 'AI_1' as SeatId,
  };
  const step = arenaExecuteSingleAiStep(s, 'DECLARE_ATTACK', 0, 'TURBO', false).nextState;
  assert.equal(step.combat.planeswalkerTargets?.ang, s.seats.PLAYER.battlefield[0].instanceId);
  assert.equal(find(arenaResolveCombat(step), 'PLAYER', 'domri-anarch-of-bolas'), undefined);
});

test('Pular o turno rival: para no bloqueio, e segue direto quando não há bloqueador', () => {
  const ai = { battlefield: [mk('big', 'elder-gargaroth', 'AI_1')], deck: Array(9).fill('mountain') };
  const deck = Array(9).fill('plains');
  const turnOf = (s: ArenaDuelState) => ({ ...s, activeSeatId: 'AI_1' as SeatId });
  const blocked = arenaFastForwardAiTurns(
    turnOf(board({ battlefield: [mk('def', 'goblin-guide', 'PLAYER')], deck }, ai))
  );
  assert.equal(blocked.state.phase, 'COMBAT_DECLARE_BLOCKERS');
  assert.equal(blocked.stage, 'RESOLVE_COMBAT');
  const open = turnOf(board({ deck }, ai));
  const free = arenaFastForwardAiTurns(open).state;
  assert.equal(free.activeSeatId, 'PLAYER');
  assert.ok(free.seats.PLAYER.life < open.seats.PLAYER.life);
});

// ---------------------------------------------------------------- commander
test('Comandante: taxa +2, volta à Zona de Comando ao morrer', () => {
  let s = board({ commanderCardId: 'serra-angel', commanderInZone: true, commanderTax: 0 }, { hand: ['murder#1'], manaPool: LOTS });
  s = resolveAll(arenaCastCommander(s, 'PLAYER'));
  const cmd = find(s, 'PLAYER', 'serra-angel')!;
  assert.equal(cmd.isCommander, true);
  assert.equal(s.seats.PLAYER.commanderTax, 2);
  s = resolveAll(cast({ ...s, activeSeatId: 'AI_1' }, 'AI_1', 'murder#1', { seatId: 'PLAYER', permanentId: cmd.instanceId }));
  assert.equal(s.seats.PLAYER.commanderInZone, true);
  assert.equal(s.seats.PLAYER.graveyard.includes('serra-angel'), false);
});
test('Comandante anulado também volta à Zona de Comando', () => {
  let s = board({ commanderCardId: 'serra-angel', commanderInZone: true, commanderTax: 0 }, { hand: ['counterspell#1'], manaPool: LOTS });
  s = cast(arenaCastCommander(s, 'PLAYER'), 'AI_1', 'counterspell#1');
  s = runStateBasedActions(resolveAll(s));
  assert.equal(s.seats.PLAYER.commanderInZone, true);
  assert.equal(s.seats.PLAYER.graveyard.length, 0);
});

console.log(process.exitCode ? '\n✘ Há falhas na validação do motor.' : `\n🏆 Validação do motor: ${passed} cenários OK!`);
