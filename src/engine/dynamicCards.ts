import bracketCardsJson from '@/data/cards.brackets.json';
import legendCardsJson from '@/data/cards.legends.json';
import standardCardsJson from '@/data/cards.standard.json';
import { isGrant, openDoors, SPLICE_TAG, textOfGrant, ADVENTURE_SUFFIX, AWAKEN_SUFFIX, BACK_SUFFIX, BESTOW_SUFFIX, CLOAK_SUFFIX, ENTWINE_SUFFIX, FACE_DOWN_SUFFIX, FORETOLD_SUFFIX, frontCardId, FUSE_SUFFIX, hasSpellHalf, isBackFace, isVariant, TEXT_TOKEN, textOfHalf } from './cardFaces';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { setDynamicScryfallImage } from './scryfallArt';
import { creatureManaRule, landColors } from './scryfallCard';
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
  /** Printed cost of a side that can be played from the hand; '' on a land. Absent on sides reached only by transforming. */
  castCost?: string;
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
  walker?: boolean;
  text: string;
}

export const textTokenId = (t: TextToken): string =>
  TEXT_TOKEN + encodeURIComponent(JSON.stringify([t.name, t.colors, t.power, t.toughness, t.keywords, t.artifact ? 1 : 0, t.text, ...(t.noncreature ? [1] : []), ...(t.walker ? [1] : [])]));

/** A token with abilities is read like any card. A saved duel only keeps the id, so the card is rebuilt from it. */
export function ensureTextToken(cardId: string): CardDef | undefined {
  const known = CARDS_BY_ID.get(cardId);
  if (known || !cardId.startsWith(TEXT_TOKEN)) return known;
  let parts: [string, CardDef['colors'], number, number, string[], number, string, number?, number?];
  try {
    parts = JSON.parse(decodeURIComponent(cardId.slice(TEXT_TOKEN.length)));
  } catch {
    return undefined;
  }
  const [name, colors, power, toughness, keywords, artifact, text, noncreature, walker] = parts;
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
    typeLine: walker ? `Token Planeswalker — ${name}` : noncreature ? 'Token Artifact' : `Token ${artifact ? 'Artifact ' : ''}Creature — ${name}`,
    aliases: [],
  });
  (CARDS_BY_ID as Map<string, CardDef>).set(cardId, card);
  return card;
}

/** Cards saved before the back could be played lack its cost: a land nothing on the front leads to is one of those. */
function playableBack(oracleText: string, back: CardBack): CardBack {
  const [front] = oracleText.split('\n//\n');
  return back.castCost === undefined && back.type === 'LAND' && !/transform|convert/i.test(front) ? { ...back, castCost: '' } : back;
}

function registerBack(rec: DynamicMtgCardRecord, back: CardBack): void {
  const mana = back.type === 'LAND' ? landColors(back.oracleText) : [];
  const card: CardDef = {
    ...rec.card,
    id: rec.card.id + BACK_SUFFIX,
    name: back.name,
    type: back.type,
    colors: mana.length > 0 ? mana : back.colors,
    keywords: back.keywords,
    power: back.power,
    toughness: back.toughness,
    manaCost: back.castCost ?? '',
    rulesId: mana.length > 1 ? 'TAP_ADD_ANY_COLOR' : mana.length === 1 ? `LAND_ADD_${mana[0]}` : 'VANILLA_KEYWORDS',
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
/**
 * Cards the Commander rivals bring at the higher brackets. Until the player gets one, it is in nobody's
 * catalogue: not in the market, the starter decks or the collection.
 */
const RIVAL_ONLY = bracketCardsJson as unknown as DynamicMtgCardRecord[];
const hiddenIds = new Set<string>();
export const getRivalOnlyCards = (): ReadonlyArray<DynamicMtgCardRecord> => RIVAL_ONLY;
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
      ...((rec.back ?? prev?.back) ? { back: playableBack(rec.oracleText ?? '', (rec.back ?? prev?.back)!) } : {}),
    };
    const back = mergedRec.back ?? enchantmentSide(mergedRec);
    if (back) registerBack(mergedRec, back);
    dynamicById.set(rec.card.id, mergedRec);
    indexAliases(mergedRec);

    if (hiddenIds.delete(rec.card.id)) (CARDS_BY_ID as Map<string, CardDef>).delete(rec.card.id);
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
    .filter((r) => !hiddenIds.has(r.card.id) && !r.textPt && r.oracleText && !BUILT_IN_IDS.has(r.card.id) && !isBackFace(r.card.id) && !r.card.id.startsWith(TEXT_TOKEN) && r.card.name === r.exactName.split(' // ')[0])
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
    const serialized = JSON.stringify(Array.from(dynamicById.values()).filter((r) => !hiddenIds.has(r.card.id) && !BUILT_IN_IDS.has(r.card.id) && !isBackFace(r.card.id) && !r.card.id.startsWith(TEXT_TOKEN)));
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
    if (!dynamicById.has(id) || BUILT_IN_IDS.has(id) || hiddenIds.has(id)) continue;
    for (const face of [id, id + BACK_SUFFIX]) {
      dynamicById.delete(face);
      (CARDS_BY_ID as Map<string, CardDef>).delete(face);
    }
    const idx = ALL_CARDS.findIndex((c) => c.id === id);
    if (idx >= 0) ALL_CARDS.splice(idx, 1);
    changed = true;
  }
  hideRivalCards(ids);
  if (changed) {
    dynamicAliasToCardId.clear();
    for (const rec of dynamicById.values()) if (!hiddenIds.has(rec.card.id)) indexAliases(rec);
  }
}

/** Known to the table, but to no list and no search by name. */
function hideRivalCards(ids?: ReadonlyArray<string>): void {
  for (const rec of RIVAL_ONLY) {
    if (dynamicById.has(rec.card.id) || (ids && !ids.includes(rec.card.id))) continue;
    dynamicById.set(rec.card.id, rec);
    (CARDS_BY_ID as Map<string, CardDef>).set(rec.card.id, rec.card);
    hiddenIds.add(rec.card.id);
    setDynamicScryfallImage(rec.card.id, rec.exactName, { small: rec.imageSmall, normal: rec.imageNormal, artCrop: rec.imageArtCrop });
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
  const variant = isVariant(cardId) ? variantRecord(cardId) : undefined;
  if (variant) return variant.oracleText;
  const rec = dynamicById.get(frontCardId(cardId));
  return rec && (rec.back ? rec.oracleText.split('\n//\n')[0] : textOfHalf(cardId, rec.oracleText, rec.typeLine));
}

export function getDynamicCardRecord(cardId: string): DynamicMtgCardRecord | undefined {
  return (isVariant(cardId) ? variantRecord(cardId) : undefined) ?? dynamicById.get(frontCardId(cardId));
}

const VARIANTS = new Map<string, { of: DynamicMtgCardRecord | undefined; made: DynamicMtgCardRecord | null }>();

const manaValue = (cost: string): number =>
  (cost.match(/\{([^}]+)\}/g) ?? []).reduce((sum, s) => sum + (/^\{\d+\}$/.test(s) ? Number(s.slice(1, -1)) : /X/i.test(s) ? 0 : 1), 0);
const costColors = (cost: string, others: CardDef['colors']): CardDef['colors'] => {
  const found = [...new Set(cost.match(/[WUBRG]/g) ?? [])] as CardDef['colors'];
  return found.length > 0 ? found : others;
};
const typeOf = (typeLine: string): CardDef['type'] => (/instant/i.test(typeLine) ? 'INSTANT' : 'SORCERY');

/** The card as it is while cast or lying some other way: its second half, both halves, an Aura, face down. */
function variantRecord(cardId: string): DynamicMtgCardRecord | undefined {
  const frontId = frontCardId(cardId);
  const front = dynamicById.get(frontId);
  const known = VARIANTS.get(cardId);
  if (known && known.of === front) return known.made ?? undefined;
  const made = makeVariant(cardId, frontId, front);
  VARIANTS.set(cardId, { of: front, made: made ?? null });
  if (made?.imageNormal.startsWith('/')) setDynamicScryfallImage(cardId, made.exactName, { small: made.imageSmall, normal: made.imageNormal, artCrop: made.imageArtCrop });
  return made;
}

/** "Splice onto Arcane {1}{R}", "Splice onto Arcane—Sacrifice two Mountains.". */
export function readSplice(text: string): { onto: string; cost: string } | undefined {
  const m = text.match(/^Splice onto (Arcane|instant or sorcery)(?: ((?:\{[^}]+\})+)|—([^(\n]+?)\.?)\s*(?:\(.*)?$/im);
  return m ? { onto: m[1].toLowerCase(), cost: m[2] ?? m[3] } : undefined;
}

/** The modes of a Spree spell, each with its own cost. */
export function readSpree(text: string): Array<{ cost: string; text: string }> | undefined {
  if (!/^Spree\b/im.test(text)) return undefined;
  const modes = [...text.matchAll(/^\+ ((?:\{[^}]+\})+) — (.+)$/gm)].map((m) => ({ cost: m[1], text: m[2] }));
  return modes.length > 0 ? modes : undefined;
}

function makeVariant(cardId: string, frontId: string, front: DynamicMtgCardRecord | undefined): DynamicMtgCardRecord | undefined {
  if (isGrant(cardId)) {
    const card: CardDef = { id: cardId, name: 'Habilidade recebida', colors: ['C'], manaCost: '', cmc: 0, type: 'ENCHANTMENT', keywords: [], rulesId: 'VANILLA_KEYWORDS', realBrlRef: 0, goldPrice: 0, tierCap: 'COMMON', regionTag: 'TOKEN' };
    return { card, exactName: card.name, imageSmall: '', imageNormal: '', imageArtCrop: '', typeLine: 'Enchantment', oracleText: textOfGrant(cardId), aliases: [], setCode: '', collectorNumber: '' };
  }
  const suffix = cardId.slice(frontId.length);
  const printed = front?.card ?? CARDS_BY_ID.get(frontId);
  if (!printed) return undefined;
  if (suffix === FACE_DOWN_SUFFIX || suffix === CLOAK_SUFFIX) {
    // A 2/2 with no name, cost, color or text: nothing of the real card shows (CR 708.2).
    const cloaked = suffix === CLOAK_SUFFIX;
    const back = '/mtg-card-back.webp';
    return {
      card: {
        ...printed,
        id: cardId,
        name: 'Criatura virada para baixo',
        colors: ['C'],
        manaCost: '',
        cmc: 0,
        type: 'CREATURE',
        power: 2,
        toughness: 2,
        keywords: cloaked ? ['Ward'] : [],
        rulesId: 'VANILLA_KEYWORDS',
      },
      exactName: 'Face-down creature',
      imageSmall: back,
      imageNormal: back,
      imageArtCrop: back,
      typeLine: 'Creature',
      oracleText: cloaked ? 'Ward {2}' : '',
      textPt: cloaked ? 'Salvaguarda {2}' : undefined,
      aliases: [],
      setCode: '',
      collectorNumber: '',
    };
  }
  if (!front || front.back) return undefined;
  const same = { ...front, startingLoyalty: undefined, aliases: [] };
  const [one, two] = front.oracleText.split('\n//\n');
  const [onePt, twoPt] = (front.textPt ?? '').split('\n//\n');
  const costs = printed.manaCost.split('//').map((c) => c.trim());
  const types = front.typeLine.split('//').map((t) => t.trim());
  const name = front.exactName.split('//').map((n) => n.trim());
  if (suffix === ADVENTURE_SUFFIX) {
    if (!hasSpellHalf(front.typeLine) || !costs[1]) return undefined;
    const card: CardDef = { ...printed, id: cardId, name: name[1], manaCost: costs[1], cmc: manaValue(costs[1]), colors: costColors(costs[1], printed.colors), type: typeOf(types[1]), power: undefined, toughness: undefined, keywords: [], rulesId: 'ADVENTURE_HALF' };
    return { ...same, card, exactName: name[1], typeLine: types[1], oracleText: two ?? '', textPt: twoPt };
  }
  const doors = openDoors(cardId);
  if (doors !== undefined) {
    if (!types.every((t) => /\bRoom\b/.test(t)) || !costs[1]) return undefined;
    const open = [0, 1].filter((i) => doors & (i + 1));
    const cost = open.map((i) => costs[i]).join('');
    // Each door knows its own "when you unlock this door".
    const behind = (halves: Array<string | undefined>) => open.map((i) => (i === 1 ? halves[1]?.replace(/\bunlock this door\b/gi, 'unlock the second door') : halves[0]) ?? '').join('\n');
    const names = printed.name.includes(' // ') ? printed.name.split(' // ') : name;
    const card: CardDef = { ...printed, id: cardId, name: open.length === 1 ? names[open[0]] : names.join(' // '), manaCost: cost, cmc: manaValue(cost), colors: costColors(cost, open.length > 0 ? printed.colors : ['C']) };
    return { ...same, card, exactName: open.length === 1 ? name[open[0]] : front.exactName, typeLine: types[0], oracleText: behind([one, two]), textPt: twoPt ? behind([onePt, twoPt]) : undefined };
  }
  if (suffix === FUSE_SUFFIX) {
    if (!/^fuse\b/im.test(two ?? '')) return undefined;
    const drop = (text: string | undefined) => (text ?? '').split('\n').filter((l) => !/^(?:fuse|fundir|fus[ãa]o)\b/i.test(l)).join('\n');
    const cost = costs.join('');
    const card: CardDef = { ...printed, id: cardId, name: name.join(' // '), manaCost: cost, cmc: manaValue(cost), colors: costColors(cost, printed.colors), type: types.some((t) => !/instant/i.test(t)) ? 'SORCERY' : 'INSTANT' };
    return { ...same, card, typeLine: types[0], oracleText: `${drop(one)}\n${drop(two)}`, textPt: onePt ? `${drop(onePt)}\n${drop(twoPt)}` : undefined };
  }
  if (suffix.startsWith(SPLICE_TAG)) {
    const others = suffix.slice(SPLICE_TAG.length).split('+').map((id) => dynamicById.get(id));
    const costs = others.map((o) => readSplice(o?.oracleText ?? '')?.cost);
    if (!printed.manaCost || costs.some((c) => c === undefined)) return undefined;
    const strip = (text: string) => text.split('\n').filter((l) => !/^(?:splice|unir) /i.test(l));
    // What was spliced is said by the spell itself (CR 702.47e), one effect after the other.
    const said = (o: DynamicMtgCardRecord) => strip(o.oracleText.split(o.exactName).join(front.exactName).replace(/\([^)]*\)/g, '')).join(' ').trim();
    const extra = costs.filter((c) => !/^\{/.test(c!)).map((c) => `As an additional cost to cast this spell, ${c![0].toLowerCase()}${c!.slice(1)}.\n`);
    return {
      ...same,
      card: { ...printed, id: cardId, manaCost: printed.manaCost + costs.filter((c) => /^\{/.test(c!)).join(''), rulesId: 'VANILLA_KEYWORDS' },
      oracleText: `${extra.join('')}Choose all —\n• ${strip(front.oracleText).join(' ')}\n${others.map((o) => `• ${said(o!)}`).join('\n')}`,
      textPt: undefined,
    };
  }
  if (/^~m\d/.test(suffix)) {
    const all = readSpree(front.oracleText);
    const picks = [...suffix.slice(2)].map((d) => all?.[Number(d) - 1]);
    if (picks.length === 0 || picks.some((p) => !p)) return undefined;
    return {
      ...same,
      card: { ...printed, id: cardId, manaCost: printed.manaCost + picks.map((p) => p!.cost).join(''), keywords: printed.keywords.filter((k) => !/spree/i.test(k)), rulesId: 'VANILLA_KEYWORDS' },
      oracleText: picks.length === 1 ? picks[0]!.text : `Choose all —\n${picks.map((p) => `• ${p!.text}`).join('\n')}`,
      textPt: undefined,
    };
  }
  if (suffix === ENTWINE_SUFFIX) {
    const [line, , cost] = front.oracleText.match(/^entwine( |—)([^(\n]+?)\s*(?:\([^\n]*)?$/im) ?? [];
    if (!line) return undefined;
    const mana = /^(?:\{[^}]+\})+$/.test(cost);
    const strip = (text: string) => text.split('\n').filter((l) => !/^(?:entwine|entrela[çc]ar)\b/i.test(l)).join('\n');
    const all = strip(front.oracleText).replace(/^Choose (?:one|two) —/m, 'Choose all —');
    const extra = mana ? '' : `As an additional cost to cast this spell, ${cost[0].toLowerCase()}${cost.slice(1)}\n`;
    return {
      ...same,
      card: { ...printed, id: cardId, manaCost: mana ? `${printed.manaCost}${cost}` : printed.manaCost, keywords: printed.keywords.filter((k) => !/entwine/i.test(k)), rulesId: 'VANILLA_KEYWORDS' },
      oracleText: extra + all,
      textPt: mana && front.textPt ? strip(front.textPt).replace(/^Escolha (?:uma?|dois|duas)\b/m, 'Escolha todos') : undefined,
    };
  }
  if (suffix === AWAKEN_SUFFIX) {
    const [, n, cost] = front.oracleText.match(/^awaken (\d+)—((?:\{[^}]+\})+)/im) ?? [];
    if (!cost) return undefined;
    const strip = (text: string) => text.split('\n').filter((l) => !/^(?:awaken|despertar)\b/i.test(l)).join('\n');
    return {
      ...same,
      card: { ...printed, id: cardId, manaCost: cost, keywords: printed.keywords.filter((k) => !/awaken/i.test(k)), rulesId: 'VANILLA_KEYWORDS' },
      oracleText: `${strip(front.oracleText)}\nPut ${n} +1/+1 counters on target land you control and it becomes a 0/0 Elemental creature with haste. It's still a land.`,
      textPt: front.textPt ? `${strip(front.textPt)}\nColoque ${n} marcadores +1/+1 no terreno alvo que você controla e ele se torna uma criatura Elemental 0/0 com ímpeto. Ele ainda é um terreno.` : undefined,
    };
  }
  if (suffix === FORETOLD_SUFFIX) {
    const cost = front.oracleText.match(/^foretell ((?:\{[^}]+\})+)/im)?.[1];
    if (!cost) return undefined;
    const strip = (text: string) => text.split('\n').filter((l) => !/^(?:foretell|predizer|preconizar|profetizar) /i.test(l)).join('\n');
    return { ...same, startingLoyalty: front.startingLoyalty, card: { ...printed, id: cardId, manaCost: cost }, oracleText: strip(front.oracleText), textPt: front.textPt && strip(front.textPt) };
  }
  if (suffix === BESTOW_SUFFIX) {
    const cost = front.oracleText.match(/^bestow (?:—\s*)?((?:\{[^}]+\})+)/im)?.[1];
    if (!cost) return undefined;
    const strip = (text: string) => text.split('\n').filter((l) => !/^(?:bestow|agraciar|conceder)\b/i.test(l)).join('\n');
    const card: CardDef = { ...printed, id: cardId, type: 'ENCHANTMENT', power: undefined, toughness: undefined, rulesId: 'VANILLA_KEYWORDS' };
    return { ...same, card, typeLine: 'Enchantment — Aura', oracleText: `Enchant creature\n${strip(front.oracleText)}`, textPt: front.textPt ? `Encantar criatura\n${strip(front.textPt)}` : undefined };
  }
  return undefined;
}

// Whoever looks a card up finds these too, on any screen and on the server, without registering them first.
{
  const cards = CARDS_BY_ID as Map<string, CardDef>;
  const plain = cards.get.bind(cards);
  cards.get = (id: string) => plain(id) ?? (id && isVariant(id) ? variantRecord(id)?.card : undefined);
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
  return Array.from(dynamicById.values()).filter((r) => !hiddenIds.has(r.card.id));
}

registerDynamicCards(BUILT_IN, false);
hideRivalCards();
