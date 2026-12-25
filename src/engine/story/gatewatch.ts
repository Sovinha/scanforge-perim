import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_GATEWATCH_UW = [
  'island', 'island', 'island', 'island', 'plains', 'plains', 'plains', 'plains',
  'counterspell', 'counterspell', 'brainstorm', 'ponder-scroll', 'snapcaster-mage',
  'swords-to-plowshares', 'path-to-exile', 'thalia-guardian', 'serra-angel',
  'azorius-sky-judge', 'sphinx-revelation-echo', 'sol-ring', 'aether-vial-scanner',
  'ornithopter', 'steel-overseer-bot', 'wurmcoil-engine-perim',
];

const DECK_RED_CHANDRA = [
  'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'forest', 'forest',
  'goblin-guide', 'goblin-guide', 'monastery-swiftspear', 'ragavan-nimble-pilferer',
  'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'lava-spike',
  'fury-incarnation', 'shivan-dragon', 'kroxa-flame-titan', 'sol-ring',
  'llanowar-elves', 'tarmogoyf', 'questing-beast-perim', 'mox-opal',
];

const DECK_ELDRITCH = [
  'swamp', 'swamp', 'swamp', 'swamp', 'island', 'island', 'island', 'island',
  'dark-ritual', 'fatal-push', 'fatal-push', 'thoughtseize-echo', 'dark-confidant',
  'vampire-nighthawk', 'gravecrawler-ghoul', 'sheoldred-apocalypse', 'sheoldred-apocalypse',
  'counterspell', 'brainstorm', 'snapcaster-mage', 'wurmcoil-engine-perim',
  'sol-ring', 'mana-crypt-relic', 'cranial-plating',
];

const DECK_BOLAS_GRIXIS = [
  'island', 'island', 'island', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
  'blood-crypt', 'counterspell', 'lightning-bolt', 'fatal-push', 'thoughtseize-echo',
  'brainstorm', 'ponder-scroll', 'snapcaster-mage', 'nicol-bolas-dragon-god',
  'kroxa-flame-titan', 'sheoldred-apocalypse', 'kolaghan-command-echo', 'shivan-dragon',
  'dark-ritual', 'sol-ring', 'dreadhorde-butcher',
];

const CHAR_CHANDRA: StoryCharacterDef = {
  id: 'gw-chandra',
  name: 'Chandra Nalaar',
  title: 'Piromante dos Sentinelas (Aliada)',
  scryfallPortraitName: 'Chandra, Torch of Defiance',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'chandra-fire-artisan',
  deckCardIds: DECK_RED_CHANDRA,
};

const CHAR_ULAMOG: StoryCharacterDef = {
  id: 'gw-ulamog',
  name: 'Ulamog, a Fome Incessante',
  title: 'Titã Eldrazi de Zendikar',
  scryfallPortraitName: 'Ulamog, the Ceaseless Hunger',
  aiProfile: 'RAMP',
  avatarTint: '#94a3b8',
  commanderCardId: 'wurmcoil-engine-perim',
  deckCardIds: DECK_ELDRITCH,
};

const CHAR_OB_NIXILIS: StoryCharacterDef = {
  id: 'gw-ob-nixilis',
  name: 'Ob Nixilis Reaceso',
  title: 'Demônio Traidor de Zendikar',
  scryfallPortraitName: 'Ob Nixilis Reignited',
  aiProfile: 'CONTROL',
  avatarTint: '#dc2626',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_ELDRITCH,
};

const CHAR_EMRAKUL: StoryCharacterDef = {
  id: 'gw-emrakul',
  name: 'Emrakul, o Fim Prometido',
  title: 'Aberração Lunar de Innistrad',
  scryfallPortraitName: 'Emrakul, the Promised End',
  aiProfile: 'COMBO',
  avatarTint: '#a855f7',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_ELDRITCH,
};

const CHAR_TEZZERET: StoryCharacterDef = {
  id: 'gw-tezzeret',
  name: 'Tezzeret, Mestre da Ponte',
  title: 'Agente de Nicol Bolas',
  scryfallPortraitName: 'Tezzeret, Master of the Bridge',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'azorius-sky-judge',
  deckCardIds: DECK_GATEWATCH_UW,
};

const CHAR_BOLAS_AMONKHET: StoryCharacterDef = {
  id: 'gw-bolas-akh',
  name: 'Nicol Bolas, Deus-Faraó',
  title: 'Arquiteto de Amonkhet',
  scryfallPortraitName: 'Nicol Bolas, God-Pharaoh',
  aiProfile: 'COMBO',
  avatarTint: '#ef4444',
  commanderCardId: 'nicol-bolas-dragon-god',
  deckCardIds: DECK_BOLAS_GRIXIS,
};

const CHAR_SCARAB_GOD: StoryCharacterDef = {
  id: 'gw-scarab-god',
  name: 'O Deus Escaravelho',
  title: 'Senhor dos Eternos de Lazotep',
  scryfallPortraitName: 'The Scarab God',
  aiProfile: 'CONTROL',
  avatarTint: '#2563eb',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_ELDRITCH,
};

const CHAR_LOCUST_GOD: StoryCharacterDef = {
  id: 'gw-locust-god',
  name: 'O Deus Gafanhoto',
  title: 'Enxame do Hekma',
  scryfallPortraitName: 'The Locust God',
  aiProfile: 'AGGRO',
  avatarTint: '#f59e0b',
  commanderCardId: 'kroxa-flame-titan',
  deckCardIds: DECK_RED_CHANDRA,
};

export const GATEWATCH_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'gw-ch1-oath-of-gatewatch',
    expansionId: 'exp-gatewatch-2015',
    chapterNumber: 1,
    title: 'O Juramento dos Sentinelas',
    locationName: 'Zendikar — Portal do Mar',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'SHIELD',
    mapX: 20,
    mapY: 54,
    format: '2V2',
    difficulty: 3,
    colors: ['W', 'U', 'R', 'G'],
    loreSummary:
      'Battle for Zendikar e Oath of the Gatewatch (2015–2016) uniram Gideon, Jace, Nissa e Chandra sob o Juramento dos Sentinelas. Após Ob Nixilis sabotar os hedros e invocar Kozilek, Nissa canalizou as linhas ley de Zendikar para que Chandra incinerasse Ulamog e Kozilek.',
    synopsis:
      'Ulamog avança sobre o Portal do Mar enquanto Ob Nixilis tenta destruir os hedros. Lute ao lado de Chandra para selar o Juramento.',
    ally: CHAR_CHANDRA,
    opponents: [CHAR_ULAMOG, CHAR_OB_NIXILIS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'As muralhas do Portal do Mar estremecem enquanto tentáculos pálidos de Ulamog se erguem do oceano fervendo em pó.',
      },
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante dos Sentinelas',
        portraitScryfallName: 'Chandra, Torch of Defiance',
        side: 'LEFT',
        line: 'Nissa conectou todas as linhas ley de Zendikar! Por este mundo e por todos os outros — nós vamos vigiar!',
      },
      {
        speakerName: 'Ob Nixilis Reaceso',
        speakerTitle: 'Demônio Traidor de Zendikar',
        portraitScryfallName: 'Ob Nixilis Reignited',
        side: 'RIGHT',
        line: 'Um juramento patético! Assistirei com prazer enquanto Ulamog devora cada um de vocês!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Um inferno de fogo puro percorre as linhas ley e reduz Ulamog e Kozilek a cinzas estelares. Zendikar sobrevive.',
      },
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante dos Sentinelas',
        portraitScryfallName: 'Chandra, Torch of Defiance',
        side: 'LEFT',
        line: 'Conseguimos! Mas Jace acaba de enviar um chamado urgente de Innistrad — o terceiro titã está lá.',
      },
    ],
    victoryEpilogue:
      'Os titãs Eldrazi caem sob o fogo combinado dos Sentinelas. A aliança interplanar é selada.',
    rewardGold: 180,
    rewardShards: 45,
    rewardXp: 155,
    playmatTheme: 'FOREST',
    rewardCardId: 'fury-incarnation',
  },
  {
    id: 'gw-ch2-eldritch-moon',
    expansionId: 'exp-gatewatch-2015',
    chapterNumber: 2,
    title: 'Lua Arcana',
    locationName: 'Innistrad — Lua de Prata',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'ECLIPSE',
    mapX: 42,
    mapY: 36,
    format: '1V1',
    difficulty: 4,
    colors: ['U', 'B'],
    loreSummary:
      'Shadows over Innistrad e Eldritch Moon (2016) revelaram que Nahiri atraiu Emrakul para Innistrad em vingança contra Sorin. A presença do titã distorceu corpos e mentes até que a própria Emrakul guiou o pergaminho de Tamiyo para se selar dentro da Lua de Prata.',
    synopsis:
      'O céu de Innistrad se curva sob a silhueta colossal de Emrakul. Resista à distorção mental e complete o selo lunar com Tamiyo.',
    opponents: [CHAR_EMRAKUL],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'As nuvens sobre Thraben assumem o formato de treliças vivas. Sussurros simultâneos ecoam dentro da mente de cada sobrevivente.',
      },
      {
        speakerName: 'Tamiyo, Sábia Lunar',
        speakerTitle: 'Escriba de Kamigawa',
        portraitScryfallName: 'Tamiyo, Field Researcher',
        side: 'LEFT',
        line: 'Meus pergaminhos estão sendo reescritos pela própria presença dela! Mantenha sua mente firme enquanto fecho o círculo da Lua de Prata!',
      },
      {
        speakerName: 'Emrakul, o Fim Prometido',
        speakerTitle: 'Aberração Lunar de Innistrad',
        portraitScryfallName: 'Emrakul, the Promised End',
        side: 'RIGHT',
        line: 'Este mundo ainda não está pronto. O tempo não é meu — eu mesma escolherei o silêncio da lua.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Um feixe prateado puxa a forma imensa de Emrakul para o interior da lua cheia de Innistrad. A loucura recua lentamente.',
      },
      {
        speakerName: 'Tamiyo, Sábia Lunar',
        speakerTitle: 'Escriba de Kamigawa',
        portraitScryfallName: 'Tamiyo, Field Researcher',
        side: 'LEFT',
        line: 'Ela… ela nos ajudou a selá-la. Que os céus nos protejam no dia em que ela decidir acordar.',
      },
    ],
    victoryEpilogue:
      'Emrakul é aprisionada dentro da Lua de Prata, encerrando a ameaça imediata dos titãs Eldrazi.',
    rewardGold: 210,
    rewardShards: 50,
    rewardXp: 180,
    playmatTheme: 'ICE',
    rewardCardId: 'thoughtseize-echo',
  },
  {
    id: 'gw-ch3-kaladesh-bridge',
    expansionId: 'exp-gatewatch-2015',
    chapterNumber: 3,
    title: 'A Ponte Planar de Kaladesh',
    locationName: 'Kaladesh — Feira dos Inventores',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'PLAZA',
    mapX: 64,
    mapY: 60,
    format: '1V1',
    difficulty: 4,
    colors: ['U', 'B'],
    loreSummary:
      'Kaladesh e Aether Revolt (2016–2017) mostraram a revolta popular em Ghirapur contra o Consulado. Por trás da Feira dos Inventores, Tezzeret confiscou o portal inventado por Rashmi — a Ponte Planar — capaz de transportar matéria inorgânica e exércitos inteiros entre planos.',
    synopsis:
      'Na Feira dos Inventores em Ghirapur, Tezzeret confisca o protótipo da Ponte Planar. Enfrente seus construtos antes que o portal abra.',
    opponents: [CHAR_TEZZERET],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Cúpulas douradas de éter azul iluminam Ghirapur enquanto autômatos do Consulado cercam o salão principal da Feira.',
      },
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante dos Sentinelas',
        portraitScryfallName: 'Chandra, Torch of Defiance',
        side: 'LEFT',
        line: 'Tezzeret está roubando a invenção de Rashmi! Se ele levar esse portal para fora de Kaladesh, nenhum plano estará seguro!',
      },
      {
        speakerName: 'Tezzeret, Mestre da Ponte',
        speakerTitle: 'Agente de Nicol Bolas',
        portraitScryfallName: 'Tezzeret, Master of the Bridge',
        side: 'RIGHT',
        line: 'Tarde demais, rebeldes. A Ponte Planar já está fundida ao meu braço de etherium — e meu mestre aguarda em Amonkhet.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Tezzeret, Mestre da Ponte',
        speakerTitle: 'Agente de Nicol Bolas',
        portraitScryfallName: 'Tezzeret, Master of the Bridge',
        side: 'RIGHT',
        line: 'Você venceu esta escaramuça, mas o núcleo da Ponte já é meu. Nos veremos sob os dois sóis!',
      },
      {
        speakerName: 'Chandra Nalaar',
        speakerTitle: 'Piromante dos Sentinelas',
        portraitScryfallName: 'Chandra, Torch of Defiance',
        side: 'LEFT',
        line: 'Amonkhet… ele mencionou o mestre dele. Só pode ser Nicol Bolas. Precisamos ir atrás dele agora!',
      },
    ],
    victoryEpilogue:
      'Ghirapur é libertada do Consulado, mas Tezzeret escapa com a Ponte Planar rumo ao deserto de Amonkhet.',
    rewardGold: 230,
    rewardShards: 60,
    rewardXp: 200,
    playmatTheme: 'AURORA',
    rewardCardId: 'aether-vial-scanner',
  },
  {
    id: 'gw-ch4-hour-of-devastation',
    expansionId: 'exp-gatewatch-2015',
    chapterNumber: 4,
    title: 'A Hora da Devastação',
    locationName: 'Amonkhet — Naktamun',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'DREADHORDE',
    mapX: 86,
    mapY: 46,
    format: 'FFA4',
    difficulty: 5,
    colors: ['U', 'B', 'R'],
    loreSummary:
      'Amonkhet e Hour of Devastation (2017) revelaram o plano de décadas de Nicol Bolas: ele reescreveu a religião de Amonkhet para forjar guerreiros de elite revestidos em lazotep — os Eternos. Ao retornar como o Deus-Faraó, despertou os deuses corrompidos e esmagou os Sentinelas.',
    synopsis:
      'Sob o alinhamento dos dois sóis, Nicol Bolas desperta os Deuses Escaravelho e Gafanhoto em Naktamun. Sobreviva à mesa 4P suprema!',
    opponents: [CHAR_BOLAS_AMONKHET, CHAR_SCARAB_GOD, CHAR_LOCUST_GOD],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O Segundo Sol encaixa-se exatamente entre os chifres monumentais de Naktamun. O Rio Luxa torna-se sangue e a barreira do Hekma desaba.',
      },
      {
        speakerName: 'Nicol Bolas, Deus-Faraó',
        speakerTitle: 'Arquiteto de Amonkhet',
        portraitScryfallName: 'Nicol Bolas, God-Pharaoh',
        side: 'RIGHT',
        line: 'Bem-vindos à minha forja! Os Sentinelas eram apenas peças descartáveis. Agora conheçam meus Eternos de lazotep e meus deuses!',
      },
      {
        speakerName: 'O Deus Escaravelho',
        speakerTitle: 'Senhor dos Eternos de Lazotep',
        portraitScryfallName: 'The Scarab God',
        side: 'RIGHT',
        line: '— [Milhares de guerreiros azul-metálicos erguem-se das tumbas em silêncio absoluto.] —',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Nicol Bolas, Deus-Faraó',
        speakerTitle: 'Arquiteto de Amonkhet',
        portraitScryfallName: 'Nicol Bolas, God-Pharaoh',
        side: 'RIGHT',
        line: 'Impressive… você sobreviveu à Hora da Devastação. Então venha até Ravnica — lá colherei todas as centelhas do Multiverso!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Os Sentinelas dispersam-se feridos pelos planos com um único aviso: o exército de Eternos e a Ponte Planar marcham para Ravnica.',
      },
    ],
    victoryEpilogue:
      'Você escapa de Naktamun levando o aviso decisivo: o ato final de Nicol Bolas será a Guerra da Centelha em Ravnica.',
    rewardGold: 300,
    rewardShards: 75,
    rewardXp: 245,
    playmatTheme: 'DESERT',
    rewardCardId: 'kroxa-flame-titan',
    rewardPrismatic: true,
  },
];

export const GATEWATCH_EXPANSION: StoryExpansionDef = {
  id: 'exp-gatewatch-2015',
  name: 'A Era dos Sentinelas',
  englishName: 'The Gatewatch Arc',
  year: '2015–2018',
  eraOrder: 5,
  eraLabel: 'Era V — A Era dos Sentinelas (2015–2018)',
  plane: 'Zendikar · Innistrad · Kaladesh · Amonkhet',
  bannerScryfallArt: 'Oath of Gideon',
  summary:
    'O Juramento dos Sentinelas, o selamento de Emrakul na Lua de Prata, a Ponte Planar em Kaladesh e a armadilha de Nicol Bolas em Amonkhet.',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Sentinela Juramentado',
    rewardGold: 550,
    rewardShards: 140,
  },
  chapters: GATEWATCH_CHAPTERS,
};
