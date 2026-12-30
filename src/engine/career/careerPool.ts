import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { isCardSupportedForCareer } from '../cardAudit';
import { isCardComplete } from '../cardIntake';
import { getCanonicalSetCode } from '../cardCanonical';
import { isBasicLandId } from '../collection';
import { isCardLegalInFormat, type MtgFormatId } from '../formats';
import { getDynamicCardRecord } from '../dynamicCards';
import type { CardDef } from '../types';

/**
 * Resolves the edition (Scryfall set code, lower case) of a card. Dynamic
 * Scryfall cards (e.g. registered when opening a remote edition booster like
 * Fallout/PIP) carry their own setCode, which takes precedence over the static
 * canonical manifest.
 */
export function getCardSetCode(cardId: string): string | undefined {
  const dynamic = getDynamicCardRecord(cardId);
  return dynamic?.setCode?.toLowerCase() ?? getCanonicalSetCode(cardId)?.toLowerCase();
}

/**
 * Every card the career player is allowed to own/play in the chosen format.
 * Applies the official format legality + banlist from `formats.ts` and hides
 * cards quarantined by the catalog audit (unsupported / divergent effects).
 */
export function getCareerCardPool(formatId: MtgFormatId): CardDef[] {
  return ALL_CARDS.filter(
    (card) =>
      isCardLegalInFormat(card.id, formatId) && (isCardSupportedForCareer(card) || isCardComplete(card))
  );
}

/** Cards that may still be handed out (or put in a rival's deck): the table runs their whole text. */
export function getCareerNewCardPool(formatId: MtgFormatId): CardDef[] {
  return getCareerCardPool(formatId).filter(isCardComplete);
}

/**
 * Pool used to roll career boosters: only legal, non-basic-land cards.
 * (Basic lands are unlimited and never need to be pulled.)
 */
export function getCareerBoosterPool(formatId: MtgFormatId): CardDef[] {
  const legal = getCareerNewCardPool(formatId);
  const nonLands = legal.filter((card) => !isBasicLandId(card.id));
  return nonLands.length > 0 ? nonLands : legal;
}

/**
 * Counts how many legal booster cards each Scryfall edition (set code, lower
 * case) has in the career pool for the given format. Used by the set booster
 * picker to highlight editions that actually have local cards.
 */
export function getCareerEditionAvailability(
  formatId: MtgFormatId
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const card of getCareerBoosterPool(formatId)) {
    const code = getCardSetCode(card.id);
    if (!code) continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

export function isCareerCardLegal(cardId: string, formatId: MtgFormatId): boolean {
  return isCardLegalInFormat(cardId, formatId);
}

export function getCareerCard(cardId: string): CardDef | undefined {
  return CARDS_BY_ID.get(cardId);
}
