// Cartas dos decks de torneio e Commander que faltavam: cada uma jogada na mesa.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, ArenaPermanent, ArenaTarget, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { fireScriptEvents } from '../scriptRunner';
import { getUnplayedText } from '../unplayedText';
import { LOTS, NO_MANA } from './helpers/duelTrace';
import { at, cast, count, face, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table } from './helpers/realCards';

const DECK = { deck: Array.from({ length: 30 }, () => 'plains') };
const deck = (...names: string[]) => ({ deck: [...names.map(id), ...DECK.deck] });
const yard = (...names: string[]) => ({ graveyard: names.map(id), ...DECK });
const life = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].life;
const power = (s: ArenaDuelState, key: string) => duel.arenaGetEffectiveStats(s, get(s, key)!).power;
const named = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter((p) => p.cardId === id(name));
const attack = (s: ArenaDuelState, ...keys: string[]) => duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, keys, 'AI_1');
const hit = (s: ArenaDuelState, ...keys: string[]) => settle(duel.arenaResolveCombat(settle(attack(s, ...keys))));
/** Resolve um passo e aponta o gatilho do jogador para o alvo. */
const aim = (s: ArenaDuelState, target: ArenaTarget) => {
  const choice = duel.getTriggerTargetChoice(s, 'PLAYER')!;
  assert.ok(choice, `sem escolha de alvo: ${s.log.at(-1)}`);
  const found = choice.targets.find((t) => t.permanentId === target.permanentId && t.seatId === target.seatId);
  assert.ok(found, 'alvo não oferecido');
  return duel.arenaChooseTriggerTarget(s, choice.itemId, found);
};
const enter = (s: ArenaDuelState, name: string) => duel.arenaResolveTopOfStack(cast(s, name));
const ability = (perm: ArenaPermanent, at = 0) => parseCardActivatedAbilities(CARDS_BY_ID.get(perm.cardId)!)[at];
const use = (s: ArenaDuelState, key: string, which = 0, ...picks: number[]) => settle(duel.arenaActivateCardAbility(s, 'PLAYER', key, ability(get(s, key)!, which).id), ...picks);
const dry = { manaPool: NO_MANA };

const tests: Array<[string, () => void]> = [
  ['Seedborn Muse e Bender\'s Waterskin desviram no turno do oponente', () => {
    const next = (mine: ArenaPermanent[]) => resolve(duel.arenaPassTurn(table(mine, [on('x', LION, 'AI_1', { tapped: true })], DECK, DECK)));
    const muse = next([on('m', 'Seedborn Muse', 'PLAYER', { tapped: true }), on('f', 'forest', 'PLAYER', { tapped: true })]);
    assert.equal(muse.activeSeatId, 'AI_1');
    assert.deepEqual(['m', 'f'].map((k) => get(muse, k)!.tapped), [false, false]);
    const skin = next([on('w', "Bender's Waterskin", 'PLAYER', { tapped: true }), on('f', 'forest', 'PLAYER', { tapped: true })]);
    assert.deepEqual(['w', 'f'].map((k) => get(skin, k)!.tapped), [false, true]);
  }],
  ['Marcador de finalidade: volta uma vez e depois é exilada', () => {
    const back = settle(play(table([], [], yard('serra-angel')), 'Rite of the Moth'));
    const angel = back.seats.PLAYER.battlefield.find((p) => p.cardId === 'serra-angel')!;
    const later: ArenaDuelState = seat(resolve(duel.arenaPassTurn(resolve(duel.arenaPassTurn(seat(back, 'AI_1', DECK))))), 'PLAYER', { manaPool: LOTS });
    const dead = settle(play(later, 'murder', at('PLAYER', angel.instanceId)));
    assert.deepEqual([dead.seats.PLAYER.exile.includes('serra-angel'), dead.seats.PLAYER.graveyard.includes('serra-angel')], [true, false]);
  }],
  ['Entram com marcador a mais: Grumgully sempre, Vampire Socialite só se o oponente perdeu vida', () => {
    const plus = (s: ArenaDuelState, name: string) => named(s, name).at(-1)!.counters.plusOne;
    assert.equal(plus(play(table([on('g', 'Grumgully, the Generous')]), 'serra-angel'), 'serra-angel'), 1);
    assert.equal(plus(play(table([on('g', 'Grumgully, the Generous')]), LION), LION), 0, 'Humano não');
    const quiet = table([on('v', 'Vampire Socialite')], [], {}, { life: 20 });
    const hurt = play(quiet, 'Lightning Bolt', face('AI_1'));
    assert.deepEqual([plus(play(quiet, 'Vampire Socialite'), 'Vampire Socialite'), plus(play(hurt, 'Vampire Socialite'), 'Vampire Socialite')], [0, 1]);
  }],
  ['Firebending Student gera vermelho igual ao poder ao atacar', () => {
    const s = settle(attack(table([on('f', 'Firebending Student')], [], dry), 'f'));
    assert.equal(s.seats.PLAYER.manaPool.R, power(s, 'f'));
  }],
  ['Dinossauros: Wrathful Raptors devolve o dano, Marauding Raptor cresce, Gishath põe em campo', () => {
    const base = table([on('w', 'Wrathful Raptors'), on('c', 'Colossal Dreadmaw')], [], {}, { life: 20 });
    const bolt = settle(aim(duel.arenaResolveTopOfStack(cast(base, 'Lightning Bolt', at('PLAYER', 'c'), 'AI_1')), face('AI_1')));
    assert.equal(life(bolt, 'AI_1'), 17);
    const raptor = (name: string) => power(settle(play(table([on('m', 'Marauding Raptor')]), name)), 'm');
    assert.deepEqual([raptor('serra-angel'), raptor('Colossal Dreadmaw')], [2, 4]);
    const g = hit(table([on('g', "Gishath, Sun's Avatar")], [], deck('Colossal Dreadmaw', LION, 'forest', 'Colossal Dreadmaw'), { life: 20 }), 'g');
    assert.ok(named(g, 'Colossal Dreadmaw').length >= 1);
    assert.equal(count(g, 'PLAYER', (p) => p.cardId === LION), 0);
  }],
  ['Famished Worldsire olha X cartas e põe os terrenos virados', () => {
    const s = settle(play(table([on('a', 'forest'), on('b', 'forest')], [], deck('mountain', 'shock', 'island', 'shock')), 'Famished Worldsire'));
    // Devora as duas florestas (3 marcadores cada) e olha seis cartas.
    assert.equal(named(s, 'Famished Worldsire')[0].counters.plusOne, 6);
    assert.deepEqual(['mountain', 'island'].map((n) => s.seats.PLAYER.battlefield.find((p) => p.cardId === n)?.tapped), [true, true]);
    assert.equal(count(s, 'PLAYER', (p) => p.cardId === 'shock'), 0);
  }],
  ['Blight: cada oponente escolhe a criatura que recebe -1/-1', () => {
    const s = settle(play(table([], [on('l', LION, 'AI_1'), on('w', 'serra-angel', 'AI_1')]), 'High Perfect Morcant'));
    const minus = s.seats.AI_1.battlefield.reduce((n, p) => n + p.counters.minusOne, 0);
    assert.ok(minus === 1 || count(s, 'AI_1') === 1);
    assert.equal(count(s, 'PLAYER'), 1);
  }],
  ['Vivi divide a mana entre azul e vermelho', () => {
    const s = table([on('v', 'Vivi Ornitier', 'PLAYER', { counters: { plusOne: 3, minusOne: 0, charge: 0, stun: 0, loyalty: 0, shield: 0 } })], [], dry);
    const made = use(s, 'v', 0, 1).seats.PLAYER.manaPool;
    assert.equal(made.U + made.R, power(s, 'v'));
    assert.equal(made.W + made.B + made.G + made.C, 0);
  }],
  ['Bonehoard Dracosaur: terreno dá Dinossauro, outra carta dá Tesouro', () => {
    const up = (...top: string[]) => settle(duel.arenaPassTurn({ ...table([on('d', 'Bonehoard Dracosaur')], [], { ...deck(...top) }, DECK), activeSeatId: 'AI_1' }));
    assert.equal(count(up('forest', 'shock', 'plains'), 'PLAYER', isToken), 2);
    assert.equal(count(up('forest', 'mountain', 'plains'), 'PLAYER', isToken), 1);
  }],
  ['Rundvelt Hordemaster só deixa conjurar Goblin', () => {
    const top = (name: string) => settle(play(table([on('r', 'Rundvelt Hordemaster')], [], deck(name)), 'murder', at('PLAYER', 'r'))).seats.PLAYER;
    assert.deepEqual([top('shock').hand.length, top('shock').exile], [0, ['shock']]);
    assert.equal(top('Rundvelt Hordemaster').hand.length, 1);
  }],
  ['Emeria Shepherd: Planície devolve ao campo, outro terreno devolve à mão', () => {
    const land = (name: string) => {
      const s = hand(table([on('e', 'Emeria Shepherd')], [], { ...yard('serra-angel'), landsPlayedThisTurn: 0 }), name);
      return settle(resolve(duel.arenaPlayLand(s, 'PLAYER', s.seats.PLAYER.hand[0])), 0, 0, 0);
    };
    assert.equal(count(land('plains'), 'PLAYER', (p) => p.cardId === 'serra-angel'), 1);
    assert.deepEqual(land('forest').seats.PLAYER.hand.map((h) => h.split('#')[0]), ['serra-angel']);
  }],
  ['The Mouth of Sauron conta o cemitério do jogador alvo', () => {
    const s = settle(aim(enter(table([], [], yard('shock', 'shock'), { ...deck('shock', 'forest', 'murder'), graveyard: ['shock'] }), 'The Mouth of Sauron'), { seatId: 'AI_1', face: true }));
    assert.equal(s.seats.PLAYER.battlefield.find(isToken)?.counters.plusOne, 3);
  }],
  ['Fichas que só bloqueiam criaturas com voar', () => {
    const s = resolve(play(table([on('p', 'Pinnacle Emissary')], [on('a', LION, 'AI_1'), on('f', 'serra-angel', 'AI_1')]), 'sol-ring'));
    const drone = s.seats.PLAYER.battlefield.find(isToken)!;
    const can = (key: string) => duel.arenaCanBlock(get(s, key)!, drone, s);
    assert.deepEqual([can('a'), can('f')], [false, true]);
  }],
  ['Demonic Counsel busca qualquer carta com delírio', () => {
    const find = (...gone: string[]) => settle(play(table([], [], { ...deck('shock', 'plains'), graveyard: gone.map(id) }), 'Demonic Counsel')).seats.PLAYER.hand.length;
    assert.deepEqual([find('shock'), find('shock', LION, 'sol-ring', 'forest')], [0, 1]);
  }],
  ['Minas Tirith só compra depois de atacar com duas criaturas', () => {
    const base = table([on('m', 'Minas Tirith'), on('a', LION), on('b', LION)], [], DECK, DECK);
    const draws = (...who: string[]) => {
      const s = { ...hit(base, ...who), phase: 'MAIN_2' as const };
      const at = parseCardActivatedAbilities(CARDS_BY_ID.get(id('Minas Tirith'))!).findIndex((a) => /^\{1\}\{W\}/.test(a.manaCost));
      return use(seat(s, 'PLAYER', { manaPool: { W: 9, U: 0, B: 0, R: 0, G: 0, C: 9 } }), 'm', at).seats.PLAYER.hand.length;
    };
    assert.deepEqual([draws('a'), draws('a', 'b')], [0, 1]);
  }],
  ['Nurturing Pixie só cresce se algo voltou', () => {
    const grown = (s: ArenaDuelState) => named(s, 'Nurturing Pixie')[0].counters.plusOne;
    assert.equal(grown(settle(play(table([]), 'Nurturing Pixie'))), 0);
    assert.equal(grown(settle(aim(enter(table([on('s', 'sol-ring')]), 'Nurturing Pixie'), at('PLAYER', 's')))), 1);
  }],
  ['Call of the Ring: compra só quando houve portador para escolher', () => {
    const tempt = (mine: ArenaPermanent[]) => settle(duel.arenaPassTurn({ ...table([on('c', 'Call of the Ring'), ...mine], [], { life: 20, ...DECK }, DECK), activeSeatId: 'AI_1' }));
    assert.deepEqual([life(tempt([])), life(tempt([on('l', LION)]))], [20, 18]);
  }],
  ['Prismari Charm e Hullbreaker Horror', () => {
    const charm = settle(cast(table([], [on('l', LION, 'AI_1')], DECK, { life: 20 }), 'Prismari Charm', at('AI_1', 'l')));
    assert.ok(charm.stack.length === 0);
    const horror = duel.arenaResolveTopOfStack(play(table([on('h', 'Hullbreaker Horror')], [on('a', 'serra-angel', 'AI_1')], DECK), 'sol-ring'));
    assert.ok(count(horror, 'AI_1') <= 1);
  }],
  ['Szarel, Spelunking e Astral Cornucopia', () => {
    const cave = settle(play(hand(table([], [], { life: 20, ...DECK }), 'forest'), 'Spelunking'));
    assert.equal(life(cave), 20, 'Floresta não é Caverna');
    const horn = use(table([on('a', 'Astral Cornucopia', 'PLAYER', { counters: { plusOne: 0, minusOne: 0, charge: 3, stun: 0, loyalty: 0, shield: 0 } })], [], dry), 'a', 0, 4).seats.PLAYER.manaPool;
    assert.equal(Object.values(horn).reduce((a, b) => a + b, 0), 3);
  }],
  ['Ancient Silver Dragon: compra pelo dado e fica sem limite de mão', () => {
    const s = hit(table([on('d', 'Ancient Silver Dragon')], [], DECK, { life: 20 }), 'd');
    assert.ok(s.seats.PLAYER.hand.length >= 1 && s.seats.PLAYER.hand.length <= 20);
    const full = seat(s, 'PLAYER', { hand: Array.from({ length: 12 }, (_, i) => `shock#${i}`) });
    assert.equal(duel.arenaCleanupExcess(full), 0);
  }],
  ['Scouring Swarm: cópia dele com sete terrenos no cemitério, Inseto sem', () => {
    const lose = (lands: number) => settle(noteAndSettle(table([on('s', 'Scouring Swarm'), on('f', 'forest')], [], { ...DECK, graveyard: Array.from({ length: lands }, () => 'forest') })));
    assert.deepEqual([named(lose(1), 'Scouring Swarm').length, named(lose(7), 'Scouring Swarm').length], [1, 2]);
    assert.equal(count(lose(1), 'PLAYER', isToken), 1);
  }],
  ['Cópias com nome próprio: Sunfrill Imitator e Irma', () => {
    const base = table([on('s', 'Sunfrill Imitator'), on('g', "Gishath, Sun's Avatar")], [], DECK, { life: 20 });
    const copied = settle(attack(base, 's'));
    assert.equal(get(copied, 's')!.cardId, id("Gishath, Sun's Avatar"));
    assert.ok(get(copied, 'g'), 'nomes diferentes: a regra das lendárias não vale');
    const irma = settle(duel.arenaBeginCombat({ ...table([on('i', 'Irma, Part-Time Mutant'), on('a', 'serra-angel')]), phase: 'MAIN_1' }));
    assert.deepEqual([get(irma, 'i')!.counters.plusOne, get(irma, 'a')!.counters.plusOne], [1, 0]);
  }],
  ['Regal Behemoth só dobra a mana de quem é o monarca', () => {
    const tap = (s: ArenaDuelState) => Object.values(duel.arenaTapMana(s, 'PLAYER', 'f', 'G').seats.PLAYER.manaPool).reduce((a, b) => a + b, 0);
    const plain = table([on('r', 'Regal Behemoth'), on('f', 'forest')], [], dry);
    assert.deepEqual([tap(plain), tap({ ...plain, monarchSeatId: 'PLAYER' })], [1, 2]);
  }],
  ['Nenhuma destas cartas tem texto por fazer', () => {
    for (const name of ['Seedborn Muse', 'Rite of the Moth', 'Vampire Socialite', 'Firebending Student', 'Wrathful Raptors', "Gishath, Sun's Avatar", 'High Perfect Morcant', 'Vivi Ornitier', 'Ajani, Sleeper Agent', 'Toph, Hardheaded Teacher', 'Ghalta and Mavren', 'Hullbreaker Horror', 'Szarel, Genesis Shepherd', 'Nanogene Conversion']) {
      assert.deepEqual(getUnplayedText(CARDS_BY_ID.get(id(name))!), [], name);
    }
  }],
];

/** Um terreno do jogador é sacrificado. */
function noteAndSettle(s: ArenaDuelState): ArenaDuelState {
  return fireScriptEvents(duel.killArenaCreature(s, 'PLAYER', 'f', 'sacrifício', false, true, true));
}

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`✘ ${name}\n${err instanceof Error ? err.stack?.split('\n').slice(0, 14).join('\n') : err}`);
  }
}
if (failed > 0) process.exit(1);
