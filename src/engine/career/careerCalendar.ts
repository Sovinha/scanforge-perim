import type { CareerFestival, CareerHardness, CareerPeriod, CareerSave } from './careerTypes';

// What changes around the player: time of day, festival of the week and chosen difficulty.

/** Calendar day of an instant, in Brasília (UTC-3, no daylight saving). */
export const getCareerDate = (now: Date): string => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

/** The moment the career is in: midday of its own date. A save from before the calendar starts on the real one. */
export const getCareerNow = (save: Pick<CareerSave, 'today'>): Date => (save.today ? new Date(`${save.today}T15:00:00Z`) : new Date());

export const addCareerDays = (key: string, days: number): string => new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** 0 is Sunday. */
export const getCareerWeekday = (key: string): number => new Date(`${key}T00:00:00Z`).getUTCDay();

/** Days of the week with something of their own. */
export const CAREER_WEEKDAYS = { START: 1, FAIR: 3, TRAINING: 5, TOURNAMENT: 6, AUCTION: 0 } as const;
export const CAREER_TRAINING_XP = 2;
export const isCareerTrainingDay = (save: Pick<CareerSave, 'today'>): boolean => getCareerWeekday(getCareerDate(getCareerNow(save))) === CAREER_WEEKDAYS.TRAINING;

/** The next time this day of the week comes, counting the date itself. */
export function getCareerNextWeekday(date: string, weekday: number): { key: string; open: boolean; daysLeft: number } {
  const daysLeft = (weekday - getCareerWeekday(date) + 7) % 7;
  return { key: addCareerDays(date, daysLeft), open: daysLeft === 0, daysLeft };
}

export const CAREER_PERIODS: ReadonlyArray<{ id: CareerPeriod; label: string }> = [
  { id: 'MORNING', label: 'Manhã' },
  { id: 'AFTERNOON', label: 'Tarde' },
  { id: 'NIGHT', label: 'Noite' },
];

/** Each duel moves the day on; after the second it stays night until the player calls it a day. */
export function getCareerClock(save: Pick<CareerSave, 'played' | 'dayStart'>): { period: CareerPeriod; label: string } {
  const { id, label } = CAREER_PERIODS[Math.max(0, Math.min(2, save.played - (save.dayStart ?? save.played)))];
  return { period: id, label };
}

export const CAREER_FESTIVALS: ReadonlyArray<CareerFestival> = [
  { id: 'CIRCUIT', name: 'Semana do Circuito', description: 'O Circuito 1v1 paga 30% a mais.' },
  { id: 'TEAMS', name: 'Festa das Duplas', description: 'Mesas 2v2 e de 4 jogadores pagam 30% a mais.' },
  { id: 'TRADES', name: 'Feira de Trocas', description: 'Toda troca pede uma carta a menos.' },
  { id: 'BOSSES', name: 'Caça aos Chefes', description: 'Chefes da história rendem um booster a mais.' },
  { id: 'FRIENDS', name: 'Semana da Amizade', description: 'Conversas, presentes e duelos rendem o dobro de amizade.' },
];

/** One festival per week, in a fixed rotation, the same for every player. */
export function getCareerFestival(weekKey: string): CareerFestival {
  const [year, week] = weekKey.split('-W').map(Number);
  return CAREER_FESTIVALS[(((year || 0) * 53 + (week || 0)) % CAREER_FESTIVALS.length)];
}

export const CAREER_HARDNESS: ReadonlyArray<{
  id: CareerHardness;
  label: string;
  description: string;
  /** Added to the difficulty of every table: better rival decks and sharper play. */
  shift: number;
  prize: number;
}> = [
  { id: 'EASY', label: 'Tranquila', description: 'Rivais mais fracos. Prêmios 20% menores.', shift: -1, prize: 0.8 },
  { id: 'NORMAL', label: 'Normal', description: 'O equilíbrio original do circuito.', shift: 0, prize: 1 },
  { id: 'HARD', label: 'Difícil', description: 'Decks melhores e menos erros. Prêmios 20% maiores.', shift: 1, prize: 1.2 },
  { id: 'LEGEND', label: 'Lendária', description: 'Os rivais jogam para valer. Prêmios 40% maiores.', shift: 2, prize: 1.4 },
];

export const getCareerHardness = (save: Pick<CareerSave, 'hardness'>) =>
  CAREER_HARDNESS.find((h) => h.id === save.hardness) ?? CAREER_HARDNESS[1];

/** Can change between duels; a table already paid for keeps its terms. */
export function setCareerHardness(save: CareerSave, hardness: CareerHardness): CareerSave {
  return save.hardness === hardness ? save : { ...save, hardness };
}
