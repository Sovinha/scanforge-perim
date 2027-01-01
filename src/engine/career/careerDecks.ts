import type { CareerDeckState, CareerSave } from './careerTypes';

// A career keeps up to five decks, all made from the same collection. `save.deck` is the one that
// plays; the others wait in `save.otherDecks`, and `deckSlot` remembers its place in the list.
// The same copy of a card may be in several decks, because only one of them sits at the table.

export const CAREER_DECK_MAX = 5;
export const CAREER_DECK_NAME_MAX = 24;

/** Where the deck that plays is, in the list the player sees. */
export const getCareerDeckSlot = (save: CareerSave): number => Math.min(save.deckSlot ?? 0, save.otherDecks?.length ?? 0);

/** Every deck of the career, in a fixed order. */
export function getCareerDecks(save: CareerSave): CareerDeckState[] {
  const others = save.otherDecks ?? [];
  const slot = getCareerDeckSlot(save);
  return [...others.slice(0, slot), save.deck, ...others.slice(slot)];
}

export const getCareerDeckName = (deck: CareerDeckState, slot: number): string => deck.name?.trim() || `Deck ${slot + 1}`;

const withDecks = (save: CareerSave, decks: CareerDeckState[], slot: number): CareerSave => ({
  ...save,
  deck: decks[slot],
  deckSlot: slot,
  otherDecks: decks.filter((_, i) => i !== slot),
});

/** Puts another deck to play. */
export function selectCareerDeck(save: CareerSave, slot: number): CareerSave {
  const decks = getCareerDecks(save);
  return decks[slot] && slot !== getCareerDeckSlot(save) ? withDecks(save, decks, slot) : save;
}

/** A new deck, empty or a copy of the current one, already open. */
export function addCareerDeck(save: CareerSave, copy = false): CareerSave {
  const decks = getCareerDecks(save);
  if (decks.length >= CAREER_DECK_MAX) return save;
  const names = new Set(decks.map(getCareerDeckName));
  let n = decks.length + 1;
  while (names.has(`Deck ${n}`)) n += 1;
  const fresh: CareerDeckState = { ...(copy ? save.deck : { entries: [], sideboard: [] }), name: `Deck ${n}` };

  return withDecks(save, [...decks, fresh], decks.length);
}

export const renameCareerDeck = (save: CareerSave, name: string): CareerSave => ({
  ...save,
  deck: { ...save.deck, name: name.slice(0, CAREER_DECK_NAME_MAX) || undefined },
});

/** Takes the current deck apart. The cards stay in the collection, and the last deck always stays. */
export function removeCareerDeck(save: CareerSave): CareerSave {
  const slot = getCareerDeckSlot(save);
  const decks = getCareerDecks(save).map((d, i) => ({ ...d, name: getCareerDeckName(d, i) }));
  if (decks.length < 2) return save;
  return withDecks(save, decks.filter((_, i) => i !== slot), Math.max(0, slot - 1));
}

/** Copies of a card held by the deck that uses it the most. */
export function countCareerDeckCopies(save: CareerSave, cardId: string): number {
  const held = (deck: CareerDeckState) =>
    (deck.entries.find((e) => e.cardId === cardId)?.qty ?? 0) +
    deck.sideboard.reduce((n, e) => n + (e.cardId === cardId ? e.qty : 0), 0) +
    (deck.commanderCardId === cardId ? 1 : 0);
  return Math.max(...getCareerDecks(save).map(held));
}

/** The card leaves the 99 to lead the deck; the previous commander goes back to the 99. */
export function setCareerCommander(save: CareerSave, cardId: string): CareerSave {
  const { deck } = save;
  if (deck.commanderCardId === cardId) return save;
  const rest = deck.entries.filter((e) => e.cardId !== cardId);
  const old = deck.commanderCardId;
  return { ...save, deck: { ...deck, commanderCardId: cardId, entries: old ? [...rest, { cardId: old, qty: 1 }] : rest } };
}

export const removeCareerCommander = (save: CareerSave): CareerSave => ({ ...save, deck: { ...save.deck, commanderCardId: undefined } });
