import { getCareerAuctionDay } from './careerAuction';
import { collectCareerPrizes } from './careerAdvice';
import { addCareerDays, CAREER_WEEKDAYS, getCareerDate, getCareerFestival, getCareerNow, getCareerWeekday } from './careerCalendar';
import { formatCareerDay, getCareerOccasions, getCareerWeekend, isCareerWeekendOver } from './careerDated';
import { getCareerWeekKey } from './careerEvents';
import { refreshCareerWeek } from './careerLogic';
import { getCareerSeasonView } from './careerRanking';
import { bookCareerGold } from './careerSeason';
import type { CareerSave } from './careerTypes';

// The calendar belongs to the career: the player decides when a day ends, and no day comes back.

/** How far ahead one jump may go. */
export const CAREER_SKIP_MAX = 31;

export type CareerDayEventKind = 'ROUND' | 'SEASON' | 'WEEK' | 'FAIR' | 'TRAINING' | 'TOURNAMENT' | 'AUCTION' | 'OCCASION';
export interface CareerDayEvent {
  kind: CareerDayEventKind;
  title: string;
  detail: string;
}

const noon = (key: string) => new Date(`${key}T15:00:00Z`);
export const getCareerToday = (save: Pick<CareerSave, 'today'>): string => getCareerDate(getCareerNow(save));

/** Everything special about a date. With the save, also what the season has on it. */
export function getCareerDayEvents(key: string, save?: CareerSave): CareerDayEvent[] {
  const list: CareerDayEvent[] = [];
  if (save) {
    const { duels, index, lastDate } = getCareerSeasonView(save);
    const duel = duels.find((d) => d.date === key);
    if (key === lastDate) list.push({ kind: 'SEASON', title: `Último dia da Temporada ${index}`, detail: 'Duelo da temporada que ficar sem jogar conta como derrota.' });
    if (duel) list.push({ kind: 'ROUND', title: `Rodada ${duel.round + 1}: ${duel.name}`, detail: duel.won === undefined ? `Joga de ${duel.deck.name}. Dá para jogar desta data até ${formatCareerDay(lastDate)}.` : duel.won ? 'Você venceu.' : 'Você perdeu.' });
  }
  const weekday = getCareerWeekday(key);
  const { current } = getCareerOccasions(noon(key));
  if (weekday === CAREER_WEEKDAYS.TOURNAMENT) {
    const { theme } = getCareerWeekend(noon(key));
    list.push({ kind: 'TOURNAMENT', title: theme.name, detail: 'Até 5 vitórias ou 2 derrotas, com troféu para quem vence tudo.' });
  }
  if (weekday === CAREER_WEEKDAYS.AUCTION) list.push({ kind: 'AUCTION', title: 'Leilão', detail: 'Três cartas e três lotes de 10 a 50 boosters.' });
  if (weekday === CAREER_WEEKDAYS.FAIR) list.push({ kind: 'FAIR', title: 'Dia de feira', detail: 'A oferta do dia sai pela metade do preço.' });
  if (weekday === CAREER_WEEKDAYS.TRAINING) list.push({ kind: 'TRAINING', title: 'Dia de treino', detail: 'Todo duelo dá o dobro de XP.' });
  if (weekday === CAREER_WEEKDAYS.START) list.push({ kind: 'WEEK', title: `Começa a semana: ${getCareerFestival(getCareerWeekKey(noon(key))).name}`, detail: 'Objetivos e cartas novas no quadro e no mercado.' });
  if (current) {
    const first = key === current.startsOn;
    const last = key === current.endsOn;
    list.push({ kind: 'OCCASION', title: `${current.occasion.name}${first ? ' começa' : last ? ', último dia' : ''}`, detail: current.occasion.description });
  }
  return list;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What stays behind when the player moves on to a date. Prizes already earned are never lost. */
export function getCareerSkipLosses(save: CareerSave, target: string): string[] {
  const today = getCareerToday(save);
  if (target <= today) return [];
  const list: string[] = [];
  if (save.weekend && !isCareerWeekendOver(save.weekend)) {
    const { entered, wins } = save.weekend;
    list.push(!entered ? 'O torneio de hoje' : wins > 0 ? `O resto do torneio de hoje (o prêmio de ${count(wins, 'vitória', 'vitórias')} chega por mensagem)` : 'O resto do torneio de hoje');
  }
  const lots = save.auction?.lots.filter((l) => l.status !== 'DONE').length ?? 0;
  if (lots > 0) list.push(`${count(lots, 'lote', 'lotes')} do leilão de hoje`);
  const season = getCareerSeasonView(save);
  const unplayed = season.duels.filter((d) => d.won === undefined).length;
  if (target > season.lastDate && unplayed > 0) list.push(`${count(unplayed, 'duelo da temporada, que conta', 'duelos da temporada, que contam')} como derrota`);
  const missions = save.daily?.missions.filter((m) => m.progress < m.target).length ?? 0;
  if (missions > 0) list.push(`${count(missions, 'missão', 'missões')} de hoje`);

  let tournaments = 0;
  let auctions = 0;
  for (let day = addCareerDays(today, 1); day < target; day = addCareerDays(day, 1)) {
    if (getCareerWeekend(noon(day)).open) tournaments += 1;
    if (getCareerAuctionDay(noon(day)).open) auctions += 1;
  }
  if (tournaments > 0) list.push(tournaments === 1 ? 'O torneio de sábado' : `${tournaments} torneios de sábado`);
  if (auctions > 0) list.push(auctions === 1 ? 'O leilão de domingo' : `${auctions} leilões de domingo`);
  if (getCareerWeekKey(noon(target)) !== save.weekKey) {
    const goals = save.weekly?.goals.filter((g) => g.progress < g.target).length ?? 0;
    if (goals > 0) list.push(`${count(goals, 'objetivo', 'objetivos')} da semana${save.weekly?.streak ? ' e a sequência de semanas completas' : ''}`);
  }
  const { current } = getCareerOccasions(getCareerNow(save));
  if (current && current.endsOn < target && save.occasion?.goals.some((g) => g.progress < g.target)) list.push(`O troféu de ${current.occasion.name}`);
  return list;
}

/** Ends the day and wakes up on a later date. What was earned is collected first; the past stays closed. */
export function skipCareerTo(save: CareerSave, target: string): { ok: boolean; error?: string; save: CareerSave } {
  const today = getCareerToday(save);
  if (save.pendingMatch) return { ok: false, error: 'Termine o duelo aberto antes de passar o dia.', save };
  if (!(target > today)) return { ok: false, error: 'O calendário só anda para a frente.', save };
  if (target > addCareerDays(today, CAREER_SKIP_MAX)) return { ok: false, error: `Dá para pular até ${CAREER_SKIP_MAX} dias de uma vez.`, save };
  const collected = collectCareerPrizes(save);
  const booked = bookCareerGold(collected, 'REWARDS', collected.gold - save.gold);
  return { ok: true, save: refreshCareerWeek(booked, noon(target)) };
}
