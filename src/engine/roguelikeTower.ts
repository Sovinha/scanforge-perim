import type { DuelDifficulty } from './arenaDuel';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { isCardGloballySupported } from './cardAudit';
import { COLOR_KEYS, getCardPower, getDeckShape, splitBasicLands, type ColorKey } from './deckRating';
import { isCardLegalInFormat } from './formats';
import { isLegendaryCardId } from './officialMtgRules';
import type { AiProfile, CardDef, DeckEntry, ManaColor } from './types';

export const TOWER_MAX_FLOORS = 100;
export const TOWER_MAX_RELICS = 5;
/** The climb follows the Legacy card list, with the 40-card deck of a draft. */
export const TOWER_MIN_DECK = 40;
const TOWER_SPELLS = 24;
const TOWER_STORAGE_KEY = 'scanforge-tower-run-v1';

export type TowerNodeKind = 'NORMAL' | 'ELITE' | 'BOSS';
export type TowerPhase = 'READY' | 'DRAFT' | 'SHOP' | 'EVENT' | 'VICTORY' | 'DEFEAT';

export interface TowerEventDef {
  id: string;
  title: string;
  description: string;
  /** Exact English card name whose painting illustrates the room. */
  art: string;
}

export const TOWER_EVENTS: ReadonlyArray<TowerEventDef> = [
  {
    id: 'evt-aether-campfire',
    title: 'Fogueira do Éter',
    description: 'Um braseiro ainda aceso entre dois andares. Dá tempo de descansar ou de trabalhar numa carta, não dos dois.',
    art: 'Ashling the Pilgrim',
  },
  {
    id: 'evt-blood-altar',
    title: 'Altar do pacto',
    description: 'Uma estátua phyrexiana estende a mão. Ela troca poder por sangue e não aceita outra moeda.',
    art: 'Phyrexian Altar',
  },
  {
    id: 'evt-prismatic-spring',
    title: 'Fonte prismática',
    description: 'Água de cinco cores corre por um santuário vazio. Beber fortalece, e os cristais do fundo valem dinheiro.',
    art: 'Prismatic Vista',
  },
  {
    id: 'evt-gambler-vault',
    title: 'Roleta do mercador',
    description: 'Um mercador encapuzado propõe uma aposta rápida antes do próximo andar.',
    art: "Krark's Thumb",
  },
];

export const TOWER_EVENTS_BY_ID = new Map(TOWER_EVENTS.map((e) => [e.id, e]));

export interface TowerRelicDef {
  id: string;
  name: string;
  rarity: 'COMMON' | 'UNCOMMON' | 'RARE' | 'LEGENDARY';
  cost: number;
  /** Exact English card name whose painting illustrates the relic. */
  art: string;
  shortTag: string;
  description: string;
  multBonus?: number; // Balatro-style multiplier (+0.5x, +1.0x...)
  chipsBonus?: number; // Balatro-style flat chips per floor
  goldMult?: number; // Multiplier on Tower Coins
  healOnWin?: number;
  extraMaxHp?: number;
  freeRerolls?: number;
  duplicateDraft?: boolean;
  reviveOnce?: boolean;
  bossExtraHp?: number;
}

export const TOWER_RELICS: ReadonlyArray<TowerRelicDef> = [
  {
    id: 'relic-balatro-lens',
    name: 'Lente Prismática',
    rarity: 'UNCOMMON',
    cost: 45,
    art: 'Prismatic Lens',
    shortTag: 'Multiplicador +0,5',
    description: 'Soma 0,5 ao multiplicador de pontos e paga 20% mais moedas por andar.',
    multBonus: 0.5,
    goldMult: 0.2,
  },
  {
    id: 'relic-mox-multiplier',
    name: 'Mox Multiplicador',
    rarity: 'LEGENDARY',
    cost: 90,
    art: 'Mox Opal',
    shortTag: 'Multiplicador +1',
    description: 'Soma 1 ao multiplicador de pontos e dá 60 pontos de base por vitória.',
    multBonus: 1.0,
    chipsBonus: 60,
  },
  {
    id: 'relic-vampire-seal',
    name: 'Selo do Vampiro',
    rarity: 'COMMON',
    cost: 35,
    art: 'Exquisite Blood',
    shortTag: 'Cura 4 por vitória',
    description: 'Recupera 4 de vida depois de cada andar vencido e dá 20 pontos de base.',
    healOnWin: 4,
    chipsBonus: 20,
  },
  {
    id: 'relic-arcanist-chalice',
    name: 'Cálice do Arcanista',
    rarity: 'COMMON',
    cost: 35,
    art: 'Chalice of the Void',
    shortTag: '1 troca grátis',
    description: 'Troca as três cartas oferecidas uma vez de graça depois de cada vitória e dá 25 pontos de base.',
    freeRerolls: 1,
    chipsBonus: 25,
  },
  {
    id: 'relic-greedy-pact',
    name: 'Pacto do Mercador',
    rarity: 'UNCOMMON',
    cost: 40,
    art: 'Smothering Tithe',
    shortTag: 'Moedas +45%',
    description: 'Paga 45% mais moedas em todos os andares.',
    goldMult: 0.45,
    multBonus: 0.25,
  },
  {
    id: 'relic-mirror-draft',
    name: 'Espelho de Kiki-Jiki',
    rarity: 'RARE',
    cost: 70,
    art: 'Kiki-Jiki, Mirror Breaker',
    shortTag: 'Carta em dobro',
    description: 'A carta escolhida depois da vitória entra no deck em duas cópias.',
    duplicateDraft: true,
    multBonus: 0.35,
  },
  {
    id: 'relic-teferi-hourglass',
    name: 'Ampulheta de Teferi',
    rarity: 'LEGENDARY',
    cost: 85,
    art: 'Teferi, Time Raveler',
    shortTag: 'Volta uma vez',
    description: 'Uma vez por escalada, a derrota vira nova chance no mesmo andar com metade da vida máxima.',
    reviveOnce: true,
    chipsBonus: 40,
  },
  {
    id: 'relic-aegis-heart',
    name: 'Coração de Égide',
    rarity: 'UNCOMMON',
    cost: 45,
    art: 'Aegis of the Gods',
    shortTag: 'Vida máxima +6',
    description: 'Aumenta a vida máxima em 6 e cura 6 na hora.',
    extraMaxHp: 6,
    chipsBonus: 30,
  },
  {
    id: 'relic-boss-slayer',
    name: 'Coroa Mata-Chefes',
    rarity: 'RARE',
    cost: 65,
    art: 'Embercleave',
    shortTag: 'Vida +8 contra chefes',
    description: 'Começa com 8 de vida a mais contra elites e chefes e soma ao multiplicador de pontos.',
    bossExtraHp: 8,
    multBonus: 0.6,
  },
  {
    id: 'relic-urza-forge',
    name: 'Forja de Urza',
    rarity: 'RARE',
    cost: 60,
    art: "Urza's Saga",
    shortTag: '80 pontos por vitória',
    description: 'Dá 80 pontos de base por vitória e soma 0,3 ao multiplicador.',
    chipsBonus: 80,
    multBonus: 0.3,
  },
];

export const TOWER_RELICS_BY_ID = new Map(TOWER_RELICS.map((r) => [r.id, r]));

export type TowerArchetypeStyle =
  | 'AGGRO'
  | 'BURN'
  | 'CONTROL'
  | 'TEMPO'
  | 'RAMP'
  | 'MIDRANGE'
  | 'ARTEFATOS'
  | 'SPELLSLINGER';

export interface TowerStarterDef {
  id: string;
  name: string;
  subtitle: string;
  colors: ManaColor[];
  archetypeStyle: TowerArchetypeStyle;
  difficultyLabel: 'Fácil' | 'Intermediário' | 'Avançado';
  signatureCardId: string;
  startingRelicId: string;
  entries: DeckEntry[];
}

export const TOWER_STARTERS: ReadonlyArray<TowerStarterDef> = [
  {
    id: 'starter-boros-blitz',
    name: 'Boros Relâmpago',
    subtitle: 'Ataque rápido, dano direto e um anjo para fechar a conta.',
    colors: ['R', 'W'],
    archetypeStyle: 'AGGRO',
    difficultyLabel: 'Fácil',
    signatureCardId: 'serra-angel',
    startingRelicId: 'relic-balatro-lens',
    entries: [
      { cardId: 'mountain', qty: 6 },
      { cardId: 'plains', qty: 4 },
      { cardId: 'goblin-guide', qty: 2 },
      { cardId: 'monastery-swiftspear', qty: 2 },
      { cardId: 'lightning-bolt', qty: 3 },
      { cardId: 'chain-lightning', qty: 2 },
      { cardId: 'swords-to-plowshares', qty: 2 },
      { cardId: 'thalia-guardian', qty: 1 },
      { cardId: 'serra-angel', qty: 1 },
    ],
  },
  {
    id: 'starter-dimir-control',
    name: 'Dimir Sombra',
    subtitle: 'Anula, destrói e vence com vampiros.',
    colors: ['U', 'B'],
    archetypeStyle: 'CONTROL',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'snapcaster-mage',
    startingRelicId: 'relic-arcanist-chalice',
    entries: [
      { cardId: 'island', qty: 5 },
      { cardId: 'swamp', qty: 5 },
      { cardId: 'counterspell', qty: 3 },
      { cardId: 'brainstorm', qty: 2 },
      { cardId: 'fatal-push', qty: 3 },
      { cardId: 'duress', qty: 2 },
      { cardId: 'vampire-nighthawk', qty: 2 },
      { cardId: 'snapcaster-mage', qty: 1 },
    ],
  },
  {
    id: 'starter-golgari-swarm',
    name: 'Golgari Enxame',
    subtitle: 'Acelera a mana, baixa gigantes e drena vida.',
    colors: ['G', 'B'],
    archetypeStyle: 'RAMP',
    difficultyLabel: 'Fácil',
    signatureCardId: 'questing-beast-perim',
    startingRelicId: 'relic-vampire-seal',
    entries: [
      { cardId: 'forest', qty: 6 },
      { cardId: 'swamp', qty: 4 },
      { cardId: 'llanowar-elves', qty: 3 },
      { cardId: 'rampant-growth', qty: 2 },
      { cardId: 'tarmogoyf', qty: 2 },
      { cardId: 'scavenging-ooze', qty: 2 },
      { cardId: 'fatal-push', qty: 2 },
      { cardId: 'questing-beast-perim', qty: 1 },
      { cardId: 'primeval-titan', qty: 1 },
    ],
  },
  {
    id: 'starter-esper-artifacts',
    name: 'Esper Forja de Aço',
    subtitle: 'Artefatos que se fortalecem e muita mana cedo.',
    colors: ['W', 'U', 'C'],
    archetypeStyle: 'ARTEFATOS',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'wurmcoil-engine-perim',
    startingRelicId: 'relic-urza-forge',
    entries: [
      { cardId: 'island', qty: 5 },
      { cardId: 'plains', qty: 5 },
      { cardId: 'ornithopter', qty: 2 },
      { cardId: 'steel-overseer-bot', qty: 2 },
      { cardId: 'myr-enforcer-perim', qty: 2 },
      { cardId: 'cranial-plating', qty: 2 },
      { cardId: 'swords-to-plowshares', qty: 2 },
      { cardId: 'counterspell', qty: 2 },
      { cardId: 'wurmcoil-engine-perim', qty: 1 },
    ],
  },
  {
    id: 'starter-monored-burn',
    name: 'Queimada Vermelha',
    subtitle: 'Dano direto e pressão desde o primeiro turno.',
    colors: ['R'],
    archetypeStyle: 'BURN',
    difficultyLabel: 'Fácil',
    signatureCardId: 'monastery-swiftspear',
    startingRelicId: 'relic-boss-slayer',
    entries: [
      { cardId: 'mountain', qty: 9 },
      { cardId: 'goblin-guide', qty: 3 },
      { cardId: 'monastery-swiftspear', qty: 3 },
      { cardId: 'lightning-bolt', qty: 3 },
      { cardId: 'chain-lightning', qty: 2 },
      { cardId: 'lava-spike', qty: 2 },
      { cardId: 'abrade', qty: 1 },
      { cardId: 'shivan-dragon', qty: 1 },
    ],
  },
  {
    id: 'starter-monoblue-tempo',
    name: 'Maré Azul',
    subtitle: 'Criaturas difíceis de bloquear, protegidas por anulações.',
    colors: ['U'],
    archetypeStyle: 'TEMPO',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'jace-wielder-of-mysteries',
    startingRelicId: 'relic-arcanist-chalice',
    entries: [
      { cardId: 'island', qty: 10 },
      { cardId: 'brainstorm', qty: 3 },
      { cardId: 'opt', qty: 2 },
      { cardId: 'counterspell', qty: 3 },
      { cardId: 'ledger-shredder', qty: 2 },
      { cardId: 'snapcaster-mage', qty: 2 },
      { cardId: 'jace-wielder-of-mysteries', qty: 1 },
    ],
  },
  {
    id: 'starter-monogreen-stompy',
    name: 'Feras Verdes',
    subtitle: 'Elfos dão mana, feras com atropelar resolvem.',
    colors: ['G'],
    archetypeStyle: 'RAMP',
    difficultyLabel: 'Fácil',
    signatureCardId: 'craterhoof-behemoth',
    startingRelicId: 'relic-aegis-heart',
    entries: [
      { cardId: 'forest', qty: 10 },
      { cardId: 'llanowar-elves', qty: 3 },
      { cardId: 'birds-of-paradise', qty: 2 },
      { cardId: 'rampant-growth', qty: 2 },
      { cardId: 'scavenging-ooze', qty: 2 },
      { cardId: 'thragtusk', qty: 2 },
      { cardId: 'questing-beast-perim', qty: 2 },
      { cardId: 'craterhoof-behemoth', qty: 1 },
    ],
  },
  {
    id: 'starter-monowhite-vanguard',
    name: 'Vanguarda Branca',
    subtitle: 'Soldados baratos, exílio e anjos.',
    colors: ['W'],
    archetypeStyle: 'AGGRO',
    difficultyLabel: 'Fácil',
    signatureCardId: 'baneslayer-angel',
    startingRelicId: 'relic-aegis-heart',
    entries: [
      { cardId: 'plains', qty: 10 },
      { cardId: 'savannah-lions', qty: 3 },
      { cardId: 'thalia-guardian', qty: 2 },
      { cardId: 'swords-to-plowshares', qty: 3 },
      { cardId: 'path-to-exile', qty: 2 },
      { cardId: 'gideon-blackblade', qty: 1 },
      { cardId: 'baneslayer-angel', qty: 2 },
      { cardId: 'sun-titan-warden', qty: 1 },
    ],
  },
  {
    id: 'starter-monoblack-drain',
    name: 'Dreno Preto',
    subtitle: 'Descarte, remoção, vampiros e Sheoldred.',
    colors: ['B'],
    archetypeStyle: 'MIDRANGE',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'sheoldred-apocalypse',
    startingRelicId: 'relic-vampire-seal',
    entries: [
      { cardId: 'swamp', qty: 10 },
      { cardId: 'dark-ritual', qty: 2 },
      { cardId: 'thoughtseize', qty: 2 },
      { cardId: 'fatal-push', qty: 3 },
      { cardId: 'gifted-aetherborn', qty: 2 },
      { cardId: 'vampire-nighthawk', qty: 2 },
      { cardId: 'murderous-rider', qty: 1 },
      { cardId: 'sheoldred-apocalypse', qty: 1 },
      { cardId: 'grave-titan', qty: 1 },
    ],
  },
  {
    id: 'starter-izzet-storm',
    name: 'Izzet Tempestade Arcana',
    subtitle: 'Mágicas baratas em sequência, com Chandra.',
    colors: ['U', 'R'],
    archetypeStyle: 'SPELLSLINGER',
    difficultyLabel: 'Avançado',
    signatureCardId: 'chandra-fire-artisan',
    startingRelicId: 'relic-mirror-draft',
    entries: [
      { cardId: 'island', qty: 5 },
      { cardId: 'mountain', qty: 5 },
      { cardId: 'brainstorm', qty: 3 },
      { cardId: 'opt', qty: 2 },
      { cardId: 'lightning-bolt', qty: 3 },
      { cardId: 'counterspell', qty: 2 },
      { cardId: 'monastery-swiftspear', qty: 2 },
      { cardId: 'snapcaster-mage', qty: 1 },
      { cardId: 'chandra-fire-artisan', qty: 1 },
    ],
  },
  {
    id: 'starter-gruul-fury',
    name: 'Gruul Fúria Selvagem',
    subtitle: 'Criaturas grandes com ímpeto, Domri e dano.',
    colors: ['R', 'G'],
    archetypeStyle: 'MIDRANGE',
    difficultyLabel: 'Fácil',
    signatureCardId: 'domri-anarch-of-bolas',
    startingRelicId: 'relic-boss-slayer',
    entries: [
      { cardId: 'forest', qty: 5 },
      { cardId: 'mountain', qty: 5 },
      { cardId: 'llanowar-elves', qty: 3 },
      { cardId: 'goblin-guide', qty: 2 },
      { cardId: 'lightning-bolt', qty: 3 },
      { cardId: 'tarmogoyf', qty: 2 },
      { cardId: 'domri-anarch-of-bolas', qty: 1 },
      { cardId: 'questing-beast-perim', qty: 2 },
      { cardId: 'thragtusk', qty: 1 },
    ],
  },
  {
    id: 'starter-grixis-bolas',
    name: 'Grixis Domínio de Bolas',
    subtitle: 'Três cores, lideradas por Nicol Bolas e Liliana.',
    colors: ['U', 'B', 'R'],
    archetypeStyle: 'CONTROL',
    difficultyLabel: 'Avançado',
    signatureCardId: 'nicol-bolas-dragon-god',
    startingRelicId: 'relic-teferi-hourglass',
    entries: [
      { cardId: 'island', qty: 4 },
      { cardId: 'swamp', qty: 4 },
      { cardId: 'mountain', qty: 2 },
      { cardId: 'brainstorm', qty: 2 },
      { cardId: 'counterspell', qty: 2 },
      { cardId: 'fatal-push', qty: 2 },
      { cardId: 'lightning-bolt', qty: 2 },
      { cardId: 'murderous-rider', qty: 2 },
      { cardId: 'liliana-dreadhorde-general', qty: 1 },
      { cardId: 'nicol-bolas-dragon-god', qty: 1 },
    ],
  },
];

export interface TowerEncounterDef {
  floor: number;
  stratumName: string;
  kind: TowerNodeKind;
  difficulty: DuelDifficulty;
  enemyName: string;
  enemyTitle: string;
  enemyPortraitScryfall: string;
  enemyProfile: AiProfile;
  enemyLifeBonus: number;
  blindName?: string;
  blindDesc?: string;
  rewardCoinsBase: number;
  rewardChipsBase: number;
}

const STRATA = [
  'Salões de Terisiare',
  'Cidadela de Rath',
  'Fosso de Phyrexia',
  'Hedros de Zendikar',
  'Catedral de Innistrad',
  'Praça de Ravnica',
  'Deserto de Amonkhet',
  'Árvore Rompe-Reinos',
  'Mansão de Duskmourn',
  'Trono das Eternidades',
];

const BOSSES_BY_TEN: ReadonlyArray<{
  name: string;
  title: string;
  portrait: string;
  profile: AiProfile;
  blindName: string;
  blindDesc: string;
}> = [
  {
    name: 'Urza, o Artífice',
    title: 'Chefe do andar 10',
    portrait: 'Urza, Lord High Artificer',
    profile: 'CONTROL',
    blindName: 'A Engrenagem',
    blindDesc: 'Segura o ritmo com artefatos.',
  },
  {
    name: 'Volrath, Evincar de Rath',
    title: 'Chefe do andar 20',
    portrait: 'Volrath the Fallen',
    profile: 'AGGRO',
    blindName: 'A Pedra-Fluxo',
    blindDesc: 'Ataca sem parar.',
  },
  {
    name: 'Yawgmoth, Pai das Máquinas',
    title: 'Chefe do andar 30',
    portrait: 'Yawgmoth, Thran Physician',
    profile: 'COMBO',
    blindName: 'A Praga',
    blindDesc: 'Destrói suas melhores criaturas.',
  },
  {
    name: 'Kozilek, o Grande Desastre',
    title: 'Chefe do andar 40',
    portrait: 'Kozilek, Butcher of Truth',
    profile: 'RAMP',
    blindName: 'O Vazio Incolor',
    blindDesc: 'Acelera a mana e baixa criaturas enormes.',
  },
  {
    name: 'Sheoldred, o Apocalipse',
    title: 'Chefe do andar 50',
    portrait: 'Sheoldred, the Apocalypse',
    profile: 'CONTROL',
    blindName: 'O Sussurro',
    blindDesc: 'Tira sua vida um pouco a cada turno.',
  },
  {
    name: 'Emrakul, o Fim Prometido',
    title: 'Chefe do andar 60',
    portrait: 'Emrakul, the Promised End',
    profile: 'COMBO',
    blindName: 'A Lua de Prata',
    blindDesc: 'Encadeia mágicas para virar a mesa de uma vez.',
  },
  {
    name: 'Nicol Bolas, Deus-Dragão',
    title: 'Chefe do andar 70',
    portrait: 'Nicol Bolas, Dragon-God',
    profile: 'CONTROL',
    blindName: 'A Centelha',
    blindDesc: 'Responde a quase tudo que você joga.',
  },
  {
    name: 'Elesh Norn, Mãe das Máquinas',
    title: 'Chefe do andar 80',
    portrait: 'Elesh Norn, Mother of Machines',
    profile: 'CONTROL',
    blindName: 'A Ortodoxia',
    blindDesc: 'Enche a mesa e enfraquece a sua.',
  },
  {
    name: 'Valgavoth, Devorador de Terror',
    title: 'Chefe do andar 90',
    portrait: 'Valgavoth, Terror Eater',
    profile: 'COMBO',
    blindName: 'A Casa Sem Saída',
    blindDesc: 'Joga no nível máximo e não perdoa erros.',
  },
  {
    name: 'Arquiteto da Eternidade',
    title: 'Chefe do andar 100',
    portrait: 'Ugin, the Spirit Dragon',
    profile: 'COMBO',
    blindName: 'O Eclipse Absoluto',
    blindDesc: 'O último teste. Vença para conquistar a torre.',
  },
];

const ELITE_BLINDS = [
  {
    name: 'O Muro',
    desc: 'Aguenta mais pancada que os outros.',
    lifeBonus: 6,
  },
  {
    name: 'A Agulha',
    desc: 'Joga rápido e bate cedo.',
    lifeBonus: 4,
  },
  {
    name: 'O Espelho',
    desc: 'Joga na defesa e responde às suas mágicas.',
    lifeBonus: 5,
  },
];

const NORMAL_GUARDIANS: ReadonlyArray<{
  name: string;
  portrait: string;
  profile: AiProfile;
}> = [
  { name: 'Sentinela de Bronze', portrait: 'Steel Overseer', profile: 'AGGRO' },
  { name: 'Mago da Corrente', portrait: 'Snapcaster Mage', profile: 'CONTROL' },
  { name: 'Batedor de Llanowar', portrait: 'Llanowar Elves', profile: 'RAMP' },
  { name: 'Vampiro do Crepúsculo', portrait: 'Vampire Nighthawk', profile: 'CONTROL' },
  { name: 'Piromante Errante', portrait: 'Monastery Swiftspear', profile: 'AGGRO' },
  { name: 'Juiz Celeste Azorius', portrait: 'Grand Arbiter Augustin IV', profile: 'CONTROL' },
  { name: 'Predador de Yavimaya', portrait: 'Questing Beast', profile: 'RAMP' },
  { name: 'Carrasco da Horda', portrait: 'Dreadhorde Butcher', profile: 'AGGRO' },
];

export function getTowerEncounter(floor: number): TowerEncounterDef {
  const clamped = Math.max(1, Math.min(TOWER_MAX_FLOORS, floor));
  const stratumIdx = Math.min(STRATA.length - 1, Math.floor((clamped - 1) / 10));
  const stratumName = STRATA[stratumIdx];

  const baseDifficulty: DuelDifficulty =
    clamped <= 15
      ? 1
      : clamped <= 30
        ? 2
        : clamped <= 50
          ? 3
          : clamped <= 70
            ? 4
            : clamped <= 89
              ? 5
              : 6;

  if (clamped % 10 === 0) {
    const bossIdx = Math.min(BOSSES_BY_TEN.length - 1, clamped / 10 - 1);
    const boss = BOSSES_BY_TEN[bossIdx];
    const bossDiff = Math.min(6, Math.max(baseDifficulty, bossIdx >= 8 ? 6 : baseDifficulty + 1)) as DuelDifficulty;
    return {
      floor: clamped,
      stratumName,
      kind: 'BOSS',
      difficulty: bossDiff,
      enemyName: boss.name,
      enemyTitle: boss.title,
      enemyPortraitScryfall: boss.portrait,
      enemyProfile: boss.profile,
      enemyLifeBonus: 4 + bossIdx * 2,
      blindName: boss.blindName,
      blindDesc: boss.blindDesc,
      rewardCoinsBase: 45 + stratumIdx * 6,
      rewardChipsBase: 180 + clamped * 5,
    };
  }

  if (clamped % 5 === 0) {
    const blind = ELITE_BLINDS[(clamped / 5) % ELITE_BLINDS.length];
    const guard = NORMAL_GUARDIANS[clamped % NORMAL_GUARDIANS.length];
    return {
      floor: clamped,
      stratumName,
      kind: 'ELITE',
      difficulty: Math.min(6, baseDifficulty + 1) as DuelDifficulty,
      enemyName: `${guard.name} de elite`,
      enemyTitle: `Elite do andar ${clamped}`,
      enemyPortraitScryfall: guard.portrait,
      enemyProfile: guard.profile,
      enemyLifeBonus: blind.lifeBonus,
      blindName: blind.name,
      blindDesc: blind.desc,
      rewardCoinsBase: 30 + stratumIdx * 4,
      rewardChipsBase: 110 + clamped * 3,
    };
  }

  const guard = NORMAL_GUARDIANS[(clamped - 1) % NORMAL_GUARDIANS.length];
  return {
    floor: clamped,
    stratumName,
    kind: 'NORMAL',
    difficulty: baseDifficulty,
    enemyName: guard.name,
    enemyTitle: `Guardião do andar ${clamped}`,
    enemyPortraitScryfall: guard.portrait,
    enemyProfile: guard.profile,
    enemyLifeBonus: Math.floor(stratumIdx / 2),
    rewardCoinsBase: 18 + stratumIdx * 2,
    rewardChipsBase: 60 + clamped * 2,
  };
}

export interface TowerRunState {
  runId: string;
  active: boolean;
  starterName: string;
  floor: number; // 1..100
  hp: number;
  maxHp: number;
  coins: number;
  score: number;
  streak: number;
  phase: TowerPhase;
  deckEntries: DeckEntry[];
  relicIds: string[];
  reviveUsed: boolean;
  draftOptions: string[]; // 3 official cardIds
  draftFreeRerollsLeft: number;
  shopRelicOfferIds: string[]; // 3 relicIds
  shopHealUsed: boolean;
  shopRemoveUsed: boolean;
  activeEventId?: string;
  lastEventMessage?: string;
  /** Extra card choices left when the climb starts above the first floor. */
  bonusDrafts?: number;
  lastRewardSummary?: {
    floorCleared: number;
    chips: number;
    mult: number;
    scoreAdded: number;
    coinsAdded: number;
    interestAdded: number;
    healed: number;
  };
}

export interface TowerMetaRecord {
  bestFloor: number;
  bestScore: number;
  totalRuns: number;
  towersConquered: number;
}

export interface TowerPersistedPayload {
  run: TowerRunState | null;
  meta: TowerMetaRecord;
}

const DEFAULT_META: TowerMetaRecord = {
  bestFloor: 0,
  bestScore: 0,
  totalRuns: 0,
  towersConquered: 0,
};

const BASIC_IDS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);

/**
 * Makes a deck fit for the climb: out go the banned cards, the cards it already has are repeated
 * (4 copies at most, 2 of a legend) and basics follow its colours, up to 40 cards.
 */
export function fitTowerDeck(entries: ReadonlyArray<DeckEntry>): DeckEntry[] {
  const total = entries.reduce((sum, e) => sum + e.qty, 0);
  const legal = entries.every((e) => isCardLegalInFormat(e.cardId, 'LEGACY') && (BASIC_IDS.has(e.cardId) || e.qty <= 4));
  if (legal && total >= TOWER_MIN_DECK) return entries.map((e) => ({ ...e }));

  const kept = entries
    .filter((e) => !BASIC_IDS.has(e.cardId) && CARDS_BY_ID.has(e.cardId) && isCardLegalInFormat(e.cardId, 'LEGACY'))
    .map((e) => ({ ...e, qty: Math.min(4, e.qty) }));
  const spells = kept
    .filter((e) => CARDS_BY_ID.get(e.cardId)?.type !== 'LAND')
    .sort((a, b) => (CARDS_BY_ID.get(a.cardId)?.cmc ?? 0) - (CARDS_BY_ID.get(b.cardId)?.cmc ?? 0));
  const count = (list: DeckEntry[]) => list.reduce((sum, e) => sum + e.qty, 0);
  for (let added = true; added && count(spells) < TOWER_SPELLS; ) {
    added = false;
    for (const entry of spells) {
      if (count(spells) >= TOWER_SPELLS) break;
      if (entry.qty >= (isLegendaryCardId(entry.cardId) ? 2 : 4)) continue;
      entry.qty += 1;
      added = true;
    }
  }
  const { pips } = getDeckShape(kept);
  const had = entries.filter((e) => BASIC_IDS.has(e.cardId)).reduce((sum, e) => sum + e.qty, 0);
  const others = count(kept);
  const basics = Math.max(TOWER_MIN_DECK - others, others >= TOWER_MIN_DECK - 16 ? had : 0);
  const fallback = COLOR_KEYS.find((color) => pips[color] > 0) ?? 'W';
  return [...splitBasicLands(pips, basics, fallback), ...kept];
}

export function loadTowerState(): TowerPersistedPayload {
  if (typeof window === 'undefined') {
    return { run: null, meta: { ...DEFAULT_META } };
  }
  try {
    const raw = window.localStorage.getItem(TOWER_STORAGE_KEY);
    if (!raw) return { run: null, meta: { ...DEFAULT_META } };
    const parsed = JSON.parse(raw) as Partial<TowerPersistedPayload>;
    return {
      run: parsed.run ? { ...parsed.run, deckEntries: fitTowerDeck(parsed.run.deckEntries ?? []) } : null,
      meta: {
        bestFloor: Number(parsed.meta?.bestFloor ?? 0),
        bestScore: Number(parsed.meta?.bestScore ?? 0),
        totalRuns: Number(parsed.meta?.totalRuns ?? 0),
        towersConquered: Number(parsed.meta?.towersConquered ?? 0),
      },
    };
  } catch {
    return { run: null, meta: { ...DEFAULT_META } };
  }
}

export function saveTowerState(payload: TowerPersistedPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOWER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function computeRelicTotals(relicIds: string[]) {
  let mult = 1.0;
  let chipsBonus = 0;
  let goldMult = 1.0;
  let healOnWin = 0;
  let freeRerolls = 0;
  let duplicateDraft = false;
  let hasRevive = false;
  let bossExtraHp = 0;

  for (const id of relicIds) {
    const r = TOWER_RELICS_BY_ID.get(id);
    if (!r) continue;
    if (r.multBonus) mult += r.multBonus;
    if (r.chipsBonus) chipsBonus += r.chipsBonus;
    if (r.goldMult) goldMult += r.goldMult;
    if (r.healOnWin) healOnWin += r.healOnWin;
    if (r.freeRerolls) freeRerolls += r.freeRerolls;
    if (r.duplicateDraft) duplicateDraft = true;
    if (r.reviveOnce) hasRevive = true;
    if (r.bossExtraHp) bossExtraHp += r.bossExtraHp;
  }

  return {
    mult: Math.round(mult * 100) / 100,
    chipsBonus,
    goldMult,
    healOnWin,
    freeRerolls,
    duplicateDraft,
    hasRevive,
    bossExtraHp,
  };
}

const shuffle = <T,>(list: ReadonlyArray<T>): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Colours the deck can really cast, read from its basic lands. */
export function getTowerDeckColors(entries: ReadonlyArray<DeckEntry>): ColorKey[] {
  const { sources } = getDeckShape(entries);
  return COLOR_KEYS.filter((color) => sources[color] > 0);
}

/** Two choices fit the deck's colours; the last one is open, for whoever wants to branch out. */
export function rollDraftCards(count = 3, colors: ReadonlyArray<ColorKey> = []): string[] {
  const pool = shuffle(
    ALL_CARDS.filter((c) => c.type !== 'LAND' && isCardLegalInFormat(c.id, 'LEGACY') && isCardGloballySupported(c))
  );
  if (colors.length === 0) return pool.slice(0, count).map((c) => c.id);
  const fits = pool.filter((c) => c.colors.every((color) => color === 'C' || colors.includes(color)));
  const picked = fits.slice(0, count - 1);
  const open = pool.find((c) => !picked.includes(c));
  return shuffle(open ? [...picked, open] : picked).map((c) => c.id);
}

export function rollShopRelics(ownedRelicIds: string[], count = 3, reviveUsed = false): string[] {
  const pool = TOWER_RELICS.filter(
    (r) => !ownedRelicIds.includes(r.id) && !(reviveUsed && r.reviveOnce)
  );
  return shuffle(pool).slice(0, count).map((r) => r.id);
}

/** Highest floor the player may start from: right after the last boss they have beaten. */
export function getTowerCheckpoints(meta: TowerMetaRecord): number[] {
  const bosses = Math.min(9, Math.floor(meta.bestFloor / 10));
  return Array.from({ length: bosses + 1 }, (_, i) => i * 10 + 1);
}

/** What a climb that skips floors starts with, to make up for the wins it did not have. */
export function getTowerHeadStart(startFloor: number) {
  const bosses = Math.floor((startFloor - 1) / 10);
  return { coins: bosses * 60, picks: Math.min(12, bosses * 3), hp: bosses * 2 };
}

function buildRun(name: string, entries: DeckEntry[], relicId: string, startFloor: number): TowerRunState {
  const relic = TOWER_RELICS_BY_ID.get(relicId);
  const head = getTowerHeadStart(startFloor);
  const maxHp = 20 + (relic?.extraMaxHp ?? 0) + head.hp;
  const skipping = startFloor > 1;
  return {
    runId: `tower_${Date.now().toString(36)}`,
    active: true,
    starterName: name,
    // A climb that starts higher opens in the shop of the floor below.
    floor: skipping ? startFloor - 1 : 1,
    hp: maxHp,
    maxHp,
    coins: 25 + head.coins,
    score: 0,
    streak: 0,
    phase: skipping ? 'DRAFT' : 'READY',
    deckEntries: fitTowerDeck(entries),
    relicIds: [relicId],
    reviveUsed: false,
    draftOptions: skipping ? rollDraftCards(3, getTowerDeckColors(entries)) : [],
    draftFreeRerollsLeft: 0,
    bonusDrafts: skipping ? head.picks - 1 : 0,
    shopRelicOfferIds: skipping ? rollShopRelics([relicId], 3) : [],
    shopHealUsed: false,
    shopRemoveUsed: false,
  };
}

function beginRun(run: TowerRunState, meta: TowerMetaRecord): TowerPersistedPayload {
  const next = { run, meta: { ...meta, totalRuns: meta.totalRuns + 1 } };
  saveTowerState(next);
  return next;
}

const legalStart = (floor: number, meta: TowerMetaRecord) =>
  getTowerCheckpoints(meta).includes(floor) ? floor : 1;

export function startNewTowerRun(starterId: string, startFloor = 1): TowerPersistedPayload {
  const { meta } = loadTowerState();
  const starter = TOWER_STARTERS.find((s) => s.id === starterId) ?? TOWER_STARTERS[0];
  return beginRun(
    buildRun(starter.name, starter.entries, starter.startingRelicId, legalStart(startFloor, meta)),
    meta
  );
}

/** Climbs with one of the player's own decks and a relic of their choice. */
export function startNewTowerRunWithCustomDeck(
  deckName: string,
  entries: Array<{ cardId: string; qty: number }>,
  startingRelicId?: string,
  startFloor = 1
): TowerPersistedPayload {
  const { meta } = loadTowerState();
  const valid = entries.filter((e) => e.qty > 0 && CARDS_BY_ID.has(e.cardId));
  if (valid.length === 0) return startNewTowerRun(TOWER_STARTERS[0].id, startFloor);
  const relicId =
    startingRelicId && TOWER_RELICS_BY_ID.has(startingRelicId)
      ? startingRelicId
      : TOWER_STARTERS[0].startingRelicId;
  return beginRun(buildRun(deckName, valid, relicId, legalStart(startFloor, meta)), meta);
}

/** Relics a player's own deck may start with: the simple ones, not the rare finds. */
export const TOWER_OWN_DECK_RELICS = TOWER_RELICS.filter(
  (r) => r.rarity === 'COMMON' || r.rarity === 'UNCOMMON'
);

export function recordTowerFloorVictory(
  remainingHp: number
): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || !prev.run.active) return prev;

  const run = { ...prev.run };
  const enc = getTowerEncounter(run.floor);
  const totals = computeRelicTotals(run.relicIds);

  const chips = enc.rewardChipsBase + totals.chipsBonus + run.streak * 15;
  const mult = Math.round((totals.mult + (enc.kind === 'BOSS' ? 0.5 : enc.kind === 'ELITE' ? 0.25 : 0)) * 100) / 100;
  const scoreAdded = Math.round(chips * mult);
  const interestAdded = Math.min(15, Math.floor(run.coins / 25) * 3);
  const coinsAdded = Math.round(enc.rewardCoinsBase * totals.goldMult) + interestAdded;

  const healed = totals.healOnWin + (enc.kind === 'BOSS' ? 6 : 2);
  const nextHp = Math.min(run.maxHp, Math.max(1, remainingHp) + healed);

  const isConquered = run.floor >= TOWER_MAX_FLOORS;
  const newScore = run.score + scoreAdded;

  const updatedRun: TowerRunState = {
    ...run,
    hp: nextHp,
    coins: run.coins + coinsAdded,
    score: newScore,
    streak: run.streak + 1,
    phase: isConquered ? 'VICTORY' : 'DRAFT',
    active: !isConquered,
    draftOptions: isConquered ? [] : rollDraftCards(3, getTowerDeckColors(run.deckEntries)),
    draftFreeRerollsLeft: totals.freeRerolls,
    shopRelicOfferIds: isConquered ? [] : rollShopRelics(run.relicIds, 3, run.reviveUsed),
    shopHealUsed: false,
    shopRemoveUsed: false,
    lastRewardSummary: {
      floorCleared: run.floor,
      chips,
      mult,
      scoreAdded,
      coinsAdded,
      interestAdded,
      healed,
    },
  };

  const next: TowerPersistedPayload = {
    run: updatedRun,
    meta: {
      bestFloor: Math.max(prev.meta.bestFloor, run.floor),
      bestScore: Math.max(prev.meta.bestScore, newScore),
      totalRuns: prev.meta.totalRuns,
      towersConquered: prev.meta.towersConquered + (isConquered ? 1 : 0),
    },
  };
  saveTowerState(next);
  return next;
}

export function recordTowerFloorDefeat(): {
  payload: TowerPersistedPayload;
  revivedByHourglass: boolean;
} {
  const prev = loadTowerState();
  if (!prev.run || !prev.run.active) {
    return { payload: prev, revivedByHourglass: false };
  }

  const totals = computeRelicTotals(prev.run.relicIds);
  if (totals.hasRevive && !prev.run.reviveUsed) {
    const revivedRun: TowerRunState = {
      ...prev.run,
      hp: Math.max(10, Math.ceil(prev.run.maxHp * 0.5)),
      reviveUsed: true,
      phase: 'READY',
      lastEventMessage: 'A Ampulheta de Teferi quebrou e trouxe você de volta. Ela não funciona de novo nesta escalada.',
    };
    const next = { ...prev, run: revivedRun };
    saveTowerState(next);
    return { payload: next, revivedByHourglass: true };
  }

  const endedRun: TowerRunState = {
    ...prev.run,
    hp: 0,
    active: false,
    phase: 'DEFEAT',
  };
  const next: TowerPersistedPayload = {
    run: endedRun,
    meta: {
      ...prev.meta,
      bestFloor: Math.max(prev.meta.bestFloor, prev.run.floor - 1),
      bestScore: Math.max(prev.meta.bestScore, prev.run.score),
    },
  };
  saveTowerState(next);
  return { payload: next, revivedByHourglass: false };
}

/** The next free choice when the climb still owes some, otherwise the shop. */
function afterDraft(run: TowerRunState, deckEntries: DeckEntry[]): Partial<TowerRunState> {
  const left = run.bonusDrafts ?? 0;
  return left > 0
    ? {
        deckEntries,
        bonusDrafts: left - 1,
        draftOptions: rollDraftCards(3, getTowerDeckColors(deckEntries)),
      }
    : { deckEntries, phase: 'SHOP' };
}

/** Equips a relic, including what it does to the life total. */
function withRelic(run: TowerRunState, relicId: string): TowerRunState {
  const extraHp = TOWER_RELICS_BY_ID.get(relicId)?.extraMaxHp ?? 0;
  return {
    ...run,
    relicIds: [...run.relicIds, relicId],
    maxHp: run.maxHp + extraHp,
    hp: run.hp + extraHp,
  };
}

export const getTowerRelicSaleValue = (relicId: string): number =>
  Math.floor((TOWER_RELICS_BY_ID.get(relicId)?.cost ?? 0) / 2);

/** Half the price back, and the slot is free again. */
export function sellTowerRelic(relicId: string): TowerPersistedPayload {
  const prev = loadTowerState();
  const run = prev.run;
  if (!run || !run.active || !run.relicIds.includes(relicId)) return prev;
  const extraHp = TOWER_RELICS_BY_ID.get(relicId)?.extraMaxHp ?? 0;
  const maxHp = run.maxHp - extraHp;
  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...run,
      relicIds: run.relicIds.filter((id) => id !== relicId),
      coins: run.coins + getTowerRelicSaleValue(relicId),
      maxHp,
      hp: Math.max(1, Math.min(maxHp, run.hp)),
    },
  };
  saveTowerState(next);
  return next;
}

export function pickTowerDraftCard(cardId: string): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'DRAFT') return prev;
  if (!CARDS_BY_ID.has(cardId)) return prev;

  const totals = computeRelicTotals(prev.run.relicIds);
  const addQty = totals.duplicateDraft ? 2 : 1;
  const existing = prev.run.deckEntries.find((e) => e.cardId === cardId);
  const nextEntries = existing
    ? prev.run.deckEntries.map((e) =>
        e.cardId === cardId ? { ...e, qty: Math.min(4, e.qty + addQty) } : e
      )
    : [...prev.run.deckEntries, { cardId, qty: addQty }];

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      ...afterDraft(prev.run, nextEntries),
    },
  };
  saveTowerState(next);
  return next;
}

export function skipTowerDraft(): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'DRAFT') return prev;
  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      ...afterDraft(prev.run, prev.run.deckEntries),
      coins: prev.run.coins + 15,
    },
  };
  saveTowerState(next);
  return next;
}

export function rerollTowerDraft(): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'DRAFT') return prev;
  const useFree = prev.run.draftFreeRerollsLeft > 0;
  if (!useFree && prev.run.coins < 12) return prev;

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      coins: useFree ? prev.run.coins : prev.run.coins - 12,
      draftFreeRerollsLeft: useFree
        ? prev.run.draftFreeRerollsLeft - 1
        : prev.run.draftFreeRerollsLeft,
      draftOptions: rollDraftCards(3, getTowerDeckColors(prev.run.deckEntries)),
    },
  };
  saveTowerState(next);
  return next;
}

export function buyTowerShopRelic(relicId: string): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'SHOP') return prev;
  const relic = TOWER_RELICS_BY_ID.get(relicId);
  if (!relic) return prev;
  if (prev.run.relicIds.length >= TOWER_MAX_RELICS) return prev;
  if (prev.run.relicIds.includes(relicId)) return prev;
  if (prev.run.coins < relic.cost) return prev;

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...withRelic(prev.run, relicId),
      coins: prev.run.coins - relic.cost,
      shopRelicOfferIds: prev.run.shopRelicOfferIds.filter((id) => id !== relicId),
    },
  };
  saveTowerState(next);
  return next;
}

export function buyTowerHealPotion(): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'SHOP' || prev.run.shopHealUsed) return prev;
  if (prev.run.coins < 20 || prev.run.hp >= prev.run.maxHp) return prev;

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      coins: prev.run.coins - 20,
      hp: Math.min(prev.run.maxHp, prev.run.hp + 8),
      shopHealUsed: true,
    },
  };
  saveTowerState(next);
  return next;
}

export function removeCardFromTowerDeck(cardId: string): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'SHOP' || prev.run.shopRemoveUsed) return prev;
  if (prev.run.coins < 25) return prev;
  const totalCards = prev.run.deckEntries.reduce((s, e) => s + e.qty, 0);
  if (totalCards <= TOWER_MIN_DECK) return prev;

  const nextEntries = prev.run.deckEntries
    .map((e) => (e.cardId === cardId ? { ...e, qty: e.qty - 1 } : e))
    .filter((e) => e.qty > 0);

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      coins: prev.run.coins - 25,
      deckEntries: nextEntries,
      shopRemoveUsed: true,
    },
  };
  saveTowerState(next);
  return next;
}

export function advanceToNextTowerFloor(): TowerPersistedPayload {
  const prev = loadTowerState();
  if (!prev.run || prev.run.phase !== 'SHOP') return prev;
  const nextFloor = Math.min(TOWER_MAX_FLOORS, prev.run.floor + 1);
  // Every even floor (2, 4, 6...) triggers a Slay-the-Spire style Event Room before battle!
  if (nextFloor < TOWER_MAX_FLOORS && prev.run.floor % 2 === 1) {
    const evt = TOWER_EVENTS[Math.floor(Math.random() * TOWER_EVENTS.length)];
    const next: TowerPersistedPayload = {
      ...prev,
      run: {
        ...prev.run,
        floor: nextFloor,
        phase: 'EVENT',
        activeEventId: evt.id,
        lastEventMessage: undefined,
      },
    };
    saveTowerState(next);
    return next;
  }

  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      floor: nextFloor,
      phase: 'READY',
      activeEventId: undefined,
      lastEventMessage: undefined,
    },
  };
  saveTowerState(next);
  return next;
}

export interface TowerEventOption {
  label: string;
  detail: string;
  /** Why the choice cannot be taken right now. */
  blocked?: string;
}

const ALTAR_PRICE = 5;
const BET_PRICE = 20;

/** Card the forge would copy: the strongest one with room for another copy. */
function getForgeTarget(run: TowerRunState): CardDef | undefined {
  return run.deckEntries
    .filter((e) => e.qty < 4)
    .map((e) => CARDS_BY_ID.get(e.cardId))
    .filter((c): c is CardDef => Boolean(c) && c!.type !== 'LAND')
    .sort((a, b) => getCardPower(b) - getCardPower(a))[0];
}

/** Both choices of the current room, already checked against the climb. */
export function getTowerEventOptions(run: TowerRunState): { A: TowerEventOption; B: TowerEventOption } | null {
  const slotsFull = run.relicIds.length >= TOWER_MAX_RELICS ? 'Seus espaços de relíquia estão cheios. Venda uma antes.' : undefined;
  switch (run.activeEventId) {
    case 'evt-aether-campfire': {
      const target = getForgeTarget(run);
      return {
        A: {
          label: 'Descansar',
          detail: `Recupera ${Math.min(10, run.maxHp - run.hp)} de vida.`,
          blocked: run.hp >= run.maxHp ? 'Sua vida já está cheia.' : undefined,
        },
        B: {
          label: 'Copiar uma carta',
          detail: target ? `Mais uma cópia de ${target.name} no deck.` : 'Mais uma cópia da sua melhor carta.',
          blocked: target ? undefined : 'Todas as cartas já têm quatro cópias.',
        },
      };
    }
    case 'evt-blood-altar':
      return {
        A: {
          label: 'Aceitar o pacto',
          detail: `Perde ${ALTAR_PRICE} de vida e ganha uma relíquia sorteada.`,
          blocked: slotsFull ?? (run.hp <= ALTAR_PRICE + 1 ? 'Você não tem vida para pagar.' : undefined),
        },
        B: { label: 'Seguir em frente', detail: 'Recolhe 25 moedas do chão.' },
      };
    case 'evt-prismatic-spring':
      return {
        A: { label: 'Beber da fonte', detail: 'Aumenta a vida máxima em 4 e cura 4.' },
        B: { label: 'Colher os cristais', detail: 'Ganha 45 moedas e 200 pontos.' },
      };
    case 'evt-gambler-vault':
      return {
        A: {
          label: `Apostar ${BET_PRICE} moedas`,
          detail: '65% de chance de ganhar uma relíquia. Se perder, ganha 250 pontos.',
          blocked: slotsFull ?? (run.coins < BET_PRICE ? 'Faltam moedas para a aposta.' : undefined),
        },
        B: { label: 'Recusar', detail: 'O mercador respeita e deixa 15 moedas.' },
      };
    default:
      return null;
  }
}

export function resolveTowerEventChoice(choice: 'A' | 'B'): TowerPersistedPayload {
  const prev = loadTowerState();
  const run = prev.run;
  if (!run || run.phase !== 'EVENT') return prev;
  const options = getTowerEventOptions(run);
  // A choice that cannot be paid leaves the room open instead of turning into the other one.
  if (options?.[choice].blocked) return prev;

  let next: TowerRunState = { ...run, phase: 'READY', activeEventId: undefined };
  const say = (message: string) => {
    next.lastEventMessage = message;
  };
  const gainRelic = (): string | undefined => {
    const id = rollShopRelics(run.relicIds, 1, run.reviveUsed)[0];
    if (!id) return undefined;
    next = withRelic(next, id);
    return TOWER_RELICS_BY_ID.get(id)?.name;
  };

  switch (`${run.activeEventId}:${choice}`) {
    case 'evt-aether-campfire:A':
      next.hp = Math.min(run.maxHp, run.hp + 10);
      say(`Você descansou e recuperou ${next.hp - run.hp} de vida.`);
      break;
    case 'evt-aether-campfire:B': {
      const target = getForgeTarget(run);
      if (target) {
        next.deckEntries = run.deckEntries.map((e) => (e.cardId === target.id ? { ...e, qty: e.qty + 1 } : e));
        say(`${target.name} ganhou mais uma cópia no deck.`);
      }
      break;
    }
    case 'evt-blood-altar:A': {
      next.hp = run.hp - ALTAR_PRICE;
      const name = gainRelic();
      say(`Pacto selado. Relíquia recebida: ${name}.`);
      break;
    }
    case 'evt-blood-altar:B':
      next.coins += 25;
      say('Você passou direto e recolheu 25 moedas.');
      break;
    case 'evt-prismatic-spring:A':
      next.maxHp += 4;
      next.hp = run.hp + 4;
      say('Vida máxima aumentada em 4.');
      break;
    case 'evt-prismatic-spring:B':
      next.coins += 45;
      next.score += 200;
      say('Você colheu 45 moedas e 200 pontos.');
      break;
    case 'evt-gambler-vault:A': {
      next.coins -= BET_PRICE;
      const name = Math.random() < 0.65 ? gainRelic() : undefined;
      if (!name) next.score += 250;
      say(name ? `Você ganhou a aposta. Relíquia recebida: ${name}.` : 'Você perdeu a aposta, mas levou 250 pontos.');
      break;
    }
    case 'evt-gambler-vault:B':
      next.coins += 15;
      say('Você recusou e levou 15 moedas.');
      break;
    default:
      break;
  }

  const payload = { ...prev, run: next };
  saveTowerState(payload);
  return payload;
}

export function abandonTowerRun(): TowerPersistedPayload {
  const prev = loadTowerState();
  const next: TowerPersistedPayload = {
    ...prev,
    run: null,
  };
  saveTowerState(next);
  return next;
}
