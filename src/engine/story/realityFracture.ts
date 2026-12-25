import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_OMEN_HORROR = [
  'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'island', 'island', 'island',
  'fatal-push', 'fatal-push', 'thoughtseize-echo', 'dark-confidant', 'vampire-nighthawk',
  'gravecrawler-ghoul', 'sheoldred-apocalypse', 'sheoldred-apocalypse', 'counterspell',
  'brainstorm', 'snapcaster-mage', 'sol-ring', 'dark-ritual', 'wurmcoil-engine-perim',
  'cranial-plating', 'mox-opal',
];

const DECK_DRAGONSTORM = [
  'mountain', 'mountain', 'mountain', 'mountain', 'forest', 'forest', 'forest', 'forest',
  'llanowar-elves', 'birds-of-paradise', 'rampant-growth', 'cultivate',
  'goblin-guide', 'ragavan-nimble-pilferer', 'lightning-bolt', 'lightning-bolt',
  'chain-lightning', 'fury-incarnation', 'shivan-dragon', 'shivan-dragon',
  'primeval-titan', 'craterhoof-behemoth', 'kroxa-flame-titan', 'sol-ring',
];

const DECK_ECLIPSE_CONTROL = [
  'plains', 'plains', 'plains', 'plains', 'island', 'island', 'island', 'island',
  'counterspell', 'counterspell', 'brainstorm', 'ponder-scroll', 'snapcaster-mage',
  'swords-to-plowshares', 'path-to-exile', 'thalia-guardian', 'serra-angel',
  'azorius-sky-judge', 'sphinx-revelation-echo', 'sol-ring', 'aether-vial-scanner',
  'steel-overseer-bot', 'myr-enforcer-perim', 'mana-crypt-relic',
];

const CHAR_VALGAVOTH: StoryCharacterDef = {
  id: 'rf-valgavoth',
  name: 'Valgavoth, Devorador de Terror',
  title: 'Senhor da Casa de Duskmourn',
  scryfallPortraitName: 'Valgavoth, Terror Eater',
  aiProfile: 'CONTROL',
  avatarTint: '#a855f7',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_OMEN_HORROR,
};

const CHAR_UGIN_TARKIR: StoryCharacterDef = {
  id: 'rf-ugin',
  name: 'Ugin, Olho das Tempestades',
  title: 'Dragão Espiritual (Aliado)',
  scryfallPortraitName: 'Ugin, the Spirit Dragon',
  aiProfile: 'CONTROL',
  avatarTint: '#5ec2e6',
  commanderCardId: 'serra-angel',
  deckCardIds: DECK_ECLIPSE_CONTROL,
};

const CHAR_DRAGON_TEMPEST: StoryCharacterDef = {
  id: 'rf-dragonstorm',
  name: 'Sarkhan, Chama da Tempestade',
  title: 'Arauto das Tempestades Dracônicas',
  scryfallPortraitName: 'Sarkhan, Soul Aflame',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'shivan-dragon',
  deckCardIds: DECK_DRAGONSTORM,
};

const CHAR_VOID_WARDEN: StoryCharacterDef = {
  id: 'rf-void',
  name: 'Tezzeret, Capitão do Vazio',
  title: 'Corsário de Edge of Eternities',
  scryfallPortraitName: 'Tezzeret, Cruel Captain',
  aiProfile: 'RAMP',
  avatarTint: '#38bdf8',
  commanderCardId: 'wurmcoil-engine-perim',
  deckCardIds: DECK_ECLIPSE_CONTROL,
};

const CHAR_OONA: StoryCharacterDef = {
  id: 'rf-oona',
  name: 'Oona, Rainha das Fadas',
  title: 'Soberana do Eclipse de Lorwyn',
  scryfallPortraitName: 'Oona, Queen of the Fae',
  aiProfile: 'CONTROL',
  avatarTint: '#818cf8',
  commanderCardId: 'snapcaster-mage',
  deckCardIds: DECK_OMEN_HORROR,
};

const CHAR_VRASKA_FRACTURE: StoryCharacterDef = {
  id: 'rf-vraska',
  name: 'Vraska, a Silenciadora',
  title: 'Parceira de Jace nos Omenpaths',
  scryfallPortraitName: 'Vraska, the Silencer',
  aiProfile: 'COMBO',
  avatarTint: '#22c55e',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_OMEN_HORROR,
};

const CHAR_JACE_FRACTURE: StoryCharacterDef = {
  id: 'rf-jace',
  name: 'Jace Beleren, o Teórico',
  title: 'Arquiteto da Fratura da Realidade',
  scryfallPortraitName: 'Jace, the Mind Sculptor',
  aiProfile: 'COMBO',
  avatarTint: '#60a5fa',
  commanderCardId: 'snapcaster-mage',
  deckCardIds: DECK_ECLIPSE_CONTROL,
};

export const REALITY_FRACTURE_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'rf-ch1-duskmourn',
    expansionId: 'exp-reality-fracture-2026',
    chapterNumber: 1,
    title: 'A Casa Sem Saída',
    locationName: 'Duskmourn — Saguão Eterno',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'DREADHORDE',
    mapX: 18,
    mapY: 56,
    format: '1V1',
    difficulty: 3,
    colors: ['B', 'U'],
    loreSummary:
      'Duskmourn: House of Horror (2024) revelou um plano inteiro engolido por uma mansão viva controlada pelo demônio-mariposa Valgavoth. Através dos novos Caminhos dos Presságios, a Casa passou a abrir portas em outros mundos para atrair presas e capturar o jovem guia planar Loot.',
    synopsis:
      'Preso nos corredores infinitos da mansão viva de Valgavoth, use a Pilha com precisão para abrir uma porta de volta aos Caminhos dos Presságios.',
    opponents: [CHAR_VALGAVOTH],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Lâmpadas fluorescentes piscam em um corredor sem fim. As paredes respiram e o papel de parede parece sussurrar seu nome.',
      },
      {
        speakerName: 'Kaito Shizuki',
        speakerTitle: 'Ninja de Kamigawa',
        portraitScryfallName: 'Kaito, Bane of Nightmares',
        side: 'LEFT',
        line: 'Não olhe para as sombras! A Casa muda as portas de lugar toda vez que sentimos medo — mantenha Valgavoth ocupado enquanto abro a saída!',
      },
      {
        speakerName: 'Valgavoth, Devorador de Terror',
        speakerTitle: 'Senhor da Casa de Duskmourn',
        portraitScryfallName: 'Valgavoth, Terror Eater',
        side: 'RIGHT',
        line: 'Não existem mais muros externos. Cada Caminho dos Presságios agora desemboca no meu banquete.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Kaito Shizuki',
        speakerTitle: 'Ninja de Kamigawa',
        portraitScryfallName: 'Kaito, Bane of Nightmares',
        side: 'LEFT',
        line: 'A porta abriu! Pule agora antes que as escadas se dobrem sobre nós!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Do outro lado do portal, ventos escaldantes anunciam tempestades de dragões atravessando os céus de Tarkir.',
      },
    ],
    victoryEpilogue:
      'Você escapa da mansão de Valgavoth por um Caminho dos Presságios instável rumo às montanhas de Tarkir.',
    rewardGold: 220,
    rewardShards: 55,
    rewardXp: 190,
    playmatTheme: 'CITADEL',
    rewardCardId: 'fatal-push',
  },
  {
    id: 'rf-ch2-tarkir-dragonstorm',
    expansionId: 'exp-reality-fracture-2026',
    chapterNumber: 2,
    title: 'Tempestade Dracônica',
    locationName: 'Tarkir — Fenda dos Dragões',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'BEACON',
    mapX: 36,
    mapY: 38,
    format: '2V2',
    difficulty: 4,
    colors: ['R', 'G', 'W'],
    loreSummary:
      'Tarkir: Dragonstorm (Abr/2025) mostrou os cinco clãs de Tarkir ressurgindo enquanto tempestades dracônicas selvagens começaram a vazar pelos Omenpaths para outros planos — ameaçando desequilibrar o Multiverso inteiro.',
    synopsis:
      'Lute ao lado de Ugin para conter as tempestades dracônicas que transbordam pelos Omenpaths sob a fúria de Sarkhan e Valgavoth.',
    ally: CHAR_UGIN_TARKIR,
    opponents: [CHAR_DRAGON_TEMPEST, CHAR_VALGAVOTH],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Ciclones de fogo e relâmpago despejam ninhadas inteiras de dragões nos picos nevados de Tarkir.',
      },
      {
        speakerName: 'Ugin, Olho das Tempestades',
        speakerTitle: 'Dragão Espiritual',
        portraitScryfallName: 'Ugin, the Spirit Dragon',
        side: 'LEFT',
        line: 'As tempestades dracônicas estão vazando para fora de Tarkir! Fique ao meu lado para restaurar o equilíbrio antes que os clãs sejam reduzidos a cinzas.',
      },
      {
        speakerName: 'Sarkhan, Chama da Tempestade',
        speakerTitle: 'Arauto das Tempestades Dracônicas',
        portraitScryfallName: 'Sarkhan, Soul Aflame',
        side: 'RIGHT',
        line: 'Os dragões finalmente são livres para cruzar todos os horizontes! Nenhuma jaula espiritual vai contê-los agora!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Ugin, Olho das Tempestades',
        speakerTitle: 'Dragão Espiritual',
        portraitScryfallName: 'Ugin, the Spirit Dragon',
        side: 'LEFT',
        line: 'O vórtice central se fechou… mas senti a assinatura mental de Jace seguindo para além das fronteiras cósmicas.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Além da borda dos planos conhecidos, o vácuo estelar brilha com uma frota desconhecida.',
      },
    ],
    victoryEpilogue:
      'O olho da tempestade dracônica se aquieta em Tarkir, mas sinais estranhos ecoam da Fronteira das Eternidades.',
    rewardGold: 250,
    rewardShards: 65,
    rewardXp: 215,
    playmatTheme: 'DESERT',
    rewardCardId: 'shivan-dragon',
  },
  {
    id: 'rf-ch3-edge-of-eternities',
    expansionId: 'exp-reality-fracture-2026',
    chapterNumber: 3,
    title: 'Fronteira das Eternidades',
    locationName: 'Vazio Estelar — Estação Zero',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'CITADEL',
    mapX: 54,
    mapY: 62,
    format: '1V1',
    difficulty: 4,
    colors: ['U', 'W'],
    loreSummary:
      'Edge of Eternities (Ago/2025) levou Magic às fronteiras cósmicas do Sistema Sothera, fora do espaço planar tradicional. Entre singularidades estelares e naves arcanas, Tezzeret comanda forças obscuras em busca de artefatos capazes de reescrever o tecido da realidade.',
    synopsis:
      'Nos limites cósmicos além dos planos conhecidos, enfrente Tezzeret, Capitão do Vazio, para interceptar o mapa das anomalias.',
    opponents: [CHAR_VOID_WARDEN],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Anéis de luz gravitacional cercam a Estação Zero no espaço profundo de Sothera. O silêncio das estrelas é cortado pelo zumbido de etherium.',
      },
      {
        speakerName: 'Tezzeret, Capitão do Vazio',
        speakerTitle: 'Corsário de Edge of Eternities',
        portraitScryfallName: 'Tezzeret, Cruel Captain',
        side: 'RIGHT',
        line: 'Chegou até a borda do cosmos sem um mestre para guiar você? Impressionante — mas esta singularidade pertence a mim.',
      },
      {
        speakerName: 'Ugin, Olho das Tempestades',
        speakerTitle: 'Dragão Espiritual',
        portraitScryfallName: 'Ugin, the Spirit Dragon',
        side: 'LEFT',
        line: 'Não deixe Tezzeret estabilizar a chave estelar! Se ele entregá-la a Jace, o equilíbrio do Multiverso se romperá.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Tezzeret, Capitão do Vazio',
        speakerTitle: 'Corsário de Edge of Eternities',
        portraitScryfallName: 'Tezzeret, Cruel Captain',
        side: 'RIGHT',
        line: 'Leve as coordenadas se quiser… você só vai chegar a tempo de ver o eclipse de Lorwyn rasgar o céu.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O scanner trava em um plano dividido ao meio entre o sol eterno e a noite perpétua.',
      },
    ],
    victoryEpilogue:
      'Você recupera as coordenadas cósmicas que apontam diretamente para o eclipse permanente de Lorwyn.',
    rewardGold: 270,
    rewardShards: 70,
    rewardXp: 230,
    playmatTheme: 'ICE',
    rewardCardId: 'mana-crypt-relic',
  },
  {
    id: 'rf-ch4-lorwyn-eclipsed',
    expansionId: 'exp-reality-fracture-2026',
    chapterNumber: 4,
    title: 'Lorwyn Eclipsada',
    locationName: 'Lorwyn / Shadowmoor — O Eclipse',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'PLAZA',
    mapX: 72,
    mapY: 38,
    format: '1V1',
    difficulty: 4,
    colors: ['G', 'B', 'U'],
    loreSummary:
      'Lorwyn Eclipsed (Jan/2026) trouxe de volta o plano encantado de Lorwyn e sua face sombria, Shadowmoor, agora coexistindo sob um eclipse instável. As fadas de Oona manipulam memórias e sonhos enquanto os Omenpaths ameaçam colidir as duas metades do plano.',
    synopsis:
      'Sob o eclipse que mistura a luz de Lorwyn e as sombras de Shadowmoor, enfrente Oona, Rainha das Fadas, antes que a realidade se parta.',
    opponents: [CHAR_OONA],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Metade do bosque brilha em verão dourado; a outra metade mergulha em névoa lunar onde pesadelos ganham forma.',
      },
      {
        speakerName: 'Ugin, Olho das Tempestades',
        speakerTitle: 'Dragão Espiritual',
        portraitScryfallName: 'Ugin, the Spirit Dragon',
        side: 'LEFT',
        line: 'Lorwyn e Shadowmoor estão sobrepostas no mesmo instante! A corte das fadas está drenando o mana dessa fratura.',
      },
      {
        speakerName: 'Oona, Rainha das Fadas',
        speakerTitle: 'Soberana do Eclipse de Lorwyn',
        portraitScryfallName: 'Oona, Queen of the Fae',
        side: 'RIGHT',
        line: 'Sonho ou pesadelo, dia ou crepúsculo — todos os pensamentos que cruzam meu bosque pertencem à minha coroa.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Oona, Rainha das Fadas',
        speakerTitle: 'Soberana do Eclipse de Lorwyn',
        portraitScryfallName: 'Oona, Queen of the Fae',
        side: 'RIGHT',
        line: 'O eclipse já não obedece a mim… olhe para o horizonte: o próprio Multiverso está se partindo em dois!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Linhas luminosas convergem de Lorwyn, Tarkir e Strixhaven para um único ponto: a Fratura da Realidade.',
      },
    ],
    victoryEpilogue:
      'A ilusão de Oona se dissipa, revelando a convergência final desencadeada por Jace Beleren.',
    rewardGold: 300,
    rewardShards: 80,
    rewardXp: 255,
    playmatTheme: 'FOREST',
    rewardCardId: 'tarmogoyf',
  },
  {
    id: 'rf-ch5-reality-fracture',
    expansionId: 'exp-reality-fracture-2026',
    chapterNumber: 5,
    title: 'Fratura da Realidade',
    locationName: 'Convergência do Multiverso (Out/2026)',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'ECLIPSE',
    mapX: 88,
    mapY: 50,
    format: 'FFA4',
    difficulty: 5,
    colors: ['U', 'B', 'R', 'W'],
    loreSummary:
      'Reality Fracture (Out/2026) marca o grande clímax da saga dos Omenpaths: convencido de que o Multiverso atual está condenado a guerras sem fim, Jace Beleren tenta reescrever a realidade inteira com ajuda de Vraska — colocando planos e linhas do tempo em colisão.',
    synopsis:
      'Jace Beleren, Vraska e Tezzeret desencadeiam a Fratura da Realidade. Enfrente o clímax multiversal em mesa 4 jogadores!',
    opponents: [CHAR_JACE_FRACTURE, CHAR_VRASKA_FRACTURE, CHAR_VOID_WARDEN],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Fragmentos de Ravnica, Dominária, Tarkir e Lorwyn flutuam em órbita no centro da Fratura enquanto Jace ergue a matriz mental.',
      },
      {
        speakerName: 'Jace Beleren, o Teórico',
        speakerTitle: 'Arquiteto da Fratura da Realidade',
        portraitScryfallName: 'Jace, the Mind Sculptor',
        side: 'RIGHT',
        line: 'Quantas invasões ainda serão necessárias até entendermos? Vou apagar as cicatrizes de Bolas e Phyrexia e refazer o Multiverso do zero!',
      },
      {
        speakerName: 'Vraska, a Silenciadora',
        speakerTitle: 'Parceira de Jace nos Omenpaths',
        portraitScryfallName: 'Vraska, the Silencer',
        side: 'RIGHT',
        line: 'Se quiser defender este mundo quebrado, Planeswalker, prove na mesa que ele merece continuar existindo!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'A matriz da Fratura se desfaz em ondas de aurora azul e dourada. Os planos retornam às suas órbitas — marcados, mas livres.',
      },
      {
        speakerName: 'Ugin, Olho das Tempestades',
        speakerTitle: 'Dragão Espiritual',
        portraitScryfallName: 'Ugin, the Spirit Dragon',
        side: 'LEFT',
        line: 'Você preservou a história de trinta anos do Multiverso. Que seu nome ecoe de Terisiare até as estrelas.',
      },
    ],
    victoryEpilogue:
      'A Fratura da Realidade se estabiliza em um novo equilíbrio — toda a linha do tempo canônica de Magic (1994–2026) foi conquistada!',
    rewardGold: 480,
    rewardShards: 130,
    rewardXp: 360,
    playmatTheme: 'AURORA',
    rewardCardId: 'snapcaster-mage',
    rewardPrismatic: true,
  },
];

export const REALITY_FRACTURE_EXPANSION: StoryExpansionDef = {
  id: 'exp-reality-fracture-2026',
  name: 'Omenpaths & Reality Fracture',
  englishName: 'Omenpath Arc (2024–2026)',
  year: '2024–2026',
  eraOrder: 8,
  eraLabel: 'Era VIII — Omenpaths & Reality Fracture (2024–2026)',
  plane: 'Duskmourn · Tarkir · Sothera · Lorwyn',
  bannerScryfallArt: 'Jace, the Mind Sculptor',
  summary:
    'De Duskmourn e Tarkir: Dragonstorm até Edge of Eternities, Lorwyn Eclipsed e o clímax canônico Reality Fracture (Out/2026).',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Mestre da Fratura',
    rewardGold: 750,
    rewardShards: 190,
  },
  chapters: REALITY_FRACTURE_CHAPTERS,
};
