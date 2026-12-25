import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_NORN_LEGION = [
  'plains', 'plains', 'plains', 'plains', 'swamp', 'swamp', 'swamp', 'swamp',
  'thalia-guardian', 'serra-angel', 'swords-to-plowshares', 'path-to-exile',
  'fatal-push', 'thoughtseize-echo', 'sheoldred-apocalypse', 'sheoldred-apocalypse',
  'vampire-nighthawk', 'gravecrawler-ghoul', 'steel-overseer-bot', 'myr-enforcer-perim',
  'sol-ring', 'mox-opal', 'cranial-plating', 'wurmcoil-engine-perim',
];

const DECK_RESISTANCE = [
  'island', 'island', 'island', 'island', 'plains', 'plains', 'plains', 'plains',
  'counterspell', 'counterspell', 'brainstorm', 'ponder-scroll', 'snapcaster-mage',
  'swords-to-plowshares', 'path-to-exile', 'azorius-sky-judge', 'serra-angel',
  'thalia-guardian', 'sphinx-revelation-echo', 'sol-ring', 'aether-vial-scanner',
  'ornithopter', 'steel-overseer-bot', 'wurmcoil-engine-perim',
];

const DECK_MULTIVERSE_FURY = [
  'mountain', 'mountain', 'mountain', 'mountain', 'forest', 'forest', 'forest', 'forest',
  'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'lava-spike',
  'goblin-guide', 'monastery-swiftspear', 'ragavan-nimble-pilferer', 'fury-incarnation',
  'llanowar-elves', 'tarmogoyf', 'questing-beast-perim', 'primeval-titan',
  'craterhoof-behemoth', 'shivan-dragon', 'sol-ring', 'cultivate',
];

const CHAR_ELESH_NORN: StoryCharacterDef = {
  id: 'mom-elesh-norn',
  name: 'Elesh Norn, Mãe das Máquinas',
  title: 'Cenobita Suprema de Nova Phyrexia',
  scryfallPortraitName: 'Elesh Norn, Mother of Machines',
  aiProfile: 'CONTROL',
  avatarTint: '#f8fafc',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_NORN_LEGION,
};

const CHAR_JIN_GITAXIAS: StoryCharacterDef = {
  id: 'mom-jin',
  name: 'Jin-Gitaxias',
  title: 'Arquiteto do Progresso',
  scryfallPortraitName: 'Jin-Gitaxias, Progress Tyrant',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'azorius-sky-judge',
  deckCardIds: DECK_RESISTANCE,
};

const CHAR_VORINCLEX: StoryCharacterDef = {
  id: 'mom-vorinclex',
  name: 'Vorinclex',
  title: 'Voz da Fome',
  scryfallPortraitName: 'Vorinclex, Monstrous Raider',
  aiProfile: 'RAMP',
  avatarTint: '#22c55e',
  commanderCardId: 'primeval-titan',
  deckCardIds: DECK_MULTIVERSE_FURY,
};

const CHAR_URABRASK: StoryCharacterDef = {
  id: 'mom-urabrask',
  name: 'Urabrask, Pretor Herege',
  title: 'Rebelde da Grande Fornalha',
  scryfallPortraitName: 'Urabrask, Heretic Praetor',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'fury-incarnation',
  deckCardIds: DECK_MULTIVERSE_FURY,
};

const CHAR_ELSPETH: StoryCharacterDef = {
  id: 'mom-elspeth',
  name: 'Elspeth, Arcanjo Errante',
  title: 'Esperança do Multiverso (Aliada)',
  scryfallPortraitName: 'Elspeth Resplendent',
  aiProfile: 'AGGRO',
  avatarTint: '#f2cf84',
  commanderCardId: 'serra-angel',
  deckCardIds: DECK_RESISTANCE,
};

const CHAR_WRENN: StoryCharacterDef = {
  id: 'mom-wrenn',
  name: 'Wrenn & Rompe-Reinos',
  title: 'Tece-Mundos (Aliada)',
  scryfallPortraitName: 'Wrenn and Realmbreaker',
  aiProfile: 'RAMP',
  avatarTint: '#4ade80',
  commanderCardId: 'craterhoof-behemoth',
  deckCardIds: DECK_MULTIVERSE_FURY,
};

export const MARCH_OF_MACHINE_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'mom-ch1-realmbreaker-opens',
    expansionId: 'exp-march-of-machine',
    chapterNumber: 1,
    title: 'Os Galhos da Invasão',
    locationName: 'Nova Phyrexia — Raiz da Árvore',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'DREADHORDE',
    mapX: 18,
    mapY: 62,
    format: '1V1',
    difficulty: 3,
    playmatTheme: 'CITADEL',
    synopsis:
      'A Árvore da Invasão Rompe-Reinos perfura dezenas de planos ao mesmo tempo. Enfraqueça a vanguarda de Jin-Gitaxias.',
    colors: ['W', 'U', 'B'],
    loreSummary:
      'Phyrexia: All Will Be One (2023) culminou na ativação de Rompe-Reinos — uma árvore artificial criada com a semente da Árvore do Mundo de Kaldheim. Seus galhos rasgaram as Eternidades Cegas para invadir Theros, Kamigawa, Ravnica, Innistrad e Dominária de uma só vez.',
    opponents: [CHAR_JIN_GITAXIAS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Galhos metálicos colossais atravessam o céu de dezenas de planos simultaneamente, despejando legiões de porcelana branca e óleo negro.',
      },
      {
        speakerName: 'Koth, Fogo da Resistência',
        speakerTitle: 'Campeão Mirrano',
        portraitScryfallName: 'Koth, Fire of Resistance',
        side: 'LEFT',
        line: 'A equipe de ataque caiu na armadilha de Norn! Derrube Jin-Gitaxias agora para abrirmos espaço para Wrenn chegar às raízes!',
      },
      {
        speakerName: 'Jin-Gitaxias',
        speakerTitle: 'Arquiteto do Progresso',
        portraitScryfallName: 'Jin-Gitaxias, Progress Tyrant',
        side: 'RIGHT',
        line: 'Seus esforços são estatisticamente irrelevantes. A Grande Síntese já conectou todos os planos em um único organismo perfeito.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Jin-Gitaxias',
        speakerTitle: 'Arquiteto do Progresso',
        portraitScryfallName: 'Jin-Gitaxias, Progress Tyrant',
        side: 'RIGHT',
        line: 'Anomalia crítica nas raízes… a dríade alcançou Rompe-Reinos!',
      },
      {
        speakerName: 'Koth, Fogo da Resistência',
        speakerTitle: 'Campeão Mirrano',
        portraitScryfallName: 'Koth, Fire of Resistance',
        side: 'LEFT',
        line: 'Bom trabalho! Wrenn está se ligando à árvore — segure firme, reforços perdidos no tempo estão vindo!',
      },
    ],
    victoryEpilogue:
      'As defesas arcanas de Jin-Gitaxias oscilam, permitindo que Wrenn toque as raízes de Rompe-Reinos.',
    rewardGold: 180,
    rewardShards: 45,
    rewardXp: 150,
    rewardCardId: 'azorius-sky-judge',
  },
  {
    id: 'mom-ch2-siege-of-planes',
    expansionId: 'exp-march-of-machine',
    chapterNumber: 2,
    title: 'O Cerco dos Planos',
    locationName: 'Zhalfir — Portais Abertos',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'SHIELD',
    mapX: 36,
    mapY: 38,
    format: '2V2',
    difficulty: 4,
    playmatTheme: 'FOREST',
    synopsis:
      'Wrenn une sua alma a Rompe-Reinos para trazer o reino perdido de Zhalfir de volta à realidade. Lute ao lado dela contra Vorinclex e Jin-Gitaxias.',
    colors: ['W', 'U', 'B'],
    loreSummary:
      'Em um ato de sacrifício monumental, a dríade Wrenn fundiu-se a Rompe-Reinos e redirecionou seus galhos para o bolsão fora do tempo onde Zhalfir havia sido ocultada por Teferi séculos atrás. Os exércitos invictos de Zhalfir marcharam direto contra Nova Phyrexia.',
    ally: CHAR_WRENN,
    opponents: [CHAR_VORINCLEX, CHAR_JIN_GITAXIAS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Um sol dourado irrompe através da névoa cinzenta de Nova Phyrexia — os portões de Zhalfir se abrem após séculos fora do tempo.',
      },
      {
        speakerName: 'Wrenn & Rompe-Reinos',
        speakerTitle: 'Tece-Mundos',
        portraitScryfallName: 'Wrenn and Realmbreaker',
        side: 'LEFT',
        line: 'O fogo de Rompe-Reinos consome meus ramos, mas Teferi e Zhalfir ouviram meu chamado! Segure os pretores enquanto a cavalaria atravessa!',
      },
      {
        speakerName: 'Vorinclex',
        speakerTitle: 'Voz da Fome',
        portraitScryfallName: 'Vorinclex, Monstrous Raider',
        side: 'RIGHT',
        line: 'Presas novas vindas do nada! Vou rasgar essa árvore e devorar cada cavaleiro que cruzar o portal!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Wrenn & Rompe-Reinos',
        speakerTitle: 'Tece-Mundos',
        portraitScryfallName: 'Wrenn and Realmbreaker',
        side: 'LEFT',
        line: 'Zhalfir está aqui… e eu deixo uma última semente para Teferi. Vençam por todos os mundos…',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Enquanto Zhalfir avança sobre a Basílica, a paranoia de Elesh Norn desencadeia uma guerra civil entre os próprios pretores.',
      },
    ],
    victoryEpilogue:
      'Os cavaleiros de Zhalfir cruzam o portal dourado, invertendo a maré da invasão multiversal.',
    rewardGold: 220,
    rewardShards: 55,
    rewardXp: 185,
    rewardCardId: 'questing-beast-perim',
  },
  {
    id: 'mom-ch3-praetors-clash',
    expansionId: 'exp-march-of-machine',
    chapterNumber: 3,
    title: 'Ruína dos Pretores',
    locationName: 'Nova Phyrexia — Basílica Justa',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'BEACON',
    mapX: 55,
    mapY: 60,
    format: 'FFA4',
    difficulty: 4,
    playmatTheme: 'DESERT',
    synopsis:
      'A tirania de Elesh Norn racha Phyrexia por dentro: Urabrask se rebela enquanto Jin-Gitaxias trama traição. Sobreviva em mesa 4P!',
    colors: ['W', 'U', 'B'],
    loreSummary:
      'No auge de March of the Machine (2023), o império de Nova Phyrexia desmoronou por dentro: Sheoldred e Urabrask desafiaram a Ortodoxia da Máquina, enquanto Jin-Gitaxias tentou usurpar o trono de Norn em meio ao cerco dos exércitos de Zhalfir.',
    opponents: [CHAR_ELESH_NORN, CHAR_URABRASK, CHAR_JIN_GITAXIAS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'As colunas de porcelana da Basílica Justa racham sob fogo rebelde e lâminas de aço — os cinco pretores voltaram-se uns contra os outros.',
      },
      {
        speakerName: 'Elesh Norn, Mãe das Máquinas',
        speakerTitle: 'Cenobita Suprema',
        portraitScryfallName: 'Elesh Norn, Mother of Machines',
        side: 'RIGHT',
        line: 'Hereges! Traidores! Ajoelhem-se perante a Ortodoxia da Máquina ou serão desfeitos peça por peça!',
      },
      {
        speakerName: 'Urabrask, Pretor Herege',
        speakerTitle: 'Rebelde da Grande Fornalha',
        portraitScryfallName: 'Urabrask, Heretic Praetor',
        side: 'RIGHT',
        line: 'A Grande Obra exige liberdade, não sua tirania estéril, Norn! Hoje a Fornalha queima sua catedral!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Com a corte dos pretores em ruínas, um clarão angelical perfura o teto da Basílica: Elspeth retornou das Eternidades Cegas.',
      },
      {
        speakerName: 'Elesh Norn, Mãe das Máquinas',
        speakerTitle: 'Cenobita Suprema',
        portraitScryfallName: 'Elesh Norn, Mother of Machines',
        side: 'RIGHT',
        line: 'Não… aquela luz… o anjo que eu mais temia voltou! Vorinclex, destrua qualquer um que se aproxime do altar!',
      },
    ],
    victoryEpilogue:
      'Os generais de Norn caem no caos interno enquanto o santuário principal fica vulnerável ao ataque final.',
    rewardGold: 250,
    rewardShards: 65,
    rewardXp: 215,
    rewardCardId: 'wurmcoil-engine-perim',
  },
  {
    id: 'mom-ch4-archangel-return',
    expansionId: 'exp-march-of-machine',
    chapterNumber: 4,
    title: 'O Retorno do Arcanjo',
    locationName: 'Nova Phyrexia — Câmara do Éter',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'PLAZA',
    mapX: 72,
    mapY: 36,
    format: '1V1',
    difficulty: 5,
    playmatTheme: 'AURORA',
    synopsis:
      'Elspeth ascende como Arcanjo e rasga os céus metálicos. Derrote Vorinclex na guarda do altar para abrir caminho até Elesh Norn.',
    colors: ['W', 'U', 'B'],
    loreSummary:
      'Após detonar o Sylex nas Eternidades Cegas para poupar o Multiverso, Elspeth despertou sua verdadeira natureza angelical. Empunhando a lâmina Halo de Nova Capenna, ela desceu sobre Nova Phyrexia como o pior pesadelo de Elesh Norn.',
    opponents: [CHAR_VORINCLEX],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Asas de pura luz dourada cortam a fumaça da Basílica enquanto o rugido bestial de Vorinclex faz o chão de aço tremer.',
      },
      {
        speakerName: 'Elspeth, Arcanjo Errante',
        speakerTitle: 'Esperança do Multiverso',
        portraitScryfallName: 'Elspeth Resplendent',
        side: 'LEFT',
        line: 'O Halo purifica o óleo! Derrube Vorinclex aqui e encontraremos Elesh Norn no altar superior!',
      },
      {
        speakerName: 'Vorinclex',
        speakerTitle: 'Voz da Fome',
        portraitScryfallName: 'Vorinclex, Monstrous Raider',
        side: 'RIGHT',
        line: 'Anjo ou mortal — tudo é carne para o predador supremo! Venha provar sua força!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Um golpe preciso dos cavaleiros de Zhalfir derruba Vorinclex definitivamente. As portas do Altar Final estão abertas.',
      },
      {
        speakerName: 'Elspeth, Arcanjo Errante',
        speakerTitle: 'Esperança do Multiverso',
        portraitScryfallName: 'Elspeth Resplendent',
        side: 'LEFT',
        line: 'Resta apenas Elesh Norn. Venha comigo — vamos libertar todos os planos hoje.',
      },
    ],
    victoryEpilogue:
      'Vorinclex tomba diante da coalizão e Elspeth junta-se a você para o confronto final contra a Mãe das Máquinas.',
    rewardGold: 280,
    rewardShards: 70,
    rewardXp: 240,
    rewardCardId: 'primeval-titan',
  },
  {
    id: 'mom-ch5-fall-of-norn',
    expansionId: 'exp-march-of-machine',
    chapterNumber: 5,
    title: 'A Queda da Mãe das Máquinas',
    locationName: 'Basílica Justa — Altar Final',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'ECLIPSE',
    mapX: 88,
    mapY: 50,
    format: '2V2',
    difficulty: 5,
    playmatTheme: 'CITADEL',
    synopsis:
      'Batalha decisiva ao lado de Elspeth, Arcanjo Errante, contra Elesh Norn e Jin-Gitaxias no coração da Basílica Justa.',
    colors: ['W', 'U', 'B'],
    loreSummary:
      'Com a queda de Elesh Norn nas mãos de Elspeth e Karn, Zhalfir trocou de lugar com Nova Phyrexia no tecido do Multiverso, banindo Phyrexia para fora do tempo. Porém, os túneis de Rompe-Reinos deixaram cicatrizes permanentes: os Caminhos dos Presságios (Omenpaths).',
    ally: CHAR_ELSPETH,
    opponents: [CHAR_ELESH_NORN, CHAR_JIN_GITAXIAS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'No topo da Basílica Justa, a realidade estala enquanto Zhalfir e Nova Phyrexia começam a trocar de posição nas Eternidades Cegas.',
      },
      {
        speakerName: 'Elspeth, Arcanjo Errante',
        speakerTitle: 'Esperança do Multiverso',
        portraitScryfallName: 'Elspeth Resplendent',
        side: 'LEFT',
        line: 'Acabou, Norn! Por Mirrodin, por Venser e por cada mundo que você feriu — o Multiverso jamais será seu!',
      },
      {
        speakerName: 'Elesh Norn, Mãe das Máquinas',
        speakerTitle: 'Cenobita Suprema',
        portraitScryfallName: 'Elesh Norn, Mother of Machines',
        side: 'RIGHT',
        line: 'Tudo será Um… mesmo que eu precise quebrar este plano inteiro sobre nossas cabeças!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O óleo perde seu sinal em todos os planos ao mesmo tempo. Nova Phyrexia desaparece fora do tempo, enquanto Zhalfir brilha sob um novo céu.',
      },
      {
        speakerName: 'Elspeth, Arcanjo Errante',
        speakerTitle: 'Esperança do Multiverso',
        portraitScryfallName: 'Elspeth Resplendent',
        side: 'LEFT',
        line: 'A invasão terminou… mas os Caminhos dos Presságios permaneceram abertos. Qualquer mortal agora pode cruzar entre mundos.',
      },
    ],
    victoryEpilogue:
      'Nova Phyrexia é selada fora do tempo. Os Caminhos dos Presságios inauguram uma nova era no Multiverso.',
    rewardGold: 400,
    rewardShards: 100,
    rewardXp: 320,
    rewardCardId: 'serra-angel',
    rewardPrismatic: true,
  },
];

export const MARCH_OF_MACHINE_EXPANSION: StoryExpansionDef = {
  id: 'exp-march-of-machine',
  name: 'Marcha das Máquinas',
  englishName: 'March of the Machine',
  year: '2023',
  eraOrder: 7,
  eraLabel: 'Era VII — Marcha das Máquinas (2023)',
  plane: 'Nova Phyrexia · Zhalfir · Multiverso',
  bannerScryfallArt: 'Elesh Norn, Mother of Machines',
  summary:
    'A invasão multiversal de Elesh Norn pela Árvore da Invasão, o retorno heroico de Zhalfir e a abertura dos Caminhos dos Presságios.',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Libertador do Multiverso',
    rewardGold: 650,
    rewardShards: 160,
  },
  chapters: MARCH_OF_MACHINE_CHAPTERS,
};
