'use client';

const STORAGE_KEY = 'scanforge-ai-memory-v1';

export interface AiTacticalMemory {
  totalMatches: number;
  aiWins: number;
  playerWins: number;
  avgTurnsToPlayerWin: number;
  playerCardCounts: Record<string, number>;
  lessons: string[];
  updatedAt: string;
}

const DEFAULT_MEMORY: AiTacticalMemory = {
  totalMatches: 0,
  aiWins: 0,
  playerWins: 0,
  avgTurnsToPlayerWin: 0,
  playerCardCounts: {},
  lessons: [],
  updatedAt: '',
};

export function loadAiMemory(): AiTacticalMemory {
  if (typeof window === 'undefined') return { ...DEFAULT_MEMORY };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MEMORY };
    const parsed = JSON.parse(raw) as Partial<AiTacticalMemory>;
    return {
      totalMatches: Number(parsed.totalMatches ?? 0),
      aiWins: Number(parsed.aiWins ?? 0),
      playerWins: Number(parsed.playerWins ?? 0),
      avgTurnsToPlayerWin: Number(parsed.avgTurnsToPlayerWin ?? 0),
      playerCardCounts:
        parsed.playerCardCounts && typeof parsed.playerCardCounts === 'object'
          ? parsed.playerCardCounts
          : {},
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons.slice(0, 8) : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { ...DEFAULT_MEMORY };
  }
}

function saveAiMemory(mem: AiTacticalMemory): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mem));
  } catch {
    // Ignore storage quota errors
  }
}

export interface RecordAiOutcomeInput {
  playerWon: boolean;
  turns: number;
  difficulty: number;
  opponentName: string;
  playerLifeRemaining: number;
  playerCardsSeen: string[];
  mode: 'DUEL' | 'RANKED' | 'STORY';
}

/**
 * Updates the persistent AI tactical memory after every duel or story battle
 * so DeepSeek adapts to the player's favorite cards, speed, and weaknesses.
 */
export function recordAiMatchOutcome(input: RecordAiOutcomeInput): AiTacticalMemory {
  const mem = loadAiMemory();
  mem.totalMatches += 1;

  if (input.playerWon) {
    const prevWins = mem.playerWins;
    mem.playerWins += 1;
    mem.avgTurnsToPlayerWin =
      prevWins === 0
        ? input.turns
        : Math.round(
            ((mem.avgTurnsToPlayerWin * prevWins + input.turns) /
              mem.playerWins) *
              10
          ) / 10;
  } else {
    mem.aiWins += 1;
  }

  for (const name of input.playerCardsSeen) {
    if (!name) continue;
    mem.playerCardCounts[name] = (mem.playerCardCounts[name] ?? 0) + 1;
  }

  // Synthesize a concise, actionable lesson from this match
  let newLesson: string | null = null;
  if (input.playerWon && input.turns <= 5) {
    newLesson = `Jogador venceu rápido em ${input.turns} turnos (aggro) — priorizar bloqueadores cedo e HOLD_BLOCKERS.`;
  } else if (input.playerWon && input.playerLifeRemaining <= 5) {
    newLesson = `Derrota apertada (jogador ficou com ${input.playerLifeRemaining} HP) — ser mais agressivo (ALL_IN) para fechar letal.`;
  } else if (input.playerWon && input.turns >= 8) {
    newLesson = `Jogador domina late-game (${input.turns} turnos) — pressionar mais cedo e guardar remoção para ameaças grandes.`;
  } else if (!input.playerWon) {
    newLesson = `Estratégia vencedora contra este jogador em ${input.turns} turnos (${input.opponentName}, ${input.difficulty}★).`;
  }

  if (newLesson) {
    mem.lessons = [
      newLesson,
      ...mem.lessons.filter((l) => l !== newLesson),
    ].slice(0, 6);
  }

  mem.updatedAt = new Date().toISOString();
  saveAiMemory(mem);
  return mem;
}

/**
 * Produces a compact tactical briefing (< 420 chars) injected into DeepSeek's prompt.
 */
export function buildAiMemorySummary(): string {
  const mem = loadAiMemory();
  if (mem.totalMatches === 0) return '';

  const topCards = Object.entries(mem.playerCardCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  const lines: string[] = [
    `Placar histórico: IA ${mem.aiWins}V vs Jogador ${mem.playerWins}V (${mem.totalMatches} partidas).`,
  ];
  if (mem.avgTurnsToPlayerWin > 0) {
    lines.push(`Média de turnos quando o jogador vence: ${mem.avgTurnsToPlayerWin}.`);
  }
  if (topCards.length > 0) {
    lines.push(`Cartas frequentes do jogador: ${topCards.join(', ')}.`);
  }
  if (mem.lessons.length > 0) {
    lines.push(`Lições recentes: ${mem.lessons.slice(0, 3).join(' | ')}`);
  }
  return lines.join('\n').slice(0, 480);
}
