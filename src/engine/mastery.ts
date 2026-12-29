'use client';

/** A title of the player, earned with duel wins. */
export interface WinTitleDef {
  title: string;
  wins: number;
  /** Older saves earned these with XP: what they had is kept. */
  legacyXp: number;
}

export const FIRST_TITLE = 'Iniciado de Perim';

export const WIN_TITLES: ReadonlyArray<WinTitleDef> = [
  { title: 'Centelha Desperta', wins: 1, legacyXp: 50 },
  { title: 'Viajante de Perim', wins: 3, legacyXp: 150 },
  { title: 'Duelista da Pilha', wins: 6, legacyXp: 300 },
  { title: 'Mestre do Combate', wins: 10, legacyXp: 500 },
  { title: 'Estrategista de Perim', wins: 15, legacyXp: 800 },
  { title: 'Desafiante das Guildas', wins: 22, legacyXp: 1150 },
  { title: 'Guardião das Eras', wins: 30, legacyXp: 1550 },
  { title: 'Senhor das Fendas', wins: 40, legacyXp: 2000 },
  { title: 'Campeão Mítico', wins: 55, legacyXp: 2500 },
  { title: 'Lenda das Eternidades', wins: 75, legacyXp: 3000 },
];

export const hasWinTitle = (tier: WinTitleDef, wins: number, xp: number): boolean => wins >= tier.wins || xp >= tier.legacyXp;

/** Highest title earned so far, shown while the player has not picked one. */
export const getBestTitle = (wins: number, xp: number): string =>
  WIN_TITLES.filter((t) => hasWinTitle(t, wins, xp)).at(-1)?.title ?? FIRST_TITLE;

export interface AchievementDef {
  id: string;
  icon: string;
  title: string;
  description: string;
  target: number;
  current: number;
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
      description: 'Vença o andar 10 da Torre, dentro da carreira.',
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
