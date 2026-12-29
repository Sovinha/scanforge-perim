import { pushCareerEmail } from './careerInbox';
import { getCareerDate, getCareerHardness } from './careerCalendar';
import { getCareerLeague, grantCareerReward, type CareerReward } from './careerProgress';
import type { CareerEventDef, CareerOccasionRun, CareerSave, CareerTrophy, CareerWeekendRun, CareerWeeklyGoal } from './careerTypes';

// Events with a date on the calendar: the weekend tournament and the occasions of the year.
// Both are the same for every player and follow the official rules at the table.

const DAY = 86_400_000;
/** Midnight of a calendar day, as a number that only serves to count days. */
const dayOf = (key: string) => Date.parse(`${key}T00:00:00Z`) / DAY;
const keyOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Weekend tournament: from Friday to Sunday, once per weekend
// ---------------------------------------------------------------------------

export const CAREER_WEEKEND_WINS = 5;
export const CAREER_WEEKEND_LOSSES = 2;
const WEEKEND_FEE = 60;
const WEEKEND_DIFFICULTY = [2, 2, 3, 3, 4] as const;
/** What the run is worth when it ends, by wins. */
const WEEKEND_LADDER: ReadonlyArray<Required<CareerReward>> = [
  { gold: 0, boosters: 0 },
  { gold: 30, boosters: 0 },
  { gold: 70, boosters: 0 },
  { gold: 120, boosters: 1 },
  { gold: 180, boosters: 2 },
  { gold: 260, boosters: 3 },
];

type ColorKey = 'W' | 'U' | 'B' | 'R' | 'G';
export interface CareerWeekendTheme {
  name: string;
  description: string;
  colors: ColorKey[];
  art: string;
}

const WEEKEND_THEMES: ReadonlyArray<CareerWeekendTheme> = [
  { name: 'Torneio do Fogo', description: 'Todos os rivais jogam de vermelho: dano direto e ataque rápido.', colors: ['R'], art: 'Lightning Strike' },
  { name: 'Torneio da Mata', description: 'Todos os rivais jogam de verde: criaturas grandes e mana cedo.', colors: ['G'], art: 'Overrun' },
  { name: 'Torneio das Marés', description: 'Todos os rivais jogam de azul: criaturas que voam e respostas.', colors: ['U'], art: 'Counterspell' },
  { name: 'Torneio da Guarda', description: 'Todos os rivais jogam de branco: exército cheio e vida alta.', colors: ['W'], art: 'Raise the Alarm' },
  { name: 'Torneio das Sombras', description: 'Todos os rivais jogam de preto: remoção e troca de vida por vantagem.', colors: ['B'], art: 'Murder' },
  { name: 'Torneio dos Dragões', description: 'Todos os rivais jogam de vermelho e verde.', colors: ['R', 'G'], art: 'Shivan Dragon' },
  { name: 'Torneio dos Céus', description: 'Todos os rivais jogam de branco e azul.', colors: ['W', 'U'], art: 'Serra Angel' },
  { name: 'Torneio da Névoa', description: 'Todos os rivais jogam de azul e preto.', colors: ['U', 'B'], art: 'Bitterblossom' },
];

export interface CareerWeekendWindow {
  /** Day of the Friday: names the tournament. */
  key: string;
  open: boolean;
  /** Whole days until it opens, or until it closes (0 is the last day). */
  daysLeft: number;
  theme: CareerWeekendTheme;
}

const themeOf = (key: string) => {
  const week = Math.floor((dayOf(key) + 3) / 7);
  return WEEKEND_THEMES[week % WEEKEND_THEMES.length];
};

/** The tournament on now, or the next one. */
export function getCareerWeekend(now: Date): CareerWeekendWindow {
  const today = dayOf(getCareerDate(now));
  // Day 0 of the count was a Thursday, so this is 0 on Friday and 6 on Thursday.
  const since = (today + 6) % 7;
  const open = since < 3;
  const key = keyOf(open ? today - since : today + 7 - since);
  return { key, open, daysLeft: open ? 2 - since : 7 - since, theme: themeOf(key) };
}

export const isCareerWeekendOver = (run: CareerWeekendRun): boolean => run.wins >= CAREER_WEEKEND_WINS || run.losses >= CAREER_WEEKEND_LOSSES;

export function getCareerWeekendPrize(save: CareerSave, wins: number): Required<CareerReward> {
  const step = WEEKEND_LADDER[Math.max(0, Math.min(CAREER_WEEKEND_WINS, wins))];
  return { gold: Math.round(step.gold * getCareerLeague(save).prizeMultiplier * getCareerHardness(save).prize), boosters: step.boosters };
}

const WEEKEND_PREFIX = 'career-weekend-';
export const isCareerWeekendEventId = (id: string): boolean => id.startsWith(WEEKEND_PREFIX);

/** The next table of the run. The fee is paid once, at the first one. */
export function getCareerWeekendEvent(save: CareerSave): CareerEventDef | null {
  const run = save.weekend;
  if (!run || isCareerWeekendOver(run)) return null;
  return {
    id: `${WEEKEND_PREFIX}${run.key}-${run.wins}-${run.losses}`,
    type: 'WEEKEND',
    label: `${themeOf(run.key).name}: rodada ${run.wins + run.losses + 1}`,
    description: themeOf(run.key).description,
    arenaFormat: '1V1',
    entryCost: run.entered ? 0 : WEEKEND_FEE,
    rewardGold: 15 + run.wins * 5,
    difficulty: WEEKEND_DIFFICULTY[run.wins],
  };
}

export const getCareerWeekendColors = (save: CareerSave): ColorKey[] | undefined => save.weekend && themeOf(save.weekend.key).colors;

function payCareerWeekend(save: CareerSave, now: Date): CareerSave {
  const run = save.weekend;
  if (!run?.entered || run.paid) return save;
  const { name } = themeOf(run.key);
  const prize = getCareerWeekendPrize(save, run.wins);
  let next: CareerSave = { ...save, weekend: { ...run, paid: true } };
  if (run.wins >= CAREER_WEEKEND_WINS) {
    next = addTrophy(next, { id: `weekend-${run.key}`, eventId: 'WEEKEND', label: `Campeão do ${name}`, earnedAt: now.toISOString() });
  }
  if (prize.gold + prize.boosters === 0) return next;
  return pushCareerEmail(
    next,
    {
      from: 'Torneio de fim de semana',
      subject: `${name}: ${run.wins} ${run.wins === 1 ? 'vitória' : 'vitórias'}`,
      body: run.wins >= CAREER_WEEKEND_WINS ? 'Você venceu as cinco rodadas e levou o troféu. Aqui está o prêmio.' : 'Aqui está o prêmio da sua campanha.',
      rewardGold: prize.gold,
      rewardBoosters: prize.boosters,
    },
    now
  );
}

/** Marks the result of a table of the tournament and pays the run when it ends. */
export function recordCareerWeekend(save: CareerSave, won: boolean, now: Date): CareerSave {
  const run = save.weekend;
  if (!run || isCareerWeekendOver(run)) return save;
  const next = { ...run, wins: run.wins + (won ? 1 : 0), losses: run.losses + (won ? 0 : 1) };
  const played = { ...save, weekend: next };
  return isCareerWeekendOver(next) ? payCareerWeekend(played, now) : played;
}

// ---------------------------------------------------------------------------
// Occasions of the year
// ---------------------------------------------------------------------------

type GoalDef = Omit<CareerWeeklyGoal, 'progress' | 'claimed'>;
export interface CareerOccasion {
  id: string;
  name: string;
  description: string;
  /** Month and day, both included. The end may fall in the next year. */
  from: string;
  to: string;
  art: string;
  goals: GoalDef[];
  prize: Required<CareerReward>;
  trophy: string;
}

export const CAREER_OCCASIONS: ReadonlyArray<CareerOccasion> = [
  {
    id: 'new-year', name: 'Virada do Ano', description: 'Feche o ano na mesa e comece o próximo com cartas novas.', from: '12-27', to: '01-06', art: 'Celebrate the Harvest',
    goals: [
      { kind: 'PLAY', label: 'Jogue 8 duelos', target: 8, reward: 40 },
      { kind: 'WIN', label: 'Vença 6 duelos', target: 6, reward: 60 },
      { kind: 'OPEN_BOOSTER', label: 'Abra 5 boosters', target: 5, reward: 40 },
    ],
    prize: { gold: 100, boosters: 3 }, trophy: 'Virada do Ano',
  },
  {
    id: 'pairs', name: 'Encontro das Duplas', description: 'Chame alguém da cidade para jogar ao seu lado.', from: '02-07', to: '02-16', art: 'Fblthp, the Lost',
    goals: [
      { kind: 'TALK', label: 'Converse 8 vezes com moradores da cidade', target: 8, reward: 35 },
      { kind: 'WIN_MULTI', label: 'Vença 3 mesas 2v2 ou de 4 jogadores', target: 3, reward: 80 },
      { kind: 'PLAY', label: 'Jogue 8 duelos', target: 8, reward: 40 },
    ],
    prize: { gold: 80, boosters: 2 }, trophy: 'Encontro das Duplas',
  },
  {
    id: 'dragons', name: 'Semana dos Dragões', description: 'Os rivais mais fortes saíram da toca.', from: '03-14', to: '03-23', art: 'Thunderbreak Regent',
    goals: [
      { kind: 'WIN_PAID', label: 'Vença 5 eventos com taxa', target: 5, reward: 70 },
      { kind: 'NEMESIS', label: 'Vença o seu rival', target: 1, reward: 60 },
      { kind: 'CHALLENGE', label: 'Cumpra 3 desafios de mesa', target: 3, reward: 50 },
    ],
    prize: { gold: 100, boosters: 2 }, trophy: 'Semana dos Dragões',
  },
  {
    id: 'traders', name: 'Grande Feira', description: 'O mercado da cidade fica cheio de gente querendo trocar.', from: '04-17', to: '04-26', art: 'Smothering Tithe',
    goals: [
      { kind: 'TRADE', label: 'Feche 4 trocas na feira', target: 4, reward: 60 },
      { kind: 'OPEN_BOOSTER', label: 'Abra 6 boosters', target: 6, reward: 50 },
      { kind: 'WIN', label: 'Vença 5 duelos', target: 5, reward: 50 },
    ],
    prize: { gold: 60, boosters: 3 }, trophy: 'Grande Feira',
  },
  {
    id: 'goblins', name: 'Festival dos Goblins', description: 'Ninguém aqui gosta de partida longa.', from: '05-15', to: '05-24', art: 'Krenko, Mob Boss',
    goals: [
      { kind: 'WIN_FAST', label: 'Vença 4 duelos em até 8 turnos', target: 4, reward: 80 },
      { kind: 'PLAY', label: 'Jogue 10 duelos', target: 10, reward: 50 },
      { kind: 'WIN_MULTI', label: 'Vença uma mesa 2v2 ou de 4 jogadores', target: 1, reward: 40 },
    ],
    prize: { gold: 100, boosters: 2 }, trophy: 'Festival dos Goblins',
  },
  {
    id: 'bonfire', name: 'Festa Junina de Perim', description: 'Fogueira na praça e conversa até tarde.', from: '06-12', to: '06-29', art: 'Bonfire of the Damned',
    goals: [
      { kind: 'TALK', label: 'Converse 12 vezes com moradores da cidade', target: 12, reward: 50 },
      { kind: 'WIN', label: 'Vença 8 duelos', target: 8, reward: 70 },
      { kind: 'TRADE', label: 'Feche 3 trocas na feira', target: 3, reward: 45 },
    ],
    prize: { gold: 100, boosters: 3 }, trophy: 'Festa Junina',
  },
  {
    id: 'holidays', name: 'Férias na Arena', description: 'Mais tempo livre, mais andares para subir.', from: '07-10', to: '07-26', art: 'Fires of Invention',
    goals: [
      { kind: 'RIFT', label: 'Suba 5 andares da Torre', target: 5, reward: 80 },
      { kind: 'PLAY', label: 'Jogue 12 duelos', target: 12, reward: 50 },
      { kind: 'STORY_BOSS', label: 'Derrote 2 chefes da história', target: 2, reward: 70 },
    ],
    prize: { gold: 120, boosters: 3 }, trophy: 'Férias na Arena',
  },
  {
    id: 'birthday', name: 'Aniversário do Magic', description: 'A primeira coleção, Alpha, chegou às lojas em 5 de agosto de 1993.', from: '08-01', to: '08-10', art: 'Black Lotus',
    goals: [
      { kind: 'OPEN_BOOSTER', label: 'Abra 8 boosters', target: 8, reward: 70 },
      { kind: 'WIN', label: 'Vença 6 duelos', target: 6, reward: 60 },
      { kind: 'STORY_BOSS', label: 'Derrote um chefe da história', target: 1, reward: 50 },
    ],
    prize: { gold: 93, boosters: 4 }, trophy: 'Aniversário do Magic',
  },
  {
    id: 'forest', name: 'Guardiões da Floresta', description: 'A mata cresce devagar: aqui a paciência vale prêmio.', from: '09-05', to: '09-14', art: 'Beast Whisperer',
    goals: [
      { kind: 'CHALLENGE', label: 'Cumpra 4 desafios de mesa', target: 4, reward: 70 },
      { kind: 'WIN', label: 'Vença 6 duelos', target: 6, reward: 60 },
      { kind: 'TALK', label: 'Converse 8 vezes com moradores da cidade', target: 8, reward: 35 },
    ],
    prize: { gold: 100, boosters: 2 }, trophy: 'Guardiões da Floresta',
  },
  {
    id: 'innistrad', name: 'Noite de Innistrad', description: 'Os vilões da história andam soltos pela cidade.', from: '10-24', to: '11-02', art: 'Haunted Ridge',
    goals: [
      { kind: 'STORY_BOSS', label: 'Derrote 2 chefes da história', target: 2, reward: 80 },
      { kind: 'WIN', label: 'Vença 6 duelos', target: 6, reward: 60 },
      { kind: 'RIFT', label: 'Suba 3 andares da Torre', target: 3, reward: 50 },
    ],
    prize: { gold: 100, boosters: 3 }, trophy: 'Noite de Innistrad',
  },
  {
    id: 'collectors', name: 'Semana dos Colecionadores', description: 'Complete páginas do álbum e troque o que sobrar.', from: '11-13', to: '11-22', art: 'Treasure Cruise',
    goals: [
      { kind: 'OPEN_BOOSTER', label: 'Abra 8 boosters', target: 8, reward: 70 },
      { kind: 'TRADE', label: 'Feche 2 trocas na feira', target: 2, reward: 35 },
      { kind: 'WIN_PAID', label: 'Vença 4 eventos com taxa', target: 4, reward: 60 },
    ],
    prize: { gold: 80, boosters: 3 }, trophy: 'Semana dos Colecionadores',
  },
  {
    id: 'christmas', name: 'Natal em Perim', description: 'Neve na praça e presente para quem aparece.', from: '12-12', to: '12-26', art: 'Gingerbrute',
    goals: [
      { kind: 'TALK', label: 'Converse 10 vezes com moradores da cidade', target: 10, reward: 45 },
      { kind: 'WIN', label: 'Vença 6 duelos', target: 6, reward: 60 },
      { kind: 'PLAY', label: 'Jogue 10 duelos', target: 10, reward: 45 },
    ],
    prize: { gold: 125, boosters: 3 }, trophy: 'Natal em Perim',
  },
];

export interface CareerOccasionWindow {
  /** Occasion and year it started in. */
  key: string;
  occasion: CareerOccasion;
  /** Whole days until it starts, or until it ends (0 is the last day). */
  days: number;
  startsOn: string;
  endsOn: string;
}

function occasionWindow(occasion: CareerOccasion, year: number, today: number, active: boolean): CareerOccasionWindow {
  const startsOn = `${year}-${occasion.from}`;
  const endsOn = `${occasion.to < occasion.from ? year + 1 : year}-${occasion.to}`;
  return { key: `${occasion.id}-${year}`, occasion, startsOn, endsOn, days: dayOf(active ? endsOn : startsOn) - today };
}

/** The occasion on now, if there is one, and the next to come. */
export function getCareerOccasions(now: Date): { current?: CareerOccasionWindow; next: CareerOccasionWindow } {
  const date = getCareerDate(now);
  const today = dayOf(date);
  const year = Number(date.slice(0, 4));
  const windows = [year - 1, year, year + 1].flatMap((y) => CAREER_OCCASIONS.map((o) => occasionWindow(o, y, today, false)));
  const on = windows.find((w) => w.startsOn <= date && date <= w.endsOn);
  const next = windows.filter((w) => w.startsOn > date).sort((a, b) => a.days - b.days)[0];
  return { current: on && { ...on, days: dayOf(on.endsOn) - today }, next };
}

export const getCareerOccasion = (run: CareerOccasionRun | undefined): CareerOccasion | undefined =>
  run && CAREER_OCCASIONS.find((o) => run.key === `${o.id}-${run.key.slice(-4)}`);

const isDone = (goal: CareerWeeklyGoal) => goal.progress >= goal.target;

const addTrophy = (save: CareerSave, trophy: CareerTrophy): CareerSave =>
  save.trophies.some((t) => t.id === trophy.id) ? save : { ...save, trophies: [...save.trophies, trophy] };

const occasionTrophy = (run: CareerOccasionRun, occasion: CareerOccasion, now: Date): CareerTrophy => ({
  id: `occasion-${run.key}`,
  eventId: 'OCCASION',
  label: `${occasion.trophy} ${run.key.slice(-4)}`,
  earnedAt: now.toISOString(),
});

export function claimCareerOccasionGoal(save: CareerSave, index: number): CareerSave {
  const run = save.occasion;
  const goal = run?.goals[index];
  if (!run || !goal || goal.claimed || !isDone(goal)) return save;
  return { ...grantCareerReward(save, { gold: goal.reward }), occasion: { ...run, goals: run.goals.map((g, i) => (i === index ? { ...g, claimed: true } : g)) } };
}

/** The big prize, once every goal was collected. */
export function claimCareerOccasionPrize(save: CareerSave, now: Date = new Date()): CareerSave {
  const run = save.occasion;
  const occasion = getCareerOccasion(run);
  if (!run || !occasion || run.prizeClaimed || !run.goals.every((g) => g.claimed)) return save;
  return addTrophy({ ...grantCareerReward(save, occasion.prize), occasion: { ...run, prizeClaimed: true } }, occasionTrophy(run, occasion, now));
}

/** Prizes of the calendar event waiting to be collected. */
export function countCareerOccasionReady(save: CareerSave): number {
  const run = save.occasion;
  if (!run) return 0;
  return run.goals.filter((g) => isDone(g) && !g.claimed).length + (!run.prizeClaimed && run.goals.every((g) => g.claimed) ? 1 : 0);
}

/** Closes the occasion that ended: what was earned and not collected goes by mail. */
function closeOccasion(save: CareerSave, now: Date): CareerSave {
  const run = save.occasion;
  const occasion = getCareerOccasion(run);
  const next: CareerSave = { ...save, occasion: undefined };
  if (!run || !occasion) return next;
  const all = !run.prizeClaimed && run.goals.every(isDone);
  const gold = run.goals.filter((g) => isDone(g) && !g.claimed).reduce((sum, g) => sum + g.reward, 0) + (all ? occasion.prize.gold : 0);
  if (gold === 0) return next;
  return pushCareerEmail(
    all ? addTrophy(next, occasionTrophy(run, occasion, now)) : next,
    {
      from: 'Praça do Portal',
      subject: `${occasion.name}: prêmios guardados`,
      body: 'O evento terminou e você não passou para buscar o que ganhou. Está tudo aqui.',
      rewardGold: gold,
      rewardBoosters: all ? occasion.prize.boosters : undefined,
    },
    now
  );
}

/** Opens and closes the events of the calendar. A table already paid for is always finished first. */
export function refreshCareerDated(save: CareerSave, now: Date): CareerSave {
  let next = save;
  const weekend = getCareerWeekend(now);
  const open = weekend.open ? weekend.key : undefined;
  if (next.weekend?.key !== open && next.pendingMatch?.type !== 'WEEKEND') {
    next = { ...payCareerWeekend(next, now), weekend: open ? { key: open, wins: 0, losses: 0 } : undefined };
  }

  const { current } = getCareerOccasions(now);
  if (next.occasion?.key !== current?.key) {
    if (next.occasion) next = closeOccasion(next, now);
    if (current) {
      const { occasion } = current;
      next = { ...next, occasion: { key: current.key, goals: occasion.goals.map((g) => ({ ...g, progress: 0, claimed: false })), prizeClaimed: false } };
      if (next.played > 0) {
        next = pushCareerEmail(next, { from: 'Praça do Portal', subject: `Começou: ${occasion.name}`, body: `${occasion.description} Vai até ${formatCareerDay(current.endsOn)}. Os três objetivos valem um troféu com o ano.` }, now);
      }
    }
  }
  return next;
}

/** "6 de janeiro" */
export const formatCareerDay = (key: string): string => new Date(`${key}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
