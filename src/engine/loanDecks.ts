import { ARCHETYPES_BY_ID, CARDS_BY_ID } from './catalog';
import { buildLegalNpcDeckForFormat, type MtgFormatId } from './formats';
import type { DeckArchetype, DeckEntry } from './types';

/** Ready-made decks for whoever has none yet: one of each colour, legal in any format. */
export const LOAN_DECKS = [
  { id: 'loan-R', archetypeId: 'arch-007', name: 'Vermelho: ataque rápido e dano direto' },
  { id: 'loan-W', archetypeId: 'arch-001', name: 'Branco: muitas criaturas pequenas' },
  { id: 'loan-G', archetypeId: 'arch-009', name: 'Verde: mana cedo e criaturas grandes' },
  { id: 'loan-U', archetypeId: 'arch-003', name: 'Azul: criaturas que voam e respostas' },
  { id: 'loan-B', archetypeId: 'arch-005', name: 'Preto: destrói criaturas e desgasta' },
] as const;

const built = new Map<string, DeckArchetype>();

export function getLoanDeck(id: string, formatId: MtgFormatId): DeckArchetype | undefined {
  const loan = LOAN_DECKS.find((d) => d.id === id);
  const arch = loan && ARCHETYPES_BY_ID.get(loan.archetypeId);
  if (!loan || !arch) return undefined;
  const key = `${id}:${formatId}`;
  let deck = built.get(key);
  if (!deck) {
    const raw = arch.entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId));
    const { deckCardIds, commanderCardId } = buildLegalNpcDeckForFormat(raw, formatId);
    const counts = new Map<string, number>();
    for (const cardId of deckCardIds) counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
    const entries: DeckEntry[] = [...counts].map(([cardId, qty]) => ({ cardId, qty }));
    deck = { ...arch, id, name: loan.name, entries, sideboard: undefined, commanderCardId };
    built.set(key, deck);
  }
  return deck;
}

/** The deck every player starts with is only lands: it can't be played yet. */
export const hasSpells = (deck: Pick<DeckArchetype, 'entries'> | null | undefined): boolean =>
  (deck?.entries ?? []).some((e) => e.qty > 0 && CARDS_BY_ID.get(e.cardId)?.type !== 'LAND');
