import { getCardPower } from '../deckRating';
import type { CardDef } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { getCareerNow, getCareerClock, getCareerFestival, getCareerHardness } from './careerCalendar';
import { pushCareerEmail } from './careerInbox';
import { getCareerSellableCopies } from './careerMarket';
import type { CareerOpponentDef } from './careerOpponents';
import { getCareerCardPool, getCareerNewCardPool } from './careerPool';
import { getCareerLeague, progressCareerMissions } from './careerProgress';
import { getCareerSeason } from './careerRanking';
import { getCareerSeasonDeck } from './careerRoster';
import type { CareerPlaceId, CareerSave } from './careerTypes';

// The people of the city: where they are, what they say and how friendship grows.

export type CareerCastColor = 'W' | 'U' | 'B' | 'R' | 'G';

export interface CareerCastMember {
  id: string;
  name: string;
  role: string;
  /** The way they like to play. The deck of the season is in careerRoster.ts. */
  style: string;
  /** Cards of these colours are the best gifts. */
  likes: CareerCastColor;
  /** Morning, afternoon, night. */
  places: readonly [CareerPlaceId, CareerPlaceId, CareerPlaceId];
  hello: string;
  /** One line per friendship level; the talk moves on as the friendship grows. */
  talks: readonly [string, string, string, string, string, string];
  thanks: string;
  /** Said when the player wins and when the player loses. */
  afterWin: string;
  afterLoss: string;
}

export const CAREER_CAST: ReadonlyArray<CareerCastMember> = [
  {
    id: 'career-cast-mara', name: 'Mara Quebra-Lança', role: 'Lutadora de arena', style: 'Aggro', likes: 'R',
    places: ['ARENA', 'ARENA', 'TAVERN'],
    hello: 'Chegou na hora do aquecimento. Veio jogar ou veio olhar?',
    talks: [
      'Não confio em quem segura carta na mão. Criatura parada não ganha jogo.',
      'Se eu começo jogando, você tem uns cinco turnos. Use bem os dois primeiros.',
      'Perdi três finais por atacar cedo demais. Hoje conto a sua mesa antes de virar a minha.',
      'Meu irmão me ensinou a jogar com um baralho faltando oito cartas. Ganhei assim mesmo.',
      'Quando você entra na arena eu já escolho outra mesa. Só quando valer troféu eu sento na sua.',
      'Se um dia eu parar de competir, este deck é seu. Não conte para ninguém.',
    ],
    thanks: 'Isso vai direto para o deck.', afterWin: 'Boa. Na próxima eu começo jogando.', afterLoss: 'Faltou resposta no turno três. Você sabe disso.',
  },
  {
    id: 'career-cast-teodoro', name: 'Teodoro Vasc', role: 'Juiz aposentado', style: 'Controle', likes: 'U',
    places: ['LIBRARY', 'LIBRARY', 'PLAZA'],
    hello: 'Sente-se. Estou terminando de conferir uma regra de 1996.',
    talks: [
      'A pergunta certa nunca é "o que eu jogo". É "o que ele quer que eu faça".',
      'Guarde a anulação para a carta que perde o jogo, não para a que assusta.',
      'Apitei a final em que a sua cidade perdeu. O jogador desistiu com a vitória na mão.',
      'Já anulei um feitiço que não precisava só para ver a cara do outro. Não me orgulho.',
      'Você faz perguntas melhores do que muito juiz com crachá.',
      'Escrevi um livro sobre partidas perfeitas. O último capítulo é uma sua.',
    ],
    thanks: 'Edição bem conservada. Obrigado.', afterWin: 'Partida limpa, sem um erro de sequência.', afterLoss: 'Você jogou no meu turno. Era tudo o que eu queria.',
  },
  {
    id: 'career-cast-ivo', name: 'Ivo Raiz-Funda', role: 'Guarda dos portões', style: 'Midrange', likes: 'B',
    places: ['PLAZA', 'ARENA', 'ARENA'],
    hello: 'Tudo calmo hoje. Calmo demais para o meu gosto.',
    talks: [
      'Troco uma carta por uma carta até você ficar sem nenhuma. Não tem segredo.',
      'Um bom quatro por quatro no turno quatro resolve metade dos problemas.',
      'De noite aparece gente que não está em lista nenhuma do circuito. Anote os nomes.',
      'Seu rival treina quando a arena fecha. Vi o Kaelen refazer o deck três vezes nesta semana.',
      'Pedi folga no dia da sua final. É a primeira em dois anos.',
      'Quando eu deixar o portão, quero abrir uma escola com você.',
    ],
    thanks: 'Vou guardar perto do portão.', afterWin: 'Pode passar. Hoje e quando quiser.', afterLoss: 'O portão continua fechado.',
  },
  {
    id: 'career-cast-lis', name: 'Lis Sem-Sombra', role: 'Informante', style: 'Combo', likes: 'U',
    places: ['SHOP', 'TAVERN', 'TAVERN'],
    hello: 'Eu não estava aqui e você não me viu.',
    talks: [
      'Informação custa caro. A primeira é de graça: compre remoção barata.',
      'A carta em destaque da feira sempre vale mais do que parece. Junte raras repetidas.',
      'O olheiro volta com cartas das cores do seu deck. Mude o deck antes de ele voltar.',
      'Uma vez vendi o segredo de um campeão. Ele me agradeceu: estava cansado de ganhar igual.',
      'Se alguém perguntar, nós nunca jogamos juntos. Se for para ganhar, me chame.',
      'Ninguém aqui sabe o meu nome de verdade. Você é a exceção, a partir de amanhã.',
    ],
    thanks: 'Não pergunto de onde veio.', afterWin: 'Essa eu não previ. Interessante.', afterLoss: 'Eu sabia a sua mão desde o turno dois.',
  },
  {
    id: 'career-cast-pipa', name: 'Pipa Fagulha', role: 'Entregadora', style: 'Burn', likes: 'R',
    places: ['MARKET', 'SHOP', 'PLAZA'],
    hello: 'Rapidinho, tenho seis entregas e uma revanche!',
    talks: [
      'Três de dano por uma mana. Faz a conta: sete cartas e acabou.',
      'Já entreguei booster no telhado. O cliente estava fugindo da própria torcida.',
      'Quando sua vida baixar de dez, eu paro de olhar para as criaturas.',
      'Queimei a minha primeira carta rara tentando fazer uma foto bonita. Chorei dois dias.',
      'Coloquei você na rota de toda sexta. Não precisa pedir nada, eu só passo para ver.',
      'Se eu ganhar a copa um dia, a primeira entrega do troféu é na sua casa.',
    ],
    thanks: 'Entrega para mim? Isso nunca acontece!', afterWin: 'Apagou a minha fagulha. Por hoje.', afterLoss: 'Vinte de dano, entregue no prazo.',
  },
  {
    id: 'career-cast-odete', name: 'Capitã Odete', role: 'Treinadora da guarda', style: 'Tokens', likes: 'W',
    places: ['ARENA', 'PLAZA', 'PLAZA'],
    hello: 'Postura. Deck na mesa. Pode falar.',
    talks: [
      'Uma criatura é um alvo. Seis criaturas são um problema.',
      'Conte os atacantes, depois os bloqueadores, depois conte de novo.',
      'Treinei a Mara. Ela nunca aprendeu a defender, e quase nunca precisou.',
      'Perdi uma batalha de verdade por não pedir ajuda. Nas duplas eu peço.',
      'Uso as suas partidas na aula de segunda. As vitórias e as derrotas.',
      'Você tem lugar na minha guarda. Com ou sem baralho.',
    ],
    thanks: 'Recebido. E aprovado.', afterWin: 'Formação quebrada. Muito bem.', afterLoss: 'Você deixou a linha crescer.',
  },
  {
    id: 'career-cast-zelia', name: 'Zélia das Raízes', role: 'Cuida do jardim', style: 'Ramp', likes: 'G',
    places: ['MARKET', 'MARKET', 'LIBRARY'],
    hello: 'Entre, entre. Cuidado com as raízes.',
    talks: [
      'Todo mundo quer o dragão. Ninguém quer plantar o terreno antes.',
      'Mão com dois terrenos eu devolvo. Com três eu sorrio.',
      'O segredo do jardim é o mesmo do deck: tirar o que não cresce.',
      'Meu pai jogava de azul. Anulava até a hora do almoço.',
      'Guardei uma muda com o seu nome. Já está mais alta do que eu.',
      'Vi muita gente desistir na primeira seca. Você voltou todas as vezes.',
    ],
    thanks: 'Que beleza. Vou pôr na estufa.', afterWin: 'Cortou na raiz. Aprendeu direitinho.', afterLoss: 'Deixou a árvore crescer, agora aguente a sombra.',
  },
  {
    id: 'career-cast-crispim', name: 'Crispim', role: 'Coveiro e colecionador', style: 'Reanimar', likes: 'B',
    places: ['LIBRARY', 'SHOP', 'TAVERN'],
    hello: 'Carta no cemitério não está perdida. Está esperando.',
    talks: [
      'Todo mundo olha a mão. Eu olho o cemitério. Tem mais coisa lá.',
      'Exile o que não quer ver de novo. É o único adeus que funciona.',
      'Os livros antigos contam dos chefes de cada era. Alguns ainda aceitam duelo.',
      'Já enterrei um baralho inteiro. O dono voltou no outro dia pedindo de volta.',
      'As pessoas mudam de calçada quando me veem. Você atravessa para falar comigo.',
      'Escolhi um canto bonito para mim, com vista para a arena. Ainda não é para já.',
    ],
    thanks: 'Vou cuidar bem dela. Para sempre.', afterWin: 'Descansei em paz. Por um turno.', afterLoss: 'Tudo volta. Inclusive a sua derrota.',
  },
  {
    id: 'career-cast-quill', name: 'Quill das Alturas', role: 'Vigia da torre', style: 'Voadores', likes: 'W',
    places: ['PLAZA', 'LIBRARY', 'MARKET'],
    hello: 'Vi você chegando desde a outra ponte.',
    talks: [
      'Do alto, todo bloqueio parece pequeno.',
      'Dois de dano por turno pelo ar. Parece pouco até ser o fim.',
      'Daqui de cima dá para ver quem treina e quem só fala. Você treina.',
      'Caí uma vez. Desde então sempre deixo uma mana branca de pé.',
      'Aprendi a reconhecer o seu passo. É mais leve quando você ganha.',
      'Se precisar de alguém olhando por você, é só levantar a cabeça.',
    ],
    thanks: 'Vai para o ninho, no melhor lugar.', afterWin: 'Voou mais alto. Parabéns.', afterLoss: 'Daqui de cima eu já via como ia acabar.',
  },
  {
    id: 'career-cast-vesper', name: 'Vesper', role: 'Musicista da taverna', style: 'Mill', likes: 'B',
    places: ['TAVERN', 'MARKET', 'SHOP'],
    hello: 'Pegue uma cadeira. A próxima música é sobre você, mas eu mudo o nome.',
    talks: [
      'Tiro as cartas da sua mão uma por uma. No fim sobra só a melodia.',
      'O Kaelen pede sempre a mesma música depois que perde. Nunca diz o motivo.',
      'As duplas da noite se formam aqui. Leve alguém em quem confia.',
      'Eu ia ser jogadora profissional. No dia da estreia preferi tocar na abertura.',
      'Terminei a sua música. Tem uma parte triste, mas ela passa rápido.',
      'Toquei em todas as finais da cidade. Na sua eu errei a letra de tanto torcer.',
    ],
    thanks: 'Isso rende um verso.', afterWin: 'Final forte. Eu compraria o disco.', afterLoss: 'Silêncio. Também faz parte da música.',
  },
];

export const getCareerCastMember = (id: string | undefined): CareerCastMember | undefined =>
  CAREER_CAST.find((m) => m.id === id);

export const CAREER_PLACES: ReadonlyArray<{
  id: CareerPlaceId;
  name: string;
  description: string;
}> = [
  { id: 'PLAZA', name: 'Praça do Portal', description: 'O quadro de objetivos da semana fica aqui.' },
  { id: 'ARENA', name: 'Arena de Perim', description: 'Copa, circuito e o seu rival.' },
  { id: 'TAVERN', name: 'Taverna do Último Turno', description: 'Mesas de duplas e de quatro jogadores.' },
  { id: 'SHOP', name: 'Loja de Boosters', description: 'Mesa sem taxa e boosters de cada edição.' },
  { id: 'MARKET', name: 'Feira de Trocas', description: 'Troque o que sobra pela carta que falta.' },
  { id: 'LIBRARY', name: 'Biblioteca das Eras', description: 'Os chefes da história aceitam desafio aqui.' },
];

const PERIOD_INDEX = { MORNING: 0, AFTERNOON: 1, NIGHT: 2 } as const;

export function getCareerPeopleAt(save: CareerSave, place: CareerPlaceId): CareerCastMember[] {
  const slot = PERIOD_INDEX[getCareerClock(save).period];
  return CAREER_CAST.filter((m) => m.places[slot] === place);
}

// ---------------------------------------------------------------------------
// Friendship
// ---------------------------------------------------------------------------

export const CAREER_BOND_MAX = 100;
const HEART = 20;
/** Hearts needed to sit beside the player in team tables, and to give a trade discount. */
export const CAREER_PARTNER_HEARTS = 2;

export const getCareerBond = (save: CareerSave, castId: string): number => save.bonds?.[castId]?.points ?? 0;
export const getCareerHearts = (save: CareerSave, castId: string): number =>
  Math.min(5, Math.floor(getCareerBond(save, castId) / HEART));

/** What each heart brings, shown before it is reached. */
export const CAREER_HEART_REWARDS: ReadonlyArray<string> = [
  '30 Gold',
  'Pode ser sua dupla e pede menos nas trocas',
  '1 booster',
  '80 Gold',
  'A carta favorita do deck, para você',
];

/** The card a best friend gives away: a strong one of their colour that still fits the collection. */
function getFarewellCard(save: CareerSave, member: CareerCastMember): CardDef | undefined {
  const open = getCareerNewCardPool(save.formatId).filter(
    (c) => c.type !== 'LAND' && (save.collection[c.id] ?? 0) < getMaxCopiesForCard(c.id, save.formatId)
  );
  const own = open.filter((c) => c.colors.includes(member.likes));
  return (own.length > 0 ? own : open).sort((a, b) => getCardPower(b) - getCardPower(a) || a.id.localeCompare(b.id))[0];
}

export function addCareerBond(save: CareerSave, castId: string, amount: number, now: Date = getCareerNow(save)): CareerSave {
  const member = getCareerCastMember(castId);
  if (!member || amount <= 0) return save;
  const before = getCareerHearts(save, castId);
  const bonus = getCareerFestival(save.weekKey).id === 'FRIENDS' ? 2 : 1;
  const points = Math.min(CAREER_BOND_MAX, getCareerBond(save, castId) + amount * bonus);
  let next: CareerSave = {
    ...save,
    bonds: { ...save.bonds, [castId]: { ...save.bonds?.[castId], points } },
  };
  for (let heart = before + 1; heart <= getCareerHearts(next, castId); heart += 1) {
    const mail = { from: member.name, subject: heart === 5 ? 'Para a vida toda' : 'Para você' };
    if (heart === 1) next = pushCareerEmail(next, { ...mail, body: 'Gostei de conversar. Um agrado para o próximo booster.', rewardGold: 30 }, now);
    if (heart === 2) next = pushCareerEmail(next, { ...mail, body: 'Quando precisar de dupla, me chame. E nas trocas eu peço menos.' }, now);
    if (heart === 3) next = pushCareerEmail(next, { ...mail, body: 'Achei este booster fechado e lembrei de você.', rewardBoosters: 1 }, now);
    if (heart === 4) next = pushCareerEmail(next, { ...mail, body: 'Apostei em você na última semana. Aqui está a sua metade.', rewardGold: 80 }, now);
    if (heart === 5) {
      const card = getFarewellCard(next, member);
      if (card) {
        next = pushCareerEmail(next, { ...mail, body: `${card.name} é a minha favorita, e agora é sua. Já está na sua coleção.` }, now);
        next = { ...next, collection: { ...next.collection, [card.id]: (next.collection[card.id] ?? 0) + 1 } };
      }
    }
  }
  return next;
}

/** One chat and one gift per person in each period of the day. */
export const canTalkToCareerCast = (save: CareerSave, castId: string): boolean => save.bonds?.[castId]?.talkedAt !== save.played;
export const canGiftCareerCast = (save: CareerSave, castId: string): boolean => save.bonds?.[castId]?.giftedAt !== save.played;

export function talkToCareerCast(save: CareerSave, castId: string, now: Date = getCareerNow(save)): CareerSave {
  if (!getCareerCastMember(castId) || !canTalkToCareerCast(save, castId)) return save;
  const closer = addCareerBond(save, castId, 5, now);
  return progressCareerMissions(
    { ...closer, bonds: { ...closer.bonds, [castId]: { ...closer.bonds![castId], talkedAt: save.played } } },
    { TALK: 1 }
  );
}

const GIFT_POINTS = { COMMON: 3, UNCOMMON: 6, RARE: 14, MYTHIC: 26, RELIC: 30 } as const;

export function getCareerGiftPoints(member: CareerCastMember, card: CardDef): number {
  return Math.round(GIFT_POINTS[card.tierCap] * (card.colors.includes(member.likes) ? 1.5 : 1));
}

/** Hands over one spare copy. Cards the deck uses are never taken. */
export function giftCareerCast(save: CareerSave, castId: string, cardId: string, now: Date = getCareerNow(save)): CareerSave {
  const member = getCareerCastMember(castId);
  const card = getCareerCardPool(save.formatId).find((c) => c.id === cardId);
  if (!member || !card || !canGiftCareerCast(save, castId) || getCareerSellableCopies(save, cardId) < 1) return save;
  const collection = { ...save.collection, [cardId]: save.collection[cardId] - 1 };
  if (collection[cardId] <= 0) delete collection[cardId];
  const closer = addCareerBond({ ...save, collection }, castId, getCareerGiftPoints(member, card), now);
  return { ...closer, bonds: { ...closer.bonds, [castId]: { ...closer.bonds![castId], giftedAt: save.played } } };
}

/** Spare cards this person would take, best received first. */
export function getCareerGiftOptions(save: CareerSave, member: CareerCastMember): CardDef[] {
  return getCareerCardPool(save.formatId)
    .filter((c) => getCareerSellableCopies(save, c.id) > 0)
    .sort((a, b) => getCareerGiftPoints(member, b) - getCareerGiftPoints(member, a) || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// At the table
// ---------------------------------------------------------------------------

/** Friends get better together with the player: league and friendship both raise the deck. */
export function getCareerCastOpponent(save: CareerSave, castId: string): CareerOpponentDef | undefined {
  const member = getCareerCastMember(castId);
  if (!member) return undefined;
  // The same deck they bring to the season.
  const deck = getCareerSeasonDeck(castId, getCareerSeason(save).index, save.formatId)!;
  const level = 1 + getCareerLeague(save).index * 0.7 + getCareerHearts(save, castId) * 0.3 + getCareerHardness(save).shift * 0.7;
  return {
    id: member.id,
    name: member.name,
    title: `${deck.name} · ${deck.style}`,
    style: deck.style,
    colors: deck.colors,
    commander: deck.commander,
    difficulty: Math.max(1, Math.min(5, Math.round(level))),
    seed: deck.seed,
  };
}

export function setCareerPartner(save: CareerSave, castId: string | undefined): CareerSave {
  if (castId && getCareerHearts(save, castId) < CAREER_PARTNER_HEARTS) return save;
  return { ...save, partner: castId };
}

/** Who sits beside the player in a 2v2, when someone was invited. */
export const getCareerPartner = (save: CareerSave): CareerOpponentDef | undefined =>
  save.partner ? getCareerCastOpponent(save, save.partner) : undefined;
