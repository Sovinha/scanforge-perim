import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_METAL = [
  'island', 'island', 'island', 'island', 'plains', 'plains', 'plains', 'plains',
  'sol-ring', 'sol-ring', 'mox-opal', 'ornithopter', 'steel-overseer-bot', 'steel-overseer-bot',
  'myr-enforcer-perim', 'wurmcoil-engine-perim', 'cranial-plating', 'counterspell',
  'brainstorm', 'ponder-scroll', 'swords-to-plowshares', 'path-to-exile',
  'azorius-sky-judge', 'snapcaster-mage',
];

const DECK_KAMI = [
  'forest', 'forest', 'forest', 'forest', 'forest', 'plains', 'plains', 'plains',
  'llanowar-elves', 'birds-of-paradise', 'rampant-growth', 'cultivate',
  'tarmogoyf', 'scavenging-ooze', 'questing-beast-perim', 'primeval-titan',
  'craterhoof-behemoth', 'serra-angel', 'thalia-guardian', 'swords-to-plowshares',
  'path-to-exile', 'sol-ring', 'aether-vial-scanner', 'ornithopter',
];

const DECK_RAVNICA_GUILD = [
  'swamp', 'swamp', 'swamp', 'swamp', 'island', 'island', 'island', 'island',
  'counterspell', 'brainstorm', 'ponder-scroll', 'fatal-push', 'fatal-push',
  'thoughtseize-echo', 'dark-confidant', 'snapcaster-mage', 'vampire-nighthawk',
  'sheoldred-apocalypse', 'sol-ring', 'dark-ritual', 'gravecrawler-ghoul',
  'azorius-sky-judge', 'sphinx-revelation-echo', 'wurmcoil-engine-perim',
];

const DECK_TIME_RIFT = [
  'mountain', 'mountain', 'mountain', 'mountain', 'island', 'island', 'island', 'island',
  'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'lava-spike',
  'goblin-guide', 'monastery-swiftspear', 'ragavan-nimble-pilferer',
  'snapcaster-mage', 'counterspell', 'brainstorm', 'fury-incarnation',
  'shivan-dragon', 'kroxa-flame-titan', 'kolaghan-command-echo', 'sol-ring', 'mox-opal',
];

const CHAR_MEMNARCH: StoryCharacterDef = {
  id: 'mnd-memnarch',
  name: 'Memnarch, Guardião de Mirrodin',
  title: 'Arquiteto do Plano Metálico',
  scryfallPortraitName: 'Memnarch',
  aiProfile: 'CONTROL',
  avatarTint: '#38bdf8',
  commanderCardId: 'wurmcoil-engine-perim',
  deckCardIds: DECK_METAL,
};

const CHAR_GLISSA: StoryCharacterDef = {
  id: 'mnd-glissa',
  name: 'Glissa, Buscadora do Sol',
  title: 'Campeã de Mirrodin (Aliada)',
  scryfallPortraitName: 'Glissa Sunseeker',
  aiProfile: 'RAMP',
  avatarTint: '#22c55e',
  commanderCardId: 'questing-beast-perim',
  deckCardIds: DECK_KAMI,
};

const CHAR_KODA: StoryCharacterDef = {
  id: 'mnd-konda',
  name: 'Daimyo Konda',
  title: 'Senhor de Eiganjo',
  scryfallPortraitName: 'Konda, Lord of Eiganjo',
  aiProfile: 'RAMP',
  avatarTint: '#f59e0b',
  commanderCardId: 'serra-angel',
  deckCardIds: DECK_KAMI,
};

const CHAR_TOSHIRO: StoryCharacterDef = {
  id: 'mnd-toshiro',
  name: 'Toshiro Umezawa',
  title: 'Fora-da-Lei de Kamigawa',
  scryfallPortraitName: 'Toshiro Umezawa',
  aiProfile: 'AGGRO',
  avatarTint: '#a855f7',
  commanderCardId: 'dark-confidant',
  deckCardIds: DECK_RAVNICA_GUILD,
};

const CHAR_SZADEK: StoryCharacterDef = {
  id: 'mnd-szadek',
  name: 'Szadek, Senhor dos Segredos',
  title: 'Parun da Casa Dimir',
  scryfallPortraitName: 'Szadek, Lord of Secrets',
  aiProfile: 'CONTROL',
  avatarTint: '#6366f1',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_RAVNICA_GUILD,
};

const CHAR_SAVRA: StoryCharacterDef = {
  id: 'mnd-savra',
  name: 'Savra, Rainha dos Golgari',
  title: 'Conspiradora do Subterrâneo',
  scryfallPortraitName: 'Savra, Queen of the Golgari',
  aiProfile: 'COMBO',
  avatarTint: '#10b981',
  commanderCardId: 'scavenging-ooze',
  deckCardIds: DECK_RAVNICA_GUILD,
};

const CHAR_AGRUS_KOS: StoryCharacterDef = {
  id: 'mnd-agrus-kos',
  name: 'Agrus Kos, Veterano Boros',
  title: 'Guardião do Pacto (Aliado)',
  scryfallPortraitName: 'Agrus Kos, Wojek Veteran',
  aiProfile: 'AGGRO',
  avatarTint: '#f97316',
  commanderCardId: 'serra-angel',
  deckCardIds: DECK_TIME_RIFT,
};

const CHAR_TEFERI: StoryCharacterDef = {
  id: 'mnd-teferi',
  name: 'Teferi, Mago de Zhalfir',
  title: 'Artífice da Emenda (Aliado)',
  scryfallPortraitName: 'Teferi, Mage of Zhalfir',
  aiProfile: 'CONTROL',
  avatarTint: '#5ec2e6',
  commanderCardId: 'snapcaster-mage',
  deckCardIds: DECK_METAL,
};

const CHAR_JESKA: StoryCharacterDef = {
  id: 'mnd-jeska',
  name: 'Jeska, Três Vezes Renascida',
  title: 'Portadora da Chama da Fenda',
  scryfallPortraitName: 'Jeska, Thrice Reborn',
  aiProfile: 'AGGRO',
  avatarTint: '#fb7185',
  commanderCardId: 'fury-incarnation',
  deckCardIds: DECK_TIME_RIFT,
};

const CHAR_NICOL_OLD: StoryCharacterDef = {
  id: 'mnd-bolas-old',
  name: 'Nicol Bolas, o Ancestral',
  title: 'Dragão da Fenda Temporal',
  scryfallPortraitName: 'Nicol Bolas, the Ravager',
  aiProfile: 'COMBO',
  avatarTint: '#ef4444',
  commanderCardId: 'shivan-dragon',
  deckCardIds: DECK_TIME_RIFT,
};

export const MENDING_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'mnd-ch1-mirrodin-core',
    expansionId: 'exp-mending-2003',
    chapterNumber: 1,
    title: 'O Núcleo de Mirrodin',
    locationName: 'Mirrodin — Panopticon',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'CITADEL',
    mapX: 20,
    mapY: 42,
    format: '1V1',
    difficulty: 2,
    playmatTheme: 'ICE',
    synopsis:
      'Enlouquecido por uma gota oculta de óleo brilhante, Memnarch sequestra povos de outros planos para colher uma centelha no Panopticon.',
    colors: ['U', 'W', 'R'],
    loreSummary:
      'Mirrodin (2003–2004) apresentou Argentum, o plano de metal forjado por Karn e deixado sob guarda de Memnarch. Contaminado por uma única gota de óleo phyrexiano, Memnarch ergueu armadilhas de alma e cinco sóis orbitais para roubar a centelha de Glissa.',
    opponents: [CHAR_MEMNARCH],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Sob cinco sóis de mana puro, torres de aço espelhado convergem para o núcleo oco de Mirrodin: o Panopticon.',
      },
      {
        speakerName: 'Glissa, Buscadora do Sol',
        speakerTitle: 'Campeã de Mirrodin',
        portraitScryfallName: 'Glissa Sunseeker',
        side: 'LEFT',
        line: 'Memnarch transformou nosso mundo inteiro em uma fornalha de almas. Derrube os golems dele antes que a armadilha dispare!',
      },
      {
        speakerName: 'Memnarch, Guardião de Mirrodin',
        speakerTitle: 'Arquiteto do Plano Metálico',
        portraitScryfallName: 'Memnarch',
        side: 'RIGHT',
        line: 'Karn me abandonou neste trono de metal. A centelha que você carrega será a chave da minha ascensão!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Memnarch, Guardião de Mirrodin',
        speakerTitle: 'Arquiteto do Plano Metálico',
        portraitScryfallName: 'Memnarch',
        side: 'RIGHT',
        line: 'Não… meu criador está retornando… o núcleo está se desfazendo!',
      },
      {
        speakerName: 'Glissa, Buscadora do Sol',
        speakerTitle: 'Campeã de Mirrodin',
        portraitScryfallName: 'Glissa Sunseeker',
        side: 'LEFT',
        line: 'A armadilha de almas se quebrou e o Sol Verde finalmente nasceu no céu de Mirrodin.',
      },
    ],
    victoryEpilogue:
      'A tirania de Memnarch desaba e os povos de Mirrodin recuperam suas terras metálicas — sem saber da gota de óleo oculta nas profundezas.',
    rewardGold: 130,
    rewardShards: 35,
    rewardXp: 120,
    rewardCardId: 'steel-overseer-bot',
  },
  {
    id: 'mnd-ch2-kami-war',
    expansionId: 'exp-mending-2003',
    chapterNumber: 2,
    title: 'A Guerra Kami',
    locationName: 'Kamigawa — Castelo de Eiganjo',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'GUILDHALL',
    mapX: 38,
    mapY: 66,
    format: '1V1',
    difficulty: 3,
    playmatTheme: 'FOREST',
    synopsis:
      'O roubo de um fragmento do grande espírito O-Kagachi incendiou Kamigawa. Enfrente a guarda imortal do Daimyo Konda em Eiganjo.',
    colors: ['U', 'W', 'R'],
    loreSummary:
      'Champions of Kamigawa (2004–2005) narrou a Guerra Kami: buscando imortalidade para seu império, o Daimyo Konda aprisionou parte da essência de O-Kagachi, rompendo o véu entre o mundo mortal e o reino espiritual até que Michiko Konda e Toshiro Umezawa restauraram o equilíbrio.',
    opponents: [CHAR_KODA],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Pétalas de cerejeira queimam no pátio branco de Eiganjo enquanto espíritos colossais rugem além das muralhas.',
      },
      {
        speakerName: 'Toshiro Umezawa',
        speakerTitle: 'Fora-da-Lei de Kamigawa',
        portraitScryfallName: 'Toshiro Umezawa',
        side: 'LEFT',
        line: 'Eu só queria sobreviver neste caos, mas Konda enlouqueceu. Quebre a linha dos samurais dele enquanto eu abro a câmara!',
      },
      {
        speakerName: 'Daimyo Konda',
        speakerTitle: 'Senhor de Eiganjo',
        portraitScryfallName: 'Konda, Lord of Eiganjo',
        side: 'RIGHT',
        line: 'A eternidade de Eiganjo foi conquistada com sangue e honra. Nenhum fora-da-lei devolverá o que é meu aos kami!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Daimyo Konda',
        speakerTitle: 'Senhor de Eiganjo',
        portraitScryfallName: 'Konda, Lord of Eiganjo',
        side: 'RIGHT',
        line: 'Minha fortaleza… indestrutível por vinte anos… caída diante de sua magia.',
      },
      {
        speakerName: 'Toshiro Umezawa',
        speakerTitle: 'Fora-da-Lei de Kamigawa',
        portraitScryfallName: 'Toshiro Umezawa',
        side: 'LEFT',
        line: 'Pronto — Michiko libertou a essência de O-Kagachi. Agora os espíritos finalmente podem descansar.',
      },
    ],
    victoryEpilogue:
      'As muralhas de Eiganjo cedem e as Irmãs de Carne e Espírito selam a paz entre mortais e kami.',
    rewardGold: 150,
    rewardShards: 40,
    rewardXp: 140,
    rewardCardId: 'tarmogoyf',
  },
  {
    id: 'mnd-ch3-ravnica-guildpact',
    expansionId: 'exp-mending-2003',
    chapterNumber: 3,
    title: 'Sombras do Pacto das Guildas',
    locationName: 'Ravnica — Câmara Oculta Dimir',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'PLAZA',
    mapX: 56,
    mapY: 40,
    format: '2V2',
    difficulty: 3,
    playmatTheme: 'RAVNICA',
    synopsis:
      'A décima guilda emerge das sombras para rasgar o Pacto das Guildas. Lute ao lado de Agrus Kos contra Szadek e Savra.',
    colors: ['U', 'W', 'R'],
    loreSummary:
      'Ravnica: City of Guilds (2005–2006) revelou a metrópole infinita governada por dez guildas bicolores ligadas pelo Pacto mágico de Azor. Em segredo, o vampiro Szadek (Casa Dimir) e Savra (Golgari) conspiraram para estilhaçar a lei ancestral durante o Decamilênio.',
    ally: CHAR_AGRUS_KOS,
    opponents: [CHAR_SZADEK, CHAR_SAVRA],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Nos aquedutos úmidos sob a Praça do Pacto, sinos anunciam o Decamilênio enquanto assassinos Dimir emergem da névoa.',
      },
      {
        speakerName: 'Agrus Kos, Veterano Boros',
        speakerTitle: 'Guardião do Pacto',
        portraitScryfallName: 'Agrus Kos, Wojek Veteran',
        side: 'LEFT',
        line: 'A Casa Dimir não é lenda! Segure a linha comigo — se Szadek e Savra quebrarem o Pacto, as dez guildas entram em guerra civil!',
      },
      {
        speakerName: 'Szadek, Senhor dos Segredos',
        speakerTitle: 'Parun da Casa Dimir',
        portraitScryfallName: 'Szadek, Lord of Secrets',
        side: 'RIGHT',
        line: 'Dez mil anos de correntes mágicas chegam ao fim hoje. Savra, mostre aos Wojek o poder do Subterrâneo.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Savra, Rainha dos Golgari',
        speakerTitle: 'Conspiradora do Subterrâneo',
        portraitScryfallName: 'Savra, Queen of the Golgari',
        side: 'RIGHT',
        line: 'Não pode terminar assim… o enxame ainda respira nas raízes de Ravnica!',
      },
      {
        speakerName: 'Agrus Kos, Veterano Boros',
        speakerTitle: 'Guardião do Pacto',
        portraitScryfallName: 'Agrus Kos, Wojek Veteran',
        side: 'LEFT',
        line: 'Szadek está algemado em runas Azorius. O velho Pacto rachou, mas Ravnica vai sobreviver para escrever um novo.',
      },
    ],
    victoryEpilogue:
      'A conspiração Dimir-Golgari é frustrada. Ravnica entra em uma nova era diplomática sem o Pacto original.',
    rewardGold: 185,
    rewardShards: 45,
    rewardXp: 165,
    rewardCardId: 'snapcaster-mage',
  },
  {
    id: 'mnd-ch4-time-spiral',
    expansionId: 'exp-mending-2003',
    chapterNumber: 4,
    title: 'A Espiral do Tempo',
    locationName: 'Dominária — Fenda de Madara',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'BEACON',
    mapX: 72,
    mapY: 62,
    format: 'FFA4',
    difficulty: 4,
    playmatTheme: 'DESERT',
    synopsis:
      'As fendas temporais de Dominária drenam mana de todo o Multiverso. Sobreviva em mesa 4P contra Nicol Bolas e ecos do passado.',
    colors: ['U', 'W', 'R'],
    loreSummary:
      'Time Spiral (2006) e Planar Chaos (2007) mostraram Dominária devastada por cataclismos passados (Sylex, Tolaria, Karona). As fendas temporais libertaram o antigo dragão Nicol Bolas de sua prisão em Madara e ameaçaram colapsar todas as linhas do tempo.',
    opponents: [CHAR_NICOL_OLD, CHAR_JESKA, CHAR_SZADEK],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O céu sobre Madara parte-se em espirais prateadas; relâmpagos de eras passadas e futuros impossíveis colidem no solo.',
      },
      {
        speakerName: 'Teferi, Mago de Zhalfir',
        speakerTitle: 'Artífice da Emenda',
        portraitScryfallName: 'Teferi, Mage of Zhalfir',
        side: 'LEFT',
        line: 'A fenda de Madara está sugando o próprio fluxo de mana! E pior — Nicol Bolas escapou através dela!',
      },
      {
        speakerName: 'Nicol Bolas, o Ancestral',
        speakerTitle: 'Dragão da Fenda Temporal',
        portraitScryfallName: 'Nicol Bolas, the Ravager',
        side: 'RIGHT',
        line: 'Finalmente livre! Quanto maior a ruína temporal, maior será o império que erguerei sobre as cinzas.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Nicol Bolas, o Ancestral',
        speakerTitle: 'Dragão da Fenda Temporal',
        portraitScryfallName: 'Nicol Bolas, the Ravager',
        side: 'RIGHT',
        line: 'Aproveitem este breve triunfo. Se a Emenda reduzir nossos poderes, eu encontrarei um meio de retomá-los todos.',
      },
      {
        speakerName: 'Teferi, Mago de Zhalfir',
        speakerTitle: 'Artífice da Emenda',
        portraitScryfallName: 'Teferi, Mage of Zhalfir',
        side: 'LEFT',
        line: 'Resta apenas a fenda central. Precisamos selá-la agora ou o Multiverso inteiro se apagará!',
      },
    ],
    victoryEpilogue:
      'As fendas periféricas de Madara recuam, abrindo a janela final para o ritual da Grande Emenda.',
    rewardGold: 220,
    rewardShards: 55,
    rewardXp: 195,
    rewardCardId: 'kroxa-flame-titan',
  },
  {
    id: 'mnd-ch5-great-mending',
    expansionId: 'exp-mending-2003',
    chapterNumber: 5,
    title: 'A Grande Emenda',
    locationName: 'Dominária — Coração da Fenda',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'ECLIPSE',
    mapX: 88,
    mapY: 42,
    format: '2V2',
    difficulty: 5,
    playmatTheme: 'AURORA',
    synopsis:
      'Lute ao lado de Teferi no coração da última fenda temporal para impedir Nicol Bolas e completar a Grande Emenda.',
    colors: ['U', 'W', 'R'],
    loreSummary:
      'Future Sight (2007) culminou na Grande Emenda: Planeswalkers como Teferi, Karn, Freyalise, Windgrace e Jeska sacrificaram suas centelhas imortais para curar o tecido do Multiverso. Desde então, Planeswalkers deixaram de ser deuses onipotentes e tornaram-se heróis mortais.',
    ally: CHAR_TEFERI,
    opponents: [CHAR_NICOL_OLD, CHAR_JESKA],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'No epicentro da tempestade temporal, o tecido do Multiverso estala como vidro prestes a se estilhaçar.',
      },
      {
        speakerName: 'Teferi, Mago de Zhalfir',
        speakerTitle: 'Artífice da Emenda',
        portraitScryfallName: 'Teferi, Mage of Zhalfir',
        side: 'LEFT',
        line: 'Segure Bolas enquanto canalizo o feitiço de selamento! Vamos fechar esta ferida — mesmo que isso mude nossas centelhas para sempre.',
      },
      {
        speakerName: 'Nicol Bolas, o Ancestral',
        speakerTitle: 'Dragão da Fenda Temporal',
        portraitScryfallName: 'Nicol Bolas, the Ravager',
        side: 'RIGHT',
        line: 'Tolos! Vocês abrirão mão da divindade para salvar mortais efêmeros? Eu jamais aceitarei ser reduzido a pó!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Uma onda dourada de luz percorre todos os planos conhecidos. As fendas fecham-se em uníssono — a Grande Emenda está completa.',
      },
      {
        speakerName: 'Teferi, Mago de Zhalfir',
        speakerTitle: 'Artífice da Emenda',
        portraitScryfallName: 'Teferi, Mage of Zhalfir',
        side: 'LEFT',
        line: 'Conseguimos… o Multiverso respira em paz novamente. Uma nova geração de Planeswalkers herdará este futuro.',
      },
    ],
    victoryEpilogue:
      'A Grande Emenda cura o Multiverso e inaugura a era moderna dos Planeswalkers mortais.',
    rewardGold: 320,
    rewardShards: 85,
    rewardXp: 260,
    rewardCardId: 'mox-opal',
    rewardPrismatic: true,
  },
];

export const MENDING_EXPANSION: StoryExpansionDef = {
  id: 'exp-mending-2003',
  name: 'Novos Planos & A Emenda',
  englishName: 'Mirrodin to Time Spiral',
  year: '2003–2007',
  eraOrder: 3,
  eraLabel: 'Era III — Novos Planos & A Emenda (2003–2007)',
  plane: 'Mirrodin · Kamigawa · Ravnica',
  bannerScryfallArt: 'Time Spiral',
  summary:
    'De Mirrodin à Guerra Kami, da conspiração Dimir em Ravnica ao colapso temporal que culminou na Grande Emenda.',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Mestre da Emenda',
    rewardGold: 520,
    rewardShards: 130,
  },
  chapters: MENDING_CHAPTERS,
};
