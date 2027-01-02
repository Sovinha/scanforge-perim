// Lote de efeitos implementados seguindo GEMINI.md / PRIORIDADES.md, com cartas reais.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { refreshStatics } from '../statics';
import { fireScriptEvents } from '../scriptRunner';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, isToken, LION, on, play, resolve, seat, settle, table, tryCast } from './helpers/realCards';
import { LOTS, NO_MANA } from './helpers/duelTrace';

const DECK = { deck: Array.from({ length: 40 }, () => 'plains') };
const card = (name: string) => CARDS_BY_ID.get(id(name))!;
const ability = (name: string, which = 0) => parseCardActivatedAbilities(card(name))[which];
const use = (s: ArenaDuelState, key: string, name: string, which = 0, target?: Parameters<typeof play>[2], sid: SeatId = 'PLAYER') =>
  duel.arenaActivateCardAbility(s, sid, key, ability(name, which).id, target);
const lands = (name: string, n: number, sid: SeatId, from = 0) => Array.from({ length: n }, (_, i) => on(`${name}${sid}${from + i}`, name, sid));
const landFrom = (s: ArenaDuelState, name: string, ...picks: number[]) => {
  const h = hand(s, name);
  return settle(duel.arenaPlayLand(h, 'PLAYER', h.seats.PLAYER.hand[0]), ...picks);
};
const whole = (...names: string[]) => names.forEach((n) => assert.deepEqual(getUnplayedText(card(n)), [], n));

/** The rival plays its whole turn by itself, with the cards given in hand. */
const rival = (s: ArenaDuelState, ...names: string[]): ArenaDuelState => {
  let next: ArenaDuelState = {
    ...s,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: { ...s.seats, AI_1: { ...s.seats.AI_1, manaPool: NO_MANA, hand: names.map((n, i) => `${id(n)}#r${i}`) } },
  };
  let stage: Parameters<typeof auto.arenaExecuteSingleAiStep>[1] = 'LAND';
  let casts = 0;
  for (let i = 0; i < 60 && stage !== 'END_TURN' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, stage, casts);
    next = step.nextState;
    if (next.stack.length > 0) next = resolve(next);
    [stage, casts] = [step.nextStage, step.castsDone];
  }
  // Finish END_TURN post-combat actions (e.g. Outlast with spare mana) before pass.
  for (let i = 0; i < 10 && next.activeSeatId === 'AI_1' && !next.winnerTeam; i += 1) {
    const step = auto.arenaExecuteSingleAiStep(next, 'END_TURN', casts);
    next = step.nextState;
    if (next.stack.length > 0) next = resolve(next);
  }
  return next;
};
void [at, cast, count, face, isToken, LION, LOTS, seat, tryCast, landFrom];

const tests: Array<[string, () => void]> = [
  ['Outlast (CR 702.107): vira, paga custo, marcador +1/+1, só como feitiço e rival usa', () => {
    whole('Abzan Falconer', 'Disowned Ancestor');

    // Ativar Outlast na Main 1: vira a criatura, gasta {W}, coloca marcador +1/+1 e ganha Voar via estática própria.
    const base = table([on('f', 'Abzan Falconer', 'PLAYER', { summoningSickness: false })], [], {
      ...DECK,
      manaPool: { ...NO_MANA, W: 1 },
    });
    const after = refreshStatics(resolve(use(base, 'f', 'Abzan Falconer')));
    const falconer = get(after, 'f')!;
    assert.equal(falconer.tapped, true, 'Outlast deve virar a criatura');
    assert.equal(falconer.counters.plusOne, 1, 'Outlast deve colocar 1 marcador +1/+1');
    assert.equal(after.seats.PLAYER.manaPool.W, 0, 'Outlast deve consumir {W}');
    assert.equal(duel.arenaHasKeyword(falconer, 'flying'), true, 'Abzan Falconer com +1/+1 ganha Voar');

    // Não pode ativar duas vezes (já está virada).
    const twice = use(after, 'f', 'Abzan Falconer');
    assert.equal(twice.stack.length, 0, 'não pode ativar Outlast já virada');

    // Não pode ativar com enjoo de invocação (custo inclui {T}).
    const sick = table([on('f', 'Abzan Falconer', 'PLAYER', { summoningSickness: true })], [], {
      ...DECK,
      manaPool: { ...NO_MANA, W: 1 },
    });
    assert.equal(use(sick, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast com enjoo de invocação');

    // Só como feitiço: bloqueado em combate, no turno do oponente ou com a pilha cheia.
    const inCombat = { ...base, phase: 'COMBAT_DECLARE_ATTACKERS' as const };
    assert.equal(use(inCombat, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast no combate');
    const foeTurn = { ...base, activeSeatId: 'AI_1' as const };
    assert.equal(use(foeTurn, 'f', 'Abzan Falconer').stack.length, 0, 'não pode ativar Outlast no turno do oponente');

    // Rival usa Outlast em criatura que não atacou (Disowned Ancestor 0/4) com mana sobrando.
    const his = rival(
      table([], [on('d', 'Disowned Ancestor', 'AI_1', { summoningSickness: false }), ...lands('swamp', 2, 'AI_1')], DECK, DECK)
    );
    const anc = get(his, 'd')!;
    assert.equal(anc.counters.plusOne, 1, 'o rival deve ativar Outlast no Disowned Ancestor');
  }],
  ['Terrenos que entram virados a menos que um jogador tenha 13 ou menos de vida', () => {
    whole('Abandoned Campground', 'Bleeding Woods');
    const drop = (myLife: number, foeLife: number) => {
      const s = landFrom(table([], [], { ...DECK, life: myLife }, { ...DECK, life: foeLife }), 'Abandoned Campground');
      return s.seats.PLAYER.battlefield.find((p) => p.cardId === id('Abandoned Campground'))!.tapped;
    };
    assert.equal(drop(20, 20), true, 'entra virado quando todos têm mais de 13 de vida');
    assert.equal(drop(14, 14), true, 'entra virado com 14 de vida (limite exato)');
    assert.equal(drop(20, 13), false, 'entra desvirado quando um oponente tem 13 ou menos de vida');
    assert.equal(drop(12, 20), false, 'entra desvirado quando você mesmo tem 13 ou menos de vida');

    // Rival joga Bleeding Woods desvirado com 13 de vida e já usa a mana no mesmo turno.
    const his = rival(table([], [], { ...DECK, life: 13 }, { ...DECK, life: 20 }), 'Bleeding Woods');
    const woods = his.seats.AI_1.battlefield.find((p) => p.cardId === id('Bleeding Woods'));
    assert.ok(woods, 'rival baixou Bleeding Woods');
    assert.equal(woods.tapped, false, 'entrou desvirado para o rival quando um jogador tinha 13 de vida');
  }],
  ['Web-slinging: devolve criatura virada, paga custo alternativo, bônus de web-slinging, instantânea e rival', () => {
    whole('Spider-Man, Web-Slinger', 'Spiders-Man, Heroic Horde', 'Spider-Sense');

    // Com criatura virada: paga só {W} em vez de {2}{W} e devolve a criatura virada para a mão.
    const withTapped = hand(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, manaPool: { ...NO_MANA, W: 1 } }),
      'Spider-Man, Web-Slinger'
    );
    const hid = withTapped.seats.PLAYER.hand[0];
    const webPlay = duel.getHandPlays(withTapped, 'PLAYER', hid).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.ok(webPlay?.returnPermId === 'l', 'deve oferecer devolver a criatura virada');
    assert.equal(auto.getHandPlayBlock(withTapped, 'PLAYER', hid, webPlay), undefined);
    const slung = resolve(duel.arenaUseHandPlay(withTapped, 'PLAYER', hid, webPlay));
    assert.equal(get(slung, 'l'), undefined, 'criatura virada saiu do campo');
    assert.equal(slung.seats.PLAYER.hand.some((h) => h.startsWith(LION)), true, 'criatura virada voltou para a mão');
    assert.equal(slung.seats.PLAYER.battlefield.some((p) => p.cardId === id('Spider-Man, Web-Slinger')), true, 'Spider-Man entrou');
    assert.equal(slung.seats.PLAYER.manaPool.W, 0, 'pagou {W}');

    // Sem criatura virada (só desvirada): bloqueado.
    const onlyUntapped = hand(
      table([on('l', LION, 'PLAYER', { tapped: false })], [], { ...DECK, manaPool: { ...NO_MANA, W: 1 } }),
      'Spider-Man, Web-Slinger'
    );
    const hid2 = onlyUntapped.seats.PLAYER.hand[0];
    const blockedPlay = duel.getHandPlays(onlyUntapped, 'PLAYER', hid2).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.equal(blockedPlay.returnPermId, undefined, 'criatura desvirada não paga web-slinging');
    assert.ok(auto.getHandPlayBlock(onlyUntapped, 'PLAYER', hid2, blockedPlay), 'deve recusar sem criatura virada');
    assert.equal(duel.arenaUseHandPlay(onlyUntapped, 'PLAYER', hid2, blockedPlay).stack.length, 0);

    // No turno do oponente, criatura sem lampejo não pode usar web-slinging.
    const foeTurn = { ...withTapped, activeSeatId: 'AI_1' as const };
    assert.ok(auto.getHandPlayBlock(foeTurn, 'PLAYER', hid, webPlay), 'criatura sem flash não conjura no turno do rival');

    // Spiders-Man, Heroic Horde: normal não ganha vida nem fichas; por web-slinging ganha 3 de vida e 2 aranhas 2/1.
    const normalSpiders = play(table([], [], { ...DECK, life: 20 }), 'Spiders-Man, Heroic Horde');
    assert.equal(normalSpiders.seats.PLAYER.life, 20, 'normal não ganha vida');
    assert.equal(normalSpiders.seats.PLAYER.battlefield.filter(isToken).length, 0, 'normal não cria fichas');

    const hordeBase = hand(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, life: 20 }),
      'Spiders-Man, Heroic Horde'
    );
    const hordeId = hordeBase.seats.PLAYER.hand[0];
    const hordePlay = duel.getHandPlays(hordeBase, 'PLAYER', hordeId).find((p) => p.kind === 'WEB_SLINGING')!;
    const hordeDone = settle(duel.arenaUseHandPlay(hordeBase, 'PLAYER', hordeId, hordePlay));
    assert.equal(hordeDone.seats.PLAYER.life, 23, 'com web-slinging ganha 3 de vida');
    assert.equal(hordeDone.seats.PLAYER.battlefield.filter(isToken).length, 2, 'com web-slinging cria 2 aranhas');

    // Spider-Sense (instantânea): anula feitiço do rival pagando {U} + devolvendo criatura virada no turno dele.
    const stackState = cast(
      table([on('l', LION, 'PLAYER', { tapped: true })], [], { ...DECK, manaPool: { ...NO_MANA, U: 1 } }, { ...DECK, manaPool: LOTS }),
      'shock',
      face('PLAYER'),
      'AI_1'
    );
    const withSense = hand({ ...stackState, activeSeatId: 'AI_1' }, 'Spider-Sense');
    const senseId = withSense.seats.PLAYER.hand[0];
    const sensePlay = duel.getHandPlays(withSense, 'PLAYER', senseId).find((p) => p.kind === 'WEB_SLINGING')!;
    assert.equal(auto.getHandPlayBlock(withSense, 'PLAYER', senseId, sensePlay), undefined);
    const countered = resolve(duel.arenaUseHandPlay(withSense, 'PLAYER', senseId, sensePlay));
    assert.equal(countered.seats.PLAYER.life, 20, 'Shock foi anulado por Spider-Sense via web-slinging');
    assert.equal(get(countered, 'l'), undefined, 'criatura virada voltou para a mão');

    // Rival com 1 Planície e criatura virada usa Web-slinging {W} para baixar Spider-Man, Web-Slinger.
    const his = rival(
      table([], [on('l', LION, 'AI_1', { tapped: true }), ...lands('plains', 1, 'AI_1')], DECK, DECK),
      'Spider-Man, Web-Slinger'
    );
    assert.equal(his.seats.AI_1.battlefield.some((p) => p.cardId === id('Spider-Man, Web-Slinger')), true, 'rival usou web-slinging');
  }],
  ['Expend (CR 700.12): soma mana gasta em mágicas no turno, dispara uma vez por patamar, ignora habilidades', () => {
    whole('Teapot Slinger', 'Muerra, Trash Tactician', 'Wandertale Mentor');

    // 1) Gasta 2 de mana (Grizzly Bears = {1}{G}): ainda < 4, nada dispara.
    const start = table(
      [on('ts', 'Teapot Slinger'), on('mu', 'Muerra, Trash Tactician'), on('wm', 'Wandertale Mentor')],
      [],
      { ...DECK, life: 20 },
      { ...DECK, life: 20 }
    );
    const s1 = play(start, 'Goblin Piker'); // {1}{R} = 2 mana
    assert.equal(s1.seats.AI_1.life, 20, '2 de mana ainda não chega a expend 4');
    assert.equal(s1.seats.PLAYER.life, 20, 'Muerra não ganha vida com 2 de mana');
    assert.equal(get(s1, 'wm')!.counters.plusOne, 0, 'Wandertale Mentor sem marcador');

    // 2) Gasta mais 2 de mana (total 4): dispara expend 4 em todas!
    const s2 = play(s1, 'Goblin Piker');
    assert.equal(s2.seats.AI_1.life, 18, 'Teapot Slinger causou 2 de dano ao cruzar 4');
    assert.equal(s2.seats.PLAYER.life, 23, 'Muerra ganhou 3 de vida ao cruzar 4');
    assert.equal(get(s2, 'wm')!.counters.plusOne, 1, 'Wandertale Mentor ganhou +1/+1 ao cruzar 4');

    // 3) Gasta mais 2 de mana (total 6): expend 4 NÃO dispara de novo no mesmo turno.
    const s3 = play(s2, 'Goblin Piker');
    assert.equal(s3.seats.AI_1.life, 18, 'expend 4 não dispara segunda vez no turno');
    assert.equal(s3.seats.PLAYER.life, 23, 'Muerra expend 4 não repete no turno');
    assert.equal(get(s3, 'wm')!.counters.plusOne, 1, 'Mentor não ganha segundo marcador');
    assert.equal(s3.seats.PLAYER.hand.filter((h) => h.includes('#impulse_')).length, 0, '6 de mana ainda não chega a expend 8');

    // 4) Gasta mais 2 de mana (total 8): dispara expend 8 da Muerra (exila 2 do topo jogáveis até o fim do próximo turno).
    const s4 = play(s3, 'Goblin Piker');
    assert.equal(s4.seats.PLAYER.hand.filter((h) => h.includes('#impulse_')).length, 2, 'Muerra exilou 2 cartas jogáveis ao cruzar expend 8');
    assert.equal(s4.seats.PLAYER.deck.length, 38, 'Muerra tirou 2 cartas do topo do grimório');

    // 5) Mana gasta em habilidade ativada (Outlast) NÃO conta para expend; mana gasta pelo oponente também NÃO.
    const onlyAbility = table(
      [on('ts', 'Teapot Slinger'), on('d', 'Disowned Ancestor', 'PLAYER', { summoningSickness: false })],
      [],
      { ...DECK, life: 20 },
      { ...DECK, life: 20 }
    );
    const afterOutlast = resolve(use(onlyAbility, 'd', 'Disowned Ancestor')); // {1}{B} = 2 mana em habilidade
    const afterTwoSpell = play(afterOutlast, 'Goblin Piker'); // +2 mana em mágica (total mágicas = 2, não 4!)
    assert.equal(afterTwoSpell.seats.AI_1.life, 20, 'mana de habilidade ativada não soma para expend');

    const foeSpent = play({ ...start, activeSeatId: 'AI_1' }, 'serra-angel', undefined, 'AI_1'); // oponente gastou 5
    assert.equal(foeSpent.seats.AI_1.life, 20, 'expend do oponente não dispara seus gatilhos');
    assert.equal(foeSpent.seats.PLAYER.life, 20, 'Muerra não dispara com expend do oponente');

    // 6) Rival com Teapot Slinger conjura mágica de custo 5 e causa 2 de dano ao jogador via expend 4.
    const his = rival(
      table([], [on('ts', 'Teapot Slinger', 'AI_1', { summoningSickness: true }), ...lands('plains', 5, 'AI_1')], { ...DECK, life: 20 }, DECK),
      'serra-angel'
    );
    assert.equal(his.seats.PLAYER.life, 18, 'Teapot Slinger do rival disparou expend 4 e causou 2 de dano');
  }],
  ['Equipped/Enchanted creature gets +N/+N (ou has keyword) and loses flying', () => {
    whole('Colossus Hammer', 'Tightening Coils', 'Sky Tether');

    // Colossus Hammer na Serra Angel (4/4 Voar Vigilância): vira 14/14, perde Voar, mantém Vigilância e pode ser bloqueada no chão.
    const s0 = table(
      [on('a', 'serra-angel', 'PLAYER', { summoningSickness: false }), on('h', 'Colossus Hammer')],
      [on('b', LION, 'AI_1')]
    );
    assert.equal(duel.arenaCanBlock(get(s0, 'b')!, get(s0, 'a')!, s0), false, 'antes do martelo, Leão não bloqueia Voar');
    const equipped = refreshStatics(resolve(duel.arenaEquipArtifact(s0, 'PLAYER', 'h', 'a')));
    const buffed = get(equipped, 'a')!;
    assert.deepEqual(duel.arenaGetEffectiveStats(equipped, buffed), { power: 14, toughness: 14 }, '+10/+10 exato sem duplicar');
    assert.equal(duel.arenaHasKeyword(buffed, 'flying'), false, 'perdeu Voar');
    assert.equal(duel.arenaHasKeyword(buffed, 'vigilance'), true, 'manteve Vigilância');
    assert.equal(duel.arenaCanBlock(get(equipped, 'b')!, buffed, equipped), true, 'agora pode ser bloqueada por criatura sem Voar');

    // Destruindo Colossus Hammer: volta a ser 4/4 com Voar.
    const unequipped = refreshStatics(duel.killArenaCreature(equipped, 'PLAYER', 'h', 'teste', false, true, true));
    const plain = get(unequipped, 'a')!;
    assert.deepEqual(duel.arenaGetEffectiveStats(unequipped, plain), { power: 4, toughness: 4 }, 'voltou a 4/4');
    assert.equal(duel.arenaHasKeyword(plain, 'flying'), true, 'recuperou Voar ao sair o equipamento');

    // Sky Tether em criatura inimiga: ganha Defensor (não ataca) e perde Voar.
    const tethered = refreshStatics(play(table([], [on('e', 'serra-angel', 'AI_1', { summoningSickness: false })]), 'Sky Tether', at('AI_1', 'e')));
    const foeAngel = get(tethered, 'e')!;
    assert.equal(duel.arenaHasKeyword(foeAngel, 'defender'), true, 'Sky Tether dá Defensor');
    assert.equal(duel.arenaHasKeyword(foeAngel, 'flying'), false, 'Sky Tether tira Voar');
    assert.equal(duel.arenaCanAttack(foeAngel, { ...tethered, activeSeatId: 'AI_1' }), false, 'não pode atacar com Defensor');

    // Tightening Coils: -6/-0 e perde Voar; rival põe na criatura do jogador, nunca na própria!
    const his = rival(
      table([on('mine', 'serra-angel')], [on('foe', 'serra-angel', 'AI_1', { summoningSickness: true }), ...lands('island', 2, 'AI_1')], DECK, DECK),
      'Tightening Coils'
    );
    const mine = get(his, 'mine')!;
    const foe = get(his, 'foe')!;
    assert.equal(duel.arenaHasKeyword(mine, 'flying'), false, 'rival colocou Tightening Coils na criatura do jogador');
    assert.equal(duel.arenaGetEffectiveStats(his, mine).power, 0, 'poder reduzido por -6/-0');
    assert.equal(duel.arenaHasKeyword(foe, 'flying'), true, 'rival não encantou a própria criatura');
  }],
  ['Spectacle (CR 702.137): exige perda de vida do oponente, paga custo reduzido, bônus de espetáculo e rival', () => {
    whole('Light Up the Stage', 'Skewer the Critics', 'Rafter Demon', 'Rix Maadi Reveler');

    // Sem perda de vida do oponente: Spectacle bloqueado.
    const cold = hand(
      table([], [], { ...DECK, manaPool: { ...NO_MANA, R: 1 } }, { ...DECK, life: 20 }),
      'Skewer the Critics'
    );
    const coldId = cold.seats.PLAYER.hand[0];
    const coldPlay = duel.getHandPlays(cold, 'PLAYER', coldId).find((p) => p.kind === 'SPECTACLE')!;
    assert.ok(auto.getHandPlayBlock(cold, 'PLAYER', coldId, coldPlay), 'Spectacle deve exigir oponente perder vida');
    assert.equal(duel.arenaUseHandPlay(cold, 'PLAYER', coldId, coldPlay, face('AI_1')).stack.length, 0);

    // Após Shock causar dano ao oponente: Skewer the Critics custa só {R} e causa 3 de dano; Light Up the Stage custa só {R} e exila 2 jogáveis.
    const shocked = play(
      table([], [], { ...DECK, manaPool: { ...NO_MANA, R: 3 } }, { ...DECK, life: 20 }),
      'shock',
      face('AI_1')
    );
    assert.equal(shocked.seats.AI_1.life, 18);
    const withSkewer = hand(shocked, 'Skewer the Critics', 'Light Up the Stage');
    const [skewerId, lightId] = withSkewer.seats.PLAYER.hand;
    const skewerPlay = duel.getHandPlays(withSkewer, 'PLAYER', skewerId).find((p) => p.kind === 'SPECTACLE')!;
    assert.equal(auto.getHandPlayBlock(withSkewer, 'PLAYER', skewerId, skewerPlay), undefined);
    const afterSkewer = resolve(duel.arenaUseHandPlay(withSkewer, 'PLAYER', skewerId, skewerPlay, face('AI_1')));
    assert.equal(afterSkewer.seats.AI_1.life, 15, 'Skewer via Spectacle causou 3 de dano');
    assert.equal(afterSkewer.seats.PLAYER.manaPool.R, 1, 'pagou só {R}');

    const lightPlay = duel.getHandPlays(afterSkewer, 'PLAYER', lightId).find((p) => p.kind === 'SPECTACLE')!;
    const afterLight = resolve(duel.arenaUseHandPlay(afterSkewer, 'PLAYER', lightId, lightPlay));
    assert.equal(afterLight.seats.PLAYER.hand.filter((h) => h.includes('#impulse_')).length, 2, 'Light Up the Stage via Spectacle exilou 2 cartas jogáveis');
    assert.equal(afterLight.seats.PLAYER.manaPool.R, 0, 'pagou só {R}');

    // Rafter Demon: normal não descarta oponente; via Spectacle faz oponente descartar 1 carta.
    const normalDemon = play(
      table([], [], { ...DECK, manaPool: LOTS }, { ...DECK, hand: ['plains#1', 'plains#2'] }),
      'Rafter Demon'
    );
    assert.equal(normalDemon.seats.AI_1.hand.length, 2, 'Rafter Demon normal não faz descartar');
    const hurtBase = play(
      table([], [], { ...DECK, manaPool: LOTS }, { ...DECK, hand: ['plains#1', 'plains#2'] }),
      'shock',
      face('AI_1')
    );
    const withDemon = hand(hurtBase, 'Rafter Demon');
    const demonId = withDemon.seats.PLAYER.hand[0];
    const demonPlay = duel.getHandPlays(withDemon, 'PLAYER', demonId).find((p) => p.kind === 'SPECTACLE')!;
    const specDemon = settle(duel.arenaUseHandPlay(withDemon, 'PLAYER', demonId, demonPlay));
    assert.equal(specDemon.seats.AI_1.hand.length, 1, 'Rafter Demon via Spectacle fez oponente descartar 1');

    // Rix Maadi Reveler: normal descarta 1 e compra 1; via Spectacle descarta a mão inteira e compra 3.
    const normalRev = settle(
      play(table([], [], { ...DECK, hand: ['plains#a', 'plains#b'], manaPool: LOTS }), 'Rix Maadi Reveler')
    );
    assert.equal(normalRev.seats.PLAYER.hand.length, 2, 'Rix Maadi normal: 2 - 1 + 1 = 2 cartas');
    const revBase = hand(
      { ...hurtBase, seats: { ...hurtBase.seats, PLAYER: { ...hurtBase.seats.PLAYER, hand: ['plains#a', 'plains#b'] } } },
      'Rix Maadi Reveler',
      'plains',
      'plains'
    );
    const revId = revBase.seats.PLAYER.hand[0];
    const revPlay = duel.getHandPlays(revBase, 'PLAYER', revId).find((p) => p.kind === 'SPECTACLE')!;
    const specRev = settle(duel.arenaUseHandPlay(revBase, 'PLAYER', revId, revPlay));
    assert.equal(specRev.seats.PLAYER.hand.length, 3, 'Rix Maadi via Spectacle descartou a mão (2) e comprou 3');
    assert.equal(specRev.seats.PLAYER.graveyard.filter((c) => c === 'plains').length, 2);

    // Rival com 1 Montanha e jogador já tendo perdido vida no turno conjura Skewer the Critics via Spectacle {R} (letal ou remoção).
    const foeStart = table([on('l', LION)], [...lands('mountain', 1, 'AI_1')], { ...DECK, life: 18 }, DECK);
    const his = rival(
      { ...foeStart, turnFlags: { ...foeStart.turnFlags, lifeLostBySeat: { PLAYER: 2 } } },
      'Skewer the Critics'
    );
    assert.equal(get(his, 'l'), undefined, 'rival conjurou Skewer the Critics via Spectacle {R} para remover criatura');
  }],
  ['Freerunning (CR 702.173): exige dano de combate a jogador por Assassino ou comandante, paga custo reduzido e rival em Main 2', () => {
    whole('Achilles Davenport', 'Eagle Vision', 'Merciless Harlequin');

    const hitWith = (s: ArenaDuelState, key: string) => {
      const a = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, [key], 'AI_1');
      return settle(duel.arenaResolveCombat(duel.arenaAssignBlockers(a, [])));
    };

    // Sem dano de combate: bloqueado.
    const cold = hand(table([], [], { ...DECK, manaPool: { ...NO_MANA, U: 2 } }), 'Eagle Vision');
    const coldId = cold.seats.PLAYER.hand[0];
    const coldPlay = duel.getHandPlays(cold, 'PLAYER', coldId).find((p) => p.kind === 'FREERUNNING')!;
    assert.ok(auto.getHandPlayBlock(cold, 'PLAYER', coldId, coldPlay), 'Freerunning bloqueado sem dano de combate');
    assert.equal(duel.arenaUseHandPlay(cold, 'PLAYER', coldId, coldPlay).stack.length, 0);

    // Dano de combate por criatura comum (não-Assassino, não-comandante) NÃO libera Freerunning.
    const lionHit = hand(
      hitWith(table([on('l', LION, 'PLAYER', { summoningSickness: false })], [], { ...DECK, manaPool: { ...NO_MANA, U: 2 } }), 'l'),
      'Eagle Vision'
    );
    const lionPlay = duel.getHandPlays(lionHit, 'PLAYER', lionHit.seats.PLAYER.hand[0]).find((p) => p.kind === 'FREERUNNING')!;
    assert.ok(auto.getHandPlayBlock(lionHit, 'PLAYER', lionHit.seats.PLAYER.hand[0], lionPlay), 'criatura comum não libera Freerunning');

    // Dano não-combativo (Shock) NÃO libera Freerunning.
    const shockOnly = hand(
      play(table([], [], { ...DECK, manaPool: { ...NO_MANA, R: 1, U: 2 } }), 'shock', face('AI_1')),
      'Eagle Vision'
    );
    const shockPlay = duel.getHandPlays(shockOnly, 'PLAYER', shockOnly.seats.PLAYER.hand[0]).find((p) => p.kind === 'FREERUNNING')!;
    assert.ok(auto.getHandPlayBlock(shockOnly, 'PLAYER', shockOnly.seats.PLAYER.hand[0], shockPlay), 'dano de mágica não libera Freerunning');

    // Dano de combate por Assassino (Merciless Harlequin) libera Freerunning: Eagle Vision ({4}{U}) por {1}{U} compra 3!
    const assassinHit = hand(
      hitWith(table([on('h', 'Merciless Harlequin', 'PLAYER', { summoningSickness: false })], [], { ...DECK, manaPool: { ...NO_MANA, U: 2 } }), 'h'),
      'Eagle Vision'
    );
    const evId = assassinHit.seats.PLAYER.hand[0];
    const evPlay = duel.getHandPlays(assassinHit, 'PLAYER', evId).find((p) => p.kind === 'FREERUNNING')!;
    assert.equal(auto.getHandPlayBlock(assassinHit, 'PLAYER', evId, evPlay), undefined);
    const drawn = resolve(duel.arenaUseHandPlay(assassinHit, 'PLAYER', evId, evPlay));
    assert.equal(drawn.seats.PLAYER.hand.length, 3, 'Eagle Vision via Freerunning comprou 3 cartas');
    assert.equal(drawn.seats.PLAYER.manaPool.U, 0, 'pagou só {1}{U}');

    // Dano de combate por Comandante (mesmo sem ser Assassino) também libera Freerunning: Achilles Davenport por {U}{B}.
    const cmdHit = hand(
      hitWith(table([on('c', 'serra-angel', 'PLAYER', { summoningSickness: false, isCommander: true })], [], { ...DECK, manaPool: { ...NO_MANA, U: 1, B: 1 } }), 'c'),
      'Achilles Davenport'
    );
    const achId = cmdHit.seats.PLAYER.hand[0];
    const achPlay = duel.getHandPlays(cmdHit, 'PLAYER', achId).find((p) => p.kind === 'FREERUNNING')!;
    assert.equal(auto.getHandPlayBlock(cmdHit, 'PLAYER', achId, achPlay), undefined);
    const achDone = resolve(duel.arenaUseHandPlay(cmdHit, 'PLAYER', achId, achPlay));
    assert.equal(achDone.seats.PLAYER.battlefield.some((p) => p.cardId === id('Achilles Davenport')), true, 'Achilles entrou via Freerunning com comandante');

    // Rival ataca com Assassino (Merciless Harlequin) e na Main 2 conjura Eagle Vision por {1}{U} comprando 3 cartas!
    const his = rival(
      table([], [on('h', 'Merciless Harlequin', 'AI_1', { summoningSickness: false }), ...lands('island', 2, 'AI_1')], { ...DECK, life: 20 }, DECK),
      'Eagle Vision'
    );
    assert.equal(his.seats.AI_1.hand.length, 3, 'rival atacou com Assassino e conjurou Eagle Vision via Freerunning na Main 2');
  }],
  ['Prototype (CR 702.160 / 718): custo, cor, tamanho, MV, cópias de protótipo e decisão do rival', () => {
    whole('Skitterbeam Battalion', 'Steel Seraph', 'Combat Thresher');

    // Combat Thresher como Protótipo {2}{W} — 1/1 branca (MV 3), mantendo Golpe Duplo e comprando carta.
    const thresherBase = hand(table([], [], { ...DECK, manaPool: { ...NO_MANA, W: 1, C: 2 } }), 'Combat Thresher');
    const thId = thresherBase.seats.PLAYER.hand[0];
    const thPlay = duel.getHandPlays(thresherBase, 'PLAYER', thId).find((p) => p.kind === 'PROTOTYPE')!;
    assert.equal(auto.getHandPlayBlock(thresherBase, 'PLAYER', thId, thPlay), undefined);
    const thProto = settle(duel.arenaUseHandPlay(thresherBase, 'PLAYER', thId, thPlay));
    const pTh = thProto.seats.PLAYER.battlefield.find((p) => p.cardId === id('Combat Thresher'))!;
    assert.deepEqual(duel.arenaGetEffectiveStats(thProto, pTh), { power: 1, toughness: 1 }, 'protótipo entra 1/1');
    assert.deepEqual(duel.permanentColors(pTh), ['W'], 'protótipo assume cor branca');
    assert.equal(pTh.prototypeMv, 3, 'valor de mana do protótipo é 3');
    assert.equal(duel.arenaHasKeyword(pTh, 'double strike'), true, 'mantém Golpe Duplo');
    assert.equal(thProto.seats.PLAYER.hand.length, 1, 'ETB de comprar carta funcionou');

    // Combat Thresher normal ({7}): 3/3 incolor (sem prototypeMv).
    const thFull = settle(play(table([], [], { ...DECK, manaPool: LOTS }), 'Combat Thresher'));
    const fTh = thFull.seats.PLAYER.battlefield.find((p) => p.cardId === id('Combat Thresher'))!;
    assert.deepEqual(duel.arenaGetEffectiveStats(thFull, fTh), { power: 3, toughness: 3 }, 'normal entra 3/3');
    assert.deepEqual(duel.permanentColors(fTh), [], 'normal é incolor');
    assert.equal(fTh.prototypeMv, undefined);

    // Casos negativos: sem mana branca (só {3} incolor) ou no turno do oponente, Protótipo é recusado.
    const noWhite = hand(table([], [], { ...DECK, manaPool: { ...NO_MANA, C: 3 } }), 'Combat Thresher');
    const nwId = noWhite.seats.PLAYER.hand[0];
    const nwPlay = duel.getHandPlays(noWhite, 'PLAYER', nwId).find((p) => p.kind === 'PROTOTYPE')!;
    assert.ok(auto.getHandPlayBlock(noWhite, 'PLAYER', nwId, nwPlay), 'sem {W} não pode conjurar protótipo');
    assert.equal(duel.arenaUseHandPlay(noWhite, 'PLAYER', nwId, nwPlay).stack.length, 0);
    assert.ok(auto.getHandPlayBlock({ ...thresherBase, activeSeatId: 'AI_1' }, 'PLAYER', thId, thPlay), 'sem flash não conjura no turno do rival');

    // CR 718.3b: Skitterbeam Battalion como Protótipo {3}{R}{R} (2/2 vermelho) cria 2 cópias TAMBÉM 2/2 vermelhas!
    const skBase = hand(table([], [], { ...DECK, manaPool: { ...NO_MANA, R: 2, C: 3 } }), 'Skitterbeam Battalion');
    const skId = skBase.seats.PLAYER.hand[0];
    const skPlay = duel.getHandPlays(skBase, 'PLAYER', skId).find((p) => p.kind === 'PROTOTYPE')!;
    const skProto = settle(duel.arenaUseHandPlay(skBase, 'PLAYER', skId, skPlay));
    const bats = skProto.seats.PLAYER.battlefield;
    assert.equal(bats.length, 3, 'original + 2 fichas cópia');
    for (const b of bats) {
      assert.deepEqual(duel.arenaGetEffectiveStats(skProto, b), { power: 2, toughness: 2 }, 'todas as cópias são 2/2');
      assert.deepEqual(duel.permanentColors(b), ['R'], 'todas as cópias são vermelhas');
      assert.equal(b.prototypeMv, 5, 'todas as cópias têm MV 5');
    }

    // Skitterbeam Battalion normal ({9}): original + 2 fichas 4/4 incolores.
    const skFull = settle(play(table([], [], { ...DECK, manaPool: LOTS }), 'Skitterbeam Battalion'));
    assert.equal(skFull.seats.PLAYER.battlefield.length, 3);
    for (const b of skFull.seats.PLAYER.battlefield) {
      assert.deepEqual(duel.arenaGetEffectiveStats(skFull, b), { power: 4, toughness: 4 }, 'normal cria cópias 4/4');
      assert.deepEqual(duel.permanentColors(b), [], 'normal cria cópias incolores');
    }

    // Rival com 3 Planícies conjura Steel Seraph como Protótipo 3/3; com 6 Planícies conjura normal 5/4!
    const rivalProto = rival(table([], [...lands('plains', 3, 'AI_1')], DECK, DECK), 'Steel Seraph');
    const rp = rivalProto.seats.AI_1.battlefield.find((p) => p.cardId === id('Steel Seraph'))!;
    assert.ok(rp, 'rival baixou Steel Seraph como protótipo com 3 manas');
    assert.deepEqual(duel.arenaGetEffectiveStats(rivalProto, rp), { power: 3, toughness: 3 });
    assert.deepEqual(duel.permanentColors(rp), ['W']);

    const rivalFull = rival(table([], [...lands('plains', 6, 'AI_1')], DECK, DECK), 'Steel Seraph');
    const rf = rivalFull.seats.AI_1.battlefield.find((p) => p.cardId === id('Steel Seraph'))!;
    assert.ok(rf, 'rival baixou Steel Seraph completo com 6 manas');
    assert.deepEqual(duel.arenaGetEffectiveStats(rivalFull, rf), { power: 5, toughness: 4 });
    assert.deepEqual(duel.permanentColors(rf), []);
  }],

  ['Opponent attacks with creatures: Mangara e Tomik disparam com 2+ atacantes e não com 1', () => {
    whole('Mangara, the Diplomat', 'Tomik, Wielder of Law');
    const a1 = on('a1', LION, 'AI_1');
    const a2 = on('a2', LION, 'AI_1');
    const base = {
      ...table([on('m1', 'Mangara, the Diplomat', 'PLAYER'), on('t1', 'Tomik, Wielder of Law', 'PLAYER')], [a1, a2], DECK, DECK),
      activeSeatId: 'AI_1' as const,
      phase: 'COMBAT_DECLARE_ATTACKERS' as const,
    };

    // Negativo: oponente ataca com apenas 1 criatura -> nenhum dispara.
    const oneAtk = settle(duel.arenaDeclareAttackers(base, ['a1'], 'PLAYER'));
    assert.equal(oneAtk.seats.PLAYER.hand.length, 0, 'com 1 atacante não compra carta');
    assert.equal(oneAtk.seats.AI_1.life, 20, 'com 1 atacante oponente não perde vida');

    // Positivo: oponente ataca com 2 criaturas -> Mangara compra 1, Tomik faz oponente perder 3 e compra 1.
    const twoAtk = settle(duel.arenaDeclareAttackers(base, ['a1', 'a2'], 'PLAYER'));
    assert.equal(twoAtk.seats.PLAYER.hand.length, 2, 'Mangara + Tomik compram 2 cartas');
    assert.equal(twoAtk.seats.AI_1.life, 17, 'Tomik tira 3 de vida do oponente atacante');

    // Negativo: você ataca com 2 criaturas controlando Mangara e Tomik -> nenhum dispara.
    const ownAtk = {
      ...table(
        [on('m1', 'Mangara, the Diplomat', 'PLAYER'), on('t1', 'Tomik, Wielder of Law', 'PLAYER'), on('p1', LION, 'PLAYER'), on('p2', LION, 'PLAYER')],
        [],
        DECK,
        DECK
      ),
      activeSeatId: 'PLAYER' as const,
      phase: 'COMBAT_DECLARE_ATTACKERS' as const,
    };
    const afterOwn = settle(duel.arenaDeclareAttackers(ownAtk, ['p1', 'p2'], 'AI_1'));
    assert.equal(afterOwn.seats.PLAYER.hand.length, 0, 'seu próprio ataque não dispara Mangara/Tomik');
    assert.equal(afterOwn.seats.AI_1.life, 20, 'seu próprio ataque não dispara perda de vida do Tomik');

    // Rival controla Tomik: quando você ataca o rival com 2 criaturas, rival compra 1 e você perde 3 de vida.
    const rivalTomik = {
      ...table([on('p1', LION, 'PLAYER'), on('p2', LION, 'PLAYER')], [on('rt1', 'Tomik, Wielder of Law', 'AI_1')], DECK, DECK),
      activeSeatId: 'PLAYER' as const,
      phase: 'COMBAT_DECLARE_ATTACKERS' as const,
    };
    const afterRivalTomik = settle(duel.arenaDeclareAttackers(rivalTomik, ['p1', 'p2'], 'AI_1'));
    assert.equal(afterRivalTomik.seats.AI_1.hand.length, 1, 'Tomik do rival compra 1 carta');
    assert.equal(afterRivalTomik.seats.PLAYER.life, 17, 'Tomik do rival tira 3 de vida do jogador');
  }],

  ['Next spell can\'t be countered: Mistrise Village, Insist e Overmaster', () => {
    whole('Mistrise Village', 'Insist', 'Overmaster');

    // Mistrise Village ativa {U}, {T} -> próxima mágica é inanulável; segunda mágica já pode ser anulada.
    const mvBase = table([on('mv1', 'Mistrise Village', 'PLAYER')], [], { ...DECK, manaPool: LOTS }, { ...DECK, manaPool: LOTS });
    const mvAct = settle(use(mvBase, 'mv1', 'Mistrise Village', 0));
    const cast1 = cast(mvAct, LION);
    assert.equal(duel.isStackItemCounterable(cast1, cast1.stack[cast1.stack.length - 1]), false, 'primeira mágica após Mistrise Village é inanulável');
    // Tentar anular com Counterspell não impede o leão de entrar.
    const withCs1: ArenaDuelState = { ...cast1, seats: { ...cast1.seats, AI_1: { ...cast1.seats.AI_1, hand: [`${id('Counterspell')}#c1`] } } };
    const afterCs1 = settle(duel.arenaCastSpell(withCs1, 'AI_1', `${id('Counterspell')}#c1`));
    assert.ok(afterCs1.seats.PLAYER.battlefield.some((p) => p.cardId === id(LION)), 'Counterspell não anulou o primeiro leão');

    // Segunda mágica no mesmo turno já perdeu o escudo -> Counterspell anula.
    const cast2 = cast(afterCs1, LION);
    assert.equal(duel.isStackItemCounterable(cast2, cast2.stack[cast2.stack.length - 1]), true, 'segunda mágica no turno pode ser anulada');

    // Insist: escudo só vale para criatura; instant/sorcery não consome o escudo, criatura consome.
    const insBase = table([], [], { ...DECK, manaPool: LOTS }, { ...DECK, manaPool: LOTS });
    const afterIns = settle(play(insBase, 'Insist'));
    assert.equal(afterIns.seats.PLAYER.hand.length, 1, 'Insist compra 1 carta');
    // Conjura Overmaster (sorcery): não é criatura, então NÃO consome o escudo do Insist e pode ser anulada.
    const castSorcery = cast(afterIns, 'Overmaster');
    assert.equal(duel.isStackItemCounterable(castSorcery, castSorcery.stack[castSorcery.stack.length - 1]), true, 'sorcery não usa escudo de criatura do Insist');
    const afterOver = settle(castSorcery);
    // Agora conjura criatura: consome escudo do Insist e é inanulável!
    const castCreature = cast(afterOver, LION);
    assert.equal(duel.isStackItemCounterable(castCreature, castCreature.stack[castCreature.stack.length - 1]), false, 'criatura seguinte usa escudo do Insist');
    // E o escudo de instant/sorcery do Overmaster continua intacto para a próxima sorcery/instant!
    const afterLion = settle(castCreature);
    const castInstant = cast(afterLion, 'Overmaster');
    assert.equal(duel.isStackItemCounterable(castInstant, castInstant.stack[castInstant.stack.length - 1]), false, 'sorcery usa escudo do Overmaster');
  }],

  ['Treasures add two mana: Goldspan Dragon dobra mana do Tesouro sem acumular e só para você', () => {
    const totalMana = (s: ArenaDuelState, sid: SeatId) => Object.values(s.seats[sid].manaPool).reduce((a, b) => a + b, 0);
    const EMPTY_SEAT = { ...DECK, manaPool: NO_MANA };

    // Sem Goldspan Dragon: Tesouro gera 1 mana.
    const plain0 = duel.arenaCreateToken(table([], [], EMPTY_SEAT, EMPTY_SEAT), 'PLAYER', 'TREASURE');
    const plainT = plain0.seats.PLAYER.battlefield[0].instanceId;
    const plain1 = duel.arenaActivateToken(plain0, 'PLAYER', plainT);
    assert.equal(totalMana(plain1, 'PLAYER'), 1, 'Tesouro comum gera 1 mana');

    // Com Goldspan Dragon: Tesouro seu gera 2 manas de uma cor.
    const gd0 = duel.arenaCreateToken(table([on('g1', 'goldspan-dragon', 'PLAYER')], [], EMPTY_SEAT, EMPTY_SEAT), 'PLAYER', 'TREASURE');
    const gdT = gd0.seats.PLAYER.battlefield.find((p) => p.isToken)!.instanceId;
    const gd1 = duel.arenaActivateToken(gd0, 'PLAYER', gdT);
    assert.equal(totalMana(gd1, 'PLAYER'), 2, 'Goldspan Dragon faz Tesouro gerar 2 manas');
    assert.equal(Object.values(gd1.seats.PLAYER.manaPool).filter((v) => v > 0).length, 1, '2 manas da mesma cor');

    // Regra oficial: dois Goldspan Dragons NÃO acumulam para 4 manas (continuam 2).
    const twoGd0 = duel.arenaCreateToken(
      table([on('g1', 'goldspan-dragon', 'PLAYER'), on('g2', 'goldspan-dragon', 'PLAYER')], [], EMPTY_SEAT, EMPTY_SEAT),
      'PLAYER',
      'TREASURE'
    );
    const twoGdT = twoGd0.seats.PLAYER.battlefield.find((p) => p.isToken)!.instanceId;
    const twoGd1 = duel.arenaActivateToken(twoGd0, 'PLAYER', twoGdT);
    assert.equal(totalMana(twoGd1, 'PLAYER'), 2, 'dois Goldspan Dragons ainda geram 2 manas, não 4');

    // Negativo: Tesouro do oponente gera apenas 1 mana.
    const opp0 = duel.arenaCreateToken(table([on('g1', 'goldspan-dragon', 'PLAYER')], [], EMPTY_SEAT, EMPTY_SEAT), 'AI_1', 'TREASURE');
    const oppT = opp0.seats.AI_1.battlefield.find((p) => p.isToken)!.instanceId;
    const opp1 = duel.arenaActivateToken(opp0, 'AI_1', oppT);
    assert.equal(totalMana(opp1, 'AI_1'), 1, 'Tesouro do oponente não ganha bônus do seu Goldspan Dragon');
  }],

  ['Each other opponent: Hydra Omnivore e Kediss causam dano aos outros oponentes em mesa de 4 e não repetem no atingido', () => {
    whole('Kediss, Emberclaw Familiar', 'Hydra Omnivore', "Grenzo's Ruffians");

    // Helper para mesa de 4 jogadores (PLAYER vs AI_1, AI_2, AI_3, cada um com 40 de vida).
    const fourPlayer = (mine: ReturnType<typeof on>[]): ArenaDuelState => {
      const b = table(mine, [], { ...DECK, life: 40 }, { ...DECK, life: 40 });
      const ai = b.seats.AI_1;
      return {
        ...b,
        activeSeatId: 'PLAYER',
        phase: 'COMBAT_DECLARE_ATTACKERS',
        seatOrder: ['PLAYER', 'AI_1', 'AI_2', 'AI_3'],
        seats: {
          ...b.seats,
          AI_2: { ...ai, seatId: 'AI_2', teamId: 'C', name: 'Rival 2', battlefield: [], hand: [] },
          AI_3: { ...ai, seatId: 'AI_3', teamId: 'D', name: 'Rival 3', battlefield: [], hand: [] },
        },
      };
    };

    // Hydra Omnivore (8/8) bate em AI_1 -> AI_1 perde 8 (não 16), AI_2 e AI_3 perdem 8 cada.
    const h0 = fourPlayer([on('h1', 'Hydra Omnivore', 'PLAYER')]);
    const hDmg = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(h0, ['h1'], 'AI_1')));
    assert.equal(hDmg.seats.AI_1.life, 32, 'AI_1 sofre 8 de combate e não sofre dano extra');
    assert.equal(hDmg.seats.AI_2.life, 32, 'AI_2 sofre 8 do gatilho da Hydra Omnivore');
    assert.equal(hDmg.seats.AI_3.life, 32, 'AI_3 sofre 8 do gatilho da Hydra Omnivore');

    // Negativo em 1v1: Hydra Omnivore bate em AI_1 e não causa dano dobrado em AI_1.
    const h1v1 = { ...table([on('h1', 'Hydra Omnivore', 'PLAYER')], [], DECK, DECK), activeSeatId: 'PLAYER' as const, phase: 'COMBAT_DECLARE_ATTACKERS' as const };
    const h1v1Dmg = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(h1v1, ['h1'], 'AI_1')));
    assert.equal(h1v1Dmg.seats.AI_1.life, 12, 'em 1v1 não há outro oponente: AI_1 sofre apenas 8');

    // Kediss + comandante (2/4) batendo em AI_1 -> AI_2 e AI_3 perdem 2 cada.
    const k0 = fourPlayer([on('k1', 'Kediss, Emberclaw Familiar', 'PLAYER'), on('cmd', 'Mangara, the Diplomat', 'PLAYER', { isCommander: true })]);
    const kDmg = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(k0, ['cmd'], 'AI_1')));
    assert.equal(kDmg.seats.AI_1.life, 38, 'AI_1 sofre 2 de combate do comandante');
    assert.equal(kDmg.seats.AI_2.life, 38, 'AI_2 sofre 2 via Kediss');
    assert.equal(kDmg.seats.AI_3.life, 38, 'AI_3 sofre 2 via Kediss');

    // Negativo: criatura NÃO-comandante (LION 2/1) batendo em AI_1 com Kediss -> não dispara Kediss.
    const kNon = fourPlayer([on('k1', 'Kediss, Emberclaw Familiar', 'PLAYER'), on('p1', LION, 'PLAYER')]);
    const kNonDmg = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(kNon, ['p1'], 'AI_1')));
    assert.equal(kNonDmg.seats.AI_1.life, 38, 'AI_1 sofre 2 do leão');
    assert.equal(kNonDmg.seats.AI_2.life, 40, 'Kediss não dispara para não-comandante');
    assert.equal(kNonDmg.seats.AI_3.life, 40, 'Kediss não dispara para não-comandante');
  }],

  ['Empty-library draw replacement: Laboratory Maniac vence ao comprar sem grimório e não antes', () => {
    whole('Laboratory Maniac');

    // Positivo (compra por mágica): Laboratory Maniac em campo + grimório vazio + Insist -> PLAYER vence!
    const lmSpell = table([on('lm1', 'Laboratory Maniac', 'PLAYER')], [], { deck: [] }, DECK);
    const wonBySpell = settle(play(lmSpell, 'Insist'));
    assert.equal(wonBySpell.winnerTeam, 'A', 'Laboratory Maniac vence ao comprar por mágica com grimório vazio');

    // Positivo (compra da etapa de compra): passa turno do AI_1 para PLAYER com grimório vazio -> PLAYER vence!
    const lmStep: ArenaDuelState = { ...table([on('lm1', 'Laboratory Maniac', 'PLAYER')], [], { deck: [] }, DECK), activeSeatId: 'AI_1', phase: 'MAIN_2' };
    const wonByStep = duel.arenaPassTurn(lmStep);
    assert.equal(wonByStep.winnerTeam, 'A', 'Laboratory Maniac vence na etapa de compra com grimório vazio');

    // Negativo: com carta no grimório, comprar NÃO vence o jogo.
    const lmHasCard = table([on('lm1', 'Laboratory Maniac', 'PLAYER')], [], { deck: ['plains'] }, DECK);
    const notYet = settle(play(lmHasCard, 'Insist'));
    assert.equal(notYet.winnerTeam, null, 'com carta no grimório não vence ainda');
    assert.equal(notYet.seats.PLAYER.hand.length, 1, 'comprou a última carta normalmente');

    // Negativo: sem Laboratory Maniac, comprar com grimório vazio perde (CR 704.5b).
    const noLm = table([], [], { deck: [] }, DECK);
    const lost = settle(play(noLm, 'Insist'));
    assert.equal(lost.winnerTeam, 'B', 'sem Laboratory Maniac perde ao comprar de grimório vazio');

    // Negativo: Laboratory Maniac do PLAYER não salva nem dá vitória ao AI_1 quando AI_1 compra sem grimório.
    const aiEmpty: ArenaDuelState = { ...table([on('lm1', 'Laboratory Maniac', 'PLAYER')], [], DECK, { deck: [] }), activeSeatId: 'PLAYER', phase: 'MAIN_2' };
    const aiLost = duel.arenaPassTurn(aiEmpty);
    assert.equal(aiLost.winnerTeam, 'A', 'AI_1 perde com grimório vazio mesmo com Laboratory Maniac do PLAYER');
  }],

  ['Whenever you tap ~ for mana: Forbidden Orchard e Zhur-Taa Druid disparam só ao virar a si mesmos', () => {
    whole('Forbidden Orchard', 'Zhur-Taa Druid');
    const base = table(
      [on('fo1', 'Forbidden Orchard', 'PLAYER'), on('zd1', 'Zhur-Taa Druid', 'PLAYER'), on('pl1', 'plains', 'PLAYER')],
      [],
      { ...DECK, manaPool: NO_MANA },
      DECK
    );

    // Negativo: virar outro terreno (Plains) não dispara Forbidden Orchard nem Zhur-Taa Druid.
    const afterPlains = settle(fireScriptEvents(duel.arenaTapMana(base, 'PLAYER', 'pl1')));
    assert.equal(afterPlains.seats.AI_1.battlefield.length, 0, 'Plains não dispara Forbidden Orchard');
    assert.equal(afterPlains.seats.AI_1.life, 20, 'Plains não dispara Zhur-Taa Druid');

    // Positivo: virar Forbidden Orchard para mana -> gera mana + oponente cria ficha Espírito 1/1.
    const afterFo = settle(fireScriptEvents(duel.arenaTapMana(base, 'PLAYER', 'fo1', 'U')));
    assert.equal(afterFo.seats.PLAYER.manaPool.U, 1, 'Forbidden Orchard gerou {U}');
    assert.equal(afterFo.seats.AI_1.battlefield.length, 1, 'Forbidden Orchard deu ficha 1/1 Espírito ao oponente');
    assert.equal(afterFo.seats.AI_1.battlefield[0].isToken, true);

    // Positivo: virar Zhur-Taa Druid para mana -> gera {G} + causa 1 de dano a cada oponente.
    const afterZd = settle(fireScriptEvents(duel.arenaTapMana(base, 'PLAYER', 'zd1', 'G')));
    assert.equal(afterZd.seats.PLAYER.manaPool.G, 1, 'Zhur-Taa Druid gerou {G}');
    assert.equal(afterZd.seats.AI_1.life, 19, 'Zhur-Taa Druid causou 1 de dano ao oponente');
  }],

  ['Whenever an opponent plays a land: Burgeoning e Dirtcowl Wurm disparam só para terrenos de oponentes', () => {
    whole('Burgeoning', 'Dirtcowl Wurm');

    // Positivo: AI_1 joga um terreno -> Dirtcowl Wurm ganha +1/+1 e Burgeoning põe Forest da mão em campo.
    const base: ArenaDuelState = {
      ...table(
        [on('b1', 'Burgeoning', 'PLAYER'), on('w1', 'Dirtcowl Wurm', 'PLAYER')],
        [],
        { ...DECK, hand: ['forest#f1'] },
        { ...DECK, hand: ['plains#p1'] }
      ),
      activeSeatId: 'AI_1',
      phase: 'MAIN_1',
    };
    const afterOppLand = settle(duel.arenaPlayLand(base, 'AI_1', 'plains#p1'));
    assert.equal(get(afterOppLand, 'w1')?.counters.plusOne, 1, 'Dirtcowl Wurm ganhou marcador +1/+1');
    assert.equal(afterOppLand.seats.PLAYER.hand.length, 0, 'Burgeoning tirou Forest da mão');
    assert.ok(afterOppLand.seats.PLAYER.battlefield.some((p) => p.cardId === 'forest'), 'Burgeoning colocou Forest em campo');

    // Negativo: você joga terreno no seu turno -> nem Burgeoning nem Dirtcowl Wurm disparam.
    const ownTurn = table(
      [on('b1', 'Burgeoning', 'PLAYER'), on('w1', 'Dirtcowl Wurm', 'PLAYER')],
      [on('rw1', 'Dirtcowl Wurm', 'AI_1')],
      { ...DECK, hand: ['plains#p1', 'forest#f1'] },
      DECK
    );
    const afterOwnLand = settle(duel.arenaPlayLand(ownTurn, 'PLAYER', 'plains#p1'));
    assert.equal(get(afterOwnLand, 'w1')?.counters.plusOne, 0, 'seu próprio terreno não dispara seu Dirtcowl Wurm');
    assert.equal(afterOwnLand.seats.PLAYER.hand.length, 1, 'seu próprio terreno não dispara seu Burgeoning');
    // Mas dispara o Dirtcowl Wurm do rival!
    assert.equal(get(afterOwnLand, 'rw1')?.counters.plusOne, 1, 'seu terreno dispara o Dirtcowl Wurm do rival');
  }],

  ['REVEAL_TOP optional + noMay: Territory Culler e Sarinth Steelseeker oferecem mão/cemitério/topo', () => {
    whole('Territory Culler', 'Sarinth Steelseeker');

    // Top card é criatura (LION): jogador escolhe 0 (mão), 1 (cemitério) ou 2 (topo).
    const tcCreature = table([on('tc1', 'Territory Culler', 'PLAYER')], [], { deck: [LION, 'plains'], hand: ['forest#f1'] }, DECK);
    const toHand = settle(duel.arenaPlayLand(tcCreature, 'PLAYER', 'forest#f1'), 0);
    assert.deepEqual(toHand.seats.PLAYER.hand, [LION], 'escolha 0 põe a criatura na mão');
    assert.equal(toHand.seats.PLAYER.graveyard.length, 0);

    const toYard = settle(duel.arenaPlayLand(tcCreature, 'PLAYER', 'forest#f1'), 1);
    assert.equal(toYard.seats.PLAYER.hand.length, 0, 'escolha 1 não põe na mão');
    assert.deepEqual(toYard.seats.PLAYER.graveyard, [LION], 'escolha 1 põe a criatura no cemitério');

    const keepTop = settle(duel.arenaPlayLand(tcCreature, 'PLAYER', 'forest#f1'), 2);
    assert.equal(keepTop.seats.PLAYER.hand.length, 0);
    assert.equal(keepTop.seats.PLAYER.graveyard.length, 0);
    assert.equal(keepTop.seats.PLAYER.deck[0], LION, 'escolha 2 deixa a criatura no topo');

    // Top card NÃO é criatura (plains): jogador escolhe 0 (cemitério) ou 1 (topo).
    const tcLand = table([on('tc1', 'Territory Culler', 'PLAYER')], [], { deck: ['plains', LION], hand: ['forest#f1'] }, DECK);
    const millNonMatch = settle(duel.arenaPlayLand(tcLand, 'PLAYER', 'forest#f1'), 0);
    assert.deepEqual(millNonMatch.seats.PLAYER.graveyard, ['plains'], 'não-criatura escolha 0 vai ao cemitério');

    const keepNonMatch = settle(duel.arenaPlayLand(tcLand, 'PLAYER', 'forest#f1'), 1);
    assert.equal(keepNonMatch.seats.PLAYER.graveyard.length, 0);
    assert.equal(keepNonMatch.seats.PLAYER.deck[0], 'plains', 'não-criatura escolha 1 fica no topo');

    // Negativo: Sarinth Steelseeker dispara quando artefato entra, não quando criatura não-artefato entra.
    const ssBase = table([on('ss1', 'Sarinth Steelseeker', 'PLAYER')], [], { deck: ['plains', LION], manaPool: LOTS }, DECK);
    const ssNoTrig = settle(play(ssBase, LION));
    assert.equal(ssNoTrig.seats.PLAYER.hand.length, 0, 'criatura não-artefato não dispara Sarinth Steelseeker');
    const ssTrig = settle(play(ssBase, 'sol-ring'), 0);
    assert.deepEqual(ssTrig.seats.PLAYER.hand, ['plains'], 'artefato (Sol Ring) dispara Sarinth Steelseeker e põe terreno na mão');
  }],

  ['Mill replacement: Bruvac dobra e The Water Crystal soma +4 para oponentes (e ignora mill 0)', () => {
    whole('Bruvac the Grandiloquent', 'The Water Crystal');

    // The Water Crystal sozinho com 2 cartas na mão: oponente tritura 2 + 4 = 6 cartas.
    const wcBase = table([on('wc1', 'The Water Crystal', 'PLAYER')], [], { ...DECK, hand: ['plains#1', 'plains#2'], manaPool: LOTS }, DECK);
    const afterWc = settle(use(wcBase, 'wc1', 'The Water Crystal', 0));
    assert.equal(afterWc.seats.AI_1.graveyard.length, 6, 'Water Crystal soma +4 (2 + 4 = 6)');

    // Bruvac + The Water Crystal com 2 cartas na mão: CR 616.1 (oponente escolhe ordem: 2*2 + 4 = 8).
    const bothBase = table(
      [on('wc1', 'The Water Crystal', 'PLAYER'), on('br1', 'Bruvac the Grandiloquent', 'PLAYER')],
      [],
      { ...DECK, hand: ['plains#1', 'plains#2'], manaPool: LOTS },
      DECK
    );
    const afterBoth = settle(use(bothBase, 'wc1', 'The Water Crystal', 0));
    assert.equal(afterBoth.seats.AI_1.graveyard.length, 8, 'Bruvac + Water Crystal: 2*2 + 4 = 8');

    // Negativo: com 0 cartas na mão, "mill 0" NÃO é "one or more cards" -> tritura 0, não 4!
    const zeroBase = table([on('wc1', 'The Water Crystal', 'PLAYER')], [], { ...DECK, hand: [], manaPool: LOTS }, DECK);
    const afterZero = settle(use(zeroBase, 'wc1', 'The Water Crystal', 0));
    assert.equal(afterZero.seats.AI_1.graveyard.length, 0, 'mill 0 não aplica substituição de "one or more"');

    // Negativo: Bruvac do PLAYER não dobra mill no próprio PLAYER (só oponentes).
    const oppWc = table([on('br1', 'Bruvac the Grandiloquent', 'PLAYER')], [on('wc2', 'The Water Crystal', 'AI_1')], DECK, { ...DECK, hand: ['plains#1'], manaPool: LOTS });
    const afterOppWc = settle(use(oppWc, 'wc2', 'The Water Crystal', 0, undefined, 'AI_1'));
    assert.equal(afterOppWc.seats.PLAYER.graveyard.length, 5, 'Water Crystal do rival soma +4 (1+4=5), mas Bruvac do PLAYER não dobra em si mesmo');
  }],

  ['Treasure token replacement: Xorn adiciona +1 Tesouro só aos seus Tesouros e não a outras fichas', () => {
    whole('Xorn');

    // Positivo: com Xorn em campo, atacar com Goldspan Dragon (cria 1 Tesouro) cria 2 Tesouros!
    const xBase: ArenaDuelState = {
      ...table([on('x1', 'Xorn', 'PLAYER'), on('g1', 'goldspan-dragon', 'PLAYER')], [], DECK, DECK),
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const afterAtk = settle(duel.arenaDeclareAttackers(xBase, ['g1'], 'AI_1'));
    const treasures = afterAtk.seats.PLAYER.battlefield.filter((p) => p.isToken && p.cardId === 'token-treasure');
    assert.equal(treasures.length, 2, 'Xorn adiciona +1 Tesouro (1 -> 2)');

    // Negativo: criar ficha de Pista (não-Tesouro) com Xorn em campo não cria Tesouro extra.
    const clueState = settle(fireScriptEvents(duel.arenaCreateToken(table([on('x1', 'Xorn', 'PLAYER')], [], DECK, DECK), 'PLAYER', 'CLUE')));
    assert.equal(clueState.seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1, 'Xorn não se aplica a fichas que não são Tesouro');

    // Negativo: oponente criar Tesouro enquanto você controla Xorn não dá Tesouro extra ao oponente.
    const oppBase: ArenaDuelState = {
      ...table([on('x1', 'Xorn', 'PLAYER')], [on('og1', 'goldspan-dragon', 'AI_1')], DECK, DECK),
      activeSeatId: 'AI_1',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const afterOppAtk = settle(duel.arenaDeclareAttackers(oppBase, ['og1'], 'PLAYER'));
    assert.equal(afterOppAtk.seats.AI_1.battlefield.filter((p) => p.isToken).length, 1, 'Xorn não dá Tesouro extra ao oponente');
  }],

  ['Extra turn lose at end step: Final Fortune dá turno extra e faz perder na etapa final dele', () => {
    whole('Final Fortune', 'Last Chance', "Warrior's Oath");

    const base = table([], [], { ...DECK, manaPool: LOTS }, DECK);
    const castFf = settle(play(base, 'Final Fortune'));
    assert.equal(castFf.winnerTeam, null, 'ainda não perdeu no turno atual');

    // Passa o turno atual -> entra no turno extra do PLAYER (ainda não perdeu!).
    const extraTurn = duel.arenaPassTurn(castFf);
    assert.equal(extraTurn.activeSeatId, 'PLAYER', 'PLAYER joga o turno extra');
    assert.equal(extraTurn.winnerTeam, null, 'não perdeu ao iniciar o turno extra');
    assert.equal(extraTurn.turnFlags.loseAtEndStep, 'PLAYER', 'turno extra marcado para perder no fim');

    // Passa o turno extra -> etapa final do turno extra faz PLAYER perder o jogo!
    const afterExtra = duel.arenaPassTurn(extraTurn);
    assert.equal(afterExtra.winnerTeam, 'B', 'PLAYER perde o jogo na etapa final do turno extra');
  }],

  ['Whenever ~ becomes unattached: Grafted Wargear sacrifica e Captain\'s Hook destrói ao desanexar ou sair', () => {
    whole('Grafted Wargear', 'Grafted Exoskeleton', "Captain's Hook");

    // Equipar pela primeira vez em c1 não dispara "becomes unattached".
    const base = table(
      [on('gw1', 'Grafted Wargear', 'PLAYER'), on('c1', LION, 'PLAYER'), on('c2', LION, 'PLAYER')],
      [],
      { ...DECK, manaPool: LOTS },
      DECK
    );
    const eq1 = settle(duel.arenaEquipArtifact(base, 'PLAYER', 'gw1', 'c1'));
    assert.ok(get(eq1, 'c1'), 'equipar pela primeira vez mantém c1 viva');
    assert.equal(get(eq1, 'gw1')?.equippedToPermId, 'c1');

    // Re-equipar de c1 para c2 -> desanexou de c1 -> c1 é sacrificada!
    const eq2 = settle(duel.arenaEquipArtifact(eq1, 'PLAYER', 'gw1', 'c2'));
    assert.equal(get(eq2, 'c1'), undefined, 'c1 foi sacrificada ao desanexar Grafted Wargear');
    assert.ok(get(eq2, 'c2'), 'c2 permanece em campo equipada');

    // Destruir Grafted Wargear enquanto equipado em c2 -> desanexou de c2 -> c2 é sacrificada!
    const destroyed = settle(fireScriptEvents(duel.destroyPermanent(eq2, 'PLAYER', 'gw1', 'teste')));
    assert.equal(get(destroyed, 'gw1'), undefined, 'Grafted Wargear destruído');
    assert.equal(get(destroyed, 'c2'), undefined, 'c2 foi sacrificada quando Grafted Wargear saiu de campo');

    // Captain's Hook: ao mover de c1 para c2, destrói c1.
    const hk0 = table([on('hk1', "Captain's Hook", 'PLAYER'), on('c1', LION, 'PLAYER'), on('c2', LION, 'PLAYER')], [], { ...DECK, manaPool: LOTS }, DECK);
    const hk1 = settle(duel.arenaEquipArtifact(hk0, 'PLAYER', 'hk1', 'c1'));
    const hk2 = settle(duel.arenaEquipArtifact(hk1, 'PLAYER', 'hk1', 'c2'));
    assert.equal(get(hk2, 'c1'), undefined, "Captain's Hook destruiu c1 ao desanexar");
    assert.ok(get(hk2, 'c2'), 'c2 continua em campo');
  }],

  ['Toughness combat damage: Huatli, Doran e Ancient Lumberknot aplicam resistência no dano de combate', () => {
    whole("Huatli, the Sun's Heart", 'Doran, the Siege Tower', 'Ancient Lumberknot');

    // Huatli: Mangara (2/4) causa 4 e LION (2/1) causa 1.
    const h0: ArenaDuelState = {
      ...table([on('hu1', "Huatli, the Sun's Heart", 'PLAYER'), on('m1', 'Mangara, the Diplomat', 'PLAYER'), on('l1', LION, 'PLAYER')], [], DECK, DECK),
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const hAfter = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(h0, ['m1', 'l1'], 'AI_1')));
    assert.equal(hAfter.seats.AI_1.life, 15, 'Huatli: Mangara (4) + Lion (1) = 5 de dano (20 -> 15)');

    // Negativo: Huatli do PLAYER NÃO muda dano da criatura do oponente (Mangara 2/4 do AI_1 causa 2).
    const hOpp: ArenaDuelState = {
      ...table([on('hu1', "Huatli, the Sun's Heart", 'PLAYER')], [on('om1', 'Mangara, the Diplomat', 'AI_1')], DECK, DECK),
      activeSeatId: 'AI_1',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const hOppAfter = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(hOpp, ['om1'], 'PLAYER')));
    assert.equal(hOppAfter.seats.PLAYER.life, 18, 'Huatli não muda dano da criatura do oponente (20 -> 18)');

    // Doran (0/5): afeta TODAS as criaturas (Doran causa 5; Mangara 2/4 do oponente causa 4).
    const d0: ArenaDuelState = {
      ...table([on('d1', 'Doran, the Siege Tower', 'PLAYER')], [], DECK, DECK),
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const dAfter = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(d0, ['d1'], 'AI_1')));
    assert.equal(dAfter.seats.AI_1.life, 15, 'Doran (0/5) causa 5 de dano');
    const dOpp: ArenaDuelState = {
      ...table([on('d1', 'Doran, the Siege Tower', 'PLAYER')], [on('om1', 'Mangara, the Diplomat', 'AI_1')], DECK, DECK),
      activeSeatId: 'AI_1',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const dOppAfter = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(dOpp, ['om1'], 'PLAYER')));
    assert.equal(dOppAfter.seats.PLAYER.life, 16, 'Doran também faz Mangara (2/4) do oponente causar 4 (20 -> 16)');

    // Ancient Lumberknot: só criaturas com resistência > poder usam resistência (Mangara 2/4 -> 4, Lion 2/1 -> 2).
    const al0: ArenaDuelState = {
      ...table([on('al1', 'Ancient Lumberknot', 'PLAYER'), on('m1', 'Mangara, the Diplomat', 'PLAYER'), on('l1', LION, 'PLAYER')], [], DECK, DECK),
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DECLARE_ATTACKERS',
    };
    const alAfter = settle(duel.arenaResolveCombat(duel.arenaDeclareAttackers(al0, ['m1', 'l1'], 'AI_1')));
    assert.equal(alAfter.seats.AI_1.life, 14, 'Ancient Lumberknot: Mangara (4) + Lion (2, poder) = 6 de dano (20 -> 14)');
  }],

  ['Revisão: Outlast não tira o bloqueador do rival em perigo', () => {
    const at5 = (life: number) => ({
      ...table([on('a', 'serra-angel')], [on('p', 'Salt Road Patrol', 'AI_1'), on('l1', 'plains', 'AI_1'), on('l2', 'plains', 'AI_1')], DECK, { ...DECK, life }),
      activeSeatId: 'AI_1',
      phase: 'MAIN_2',
    }) as ArenaDuelState;
    assert.equal(get(auto.arenaExecuteSingleAiStep(at5(5), 'END_TURN', 0).nextState, 'p')!.tapped, false, 'com 5 de vida, guarda o bloqueador');
    assert.equal(get(auto.arenaExecuteSingleAiStep(at5(20), 'END_TURN', 0).nextState, 'p')!.tapped, true, 'com 20 de vida, cresce');
  }],

  ['Revisão: cópia não leva o tamanho de "vira 5/5" (CR 707.2)', () => {
    const s = table([on('l', LION, 'PLAYER', { basePower: 5, baseToughness: 5 })], [], DECK);
    const copied = settle(tryCast(s, 'Cackling Counterpart', at('PLAYER', 'l')));
    const copy = copied.seats.PLAYER.battlefield.find((p) => p.isToken)!;
    assert.deepEqual([copy.tokenPower, copy.tokenToughness], [2, 1]);
  }],

  ['Revisão: Clone de um protótipo leva tamanho, cor e custo (CR 718.3b)', () => {
    const stats = (s: ArenaDuelState, p: duel.ArenaPermanent) => {
      const { power, toughness } = duel.arenaGetEffectiveStats(s, p);
      return [power, toughness, duel.permanentColors(p).join(), p.prototypeMv];
    };
    const h = hand(table([], [], DECK), 'Steel Seraph');
    const proto = duel.getHandPlays(h, 'PLAYER', h.seats.PLAYER.hand[0]).find((p) => p.kind === 'PROTOTYPE')!;
    const small = settle(duel.arenaUseHandPlay(h, 'PLAYER', h.seats.PLAYER.hand[0], proto));
    const cloned = settle(tryCast(small, 'Clone'), 0);
    assert.deepEqual(cloned.seats.PLAYER.battlefield.map((p) => stats(cloned, p)), [[3, 3, 'W', 3], [3, 3, 'W', 3]]);
    const big = settle(tryCast(table([on('a', 'Steel Seraph')], [], DECK), 'Clone'), 0);
    assert.deepEqual(big.seats.PLAYER.battlefield.map((p) => stats(big, p)), [[5, 4, '', undefined], [5, 4, '', undefined]]);
  }],

  ['Revisão: Xorn vale também para o Tesouro de Ragavan', () => {
    const made = (extra: ReturnType<typeof on>[]) => {
      const s = {
        ...table([on('r', 'ragavan-nimble-pilferer'), ...extra], [], DECK, { ...DECK, life: 20 }),
        phase: 'COMBAT_DECLARE_ATTACKERS',
      } as ArenaDuelState;
      const hit = settle(duel.arenaResolveCombat(settle(duel.arenaDeclareAttackers(s, ['r'], 'AI_1'))));
      return hit.seats.PLAYER.battlefield.filter((p) => p.cardId === 'token-treasure').length;
    };
    assert.equal(made([]), 1);
    assert.equal(made([on('x', 'Xorn')]), 2);
  }],

  ['Players have no maximum hand size: Folio of Fancies remove limite de mão de ambos os jogadores', () => {
    whole('Folio of Fancies', 'Anvil of Bogardan', 'Price of Knowledge');
    const nine = Array.from({ length: 9 }, (_, i) => `plains#c${i}`);

    // Sem Folio of Fancies: excesso é 2 e ao passar turno descarta para 7.
    const plain = table([], [], { ...DECK, hand: nine }, DECK);
    assert.equal(duel.arenaCleanupExcess(plain), 2, 'sem Folio tem 2 cartas em excesso');
    const plainPass = duel.arenaPassTurn(plain);
    assert.equal(plainPass.seats.PLAYER.hand.length, 7, 'sem Folio descarta para 7');

    // Com Folio of Fancies em campo do PLAYER: PLAYER mantém 9 cartas E oponente (AI_1) também mantém 9 cartas!
    const withFolio = table([on('ff1', 'Folio of Fancies', 'PLAYER')], [], { ...DECK, hand: nine }, { ...DECK, hand: nine });
    assert.equal(duel.arenaCleanupExcess(withFolio), 0, 'com Folio PLAYER não tem excesso');
    const pPass = duel.arenaPassTurn(withFolio);
    assert.equal(pPass.seats.PLAYER.hand.length, 9, 'com Folio PLAYER mantém 9 cartas');

    const aiTurn: ArenaDuelState = { ...withFolio, activeSeatId: 'AI_1', phase: 'MAIN_2' };
    assert.equal(duel.arenaCleanupExcess(aiTurn), 0, 'com Folio AI_1 também não tem excesso');
    const aiPass = duel.arenaPassTurn(aiTurn);
    assert.equal(aiPass.seats.AI_1.hand.length, 9, 'com Folio AI_1 também mantém 9 cartas');

    // Negativo: se Folio of Fancies sair de campo, volta o limite de 7.
    const gone = duel.destroyPermanent(withFolio, 'PLAYER', 'ff1', 'teste');
    assert.equal(duel.arenaCleanupExcess(gone), 2, 'sem Folio em campo volta ao limite de 7');
  }],
];

let bad = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`ok - ${name}`);
  } catch (e) {
    bad += 1;
    console.log(
      `FALHOU - ${name}\n${(e as Error).stack?.split('\n').filter((l) => !/node:|Object\.<anon|node_modules/.test(l)).slice(0, 16).join('\n')}`
    );
  }
}
if (bad) process.exit(1);
