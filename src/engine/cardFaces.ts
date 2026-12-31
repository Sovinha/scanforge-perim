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

/** Both halves of a split card with Fuse, cast together. */
export const FUSE_SUFFIX = '~fus';

/** A creature cast for its bestow cost: an Aura until what it enchants is gone. */
export const BESTOW_SUFFIX = '~bst';

/** Face down (Morph, Manifest), and face down with ward {2} (Disguise, Cloak). */
export const FACE_DOWN_SUFFIX = '~fd';
export const CLOAK_SUFFIX = '~cl';

/** A foretold card, waiting to be cast for its foretell cost. */
export const FORETOLD_SUFFIX = '~ft';

/** A modal spell cast for its entwine cost: every mode at once. */
export const ENTWINE_SUFFIX = '~etw';

/** A spell cast for its awaken cost: it also turns a land into a creature. */
export const AWAKEN_SUFFIX = '~awk';

/**
 * A Room on the stack or on the battlefield: the number says which doors are open (1 the left one, 2 the
 * right one, 3 both, 0 none). Only what is behind an open door counts (CR 709.5).
 */
export const roomId = (cardId: string, doors: number): string => `${frontCardId(cardId.split('#')[0])}~r${doors}`;
export const openDoors = (cardId: string): number | undefined => {
  const m = cardId.split('#')[0].match(/~r([0-3])$/);
  return m ? Number(m[1]) : undefined;
};

/** A spell with others from the hand spliced onto it: the ids of those cards follow. */
export const SPLICE_TAG = '~sp.';
export const spliceId = (cardId: string, others: string[]): string => `${cardId}${SPLICE_TAG}${others.join('+')}`;

/** A Spree spell with the modes chosen for it: "~m13" is the first and the third. */
export const spreeId = (cardId: string, modes: number[]): string => `${cardId}~m${modes.map((i) => i + 1).join('')}`;

const VARIANT = /~(?:adv|ovl|fus|bst|fd|cl|ft|etw|awk|r[0-3]|m[1-9]+|sp\.[\w+-]+)$/;

/** An ability given in quotes, read as a card with that text alone (see grants.ts). */
const GRANT_PREFIX = 'gv!';
export const grantId = (text: string): string => GRANT_PREFIX + encodeURIComponent(text);
export const isGrant = (id: string): boolean => id.startsWith(GRANT_PREFIX);
export const textOfGrant = (id: string): string => decodeURIComponent(id.slice(GRANT_PREFIX.length));

/** The same card under another name for as long as it is cast, enchants or lies face down that way. */
export const isVariant = (cardId: string): boolean => VARIANT.test(cardId) || isGrant(cardId);

export const isFaceDown = (cardId: string): boolean => /~(?:fd|cl)$/.test(cardId.split('#')[0]);
export const isBestowed = (cardId: string): boolean => cardId.split('#')[0].endsWith(BESTOW_SUFFIX);

/** Id of the printed card, for either half. */
export function frontCardId(cardId: string): string {
  return cardId.replace(VARIANT, '');
}

/** The card as it is kept in every zone but the stack and the battlefield. */
export const printedCardId = (cardId: string): string => frontFaceId(frontCardId(cardId));

/** Two halves on one side: the second one is a spell of its own (Adventure, Omen, split, prepare). */
export const hasSpellHalf = (typeLine: string | undefined): boolean => /\/\/.*\b(?:Instant|Sorcery)\b/i.test(typeLine ?? '');

export type HalfKind = 'ADVENTURE' | 'OMEN' | 'PREPARE' | 'AFTERMATH' | 'SPLIT';

export function halfKind(typeLine: string, text: string): HalfKind {
  const [front, other] = typeLine.split('//');
  if (/adventure/i.test(other)) return 'ADVENTURE';
  if (/omen/i.test(other)) return 'OMEN';
  if (!/instant|sorcery/i.test(front)) return 'PREPARE';
  return /^aftermath\b/im.test(text.split('\n//\n')[1] ?? '') ? 'AFTERMATH' : 'SPLIT';
}

/** Text of the half named by `cardId`, from the text of the whole card. */
export function textOfHalf(cardId: string, text: string, typeLine: string | undefined): string {
  if (isOverloaded(cardId)) return text.split('\n').filter((l) => !/^Overload /i.test(l)).join('\n').replace(/\btarget\b/g, 'each');
  if (!hasSpellHalf(typeLine)) return text;
  const [front, adventure] = text.split('\n//\n');
  return (isAdventureHalf(cardId) ? adventure : front) ?? text;
}
