import { CARDS_BY_ID } from '../catalog';
import { suggestDeckSwaps } from '../deckRating';
import { getAuctionLot, getAuctionShopPrice } from './careerAuction';
import { claimCareerOccasionGoal, claimCareerOccasionPrize, getCareerWeekendEvent } from './careerDated';
import { getCareerEdition } from './careerEditions';
import { claimCareerEmailReward, isCareerEmailClaimable } from './careerInbox';
import { getCareerDeckIssue, getCareerEventLock, getCareerEventOpponent } from './careerLogic';
import { getCareerNow } from './careerCalendar';
import { getCareerDailyDeal, getCareerMarketOffers, getCareerUpgradeFinder } from './careerMarket';
import {
  CAREER_ACHIEVEMENTS,
  claimCareerAchievement,
  claimCareerAlbum,
  claimCareerDailyBonus,
  claimCareerLevels,
  claimCareerMission,
  getCareerAlbum,
  getCareerEventTerms,
  getUnclaimedAlbumMilestones,
} from './careerProgress';
import { CAREER_SCOUT_COST, CAREER_SCOUT_DUELS, getCareerScoutPicks, getCareerScoutWait } from './careerScout';
import { getCareerRoundEvent, getCareerRoundEventId, getCareerSeasonView } from './careerRanking';
import { getCareerTour, getCareerTourEvent, isCareerTourStarted } from './careerTour';
import { CAREER_SPONSOR_WINDOW, canSignCareerSponsor, getCareerCupEvent } from './careerSeason';
import type { CareerEventDef, CareerSave } from './careerTypes';
import { claimCareerWeeklyBonus, claimCareerWeeklyGoal } from './careerWeekly';

// "What now?": the best next steps of a career, most urgent first.

export type CareerAdviceAction =
  | { kind: 'RESUME' }
  | { kind: 'COLLECT' }
  | { kind: 'SPONSOR' }
  | { kind: 'TAB'; tab: 'market' | 'cards' | 'deck' }
  | { kind: 'CALENDAR' }
  | { kind: 'EVENT'; eventId: string };

export interface CareerAdvice {
  id: string;
  title: string;
  detail: string;
  button: string;
  action: CareerAdviceAction;
}

export const CAREER_ADVICE_COUNT = 3;

/** Collects every prize already earned: missions, boards, events, mail, levels, achievements and album. */
export function collectCareerPrizes(save: CareerSave, now: Date = getCareerNow(save)): CareerSave {
  let next = save;
  (save.daily?.missions ?? []).forEach((_, i) => (next = claimCareerMission(next, i)));
  next = claimCareerDailyBonus(next);
  (save.weekly?.goals ?? []).forEach((_, i) => (next = claimCareerWeeklyGoal(next, i)));
  next = claimCareerWeeklyBonus(next);
  (save.occasion?.goals ?? []).forEach((_, i) => (next = claimCareerOccasionGoal(next, i)));
  next = claimCareerOccasionPrize(next, now);
  for (const mail of save.inbox ?? []) if (isCareerEmailClaimable(mail)) next = claimCareerEmailReward(next, mail.id);
  for (const [code, ids] of getCareerAlbum(save)) if (getUnclaimedAlbumMilestones(save, code, ids.length).length > 0) next = claimCareerAlbum(next, code);
  for (const { id } of CAREER_ACHIEVEMENTS) next = claimCareerAchievement(next, id);
  // Missions give XP, so the levels come last.
  return claimCareerLevels(next);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function getCareerAdvice(save: CareerSave): CareerAdvice[] {
  const list: CareerAdvice[] = [];
  const add = (id: string, title: string, detail: string, button: string, action: CareerAdviceAction) => list.push({ id, title, detail, button, action });

  const pending = save.pendingMatch;
  const issue = getCareerDeckIssue(save);
  if (pending) add('resume', 'Termine o duelo aberto', `${pending.opponent?.name ?? pending.label} está esperando. Vale ${pending.rewardGold} Gold.`, 'Continuar', { kind: 'RESUME' });
  if (issue) add('deck', 'Conserte o seu deck', issue, 'Abrir o deck', { kind: 'TAB', tab: 'deck' });

  const collected = collectCareerPrizes(save);
  if (collected !== save) {
    const gold = collected.gold - save.gold;
    const boosters = (collected.freeBoosterCredits ?? 0) - (save.freeBoosterCredits ?? 0);
    const prizes = [gold > 0 && `${gold} Gold`, boosters > 0 && plural(boosters, 'booster', 'boosters')].filter(Boolean).join(' e ');
    add('collect', 'Pegue os seus prêmios', prizes ? `${prizes}, de tudo o que você já cumpriu.` : 'Você já cumpriu e ainda não coletou.', 'Coletar tudo', { kind: 'COLLECT' });
  }
  if (!pending && canSignCareerSponsor(save)) {
    add('sponsor', 'Escolha um patrocinador', `Só dá para assinar nos ${CAREER_SPONSOR_WINDOW} primeiros dias da temporada.`, 'Ver propostas', { kind: 'SPONSOR' });
  }
  const credits = (save.freeBoosterCredits ?? 0) + Object.values(save.editionBoosterCredits ?? {}).reduce((n, qty) => n + qty, 0);
  if (credits > 0) add('boosters', plural(credits, 'booster grátis', 'boosters grátis'), 'Abra e veja se vem reforço para o deck.', 'Abrir boosters', { kind: 'TAB', tab: 'market' });
  if (getCareerScoutPicks(save).length > 0) add('scout-back', 'O olheiro voltou', 'Ele trouxe três cartas. Uma é sua.', 'Escolher carta', { kind: 'TAB', tab: 'cards' });

  const canPlay = !pending && !issue;
  const table = (event: CareerEventDef) => ({ terms: getCareerEventTerms(save, event), rival: getCareerEventOpponent(save, event).name });
  const duel = (id: string, event: CareerEventDef | null | undefined, title: string) => {
    if (!canPlay || !event || getCareerEventLock(save, event)) return;
    const { terms, rival } = table(event);
    if (save.gold < terms.entryCost) return;
    add(id, title, `${rival} espera na mesa. Vencer paga ${terms.rewardGold} Gold.`, terms.entryCost > 0 ? `Jogar por ${terms.entryCost}` : 'Jogar grátis', { kind: 'EVENT', eventId: event.id });
  };
  const cup = getCareerCupEvent(save);
  duel('cup', cup, cup?.label ?? '');
  const { waiting, daysLeft } = getCareerSeasonView(save);
  if (waiting[0]) {
    const late = daysLeft <= 7 ? `Faltam ${plural(daysLeft + 1, 'dia', 'dias')} de temporada` : waiting.length > 1 ? `${waiting.length} duelos da temporada esperam` : 'Duelo da temporada';
    duel('round', getCareerRoundEvent(save, getCareerRoundEventId(save, waiting[0].npcId)), late);
  }

  // A championship under way calls for its next duel; a new one waits behind the other tables.
  const tour = getCareerTourEvent(save);
  const touring = isCareerTourStarted(getCareerTour(save));
  if (touring) duel('tour', tour, tour.label);

  const swaps = suggestDeckSwaps(save.deck.entries, { owned: save.collection, formatId: save.formatId, commanderCardId: save.deck.commanderCardId }, 10);
  if (swaps.length > 0) {
    const best = swaps[0];
    add(
      'bench',
      swaps.length === 1 ? 'Uma carta do banco é melhor' : `${swaps.length} cartas do banco são melhores`,
      `${CARDS_BY_ID.get(best.inId)?.name} no lugar de ${CARDS_BY_ID.get(best.outId)?.name}, por exemplo.`,
      'Melhorar o deck',
      { kind: 'TAB', tab: 'deck' }
    );
  }
  duel('weekend', getCareerWeekendEvent(save), 'Torneio de sábado');
  const lot = getAuctionLot(save);
  if (lot && lot.start <= save.gold) {
    const left = save.auction!.lots.filter((l) => l.status !== 'DONE').length;
    const what = lot.setCode ? `${lot.qty} boosters de ${getCareerEdition(lot.setCode)?.name}` : CARDS_BY_ID.get(lot.cardId!)?.name;
    add('auction', 'Leilão de domingo', `Próximo lote: ${what}, a partir de ${lot.start} Gold. Na loja custa ${getAuctionShopPrice(lot)}. ${left === 1 ? 'É o último lote de hoje.' : `Hoje há ${left} lotes.`}`, 'Ir ao leilão', { kind: 'TAB', tab: 'cards' });
  }
  duel('rival', save.events.find((e) => e.type === 'RIVAL_BOSS'), 'Desafie o seu rival');

  const upgrade = getCareerUpgradeFinder(save);
  const deal = getCareerDailyDeal(save);
  const useful = [...(deal ? [deal] : []), ...getCareerMarketOffers(save)].find((o) => {
    const card = CARDS_BY_ID.get(o.cardId);
    return card && o.stock > 0 && o.price <= save.gold && upgrade(card);
  });
  if (useful) {
    const out = CARDS_BY_ID.get(upgrade(CARDS_BY_ID.get(useful.cardId)!)!.outId)!;
    add('buy', `Compre ${useful.name}`, `Por ${useful.price} Gold, melhora o deck no lugar de ${out.name}.`, 'Ver no mercado', { kind: 'TAB', tab: 'cards' });
  }
  if (getCareerScoutWait(save) === null && save.gold >= CAREER_SCOUT_COST * 2) {
    add('scout', 'Mande o olheiro viajar', `Por ${CAREER_SCOUT_COST} Gold, ele volta em ${CAREER_SCOUT_DUELS} duelos com cartas das suas cores.`, 'Ver o olheiro', { kind: 'TAB', tab: 'cards' });
  }
  if (!pending && save.daily?.bonusClaimed && waiting.length === 0 && !getAuctionLot(save) && !getCareerWeekendEvent(save)) {
    add('day', 'Passe para o próximo dia', 'As missões de hoje acabaram. Amanhã tem missões, oferta e trocas novas.', 'Abrir o calendário', { kind: 'CALENDAR' });
  }
  if (!touring) duel('tour', tour, `Inscrição aberta: ${tour.label}`);
  // The duel that pays the most for what it costs.
  const open = save.events.filter((e) => e.type !== 'RIVAL_BOSS' && getCareerEventTerms(save, e).entryCost <= save.gold);
  const net = (e: CareerEventDef) => getCareerEventTerms(save, e).rewardGold - getCareerEventTerms(save, e).entryCost;
  const best = [...open].sort((a, b) => Number(b.arenaFormat === '1V1') - Number(a.arenaFormat === '1V1') || net(b) - net(a))[0];
  duel('duel', best, 'Jogue o próximo duelo');

  const top = list.slice(0, CAREER_ADVICE_COUNT);
  // Chores never push every duel off the board.
  const play = list.find((a) => a.action.kind === 'EVENT');
  return play && !top.some((a) => a.action.kind === 'EVENT') ? [...top.slice(0, CAREER_ADVICE_COUNT - 1), play] : top;
}
