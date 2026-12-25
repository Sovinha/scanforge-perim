'use client';

const MASTERY_STORAGE_KEY = 'scanforge-mastery-claimed-v1';

export interface MasteryTierDef {
  level: number;
  requiredXp: number;
  label: string;
  rewardGold: number;
  rewardShards: number;
  rewardBoosterTokens: number;
  unlockTitle?: string;
}

export const MASTERY_TRACK: ReadonlyArray<MasteryTierDef> = [
  { level: 1, requiredXp: 50, label: 'Centelha Desperta', rewardGold: 80, rewardShards: 20, rewardBoosterTokens: 1 },
  { level: 2, requiredXp: 150, label: 'Viajante de Perim', rewardGold: 120, rewardShards: 30, rewardBoosterTokens: 1 },
  { level: 3, requiredXp: 300, label: 'Duelista da Pilha', rewardGold: 150, rewardShards: 40, rewardBoosterTokens: 1 },
  { level: 4, requiredXp: 500, label: 'Mestre do Draft', rewardGold: 180, rewardShards: 50, rewardBoosterTokens: 2 },
  { level: 5, requiredXp: 800, label: 'Estrategista Planar', rewardGold: 240, rewardShards: 65, rewardBoosterTokens: 2, unlockTitle: 'Estrategista de Perim' },
  { level: 6, requiredXp: 1150, label: 'Escalador da Torre', rewardGold: 280, rewardShards: 80, rewardBoosterTokens: 2 },
  { level: 7, requiredXp: 1550, label: 'Guardião das Eras', rewardGold: 320, rewardShards: 95, rewardBoosterTokens: 3 },
  { level: 8, requiredXp: 2000, label: 'Senhor dos Boosters', rewardGold: 380, rewardShards: 110, rewardBoosterTokens: 3 },
  { level: 9, requiredXp: 2500, label: 'Campeão Mítico', rewardGold: 450, rewardShards: 140, rewardBoosterTokens: 4 },
  { level: 10, requiredXp: 3000, label: 'Lenda das Eternidades', rewardGold: 600, rewardShards: 200, rewardBoosterTokens: 5, unlockTitle: 'Lenda das Eternidades' },
];

export interface AchievementDef {
  id: string;
  icon: string;
  title: string;
  description: string;
  target: number;
  current: number;
}

export function loadClaimedMasteryLevels(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function markMasteryLevelClaimed(level: number): number[] {
  const cur = loadClaimedMasteryLevels();
  if (cur.includes(level)) return cur;
  const next = [...cur, level];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function buildAchievements(input: {
  totalDuelWins: number;
  completedStoryCount: number;
  scansCount: number;
  rankedPoints: number;
  towerBestFloor: number;
  draftMatchWins: number;
  draftTrophies: number;
  secret6StarCleared: boolean;
}): AchievementDef[] {
  return [
    {
      id: 'ach-first-blood',
      icon: '⚔️',
      title: 'Primeiro Sangue',
      description: 'Vença 5 duelos na Arena.',
      target: 5,
      current: Math.min(5, input.totalDuelWins),
    },
    {
      id: 'ach-story-scholar',
      icon: '📖',
      title: 'Cronista do Multiverso',
      description: 'Complete 10 capítulos no Modo História.',
      target: 10,
      current: Math.min(10, input.completedStoryCount),
    },
    {
      id: 'ach-tower-climber',
      icon: '🔥',
      title: 'Desafiante da Torre',
      description: 'Alcance o Andar 10 (1º Chefe) na Torre do Aether.',
      target: 10,
      current: Math.min(10, input.towerBestFloor),
    },
    {
      id: 'ach-limited-pro',
      icon: '📦',
      title: 'Especialista Limitado',
      description: 'Vença 3 partidas no Booster Draft ou Selado.',
      target: 3,
      current: Math.min(3, input.draftMatchWins),
    },
    {
      id: 'ach-draft-trophy',
      icon: '🏆',
      title: 'Troféu de Draft',
      description: 'Conquiste 1 troféu perfeito (3-0 ou 7V) no Draft/Selado.',
      target: 1,
      current: Math.min(1, input.draftTrophies),
    },
    {
      id: 'ach-collector',
      icon: '💎',
      title: 'Arquivista de Perim',
      description: 'Acumule 50 scans/cartas na sua coleção.',
      target: 50,
      current: Math.min(50, input.scansCount),
    },
    {
      id: 'ach-ranked-climber',
      icon: '🛡️',
      title: 'Escalador Ranked',
      description: 'Alcance 120 pontos no modo Ranked.',
      target: 120,
      current: Math.min(120, input.rankedPoints),
    },
    {
      id: 'ach-omega-slayer',
      icon: '🌑',
      title: 'Matador do Eclipse Ω',
      description: 'Derrote a IA secreta 6★ Eclipse Ômega.',
      target: 1,
      current: input.secret6StarCleared ? 1 : 0,
    },
  ];
}
