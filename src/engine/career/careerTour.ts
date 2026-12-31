import type { DuelDifficulty } from '../arenaDuel';
import { getCareerHardness } from './careerCalendar';
import { pushCareerEmail } from './careerInbox';
import type { CareerOpponentDef } from './careerOpponents';
import { CAREER_WIN_POINTS } from './careerRanking';
import { careerRandom } from './careerRng';
import { getCareerDeck, getCareerSeasonNpc, type CareerDeckPace, type CareerSeasonDeck } from './careerRoster';
import { describeCareerBoon, getTowerDeckTarget, tuneCareerRival } from './careerTower';
import type { CareerBoon, CareerEventDef, CareerSave, CareerTour } from './careerTypes';

// The tournament ladder: five championships, each one harder than the last. In each of them
// everyone plays everyone once for points; the first four go on to the next championship and also
// play the semifinal and the final, best of three, for the title. As on the real circuit, the
// rounds decide who goes on and the cut decides who takes the trophy.
//
// Only the player's results are stored. The same career, championship and try always give the same
// results between the others.

export const CAREER_TOUR_CUT = 4;
/** Games that settle a semifinal or a final. */
export const CAREER_TOUR_GAMES = 2;

export interface CareerTourPrize {
  gold: number;
  boosters: number;
}

/** Two decks each, taken in turns on every try. Listed from the weakest to the strongest: that is the order of the rounds. */
type Rival = readonly [id: string, decks: readonly [string, string], name?: string, portrait?: string];

export interface CareerTourStage {
  name: string;
  short: string;
  art: string;
  fee: number;
  /** Gold of each duel won. */
  win: number;
  /** Champion, runner-up and semifinalists. */
  prizes: readonly [CareerTourPrize, CareerTourPrize, CareerTourPrize];
  /** Percentage of extra Gold on a later win for whoever goes on. */
  bonus: number;
  /** Mythics the champion takes, one on each later win. */
  mythics: number;
  /** Level of the first and of the last round. */
  levels: readonly [DuelDifficulty, DuelDifficulty];
  /** Deck strength of the first and of the last round, as floors of the tower. Above 50 is the best the format allows. */
  floors: readonly [number, number];
  /** Life the rivals have over the player: decks and play have a ceiling, and the ladder goes past it. */
  life: number;
  field: ReadonlyArray<Rival>;
}

const prize = (gold: number, boosters: number): CareerTourPrize => ({ gold, boosters });

export const CAREER_TOUR_STAGES: ReadonlyArray<CareerTourStage> = [
  {
    name: 'Torneio do Bairro',
    short: 'Bairro',
    art: 'Gavony Township',
    fee: 50,
    win: 70,
    prizes: [prize(600, 10), prize(350, 6), prize(220, 4)],
    bonus: 50,
    mythics: 1,
    levels: [3, 4],
    floors: [18, 32],
    life: 0,
    field: [
      ['career-cast-vesper', ['mill-br', 'rean-b']],
      ['career-cast-quill', ['fly-wu', 'tokens-w']],
      ['career-cast-crispim', ['rean-b', 'mid-wb']],
      ['career-cast-ivo', ['mid-bg', 'ramp-g']],
      ['career-cast-pipa', ['burn-r', 'aggro-rg']],
    ],
  },
  {
    name: 'Campeonato da Cidade',
    short: 'Cidade',
    art: 'Mercadian Bazaar',
    fee: 100,
    win: 100,
    prizes: [prize(1200, 20), prize(700, 12), prize(450, 8)],
    bonus: 80,
    mythics: 1,
    levels: [4, 5],
    floors: [34, 46],
    life: 3,
    field: [
      ['career-cast-zelia', ['ramp-g', 'tokens-gw']],
      ['career-cast-teodoro', ['ctrl-wu', 'mid-wb']],
      ['career-cast-odete', ['tokens-w', 'aggro-rw']],
      ['career-tour-tamiyo', ['ramp-ug', 'fly-wu'], 'Tamiyo', 'Tamiyo, Collector of Tales'],
      ['career-cast-lis', ['combo-ub', 'mill-br']],
      ['career-tour-arlinn', ['mid-rg', 'aggro-rg'], 'Arlinn Kord', 'Arlinn, Voice of the Pack'],
      ['career-cast-mara', ['aggro-rg', 'mid-rg']],
    ],
  },
  {
    name: 'Campeonato Regional',
    short: 'Regional',
    art: 'Grand Coliseum',
    fee: 180,
    win: 140,
    prizes: [prize(2500, 35), prize(1500, 20), prize(900, 14)],
    bonus: 120,
    mythics: 2,
    levels: [5, 6],
    floors: [48, 60],
    life: 7,
    field: [
      ['career-tour-tibalt', ['mill-br', 'aggro-rw'], 'Tibalt', 'Tibalt, Rakish Instigator'],
      ['career-tour-rowan', ['aggro-rw', 'burn-ur'], 'Rowan Kenrith', 'Rowan Kenrith'],
      ['career-tour-samut', ['mid-rg', 'tokens-gw'], 'Samut', 'Samut, Tyrant Smasher'],
      ['career-tour-angrath', ['rean-b', 'mill-br'], 'Angrath', 'Angrath, Captain of Chaos'],
      ['career-tour-izoni', ['mid-bg', 'rean-bg'], 'Izoni', 'Izoni, Thousand-Eyed'],
      ['career-tour-dovin', ['fly-wu', 'ctrl-wu'], 'Dovin Baan', 'Dovin, Hand of Control'],
      ['career-tour-saheeli', ['combo-ur', 'ctrl-ub'], 'Saheeli Rai', 'Saheeli, Sublime Artificer'],
    ],
  },
  {
    name: 'Campeonato Nacional',
    short: 'Nacional',
    art: 'Sunhome, Fortress of the Legion',
    fee: 300,
    win: 200,
    prizes: [prize(5000, 60), prize(3000, 36), prize(1800, 24)],
    bonus: 160,
    mythics: 3,
    levels: [6, 6],
    floors: [62, 74],
    life: 10,
    field: [
      ['career-tour-domri', ['mid-rg', 'aggro-rg'], 'Domri Rade', 'Domri, Anarch of Bolas'],
      ['career-tour-daretti', ['mill-br', 'combo-ur'], 'Daretti', 'Daretti, Ingenious Iconoclast'],
      ['career-tour-huatli', ['tokens-gw', 'mid-rg'], 'Huatli', "Huatli, the Sun's Heart"],
      ['career-tour-nahiri', ['aggro-rw', 'tokens-w'], 'Nahiri', 'Nahiri, Storm of Stone'],
      ['career-tour-vivien', ['ramp-g', 'tokens-gw'], 'Vivien Reid', 'Vivien, Champion of the Wilds'],
      ['career-tour-kaya', ['mid-wb', 'rean-b'], 'Kaya', 'Kaya, Bane of the Dead'],
      ['career-tour-narset', ['ctrl-wu', 'fly-wu'], 'Narset', 'Narset, Parter of Veils'],
      ['career-tour-gideon', ['tokens-w', 'mid-wb'], 'Gideon Jura', 'Gideon Blackblade'],
      ['career-rival-0', ['burn-ur', 'aggro-rw']],
    ],
  },
  {
    name: 'Campeonato Mundial',
    short: 'Mundial',
    art: 'Karakas',
    fee: 500,
    win: 300,
    prizes: [prize(12000, 120), prize(7000, 70), prize(4500, 48)],
    bonus: 200,
    mythics: 5,
    levels: [6, 6],
    floors: [76, 90],
    life: 14,
    field: [
      ['career-pw-garruk', ['mid-rg', 'ramp-g']],
      ['career-pw-nissa', ['ramp-ug', 'tokens-gw']],
      ['career-pw-ajani', ['tokens-gw', 'tokens-w']],
      ['career-pw-vraska', ['mid-bg', 'mill-bg']],
      ['career-pw-chandra', ['burn-ur', 'aggro-rw']],
      ['career-pw-sorin', ['mid-wb', 'rean-b']],
      ['career-pw-teferi', ['fly-wu', 'ctrl-wu']],
      ['career-pw-liliana', ['rean-b', 'rean-bg']],
      ['career-pw-jace', ['ctrl-ub', 'combo-ub']],
    ],
  },
];

const LAST = CAREER_TOUR_STAGES.length - 1;

export const createCareerTour = (): CareerTour => ({
  cycle: 0,
  stage: 0,
  attempt: 0,
  results: [],
  semi: [],
  final: [],
  titles: CAREER_TOUR_STAGES.map(() => 0),
  best: 0,
});

export const getCareerTour = (save: Pick<CareerSave, 'tour'>): CareerTour => save.tour ?? createCareerTour();

/** Saved data as it should be: whatever is out of place starts that championship again. */
export function normalizeCareerTour(raw: unknown): CareerTour | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const input = raw as Partial<CareerTour>;
  const whole = (value: unknown, max: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
  const list = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is boolean => typeof v === 'boolean') : []);
  const stage = whole(input.stage, LAST);
  const rounds = CAREER_TOUR_STAGES[stage].field.length;
  const [results, semi, final] = [list(input.results), list(input.semi), list(input.final)];
  const fine =
    results.length <= rounds &&
    (semi.length === 0 || results.length === rounds) &&
    (final.length === 0 || seriesWinner(semi) === true) &&
    seriesWinner(semi) !== false &&
    seriesWinner(final) === undefined;
  const last = input.last;
  return {
    cycle: whole(input.cycle, 999),
    stage,
    attempt: whole(input.attempt, 99_999),
    results: fine ? results : [],
    semi: fine ? semi : [],
    final: fine ? final : [],
    titles: CAREER_TOUR_STAGES.map((_, i) => whole(input.titles?.[i], 999)),
    best: Math.max(stage, whole(input.best, LAST)),
    last:
      last && typeof last === 'object' && typeof last.champion === 'string'
        ? { stage: whole(last.stage, LAST), place: Math.max(1, whole(last.place, 99)), champion: last.champion }
        : undefined,
  };
}

/** True or false once a best of three is settled. */
function seriesWinner(games: ReadonlyArray<boolean>): boolean | undefined {
  const wins = games.filter(Boolean).length;
  if (wins >= CAREER_TOUR_GAMES) return true;
  return games.length - wins >= CAREER_TOUR_GAMES ? false : undefined;
}

// ---------------------------------------------------------------------------
// The table
// ---------------------------------------------------------------------------

export interface CareerTourStanding {
  /** Seat in the field, from 0; -1 is the player. */
  seat: number;
  id: string;
  name: string;
  portrait?: string;
  deck?: CareerSeasonDeck;
  place: number;
  points: number;
  wins: number;
  losses: number;
  /** Points of everyone this person beat: settles ties. */
  strength: number;
}

const PLAYER = -1;
const PLAYER_ID = 'YOU';
const BEATS: Record<CareerDeckPace, CareerDeckPace> = { FAST: 'SLOW', SLOW: 'MIDDLE', MIDDLE: 'FAST' };

const seedOf = (save: Pick<CareerSave, 'rngSeed'>, { cycle, stage, attempt }: CareerTour) =>
  Math.imul((save.rngSeed >>> 0) ^ (cycle * 7919 + stage * 104_729 + attempt * 1_299_709 + 17), 2654435761) >>> 0;

const deckOf = (tour: CareerTour, seat: number, formatId?: CareerSave['formatId']) =>
  getCareerDeck(CAREER_TOUR_STAGES[tour.stage].field[seat][1][(tour.attempt + tour.cycle) % 2], formatId)!;

const nameOf = (stage: number, seat: number) => {
  if (seat === PLAYER) return 'Você';
  const [id, , name] = CAREER_TOUR_STAGES[stage].field[seat];
  return name ?? getCareerSeasonNpc(id)!.name;
};

/** Does `a` beat `b`? Level, the form of each one in this championship and how the decks meet. */
function beats(save: CareerSave, tour: CareerTour, a: number, b: number, game: number): boolean {
  const seed = seedOf(save, tour);
  const last = CAREER_TOUR_STAGES[tour.stage].field.length - 1;
  const level = (seat: number) => (seat / last) * 2 + (careerRandom(seed, seat) - 0.5) * 2;
  const [mine, theirs] = [deckOf(tour, a).pace, deckOf(tour, b).pace];
  const meet = BEATS[mine] === theirs ? 0.4 : BEATS[theirs] === mine ? -0.4 : 0;
  const odds = 1 / (1 + Math.exp(-((level(a) - level(b)) * 0.8 + meet)));
  return careerRandom(seed, 1000 + game * 400 + a * 20 + b) < odds;
}

/** The table after the rounds the player has played. The others play theirs at the same time. */
export function getCareerTourStandings(save: CareerSave, tour: CareerTour = getCareerTour(save)): CareerTourStanding[] {
  const { field } = CAREER_TOUR_STAGES[tour.stage];
  const size = field.length;
  const beaten = new Map<number, number[]>([[PLAYER, []], ...field.map((_, i): [number, number[]] => [i, []])]);
  tour.results.forEach((won, round) => {
    beaten.get(won ? PLAYER : round)!.push(won ? round : PLAYER);
    // The seats of a pair add up to twice the round, going around: each round everyone plays once.
    for (let a = 0; a < size; a += 1) {
      const b = (((2 * round - a) % size) + size) % size;
      if (b <= a) continue;
      const first = beats(save, tour, a, b, 0);
      beaten.get(first ? a : b)!.push(first ? b : a);
    }
  });
  const points = (seat: number) => beaten.get(seat)!.length * CAREER_WIN_POINTS;
  return [...beaten.keys()]
    .map((seat) => ({
      seat,
      id: seat === PLAYER ? PLAYER_ID : field[seat][0],
      name: nameOf(tour.stage, seat),
      portrait: seat === PLAYER ? undefined : field[seat][3],
      deck: seat === PLAYER ? undefined : deckOf(tour, seat, save.formatId),
      place: 0,
      points: points(seat),
      wins: beaten.get(seat)!.length,
      losses: tour.results.length - beaten.get(seat)!.length,
      strength: beaten.get(seat)!.reduce((n, b) => n + points(b), 0),
    }))
    .sort((a, b) => b.points - a.points || b.strength - a.strength || a.seat - b.seat)
    .map((s, i) => ({ ...s, place: i + 1 }));
}

// ---------------------------------------------------------------------------
// The cut: first against fourth, second against third, then the final
// ---------------------------------------------------------------------------

export type CareerTourPhase = 'ROUND' | 'SEMI' | 'FINAL';

export interface CareerTourView {
  tour: CareerTour;
  stage: CareerTourStage;
  phase: CareerTourPhase;
  rounds: number;
  standings: CareerTourStanding[];
  me: CareerTourStanding;
  rival: CareerTourStanding;
  /** Games of the current best of three. */
  games: boolean[];
  /** Can the player still reach the first four? */
  alive: boolean;
}

/** Whoever comes out of the semifinal the player is not in. */
function otherFinalist(save: CareerSave, tour: CareerTour, table: CareerTourStanding[], myPlace: number): CareerTourStanding {
  const [high, low] = myPlace === 1 || myPlace === 4 ? [table[1], table[2]] : [table[0], table[3]];
  return beats(save, tour, high.seat, low.seat, 1) ? high : low;
}

export function getCareerTourView(save: CareerSave): CareerTourView {
  const tour = getCareerTour(save);
  const stage = CAREER_TOUR_STAGES[tour.stage];
  const rounds = stage.field.length;
  const standings = getCareerTourStandings(save, tour);
  const me = standings.find((s) => s.seat === PLAYER)!;
  const phase: CareerTourPhase = tour.results.length < rounds ? 'ROUND' : seriesWinner(tour.semi) ? 'FINAL' : 'SEMI';
  const place = Math.min(CAREER_TOUR_CUT, me.place);
  const rival =
    phase === 'ROUND'
      ? standings.find((s) => s.seat === tour.results.length)!
      : phase === 'SEMI'
        ? standings[CAREER_TOUR_CUT - place]
        : otherFinalist(save, tour, standings, place);
  const most = me.points + (rounds - tour.results.length) * CAREER_WIN_POINTS;
  return {
    tour,
    stage,
    phase,
    rounds,
    standings,
    me,
    rival,
    games: phase === 'SEMI' ? tour.semi : phase === 'FINAL' ? tour.final : [],
    alive: standings.filter((s) => s.seat !== PLAYER && s.points > most).length < CAREER_TOUR_CUT,
  };
}

export const isCareerTourStarted = (tour: CareerTour): boolean => tour.results.length > 0;

const PREFIX = 'career-tour-';

/** The next duel of the ladder: there is always one. */
export function getCareerTourEvent(save: CareerSave): CareerEventDef {
  const { tour, stage, phase, rounds, rival, games } = getCareerTourView(save);
  const round = tour.results.length;
  const step = phase === 'ROUND' ? `rodada ${round + 1}` : `${phase === 'SEMI' ? 'semifinal' : 'final'}, jogo ${games.length + 1}`;
  const [low, high] = stage.levels;
  return {
    id: `${PREFIX}${tour.cycle}-${tour.stage}-${tour.attempt}-${phase[0]}${phase === 'ROUND' ? round : games.length}`,
    type: 'TOUR',
    label: `${stage.name}, ${step}`,
    description: `Os ${CAREER_TOUR_CUT} primeiros passam. A inscrição é paga uma vez, na primeira rodada.`,
    arenaFormat: '1V1',
    entryCost: phase === 'ROUND' && round === 0 ? stage.fee : 0,
    rewardGold: stage.win,
    difficulty: Math.round(low + ((high - low) * rival.seat) / (rounds - 1)) as DuelDifficulty,
  };
}

/** Rival of the next duel. The level comes from the event, already with the difficulty of the career. */
export function getCareerTourOpponent(save: CareerSave, difficulty: number): CareerOpponentDef {
  const { tour, stage, rival, rounds } = getCareerTourView(save);
  const deck = rival.deck!;
  const [low, high] = stage.floors;
  const target =
    getTowerDeckTarget(low + ((high - low) * rival.seat) / (rounds - 1), save.formatId) + getCareerHardness(save).shift * 3 + Math.min(5, tour.cycle);
  return tuneCareerRival(
    {
      id: rival.id,
      name: rival.name,
      title: `${deck.name} · ${deck.style}`,
      style: deck.style,
      colors: deck.colors,
      commander: deck.commander,
      // The same person comes back with other cards on another try.
      seed: deck.seed + tour.stage * 1009 + tour.attempt * 31 + tour.cycle * 7,
      difficulty,
      ...(rival.portrait && { portrait: rival.portrait }),
    },
    save.formatId,
    target
  );
}

// ---------------------------------------------------------------------------
// Results and prizes
// ---------------------------------------------------------------------------

/** What a place is worth with the difficulty chosen for the career, or null outside the first four. */
export function getCareerTourPrize(save: Pick<CareerSave, 'hardness'>, stage: number, place: number): CareerTourPrize | null {
  if (place > CAREER_TOUR_CUT) return null;
  const { gold, boosters } = CAREER_TOUR_STAGES[stage].prizes[Math.min(place, 3) - 1];
  return { gold: Math.round(gold * getCareerHardness(save).prize), boosters };
}

/** Bonuses for later wins: everyone who goes on gets the Gold, the champion also the mythics. */
export function getCareerTourBoons(stage: number, place: number): CareerBoon[] {
  if (place > CAREER_TOUR_CUT) return [];
  const gold: CareerBoon = { floor: 0, kind: 'GOLD', amount: CAREER_TOUR_STAGES[stage].bonus };
  const mythics = place === 1 ? CAREER_TOUR_STAGES[stage].mythics : 0;
  return [gold, ...Array.from({ length: mythics }, (): CareerBoon => ({ floor: 0, kind: 'MYTHIC', amount: 1 }))];
}

export const describeCareerTourMythics = (n: number): string => (n === 1 ? '1 mítica garantida' : `${n} míticas garantidas, uma por vitória`);

/** "+120% de Gold e 2 míticas garantidas, uma por vitória" */
export function describeCareerTourBoons(boons: ReadonlyArray<CareerBoon>): string {
  const mythics = boons.filter((b) => b.kind === 'MYTHIC').length;
  return [...boons.filter((b) => b.kind !== 'MYTHIC').map(describeCareerBoon), ...(mythics > 0 ? [describeCareerTourMythics(mythics)] : [])].join(' e ');
}

/** Extra life of the next rival: more in the semifinal, and more again in the final. */
export function getCareerTourExtraLife(save: CareerSave, event: CareerEventDef): number | undefined {
  if (event.type !== 'TOUR') return undefined;
  const { stage, phase } = getCareerTourView(save);
  const life = stage.life + (stage.life === 0 || phase === 'ROUND' ? 0 : phase === 'SEMI' ? 2 : 4);
  return life * (save.formatId === 'COMMANDER' ? 2 : 1) || undefined;
}

export interface CareerTourOutcome {
  stage: number;
  phase: CareerTourPhase;
  /** Place in the table before and after the duel. */
  before: number;
  after: number;
  games: boolean[];
  finished?: { place: number; champion: string; prize: CareerTourPrize | null; boons: CareerBoon[] };
}

/** Files the result of a duel and, when the championship is over for the player, pays and moves on. */
export function recordCareerTour(save: CareerSave, eventId: string, won: boolean, now: Date): { save: CareerSave; outcome: CareerTourOutcome } | null {
  if (getCareerTourEvent(save).id !== eventId) return null;
  const { tour, phase, me } = getCareerTourView(save);
  const key = phase === 'ROUND' ? 'results' : phase === 'SEMI' ? 'semi' : 'final';
  const played: CareerTour = { ...tour, [key]: [...tour[key], won] };
  const next: CareerSave = { ...save, tour: played };
  const view = getCareerTourView(next);
  const outcome: CareerTourOutcome = { stage: tour.stage, phase, before: me.place, after: view.me.place, games: phase === 'ROUND' ? [] : played[key] };

  const series = phase === 'ROUND' ? undefined : seriesWinner(played[key]);
  const out = phase === 'ROUND' && played.results.length === view.rounds && view.me.place > CAREER_TOUR_CUT;
  if (!out && (series === undefined || (series && phase === 'SEMI'))) return { save: next, outcome };

  const table = view.standings;
  let place = view.me.place;
  let champion = 'Você';
  if (out) {
    const first = beats(save, tour, table[0].seat, table[3].seat, 1) ? table[0] : table[3];
    const second = beats(save, tour, table[1].seat, table[2].seat, 1) ? table[1] : table[2];
    champion = (beats(save, tour, first.seat, second.seat, 2) ? first : second).name;
  } else if (phase === 'FINAL') {
    place = series ? 1 : 2;
    if (!series) champion = view.rival.name;
  } else {
    place = 3;
    const [mine, other] = [table[CAREER_TOUR_CUT - view.me.place], otherFinalist(save, tour, table, view.me.place)];
    champion = (beats(save, tour, mine.seat, other.seat, 2) ? mine : other).name;
  }
  const finished = { place, champion, prize: getCareerTourPrize(save, tour.stage, place), boons: getCareerTourBoons(tour.stage, place) };
  return { save: closeCareerTour(next, finished, now), outcome: { ...outcome, finished } };
}

const placeText = (place: number) => (place === 1 ? 'Campeão' : place === 2 ? 'Vice-campeão' : place <= CAREER_TOUR_CUT ? 'Semifinalista' : `${place}º lugar`);
export const describeCareerTourPlace = placeText;

function closeCareerTour(save: CareerSave, { place, champion, prize: won, boons }: NonNullable<CareerTourOutcome['finished']>, now: Date): CareerSave {
  const tour = getCareerTour(save);
  const stage = CAREER_TOUR_STAGES[tour.stage];
  const world = tour.stage === LAST;
  const title = place === 1;
  // Only the title ends the ladder: anyone else plays the last championship again.
  const goesOn = place <= CAREER_TOUR_CUT && (!world || title);
  const nextStage = !goesOn ? tour.stage : world ? 0 : tour.stage + 1;
  const next: CareerSave = {
    ...save,
    boons: [...(save.boons ?? []), ...boons],
    trophies: title
      ? [...save.trophies, { id: `tour-${tour.cycle}-${tour.stage}-${tour.attempt}`, eventId: `TOUR-${tour.stage}`, label: `Campeão do ${stage.name}`, earnedAt: now.toISOString() }]
      : save.trophies,
    tour: {
      cycle: tour.cycle + (world && title ? 1 : 0),
      stage: nextStage,
      attempt: goesOn ? 0 : tour.attempt + 1,
      results: [],
      semi: [],
      final: [],
      titles: tour.titles.map((n, i) => n + (title && i === tour.stage ? 1 : 0)),
      best: Math.max(tour.best, nextStage),
      last: { stage: tour.stage, place, champion },
    },
  };
  const move = !goesOn
    ? world && won
      ? 'O Mundial ainda não teve o seu nome na taça. A inscrição já está aberta de novo.'
      : `Só os ${CAREER_TOUR_CUT} primeiros passam. Dá para se inscrever de novo quando quiser.`
    : world
      ? 'Você é campeão mundial. O circuito recomeça no Bairro, com rivais mais fortes.'
      : `Você está classificado para o ${CAREER_TOUR_STAGES[nextStage].name}.`;
  const extra = boons.length > 0 ? ` Guardado para as suas próximas vitórias: ${describeCareerTourBoons(boons)}.` : '';
  return pushCareerEmail(
    next,
    {
      from: 'Federação de Perim · Torneios',
      subject: `${stage.name}: ${placeText(place)}`,
      body: `${title ? '' : `${champion} ficou com o título. `}${move}${extra}`,
      ...(won && { rewardGold: won.gold, rewardBoosters: won.boosters }),
    },
    now
  );
}

/** Leaves the championship under way: no prize, and the next try pays the entry again. */
export function quitCareerTour(save: CareerSave): CareerSave {
  const tour = getCareerTour(save);
  if (!isCareerTourStarted(tour) || save.pendingMatch?.type === 'TOUR') return save;
  return { ...save, tour: { ...tour, attempt: tour.attempt + 1, results: [], semi: [], final: [] } };
}
