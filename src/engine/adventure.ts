import { CARDS_BY_ID } from './catalog';
import { getCanonicalCardData } from './cardCanonical';
import { ADVENTURE_SUFFIX, AWAKEN_SUFFIX, BACK_SUFFIX, BESTOW_SUFFIX, ENTWINE_SUFFIX, frontCardId, FUSE_SUFFIX, halfKind, hasSpellHalf, isAdventureHalf, isBackFace, isOverloaded, isVariant, spliceId, spreeId, OVERLOAD_SUFFIX, type HalfKind } from './cardFaces';
import { getDynamicCardRecord, readSplice, readSpree } from './dynamicCards';
import { getCardScripts } from './cardScripts';
import { parseAbilityCost } from './abilityScript';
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

/** What kind of two-in-one card this is, from either half; undefined for every other card. */
export function getHalfKind(cardId: string): HalfKind | undefined {
  const id = frontCardId(cardId);
  const record = getDynamicCardRecord(id);
  const typeLine = record?.typeLine ?? getCanonicalCardData(id)?.typeLine;
  return record?.back || !typeLine || !hasSpellHalf(typeLine) ? undefined : halfKind(typeLine, record?.oracleText ?? '');
}

/** The other side of a double-faced card when it can be played from the hand. */
export function getPlayableBack(card: CardDef): CardDef | undefined {
  if (isBackFace(card.id) || isVariant(card.id) || getDynamicCardRecord(card.id)?.back?.castCost === undefined) return undefined;
  return CARDS_BY_ID.get(card.id + BACK_SUFFIX);
}

/** Both halves of a card with Fuse as one spell, when the table runs them together. */
export function getFused(card: CardDef): CardDef | undefined {
  const both = isVariant(card.id) ? undefined : CARDS_BY_ID.get(card.id + FUSE_SUFFIX);
  return both && getCardScripts(both).spell ? both : undefined;
}

/** A modal spell with every mode, as it is when its entwine cost is paid too. */
export function getEntwined(card: CardDef): CardDef | undefined {
  const all = isVariant(card.id) ? undefined : CARDS_BY_ID.get(card.id + ENTWINE_SUFFIX);
  return all && getCardScripts(all).spell ? all : undefined;
}

/** The ways to cast this Spree spell: every set of modes the table runs whole (CR 702.172). */
export function getSpreeCasts(card: CardDef): Array<{ card: CardDef; modes: number[] }> {
  if (isVariant(card.id)) return [];
  const all = readSpree(getDynamicCardRecord(card.id)?.oracleText ?? '');
  const out: Array<{ card: CardDef; modes: number[] }> = [];
  for (let mask = 1; all && mask < 1 << all.length; mask += 1) {
    const modes = all.flatMap((_, i) => (mask & (1 << i) ? [i] : []));
    const cast = CARDS_BY_ID.get(spreeId(card.id, modes));
    if (cast && getCardScripts(cast).spell) out.push({ card: cast, modes });
  }
  return out.sort((a, b) => a.modes.length - b.modes.length);
}

export const isSpree = (card: CardDef): boolean => !isVariant(card.id) && readSpree(getDynamicCardRecord(card.id)?.oracleText ?? '') !== undefined;

/** This spell with cards of the hand spliced onto it: one of them, or all together. */
export function getSpliced(card: CardDef, handIds: string[]): Array<{ card: CardDef; others: CardDef[] }> {
  const host = getDynamicCardRecord(card.id);
  if (!host || isVariant(card.id) || !card.manaCost || (card.type !== 'INSTANT' && card.type !== 'SORCERY')) return [];
  const fits = handIds.filter((id) => {
    const splice = !isVariant(id) && readSplice(getDynamicCardRecord(id)?.oracleText ?? '');
    return splice && (splice.onto !== 'arcane' || /\bArcane\b/.test(host.typeLine));
  });
  const sets = [...new Set(fits)].map((id) => [id]);
  if (fits.length > 1) sets.push(fits.slice(0, 6));
  return sets.flatMap((ids) => {
    const cast = CARDS_BY_ID.get(spliceId(card.id, ids));
    return cast && getCardScripts(cast).spell ? [{ card: cast, others: ids.map((id) => CARDS_BY_ID.get(id)!) }] : [];
  });
}

/** Whether the table runs what this card adds to another spell. */
export function splicePlayed(card: CardDef): boolean {
  const splice = readSplice(getDynamicCardRecord(card.id)?.oracleText ?? '');
  return Boolean(splice && getCardScripts(card).spell && (/^\{/.test(splice.cost) || parseAbilityCost(splice.cost)));
}

/** The spell as it is when cast for its awaken cost. */
export function getAwakened(card: CardDef): CardDef | undefined {
  const awake = isVariant(card.id) ? undefined : CARDS_BY_ID.get(card.id + AWAKEN_SUFFIX);
  return awake && getCardScripts(awake).spell ? awake : undefined;
}

/** The Aura a creature is while cast for its bestow cost. */
export function getBestowed(card: CardDef): { card: CardDef; cost: string } | undefined {
  const aura = isVariant(card.id) ? undefined : CARDS_BY_ID.get(card.id + BESTOW_SUFFIX);
  const cost = aura && getDynamicCardRecord(card.id)?.oracleText.match(/^bestow (?:—\s*)?((?:\{[^}]+\})+)/im)?.[1];
  return aura && cost ? { card: aura, cost } : undefined;
}

/** The second half of a card with two on one side, as the instant or sorcery it is while being cast. */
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
