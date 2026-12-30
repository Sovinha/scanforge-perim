import { getTokenArtUrl, resolveTokenSubtype } from './tokenArt';
import { getDynamicCardRecord } from './dynamicCards';
import { getCanonicalEnglishName } from './cardCanonical';
import type { CardDef } from './types';

const englishNameOf = (cardId: string): string => getDynamicCardRecord(cardId)?.exactName ?? getCanonicalEnglishName(cardId) ?? '';

/** An official token: `arts` are its different drawings, the default first. */
export interface TokenKind {
  id: string;
  name: string;
  /** "Creature — Soldier". */
  type: string;
  colors: string;
  /** "1/1"; empty when it has no size. */
  size: string;
  text?: string;
  /** Scryfall id (with "b" when it is the back of the card), set and year. */
  arts: Array<[string, string, number]>;
}
export interface TokenCatalog {
  sets: Record<string, string>;
  kinds: TokenKind[];
}
/** Which drawing the player wants for each token (kind id → art id). */
export type TokenChoices = Record<string, string>;

const ART_ID = /^([0-9a-f])([0-9a-f])[0-9a-f]{6}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}b?$/;
export const MAX_TOKEN_CHOICES = 60;

/** An id is 36 characters long and may itself end in "b"; only a 37th one means the back of the card. */
export const tokenArtUrl = (artId: string, version: 'normal' | 'small' | 'art_crop' = 'normal'): string =>
  `https://cards.scryfall.io/${version}/${artId.length > 36 ? 'back' : 'front'}/${artId[0]}/${artId[1]}/${artId.slice(0, 36)}.jpg`;

/** Keeps only well-formed choices: they travel in saves and between players. */
export function cleanTokenChoices(raw: unknown): TokenChoices | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = Object.entries(raw)
    .filter(([kind, art]) => /^[0-9a-f]{8}$/.test(kind) && typeof art === 'string' && ART_ID.test(art))
    .slice(0, MAX_TOKEN_CHOICES) as Array<[string, string]>;
  return out.length > 0 ? Object.fromEntries(out) : undefined;
}

let catalog: TokenCatalog | null = null;
let byWord = new Map<string, TokenKind[]>();
/** "Creature — Wizard Soldier" of the token named "Cadet". */
const subtypeWords = (k: TokenKind) => words(k.type.split('—')[1] ?? '');
let loading: Promise<TokenCatalog | null> | null = null;
const listeners = new Set<() => void>();

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' -]/g, '').split(' ').filter(Boolean).sort().join(' ');

export function setTokenCatalog(data: TokenCatalog): void {
  catalog = data;
  byWord = new Map();
  for (const kind of data.kinds) {
    for (const w of new Set([...words(kind.name).split(' '), ...subtypeWords(kind).split(' ')])) if (w) byWord.set(w, [...(byWord.get(w) ?? []), kind]);
  }
  matches.clear();
  listeners.forEach((run) => run());
}

/** The catalog is only downloaded by who sees a token. */
export function loadTokenCatalog(): Promise<TokenCatalog | null> {
  loading ??= import('../data/tokenCatalog.json')
    .then((m) => {
      setTokenCatalog(m.default as unknown as TokenCatalog);
      return catalog;
    })
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}

export const getTokenCatalog = (): TokenCatalog | null => catalog;

const matches = new Map<string, TokenKind[]>();

/** A token that is not the copy of a real card. */
export const isTokenCard = (card: CardDef): boolean => card.regionTag === 'TOKEN' || /^(?:sf_)?token-|^tkx_/.test(card.id);

/** Official tokens that fit one on the table, the closest first. */
export function findTokenKinds(card: CardDef): TokenKind[] {
  if (!catalog) return [];
  const name = resolveTokenSubtype(card) ?? '';
  const colors = card.colors.filter((c) => c !== 'C').join('');
  const size = card.power !== undefined ? `${card.power}/${card.toughness}` : '';
  const key = [name, colors, size, card.type, card.keywords.join()].join('|');
  const known = matches.get(key);
  if (known) return known;
  const mine = words(name);
  // "Zombie Army" may be printed as "Army", "Phyrexian Wurm" as "Wurm".
  const pool = [...new Set(mine.split(' ').flatMap((w) => byWord.get(w) ?? []))];
  const score = (k: TokenKind) => {
    const text = (k.text ?? '').toLowerCase();
    const fit = (list: string[]) => 6 * list.filter((w) => mine.split(' ').includes(w)).length - 2 * list.length;
    return (
      Math.max(fit(words(k.name).split(' ')), fit(subtypeWords(k).split(' ')) - 0.25) +
      ([...k.colors].sort().join() === [...colors].sort().join() ? 4 : colors && [...colors].some((c) => k.colors.includes(c)) ? 2 : 0) +
      (k.size === size ? 3 : k.size.includes('*') && size ? (size === '0/0' ? 3 : 1) : 0) +
      (/creature/i.test(k.type) === (card.type === 'CREATURE') ? 2 : 0) +
      card.keywords.filter((w) => text.includes(w.toLowerCase())).length -
      (text && card.keywords.length === 0 ? 0.5 : 0)
    );
  };
  const out = [...pool].map((k) => ({ k, n: score(k) })).sort((a, b) => b.n - a.n || b.k.arts.length - a.k.arts.length);
  // A token of size X is printed with a star, whatever size it has on the table.
  const best = out.filter((x) => x.n >= (out[0]?.n ?? 0) - (x.k.size.includes('*') ? 4 : 1)).map((x) => x.k);
  matches.set(key, best);
  return best;
}

/** Picture of a token: the one chosen in the deck, or the default of the closest official token. */
export function tokenImage(card: CardDef, choices?: TokenChoices, version: 'normal' | 'small' | 'art_crop' = 'normal'): string | null {
  const kinds = findTokenKinds(card);
  const chosen = kinds.find((k) => choices?.[k.id] && k.arts.some(([id]) => id === choices[k.id]));
  const art = chosen ? choices![chosen.id] : kinds[0]?.arts[0]?.[0];
  return art ? tokenArtUrl(art, version) : (getTokenArtUrl(card)?.replace('/normal/', `/${version}/`) ?? null);
}

/** Hears when the catalog arrives. */
export const onTokenCatalog = (run: () => void): (() => void) => {
  listeners.add(run);
  void loadTokenCatalog();
  return () => listeners.delete(run);
};

let makers: Record<string, string[]> | null = null;
/** English card name → tokens it makes. Only deck editors ask for it. */
export async function loadTokenMakers(): Promise<Record<string, string[]>> {
  makers ??= (await import('../data/tokenMakers.json')).default as Record<string, string[]>;
  return makers;
}

/** Tokens a deck can make, and the cards behind each one. */
export function getDeckTokens(cardIds: Iterable<string>, known: Record<string, string[]>): Array<{ kind: TokenKind; madeBy: string[] }> {
  const kinds = new Map((catalog?.kinds ?? []).map((k) => [k.id, k]));
  const out = new Map<string, { kind: TokenKind; madeBy: string[] }>();
  for (const id of new Set(cardIds)) {
    for (const kindId of known[englishNameOf(id)] ?? []) {
      const kind = kinds.get(kindId);
      if (kind) out.set(kindId, { kind, madeBy: [...(out.get(kindId)?.madeBy ?? []), id] });
    }
  }
  return [...out.values()].sort((a, b) => a.kind.name.localeCompare(b.kind.name));
}
