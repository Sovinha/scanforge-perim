import assert from 'node:assert/strict';
import { auditDuelState } from '../logAudit';
import {
  arenaAssignBlockers,
  arenaDeclareAttackers,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  createArenaDuel,
  emptyCounters,
  type ArenaDuelState,
  type TriggerEvent,
} from '../arenaDuel';
import {
  arenaExecuteSingleAiStep,
  type AiTurnStage,
  type CombatEvent,
} from '../arenaAutomation';
import { LOCATIONS_BY_ID, SEED_NPCS } from '../catalog';

function mkPerm(
  instanceId: string,
  cardId: string,
  controller: 'PLAYER' | 'AI_1' | 'AI_2' | 'AI_3'
): ArenaDuelState['seats']['PLAYER']['battlefield'][number] {
  return {
    instanceId,
    cardId,
    controller,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
  };
}

function runLogAuditTests(): void {
  console.log('=== ScanForge Log Audit (Camada 0) Test Suite ===');

  const baseNpc = SEED_NPCS[0];
  const loc = LOCATIONS_BY_ID.get('loc-ancient-forest') ?? null;

  const mkState = (format: '1V1' | 'FFA4'): ArenaDuelState => {
    const duel = createArenaDuel({
      format,
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'shock'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.3,
    });
    return {
      ...duel,
      stack: [],
      coinFlip: { ...duel.coinFlip, status: 'DONE' },
      mulligan: { ...duel.mulligan, status: 'DONE' },
    };
  };

  // 1. Clean 1v1 combat (Trample) must pass with zero findings.
  {
    let s = mkState('1V1');
    s = {
      ...s,
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...s.seats,
        PLAYER: {
          ...s.seats.PLAYER,
          battlefield: [mkPerm('p_titan', 'primeval-titan', 'PLAYER')],
        },
        AI_1: {
          ...s.seats.AI_1,
          life: 20,
          battlefield: [mkPerm('ai_blocker', 'goblin-guide', 'AI_1')],
        },
      },
    };
    s = arenaDeclareAttackers(s, ['p_titan'], 'AI_1');
    s = arenaAssignBlockers(s, [{ attackerId: 'p_titan', blockerId: 'ai_blocker' }]);
    s = arenaResolveCombat(s);

    const report = auditDuelState(s);
    assert.equal(report.errorCount, 0, 'Combate limpo não pode gerar ERROR');
    assert.equal(report.suspectCount, 0, 'Combate limpo não pode gerar SUSPECT');
    assert.equal(report.passed, true, 'Auditoria deve passar em combate limpo');
    console.log('✔ 1. Auditoria limpa em combate 1v1 com Atropelar OK');
  }

  // 2. FFA4: an AI killing another AI must not be credited to the player.
  {
    let s = mkState('FFA4');
    s = {
      ...s,
      activeSeatId: 'AI_2',
      phase: 'COMBAT_DECLARE_ATTACKERS',
      startingHpBySeat: { ...s.startingHpBySeat, AI_3: 1 },
      seats: {
        ...s.seats,
        AI_2: {
          ...s.seats.AI_2,
          battlefield: [mkPerm('ai2_atk', 'craterhoof-behemoth', 'AI_2')],
        },
        AI_3: { ...s.seats.AI_3, life: 1, battlefield: [] },
      },
    };
    s = arenaDeclareAttackers(s, ['ai2_atk'], 'AI_3');
    s = arenaAssignBlockers(s, []);
    s = arenaResolveCombat(s);

    assert.equal(s.seats.AI_3.eliminated, true, 'AI_3 deve ser eliminado');
    const rec = (s.eliminationHistory ?? [])[0];
    assert.equal(rec?.killerSeatId, 'AI_2', 'Histórico deve atribuir a eliminação ao algoz real (AI_2)');
    assert.equal(s.highlights.eliminations, 0, 'Kill de IA sobre IA não conta para o jogador');

    const report = auditDuelState(s);
    assert.equal(report.errorCount, 0, 'Atribuição correta não pode gerar ERROR');
    assert.equal(report.passed, true, 'Auditoria deve passar com atribuição correta');
    console.log('✔ 2. FFA4: kill de IA sobre IA não creditado ao jogador (auditoria OK) OK');
  }

  // 3. Auditor must catch the old double-counting bug (highlight inflated vs history).
  {
    let s = mkState('FFA4');
    s = {
      ...s,
      activeSeatId: 'AI_2',
      phase: 'COMBAT_DECLARE_ATTACKERS',
      startingHpBySeat: { ...s.startingHpBySeat, AI_3: 1 },
      seats: {
        ...s.seats,
        AI_2: {
          ...s.seats.AI_2,
          battlefield: [mkPerm('ai2_atk', 'craterhoof-behemoth', 'AI_2')],
        },
        AI_3: { ...s.seats.AI_3, life: 1, battlefield: [] },
      },
    };
    s = arenaDeclareAttackers(s, ['ai2_atk'], 'AI_3');
    s = arenaAssignBlockers(s, []);
    s = arenaResolveCombat(s);

    const corrupted: ArenaDuelState = {
      ...s,
      highlights: { ...s.highlights, eliminations: 1 },
    };
    const report = auditDuelState(corrupted);
    assert.equal(report.passed, false, 'Contador inflado deve falhar a auditoria');
    assert.ok(
      report.findings.some(
        (f) => f.severity === 'ERROR' && f.category === 'ELIMINATION_ATTRIBUTION'
      ),
      'Auditor deve apontar ELIMINATION_ATTRIBUTION como ERROR'
    );
    console.log('✔ 3. Auditor detecta contador de eliminações inflado (bug antigo) OK');
  }

  // 4. Duplicate ETB trigger for the same permanent in the same turn+phase.
  {
    const s = mkState('1V1');
    const base: Omit<TriggerEvent, 'id'> = {
      kind: 'ETB',
      sourceName: 'Sanctum Weaver',
      seatName: s.seats.PLAYER.name,
      description: 'ETB',
      turn: 6,
      phase: 'MAIN_1',
      seatId: 'PLAYER',
      sourcePermId: 'perm_dup_1',
    };
    const trig: ArenaDuelState = {
      ...s,
      triggerHistory: [
        { ...base, id: 't1' },
        { ...base, id: 't2' },
      ],
    };
    const report = auditDuelState(trig);
    assert.ok(
      report.findings.some(
        (f) => f.severity === 'SUSPECT' && f.category === 'DUPLICATE_TRIGGER'
      ),
      'ETB duplicado do mesmo permanente deve gerar SUSPECT DUPLICATE_TRIGGER'
    );
    console.log('✔ 4. ETB duplicado do mesmo permanente sinalizado OK');
  }

  // 5. Combat face damage emitted outside combat phases.
  {
    const s = mkState('1V1');
    const badEv: CombatEvent = {
      id: 'ev_bad',
      type: 'STRIKE_DAMAGE',
      label: 'bad',
      value: -3,
      phaseStep: 'NORMAL',
      phase: 'MAIN_1',
      turn: s.turn,
    };
    const st: ArenaDuelState = { ...s, eventQueue: [badEv] };
    const report = auditDuelState(st);
    assert.ok(
      report.findings.some(
        (f) => f.severity === 'SUSPECT' && f.category === 'PHASE_OUT_OF_COMBAT'
      ),
      'Dano de combate à cara fora de fase de combate deve gerar SUSPECT'
    );
    console.log('✔ 5. Dano de combate fora de fase sinalizado OK');
  }

  // 6. Same mana source tapped twice in the same turn.
  {
    const s = mkState('1V1');
    const tap = (id: string): CombatEvent => ({
      id,
      type: 'TAP_LAND',
      label: 'tap',
      seatId: 'PLAYER',
      sourcePermId: 'land_dup',
      turn: 4,
      phase: 'MAIN_1',
    });
    const st: ArenaDuelState = { ...s, eventQueue: [tap('a'), tap('b')] };
    const report = auditDuelState(st);
    assert.ok(
      report.findings.some(
        (f) => f.severity === 'SUSPECT' && f.category === 'MANA_SOURCE_REUSED'
      ),
      'Mesma fonte de mana virada 2× no mesmo turno deve gerar SUSPECT'
    );
    console.log('✔ 6. Reuso de fonte de mana no mesmo turno sinalizado OK');
  }

  // 7. HP changed outside applyHpDelta (untracked drift) is flagged as SUSPECT.
  {
    const s = mkState('1V1');
    const drifted: ArenaDuelState = {
      ...s,
      seats: { ...s.seats, AI_1: { ...s.seats.AI_1, life: s.seats.AI_1.life - 7 } },
    };
    const report = auditDuelState(drifted);
    assert.ok(
      report.findings.some(
        (f) => f.severity === 'SUSPECT' && f.category === 'HP_RECONCILIATION'
      ),
      'Alteração de HP fora do histórico deve gerar SUSPECT HP_RECONCILIATION'
    );
    assert.equal(report.passed, true, 'SUSPECT não deve falhar passed (modo padrão)');
    assert.equal(auditDuelState(drifted, { strict: true }).passed, false, 'strict: true deve falhar');
    console.log('✔ 7. Deriva de HP fora de applyHpDelta sinalizada OK');
  }

  // 8. Full AI-driven match must produce no ERROR.
  {
    let s = createArenaDuel({
      format: 'FFA4',
      difficulty: 4,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'shock', 'goblin-guide', 'lightning-bolt'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.3,
    });
    s = {
      ...s,
      coinFlip: { ...s.coinFlip, status: 'DONE' },
      mulligan: { ...s.mulligan, status: 'DONE' },
    };
    // Make every seat AI-controlled so automation drives the whole table.
    for (const sid of s.seatOrder) {
      s = {
        ...s,
        seats: { ...s.seats, [sid]: { ...s.seats[sid], isHuman: false } },
      };
    }
    let stage: AiTurnStage = 'LAND';
    let castsDone = 0;
    let steps = 0;
    while (!s.winnerTeam && steps < 160) {
      steps += 1;
      if (s.stack.length > 0) {
        s = arenaResolveTopOfStack(s);
        continue;
      }
      const prevSeat = s.activeSeatId;
      const res = arenaExecuteSingleAiStep(s, stage, castsDone, 'TURBO', false);
      s = res.nextState;
      if (s.activeSeatId !== prevSeat) {
        stage = 'LAND';
        castsDone = 0;
      } else {
        stage = res.nextStage;
        castsDone = res.castsDone;
      }
    }
    const report = auditDuelState(s);
    assert.equal(
      report.errorCount,
      0,
      `Partida IA completa não pode gerar ERROR: ${report.findings
        .filter((f) => f.severity === 'ERROR')
        .map((f) => f.summary)
        .join(' | ')}`
    );
    console.log(
      `✔ 8. Partida IA completa (${steps} passos, ${s.turn} turnos): 0 ERROR, ${report.suspectCount} SUSPECT OK`
    );
  }

  console.log('=== TODOS OS TESTES DE LOG AUDIT PASSARAM ===');
}

runLogAuditTests();
