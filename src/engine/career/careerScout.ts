import { CARDS_BY_ID } from '../catalog';
import { getCardPower, getDeckShape } from '../deckRating';
import type { CardDef } from '../types';
import { getMaxCopiesForCard } from './careerBoosters';
import { getCareerBoosterPool } from './careerPool';
import { getCareerLeague } from './careerProgress';
import { careerRandom } from './careerRng';
import { bookCareerGold } from './careerSeason';
import type { CareerSave } from './careerTypes';

export const CAREER_SCOUT_COST = 100;
export const CAREER_SCOUT_DUELS = 3;

type CareerScoutResult = { ok: true; save: CareerSave } | { ok: false; error: string };

/** Duels left until the scout is back, or null when none was sent. */
export function getCareerScoutWait(save: CareerSave): number | null {
  return save.scout ? Math.max(0, save.scout.returnsAt - save.played) : null;
}

export function sendCareerScout(save: CareerSave): CareerScoutResult {
  if (save.scout) return { ok: false, error: 'O olheiro já está em viagem.' };
  if (save.gold < CAREER_SCOUT_COST) {
    return { ok: false, error: `Faltam ${CAREER_SCOUT_COST - save.gold} Gold para o olheiro.` };
  }
  return {
    ok: true,
    save: bookCareerGold(
      {
        ...save,
        gold: save.gold - CAREER_SCOUT_COST,
        scout: { returnsAt: save.played + CAREER_SCOUT_DUELS, seed: save.rngSeed ^ Math.imul(save.played + 1, 0x2545f491), wish: save.wishlist },
      },
      'MARKET',
      -CAREER_SCOUT_COST
    ),
  };
}

/** Chance of the scout finding one of the cards wished for when the trip began. */
const WISH_CHANCE = 0.4;

/** Three cards for the player's colours: two rares or better and one uncommon. */
export function getCareerScoutPicks(save: CareerSave): CardDef[] {
  if (!save.scout || getCareerScoutWait(save) !== 0) return [];
  const { seed, wish = [] } = save.scout;
  const colors = new Set<string>(getDeckShape(save.deck.entries).colors);
  const open = getCareerBoosterPool(save.formatId).filter(
    (c) => c.type !== 'LAND' && (save.collection[c.id] ?? 0) < getMaxCopiesForCard(c.id, save.formatId)
  );
  const matching = open.filter((c) => c.colors.every((col) => col === 'C' || colors.has(col)));
  const pool = (matching.length >= 3 ? matching : open).sort((a, b) => a.id.localeCompare(b.id));
  const mythicOdds = 0.12 + getCareerLeague(save).index * 0.04;
  const picks: CardDef[] = [];
  const wished = open.filter((c) => wish.includes(c.id)).sort((a, b) => a.id.localeCompare(b.id));
  if (wished.length > 0 && careerRandom(seed, 30) < WISH_CHANCE) {
    picks.push(wished[Math.floor(careerRandom(seed, 31) * wished.length) % wished.length]);
  }
  for (let slot = picks.length; slot < 3; slot += 1) {
    const wanted = slot === 2 ? 'UNCOMMON' : careerRandom(seed, slot) < mythicOdds ? 'MYTHIC' : 'RARE';
    const left = pool.filter((c) => !picks.includes(c));
    const tier = left.filter((c) => c.tierCap === wanted);
    // Formats without rares get the strongest cards still missing.
    const from = tier.length > 0 ? tier : [...left].sort((a, b) => getCardPower(b) - getCardPower(a)).slice(0, 8);
    if (from.length === 0) break;
    picks.push(from[Math.floor(careerRandom(seed, 10 + slot) * from.length) % from.length]);
  }
  return picks;
}

export function signCareerScoutPick(save: CareerSave, cardId: string): CareerScoutResult {
  if (!getCareerScoutPicks(save).some((c) => c.id === cardId)) {
    return { ok: false, error: 'Essa carta não está na lista do olheiro.' };
  }
  return {
    ok: true,
    save: {
      ...save,
      scout: undefined,
      collection: { ...save.collection, [cardId]: (save.collection[cardId] ?? 0) + 1 },
    },
  };
}

/** Closes a trip that found nothing (the whole pool is already owned). */
export function dismissCareerScout(save: CareerSave): CareerSave {
  return { ...save, scout: undefined };
}

export function getCareerCardName(cardId: string): string {
  return CARDS_BY_ID.get(cardId)?.name ?? cardId;
}
