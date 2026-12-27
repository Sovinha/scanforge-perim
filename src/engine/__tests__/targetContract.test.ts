import assert from 'node:assert/strict';
import {
  arenaPushSpellToStack,
  arenaResolveTopOfStack,
  canCastSpellAtTarget,
  createArenaDuel,
  getArenaSpellTargetKind,
  type ArenaDuelState,
  type ArenaPermanent,
} from '../arenaDuel';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';

function makePerm(
  id: string,
  cardId: string,
  controller: 'PLAYER' | 'AI_1',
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
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 0, charge: 0 },
    ...extra,
  };
}

function makeDuel(): ArenaDuelState {
  const base = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  return {
    ...base,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    stack: [],
    coinFlip: { ...base.coinFlip, status: 'DONE' },
    mulligan: { ...base.mulligan, status: 'DONE' },
    seats: {
      ...base.seats,
      PLAYER: {
        ...base.seats.PLAYER,
        hand: [],
        battlefield: [],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...base.seats.AI_1,
        hand: [],
        battlefield: [],
        graveyard: [],
      },
    },
  };
}

function run(): void {
  console.log('=== Contrato de Alvos (cast + resolução) ===');

  // 1. Vindicate é classificado como alvo de permanente qualquer
  const vindicate = CARDS_BY_ID.get('vindicate-decree')!;
  assert.equal(
    getArenaSpellTargetKind(vindicate, { rulesMode: 'OFFICIAL_MTG' }),
    'ENEMY_PERMANENT',
    'Vindicate deve exigir alvo do tipo ENEMY_PERMANENT'
  );
  console.log('✔ Vindicate mapeada como ENEMY_PERMANENT');

  // 2. Ao conjurar: sem alvo legal válido, a mágica não entra na Pilha
  const noTargetState = makeDuel();
  const tryCast = arenaPushSpellToStack(
    {
      ...noTargetState,
      seats: {
        ...noTargetState.seats,
        PLAYER: {
          ...noTargetState.seats.PLAYER,
          hand: ['vindicate-decree#v1'],
          manaPool: { W: 1, U: 0, B: 1, R: 0, G: 0, C: 0 },
        },
      },
    },
    'PLAYER',
    'vindicate-decree#v1'
  );
  assert.equal(tryCast.stack.length, 0, 'Sem permanente inimigo, Vindicate não pode ser conjurada');
  assert.equal(
    canCastSpellAtTarget(
      noTargetState,
      'PLAYER',
      vindicate
    ),
    false,
    'canCastSpellAtTarget deve recusar Vindicate sem alvo legal'
  );
  console.log('✔ Cast-time: mágica com alvo não entra na Pilha sem alvo legal');

  // 3. Na resolução: alvo removido em resposta => fizzle limpo
  const base = makeDuel();
  let state: ArenaDuelState = {
    ...base,
    seats: {
      ...base.seats,
      PLAYER: {
        ...base.seats.PLAYER,
        hand: ['shock#h1'],
        manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
      },
      AI_1: {
        ...base.seats.AI_1,
        battlefield: [makePerm('p_gob', 'goblin-guide', 'AI_1')],
        life: 20,
      },
    },
  };
  state = arenaPushSpellToStack(state, 'PLAYER', 'shock#h1', {
    seatId: 'AI_1',
    permanentId: 'p_gob',
  });
  assert.equal(state.stack.length, 1, 'Shock deve entrar na Pilha com alvo legal');

  // Simula o alvo saindo de campo antes da resolução (ex.: remoção em resposta)
  state = {
    ...state,
    seats: {
      ...state.seats,
      AI_1: {
        ...state.seats.AI_1,
        battlefield: [],
        graveyard: ['goblin-guide'],
      },
    },
  };

  state = arenaResolveTopOfStack(state);
  assert.equal(state.stack.length, 0, 'Pilha deve esvaziar após fizzle');
  assert.equal(state.seats.PLAYER.graveyard.includes('shock'), true, 'Mágica fizzled vai ao cemitério');
  assert.equal(state.seats.AI_1.life, 20, 'Mágica fizzled não causa dano na face');
  assert.ok(
    state.log.some((line) => line.includes('fizzle')),
    'Log deve registrar o fizzle sem erro/estado fantasma'
  );
  console.log('✔ Resolution-time: alvo ilegal => fizzle limpo no log');

  // 4. Mágica sem alvo (0 alvos) continua resolvendo normalmente
  let drawState: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        hand: ['brainstorm#b1'],
        deck: Array(10).fill('plains'),
        manaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  drawState = arenaPushSpellToStack(drawState, 'PLAYER', 'brainstorm#b1');
  drawState = arenaResolveTopOfStack(drawState);
  assert.equal(drawState.stack.length, 0, 'Mágica sem alvo resolve normalmente');

  console.log('\n=== TODOS OS TESTES DE CONTRATO DE ALVOS PASSARAM ===');
}

run();
