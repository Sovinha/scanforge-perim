import { isCardBannedInFormat, isOfficiallyLegal } from './banlist';
import { isCardGloballySupported } from './cardAudit';
import { isCardComplete } from './cardIntake';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { bodyValue, fillDeckPlan, fitToPower, scalePlan, type DeckPlan } from './career/careerDeckPlan';
import { commanderFit } from './commanderThemes';
import { getCardPower, getDeckShape, splitBasicLands } from './deckRating';
import {
  copyLimit,
  getCardColorIdentity,
  isLegalCommanderCard as checkCommanderCard,
  validateCommanderDeckOfficial,
} from './officialMtgRules';
import { isOfficialMtgCard } from './scryfallArt';
import type { CardDef, DeckArchetype, DeckEntry, ManaColor } from './types';

export { copyLimit };

export type MtgFormatId =
  | 'STANDARD'
  | 'PAUPER'
  | 'COMMANDER'
  | 'MODERN'
  | 'LEGACY'
  | 'CASUAL';

export interface MtgFormatDef {
  id: MtgFormatId;
  label: string;
  shortLabel: string;
  startingLife: 20 | 40;
  maxCopies: number; // 1 = singleton (Commander), 4 = constructed
  commonsOnly: boolean;
  hasCommanderZone: boolean;
  badgeClass: string;
  rulesSummary: string;
}

export const MTG_FORMATS: ReadonlyArray<MtgFormatDef> = [
  {
    id: 'STANDARD',
    label: 'Padrão (Standard)',
    shortLabel: 'Padrão',
    startingLife: 20,
    maxCopies: 4,
    commonsOnly: false,
    hasCommanderZone: false,
    badgeClass: 'border-sky-400/55 bg-sky-950/70 text-sky-200',
    rulesSummary: '20 de vida · 60 cartas · Até 4 cópias · Só coleções atuais.',
  },
  {
    id: 'PAUPER',
    label: 'Pauper (Comuns)',
    shortLabel: 'Pauper',
    startingLife: 20,
    maxCopies: 4,
    commonsOnly: true,
    hasCommanderZone: false,
    badgeClass: 'border-slate-400/55 bg-slate-900/80 text-slate-200',
    rulesSummary: '20 de vida · 60 cartas · Só cartas que já saíram como comuns · Até 4 cópias.',
  },
  {
    id: 'COMMANDER',
    label: 'Commander (EDH)',
    shortLabel: 'Commander',
    startingLife: 40,
    maxCopies: 1,
    commonsOnly: false,
    hasCommanderZone: true,
    badgeClass: 'border-[#e8be6c]/65 bg-[#2e2310]/85 text-[#f6dc9c]',
    rulesSummary: '40 de vida · 100 cartas com o comandante · 1 cópia de cada.',
  },
  {
    id: 'MODERN',
    label: 'Modern',
    shortLabel: 'Modern',
    startingLife: 20,
    maxCopies: 4,
    commonsOnly: false,
    hasCommanderZone: false,
    badgeClass: 'border-emerald-400/55 bg-emerald-950/70 text-emerald-200',
    rulesSummary: '20 de vida · 60 cartas · Até 4 cópias · Coleções a partir de 2003.',
  },
  {
    id: 'LEGACY',
    label: 'Legacy',
    shortLabel: 'Legacy',
    startingLife: 20,
    maxCopies: 4,
    commonsOnly: false,
    hasCommanderZone: false,
    badgeClass: 'border-purple-400/55 bg-purple-950/70 text-purple-200',
    rulesSummary: '20 de vida · 60 cartas · Até 4 cópias · Quase todas as coleções.',
  },
];

/** Decks built from the packs just opened (draft): any number of copies, 40 cards, no banlist. */
export const LIMITED_FORMAT: MtgFormatDef = {
  id: 'CASUAL',
  label: 'Limitado (draft)',
  shortLabel: 'Limitado',
  startingLife: 20,
  maxCopies: 99,
  commonsOnly: false,
  hasCommanderZone: false,
  badgeClass: 'border-amber-400/50 bg-amber-950/60 text-amber-200',
  rulesSummary: '20 de vida · 40 cartas · Só o que saiu nos seus boosters.',
};

export const MTG_FORMATS_BY_ID: ReadonlyMap<MtgFormatId, MtgFormatDef> = new Map(
  [...MTG_FORMATS, LIMITED_FORMAT].map((f) => [f.id, f])
);

/** Smallest main deck of the format, without the commander. */
export function getMinDeckSize(formatId: MtgFormatId): number {
  return formatId === 'COMMANDER' ? 99 : formatId === 'CASUAL' ? 40 : 60;
}

/** The deck without its commander, which some lists count among the 100 cards. */
export function withoutCommander(entries: ReadonlyArray<DeckEntry>, commanderCardId?: string | null): DeckEntry[] {
  return entries
    .map((e) => (e.cardId === commanderCardId ? { ...e, qty: e.qty - 1 } : e))
    .filter((e) => e.qty > 0);
}

/** What is wrong with the number of cards, in Portuguese; undefined when it is fine. */
export function getDeckSizeIssue(
  entries: ReadonlyArray<DeckEntry>,
  formatId: MtgFormatId,
  commanderCardId?: string | null
): string | undefined {
  const isCommander = formatId === 'COMMANDER';
  const size = (isCommander ? withoutCommander(entries, commanderCardId) : entries).reduce((sum, e) => sum + e.qty, 0);
  const min = getMinDeckSize(formatId);
  const missing = min - size;
  if (missing > 0) {
    return `${missing === 1 ? 'Falta 1 carta' : `Faltam ${missing} cartas`}: o deck precisa de ${isCommander ? '100 com o comandante' : min}.`;
  }
  if (isCommander && missing < 0) {
    return `${missing === -1 ? 'Sobra 1 carta' : `Sobram ${-missing} cartas`}: são 100 com o comandante.`;
  }
  return undefined;
}

/** The format a list was most likely built for. */
export function guessDeckFormat(entries: DeckEntry[], commanderCardId?: string | null): MtgFormatId {
  if (commanderCardId || entries.reduce((sum, e) => sum + e.qty, 0) >= 99) return 'COMMANDER';
  return (['STANDARD', 'MODERN', 'LEGACY'] as const).find((id) => validateDeckForFormat(entries, id).legal) ?? 'LEGACY';
}

/** Whether every colour of the card is in the commander's identity. */
export function fitsCommander(cardId: string, commanderCardId: string): boolean {
  const card = CARDS_BY_ID.get(cardId);
  const commander = CARDS_BY_ID.get(commanderCardId);
  return !card || !commander || isWithinColorIdentity(card, getCardIdentityColors(commander));
}

/** First reason a complete deck cannot be played in the format; undefined when it can. */
export function getDeckFormatIssue(
  entries: DeckEntry[],
  formatId: MtgFormatId,
  commanderCardId?: string | null
): string | undefined {
  return (
    describeViolation(validateDeckForFormat(entries, formatId).violations[0]) ??
    (formatId === 'COMMANDER' ? validateCommanderDeckOfficial(entries, commanderCardId).violations[0] : undefined) ??
    getDeckSizeIssue(entries, formatId, commanderCardId)
  );
}

const describeViolation = (violation?: FormatViolation) => violation && `${violation.cardName}: ${violation.reasonPt}`;

const BASIC_LAND_IDS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);

export function isCardLegalInFormat(
  cardId: string,
  formatId: MtgFormatId
): boolean {
  if (BASIC_LAND_IDS.has(cardId)) return true;
  if (!isOfficialMtgCard(cardId)) return false;
  return formatId === 'CASUAL' || isOfficiallyLegal(cardId, formatId);
}

export function isLegalCommanderCard(cardId: string): boolean {
  return isOfficialMtgCard(cardId) && checkCommanderCard(cardId).legal && isOfficiallyLegal(cardId, 'COMMANDER');
}

const getCardIdentityColors = (card: CardDef) => getCardColorIdentity(card) as Set<Exclude<ManaColor, 'C'>>;

function isWithinColorIdentity(
  card: CardDef,
  allowedColors: Set<Exclude<ManaColor, 'C'>>
): boolean {
  const idColors = getCardIdentityColors(card);
  for (const c of idColors) {
    if (!allowedColors.has(c)) return false;
  }
  return true;
}

export interface FormatViolation {
  cardId: string;
  cardName: string;
  reasonPt: string;
}

export interface FormatValidationResult {
  format: MtgFormatDef;
  legal: boolean;
  violations: FormatViolation[];
}

export function validateDeckForFormat(
  entries: DeckEntry[],
  formatId: MtgFormatId
): FormatValidationResult {
  const format = MTG_FORMATS_BY_ID.get(formatId) ?? MTG_FORMATS[0];
  if (formatId === 'CASUAL') {
    return { format, legal: true, violations: [] };
  }

  const violations: FormatViolation[] = [];
  const counts = new Map<string, number>();
  for (const e of entries) {
    counts.set(e.cardId, (counts.get(e.cardId) ?? 0) + e.qty);
  }

  for (const [cardId, qty] of counts.entries()) {
    const card = CARDS_BY_ID.get(cardId);
    if (!card) {
      violations.push({ cardId, cardName: cardId, reasonPt: 'O jogo não conhece esta carta. Importe a lista de novo.' });
      continue;
    }
    const isBasic = BASIC_LAND_IDS.has(cardId);

    // 1. Copy limit (singleton for Commander, 4-of otherwise)
    const most = copyLimit(cardId, format.maxCopies);
    if (!isBasic && qty > most) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt:
          most === 1
            ? `só pode 1 cópia em ${format.shortLabel} (o deck tem ${qty}).`
            : `pode ter até ${most} cópias (o deck tem ${qty}).`,
      });
    }

    // 2. Official card pool and banlist
    if (!isCardLegalInFormat(cardId, formatId)) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: isCardBannedInFormat(cardId, formatId)
          ? `Banida em ${format.shortLabel}.`
          : formatId === 'PAUPER'
            ? 'Nunca saiu como comum, então não vale em Pauper.'
            : `Não faz parte das coleções de ${format.shortLabel}.`,
      });
    }
  }

  return {
    format,
    legal: violations.length === 0,
    violations,
  };
}

/** Formats handed out to the challengers of the map, one fixed for each. */
const NPC_FORMAT_POOL: MtgFormatId[] = [
  'STANDARD',
  'PAUPER',
  'COMMANDER',
  'MODERN',
  'LEGACY',
];

/** How a rival splits its spells, by what the original list looked like. */
const NPC_PLANS: Record<'FAST' | 'CONTROL' | 'BALANCED', DeckPlan> = {
  FAST: { creatures: [8, 9, 6, 3, 0], answers: 10, support: 0 },
  CONTROL: { creatures: [3, 5, 5, 4, 4], answers: 12, support: 3 },
  BALANCED: { creatures: [5, 7, 6, 5, 3], answers: 9, support: 1 },
};

const toEntries = (cardIds: ReadonlyArray<string>): DeckEntry[] => {
  const counts = new Map<string, number>();
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([cardId, qty]) => ({ cardId, qty }));
};

const inColors = (card: CardDef, colors: ReadonlySet<string>) => card.colors.every((c) => c === 'C' || colors.has(c));

/** Best commander for a list: covers its cards and leaves enough legal ones for 99. */
function pickNpcCommander(own: ReadonlyArray<CardDef>, usable: ReadonlyArray<CardDef>, spells: number, preferred?: string) {
  const colors = new Set(own.flatMap((c) => c.colors));
  // Several fit just as well: each list settles on its own favourite.
  let list = 7;
  for (const c of own) for (let i = 0; i < c.id.length; i += 1) list = (Math.imul(list, 31) + c.id.charCodeAt(i)) >>> 0;
  const fancy = (id: string) => {
    let h = list;
    for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
    return (h % 1000) / 500;
  };
  let best: { id: string; score: number } | undefined;
  // Read once: comparing every leader with every card would read the same texts thousands of times.
  const identities = new Map(usable.map((c) => [c.id, [...getCardIdentityColors(c)]]));
  const within = (card: CardDef, identity: ReadonlySet<Exclude<ManaColor, 'C'>>) =>
    (identities.get(card.id) ?? [...getCardIdentityColors(card)]).every((c) => identity.has(c));
  for (const candidate of usable) {
    if (!isLegalCommanderCard(candidate.id)) continue;
    const identity = getCardIdentityColors(candidate);
    const enough = usable.filter((c) => c.id !== candidate.id && within(c, identity)).length >= spells;
    const score =
      (enough ? 1000 : 0) +
      (candidate.id === preferred ? 500 : 0) +
      own.filter((c) => within(c, identity)).length * 4 +
      [...identity].filter((c) => colors.has(c)).length * 3 +
      getCardPower(candidate) / 100 +
      fancy(candidate.id);
    if (!best || score > best.score) best = { id: candidate.id, score };
  }
  return best?.id;
}

/**
 * The rival's list as it may be played in the format: only official, legal cards the duel can run,
 * the exact deck size, at most three colours and lands that pay for every one of them.
 * A list that already follows all of that is returned untouched; otherwise its own cards stay
 * first and the rest is filled with cards of the same colours. `keepOwn` is for the player's own list:
 * its cards stay even when the table doesn't run their whole text; only the filling follows the rule.
 */
export function buildLegalNpcDeckForFormat(
  rawCardIds: string[],
  formatId: MtgFormatId,
  preferredCommanderId?: string,
  targetSize = getMinDeckSize(formatId),
  keepOwn = false,
  /** Cards nobody may bring (a Game Changer in a low bracket). */
  avoid?: (cardId: string) => boolean
): { deckCardIds: string[]; commanderCardId?: string } {
  const format = MTG_FORMATS_BY_ID.get(formatId) ?? MTG_FORMATS[0];
  const isCommander = formatId === 'COMMANDER';
  const owned = new Set(keepOwn ? rawCardIds : []);
  const canPlay = (card: CardDef) =>
    !avoid?.(card.id) && isCardLegalInFormat(card.id, formatId) && (isCardComplete(card) || (owned.has(card.id) && isCardGloballySupported(card)));
  const preferred = preferredCommanderId ? CARDS_BY_ID.get(preferredCommanderId) : undefined;
  const leads = Boolean(preferred && isLegalCommanderCard(preferred.id) && (keepOwn || isCardComplete(preferred)));
  const rawCards = rawCardIds.map((id) => CARDS_BY_ID.get(id)).filter((c): c is CardDef => Boolean(c));

  const legal: CardDef[] = [];
  const copies = new Map<string, number>();
  for (const card of rawCards) {
    const have = copies.get(card.id) ?? 0;
    if (!canPlay(card) || (!BASIC_LAND_IDS.has(card.id) && have >= format.maxCopies)) continue;
    copies.set(card.id, have + 1);
    legal.push(card);
  }

  const planned = Math.round(targetSize * 0.6) + (isCommander ? 2 : 0);
  let playable: CardDef[] | undefined;
  // Reading the whole catalogue is slow, and a finished list never needs it.
  const usable = () => (playable ??= ALL_CARDS.filter((c) => c.type !== 'LAND' && canPlay(c)));
  const own = legal.filter((c) => c.type !== 'LAND');
  const commanderCardId = !isCommander
    ? undefined
    : leads && legal.length >= targetSize
      ? preferredCommanderId
      : pickNpcCommander(own, usable(), planned, preferredCommanderId);
  const commander = commanderCardId ? CARDS_BY_ID.get(commanderCardId) : undefined;
  const identity = commander && getCardIdentityColors(commander);
  const allowed = (card: CardDef) => card.id !== commanderCardId && (!identity || isWithinColorIdentity(card, identity));

  const ready = legal.filter(allowed);
  const shape = getDeckShape(toEntries(ready.map((c) => c.id)));
  if (
    (isCommander ? ready.length === targetSize : ready.length >= targetSize) &&
    shape.lands >= ready.length * 0.3 &&
    shape.colors.every((color) => shape.sources[color] > 0)
  ) {
    return { deckCardIds: ready.map((c) => c.id), commanderCardId };
  }

  // Its two main colours, and a third only when it is a real part of the list.
  const rawPips = getDeckShape(toEntries(rawCards.filter((c) => isOfficialMtgCard(c.id)).map((c) => c.id))).pips;
  const totalPips = Object.values(rawPips).reduce((a, b) => a + b, 0) || 1;
  const ranked = (Object.entries(rawPips) as Array<[Exclude<ManaColor, 'C'>, number]>)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const main = ranked.filter(([, n], i) => i < 2 || (i === 2 && n / totalPips >= 0.25)).map(([color]) => color);
  const colors = new Set<string>(identity ?? (main.length > 0 ? main : ['W']));

  const signature = new Set(own.map((c) => c.id));
  const ownPower = own.length > 0 ? own.reduce((sum, c) => sum + getCardPower(c), 0) / own.length : 62;
  const creatureShare = own.length > 0 ? own.filter((c) => c.type === 'CREATURE').length / own.length : 0.6;
  const averageCost = own.length > 0 ? own.reduce((sum, c) => sum + c.cmc, 0) / own.length : 3;
  const plan = NPC_PLANS[creatureShare < 0.45 ? 'CONTROL' : averageCost < 2.4 ? 'FAST' : 'BALANCED'];
  let pool = usable().filter((c) => allowed(c) && inColors(c, colors));
  for (const extra of ['G', 'W', 'B', 'R', 'U']) {
    if (identity || pool.length * format.maxCopies >= planned) break;
    colors.add(extra);
    pool = usable().filter((c) => inColors(c, colors));
  }
  const suits = commander ? commanderFit(commander) : () => 0;
  // One copy of each card: without this cut, every deck of a pair of colours would play the same ones.
  if (commander) {
    const liking = new Map(pool.map((c) => [c.id, suits(c) + bodyValue(c) + (signature.has(c.id) ? 8 : 0)]));
    pool = [...pool].sort((a, b) => liking.get(b.id)! - liking.get(a.id)!).slice(0, Math.ceil(planned * 1.15));
  }
  const picked = fillDeckPlan({
    pool,
    plan: scalePlan(plan, planned),
    spells: planned,
    maxCopies: format.maxCopies,
    score: (card) => fitToPower(card, ownPower) + bodyValue(card) + (signature.has(card.id) ? (commander ? 15 : 45) : 0) + suits(card),
  });
  const spells = [...picked].map(([cardId, qty]) => ({ cardId, qty }));
  const spellCount = spells.reduce((sum, e) => sum + e.qty, 0);
  const landRoom = targetSize - spellCount;
  const dualLands = legal
    .filter((c) => c.type === 'LAND' && !BASIC_LAND_IDS.has(c.id) && allowed(c) && isWithinColorIdentity(c, colors as Set<Exclude<ManaColor, 'C'>>))
    .slice(0, Math.floor(landRoom / 2));
  const basics = splitBasicLands(getDeckShape(spells).pips, landRoom - dualLands.length, [...colors][0] as Exclude<ManaColor, 'C'>);
  return {
    deckCardIds: [
      ...spells.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId)),
      ...dualLands.map((c) => c.id),
      ...basics.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId)),
    ],
    commanderCardId,
  };
}

const ARCHETYPE_FORMAT: Record<string, MtgFormatId> = { Moderno: 'MODERN', Pioneer: 'MODERN', Pauper: 'PAUPER' };
const playableArchetypes = new Map<string, { formatId: MtgFormatId; entries: DeckEntry[] }>();

/** A ready-made deck as it can be taken to the table: complete and legal in its format. */
export function getPlayableArchetype(arch: DeckArchetype): { formatId: MtgFormatId; entries: DeckEntry[] } {
  let playable = playableArchetypes.get(arch.id);
  if (!playable) {
    const formatId = ARCHETYPE_FORMAT[arch.format] ?? 'LEGACY';
    const raw = arch.entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId));
    playable = { formatId, entries: toEntries(buildLegalNpcDeckForFormat(raw, formatId).deckCardIds) };
    playableArchetypes.set(arch.id, playable);
  }
  return playable;
}

/**
 * Filters a list of cardIds so decks strictly obey their assigned format rules
 * (Pauper commons-only, Standard pool, Modern/Legacy banlist, Commander singleton & banlist).
 */
export function filterDeckIdsForFormat(
  cardIds: string[],
  formatId: MtgFormatId,
  commanderCardId?: string
): string[] {
  return buildLegalNpcDeckForFormat(cardIds, formatId, commanderCardId, undefined, true).deckCardIds;
}

export function getNpcFormatId(npcId: string): MtgFormatId {
  let h = 2166136261;
  for (let i = 0; i < npcId.length; i += 1) {
    h ^= npcId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return NPC_FORMAT_POOL[Math.abs(h) % NPC_FORMAT_POOL.length];
}
