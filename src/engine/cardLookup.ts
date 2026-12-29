import { registerDynamicCards, resolveDynamicAliasCard, type DynamicMtgCardRecord } from './dynamicCards';
import type { CardDef } from './types';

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
