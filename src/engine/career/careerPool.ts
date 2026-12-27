import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { isCardSupportedForCareer } from '../cardAudit';
import { isBasicLandId } from '../collection';
import { isCardLegalInFormat, type MtgFormatId } from '../formats';
import type { CardDef } from '../types';

/**
 * Every card the career player is allowed to own/play in the chosen format.
 * Applies the official format legality + banlist from `formats.ts` and hides
 * cards quarantined by the catalog audit (unsupported / divergent effects).
 */
export function getCareerCardPool(formatId: MtgFormatId): CardDef[] {
  return ALL_CARDS.filter(
    (card) =>
      isCardLegalInFormat(card.id, formatId) && isCardSupportedForCareer(card)
  );
}

/**
 * Pool used to roll career boosters: only legal, non-basic-land cards.
 * (Basic lands are unlimited and never need to be pulled.)
 */
export function getCareerBoosterPool(formatId: MtgFormatId): CardDef[] {
  const legal = getCareerCardPool(formatId);
  const nonLands = legal.filter((card) => !isBasicLandId(card.id));
  return nonLands.length > 0 ? nonLands : legal;
}

export function isCareerCardLegal(cardId: string, formatId: MtgFormatId): boolean {
  return isCardLegalInFormat(cardId, formatId);
}

export function getCareerCard(cardId: string): CardDef | undefined {
  return CARDS_BY_ID.get(cardId);
}
