import { applyPortuguese, cardsWithoutPortuguese, registerDynamicCards, resolveDynamicAliasCard, type DynamicMtgCardRecord } from './dynamicCards';
import type { CardPt } from './scryfallCard';
import type { CardDef } from './types';

/** Gives name and text in Portuguese to the cards this browser already had. Tried again on the next visit if it fails. */
export async function translateSavedCards(): Promise<void> {
  const names = cardsWithoutPortuguese();
  for (let i = 0; i < names.length; i += 300) {
    try {
      const res = await fetch('/api/cards-pt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: names.slice(i, i + 300) }),
      });
      if (!res.ok) return;
      applyPortuguese(((await res.json()) as { cards: Record<string, CardPt> }).cards ?? {});
    } catch {
      return;
    }
  }
}

/** Brings official cards the site does not ship with into the game, by name. Offline, returns none. */
export async function fetchOfficialCards(names: string[]): Promise<Map<string, CardDef>> {
  const found = new Map<string, CardDef>();
  try {
    const res = await fetch('/api/scryfall-resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
    });
    if (!res.ok) return found;
    const { resolved = [] } = (await res.json()) as { resolved?: DynamicMtgCardRecord[] };
    registerDynamicCards(resolved, true);
  } catch {
    return found;
  }
  for (const name of names) {
    const card = resolveDynamicAliasCard(name);
    if (card) found.set(name, card);
  }
  return found;
}
