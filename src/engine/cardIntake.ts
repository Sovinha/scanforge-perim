import { isCardGloballySupported } from './cardAudit';
import { ALL_CARDS } from './catalog';
import { getDynamicCardRecord, isBuiltInCard } from './dynamicCards';
import type { CardDef } from './types';
import { getUnplayedText } from './unplayedText';

const isDownloaded = (cardId: string): boolean => Boolean(getDynamicCardRecord(cardId)) && !isBuiltInCard(cardId);

/**
 * The one rule for every NEW card (boosters, market, auction, trades, prizes, starters, rival decks):
 * the table runs all of its text. It asks the same reader as the warning on screen, so a card comes
 * back by itself when the engine learns it. Never used to take away cards the player already has.
 */
export function isCardComplete(card: CardDef): boolean {
  // Cards read from their official text have one judge, the reader the table plays by. The older check
  // (cardAudit.ts) only knows the older rules and turned away cards that work, so it stays for the
  // cards written by hand.
  return (Boolean(getDynamicCardRecord(card.id)) || isCardGloballySupported(card)) && getUnplayedText(card).length === 0;
}

/**
 * A fixed prize the table doesn't run whole yet gives way to the closest card of the same rarity.
 * Only cards of the site are considered, so the prize shown is the same in every browser.
 */
export function completeOrStandIn(card: CardDef): CardDef {
  if (isCardComplete(card)) return card;
  const strange = (c: CardDef) =>
    c.colors.filter((color) => !card.colors.includes(color)).length * 10 +
    card.colors.filter((color) => !c.colors.includes(color)).length * 5 +
    (c.type === card.type ? 0 : 4) +
    Math.abs(c.cmc - card.cmc);
  return (
    ALL_CARDS.filter((c) => c.tierCap === card.tierCap && c.type !== 'LAND' && !isDownloaded(c.id) && isCardComplete(c)).sort(
      (a, b) => strange(a) - strange(b) || a.id.localeCompare(b.id)
    )[0] ?? card
  );
}
