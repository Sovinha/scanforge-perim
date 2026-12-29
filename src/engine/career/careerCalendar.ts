import type { CareerFestival, CareerHardness, CareerPeriod, CareerSave } from './careerTypes';

// What changes around the player: time of day, festival of the week and chosen difficulty.

/** Days and weeks turn at midnight in Brasília (UTC-3, no daylight saving), not in London. */
export const getCareerDate = (now: Date): string => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export const CAREER_PERIODS: ReadonlyArray<{ id: CareerPeriod; label: string }> = [
  { id: 'MORNING', label: 'Manhã' },
  { id: 'AFTERNOON', label: 'Tarde' },
  { id: 'NIGHT', label: 'Noite' },
];

/** Time only moves when a duel is played, so nobody has to wait for the clock. */
export function getCareerClock(save: Pick<CareerSave, 'played'>): { day: number; period: CareerPeriod; label: string } {
  const { id, label } = CAREER_PERIODS[save.played % 3];
  return { day: Math.floor(save.played / 3) + 1, period: id, label };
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
