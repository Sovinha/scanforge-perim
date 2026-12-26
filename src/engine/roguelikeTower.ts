import type { DuelDifficulty } from './arenaDuel';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { isOfficialMtgCard } from './scryfallArt';
import type { AiProfile, DeckEntry, ManaColor } from './types';

export const TOWER_MAX_FLOORS = 100;
export const TOWER_MAX_RELICS = 5;
const TOWER_STORAGE_KEY = 'scanforge-tower-run-v1';

export type TowerNodeKind = 'NORMAL' | 'ELITE' | 'BOSS';
export type TowerPhase = 'READY' | 'DRAFT' | 'SHOP' | 'EVENT' | 'VICTORY' | 'DEFEAT';

export interface TowerEventDef {
  id: string;
  icon: string;
  title: string;
  description: string;
  choiceALabel: string;
  choiceADesc: string;
  choiceBLabel: string;
  choiceBDesc: string;
}

export const TOWER_EVENTS: ReadonlyArray<TowerEventDef> = [
  {
    id: 'evt-aether-campfire',
    icon: '🔥',
    title: 'Fogueira do Aether',
    description:
      'Um braseiro arcano brilha entre os andares. Você pode recuperar suas forças ou duplicar sua carta mais forte na Forja Prismática.',
    choiceALabel: 'Descansar (+10 HP)',
    choiceADesc: 'Restaura até 10 pontos de vida da Torre imediatamente.',
    choiceBLabel: 'Forja Prismática (+1 Cópia)',
    choiceBDesc: 'Duplica sua carta mais valiosa do Deck da Torre!',
  },
  {
    id: 'evt-blood-altar',
    icon: '🩸',
    title: 'Altar do Pacto Sombrio',
    description:
      'Uma estátua phyrexiana oferece um Coringa de poder em troca de sangue vital.',
    choiceALabel: 'Selar Pacto (-5 HP → +1 Relíquia)',
    choiceADesc: 'Pague 5 HP (se tiver > 6 HP) para receber 1 Relíquia aleatória grátis!',
    choiceBLabel: 'Ignorar Altar (+25 Moedas)',
    choiceBDesc: 'Segue em segurança e recolhe 25 Moedas da Torre.',
  },
  {
    id: 'evt-prismatic-spring',
    icon: '✨',
    title: 'Fonte Prismática',
    description:
      'Águas luminosas de cinco cores correm por um santuário antigo.',
    choiceALabel: 'Beber da Fonte (+4 HP Máx)',
    choiceADesc: 'Aumenta seu HP máximo em +4 permanentemente na run e cura +4 HP.',
    choiceBLabel: 'Colher Cristais (+45 Moedas · +200 pts)',
    choiceBDesc: 'Converte a energia em Moedas da Torre e Pontuação Balatro.',
  },
  {
    id: 'evt-gambler-vault',
    icon: '🎲',
    title: 'Roleta do Mercador',
    description:
      'Um mercador encapuzado propõe uma aposta rápida estilo Balatro antes do próximo andar.',
    choiceALabel: 'Apostar 20 Moedas (Relíquia ou +250 pts)',
    choiceADesc: '65% chance de ganhar 1 Relíquia grátis; senão ganha +250 Pontos.',
    choiceBLabel: 'Recusar (+15 Moedas)',
    choiceBDesc: 'Guarda suas moedas e leva +15 de bônus de cautela.',
  },
];

export const TOWER_EVENTS_BY_ID = new Map(TOWER_EVENTS.map((e) => [e.id, e]));

export interface TowerRelicDef {
  id: string;
  name: string;
  rarity: 'COMMON' | 'UNCOMMON' | 'RARE' | 'LEGENDARY';
  cost: number;
  icon: string;
  accent: string;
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
    name: 'Lente Prismática ×1.5',
    rarity: 'UNCOMMON',
    cost: 45,
    icon: '💎',
    accent: 'border-amber-400/70 bg-amber-950/50 text-amber-200',
    shortTag: '+0.5× MULT',
    description: 'Adiciona +0.5× ao Multiplicador de Pontos e +20% Moedas da Torre por andar.',
    multBonus: 0.5,
    goldMult: 0.2,
  },
  {
    id: 'relic-mox-multiplier',
    name: 'Mox Multiplicador ×2.0',
    rarity: 'LEGENDARY',
    cost: 90,
    icon: '👑',
    accent: 'border-orange-400/80 bg-orange-950/60 text-orange-200',
    shortTag: '+1.0× MULT',
    description: 'Adiciona +1.0× ao Multiplicador de Pontos e +60 Chips por andar vencido.',
    multBonus: 1.0,
    chipsBonus: 60,
  },
  {
    id: 'relic-vampire-seal',
    name: 'Selo do Vampiro',
    rarity: 'COMMON',
    cost: 35,
    icon: '🩸',
    accent: 'border-rose-400/70 bg-rose-950/50 text-rose-200',
    shortTag: '+4 HP/VITÓRIA',
    description: 'Recupera +4 HP da Torre automaticamente após vencer cada andar.',
    healOnWin: 4,
    chipsBonus: 20,
  },
  {
    id: 'relic-arcanist-chalice',
    name: 'Cálice do Arcanista',
    rarity: 'COMMON',
    cost: 35,
    icon: '🔮',
    accent: 'border-sky-400/70 bg-sky-950/50 text-sky-200',
    shortTag: '+1 REROLL GRÁTIS',
    description: 'Concede +1 Reroll gratuito em todo Draft de cartas após cada batalha.',
    freeRerolls: 1,
    chipsBonus: 25,
  },
  {
    id: 'relic-greedy-pact',
    name: 'Pacto do Mercador',
    rarity: 'UNCOMMON',
    cost: 40,
    icon: '🪙',
    accent: 'border-yellow-400/70 bg-yellow-950/50 text-yellow-200',
    shortTag: '+45% MOEDAS',
    description: 'Ganha +45% mais Moedas da Torre em todos os andares para dominar a Loja.',
    goldMult: 0.45,
    multBonus: 0.25,
  },
  {
    id: 'relic-mirror-draft',
    name: 'Espelho de Kiki-Jiki',
    rarity: 'RARE',
    cost: 70,
    icon: '🪞',
    accent: 'border-fuchsia-400/70 bg-fuchsia-950/50 text-fuchsia-200',
    shortTag: '2× CARTA DRAFT',
    description: 'Toda carta escolhida no Draft entra em 2 cópias no seu deck da Torre!',
    duplicateDraft: true,
    multBonus: 0.35,
  },
  {
    id: 'relic-teferi-hourglass',
    name: 'Ampulheta de Teferi',
    rarity: 'LEGENDARY',
    cost: 85,
    icon: '⏳',
    accent: 'border-cyan-400/80 bg-cyan-950/60 text-cyan-200',
    shortTag: 'REVIVER 1×',
    description: 'Evita a derrota na Torre 1 vez por run, restaurando 50% do seu HP máximo!',
    reviveOnce: true,
    chipsBonus: 40,
  },
  {
    id: 'relic-aegis-heart',
    name: 'Coração de Égide',
    rarity: 'UNCOMMON',
    cost: 45,
    icon: '🛡️',
    accent: 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200',
    shortTag: '+6 HP MÁX',
    description: 'Aumenta o HP máximo da Torre em +6 e cura +6 HP imediatamente ao equipar.',
    extraMaxHp: 6,
    chipsBonus: 30,
  },
  {
    id: 'relic-boss-slayer',
    name: 'Coroa Mata-Chefes',
    rarity: 'RARE',
    cost: 65,
    icon: '⚔️',
    accent: 'border-red-400/75 bg-red-950/55 text-red-200',
    shortTag: '+8 HP VS CHEFE',
    description: 'Inicia batalhas contra Elites e Chefes (andares 5/10) com +8 HP bônus e +0.6× Mult.',
    bossExtraHp: 8,
    multBonus: 0.6,
  },
  {
    id: 'relic-urza-forge',
    name: 'Forja de Urza',
    rarity: 'RARE',
    cost: 60,
    icon: '⚙️',
    accent: 'border-slate-300/70 bg-slate-900/70 text-slate-100',
    shortTag: '+80 CHIPS',
    description: 'Concede +80 Chips base em cada vitória e +0.3× Mult para disparar sua pontuação.',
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
  accent: string;
  startingRelicId: string;
  entries: DeckEntry[];
}

export const TOWER_STARTERS: ReadonlyArray<TowerStarterDef> = [
  {
    id: 'starter-boros-blitz',
    name: 'Boros Relâmpago',
    subtitle: 'Aggro veloz com dano direto e anjos de finalização.',
    colors: ['R', 'W'],
    archetypeStyle: 'AGGRO',
    difficultyLabel: 'Fácil',
    signatureCardId: 'serra-angel',
    accent: 'border-rose-400/60 from-rose-950/70 to-amber-950/60',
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
      { cardId: 'sol-ring', qty: 1 },
    ],
  },
  {
    id: 'starter-dimir-control',
    name: 'Dimir Pilha & Sombra',
    subtitle: 'Controle tático com Counterspell, remoções e vampiros.',
    colors: ['U', 'B'],
    archetypeStyle: 'CONTROL',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'snapcaster-mage',
    accent: 'border-sky-400/60 from-sky-950/70 to-purple-950/60',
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
      { cardId: 'sol-ring', qty: 1 },
    ],
  },
  {
    id: 'starter-golgari-swarm',
    name: 'Golgari Enxame',
    subtitle: 'Ramp verde + criaturas gigantes e drenagem de vida.',
    colors: ['G', 'B'],
    archetypeStyle: 'RAMP',
    difficultyLabel: 'Fácil',
    signatureCardId: 'questing-beast-perim',
    accent: 'border-emerald-400/60 from-emerald-950/70 to-slate-950/60',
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
      { cardId: 'sol-ring', qty: 1 },
    ],
  },
  {
    id: 'starter-esper-artifacts',
    name: 'Esper Forja de Aço',
    subtitle: 'Sinergia de artefatos com mana explosiva e proteção.',
    colors: ['W', 'U', 'C'],
    archetypeStyle: 'ARTEFATOS',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'wurmcoil-engine-perim',
    accent: 'border-amber-400/60 from-slate-900/80 to-sky-950/60',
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
      { cardId: 'sol-ring', qty: 1 },
      { cardId: 'wurmcoil-engine-perim', qty: 1 },
    ],
  },
  {
    id: 'starter-monored-burn',
    name: 'Mono-Red Queimada',
    subtitle: 'Explosão pura de dano direto, Prowess e pressão no Turno 1.',
    colors: ['R'],
    archetypeStyle: 'BURN',
    difficultyLabel: 'Fácil',
    signatureCardId: 'monastery-swiftspear',
    accent: 'border-orange-500/65 from-red-950/80 to-orange-950/60',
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
    name: 'Mono-Blue Tempo',
    subtitle: 'Ameaças evasivas baratas protegidas por anulações e compras.',
    colors: ['U'],
    archetypeStyle: 'TEMPO',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'jace-wielder-of-mysteries',
    accent: 'border-cyan-400/60 from-sky-950/80 to-indigo-950/60',
    startingRelicId: 'relic-arcanist-chalice',
    entries: [
      { cardId: 'island', qty: 10 },
      { cardId: 'brainstorm', qty: 3 },
      { cardId: 'opt', qty: 2 },
      { cardId: 'counterspell', qty: 3 },
      { cardId: 'ledger-shredder', qty: 2 },
      { cardId: 'snapcaster-mage', qty: 2 },
      { cardId: 'jace-wielder-of-mysteries', qty: 1 },
      { cardId: 'sol-ring', qty: 1 },
    ],
  },
  {
    id: 'starter-monogreen-stompy',
    name: 'Mono-Green Stompy',
    subtitle: 'Aceleração com Elfos e feras colossais com Atropelar.',
    colors: ['G'],
    archetypeStyle: 'RAMP',
    difficultyLabel: 'Fácil',
    signatureCardId: 'craterhoof-behemoth',
    accent: 'border-lime-400/60 from-emerald-950/80 to-lime-950/50',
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
    name: 'Mono-White Vanguarda',
    subtitle: 'Soldados disciplinados, Thalia, exílio cirúrgico e Anjos.',
    colors: ['W'],
    archetypeStyle: 'AGGRO',
    difficultyLabel: 'Fácil',
    signatureCardId: 'baneslayer-angel',
    accent: 'border-amber-200/60 from-amber-950/65 to-slate-900/75',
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
    name: 'Mono-Black Dreno',
    subtitle: 'Descarte implacável, remoções pretas, Vampiros e Sheoldred.',
    colors: ['B'],
    archetypeStyle: 'MIDRANGE',
    difficultyLabel: 'Intermediário',
    signatureCardId: 'sheoldred-apocalypse',
    accent: 'border-purple-400/65 from-purple-950/80 to-zinc-950/80',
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
    subtitle: 'Combo de instantâneas, compras, Burn e Chandra Artesã do Fogo.',
    colors: ['U', 'R'],
    archetypeStyle: 'SPELLSLINGER',
    difficultyLabel: 'Avançado',
    signatureCardId: 'chandra-fire-artisan',
    accent: 'border-indigo-400/65 from-blue-950/75 to-rose-950/65',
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
    subtitle: 'Curva explosiva de criaturas grandes com Ímpeto, Domri e dano.',
    colors: ['R', 'G'],
    archetypeStyle: 'MIDRANGE',
    difficultyLabel: 'Fácil',
    signatureCardId: 'domri-anarch-of-bolas',
    accent: 'border-amber-500/65 from-orange-950/75 to-emerald-950/65',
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
    subtitle: 'Controle supremo de 3 cores liderado por Nicol Bolas e Liliana.',
    colors: ['U', 'B', 'R'],
    archetypeStyle: 'CONTROL',
    difficultyLabel: 'Avançado',
    signatureCardId: 'nicol-bolas-dragon-god',
    accent: 'border-fuchsia-400/65 from-purple-950/80 to-rose-950/70',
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
      { cardId: 'sol-ring', qty: 2 },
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
  'Estrato I · Salões de Terisiare',
  'Estrato II · Cidadela de Rath',
  'Estrato III · Fosso de Phyrexia',
  'Estrato IV · Hedros de Zendikar',
  'Estrato V · Catedral de Innistrad',
  'Estrato VI · Praça de Ravnica',
  'Estrato VII · Deserto de Amonkhet',
  'Estrato VIII · Árvore Rompe-Reinos',
  'Estrato IX · Mansão de Duskmourn',
  'Estrato X · Trono das Eternidades',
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
    title: 'Guardião do Andar 10',
    portrait: 'Urza, Lord High Artificer',
    profile: 'CONTROL',
    blindName: 'Blind: A Engrenagem',
    blindDesc: 'O chefe inicia com +4 HP e controla o ritmo com artefatos.',
  },
  {
    name: 'Volrath, Evincar de Rath',
    title: 'Guardião do Andar 20',
    portrait: 'Volrath the Fallen',
    profile: 'AGGRO',
    blindName: 'Blind: A Pedra-Fluxo',
    blindDesc: 'Pressão implacável com +6 HP inicial.',
  },
  {
    name: 'Yawgmoth, Pai das Máquinas',
    title: 'Guardião do Andar 30',
    portrait: 'Yawgmoth, Thran Physician',
    profile: 'COMBO',
    blindName: 'Blind: A Praga',
    blindDesc: 'Remoções cirúrgicas e +8 HP inicial.',
  },
  {
    name: 'Kozilek, o Grande Desastre',
    title: 'Guardião do Andar 40',
    portrait: 'Kozilek, Butcher of Truth',
    profile: 'RAMP',
    blindName: 'Blind: O Vazio Incolor',
    blindDesc: 'Ramp acelerado e +10 HP inicial.',
  },
  {
    name: 'Sheoldred, o Apocalipse',
    title: 'Guardião do Andar 50',
    portrait: 'Sheoldred, the Apocalypse',
    profile: 'CONTROL',
    blindName: 'Blind: O Sussurro',
    blindDesc: 'Punição constante de vida e +10 HP inicial.',
  },
  {
    name: 'Emrakul, o Fim Prometido',
    title: 'Guardião do Andar 60',
    portrait: 'Emrakul, the Promised End',
    profile: 'COMBO',
    blindName: 'Blind: A Lua de Prata',
    blindDesc: 'Distorsão mental e +12 HP inicial.',
  },
  {
    name: 'Nicol Bolas, Deus-Dragão',
    title: 'Guardião do Andar 70',
    portrait: 'Nicol Bolas, Dragon-God',
    profile: 'CONTROL',
    blindName: 'Blind: A Centelha',
    blindDesc: 'Controle Grixis completo e +12 HP inicial.',
  },
  {
    name: 'Elesh Norn, Mãe das Máquinas',
    title: 'Guardião do Andar 80',
    portrait: 'Elesh Norn, Mother of Machines',
    profile: 'CONTROL',
    blindName: 'Blind: A Ortodoxia',
    blindDesc: 'Legião de porcelana e +14 HP inicial.',
  },
  {
    name: 'Valgavoth, Devorador de Terror',
    title: 'Guardião do Andar 90',
    portrait: 'Valgavoth, Terror Eater',
    profile: 'COMBO',
    blindName: 'Blind: A Casa Sem Saída',
    blindDesc: 'IA nível 6★ Ω com +15 HP inicial.',
  },
  {
    name: 'Arquiteto da Eternidade (Ω)',
    title: 'Chefe Supremo · Andar 100',
    portrait: 'Ugin, the Spirit Dragon',
    profile: 'COMBO',
    blindName: 'Final Blind: O Eclipse Absoluto',
    blindDesc: 'Teste supremo 6★ Ω com +20 HP inicial. Vença para conquistar a Torre!',
  },
];

const ELITE_BLINDS = [
  {
    name: 'Blind: O Muro',
    desc: 'Oponente inicia com +6 HP extra.',
    lifeBonus: 6,
  },
  {
    name: 'Blind: A Agulha',
    desc: 'Inimigo tático com +4 HP extra e curva agressiva.',
    lifeBonus: 4,
  },
  {
    name: 'Blind: O Espelho',
    desc: 'Controle avançado com +5 HP extra.',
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
      enemyName: `Elite · ${guard.name}`,
      enemyTitle: `Guardião Elite · Andar ${clamped}`,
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
    enemyTitle: `Guardião do Andar ${clamped}`,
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

export function loadTowerState(): TowerPersistedPayload {
  if (typeof window === 'undefined') {
    return { run: null, meta: { ...DEFAULT_META } };
  }
  try {
    const raw = window.localStorage.getItem(TOWER_STORAGE_KEY);
    if (!raw) return { run: null, meta: { ...DEFAULT_META } };
    const parsed = JSON.parse(raw) as Partial<TowerPersistedPayload>;
    return {
      run: parsed.run ?? null,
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

export function rollDraftCards(count = 3): string[] {
  const pool = ALL_CARDS.filter(
    (c) => isOfficialMtgCard(c.id) && c.type !== 'LAND'
  );
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((c) => c.id);
}

export function rollShopRelics(ownedRelicIds: string[], count = 3): string[] {
  const pool = TOWER_RELICS.filter((r) => !ownedRelicIds.includes(r.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((r) => r.id);
}

export function startNewTowerRun(starterId: string): TowerPersistedPayload {
  const prev = loadTowerState();
  const starter =
    TOWER_STARTERS.find((s) => s.id === starterId) ?? TOWER_STARTERS[0];
  const startRelic = TOWER_RELICS_BY_ID.get(starter.startingRelicId);
  const maxHp = 20 + (startRelic?.extraMaxHp ?? 0);

  const run: TowerRunState = {
    runId: `tower_${Date.now().toString(36)}`,
    active: true,
    starterName: starter.name,
    floor: 1,
    hp: maxHp,
    maxHp,
    coins: 25,
    score: 0,
    streak: 0,
    phase: 'READY',
    deckEntries: starter.entries.map((e) => ({ ...e })),
    relicIds: [starter.startingRelicId],
    reviveUsed: false,
    draftOptions: [],
    draftFreeRerollsLeft: 0,
    shopRelicOfferIds: [],
    shopHealUsed: false,
    shopRemoveUsed: false,
  };

  const next: TowerPersistedPayload = {
    run,
    meta: {
      ...prev.meta,
      totalRuns: prev.meta.totalRuns + 1,
    },
  };
  saveTowerState(next);
  return next;
}

/**
 * Starts a 100-Floor Tower run using one of the player's own saved/imported decks.
 */
export function startNewTowerRunWithCustomDeck(
  deckName: string,
  entries: Array<{ cardId: string; qty: number }>,
  startingRelicId?: string
): TowerPersistedPayload {
  const prev = loadTowerState();
  const validEntries = entries.filter((e) => e.qty > 0);
  if (validEntries.length === 0) {
    return startNewTowerRun(TOWER_STARTERS[0].id);
  }
  const relicId =
    startingRelicId && TOWER_RELICS_BY_ID.has(startingRelicId)
      ? startingRelicId
      : TOWER_STARTERS[0].startingRelicId;
  const startRelic = TOWER_RELICS_BY_ID.get(relicId);
  const maxHp = 20 + (startRelic?.extraMaxHp ?? 0);

  const run: TowerRunState = {
    runId: `tower_${Date.now().toString(36)}`,
    active: true,
    starterName: `${deckName} (Meu Deck)`,
    floor: 1,
    hp: maxHp,
    maxHp,
    coins: 25,
    score: 0,
    streak: 0,
    phase: 'READY',
    deckEntries: validEntries.map((e) => ({ ...e })),
    relicIds: [relicId],
    reviveUsed: false,
    draftOptions: [],
    draftFreeRerollsLeft: 0,
    shopRelicOfferIds: [],
    shopHealUsed: false,
    shopRemoveUsed: false,
  };

  const next: TowerPersistedPayload = {
    run,
    meta: {
      ...prev.meta,
      totalRuns: prev.meta.totalRuns + 1,
    },
  };
  saveTowerState(next);
  return next;
}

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
    draftOptions: isConquered ? [] : rollDraftCards(3),
    draftFreeRerollsLeft: totals.freeRerolls,
    shopRelicOfferIds: isConquered ? [] : rollShopRelics(run.relicIds, 3),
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
      deckEntries: nextEntries,
      phase: 'SHOP',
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
      coins: prev.run.coins + 15,
      phase: 'SHOP',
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
      draftOptions: rollDraftCards(3),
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

  const extraHp = relic.extraMaxHp ?? 0;
  const next: TowerPersistedPayload = {
    ...prev,
    run: {
      ...prev.run,
      coins: prev.run.coins - relic.cost,
      maxHp: prev.run.maxHp + extraHp,
      hp: prev.run.hp + extraHp,
      relicIds: [...prev.run.relicIds, relicId],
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
  if (totalCards <= 15) return prev;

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
    },
  };
  saveTowerState(next);
  return next;
}

export function resolveTowerEventChoice(
  choice: 'A' | 'B'
): TowerPersistedPayload {
  const prev = loadTowerState();
  const run = prev.run;
  if (!run || run.phase !== 'EVENT') return prev;

  let nextRun: TowerRunState = {
    ...run,
    phase: 'READY',
    activeEventId: undefined,
  };

  if (run.activeEventId === 'evt-aether-campfire') {
    if (choice === 'A') {
      nextRun.hp = Math.min(run.maxHp, run.hp + 10);
      nextRun.lastEventMessage = '🔥 Fogueira: +10 HP restaurados!';
    } else {
      // Duplicate highest-value non-land card in deck
      const best = [...run.deckEntries]
        .filter((e) => CARDS_BY_ID.get(e.cardId)?.type !== 'LAND')
        .sort(
          (a, b) =>
            (CARDS_BY_ID.get(b.cardId)?.goldPrice ?? 0) -
            (CARDS_BY_ID.get(a.cardId)?.goldPrice ?? 0)
        )[0];
      if (best) {
        nextRun.deckEntries = run.deckEntries.map((e) =>
          e.cardId === best.cardId ? { ...e, qty: Math.min(4, e.qty + 1) } : e
        );
        const name = CARDS_BY_ID.get(best.cardId)?.name ?? best.cardId;
        nextRun.lastEventMessage = `⚒️ Forja Prismática: +1 cópia de ${name}!`;
      }
    }
  } else if (run.activeEventId === 'evt-blood-altar') {
    if (choice === 'A' && run.hp > 6 && run.relicIds.length < TOWER_MAX_RELICS) {
      const offer = rollShopRelics(run.relicIds, 1)[0];
      if (offer) {
        const rel = TOWER_RELICS_BY_ID.get(offer);
        nextRun.hp = Math.max(1, run.hp - 5);
        nextRun.relicIds = [...run.relicIds, offer];
        nextRun.lastEventMessage = `🩸 Pacto selado: ganhou ${rel?.icon ?? ''} ${rel?.name ?? 'Relíquia'}!`;
      }
    } else {
      nextRun.coins += 25;
      nextRun.lastEventMessage = '🪙 Altar ignorado: +25 Moedas da Torre.';
    }
  } else if (run.activeEventId === 'evt-prismatic-spring') {
    if (choice === 'A') {
      nextRun.maxHp += 4;
      nextRun.hp = Math.min(nextRun.maxHp, run.hp + 4);
      nextRun.lastEventMessage = '✨ Fonte Prismática: +4 HP Máximo!';
    } else {
      nextRun.coins += 45;
      nextRun.score += 200;
      nextRun.lastEventMessage = '✨ Cristais colhidos: +45 Moedas e +200 pts!';
    }
  } else if (run.activeEventId === 'evt-gambler-vault') {
    if (choice === 'A' && run.coins >= 20) {
      nextRun.coins -= 20;
      const offer =
        run.relicIds.length < TOWER_MAX_RELICS
          ? rollShopRelics(run.relicIds, 1)[0]
          : undefined;
      if (offer && Math.random() < 0.65) {
        const rel = TOWER_RELICS_BY_ID.get(offer);
        nextRun.relicIds = [...run.relicIds, offer];
        nextRun.lastEventMessage = `🎲 Jackpot! Ganhou ${rel?.icon ?? ''} ${rel?.name ?? 'Relíquia'}!`;
      } else {
        nextRun.score += 250;
        nextRun.lastEventMessage = '🎲 Roleta: +250 Pontos Balatro!';
      }
    } else {
      nextRun.coins += 15;
      nextRun.lastEventMessage = '🎲 Cautela recompensada: +15 Moedas.';
    }
  }

  const next = { ...prev, run: nextRun };
  saveTowerState(next);
  return next;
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
