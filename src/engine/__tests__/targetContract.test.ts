import assert from 'node:assert/strict';
import {
  arenaPushSpellToStack,
  canCastSpellAtTarget,
  createArenaDuel,
  getArenaSpellTargetKind,
  type ArenaDuelState,
  type ArenaPermanent,
} from '../arenaDuel';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import {
  registerDynamicCards,
  unregisterDynamicCards,
  type DynamicMtgCardRecord,
} from '../dynamicCards';
import {
  arenaActivateCardAbilitySmart,
  arenaResolveTopOfStack,
  arenaResolveCombat,
  arenaPassTurn,
} from './helpers/settled';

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

function testCard(
  id: string,
  type: 'ARTIFACT' | 'CREATURE',
  oracleText: string,
  extra: Partial<DynamicMtgCardRecord['card']> = {}
): DynamicMtgCardRecord {
  return {
    card: {
      id,
      name: id,
      colors: [],
      manaCost: '{1}',
      cmc: 1,
      type,
      keywords: [],
      rulesId: 'VANILLA_KEYWORDS',
      realBrlRef: 1,
      goldPrice: 1,
      tierCap: 'COMMON',
      regionTag: 'TST',
      ...extra,
    } as DynamicMtgCardRecord['card'],
    exactName: id,
    imageSmall: '',
    imageNormal: '',
    imageArtCrop: '',
    setCode: 'TST',
    collectorNumber: '1',
    oracleText,
    typeLine: type === 'CREATURE' ? 'Creature' : 'Artifact',
  };
}

function withBoards(
  player: ArenaPermanent[],
  ai: ArenaPermanent[],
  playerLife = 20
): ArenaDuelState {
  const s = makeDuel();
  return {
    ...s,
    seats: {
      ...s.seats,
      PLAYER: { ...s.seats.PLAYER, battlefield: player, life: playerLife },
      AI_1: { ...s.seats.AI_1, battlefield: ai },
    },
  };
}

function fight(atk: ArenaPermanent, blockers: ArenaPermanent[]): ArenaDuelState {
  const s = withBoards([atk], blockers);
  return arenaResolveCombat({
    ...s,
    phase: 'COMBAT_DECLARE_BLOCKERS',
    combat: {
      defenderSeatId: 'AI_1',
      attackers: [atk.instanceId],
      blockers: blockers.map((b) => ({ attackerId: atk.instanceId, blockerId: b.instanceId })),
    },
  });
}

function runActivationAndCombatRegressions(): void {
  const cards = [
    testCard('tc_kill', 'ARTIFACT', '{1}{R}: Destroy target creature.'),
    testCard('tc_end', 'ARTIFACT', 'At the beginning of your end step, you lose 3 life and draw a card.'),
    testCard('tc_white22', 'CREATURE', '', { colors: ['W'], power: 2, toughness: 2 }),
    testCard('tc_trample44', 'CREATURE', 'Trample', { colors: ['R'], power: 4, toughness: 4, keywords: ['Trample'] }),
    testCard('tc_red_fs33', 'CREATURE', 'First strike', { colors: ['R'], power: 3, toughness: 3, keywords: ['First Strike'] }),
  ];
  registerDynamicCards(cards);
  try {
    // 5. Ativação com alvo ilegal não paga custo nem vira terrenos
    const ability = parseCardActivatedAbilities(CARDS_BY_ID.get('tc_kill')!)[0];
    const board = withBoards(
      [makePerm('k', 'tc_kill', 'PLAYER'), makePerm('m1', 'mountain', 'PLAYER'), makePerm('m2', 'mountain', 'PLAYER')],
      [
        makePerm('hex', 'tc_white22', 'AI_1', { tempKeywords: ['Hexproof'] }),
        makePerm('land', 'mountain', 'AI_1'),
        makePerm('ok', 'tc_white22', 'AI_1'),
      ]
    );
    const activate = (permanentId?: string) =>
      arenaActivateCardAbilitySmart(
        board,
        'PLAYER',
        'k',
        ability,
        permanentId ? { seatId: 'AI_1', permanentId } : undefined
      );
    for (const illegal of [undefined, 'inexistente', 'hex', 'land']) {
      assert.equal(activate(illegal), board, `Alvo ilegal (${illegal}) deve ser no-op sem custo`);
    }
    const killed = activate('ok');
    assert.ok(!killed.seats.AI_1.battlefield.some((p) => p.instanceId === 'ok'), 'Alvo legal é destruído');
    assert.equal(killed.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 2, 'Alvo legal paga o custo');
    console.log('✔ Ativação: alvo ilegal não consome mana; alvo legal paga e resolve');

    // 6. Proteção do atacante anula o dano de Iniciativa do bloqueador
    const protectedAtk = fight(
      makePerm('a', 'tc_white22', 'PLAYER', { protectionColors: ['R'] }),
      [makePerm('b', 'tc_red_fs33', 'AI_1')]
    );
    assert.ok(protectedAtk.log.some((l) => l.includes('tc_white22 causou 2 de dano')), 'Atacante protegido causa seu dano');
    assert.ok(!protectedAtk.log.some((l) => l.includes('[Iniciativa] tc_red_fs33')), 'Dano prevenido não aparece no log');

    // 7. Iniciativa mata o atacante antes do dano normal em QUALQUER ordem de bloqueio
    for (const order of [['fs', 'n'], ['n', 'fs']]) {
      const byId: Record<string, ArenaPermanent> = {
        fs: makePerm('fs', 'tc_red_fs33', 'AI_1'),
        n: makePerm('n', 'tc_white22', 'AI_1'),
      };
      const r = fight(makePerm('a', 'tc_white22', 'PLAYER'), order.map((id) => byId[id]));
      assert.equal(r.seats.AI_1.battlefield.length, 2, `Bloqueadores sobrevivem (ordem ${order.join(',')})`);
      assert.equal(r.seats.PLAYER.battlefield.length, 0, 'Atacante morre por Iniciativa');
    }

    // 8. Atropelar deve designar dano letal ao bloqueador protegido antes de atravessar
    const tramp = fight(makePerm('a', 'tc_trample44', 'PLAYER'), [
      makePerm('b', 'tc_white22', 'AI_1', { protectionColors: ['R'] }),
    ]);
    assert.equal(tramp.seats.AI_1.life, board.seats.AI_1.life - 2, 'Só 2 de 4 atravessam');
    assert.equal(tramp.seats.AI_1.battlefield.length, 1, 'Bloqueador protegido sobrevive');
    console.log('✔ Combate: proteção × Iniciativa, Iniciativa em bloqueio múltiplo e Atropelar × proteção');

    // 9. Perda letal na etapa final encerra o duelo antes do turno do oponente
    const ended = arenaPassTurn(withBoards([makePerm('e', 'tc_end', 'PLAYER')], [], 2));
    assert.equal(ended.winnerTeam, 'B', 'Oponente vence');
    assert.equal(ended.activeSeatId, 'PLAYER', 'Turno do oponente não chega a começar');
    console.log('✔ Etapa final: perda letal encerra o duelo imediatamente');
  } finally {
    unregisterDynamicCards(cards.map((c) => c.card.id));
  }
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

  runActivationAndCombatRegressions();

  console.log('\n=== TODOS OS TESTES DE CONTRATO DE ALVOS PASSARAM ===');
}

run();
