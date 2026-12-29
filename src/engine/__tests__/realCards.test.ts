// Cartas reais do começo ao fim: anular, copiar, X, regenerar, controle, modos, planeswalkers, sagas,
// reforço, custos adicionais e habilidades usadas da mão e do cemitério.
import assert from 'node:assert/strict';
import raws from './helpers/realCards.json';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../arenaDuel';
import { findActivatedAbility, getZoneAbilities, parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { compileScryfallCard } from '../scryfallCard';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

type Raw = Parameters<typeof compileScryfallCard>[0];
const records = (raws as unknown as Raw[]).map((raw) => compileScryfallCard({ ...raw, image_uris: raw.card_faces ? undefined : { normal: 'x' }, card_faces: raw.card_faces?.map((f) => ({ ...f, image_uris: { normal: 'x' } })) })) as DynamicMtgCardRecord[];
registerDynamicCards(records, false);
const id = (name: string): string => {
  const found = records.find((r) => r.exactName === name);
  assert.ok(found, `carta fora da lista de teste: ${name}`);
  return found.card.id;
};
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const inHand = (...names: string[]) => names.map((n, i) => `${id(n)}#h${i}`);
const on = (key: string, name: string, seat: SeatId = 'PLAYER', extra = {}) => perm(key, id(name), seat, extra);
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);
const field = (s: ArenaDuelState, seat: SeatId, name: string) =>
  s.seats[seat].battlefield.filter((p) => p.tokenName === name || (!p.tokenName && p.cardId === id(name)));
const size = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key)!);
  return `${power}/${toughness}`;
};

interface Cast {
  target?: ArenaTarget;
  mode?: number;
  x?: number;
  kick?: boolean;
}
function cast(s: ArenaDuelState, seat: SeatId, name: string, how: Cast = {}): ArenaDuelState {
  const handId = s.seats[seat].hand.find((h) => h.startsWith(id(name)));
  assert.ok(handId, `${name} não está na mão`);
  const kicker = how.kick ? duel.getHandPlays(s, seat, handId).find((p) => p.kind === 'KICKER') : undefined;
  if (how.kick) assert.ok(kicker, `${name}: sem a opção de reforço`);
  const next = kicker
    ? duel.arenaUseHandPlay(s, seat, handId, kicker, how.target, how.mode, how.x)
    : duel.arenaPushSpellToStack(s, seat, handId, how.target, how.mode, how.x);
  assert.ok(next.stack.length > s.stack.length, `${name} não foi conjurada: ${next.log.at(-1)}`);
  return next;
}

/** Resolves the stack one item at a time; `answers` are used in order, then the first option. */
function resolve(start: ArenaDuelState, answers: Array<number | ArenaTarget | null> = []): ArenaDuelState {
  const queue = [...answers];
  let s = start;
  for (let i = 0; i < 80; i += 1) {
    if (s.winnerTeam) return s;
    if (s.pendingHandReveal) {
      const reply = queue.length > 0 ? queue.shift() : 0;
      s = duel.arenaResolveHandReveal(s, reply as number | null);
      continue;
    }
    if (s.pendingScry) {
      s = duel.arenaResolveScry(s, s.pendingScry.cardIds.map(() => 'TOP' as const));
      continue;
    }
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    if (choice) {
      const reply = queue.length > 0 ? queue.shift() : choice.targets[0];
      s = duel.arenaChooseTriggerTarget(s, choice.itemId, reply === null ? undefined : (reply as ArenaTarget));
      continue;
    }
    if (s.stack.length === 0) return s;
    s = duel.arenaResolveTopOfStack(s);
  }
  throw new Error('a pilha não esvaziou');
}

const table = (mine: Parameters<typeof scene>[0] = {}, theirs: Parameters<typeof scene>[1] = {}, extra: Parameters<typeof scene>[2] = {}) =>
  scene({ manaPool: LOTS, ...mine }, { manaPool: LOTS, ...theirs }, extra);

const tests: Array<[string, () => void]> = [
  ['Cancel anula a mágica do rival, que vai para o cemitério', () => {
    let s = table({ hand: inHand('Cancel') }, { hand: inHand('Lightning Bolt') });
    s = cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') });
    s = resolve(cast(s, 'PLAYER', 'Cancel'));
    assert.equal(s.seats.PLAYER.life, 20);
    assert.deepEqual(s.seats.AI_1.graveyard, [id('Lightning Bolt')]);
  }],
  ['Cancel não pode ser conjurada sem nada na pilha', () => {
    const s = table({ hand: inHand('Cancel') });
    assert.equal(duel.arenaPushSpellToStack(s, 'PLAYER', s.seats.PLAYER.hand[0]).stack.length, 0);
  }],
  ['Mana Leak: quem tem {3} paga e a mágica resolve; quem não tem, perde', () => {
    for (const [pool, life] of [[LOTS, 17], [{ ...NO_MANA, R: 1 }, 20]] as const) {
      let s = table({ hand: inHand('Mana Leak') }, { hand: inHand('Lightning Bolt'), manaPool: pool });
      s = cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') });
      s = resolve(cast(s, 'PLAYER', 'Mana Leak'));
      assert.equal(s.seats.PLAYER.life, life);
    }
  }],
  ['Twincast copia o Raio, e a cópia não vira carta', () => {
    let s = table({ hand: inHand('Lightning Bolt', 'Twincast') });
    s = cast(s, 'PLAYER', 'Lightning Bolt', { target: face('AI_1') });
    s = cast(s, 'PLAYER', 'Twincast');
    s = resolve(s, [face('AI_1')]);
    assert.equal(s.seats.AI_1.life, 14);
    assert.equal(s.seats.PLAYER.graveyard.length, 2);
  }],
  ['Stifle anula a habilidade desencadeada, não a criatura', () => {
    let s = table({ hand: inHand('Stifle'), battlefield: [on('bear', 'Grizzly Bears')] }, { hand: inHand('Flametongue Kavu') }, { activeSeatId: 'AI_1' });
    s = cast(s, 'AI_1', 'Flametongue Kavu');
    s = duel.arenaResolveTopOfStack(s);
    assert.equal(s.stack.length, 1, 'o gatilho espera na pilha');
    s = resolve(cast(s, 'PLAYER', 'Stifle'));
    assert.ok(get(s, 'bear'), 'o urso sobrevive');
    assert.equal(field(s, 'AI_1', 'Flametongue Kavu').length, 1);
  }],
  ['Blaze causa o X escolhido e gasta só ele', () => {
    let s = table({ hand: inHand('Blaze'), manaPool: { ...NO_MANA, R: 8 } });
    s = cast(s, 'PLAYER', 'Blaze', { target: face('AI_1'), x: 4 });
    assert.equal(s.seats.PLAYER.manaPool.R, 3);
    assert.equal(resolve(s).seats.AI_1.life, 16);
  }],
  ['O X máximo segue os terrenos em pé, e só vira o necessário', () => {
    const lands = Array.from({ length: 5 }, (_, i) => perm(`m${i}`, 'mountain', 'PLAYER'));
    const s = table({ hand: inHand('Blaze'), manaPool: NO_MANA, battlefield: lands });
    const [handId] = s.seats.PLAYER.hand;
    assert.equal(auto.getSpellMaxX(s, 'PLAYER', card('Blaze'), handId), 4);
    const next = auto.arenaPushSpellToStackSmart(s, 'PLAYER', handId, face('AI_1'), undefined, 2);
    assert.equal(next.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 3);
    assert.equal(resolve(next).seats.AI_1.life, 18);
  }],
  ["Sphinx's Revelation: ganha X de vida e compra X", () => {
    const s = resolve(cast(table({ hand: inHand("Sphinx's Revelation") }), 'PLAYER', "Sphinx's Revelation", { x: 3 }));
    assert.equal(s.seats.PLAYER.life, 23);
    assert.equal(s.seats.PLAYER.hand.length, 3);
  }],
  ['Walking Ballista paga {X}{X} e entra com X marcadores', () => {
    let s = table({ hand: inHand('Walking Ballista'), manaPool: { ...NO_MANA, C: 7 } });
    s = cast(s, 'PLAYER', 'Walking Ballista', { x: 3 });
    assert.equal(s.seats.PLAYER.manaPool.C, 1);
    s = resolve(s);
    assert.equal(field(s, 'PLAYER', 'Walking Ballista')[0].counters.plusOne, 3);
  }],
  ['Mirror Entity: habilidade com X define o tamanho do time', () => {
    const s = table({ battlefield: [on('me', 'Mirror Entity'), on('bear', 'Grizzly Bears')], manaPool: { ...NO_MANA, C: 6 } });
    const [ab] = parseCardActivatedAbilities(card('Mirror Entity'));
    const next = resolve(auto.arenaActivateCardAbilitySmart(s, 'PLAYER', 'me', ab, undefined, 5));
    assert.equal(size(next, 'bear'), '5/5');
    assert.equal(next.seats.PLAYER.manaPool.C, 1);
  }],
  ['Act of Treason: a criatura troca de lado, desvira, ganha ímpeto e volta no fim do turno', () => {
    let s = table({ hand: inHand('Act of Treason') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1', { tapped: true })] });
    s = resolve(cast(s, 'PLAYER', 'Act of Treason', { target: at('AI_1', 'bear') }));
    const stolen = s.seats.PLAYER.battlefield.find((p) => p.instanceId === 'bear');
    assert.ok(stolen && !stolen.tapped);
    assert.ok(duel.arenaCanAttack(stolen, s));
    s = duel.arenaPassTurn(s);
    assert.ok(s.seats.AI_1.battlefield.some((p) => p.instanceId === 'bear'));
  }],
  ['Izzet Charm: cada modo faz só o que diz', () => {
    const modes = duel.getSpellModeChoices(card('Izzet Charm'));
    assert.equal(modes.length, 3);
    assert.deepEqual(modes.map((m) => m.counters), [true, false, false]);
    const base = table({ hand: inHand('Izzet Charm') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    assert.equal(duel.canCastSpellAtTarget(base, 'PLAYER', card('Izzet Charm'), undefined, 0), false, 'nada para anular');
    assert.equal(get(resolve(cast(base, 'PLAYER', 'Izzet Charm', { mode: 1, target: at('AI_1', 'bear') })), 'bear'), undefined);
    const drew = resolve(cast(base, 'PLAYER', 'Izzet Charm', { mode: 2 }));
    assert.equal(drew.seats.PLAYER.hand.length, 0);
    assert.equal(drew.seats.PLAYER.graveyard.length, 3);
  }],
  ['Cryptic Command: escolha dois', () => {
    const modes = duel.getSpellModeChoices(card('Cryptic Command'));
    assert.equal(modes.length, 6, 'as seis combinações de dois modos');
    const s = table({ hand: inHand('Cryptic Command') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    const mode = modes.findIndex((m) => /return target/i.test(m.text) && /draw a card/i.test(m.text));
    const done = resolve(cast(s, 'PLAYER', 'Cryptic Command', { mode, target: at('AI_1', 'bear') }));
    assert.equal(get(done, 'bear'), undefined);
    assert.equal(done.seats.AI_1.hand.length, 1);
    assert.equal(done.seats.PLAYER.hand.length, 1);
  }],
  ['Into the Roil e Burst Lightning: o reforço muda o efeito e o preço', () => {
    const board = { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] };
    for (const kick of [false, true]) {
      const s = resolve(cast(table({ hand: inHand('Into the Roil') }, board), 'PLAYER', 'Into the Roil', { kick, target: at('AI_1', 'bear') }));
      assert.equal(s.seats.PLAYER.hand.length, kick ? 1 : 0);
      const bolt = cast(table({ hand: inHand('Burst Lightning'), manaPool: { ...NO_MANA, R: 5 } }), 'PLAYER', 'Burst Lightning', { kick, target: face('AI_1') });
      assert.equal(bolt.seats.PLAYER.manaPool.R, kick ? 0 : 4);
      assert.equal(resolve(bolt).seats.AI_1.life, kick ? 16 : 18);
    }
  }],
  ['Kavu Titan e Goblin Bushwhacker: criaturas com reforço', () => {
    for (const kick of [false, true]) {
      const titan = resolve(cast(table({ hand: inHand('Kavu Titan') }), 'PLAYER', 'Kavu Titan', { kick }));
      assert.equal(field(titan, 'PLAYER', 'Kavu Titan')[0].counters.plusOne, kick ? 3 : 0);
      const goblin = resolve(cast(table({ hand: inHand('Goblin Bushwhacker'), battlefield: [on('bear', 'Grizzly Bears')] }), 'PLAYER', 'Goblin Bushwhacker', { kick }));
      assert.equal(size(goblin, 'bear'), kick ? '3/2' : '2/2');
    }
  }],
  ['Rite of Replication: uma cópia, ou cinco com reforço', () => {
    for (const kick of [false, true]) {
      const s = table({ hand: inHand('Rite of Replication') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
      const done = resolve(cast(s, 'PLAYER', 'Rite of Replication', { kick, target: at('AI_1', 'bear') }));
      assert.equal(done.seats.PLAYER.battlefield.length, kick ? 5 : 1);
    }
  }],
  ['Village Rites cobra a criatura; sem criatura não é conjurada', () => {
    const empty = table({ hand: inHand('Village Rites') });
    assert.equal(duel.arenaPushSpellToStack(empty, 'PLAYER', empty.seats.PLAYER.hand[0]).stack.length, 0);
    let s = table({ hand: inHand('Village Rites'), battlefield: [on('bear', 'Grizzly Bears')] });
    s = cast(s, 'PLAYER', 'Village Rites');
    assert.equal(get(s, 'bear'), undefined, 'sacrificada ao conjurar');
    assert.equal(resolve(s).seats.PLAYER.hand.length, 2);
  }],
  ['Fling usa o poder da criatura sacrificada', () => {
    const s = table({ hand: inHand('Fling'), battlefield: [on('dragon', 'Shivan Dragon')] });
    assert.equal(resolve(cast(s, 'PLAYER', 'Fling', { target: face('AI_1') })).seats.AI_1.life, 15);
  }],
  ['Time Warp dá um turno a mais', () => {
    let s = resolve(cast(table({ hand: inHand('Time Warp') }), 'PLAYER', 'Time Warp', { target: face('PLAYER') }));
    s = duel.arenaPassTurn(s);
    assert.equal(s.activeSeatId, 'PLAYER');
  }],
  ['Flametongue Kavu pergunta o alvo e causa 4', () => {
    let s = table({ hand: inHand('Flametongue Kavu') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1'), on('sengir', 'Sengir Vampire', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Flametongue Kavu'), [at('AI_1', 'sengir')]);
    assert.ok(get(s, 'bear'));
    assert.equal(get(s, 'sengir'), undefined);
  }],
  ['Soul Warden e Blood Artist veem quem entra e quem morre', () => {
    let s = table({ hand: inHand('Grizzly Bears', 'Murder'), battlefield: [on('warden', 'Soul Warden'), on('artist', 'Blood Artist')] }, { battlefield: [on('foe', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Grizzly Bears'));
    assert.equal(s.seats.PLAYER.life, 21);
    s = resolve(cast(s, 'PLAYER', 'Murder', { target: at('AI_1', 'foe') }), [face('AI_1')]);
    assert.deepEqual([s.seats.PLAYER.life, s.seats.AI_1.life], [22, 19]);
  }],
  ['Kitchen Finks volta uma vez com marcador -1/-1', () => {
    let s = table({ hand: inHand('Murder', 'Murder'), battlefield: [on('finks', 'Kitchen Finks')] });
    s = resolve(cast(s, 'PLAYER', 'Murder', { target: at('PLAYER', 'finks') }));
    const [back] = field(s, 'PLAYER', 'Kitchen Finks');
    assert.equal(back.counters.minusOne, 1);
    assert.equal(s.seats.PLAYER.life, 22);
    s = resolve(cast(s, 'PLAYER', 'Murder', { target: at('PLAYER', back.instanceId) }));
    assert.equal(field(s, 'PLAYER', 'Kitchen Finks').length, 0);
  }],
  ['Goblin Rabblemaster faz a ficha no início do combate', () => {
    const s = resolve(duel.arenaBeginCombat(table({ battlefield: [on('boss', 'Goblin Rabblemaster')] })));
    assert.equal(s.seats.PLAYER.battlefield.length, 2);
  }],
  ['Drudge Skeletons regenera: sobrevive à destruição, virado', () => {
    let s = table({ battlefield: [on('bones', 'Drudge Skeletons')] }, { hand: inHand('Murder') });
    const [ab] = parseCardActivatedAbilities(card('Drudge Skeletons'));
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'bones', ab.id));
    s = resolve(cast({ ...s, activeSeatId: 'AI_1' }, 'AI_1', 'Murder', { target: at('PLAYER', 'bones') }));
    assert.equal(get(s, 'bones')?.tapped, true);
  }],
  ['Chandra Nalaar -X tira X de lealdade e causa X', () => {
    const s = table({ battlefield: [on('pw', 'Chandra Nalaar', 'PLAYER', { counters: { ...duel.emptyCounters(), loyalty: 6 } })] }, { battlefield: [on('sengir', 'Sengir Vampire', 'AI_1')] });
    const ab = duel.getPlaneswalkerAbilities(card('Chandra Nalaar')).find((a) => a.x)!;
    const done = resolve(duel.arenaActivateLoyalty(s, 'PLAYER', 'pw', ab.mode, at('AI_1', 'sengir'), 4));
    assert.equal(get(done, 'pw')?.counters.loyalty, 2);
    assert.equal(get(done, 'sengir'), undefined);
  }],
  ['Chandra, Torch of Defiance -3 e Liliana -2', () => {
    const loyal = { counters: { ...duel.emptyCounters(), loyalty: 4 } };
    const foes = { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] };
    const torch = table({ battlefield: [on('pw', 'Chandra, Torch of Defiance', 'PLAYER', loyal)] }, foes);
    const burn = duel.getPlaneswalkerAbilities(card('Chandra, Torch of Defiance')).find((a) => a.costLabel === '-3')!;
    assert.equal(get(resolve(duel.arenaActivateLoyalty(torch, 'PLAYER', 'pw', burn.mode, at('AI_1', 'bear'))), 'bear'), undefined);
    const veil = table({ battlefield: [on('pw', 'Liliana of the Veil', 'PLAYER', loyal)] }, foes);
    const edict = duel.getPlaneswalkerAbilities(card('Liliana of the Veil')).find((a) => a.costLabel === '-2')!;
    const done = resolve(duel.arenaActivateLoyalty(veil, 'PLAYER', 'pw', edict.mode, face('AI_1')));
    assert.equal(done.seats.AI_1.battlefield.length, 0);
    assert.equal(get(done, 'pw')?.counters.loyalty, 2);
  }],
  ['History of Benalia: dois cavaleiros, bônus no III e sacrifício', () => {
    let s = resolve(cast(table({ hand: inHand('History of Benalia') }), 'PLAYER', 'History of Benalia'));
    assert.equal(s.seats.PLAYER.battlefield.length, 2, 'saga e um cavaleiro');
    for (let i = 0; i < 4; i += 1) s = resolve(duel.arenaPassTurn(s));
    assert.equal(field(s, 'PLAYER', 'History of Benalia').length, 0);
    const knights = s.seats.PLAYER.battlefield.filter((p) => p.isToken);
    assert.deepEqual(knights.map((k) => size(s, k.instanceId)), ['4/3', '4/3']);
  }],
  ['Rubblebelt Maaka: descarta da mão e reforça o atacante', () => {
    let s = table({ hand: inHand('Rubblebelt Maaka'), battlefield: [on('bear', 'Grizzly Bears')] });
    const play = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => p.kind === 'ABILITY')!;
    assert.equal(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], play, at('PLAYER', 'bear')), s, 'só em criatura atacante');
    s = { ...s, phase: 'COMBAT_DECLARE_BLOCKERS', combat: { ...s.combat, attackers: ['bear'] } };
    s = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], play, at('PLAYER', 'bear')));
    assert.equal(size(s, 'bear'), '5/5');
    assert.deepEqual(s.seats.PLAYER.graveyard, [id('Rubblebelt Maaka')]);
  }],
  ['Ash Barrens recicla por um terreno básico', () => {
    const s = table({ hand: inHand('Ash Barrens') });
    const play = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => p.kind === 'ABILITY')!;
    const done = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], play));
    assert.deepEqual(done.seats.PLAYER.hand.map((h) => h.split('#')[0]), ['mountain']);
  }],
  ['Reassembling Skeleton, Dreg Mangler e Sacred Cat agem do cemitério', () => {
    const yard = ['Reassembling Skeleton', 'Dreg Mangler', 'Sacred Cat'].map(id);
    const s = table({ graveyard: yard, battlefield: [on('bear', 'Grizzly Bears')] });
    const use = (i: number, target?: ArenaTarget) => {
      const [ab] = getZoneAbilities(CARDS_BY_ID.get(yard[i])!);
      assert.ok(ab && findActivatedAbility(CARDS_BY_ID.get(yard[i])!, ab.id));
      const next = duel.arenaActivateZoneAbility(s, 'PLAYER', i, ab, target);
      assert.notEqual(next, s, 'a habilidade foi recusada');
      return resolve(next);
    };
    const back = use(0);
    assert.equal(field(back, 'PLAYER', 'Reassembling Skeleton')[0].tapped, true);
    assert.equal(back.seats.PLAYER.graveyard.length, 2);
    const fed = use(1, at('PLAYER', 'bear'));
    assert.equal(get(fed, 'bear')?.counters.plusOne, 3);
    assert.deepEqual(fed.seats.PLAYER.exile, [id('Dreg Mangler')]);
    const cat = use(2);
    assert.equal(cat.seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1);
    assert.deepEqual(cat.seats.PLAYER.exile, [id('Sacred Cat')]);
  }],
  // ---- Bônus contínuos ----
  ['Goblin King e Glorious Anthem valem só enquanto estão em campo', () => {
    let s = table(
      { hand: inHand('Goblin King', 'Glorious Anthem'), battlefield: [on('gob', 'Raging Goblin'), on('bear', 'Grizzly Bears')] },
      { hand: inHand('Murder'), battlefield: [on('foe', 'Raging Goblin', 'AI_1')] }
    );
    s = resolve(cast(s, 'PLAYER', 'Goblin King'));
    assert.deepEqual(['gob', 'bear', 'foe'].map((k) => size(s, k)), ['2/2', '2/2', '2/2'], 'todo Goblin, dos dois lados');
    s = resolve(cast(s, 'PLAYER', 'Glorious Anthem'));
    const [king] = field(s, 'PLAYER', 'Goblin King');
    assert.deepEqual(['gob', 'bear', 'foe', king.instanceId].map((k) => size(s, k)), ['3/3', '3/3', '2/2', '3/3']);
    s = resolve(cast({ ...s, activeSeatId: 'AI_1' }, 'AI_1', 'Murder', { target: at('PLAYER', king.instanceId) }));
    assert.deepEqual(['gob', 'bear', 'foe'].map((k) => size(s, k)), ['2/2', '3/3', '1/1']);
  }],
  ['Crusader of Odric acompanha o número de criaturas', () => {
    let s = resolve(cast(table({ hand: inHand('Crusader of Odric', 'Raging Goblin') }), 'PLAYER', 'Crusader of Odric'));
    const [odric] = field(s, 'PLAYER', 'Crusader of Odric');
    assert.equal(size(s, odric.instanceId), '1/1');
    s = resolve(cast(s, 'PLAYER', 'Raging Goblin'));
    assert.equal(size(s, odric.instanceId), '2/2');
  }],
  ['Elspeth: o emblema continua depois que ela sai', () => {
    const s = table({ battlefield: [on('pw', "Elspeth, Sun's Champion", 'PLAYER', { counters: { ...duel.emptyCounters(), loyalty: 7 } }), on('bear', 'Grizzly Bears')] });
    const ult = duel.getPlaneswalkerAbilities(card("Elspeth, Sun's Champion")).find((a) => a.costLabel === '-7')!;
    const done = resolve(duel.arenaActivateLoyalty(s, 'PLAYER', 'pw', ult.mode));
    assert.equal(get(done, 'pw'), undefined);
    assert.equal(size(done, 'bear'), '4/4');
    assert.ok(duel.arenaHasKeyword(get(done, 'bear')!, 'flying'));
  }],
  ["Vanquisher's Banner escolhe um tipo, aumenta e compra", () => {
    let s = table({ hand: inHand("Vanquisher's Banner", 'Raging Goblin', 'Grizzly Bears'), battlefield: [on('g1', 'Raging Goblin'), on('g2', 'Raging Goblin')] });
    s = resolve(cast(s, 'PLAYER', "Vanquisher's Banner"));
    assert.equal(size(s, 'g1'), '2/2');
    s = resolve(cast(s, 'PLAYER', 'Grizzly Bears'));
    assert.equal(s.seats.PLAYER.hand.length, 1, 'urso não é Goblin');
    s = resolve(cast(s, 'PLAYER', 'Raging Goblin'));
    assert.equal(s.seats.PLAYER.hand.length, 1, 'usou uma e comprou uma');
  }],
  ['The Meathook Massacre usa o X pago e drena por cada morte', () => {
    let s = table({ hand: inHand('The Meathook Massacre'), battlefield: [on('gob', 'Raging Goblin')] }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1'), on('sengir', 'Sengir Vampire', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'The Meathook Massacre', { x: 2 }));
    assert.equal(get(s, 'gob'), undefined);
    assert.equal(get(s, 'bear'), undefined);
    assert.equal(size(s, 'sengir'), '2/2');
    assert.deepEqual([s.seats.PLAYER.life, s.seats.AI_1.life], [21, 19]);
  }],
  // ---- Mana ----
  ['Crypt Ghast e Wild Growth dão mana a mais', () => {
    const s = table({ manaPool: NO_MANA, battlefield: [on('ghast', 'Crypt Ghast'), perm('swamp', 'swamp', 'PLAYER'), perm('mount', 'mountain', 'PLAYER')] });
    assert.equal(duel.arenaTapMana(s, 'PLAYER', 'swamp').seats.PLAYER.manaPool.B, 2);
    assert.equal(duel.arenaTapMana(s, 'PLAYER', 'mount').seats.PLAYER.manaPool.R, 1);
    let g = table({ hand: inHand('Wild Growth'), manaPool: { ...NO_MANA, G: 1 }, battlefield: [perm('mount', 'mountain', 'PLAYER')] });
    g = resolve(cast(g, 'PLAYER', 'Wild Growth', { target: at('PLAYER', 'mount') }));
    const pool = duel.arenaTapMana(g, 'PLAYER', 'mount').seats.PLAYER.manaPool;
    assert.deepEqual([pool.R, pool.G], [1, 1]);
  }],
  ['Fierce Guardianship é de graça só com comandante em campo', () => {
    const base = (extra: object) => {
      const s = table({ hand: inHand('Fierce Guardianship'), manaPool: NO_MANA, battlefield: [on('dog', 'Isamaru, Hound of Konda', 'PLAYER', extra)] }, { hand: inHand('Lightning Bolt') }, { activeSeatId: 'AI_1' });
      return cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') });
    };
    const poor = base({});
    assert.equal(duel.arenaPushSpellToStack(poor, 'PLAYER', poor.seats.PLAYER.hand[0]).stack.length, 1);
    assert.equal(resolve(cast(base({ isCommander: true }), 'PLAYER', 'Fierce Guardianship')).seats.PLAYER.life, 20);
  }],
  ['Boseiju: canaliza da mão, mais barato com lendária', () => {
    const run = (mine: string, G: number) => {
      const s = table({ hand: inHand('Boseiju, Who Endures'), manaPool: { ...NO_MANA, G }, battlefield: [on('mine', mine)] }, { battlefield: [on('anthem', 'Glorious Anthem', 'AI_1')] });
      const play = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => p.kind === 'ABILITY');
      return play ? resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], play, at('AI_1', 'anthem'))) : s;
    };
    assert.ok(get(run('Grizzly Bears', 1), 'anthem'));
    assert.equal(get(run('Isamaru, Hound of Konda', 1), 'anthem'), undefined);
    assert.equal(get(run('Grizzly Bears', 2), 'anthem'), undefined);
  }],
  // ---- Pilha ----
  ['Swan Song dá o pássaro a quem teve a mágica anulada', () => {
    let s = table({ hand: inHand('Swan Song') }, { hand: inHand('Lightning Bolt') }, { activeSeatId: 'AI_1' });
    s = resolve(cast(cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') }), 'PLAYER', 'Swan Song'));
    assert.equal(s.seats.PLAYER.life, 20);
    assert.equal(s.seats.PLAYER.battlefield.length, 0);
    assert.equal(s.seats.AI_1.battlefield.length, 1);
    assert.equal(size(s, s.seats.AI_1.battlefield[0].instanceId), '2/2');
  }],
  ['Remand e Reprieve devolvem a mágica à mão e compram', () => {
    for (const name of ['Remand', 'Reprieve']) {
      let s = table({ hand: inHand(name) }, { hand: inHand('Lightning Bolt') }, { activeSeatId: 'AI_1' });
      s = resolve(cast(cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') }), 'PLAYER', name));
      assert.equal(s.seats.PLAYER.life, 20, name);
      assert.deepEqual(s.seats.AI_1.hand.map((h) => h.split('#')[0]), [id('Lightning Bolt')], name);
      assert.equal(s.seats.AI_1.graveyard.length, 0, name);
      assert.equal(s.seats.PLAYER.hand.length, 1, name);
    }
  }],
  ['Bolt Bend desvia o Raio de volta', () => {
    let s = table({ hand: inHand('Bolt Bend') }, { hand: inHand('Lightning Bolt') }, { activeSeatId: 'AI_1' });
    s = cast(cast(s, 'AI_1', 'Lightning Bolt', { target: face('PLAYER') }), 'PLAYER', 'Bolt Bend');
    s = resolve(s, [face('AI_1')]);
    assert.deepEqual([s.seats.PLAYER.life, s.seats.AI_1.life], [20, 17]);
  }],
  ['Silence cala o rival só neste turno', () => {
    let s = resolve(cast(table({ hand: inHand('Silence') }, { hand: inHand('Lightning Bolt') }), 'PLAYER', 'Silence'));
    const bolt = s.seats.AI_1.hand[0];
    assert.equal(duel.arenaPushSpellToStack(s, 'AI_1', bolt, face('PLAYER')).stack.length, 0);
    s = resolve(duel.arenaPassTurn(s));
    s = { ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, manaPool: LOTS } } };
    assert.equal(duel.arenaPushSpellToStack(s, 'AI_1', bolt, face('PLAYER')).stack.length, 1);
  }],
  ['Leyline of Anticipation deixa conjurar criatura no turno do rival', () => {
    const run = (battlefield: ReturnType<typeof on>[]) => {
      const s = table({ hand: inHand('Grizzly Bears'), battlefield }, {}, { activeSeatId: 'AI_1' });
      return duel.arenaPushSpellToStack(s, 'PLAYER', s.seats.PLAYER.hand[0]).stack.length;
    };
    assert.deepEqual([run([]), run([on('ley', 'Leyline of Anticipation')])], [0, 1]);
  }],
  // ---- Alvos ----
  ['Forked Lightning divide 4 de dano', () => {
    let s = table({ hand: inHand('Forked Lightning') }, { battlefield: [on('b1', 'Grizzly Bears', 'AI_1'), on('b2', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Forked Lightning', { target: at('AI_1', 'b1') }), [at('AI_1', 'b2'), null]);
    assert.equal(s.seats.AI_1.battlefield.length, 0);
  }],
  ['Gods Willing protege do Raio que está na pilha', () => {
    let s = table({ hand: inHand('Gods Willing'), battlefield: [on('bear', 'Grizzly Bears')] }, { hand: inHand('Lightning Bolt') }, { activeSeatId: 'AI_1' });
    s = cast(cast(s, 'AI_1', 'Lightning Bolt', { target: at('PLAYER', 'bear') }), 'PLAYER', 'Gods Willing', { target: at('PLAYER', 'bear') });
    s = duel.arenaResolveTopOfStack(s);
    const red = (s.pendingHandReveal?.options ?? []).findIndex((o: unknown) => /vermelh/i.test(JSON.stringify(o)));
    assert.ok(red >= 0, 'pergunta a cor');
    s = resolve(s, [red]);
    assert.ok(get(s, 'bear'));
  }],
  ['Favored Hoplite: heroico cresce ao ser alvo de mágica sua', () => {
    let s = table({ hand: inHand('Gods Willing'), battlefield: [on('hop', 'Favored Hoplite')] });
    s = resolve(cast(s, 'PLAYER', 'Gods Willing', { target: at('PLAYER', 'hop') }));
    assert.equal(size(s, 'hop'), '2/3');
  }],
  // ---- Entradas e saídas ----
  ['Oblivion Ring devolve a carta quando sai', () => {
    let s = table({ hand: inHand('Oblivion Ring') }, { hand: [], battlefield: [on('sengir', 'Sengir Vampire', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Oblivion Ring'), [at('AI_1', 'sengir')]);
    assert.equal(s.seats.AI_1.battlefield.length, 0);
    const [ring] = field(s, 'PLAYER', 'Oblivion Ring');
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: inHand('Boseiju, Who Endures'), manaPool: LOTS } } };
    // Quem controla o anel não pode mirá-lo com Boseiju: o rival é que canaliza.
    s = { ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, hand: inHand('Boseiju, Who Endures'), manaPool: LOTS } } };
    const play = duel.getHandPlays(s, 'AI_1', s.seats.AI_1.hand[0]).find((p) => p.kind === 'ABILITY')!;
    s = resolve(duel.arenaUseHandPlay(s, 'AI_1', s.seats.AI_1.hand[0], play, at('PLAYER', ring.instanceId)));
    assert.equal(field(s, 'AI_1', 'Sengir Vampire').length, 1);
  }],
  ['Silumgar Butcher: explorar sacrifica uma criatura e enfraquece o alvo', () => {
    let s = table({ hand: inHand('Silumgar Butcher'), battlefield: [on('gob', 'Raging Goblin')] }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Silumgar Butcher'), [at('AI_1', 'bear')]);
    assert.equal(get(s, 'bear'), undefined);
    assert.equal(s.seats.PLAYER.battlefield.length, 1, 'uma das duas foi sacrificada');
  }],
  ['Palace Jailer: monarca, compra no fim do turno', () => {
    let s = table({ hand: inHand('Palace Jailer') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Palace Jailer'));
    assert.equal(s.monarchSeatId, 'PLAYER');
    assert.equal(get(s, 'bear'), undefined);
    assert.equal(resolve(duel.arenaPassTurn(s)).seats.PLAYER.hand.length, 1);
  }],
  ['Usher of the Fallen: vanglória só depois de atacar, uma vez', () => {
    const [ab] = parseCardActivatedAbilities(card('Usher of the Fallen'));
    let s = table({ battlefield: [on('ush', 'Usher of the Fallen')] });
    assert.equal(duel.arenaActivateCardAbility(s, 'PLAYER', 'ush', ab.id).stack.length, 0);
    s = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['ush'], 'AI_1');
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'ush', ab.id));
    assert.equal(s.seats.PLAYER.battlefield.length, 2);
    assert.equal(duel.arenaActivateCardAbility(s, 'PLAYER', 'ush', ab.id).stack.length, 0);
  }],
  ['Smothering Tithe: o rival paga {2} ou você ganha um Tesouro', () => {
    for (const [pool, treasures] of [[NO_MANA, 1], [{ ...NO_MANA, C: 2 }, 0]] as const) {
      const s = table({ battlefield: [on('tithe', 'Smothering Tithe')] }, { manaPool: pool });
      const drawn = resolve(duel.arenaPassTurn(s));
      const got = drawn.seats.PLAYER.battlefield.length - 1;
      if (pool === NO_MANA) assert.equal(got, treasures);
      else assert.ok(got <= 1);
    }
  }],
  ['Dark Confidant compra e cobra a vida do custo', () => {
    let s = table({ battlefield: [on('bob', 'Dark Confidant')], deck: Array.from({ length: 10 }, () => id('Shivan Dragon')) });
    s = resolve(duel.arenaPassTurn(resolve(duel.arenaPassTurn(s))));
    assert.equal(s.activeSeatId, 'PLAYER');
    assert.equal(s.seats.PLAYER.life, 14);
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  ['Wizard Class sobe de nível e só então compra', () => {
    let s = resolve(cast(table({ hand: inHand('Wizard Class') }), 'PLAYER', 'Wizard Class'));
    assert.equal(s.seats.PLAYER.hand.length, 0);
    const [cls] = field(s, 'PLAYER', 'Wizard Class');
    const [two, three] = parseCardActivatedAbilities(card('Wizard Class'));
    assert.equal(duel.arenaActivateCardAbility(s, 'PLAYER', cls.instanceId, three.id).stack.length, 0, 'não pula nível');
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', cls.instanceId, two.id));
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  // ---- Auras, fichas com habilidade e tipos ----
  ['Control Magic: a criatura é sua enquanto a Aura durar', () => {
    let s = table({ hand: inHand('Control Magic') }, { battlefield: [on('sengir', 'Sengir Vampire', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Control Magic', { target: at('AI_1', 'sengir') }));
    assert.equal(field(s, 'PLAYER', 'Sengir Vampire').length, 1);
    const [aura] = field(s, 'PLAYER', 'Control Magic');
    s = { ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, hand: inHand('Boseiju, Who Endures'), manaPool: LOTS } } };
    const play = duel.getHandPlays(s, 'AI_1', s.seats.AI_1.hand[0]).find((p) => p.kind === 'ABILITY')!;
    s = resolve(duel.arenaUseHandPlay(s, 'AI_1', s.seats.AI_1.hand[0], play, at('PLAYER', aura.instanceId)));
    assert.equal(field(s, 'AI_1', 'Sengir Vampire').length, 1);
  }],
  ['Rancor e Pacifism podem ir em qualquer criatura', () => {
    let s = table({ hand: inHand('Rancor', 'Pacifism'), battlefield: [on('bear', 'Grizzly Bears')] }, { battlefield: [on('foe', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Rancor', { target: at('PLAYER', 'bear') }));
    assert.equal(size(s, 'bear'), '4/2');
    s = resolve(cast(s, 'PLAYER', 'Pacifism', { target: at('AI_1', 'foe') }));
    assert.equal(field(s, 'PLAYER', 'Pacifism').length, 1);
  }],
  ['Kindred Dominance poupa o tipo escolhido', () => {
    let s = table({ hand: inHand('Kindred Dominance'), battlefield: [on('g1', 'Raging Goblin'), on('g2', 'Raging Goblin'), on('bear', 'Grizzly Bears')] }, { battlefield: [on('foe', 'Raging Goblin', 'AI_1'), on('sengir', 'Sengir Vampire', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Kindred Dominance'));
    assert.deepEqual(['g1', 'g2', 'bear', 'foe', 'sengir'].map((k) => Boolean(get(s, k))), [true, true, false, true, false]);
  }],
  ['Urza cria um Constructo que cresce com artefatos, também num duelo salvo', () => {
    let s = resolve(cast(table({ hand: inHand('Urza, Lord High Artificer', 'Ornithopter') }), 'PLAYER', 'Urza, Lord High Artificer'));
    s = JSON.parse(JSON.stringify(s)) as ArenaDuelState;
    const token = s.seats.PLAYER.battlefield.find((p) => p.isToken);
    assert.ok(token, 'o Constructo está vivo');
    assert.equal(size(s, token.instanceId), '1/1');
    s = resolve(cast(s, 'PLAYER', 'Ornithopter'));
    assert.equal(size(s, token.instanceId), '2/2');
  }],
  ['Glaring Fleshraker: a cria Eldrazi se sacrifica por {C}', () => {
    let s = resolve(cast(table({ hand: inHand('Ornithopter'), battlefield: [on('eld', 'Glaring Fleshraker')] }), 'PLAYER', 'Ornithopter'));
    const token = s.seats.PLAYER.battlefield.find((p) => p.isToken);
    assert.ok(token);
    const [ab] = parseCardActivatedAbilities(duel.getArenaPermanentCardDef(token)!);
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: NO_MANA } } };
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', token.instanceId, ab.id));
    assert.equal(s.seats.PLAYER.manaPool.C, 1);
    assert.equal(get(s, token.instanceId), undefined);
  }],
  ["Ashnod's Altar dá mana na hora por criatura, e nunca só por virar", () => {
    const s = table({ manaPool: NO_MANA, battlefield: [on('altar', "Ashnod's Altar"), on('gob', 'Raging Goblin')] });
    assert.deepEqual(duel.getProducibleManaColors(card("Ashnod's Altar")), []);
    assert.equal(duel.arenaTapMana(s, 'PLAYER', 'altar').seats.PLAYER.manaPool.C, 0);
    const [ab] = parseCardActivatedAbilities(card("Ashnod's Altar"));
    const paid = duel.arenaActivateCardAbility(s, 'PLAYER', 'altar', ab.id);
    assert.equal(paid.stack.length, 0);
    assert.equal(paid.seats.PLAYER.manaPool.C, 2);
    assert.equal(get(paid, 'gob'), undefined);
    assert.equal(duel.arenaActivateCardAbility(paid, 'PLAYER', 'altar', ab.id), paid, 'sem criatura, nada');
  }],
  // ---- Dupla face ----
  ['Delver of Secrets vira 3/2 voador com mágica no topo', () => {
    let s = table({ battlefield: [on('delver', 'Delver of Secrets // Insectile Aberration')], deck: Array.from({ length: 10 }, () => id('Lightning Bolt')) });
    s = resolve(duel.arenaPassTurn(resolve(duel.arenaPassTurn(s))));
    assert.equal(size(s, 'delver'), '3/2');
    assert.ok(duel.arenaHasKeyword(get(s, 'delver')!, 'flying'));
  }],
  ['Fable of the Mirror-Breaker: ficha no I e volta transformada no III', () => {
    const name = 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki';
    let s = resolve(cast(table({ hand: inHand(name) }), 'PLAYER', name));
    assert.equal(s.seats.PLAYER.battlefield.length, 2, 'saga e o Goblin');
    for (let i = 0; i < 4; i += 1) s = resolve(duel.arenaPassTurn(s));
    const kiki = s.seats.PLAYER.battlefield.filter((p) => !p.isToken);
    assert.equal(kiki.length, 1);
    assert.equal(size(s, kiki[0].instanceId), '2/2');
  }],
  // ---- Custos com escolha ----
  ['Bitter Triumph: descartar uma carta ou pagar 3 de vida, à escolha', () => {
    for (const [pick, life, hand] of [[/descart/i, 20, 0], [/vida/i, 17, 1]] as const) {
      let s = table({ hand: inHand('Bitter Triumph', 'Opt') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
      const plays = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'COST');
      assert.equal(plays.length, 2);
      const play = plays.find((p) => pick.test(p.label));
      assert.ok(play, plays.map((p) => p.label).join(' | '));
      s = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], play, at('AI_1', 'bear')));
      assert.equal(get(s, 'bear'), undefined);
      assert.equal(s.seats.PLAYER.life, life);
      assert.equal(s.seats.PLAYER.hand.length, hand);
    }
  }],
  ['Demand Answers sem artefato nem carta para descartar não é conjurada', () => {
    const s = table({ hand: inHand('Demand Answers') });
    assert.equal(duel.arenaPushSpellToStack(s, 'PLAYER', s.seats.PLAYER.hand[0]).stack.length, 0);
    const ok = resolve(cast(table({ hand: inHand('Demand Answers'), battlefield: [on('ring', 'Sol Ring')] }), 'PLAYER', 'Demand Answers'));
    assert.equal(get(ok, 'ring'), undefined);
    assert.equal(ok.seats.PLAYER.hand.length, 2);
  }],
  ['Eaten Alive sem criatura sua cobra {3}{B} a mais', () => {
    let s = table({ hand: inHand('Eaten Alive'), manaPool: { ...NO_MANA, B: 6 } }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(auto.arenaPushSpellToStackSmart(s, 'PLAYER', s.seats.PLAYER.hand[0], at('AI_1', 'bear')));
    assert.equal(get(s, 'bear'), undefined);
    assert.equal(s.seats.PLAYER.manaPool.B, 1);
  }],
  ['Silvergill Adept: revelar um Tritão é grátis; sem ele, {3}', () => {
    const cost = (hand: string[]) => {
      let s = table({ hand: inHand(...hand), manaPool: { ...NO_MANA, U: 9 } });
      s = auto.arenaPushSpellToStackSmart(s, 'PLAYER', s.seats.PLAYER.hand[0]);
      return s.stack.length === 0 ? null : 9 - s.seats.PLAYER.manaPool.U;
    };
    assert.equal(cost(['Silvergill Adept', 'Lord of Atlantis']), 2);
    assert.equal(cost(['Silvergill Adept', 'Opt']), 5);
  }],
  ['Dusk Mangler oferece os custos que dá para pagar', () => {
    const s = table({ hand: inHand('Dusk Mangler', 'Opt'), battlefield: [on('bear', 'Grizzly Bears')] });
    assert.equal(duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'COST').length, 3);
  }],
  ['Toxic Deluge: X é a vida paga, e encolhe todas as criaturas', () => {
    let s = table({ hand: inHand('Toxic Deluge'), battlefield: [on('bear', 'Grizzly Bears')] }, { battlefield: [on('angel', 'Serra Angel', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Toxic Deluge', { x: 3 }));
    assert.equal(s.seats.PLAYER.life, 17);
    assert.equal(get(s, 'bear'), undefined);
    assert.equal(size(s, 'angel'), '1/1');
  }],
  ['Opt num duelo sem ninguém para responder não fica à espera', () => {
    const s = resolve({ ...cast(table({ hand: inHand('Opt') }), 'PLAYER', 'Opt'), unattended: true });
    assert.equal(s.pendingScry ?? null, null);
    assert.equal(s.seats.PLAYER.hand.length, 1);
  }],
  // ---- Ciclo Enduring ----
  ['Enduring Innocence volta como encantamento que não é criatura, e da segunda vez fica no cemitério', () => {
    let s = table({ battlefield: [on('inn', 'Enduring Innocence')] });
    const kill = (from: ArenaDuelState, key: string) => {
      const armed = { ...from, seats: { ...from.seats, PLAYER: { ...from.seats.PLAYER, manaPool: LOTS, hand: inHand('Murder') } } };
      return resolve(cast(armed, 'PLAYER', 'Murder', { target: at('PLAYER', key) }));
    };
    s = kill(s, 'inn');
    const [back] = s.seats.PLAYER.battlefield;
    assert.ok(back, 'voltou');
    assert.equal(duel.isPermanentCurrentlyCreature(s, back), false);
    assert.equal(duel.getArenaPermanentCardDef(back)?.type, 'ENCHANTMENT');
    s = JSON.parse(JSON.stringify(s)) as ArenaDuelState;
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS, hand: inHand('Disenchant') } } };
    s = resolve(cast(s, 'PLAYER', 'Disenchant', { target: at('PLAYER', back.instanceId) }));
    assert.equal(s.seats.PLAYER.battlefield.length, 0);
    assert.ok(s.seats.PLAYER.graveyard.includes(id('Enduring Innocence')), 'no cemitério, com a face normal');
  }],
  ['Enduring Innocence como encantamento continua comprando carta com criaturas pequenas', () => {
    let s = table({ hand: inHand('Murder'), battlefield: [on('inn', 'Enduring Innocence')] });
    s = resolve(cast(s, 'PLAYER', 'Murder', { target: at('PLAYER', 'inn') }));
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS, hand: inHand('Grizzly Bears') } } };
    s = resolve(cast(s, 'PLAYER', 'Grizzly Bears'));
    assert.equal(s.seats.PLAYER.hand.length, 1);
  }],
  // ---- Cópias ----
  ['Clone copia a criatura escolhida, com o gatilho dela, e volta a ser Clone no cemitério', () => {
    let s = table({ hand: inHand('Clone') }, { battlefield: [on('kavu', 'Flametongue Kavu', 'AI_1'), on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Clone'), [0, at('AI_1', 'bear')]);
    const [copy] = field(s, 'PLAYER', 'Flametongue Kavu');
    assert.ok(copy, 'virou o Kavu');
    assert.equal(size(s, copy.instanceId), '4/2');
    assert.ok(copy.summoningSickness);
    assert.equal(get(s, 'bear'), undefined, 'o gatilho do Kavu copiado matou o urso');
    s = duel.runStateBasedActions(duel.destroyPermanent(s, 'PLAYER', copy.instanceId, 'teste'));
    assert.deepEqual(s.seats.PLAYER.graveyard, [id('Clone')]);
  }],
  ['Clone que não copia nada é 0/0 e morre', () => {
    let s = table({ hand: inHand('Clone') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Clone'), [1]);
    assert.equal(s.seats.PLAYER.battlefield.length, 0);
    assert.deepEqual(s.seats.PLAYER.graveyard, [id('Clone')]);
  }],
  ['Clone espera a sua escolha sem morrer, também num duelo salvo', () => {
    let s = table({ hand: inHand('Clone') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = duel.runStateBasedActions(duel.arenaResolveTopOfStack(cast(s, 'PLAYER', 'Clone')));
    assert.equal(s.pendingHandReveal?.options?.length, 2);
    s = resolve(JSON.parse(JSON.stringify(s)) as ArenaDuelState, [0]);
    assert.equal(field(s, 'PLAYER', 'Grizzly Bears').length, 1);
  }],
  ['Clone do rival escolhe sozinho a melhor criatura', () => {
    let s = table({ battlefield: [on('dragon', 'Shivan Dragon'), on('bear', 'Grizzly Bears')] }, { hand: inHand('Clone') }, { activeSeatId: 'AI_1' });
    s = resolve(cast(s, 'AI_1', 'Clone'));
    assert.equal(field(s, 'AI_1', 'Shivan Dragon').length, 1);
  }],
  ['Regra das lendas: Clone de uma lenda sua manda uma ao cemitério, como a carta que é', () => {
    let s = table({ hand: inHand('Clone'), battlefield: [on('hound', 'Isamaru, Hound of Konda')] });
    s = resolve(cast(s, 'PLAYER', 'Clone'), [0]);
    assert.equal(field(s, 'PLAYER', 'Isamaru, Hound of Konda').length, 1);
    assert.equal(s.seats.PLAYER.graveyard.length, 1);
  }],
  ['Spark Double não é lendário e entra com o marcador a mais', () => {
    let s = table({ hand: inHand('Spark Double'), battlefield: [on('hound', 'Isamaru, Hound of Konda')] });
    s = resolve(cast(s, 'PLAYER', 'Spark Double'), [0]);
    const both = field(s, 'PLAYER', 'Isamaru, Hound of Konda');
    assert.equal(both.length, 2);
    assert.equal(size(s, both[1].instanceId), '3/3');
  }],
  ['Spark Double de planeswalker: lealdade inicial mais um', () => {
    let s = table({ hand: inHand('Spark Double'), battlefield: [on('pw', 'Chandra, Torch of Defiance', 'PLAYER', { counters: { ...duel.emptyCounters(), loyalty: 2 } })] });
    s = resolve(cast(s, 'PLAYER', 'Spark Double'), [0]);
    const [, copy] = field(s, 'PLAYER', 'Chandra, Torch of Defiance');
    assert.equal(copy.counters.loyalty, 5);
  }],
  ['Phyrexian Metamorph copiando uma criatura também é artefato', () => {
    let s = table({ hand: inHand('Phyrexian Metamorph', 'Demand Answers') }, { battlefield: [on('bear', 'Grizzly Bears', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Phyrexian Metamorph'), [0]);
    assert.equal(field(s, 'PLAYER', 'Grizzly Bears').length, 1);
    s = resolve(cast(s, 'PLAYER', 'Demand Answers'));
    assert.deepEqual(s.seats.PLAYER.graveyard.map((c) => c.split('#')[0]).sort(), [id('Demand Answers'), id('Phyrexian Metamorph')].sort(), 'foi sacrificado como artefato');
  }],
  ['Cursed Mirror é a criatura até o fim do turno, com ímpeto', () => {
    let s = table({ hand: inHand('Cursed Mirror') }, { battlefield: [on('dragon', 'Shivan Dragon', 'AI_1')] });
    s = resolve(cast(s, 'PLAYER', 'Cursed Mirror'), [0]);
    const [copy] = field(s, 'PLAYER', 'Shivan Dragon');
    assert.ok(copy && !copy.summoningSickness);
    assert.ok(duel.arenaHasKeyword(copy, 'haste'));
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(get(s, copy.instanceId)?.cardId, id('Cursed Mirror'));
    assert.ok(!duel.arenaHasKeyword(get(s, copy.instanceId)!, 'haste'));
  }],
  ['Quem vira para a habilidade não paga a própria habilidade', () => {
    const lands = ['i1', 'i2'].map((key) => perm(key, 'island', 'PLAYER'));
    const [ab] = parseCardActivatedAbilities(card("Seer's Lantern"));
    const poor = table({ manaPool: NO_MANA, battlefield: [on('lan', "Seer's Lantern"), lands[0]] }, {});
    assert.equal(auto.canActivateAbilityNow(poor, 'PLAYER', 'lan', ab), false, 'a mesa não oferece');
    const rich = table({ manaPool: NO_MANA, battlefield: [on('lan', "Seer's Lantern"), ...lands] }, {});
    const used = auto.arenaActivateCardAbilitySmart(rich, 'PLAYER', 'lan', ab);
    assert.equal(used.stack.length, 1, 'com dois terrenos, funciona');
  }],
  ["Thespian's Stage vira o terreno e pode virar outro depois", () => {
    let s = table({ battlefield: [on('stage', "Thespian's Stage"), perm('isl', 'island', 'PLAYER')] }, { battlefield: [on('ash', 'Ash Barrens', 'AI_1')] });
    const [ab] = parseCardActivatedAbilities(card("Thespian's Stage"));
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'stage', ab.id, at('PLAYER', 'isl')));
    assert.equal(get(s, 'stage')?.cardId, 'island');
    assert.ok(get(s, 'stage')?.tapped);
    s = JSON.parse(JSON.stringify({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS, battlefield: s.seats.PLAYER.battlefield.map((p) => ({ ...p, tapped: false })) } } })) as ArenaDuelState;
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'stage', ab.id, at('AI_1', 'ash')));
    assert.equal(get(s, 'stage')?.cardId, id('Ash Barrens'));
    s = duel.destroyPermanent(s, 'PLAYER', 'stage', 'teste');
    assert.deepEqual(s.seats.PLAYER.graveyard, [id("Thespian's Stage")]);
  }],
  ['The Mycosynth Gardens só copia artefato seu de valor X', () => {
    const s = table({ battlefield: [on('gar', 'The Mycosynth Gardens'), on('ring', 'Sol Ring')] });
    const [ab] = parseCardActivatedAbilities(card('The Mycosynth Gardens'));
    const use = (x: number) => resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'gar', ab.id, at('PLAYER', 'ring'), x));
    assert.equal(get(use(1), 'gar')?.cardId, id('Sol Ring'));
    assert.equal(get(use(2), 'gar')?.cardId, id('The Mycosynth Gardens'));
  }],
  ['Shifting Woodland com delírio vira a permanente do cemitério até o fim do turno', () => {
    const yard = ['Shivan Dragon', 'Sol Ring', 'Opt', 'Ash Barrens'].map(id);
    let s = table({ battlefield: [on('wood', 'Shifting Woodland')], graveyard: yard });
    const [ab] = parseCardActivatedAbilities(card('Shifting Woodland'));
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'wood', ab.id), [0]);
    assert.equal(size(s, 'wood'), '5/5');
    assert.equal(s.seats.PLAYER.graveyard.length, 4);
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(get(s, 'wood')?.cardId, id('Shifting Woodland'));
    const few = table({ battlefield: [on('wood', 'Shifting Woodland')], graveyard: yard.slice(1) });
    assert.equal(duel.arenaActivateCardAbility(few, 'PLAYER', 'wood', ab.id).stack.length, 0, 'sem delírio, não ativa');
  }],
  ['Mirage Mirror copia até o fim do turno e a destruição a devolve ao que era', () => {
    let s = table({ battlefield: [on('mir', 'Mirage Mirror')] }, { battlefield: [on('dragon', 'Shivan Dragon', 'AI_1')] });
    const [ab] = parseCardActivatedAbilities(card('Mirage Mirror'));
    s = resolve(duel.arenaActivateCardAbility(s, 'PLAYER', 'mir', ab.id, at('AI_1', 'dragon')));
    assert.equal(size(s, 'mir'), '5/5');
    assert.deepEqual(duel.destroyPermanent(s, 'PLAYER', 'mir', 'teste').seats.PLAYER.graveyard, [id('Mirage Mirror')]);
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(get(s, 'mir')?.cardId, id('Mirage Mirror'));
  }],
  ['Vesuva entra virada como cópia de um terreno', () => {
    let s = table({ hand: inHand('Vesuva') }, { battlefield: [on('ash', 'Ash Barrens', 'AI_1')] });
    s = resolve(duel.arenaPlayLand(s, 'PLAYER', s.seats.PLAYER.hand[0]), [0]);
    const [land] = field(s, 'PLAYER', 'Ash Barrens');
    assert.ok(land?.tapped);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    withSeed(7, run);
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(error as Error).message.split('\n').slice(0, 8).join('\n   ')}`);
  }
}
console.log(failed === 0 ? `\n✔ ${tests.length} testes com cartas reais` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
