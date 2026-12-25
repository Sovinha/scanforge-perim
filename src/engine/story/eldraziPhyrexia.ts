import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_RAMP_ELDRAZI = [
  'forest', 'forest', 'forest', 'forest', 'forest', 'forest', 'mountain', 'mountain',
  'llanowar-elves', 'llanowar-elves', 'birds-of-paradise', 'rampant-growth', 'cultivate',
  'primeval-titan', 'primeval-titan', 'craterhoof-behemoth', 'wurmcoil-engine-perim',
  'sol-ring', 'mana-crypt-relic', 'tarmogoyf', 'questing-beast-perim',
  'lightning-bolt', 'shivan-dragon', 'fury-incarnation',
];

const DECK_PHYREXIA_NEW = [
  'swamp', 'swamp', 'swamp', 'swamp', 'swamp', 'plains', 'plains', 'plains',
  'dark-ritual', 'fatal-push', 'fatal-push', 'thoughtseize-echo', 'dark-confidant',
  'gravecrawler-ghoul', 'vampire-nighthawk', 'sheoldred-apocalypse', 'sheoldred-apocalypse',
  'swords-to-plowshares', 'path-to-exile', 'thalia-guardian', 'cranial-plating',
  'steel-overseer-bot', 'myr-enforcer-perim', 'sol-ring',
];

const DECK_INNISTRAD = [
  'plains', 'plains', 'plains', 'plains', 'swamp', 'swamp', 'swamp', 'swamp',
  'thalia-guardian', 'thalia-guardian', 'serra-angel', 'serra-angel',
  'swords-to-plowshares', 'path-to-exile', 'fatal-push', 'thoughtseize-echo',
  'vampire-nighthawk', 'gravecrawler-ghoul', 'dark-confidant', 'sol-ring',
  'aether-vial-scanner', 'sheoldred-apocalypse', 'azorius-sky-judge', 'counterspell',
];

const DECK_BOLAS_GRIXIS = [
  'island', 'island', 'island', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain',
  'blood-crypt', 'counterspell', 'lightning-bolt', 'fatal-push', 'thoughtseize-echo',
  'brainstorm', 'ponder-scroll', 'snapcaster-mage', 'nicol-bolas-dragon-god',
  'kroxa-flame-titan', 'sheoldred-apocalypse', 'kolaghan-command-echo', 'shivan-dragon',
  'dark-ritual', 'sol-ring', 'dreadhorde-butcher',
];

const CHAR_NICOL_ALARA: StoryCharacterDef = {
  id: 'epx-bolas-alara',
  name: 'Nicol Bolas, Confluente',
  title: 'Usurpador do Maelstrom',
  scryfallPortraitName: 'Nicol Bolas, Planeswalker',
  aiProfile: 'COMBO',
  avatarTint: '#ef4444',
  commanderCardId: 'nicol-bolas-dragon-god',
  deckCardIds: DECK_BOLAS_GRIXIS,
};

const CHAR_KOZILEK: StoryCharacterDef = {
  id: 'epx-kozilek',
  name: 'Kozilek, Carniceiro da Verdade',
  title: 'Titã Eldrazi de Zendikar',
  scryfallPortraitName: 'Kozilek, Butcher of Truth',
  aiProfile: 'RAMP',
  avatarTint: '#94a3b8',
  commanderCardId: 'wurmcoil-engine-perim',
  deckCardIds: DECK_RAMP_ELDRAZI,
};

const CHAR_ULAMOG_ZENDIKAR: StoryCharacterDef = {
  id: 'epx-ulamog',
  name: 'Ulamog, o Giro Infinito',
  title: 'Titã Devorador de Mundos',
  scryfallPortraitName: 'Ulamog, the Infinite Gyre',
  aiProfile: 'RAMP',
  avatarTint: '#cbd5e1',
  commanderCardId: 'craterhoof-behemoth',
  deckCardIds: DECK_RAMP_ELDRAZI,
};

const CHAR_NISSA: StoryCharacterDef = {
  id: 'epx-nissa',
  name: 'Nissa Revane',
  title: 'Animista de Zendikar (Aliada)',
  scryfallPortraitName: 'Nissa, Who Shakes the World',
  aiProfile: 'RAMP',
  avatarTint: '#22c55e',
  commanderCardId: 'primeval-titan',
  deckCardIds: DECK_RAMP_ELDRAZI,
};

const CHAR_SHEOLDRED: StoryCharacterDef = {
  id: 'epx-sheoldred',
  name: 'Sheoldred, a Sussurrante',
  title: 'Pretora do Fosso Negro',
  scryfallPortraitName: 'Sheoldred, the Apocalypse',
  aiProfile: 'CONTROL',
  avatarTint: '#a855f7',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_PHYREXIA_NEW,
};

const CHAR_THALIA: StoryCharacterDef = {
  id: 'epx-thalia',
  name: 'Thalia, Guardiã de Thraben',
  title: 'Escudo de Innistrad (Aliada)',
  scryfallPortraitName: 'Thalia, Guardian of Thraben',
  aiProfile: 'AGGRO',
  avatarTint: '#f5e6c8',
  commanderCardId: 'thalia-guardian',
  deckCardIds: DECK_INNISTRAD,
};

const CHAR_GRISELBRAND: StoryCharacterDef = {
  id: 'epx-griselbrand',
  name: 'Griselbrand',
  title: 'Demônio do Helvault',
  scryfallPortraitName: 'Griselbrand',
  aiProfile: 'COMBO',
  avatarTint: '#dc2626',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_PHYREXIA_NEW,
};

const CHAR_OLIVIA: StoryCharacterDef = {
  id: 'epx-olivia',
  name: 'Olivia Voldaren',
  title: 'Matriarca Vampírica de Innistrad',
  scryfallPortraitName: 'Olivia Voldaren',
  aiProfile: 'AGGRO',
  avatarTint: '#e11d48',
  commanderCardId: 'vampire-nighthawk',
  deckCardIds: DECK_BOLAS_GRIXIS,
};

const CHAR_MIKAEUS: StoryCharacterDef = {
  id: 'epx-mikaeus',
  name: 'Mikaeus, o Profanado',
  title: 'Lunarca Reanimado',
  scryfallPortraitName: 'Mikaeus, the Unhallowed',
  aiProfile: 'CONTROL',
  avatarTint: '#7c3aed',
  commanderCardId: 'gravecrawler-ghoul',
  deckCardIds: DECK_INNISTRAD,
};

export const ELDRAZI_PHYREXIA_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'epx-ch1-alara-conflux',
    expansionId: 'exp-eldrazi-phyrexia-2008',
    chapterNumber: 1,
    title: 'A Confluência de Alara',
    locationName: 'Alara — O Maelstrom',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'BEACON',
    mapX: 18,
    mapY: 50,
    format: '1V1',
    difficulty: 2,
    playmatTheme: 'DESERT',
    synopsis:
      'Os cinco fragmentos de Alara colidem no Maelstrom e Nicol Bolas tenta devorar toda a energia de cinco cores. Detenha-o ao lado de Ajani.',
    colors: ['B', 'G', 'W'],
    loreSummary:
      'Shards of Alara e Conflux (2008–2009) reuniram os cinco fragmentos tricolores — Bant, Esper, Grixis, Jund e Naya. Nicol Bolas orquestrou a guerra entre os planos para drenar o Maelstrom e recuperar o poder perdido na Grande Emenda, até ser confrontado por Ajani.',
    opponents: [CHAR_NICOL_ALARA],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'No centro de Alara reunida, um turbilhão de cinco cores de mana rasga as nuvens enquanto os exércitos dos fragmentos se chocam.',
      },
      {
        speakerName: 'Ajani Vingativo',
        speakerTitle: 'Planeswalker de Naya',
        portraitScryfallName: 'Ajani Vengeant',
        side: 'LEFT',
        line: 'Bolas manipulou cada guerra deste mundo apenas para beber do Maelstrom. Use a própria alma dele contra ele!',
      },
      {
        speakerName: 'Nicol Bolas, Confluente',
        speakerTitle: 'Usurpador do Maelstrom',
        portraitScryfallName: 'Nicol Bolas, Planeswalker',
        side: 'RIGHT',
        line: 'A Emenda roubou minha divindade, mas o Maelstrom de Alara me devolverá tudo. Saiam do meu caminho, insetos!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Nicol Bolas, Confluente',
        speakerTitle: 'Usurpador do Maelstrom',
        portraitScryfallName: 'Nicol Bolas, Planeswalker',
        side: 'RIGHT',
        line: 'Hmph… levei energia suficiente para meu próximo passo. Quando os selos de Zendikar caírem, vocês entenderão.',
      },
      {
        speakerName: 'Ajani Vingativo',
        speakerTitle: 'Planeswalker de Naya',
        portraitScryfallName: 'Ajani Vengeant',
        side: 'LEFT',
        line: 'O Maelstrom se acalmou, mas Bolas fugiu. Algo antigo está prestes a despertar em Zendikar.',
      },
    ],
    victoryEpilogue:
      'Bolas recua ferido antes de absorver o Maelstrom inteiro, mas seus planos sombrios já apontam para o Olho de Ugin.',
    rewardGold: 140,
    rewardShards: 35,
    rewardXp: 125,
    rewardCardId: 'kroxa-flame-titan',
  },
  {
    id: 'epx-ch2-rise-of-eldrazi',
    expansionId: 'exp-eldrazi-phyrexia-2008',
    chapterNumber: 2,
    title: 'Ascensão dos Eldrazi',
    locationName: 'Zendikar — Olho de Ugin',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'DREADHORDE',
    mapX: 36,
    mapY: 36,
    format: '2V2',
    difficulty: 3,
    playmatTheme: 'AURORA',
    synopsis:
      'Os selos de hedros do Olho de Ugin se partem e Kozilek e Ulamog despertam. Lute ao lado de Nissa para conter os titãs incolores.',
    colors: ['B', 'G', 'W'],
    loreSummary:
      'Rise of the Eldrazi (2010) revelou os horrores das Eternidades Cegas aprisionados há milênios por Ugin, Sorin e Nahiri. Enganados por Bolas, Chandra, Jace e Sarkhan abriram o Olho de Ugin, libertando Kozilek, Ulamog e Emrakul sobre Zendikar.',
    ally: CHAR_NISSA,
    opponents: [CHAR_KOZILEK, CHAR_ULAMOG_ZENDIKAR],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Hedros flutuantes desabam em pó cinzento sobre Akoum. Duas silhuetas colossais sem rosto erguem-se do abismo.',
      },
      {
        speakerName: 'Nissa Revane',
        speakerTitle: 'Animista de Zendikar',
        portraitScryfallName: 'Nissa, Who Shakes the World',
        side: 'LEFT',
        line: 'A terra de Zendikar está gritando! O mana inteiro vira pó onde eles pisam — lute comigo para deter Kozilek e Ulamog!',
      },
      {
        speakerName: 'Kozilek, Carniceiro da Verdade',
        speakerTitle: 'Titã Eldrazi de Zendikar',
        portraitScryfallName: 'Kozilek, Butcher of Truth',
        side: 'RIGHT',
        line: '— [Um zumbido geométrico distorce a realidade e fragmenta o horizonte em prismas negros.] —',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Nissa Revane',
        speakerTitle: 'Animista de Zendikar',
        portraitScryfallName: 'Nissa, Who Shakes the World',
        side: 'LEFT',
        line: 'Conseguimos empurrar a ninhada para fora do vale… mas os titãs são imensos demais. Zendikar precisará de aliados de todos os planos.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Enquanto Zendikar sangra, uma notícia ainda mais sinistra chega de outro mundo metálico: o óleo de Phyrexia acordou.',
      },
    ],
    victoryEpilogue:
      'As forças de Zendikar conseguem evacuar os sobreviventes de Akoum enquanto os titãs Eldrazi marcham pelo continente.',
    rewardGold: 175,
    rewardShards: 45,
    rewardXp: 155,
    rewardCardId: 'craterhoof-behemoth',
  },
  {
    id: 'epx-ch3-new-phyrexia',
    expansionId: 'exp-eldrazi-phyrexia-2008',
    chapterNumber: 3,
    title: 'A Queda de Mirrodin',
    locationName: 'Nova Phyrexia — Fosso Negro',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'ECLIPSE',
    mapX: 54,
    mapY: 64,
    format: '1V1',
    difficulty: 4,
    playmatTheme: 'CITADEL',
    synopsis:
      'O óleo reluzente corrompeu o núcleo de Mirrodin e deu origem aos Cinco Pretores. Enfrente Sheoldred para escapar do Fosso Negro.',
    colors: ['B', 'G', 'W'],
    loreSummary:
      'Scars of Mirrodin e New Phyrexia (2010–2011) mostraram a tragédia de Mirrodin: a gota de óleo deixada por Karn se multiplicou no núcleo, transformando o plano em Nova Phyrexia sob Elesh Norn, Sheoldred, Jin-Gitaxias, Vorinclex e Urabrask.',
    opponents: [CHAR_SHEOLDRED],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Torres de porcelana e tendões de aço substituíram as planícies reluzentes de Mirrodin. A resistência mirrana recua em desespero.',
      },
      {
        speakerName: 'Elspeth Tirel',
        speakerTitle: 'Cavaleira da Resistência',
        portraitScryfallName: 'Elspeth Tirel',
        side: 'LEFT',
        line: 'Venser se sacrificou para purificar Karn, mas perdemos Mirrodin. Quebre o cerco de Sheoldred para levarmos o aviso ao Multiverso!',
      },
      {
        speakerName: 'Sheoldred, a Sussurrante',
        speakerTitle: 'Pretora do Fosso Negro',
        portraitScryfallName: 'Sheoldred, the Apocalypse',
        side: 'RIGHT',
        line: 'Mirrodin não morreu, Planeswalker. Ela finalmente foi curada da fraqueza da carne — e você será o próximo.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Sheoldred, a Sussurrante',
        speakerTitle: 'Pretora do Fosso Negro',
        portraitScryfallName: 'Sheoldred, the Apocalypse',
        side: 'RIGHT',
        line: 'Corra para outros mundos… quando encontrarmos uma ponte entre planos, Nova Phyrexia virá buscá-los.',
      },
      {
        speakerName: 'Elspeth Tirel',
        speakerTitle: 'Cavaleira da Resistência',
        portraitScryfallName: 'Elspeth Tirel',
        side: 'LEFT',
        line: 'Escapamos por pouco. Um dia voltaremos para libertar o que restou de Mirrodin.',
      },
    ],
    victoryEpilogue:
      'Você rompe o bloqueio do Fosso Negro e escapa de Nova Phyrexia levando o alerta sombrio aos demais planos.',
    rewardGold: 200,
    rewardShards: 50,
    rewardXp: 180,
    rewardCardId: 'sheoldred-apocalypse',
  },
  {
    id: 'epx-ch4-helvault-battle',
    expansionId: 'exp-eldrazi-phyrexia-2008',
    chapterNumber: 4,
    title: 'O Cerco ao Helvault',
    locationName: 'Innistrad — Thraben',
    locationId: 'loc-ancient-forest',
    landmarkIcon: 'SHIELD',
    mapX: 72,
    mapY: 42,
    format: 'FFA4',
    difficulty: 4,
    playmatTheme: 'ICE',
    synopsis:
      'Sem o anjo Avacyn, a noite de Innistrad cai em caos absoluto. Sobreviva em mesa 4P contra Griselbrand, Olivia Voldaren e Mikaeus.',
    colors: ['B', 'G', 'W'],
    loreSummary:
      'Innistrad e Dark Ascension (2011–2012) mergulharam no horror gótico: com o arcanjo Avacyn desaparecido dentro do monólito de prata conhecido como Helvault, vampiros, zumbis e demônios cercaram a cidade sagrada de Thraben.',
    opponents: [CHAR_GRISELBRAND, CHAR_OLIVIA, CHAR_MIKAEUS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Sinos fúnebres ecoam sobre o pátio de Thraben enquanto o monólito de prata do Helvault racha sob um feitiço de Liliana.',
      },
      {
        speakerName: 'Griselbrand',
        speakerTitle: 'Demônio do Helvault',
        portraitScryfallName: 'Griselbrand',
        side: 'RIGHT',
        line: 'A prisão de prata finalmente se partiu! A humanidade de Innistrad é minha ceia!',
      },
      {
        speakerName: 'Olivia Voldaren',
        speakerTitle: 'Matriarca Vampírica',
        portraitScryfallName: 'Olivia Voldaren',
        side: 'RIGHT',
        line: 'Que noite deliciosa… demônios, mortos-vivos e sangue fresco lutando pelo trono de Thraben!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O Helvault explode em mil estilhaços de prata pura — e do coração da luz ergue-se uma lança flamejante com asas brancas.',
      },
      {
        speakerName: 'Thalia, Guardiã de Thraben',
        speakerTitle: 'Escudo de Innistrad',
        portraitScryfallName: 'Thalia, Guardian of Thraben',
        side: 'LEFT',
        line: 'Avacyn voltou! Reagrupem na Catedral de Prata para o golpe final contra as trevas!',
      },
    ],
    victoryEpilogue:
      'O Helvault se estilhaça em luz prateada, libertando o arcanjo Avacyn para defender a humanidade de Innistrad.',
    rewardGold: 230,
    rewardShards: 60,
    rewardXp: 205,
    rewardCardId: 'thalia-guardian',
  },
  {
    id: 'epx-ch5-avacyn-restored',
    expansionId: 'exp-eldrazi-phyrexia-2008',
    chapterNumber: 5,
    title: 'O Alvorecer de Avacyn',
    locationName: 'Innistrad — Catedral de Prata',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'PLAZA',
    mapX: 88,
    mapY: 54,
    format: '2V2',
    difficulty: 5,
    playmatTheme: 'AURORA',
    synopsis:
      'Sob a bênção do retorno de Avacyn, lute ao lado de Thalia para purificar a Catedral de Prata contra Griselbrand e Mikaeus.',
    colors: ['B', 'G', 'W'],
    loreSummary:
      'Avacyn Restored (2012) trouxe a redenção de Innistrad: com o retorno do arcanjo criado por Sorin Markov, a Cursemute purificou legiões de lobisomens e os cátaros liderados por Thalia expulsaram os demônios da Catedral de Thraben.',
    ally: CHAR_THALIA,
    opponents: [CHAR_GRISELBRAND, CHAR_MIKAEUS],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Pela primeira vez em anos, raios dourados rompem as nuvens de Innistrad enquanto anjos descem em formação sobre a Catedral.',
      },
      {
        speakerName: 'Thalia, Guardiã de Thraben',
        speakerTitle: 'Escudo de Innistrad',
        portraitScryfallName: 'Thalia, Guardian of Thraben',
        side: 'LEFT',
        line: 'Com a luz de Avacyn acima de nós, nenhuma sombra resistirá! Pelos vivos de Thraben — avancem!',
      },
      {
        speakerName: 'Mikaeus, o Profanado',
        speakerTitle: 'Lunarca Reanimado',
        portraitScryfallName: 'Mikaeus, the Unhallowed',
        side: 'RIGHT',
        line: 'A fé já morreu nesta catedral, Thalia. Griselbrand e meus mortos apagarão esse amanhecer!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O amanhecer varre as colinas de Gavony. A humanidade de Innistrad sobrevive à sua hora mais sombria.',
      },
      {
        speakerName: 'Thalia, Guardiã de Thraben',
        speakerTitle: 'Escudo de Innistrad',
        portraitScryfallName: 'Thalia, Guardian of Thraben',
        side: 'LEFT',
        line: 'A Catedral está segura. Mas ouvi falar de outros Planeswalkers reunindo forças em Zendikar — talvez o Multiverso precise de um juramento.',
      },
    ],
    victoryEpilogue:
      'As trevas recuam de Thraben e a esperança retorna a Innistrad, preparando o terreno para o Juramento dos Sentinelas.',
    rewardGold: 330,
    rewardShards: 85,
    rewardXp: 270,
    rewardCardId: 'serra-angel',
    rewardPrismatic: true,
  },
];

export const ELDRAZI_PHYREXIA_EXPANSION: StoryExpansionDef = {
  id: 'exp-eldrazi-phyrexia-2008',
  name: 'Eldrazi & Nova Phyrexia',
  englishName: 'Eldrazi & New Phyrexia',
  year: '2008–2012',
  eraOrder: 4,
  eraLabel: 'Era IV — Eldrazi & Nova Phyrexia (2008–2012)',
  plane: 'Alara · Zendikar · Nova Phyrexia · Innistrad',
  bannerScryfallArt: 'All Is Dust',
  summary:
    'Do Maelstrom de Alara ao despertar dos Eldrazi, a queda de Mirrodin para Nova Phyrexia e o alvorecer de Avacyn.',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Sentinela dos Planos',
    rewardGold: 550,
    rewardShards: 140,
  },
  chapters: ELDRAZI_PHYREXIA_CHAPTERS,
};
