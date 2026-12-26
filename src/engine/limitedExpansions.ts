import type { ManaColor } from './types';

export type ExpansionCategory =
  | '2026'
  | '2025'
  | '2024'
  | 'SPECIAL'
  | 'NON_DRAFTABLE';

export interface LimitedExpansionDef {
  id: string;
  code: string;
  name: string;
  year: number;
  category: ExpansionCategory;
  productType: string;
  supportsDraft: boolean;
  supportsSealed: boolean;
  pickTwoFocus?: boolean;
  multiplayerDraftOnly?: boolean;
  arenaActiveBadge?: string;
  nonDraftableReason?: string;
  description: string;
  /** Verified catalog card ID whose official Scryfall art_crop illustrates this expansion */
  bannerCardId: string;
  accentClass: string;
  /** Shapes Play Booster pack generation to reflect the expansion's Limited identity */
  packProfile?: {
    colorBias?: ManaColor[];
    extraRares?: number;
    preferSpells?: boolean;
    preferCreatures?: boolean;
  };
}

export const LIMITED_EXPANSIONS: ReadonlyArray<LimitedExpansionDef> = [
  // =========================================================================
  // 2026 — AS 7 EXPANSÕES DO ANO (PLAY BOOSTERS · CAIXA 30)
  // =========================================================================
  {
    id: 'star-trek',
    code: 'STR',
    name: 'Star Trek',
    year: 2026,
    category: '2026',
    productType: 'UB Completa · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Fila Principal Dez/2026',
    description:
      'Universes Beyond completa com Play Boosters (Draft 8P, Draft Night 4P e Kit de Pré-Lançamento/Selado).',
    bannerCardId: 'jace-wielder-of-mysteries',
    accentClass: 'from-sky-950/80 to-indigo-950/70',
    packProfile: { colorBias: ['U', 'W', 'R'], preferSpells: true },
  },
  {
    id: 'lorwyn-eclipsed',
    code: 'LWE',
    name: 'Lorwyn Eclipsed',
    year: 2026,
    category: '2026',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Selado Dez/2026',
    description:
      'Retorno a Lorwyn com foco tribal em criaturas, Draft 8P, kit Draft Night 4P e Pré-Lançamento Selado.',
    bannerCardId: 'questing-beast-perim',
    accentClass: 'from-emerald-950/80 to-amber-950/60',
    packProfile: { colorBias: ['G', 'W', 'B'], preferCreatures: true },
  },
  {
    id: 'secrets-of-strixhaven',
    code: 'STX2',
    name: 'Secrets of Strixhaven',
    year: 2026,
    category: '2026',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Retorno às cinco faculdades de Strixhaven: forte sinergia de mágicas instantâneas e feitiços no Draft e Selado.',
    bannerCardId: 'snapcaster-mage',
    accentClass: 'from-indigo-950/80 to-amber-950/60',
    packProfile: { colorBias: ['U', 'R', 'W'], preferSpells: true },
  },
  {
    id: 'reality-fracture',
    code: 'RFR',
    name: 'Reality Fracture',
    year: 2026,
    category: '2026',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Expansão principal de 2026 com Play Boosters completos para mesas de Draft e Selado.',
    bannerCardId: 'nicol-bolas-dragon-god',
    accentClass: 'from-purple-950/80 to-slate-950/75',
    packProfile: { colorBias: ['U', 'B', 'G'] },
  },
  {
    id: 'tmnt-2026',
    code: 'TMNT',
    name: 'Teenage Mutant Ninja Turtles',
    year: 2026,
    category: '2026',
    productType: 'UB Média · Foco Pick-Two Draft',
    supportsDraft: true,
    supportsSealed: true,
    pickTwoFocus: true,
    description:
      'Coleção Universes Beyond média desenhada para Pick-Two Draft (4 jogadores, 2 cartas/pick) e kits Draft Night.',
    bannerCardId: 'scavenging-ooze',
    accentClass: 'from-emerald-950/80 to-teal-950/70',
    packProfile: { colorBias: ['G', 'U', 'R'], preferCreatures: true },
  },
  {
    id: 'marvel-super-heroes',
    code: 'MSH',
    name: 'Marvel Super Heroes',
    year: 2026,
    category: '2026',
    productType: 'UB Média · Foco Pick-Two Draft',
    supportsDraft: true,
    supportsSealed: true,
    pickTwoFocus: true,
    description:
      'Expansão Marvel de junho/2026 com foco em Pick-Two Draft (4P) e Selado de Pré-Lançamento.',
    bannerCardId: 'gideon-blackblade',
    accentClass: 'from-rose-950/80 to-amber-950/70',
    packProfile: { colorBias: ['W', 'R', 'U'], preferCreatures: true },
  },
  {
    id: 'the-hobbit',
    code: 'HOB',
    name: 'The Hobbit',
    year: 2026,
    category: '2026',
    productType: 'UB Média · Foco Pick-Two Draft',
    supportsDraft: true,
    supportsSealed: true,
    pickTwoFocus: true,
    description:
      'Jornada pela Terra-média em coleção UB média otimizada para Pick-Two Draft (4P) e Selado.',
    bannerCardId: 'birds-of-paradise',
    accentClass: 'from-amber-950/80 to-emerald-950/70',
    packProfile: { colorBias: ['W', 'G', 'B'], preferCreatures: true },
  },

  // =========================================================================
  // 2025 — PLAY BOOSTERS (CAIXA 30 A PARTIR DE AETHERDRIFT)
  // =========================================================================
  {
    id: 'final-fantasy',
    code: 'FIN',
    name: 'Final Fantasy',
    year: 2025,
    category: '2025',
    productType: 'UB Completa · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Coleção Universes Beyond completa com Play Boosters equilibrados para Draft 8P e Selado.',
    bannerCardId: 'baneslayer-angel',
    accentClass: 'from-sky-950/80 to-amber-950/65',
    packProfile: { colorBias: ['W', 'U', 'B', 'R'], extraRares: 1 },
  },
  {
    id: 'marvel-spider-man',
    code: 'SPM',
    name: "Marvel's Spider-Man",
    year: 2025,
    category: '2025',
    productType: 'UB Média · Estreia Pick-Two Draft',
    supportsDraft: true,
    supportsSealed: true,
    pickTwoFocus: true,
    description:
      'Estreou o Pick-Two Draft (4P) em 2025; no Arena adotou arte oficial Spider-Man em jun/2026 (Through the Omenpaths como estilo).',
    bannerCardId: 'monastery-swiftspear',
    accentClass: 'from-red-950/80 to-blue-950/75',
    packProfile: { colorBias: ['U', 'R', 'W'], preferCreatures: true },
  },
  {
    id: 'avatar-tla',
    code: 'TLA',
    name: 'Avatar: The Last Airbender',
    year: 2025,
    category: '2025',
    productType: 'UB Completa · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Os quatro elementos em Play Boosters completos para Draft e Selado.',
    bannerCardId: 'domri-anarch-of-bolas',
    accentClass: 'from-orange-950/80 to-sky-950/70',
    packProfile: { colorBias: ['W', 'U', 'R', 'G'] },
  },
  {
    id: 'tarkir-dragonstorm',
    code: 'TDM',
    name: 'Tarkir: Dragonstorm',
    year: 2025,
    category: '2025',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Clãs de 3 cores e tempestades de dragões em Play Boosters para Draft e Selado.',
    bannerCardId: 'shivan-dragon',
    accentClass: 'from-red-950/85 to-amber-950/70',
    packProfile: { colorBias: ['R', 'G', 'W'], preferCreatures: true },
  },
  {
    id: 'aetherdrift',
    code: 'DFT',
    name: 'Aetherdrift',
    year: 2025,
    category: '2025',
    productType: 'Principal · Play Boosters (Caixa 30)',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Flashback 2026',
    description:
      'Corrida interplanar que inaugurou as caixas de 30 Play Boosters; ótimo para Draft e Pré-Release Selado.',
    bannerCardId: 'chandra-fire-artisan',
    accentClass: 'from-orange-950/80 to-rose-950/70',
    packProfile: { colorBias: ['R', 'G', 'U'] },
  },
  {
    id: 'edge-of-eternities',
    code: 'EOE',
    name: 'Edge of Eternities',
    year: 2025,
    category: '2025',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Flashback 2026',
    description:
      'Ficção espacial de Magic com Play Boosters completos para Draft e Selado.',
    bannerCardId: 'dovin-hand-of-control',
    accentClass: 'from-cyan-950/80 to-indigo-950/75',
    packProfile: { colorBias: ['U', 'B', 'W'], preferSpells: true },
  },
  {
    id: 'innistrad-remastered',
    code: 'INR',
    name: 'Innistrad Remastered',
    year: 2025,
    category: '2025',
    productType: 'Remastered · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Clássicos góticos de Innistrad reunidos em Play Boosters para Draft e Selado.',
    bannerCardId: 'vampire-nighthawk',
    accentClass: 'from-purple-950/85 to-rose-950/70',
    packProfile: { colorBias: ['B', 'U', 'R'] },
  },

  // =========================================================================
  // 2024 — ERA PLAY BOOSTERS (ESTREIA EM MKM)
  // =========================================================================
  {
    id: 'foundations',
    code: 'FDN',
    name: 'Foundations',
    year: 2024,
    category: '2024',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Base clássica do Magic moderno: excelente porta de entrada tanto para Draft quanto para Selado.',
    bannerCardId: 'serra-angel',
    accentClass: 'from-amber-950/75 to-slate-900/80',
    packProfile: { colorBias: ['W', 'U', 'B', 'R', 'G'] },
  },
  {
    id: 'duskmourn',
    code: 'DSK',
    name: 'Duskmourn: House of Horror',
    year: 2024,
    category: '2024',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Flashback 2026',
    description:
      'Terror nos anos 80 com sinergias de encantamentos e cemitério em Play Boosters.',
    bannerCardId: 'sheoldred-apocalypse',
    accentClass: 'from-rose-950/85 to-zinc-950/80',
    packProfile: { colorBias: ['B', 'R', 'W'] },
  },
  {
    id: 'bloomburrow',
    code: 'BLB',
    name: 'Bloomburrow',
    year: 2024,
    category: '2024',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    arenaActiveBadge: 'Flashback 2026',
    description:
      'Arquétipos animais bem definidos em 10 pares de cores — queridinho do Draft e Selado.',
    bannerCardId: 'thragtusk',
    accentClass: 'from-emerald-950/80 to-amber-950/60',
    packProfile: { colorBias: ['G', 'W', 'U'], preferCreatures: true },
  },
  {
    id: 'mh3',
    code: 'MH3',
    name: 'Modern Horizons 3',
    year: 2024,
    category: '2024',
    productType: 'Modern · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Alto nível de poder e mecânicas avançadas em Play Boosters para Draft e Selado.',
    bannerCardId: 'wurmcoil-engine-perim',
    accentClass: 'from-slate-800/85 to-amber-950/65',
    packProfile: { extraRares: 1 },
  },
  {
    id: 'otj',
    code: 'OTJ',
    name: 'Outlaws of Thunder Junction',
    year: 2024,
    category: '2024',
    productType: 'Principal · Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Faroeste multiversal cheio de bombas e crimes em Play Boosters para Draft e Selado.',
    bannerCardId: 'goblin-guide',
    accentClass: 'from-amber-950/80 to-rose-950/70',
    packProfile: { colorBias: ['R', 'B', 'G'] },
  },
  {
    id: 'mkm',
    code: 'MKM',
    name: 'Assassinato na Mansão Karlov',
    year: 2024,
    category: '2024',
    productType: 'Estreia dos Play Boosters',
    supportsDraft: true,
    supportsSealed: true,
    description:
      'Expansão de fev/2024 que unificou Draft Boosters e Set Boosters no formato Play Booster.',
    bannerCardId: 'murderous-rider',
    accentClass: 'from-slate-900/85 to-indigo-950/75',
    packProfile: { colorBias: ['U', 'B', 'W'], preferSpells: true },
  },

  // =========================================================================
  // ESPECIAIS — CUBE, CHAOS & DRAFT MULTIPLAYER
  // =========================================================================
  {
    id: 'arena-powered-cube',
    code: 'CUBE',
    name: 'Arena Powered Cube',
    year: 2026,
    category: 'SPECIAL',
    productType: 'Cube Curado · 540 Cartas Históricas',
    supportsDraft: true,
    supportsSealed: false,
    arenaActiveBadge: 'Ativo 8 Dez – 12 Jan',
    description:
      'Pool curado de 540 cartas históricas de altíssimo poder (com Arena Direct 25–27 dez 2026). Exclusivo para Draft.',
    bannerCardId: 'black-lotus-relic',
    accentClass: 'from-amber-950/85 to-purple-950/75',
    packProfile: { extraRares: 3 },
  },
  {
    id: 'chaos-draft',
    code: 'CHAOS',
    name: 'Chaos Draft (Mistura de Coleções)',
    year: 2026,
    category: 'SPECIAL',
    productType: 'Mesa Caseira · Pacotes Mistos',
    supportsDraft: true,
    supportsSealed: false,
    description:
      'Mistura pacotes de coleções antigas e recentes na mesma mesa (compatível com Draft 8P e Pick-Two 4P).',
    bannerCardId: 'brainstorm',
    accentClass: 'from-fuchsia-950/80 to-sky-950/70',
  },
  {
    id: 'commander-legends',
    code: 'CMR',
    name: 'Commander Legends',
    year: 2020,
    category: 'SPECIAL',
    productType: 'Draft Multiplayer · 2 Picks/Vez',
    supportsDraft: true,
    supportsSealed: false,
    pickTwoFocus: true,
    multiplayerDraftOnly: true,
    description:
      'Set suplementar voltado para Draft Multiplayer (2 cartas por pick, foco em lendas). Não é voltado para Selado tradicional.',
    bannerCardId: 'liliana-dreadhorde-general',
    accentClass: 'from-purple-950/85 to-amber-950/70',
    packProfile: { extraRares: 2, preferCreatures: true },
  },
  {
    id: 'conspiracy-battlebond',
    code: 'CN2',
    name: 'Conspiracy / Battlebond',
    year: 2018,
    category: 'SPECIAL',
    productType: 'Draft Multiplayer Suplementar',
    supportsDraft: true,
    supportsSealed: false,
    multiplayerDraftOnly: true,
    description:
      'Coleções suplementares desenhadas especificamente para Draft multiplayer — não para o Selado tradicional de 40 cartas.',
    bannerCardId: 'thalia-guardian',
    accentClass: 'from-sky-950/80 to-amber-950/65',
  },

  // =========================================================================
  // REFERÊNCIA — NÃO SERVEM PARA DRAFT NEM SELADO
  // =========================================================================
  {
    id: 'aftermath',
    code: 'MAT',
    name: 'March of the Machine: The Aftermath',
    year: 2023,
    category: 'NON_DRAFTABLE',
    productType: 'Micro-set · Epilogue Boosters (5c)',
    supportsDraft: false,
    supportsSealed: false,
    nonDraftableReason:
      'Lançado em Epilogue Boosters de 5 cartas, sem comuns e sem equilíbrio para Draft ou Selado.',
    description: 'Micro-set narrativo não draftável.',
    bannerCardId: 'sun-titan-warden',
    accentClass: 'from-zinc-900/80 to-rose-950/50',
  },
  {
    id: 'assassins-creed',
    code: 'ACR',
    name: "Assassin's Creed",
    year: 2024,
    category: 'NON_DRAFTABLE',
    productType: 'Micro-set · Beyond Boosters (7c)',
    supportsDraft: false,
    supportsSealed: false,
    nonDraftableReason:
      'Vendido em Beyond Boosters de 7 cartas — explicitamente não draftável e fora do MTG Arena.',
    description: 'Micro-set Universes Beyond não draftável.',
    bannerCardId: 'fatal-push',
    accentClass: 'from-zinc-900/80 to-rose-950/50',
  },
  {
    id: 'fallout',
    code: 'PIP',
    name: 'Fallout',
    year: 2024,
    category: 'NON_DRAFTABLE',
    productType: 'Decks Prontos + Collector Boosters',
    supportsDraft: false,
    supportsSealed: false,
    nonDraftableReason:
      'Lançado apenas em 4 decks prontos de Commander e Collector Boosters — sem Play Boosters para Limitado.',
    description: 'Produto exclusivo de Commander pré-construído.',
    bannerCardId: 'sol-ring',
    accentClass: 'from-zinc-900/80 to-rose-950/50',
  },
];

export const LIMITED_EXPANSIONS_BY_ID = new Map<string, LimitedExpansionDef>(
  LIMITED_EXPANSIONS.map((e) => [e.id, e])
);

export const DEFAULT_LIMITED_EXPANSION_ID = 'star-trek';
