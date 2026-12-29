import { openCareerBooster } from './careerBoosters';
import { getCareerEdition, getEditionBoosterProfile, isCareerEditionAllowed, type CareerPackCard } from './careerEditions';
import { getCardSetCode } from './careerPool';
import { bumpCareerStats, progressCareerMissions } from './careerProgress';
import { bookCareerGold } from './careerSeason';
import type { CareerBoosterOutcome, CareerSave } from './careerTypes';

// Kept apart from careerLogic: this pulls in the full edition index, which the
// duel table and the home page do not need.

/** Price of a booster with no edition; editions are priced by getCareerBoosterPrice. */
export const CAREER_BOOSTER_COST = 110;
/** After this many boosters without a mythic, the next one is guaranteed. */
export const CAREER_MYTHIC_PITY = 7;
const BOOSTER_XP = 5;

export interface CareerBoosterResult {
  save: CareerSave;
  outcome: CareerBoosterOutcome;
}

export interface CareerBoosterOptions {
  cardCount?: number;
  foilChance?: number;
  /** Edition (Scryfall set code) — pulls are restricted to this set when available. */
  setCode?: string;
  setName?: string;
  /** Exact pack rolled from the full edition by `prepareEditionBooster`. */
  pack?: CareerPackCard[];
}

/** Opens a career booster and folds recycled duplicates into the career gold. */
export function applyCareerBooster(
  save: CareerSave,
  options?: CareerBoosterOptions
): CareerBoosterResult {
  const outcome = openCareerBooster({
    formatId: save.formatId,
    collection: save.collection,
    rngSeed: save.rngSeed,
    rngCursor: save.rngCursor,
    cardCount: options?.cardCount,
    foilChance: options?.foilChance,
    setCode: options?.setCode,
    setName: options?.setName,
    pack: options?.pack,
  });

  const mythics = outcome.pulls.filter(
    (p) => p.rarity === 'MYTHIC' || p.rarity === 'RELIC'
  ).length;
  const album = { ...save.album };
  for (const pull of outcome.pulls) {
    const code = options?.pack ? outcome.setCode : getCardSetCode(pull.cardId);
    if (code && !album[code]?.includes(pull.cardId)) {
      album[code] = [...(album[code] ?? []), pull.cardId];
    }
  }

  const opened: CareerSave = {
    ...save,
    collection: outcome.collection,
    gold: save.gold + outcome.goldGained,
    recycledGold: save.recycledGold + outcome.goldGained,
    rngCursor: outcome.rngCursor,
    album,
    mythicPity: mythics > 0 ? 0 : (save.mythicPity ?? 0) + 1,
    xp: (save.xp ?? 0) + BOOSTER_XP,
  };
  const booked = bookCareerGold(opened, 'SALES', outcome.goldGained);
  return {
    save: bumpCareerStats(progressCareerMissions(booked, { OPEN_BOOSTER: 1 }), {
      boostersOpened: 1,
      mythicsPulled: mythics,
    }),
    outcome,
  };
}

export interface CareerBoosterPurchaseResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
  outcome?: CareerBoosterOutcome;
}

/** Price of a booster: each edition has its own, by product type and era. */
export function getCareerBoosterPrice(setCode?: string): number {
  const entry = setCode ? getCareerEdition(setCode) : undefined;
  return entry ? getEditionBoosterProfile(entry).price : CAREER_BOOSTER_COST;
}

export type CareerBoosterPayment = 'EDITION_CREDIT' | 'FREE_CREDIT' | 'GOLD';

/** How the next booster of this edition would be paid, or null when it cannot be. */
export function getCareerBoosterPayment(
  save: CareerSave,
  setCode?: string
): CareerBoosterPayment | null {
  const key = setCode?.trim().toLowerCase();
  if (key && !isCareerEditionAllowed(key, save.formatId)) return null;
  if (key && (save.editionBoosterCredits?.[key] ?? 0) > 0) return 'EDITION_CREDIT';
  if ((save.freeBoosterCredits ?? 0) > 0) return 'FREE_CREDIT';
  return save.gold >= getCareerBoosterPrice(key) ? 'GOLD' : null;
}

/**
 * Buys a career booster with career Gold (never touches the global save).
 * Every card is rolled from the format-legal pool and duplicates recycle to Gold.
 */
export function purchaseCareerBooster(
  save: CareerSave,
  options?: CareerBoosterOptions
): CareerBoosterPurchaseResult {
  const setKey = options?.setCode?.trim().toLowerCase();
  if (setKey && !isCareerEditionAllowed(setKey, save.formatId)) return { ok: false, error: 'Esta edição não vale no formato da sua carreira.' };
  const price = getCareerBoosterPrice(setKey);
  const payment = getCareerBoosterPayment(save, setKey);
  if (!payment) {
    return { ok: false, error: `Gold insuficiente (${price}G por booster).` };
  }
  const editionCredit = payment === 'EDITION_CREDIT';
  const freeCredit = payment === 'FREE_CREDIT';
  const { save: afterPull, outcome } = applyCareerBooster(save, options);
  const nextSave: CareerSave = {
    ...afterPull,
    gold: freeCredit || editionCredit
      ? afterPull.gold
      : afterPull.gold - price,
    freeBoosterCredits: freeCredit
      ? Math.max(0, (afterPull.freeBoosterCredits ?? 0) - 1)
      : afterPull.freeBoosterCredits,
    editionBoosterCredits:
      editionCredit && setKey
        ? { ...afterPull.editionBoosterCredits, [setKey]: Math.max(0, (afterPull.editionBoosterCredits?.[setKey] ?? 0) - 1) }
        : afterPull.editionBoosterCredits,
  };
  return {
    ok: true,
    save: payment === 'GOLD' ? bookCareerGold(nextSave, 'BOOSTERS', -price) : nextSave,
    outcome,
  };
}
