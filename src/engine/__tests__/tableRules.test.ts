// Regras que uma carta impõe à mesa inteira: cada carta real, com o texto oficial, faz o que diz.
import assert from 'node:assert/strict';
import raw from './helpers/tableCards.json';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, ArenaSeatState, ArenaTarget, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities, permanentAbilities } from '../activatedAbilities';
import { getCardScripts } from '../cardScripts';
import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards } from '../dynamicCards';
import { compileScryfallCard, type ScryfallCardRaw } from '../scryfallCard';
import { isPlaneswalkerCard } from '../officialMtgRules';
import { fireScriptEvents } from '../scriptRunner';
import { refreshStatics } from '../statics';
import { getUnplayedText } from '../unplayedText';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

const IDS = new Map<string, string>();
for (const card of raw as unknown as ScryfallCardRaw[]) {
  const rec = compileScryfallCard(card)!;
  registerDynamicCards([rec], false);
  IDS.set(card.name, rec.card.id);
}
const id = (name: string) => {
  const found = IDS.get(name) ?? (CARDS_BY_ID.has(name) ? name : undefined);
  assert.ok(found, `carta fora do teste: ${name}`);
  return found;
};
const LION = 'elite-vanguard'; // 2/1 branca
const on = (key: string, name: string, seat: SeatId = 'PLAYER', extra: Partial<ArenaPermanent> = {}) => perm(key, id(name), seat, extra);
const table = (mine: ArenaPermanent[], theirs: ArenaPermanent[] = [], me: Partial<ArenaSeatState> = {}, foe: Partial<ArenaSeatState> = {}) =>
  refreshStatics(scene({ battlefield: mine, manaPool: LOTS, ...me }, { battlefield: theirs, manaPool: LOTS, ...foe }));
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);
const tryCast = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => {
  const handId = `${id(name)}#h${s.nextInstanceSeq}`;
  const ready = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], hand: [...s.seats[seat].hand, handId] } } };
  return duel.arenaPushSpellToStack(ready, seat, handId, target);
};
const cast = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => {
  const next = tryCast(s, name, target, seat);
  assert.ok(next.stack.length > s.stack.length, `${name} não foi conjurada: ${next.log.at(-1)}`);
  return next;
};
const refused = (s: ArenaDuelState, name: string, seat: SeatId, target?: ArenaTarget) => {
  const next = tryCast(s, name, target, seat);
  assert.equal(next.stack.length, s.stack.length, `${name} devia ser recusada`);
  assert.ok(duel.arenaTowerCastBlock(s, seat, CARDS_BY_ID.get(id(name))!), 'sem explicação para o jogador');
};
function resolve(start: ArenaDuelState): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 80 && s.stack.length > 0 && !s.winnerTeam; i += 1) {
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    s = choice ? duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets[0]) : duel.arenaResolveTopOfStack(s);
  }
  return s;
}
const play = (s: ArenaDuelState, name: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') => resolve(cast(s, name, target, seat));
const hand = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => ({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: names.map((n, i) => `${id(n)}#x${i}`) } } });

const tests: Array<[string, () => void]> = [
  ['Nenhuma destas regras aparece como "não funciona"', () => {
    for (const [name, slug] of IDS) {
      const left = getUnplayedText(CARDS_BY_ID.get(slug)!).filter((l) => !/until your next turn|you may reveal an artifact card|other than|Atraxa|riot|opponent's|Liesa|nontoken creature|damage can't be prevented|becomes an artifact|you have one or fewer/i.test(l));
      assert.deepEqual(left, [], name);
    }
  }],
  ['High Noon: uma mágica por turno para cada jogador', () => {
    const s = play(table([on('n', 'High Noon')]), 'shock', face('AI_1'));
    refused(s, 'shock', 'PLAYER', face('AI_1'));
    cast(s, 'shock', face('PLAYER'), 'AI_1');
  }],
  ['Deafening Silence só conta o que não é criatura', () => {
    let s = play(table([on('n', 'Deafening Silence')]), 'shock', face('AI_1'));
    refused(s, 'shock', 'PLAYER', face('AI_1'));
    s = play(s, LION);
    play(s, LION);
  }],
  ['Voice of Victory e Grand Abolisher: o oponente não conjura no meu turno, mas conjura no dele', () => {
    for (const name of ['Voice of Victory', 'Grand Abolisher']) {
      const s = table([on('n', name)]);
      refused(s, 'shock', 'AI_1', face('PLAYER'));
      cast({ ...s, activeSeatId: 'AI_1' }, 'shock', face('PLAYER'), 'AI_1');
      cast(s, 'shock', face('AI_1'));
    }
  }],
  ['Teferi: o oponente só conjura quando poderia conjurar um feitiço', () => {
    const s = table([on('n', 'Teferi, Time Raveler', 'PLAYER', { counters: { ...perm('x', LION, 'PLAYER').counters, loyalty: 4 } })]);
    refused(s, 'shock', 'AI_1', face('PLAYER'));
    cast({ ...s, activeSeatId: 'AI_1', phase: 'MAIN_1' }, 'shock', face('PLAYER'), 'AI_1');
  }],
  ['Gaddock Teeg: nada de não-criatura com custo 4 ou mais', () => {
    const s = table([on('n', 'Gaddock Teeg')]);
    refused(s, 'Doubling Season', 'PLAYER');
    cast(s, 'shock', face('AI_1'));
  }],
  ['Rhythm of the Wild: criatura minha não é anulada, mágica comum é', () => {
    const s = table([on('n', 'Rhythm of the Wild')]);
    assert.equal(duel.isStackItemCounterable(s, cast(s, LION).stack[0]), false);
    assert.equal(duel.isStackItemCounterable(s, cast(s, 'shock', face('AI_1')).stack[0]), true);
  }],
  ['Torpor Orb: a entrada de criatura não desencadeia nada', () => {
    const with_ = (orb: boolean) => play(table(orb ? [on('n', 'Torpor Orb')] : []), 'Quantum Riddler').seats.PLAYER.hand.length;
    assert.equal(with_(false), 1);
    assert.equal(with_(true), 0);
  }],
  ['Clarion Conqueror trava as habilidades; Karn só as dos artefatos do oponente', () => {
    const s = table([on('n', 'Clarion Conqueror'), on('e', 'Llanowar Elves')]);
    assert.equal(duel.arenaCanTapMana(s, get(s, 'e')!), false);
    const k = table([on('n', 'Karn, the Great Creator'), on('m', 'sol-ring')], [on('t', 'sol-ring', 'AI_1')]);
    assert.equal(duel.arenaCanTapMana(k, get(k, 'm')!), true);
    assert.equal(duel.arenaCanTapMana(k, get(k, 't')!), false);
  }],
  ['Authority of the Consuls: a criatura do oponente entra virada; a minha, não', () => {
    let s = table([on('n', 'Authority of the Consuls')]);
    s = play({ ...s, activeSeatId: 'AI_1' }, LION, undefined, 'AI_1');
    assert.equal(s.seats.AI_1.battlefield[0].tapped, true);
    assert.equal(s.seats.PLAYER.life, 21);
    s = play({ ...s, activeSeatId: 'PLAYER' }, LION);
    assert.equal(s.seats.PLAYER.battlefield[1].tapped, false);
  }],
  ['Rest in Peace: quem morreria e a mágica usada vão para o exílio, sem gatilho de morte', () => {
    const s = play(table([on('n', 'Rest in Peace')], [on('a', LION, 'AI_1')], { graveyard: [LION] }), 'shock', at('AI_1', 'a'));
    assert.deepEqual([s.seats.AI_1.graveyard, s.seats.AI_1.exile], [[], [LION]]);
    assert.deepEqual(s.seats.PLAYER.graveyard, [LION], 'o que já estava lá só sai com o efeito de entrada');
    assert.ok(s.seats.PLAYER.exile.includes('shock'));
    assert.equal(s.turnFlags.creatureDeaths ?? 0, 0);
  }],
  ['Leyline of the Void: só o cemitério do oponente; na mão inicial começa em campo', () => {
    let s = play(table([on('n', 'Leyline of the Void'), on('b', LION)], [on('a', LION, 'AI_1')]), 'shock', at('AI_1', 'a'));
    assert.deepEqual(s.seats.AI_1.exile, [LION]);
    s = duel.killArenaCreature(s, 'PLAYER', 'b', 'teste');
    assert.ok(s.seats.PLAYER.graveyard.includes(LION));
    const start = duel.beginWithLeylines(hand(table([]), 'Leyline of the Void', LION), 'PLAYER');
    assert.equal(start.seats.PLAYER.battlefield.length, 1);
    assert.equal(start.seats.PLAYER.hand.length, 1);
  }],
  ['Liesa: a criatura do oponente que morreria é exilada', () => {
    const s = play(table([on('n', 'Liesa, Forgotten Archangel')], [on('a', LION, 'AI_1')]), 'shock', at('AI_1', 'a'));
    assert.deepEqual(s.seats.AI_1.exile, [LION]);
  }],
  ['Vida: Sunspine Lynx impede, Angel of Vitality soma 1, Bloodletter dobra a perda só no meu turno', () => {
    const gain = (s: ArenaDuelState) => duel.applyHpDelta(s, 'PLAYER', 3, 'teste').seats.PLAYER.life;
    assert.equal(gain(table([on('n', 'Sunspine Lynx')])), 20);
    assert.equal(gain(table([on('n', 'Angel of Vitality')])), 24);
    const s = table([on('n', 'Bloodletter of Aclazotz')]);
    assert.equal(duel.applyHpDelta(s, 'AI_1', -3, 'teste').seats.AI_1.life, 14);
    assert.equal(duel.applyHpDelta({ ...s, activeSeatId: 'AI_1' }, 'AI_1', -3, 'teste').seats.AI_1.life, 17);
  }],
  ['Dano: Twinflame Tyrant dobra, Gisela dobra e corta pela metade, Fated Firepower soma os marcadores', () => {
    assert.equal(play(table([on('n', 'Twinflame Tyrant')]), 'shock', face('AI_1')).seats.AI_1.life, 16);
    const g = table([on('n', 'Gisela, Blade of Goldnight')]);
    assert.equal(play(g, 'shock', face('AI_1')).seats.AI_1.life, 16);
    assert.equal(play({ ...g, activeSeatId: 'AI_1' }, 'shock', face('PLAYER'), 'AI_1').seats.PLAYER.life, 19);
    const f = table([on('n', 'Fated Firepower', 'PLAYER', { counters: { ...perm('x', LION, 'PLAYER').counters, charge: 3 } })]);
    assert.equal(play(f, 'shock', face('AI_1')).seats.AI_1.life, 15);
    // Combate também conta.
    let c = table([on('n', 'Twinflame Tyrant'), on('l', LION)]);
    c = duel.arenaDeclareAttackers({ ...c, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['l'], 'AI_1');
    assert.equal(resolve(duel.arenaResolveCombat(duel.arenaAssignBlockers(c, []))).seats.AI_1.life, 16);
  }],
  ['Marcadores: Hardened Scales soma 1, Doubling Season dobra e o planeswalker entra com o dobro', () => {
    const put = (...names: string[]) => {
      const s = table([on('l', LION), ...names.map((n, i) => on(`n${i}`, n))]);
      return get(duel.addCounterToPermanent(s, 'PLAYER', 'l', { plusOne: 1 }), 'l')!.counters.plusOne;
    };
    assert.deepEqual([put(), put('Hardened Scales'), put('Doubling Season'), put('Hardened Scales', 'Doubling Season')], [1, 2, 2, 4]);
    const s = play(table([on('n', 'Doubling Season')]), 'Teferi, Time Raveler');
    assert.equal(s.seats.PLAYER.battlefield[1].counters.loyalty, 8);
    const less = duel.addCounterToPermanent(table([on('n', 'Doubling Season'), on('l', LION, 'PLAYER', { counters: { ...perm('x', LION, 'PLAYER').counters, plusOne: 3 } })]), 'PLAYER', 'l', { plusOne: -1 });
    assert.equal(get(less, 'l')!.counters.plusOne, 2);
  }],
  ['Terrenos: Chromatic Lantern, Yavimaya e Blood Moon mudam a mana que saem', () => {
    const colors = (s: ArenaDuelState, key: string) => duel.manaColorsOf(s, get(s, key)!).join('');
    assert.equal(colors(table([on('n', 'Chromatic Lantern'), on('m', 'mountain')]), 'm').length, 5);
    assert.equal(colors(table([on('n', 'Yavimaya, Cradle of Growth'), on('m', 'mountain')]), 'm'), 'RG');
    assert.equal(colors(table([on('n', 'Blood Moon'), on('m', 'Choked Estuary'), on('f', 'forest')]), 'm'), 'R');
    assert.equal(colors(table([on('n', 'Blood Moon'), on('f', 'forest')]), 'f'), 'G');
    const s = table([on('n', 'Chromatic Lantern'), on('m', 'mountain')], [], { manaPool: NO_MANA });
    assert.equal(duel.arenaTapMana(s, 'PLAYER', 'm', 'U').seats.PLAYER.manaPool.U, 1);
    assert.ok(duel.matchesPermFilter(table([on('n', 'Yavimaya, Cradle of Growth'), on('m', 'mountain')]), 'PLAYER', on('m', 'mountain'), { types: [], subtypes: ['Forest'] }));
  }],
  ['Tyvar Kell: meus Elfos também geram {B}, com o enjoo de invocação valendo', () => {
    const s = table([on('n', 'Tyvar Kell'), on('e', 'Llanowar Elves'), on('w', 'Llanowar Elves', 'PLAYER', { summoningSickness: true })]);
    assert.deepEqual([...duel.manaColorsOf(s, get(s, 'e')!)].sort(), ['B', 'G']);
    assert.equal(duel.arenaCanTapMana(s, get(s, 'w')!), false);
  }],
  ['Criaturas de mana: Priest of Titania conta Elfos, Canopy Tactician dá três, Deep Shadow machuca', () => {
    const made = (key: string, ...cards: ArenaPermanent[]) => duel.arenaTapMana(table(cards, [on('x', 'Llanowar Elves', 'AI_1')], { manaPool: NO_MANA }), 'PLAYER', key);
    assert.equal(made('p', on('p', 'Priest of Titania'), on('e', 'Llanowar Elves')).seats.PLAYER.manaPool.G, 3);
    assert.equal(made('p', on('p', 'Canopy Tactician')).seats.PLAYER.manaPool.G, 3);
    const hurt = made('p', on('p', 'Elves of Deep Shadow'));
    assert.deepEqual([hurt.seats.PLAYER.manaPool.B, hurt.seats.PLAYER.life], [1, 19]);
    // O pagamento automático conta com toda essa mana.
    const s = hand(table([on('p', 'Canopy Tactician')], [], { manaPool: NO_MANA }), LION);
    assert.equal(auto.planSmartAutoTap(s, 'PLAYER', { ...CARDS_BY_ID.get(LION)!, manaCost: '{2}{G}' }).tapPermanentIds.length, 1);
  }],
  ['Icetill Explorer: terreno do cemitério, dentro do limite do turno', () => {
    let s: ArenaDuelState = { ...table([on('n', 'Icetill Explorer')], [], { graveyard: ['forest', LION, 'mountain', 'forest'] }), phase: 'MAIN_1' };
    assert.equal(duel.arenaPlayYardLand(s, 'PLAYER', LION), s);
    for (const land of ['forest', 'mountain']) {
      assert.ok(duel.canPlayYardLand(s, 'PLAYER', land));
      s = resolve(duel.arenaPlayYardLand(s, 'PLAYER', land));
    }
    assert.equal(s.seats.PLAYER.battlefield.length, 3);
    assert.equal(duel.canPlayYardLand(s, 'PLAYER', 'forest'), false);
    const none: ArenaDuelState = { ...table([], [], { graveyard: ['forest'] }), phase: 'MAIN_1' };
    assert.equal(duel.arenaPlayYardLand(none, 'PLAYER', 'forest'), none);
  }],
  ['Choked Estuary: desvirada só mostrando Ilha ou Pântano', () => {
    const enters = (other: string) => {
      const s = hand({ ...table([]), phase: 'MAIN_1' }, 'Choked Estuary', other);
      return duel.arenaPlayLand(s, 'PLAYER', s.seats.PLAYER.hand[0]).seats.PLAYER.battlefield[0].tapped;
    };
    assert.deepEqual([enters('island'), enters('forest')], [false, true]);
  }],
  ['Sobrecarga: Cyclonic Rift devolve tudo do oponente e volta a ser a carta normal no cemitério', () => {
    const s = hand(table([on('m', LION)], [on('a', LION, 'AI_1'), on('b', 'sol-ring', 'AI_1'), on('c', 'forest', 'AI_1')]), 'Cyclonic Rift');
    const handId = s.seats.PLAYER.hand[0];
    const wide = duel.getHandPlays(s, 'PLAYER', handId).find((p) => p.kind === 'OVERLOAD')!;
    assert.equal(wide.cost, '{6}{U}');
    const done = resolve(duel.arenaUseHandPlay(s, 'PLAYER', handId, wide));
    assert.deepEqual(done.seats.AI_1.battlefield.map((p) => p.instanceId), ['c']);
    assert.equal(done.seats.PLAYER.battlefield.length, 1);
    assert.deepEqual(done.seats.PLAYER.graveyard, [id('Cyclonic Rift')]);
  }],
  ['Sobrecarga: Damn destrói todas as criaturas', () => {
    const s = hand(table([on('m', LION)], [on('a', LION, 'AI_1')]), 'Damn');
    const wide = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => p.kind === 'OVERLOAD')!;
    const done = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], wide));
    assert.equal(done.seats.AI_1.battlefield.length + done.seats.PLAYER.battlefield.length, 0);
  }],
  ['Dobra: Quantum Riddler sai no fim do turno e pode ser conjurada do exílio', () => {
    let s = hand({ ...table([]), phase: 'MAIN_1' }, 'Quantum Riddler');
    const warp = duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).find((p) => p.kind === 'WARP')!;
    s = resolve(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], warp));
    assert.equal(s.seats.PLAYER.battlefield.length, 1);
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(s.seats.PLAYER.battlefield.length, 0);
    assert.deepEqual(s.seats.PLAYER.adventureReady, [id('Quantum Riddler')]);
    const back: ArenaDuelState = { ...s, activeSeatId: 'PLAYER', phase: 'MAIN_1', stack: [], seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS } } };
    const again = resolve(duel.arenaCastAdventurer(back, 'PLAYER', id('Quantum Riddler')));
    assert.equal(again.seats.PLAYER.battlefield[0].leavesAtEndStep, undefined);
  }],
  ['Gatilhos a mais: Annie repete os das lendárias', () => {
    const drawn = (annie: boolean) => {
      const s = table([on('t', 'isperia-supreme-judge'), ...(annie ? [on('n', 'Annie Joins Up')] : [])], [on('a', LION, 'AI_1')]);
      return resolve(duel.arenaDeclareAttackers({ ...s, activeSeatId: 'AI_1', phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'PLAYER')).seats.PLAYER.hand.length;
    };
    if (!CARDS_BY_ID.has('sf_isperia-supreme-judge')) return;
    IDS.set('isperia-supreme-judge', 'sf_isperia-supreme-judge');
    assert.deepEqual([drawn(false), drawn(true)], [1, 2]);
  }],
  ['Gatilhos a mais: Veyran nas mágicas, Isshin nos ataques', () => {
    IDS.set('tura', 'sf_tura-kennerud-skyknight');
    IDS.set('geist', 'sf_geist-of-saint-traft');
    const tokens = (s: ArenaDuelState) => s.seats.PLAYER.battlefield.filter((p) => p.isToken).length;
    assert.equal(tokens(play(table([on('t', 'tura'), on('n', 'Veyran, Voice of Duality')]), 'shock', face('AI_1'))), 2);
    const s = table([on('t', 'geist'), on('n', 'Isshin, Two Heavens as One')]);
    assert.equal(tokens(resolve(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['t'], 'AI_1'))), 2);
  }],
  ['Ajani entra como criatura 2/1 com a ficha e vira planeswalker quando outro Gato morre', () => {
    let s = play(table([]), 'Ajani, Nacatl Pariah // Ajani, Nacatl Avenger');
    const [ajani, cat] = s.seats.PLAYER.battlefield;
    assert.equal(ajani.isTransformed ?? false, false);
    assert.equal(duel.arenaGetEffectiveStats(s, ajani).power, 1);
    s = resolve(fireScriptEvents(duel.killArenaCreature(s, 'PLAYER', cat.instanceId, 'teste')));
    s = duel.arenaResolveHandReveal(s, 0);
    const back = s.seats.PLAYER.battlefield[0];
    assert.ok(back && isPlaneswalkerCard(duel.getArenaPermanentCardDef(back)!), 'Ajani não virou');
    assert.equal(back.counters.loyalty, 3);
  }],
  ['Saga de Urza: a habilidade vem no capítulo II e a ficha cresce com os artefatos', () => {
    const saga = CARDS_BY_ID.get(id("Urza's Saga"))!;
    const at1 = on('u', "Urza's Saga", 'PLAYER', { counters: { plusOne: 0, minusOne: 0, charge: 1, stun: 0, loyalty: 0, shield: 0 } as ArenaPermanent['counters'] });
    const at2 = { ...at1, counters: { ...at1.counters, charge: 2 } };
    assert.equal(permanentAbilities(saga, at1).length, 0);
    const [make] = permanentAbilities(saga, at2);
    const s = resolve(duel.arenaActivateCardAbility(table([at2, on('r', 'sol-ring')]), 'PLAYER', 'u', make.id));
    const token = s.seats.PLAYER.battlefield.find((p) => p.isToken)!;
    assert.equal(duel.arenaGetEffectiveStats(s, token).power, 2);
    assert.ok(duel.manaColorsOf(s, at1).includes('C'));
    assert.deepEqual(getCardScripts(saga).chapters[2].script?.ops[0].op, 'MOVE_CARD');
    assert.deepEqual(['sol-ring', LION].map((c) => duel.matchesCardFilter(id(c), { types: ['artifact'], subtypes: [], costs: ['{0}', '{1}'] })), [true, false]);
  }],
  ['Ragavan: Tesouro e a carta do topo do oponente, só para conjurar', () => {
    const base = table([on('r', 'Ragavan, Nimble Pilferer')], [], {}, { deck: ['shock', LION, 'forest'] });
    const s = resolve(duel.arenaResolveCombat(duel.arenaDeclareAttackers({ ...base, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['r'], 'AI_1')));
    assert.ok(s.seats.PLAYER.battlefield.some((p) => p.isToken));
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.equal(s.seats.AI_1.deck.length, 2);
  }],
  ['Orcish Bowmasters: não conta a compra da etapa de compra, conta as outras', () => {
    const base = table([on('b', 'Orcish Bowmasters')], [], { hand: [] }, { deck: ['forest', 'forest', 'forest', 'forest', 'forest'] });
    const own = resolve(duel.arenaPassTurn(base));
    assert.equal(own.activeSeatId, 'AI_1');
    assert.equal(own.seats.PLAYER.battlefield.length, 1);
    const s = resolve(fireScriptEvents(duel.drawCards(base, 'AI_1', 1)));
    const army = s.seats.PLAYER.battlefield.find((p) => p.isArmy);
    assert.equal(army?.tokenSubtype, 'Orc Army');
  }],
  ['Tamiyo vira planeswalker na terceira carta do turno', () => {
    const base = table([on('t', 'Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar')], [], { deck: ['forest', 'forest', 'forest', 'forest'] });
    const two = resolve(fireScriptEvents(duel.drawCards(base, 'PLAYER', 2)));
    assert.ok(!isPlaneswalkerCard(duel.getArenaPermanentCardDef(two.seats.PLAYER.battlefield[0])!));
    const three = resolve(fireScriptEvents(duel.drawCards(two, 'PLAYER', 1)));
    assert.ok(isPlaneswalkerCard(duel.getArenaPermanentCardDef(three.seats.PLAYER.battlefield[0])!));
    assert.equal(three.seats.PLAYER.battlefield[0].counters.loyalty, 2);
  }],
  ['Atraxa: uma carta de cada tipo, o resto no fundo', () => {
    const deck = ['forest', 'forest', LION, LION, 'shock', 'sol-ring', 'forest', 'shock', LION, 'forest', 'swamp'];
    let s = play(table([], [], { deck, hand: [] }), 'Atraxa, Grand Unifier');
    for (let i = 0; i < 12 && s.pendingHandReveal; i += 1) s = duel.arenaResolveHandReveal(s, 0);
    assert.equal(s.seats.PLAYER.hand.length, 4);
    assert.equal(s.seats.PLAYER.deck.length, 7);
    assert.equal(s.seats.PLAYER.deck[0], 'swamp');
  }],
  ['Cálice do Vácuo anula mágicas de valor igual aos marcadores, inclusive as minhas', () => {
    const cup = (n: number) => { const p = on('c', 'Chalice of the Void'); return { ...p, counters: { ...p.counters, charge: n } }; };
    assert.equal(play(table([cup(1)]), 'shock', face('AI_1')).seats.AI_1.life, play(table([]), LION).seats.AI_1.life);
    assert.ok(play(table([cup(2)]), 'shock', face('AI_1')).seats.AI_1.life < play(table([cup(1)]), 'shock', face('AI_1')).seats.AI_1.life);
  }],
  ['Weapons Manufacturing: a ficha Munitions não é criatura e causa 2 de dano ao sair', () => {
    const s = play(table([on('w', 'Weapons Manufacturing')]), 'sol-ring');
    const made = s.seats.PLAYER.battlefield.filter((p) => p.isToken);
    assert.equal(made.length, 1);
    assert.ok(!duel.isPermanentCurrentlyCreature(s, made[0]));
    assert.ok(!s.log.some((l) => /alvo válido|ainda não é executado/.test(l)), s.log.at(-1));
    const gone = resolve(fireScriptEvents(duel.destroyPermanent({ ...s, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, battlefield: [] } } }, 'PLAYER', made[0].instanceId, 'teste')));
    assert.equal(gone.seats.PLAYER.battlefield.filter((p) => p.isToken).length, 0);
    assert.equal(s.seats.AI_1.life + s.seats.PLAYER.life - gone.seats.AI_1.life - gone.seats.PLAYER.life, 2);
  }],
  ['Wondrous Wasp: vira a criatura, que fica sem habilidades enquanto a Vespa estiver no campo', () => {
    const base = table([], [on('f', 'serra-angel')]);
    let s = duel.arenaResolveTopOfStack(cast(base, 'The Wondrous Wasp'));
    const ask = duel.getTriggerTargetChoice(s, 'PLAYER')!;
    assert.ok(ask.optional);
    s = resolve(duel.arenaChooseTriggerTarget(s, ask.itemId, at('AI_1', 'f')));
    const angel = get(s, 'f')!;
    assert.ok(angel.tapped);
    assert.ok(!duel.arenaHasKeyword(angel, 'flying'));
    assert.ok(!duel.getEffectiveArenaKeywords(angel).includes('Flying'));
    const wasp = s.seats.PLAYER.battlefield[0];
    const later = duel.runStateBasedActions(duel.arenaPassTurn(s));
    assert.ok(!duel.arenaHasKeyword(get(later, 'f')!, 'flying'), 'não acaba com o turno');
    const back = duel.runStateBasedActions(duel.destroyPermanent(s, 'PLAYER', wasp.instanceId, 'teste'));
    assert.ok(duel.arenaHasKeyword(get(back, 'f')!, 'flying'));
  }],
  ['Quem perde todas as habilidades não dispara gatilho nem usa habilidade', () => {
    const quiet = { silenced: [{ while: 'TURN', keywords: [] }] };
    const s = play(table([on('w', 'Weapons Manufacturing', 'PLAYER', quiet)]), 'sol-ring');
    assert.ok(!s.seats.PLAYER.battlefield.some((p) => p.isToken));
    assert.equal(duel.arenaCanTapMana(s, on('r', 'sol-ring', 'PLAYER', quiet)), false);
  }],
  ['Thor: exila do cemitério e deixa jogar até o fim do próximo turno', () => {
    const s = play(table([], [], { graveyard: ['forest', 'shock'], hand: [] }), 'Thor, God of Thunder');
    assert.deepEqual(s.seats.PLAYER.graveyard, ['forest']);
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.ok(s.seats.PLAYER.hand[0].startsWith('shock#impulse_keep2_'));
    const none = play(table([], [], { graveyard: ['forest'], hand: [] }), 'Thor, God of Thunder');
    assert.equal(none.seats.PLAYER.hand.length, 0);
  }],
  ['O Anel: cada tentação dá mais um poder ao Portador', () => {
    let s = table([perm('a', LION, 'PLAYER')], [on('x', 'serra-angel'), perm('z', LION, 'AI_1')]);
    s = play(s, 'One Ring to Rule Them All');
    assert.equal(s.seats.PLAYER.ring?.bearerId, 'a');
    assert.equal(s.seats.AI_1.graveyard.length, 2, 'cada jogador tritura o poder do Portador');
    assert.ok(duel.isRingBearer(s, get(s, 'a')!));
    assert.ok(!duel.arenaCanBlock(get(s, 'x')!, get(s, 'a')!, s), 'poder maior não bloqueia');
    assert.ok(duel.arenaCanBlock(get(s, 'z')!, get(s, 'a')!, s));
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', get(s, 'a')!, { types: [], subtypes: [], legendary: true }));
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: [] } } };
    for (let i = 0; i < 3; i += 1) {
      s = play(s, 'In the Darkness Bind Them');
      assert.ok(s.pendingHandReveal, 'pergunta quem é o Portador');
      s = resolve(duel.arenaResolveHandReveal(s, 0));
    }
    assert.equal(s.seats.PLAYER.ring?.level, 4);
    assert.equal(s.seats.PLAYER.emblems?.length, 3);
  }],
  ['O Portador no nível 4: compra e descarta ao atacar, e cada oponente perde 3', () => {
    let s = table([perm('a', LION, 'PLAYER')], [], { hand: [] });
    for (let i = 0; i < 4; i += 1) s = play({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: s.seats.PLAYER.battlefield.filter((p) => p.instanceId === 'a') } } }, 'One Ring to Rule Them All');
    const yard = s.seats.PLAYER.graveyard.length;
    const life = s.seats.AI_1.life;
    let f = resolve(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'AI_1'));
    for (let i = 0; i < 6 && f.pendingHandReveal; i += 1) f = resolve(duel.arenaResolveHandReveal(f, 0));
    assert.equal(f.seats.PLAYER.graveyard.length, yard + 1);
    f = resolve(duel.arenaResolveCombat(f));
    assert.equal(f.seats.AI_1.life, life - 2 - 3);
  }],
  ['One Ring to Rule Them All: só as não lendárias morrem, e cada um perde pelo próprio cemitério', () => {
    const at2 = { counters: { ...perm('x', LION, 'PLAYER').counters, charge: 1 } };
    const base = table([perm('a', LION, 'PLAYER'), perm('b', LION, 'PLAYER'), on('s', 'One Ring to Rule Them All', 'PLAYER', at2)], [perm('z', LION, 'AI_1')]);
    const ring = { ...base, activeSeatId: 'AI_1' as SeatId, seats: { ...base.seats, PLAYER: { ...base.seats.PLAYER, ring: { level: 1, bearerId: 'a' } } } };
    const s = resolve(duel.arenaPassTurn(ring));
    assert.ok(get(s, 'a'), 'o Portador é lendário');
    assert.ok(!get(s, 'b') && !get(s, 'z'));
    const life = s.seats.AI_1.life;
    const last = resolve(duel.arenaPassTurn({ ...s, activeSeatId: 'AI_1' }));
    assert.equal(last.seats.AI_1.life, life - 1);
    assert.ok(!get(last, 's'), 'a saga acabou');
  }],
  ['Nas Trevas Amarrá-los IV: toma uma criatura do oponente até o fim do turno', () => {
    const at4 = { counters: { ...perm('x', LION, 'PLAYER').counters, charge: 3 } };
    let s: ArenaDuelState = { ...table([on('s', 'In the Darkness Bind Them', 'PLAYER', at4)], [perm('z', LION, 'AI_1', { tapped: true })]), activeSeatId: 'AI_1' };
    s = resolve(duel.arenaPassTurn(s));
    const taken = s.seats.PLAYER.battlefield.find((p) => p.instanceId === 'z');
    assert.ok(taken && !taken.tapped && duel.arenaHasKeyword(taken, 'haste'));
    const end = duel.arenaPassTurn(s);
    assert.ok(end.seats.AI_1.battlefield.some((p) => p.instanceId === 'z'), 'volta no fim do turno');
    assert.equal(end.seats.PLAYER.ring?.bearerId, undefined);
  }],
  ['Kyoshi II: o terreno vira criatura, também é Ilha, e volta virado quando morre', () => {
    const at2 = { counters: { ...perm('x', LION, 'PLAYER').counters, charge: 1 } };
    const base = table([on('s', 'The Legend of Kyoshi // Avatar Kyoshi', 'PLAYER', at2), perm('l', 'forest', 'PLAYER')], [], { hand: ['shock', 'shock'], deck: ['swamp', 'swamp', 'swamp'] });
    const s = resolve(duel.arenaPassTurn({ ...base, activeSeatId: 'AI_1' }));
    const land = get(s, 'l')!;
    assert.deepEqual(duel.arenaGetEffectiveStats(s, land), { power: 3, toughness: 3 });
    assert.ok(duel.isPermanentCurrentlyCreature(s, land) && duel.arenaHasKeyword(land, 'haste'));
    assert.deepEqual([...duel.manaColorsOf(s, land)].sort(), ['G', 'U']);
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', land, { types: [], subtypes: ['Island'] }));
    for (const exile of [false, true]) {
      const dead = duel.destroyPermanent(s, 'PLAYER', 'l', 'teste', exile);
      const back = dead.seats.PLAYER.battlefield.find((p) => p.cardId.startsWith('forest'));
      assert.ok(back?.tapped && !duel.isPermanentCurrentlyCreature(dead, back));
      assert.ok(!dead.seats.PLAYER.graveyard.includes('forest') && !dead.seats.PLAYER.exile.includes('forest'));
    }
  }],
  ['Boas-vindas ao...: o artefato vira Muralha enquanto eu tiver a saga', () => {
    const s = play(table([], [perm('r', 'sol-ring', 'AI_1')]), 'Welcome to . . . // Jurassic Park');
    const wall = get(s, 'r')!;
    assert.ok(duel.isPermanentCurrentlyCreature(s, wall) && duel.arenaHasKeyword(wall, 'defender'));
    assert.deepEqual(duel.arenaGetEffectiveStats(s, wall), { power: 0, toughness: 4 });
    assert.ok(duel.matchesPermFilter(s, 'PLAYER', wall, { types: [], subtypes: ['Wall'] }));
    const gone = duel.runStateBasedActions(duel.destroyPermanent(s, 'PLAYER', s.seats.PLAYER.battlefield[0].instanceId, 'teste'));
    assert.ok(!duel.isPermanentCurrentlyCreature(gone, get(gone, 'r')!) && !duel.arenaHasKeyword(get(gone, 'r')!, 'defender'));
  }],
];

tests.push(
  ['Tempestade e Replicar copiam mágicas com alvo', () => {
    const allAtRival = (start: ArenaDuelState): ArenaDuelState => {
      let s = start;
      for (let i = 0; i < 20 && s.stack.length > 0; i += 1) {
        const ask = duel.getTriggerTargetChoice(s, 'PLAYER');
        s = ask ? duel.arenaChooseTriggerTarget(s, ask.itemId, face('AI_1')) : duel.arenaResolveTopOfStack(s);
      }
      return s;
    };
    const one = play(play(table([], []), 'shock', face('AI_1')), 'shock', face('PLAYER'), 'AI_1');
    const storm = allAtRival(cast(one, 'Grapeshot', face('AI_1')));
    assert.equal(one.seats.AI_1.life - storm.seats.AI_1.life, 3, 'a mágica e uma cópia por mágica anterior, de qualquer jogador');
    const base = hand(table([], []), 'Pyromatics');
    const twice = duel.getHandPlays(base, 'PLAYER', base.seats.PLAYER.hand[0]).find((p) => p.times === 2)!;
    const s = allAtRival(duel.arenaUseHandPlay(base, 'PLAYER', base.seats.PLAYER.hand[0], twice, face('AI_1')));
    assert.equal(base.seats.AI_1.life - s.seats.AI_1.life, 3, 'a mágica e duas cópias');
  }],
  ['Replicar: Consign to Memory copia uma vez por custo pago e anula só o que o texto diz', () => {
    const consign = CARDS_BY_ID.get(id('Consign to Memory'))!;
    const base = hand(table([], []), 'Consign to Memory');
    const plays = duel.getHandPlays(base, 'PLAYER', base.seats.PLAYER.hand[0]).filter((p) => p.kind === 'REPLICATE');
    assert.deepEqual(plays.slice(0, 2).map((p) => [p.cost, p.times]), [['{U}{1}', 1], ['{U}{1}{1}', 2]]);
    // Uma mágica com cor não serve; duas incolores servem, uma para a mágica e outra para a cópia.
    const spell = (key: string, slug: string) => ({ id: key, kind: 'SPELL' as const, controller: 'AI_1' as SeatId, cardId: slug, cardName: slug, description: slug });
    const colored = { ...base, stack: [spell('r', 'shock')] };
    assert.equal(duel.canCastSpellAtTarget(colored, 'PLAYER', consign), false);
    const two = { ...base, stack: [spell('a', 'sol-ring'), spell('b', 'sol-ring')] };
    const cast2 = duel.arenaUseHandPlay(two, 'PLAYER', two.seats.PLAYER.hand[0], plays[0]);
    assert.equal(cast2.stack.length, 4, 'a mágica e o gatilho da cópia');
    const done = resolve(cast2);
    assert.equal(done.seats.AI_1.battlefield.length, 0, 'as duas foram anuladas');
    assert.equal(done.seats.PLAYER.graveyard.length, 1, 'a cópia não vai a lugar nenhum');
    // Gatilho serve, habilidade ativada não.
    const skill = (type: 'TRIGGER' | 'ACTIVATED') => ({ ...base, stack: [{ ...spell('h', 'serra-angel'), kind: 'ABILITY' as const, ability: { type } as never }] });
    assert.equal(duel.canCastSpellAtTarget(skill('TRIGGER'), 'PLAYER', consign), true);
    assert.equal(duel.canCastSpellAtTarget(skill('ACTIVATED'), 'PLAYER', consign), false);
  }],
  ['Cartas antigas miram em qualquer lado, como manda o texto', () => {
    const base = table([on('m', LION)], [on('f', LION, 'AI_1')]);
    for (const name of ['lightning-bolt', 'shock', 'murder', 'path-to-exile', 'cut-down', 'fatal-push', 'bitter-triumph', 'boros-lightning-helix', 'abrade', 'vindicate-decree']) {
      const s = play(base, name, at('PLAYER', 'm'));
      assert.equal(get(s, 'm'), undefined, name);
      assert.ok(get(s, 'f'), `${name} não muda de alvo`);
    }
    for (const name of ['lightning-bolt', 'shock', 'chain-lightning', 'lava-spike', 'boros-charm-flare']) {
      const s = play(base, name, face('PLAYER'));
      assert.ok(s.seats.PLAYER.life < base.seats.PLAYER.life, name);
      assert.equal(s.seats.AI_1.life, base.seats.AI_1.life, name);
    }
    const swords = play(base, 'swords-to-plowshares', at('PLAYER', 'm'));
    assert.equal(swords.seats.PLAYER.life, base.seats.PLAYER.life + 2, 'ganha vida igual ao poder da própria criatura');
    const calm = play(base, 'pacifism', at('PLAYER', 'm'));
    assert.ok(calm.seats.PLAYER.battlefield.some((p) => p.attachedToPermId === 'm'));
    const seen = resolve(cast(hand(base, 'murder', 'shock'), 'thoughtseize-echo', face('PLAYER')));
    assert.equal(seen.pendingHandReveal?.targetSeatId, 'PLAYER');
  }],
  ['Quem só pode mirar no rival continua assim, e o Manto barra até o dono', () => {
    const own = CARDS_BY_ID.get('duress')!;
    const base = table([on('m', LION), on('c', LION, 'PLAYER', { tempKeywords: ['Shroud'] }), on('h', LION, 'PLAYER', { tempKeywords: ['Hexproof'] })], [on('f', LION, 'AI_1')]);
    assert.equal(duel.canCastSpellAtTarget(base, 'PLAYER', own, face('PLAYER')), false);
    assert.equal(duel.canCastSpellAtTarget(base, 'PLAYER', CARDS_BY_ID.get('rabid-bite')!, at('PLAYER', 'm')), false);
    const murder = CARDS_BY_ID.get('murder')!;
    assert.equal(duel.canCastSpellAtTarget(base, 'PLAYER', murder, at('PLAYER', 'c')), false);
    assert.equal(duel.canCastSpellAtTarget(base, 'PLAYER', murder, at('PLAYER', 'h')), true);
  }],
  ['O computador não gasta remoção na própria criatura', () => {
    let s = table([], [on('f', LION, 'AI_1')]);
    s = { ...s, activeSeatId: 'AI_1', phase: 'MAIN_1', seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [] }, AI_1: { ...s.seats.AI_1, hand: ['murder#z1', 'swords-to-plowshares#z2'] } } };
    const done = duel.arenaRunAiSeatTurn(s);
    assert.ok(get(done, 'f'));
    assert.ok(done.seats.AI_1.hand.includes('murder#z1') && done.seats.AI_1.hand.includes('swords-to-plowshares#z2'));
  }]
);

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
console.log(failed === 0 ? `\n✔ ${tests.length} testes das regras de mesa` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
