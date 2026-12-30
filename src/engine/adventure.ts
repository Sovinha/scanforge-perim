import { CARDS_BY_ID } from './catalog';
import { getCanonicalCardData } from './cardCanonical';
import { ADVENTURE_SUFFIX, isAdventureHalf, isOverloaded, OVERLOAD_SUFFIX } from './cardFaces';
import { getDynamicCardRecord } from './dynamicCards';
import { getCardScripts } from './cardScripts';
import type { CardDef } from './types';

/** The spell as it is when cast for its overload cost; undefined when it has none or the wider text isn't understood. */
export function getOverloaded(card: CardDef): CardDef | undefined {
  if (isOverloaded(card.id)) return undefined;
  const cost = getDynamicCardRecord(card.id)?.oracleText.match(/(?:^|\n)Overload ((?:\{[^}]+\})+)/)?.[1];
  if (!cost) return undefined;
  const id = card.id + OVERLOAD_SUFFIX;
  const known = CARDS_BY_ID.get(id) ?? { ...card, id, manaCost: cost, keywords: card.keywords.filter((k) => !/overload/i.test(k)), rulesId: 'VANILLA_KEYWORDS' };
  (CARDS_BY_ID as Map<string, CardDef>).set(id, known);
  return getCardScripts(known).spell ? known : undefined;
}

/** The Adventure half of a creature card, as the instant or sorcery it is while being cast. */
export function getAdventureHalf(card: CardDef): CardDef | undefined {
  if (isAdventureHalf(card.id)) return undefined;
  const known = CARDS_BY_ID.get(card.id + ADVENTURE_SUFFIX);
  if (known) return known;
  const dynamic = getDynamicCardRecord(card.id);
  const printed = getCanonicalCardData(card.id);
  const typeLine = (dynamic?.typeLine ?? printed?.typeLine ?? '').split('//')[1] ?? '';
  if (!/adventure/i.test(typeLine)) return undefined;
  const manaCost = (dynamic?.card.manaCost ?? printed?.manaCost ?? '').split('//')[1]?.trim();
  const name = (dynamic?.exactName ?? printed?.englishName ?? '').split('//')[1]?.trim();
  if (!manaCost || !name) return undefined;
  const cost = manaCost.match(/\{([^}]+)\}/g) ?? [];
  const half: CardDef = {
    ...card,
    id: card.id + ADVENTURE_SUFFIX,
    name,
    manaCost,
    cmc: cost.reduce((sum, s) => sum + (/^\{\d+\}$/.test(s) ? Number(s.slice(1, -1)) : /X/i.test(s) ? 0 : 1), 0),
    type: /instant/i.test(typeLine) ? 'INSTANT' : 'SORCERY',
    power: undefined,
    toughness: undefined,
    keywords: [],
    rulesId: 'ADVENTURE_HALF',
  };
  (CARDS_BY_ID as Map<string, CardDef>).set(half.id, half);
  return half;
}
