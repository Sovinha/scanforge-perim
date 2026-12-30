/**
 * Adventure cards have two halves on one face. The Adventure half is a card of its own while it is
 * being cast: its id is the creature's id plus this suffix, never listed in the catalog.
 */
export const ADVENTURE_SUFFIX = '~adv';

/** A spell being cast for its overload cost: the same card with "each" where it says "target". */
export const OVERLOAD_SUFFIX = '~ovl';

export const isOverloaded = (cardId: string): boolean => cardId.split('#')[0].endsWith(OVERLOAD_SUFFIX);

/** The other side of a double-faced card, registered as a card of its own that no list shows. */
export const BACK_SUFFIX = '~back';

export const isBackFace = (cardId: string): boolean => cardId.split('#')[0].endsWith(BACK_SUFFIX);

/** Tokens printed with abilities of their own: everything about them is written in the id. */
export const TEXT_TOKEN = 'tkx_';

/** Away from the battlefield a double-faced card shows its front (CR 712.8a). */
export const frontFaceId = (cardId: string): string => (isBackFace(cardId) ? cardId.split('#')[0].slice(0, -BACK_SUFFIX.length) : cardId);

export function isAdventureHalf(cardId: string): boolean {
  return cardId.endsWith(ADVENTURE_SUFFIX);
}

/** Id of the printed card, for either half. */
export function frontCardId(cardId: string): string {
  if (cardId.endsWith(OVERLOAD_SUFFIX)) return cardId.slice(0, -OVERLOAD_SUFFIX.length);
  return isAdventureHalf(cardId) ? cardId.slice(0, -ADVENTURE_SUFFIX.length) : cardId;
}

/** Text of the half named by `cardId`, from the text of the whole card. */
export function textOfHalf(cardId: string, text: string, typeLine: string | undefined): string {
  if (isOverloaded(cardId)) return text.split('\n').filter((l) => !/^Overload /i.test(l)).join('\n').replace(/\btarget\b/g, 'each');
  if (!typeLine || !/\/\/.*Adventure/i.test(typeLine)) return text;
  const [front, adventure] = text.split('\n//\n');
  return (isAdventureHalf(cardId) ? adventure : front) ?? text;
}
