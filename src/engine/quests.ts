export interface QuestMetrics {
  totalScans: number;
  prismaticScans: number;
  totalDuelWins: number;
  rivalWins: number;
  unlockedRegionsCount: number;
  decksCount: number;
  ownedGearCount: number;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  rewardGold: number;
  rewardShards: number;
  rewardXp: number;
  target: number;
  getProgress: (m: QuestMetrics) => number;
}

export const PERIM_QUESTS: QuestDef[] = [
  {
    id: 'quest-first-scan',
    title: 'Pulso do Scanner',
    description: 'Capture ou adquira pelo menos 1 novo Scan (26+ Scans na coleção).',
    rewardGold: 25,
    rewardShards: 10,
    rewardXp: 40,
    target: 26,
    getProgress: (m) => m.totalScans,
  },
  {
    id: 'quest-first-win',
    title: 'Batismo na Arena',
    description: 'Vença seu primeiro duelo oficial contra qualquer NPC.',
    rewardGold: 45,
    rewardShards: 15,
    rewardXp: 65,
    target: 1,
    getProgress: (m) => m.totalDuelWins,
  },
  {
    id: 'quest-guild-unlock',
    title: 'Emissário das Guildas',
    description: 'Desbloqueie os portais das 5 Guildas (11+ regiões abertas).',
    rewardGold: 60,
    rewardShards: 20,
    rewardXp: 85,
    target: 11,
    getProgress: (m) => m.unlockedRegionsCount,
  },
  {
    id: 'quest-rift-unlock',
    title: 'Viajante das Fendas',
    description: 'Desbloqueie todas as 14 regiões, incluindo as 3 Fendas de Expansão.',
    rewardGold: 100,
    rewardShards: 30,
    rewardXp: 120,
    target: 14,
    getProgress: (m) => m.unlockedRegionsCount,
  },
  {
    id: 'quest-rival-clash',
    title: 'Rivalidade no Nexus',
    description: 'Derrote o Rival Adaptativo Kaelen em um duelo.',
    rewardGold: 75,
    rewardShards: 25,
    rewardXp: 100,
    target: 1,
    getProgress: (m) => m.rivalWins,
  },
  {
    id: 'quest-architect',
    title: 'Arquiteto do Top 200',
    description: 'Clone ou monte um segundo deck salvo no Deckbuilder.',
    rewardGold: 35,
    rewardShards: 15,
    rewardXp: 50,
    target: 2,
    getProgress: (m) => m.decksCount,
  },
  {
    id: 'quest-gear-forge',
    title: 'Arsenal de BattleGear',
    description: 'Desbloqueie ou compre 2 ou mais BattleGears.',
    rewardGold: 50,
    rewardShards: 20,
    rewardXp: 70,
    target: 2,
    getProgress: (m) => m.ownedGearCount,
  },
  {
    id: 'quest-prismatic-hunter',
    title: 'Caçador Prismático',
    description: 'Colecione 3 ou mais Scans de qualidade PRISMATIC.',
    rewardGold: 90,
    rewardShards: 35,
    rewardXp: 110,
    target: 3,
    getProgress: (m) => m.prismaticScans,
  },
];

export const QUESTS_BY_ID: ReadonlyMap<string, QuestDef> = new Map(
  PERIM_QUESTS.map((q) => [q.id, q])
);

const RANK_TITLES = [
  'Iniciado de Perim',
  'Rastreador de Scans',
  'Cartomante das Cores',
  'Emissário das Guildas',
  'Planeswalker das Fendas',
  'Arquimago Supremo',
];

export interface PlaneswalkerLevelInfo {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  pct: number;
  rankTitle: string;
}

/**
 * Pure XP -> Level progression curve (100 XP per level scaling cleanly).
 */
export function getPlaneswalkerLevel(totalXp: number): PlaneswalkerLevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const xpPerLevel = 120;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelXp = safeXp % xpPerLevel;
  const pct = Math.min(100, Math.round((currentLevelXp / xpPerLevel) * 100));
  const rankIdx = Math.min(RANK_TITLES.length - 1, Math.floor((level - 1) / 2));

  return {
    level,
    currentLevelXp,
    nextLevelXp: xpPerLevel,
    pct,
    rankTitle: RANK_TITLES[rankIdx],
  };
}
