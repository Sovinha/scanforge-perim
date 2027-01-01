import type { LegalityFormat } from './banlist';

// What changed in the official formats, and in the site. Newest first.
// The current lists live in legalities.json (scripts/sync-legalities.ts); this file only tells the story.

export interface FormatChange {
  card: string;
  format: LegalityFormat;
  kind: 'BANNED' | 'UNBANNED';
  /** Why, in one or two short sentences, from the official text. */
  why: string;
}

export interface FormatAnnouncement {
  /** Day it was published and came into effect. */
  date: string;
  url: string;
  changes: ReadonlyArray<FormatChange>;
}

const OFFICIAL = 'https://magic.wizards.com/en/news/announcements/';
const banned = (card: string, format: LegalityFormat, why: string): FormatChange => ({ card, format, kind: 'BANNED', why });
const unbanned = (card: string, format: LegalityFormat, why: string): FormatChange => ({ card, format, kind: 'UNBANNED', why });

export const FORMAT_ANNOUNCEMENTS: ReadonlyArray<FormatAnnouncement> = [
  {
    date: '2026-12-14',
    url: `${OFFICIAL}commander-banned-and-restricted-december-14-2026`,
    changes: [
      unbanned('Griselbrand', 'COMMANDER', 'Estava banida desde 2012. A própria equipe diz que é a volta mais arriscada até agora e vai acompanhar de perto.'),
      unbanned('Sylvan Primordial', 'COMMANDER', 'As criaturas de custo sete ficaram muito mais fortes desde 2014, e o formato precisa de respostas para artefatos e encantamentos.'),
    ],
  },
  {
    date: '2026-11-30',
    url: `${OFFICIAL}banned-and-restricted-november-30-2026`,
    changes: [
      banned('Basking Broodscale', 'MODERN', 'Pressionava o jogo inteiro e ainda ganhava com um combo barato de duas cartas nos decks de Eldrazi.'),
      banned('Malevolent Rumble', 'MODERN', 'Rendia demais pelo custo e fazia os decks de Eldrazi chegarem sempre às mesmas cartas.'),
    ],
  },
  {
    date: '2026-08-10',
    url: `${OFFICIAL}banned-and-restricted-august-10-2026`,
    changes: [
      banned('Badgermole Cub', 'STANDARD', 'Era a base dos decks verdes mais fortes, que se afastaram do resto do formato.'),
      banned("Stormchaser's Talent", 'STANDARD', 'Por uma mana, era forte no começo e no fim da partida.'),
      banned('Gran-Gran', 'STANDARD', 'Custa uma mana e dava vantagem demais aos decks de Lições, difíceis de responder.'),
      banned('The Fantasticar', 'LEGACY', 'Barata e explosiva, cabia em decks diferentes demais para ser contida por uma resposta só.'),
    ],
  },
  {
    date: '2026-06-29',
    url: `${OFFICIAL}banned-and-restricted-june-29-2026`,
    changes: [
      banned('Candelabra of Tawnos', 'LEGACY', 'Quase só aparece em decks de combo fortes demais, por desvirar terrenos.'),
      banned('Seeker of Skybreak', 'PAUPER', "Um combo novo com Hawkeye's Bow ganhava a partida rápido demais."),
    ],
  },
  {
    date: '2026-05-18',
    url: `${OFFICIAL}banned-and-restricted-may-18-2026`,
    changes: [
      banned("Phlage, Titan of Fire's Fury", 'MODERN', 'Era a carta central do Boros Energy, que ficou anos entre os decks mais jogados.'),
      banned('Lotus Field', 'MODERN', 'Fortalecia o Amulet Titan, com jogadas longas e difíceis de resolver em torneio.'),
      unbanned('Violent Outburst', 'MODERN', 'O formato mudou muito em dois anos e hoje tem respostas boas contra os decks de cascata.'),
      unbanned("Umezawa's Jitte", 'MODERN', 'Vale no Modern pela primeira vez: estava na lista desde que o formato nasceu, em 2011.'),
      banned('Undercity Informer', 'LEGACY', 'Enfraquece o deck que joga o grimório inteiro no cemitério, sem acabar com ele.'),
      unbanned("Bonder's Ornament", 'PAUPER', 'O formato ficou mais rápido, e ela pode ajudar os decks de controle.'),
    ],
  },
  {
    date: '2026-02-09',
    url: `${OFFICIAL}commander-banned-and-restricted-february-9-2026`,
    changes: [
      unbanned('Biorhythm', 'COMMANDER', 'Outras mágicas caras que encerram a partida já tinham voltado sem causar problema.'),
      unbanned('Lutri, the Spellchaser', 'COMMANDER', 'Pode ser comandante ou uma das 99. Continua proibida como companheira.'),
    ],
  },
  {
    date: '2025-11-10',
    url: `${OFFICIAL}banned-and-restricted-november-10-2025`,
    changes: [
      banned('Vivi Ornitier', 'STANDARD', "Junto com Agatha's Soul Cauldron, formava o deck mais forte e mais jogado do formato."),
      banned('Screaming Nemesis', 'STANDARD', 'Anulava as defesas naturais contra o vermelho: ganho de vida e bloqueadores grandes.'),
      banned("Proft's Eidetic Memory", 'STANDARD', 'Compra uma carta ao entrar e fica mais forte a cada coleção nova.'),
      banned('Entomb', 'LEGACY', 'Mantinha o deck de reanimação no topo havia anos, mesmo depois de outros banimentos.'),
      banned('Nadu, Winged Wisdom', 'LEGACY', 'Forte demais, com turnos muito longos.'),
      banned('High Tide', 'PAUPER', 'Tinha voltado em teste, mas o combo era demorado e pouco divertido.'),
    ],
  },
  {
    date: '2025-06-30',
    url: `${OFFICIAL}banned-and-restricted-june-30-2025`,
    changes: [
      banned('Cori-Steel Cutter', 'STANDARD', 'Levou o Izzet Prowess a mais de 40% de um Pro Tour.'),
      banned("Abuelo's Awakening", 'STANDARD', 'Era a peça do combo com Omniscience, o segundo deck mais jogado do mesmo Pro Tour.'),
      banned('Monstrous Rage', 'STANDARD', 'Um dos truques de combate mais fortes já feitos, base dos decks vermelhos agressivos.'),
      banned('Heartfire Hero', 'STANDARD', 'Obrigava todo mundo a ter resposta já nos primeiros turnos.'),
      banned('Up the Beanstalk', 'STANDARD', 'Dava cartas de graça aos decks lentos e quase nunca saía no prejuízo.'),
      banned('Hopeless Nightmare', 'STANDARD', 'Fazia o rival descartar o tempo todo nos decks que devolvem cartas para a mão.'),
      banned("This Town Ain't Big Enough", 'STANDARD', "Com Stormchaser's Talent, formava uma dupla presente em vários dos melhores decks."),
    ],
  },
];

/** Next change of the Standard sets: the six oldest leave after the first prerelease of the year. */
export const STANDARD_ROTATION = {
  sets: ['woe', 'lci', 'mkm', 'otj', 'blb', 'dsk'],
  newSet: 'Nauctis: The Sunken Realm',
  newSetDate: '2027-02-05',
} as const;

export interface SiteNews {
  date: string;
  title: string;
  text: string;
  href: string;
  linkLabel: string;
}

export const SITE_NEWS: ReadonlyArray<SiteNews> = [
  { date: '2026-12-31', title: 'Até cinco decks na carreira', text: 'Monte outros decks com as cartas da sua coleção e escolha qual usar, na aba Deck. A mesma carta pode estar em vários, e no Commander dá para trocar de comandante.', href: '/career?tab=deck', linkLabel: 'Montar um deck' },
  { date: '2026-12-31', title: 'Carreira de Commander com decks oficiais', text: 'Uma carreira nova de Commander começa com um de cinco decks prontos: Keen Engineering, Quandrix Unlimited, Lorehold Spirit, Dance of the Elements ou Multiverse Reforged.', href: '/career', linkLabel: 'Abrir a carreira' },
  { date: '2026-12-30', title: 'Veja as cartas pendentes', text: 'A página Pendentes lista cada carta que o jogo ainda não executa por inteiro e marca o efeito que falta. Dá para buscar pelo nome e filtrar pelo tipo de efeito.', href: '/pending', linkLabel: 'Ver as pendentes' },
  { date: '2026-12-30', title: 'Turnos com tempo', text: 'Nos duelos contra o computador, cada turno tem 2 minutos, e o rival segue o mesmo relógio. Em Automação, escolha 1, 2 ou 3 minutos, ou jogue sem tempo.', href: '/duel', linkLabel: 'Jogar um duelo' },
  { date: '2026-12-30', title: 'Mais 130 cartas passaram a funcionar', text: 'Salvaguarda agora cobra de quem mira. Dá para planejar, usar Iminente, Cria e Loucura, e pagar custos alternativos, como em Snuff Out e Fireblast. O Um Anel, Mox de Cromo e Pithing Needle seguem a regra oficial.', href: '/duel', linkLabel: 'Jogar um duelo' },
  { date: '2026-12-29', title: 'Fichas com a arte oficial', text: 'As fichas criadas no duelo usam as imagens do catálogo oficial. No deckbuilder, você escolhe a arte de cada ficha do seu deck.', href: '/deckbuilder', linkLabel: 'Escolher as fichas' },
  { date: '2026-12-29', title: 'Mais cartas de torneio funcionando', text: 'O Anel agora tenta você, as sagas fazem todos os capítulos, e Sobrecarga, Dobra, Replicar e Tempestade seguem a regra oficial. Raio, Choque e outras cartas antigas podem mirar em qualquer lado da mesa.', href: '/duel', linkLabel: 'Jogar um duelo' },
  { date: '2026-12-29', title: 'Todas as cartas em português', text: 'O texto de qualquer carta aparece em português, e o nome também quando ela saiu no idioma. Dá para buscar pelos dois nomes.', href: '/deckbuilder', linkLabel: 'Buscar uma carta' },
  { date: '2026-12-29', title: 'Commander mais fiel às regras', text: 'Comandantes com X, com lampejo ou roubados seguem a regra oficial. Convocar, rajada, infectar e fração de segundo passaram a funcionar.', href: '/duel', linkLabel: 'Jogar um duelo' },
  { date: '2026-12-29', title: 'A carta avisa', text: 'A ficha de cada carta mostra o que ainda não funciona no jogo. Descontos de custo, terrenos extras por turno e criaturas difíceis de bloquear agora seguem o texto impresso.', href: '/deckbuilder', linkLabel: 'Abrir o deckbuilder' },
  { date: '2026-12-29', title: '100 criaturas lendárias', text: 'Cada dupla de cores ganhou cinco novos comandantes. Na carreira, os 20 adversários da temporada jogam Commander com líderes diferentes e decks montados em torno deles.', href: '/deckbuilder', linkLabel: 'Montar um deck' },
  { date: '2026-12-29', title: 'Temporada com 20 adversários', text: 'Na carreira, você e mais 20 jogam todos contra todos em 50 dias. Eles também duelam entre si, a tabela muda a cada rodada, e a cada temporada todos trocam de deck.', href: '/career?tab=circuit', linkLabel: 'Ver a tabela' },
  { date: '2026-12-29', title: 'Boosters do seu formato', text: 'A loja da carreira vende só as edições que o formato aceita. Os prêmios de outras edições viram booster à sua escolha.', href: '/career?tab=market', linkLabel: 'Ver os boosters' },
  { date: '2026-12-29', title: 'A mesa ganhou vida', text: 'Cada mágica tem o efeito da sua cor, criaturas lendárias entram com destaque e o fim do duelo tem tela própria. Também no PvP.', href: '/duel', linkLabel: 'Jogar um duelo' },
  { date: '2026-12-29', title: 'Gold e XP só na carreira', text: 'Fora da carreira não há mais moeda nem nível. Títulos vêm das suas vitórias, e o draft paga em cartas.', href: '/career', linkLabel: 'Abrir a carreira' },
  { date: '2026-12-29', title: 'Sua carreira contra a de outra pessoa', text: 'Desafie outros jogadores com o deck da sua carreira. Três duelos por dia pagam Gold, XP e contam nas missões.', href: '/pvp?career=1', linkLabel: 'Procurar adversário' },
  { date: '2026-12-29', title: 'O calendário é seu', text: 'Na carreira, o dia só passa quando você quer. Quer o leilão de domingo hoje? Pule para lá. O que ficou para trás não volta.', href: '/career?tab=circuit', linkLabel: 'Abrir a carreira' },
  { date: '2026-12-29', title: 'Leilão de domingo', text: 'Todo domingo do calendário da carreira, dispute cartas e lotes de 10 a 50 boosters com Kaelen e os moradores da cidade. Boosters guardados podem ser abertos de dez em dez.', href: '/career?tab=cards', linkLabel: 'Ver o leilão' },
  { date: '2026-12-29', title: 'Mercado que conhece o seu deck', text: 'As ofertas da carreira trazem cartas que melhoram o seu deck, com oferta do dia, lista de desejos e venda das repetidas de uma vez.', href: '/career?tab=cards', linkLabel: 'Ver o mercado' },
  { date: '2026-12-29', title: 'O que fazer agora', text: 'A Temporada mostra as três melhores ações do momento e coleta todos os prêmios com um botão. Quem guarda Gold ganha um bônus no fim.', href: '/career?tab=circuit', linkLabel: 'Ver a temporada' },
  { date: '2026-12-29', title: 'Torneio de sábado e eventos', text: 'Todo sábado do calendário da carreira há torneio. Durante o ano, 12 eventos com data dão troféus.', href: '/career?tab=circuit', linkLabel: 'Ver os eventos' },
  { date: '2026-12-29', title: 'Primeira partida ensinada', text: 'Quem nunca jogou Magic aprende na mesa de verdade, com dicas a cada passo.', href: '/duel?learn=1', linkLabel: 'Aprender a jogar' },
  { date: '2026-12-29', title: 'PvP entre jogadores', text: 'Chame um amigo por link ou entre em uma sala aberta. Quem não tem deck pega um emprestado.', href: '/pvp', linkLabel: 'Jogar PvP' },
  { date: '2026-12-29', title: 'Conta com progresso salvo', text: 'Crie uma conta e continue de onde parou em outro aparelho.', href: '/profile', linkLabel: 'Abrir o perfil' },
  { date: '2026-12-28', title: 'Só regras oficiais', text: 'Todos os modos seguem as regras do Magic e as listas oficiais de cartas de cada formato.', href: '#formatos', linkLabel: 'Ver os formatos' },
];

const latest = [FORMAT_ANNOUNCEMENTS[0].date, SITE_NEWS[0].date].sort()[1];
/** Changes when there is something to read; kept in the browser once the page was opened. */
export const NEWS_VERSION = `${latest}:${FORMAT_ANNOUNCEMENTS.length + SITE_NEWS.length}`;
export const NEWS_SEEN_KEY = 'scanforge-news-seen-v1';

export const formatNewsDate = (date: string): string =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export type CardStatus = 'LEGAL' | 'BANNED' | 'OUT';

/** Plain answer to "can I play this card here?", from the official status. */
export function describeCardStatus(status: string | undefined, format: LegalityFormat): { status: CardStatus; text: string } {
  if (status === 'legal') return { status: 'LEGAL', text: format === 'COMMANDER' ? 'Pode usar 1 cópia' : 'Pode usar até 4 cópias' };
  if (status === 'banned') return { status: 'BANNED', text: 'Banida' };
  const out: Record<LegalityFormat, string> = {
    STANDARD: 'Fora das coleções atuais',
    PAUPER: 'Nunca saiu como comum',
    COMMANDER: 'Não vale neste formato',
    MODERN: 'Só saiu em coleções que não valem aqui',
    LEGACY: 'Não vale neste formato',
  };
  return { status: 'OUT', text: out[format] };
}
