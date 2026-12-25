import type { ArenaFormat, DuelDifficulty } from './arenaDuel';
import type { AiProfile, ManaColor } from './types';
import { ANTIQUITIES_CHAPTERS, ANTIQUITIES_EXPANSION } from './story/antiquities';
import { WEATHERLIGHT_CHAPTERS, WEATHERLIGHT_EXPANSION } from './story/weatherlight';
import { MENDING_CHAPTERS, MENDING_EXPANSION } from './story/mending';
import { ELDRAZI_PHYREXIA_CHAPTERS, ELDRAZI_PHYREXIA_EXPANSION } from './story/eldraziPhyrexia';
import { GATEWATCH_CHAPTERS, GATEWATCH_EXPANSION } from './story/gatewatch';
import { MARCH_OF_MACHINE_CHAPTERS, MARCH_OF_MACHINE_EXPANSION } from './story/marchOfMachine';
import { REALITY_FRACTURE_CHAPTERS, REALITY_FRACTURE_EXPANSION } from './story/realityFracture';
import { UNIVERSES_BEYOND_CHAPTERS, UNIVERSES_BEYOND_EXPANSION } from './story/universesBeyond';

export type StoryLandmarkIcon =
  | 'BEACON'
  | 'PLAZA'
  | 'DREADHORDE'
  | 'GUILDHALL'
  | 'SHIELD'
  | 'CITADEL'
  | 'ECLIPSE';

export interface StoryDialogueLine {
  speakerName: string;
  speakerTitle?: string;
  portraitScryfallName?: string;
  side: 'LEFT' | 'RIGHT' | 'NARRATOR';
  line: string;
}

export interface StoryExpansionMasteryReward {
  title: string;
  rewardGold: number;
  rewardShards: number;
}

export interface StoryTimelineEraDef {
  eraOrder: number;
  eraLabel: string;
  years: string;
  keySets: string[];
  summary: string;
  status: 'AVAILABLE' | 'PLANNED';
  expansionId?: string;
  isUniversesBeyond?: boolean;
}

export interface StoryCharacterDef {
  id: string;
  name: string;
  title: string;
  scryfallPortraitName: string;
  aiProfile: AiProfile;
  avatarTint: string;
  commanderCardId: string;
  deckCardIds: string[];
}

export interface StoryChapterDef {
  id: string;
  expansionId: string;
  chapterNumber: number;
  title: string;
  locationName: string;
  locationId: string;
  landmarkIcon: StoryLandmarkIcon;
  mapX: number; // 0..100 percentage on interactive map
  mapY: number; // 0..100 percentage on interactive map
  format: ArenaFormat;
  difficulty: DuelDifficulty;
  colors: ManaColor[];
  synopsis: string;
  loreSummary?: string;
  preDuelDialogue?: StoryDialogueLine[];
  postDuelDialogue?: StoryDialogueLine[];
  victoryEpilogue: string;
  unlockRequirementId?: string;
  playmatTheme: 'RAVNICA' | 'CITADEL' | 'DESERT' | 'ICE' | 'FOREST' | 'AURORA';
  ally?: StoryCharacterDef;
  opponents: StoryCharacterDef[];
  rewardGold: number;
  rewardShards: number;
  rewardXp: number;
  rewardCardId: string;
  rewardPrismatic?: boolean;
}

export interface StoryExpansionDef {
  id: string;
  name: string;
  englishName: string;
  year: string;
  eraOrder: number;
  eraLabel: string;
  isUniversesBeyond?: boolean;
  expansionMasteryReward?: StoryExpansionMasteryReward;
  plane: string;
  bannerScryfallArt: string;
  summary: string;
  unlocked: boolean;
  chapters: StoryChapterDef[];
}

// Iconic War of the Spark Planeswalker & Ravnica Character Decks
const CHAR_TEZZERET: StoryCharacterDef = {
  id: 'wots-tezzeret',
  name: 'Tezzeret, Mestre da Ponte',
  title: 'Guardião da Ponte Planar',
  scryfallPortraitName: 'Tezzeret, Master of the Bridge',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'tezzeret-master-of-the-bridge',
  deckCardIds: [
    'island', 'island', 'island', 'island', 'swamp', 'swamp', 'swamp', 'swamp',
    'sol-ring', 'sol-ring', 'ornithopter', 'ornithopter', 'steel-overseer-bot', 'steel-overseer-bot',
    'myr-enforcer-perim', 'myr-enforcer-perim', 'cranial-plating', 'wurmcoil-engine-perim',
    'counterspell', 'counterspell', 'brainstorm', 'fatal-push', 'fatal-push',
    'spark-double', 'tezzeret-master-of-the-bridge', 'tezzeret-master-of-the-bridge',
  ],
};

const CHAR_CHANDRA: StoryCharacterDef = {
  id: 'wots-chandra',
  name: 'Chandra Nalaar',
  title: 'Piromante das Sentinelas (Aliada)',
  scryfallPortraitName: 'Chandra, Fire Artisan',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'chandra-fire-artisan',
  deckCardIds: [
    'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain',
    'lightning-bolt', 'lightning-bolt', 'lightning-bolt', 'lava-spike', 'chain-lightning',
    'goblin-guide', 'goblin-guide', 'monastery-swiftspear', 'monastery-swiftspear',
    'eidolon-great-revel', 'fury-incarnation', 'shivan-dragon', 'shivan-dragon',
    'boros-charm-flare', 'chandra-fire-artisan', 'chandra-fire-artisan', 'sol-ring', 'ragavan-nimble-pilferer',
  ],
};

const CHAR_DOMRI: StoryCharacterDef = {
  id: 'wots-domri',
  name: 'Domri, Anarca de Bolas',
  title: 'Líder dos Clãs Gruul',
  scryfallPortraitName: 'Domri, Anarch of Bolas',
  aiProfile: 'AGGRO',
  avatarTint: '#ef4444',
  commanderCardId: 'domri-anarch-of-bolas',
  deckCardIds: [
    'mountain', 'mountain', 'mountain', 'mountain', 'forest', 'forest', 'forest', 'forest',
    'llanowar-elves', 'llanowar-elves', 'goblin-guide', 'goblin-guide', 'monastery-swiftspear',
    'lightning-bolt', 'lightning-bolt', 'tarmogoyf', 'tarmogoyf', 'questing-beast-perim',
    'rampant-growth', 'cultivate', 'domri-anarch-of-bolas', 'domri-anarch-of-bolas',
    'shivan-dragon', 'craterhoof-behemoth', 'sol-ring', 'scavenging-ooze',
  ],
};

const CHAR_DOVIN: StoryCharacterDef = {
  id: 'wots-dovin',
  name: 'Dovin, Mão do Controle',
  title: 'Grão-Árbitro Azorius de Bolas',
  scryfallPortraitName: 'Dovin, Hand of Control',
  aiProfile: 'CONTROL',
  avatarTint: '#60a5fa',
  commanderCardId: 'dovin-hand-of-control',
  deckCardIds: [
    'plains', 'plains', 'plains', 'plains', 'island', 'island', 'island', 'island',
    'swords-to-plowshares', 'swords-to-plowshares', 'path-to-exile', 'banishing-light',
    'counterspell', 'counterspell', 'supreme-decree-azorius', 'brainstorm', 'ponder-scroll',
    'azorius-sky-judge', 'serra-angel', 'serra-angel', 'dovin-hand-of-control', 'dovin-hand-of-control',
    'sphinx-revelation-echo', 'snapcaster-mage', 'sol-ring', 'thalia-guardian',
  ],
};

const CHAR_LILIANA: StoryCharacterDef = {
  id: 'wots-liliana',
  name: 'Liliana, General da Horda Medonha',
  title: 'Sob o Contrato de Bolas',
  scryfallPortraitName: 'Liliana, Dreadhorde General',
  aiProfile: 'CONTROL',
  avatarTint: '#a855f7',
  commanderCardId: 'liliana-dreadhorde-general',
  deckCardIds: [
    'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
    'dark-ritual', 'dark-ritual', 'fatal-push', 'fatal-push', 'thoughtseize-echo',
    'dreadhorde-invasion', 'dreadhorde-invasion', 'dreadhorde-butcher', 'dreadhorde-butcher',
    'gravecrawler-ghoul', 'vampire-nighthawk', 'vampire-nighthawk', 'sheoldred-apocalypse',
    'liliana-dreadhorde-general', 'liliana-dreadhorde-general', 'sol-ring',
  ],
};

const CHAR_RAL: StoryCharacterDef = {
  id: 'wots-ral',
  name: 'Ral, Conduíte da Tempestade',
  title: 'Mestre da Guilda Izzet',
  scryfallPortraitName: 'Ral, Storm Conduit',
  aiProfile: 'COMBO',
  avatarTint: '#38bdf8',
  commanderCardId: 'murktide-regent-perim',
  deckCardIds: [
    'island', 'island', 'island', 'island', 'mountain', 'mountain', 'mountain', 'mountain',
    'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'brainstorm', 'ponder-scroll',
    'counterspell', 'counterspell', 'delver-of-secrets', 'snapcaster-mage', 'monastery-swiftspear',
    'spark-double', 'spark-double', 'murktide-regent-perim', 'murktide-regent-perim',
    'fury-incarnation', 'sol-ring', 'shivan-dragon', 'chandra-fire-artisan',
  ],
};

const CHAR_KAYA: StoryCharacterDef = {
  id: 'wots-kaya',
  name: 'Kaya, Flagelo de Orzhov',
  title: 'Caçadora de Espíritos Orzhov',
  scryfallPortraitName: 'Kaya, Bane of the Dead',
  aiProfile: 'CONTROL',
  avatarTint: '#e2e8f0',
  commanderCardId: 'orzhov-vault-angel',
  deckCardIds: [
    'plains', 'plains', 'plains', 'plains', 'swamp', 'swamp', 'swamp', 'swamp',
    'swords-to-plowshares', 'swords-to-plowshares', 'fatal-push', 'vindicate-decree', 'vindicate-decree',
    'orzhov-pontiff-knight', 'orzhov-pontiff-knight', 'vampire-nighthawk', 'vampire-nighthawk',
    'orzhov-vault-angel', 'orzhov-vault-angel', 'serra-angel', 'thalia-guardian',
    'dark-confidant', 'sol-ring', 'sheoldred-apocalypse', 'banishing-light', 'path-to-exile',
  ],
};

const CHAR_VRASKA: StoryCharacterDef = {
  id: 'wots-vraska',
  name: 'Vraska, Rainha do Enxame',
  title: 'Líder do Enxame Golgari',
  scryfallPortraitName: "Vraska, Swarm's Eminence",
  aiProfile: 'RAMP',
  avatarTint: '#4ade80',
  commanderCardId: 'questing-beast-perim',
  deckCardIds: [
    'forest', 'forest', 'forest', 'forest', 'swamp', 'swamp', 'swamp', 'swamp',
    'llanowar-elves', 'llanowar-elves', 'birds-of-paradise', 'fatal-push', 'fatal-push',
    'scavenging-ooze', 'tarmogoyf', 'tarmogoyf', 'vampire-nighthawk', 'vampire-nighthawk',
    'cultivate', 'rampant-growth', 'questing-beast-perim', 'questing-beast-perim',
    'primeval-titan', 'sheoldred-apocalypse', 'sol-ring', 'dreadhorde-invasion',
  ],
};

const CHAR_GIDEON: StoryCharacterDef = {
  id: 'wots-gideon',
  name: 'Gideon Lâmina Negra',
  title: 'Campeão das Sentinelas (Aliado)',
  scryfallPortraitName: 'Gideon Blackblade',
  aiProfile: 'AGGRO',
  avatarTint: '#f5d08a',
  commanderCardId: 'gideon-blackblade',
  deckCardIds: [
    'plains', 'plains', 'plains', 'plains', 'plains', 'plains', 'mountain', 'mountain',
    'savannah-lions', 'thalia-guardian', 'thalia-guardian', 'swords-to-plowshares', 'path-to-exile',
    'boros-charm-flare', 'boros-lightning-helix', 'gideon-blackblade', 'gideon-blackblade',
    'serra-angel', 'serra-angel', 'boros-aurelia-vanguard', 'sun-titan-warden',
    'banishing-light', 'sol-ring', 'lightning-bolt', 'goblin-guide', 'chandra-fire-artisan',
  ],
};

const CHAR_NEHEB: StoryCharacterDef = {
  id: 'wots-neheb',
  name: 'Neheb, Campeão Eterno',
  title: 'Vanguarda da Horda de Lazotep',
  scryfallPortraitName: 'Neheb, Dreadhorde Champion',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'shivan-dragon',
  deckCardIds: [
    'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'swamp', 'swamp', 'swamp',
    'dreadhorde-butcher', 'dreadhorde-butcher', 'dreadhorde-invasion', 'goblin-guide', 'goblin-guide',
    'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'kolaghan-command-echo',
    'kroxa-flame-titan', 'fury-incarnation', 'shivan-dragon', 'shivan-dragon',
    'ragavan-nimble-pilferer', 'sol-ring', 'dark-ritual', 'monastery-swiftspear', 'eidolon-great-revel',
  ],
};

const CHAR_KEFNET: StoryCharacterDef = {
  id: 'wots-kefnet',
  name: 'Deus-Eterno Kefnet',
  title: 'Divindade Zumbi de Amonkhet',
  scryfallPortraitName: 'God-Eternal Kefnet',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'god-eternal-kefnet',
  deckCardIds: [
    'island', 'island', 'island', 'island', 'island', 'island', 'swamp', 'swamp',
    'brainstorm', 'brainstorm', 'ponder-scroll', 'counterspell', 'counterspell', 'force-of-will-echo',
    'snapcaster-mage', 'vendilion-clique-scout', 'spark-double', 'spark-double',
    'god-eternal-kefnet', 'god-eternal-kefnet', 'murktide-regent-perim', 'fatal-push',
    'sol-ring', 'mana-crypt-relic', 'dreadhorde-invasion', 'tezzeret-master-of-the-bridge',
  ],
};

const CHAR_BOLAS: StoryCharacterDef = {
  id: 'wots-bolas',
  name: 'Nicol Bolas, Deus-Dragão',
  title: 'Soberano da Cidadela de Ravnica',
  scryfallPortraitName: 'Nicol Bolas, Dragon-God',
  aiProfile: 'CONTROL',
  avatarTint: '#e11d48',
  commanderCardId: 'nicol-bolas-dragon-god',
  deckCardIds: [
    'island', 'island', 'island', 'swamp', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
    'dark-ritual', 'sol-ring', 'mana-crypt-relic', 'counterspell', 'counterspell',
    'lightning-bolt', 'fatal-push', 'thoughtseize-echo', 'kolaghan-command-echo',
    'dreadhorde-invasion', 'dreadhorde-invasion', 'dreadhorde-butcher', 'dreadhorde-butcher',
    'god-eternal-kefnet', 'god-eternal-bontu', 'nicol-bolas-dragon-god', 'nicol-bolas-dragon-god',
  ],
};

const CHAR_JACE_ALLY: StoryCharacterDef = {
  id: 'wots-jace',
  name: 'Jace & Liliana (Redimida)',
  title: 'Aliança Final das Sentinelas (Aliado)',
  scryfallPortraitName: 'Jace, Wielder of Mysteries',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'jace-wielder-of-mysteries',
  deckCardIds: [
    'island', 'island', 'island', 'island', 'swamp', 'swamp', 'swamp', 'swamp',
    'brainstorm', 'counterspell', 'counterspell', 'fatal-push', 'force-of-will-echo',
    'snapcaster-mage', 'spark-double', 'jace-wielder-of-mysteries', 'jace-wielder-of-mysteries',
    'liliana-dreadhorde-general', 'liliana-dreadhorde-general', 'gideon-blackblade',
    'dreadhorde-invasion', 'sol-ring', 'murktide-regent-perim', 'vampire-nighthawk', 'dark-ritual', 'ponder-scroll',
  ],
};

const CHAR_BONTU: StoryCharacterDef = {
  id: 'wots-bontu',
  name: 'Deusa-Eterna Bontu',
  title: 'Executora dos Eternos',
  scryfallPortraitName: 'God-Eternal Bontu',
  aiProfile: 'AGGRO',
  avatarTint: '#c084fc',
  commanderCardId: 'god-eternal-bontu',
  deckCardIds: [
    'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
    'dark-ritual', 'dark-ritual', 'sol-ring', 'fatal-push', 'fatal-push',
    'dreadhorde-invasion', 'dreadhorde-invasion', 'dreadhorde-butcher', 'dreadhorde-butcher',
    'vampire-nighthawk', 'sheoldred-apocalypse', 'god-eternal-bontu', 'god-eternal-bontu',
    'kroxa-flame-titan', 'lightning-bolt', 'gravecrawler-ghoul', 'thoughtseize-echo', 'liliana-dreadhorde-general',
  ],
};

export const WAR_OF_THE_SPARK_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'wots-1',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 1,
    title: 'O Farol Interplanar',
    locationName: 'Distrito Izzet · Ponte Planar',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'BEACON',
    mapX: 14,
    mapY: 72,
    format: '1V1',
    difficulty: 1,
    colors: ['U', 'B'],
    playmatTheme: 'RAVNICA',
    synopsis:
      'O Farol Interplanar atrai dezenas de Planeswalkers para Ravnica — mas era uma armadilha. Tezzeret mantém a Ponte Planar aberta para a chegada da Horda de Lazotep.',
    loreSummary:
      'Nicol Bolas ativou o Farol Interplanar em Ravnica como isca para atrair dezenas de Planeswalkers ao mesmo plano e então ligou o Sol Imortal, impedindo todos de fugir enquanto Tezzeret abria a Ponte Planar para o exército de Eternos.',
    preDuelDialogue: [
      {
        speakerName: 'Tezzeret',
        speakerTitle: 'Mestre da Ponte Planar',
        portraitScryfallName: 'Tezzeret, Master of the Bridge',
        side: 'RIGHT',
        line: 'Bem-vindos a Ravnica! O Farol os trouxe até aqui... e o Sol Imortal garante que nenhum de vocês sairá vivo.',
      },
      {
        speakerName: 'Jace Beleren',
        speakerTitle: 'Pacto das Guildas',
        portraitScryfallName: 'Jace, Wielder of Mysteries',
        side: 'LEFT',
        line: 'É uma armadilha de Bolas! Derrube a guarda de artefatos de Tezzeret antes que a Ponte Planar despeje toda a Horda!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Tezzeret',
        speakerTitle: 'Mestre da Ponte Planar',
        portraitScryfallName: 'Tezzeret, Master of the Bridge',
        side: 'RIGHT',
        line: 'Tarde demais... Os portais já se abriram sobre a praça. A Horda de Lazotep chegou!',
      },
    ],
    victoryEpilogue:
      'Você rompe a barreira de artefatos de Tezzeret e alerta as Sentinelas, mas o Sol Imortal já foi ativado: ninguém pode transplanar para fora de Ravnica.',
    opponents: [CHAR_TEZZERET],
    rewardGold: 120,
    rewardShards: 25,
    rewardXp: 80,
    rewardCardId: 'tezzeret-master-of-the-bridge',
  },
  {
    id: 'wots-2',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 2,
    title: 'Ruas de Ravnica em Chamas',
    locationName: 'Praça da Câmara do Pacto',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'PLAZA',
    mapX: 30,
    mapY: 46,
    format: '2V2',
    difficulty: 2,
    colors: ['R', 'G', 'W', 'U'],
    playmatTheme: 'DESERT',
    synopsis:
      'Lute ao lado de Chandra Nalaar (2v2)! Os traidores das guildas — Domri Rade dos Gruul e Dovin Baan dos Azorius — cercam os civis e protegem o Sol Imortal.',
    loreSummary:
      'Antes da invasão, Nicol Bolas infiltrou aliados no topo de várias guildas de Ravnica. Domri Rade liderou os Gruul em destruição e Dovin Baan usou os Azorius para vigiar e proteger o Sol Imortal.',
    preDuelDialogue: [
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante das Sentinelas',
        portraitScryfallName: 'Chandra, Fire Artisan',
        side: 'LEFT',
        line: 'Domri e Dovin estão bloqueando a evacuação da praça! Fica comigo — vamos abrir caminho no fogo!',
      },
      {
        speakerName: 'Dovin Baan',
        speakerTitle: 'Grão-Árbitro Azorius',
        portraitScryfallName: 'Dovin, Hand of Control',
        side: 'RIGHT',
        line: 'Suas chamas são previsíveis, Nalaar. Cada movimento seu já foi calculado pelo protocolo de Bolas.',
      },
      {
        speakerName: 'Domri Rade',
        speakerTitle: 'Anarca de Bolas',
        portraitScryfallName: 'Domri, Anarch of Bolas',
        side: 'RIGHT',
        line: 'Menos conversa e mais pancadaria! Esmaguem eles, Gruul!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante das Sentinelas',
        portraitScryfallName: 'Chandra, Fire Artisan',
        side: 'LEFT',
        line: 'Isso aí! A praça está livre — agora precisamos encontrar Gideon e Jace antes que os Eternos cerquem o distrito.',
      },
    ],
    victoryEpilogue:
      'As chamas de Chandra abrem caminho pela praça. Dovin recua ferido e os clãs Gruul hesitam diante da invasão dos Eternos.',
    unlockRequirementId: 'wots-1',
    ally: CHAR_CHANDRA,
    opponents: [CHAR_DOMRI, CHAR_DOVIN],
    rewardGold: 165,
    rewardShards: 35,
    rewardXp: 110,
    rewardCardId: 'chandra-fire-artisan',
  },
  {
    id: 'wots-3',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 3,
    title: 'A Marcha da Horda Medonha',
    locationName: 'Avenida dos Eternos',
    locationId: 'loc-shadow-swamp',
    landmarkIcon: 'DREADHORDE',
    mapX: 46,
    mapY: 66,
    format: '1V1',
    difficulty: 3,
    colors: ['B'],
    playmatTheme: 'CITADEL',
    synopsis:
      'Sob o jugo do contrato demoníaco de Bolas, Liliana Vess comanda legiões de Eternos cobertos de lazotep que avançam arregimentando exércitos sem parar.',
    loreSummary:
      'Após a morte dos quatro demônios de seu pacto, o contrato de Liliana Vess reverteu para Nicol Bolas. Sem escolha para não morrer instantaneamente, ela foi forçada a comandar a Horda Medonha sobre Ravnica.',
    preDuelDialogue: [
      {
        speakerName: 'Liliana Vess',
        speakerTitle: 'General da Horda Medonha',
        portraitScryfallName: 'Liliana, Dreadhorde General',
        side: 'RIGHT',
        line: 'Não façam isso mais difícil do que já é. Se eu desobedecer a Bolas, o contrato me reduzirá a cinzas.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Fileiras intermináveis de guerreiros revestidos de lazotep azul marcham em silêncio absoluto pela Avenida dos Eternos.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Liliana Vess',
        speakerTitle: 'General da Horda Medonha',
        portraitScryfallName: 'Liliana, Dreadhorde General',
        side: 'RIGHT',
        line: 'Vocês realmente se recusam a cair... Talvez exista um jeito de quebrar as correntes de Bolas, afinal.',
      },
    ],
    victoryEpilogue:
      'Ao resistir à Horda Medonha, você planta a dúvida em Liliana — ela percebe que ainda há esperança de desafiar o controle de Nicol Bolas.',
    unlockRequirementId: 'wots-2',
    opponents: [CHAR_LILIANA],
    rewardGold: 210,
    rewardShards: 45,
    rewardXp: 140,
    rewardCardId: 'dreadhorde-invasion',
  },
  {
    id: 'wots-4',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 4,
    title: 'Caos no Salão das Guildas',
    locationName: 'Salão do Pacto das Guildas',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'GUILDHALL',
    mapX: 54,
    mapY: 28,
    format: 'FFA4',
    difficulty: 3,
    colors: ['U', 'R', 'W', 'B', 'G'],
    playmatTheme: 'FOREST',
    synopsis:
      'Batalha de 4 jogadores (1v1v1v1)! Sem liderança unificada sob o Sol Imortal, Ral Zarek (Izzet), Kaya (Orzhov) e Vraska (Golgari) entram em choque pela defesa da cidade.',
    loreSummary:
      'Com a Câmara do Pacto destruída, a desconfiança entre as dez guildas ameaçou entregar Ravnica sem luta. Somente sob pressão extrema os líderes de Izzet, Orzhov e Golgari deixaram antigas rivalidades de lado.',
    preDuelDialogue: [
      {
        speakerName: 'Ral Zarek',
        speakerTitle: 'Mestre da Guilda Izzet',
        portraitScryfallName: 'Ral, Storm Conduit',
        side: 'RIGHT',
        line: 'O Sol Imortal está fritando meus circuitos e ninguém obedece a um plano único! Quem manda neste salão?',
      },
      {
        speakerName: 'Vraska',
        speakerTitle: 'Rainha do Enxame Golgari',
        portraitScryfallName: "Vraska, Swarm's Eminence",
        side: 'LEFT',
        line: 'Não vou sacrificar o submundo para salvar torres de marfim! Mostrem que merecem liderança!',
      },
      {
        speakerName: 'Kaya',
        speakerTitle: 'Flagelo de Orzhov',
        portraitScryfallName: 'Kaya, Bane of the Dead',
        side: 'RIGHT',
        line: 'Se vamos resolver quem comanda a defesa de Ravnica na arena, que seja rápido — Bolas não vai esperar!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Ral Zarek',
        speakerTitle: 'Mestre da Guilda Izzet',
        portraitScryfallName: 'Ral, Storm Conduit',
        side: 'RIGHT',
        line: 'Certo, você provou seu ponto! Todas as guildas unidas — rumo à Cidadela de Bolas!',
      },
    ],
    victoryEpilogue:
      'Após provar sua força no caos do Salão, as guildas selam uma trégua histórica e unem suas forças contra a Cidadela de Bolas!',
    unlockRequirementId: 'wots-3',
    opponents: [CHAR_RAL, CHAR_KAYA, CHAR_VRASKA],
    rewardGold: 260,
    rewardShards: 55,
    rewardXp: 175,
    rewardCardId: 'spark-double',
  },
  {
    id: 'wots-5',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 5,
    title: 'O Escudo de Gideon',
    locationName: 'Escadaria da Cidadela',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'SHIELD',
    mapX: 71,
    mapY: 50,
    format: '2V2',
    difficulty: 4,
    colors: ['W', 'R', 'U'],
    playmatTheme: 'ICE',
    synopsis:
      'Lute ao lado de Gideon Lâmina Negra (2v2)! Os Deuses-Eternos de Amonkhet marcham sobre Ravnica: Neheb e o Deus-Eterno Kefnet bloqueiam a subida até o trono.',
    loreSummary:
      'Para esmagar a resistência das Sentinelas, Bolas enviou os próprios deuses corrompidos de Amonkhet — agora imortais em lazotep. Gideon empunhou a Lâmina Negra para abrir caminho até o topo da Cidadela.',
    preDuelDialogue: [
      {
        speakerName: 'Gideon Jura',
        speakerTitle: 'Campeão das Sentinelas',
        portraitScryfallName: 'Gideon Blackblade',
        side: 'LEFT',
        line: 'Os Deuses-Eternos de Amonkhet estão na escadaria! Fique atrás do meu escudo — vamos abrir a passagem até Bolas!',
      },
      {
        speakerName: 'Deus-Eterno Kefnet',
        speakerTitle: 'Divindade Zumbi de Amonkhet',
        portraitScryfallName: 'God-Eternal Kefnet',
        side: 'RIGHT',
        line: 'Nenhum mortal atravessará o santuário do Faraó-Deus.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Gideon Jura',
        speakerTitle: 'Campeão das Sentinelas',
        portraitScryfallName: 'Gideon Blackblade',
        side: 'LEFT',
        line: 'Conseguimos! O pináculo da Cidadela está logo acima. Seja qual for o preço, Bolas cai hoje.',
      },
    ],
    victoryEpilogue:
      'Com a proteção inabalável de Gideon, vocês abatem os generais Eternos e abrem o caminho final até o topo da Cidadela de Bolas.',
    unlockRequirementId: 'wots-4',
    ally: CHAR_GIDEON,
    opponents: [CHAR_NEHEB, CHAR_KEFNET],
    rewardGold: 320,
    rewardShards: 70,
    rewardXp: 220,
    rewardCardId: 'gideon-blackblade',
  },
  {
    id: 'wots-6',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 6,
    title: 'O Trono da Cidadela de Bolas',
    locationName: 'Pináculo da Cidadela de Bolas',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'CITADEL',
    mapX: 84,
    mapY: 32,
    format: '1V1',
    difficulty: 5,
    colors: ['U', 'B', 'R'],
    playmatTheme: 'CITADEL',
    synopsis:
      'O Ritual dos Anciões atingiu o clímax. Nicol Bolas absorve centelhas por toda Ravnica e se ergue como o Deus-Dragão. Um duelo 1v1 decisivo de 5 estrelas!',
    loreSummary:
      'No topo de sua Cidadela, Nicol Bolas conjurou o Feitiço dos Anciões para drenar todas as centelhas de Planeswalkers de Ravnica e reconquistar a onipotência ancestral que perdera na Emenda.',
    preDuelDialogue: [
      {
        speakerName: 'Nicol Bolas',
        speakerTitle: 'Deus-Dragão',
        portraitScryfallName: 'Nicol Bolas, Dragon-God',
        side: 'RIGHT',
        line: 'Curvem-se, insetos efêmeros! Cada centelha neste plano pertence a mim — o Feitiço dos Anciões está completo!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Raios dourados sobem dos telhados de Ravnica em direção aos chifres de Nicol Bolas. O destino do Multiverso depende deste duelo.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Nicol Bolas',
        speakerTitle: 'Deus-Dragão',
        portraitScryfallName: 'Nicol Bolas, Dragon-God',
        side: 'RIGHT',
        line: 'Impossível! Como ousa interromper minha ascensão?! Liliana — destrua todos eles AGORA!',
      },
    ],
    victoryEpilogue:
      'Você estilhaça a concentração do Ritual! Liliana se volta contra seu mestre e Gideon oferece sua própria invulnerabilidade para salvá-la.',
    unlockRequirementId: 'wots-5',
    opponents: [CHAR_BOLAS],
    rewardGold: 450,
    rewardShards: 100,
    rewardXp: 320,
    rewardCardId: 'nicol-bolas-dragon-god',
  },
  {
    id: 'wots-7',
    expansionId: 'exp-war-of-the-spark',
    chapterNumber: 7,
    title: 'A Queda do Deus-Dragão (Épico)',
    locationName: 'Coração do Feitiço dos Anciões',
    locationId: 'loc-shadow-swamp',
    landmarkIcon: 'ECLIPSE',
    mapX: 90,
    mapY: 72,
    format: '2V2',
    difficulty: 6,
    colors: ['U', 'B', 'R'],
    playmatTheme: 'CITADEL',
    synopsis:
      'DESAFIO SECRETO 6★! Lute ao lado de Jace e Liliana Redimida (2v2) contra Nicol Bolas Supremo e a Deusa-Eterna Bontu antes que a última centelha de Ravnica seja devorada.',
    loreSummary:
      'Em um ato final de redenção, Liliana voltou os Deuses-Eternos contra Nicol Bolas; Gideon transferiu sua invulnerabilidade para salvá-la, sacrificando a própria vida. Bontu arrancou as centelhas de Bolas, encerrando seu reinado de terror.',
    preDuelDialogue: [
      {
        speakerName: 'Liliana Vess',
        speakerTitle: 'Redimida pelo Sacrifício de Gideon',
        portraitScryfallName: 'Liliana, Dreadhorde General',
        side: 'LEFT',
        line: 'Gideon deu a vida para que eu pudesse ficar de pé. Chega de servir a tiranos, Bolas — Bontu, arranque a centelha dele!',
      },
      {
        speakerName: 'Nicol Bolas',
        speakerTitle: 'Deus-Dragão',
        portraitScryfallName: 'Nicol Bolas, Dragon-God',
        side: 'RIGHT',
        line: 'Traidora! Se eu cair, arrastarei toda Ravnica comigo para o oblívio!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Jace Beleren',
        speakerTitle: 'Sentinelas de Ravnica',
        portraitScryfallName: 'Jace, Wielder of Mysteries',
        side: 'LEFT',
        line: 'Acabou... Ugin levou Bolas despojado de sua centelha para o Reino da Meditação. Ravnica sobreviveu graças a você.',
      },
    ],
    victoryEpilogue:
      'Bontu rasga as centelhas roubadas de Bolas, despojando-o de sua divindade. Ravnica está salva — e você entrou para a lenda dos Planeswalkers!',
    unlockRequirementId: 'wots-6',
    ally: CHAR_JACE_ALLY,
    opponents: [CHAR_BOLAS, CHAR_BONTU],
    rewardGold: 750,
    rewardShards: 180,
    rewardXp: 500,
    rewardCardId: 'liliana-dreadhorde-general',
    rewardPrismatic: true,
  },
];

export const STORY_TIMELINE_INDEX: StoryTimelineEraDef[] = [
  {
    eraOrder: 1,
    eraLabel: 'Era I — A Gênese',
    years: '1993–1995',
    keySets: ['Antiquities (1994)', 'Ice Age'],
    summary:
      'A descoberta das Pedras do Poder, a Guerra dos Irmãos (Urza vs. Mishra) e o despertar de Urza no Sylex de Golgotha.',
    status: 'AVAILABLE',
    expansionId: 'exp-antiquities-1994',
  },
  {
    eraOrder: 2,
    eraLabel: 'Era II — Saga Weatherlight & Invasão',
    years: '1997–2001',
    keySets: ['Tempest', "Urza's Saga", 'Invasion'],
    summary:
      'A tripulação do Bons Ventos, o Legado de Urza e a invasão total de Yawgmoth a Dominária.',
    status: 'AVAILABLE',
    expansionId: 'exp-weatherlight-1997',
  },
  {
    eraOrder: 3,
    eraLabel: 'Era III — Novos Planos & A Emenda',
    years: '2003–2007',
    keySets: ['Mirrodin', 'Kamigawa', 'Ravnica I', 'Time Spiral'],
    summary:
      'A criação do mundo metálico de Mirrodin, a Guerra Kami, o Pacto das Guildas e a Emenda que redefiniu os Planeswalkers.',
    status: 'AVAILABLE',
    expansionId: 'exp-mending-2003',
  },
  {
    eraOrder: 4,
    eraLabel: 'Era IV — Eldrazi & Nova Phyrexia',
    years: '2008–2012',
    keySets: ['Alara', 'Zendikar', 'Scars of Mirrodin', 'Innistrad'],
    summary:
      'O despertar dos titãs Eldrazi, a queda de Mirrodin para Nova Phyrexia e a ascensão de Avacyn.',
    status: 'AVAILABLE',
    expansionId: 'exp-eldrazi-phyrexia-2008',
  },
  {
    eraOrder: 5,
    eraLabel: 'Era V — A Era dos Sentinelas',
    years: '2015–2018',
    keySets: ['Battle for Zendikar', 'Eldritch Moon', 'Kaladesh', 'Amonkhet'],
    summary:
      'O Juramento dos Sentinelas, o selamento de Emrakul na lua, a Ponte Planar e a armadilha de Nicol Bolas em Amonkhet.',
    status: 'AVAILABLE',
    expansionId: 'exp-gatewatch-2015',
  },
  {
    eraOrder: 6,
    eraLabel: 'Era VI — A Guerra da Centelha',
    years: '2019',
    keySets: ['War of the Spark (2019)'],
    summary:
      'A armadilha de Nicol Bolas em Ravnica, o sacrifício de Gideon e a queda do Deus-Dragão.',
    status: 'AVAILABLE',
    expansionId: 'exp-war-of-the-spark',
  },
  {
    eraOrder: 7,
    eraLabel: 'Era VII — Marcha das Máquinas',
    years: '2023',
    keySets: ['Phyrexia: All Will Be One', 'March of the Machine'],
    summary:
      'A invasão multiversal de Elesh Norn pela Árvore da Invasão e a abertura dos Caminhos dos Presságios.',
    status: 'AVAILABLE',
    expansionId: 'exp-march-of-machine',
  },
  {
    eraOrder: 8,
    eraLabel: 'Era VIII — Omenpaths & Reality Fracture',
    years: '2024–2026',
    keySets: ['Duskmourn', 'Tarkir: Dragonstorm', 'Edge of Eternities', 'Lorwyn Eclipsed', 'Reality Fracture'],
    summary:
      'O arco canônico pós-Invasão até o clímax multiversal Reality Fracture (Out/2026).',
    status: 'AVAILABLE',
    expansionId: 'exp-reality-fracture-2026',
  },
  {
    eraOrder: 9,
    eraLabel: 'Era IX — Fendas Universes Beyond',
    years: '2025–2026',
    keySets: ['Lord of the Rings', 'Final Fantasy', 'Marvel', 'The Hobbit', 'Star Trek'],
    summary:
      'Eventos bônus e crossovers especiais conectando o Multiverso a mundos icônicos.',
    status: 'AVAILABLE',
    expansionId: 'exp-universes-beyond-2025',
    isUniversesBeyond: true,
  },
];

export const STORY_EXPANSIONS: StoryExpansionDef[] = [
  ANTIQUITIES_EXPANSION,
  WEATHERLIGHT_EXPANSION,
  MENDING_EXPANSION,
  ELDRAZI_PHYREXIA_EXPANSION,
  GATEWATCH_EXPANSION,
  {
    id: 'exp-war-of-the-spark',
    name: 'A Guerra da Centelha',
    englishName: 'War of the Spark',
    year: '2019',
    eraOrder: 6,
    eraLabel: 'Era VI — A Guerra da Centelha (2019)',
    plane: 'Ravnica',
    bannerScryfallArt: "Bolas's Citadel",
    summary:
      'Nicol Bolas aprisiona dezenas de Planeswalkers em Ravnica com o Sol Imortal e invade a cidade-plano com a Horda Medonha de Amonkhet. Reviva os 7 capítulos da guerra em duelos 1v1, 2v2 e 1v1v1v1 com dificuldade crescente.',
    unlocked: true,
    expansionMasteryReward: {
      title: 'Guardião de Ravnica',
      rewardGold: 600,
      rewardShards: 150,
    },
    chapters: WAR_OF_THE_SPARK_CHAPTERS,
  },
  MARCH_OF_MACHINE_EXPANSION,
  REALITY_FRACTURE_EXPANSION,
  UNIVERSES_BEYOND_EXPANSION,
].sort((a, b) => a.eraOrder - b.eraOrder);

export const ALL_STORY_CHAPTERS: StoryChapterDef[] = STORY_EXPANSIONS.flatMap(
  (exp) => exp.chapters
);

export const STORY_CHAPTERS_BY_ID: ReadonlyMap<string, StoryChapterDef> = new Map(
  ALL_STORY_CHAPTERS.map((ch) => [ch.id, ch])
);

export {
  ANTIQUITIES_CHAPTERS,
  ANTIQUITIES_EXPANSION,
  WEATHERLIGHT_CHAPTERS,
  WEATHERLIGHT_EXPANSION,
  MENDING_CHAPTERS,
  MENDING_EXPANSION,
  ELDRAZI_PHYREXIA_CHAPTERS,
  ELDRAZI_PHYREXIA_EXPANSION,
  GATEWATCH_CHAPTERS,
  GATEWATCH_EXPANSION,
  MARCH_OF_MACHINE_CHAPTERS,
  MARCH_OF_MACHINE_EXPANSION,
  REALITY_FRACTURE_CHAPTERS,
  REALITY_FRACTURE_EXPANSION,
  UNIVERSES_BEYOND_CHAPTERS,
  UNIVERSES_BEYOND_EXPANSION,
};
