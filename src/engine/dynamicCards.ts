import legendCardsJson from '@/data/cards.legends.json';
import standardCardsJson from '@/data/cards.standard.json';
import { BACK_SUFFIX, frontCardId, isBackFace, TEXT_TOKEN, textOfHalf } from './cardFaces';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { setDynamicScryfallImage } from './scryfallArt';
import { creatureManaRule } from './scryfallCard';
import type { CardPt } from './scryfallCard';
import type { CardDef } from './types';

/** The other side of a double-faced card. */
export interface CardBack {
  name: string;
  typeLine: string;
  oracleText: string;
  type: CardDef['type'];
  colors: CardDef['colors'];
  keywords: string[];
  power?: number;
  toughness?: number;
  loyalty?: number;
  imageSmall: string;
  imageNormal: string;
  imageArtCrop: string;
}

export interface DynamicMtgCardRecord {
  card: CardDef;
  exactName: string;
  imageSmall: string;
  imageNormal: string;
  imageArtCrop: string;
  setCode: string;
  collectorNumber: string;
  oracleText: string;
  typeLine: string;
  startingLoyalty?: number;
  /** Letters of the formats the card is legal in (see legality.ts). */
  legal?: string;
  /** Official Portuguese text, one ability per line. */
  textPt?: string;
  /** `textPt` was put together by us: the card was never printed in Portuguese. */
  textAuto?: boolean;
  /** Exact requested names, flavor_name (UB/Omenpaths), and front-face aliases */
  aliases?: string[];
  back?: CardBack;
}

export interface TextToken {
  name: string;
  colors: CardDef['colors'];
  power: number;
  toughness: number;
  keywords: string[];
  artifact?: boolean;
  noncreature?: boolean;
  text: string;
}

export const textTokenId = (t: TextToken): string =>
  TEXT_TOKEN + encodeURIComponent(JSON.stringify([t.name, t.colors, t.power, t.toughness, t.keywords, t.artifact ? 1 : 0, t.text, ...(t.noncreature ? [1] : [])]));

/** A token with abilities is read like any card. A saved duel only keeps the id, so the card is rebuilt from it. */
export function ensureTextToken(cardId: string): CardDef | undefined {
  const known = CARDS_BY_ID.get(cardId);
  if (known || !cardId.startsWith(TEXT_TOKEN)) return known;
  let parts: [string, CardDef['colors'], number, number, string[], number, string, number?];
  try {
    parts = JSON.parse(decodeURIComponent(cardId.slice(TEXT_TOKEN.length)));
  } catch {
    return undefined;
  }
  const [name, colors, power, toughness, keywords, artifact, text, noncreature] = parts;
  const card: CardDef = {
    id: cardId,
    name,
    tokenSubtype: name,
    colors,
    manaCost: '',
    cmc: 0,
    type: noncreature ? 'ARTIFACT' : 'CREATURE',
    ...(noncreature ? {} : { power, toughness }),
    keywords: artifact ? [...keywords, 'Artifact'] : keywords,
    rulesId: /^\{T\}: Add /m.test(text) ? 'TAP_ADD_ANY_COLOR' : 'VANILLA_KEYWORDS',
    realBrlRef: 0,
    goldPrice: 0,
    tierCap: 'COMMON',
    regionTag: 'TOKEN',
  };
  dynamicById.set(cardId, {
    card,
    exactName: name,
    imageSmall: '',
    imageNormal: '',
    imageArtCrop: '',
    setCode: '',
    collectorNumber: '',
    oracleText: text,
    typeLine: noncreature ? 'Token Artifact' : `Token ${artifact ? 'Artifact ' : ''}Creature — ${name}`,
    aliases: [],
  });
  (CARDS_BY_ID as Map<string, CardDef>).set(cardId, card);
  return card;
}

function registerBack(rec: DynamicMtgCardRecord, back: CardBack): void {
  const card: CardDef = {
    ...rec.card,
    id: rec.card.id + BACK_SUFFIX,
    name: back.name,
    type: back.type,
    colors: back.colors,
    keywords: back.keywords,
    power: back.power,
    toughness: back.toughness,
    manaCost: '',
    rulesId: 'VANILLA_KEYWORDS',
  };
  dynamicById.set(card.id, {
    ...rec,
    card,
    exactName: back.name,
    imageSmall: back.imageSmall,
    imageNormal: back.imageNormal,
    imageArtCrop: back.imageArtCrop,
    oracleText: back.oracleText,
    typeLine: back.typeLine,
    startingLoyalty: back.loyalty,
    textPt: rec.textPt?.split('\n//\n')[1],
    aliases: [],
    back: undefined,
  });
  (CARDS_BY_ID as Map<string, CardDef>).set(card.id, card);
  setDynamicScryfallImage(card.id, back.name, { small: back.imageSmall, normal: back.imageNormal, artCrop: back.imageArtCrop });
}

/** The Enduring cycle comes back from the graveyard as an enchantment that isn't a creature: kept as its other side. */
function enchantmentSide(rec: DynamicMtgCardRecord): CardBack | undefined {
  const RETURNS = /^.*if it was a creature, return it to the battlefield under its owner's control\. It's an enchantment\..*\n?/im;
  if (!RETURNS.test(rec.oracleText ?? '')) return undefined;
  return {
    name: rec.card.name,
    typeLine: 'Enchantment',
    oracleText: rec.oracleText.replace(RETURNS, '').trim(),
    type: 'ENCHANTMENT',
    colors: rec.card.colors,
    keywords: rec.card.keywords,
    imageSmall: rec.imageSmall,
    imageNormal: rec.imageNormal,
    imageArtCrop: rec.imageArtCrop,
  };
}

const STORAGE_KEY = 'scanforge-dynamic-cards-v1';
/** Real cards that ship with the site, so every format has enough of its own. */
const BUILT_IN = [...standardCardsJson, ...legendCardsJson] as unknown as DynamicMtgCardRecord[];
const BUILT_IN_IDS: ReadonlySet<string> = new Set(BUILT_IN.map((r) => r.card.id));
export const isBuiltInCard = (cardId: string): boolean => BUILT_IN_IDS.has(cardId);

/** Goes up when the player's own cards change, so lists on screen know to look again. */
let version = 0;
const listeners = new Set<() => void>();
export const getDynamicCardsVersion = (): number => version;
export const subscribeDynamicCards = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const dynamicById = new Map<string, DynamicMtgCardRecord>();
const dynamicAliasToCardId = new Map<string, string>();
let hydrated = false;
let persistFailureNotified = false;
let persistWarnedOnce = false;
let lastPersistedApproxBytes = 0;
// Soft cap: acima disso, para de crescer o localStorage (cartas ficam so em
// memoria na sessao) em vez de falhar silenciosamente com QuotaExceededError.
const DYNAMIC_STORAGE_SOFT_CAP_BYTES = 4 * 1024 * 1024;

/** True when the last dynamic-cards save failed (quota/cap) — UI can surface it. */
export function dynamicPersistFailed(): boolean {
  return persistFailureNotified;
}

/** Lightweight diagnostics: count + approx persisted payload size. */
export function getDynamicStorageStats(): {
  count: number;
  approxBytes: number;
  softCapBytes: number;
} {
  return {
    count: dynamicById.size,
    approxBytes: lastPersistedApproxBytes,
    softCapBytes: DYNAMIC_STORAGE_SOFT_CAP_BYTES,
  };
}

function normalizeAliasKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function indexAliases(rec: DynamicMtgCardRecord): void {
  const candidates = [
    rec.card.name,
    rec.exactName,
    ...(rec.aliases ?? []),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    dynamicAliasToCardId.set(normalizeAliasKey(raw), rec.card.id);
    if (raw.includes('//')) {
      const front = raw.split('//')[0]?.trim();
      if (front) dynamicAliasToCardId.set(normalizeAliasKey(front), rec.card.id);
    }
  }
}

/**
 * Registers authentic official MTG cards fetched from Scryfall into the live
 * runtime catalog (`CARDS_BY_ID`, `ALL_CARDS`, and direct `cards.scryfall.io` image map)
 * so ANY imported MTG Arena / Moxfield / MTGGoldfish deck is 100% playable!
 */
export function registerDynamicCards(
  records: DynamicMtgCardRecord[],
  persist = true
): void {
  let changed = false;
  for (const rec of records) {
    if (!rec?.card?.id) continue;
    const prev = dynamicById.get(rec.card.id);
    const mergedAliases = Array.from(
      new Set([...(prev?.aliases ?? []), ...(rec.aliases ?? [])])
    );
    const mergedRec: DynamicMtgCardRecord = {
      ...rec,
      card: {
        ...rec.card,
        name: rec.card.name.split(' // ')[0],
        // Cards saved before creatures could tap for mana still carry the old rule.
        ...(rec.card.type === 'CREATURE' && rec.card.rulesId === 'VANILLA_KEYWORDS' ? { rulesId: creatureManaRule(rec.oracleText ?? '') ?? 'VANILLA_KEYWORDS' } : {}),
      },
      legal: rec.legal ?? prev?.legal,
      textPt: rec.textPt ?? prev?.textPt,
      textAuto: rec.textPt ? rec.textAuto : prev?.textAuto,
      aliases: mergedAliases,
      ...((rec.back ?? prev?.back) ? { back: rec.back ?? prev?.back } : {}),
    };
    const back = mergedRec.back ?? enchantmentSide(mergedRec);
    if (back) registerBack(mergedRec, back);
    dynamicById.set(rec.card.id, mergedRec);
    indexAliases(mergedRec);

    if (!CARDS_BY_ID.has(rec.card.id)) {
      (CARDS_BY_ID as Map<string, CardDef>).set(rec.card.id, mergedRec.card);
      ALL_CARDS.push(mergedRec.card);
      changed = true;
    } else if (mergedAliases.length > (prev?.aliases?.length ?? 0)) {
      changed = true;
    }

    setDynamicScryfallImage(rec.card.id, rec.exactName, {
      small: rec.imageSmall || rec.imageNormal,
      normal: rec.imageNormal,
      artCrop: rec.imageArtCrop || rec.imageNormal,
    });
  }

  if (changed) {
    version += 1;
    listeners.forEach((run) => run());
  }

  if (persist && changed) saveDynamicCards();
}

/** Cards kept from before the site had their Portuguese wording. */
export function cardsWithoutPortuguese(): string[] {
  return [...dynamicById.values()]
    .filter((r) => !r.textPt && r.oracleText && !BUILT_IN_IDS.has(r.card.id) && !isBackFace(r.card.id) && !r.card.id.startsWith(TEXT_TOKEN) && r.card.name === r.exactName.split(' // ')[0])
    .map((r) => r.exactName);
}

export function applyPortuguese(found: Record<string, CardPt>): void {
  let changed = false;
  for (const rec of [...dynamicById.values()]) {
    const pt = found[rec.exactName];
    if (!pt || BUILT_IN_IDS.has(rec.card.id) || isBackFace(rec.card.id)) continue;
    const card = { ...rec.card, name: pt.name.split(' // ')[0] };
    const [, backName] = pt.name.split(' // ');
    const next: DynamicMtgCardRecord = {
      ...rec,
      card,
      textPt: pt.text || undefined,
      textAuto: pt.auto,
      aliases: [...new Set([...(rec.aliases ?? []), pt.name, card.name])],
      ...(rec.back && backName ? { back: { ...rec.back, name: backName } } : {}),
    };
    dynamicById.set(card.id, next);
    if (next.back) registerBack(next, next.back);
    indexAliases(next);
    (CARDS_BY_ID as Map<string, CardDef>).set(card.id, card);
    const at = ALL_CARDS.findIndex((c) => c.id === card.id);
    if (at >= 0) ALL_CARDS[at] = card;
    changed = true;
  }
  if (!changed) return;
  version += 1;
  listeners.forEach((run) => run());
  saveDynamicCards();
}

function saveDynamicCards(): void {
  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(Array.from(dynamicById.values()).filter((r) => !BUILT_IN_IDS.has(r.card.id) && !isBackFace(r.card.id) && !r.card.id.startsWith(TEXT_TOKEN)));
    const approxBytes = serialized.length;
    if (approxBytes > DYNAMIC_STORAGE_SOFT_CAP_BYTES && approxBytes > lastPersistedApproxBytes) {
      // Soft cap: keep this session's cards in memory instead of silently
      // failing to persist anything new.
      persistFailureNotified = true;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      lastPersistedApproxBytes = approxBytes;
      persistFailureNotified = false;
    } catch (err) {
      persistFailureNotified = true;
      if (!persistWarnedOnce) {
        persistWarnedOnce = true;
        console.warn('[ScanForge] localStorage quota atingida - colecao dinamica nao salva.', err);
      }
    }
  }
}

/**
 * Removes previously registered dynamic cards from the live catalog.
 * Used by the fixture runner to isolate `registerCards` per fixture.
 */
export function unregisterDynamicCards(ids: string[]): void {
  let changed = false;
  for (const id of ids) {
    if (!dynamicById.has(id) || BUILT_IN_IDS.has(id)) continue;
    for (const face of [id, id + BACK_SUFFIX]) {
      dynamicById.delete(face);
      (CARDS_BY_ID as Map<string, CardDef>).delete(face);
    }
    const idx = ALL_CARDS.findIndex((c) => c.id === id);
    if (idx >= 0) ALL_CARDS.splice(idx, 1);
    changed = true;
  }
  if (changed) {
    dynamicAliasToCardId.clear();
    for (const rec of dynamicById.values()) indexAliases(rec);
  }
}

export function hydrateDynamicCardsFromStorage(): number {
  if (hydrated || typeof window === 'undefined') return dynamicById.size;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DynamicMtgCardRecord[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      registerDynamicCards(parsed, false);
    }
  } catch {
    // Ignore corrupt localStorage gracefully
  }
  return dynamicById.size;
}

export function getDynamicCardOracleText(cardId: string): string | undefined {
  const rec = dynamicById.get(frontCardId(cardId));
  return rec && (rec.back ? rec.oracleText.split('\n//\n')[0] : textOfHalf(cardId, rec.oracleText, rec.typeLine));
}

export function getDynamicCardRecord(cardId: string): DynamicMtgCardRecord | undefined {
  return dynamicById.get(frontCardId(cardId));
}

export function resolveDynamicAliasCard(rawName: string): CardDef | undefined {
  const id = dynamicAliasToCardId.get(normalizeAliasKey(rawName));
  if (id) return CARDS_BY_ID.get(id);
  if (rawName.includes('//')) {
    const front = rawName.split('//')[0]?.trim();
    if (front) {
      const fid = dynamicAliasToCardId.get(normalizeAliasKey(front));
      if (fid) return CARDS_BY_ID.get(fid);
    }
  }
  return undefined;
}

export function getAllDynamicCards(): DynamicMtgCardRecord[] {
  return Array.from(dynamicById.values());
}

registerDynamicCards(BUILT_IN, false);
