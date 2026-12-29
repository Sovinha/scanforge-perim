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
  target: number;
  getProgress: (m: QuestMetrics) => number;
}

export const PERIM_QUESTS: QuestDef[] = [
  {
    id: 'quest-first-scan',
    title: 'Pulso do Scanner',
    description: 'Capture ou adquira pelo menos 1 novo Scan (26+ Scans na coleção).',
    target: 26,
    getProgress: (m) => m.totalScans,
  },
  {
    id: 'quest-first-win',
    title: 'Batismo na Arena',
    description: 'Vença seu primeiro duelo oficial contra qualquer NPC.',
    target: 1,
    getProgress: (m) => m.totalDuelWins,
  },
  {
    id: 'quest-guild-unlock',
    title: 'Emissário das Guildas',
    description: 'Desbloqueie os portais das 5 Guildas (11+ regiões abertas).',
    target: 11,
    getProgress: (m) => m.unlockedRegionsCount,
  },
  {
    id: 'quest-rift-unlock',
    title: 'Viajante das Fendas',
    description: 'Desbloqueie todas as 14 regiões, incluindo as 3 Fendas de Expansão.',
    target: 14,
    getProgress: (m) => m.unlockedRegionsCount,
  },
  {
    id: 'quest-rival-clash',
    title: 'Rivalidade no Nexus',
    description: 'Derrote o Rival Adaptativo Kaelen em um duelo.',
    target: 1,
    getProgress: (m) => m.rivalWins,
  },
  {
    id: 'quest-architect',
    title: 'Arquiteto do Top 200',
    description: 'Clone ou monte um segundo deck salvo no Deckbuilder.',
    target: 2,
    getProgress: (m) => m.decksCount,
  },
  {
    id: 'quest-gear-forge',
    title: 'Arsenal de BattleGear',
    description: 'Desbloqueie 2 ou mais BattleGears.',
    target: 2,
    getProgress: (m) => m.ownedGearCount,
  },
  {
    id: 'quest-prismatic-hunter',
    title: 'Caçador Prismático',
    description: 'Colecione 3 ou mais Scans de qualidade PRISMATIC.',
    target: 3,
    getProgress: (m) => m.prismaticScans,
  },
];

/** A feat is done when its goal is met, or when an older save had already collected it. */
export const isQuestDone = (quest: QuestDef, metrics: QuestMetrics, claimedIds: readonly string[]): boolean =>
  claimedIds.includes(quest.id) || quest.getProgress(metrics) >= quest.target;
