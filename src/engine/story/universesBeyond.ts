import type {
  StoryChapterDef,
  StoryCharacterDef,
  StoryExpansionDef,
} from '../storyCampaign';

const DECK_UB_SPELLSLINGER = [
  'island', 'island', 'island', 'island', 'mountain', 'mountain', 'mountain', 'mountain',
  'lightning-bolt', 'lightning-bolt', 'chain-lightning', 'counterspell', 'counterspell',
  'brainstorm', 'ponder-scroll', 'snapcaster-mage', 'ragavan-nimble-pilferer',
  'goblin-guide', 'monastery-swiftspear', 'fury-incarnation', 'sol-ring',
  'shivan-dragon', 'kroxa-flame-titan', 'mox-opal',
];

const DECK_UB_RELICS = [
  'plains', 'plains', 'plains', 'plains', 'swamp', 'swamp', 'swamp', 'swamp',
  'sol-ring', 'sol-ring', 'mana-crypt-relic', 'mox-opal', 'ornithopter',
  'steel-overseer-bot', 'myr-enforcer-perim', 'wurmcoil-engine-perim', 'cranial-plating',
  'swords-to-plowshares', 'path-to-exile', 'fatal-push', 'sheoldred-apocalypse',
  'thalia-guardian', 'serra-angel', 'dark-confidant',
];

const DECK_UB_BEASTS = [
  'forest', 'forest', 'forest', 'forest', 'forest', 'mountain', 'mountain', 'mountain',
  'llanowar-elves', 'llanowar-elves', 'birds-of-paradise', 'rampant-growth', 'cultivate',
  'tarmogoyf', 'scavenging-ooze', 'questing-beast-perim', 'primeval-titan',
  'craterhoof-behemoth', 'lightning-bolt', 'shivan-dragon', 'fury-incarnation',
  'sol-ring', 'ragavan-nimble-pilferer', 'kroxa-flame-titan',
];

const DECK_SAURON_GRIXIS = [
  'island', 'island', 'swamp', 'swamp', 'swamp', 'mountain', 'mountain', 'blood-crypt',
  'duress', 'thoughtseize-echo', 'fatal-push', 'bitter-triumph', 'lightning-bolt',
  'counterspell', 'dark-ritual', 'sheoldred-apocalypse', 'kroxa-flame-titan',
  'dreadhorde-butcher', 'dreadhorde-invasion', 'sol-ring', 'mox-opal',
  'mana-crypt-relic', 'shivan-dragon', 'kolaghan-command-echo',
];

const DECK_GANDALF_UW = [
  'plains', 'plains', 'plains', 'plains', 'island', 'island', 'island', 'island',
  'swords-to-plowshares', 'path-to-exile', 'counterspell', 'brainstorm', 'ponder-scroll',
  'thalia-guardian', 'serra-angel', 'azorius-sky-judge', 'snapcaster-mage',
  'sphinx-revelation-echo', 'gideon-blackblade', 'dovin-hand-of-control',
  'sol-ring', 'mox-opal', 'steel-overseer-bot', 'wurmcoil-engine-perim',
];

const CHAR_SAURON: StoryCharacterDef = {
  id: 'ub-sauron',
  name: 'Sauron, o Senhor do Escuro',
  title: 'Forjador do Um Anel',
  scryfallPortraitName: 'Sauron, the Dark Lord',
  aiProfile: 'COMBO',
  avatarTint: '#f97316',
  commanderCardId: 'kroxa-flame-titan',
  deckCardIds: DECK_SAURON_GRIXIS,
};

const CHAR_WITCH_KING: StoryCharacterDef = {
  id: 'ub-witch-king',
  name: 'Rei-Bruxo de Angmar',
  title: 'Senhor dos Nazgûl',
  scryfallPortraitName: 'Witch-king of Angmar',
  aiProfile: 'CONTROL',
  avatarTint: '#94a3b8',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_UB_RELICS,
};

const CHAR_SEPHIROTH: StoryCharacterDef = {
  id: 'ub-sephiroth',
  name: 'Sephiroth, Anjo de Uma Asa',
  title: 'Eco da Fenda Final',
  scryfallPortraitName: 'Sorin, Imperious Bloodlord',
  aiProfile: 'AGGRO',
  avatarTint: '#cbd5e1',
  commanderCardId: 'sheoldred-apocalypse',
  deckCardIds: DECK_UB_SPELLSLINGER,
};

const CHAR_MOTHMAN: StoryCharacterDef = {
  id: 'ub-vault',
  name: 'O Sábio Homem-Mariposa',
  title: 'Profeta da Radiação (Fallout)',
  scryfallPortraitName: 'The Wise Mothman',
  aiProfile: 'AGGRO',
  avatarTint: '#38bdf8',
  commanderCardId: 'ragavan-nimble-pilferer',
  deckCardIds: DECK_UB_BEASTS,
};

const CHAR_GANDALF: StoryCharacterDef = {
  id: 'ub-gandalf',
  name: 'Gandalf, o Branco',
  title: 'Viajante das Fendas (Aliado)',
  scryfallPortraitName: 'Gandalf the White',
  aiProfile: 'CONTROL',
  avatarTint: '#f6e4ba',
  commanderCardId: 'gideon-blackblade',
  deckCardIds: DECK_GANDALF_UW,
};

export const UNIVERSES_BEYOND_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'ub-ch1-middle-earth',
    expansionId: 'exp-universes-beyond-2025',
    chapterNumber: 1,
    title: 'As Sombras de Mordor',
    locationName: 'Fenda da Terra-Média — Portão Negro',
    locationId: 'loc-magma-peaks',
    landmarkIcon: 'DREADHORDE',
    mapX: 22,
    mapY: 56,
    format: '2V2',
    difficulty: 3,
    playmatTheme: 'DESERT',
    synopsis:
      'Uma anomalia interplanar abre o Portão Negro de Mordor. Lute ao lado de Gandalf contra Sauron e o Rei-Bruxo de Angmar.',
    colors: ['U', 'R', 'B'],
    loreSummary:
      'Tales of Middle-earth (2023) uniu a Terra-Média ao universo de Magic: diante das torres de Barad-dûr, a luz de Gandalf e dos Povos Livres enfrenta o poder corruptor do Um Anel e dos Nove Nazgûl.',
    ally: CHAR_GANDALF,
    opponents: [CHAR_SAURON, CHAR_WITCH_KING],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Cinzas vulcânicas caem diante do Portão Negro enquanto o Olho flamejante de Barad-dûr fixa-se na fenda interplanar.',
      },
      {
        speakerName: 'Gandalf, o Branco',
        speakerTitle: 'Viajante das Fendas',
        portraitScryfallName: 'Gandalf the White',
        side: 'LEFT',
        line: 'Segure firme seu cajado, amigo! A chama de Udûn não atravessará este portal — nós manteremos a linha diante de Mordor!',
      },
      {
        speakerName: 'Sauron, o Senhor do Escuro',
        speakerTitle: 'Forjador do Um Anel',
        portraitScryfallName: 'Sauron, the Dark Lord',
        side: 'RIGHT',
        line: 'Rei-Bruxo, esmague os intrusos! Todos os anéis — e todas as centelhas deste Multiverso — se dobrarão à minha vontade.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Gandalf, o Branco',
        speakerTitle: 'Viajante das Fendas',
        portraitScryfallName: 'Gandalf the White',
        side: 'LEFT',
        line: 'A sombra recuou além do Portão Negro! Continue fechando as fendas — sinto outros mundos distantes chamando por ajuda.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O scanner de Perim vibra com um clique constante de radiação vindo de um deserto pós-apocalíptico.',
      },
    ],
    victoryEpilogue:
      'O Portão Negro se fecha e a Fenda de Mordor é estabilizada, deixando um fragmento prismático no seu scanner.',
    rewardGold: 210,
    rewardShards: 55,
    rewardXp: 180,
    rewardCardId: 'mana-crypt-relic',
  },
  {
    id: 'ub-ch2-wasteland-rift',
    expansionId: 'exp-universes-beyond-2025',
    chapterNumber: 2,
    title: 'Fenda do Deserto Atômico',
    locationName: 'Apalaches — Setor Pós-Apocalíptico',
    locationId: 'loc-shadow-marsh',
    landmarkIcon: 'BEACON',
    mapX: 46,
    mapY: 38,
    format: '1V1',
    difficulty: 3,
    playmatTheme: 'CITADEL',
    synopsis:
      'Relíquias de tecnologia pré-guerra e nuvens de radiação disparam um alerta extremo. Enfrente o Sábio Homem-Mariposa!',
    colors: ['U', 'R', 'B'],
    loreSummary:
      'Universes Beyond: Fallout (2024) trouxe os ermos nucleares, a Irmandade do Aço e criaturas mutantes para as mesas de Magic — onde cada contador de radiação corrói tanto o grimório quanto a vida dos duelistas.',
    opponents: [CHAR_MOTHMAN],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O contador Geiger estala furiosamente entre ruínas enferrujadas enquanto olhos vermelhos brilham no topo de uma torre de rádio.',
      },
      {
        speakerName: 'O Sábio Homem-Mariposa',
        speakerTitle: 'Profeta da Radiação (Fallout)',
        portraitScryfallName: 'The Wise Mothman',
        side: 'RIGHT',
        line: 'A luz brilhante dos ermos chama você… entregue seus recursos à radiação ou prove que merece atravessar o deserto!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Prepare remoções rápidas: nos ermos, cada turno desperdiçado alimenta o enxame mutante.',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'A nuvem radioativa se dissipa e o sinal de emergência dos cofres silencia. Um pulso cristalino surge no horizonte.',
      },
      {
        speakerName: 'Gandalf, o Branco',
        speakerTitle: 'Viajante das Fendas',
        portraitScryfallName: 'Gandalf the White',
        side: 'LEFT',
        line: 'Cuidado na próxima fenda — uma lâmina longa e prateada rasgou o céu de cristal à frente.',
      },
    ],
    victoryEpilogue:
      'Você recupera as placas de blindagem da fenda atômica e neutraliza a radiação temporal.',
    rewardGold: 230,
    rewardShards: 60,
    rewardXp: 195,
    rewardCardId: 'ragavan-nimble-pilferer',
  },
  {
    id: 'ub-ch3-final-eclipse',
    expansionId: 'exp-universes-beyond-2025',
    chapterNumber: 3,
    title: 'Eclipse de Uma Asa',
    locationName: 'Fenda de Cristal — Cratera do Norte',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'CITADEL',
    mapX: 68,
    mapY: 62,
    format: '1V1',
    difficulty: 4,
    playmatTheme: 'ICE',
    synopsis:
      'Sob o brilho verde do fluxo vital e uma estrela cadente no céu, o Anjo de Uma Asa desafia os Planeswalkers na fronteira de cristal.',
    colors: ['U', 'R', 'B'],
    loreSummary:
      'A chegada de Final Fantasy (2025) a Universes Beyond colocou magias épicas, summons e vilões lendários frente a frente com os maiores duelistas de Magic em confrontos de pura maestria tática.',
    opponents: [CHAR_SEPHIROTH],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Penas negras caem lentamente sobre cristais flutuantes enquanto um coro solene ecoa no vazio entre dimensões.',
      },
      {
        speakerName: 'Sephiroth, Anjo de Uma Asa',
        speakerTitle: 'Eco da Fenda Final',
        portraitScryfallName: 'Sorin, Imperious Bloodlord',
        side: 'RIGHT',
        line: 'Este mundo também pulsa com energia vital… e eu nunca serei apenas uma memória. Mostre-me sua força!',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'O oponente combina velocidade letal e mágicas precisas. Respeite a Pilha e proteja seus pontos de vida!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Sephiroth, Anjo de Uma Asa',
        speakerTitle: 'Eco da Fenda Final',
        portraitScryfallName: 'Sorin, Imperious Bloodlord',
        side: 'RIGHT',
        line: 'Fascinante… um duelista digno. Nos encontraremos uma última vez no Nexus da Convergência.',
      },
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'A tempestade de cristal cede lugar ao portal final: todos os senhores das fendas convergem no mesmo campo.',
      },
    ],
    victoryEpilogue:
      'A tempestade de cristal recua, revelando o Nexus final das Fendas Universes Beyond.',
    rewardGold: 280,
    rewardShards: 75,
    rewardXp: 240,
    rewardCardId: 'snapcaster-mage',
  },
  {
    id: 'ub-ch4-convergence-4p',
    expansionId: 'exp-universes-beyond-2025',
    chapterNumber: 4,
    title: 'Convergência Multiversal',
    locationName: 'Nexus das Fendas (2026)',
    locationId: 'loc-sky-citadel',
    landmarkIcon: 'ECLIPSE',
    mapX: 88,
    mapY: 46,
    format: 'FFA4',
    difficulty: 5,
    playmatTheme: 'AURORA',
    synopsis:
      'O grande confronto final em mesa 4 jogadores reunindo Sauron, Sephiroth e o Sábio Homem-Mariposa no Nexus das Fendas.',
    colors: ['U', 'R', 'B'],
    loreSummary:
      'O clímax das Fendas Universes Beyond (2025–2026) reúne lendas de mundos distintos sob as regras universais de Magic: The Gathering. Vencer a Convergência sela definitivamente as anomalias críticas sobre Perim.',
    opponents: [CHAR_SAURON, CHAR_SEPHIROTH, CHAR_MOTHMAN],
    preDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'Três horizontes impossíveis fundem-se no Nexus de Perim: fogo vulcânico, auroras radioativas e meteoros de cristal.',
      },
      {
        speakerName: 'Sauron, o Senhor do Escuro',
        speakerTitle: 'Forjador do Um Anel',
        portraitScryfallName: 'Sauron, the Dark Lord',
        side: 'RIGHT',
        line: 'Que vença o único senhor digno de governar a Convergência! Cada mundo aqui cairá diante do Um Anel!',
      },
      {
        speakerName: 'Gandalf, o Branco',
        speakerTitle: 'Viajante das Fendas',
        portraitScryfallName: 'Gandalf the White',
        side: 'LEFT',
        line: 'Não tema o número de inimigos, Planeswalker — em uma mesa de quatro, sabedoria e paciência vencem a tirania!',
      },
    ],
    postDuelDialogue: [
      {
        speakerName: 'Narrador',
        side: 'NARRATOR',
        line: 'As fendas fecham-se em um acorde harmônico de cinco cores de mana. Todas as nove eras ressoam em paz sobre o ScanForge.',
      },
      {
        speakerName: 'Gandalf, o Branco',
        speakerTitle: 'Viajante das Fendas',
        portraitScryfallName: 'Gandalf the White',
        side: 'LEFT',
        line: 'Magnífico! Você atravessou todas as eras de Magic e saiu vitorioso. O título de Viajante das Fendas agora é seu.',
      },
    ],
    victoryEpilogue:
      'Todas as nove eras da linha do tempo ressoam em harmonia sobre o seu ScanForge!',
    rewardGold: 450,
    rewardShards: 120,
    rewardXp: 350,
    rewardCardId: 'mox-opal',
    rewardPrismatic: true,
  },
];

export const UNIVERSES_BEYOND_EXPANSION: StoryExpansionDef = {
  id: 'exp-universes-beyond-2025',
  name: 'Fendas Universes Beyond',
  englishName: 'Universes Beyond Rifts',
  year: '2025–2026',
  eraOrder: 9,
  eraLabel: 'Era IX — Fendas Universes Beyond (2025–2026)',
  plane: 'Terra-Média · Fallout · Final Fantasy · Multiverso',
  bannerScryfallArt: 'The One Ring',
  summary:
    'Eventos especiais e crossovers de Universes Beyond (Senhor dos Anéis, Fallout, Final Fantasy e a Convergência Multiversal).',
  unlocked: true,
  expansionMasteryReward: {
    title: 'Viajante das Fendas',
    rewardGold: 700,
    rewardShards: 180,
  },
  chapters: UNIVERSES_BEYOND_CHAPTERS,
};
