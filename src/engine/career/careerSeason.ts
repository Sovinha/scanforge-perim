import { getDeckTargetSize, rateDeck } from '../deckRating';
import { isBasicLandId } from '../collection';
import { FAST_WIN_TURNS, getCareerLeague } from './careerProgress';
import { getCareerSeason, getCareerSeasonDay } from './careerRanking';
import { careerRandom } from './careerRng';
import type {
  CareerChallenge,
  CareerClub,
  CareerCupState,
  CareerEventDef,
  CareerGoal,
  CareerLedgerCategory,
  CareerSave,
  CareerSeasonRecap,
  CareerSponsorId,
} from './careerTypes';

// Season layer: board goals, sponsor, cup, table challenges and the books.

/** The number shown as "Força" for the player's current deck. */
export function getCareerDeckPower(save: CareerSave): number {
  return rateDeck(save.deck.entries, getDeckTargetSize(save.formatId)).overall;
}

const seasonIndexOf = (save: CareerSave) => getCareerSeason(save).index;

export const countCareerCards = (save: CareerSave): number =>
  Object.entries(save.collection).filter(([id, qty]) => qty > 0 && !isBasicLandId(id)).length;

// ---------------------------------------------------------------------------
// Board goals
// ---------------------------------------------------------------------------

function buildGoals(save: CareerSave, power: number): CareerGoal[] {
  const league = getCareerLeague(save);
  const index = seasonIndexOf(save);
  const pay = (gold: number) => Math.round(gold * league.prizeMultiplier);
  // Asking for a better deck only makes sense where the card pool allows one.
  const deckGoal: CareerGoal =
    save.formatId !== 'PAUPER' && power >= 40 && power < 78
      ? { kind: 'DECK_POWER', label: `Suba a força do deck para ${power + 3}`, target: power + 3, gold: pay(60), boosters: 2, done: false }
      : { kind: 'NEW_CARDS', label: 'Consiga 30 cartas novas', target: 30, gold: pay(60), boosters: 2, done: false };
  const rotating: ReadonlyArray<CareerGoal> = [
    { kind: 'CUP_WINS', label: 'Vença a estreia na Copa de Perim', target: 1, gold: pay(100), done: false },
    { kind: 'PAID_WINS', label: 'Vença 8 eventos com taxa', target: 8, gold: pay(120), done: false },
    { kind: 'CHALLENGES', label: 'Cumpra 6 desafios de mesa', target: 6, gold: pay(120), done: false },
    { kind: 'MULTI_WINS', label: 'Vença 2 mesas 2v2 ou de 4 jogadores', target: 2, gold: pay(120), done: false },
  ];
  const pick = Math.floor(careerRandom(save.rngSeed ^ 0x51ed27, index) * rotating.length) % rotating.length;
  const place = league.index >= 3 ? 5 : 8;
  return [
    { kind: 'PLACE', label: `Termine entre os ${place} primeiros`, target: place, gold: pay(120), done: false },
    deckGoal,
    rotating[pick],
  ];
}

/** Season state of the player, created on demand (older saves and new seasons). */
export function ensureCareerClub(save: CareerSave): CareerClub {
  const seasonIndex = seasonIndexOf(save);
  if (save.club?.seasonIndex === seasonIndex) return save.club;
  const power = getCareerDeckPower(save);
  return {
    seasonIndex,
    goals: buildGoals(save, power),
    cup: { stage: 0, status: 'ALIVE' },
    counters: { wins: 0, losses: 0, cupWins: 0, paidWins: 0, multiWins: 0, challenges: 0 },
    ledger: { income: {}, spend: {} },
    start: { power, gold: save.gold, cards: countCareerCards(save) },
  };
}

export function getCareerGoalProgress(save: CareerSave, goal: CareerGoal, place: number): number {
  const club = ensureCareerClub(save);
  switch (goal.kind) {
    case 'PLACE':
      return place;
    case 'DECK_POWER':
      return getCareerDeckPower(save);
    case 'NEW_CARDS':
      return Math.max(0, countCareerCards(save) - club.start.cards);
    case 'CUP_WINS':
      return club.counters.cupWins;
    case 'PAID_WINS':
      return club.counters.paidWins;
    case 'CHALLENGES':
      return club.counters.challenges;
    case 'MULTI_WINS':
      return club.counters.multiWins;
  }
}

/** The table goal can only be judged once the season is over. */
export function isCareerGoalMet(
  save: CareerSave,
  goal: CareerGoal,
  place: number,
  seasonEnded: boolean
): boolean {
  const value = getCareerGoalProgress(save, goal, place);
  return goal.kind === 'PLACE' ? seasonEnded && value <= goal.target : value >= goal.target;
}

// ---------------------------------------------------------------------------
// Sponsor
// ---------------------------------------------------------------------------

/** Last day of the season a sponsor can still be signed. */
export const CAREER_SPONSOR_WINDOW = 10;

export interface CareerSponsorOffer {
  id: CareerSponsorId;
  name: string;
  terms: string;
  upfront: number;
  /** Paid for each win in the season table. */
  perWin: number;
  /** Paid at the end when the player finishes in the top three. */
  podium: number;
}

export function getCareerSponsorOffers(save: CareerSave): CareerSponsorOffer[] {
  const pay = (gold: number) => Math.round(gold * getCareerLeague(save).prizeMultiplier);
  const [upfront, perWin, podium] = [pay(110), pay(14), pay(350)];
  return [
    { id: 'SAFE', name: 'Mercado de Perim', terms: `${upfront} Gold agora, sem condições.`, upfront, perWin: 0, podium: 0 },
    { id: 'WINS', name: 'Forja Duas Torres', terms: `${perWin} Gold por vitória na tabela da temporada.`, upfront: 0, perWin, podium: 0 },
    { id: 'BOLD', name: 'Casa de Apostas Ignis', terms: `${podium} Gold se você terminar entre os 3 primeiros. Fora disso, nada.`, upfront: 0, perWin: 0, podium },
  ];
}

export function canSignCareerSponsor(save: CareerSave): boolean {
  return !save.recaps?.[0]?.absent && !ensureCareerClub(save).sponsor && getCareerSeasonDay(save) <= CAREER_SPONSOR_WINDOW;
}

export function signCareerSponsor(save: CareerSave, id: CareerSponsorId): CareerSave {
  const offer = getCareerSponsorOffers(save).find((o) => o.id === id);
  if (!offer || !canSignCareerSponsor(save)) return save;
  const { name, upfront, perWin, podium } = offer;
  const signed: CareerSave = {
    ...save,
    gold: save.gold + upfront,
    club: { ...ensureCareerClub(save), sponsor: { id, name, perWin, podium } },
  };
  return bookCareerGold(signed, 'SPONSOR', upfront);
}

// ---------------------------------------------------------------------------
// Cup
// ---------------------------------------------------------------------------

export const CAREER_CUP_STAGES: ReadonlyArray<{
  label: string;
  /** Day of the season this match opens. */
  opensAt: number;
  gold: number;
  boosters: number;
  difficulty: 2 | 3 | 4;
}> = [
  { label: 'Quartas de final', opensAt: 10, gold: 80, boosters: 0, difficulty: 2 },
  { label: 'Semifinal', opensAt: 25, gold: 130, boosters: 0, difficulty: 3 },
  { label: 'Final', opensAt: 40, gold: 200, boosters: 3, difficulty: 4 },
];

export function getCareerCupState(save: CareerSave): CareerCupState & {
  /** Days left before the next cup match opens. */
  opensIn: number;
} {
  const { cup } = ensureCareerClub(save);
  const stage = CAREER_CUP_STAGES[cup.stage];
  return { ...cup, opensIn: stage ? Math.max(0, stage.opensAt - getCareerSeasonDay(save)) : 0 };
}

/** The cup match that can be played right now, if any. */
export function getCareerCupEvent(save: CareerSave): CareerEventDef | null {
  const cup = getCareerCupState(save);
  const stage = CAREER_CUP_STAGES[cup.stage];
  if (cup.status !== 'ALIVE' || !stage || cup.opensIn > 0) return null;
  return {
    id: `career-cup-${seasonIndexOf(save)}-${cup.stage}`,
    type: 'CUP',
    label: `Copa de Perim: ${stage.label}`,
    description: 'Mata-mata sem taxa. Perdeu, está fora até a próxima temporada.',
    arenaFormat: '1V1',
    entryCost: 0,
    rewardGold: stage.gold,
    difficulty: stage.difficulty,
  };
}

export function advanceCareerCup(cup: CareerCupState, won: boolean): CareerCupState {
  if (!won) return { ...cup, status: 'OUT' };
  const stage = cup.stage + 1;
  return { stage, status: stage >= CAREER_CUP_STAGES.length ? 'CHAMPION' : 'ALIVE' };
}

// ---------------------------------------------------------------------------
// Table challenges
// ---------------------------------------------------------------------------

/** Optional side objective of a table: known before paying, worth extra Gold. */
export function getCareerChallenge(
  save: CareerSave,
  event: Pick<CareerEventDef, 'id'>,
  rewardGold: number
): CareerChallenge {
  const double = save.formatId === 'COMMANDER' ? 2 : 1;
  let hash = save.rngSeed >>> 0;
  for (let i = 0; i < event.id.length; i += 1) hash = Math.imul(hash ^ event.id.charCodeAt(i), 16777619) >>> 0;
  const options: ReadonlyArray<Omit<CareerChallenge, 'gold'> & { share: number }> = [
    { kind: 'FAST', target: FAST_WIN_TURNS, label: `Vença em até ${FAST_WIN_TURNS} turnos`, share: 0.3 },
    { kind: 'LIFE', target: 12 * double, label: `Vença com ${12 * double} de vida ou mais`, share: 0.2 },
    { kind: 'LIFE', target: 18 * double, label: `Vença com ${18 * double} de vida ou mais`, share: 0.35 },
    { kind: 'LONG', target: 14, label: 'Vença depois do turno 14', share: 0.25 },
  ];
  const pick = options[Math.floor(careerRandom(hash, save.played) * options.length) % options.length];
  const { share, ...challenge } = pick;
  return { ...challenge, gold: Math.max(5, Math.round(rewardGold * share)) };
}

export function isCareerChallengeMet(
  challenge: CareerChallenge | undefined,
  result: { won: boolean; turns: number; life?: number }
): boolean {
  if (!challenge || !result.won || result.turns <= 0) return false;
  if (challenge.kind === 'FAST') return result.turns <= challenge.target;
  if (challenge.kind === 'LONG') return result.turns > challenge.target;
  return (result.life ?? 0) >= challenge.target;
}

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------

export const CAREER_LEDGER_LABEL: Record<CareerLedgerCategory, string> = {
  DUELS: 'Prêmios de duelo',
  REWARDS: 'Missões, metas e conquistas',
  SPONSOR: 'Patrocínio',
  SALES: 'Venda de cartas',
  FEES: 'Taxas e apostas',
  BOOSTERS: 'Boosters',
  MARKET: 'Mercado e olheiro',
};

/** Records gold that already moved: positive amounts are income, negative are costs. */
export function bookCareerGold(
  save: CareerSave,
  category: CareerLedgerCategory,
  amount: number
): CareerSave {
  if (!amount) return save;
  const club = ensureCareerClub(save);
  const side = amount > 0 ? 'income' : 'spend';
  const book = club.ledger[side];
  return {
    ...save,
    club: {
      ...club,
      ledger: { ...club.ledger, [side]: { ...book, [category]: (book[category] ?? 0) + Math.abs(amount) } },
    },
  };
}

/** Interest paid when a season closes: a fifth of the Gold in hand, up to a ceiling. */
export const CAREER_SAVINGS_MAX = 300;
export const getCareerSavingsBonus = (gold: number): number => Math.min(CAREER_SAVINGS_MAX, Math.floor(gold * 0.2));

export const sumCareerLedger = (book: Partial<Record<CareerLedgerCategory, number>>): number =>
  Object.values(book).reduce((sum, value) => sum + (value ?? 0), 0);

export function buildCareerRecap(
  save: CareerSave,
  place: number,
  leagueBefore: number,
  leagueAfter: number,
  table: { wins: number; losses: number; podium: CareerSeasonRecap['podium']; absent?: boolean }
): CareerSeasonRecap {
  const club = ensureCareerClub(save);
  return {
    index: club.seasonIndex,
    place,
    leagueBefore,
    leagueAfter,
    ...table,
    powerStart: club.start.power,
    powerEnd: getCareerDeckPower(save),
    cardsStart: club.start.cards,
    cardsEnd: countCareerCards(save),
    goldStart: club.start.gold,
    goldEnd: save.gold,
    income: sumCareerLedger(club.ledger.income),
    spend: sumCareerLedger(club.ledger.spend),
    goals: club.goals.map(({ label, done }) => ({ label, done })),
    cup: club.cup,
  };
}
