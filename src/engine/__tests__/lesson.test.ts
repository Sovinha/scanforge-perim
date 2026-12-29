// Partida ensinada, decks emprestados e as escolhas do fim do turno e da vidência no solo.
import assert from 'node:assert/strict';
import { arenaCanAffordWithAutoTap, arenaFastForwardAiTurns, arenaPushSpellToStackSmart, playerHasLegalBlocker, playerNeedsCombatResponse } from '../arenaAutomation';
import {
  arenaAssignBlockers, arenaCanAttack, arenaCanBlock, arenaDeclareAttackers, arenaEndTurn, arenaPlayLand, arenaResolveCombat, arenaResolveHandReveal,
  arenaResolveScry, arenaResolveTopOfStack, arenaResolveWholeStack, getArenaPermanentCardDef, type ArenaDuelState,
} from '../arenaDuel';
import { CARDS_BY_ID } from '../catalog';
import { extractCardId } from '../duelTypes';
import { getDeckFormatIssue, MTG_FORMATS } from '../formats';
import { createLesson, lessonLearned, lessonTip, type LessonTopic } from '../lesson';
import { getLoanDeck, hasSpells, LOAN_DECKS } from '../loanDecks';

const card = (id: string) => CARDS_BY_ID.get(extractCardId(id))!;
const screen = (s: ArenaDuelState, learned: LessonTopic[], blocking: boolean) => ({
  learned, blocking, attackers: 0, blockerPicked: false, blocks: 0, canBlock: playerHasLegalBlocker(s), aiming: false, canRespond: false,
});

/** Does what each tip says, as somebody playing for the first time would. */
function playLesson(): { state: ArenaDuelState; learned: LessonTopic[]; titles: Set<string> } {
  let s = createLesson();
  let learned: LessonTopic[] = [];
  const titles = new Set<string>();
  for (let step = 0; step < 600 && !s.winnerTeam; step += 1) {
    learned = lessonLearned(s, learned);
    const blocking = s.activeSeatId !== 'PLAYER' && s.phase === 'COMBAT_DECLARE_BLOCKERS' && playerNeedsCombatResponse(s, false);
    const tip = lessonTip(s, screen(s, learned, blocking));
    assert.ok(tip, `sem dica no turno ${s.turn}, ${s.phase}`);
    titles.add(tip.title);
    if (s.stack.length > 0) {
      s = arenaResolveTopOfStack(s);
      continue;
    }
    if (blocking) {
      const pair = s.combat.attackers.flatMap((a) => {
        const attacker = s.seats.AI_1.battlefield.find((p) => p.instanceId === a)!;
        const blocker = s.seats.PLAYER.battlefield.find((p) => arenaCanBlock(p, attacker, s));
        return blocker ? [{ attackerId: a, blockerId: blocker.instanceId }] : [];
      })[0];
      const blocked = arenaAssignBlockers(s, pair ? [pair] : []);
      learned = lessonLearned(blocked, learned);
      s = arenaResolveCombat(blocked);
      continue;
    }
    if (s.activeSeatId !== 'PLAYER') {
      s = arenaFastForwardAiTurns(s).state;
      continue;
    }
    const { hand } = s.seats.PLAYER;
    const payable = (id: string) => arenaCanAffordWithAutoTap(s, 'PLAYER', card(id), { excludeHandInstanceId: id });
    if (/terreno/.test(tip.title)) s = arenaPlayLand(s, 'PLAYER', hand.find((id) => card(id).type === 'LAND')!);
    else if (/^Conjure/.test(tip.title)) {
      const id = hand.filter((h) => card(h).type === 'CREATURE' && payable(h)).sort((a, b) => card(b).cmc - card(a).cmc)[0];
      s = arenaPushSpellToStackSmart(s, 'PLAYER', id);
    } else if (/^Use/.test(tip.title)) {
      const foe = s.seats.AI_1.battlefield.find((p) => getArenaPermanentCardDef(p)?.type === 'CREATURE')!;
      s = arenaPushSpellToStackSmart(s, 'PLAYER', hand.find((h) => card(h).type !== 'CREATURE' && card(h).type !== 'LAND' && payable(h))!, { seatId: 'AI_1', permanentId: foe.instanceId });
      assert.ok(s.stack.length > 0, 'a mágica sugerida funciona');
    } else if (tip.title === 'Ataque') {
      const ids = s.seats.PLAYER.battlefield.filter((p) => arenaCanAttack(p, s)).map((p) => p.instanceId);
      const sent = arenaResolveWholeStack(arenaDeclareAttackers(s, ids, 'AI_1'));
      learned = lessonLearned(sent, learned);
      s = arenaResolveCombat(arenaAssignBlockers(sent, []));
    } else s = arenaEndTurn(s);
  }
  return { state: s, learned, titles };
}

const tests: Array<[string, () => void]> = [
  ['A mão da aula é sempre a mesma, com terrenos e o que conjurar', () => {
    const [a, b] = [createLesson(), createLesson()].map((s) => s.seats.PLAYER.hand.map(extractCardId));
    assert.deepEqual(a, b);
    assert.equal(a.filter((id) => card(id).type === 'LAND').length, 3);
    assert.equal(createLesson().mulligan.status, 'DONE');
  }],
  ['Quem segue as dicas aprende os cinco assuntos e vence', () => {
    for (let n = 0; n < 15; n += 1) {
      const { state, learned, titles } = playLesson();
      assert.equal(state.winnerTeam, 'A', `turno ${state.turn}`);
      assert.deepEqual(learned, ['LAND', 'CREATURE', 'ATTACK', 'BLOCK', 'SPELL'], [...titles].join(', '));
      assert.ok(state.turn <= 10, `demorou ${state.turn} turnos`);
    }
  }],
  ['Todo deck emprestado vale no formato e tem o que jogar', () => {
    for (const { id } of LOAN_DECKS)
      for (const f of MTG_FORMATS) {
        const deck = getLoanDeck(id, f.id)!;
        assert.equal(getDeckFormatIssue(deck.entries, f.id, deck.commanderCardId), undefined, `${id} ${f.id}`);
        assert.ok(hasSpells(deck));
      }
    assert.equal(hasSpells({ entries: [{ cardId: 'mountain', qty: 60 }] }), false);
  }],
  ['Solo: com 9 cartas no fim do turno, a pessoa escolhe as duas e o turno passa', () => {
    const s = createLesson();
    const hand = Array.from({ length: 9 }, (_, i) => `shivan-dragon#${i}`);
    s.seats.PLAYER = { ...s.seats.PLAYER, hand };
    let next = arenaEndTurn(s);
    assert.equal(next.pendingHandReveal?.remaining, 2);
    assert.equal(next.activeSeatId, 'PLAYER');
    assert.equal(arenaEndTurn(next), next, 'não passa por cima da pergunta');
    next = arenaResolveHandReveal(next, 8);
    assert.equal(next.activeSeatId, 'PLAYER');
    next = arenaResolveHandReveal(next, 0);
    assert.deepEqual(next.seats.PLAYER.hand, hand.slice(1, 8));
    assert.equal(next.activeSeatId, 'AI_1');
    assert.equal(next.endingTurn, undefined);
    s.seats.PLAYER = { ...s.seats.PLAYER, hand: hand.slice(0, 7) };
    assert.equal(arenaEndTurn(s).activeSeatId, 'AI_1', 'com 7, nada é perguntado');
  }],
  ['Vidência: a ordem do topo é a que a pessoa escolheu', () => {
    const s = createLesson();
    const deck = ['forest#a', 'forest#b', 'forest#c', 'forest#d'];
    const asked: ArenaDuelState = {
      ...s,
      seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, deck } },
      pendingScry: { id: 'x', seatId: 'PLAYER', sourceCardName: 'Teste', kind: 'SCRY', cardIds: deck.slice(0, 3) },
    };
    const top = (order?: number[]) => arenaResolveScry(asked, { 1: 'BOTTOM' }, order).seats.PLAYER.deck;
    assert.deepEqual(top([2, 0, 1]), ['forest#c', 'forest#a', 'forest#d', 'forest#b']);
    assert.deepEqual(top(), ['forest#a', 'forest#c', 'forest#d', 'forest#b']);
    assert.deepEqual(top([9, -1, 2, 2]), ['forest#c', 'forest#a', 'forest#d', 'forest#b'], 'posição inválida ou repetida não duplica carta');
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`✔ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n   ${(error as Error).message.split('\n').slice(0, 8).join('\n   ')}`);
  }
}
console.log(failed === 0 ? `\n✔ ${tests.length} testes da partida ensinada` : `\n✘ ${failed} de ${tests.length} falharam`);
process.exit(failed > 0 ? 1 : 0);
