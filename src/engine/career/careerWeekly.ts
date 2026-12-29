import { getCareerFestival } from './careerCalendar';
import { getCareerWeekKey } from './careerEvents';
import { pushCareerEmail } from './careerInbox';
import { grantCareerReward } from './careerProgress';
import { careerRandom } from './careerRng';
import type { CareerSave, CareerWeekly, CareerWeeklyGoal } from './careerTypes';

// The board in the square: four goals per week, one of each effort.

type Template = Omit<CareerWeeklyGoal, 'progress' | 'claimed'>;

const TIERS: ReadonlyArray<ReadonlyArray<Template>> = [
  [
    { kind: 'PLAY', label: 'Jogue 5 duelos', target: 5, reward: 25 },
    { kind: 'TALK', label: 'Converse 6 vezes com moradores da cidade', target: 6, reward: 20 },
    { kind: 'OPEN_BOOSTER', label: 'Abra 3 boosters', target: 3, reward: 20 },
  ],
  [
    { kind: 'WIN', label: 'Vença 4 duelos', target: 4, reward: 40 },
    { kind: 'WIN_PAID', label: 'Vença 3 eventos com taxa', target: 3, reward: 40 },
    { kind: 'CHALLENGE', label: 'Cumpra 2 desafios de mesa', target: 2, reward: 40 },
  ],
  [
    { kind: 'WIN_MULTI', label: 'Vença uma mesa 2v2 ou de 4 jogadores', target: 1, reward: 50 },
    { kind: 'TRADE', label: 'Feche 2 trocas na feira', target: 2, reward: 35 },
    { kind: 'WIN_FAST', label: 'Vença 2 duelos em até 8 turnos', target: 2, reward: 50 },
  ],
  [
    { kind: 'NEMESIS', label: 'Vença o seu rival', target: 1, reward: 60 },
    { kind: 'STORY_BOSS', label: 'Derrote um chefe da história', target: 1, reward: 60 },
    { kind: 'RIFT', label: 'Suba 2 andares da Torre', target: 2, reward: 60 },
  ],
];

/** Boosters for clearing the whole board. */
const WEEKLY_BOOSTERS = 2;
/** Each whole board in a row adds one, up to this many. */
const WEEKLY_STREAK_MAX = 2;
export const getCareerWeeklyBoosters = (weekly: Pick<CareerWeekly, 'streak'>): number => WEEKLY_BOOSTERS + Math.min(WEEKLY_STREAK_MAX, weekly.streak ?? 0);

export function createCareerWeekly(rngSeed: number, weekKey: string): CareerWeekly {
  let seed = rngSeed >>> 0;
  for (let i = 0; i < weekKey.length; i += 1) seed = Math.imul(seed ^ weekKey.charCodeAt(i), 16777619) >>> 0;
  return {
    weekKey,
    goals: TIERS.map((tier, i) => ({ ...tier[Math.floor(careerRandom(seed, i) * tier.length) % tier.length], progress: 0, claimed: false })),
    bonusClaimed: false,
  };
}

const isDone = (goal: CareerWeeklyGoal) => goal.progress >= goal.target;

/** Opens the board of the week. Prizes earned and not collected on the old one go by mail. */
export function refreshCareerWeekly(save: CareerSave, now: Date): CareerSave {
  const old = save.weekly;
  if (old?.weekKey === save.weekKey) return save;
  const lastWeek = getCareerWeekKey(new Date(now.getTime() - 7 * 86_400_000));
  const streak = old?.weekKey === lastWeek && old.goals.every(isDone) ? (old.streak ?? 0) + 1 : 0;
  let next: CareerSave = { ...save, weekly: { ...createCareerWeekly(save.rngSeed, save.weekKey), streak } };
  const owed = old?.goals.filter((g) => isDone(g) && !g.claimed) ?? [];
  const board = old && !old.bonusClaimed && old.goals.every(isDone) ? getCareerWeeklyBoosters(old) : 0;
  if (owed.length > 0 || board > 0) {
    next = pushCareerEmail(
      next,
      {
        from: 'Quadro da Praça',
        subject: 'Objetivos da semana passada',
        body: 'Você cumpriu e não passou para buscar. Guardamos o prêmio.',
        rewardGold: owed.reduce((sum, g) => sum + g.reward, 0),
        rewardBoosters: board,
      },
      now
    );
  }
  if (old) {
    const festival = getCareerFestival(save.weekKey);
    next = pushCareerEmail(next, { from: 'Praça do Portal', subject: festival.name, body: `Começou uma nova semana na cidade. ${festival.description}` }, now);
  }
  return next;
}

export function claimCareerWeeklyGoal(save: CareerSave, index: number): CareerSave {
  const goal = save.weekly?.goals[index];
  if (!save.weekly || !goal || goal.claimed || !isDone(goal)) return save;
  return {
    ...grantCareerReward(save, { gold: goal.reward }),
    weekly: { ...save.weekly, goals: save.weekly.goals.map((g, i) => (i === index ? { ...g, claimed: true } : g)) },
  };
}

/** Once a week, a goal that does not suit the player gives way to another of the same effort. */
export function swapCareerWeeklyGoal(save: CareerSave, index: number): CareerSave {
  const { weekly } = save;
  const goal = weekly?.goals[index];
  const tier = TIERS[index];
  if (!weekly || weekly.swapped || !goal || !tier || isDone(goal)) return save;
  const template = tier[(tier.findIndex((t) => t.kind === goal.kind) + 1) % tier.length];
  return { ...save, weekly: { ...weekly, swapped: true, goals: weekly.goals.map((g, i) => (i === index ? { ...template, progress: 0, claimed: false } : g)) } };
}

export function claimCareerWeeklyBonus(save: CareerSave): CareerSave {
  if (!save.weekly || save.weekly.bonusClaimed || !save.weekly.goals.every((g) => g.claimed)) return save;
  return { ...grantCareerReward(save, { boosters: getCareerWeeklyBoosters(save.weekly) }), weekly: { ...save.weekly, bonusClaimed: true } };
}

export function countCareerWeeklyReady(save: CareerSave): number {
  const { weekly } = save;
  if (!weekly) return 0;
  const goals = weekly.goals.filter((g) => isDone(g) && !g.claimed).length;
  return goals + (!weekly.bonusClaimed && weekly.goals.every((g) => g.claimed) ? 1 : 0);
}
