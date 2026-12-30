// As 100 criaturas lendárias do Commander: cada uma faz na mesa o que o texto oficial diz.
import assert from 'node:assert/strict';
import legendsJson from '../../data/cards.legends.json';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, ArenaTarget, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { getCardScripts } from '../cardScripts';
import { CARDS_BY_ID } from '../catalog';
import { refreshStatics } from '../statics';
import { creatureManaRule, tapManaOfCreature } from '../scryfallCard';
import { isLegalCommanderCard } from '../formats';
import { LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

const LEGENDS = legendsJson as unknown as Array<{ card: { id: string; colors: string[] }; exactName: string; textPt?: string }>;
const id = (slug: string) => {
  const full = `sf_${slug}`;
  assert.ok(CARDS_BY_ID.has(full), `carta fora do catálogo: ${slug}`);
  return full;
};
const LION = 'elite-vanguard'; // 2/1 branca
const GUIDE = 'goblin-guide'; // 2/2 vermelha
const DRAGON = 'shivan-dragon'; // 5/5 vermelha
const on = (key: string, slug: string, seat: SeatId = 'PLAYER', extra: Partial<ArenaPermanent> = {}) =>
  perm(key, CARDS_BY_ID.has(slug) ? slug : id(slug), seat, extra);
const lands = (n: number, seat: SeatId = 'PLAYER') => Array.from({ length: n }, (_, i) => perm(`land${i}`, 'forest', seat));
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const face = (seatId: SeatId): ArenaTarget => ({ seatId, face: true });
const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);
const size = (s: ArenaDuelState, key: string) => {
  const p = get(s, key);
  assert.ok(p, `${key} não está no campo`);
  const { power, toughness } = duel.arenaGetEffectiveStats(s, p);
  return `${power}/${toughness}`;
};
const tokens = (s: ArenaDuelState, seat: SeatId = 'PLAYER') => s.seats[seat].battlefield.filter((p) => p.isToken);
const tokenSizes = (s: ArenaDuelState, seat: SeatId = 'PLAYER') =>
  tokens(s, seat).map((p) => size(s, p.instanceId)).sort().join(' ');
const has = (s: ArenaDuelState, key: string, keyword: string) => {
  const p = get(s, key);
  assert.ok(p, `${key} não está no campo`);
  return duel.arenaHasKeyword(p, keyword);
};

/** Resolves the stack; `want` picks the target when it is on offer, otherwise the first option. */
function resolve(start: ArenaDuelState, want?: ArenaTarget | null): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 80; i += 1) {
    if (s.winnerTeam) return s;
    if (s.pendingHandReveal) {
      s = duel.arenaResolveHandReveal(s, 0);
      continue;
    }
    if (s.pendingScry) {
      s = duel.arenaResolveScry(s, s.pendingScry.cardIds.map(() => 'TOP' as const));
      continue;
    }
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    if (choice) {
      const wanted = want && choice.targets.find((t) => t.seatId === want.seatId && t.permanentId === want.permanentId);
      if (want) assert.ok(wanted, `alvo não oferecido: ${JSON.stringify(want)}`);
      s = duel.arenaChooseTriggerTarget(s, choice.itemId, want === null ? undefined : (wanted || choice.targets[0]));
      continue;
    }
    if (s.stack.length === 0) return s;
    s = duel.arenaResolveTopOfStack(s);
  }
  throw new Error('a pilha não esvaziou');
}

const table = (mine: ArenaPermanent[], theirs: ArenaPermanent[] = [], me = {}, foe = {}) =>
  refreshStatics(scene({ battlefield: mine, ...me }, { battlefield: theirs, ...foe }));
function cast(s: ArenaDuelState, cardId: string, target?: ArenaTarget, seat: SeatId = 'PLAYER') {
  const handId = `${cardId}#h${s.log.length}`;
  const ready = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], hand: [...s.seats[seat].hand, handId] } } };
  const next = duel.arenaPushSpellToStack(ready, seat, handId, target);
  assert.ok(next.stack.length > ready.stack.length, `${cardId} não foi conjurada: ${next.log.at(-1)}`);
  return next;
}
const attack = (s: ArenaDuelState, ...keys: string[]) => {
  const next = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, keys, 'AI_1');
  assert.deepEqual([...next.combat.attackers].sort(), [...keys].sort(), 'atacantes recusados');
  return next;
};
const strike = (s: ArenaDuelState) => resolve(duel.arenaResolveCombat(resolve(duel.arenaAssignBlockers(s, []))));
function use(s: ArenaDuelState, key: string, index = 0, target?: ArenaTarget) {
  const [ab] = [parseCardActivatedAbilities(CARDS_BY_ID.get(get(s, key)!.cardId)!)[index]];
  assert.ok(ab, 'habilidade não encontrada');
  return auto.arenaActivateCardAbilitySmart(s, 'PLAYER', key, ab, target);
}
/** The other side kills it with a real spell, whoever's turn it is. */
const kill = (s: ArenaDuelState, seat: SeatId, key: string, want?: ArenaTarget) => {
  const killer: SeatId = seat === 'PLAYER' ? 'AI_1' : 'PLAYER';
  const ready = { ...s, seats: { ...s.seats, [killer]: { ...s.seats[killer], manaPool: LOTS } } };
  return resolve(cast(ready, 'murder', { seatId: seat, permanentId: key }, killer), want);
};

const tests: Array<[string, () => void]> = [
  ['São 100, cinco por dupla de cores e dez por cor, lidas por inteiro, em português e legais como comandante', () => {
    const pairs = new Map<string, number>();
    for (const { card, exactName, textPt } of LEGENDS) {
      const def = CARDS_BY_ID.get(card.id);
      assert.ok(def, exactName);
      const pair = [...def.colors].sort().join('');
      pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
      assert.deepEqual(getCardScripts(def).unread, [], `${exactName}: texto não lido`);
      assert.ok(textPt, `${exactName}: sem texto em português`);
      assert.ok(isLegalCommanderCard(def.id), `${exactName}: não pode ser comandante`);
    }
    assert.equal(LEGENDS.length, 100);
    assert.equal(pairs.size, 15);
    for (const [pair, n] of pairs) assert.equal(n, pair.length === 2 ? 5 : 10, pair);
  }],
  // ── Branco e azul ──
  ['Isperia compra quando atacam você', () => {
    const s = { ...table([on('me', 'isperia-supreme-judge')], [on('a', LION, 'AI_1'), on('b', LION, 'AI_1')]), activeSeatId: 'AI_1' as SeatId };
    const next = resolve(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a', 'b'], 'PLAYER'));
    assert.equal(next.seats.PLAYER.hand.length, 2);
  }],
  ['Geist of Saint Traft ataca com um Anjo 4/4 que some no fim do combate', () => {
    let s = resolve(attack(table([on('me', 'geist-of-saint-traft')]), 'me'));
    assert.equal(tokenSizes(s), '4/4');
    assert.ok(tokens(s)[0].tapped);
    s = strike(s);
    assert.equal(s.seats.AI_1.life, 14);
    assert.equal(tokens(s).length, 0);
  }],
  ['Tura cria um Soldado por mágica instantânea, e não por criatura', () => {
    let s = resolve(cast(table([on('me', 'tura-kennerud-skyknight')]), 'shock', face('AI_1')));
    assert.equal(tokenSizes(s), '1/1');
    s = resolve(cast(s, LION));
    assert.equal(tokens(s).length, 1);
  }],
  ['Raff: vira duas criaturas e compra; a habilidade dá +1/+1 e vigilância', () => {
    let s = table([on('me', 'raff-weatherlight-stalwart'), on('a', LION), on('b', GUIDE)]);
    s = resolve(cast(s, 'shock', face('AI_1')));
    assert.equal(s.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 2);
    assert.equal(s.seats.PLAYER.hand.length, 1);
    s = resolve(use(s, 'me'));
    assert.equal(size(s, 'a'), '3/2');
    assert.ok(has(s, 'a', 'VIGILANCE'));
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(size(s, 'a'), '2/1');
  }],
  ['Malcator entra com um Golem 3/3, e outro no fim do turno só com três artefatos', () => {
    let s = resolve(cast(table([]), id('malcator-purity-overseer')));
    assert.equal(tokenSizes(s), '3/3');
    const alone = resolve(duel.arenaPassTurn(s));
    assert.equal(tokens(alone).length, 1);
    s = resolve(cast(resolve(cast(s, 'ornithopter')), 'ornithopter'));
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(tokenSizes(s), '3/3 3/3');
  }],
  // ── Branco e preto ──
  ['Elenda cresce com as mortes e deixa Vampiros iguais ao poder', () => {
    let s = table([on('me', 'elenda-the-dusk-rose'), on('a', LION)], [on('b', LION, 'AI_1')]);
    s = kill(kill(s, 'PLAYER', 'a'), 'AI_1', 'b');
    assert.equal(size(s, 'me'), '3/3');
    s = kill(s, 'PLAYER', 'me');
    assert.equal(tokenSizes(s), '1/1 1/1 1/1');
    assert.ok(has(s, tokens(s)[0].instanceId, 'LIFELINK'));
  }],
  ['Kambal cobra 2 de vida só por mágica que não é de criatura', () => {
    let s = resolve(cast({ ...table([on('me', 'kambal-consul-of-allocation')]), activeSeatId: 'AI_1' }, LION, undefined, 'AI_1'));
    assert.equal(s.seats.AI_1.life, 20);
    s = resolve(cast(s, 'opt', undefined, 'AI_1'));
    assert.equal(s.seats.AI_1.life, 18);
    assert.equal(s.seats.PLAYER.life, 22);
  }],
  ['Karlov cresce ao ganhar vida e exila tirando seis marcadores', () => {
    let s = table([on('me', 'karlov-of-the-ghost-council'), on('elas', 'elas-il-kor-sadistic-pilgrim')], [on('big', DRAGON, 'AI_1')]);
    assert.equal(use(s, 'me', 0, at('AI_1', 'big')).stack.length, 0, 'sem marcadores não ativa');
    for (let i = 0; i < 3; i += 1) s = resolve(cast(s, LION));
    assert.equal(size(s, 'me'), '8/8');
    s = resolve(use(s, 'me', 0, at('AI_1', 'big')));
    assert.equal(size(s, 'me'), '2/2');
    assert.deepEqual(s.seats.AI_1.exile.map((c) => c.split('#')[0]), [DRAGON]);
  }],
  ['Elas: +1 de vida quando outra entra, 1 de dano quando outra morre', () => {
    let s = resolve(cast(table([on('me', 'elas-il-kor-sadistic-pilgrim'), on('a', LION)]), GUIDE));
    assert.equal(s.seats.PLAYER.life, 21);
    s = kill(s, 'PLAYER', 'a');
    assert.equal(s.seats.AI_1.life, 19);
  }],
  ['Vona paga 7 de vida e destrói uma permanente que não é terreno', () => {
    const s = table([on('me', 'vona-butcher-of-magan')], [on('big', DRAGON, 'AI_1'), perm('l', 'forest', 'AI_1')]);
    const next = resolve(use(s, 'me', 0, at('AI_1', 'big')));
    assert.equal(get(next, 'big'), undefined);
    assert.equal(next.seats.PLAYER.life, 13);
    assert.ok(get(resolve(use(s, 'me', 0, at('AI_1', 'l'))), 'l'));
    assert.equal(use({ ...s, activeSeatId: 'AI_1' }, 'me', 0, at('AI_1', 'big')).stack.length, 0, 'só no próprio turno');
  }],
  // ── Vermelho e branco ──
  ['Brion arremessa a criatura sacrificada e ganha a vida do dano', () => {
    const s = resolve(use(table([on('me', 'brion-stoutarm'), on('big', DRAGON)]), 'me', 0, face('AI_1')));
    assert.equal(get(s, 'big'), undefined);
    assert.equal(s.seats.AI_1.life, 15);
    assert.equal(s.seats.PLAYER.life, 25);
  }],
  ["Tori D'Avenant: +1/+1 aos outros, atropelar nos vermelhos, desvira os brancos", () => {
    const s = resolve(attack(table([on('me', 'tori-d-avenant-fury-rider'), on('w', LION), on('r', GUIDE)]), 'me', 'w', 'r'));
    assert.equal(size(s, 'me'), '3/3');
    assert.equal(size(s, 'w'), '3/2');
    assert.equal(size(s, 'r'), '3/3');
    assert.ok(has(s, 'r', 'TRAMPLE') && !has(s, 'w', 'TRAMPLE'));
    assert.ok(!get(s, 'w')!.tapped && get(s, 'r')!.tapped);
  }],
  ['Tajic só ganha +5/+5 atacando com mais duas', () => {
    const s = table([on('me', 'tajic-blade-of-the-legion'), on('a', LION), on('b', GUIDE)]);
    assert.equal(size(resolve(attack(s, 'me', 'a')), 'me'), '2/2');
    assert.equal(size(resolve(attack(s, 'me', 'a', 'b')), 'me'), '7/7');
    assert.ok(get(kill(s, 'PLAYER', 'me'), 'me'), 'indestrutível');
  }],
  ['Anax e Cymede: heroico só quando a sua mágica mira neles', () => {
    const s = table([on('me', 'anax-and-cymede'), on('a', DRAGON)]);
    assert.equal(size(resolve(cast(s, id('giant-growth'), at('PLAYER', 'a'))), 'me'), '3/2');
    const next = resolve(cast(s, id('giant-growth'), at('PLAYER', 'me')));
    assert.equal(size(next, 'me'), '7/6');
    assert.equal(size(next, 'a'), '6/6');
    assert.ok(has(next, 'a', 'TRAMPLE'));
  }],
  ['Ash só ganha o marcador depois de duas permanentes no turno', () => {
    let s = table([on('me', 'ash-party-crasher')]);
    assert.equal(size(resolve(attack(resolve(cast(s, LION)), 'me')), 'me'), '2/2');
    s = resolve(cast(resolve(cast(s, LION)), LION));
    assert.equal(size(resolve(attack(s, 'me')), 'me'), '3/3');
  }],
  // ── Verde e branco ──
  ['Trostani ganha a resistência da criatura e povoa', () => {
    let s = resolve(cast(table([on('me', 'trostani-selesnya-s-voice')]), DRAGON));
    assert.equal(s.seats.PLAYER.life, 25);
    s = resolve(cast(s, id('malcator-purity-overseer')));
    assert.equal(s.seats.PLAYER.life, 29);
    s = resolve(use(s, 'me'));
    assert.equal(tokenSizes(s), '3/3 3/3');
    assert.equal(s.seats.PLAYER.life, 32);
  }],
  ['Emmara cria um Soldado com vínculo com a vida ao virar', () => {
    const s = resolve(attack(table([on('me', 'emmara-soul-of-the-accord', 'PLAYER', { seen: { tapped: false, plusOne: 0 } })]), 'me'));
    assert.equal(tokenSizes(s), '1/1');
    assert.ok(has(s, tokens(s)[0].instanceId, 'LIFELINK'));
  }],
  ['Aragorn e Arwen: marcadores nas outras e 1 de vida por outra criatura, ao entrar e ao atacar', () => {
    let s = resolve(cast(table([on('a', LION), on('b', GUIDE)]), id('aragorn-and-arwen-wed')));
    assert.equal(size(s, 'a'), '3/2');
    assert.equal(s.seats.PLAYER.life, 22);
    s = table([on('me', 'aragorn-and-arwen-wed'), on('a', LION)]);
    s = resolve(attack(s, 'me'));
    assert.equal(size(s, 'a'), '3/2');
    assert.equal(size(s, 'me'), '3/6');
    assert.equal(s.seats.PLAYER.life, 21);
  }],
  ['Wylie Duke tem vigilância: atacar não compra; virar compra e dá 1 de vida', () => {
    const s = table([on('me', 'wylie-duke-atiin-hero'), on('raff', 'raff-weatherlight-stalwart')]);
    const atk = resolve(attack(s, 'me'));
    assert.equal(atk.seats.PLAYER.hand.length, 0);
    const next = resolve(cast(s, 'shock', face('AI_1')));
    assert.equal(next.seats.PLAYER.life, 21);
    assert.equal(next.seats.PLAYER.hand.length, 2);
  }],
  ['Dromoka reforça a criatura de menor resistência', () => {
    const s = resolve(attack(table([on('me', 'dromoka-the-eternal'), on('a', LION)]), 'me'));
    assert.equal(size(s, 'a'), '4/3');
    assert.equal(size(s, 'me'), '5/5');
  }],
  // ── Azul e preto ──
  ['Silumgar toma a criatura e a devolve quando sai', () => {
    let s = table([], [on('big', DRAGON, 'AI_1'), on('a', LION, 'AI_1')]);
    s = resolve(cast(s, id('dragonlord-silumgar')), at('AI_1', 'big'));
    assert.ok(s.seats.PLAYER.battlefield.some((p) => p.instanceId === 'big'));
    const boss = s.seats.PLAYER.battlefield.find((p) => p.cardId.startsWith(id('dragonlord-silumgar')))!;
    s = resolve(duel.arenaPassTurn(s));
    assert.ok(s.seats.PLAYER.battlefield.some((p) => p.instanceId === 'big'), 'fica depois do turno');
    s = kill(s, 'PLAYER', boss.instanceId);
    assert.ok(s.seats.AI_1.battlefield.some((p) => p.instanceId === 'big'));
  }],
  ['Wydwen paga 1 de vida e volta para a mão', () => {
    const s = resolve(use(table([on('me', 'wydwen-the-biting-gale')]), 'me'));
    assert.equal(get(s, 'me'), undefined);
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.equal(s.seats.PLAYER.life, 19);
  }],
  ['Comandante devolvido para a mão fica na mão, sem taxa, ou vai para a zona de comando se o dono quiser', () => {
    const wydwen = id('wydwen-the-biting-gale');
    const lead = { commanderCardId: wydwen, commanderInZone: false, commanderTax: 2 };
    const start = table([on('me', wydwen, 'PLAYER', { isCommander: true })], [], { ...lead, manaPool: LOTS });
    const asked = duel.arenaResolveTopOfStack(use(start, 'me'));
    assert.match(asked.pendingHandReveal?.title ?? '', /zona de comando|mão/i, 'o dono escolhe');
    const kept = duel.arenaResolveHandReveal(asked, 0);
    assert.equal(kept.seats.PLAYER.commanderInZone, false);
    assert.equal(kept.seats.PLAYER.hand.length, 1);
    const back = resolve(duel.arenaPushSpellToStack({ ...kept, seats: { ...kept.seats, PLAYER: { ...kept.seats.PLAYER, manaPool: { ...NO_MANA, U: 1, B: 1, C: 2 } } } }, 'PLAYER', kept.seats.PLAYER.hand[0]));
    const again = back.seats.PLAYER.battlefield[0];
    assert.equal(again?.isCommander, true, 'continua sendo o comandante, pelo preço impresso');
    assert.equal(back.seats.PLAYER.commanderTax, 2, 'conjurar da mão não aumenta a taxa');
    const home = duel.arenaResolveHandReveal(asked, 1);
    assert.equal(home.seats.PLAYER.commanderInZone, true);
    assert.equal(home.seats.PLAYER.hand.length, 0);
    // Do rival: nada a perguntar, fica na mão.
    const foe = resolve(cast(table([], [on('foe', wydwen, 'AI_1', { isCommander: true })], { manaPool: LOTS }, lead), id('unsummon'), at('AI_1', 'foe')));
    assert.equal(foe.seats.AI_1.commanderInZone, false);
    assert.deepEqual(foe.seats.AI_1.hand, [wydwen]);
    // Morta, volta para a zona de comando.
    assert.equal(kill(start, 'PLAYER', 'me').seats.PLAYER.commanderInZone, true);
  }],
  ['Obyra só conta outra Fada', () => {
    let s = resolve(cast(table([on('me', 'obyra-dreaming-duelist')]), LION));
    assert.equal(s.seats.AI_1.life, 20);
    s = resolve(cast(s, id('wydwen-the-biting-gale')));
    assert.equal(s.seats.AI_1.life, 19);
  }],
  ['Eloise investiga quando outra criatura morre', () => {
    const s = kill(table([on('me', 'eloise-nephalia-sleuth'), on('a', LION)]), 'PLAYER', 'a');
    assert.equal(tokens(s).length, 1);
    assert.match(tokens(s)[0].tokenName ?? '', /pista|clue/i);
    const used = duel.arenaActivateToken(s, 'PLAYER', tokens(s)[0].instanceId);
    assert.ok(used.stack.some((i) => i.cardId === id('eloise-nephalia-sleuth')), 'usar a Pista é sacrificar uma ficha');
  }],
  ['Krydle: dano de combate drena 1, tritura 1; pagar {2} deixa sem bloqueio', () => {
    const s = strike(resolve(attack(table([on('me', 'krydle-of-baldur-s-gate')]), 'me')));
    assert.equal(s.seats.AI_1.life, 18);
    assert.equal(s.seats.PLAYER.life, 21);
    assert.equal(s.seats.AI_1.graveyard.length, 1);
    const atk = resolve(attack(table([on('me', 'krydle-of-baldur-s-gate'), on('a', LION)], [on('w', GUIDE, 'AI_1')]), 'a'), at('PLAYER', 'a'));
    const blocked = duel.arenaAssignBlockers(atk, [{ attackerId: 'a', blockerId: 'w' }]);
    assert.equal(resolve(duel.arenaResolveCombat(resolve(blocked))).seats.AI_1.life, 18);
  }],
  // ── Azul e vermelho ──
  ['Niv-Mizzet vira, compra e causa 1 de dano', () => {
    const s = resolve(use(table([on('me', 'niv-mizzet-the-firemind')], [on('a', LION, 'AI_1')]), 'me'), at('AI_1', 'a'));
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.equal(get(s, 'a'), undefined);
  }],
  ['The Locust God cria um Inseto por carta e volta para a mão ao morrer', () => {
    let s = resolve(use(table([on('me', 'the-locust-god')]), 'me'));
    assert.equal(tokenSizes(s), '1/1');
    assert.ok(has(s, tokens(s)[0].instanceId, 'FLYING') && has(s, tokens(s)[0].instanceId, 'HASTE'));
    s = kill(s, 'PLAYER', 'me');
    assert.ok(!s.seats.PLAYER.hand.some((h) => h.startsWith(id('the-locust-god'))), 'só no fim do turno');
    s = resolve(duel.arenaPassTurn(s));
    assert.ok(s.seats.PLAYER.hand.some((h) => h.startsWith(id('the-locust-god'))));
  }],
  ['Balmor dá +1/+0 e atropelar até o fim do turno', () => {
    const s = resolve(cast(table([on('me', 'balmor-battlemage-captain'), on('a', LION)]), 'shock', face('AI_1')));
    assert.equal(size(s, 'a'), '3/1');
    assert.equal(size(s, 'me'), '2/3');
    assert.ok(has(s, 'a', 'TRAMPLE'));
  }],
  ['Jori En e Kraum contam só a segunda mágica do turno', () => {
    let s = table([on('jori', 'jori-en-ruin-diver'), on('kraum', 'kraum-violent-cacophony')]);
    s = resolve(cast(s, 'shock', face('AI_1')));
    assert.equal(s.seats.PLAYER.hand.length, 0);
    s = resolve(cast(s, 'shock', face('AI_1')));
    assert.equal(s.seats.PLAYER.hand.length, 2);
    assert.equal(size(s, 'kraum'), '3/4');
    s = resolve(cast(s, 'shock', face('AI_1')));
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  // ── Verde e azul ──
  ['Edric compra uma carta por criatura que acerta o rival', () => {
    const s = strike(resolve(attack(table([on('me', 'edric-spymaster-of-trest'), on('a', LION)]), 'me', 'a')));
    assert.equal(s.seats.AI_1.life, 16);
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  ['Zimone põe o terreno virado e compra duas com oito terrenos', () => {
    let s = resolve(use(table([on('me', 'zimone-quandrix-prodigy')], [], { hand: ['mountain#h0'] }), 'me', 0));
    const land = s.seats.PLAYER.battlefield.find((p) => p.cardId.startsWith('mountain'));
    assert.ok(land?.tapped);
    s = resolve(use(table([on('me', 'zimone-quandrix-prodigy'), ...lands(7)]), 'me', 1));
    assert.equal(s.seats.PLAYER.hand.length, 1);
    s = resolve(use(table([on('me', 'zimone-quandrix-prodigy'), ...lands(8)]), 'me', 1));
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  ['Arwen: vidência 2 põe um marcador na criatura alvo', () => {
    const s = resolve(use(table([on('me', 'arwen-undomiel'), on('a', LION)]), 'me'), at('PLAYER', 'a'));
    assert.equal(size(s, 'a'), '3/2');
  }],
  ['Gretchen compra e põe um terreno da mão', () => {
    const s = resolve(use(table([on('me', 'gretchen-titchwillow')]), 'me'));
    assert.ok(s.seats.PLAYER.battlefield.some((p) => p.cardId.startsWith('mountain') && !p.tapped));
    assert.equal(s.seats.PLAYER.hand.length, 0);
  }],
  ['Kaseto: criatura sem bloqueio; Cobra ganha +2/+2', () => {
    const s = table([on('me', 'kaseto-orochi-archmage'), on('a', LION)], [on('w', GUIDE, 'AI_1')]);
    assert.equal(size(resolve(use(s, 'me', 0, at('PLAYER', 'me'))), 'me'), '4/4');
    const lion = resolve(use(s, 'me', 0, at('PLAYER', 'a')));
    assert.equal(size(lion, 'a'), '2/1');
    const blocked = duel.arenaAssignBlockers(resolve(attack(lion, 'a')), [{ attackerId: 'a', blockerId: 'w' }]);
    assert.equal(resolve(duel.arenaResolveCombat(resolve(blocked))).seats.AI_1.life, 18);
  }],
  // ── Preto e vermelho ──
  ['The Scorpion God: marcador -1/-1, compra quando morre com ele, volta para a mão', () => {
    let s = resolve(use(table([on('me', 'the-scorpion-god')], [on('big', DRAGON, 'AI_1'), on('a', LION, 'AI_1')]), 'me', 0, at('AI_1', 'big')));
    assert.equal(size(s, 'big'), '4/4');
    s = kill(s, 'AI_1', 'big');
    assert.equal(s.seats.PLAYER.hand.length, 1);
    s = kill(s, 'AI_1', 'a');
    assert.equal(s.seats.PLAYER.hand.length, 1, 'sem marcador não compra');
    s = resolve(duel.arenaPassTurn(kill(s, 'PLAYER', 'me')));
    assert.ok(s.seats.PLAYER.hand.some((h) => h.startsWith(id('the-scorpion-god'))));
  }],
  ['Juri cresce com sacrifício e causa dano igual ao poder ao morrer', () => {
    let s = resolve(use(table([on('me', 'juri-master-of-the-revue'), on('brion', 'brion-stoutarm'), on('o', 'ornithopter')]), 'brion', 0, face('AI_1')));
    assert.equal(size(s, 'me'), '2/2');
    s = kill(s, 'PLAYER', 'me', face('AI_1'));
    assert.equal(s.seats.AI_1.life, 18);
  }],
  ['Garna: atacando compra; fora do ataque causa 1 de dano', () => {
    let s = kill(table([on('me', 'garna-bloodfist-of-keld'), on('a', LION)]), 'PLAYER', 'a');
    assert.equal(s.seats.AI_1.life, 19);
    assert.equal(s.seats.PLAYER.hand.length, 0);
    s = kill(resolve(attack(table([on('me', 'garna-bloodfist-of-keld'), on('a', LION)]), 'a')), 'PLAYER', 'a');
    assert.equal(s.seats.AI_1.life, 20);
    assert.equal(s.seats.PLAYER.hand.length, 1);
    s = resolve(attack(table([on('me', 'garna-bloodfist-of-keld'), on('a', LION)], [on('w', DRAGON, 'AI_1')]), 'a'));
    s = resolve(duel.arenaResolveCombat(resolve(duel.arenaAssignBlockers(s, [{ attackerId: 'a', blockerId: 'w' }]))));
    assert.equal(get(s, 'a'), undefined);
    assert.equal(s.seats.PLAYER.hand.length, 1, 'morrer no dano de combate também conta');
    assert.equal(s.seats.AI_1.life, 20);
  }],
  ['Totentanz cria um Rato que não bloqueia; o Rato morto não cria outro', () => {
    let s = kill(table([on('me', 'totentanz-swarm-piper'), on('a', LION)], [on('w', GUIDE, 'AI_1')]), 'PLAYER', 'a');
    assert.equal(tokenSizes(s), '1/1');
    const [rat] = tokens(s);
    assert.equal(duel.arenaCanBlock(rat, get(s, 'w')!, s), false);
    s = resolve(attack({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: s.seats.PLAYER.battlefield.map((p) => ({ ...p, summoningSickness: false })) } } }, rat.instanceId));
    s = resolve(use(s, 'me', 0, at('PLAYER', rat.instanceId)));
    assert.ok(has(s, rat.instanceId, 'DEATHTOUCH'));
    s = kill(s, 'PLAYER', rat.instanceId);
    assert.equal(tokens(s).length, 0);
  }],
  ['Sauron toma a criatura até o fim do turno, e a habilidade dá +2/+0 e tira 2 de vida', () => {
    let s = resolve(cast(table([], [on('big', DRAGON, 'AI_1', { tapped: true })]), id('sauron-the-lidless-eye')));
    const stolen = s.seats.PLAYER.battlefield.find((p) => p.instanceId === 'big');
    assert.ok(stolen && !stolen.tapped && duel.arenaCanAttack(stolen, s));
    const boss = s.seats.PLAYER.battlefield.find((p) => p.instanceId !== 'big')!;
    s = resolve(use(s, boss.instanceId));
    assert.equal(size(s, 'big'), '7/5');
    assert.equal(s.seats.AI_1.life, 18);
    s = resolve(duel.arenaPassTurn(s));
    assert.ok(s.seats.AI_1.battlefield.some((p) => p.instanceId === 'big'));
  }],
  // ── Preto e verde ──
  ['Glissa devolve um artefato quando a criatura do rival morre', () => {
    const s = table([on('me', 'glissa-the-traitor'), on('m', LION)], [on('a', LION, 'AI_1')], { graveyard: ['sol-ring', 'shock'] });
    assert.equal(kill(s, 'PLAYER', 'm').seats.PLAYER.hand.length, 0);
    const next = kill(s, 'AI_1', 'a');
    assert.deepEqual(next.seats.PLAYER.hand.map((h) => h.split('#')[0]), ['sol-ring']);
    assert.ok(next.seats.PLAYER.graveyard.includes('shock'));
  }],
  ['Dina tira 1 de vida quando você ganha, e soma o poder da sacrificada', () => {
    let s = resolve(cast(table([on('me', 'dina-soul-steeper'), on('elas', 'trostani-selesnya-s-voice')]), LION));
    assert.equal(s.seats.AI_1.life, 19);
    s = resolve(use(table([on('me', 'dina-soul-steeper'), on('big', DRAGON)]), 'me'));
    assert.equal(size(s, 'me'), '6/3');
    assert.equal(get(s, 'big'), undefined);
  }],
  ['Lathril cria Elfos iguais ao dano e, com dez, tira 10 de vida', () => {
    let s = strike(resolve(attack(table([on('me', 'lathril-blade-of-the-elves')]), 'me')));
    assert.equal(tokenSizes(s), '1/1 1/1');
    const elves = (n: number) => Array.from({ length: n }, (_, i) => perm(`e${i}`, 'llanowar-elves', 'PLAYER'));
    assert.equal(use(table([on('me', 'lathril-blade-of-the-elves'), ...elves(9)]), 'me').stack.length, 0, 'nove não bastam');
    s = resolve(use(table([on('me', 'lathril-blade-of-the-elves'), ...elves(10)]), 'me'));
    assert.equal(s.seats.AI_1.life, 10);
    assert.equal(s.seats.PLAYER.life, 30);
    assert.ok(s.seats.PLAYER.battlefield.every((p) => p.tapped));
  }],
  ['Nath: descarte ao acaso na manutenção e um Elfo por descarte', () => {
    let s = { ...table([on('me', 'nath-of-the-gilt-leaf')], [], {}, { hand: ['shock#1', 'opt#2'] }), activeSeatId: 'AI_1' as SeatId };
    const before = s.seats.AI_1.hand.length;
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(s.activeSeatId, 'PLAYER');
    assert.equal(s.seats.AI_1.hand.length, before - 1);
    assert.equal(tokenSizes(s), '1/1');
  }],
  ['Grismold dá uma Planta a cada jogador e cresce quando uma ficha morre', () => {
    let s = resolve(duel.arenaPassTurn(table([on('me', 'grismold-the-dreadsower')])));
    assert.equal(tokenSizes(s), '1/1');
    assert.equal(tokenSizes(s, 'AI_1'), '1/1');
    s = kill(s, 'AI_1', tokens(s, 'AI_1')[0].instanceId);
    assert.equal(size(s, 'me'), '4/4');
  }],
  // ── Vermelho e verde ──
  ['Atarka divide 5 de dano entre as criaturas do rival', () => {
    const s = resolve(cast(table([], [on('a', LION, 'AI_1'), on('b', GUIDE, 'AI_1')]), id('dragonlord-atarka')));
    assert.equal(get(s, 'a'), undefined);
    assert.equal(get(s, 'b'), undefined);
    assert.equal(s.seats.AI_1.life, 20);
  }],
  ['Stonebrow: +2/+2 só para quem ataca com atropelar', () => {
    const s = resolve(attack(table([on('me', 'stonebrow-krosan-hero'), on('a', LION)]), 'me', 'a'));
    assert.equal(size(s, 'me'), '6/6');
    assert.equal(size(s, 'a'), '2/1');
  }],
  ['Borborygmos: marcador em cada criatura sua ao acertar o rival', () => {
    const s = strike(resolve(attack(table([on('me', 'borborygmos'), on('a', LION)]), 'me')));
    assert.equal(size(s, 'me'), '7/8');
    assert.equal(size(s, 'a'), '3/2');
  }],
  ['Radha gera {R}{R} ao atacar e {G} virando', () => {
    const base = table([on('me', 'radha-heir-to-keld')], [], { manaPool: NO_MANA });
    assert.equal(resolve(attack(base, 'me')).seats.PLAYER.manaPool.R, 2);
    assert.equal(duel.arenaTapMana(base, 'PLAYER', 'me').seats.PLAYER.manaPool.G, 1);
  }],
  ['Criaturas que viram para gerar mana: só as cores impressas', () => {
    assert.deepEqual(tapManaOfCreature('{T}: Add {G}.'), ['G']);
    assert.deepEqual(tapManaOfCreature('Flying\n{T}: Add one mana of any color.'), ['W', 'U', 'B', 'R', 'G']);
    assert.deepEqual(tapManaOfCreature('{T}: Add {R}, {G}, or {W}.'), ['W', 'R', 'G']);
    assert.deepEqual(tapManaOfCreature('{T}: Add {G} for each Elf on the battlefield.'), ['G']);
    assert.equal(tapManaOfCreature('{T}: Add {G} for each unknown thing here.'), null);
    assert.equal(tapManaOfCreature('Whenever this creature attacks, add {R}.'), null);
    assert.equal(creatureManaRule('{T}: Add {C}{C}.'), 'TAP_ADD_CC');
    const base = table([on('me', 'radha-heir-to-keld')], [], { manaPool: NO_MANA });
    assert.deepEqual(duel.getProducibleManaColors(CARDS_BY_ID.get(id('radha-heir-to-keld'))!), ['G'], 'nunca {R}');
    assert.equal(duel.arenaTapMana({ ...base, seats: { ...base.seats, PLAYER: { ...base.seats.PLAYER, battlefield: [on('me', 'radha-heir-to-keld', 'PLAYER', { summoningSickness: true })] } } }, 'PLAYER', 'me').seats.PLAYER.manaPool.G, 0, 'recém-chegada não vira');
  }],
  ['Halana e Alena: marcadores iguais ao poder e ímpeto no começo do combate', () => {
    const s = resolve(duel.arenaBeginCombat(table([on('me', 'halana-and-alena-partners'), on('a', LION, 'PLAYER', { summoningSickness: true })])));
    assert.equal(size(s, 'a'), '4/3');
    assert.ok(duel.arenaCanAttack(get(s, 'a')!, s));
  }],
  // ── Só branco ──
  ['Linden dá 1 de vida por criatura branca que ataca', () => {
    const s = resolve(attack(table([on('me', 'linden-the-steadfast-queen'), on('w', LION), on('r', GUIDE)]), 'me', 'w', 'r'));
    assert.equal(s.seats.PLAYER.life, 22);
  }],
  ['Daxos: resistência igual à devoção, e vida quando outra entra ou morre', () => {
    let s = table([on('me', 'daxos-blessed-by-the-sun'), on('a', LION)]);
    assert.equal(size(s, 'me'), '2/3');
    s = resolve(cast(s, LION));
    assert.equal(size(s, 'me'), '2/4');
    s = kill(s, 'PLAYER', 'a');
    assert.equal(s.seats.PLAYER.life, 22);
  }],
  ['Anafenza reforça quando outra criatura entra', () => {
    const s = resolve(cast(table([on('me', 'anafenza-kin-tree-spirit')]), DRAGON));
    assert.equal(size(s, 'me'), '3/3');
  }],
  ['Syr Alin dá +1/+1 às outras ao atacar', () => {
    const s = resolve(attack(table([on('me', 'syr-alin-the-lion-s-claw'), on('a', LION)]), 'me'));
    assert.equal(size(s, 'a'), '3/2');
    assert.equal(size(s, 'me'), '4/4');
  }],
  ['Jazal: +X/+X aos atacantes, em que X é quantos atacam', () => {
    const s = resolve(use(resolve(attack(table([on('me', 'jazal-goldmane'), on('a', LION), on('b', GUIDE)]), 'me', 'a')), 'me'));
    assert.equal(size(s, 'me'), '6/6');
    assert.equal(size(s, 'a'), '4/3');
    assert.equal(size(s, 'b'), '2/2');
  }],
  ['Brigid causa 2 de dano a cada atacante do jogador alvo', () => {
    let s: ArenaDuelState = { ...table([on('me', 'brigid-hero-of-kinsbaile')], [on('a', LION, 'AI_1'), on('b', LION, 'AI_1'), on('c', LION, 'AI_1')]), activeSeatId: 'AI_1' };
    s = resolve(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a', 'b'], 'PLAYER'));
    s = resolve(use(s, 'me', 0, face('AI_1')));
    assert.deepEqual(s.seats.AI_1.battlefield.map((p) => p.instanceId), ['c']);
  }],
  ['Kirtar se sacrifica e exila a criatura atacante', () => {
    let s: ArenaDuelState = { ...table([on('me', 'lieutenant-kirtar')], [on('a', DRAGON, 'AI_1'), on('b', DRAGON, 'AI_1')]), activeSeatId: 'AI_1' };
    s = resolve(duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, ['a'], 'PLAYER'));
    s = resolve(use(s, 'me', 0, at('AI_1', 'a')));
    assert.deepEqual(s.seats.AI_1.battlefield.map((p) => p.instanceId), ['b']);
    assert.equal(s.seats.AI_1.exile.length, 1);
    assert.equal(get(s, 'me'), undefined);
  }],
  ['Loran destrói um artefato e faz os dois comprarem', () => {
    let s = resolve(cast(table([], [on('o', 'ornithopter', 'AI_1')]), id('loran-of-the-third-path')), at('AI_1', 'o'));
    assert.equal(get(s, 'o'), undefined);
    const loran = s.seats.PLAYER.battlefield[0].instanceId;
    s = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, battlefield: s.seats.PLAYER.battlefield.map((p) => ({ ...p, summoningSickness: false })) } } };
    s = resolve(use(s, loran, 0, face('AI_1')));
    assert.deepEqual([s.seats.PLAYER.hand.length, s.seats.AI_1.hand.length], [1, 1]);
  }],
  ['Yoshimaru cresce só com outra lendária', () => {
    let s = resolve(cast(table([on('me', 'yoshimaru-ever-faithful')]), LION));
    assert.equal(size(s, 'me'), '1/1');
    s = resolve(cast(s, id('rakka-mar')));
    assert.equal(size(s, 'me'), '2/2');
  }],
  ['Alharu dá marcadores a duas, e quem morre com marcador deixa um Espírito', () => {
    let s = resolve(cast(table([on('a', LION), on('b', GUIDE)]), id('alharu-solemn-ritualist')));
    assert.deepEqual([size(s, 'a'), size(s, 'b')], ['3/2', '3/3']);
    s = kill(s, 'PLAYER', 'a');
    assert.equal(tokenSizes(s), '1/1');
    assert.ok(has(s, tokens(s)[0].instanceId, 'FLYING'));
  }],
  // ── Só azul ──
  ['Talrand cria um Drake 2/2 que voa por mágica', () => {
    const s = resolve(cast(table([on('me', 'talrand-sky-summoner')]), 'shock', face('AI_1')));
    assert.equal(tokenSizes(s), '2/2');
    assert.ok(has(s, tokens(s)[0].instanceId, 'FLYING'));
  }],
  ['Arcanis compra três e volta para a mão', () => {
    let s = resolve(use(table([on('me', 'arcanis-the-omnipotent')]), 'me', 0));
    assert.equal(s.seats.PLAYER.hand.length, 3);
    s = resolve(use(s, 'me', 1));
    assert.equal(get(s, 'me'), undefined);
    assert.equal(s.seats.PLAYER.hand.length, 4);
  }],
  ['Meloku troca um terreno por uma Ilusão que voa', () => {
    const s = resolve(use(table([on('me', 'meloku-the-clouded-mirror'), ...lands(2)]), 'me'));
    assert.equal(tokenSizes(s), '1/1');
    assert.ok(has(s, tokens(s)[0].instanceId, 'FLYING'));
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.equal(use(table([on('me', 'meloku-the-clouded-mirror')]), 'me').stack.length, 0, 'sem terreno não ativa');
  }],
  ['Keiga toma uma criatura ao morrer', () => {
    const s = kill(table([on('me', 'keiga-the-tide-star')], [on('a', DRAGON, 'AI_1')]), 'PLAYER', 'me');
    assert.ok(s.seats.PLAYER.battlefield.some((p) => p.instanceId === 'a'));
  }],
  ['Sai cria um Tóptero por artefato e compra sacrificando dois', () => {
    let s = resolve(cast(resolve(cast(table([on('me', 'sai-master-thopterist')]), 'ornithopter')), 'ornithopter'));
    assert.equal(tokenSizes(s), '1/1 1/1');
    s = resolve(use(s, 'me'));
    assert.equal(s.seats.PLAYER.hand.length, 1);
    assert.equal(s.seats.PLAYER.battlefield.length, 3);
  }],
  ['Siani usa vidência ao atacar', () => {
    let s = attack(table([on('me', 'siani-eye-of-the-storm'), on('a', 'serra-angel'), on('b', LION)]), 'me', 'a', 'b');
    s = duel.arenaResolveTopOfStack(s);
    assert.equal(s.pendingScry?.cardIds.length, 2);
  }],
  ['Kefnet só ataca com sete cartas na mão', () => {
    const hand = (n: number) => Array.from({ length: n }, (_, i) => `mountain#${i}`);
    const six = table([on('me', 'kefnet-the-mindful')], [], { hand: hand(6) });
    assert.equal(duel.arenaCanAttack(get(six, 'me')!, six), false);
    const seven = resolve(use(six, 'me'));
    assert.equal(seven.seats.PLAYER.hand.length, 7);
    assert.ok(duel.arenaCanAttack(get(seven, 'me')!, seven));
  }],
  ['Grazilaxx compra uma vez quando suas criaturas acertam o rival', () => {
    const s = strike(resolve(attack(table([on('me', 'grazilaxx-illithid-scholar'), on('a', LION), on('b', LION)]), 'a', 'b')));
    assert.equal(s.seats.PLAYER.hand.length, 1);
  }],
  ['Timin vira uma criatura no começo do combate', () => {
    const s = resolve(duel.arenaBeginCombat(table([on('me', 'timin-youthful-geist')], [on('a', DRAGON, 'AI_1')])), at('AI_1', 'a'));
    assert.ok(get(s, 'a')!.tapped);
  }],
  ['Kami da Lua Crescente: cada jogador compra uma a mais', () => {
    let s = resolve(duel.arenaPassTurn(table([on('me', 'kami-of-the-crescent-moon')])));
    assert.equal(s.seats.AI_1.hand.length, 2);
    s = resolve(duel.arenaPassTurn(s));
    assert.equal(s.seats.PLAYER.hand.length, 2);
  }],
  // ── Só preto ──
  ['Ayara drena por criatura preta e compra sacrificando outra preta', () => {
    let s = resolve(cast(table([on('me', 'ayara-first-of-locthwain')]), LION));
    assert.equal(s.seats.AI_1.life, 20);
    assert.equal(use(s, 'me').stack.length, 0, 'branca não serve para o custo');
    s = resolve(cast(s, id('vraan-executioner-thane')));
    assert.equal(s.seats.AI_1.life, 19);
    assert.equal(s.seats.PLAYER.life, 21);
    s = resolve(use(s, 'me'));
    assert.equal(s.seats.PLAYER.hand.length, 1);
  }],
  ['Yahenni cresce com as mortes do rival e fica indestrutível', () => {
    let s = kill(table([on('me', 'yahenni-undying-partisan'), on('a', LION)], [on('b', LION, 'AI_1')]), 'AI_1', 'b');
    assert.equal(size(s, 'me'), '3/3');
    s = resolve(use(s, 'me'));
    assert.equal(get(s, 'a'), undefined);
    assert.ok(get(kill(s, 'PLAYER', 'me'), 'me'));
  }],
  ['Drana põe marcadores nos atacantes ao acertar', () => {
    const s = strike(resolve(attack(table([on('me', 'drana-liberator-of-malakir'), on('a', LION), on('b', LION)]), 'me', 'a')));
    assert.equal(size(s, 'me'), '3/4');
    assert.equal(size(s, 'a'), '3/2');
    assert.equal(size(s, 'b'), '2/1');
    assert.equal(s.seats.AI_1.life, 15, 'a iniciativa dá o marcador antes do dano normal');
  }],
  ['Kokusho tira 5 de vida ao morrer e devolve a você', () => {
    const s = kill(table([on('me', 'kokusho-the-evening-star')]), 'PLAYER', 'me');
    assert.equal(s.seats.AI_1.life, 15);
    assert.equal(s.seats.PLAYER.life, 25);
  }],
  ['Vraan drena 2, uma vez por turno', () => {
    let s = kill(table([on('me', 'vraan-executioner-thane'), on('a', LION), on('b', LION)]), 'PLAYER', 'a');
    s = kill(s, 'PLAYER', 'b');
    assert.equal(s.seats.AI_1.life, 18);
    assert.equal(s.seats.PLAYER.life, 22);
  }],
  ['Mirri cresce ao ferir uma criatura em combate', () => {
    let s = resolve(attack(table([on('me', 'mirri-the-cursed')], [on('w', 'serra-angel', 'AI_1')]), 'me'));
    s = resolve(duel.arenaResolveCombat(resolve(duel.arenaAssignBlockers(s, [{ attackerId: 'me', blockerId: 'w' }]))));
    assert.equal(get(s, 'me'), undefined, '4 de dano contra resistência 3');
    s = resolve(attack(table([on('me', 'mirri-the-cursed')], [on('w', id('talrand-sky-summoner'), 'AI_1'), on('v', id('siani-eye-of-the-storm'), 'AI_1')]), 'me'));
    s = resolve(duel.arenaResolveCombat(resolve(duel.arenaAssignBlockers(s, [{ attackerId: 'me', blockerId: 'v' }]))));
    assert.equal(size(s, 'me'), '4/3');
  }],
  ['Visara vira e destrói uma criatura', () => {
    const s = resolve(use(table([on('me', 'visara-the-dreadful')], [on('a', DRAGON, 'AI_1')]), 'me', 0, at('AI_1', 'a')));
    assert.equal(get(s, 'a'), undefined);
  }],
  ['Vito tira do rival a vida que você ganha', () => {
    let s = resolve(use(table([on('me', 'vito-thorn-of-the-dusk-rose'), on('a', DRAGON)]), 'me'));
    assert.ok(has(s, 'a', 'LIFELINK'));
    s = strike(resolve(attack(s, 'a')));
    assert.equal(s.seats.PLAYER.life, 25);
    assert.equal(s.seats.AI_1.life, 10);
  }],
  ['Lord Skitter cria um Rato no combate, e o Rato exila uma carta do cemitério do rival', () => {
    const s = resolve(duel.arenaBeginCombat(table([on('me', 'lord-skitter-sewer-king')], [], {}, { graveyard: ['shock'] })));
    assert.equal(tokenSizes(s), '1/1');
    assert.deepEqual(s.seats.AI_1.graveyard, []);
  }],
  ['Old Flitterfang: Comida se algo morreu no turno, e +2/+2 por sacrifício', () => {
    const base = table([on('me', 'old-flitterfang'), on('a', LION)]);
    assert.equal(tokens(resolve(duel.arenaPassTurn(base))).length, 0);
    const s = resolve(use(base, 'me'));
    assert.equal(size(s, 'me'), '5/6');
    assert.match(tokens(resolve(duel.arenaPassTurn(s)))[0]?.tokenName ?? '', /comida|food/i);
  }],
  // ── Só vermelho ──
  ['Krenko ganha o marcador e cria Goblins iguais ao poder', () => {
    const s = resolve(attack(table([on('me', 'krenko-tin-street-kingpin')]), 'me'));
    assert.equal(size(s, 'me'), '2/3');
    assert.equal(tokenSizes(s), '1/1 1/1');
  }],
  ['Lannery Storm cria um Tesouro ao atacar', () => {
    let s = resolve(attack(table([on('me', 'captain-lannery-storm')]), 'me'));
    const [gold] = tokens(s);
    assert.match(gold?.tokenName ?? '', /tesouro|treasure/i);
    s = resolve(duel.arenaActivateToken(s, 'PLAYER', gold.instanceId));
    assert.equal(tokens(s).length, 0);
    assert.equal(size(s, 'me'), '3/2');
  }],
  ['Pia e Kiran: dois Tópteros, e um artefato vira 2 de dano', () => {
    let s = resolve(cast(table([]), id('pia-and-kiran-nalaar')));
    assert.equal(tokenSizes(s), '1/1 1/1');
    s = resolve(use(s, s.seats.PLAYER.battlefield.find((p) => !p.isToken)!.instanceId, 0, face('AI_1')));
    assert.equal(s.seats.AI_1.life, 18);
    assert.equal(tokens(s).length, 1);
  }],
  ['Pashalik Mons: 1 de dano por Goblin morto, e dois Goblins por um', () => {
    let s = resolve(use(table([on('me', 'pashalik-mons'), on('g', GUIDE), on('a', LION)]), 'me'), face('AI_1'));
    assert.equal(get(s, 'g'), undefined);
    assert.equal(tokenSizes(s), '1/1 1/1');
    assert.equal(s.seats.AI_1.life, 19);
    s = kill(s, 'PLAYER', 'a');
    assert.equal(s.seats.AI_1.life, 19);
  }],
  ['Gimli causa 1 de dano ao dono da criatura morta', () => {
    const s = kill(table([on('me', 'gimli-counter-of-kills')], [on('a', LION, 'AI_1')]), 'AI_1', 'a');
    assert.equal(s.seats.AI_1.life, 19);
  }],
  ['Rorix voa e ataca no turno em que entra', () => {
    const s = resolve(cast(table([]), id('rorix-bladewing')));
    const [rorix] = s.seats.PLAYER.battlefield;
    assert.equal(size(s, rorix.instanceId), '6/5');
    assert.ok(duel.arenaCanAttack(rorix, s) && has(s, rorix.instanceId, 'FLYING'));
  }],
  ['Rakka Mar cria um Elemental 3/1 com ímpeto', () => {
    const s = resolve(use(table([on('me', 'rakka-mar')]), 'me'));
    assert.equal(tokenSizes(s), '3/1');
    assert.ok(duel.arenaCanAttack(tokens(s)[0], s));
  }],
  ['Kamahl causa 3 e Jeska causa 1', () => {
    const s = table([on('k', 'kamahl-pit-fighter'), on('j', 'jeska-warrior-adept')]);
    assert.equal(resolve(use(s, 'k', 0, face('AI_1'))).seats.AI_1.life, 17);
    assert.equal(resolve(use(s, 'j', 0, face('AI_1'))).seats.AI_1.life, 19);
  }],
  ['Ryusei causa 5 a cada criatura que não voa ao morrer', () => {
    const s = kill(table([on('me', 'ryusei-the-falling-star'), on('a', LION)], [on('d', DRAGON, 'AI_1'), on('b', GUIDE, 'AI_1')]), 'PLAYER', 'me');
    assert.deepEqual(s.seats.PLAYER.battlefield, []);
    assert.deepEqual(s.seats.AI_1.battlefield.map((p) => p.instanceId), ['d']);
  }],
  // ── Só verde ──
  ['Arasta cria uma Aranha quando o rival conjura mágica', () => {
    const s = resolve(cast(table([on('me', 'arasta-of-the-endless-web')]), 'shock', face('PLAYER'), 'AI_1'));
    assert.equal(tokenSizes(s), '1/2');
    assert.ok(has(s, tokens(s)[0].instanceId, 'REACH'));
  }],
  ['Rhonas só ataca com outra de poder 4, que a habilidade pode criar', () => {
    let s = table([on('me', 'rhonas-the-indomitable'), on('a', LION)]);
    assert.equal(duel.arenaCanAttack(get(s, 'me')!, s), false);
    s = resolve(use(s, 'me', 0, at('PLAYER', 'a')));
    assert.equal(size(s, 'a'), '4/1');
    assert.ok(has(s, 'a', 'TRAMPLE') && duel.arenaCanAttack(get(s, 'me')!, s));
  }],
  ['Surrak e Goreclaw: as outras têm atropelar e entram com marcador e ímpeto', () => {
    const s = resolve(cast(table([on('me', 'surrak-and-goreclaw')]), LION));
    const lion = s.seats.PLAYER.battlefield.find((p) => p.instanceId !== 'me')!;
    assert.equal(size(s, lion.instanceId), '3/2');
    assert.ok(has(s, lion.instanceId, 'TRAMPLE') && duel.arenaCanAttack(lion, s));
  }],
  ['Erinis devolve um terreno do cemitério ao atacar', () => {
    const s = resolve(attack(table([on('me', 'erinis-gloom-stalker')], [], { graveyard: ['forest', 'shock'] }), 'me'));
    assert.deepEqual(s.seats.PLAYER.graveyard, ['shock']);
    assert.equal(s.seats.PLAYER.battlefield.length, 2);
  }],
  ['Jolrael cria um Gato só na segunda carta comprada', () => {
    let s = table([on('me', 'jolrael-mwonvuli-recluse'), on('n', 'niv-mizzet-the-firemind'), on('z', 'arcanis-the-omnipotent')]);
    s = resolve(use(s, 'n'), face('AI_1'));
    assert.equal(tokens(s).length, 0);
    s = resolve(use(s, 'z'));
    assert.equal(tokenSizes(s), '2/2');
    s = resolve(use(s, 'me'));
    assert.equal(size(s, 'me'), '4/4');
  }],
  ['Cazur põe um marcador em cada criatura que acertou', () => {
    const s = strike(resolve(attack(table([on('c', 'cazur-ruthless-stalker'), on('a', LION)]), 'a')));
    assert.deepEqual([size(s, 'a'), size(s, 'c')], ['3/2', '3/3']);
  }],
  ['Dwynen fortalece os Elfos e dá vida por Elfo atacante', () => {
    const s = resolve(attack(table([on('me', 'dwynen-gilt-leaf-daen'), on('e', 'llanowar-elves'), on('a', LION)]), 'me', 'e', 'a'));
    assert.deepEqual([size(s, 'e'), size(s, 'me'), size(s, 'a')], ['2/2', '3/4', '2/1']);
    assert.equal(s.seats.PLAYER.life, 22);
  }],
  ['Titania devolve um terreno, e terreno perdido vira um Elemental 5/3', () => {
    let s = resolve(cast(table([], [], { graveyard: ['forest'] }), id('titania-protector-of-argoth')));
    const land = s.seats.PLAYER.battlefield.find((p) => p.cardId.startsWith('forest'));
    assert.ok(land);
    s = resolve(cast(duel.destroyPermanent(s, 'PLAYER', land.instanceId, 'teste'), 'shock', face('AI_1')));
    assert.equal(tokenSizes(s), '5/3');
  }],
  ['Galadriel dá um dos três modos ao entrar e ao atacar', () => {
    const s = resolve(attack(table([on('me', 'galadriel-gift-giver'), on('a', LION)]), 'me'), at('PLAYER', 'a'));
    assert.equal(size(s, 'a'), '3/2');
  }],
  ['Quickbeam dá +2/+2 e atropelar a até duas criaturas', () => {
    const s = resolve(cast(table([on('a', LION), on('b', GUIDE)]), id('quickbeam-upstart-ent')));
    const grown = s.seats.PLAYER.battlefield.filter((p) => has(s, p.instanceId, 'TRAMPLE'));
    assert.equal(grown.length, 2);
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
console.log(failed === 0 ? `\n✔ ${tests.length} testes com as lendárias` : `\n✘ ${failed} de ${tests.length} falharam`);
if (failed > 0) process.exit(1);
