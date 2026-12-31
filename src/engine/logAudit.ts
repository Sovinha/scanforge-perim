import type {
  ArenaDuelState,
  SeatId,
  TriggerEvent,
  TriggerKind,
} from './arenaDuel';
import type { CombatEvent } from './arenaAutomation';
import type { DuelPhase } from './duelTypes';

/**
 * Camada 0 — deterministic post-match auditor for the ScanForge arena engine.
 *
 * Cheap, false-positive-averse invariants that run without any LLM. It reads only
 * structured state (`hpHistory`, `eliminationHistory`, `triggerHistory`,
 * `eventQueue`, `highlights`) and never parses the human-readable `log`.
 *
 * Severity contract:
 *  - ERROR   → provable contradiction (e.g. highlight counter != attributed history). Fails `passed`.
 *  - SUSPECT → strong signal that needs review (e.g. HP changed outside applyHpDelta). Does NOT
 *              fail `passed` unless `options.strict` is set.
 *  - INFO    → neutral observation.
 */
export type AuditSeverity = 'ERROR' | 'SUSPECT' | 'INFO';

export type AuditCategory =
  | 'HP_HISTORY_CHAIN'
  | 'HP_RECONCILIATION'
  | 'ELIMINATION_ATTRIBUTION'
  | 'COMMANDER_ELIMINATION'
  | 'DUPLICATE_TRIGGER'
  | 'PHASE_OUT_OF_COMBAT'
  | 'MANA_SOURCE_REUSED';

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  summary: string;
  turn?: number;
  seatId?: string;
  evidence?: string[];
}

export interface AuditSeatSummary {
  seatId: string;
  name: string;
  startingHp: number;
  finalHp: number;
  trackedDelta: number;
  eliminated: boolean;
}

export interface AuditReport {
  passed: boolean;
  findings: AuditFinding[];
  errorCount: number;
  suspectCount: number;
  infoCount: number;
  summary: {
    turns: number;
    seats: AuditSeatSummary[];
    eliminationsTracked: number;
    playerEliminationsCounted: number;
    triggersRecorded: number;
  };
}

export interface AuditOptions {
  /** When true, SUSPECT findings also fail `passed` (default: only ERROR fails). */
  strict?: boolean;
}

const COMBAT_PHASES: ReadonlySet<DuelPhase> = new Set<DuelPhase>([
  'COMBAT_DECLARE_ATTACKERS',
  'COMBAT_DECLARE_BLOCKERS',
  'COMBAT_DAMAGE',
]);

/** Trigger kinds that must fire at most once per permanent per turn+phase. */
const UNIQUE_TRIGGER_KINDS: ReadonlySet<TriggerKind> = new Set<TriggerKind>([
  'ETB',
  'UPKEEP',
  'END_STEP',
]);

type AddFinding = (f: Omit<AuditFinding, 'id'>) => void;

function auditHp(state: ArenaDuelState, add: AddFinding): void {
  const history = state.hpHistory ?? [];

  // 1a. Per-event arithmetic consistency (never depends on other events).
  for (let i = 0; i < history.length; i += 1) {
    const ev = history[i];
    if (ev.hpBefore + ev.delta !== ev.hpAfter) {
      add({
        severity: 'ERROR',
        category: 'HP_HISTORY_CHAIN',
        summary: `Evento de HP inconsistente no turno ${ev.turn} para ${ev.targetName}: ${ev.hpBefore} + (${ev.delta}) != ${ev.hpAfter}.`,
        turn: ev.turn,
        seatId: ev.targetSeatId,
        evidence: [`hpHistory[${i}]`],
      });
    }
  }

  // 1b. Final HP reconciliation against tracked hpHistory deltas.
  const trackedForSeats = (seatIds: SeatId[]) =>
    history
      .filter((h) => seatIds.includes(h.targetSeatId as SeatId))
      .reduce((acc, h) => acc + h.delta, 0);

  if (state.twoHeadedGiant) {
    const teams = new Map<string, SeatId[]>();
    for (const sid of state.seatOrder) {
      const team = state.seats[sid].teamId;
      const arr = teams.get(team) ?? [];
      arr.push(sid);
      teams.set(team, arr);
    }
    for (const [team, members] of teams) {
      const starting = state.startingHpBySeat?.[members[0]] ?? state.seats[members[0]].maxLife;
      const tracked = trackedForSeats(members);
      const final = state.seats[members[0]].life;
      const expected = Math.max(0, starting + tracked);
      if (final !== expected) {
        add({
          severity: 'SUSPECT',
          category: 'HP_RECONCILIATION',
          summary: `Time ${team} (2HG): HP final ${final} != esperado ${expected} (inicial ${starting} + histórico ${tracked}). Há alteração de vida fora de applyHpDelta.`,
          seatId: members[0],
          evidence: ['hpHistory', 'seats'],
        });
      }
    }
    return;
  }

  for (const sid of state.seatOrder) {
    const starting = state.startingHpBySeat?.[sid] ?? state.seats[sid].maxLife;
    const tracked = trackedForSeats([sid]);
    const final = state.seats[sid].life;
    const expected = Math.max(0, starting + tracked);
    if (final !== expected) {
      add({
        severity: 'SUSPECT',
        category: 'HP_RECONCILIATION',
        summary: `${state.seats[sid].name}: HP final ${final} != esperado ${expected} (inicial ${starting} + histórico ${tracked}). Há alteração de vida fora de applyHpDelta.`,
        seatId: sid,
        evidence: ['hpHistory', 'seats'],
      });
    }
  }
}

function auditEliminations(state: ArenaDuelState, add: AddFinding): void {
  const records = state.eliminationHistory ?? [];
  const playerTeam = state.seats.PLAYER?.teamId;
  const isPlayerSide = (sid?: SeatId) =>
    Boolean(sid && state.seats[sid] && state.seats[sid].teamId === playerTeam);
  const isOpponent = (sid: SeatId) =>
    Boolean(state.seats[sid] && state.seats[sid].teamId !== playerTeam);

  let expectedKills = 0;

  for (const rec of records) {
    if (rec.killerSeatId !== undefined) {
      if (rec.killerSeatId === rec.victimSeatId || !state.seats[rec.killerSeatId]) {
        add({
          severity: 'ERROR',
          category: 'ELIMINATION_ATTRIBUTION',
          summary: `Registro de eliminação inválido: algoz '${rec.killerSeatId}' para vítima '${rec.victimSeatId}'.`,
          turn: rec.turn,
          seatId: rec.victimSeatId,
          evidence: ['eliminationHistory'],
        });
      }
    }

    if (isOpponent(rec.victimSeatId) && isPlayerSide(rec.killerSeatId)) {
      expectedKills += 1;
    }

    if (rec.viaCommanderDamage) {
      const dmgMap = state.seats[rec.victimSeatId]?.commanderDamageTaken ?? {};
      const lethalSeat = (
        Object.entries(dmgMap) as Array<[SeatId, number | undefined]>
      ).find(([, dmg]) => (dmg ?? 0) >= 21)?.[0];
      if (!lethalSeat) {
        add({
          severity: 'ERROR',
          category: 'COMMANDER_ELIMINATION',
          summary: `${rec.victimName} foi eliminado por '21+ dano de Comandante' mas nenhum comandante atingiu 21.`,
          turn: rec.turn,
          seatId: rec.victimSeatId,
          evidence: ['commanderDamageTaken', 'eliminationHistory'],
        });
      } else if (rec.killerSeatId && lethalSeat !== rec.killerSeatId) {
        add({
          severity: 'SUSPECT',
          category: 'COMMANDER_ELIMINATION',
          summary: `${rec.victimName}: algoz registrado (${rec.killerSeatId}) difere do comandante letal (${lethalSeat}).`,
          turn: rec.turn,
          seatId: rec.victimSeatId,
          evidence: ['commanderDamageTaken', 'eliminationHistory'],
        });
      }
    }
  }

  if (expectedKills !== state.highlights.eliminations) {
    add({
      severity: 'ERROR',
      category: 'ELIMINATION_ATTRIBUTION',
      summary: `highlights.eliminations=${state.highlights.eliminations} mas o histórico atribui ${expectedKills} eliminação(ões) de oponente(s) ao lado do jogador.`,
      evidence: ['highlights.eliminations', 'eliminationHistory'],
    });
  }

  const recordedVictims = new Set(records.map((r) => r.victimSeatId));
  for (const sid of state.seatOrder) {
    if (state.seats[sid].eliminated && !recordedVictims.has(sid)) {
      add({
        severity: 'SUSPECT',
        category: 'ELIMINATION_ATTRIBUTION',
        summary: `${state.seats[sid].name} está eliminado, mas não há registro em eliminationHistory.`,
        seatId: sid,
        evidence: ['seats', 'eliminationHistory'],
      });
    }
  }

  const byVictim = new Map(records.map((r) => [r.victimSeatId, r]));
  for (const ev of state.eventQueue) {
    if (ev.type !== 'ELIMINATION' || !ev.targetSeatId) continue;
    const rec = byVictim.get(ev.targetSeatId as SeatId);
    if (!rec) continue;
    if ((ev.seatId ?? undefined) !== (rec.killerSeatId ?? undefined)) {
      add({
        severity: 'SUSPECT',
        category: 'ELIMINATION_ATTRIBUTION',
        summary: `Evento ELIMINATION em fila para ${rec.victimName} tem algoz '${ev.seatId ?? 'nenhum'}', mas o histórico registra '${rec.killerSeatId ?? 'nenhum'}'.`,
        turn: ev.turn,
        seatId: rec.victimSeatId,
        evidence: ['eventQueue', 'eliminationHistory'],
      });
    }
  }
}

function auditDuplicateTriggers(state: ArenaDuelState, add: AddFinding): void {
  const history = state.triggerHistory ?? [];
  const groups = new Map<string, TriggerEvent[]>();
  for (const t of history) {
    if (!UNIQUE_TRIGGER_KINDS.has(t.kind) || t.repeats) continue;
    if (!t.sourcePermId) continue; // without a perm id we cannot distinguish legal copies
    const key = `${t.kind}|${t.turn ?? '?'}|${t.phase ?? '?'}|${t.seatName}|${t.sourcePermId}`;
    const list = groups.get(key) ?? [];
    list.push(t);
    groups.set(key, list);
  }

  for (const [, list] of groups) {
    if (list.length <= 1) continue;
    const first = list[0];
    add({
      severity: 'SUSPECT',
      category: 'DUPLICATE_TRIGGER',
      summary: `Trigger ${first.kind} disparou ${list.length}x no turno ${first.turn} (fase ${first.phase}) para o mesmo permanente '${first.sourceName}' (${first.sourcePermId}) sem blink/cópia registrado.`,
      turn: first.turn,
      evidence: list.map((t) => t.id),
    });
  }
}

function auditPhaseOrder(state: ArenaDuelState, add: AddFinding): void {
  for (const ev of state.eventQueue) {
    if (!ev.phase) continue;

    // Combat face damage carries `phaseStep`; spell damage to a permanent does not.
    if (
      ev.type === 'STRIKE_DAMAGE' &&
      ev.phaseStep &&
      !ev.targetPermId &&
      (ev.value ?? 0) < 0 &&
      !COMBAT_PHASES.has(ev.phase)
    ) {
      add({
        severity: 'SUSPECT',
        category: 'PHASE_OUT_OF_COMBAT',
        summary: `Dano de combate à cara emitido fora de fase de combate (fase ${ev.phase}).`,
        turn: ev.turn,
        evidence: [ev.id],
      });
    } else if (ev.type === 'CMD_DAMAGE' && !COMBAT_PHASES.has(ev.phase)) {
      add({
        severity: 'SUSPECT',
        category: 'PHASE_OUT_OF_COMBAT',
        summary: `Evento CMD_DAMAGE emitido fora de fase de combate (fase ${ev.phase}).`,
        turn: ev.turn,
        evidence: [ev.id],
      });
    }
  }
}

function auditManaStream(state: ArenaDuelState, add: AddFinding): void {
  const groups = new Map<string, CombatEvent[]>();
  for (const ev of state.eventQueue) {
    if (ev.type !== 'TAP_LAND' || !ev.sourcePermId) continue;
    const key = `${ev.turn ?? '?'}|${ev.seatId ?? '?'}|${ev.sourcePermId}`;
    const list = groups.get(key) ?? [];
    list.push(ev);
    groups.set(key, list);
  }

  for (const [key, list] of groups) {
    if (list.length <= 1) continue;
    const [turn, seatId] = key.split('|');
    add({
      severity: 'SUSPECT',
      category: 'MANA_SOURCE_REUSED',
      summary: `Fonte de mana '${list[0].sourcePermId}' gerou mana ${list.length}x no turno ${turn} para ${seatId} sem evento de desvirar.`,
      turn: Number(turn),
      seatId,
      evidence: list.map((e) => e.id),
    });
  }
}

export function auditDuelState(
  state: ArenaDuelState,
  options: AuditOptions = {}
): AuditReport {
  const findings: AuditFinding[] = [];
  let seq = 0;
  const add: AddFinding = (f) => {
    seq += 1;
    findings.push({ ...f, id: `audit_${seq}` });
  };

  auditHp(state, add);
  auditEliminations(state, add);
  auditDuplicateTriggers(state, add);
  auditPhaseOrder(state, add);
  auditManaStream(state, add);

  const errorCount = findings.filter((f) => f.severity === 'ERROR').length;
  const suspectCount = findings.filter((f) => f.severity === 'SUSPECT').length;
  const infoCount = findings.filter((f) => f.severity === 'INFO').length;
  const passed = options.strict ? errorCount === 0 && suspectCount === 0 : errorCount === 0;

  const playerTeam = state.seats.PLAYER?.teamId;
  const records = state.eliminationHistory ?? [];
  const playerEliminationsCounted = records.filter(
    (r) =>
      Boolean(state.seats[r.victimSeatId] && state.seats[r.victimSeatId].teamId !== playerTeam) &&
      Boolean(r.killerSeatId && state.seats[r.killerSeatId]?.teamId === playerTeam)
  ).length;

  const seats: AuditSeatSummary[] = state.seatOrder.map((sid) => {
    const seat = state.seats[sid];
    const trackedDelta = (state.hpHistory ?? [])
      .filter((h) => h.targetSeatId === sid)
      .reduce((acc, h) => acc + h.delta, 0);
    return {
      seatId: sid,
      name: seat.name,
      startingHp: state.startingHpBySeat?.[sid] ?? seat.maxLife,
      finalHp: seat.life,
      trackedDelta,
      eliminated: seat.eliminated,
    };
  });

  return {
    passed,
    findings,
    errorCount,
    suspectCount,
    infoCount,
    summary: {
      turns: state.turn,
      seats,
      eliminationsTracked: records.length,
      playerEliminationsCounted,
      triggersRecorded: (state.triggerHistory ?? []).length,
    },
  };
}
