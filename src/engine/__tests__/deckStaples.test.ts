// Parte 2 do PRIORIDADES.md: as cartas mais usadas nos decks, uma a uma, e o rival usando.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { fireScriptEvents, noteEvent } from '../scriptRunner';
import { refreshStatics } from '../statics';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, IDS, isToken, LION, on, play, resolve, seat, settle, table, tryCast } from './helpers/realCards';
import { LOTS, NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const cards = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].hand.length;
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const NAME = new Map([...IDS].map(([name, cardId]) => [cardId, name]));
const named = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter((p) => p.cardId === id(name));
const tokens = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => s.seats[sid].battlefield.filter(isToken);
const fire = (s: ArenaDuelState) => settle(fireScriptEvents(s));
const ability = (name: string, which = 0) => parseCardActivatedAbilities(card(name))[which];
const use = (s: ArenaDuelState, key: string, name: string, which = 0, target?: Parameters<typeof play>[2], sid: SeatId = 'PLAYER') =>
  duel.arenaActivateCardAbility(s, sid, key, ability(name, which).id, target);
const landFrom = (s: ArenaDuelState, name: string, ...picks: number[]) => {
  const h = hand(s, name);
  return settle(duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
};
const attack = (s: ArenaDuelState, ids: string[], foe: SeatId = 'AI_1', ...picks: number[]) => settle(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ids, foe), ...picks);
const lands = (name: string, n: number, sid: SeatId, from = 0) => Array.from({ length: n }, (_, i) => on(`${name}${sid}${from + i}`, name, sid));
/** The rival plays its whole turn by itself, with the cards given in hand. */
const rival = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => {
  let next: ArenaDuelState = {
    ...s, activeSeatId: 'AI_1', phase: 'MAIN_1',
    seats: { ...s.seats, AI_1: { ...s.seats.AI_1, manaPool: NO_MANA, hand: names.map((n, i) => `${id(n)}#r${i}`) } },
  };
  let stage: Parameters<typeof auto.arenaExecuteSingleAiStep>[1] = 'LAND';
  let casts = 0;
  for (let i = 0; i < 60 && stage !== 'END_TURN' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, stage, casts);
    next = step.nextState.stack.length > 0 && stage === step.nextStage ? step.nextState : step.nextState;
    if (next.stack.length > 0) next = resolve(next);
    [stage, casts] = [step.nextStage, step.castsDone];
  }
  return next;
};
/** Every card used here has to be whole: nothing printed left out. */
const whole = (...names: string[]) => names.forEach((n) => assert.deepEqual(getUnplayedText(card(n)), [], n));
void [LOTS, at, cast, count, face, get, play, refreshStatics, tryCast, cards, named, tokens, use, landFrom, attack, lands, seat, DECK];

const has = (s: ArenaDuelState, name: string, sid: SeatId = 'PLAYER') => named(s, name, sid).length;
const fighter = (name = 'serra-angel', key = 'l', sid: SeatId = 'PLAYER', extra: Partial<ArenaPermanent> = {}) => on(key, name, sid, extra);
/** Attacks alone with `id` and nobody blocks. */
const hit = (s: ArenaDuelState, key = 'l', foe: SeatId = 'AI_1', ...picks: number[]) => {
  const a = attack(s, [key], foe);
  return settle(fire(duel.arenaResolveCombat(duel.arenaAssignBlockers(a, []))), ...picks);
};

const tests: Array<[string, () => void]> = [
  ['War Room: vida igual às cores do comandante', () => {
    whole('War Room');
    const room = (commander?: string, life = 20) => {
      const s = table([on('w', 'War Room')], [], { ...DECK, hand: [], life, ...(commander ? { commanderCardId: id(commander) } : {}) });
      const t = resolve(use(s, 'w', 'War Room'));
      return [cards(t), t.seats.PLAYER.life];
    };
    assert.deepEqual([room(), room('Kutzil, Malamet Exemplar'), room('Kutzil, Malamet Exemplar', 2)], [[1, 20], [1, 18], [0, 2]]);
    const his = rival(table([], [on('w', 'War Room', 'AI_1'), ...lands('plains', 3, 'AI_1')], DECK, { ...DECK, life: 40, hand: [] }));
    assert.equal(his.log.some((l) => /War Room/i.test(l)), true, 'o rival usa com a mana que sobrou');
  }],
  ['Battle Angels of Tyr, Kutzil e Buster Sword: gatilhos de dano', () => {
    whole('Battle Angels of Tyr', 'Kutzil, Malamet Exemplar', 'Buster Sword');
    const tyr = (foe: object) => {
      const s = hit(table([fighter('Battle Angels of Tyr')], [on('x', 'forest', 'AI_1')], { ...DECK, hand: [], life: 20 }, { ...DECK, life: 40, hand: [], ...foe }));
      return [cards(s), tokens(s).length, s.seats.PLAYER.life];
    };
    assert.deepEqual([tyr({ hand: ['shock#1'] }), tyr({ life: 10 })], [[1, 1, 23], [0, 1, 20]]);
    const big = { counters: { plusOne: 1, minusOne: 0, shield: 0, loyalty: 0, charge: 0 } };
    const kutzil = (extra: object) => cards(hit(table([on('k', 'Kutzil, Malamet Exemplar'), fighter('serra-angel', 'l', 'PLAYER', extra)], [], { ...DECK, hand: [] }, { ...DECK, life: 40 })));
    assert.deepEqual([kutzil({}), kutzil(big)], [0, 1]);
    // Buster Sword: compra e conjura de graça até o dano causado (4 + 3 = 7).
    const armed = duel.arenaEquipArtifact(table([fighter(), on('b', 'Buster Sword')], [], { ...DECK, hand: [`${id('serra-angel')}#1`] }, { ...DECK, life: 40 }), 'PLAYER', 'b', 'l');
    const sword = hit(resolve(armed));
    assert.deepEqual([has(sword, 'serra-angel'), cards(sword)], [2, 1], sword.log.slice(-5).join(' | '));
  }],
  ['Ripples of Undeath, Archdruid\'s Charm e Descendants\' Path', () => {
    whole('Ripples of Undeath', "Archdruid's Charm", "Descendants' Path");
    // O gatilho em si: tritura três, paga {1} e 3 de vida, pega uma delas.
    const deck = ['forest', 'serra-angel', 'shock', ...DECK.deck];
    const ripple = settle(fireScriptEvents(noteEvent(table([on('r', 'Ripples of Undeath')], [], { deck, hand: [], life: 20 }), { on: 'MAIN', seatId: 'PLAYER' })), 0, 1);
    assert.deepEqual([ripple.seats.PLAYER.life, ripple.seats.PLAYER.graveyard.length, ripple.seats.PLAYER.hand.map((h) => h.split('#')[0])], [17, 2, ['serra-angel']], ripple.log.slice(-5).join(' | '));
    const path = (top: string) => settle(fire(noteEvent(table([on('d', "Descendants' Path"), fighter()], [], { deck: [top, ...DECK.deck] }), { on: 'UPKEEP', seatId: 'PLAYER' })));
    assert.deepEqual([has(path('serra-angel'), 'serra-angel'), has(path(LION), LION), path(LION).seats.PLAYER.deck.at(-1)], [2, 0, LION]);
  }],
  ['Blade of Selves, Champion\'s Helm e Champion of Lambholt', () => {
    whole('Blade of Selves', "Champion's Helm", 'Champion of Lambholt');
    const blades = duel.arenaHasKeyword(refreshStatics(table([on('k', 'Kutzil, Malamet Exemplar'), on('h', "Champion's Helm", 'PLAYER', { equippedToPermId: 'k' })])).seats.PLAYER.battlefield[0], 'hexproof');
    const plain = duel.arenaHasKeyword(refreshStatics(table([fighter(), on('h', "Champion's Helm", 'PLAYER', { equippedToPermId: 'l' })])).seats.PLAYER.battlefield[0], 'hexproof');
    assert.deepEqual([blades, plain], [true, false]);
    const s = table([on('c', 'Champion of Lambholt'), fighter()], [on('f', LION, 'AI_1'), on('g', 'serra-angel', 'AI_1')]);
    const grown = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: s.seats.PLAYER.battlefield.map((p) => (p.instanceId === 'c' ? { ...p, counters: { ...p.counters, plusOne: 2 } } : p)) } } };
    assert.deepEqual([duel.arenaCanBlock(get(grown, 'f')!, get(grown, 'c')!, grown), duel.arenaCanBlock(get(grown, 'g')!, get(grown, 'c')!, grown)], [false, true]);
  }],
  ['Blightsteel Colossus nunca vai para o cemitério', () => {
    whole('Blightsteel Colossus');
    const s = table([on('b', 'Blightsteel Colossus')], [], { deck: ['plains'], graveyard: [] });
    const gone = duel.killArenaCreature(s, 'PLAYER', 'b', 'sacrifício', false, true, true);
    assert.deepEqual([gone.seats.PLAYER.graveyard, gone.seats.PLAYER.exile, gone.seats.PLAYER.deck.length, gone.scriptEvents?.some((e) => e.on === 'DIES') ?? false], [[], [], 2, false]);
  }],
  ['Custo por cor, mana que fica e fichas uma de cada', () => {
    whole('Goblin Anarchomancer', 'Upwelling', 'Academy Manufactor', 'Cut a Deal');
    const s = table([on('g', 'Goblin Anarchomancer')], [], { ...DECK, manaPool: { ...NO_MANA, R: 1 } });
    assert.equal(tryCast(s, 'Goblin Piker').stack.length, 1, 'vermelha custa {1} a menos');
    const kept = duel.arenaPassTurn(table([on('u', 'Upwelling')], [], { ...DECK, hand: [], manaPool: { ...NO_MANA, G: 3 } }, { ...DECK, hand: [] }));
    assert.equal(kept.seats.PLAYER.manaPool.G, 3);
    const made = (n: number) => tokens(duel.arenaCreateToken(table(Array.from({ length: n }, (_, i) => on(`m${i}`, 'Academy Manufactor'))), 'PLAYER', 'FOOD')).map((p) => p.tokenName);
    assert.deepEqual([made(0).length, new Set(made(1)).size, made(2).length], [1, 3, 9]);
    const deal = play(table([], [], { ...DECK, hand: [] }, { ...DECK, hand: [] }), 'Cut a Deal');
    assert.deepEqual([cards(deal), cards(deal, 'AI_1')], [1, 1]);
  }],
  ['Approach of the Second Sun: sétima do topo e vitória na segunda', () => {
    whole('Approach of the Second Sun');
    const first = play(table([], [], { ...DECK, life: 20 }), 'Approach of the Second Sun');
    assert.deepEqual([first.seats.PLAYER.life, first.seats.PLAYER.deck[6], Boolean(first.winnerTeam)], [27, id('Approach of the Second Sun'), false]);
    const ready = { ...first, seats: { ...first.seats, PLAYER: { ...first.seats.PLAYER, manaPool: LOTS } } };
    assert.equal(play(ready, 'Approach of the Second Sun').winnerTeam, first.seats.PLAYER.teamId);
  }],
  ['The Ozolith guarda e devolve marcadores', () => {
    whole('The Ozolith');
    const s = table([on('o', 'The Ozolith'), fighter('serra-angel', 'l', 'PLAYER', { counters: { plusOne: 3, minusOne: 0, shield: 0, loyalty: 0, charge: 0 } }), on('x', LION)]);
    const kept = settle(fire(duel.destroyPermanent(s, 'PLAYER', 'l', 'teste')));
    assert.equal(get(kept, 'o')!.counters.plusOne, 3);
    const back = settle(fire(noteEvent(kept, { on: 'COMBAT', seatId: 'PLAYER' })));
    assert.deepEqual([get(back, 'o')!.counters.plusOne, get(back, 'x')!.counters.plusOne], [0, 3], back.log.slice(-4).join(' | '));
  }],
  ['Breach the Multiverse, Promise of Loyalty e as ofertas', () => {
    whole('Breach the Multiverse', 'Promise of Loyalty', 'Tempt with Discovery', 'Tempt with Vengeance');
    const deck = ['serra-angel', ...DECK.deck];
    const breach = settle(duel.arenaResolveTopOfStack(tryCast(table([], [], { deck }, { deck }), 'Breach the Multiverse')));
    assert.deepEqual([has(breach, 'serra-angel'), breach.seats.PLAYER.battlefield.every((p) => p.addedTypes?.includes('Phyrexian')), breach.seats.AI_1.graveyard.length], [2, true, 9], breach.log.slice(-5).join(' | '));
    const vow = play(table([fighter(), on('m', LION)], [fighter('serra-angel', 'a', 'AI_1'), on('b', LION, 'AI_1')]), 'Promise of Loyalty');
    assert.deepEqual([count(settle(vow), 'PLAYER'), count(settle(vow), 'AI_1')], [1, 1]);
    const his = { ...settle(vow), activeSeatId: 'AI_1' as SeatId };
    assert.equal(attack(his, ['a'], 'PLAYER').combat.attackers.length, 0, 'não ataca quem conjurou');
    // O oponente aceita: ele ganha um, eu ganho dois.
    const s = table([], [], DECK, DECK);
    const find = settle(resolve(tryCast(s, 'Tempt with Discovery')));
    assert.deepEqual([has(find, 'plains'), has(find, 'plains', 'AI_1')], [2, 1], find.log.slice(-6).join(' | '));
  }],
  ['Guardian Project: só com nome novo', () => {
    whole('Guardian Project');
    const draw = (others: ArenaPermanent[], graveyard: string[] = []) => cards(settle(play(table([on('g', 'Guardian Project'), ...others], [], { ...DECK, hand: [], graveyard }), 'serra-angel')));
    assert.deepEqual([draw([]), draw([fighter()]), draw([], ['serra-angel'])], [1, 0, 0]);
  }],
  ['Six, Mockingbird, Beseech the Mirror, Ashling e Archangel of Tithes', () => {
    whole('Six', 'Mockingbird', 'Beseech the Mirror', 'Ashling, Flame Dancer', 'Archangel of Tithes');
    // Six: no meu turno, a criatura do cemitério volta descartando um terreno.
    const yard = (six: boolean, turn: SeatId = 'PLAYER') => ({ ...table(six ? [on('s', 'Six')] : [], [], { ...DECK, hand: ['forest#1'], graveyard: ['serra-angel'] }), activeSeatId: turn });
    const back = resolve(duel.arenaCastFromGraveyard(yard(true), 'PLAYER', 0, 'ESCAPE'));
    assert.deepEqual([has(back, 'serra-angel'), cards(back), back.seats.PLAYER.graveyard], [1, 0, ['forest']], back.log.slice(-3).join(' | '));
    assert.deepEqual([duel.getEscapeCost(yard(false), 'PLAYER', card('Six')), duel.getEscapeCost(yard(true, 'AI_1'), 'PLAYER', CARDS_BY_ID.get('serra-angel')!)], [null, null]);
    // Mockingbird com X = 1 (2 de mana): copia a de valor 2, não a de 5.
    const bird = (target: string, x: number) => {
      const s = hand(table([], [on('t', target, 'AI_1')]), 'Mockingbird');
      const t = settle(resolve(duel.arenaPushSpellToStack(s, 'PLAYER', s.seats.PLAYER.hand[0], undefined, undefined, x)));
      return t.seats.PLAYER.battlefield[0]?.cardId;
    };
    assert.deepEqual([bird(LION, 1) === id('Mockingbird'), bird('serra-angel', 1) === id('Mockingbird')], [false, true]);
    // Beseech sem barganha: a carta vai para a mão.
    const seek = settle(resolve(tryCast(table([], [], { ...DECK, hand: [] }), 'Beseech the Mirror')));
    assert.equal(cards(seek), 1);
    // Ashling: segunda vez no turno, 2 de dano em cada oponente e criatura deles; terceira, {R}{R}{R}{R}.
    let ash = table([on('a', 'Ashling, Flame Dancer')], [on('f', LION, 'AI_1')], { ...DECK, hand: ['plains#1', 'plains#2', 'plains#3'], life: 20 }, { ...DECK, life: 20 });
    const lives = [1, 2, 3].map(() => {
      ash = { ...ash, seats: { ...ash.seats, PLAYER: { ...ash.seats.PLAYER, manaPool: { ...NO_MANA, R: 1 } } } };
      ash = settle(play(ash, 'shock', face('AI_1')));
      return ash.seats.AI_1.life;
    });
    assert.deepEqual([lives, Boolean(get(ash, 'f')), ash.seats.PLAYER.manaPool.R], [[18, 14, 12], false, 4], ash.log.slice(-6).join(' | '));
    // Archangel: atacando, cada bloqueador custa {1}; virada, não cobra ataque.
    const guard = (mana: number) => {
      const a = attack(table([on('a', 'Archangel of Tithes')], [on('f', 'serra-angel', 'AI_1')], DECK, { ...DECK, manaPool: { ...NO_MANA, W: mana } }), ['a']);
      return duel.arenaAssignBlockers(a, [{ attackerId: 'a', blockerId: 'f' }]).combat.blockers.length;
    };
    assert.deepEqual([guard(0), guard(1)], [0, 1]);
    const tax = (tapped: boolean) => duel.getAttackTaxPerCreature(table([on('a', 'Archangel of Tithes', 'PLAYER', { tapped })]), 'PLAYER');
    assert.deepEqual([tax(false), tax(true)], [1, 0]);
  }],
  ['Auras que tiram as habilidades e transformam a criatura', () => {
    whole('Darksteel Mutation', "Kenrith's Transformation", 'Frogify', "Kasmina's Transmutation");
    const worn = (aura: string, host = 'serra-angel') => refreshStatics(duel.runStateBasedActions(refreshStatics(table([on('x', aura, 'PLAYER', { attachedToPermId: 'l' })], [on('l', host, 'AI_1')]))));
    const look = (s: ArenaDuelState) => {
      const p = get(s, 'l')!;
      const { power, toughness } = duel.arenaGetEffectiveStats(s, p);
      const is = (t: string) => duel.matchesPermFilter(s, 'AI_1', p, { types: [], subtypes: [t] });
      return { size: [power, toughness], flying: duel.arenaHasKeyword(p, 'flying'), colors: duel.permanentColors(p).join(''), angel: is('Angel'), is };
    };
    const live = (aura: string, host?: string) => look(settle(fire(worn(aura, host))));
    const elk = live("Kenrith's Transformation");
    assert.deepEqual([elk.size, elk.flying, elk.colors, elk.angel, elk.is('Elk')], [[3, 3], false, 'G', false, true]);
    const bug = settle(fire(worn('Darksteel Mutation')));
    assert.deepEqual([look(bug).size, look(bug).flying, duel.arenaHasKeyword(get(bug, 'l')!, 'indestructible'), look(bug).is('Insect')], [[0, 1], false, true, true]);
    assert.deepEqual([live('Frogify').colors, live("Kasmina's Transmutation").colors], ['U', 'W'], 'sem cor no texto, a cor fica');
    // Quem gera mana ou tem habilidade ativada para de ter.
    const elf = settle(fire(worn('Frogify', 'Elvish Mystic')));
    assert.deepEqual(duel.arenaTapMana({ ...elf, activeSeatId: 'AI_1' }, 'AI_1', 'l').seats.AI_1.manaPool, elf.seats.AI_1.manaPool);
    // A Aura saiu: volta tudo.
    const free = settle(fire(refreshStatics(duel.runStateBasedActions(duel.destroyPermanent(bug, 'PLAYER', 'x', 'teste')))));
    assert.deepEqual([look(free).size, look(free).flying, look(free).angel], [[4, 4], true, true]);
    // O rival põe na minha criatura, não na dele.
    const his = rival(table([on('m', 'serra-angel')], [on('o', LION, 'AI_1'), ...lands('forest', 2, 'AI_1')], { ...DECK, life: 40 }, DECK), "Kenrith's Transformation");
    assert.equal(named(his, "Kenrith's Transformation", 'AI_1')[0]?.attachedToPermId, 'm', his.log.slice(-5).join(' | '));
  }],
  ['Eldritch Evolution, Culling Ritual, Curse of the Swine, Gridlock e Agadeem', () => {
    whole('Eldritch Evolution', 'Culling Ritual', 'Curse of the Swine', 'Gridlock', "Agadeem's Awakening // Agadeem, the Undercrypt");
    // Sacrifica valor 1 ou 2: busca até +2.
    const evolve = (fodder: string) => {
      const s = settle(tryCast(table([on('f', fodder)], [], { deck: ['serra-angel', ...DECK.deck] }), 'Eldritch Evolution'));
      return [has(s, 'serra-angel'), s.seats.PLAYER.exile.length, Boolean(get(s, 'f'))];
    };
    assert.deepEqual([evolve(LION), evolve('Six')], [[0, 1, false], [1, 1, false]]);
    const cull = settle(tryCast(table([on('a', LION)], [on('b', LION, 'AI_1'), on('c', 'serra-angel', 'AI_1'), on('d', 'forest', 'AI_1')], { ...DECK, manaPool: { ...NO_MANA, B: 2, G: 2 } }), 'Culling Ritual'));
    const { B, G } = cull.seats.PLAYER.manaPool;
    assert.deepEqual([Boolean(get(cull, 'a')), Boolean(get(cull, 'b')), Boolean(get(cull, 'c')), Boolean(get(cull, 'd')), B + G], [false, false, true, true, 2]);
    const withX = (name: string, x: number, theirs: ArenaPermanent[], me = {}) => {
      const s = hand(table([], theirs, { ...DECK, ...me }), name);
      return settle(duel.arenaPushSpellToStack(s, 'PLAYER', s.seats.PLAYER.hand[0], theirs[0] ? at('AI_1', theirs[0].instanceId) : undefined, undefined, x));
    };
    const foes = () => ['a', 'b', 'c'].map((k) => on(k, 'serra-angel', 'AI_1'));
    const swine = withX('Curse of the Swine', 2, foes());
    assert.deepEqual([has(swine, 'serra-angel', 'AI_1'), swine.seats.AI_1.battlefield.filter((p) => p.isToken).length, tokens(swine).length], [1, 2, 0], swine.log.slice(-6).join(' | '));
    assert.equal(withX('Gridlock', 2, foes()).seats.AI_1.battlefield.filter((p) => p.tapped).length, 2);
    // Uma de cada valor de mana até X: dois Leões contam uma vez.
    const back = withX("Agadeem's Awakening // Agadeem, the Undercrypt", 5, [], { graveyard: [LION, LION, 'serra-angel'] });
    assert.deepEqual([has(back, LION), has(back, 'serra-angel'), back.seats.PLAYER.graveyard.includes(LION)], [1, 1, true], back.log.slice(-6).join(' | '));
  }],
  ["Cloud Key e Commander's Plate", () => {
    whole('Cloud Key', "Commander's Plate");
    const key = (kind: string) => {
      const s = table([on('k', 'Cloud Key', 'PLAYER', { chosenType: kind })], [], { ...DECK, manaPool: { ...NO_MANA, W: 4 } });
      return tryCast(s, 'serra-angel').stack.length;
    };
    assert.deepEqual([key('creature'), key('artifact')], [1, 0]);
    // O rival escolhe o tipo que mais tem.
    const his = rival(table([], [...lands('plains', 3, 'AI_1')], DECK, { deck: ['serra-angel', 'serra-angel', ...DECK.deck] }), 'Cloud Key');
    assert.equal(named(his, 'Cloud Key', 'AI_1')[0]?.chosenType, 'creature');
    // Kutzil é verde e branco: proteção contra azul, preto e vermelho.
    const plate = (commander?: string) => {
      const s = table([fighter(), on('p', "Commander's Plate")], [], { ...DECK, ...(commander ? { commanderCardId: id(commander) } : {}) });
      const p = get(refreshStatics(resolve(duel.arenaEquipArtifact(s, 'PLAYER', 'p', 'l'))), 'l')!;
      return ['White', 'Blue', 'Black', 'Red', 'Green'].filter((c) => duel.arenaHasKeyword(p, `protection from ${c}`)).join();
    };
    assert.deepEqual([plate('Kutzil, Malamet Exemplar'), plate()], ['Blue,Black,Red', '']);
  }],
  ['Todos os atacantes do rival morreram antes do dano: o turno segue', () => {
    const s = { ...table([], [on('a', LION, 'AI_1')], { ...DECK, life: 20 }, DECK), activeSeatId: 'AI_1' as SeatId, phase: 'COMBAT_DECLARE_BLOCKERS' as const };
    const step = auto.arenaExecuteSingleAiStep({ ...s, combat: { ...s.combat, defenderSeatId: 'PLAYER', attackers: [], blockers: [] } }, 'RESOLVE_COMBAT', 0);
    assert.deepEqual([step.nextStage, step.nextState.phase, step.nextState.seats.PLAYER.life], ['END_TURN', 'MAIN_2', 20]);
  }],
  ['Mana que custa a própria carta: Lotus Petal e Crystal Vein', () => {
    whole('Lotus Petal', 'Crystal Vein');
    const petal = duel.arenaTapMana(table([on('p', 'Lotus Petal')], [], { ...DECK, manaPool: NO_MANA }), 'PLAYER', 'p', 'R');
    assert.deepEqual([petal.seats.PLAYER.manaPool.R, get(petal, 'p'), petal.seats.PLAYER.graveyard], [1, undefined, [id('Lotus Petal')]], 'uma vez só');
    // O terreno vira para {C} e fica; o sacrifício por {C}{C} é outra habilidade.
    const vein = table([on('v', 'Crystal Vein')], [], { ...DECK, manaPool: NO_MANA });
    const tapped = duel.arenaTapMana(vein, 'PLAYER', 'v', 'C');
    const gone = settle(use(vein, 'v', 'Crystal Vein'));
    assert.deepEqual([tapped.seats.PLAYER.manaPool.C, Boolean(get(tapped, 'v')), gone.seats.PLAYER.manaPool.C, Boolean(get(gone, 'v'))], [1, true, 2, false]);
    // O rival gasta a pétala só quando os terrenos não bastam.
    const his = (n: number) => rival(table([], [on('p', 'Lotus Petal', 'AI_1'), ...lands('forest', n, 'AI_1')], { ...DECK, life: 40 }, DECK), 'Elvish Mystic');
    assert.deepEqual([has(his(1), 'Lotus Petal', 'AI_1'), has(his(0), 'Lotus Petal', 'AI_1'), has(his(0), 'Elvish Mystic', 'AI_1')], [1, 0, 1]);
  }],
  ['Mana com destino certo: "gaste esta mana só para…"', () => {
    whole('Ancient Ziggurat', 'Giada, Font of Hope', 'Castle Garenbrig', 'Delighted Halfling', 'Eldrazi Temple', 'Jeweled Lotus', 'Cavern of Souls');
    const tap = (name: string, color: 'W' | 'U' | 'B' | 'R' | 'G' | 'C', me = {}, extra: Partial<ArenaPermanent> = {}) =>
      duel.arenaTapMana(table([on('m', name, 'PLAYER', extra)], [], { ...DECK, manaPool: NO_MANA, ...me }), 'PLAYER', 'm', color);
    const casts = (s: ArenaDuelState, name: string, target?: Parameters<typeof tryCast>[2]) => tryCast(s, name, target).stack.length;
    // Zigurate: {R} paga criatura, não o Choque.
    const zig = tap('Ancient Ziggurat', 'R');
    assert.deepEqual([zig.seats.PLAYER.manaPool.R, casts(zig, 'shock', face('AI_1'))], [1, 0]);
    assert.equal(casts(tap('Ancient Ziggurat', 'G'), 'Elvish Mystic'), 1);
    // Mana livre junto: só ela paga a outra mágica, e a marcada continua lá.
    const both = tap('Ancient Ziggurat', 'G', { manaPool: { ...NO_MANA, R: 1 } });
    const shocked = tryCast(both, 'shock', face('AI_1'));
    assert.deepEqual([shocked.stack.length, casts(resolve(shocked), 'Elvish Mystic'), casts(resolve(shocked), "Archdruid's Charm")], [1, 1, 0]);
    // Halfling: lendária, e a mágica não pode ser anulada.
    const lead = tryCast(tap('Delighted Halfling', 'G', { manaPool: { ...NO_MANA, C: 2, W: 1 } }), 'Kutzil, Malamet Exemplar');
    assert.deepEqual([lead.stack.length, duel.isStackItemCounterable(lead, lead.stack[0])], [1, false], lead.log.at(-1));
    const plain = tryCast(table([], [], DECK), 'Kutzil, Malamet Exemplar');
    assert.equal(duel.isStackItemCounterable(plain, plain.stack[0]), true);
    // Templo: duas para Eldrazi incolor; para o resto, uma.
    const temple = tap('Eldrazi Temple', 'C');
    assert.deepEqual([temple.seats.PLAYER.manaPool.C, casts(temple, 'Champion\'s Helm'), casts(tap('Eldrazi Temple', 'C'), 'Jeweled Lotus')], [2, 0, 1]);
    // Castelo: seis verdes, só para criatura (ou habilidade de criatura).
    const castle = resolve(use(table([on('m', 'Castle Garenbrig')], [], { ...DECK, manaPool: { ...NO_MANA, G: 4 } }), 'm', 'Castle Garenbrig'));
    assert.deepEqual([castle.seats.PLAYER.manaPool.G, casts(castle, "Archdruid's Charm"), casts(castle, 'Elvish Mystic')], [6, 0, 1], castle.log.slice(-3).join(' | '));
    // Lótus: três de uma cor, só para o comandante.
    const lotus = settle(use(table([on('m', 'Jeweled Lotus')], [], { ...DECK, manaPool: NO_MANA, commanderCardId: id('Kutzil, Malamet Exemplar') }), 'm', 'Jeweled Lotus'));
    const made = Object.values(lotus.seats.PLAYER.manaPool).filter((n) => typeof n === 'number').reduce((a, b) => a + b, 0);
    assert.deepEqual([made, casts(lotus, 'Champion\'s Helm')], [3, 0], lotus.log.slice(-3).join(' | '));
    // Caverna: criatura do tipo escolhido.
    const cave = (type: string) => casts(tap('Cavern of Souls', 'G', {}, { chosenType: type }), 'Elvish Mystic');
    assert.deepEqual([cave('Elf'), cave('Goblin')], [1, 0]);
    // O rival só conta com ela para o que serve: um Zigurate não ajuda a Aura.
    const his = (name: string) => rival(table([on('t', 'serra-angel')], [on('z', 'Ancient Ziggurat', 'AI_1'), ...lands('forest', 1, 'AI_1')], { ...DECK, life: 40 }, DECK), name);
    assert.deepEqual([has(his("Kenrith's Transformation"), "Kenrith's Transformation", 'AI_1'), has(his('Goblin Piker'), 'Goblin Piker', 'AI_1')], [0, 1]);
    const elf = rival(table([], [on('z', 'Ancient Ziggurat', 'AI_1')], { ...DECK, life: 40 }, DECK), 'Elvish Mystic');
    assert.equal(has(elf, 'Elvish Mystic', 'AI_1'), 1);
  }],
  ["Innkeeper's Talent e o rival com as cartas novas", () => {
    whole("Innkeeper's Talent");
    const his = rival(table([], [on('x', 'serra-angel', 'AI_1'), on('y', LION, 'AI_1'), ...lands('plains', 7, 'AI_1')], { ...DECK, life: 40 }, { ...DECK, life: 20 }), 'Approach of the Second Sun');
    assert.equal(his.seats.AI_1.life, 27);
    const paths = rival(table([], [...lands('forest', 4, 'AI_1')], DECK, { deck: Array.from({ length: 30 }, () => 'forest') }), 'Tempt with Discovery');
    assert.ok(has(paths, 'forest', 'AI_1') >= 5, paths.log.slice(-5).join(' | '));
  }],
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`); }
}
if (bad) process.exit(1);
