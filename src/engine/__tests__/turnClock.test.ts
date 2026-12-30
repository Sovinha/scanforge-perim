import assert from 'node:assert/strict';
import { arenaStepStack } from '../arenaAutomation';
import { arenaPushSpellToStack, createArenaDuel, askOwnHandPick, type ArenaDuelState } from '../arenaDuel';
import { SEED_NPCS } from '../catalog';
import { arenaActForSlowPlayer, playerClock } from '../turnClock';

const deck = Array.from({ length: 60 }, (_, i) => (i % 2 ? 'forest' : 'grizzly-bears'));
function table(): ArenaDuelState {
  const s = createArenaDuel({
    format: '1V1', difficulty: 2, rulesMode: 'OFFICIAL_MTG', startingLifeMode: 'STANDARD', playerDeckCardIds: deck,
    primaryOpponent: SEED_NPCS[0], activeLocation: null, requireCoinFlip: false,
  });
  return { ...s, activeSeatId: 'PLAYER', phase: 'MAIN_1', mulligan: { ...s.mulligan, status: 'DONE' } };
}

{
  const s = table();
  assert.equal(playerClock(s, 0, false), null, 'sem relógio não conta');
  assert.deepEqual([playerClock(s, 120, false)?.seconds, playerClock(s, 120, false)?.running], [120, true]);
  assert.equal(playerClock({ ...s, activeSeatId: 'AI_1' }, 120, false), null, 'no turno do rival só conta quando ele espera por você');
  assert.equal(playerClock({ ...s, activeSeatId: 'AI_1', phase: 'COMBAT_DECLARE_BLOCKERS' }, 120, true)?.seconds, 45);
  assert.equal(playerClock({ ...s, mulligan: { ...s.mulligan, status: 'PLAYER_DECIDE' } }, 120, false), null);
  assert.notEqual(playerClock(s, 120, false)?.key, playerClock({ ...s, turn: s.turn + 1 }, 120, false)?.key);
  console.log('✔ o relógio só corre quando a mesa espera por você');
}
{
  const after = arenaActForSlowPlayer(table());
  assert.notEqual(after.activeSeatId, 'PLAYER');
  assert.ok(after.log.some((l) => l.includes('O tempo do seu turno acabou')));
  console.log('✔ sem tempo, o turno passa');
}
{
  const s = table();
  const asked = askOwnHandPick(s, { viewerSeatId: 'PLAYER', targetSeatId: 'PLAYER', sourceCardName: 'Teste', action: 'OWN_DISCARD', remaining: 1 });
  assert.ok(asked.pendingHandReveal);
  assert.equal(playerClock({ ...asked, activeSeatId: 'AI_1' }, 120, false)?.running, true);
  const done = arenaActForSlowPlayer(asked);
  assert.equal(done.pendingHandReveal ?? null, null);
  assert.equal(done.seats.PLAYER.hand.length, s.seats.PLAYER.hand.length - 1);
  assert.equal(done.activeSeatId, 'PLAYER', 'a pergunta é respondida antes de o turno passar');
  console.log('✔ sem tempo, a pergunta aberta é respondida primeiro');
}
{
  const s = table();
  const asked = askOwnHandPick(s, { viewerSeatId: 'PLAYER', targetSeatId: 'PLAYER', sourceCardName: 'Teste', action: 'OWN_DISCARD', remaining: 1 });
  const spell = arenaPushSpellToStack({ ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand: ['shock#1'], manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 } } } }, 'PLAYER', 'shock#1', { seatId: 'AI_1', face: true });
  assert.equal(spell.stack.length, 1);
  const both = { ...spell, pendingHandReveal: asked.pendingHandReveal };
  assert.equal(arenaStepStack(both), both, 'a pilha espera a resposta');
  console.log('✔ a pilha não anda com uma pergunta aberta');
}
{
  const s = table();
  const hand = [...s.seats.PLAYER.hand, ...s.seats.PLAYER.deck.slice(0, 10 - s.seats.PLAYER.hand.length)];
  let next: ArenaDuelState = { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, hand } } };
  for (let i = 0; i < 12 && next.activeSeatId === 'PLAYER'; i += 1) next = arenaActForSlowPlayer(next);
  assert.notEqual(next.activeSeatId, 'PLAYER');
  assert.equal(next.seats.PLAYER.hand.length, 7);
  console.log('✔ sem tempo, o descarte até 7 cartas também acontece');
}
