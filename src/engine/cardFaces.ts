/**
 * Adventure cards have two halves on one face. The Adventure half is a card of its own while it is
 * being cast: its id is the creature's id plus this suffix, never listed in the catalog.
 */
export const ADVENTURE_SUFFIX = '~adv';

export function isAdventureHalf(cardId: string): boolean {
  return cardId.endsWith(ADVENTURE_SUFFIX);
}

/** Id of the printed card, for either half. */
export function frontCardId(cardId: string): string {
  return isAdventureHalf(cardId) ? cardId.slice(0, -ADVENTURE_SUFFIX.length) : cardId;
}

/** Text of the half named by `cardId`, from the text of the whole card. */
export function textOfHalf(cardId: string, text: string, typeLine: string | undefined): string {
  if (!typeLine || !/\/\/.*Adventure/i.test(typeLine)) return text;
  const [front, adventure] = text.split('\n//\n');
  return (isAdventureHalf(cardId) ? adventure : front) ?? text;
}
