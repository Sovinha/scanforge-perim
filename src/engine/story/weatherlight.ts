import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_WHITE_KNIGHTS = [
  'plains', 'plains', 'plains', 'plains', 'plains', 'plains', 'island', 'island',
  'swords-to-plowshares', 'swords-to-plowshares', 'path-to-exile', 'thalia-guardian',
  'serra-angel', 'serra-angel', 'azorius-sky-judge', 'sol-ring', 'aether-vial-scanner',
  'brainstorm', 'counterspell', 'ponder-scroll', 'ornithopter', 'steel-overseer-bot',
  'myr-enforcer-perim', 'sphinx-revelation-echo',
];

const DECK_BLACK_PHYREXIA = [
  'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
  'dark-ritual', 'dark-ritual', 'fatal-push', 'fatal-push', 'thoughtseize-echo',
  'dark-confidant', 'gravecrawler-ghoul', 'vampire-nighthawk', 'sheoldred-apocalypse',
  'kroxa-flame-titan', 'cranial-plating', 'sol-ring', 'lightning-bolt', 'lava-spike',
  'wurmcoil-engine-perim', 'mox-opal',
];

const DECK_GREEN_DOMINARIA = [
  'forest', 'forest', 'forest', 'forest', 'forest', 'forest', 'plains', 'plains',
  'llanowar-elves', 'llanowar-elves', 'birds-of-paradise', 'rampant-growth',
  'cultivate', 'scavenging-ooze', 'tarmogoyf', 'questing-beast-perim',
  'primeval-titan', 'craterhoof-behemoth', 'sol-ring', 'swords-to-plowshares',
  'serra-angel', 'thalia-guardian', 'path-to-exile', 'ornithopter',
];

const DECK_RED_AGGRO = [
  'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'swamp', 'swamp',
  'goblin-guide', 'goblin-guide', 'monastery-swiftspear', 'ragavan-nimble-pilferer',
  'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'lava-spike',
  'kolaghan-command-echo', 'fury-incarnation', 'kroxa-flame-titan', 'shivan-dragon',
  'sol-ring', 'fatal-push', 'dark-ritual', 'cranial-plating',
];

const CHAR_VOLRATH: StoryCharacterDef = {
  id: 'wlt-volrath',
  name: 'Volrath, o Decaído',
  title: 'Evincar de Rath',
  scryfallPortraitName: 'Volrath the Fallen',
  aiProfile: 'CONTROL',
  avatarTint: '#a855f7',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_BLACK_PHYREXIA,
};

const CHAR_CROVAX: StoryCharacterDef = {
  id: 'wlt-crovax',
  name: 'Crovax, o Evincar Ascendente',
  title: 'Vampiro Corrompido de Rath',
  scryfallPortraitName: 'Ascendant Evincar',
  aiProfile: 'AGGRO',
  avatarTint: '#be123c',
  commanderCardId: 'vampire-nighthawk',
  deckCardIds: DECK_BLACK_PHYREXIA,
};

const CHAR_GERRARD: StoryCharacterDef = {
  id: 'wlt-gerrard',
  name: 'Gerrard Capashen',
  title: 'Capitão do Bons Ventos',
  scryfallPortraitName: 'Gerrard, Weatherlight Hero',
  aiProfile: 'AGGRO',
  avatarTint: '#f59e0b',
  commanderCardId: 'serra-angel',
  deckCardIds: DECK_WHITE_KNIGHTS,
};

const CHAR_SISAY: StoryCharacterDef = {
  id: 'wlt-sisay',
  name: 'Capitã Sisay',
  title: 'Comandante do Bons Ventos',
  scryfallPortraitName: 'Sisay, Weatherlight Captain',
  aiProfile: 'RAMP',
  avatarTint: '#fbbf24',
  commanderCardId: 'thalia-guardian',
  deckCardIds: DECK_GREEN_DOMINARIA,
};

const CHAR_ERTAI: StoryCharacterDef = {
  id: 'wlt-ertai',
  name: 'Ertai, Mago Corrompido',
  title: 'Sabotador do Legado',
  scryfallPortraitName: 'Ertai Resurrected',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'snapcaster-mage',
  deckCardIds: DECK_WHITE_KNIGHTS,
};

const CHAR_YAWGMOTH: StoryCharacterDef = {
  id: 'wlt-yawgmoth',
  name: 'Yawgmoth, Pai das Máquinas',
  title: 'Senhor de Phyrexia',
  scryfallPortraitName: 'Yawgmoth, Thran Physician',
  aiProfile: 'COMBO',
  avatarTint: '#10b981',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_BLACK_PHYREXIA,
};

const CHAR_URZA_INVASION: StoryCharacterDef = {
  id: 'wlt-urza',
  name: 'Urza, Arquiteto da Coalizão',
  title: 'Líder dos Nove Titãs',
  scryfallPortraitName: 'Urza, Lord High Artificer',
  aiProfile: 'CONTROL',
  avatarTint: '#5ec2e6',
  commanderCardId: 'wurmcoil-engine-perim',
  deckCardIds: DECK_WHITE_KNIGHTS,
};

const CHAR_TSABO: StoryCharacterDef = {
  id: 'wlt-tsabo',
  name: 'Tsabo Tavoc',
  title: 'General de Phyrexia',
  scryfallPortraitName: 'Tsabo Tavoc',
  aiProfile: 'AGGRO',
  avatarTint: '#ef4444',
  commanderCardId: 'kroxa-flame-titan',
  deckCardIds: DECK_RED_AGGRO,
};

const CHAR_MULTANI: StoryCharacterDef = {
  id: 'wlt-multani',
  name: 'Multani, Maro-Sorcerer',
  title: 'Guardião de Yavimaya',
  scryfallPortraitName: "Multani, Yavimaya's Avatar",
  aiProfile: 'RAMP',
  avatarTint: '#22c55e',
  commanderCardId: 'primeval-titan',
  deckCardIds: DECK_GREEN_DOMINARIA,
};

export const WEATHERLIGHT_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'wlt-ch1-rath-stronghold',
    expansionId: 'exp-weatherlight-1997',
    chapterNumber: 1,
    title: 'A Fortaleza de Rath',
    locationName: 'Rath — Fortaleza de Volrath',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'DREADHORDE',
    mapX: 18,
    mapY: 66,
    format: '1V1',
    difficulty: 2,
    playmatTheme: 'CITADEL',
    synopsis:
      'O navio planar Bons Ventos atravessa as tempestades de Rath para resgatar a Capitã Sisay das masmorras do Evincar Volrath.',
    colors: ['W', 'B', 'G'],
    loreSummary:
      'Tempest (1997) e Stronghold (1998) abriram a saga do Weatherlight: Rath era um plano artificial construído por Phyrexia com pedra-fluxo para se fundir a Dominária. Gerrard, Hanna, Karn e Mirri invadiram a Fortaleza para salvar Sisay e recuperar as peças do Legado.',
    opponents: [CHAR_VOLRATH],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Relâmpagos purpúreos rasgam o céu de pedra-fluxo de Rath enquanto o Bons Ventos raspa as torres da Fortaleza.',
      },
      {
        speakerName: 'Gerrard Capashen',
        speakerTitle: 'Capitão do Bons Ventos',
        portraitScryfallName: 'Gerrard, Weatherlight Hero',
        side: 'LEFT',
        line: 'Solte Sisay e devolva os artefatos do Legado, Volrath! Nossa tripulação não vai recuar.',
      },
      {
        speakerName: 'Volrath, o Decaído',
        speakerTitle: 'Evincar de Rath',
        portraitScryfallName: 'Volrath the Fallen',
        side: 'RIGHT',
        line: 'Meu irmão adotivo sempre foi um tolo. Rath foi moldada em pedra-fluxo para esmagar você e toda a sua tripulação.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Capitã Sisay',
        speakerTitle: 'Comandante do Bons Ventos',
        portraitScryfallName: 'Sisay, Weatherlight Captain',
        side: 'LEFT',
        line: 'Os motores de Thran estão carregados! Abram o portal planar antes que a Fortaleza feche o cerco!',
      },
      {
        speakerName: 'Volrath, o Decaído',
        speakerTitle: 'Evincar de Rath',
        portraitScryfallName: 'Volrath the Fallen',
        side: 'RIGHT',
        line: 'Fujam enquanto podem… em breve, Rath inteira cairá sobre os céus de Dominária.',
      },
    ],
    victoryEpilogue:
      'Com Volrath recuando nas sombras da Fortaleza, o Bons Ventos salta pelo portal planar levando Sisay e as peças do Legado.',
    rewardGold: 120,
    rewardShards: 30,
    rewardXp: 110,
    rewardCardId: 'serra-angel',
  },
  {
    id: 'wlt-ch2-tolarian-academy',
    expansionId: 'exp-weatherlight-1997',
    chapterNumber: 2,
    title: 'A Academia de Tolaria',
    locationName: 'Tolaria — Câmara Temporal',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'CITADEL',
    mapX: 36,
    mapY: 38,
    format: '1V1',
    difficulty: 3,
    playmatTheme: 'ICE',
    synopsis:
      'Nos corredores fraturados da Academia de Tolaria, Ertai corrompido tenta sabotar os registros temporais de Urza.',
    colors: ['W', 'B', 'G'],
    loreSummary:
      'Urza’s Saga (1998) revelou os séculos de preparação de Urza em Tolaria, onde criou o golem de prata Karn para viajar no tempo. Após o desastre temporal que congelou metade da ilha, agentes phyrexianos infiltraram-se para destruir o projeto do Legado.',
    opponents: [CHAR_ERTAI],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Relógios de bronze giram ao contrário nas salas de Tolaria; bolhas de tempo lento prendem gotas de chuva no ar.',
      },
      {
        speakerName: 'Urza, Arquiteto da Coalizão',
        speakerTitle: 'Líder dos Nove Titãs',
        portraitScryfallName: 'Urza, Lord High Artificer',
        side: 'LEFT',
        line: 'Ertai foi abandonado em Rath e corrompido pelo óleo. Não permita que ele alcance a câmara de Karn.',
      },
      {
        speakerName: 'Ertai, Mago Corrompido',
        speakerTitle: 'Sabotador do Legado',
        portraitScryfallName: 'Ertai Resurrected',
        side: 'RIGHT',
        line: 'Vocês me deixaram para trás! Agora eu domino a Pilha e cada feitiço seu morrerá antes de tocar o chão.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Ertai, Mago Corrompido',
        speakerTitle: 'Sabotador do Legado',
        portraitScryfallName: 'Ertai Resurrected',
        side: 'RIGHT',
        line: 'Impossível… minha anulação foi quebrada! Phyrexia já conhece a rota de Dominária!',
      },
      {
        speakerName: 'Urza, Arquiteto da Coalizão',
        speakerTitle: 'Líder dos Nove Titãs',
        portraitScryfallName: 'Urza, Lord High Artificer',
        side: 'LEFT',
        line: 'Os registros do Legado estão salvos. Avise Yavimaya: a Invasão começou.',
      },
    ],
    victoryEpilogue:
      'As fendas temporais de Tolaria são estabilizadas e os planos finais do Legado chegam às mãos da Coalizão.',
    rewardGold: 150,
    rewardShards: 35,
    rewardXp: 130,
    rewardCardId: 'counterspell',
  },
  {
    id: 'wlt-ch3-coalition-front',
    expansionId: 'exp-weatherlight-1997',
    chapterNumber: 3,
    title: 'A Frente da Coalizão',
    locationName: 'Yavimaya — Fronteira Verde',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'SHIELD',
    mapX: 54,
    mapY: 58,
    format: '2V2',
    difficulty: 3,
    playmatTheme: 'FOREST',
    synopsis:
      'Portais phyrexianos rasgam os céus de Dominária. Lute ao lado de Multani contra a vanguarda brutal de Tsabo Tavoc e Crovax.',
    colors: ['W', 'B', 'G'],
    loreSummary:
      'Invasion (2000) e Planeshift (2001) marcaram a colisão de Rath sobre Dominária. Benália, Keld, Llanowar e a floresta viva de Yavimaya formaram a Coalizão sob o estandarte de cinco cores para conter a maré de ferro de Tsabo Tavoc e do novo Evincar, Crovax.',
    ally: CHAR_MULTANI,
    opponents: [CHAR_TSABO, CHAR_CROVAX],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Nuvens de cinza cobrem as copas ancestrais de Yavimaya enquanto naves-aranha phyrexianas descem pelos portais.',
      },
      {
        speakerName: 'Multani, Maro-Sorcerer',
        speakerTitle: 'Guardião de Yavimaya',
        portraitScryfallName: "Multani, Yavimaya's Avatar",
        side: 'LEFT',
        line: 'A própria floresta ergue raízes colossais para esmagar os invasores de ferro. Lute comigo, Planeswalker!',
      },
      {
        speakerName: 'Tsabo Tavoc',
        speakerTitle: 'General de Phyrexia',
        portraitScryfallName: 'Tsabo Tavoc',
        side: 'RIGHT',
        line: 'Queimem as árvores! Crovax, cerque o flanco — nada orgânico sobreviverá à perfeição!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Crovax, o Evincar Ascendente',
        speakerTitle: 'Vampiro Corrompido de Rath',
        portraitScryfallName: 'Ascendant Evincar',
        side: 'RIGHT',
        line: 'Recuar para as fortalezas de Urborg! A floresta é forte demais sem a bênção do Pai das Máquinas.',
      },
      {
        speakerName: 'Multani, Maro-Sorcerer',
        speakerTitle: 'Guardião de Yavimaya',
        portraitScryfallName: "Multani, Yavimaya's Avatar",
        side: 'LEFT',
        line: 'Yavimaya respira mais um dia. Mas Urza prepara uma ofensiva direta ao coração de Phyrexia.',
      },
    ],
    victoryEpilogue:
      'Yavimaya resiste à primeira onda e a Coalizão ganha tempo vital para o contra-ataque dos Nove Titãs.',
    rewardGold: 190,
    rewardShards: 45,
    rewardXp: 160,
    rewardCardId: 'primeval-titan',
  },
  {
    id: 'wlt-ch4-nine-titans',
    expansionId: 'exp-weatherlight-1997',
    chapterNumber: 4,
    title: 'Os Nove Titãs',
    locationName: 'Phyrexia — Nona Esfera',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'BEACON',
    mapX: 72,
    mapY: 36,
    format: 'FFA4',
    difficulty: 4,
    playmatTheme: 'DESERT',
    synopsis:
      'Urza lidera os Nove Titãs em armaduras colossais dentro da Nona Esfera, mas traições explodem em uma mesa 4P caótica.',
    colors: ['W', 'B', 'G'],
    loreSummary:
      'Para encerrar a guerra, Urza reuniu nove Planeswalkers em armaduras titânicas para detonar bombas de alma no núcleo de Phyrexia. Porém, diante do esplendor sombrio de Yawgmoth, a mente de Urza vacilou e antigas rivalidades transformaram a incursão em caos.',
    opponents: [CHAR_URZA_INVASION, CHAR_TSABO, CHAR_ERTAI],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Os motores titânicos retumbam na Nona Esfera de Phyrexia. O ar cheira a óleo fervente e traição.',
      },
      {
        speakerName: 'Urza, Arquiteto da Coalizão',
        speakerTitle: 'Líder dos Nove Titãs',
        portraitScryfallName: 'Urza, Lord High Artificer',
        side: 'RIGHT',
        line: 'Parem as bombas! Vocês não entendem a genialidade deste plano — cada decisão aqui custará um mundo inteiro!',
      },
      {
        speakerName: 'Capitã Sisay',
        speakerTitle: 'Comandante do Bons Ventos',
        portraitScryfallName: 'Sisay, Weatherlight Captain',
        side: 'LEFT',
        line: 'Urza perdeu o controle sob a influência de Yawgmoth! Sobreviva ao fogo cruzado e abra passagem para Dominária!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'As câmaras da Nona Esfera colapsam em chamas esmeraldas, mas uma sombra infinita já atravessa o portal rumo a Dominária.',
      },
      {
        speakerName: 'Gerrard Capashen',
        speakerTitle: 'Capitão do Bons Ventos',
        portraitScryfallName: 'Gerrard, Weatherlight Hero',
        side: 'LEFT',
        line: 'Yawgmoth entrou em Dominária em pessoa! Reúnam todas as peças do Legado — o confronto final é em Urborg!',
      },
    ],
    victoryEpilogue:
      'As defesas da Nona Esfera desabam, mas o próprio Yawgmoth surge nos céus de Dominária para o ato final.',
    rewardGold: 220,
    rewardShards: 55,
    rewardXp: 190,
    rewardCardId: 'wurmcoil-engine-perim',
  },
  {
    id: 'wlt-ch5-legacy-weapon',
    expansionId: 'exp-weatherlight-1997',
    chapterNumber: 5,
    title: 'A Arma do Legado',
    locationName: 'Dominária — Céus de Urborg',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'ECLIPSE',
    mapX: 88,
    mapY: 54,
    format: '2V2',
    difficulty: 5,
    playmatTheme: 'CITADEL',
    synopsis:
      'Yawgmoth manifesta-se como uma nuvem viva de morte sobre Urborg. Una-se a Gerrard para disparar a Arma do Legado.',
    colors: ['W', 'B', 'G'],
    loreSummary:
      'Apocalypse (2001) encerrou a maior saga clássica de Magic: ao unir as Pedras de Poder dos olhos de Urza, o casco vivo do Bons Ventos e o coração de prata de Karn, Gerrard sacrificou-se para canalizar mana branco puro e destruir o Pai das Máquinas.',
    ally: CHAR_GERRARD,
    opponents: [CHAR_YAWGMOTH, CHAR_CROVAX],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O céu inteiro de Urborg transforma-se em uma mortalha negra pulsante. Os mortos erguem-se ao comando de um deus de óleo.',
      },
      {
        speakerName: 'Yawgmoth, Pai das Máquinas',
        speakerTitle: 'Senhor de Phyrexia',
        portraitScryfallName: 'Yawgmoth, Thran Physician',
        side: 'RIGHT',
        line: 'Eu sou a praga e a cura. Nove mil anos de planejamento culminam neste instante — Dominária será Phyrexia!',
      },
      {
        speakerName: 'Gerrard Capashen',
        speakerTitle: 'Capitão do Bons Ventos',
        portraitScryfallName: 'Gerrard, Weatherlight Hero',
        side: 'LEFT',
        line: 'Karn, segure a matriz! Pelo sacrifício de Hanna, Urza e toda a tripulação — dispare o Legado AGORA!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Um pilar de luz branca pura rasga a nuvem de Yawgmoth ao meio. Das cinzas do Legado, Karn ascende como um novo Planeswalker.',
      },
      {
        speakerName: 'Capitã Sisay',
        speakerTitle: 'Comandante do Bons Ventos',
        portraitScryfallName: 'Sisay, Weatherlight Captain',
        side: 'LEFT',
        line: 'O céu voltou a ser azul… Dominária sobreviveu. Nunca esqueceremos quem pagou o preço pela nossa liberdade.',
      },
    ],
    victoryEpilogue:
      'A luz branca do Legado pulveriza a nuvem sombria de Yawgmoth. Dominária está salva e a Era da Invasão chega ao fim.',
    rewardGold: 320,
    rewardShards: 80,
    rewardXp: 260,
    rewardCardId: 'sheoldred-apocalypse',
    rewardPrismatic: true,
  },
];

export const WEATHERLIGHT_EXPANSION: StoryExpansionDef = {
  id: 'exp-weatherlight-1997',
  name: 'Saga Weatherlight & Invasão',
  englishName: 'Tempest to Apocalypse',
  year: '1997–2001',
  eraOrder: 2,
  eraLabel: 'Era II — Saga Weatherlight & Invasão (1997–2001)',
  plane: 'Rath · Tolaria · Dominária',
  bannerScryfallArt: 'Weatherlight',
  summary:
    'A tripulação do Bons Ventos enfrenta Rath, os colapsos de Tolaria e a Invasão Phyrexiana liderada por Yawgmoth.',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Herói do Bons Ventos',
    rewardGold: 500,
    rewardShards: 120,
  },
  chapters: WEATHERLIGHT_CHAPTERS,
};
