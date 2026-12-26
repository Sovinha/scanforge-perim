import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { ManaColor } from './types';

export type MmoStarterColor = 'W' | 'U' | 'B' | 'R' | 'G';

export interface MmoStarterSpec {
  color: MmoStarterColor;
  title: string;
  subtitle: string;
  accentHex: string;
  deck: Record<string, number>;
}

const MMO_BASIC_LANDS: Record<MmoStarterColor, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

const MMO_STORAGE_KEY = 'scanforge-mmo-perim-v1';

function mmoIsBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function mmoPickMonoCards(color: MmoStarterColor, count: number): string[] {
  const pool = ALL_CARDS.filter((c: any) => {
    if (!c || typeof c.id !== 'string') return false;
    if (c.type_line && /land/i.test(String(c.type_line))) return false;
    const colors = c.colors;
    if (Array.isArray(colors)) {
      if (colors.length !== 1) return false;
      return String(colors[0]).toUpperCase() === color;
    }
    if (typeof c.color === 'string') {
      return c.color.toUpperCase() === color;
    }
    if (typeof c.color_identity === 'string') {
      return c.color_identity.toUpperCase() === color;
    }
    return false;
  });
  const sorted = pool.slice().sort((a: any, b: any) => {
    const ca = Number(a.cmc ?? a.mana_value ?? 0);
    const cb = Number(b.cmc ?? b.mana_value ?? 0);
    if (ca !== cb) return ca - cb;
    return String(a.id).localeCompare(String(b.id));
  });
  const picked: string[] = [];
  for (let i = 0; i < sorted.length && picked.length < count; i++) {
    picked.push(String(sorted[i].id));
  }
  return picked;
}

function mmoBuildStarterDeck(color: MmoStarterColor): Record<string, number> {
  const deck: Record<string, number> = {};
  const land = MMO_BASIC_LANDS[color];
  deck[land] = 8;
  const spells = mmoPickMonoCards(color, 8);
  for (const id of spells) {
    deck[id] = (deck[id] || 0) + 1;
  }
  return deck;
}

export const MMO_STARTERS: Record<MmoStarterColor, MmoStarterSpec> = {
  W: {
    color: 'W',
    title: 'Legião da Aurora',
    subtitle: 'Branco — ordem, escudos e luz',
    accentHex: '#e8d9a0',
    deck: mmoBuildStarterDeck('W'),
  },
  U: {
    color: 'U',
    title: 'Mentes do Véu',
    subtitle: 'Azul — controle, insight e marés',
    accentHex: '#4aa3df',
    deck: mmoBuildStarterDeck('U'),
  },
  B: {
    color: 'B',
    title: 'Corte Sombrio',
    subtitle: 'Preto — sacrifício, medo e poder',
    accentHex: '#8b5cf6',
    deck: mmoBuildStarterDeck('B'),
  },
  R: {
    color: 'R',
    title: 'Forja Ardente',
    subtitle: 'Vermelho — fúria, chamas e pressa',
    accentHex: '#ef4444',
    deck: mmoBuildStarterDeck('R'),
  },
  G: {
    color: 'G',
    title: 'Guardiões da Raiz',
    subtitle: 'Verde — crescimento, feras e força',
    accentHex: '#22c55e',
    deck: mmoBuildStarterDeck('G'),
  },
};

export type MmoRegionId =
  | 'aurora_plains'
  | 'veil_coast'
  | 'shadow_marsh'
  | 'ember_peaks'
  | 'root_forest'
  | 'crystal_spire'
  | 'sunken_ruins'
  | 'throne_of_perim';

export interface MmoChallenge {
  id: string;
  name: string;
  kind: 'scout' | 'elite' | 'boss';
  level: number;
  gold: number;
  xp: number;
  boosters: number;
  deckColor: MmoStarterColor;
}

export interface MmoRegionNode {
  id: MmoRegionId;
  name: string;
  description: string;
  x: number;
  y: number;
  color: MmoStarterColor;
  recommendedLevel: number;
  connectedTo: MmoRegionId[];
  bossName: string;
  challenges: MmoChallenge[];
}

function mmoMakeChallenges(regionId: string, color: MmoStarterColor, baseLevel: number, bossName: string): MmoChallenge[] {
  return [
    {
      id: `${regionId}_scout`,
      name: `Batedor de ${bossName}`,
      kind: 'scout',
      level: Math.max(1, baseLevel),
      gold: 25 + baseLevel * 5,
      xp: 40 + baseLevel * 10,
      boosters: 0,
      deckColor: color,
    },
    {
      id: `${regionId}_elite`,
      name: `Elite de ${bossName}`,
      kind: 'elite',
      level: Math.max(2, baseLevel + 1),
      gold: 45 + baseLevel * 8,
      xp: 80 + baseLevel * 15,
      boosters: 0,
      deckColor: color,
    },
    {
      id: `${regionId}_boss`,
      name: bossName,
      kind: 'boss',
      level: Math.max(3, baseLevel + 2),
      gold: 90 + baseLevel * 12,
      xp: 160 + baseLevel * 25,
      boosters: 1,
      deckColor: color,
    },
  ];
}

export const MMO_REGIONS: Record<MmoRegionId, MmoRegionNode> = {
  aurora_plains: {
    id: 'aurora_plains',
    name: 'Planícies da Aurora',
    description: 'Terras abertas banhadas por luz dourada. O ponto de partida de todo planeswalker.',
    x: 20,
    y: 30,
    color: 'W',
    recommendedLevel: 1,
    connectedTo: ['veil_coast', 'root_forest'],
    bossName: 'Sentinela da Aurora',
    challenges: mmoMakeChallenges('aurora_plains', 'W', 1, 'Sentinela da Aurora'),
  },
  veil_coast: {
    id: 'veil_coast',
    name: 'Costa do Véu',
    description: 'Falésias enevoadas onde marés antigas sussurram segredos arcanos.',
    x: 45,
    y: 15,
    color: 'U',
    recommendedLevel: 2,
    connectedTo: ['aurora_plains', 'shadow_marsh', 'crystal_spire'],
    bossName: 'Arquimago das Marés',
    challenges: mmoMakeChallenges('veil_coast', 'U', 2, 'Arquimago das Marés'),
  },
  shadow_marsh: {
    id: 'shadow_marsh',
    name: 'Pântano Sombrio',
    description: 'Névoa púrpura e ossos antigos. Poucos retornam com a mente intacta.',
    x: 70,
    y: 30,
    color: 'B',
    recommendedLevel: 3,
    connectedTo: ['veil_coast', 'ember_peaks', 'sunken_ruins'],
    bossName: 'Lich do Brejo',
    challenges: mmoMakeChallenges('shadow_marsh', 'B', 3, 'Lich do Brejo'),
  },
  ember_peaks: {
    id: 'ember_peaks',
    name: 'Picos de Brasa',
    description: 'Montanhas vulcânicas onde dragões e elementais disputam cada crista.',
    x: 80,
    y: 60,
    color: 'R',
    recommendedLevel: 4,
    connectedTo: ['shadow_marsh', 'throne_of_perim'],
    bossName: 'Titã de Magma',
    challenges: mmoMakeChallenges('ember_peaks', 'R', 4, 'Titã de Magma'),
  },
  root_forest: {
    id: 'root_forest',
    name: 'Floresta da Raiz',
    description: 'Selva ancestral pulsando com vida selvagem e guardiões de madeira.',
    x: 25,
    y: 65,
    color: 'G',
    recommendedLevel: 2,
    connectedTo: ['aurora_plains', 'sunken_ruins', 'crystal_spire'],
    bossName: 'Colosso de Musgo',
    challenges: mmoMakeChallenges('root_forest', 'G', 2, 'Colosso de Musgo'),
  },
  crystal_spire: {
    id: 'crystal_spire',
    name: 'Pináculo de Cristal',
    description: 'Torre flutuante de mana pura. Aqui os planos se cruzam.',
    x: 50,
    y: 45,
    color: 'U',
    recommendedLevel: 5,
    connectedTo: ['veil_coast', 'root_forest', 'sunken_ruins', 'throne_of_perim'],
    bossName: 'Guardião Prismático',
    challenges: mmoMakeChallenges('crystal_spire', 'U', 5, 'Guardião Prismático'),
  },
  sunken_ruins: {
    id: 'sunken_ruins',
    name: 'Ruínas Submersas',
    description: 'Cidade afundada repleta de artefatos e armadilhas esquecidas.',
    x: 55,
    y: 80,
    color: 'B',
    recommendedLevel: 6,
    connectedTo: ['root_forest', 'shadow_marsh', 'crystal_spire', 'throne_of_perim'],
    bossName: 'Autômato Abissal',
    challenges: mmoMakeChallenges('sunken_ruins', 'B', 6, 'Autômato Abissal'),
  },
  throne_of_perim: {
    id: 'throne_of_perim',
    name: 'Trono de Perim',
    description: 'O coração do mundo. Apenas os mais fortes podem reivindicar o trono.',
    x: 85,
    y: 85,
    color: 'R',
    recommendedLevel: 8,
    connectedTo: ['ember_peaks', 'crystal_spire', 'sunken_ruins'],
    bossName: 'Planeswalker Supremo',
    challenges: mmoMakeChallenges('throne_of_perim', 'R', 8, 'Planeswalker Supremo'),
  },
};

export interface MmoSaveState {
  version: 1;
  heroName: string;
  starterColor: MmoStarterColor;
  level: number;
  xp: number;
  gold: number;
  boosters: number;
  unlockedCards: Record<string, number>;
  deck: Record<string, number>;
  defeatedChallengeIds: string[];
  currentRegionId: string;
  wins: number;
  losses: number;
}

export function xpForNextMmoLevel(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return 100 + (l - 1) * 75;
}

export function loadMmoSave(): MmoSaveState | null {
  if (!mmoIsBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(MMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    if (typeof parsed.heroName !== 'string') return null;
    if (!MMO_STARTERS[parsed.starterColor as MmoStarterColor]) return null;
    return {
      version: 1,
      heroName: parsed.heroName,
      starterColor: parsed.starterColor,
      level: Number(parsed.level) || 1,
      xp: Number(parsed.xp) || 0,
      gold: Number(parsed.gold) || 0,
      boosters: Number(parsed.boosters) || 0,
      unlockedCards: parsed.unlockedCards && typeof parsed.unlockedCards === 'object' ? parsed.unlockedCards : {},
      deck: parsed.deck && typeof parsed.deck === 'object' ? parsed.deck : {},
      defeatedChallengeIds: Array.isArray(parsed.defeatedChallengeIds) ? parsed.defeatedChallengeIds : [],
      currentRegionId: typeof parsed.currentRegionId === 'string' ? parsed.currentRegionId : 'aurora_plains',
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
    };
  } catch {
    return null;
  }
}

export function saveMmoSave(state: MmoSaveState): void {
  if (!mmoIsBrowser()) return;
  try {
    window.localStorage.setItem(MMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function resetMmoSave(): void {
  if (!mmoIsBrowser()) return;
  try {
    window.localStorage.removeItem(MMO_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function createMmoSave(heroName: string, starterColor: MmoStarterColor): MmoSaveState {
  const spec = MMO_STARTERS[starterColor] || MMO_STARTERS.W;
  const deck: Record<string, number> = {};
  for (const [id, count] of Object.entries(spec.deck)) {
    deck[id] = count;
  }
  const unlockedCards: Record<string, number> = {};
  for (const [id, count] of Object.entries(spec.deck)) {
    if (MMO_BASIC_LANDS[starterColor] === id) continue;
    unlockedCards[id] = (unlockedCards[id] || 0) + count;
  }
  const state: MmoSaveState = {
    version: 1,
    heroName: heroName && heroName.trim() ? heroName.trim() : 'Planeswalker',
    starterColor,
    level: 1,
    xp: 0,
    gold: 100,
    boosters: 1,
    unlockedCards,
    deck,
    defeatedChallengeIds: [],
    currentRegionId: 'aurora_plains',
    wins: 0,
    losses: 0,
  };
  saveMmoSave(state);
  return state;
}

export function isRegionUnlocked(save: MmoSaveState, regionId: string): boolean {
  const region = MMO_REGIONS[regionId as MmoRegionId];
  if (!region) return false;
  if (regionId === 'aurora_plains') return true;
  if (save.level >= region.recommendedLevel - 1) return true;
  const cleared = new Set(save.defeatedChallengeIds || []);
  for (const neighborId of region.connectedTo) {
    const neighbor = MMO_REGIONS[neighborId];
    if (!neighbor) continue;
    for (const ch of neighbor.challenges) {
      if (cleared.has(ch.id)) return true;
    }
  }
  return false;
}

export function awardMmoVictory(save: MmoSaveState, challenge: MmoChallenge): MmoSaveState {
  const next: MmoSaveState = {
    ...save,
    gold: save.gold + challenge.gold,
    boosters: save.boosters + challenge.boosters,
    xp: save.xp + challenge.xp,
    wins: save.wins + 1,
    defeatedChallengeIds: save.defeatedChallengeIds.includes(challenge.id)
      ? save.defeatedChallengeIds.slice()
      : [...save.defeatedChallengeIds, challenge.id],
  };
  let level = next.level;
  let xp = next.xp;
  while (xp >= xpForNextMmoLevel(level)) {
    xp -= xpForNextMmoLevel(level);
    level += 1;
  }
  next.level = level;
  next.xp = xp;
  return next;
}

export function buyMmoBooster(save: MmoSaveState, cost: number = 60): MmoSaveState {
  if (save.gold < cost) return save;
  return {
    ...save,
    gold: save.gold - cost,
    boosters: save.boosters + 1,
  };
}

function mmoPickRandom<T>(arr: T[]): T | null {
  if (!arr.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function mmoCardMatchesColor(card: any, color: ManaColor | 'ALL'): boolean {
  if (color === 'ALL') return true;
  const target = String(color).toUpperCase();
  if (Array.isArray(card.colors)) {
    return card.colors.some((c: any) => String(c).toUpperCase() === target);
  }
  if (typeof card.color === 'string') return card.color.toUpperCase() === target;
  if (typeof card.color_identity === 'string') return card.color_identity.toUpperCase() === target;
  return false;
}

function mmoCardRarity(card: any): string {
  const r = card.rarity ?? card.rarities ?? '';
  return String(r).toLowerCase();
}

export function openMmoBooster(
  save: MmoSaveState,
  regionColor?: ManaColor | 'ALL'
): { save: MmoSaveState; pulledCardIds: string[] } {
  if (save.boosters <= 0) {
    return { save, pulledCardIds: [] };
  }
  const color: ManaColor | 'ALL' = regionColor ?? 'ALL';
  const all = ALL_CARDS.filter((c: any) => {
    if (!c || typeof c.id !== 'string') return false;
    if (c.type === 'LAND') return false;
    if (c.id.startsWith('token-') || c.regionTag === 'TOKEN') return false;
    const lowName = String(c.name ?? '').toLowerCase();
    if (lowName.startsWith('ficha ') || lowName.includes(' token') || lowName.includes('emblema')) return false;
    return true;
  });
  const preferred = all.filter((c: any) => mmoCardMatchesColor(c, color));
  const pool = preferred.length >= 5 ? preferred : all;
  const rarePool = pool.filter((c: any) => {
    const r = mmoCardRarity(c);
    return r === 'rare' || r === 'mythic' || r === 'mythic rare';
  });
  const pulled: string[] = [];
  const used = new Set<string>();
  for (let i = 0; i < 5; i++) {
    let pick: any = null;
    if (i === 4 && rarePool.length > 0 && Math.random() < 0.35) {
      pick = mmoPickRandom(rarePool);
    }
    if (!pick) {
      const candidates = pool.filter((c: any) => !used.has(String(c.id)));
      pick = mmoPickRandom(candidates.length ? candidates : pool);
    }
    if (pick) {
      const id = String(pick.id);
      pulled.push(id);
      used.add(id);
    }
  }
  const unlockedCards: Record<string, number> = { ...save.unlockedCards };
  for (const id of pulled) {
    unlockedCards[id] = (unlockedCards[id] || 0) + 1;
  }
  const next: MmoSaveState = {
    ...save,
    boosters: save.boosters - 1,
    unlockedCards,
  };
  return { save: next, pulledCardIds: pulled };
}

function mmoIsBasicLand(cardId: string): boolean {
  return (
    cardId === 'plains' ||
    cardId === 'island' ||
    cardId === 'swamp' ||
    cardId === 'mountain' ||
    cardId === 'forest'
  );
}

export function adjustMmoDeckCard(save: MmoSaveState, cardId: string, delta: 1 | -1): MmoSaveState {
  if (!cardId) return save;
  const deck: Record<string, number> = { ...save.deck };
  const current = deck[cardId] || 0;
  if (delta === 1) {
    if (!mmoIsBasicLand(cardId)) {
      const owned = save.unlockedCards[cardId] || 0;
      if (current >= owned) return save;
    }
    deck[cardId] = current + 1;
  } else {
    if (current <= 0) return save;
    const nextCount = current - 1;
    if (nextCount <= 0) {
      delete deck[cardId];
    } else {
      deck[cardId] = nextCount;
    }
  }
  return { ...save, deck };
}

export function getMmoDeckCardIds(save: MmoSaveState): string[] {
  const ids: string[] = [];
  for (const [id, count] of Object.entries(save.deck)) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    for (let i = 0; i < n; i++) ids.push(id);
  }
  return ids;
}

export function getMmoDeckCount(save: MmoSaveState): number {
  let total = 0;
  for (const count of Object.values(save.deck)) {
    total += Math.max(0, Math.floor(Number(count) || 0));
  }
  return total;
}

export function mmoCardExists(cardId: string): boolean {
  return Boolean(CARDS_BY_ID && (CARDS_BY_ID as any)[cardId]);
}
