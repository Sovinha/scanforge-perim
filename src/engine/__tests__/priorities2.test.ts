// Segunda leva do PRIORIDADES.md: cada efeito com carta real, e o rival usando.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { hideFaceDown } from '../pvpRooms';
import { fireScriptEvents } from '../scriptRunner';
import { tableCastBlock } from '../tableRules';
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

const tests: Array<[string, () => void]> = [
  ['1. Ativar habilidades como se tivesse ímpeto', () => {
    whole('Thousand-Year Elixir', 'Frenzied Saddlebrute', 'Tyvar, Jubilant Brawler');
    const ping = (sid: SeatId, elixir: boolean) => table(
      [on('p', 'Prodigal Pyromancer', 'PLAYER', { summoningSickness: true }), ...(elixir && sid === 'PLAYER' ? [on('e', 'Thousand-Year Elixir')] : [])],
      [on('q', 'Prodigal Pyromancer', 'AI_1', { summoningSickness: true }), ...(elixir && sid === 'AI_1' ? [on('e', 'Thousand-Year Elixir', 'AI_1')] : [])], { ...DECK, life: 20 }, { ...DECK, life: 20 });
    const hit = (elixir: boolean) => resolve(use(ping('PLAYER', elixir), 'p', 'Prodigal Pyromancer', 0, face('AI_1'))).seats.AI_1.life;
    assert.deepEqual([hit(false), hit(true)], [20, 19]);
    // Mana de criatura recém-chegada também; atacar, não.
    const elf = table([on('m', 'Elvish Mystic', 'PLAYER', { summoningSickness: true }), on('e', 'Thousand-Year Elixir')], []);
    assert.equal(duel.arenaTapMana({ ...elf, seats: { ...elf.seats, PLAYER: { ...elf.seats.PLAYER, manaPool: NO_MANA } } }, 'PLAYER', 'm').seats.PLAYER.manaPool.G, 1);
    assert.equal(duel.arenaCanAttack(get(elf, 'm')!, elf), false);
    // O rival usa no turno em que ela entrou.
    const his = (elixir: boolean) => get(rival(ping('AI_1', elixir)), 'q')!.tapped;
    assert.deepEqual([his(false), his(true)], [false, true]);
    const brute = table([on('l', LION, 'PLAYER', { summoningSickness: true }), on('b', 'Frenzied Saddlebrute')], []);
    assert.equal(duel.arenaCanAttack(get(brute, 'l')!, brute), true);
  }],
  ['2. Unir (Splice): a carta unida soma o efeito e fica na mão', () => {
    whole('Glacial Ray', 'Desperate Ritual', 'Torrent of Stone', 'Evermind', "Kodama's Might", 'Psychic Puppetry', 'Shifting Borders');
    const plays = (s: ArenaDuelState, i = 0) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[i]).filter((p) => p.kind === 'SPLICE');
    // Might + Ray: +2/+2 na minha e 2 de dano no rival, por {G}{1}{R}.
    const s = hand(table([on('l', LION)], [], { ...DECK, manaPool: { ...NO_MANA, G: 1, R: 1, C: 1 } }, { life: 20 }), "Kodama's Might", 'Glacial Ray', 'shock');
    const [join] = plays(s);
    assert.deepEqual([plays(s).length, join.cost], [1, '{G}{1}{R}']);
    let t = duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], join, at('PLAYER', 'l'));
    assert.equal(t.stack.length, 1, t.log.at(-1));
    t = duel.arenaResolveTopOfStack(t);
    for (let i = 0; i < 4 && t.pendingHandReveal; i += 1) t = duel.arenaResolveHandReveal(t, Math.max(0, t.pendingHandReveal.options?.findIndex((o) => /Rival|AI/i.test(o.label)) ?? 0));
    t = settle(t);
    assert.equal(duel.arenaGetEffectiveStats(t, get(t, 'l')!).power, 4);
    assert.deepEqual(t.seats.PLAYER.hand.map((h) => h.split('#')[0]).sort(), [id('Glacial Ray'), 'shock'].sort());
    assert.deepEqual(t.seats.PLAYER.graveyard, [id("Kodama's Might")], 'vai a carta impressa para o cemitério');
    // Só em mágica Arcana; "instant or sorcery" em qualquer uma.
    assert.equal(plays(hand(table([], []), 'shock', 'Glacial Ray')).length, 0);
    assert.equal(plays(hand(table([], []), 'Divination', 'Everdream')).length, 1);
    // Evermind não tem custo: só serve unida.
    const mind = hand(table([], [], DECK), 'Desperate Ritual', 'Evermind');
    const drew = settle(duel.arenaUseHandPlay(mind, 'PLAYER', mind.seats.PLAYER.hand[0], plays(mind)[0]));
    assert.equal(cards(drew), 2, 'Evermind na mão e a carta comprada');
    assert.equal(tryCast(table([], [], DECK), 'Evermind').stack.length, 0);
    // Custo que não é mana: sacrificar duas Montanhas.
    const stone = (n: number) => hand(table(lands('mountain', n, 'PLAYER'), [on('w', 'serra-angel', 'AI_1')]), 'Desperate Ritual', 'Torrent of Stone');
    const paid = (n: number) => { const h = stone(n); return settle(duel.arenaUseHandPlay(h, 'PLAYER', h.seats.PLAYER.hand[0], plays(h)[0], at('AI_1', 'w'))); };
    assert.deepEqual([get(paid(2), 'w'), count(paid(2), 'PLAYER')], [undefined, 0]);
    assert.ok(get(paid(1), 'w'), 'sem duas Montanhas não dá');
    // O rival une quando compensa.
    const foe = rival(table([on('v', LION)], lands('mountain', 4, 'AI_1'), { ...DECK, life: 20 }, DECK), 'Glacial Ray', 'Glacial Ray');
    assert.ok(foe.log.some((l) => /Unir/.test(l)), foe.log.slice(-6).join(' | '));
  }],
  ['3. Farra (Spree): cada modo com o próprio custo', () => {
    whole('Explosive Derailment', 'Final Showdown', 'Shifting Grift', 'Phantom Interference', 'Unfortunate Accident', 'Requisition Raid');
    const plays = (s: ArenaDuelState) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'SPREE');
    const go = (s: ArenaDuelState, modes: string, target?: Parameters<typeof play>[2], ...picks: number[]) => {
      const p = plays(s).find((x) => x.label.endsWith(modes));
      assert.ok(p, `${modes}: ${plays(s).map((x) => x.label)}`);
      return settle(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], p, target), ...picks);
    };
    const board = (mana: number) => hand(table([], [on('w', 'serra-angel', 'AI_1'), on('r', 'Sol Ring', 'AI_1')], { ...DECK, manaPool: { ...NO_MANA, R: 1, C: mana } }), 'Explosive Derailment');
    assert.deepEqual(plays(board(9)).map((p) => p.cost), ['{R}{2}', '{R}{2}', '{R}{2}{2}']);
    const both = go(board(4), '1 e 2', at('AI_1', 'w'));
    assert.deepEqual([get(both, 'w'), get(both, 'r')], [undefined, undefined]);
    assert.ok(get(go(board(4), 'modo 2', at('AI_1', 'r')), 'w'), 'só o artefato');
    assert.ok(get(go(board(2), '1 e 2', at('AI_1', 'w')), 'w'), 'sem mana para os dois');
    const none = duel.arenaPushSpellToStack(board(9), 'PLAYER', board(9).seats.PLAYER.hand[0]);
    assert.equal(none.stack.length, 0, 'sem modo não conjura');
    // Final Showdown: a escolhida sobrevive.
    const wrath = go(hand(table([on('a', 'serra-angel'), on('l', LION)], [on('x', LION, 'AI_1')], DECK), 'Final Showdown'), '2 e 3', undefined, 0);
    assert.deepEqual([Boolean(get(wrath, 'a')), get(wrath, 'l'), get(wrath, 'x')], [true, undefined, undefined]);
    // O rival escolhe os modos.
    const foe = rival(table([on('v', 'serra-angel'), on('s', 'Sol Ring')], lands('mountain', 6, 'AI_1'), DECK, DECK), 'Explosive Derailment');
    assert.deepEqual([get(foe, 'v'), get(foe, 's')], [undefined, undefined], foe.log.slice(-6).join(' | '));
  }],
  ['4. Furtivo (Sneak) e Ninjutsu: trocar o atacante não bloqueado', () => {
    whole('Karai, Future of the Foot', "The Last Ronin's Technique", 'Leonardo, Leader in Blue', 'Ninja of the Deep Hours', "Kitsune's Technique");
    const fight = (name: string, foes: ArenaPermanent[] = [], blocks: Array<{ blockerId: string; attackerId: string }> = [], me = {}) => {
      const s = hand(table([on('l', LION)], foes, { ...DECK, life: 20, ...me }, { ...DECK, life: 20 }), name);
      return duel.arenaAssignBlockers(attack(s, ['l']), blocks);
    };
    const plays = (s: ArenaDuelState) => duel.getHandPlays(s, 'PLAYER', s.seats.PLAYER.hand[0]).filter((p) => p.kind === 'SNEAK' || p.kind === 'NINJUTSU');
    const swap = (s: ArenaDuelState) => { const p = plays(s)[0]; return settle(duel.arenaUseHandPlay(s, 'PLAYER', s.seats.PLAYER.hand[0], p)); };
    // Karai entra virada, atacando, e devolve a criatura ao campo porque o custo furtivo foi pago.
    const s = fight('Karai, Future of the Foot', [], [], { graveyard: ['serra-angel'] });
    assert.equal(s.phase, 'COMBAT_DAMAGE');
    let t = swap(s);
    const [karai] = named(t, 'Karai, Future of the Foot');
    assert.ok(karai?.tapped && t.combat.attackers.includes(karai.instanceId) && !get(t, 'l'), t.log.slice(-4).join(' | '));
    assert.deepEqual(t.seats.PLAYER.hand.map((h) => h.split('#')[0]), [LION]);
    t = settle(duel.arenaResolveCombat(t));
    assert.equal(t.seats.AI_1.life, 20 - (card('Karai, Future of the Foot').power ?? 0));
    assert.ok(t.seats.PLAYER.battlefield.some((p) => p.cardId === 'serra-angel'));
    // Bloqueada, não dá; fora do combate também não.
    const blocked = fight('Karai, Future of the Foot', [on('w', 'serra-angel', 'AI_1')], [{ blockerId: 'w', attackerId: 'l' }]);
    assert.ok(auto.getHandPlayBlock(blocked, 'PLAYER', blocked.seats.PLAYER.hand[0], plays(blocked)[0]));
    assert.equal(duel.arenaUseHandPlay(blocked, 'PLAYER', blocked.seats.PLAYER.hand[0], plays(blocked)[0]), blocked);
    // Feitiço no meio do combate, mais barato; e as fichas da técnica entram atacando.
    const drew = swap(fight("Donatello's Technique"));
    assert.deepEqual([cards(drew), drew.phase], [3, 'COMBAT_DAMAGE']);
    const ronin = swap(fight("The Last Ronin's Technique"));
    assert.deepEqual([tokens(ronin).length, ronin.combat.attackers.length], [3, 3]);
    assert.equal(tokens(play(table([], [], DECK), "The Last Ronin's Technique")).filter((p) => p.tapped).length, 0);
    // Ninjutsu do jogador, agora com botão.
    const ninja = settle(duel.arenaResolveCombat(swap(fight('Ninja of the Deep Hours'))));
    assert.deepEqual([ninja.seats.AI_1.life, cards(ninja)], [18, 2], 'dano, o Leão de volta e uma carta');
    // Pelo caminho da mesa, que vira os terrenos sozinho.
    const tableWay = fight('Ninja of the Deep Hours', [], [], { battlefield: [on('l', LION), ...lands('island', 2, 'PLAYER')], manaPool: NO_MANA });
    const smart = auto.arenaUseHandPlaySmart(tableWay, 'PLAYER', tableWay.seats.PLAYER.hand[0], plays(tableWay)[0]);
    assert.deepEqual([named(smart, 'Ninja of the Deep Hours').length, get(smart, 'l'), smart.seats.PLAYER.hand.map((h) => h.split('#')[0]), smart.seats.PLAYER.battlefield.filter((p) => p.tapped).length], [1, undefined, [LION], 3]);
    // O dano automático espera quem ainda pode usar.
    const prefs = { ...auto.DEFAULT_AUTOMATION_PREFS, resolveAll: true };
    assert.equal(auto.arenaSmartAutoStep(fight('Ninja of the Deep Hours'), prefs).phase, 'COMBAT_DAMAGE');
    // O rival também troca o atacante livre.
    const foe = rival(table([], [on('r', LION, 'AI_1'), ...lands('island', 2, 'AI_1')], { ...DECK, life: 20 }, { ...DECK, life: 20 }), 'Ninja of the Deep Hours');
    const his = named(foe, 'Ninja of the Deep Hours', 'AI_1').length;
    assert.equal(his, 1, foe.log.slice(-8).join(' | '));
  }],
  ['5. Primeira fase de combate do turno: só ela dá outra', () => {
    whole('Genji Glove', 'Karlach, Fury of Avernus', "Raiyuu, Storm's Edge");
    const fights = (start: ArenaDuelState, ids: string[]) => {
      let s = start;
      const lives: number[] = [];
      for (let i = 0; i < 4; i += 1) {
        s = settle(duel.arenaResolveCombat(duel.arenaAssignBlockers(attack(s, ids), [])));
        lives.push(s.seats.AI_1.life);
        if (s.phase !== 'MAIN_1') break;
        assert.ok(ids.every((k) => !get(s, k)!.tapped), 'desvirada para atacar de novo');
      }
      assert.equal(s.phase, 'MAIN_2');
      return lives;
    };
    const foe = { ...DECK, life: 40 };
    assert.deepEqual(fights(duel.arenaEquipArtifact(table([on('l', LION), on('g', 'Genji Glove')], [], DECK, foe), 'PLAYER', 'g', 'l', true), ['l']), [36, 32], '2 com golpe duplo, duas vezes');
    const karlach = table([on('k', 'Karlach, Fury of Avernus'), on('l', LION)], [], DECK, foe);
    assert.equal(fights(karlach, ['k', 'l']).length, 2);
    assert.equal(fights(table([on('r', "Raiyuu, Storm's Edge")], [], DECK, foe), ['r']).length, 2);
    // O rival ataca duas vezes também.
    const his = rival(table([], [on('k', 'Karlach, Fury of Avernus', 'AI_1')], { ...DECK, life: 40 }, DECK));
    assert.equal(his.seats.PLAYER.life, 40 - 2 * card('Karlach, Fury of Avernus').power!, his.log.slice(-6).join(' | '));
  }],
  ['6. Cor escolhida ao entrar: Portões, mana, bônus e proteção', () => {
    whole('Sea Gate', 'Thriving Isle', 'Caged Sun', 'Utopia Sprawl', 'Quirion Elves', 'Voice of All', "Cho-Manno's Blessing", 'Hall of Triumph', 'Diamond Mare', 'Iona, Shield of Emeria', 'Brave the Elements');
    const empty = table([], [], { ...DECK, landsPlayedThisTurn: 0 });
    // Azul fica fora da pergunta: branco, preto, vermelho, verde.
    for (const name of ['Sea Gate', 'Thriving Isle']) {
      const h = hand(empty, name);
      const asked = duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]);
      assert.deepEqual(asked.pendingHandReveal?.options?.map((o) => o.label), ['Branco', 'Preto', 'Vermelho', 'Verde']);
      const s = settle(asked, 2);
      const land = s.seats.PLAYER.battlefield[0];
      assert.deepEqual([land.tapped, duel.manaColorsOf(s, land)], [true, ['U', 'R']], name);
    }
    const colorOf = (s: ArenaDuelState, name: string) => named(s, name)[0]?.chosenColor;
    const cast5 = (s: ArenaDuelState, name: string, pick: number, target?: Parameters<typeof play>[2]) => refreshStatics(settle(cast(s, name, target), pick));
    // Hall of Triumph no branco: o Leão cresce.
    const hall = cast5(table([on('l', LION)], [], DECK), 'Hall of Triumph', 0);
    assert.deepEqual([colorOf(hall, 'Hall of Triumph'), duel.arenaGetEffectiveStats(hall, get(hall, 'l')!).power], ['W', 3]);
    // Caged Sun: mais uma mana da cor.
    const sun = cast5(table([on('m', 'mountain'), on('i', 'island')], [], DECK), 'Caged Sun', 3);
    const tap = (s: ArenaDuelState, key: string) => duel.arenaTapMana(seat(s, 'PLAYER', { manaPool: NO_MANA }), 'PLAYER', key).seats.PLAYER.manaPool;
    assert.deepEqual([tap(sun, 'm').R, tap(sun, 'i').U], [2, 1]);
    const sprawl = cast5(table([on('f', 'forest')], [], DECK), 'Utopia Sprawl', 2, at('PLAYER', 'f'));
    assert.deepEqual([tap(sprawl, 'f').G, tap(sprawl, 'f').B], [1, 1]);
    // Proteção contra a cor: a Aura fica, o raio vermelho não acerta.
    const safe = cast5(table([on('l', LION)], [], DECK), "Cho-Manno's Blessing", 3, at('PLAYER', 'l'));
    assert.equal(named(safe, "Cho-Manno's Blessing").length, 1);
    assert.equal(tryCast(safe, 'shock', at('PLAYER', 'l'), 'AI_1').stack.length, 0);
    assert.equal(tryCast(table([on('l', LION)], [], DECK), 'shock', at('PLAYER', 'l'), 'AI_1').stack.length, 1);
    // Diamond Mare: 1 de vida pela mágica da cor.
    const mare = cast5(table([], [], { ...DECK, life: 20 }), 'Diamond Mare', 0);
    assert.deepEqual([play(mare, LION).seats.PLAYER.life, play(mare, 'Divination').seats.PLAYER.life], [21, 20]);
    const iona = { ...cast5(table([], [], DECK, DECK), 'Iona, Shield of Emeria', 3), activeSeatId: 'AI_1' as SeatId };
    assert.deepEqual([tryCast(iona, 'shock', face('PLAYER'), 'AI_1').stack.length, tryCast(iona, LION, undefined, 'AI_1').stack.length], [0, 1]);
    // O rival escolhe a cor das cartas dele.
    const foe = rival(table([], [on('p', 'island', 'AI_1')], DECK, { deck: Array.from({ length: 20 }, () => 'shock') }), 'Sea Gate', 'shock');
    assert.equal(named(foe, 'Sea Gate', 'AI_1')[0]?.chosenColor, 'R', foe.log.slice(-5).join(' | '));
  }],
  ['7. Equipar: nome próprio, preço por tipo, vida, sacrifício e regras da mesa', () => {
    whole("Dragoon's Lance", "Dark Knight's Greatsword", 'Robe of the Archmagi', 'Dissection Tools', 'Steelclaw Lance', 'Leonin Shikari', 'Bruenor Battlehammer', 'Puresteel Paladin', 'Astor, Bearer of Blades', 'Mabel, Heir to Cragflame');
    const gear = (name: string, mana: number, others: ArenaPermanent[] = [], me = {}) => table([on('g', name), on('l', LION), ...others], [], { ...DECK, life: 20, manaPool: { ...NO_MANA, C: mana }, ...me });
    const equip = (s: ArenaDuelState, who = 'l', sid: SeatId = 'PLAYER') => resolve(duel.arenaEquipArtifact(s, sid, 'g', who));
    const worn = (s: ArenaDuelState) => get(s, 'g')?.equippedToPermId;
    const left = (s: ArenaDuelState) => Object.values(s.seats.PLAYER.manaPool).reduce((a, b) => a + b, 0);
    const price = (s: ArenaDuelState, who = 'l') => duel.describeEquip(duel.equipOffers(s, 'PLAYER', card(s.seats.PLAYER.battlefield[0].cardId.startsWith('sf_') ? NAME.get(s.seats.PLAYER.battlefield[0].cardId)! : ''), get(s, 'g'), get(s, who))[0]);
    // "Gae Bolg — Equip {4}".
    assert.deepEqual([worn(equip(gear("Dragoon's Lance", 3))), worn(equip(gear("Dragoon's Lance", 4)))], [undefined, 'l']);
    // 3 de vida, uma vez por turno.
    const sword = equip(gear("Dark Knight's Greatsword", 0, [on('m', LION)]));
    assert.deepEqual([worn(sword), sword.seats.PLAYER.life, worn(equip(sword, 'm'))], ['l', 17, 'l']);
    // Mago paga {1}; os outros, {4}.
    const wizard = [on('w', 'Goblin Piker'), on('z', 'Prodigal Pyromancer')];
    assert.deepEqual([worn(equip(gear('Robe of the Archmagi', 1, wizard), 'z')), worn(equip(gear('Robe of the Archmagi', 1, wizard), 'w')), price(gear('Robe of the Archmagi', 1, wizard), 'z')], ['z', undefined, '{1}']);
    // Sacrificar uma criatura, e não {1}.
    const cut = equip(gear('Dissection Tools', 5, [on('t', LION)]));
    assert.deepEqual([worn(cut), count(cut, 'PLAYER'), left(cut)], ['l', 2, 5]);
    // A mesa muda o preço e a hora.
    const free = equip(gear("Dragoon's Lance", 0, [on('b', 'Bruenor Battlehammer')]));
    assert.deepEqual([worn(free), worn(equip(free, 'b'))], ['l', 'l'], 'só a primeira do turno');
    const metal = (n: number) => worn(equip(gear("Dragoon's Lance", 0, [on('p', 'Puresteel Paladin'), ...Array.from({ length: n }, (_, i) => on(`o${i}`, 'Ornithopter'))])));
    assert.deepEqual([metal(1), metal(2)], [undefined, 'l']);
    assert.equal(worn(equip(gear("Dragoon's Lance", 1, [on('a', 'Astor, Bearer of Blades')]))), 'l');
    const foeTurn = (extra: ArenaPermanent[]) => duel.equipTargets({ ...gear("Dragoon's Lance", 4, extra), activeSeatId: 'AI_1' }, 'PLAYER', 'g').length;
    assert.deepEqual([foeTurn([]), foeTurn([on('s', 'Leonin Shikari')])], [0, 2]);
    // Ficha de Equipamento com "equip {2}".
    const mabel = play(table([], [], DECK), 'Mabel, Heir to Cragflame');
    const [blade] = tokens(mabel);
    const armed = refreshStatics(resolve(duel.arenaEquipArtifact(mabel, 'PLAYER', blade.instanceId, named(mabel, 'Mabel, Heir to Cragflame')[0].instanceId)));
    assert.equal(duel.arenaGetEffectiveStats(armed, named(armed, 'Mabel, Heir to Cragflame')[0]).power, card('Mabel, Heir to Cragflame').power! + 1);
    // O preço sai dos terrenos: a Lotus Petal, que só dá mana uma vez, só entra quando falta.
    const petal = (n: number) => { const t = resolve(duel.arenaEquipArtifact(table([on('o', 'Lotus Petal'), on('g', "Dragoon's Lance"), on('l', LION), ...lands('plains', n, 'PLAYER')], [], { ...DECK, manaPool: NO_MANA }), 'PLAYER', 'g', 'l')); return [worn(t), Boolean(get(t, 'o'))]; };
    assert.deepEqual([petal(4), petal(3)], [['l', true], ['l', false]]);
    // O rival equipa quem tem o preço que ele pode pagar.
    const foe = rival(table([], [on('g', 'Robe of the Archmagi', 'AI_1'), on('x', 'serra-angel', 'AI_1'), on('z', 'Prodigal Pyromancer', 'AI_1'), ...lands('mountain', 1, 'AI_1')], { ...DECK, life: 20 }, DECK));
    assert.equal(worn(foe), 'z', foe.log.slice(-6).join(' | '));
  }],
  ['8. Reconfigurar: criatura que vira Equipamento e volta', () => {
    whole('Lizard Blades', 'Rabbit Battery', 'Simian Sling', 'Komainu Battle Armor', 'Belt of Giant Strength');
    const s = table([on('g', 'Rabbit Battery', 'PLAYER', { summoningSickness: false }), on('l', LION)], [on('f', LION, 'AI_1')], { ...DECK, life: 20, manaPool: { ...NO_MANA, R: 2 } }, { ...DECK, life: 20 });
    const alive = (t: ArenaDuelState, key = 'g') => duel.isPermanentCurrentlyCreature(t, get(t, key)!);
    const size = (t: ArenaDuelState, key: string) => { const p = duel.arenaGetEffectiveStats(refreshStatics(t), get(refreshStatics(t), key)!); return [p.power, p.toughness]; };
    assert.deepEqual([alive(s), duel.equipTargets(s, 'PLAYER', 'g').length], [true, 1], 'nunca nela mesma');
    const on1 = resolve(duel.arenaEquipArtifact(s, 'PLAYER', 'g', 'l'));
    assert.deepEqual([get(on1, 'g')!.equippedToPermId, alive(on1), size(on1, 'l'), duel.arenaCanAttack(get(on1, 'g')!, on1)], ['l', false, [3, 2], false]);
    // Pelo mesmo preço ela sai; solta, a opção não existe.
    const off = resolve(use(on1, 'g', 'Rabbit Battery'));
    assert.deepEqual([get(off, 'g')!.equippedToPermId, alive(off), size(off, 'l'), off.seats.PLAYER.manaPool.R], [undefined, true, [2, 1], 0]);
    assert.equal(use(s, 'g', 'Rabbit Battery').stack.length, 0);
    // Quem a usa morreu: volta a ser criatura.
    const lost = refreshStatics(duel.runStateBasedActions({ ...on1, seats: { ...on1.seats, PLAYER: { ...on1.seats.PLAYER, battlefield: on1.seats.PLAYER.battlefield.filter((p) => p.instanceId !== 'l') } } }));
    assert.deepEqual([get(lost, 'g')!.equippedToPermId, alive(lost)], [undefined, true]);
    // "Esta criatura ou a equipada fica bloqueada: 1 de dano no defensor."
    const sling = (worn: boolean, who: string) => {
      const t = table([on('g', 'Simian Sling', 'PLAYER', worn ? { equippedToPermId: 'l' } : {}), on('l', LION)], [on('f', LION, 'AI_1')], DECK, { ...DECK, life: 20 });
      const a = attack(refreshStatics(t), [who]);
      return settle(duel.arenaAssignBlockers({ ...a, phase: 'COMBAT_DECLARE_BLOCKERS' }, [{ attackerId: who, blockerId: 'f' }])).seats.AI_1.life;
    };
    assert.deepEqual([sling(false, 'g'), sling(true, 'l'), sling(false, 'l')], [19, 19, 20]);
    // Cinto: 10/10 de base, mais os marcadores.
    const belt = refreshStatics(table([on('g', 'Belt of Giant Strength', 'PLAYER', { equippedToPermId: 'l' }), on('l', LION, 'PLAYER', { counters: { plusOne: 1, minusOne: 0, shield: 0, loyalty: 0, charge: 0 } })], []));
    assert.deepEqual(size(belt, 'l'), [11, 11]);
    // O rival não tira do ataque quem já pode atacar; recém-chegada, ela arma quem pode.
    const his = (sick: boolean) => rival(table([on('w', 'serra-angel')], [on('g', 'Lizard Blades', 'AI_1', { summoningSickness: sick }), on('x', 'serra-angel', 'AI_1'), ...lands('mountain', 2, 'AI_1')], { ...DECK, life: 40 }, DECK));
    assert.deepEqual([get(his(true), 'g')?.equippedToPermId, get(his(false), 'g')?.equippedToPermId], ['x', undefined]);
  }],
  ['Escolher uma cor ao voltar do cemitério: a pergunta não se perde', () => {
    let s = play(table([], [], { ...DECK, life: 20, graveyard: [id('Diamond Mare')] }, DECK), 'Reanimate');
    assert.equal(s.pendingHandReveal?.options?.length, 5);
    s = settle(s, 1);
    assert.deepEqual([named(s, 'Diamond Mare')[0].chosenColor, s.pendingScript ?? null, s.seats.PLAYER.life], ['U', null, 18]);
  }],
  ['9. Virar terreno para mana: mana a mais, em dobro, trocada, dano e outros gatilhos', () => {
    // Três manas incolores do Monolito; duas do Anel Solar.
    const rock = (name: string) => duel.arenaTapMana(table([on('r', name)], [], { ...DECK, manaPool: NO_MANA }), 'PLAYER', 'r').seats.PLAYER.manaPool.C;
    assert.deepEqual([rock('sf_grim-monolith'), rock('sf_mana-vault'), rock('sol-ring')], [3, 3, 2]);
    whole('Mana Flare', 'Manabarbs', 'Overabundance', 'Mana Reflection', 'Contamination', 'High Tide', 'Price of Glory', 'Vorinclex, Voice of Hunger', 'Extraplanar Lens', "Dawn's Reflection", 'Barbflare Gremlin', 'Nissa, Who Shakes the World', 'Nikya of the Old Ways', 'Elvish Guidance', 'Nyxbloom Ancient');
    const make = (land: string, others: ArenaPermanent[], sid: SeatId = 'PLAYER', more: Partial<ArenaDuelState> = {}) => {
      const t = table([...(sid === 'PLAYER' ? [on('g', land)] : []), ...others], sid === 'PLAYER' ? [] : [on('g', land, sid)], { ...DECK, life: 20, manaPool: NO_MANA }, { ...DECK, life: 20, manaPool: NO_MANA });
      return duel.arenaTapMana({ ...t, ...more }, sid, 'g');
    };
    const pool = (s: ArenaDuelState, sid: SeatId = 'PLAYER') => (Object.entries(s.seats[sid].manaPool) as Array<[string, number]>).filter(([, n]) => n > 0).map(([c, n]) => `${c}${n}`).join('');
    const both = (name: string) => [pool(make('forest', [on('x', name)])), pool(make('forest', [on('x', name)], 'AI_1'), 'AI_1')];
    assert.deepEqual([both('Mana Flare'), both('Mana Reflection'), both('Nyxbloom Ancient'), both('Contamination')], [['G2', 'G2'], ['G2', 'G1'], ['G3', 'G1'], ['B1', 'B1']]);
    assert.equal(pool(make('forest', [on('x', 'Mana Flare'), on('y', 'Mana Reflection')])), 'G3', 'dobra o do terreno; o bônus vem depois');
    assert.equal(pool(make('Ancient Tomb', [on('x', 'Contamination')])), 'B1', 'tipo e quantidade');
    // Dano na hora (habilidade de mana) e gatilho na pilha (Manabarbs).
    const over = make('forest', [on('x', 'Overabundance')]);
    assert.deepEqual([pool(over), over.seats.PLAYER.life], ['G2', 19]);
    assert.equal(fire(make('forest', [on('x', 'Manabarbs')], 'AI_1')).seats.AI_1.life, 19);
    const gremlin = (tapped: boolean) => make('forest', [on('x', 'Barbflare Gremlin', 'PLAYER', { tapped })], 'AI_1');
    assert.deepEqual([pool(gremlin(true), 'AI_1'), gremlin(true).seats.AI_1.life, pool(gremlin(false), 'AI_1'), gremlin(false).seats.AI_1.life], ['G2', 19, 'G1', 20]);
    // Fora do próprio turno, o terreno é destruído.
    const glory = (turn: SeatId) => Boolean(get(fire(make('forest', [on('x', 'Price of Glory')], 'PLAYER', { activeSeatId: turn })), 'g'));
    assert.deepEqual([glory('PLAYER'), glory('AI_1')], [true, false]);
    // Vorinclex: o dobro para mim; o terreno do rival não desvira.
    const hunger = fire(make('forest', [on('x', 'Vorinclex, Voice of Hunger')], 'AI_1'));
    assert.deepEqual([both('Vorinclex, Voice of Hunger'), hunger.seats.AI_1.battlefield[0].skipsUntap], [['G2', 'G1'], true]);
    // Aura: duas manas; uma por Elfo.
    const aura = (name: string, ...others: ArenaPermanent[]) => pool(make('forest', [on('x', name, 'PLAYER', { attachedToPermId: 'g' }), ...others]));
    assert.deepEqual([aura("Dawn's Reflection"), aura('Elvish Guidance', on('e1', 'Elvish Mystic'), on('e2', 'Elvish Mystic'))], ['G3', 'G3']);
    // Lente: só o terreno de mesmo nome.
    const lens = (land: string) => pool(make(land, [on('x', 'Extraplanar Lens', 'PLAYER', { imprinted: { cardId: 'forest', owner: 'PLAYER' } })]));
    assert.deepEqual([lens('forest'), lens('island')], ['G2', 'U1']);
    // High Tide: até o fim do turno, para todos.
    const tide = play(table([on('g', 'island')], [], { ...DECK, manaPool: { ...NO_MANA, U: 1 } }), 'High Tide');
    assert.equal(pool(duel.arenaTapMana({ ...tide, seats: { ...tide.seats, PLAYER: { ...tide.seats.PLAYER, manaPool: NO_MANA } } }, 'PLAYER', 'g')), 'U2');
    assert.equal(count(tryCast(table([on('n', 'Nikya of the Old Ways')], [], DECK), 'High Tide'), 'PLAYER'), 1);
    assert.ok(tableCastBlock(table([on('n', 'Nikya of the Old Ways')], []), 'PLAYER', card('High Tide')));
    // O rival conta com a mana a mais (4 terrenos valem 8) e, com pouca vida, não vira terreno que fere.
    const his = (name: string, life: number) => named(rival(table([], [on('x', name, 'AI_1'), ...lands('plains', 3, 'AI_1')], { ...DECK, life: 20 }, { ...DECK, life }), 'serra-angel'), 'serra-angel', 'AI_1').length;
    assert.deepEqual([his('Mana Flare', 20), his('Manabarbs', 20), his('Overabundance', 20), his('Overabundance', 2)], [1, 0, 1, 0]);
  }],
  ['10. Esconderijo (Hideaway): esconder ao entrar e jogar de graça depois', () => {
    whole('Mosswort Bridge', 'Windbrisk Heights', 'Spinerock Knoll', 'Shelldock Isle', 'Howltooth Hollow', 'Fight Rigging', 'Watcher for Tomorrow', "Smuggler's Buggy", 'Evercoat Ursine', 'Widespread Thieving');
    const deck = ['plains', 'serra-angel', 'forest', 'shock', ...DECK.deck];
    // Olho quatro, escondo a segunda; o resto vai para o fundo e ninguém vê a carta.
    const s = landFrom(table([], [], { deck, manaPool: NO_MANA }), 'Mosswort Bridge', 1);
    const [bridge] = named(s, 'Mosswort Bridge');
    assert.deepEqual([bridge.hidden, bridge.tapped, s.seats.PLAYER.deck.length, s.seats.PLAYER.exile, [...s.seats.PLAYER.deck.slice(-3)].sort()], [[{ cardId: 'serra-angel', owner: 'PLAYER' }], true, 43, [], ['forest', 'plains', 'shock']]);
    assert.ok(!s.log.some((l) => /Serra/.test(l)));
    assert.equal(JSON.stringify(hideFaceDown(s, 'AI_1')).includes('serra-angel'), false, 'o outro jogador só vê o verso');
    const out = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: [], phasedOut: s.seats.PLAYER.battlefield } } };
    assert.deepEqual([JSON.stringify(hideFaceDown(out, 'AI_1')).includes('serra-angel'), JSON.stringify(hideFaceDown(out, 'PLAYER')).includes('serra-angel')], [false, true], 'nem fora de fase');
    // {G}, {T}: só com 10 de força somada.
    const keeps = (name: string, hidden: string, others: ArenaPermanent[], me = {}, foe = {}) =>
      table([on('b', name, 'PLAYER', { hidden: [{ cardId: hidden, owner: 'PLAYER' }] }), ...others], [], { ...DECK, manaPool: LOTS, ...me }, { ...DECK, ...foe });
    const angels = (n: number, sid: SeatId = 'PLAYER') => Array.from({ length: n }, (_, i) => on(`${sid}a${i}`, 'serra-angel', sid));
    const open = (t: ArenaDuelState, name: string) => settle(use(t, 'b', name));
    const free = open(keeps('Mosswort Bridge', 'serra-angel', angels(3)), 'Mosswort Bridge');
    assert.deepEqual([named(free, 'serra-angel').length, get(free, 'b')!.hidden], [4, []]);
    assert.equal(named(open(keeps('Mosswort Bridge', 'serra-angel', angels(2)), 'Mosswort Bridge'), 'serra-angel').length, 2);
    // Terreno escondido usa a jogada de terreno do turno.
    const land = (played: number) => named(open(keeps('Mosswort Bridge', 'forest', angels(3), { landsPlayedThisTurn: played }), 'Mosswort Bridge'), 'forest').length;
    assert.deepEqual([land(0), land(1)], [1, 0]);
    // As outras condições.
    const count1 = (t: ArenaDuelState, name: string) => named(open(t, name), 'serra-angel').length;
    assert.deepEqual([count1(keeps('Shelldock Isle', 'serra-angel', []), 'Shelldock Isle'), count1(keeps('Shelldock Isle', 'serra-angel', [], {}, { deck: DECK.deck.slice(0, 20) }), 'Shelldock Isle')], [0, 1]);
    assert.deepEqual([count1(keeps('Howltooth Hollow', 'serra-angel', [], { hand: ['shock#1'] }), 'Howltooth Hollow'), count1(keeps('Howltooth Hollow', 'serra-angel', [], { hand: [] }, { hand: [] }), 'Howltooth Hollow')], [0, 1]);
    const knoll = (n: number) => count1({ ...keeps('Spinerock Knoll', 'serra-angel', []), turnFlags: { ...keeps('Spinerock Knoll', 'serra-angel', []).turnFlags, damageBySeat: { AI_1: n } } }, 'Spinerock Knoll');
    assert.deepEqual([knoll(6), knoll(7)], [0, 1]);
    const burnt = play(table([], [], { ...DECK, manaPool: LOTS }, { ...DECK, life: 20 }), 'shock', face('AI_1'));
    assert.equal(burnt.turnFlags.damageBySeat?.AI_1, 2);
    // Saiu de campo: a carta vai para a mão (Watcher) ou fica exilada.
    const gone = settle(duel.destroyPermanent(table([on('b', 'Watcher for Tomorrow', 'PLAYER', { hidden: [{ cardId: 'serra-angel', owner: 'PLAYER' }] })], [], { ...DECK, hand: [] }), 'PLAYER', 'b', 'teste'));
    assert.equal(cards(fire(gone)), 1, gone.log.slice(-4).join(' | '));
    assert.deepEqual(duel.destroyPermanent(keeps('Mosswort Bridge', 'serra-angel', []), 'PLAYER', 'b', 'teste').seats.PLAYER.exile, ['serra-angel']);
    // O rival esconde a melhor carta e abre a ponte quando pode.
    const his = rival(table([], [on('b', 'Mosswort Bridge', 'AI_1', { hidden: [{ cardId: 'serra-angel', owner: 'AI_1' }] }), ...angels(3, 'AI_1'), ...lands('forest', 1, 'AI_1')], { ...DECK, life: 60 }, DECK));
    assert.equal(named(his, 'serra-angel', 'AI_1').length, 4, his.log.slice(-6).join(' | '));
    const heights = table([on('w', LION)], [on('b', 'Windbrisk Heights', 'AI_1', { hidden: [{ cardId: 'serra-angel', owner: 'AI_1' }] }), ...angels(3, 'AI_1'), ...lands('plains', 1, 'AI_1')], { ...DECK, life: 60 }, DECK);
    const after = auto.arenaExecuteSingleAiStep({ ...heights, activeSeatId: 'AI_1', phase: 'MAIN_2', turnFlags: { ...heights.turnFlags, attackersBySeat: { AI_1: 3 } } }, 'END_TURN', 0);
    assert.equal(after.nextStage, 'END_TURN');
    const digs = rival(table([], [], DECK, { deck }), 'Mosswort Bridge');
    assert.equal(named(digs, 'Mosswort Bridge', 'AI_1')[0].hidden?.[0].cardId, 'serra-angel');
  }],
];
let bad = 0;
for (const [name, run] of tests) {
  try { run(); console.log(`ok - ${name}`); } catch (e) { bad += 1; console.log(`FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`); }
}
if (bad) process.exit(1);
