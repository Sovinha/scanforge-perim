import { getCardBanInfo } from './banlist';
import { isCardGloballySupported } from './cardAudit';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import {
  ALL_LEGENDARY_CARD_IDS,
  isPlaneswalkerCard,
} from './officialMtgRules';
import { isOfficialMtgCard } from './scryfallArt';
import type { CardDef, DeckEntry, ManaColor } from './types';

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
    rulesSummary: '20 HP · Até 4 cópias por carta · Formato oficial do Modo História.',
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
    rulesSummary: '20 HP · Somente cartas Comuns · Até 4 cópias por carta.',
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
    rulesSummary: '40 HP · Singleton (1 cópia) · Zona de Comando · Banlist EDH.',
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
    rulesSummary: '20 HP · Até 4 cópias por carta · Banlist Modern.',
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
    rulesSummary: '20 HP · Até 4 cópias por carta · Banlist Legacy.',
  },
  {
    id: 'CASUAL',
    label: 'Livre (Perim)',
    shortLabel: 'Livre',
    startingLife: 40,
    maxCopies: 4,
    commonsOnly: false,
    hasCommanderZone: true,
    badgeClass: 'border-amber-400/50 bg-amber-950/60 text-amber-200',
    rulesSummary: 'Sem restrição de banlist ou raridade.',
  },
];

export const MTG_FORMATS_BY_ID: ReadonlyMap<MtgFormatId, MtgFormatDef> = new Map(
  MTG_FORMATS.map((f) => [f.id, f])
);

const BASIC_LAND_IDS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);

const BASIC_LAND_BY_COLOR: Record<Exclude<ManaColor, 'C'>, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

/** Non-Standard Legacy/Vintage/Modern staples that NPCs & Standard decks must not use in Standard */
const NON_STANDARD_STAPLE_IDS = new Set<string>([
  'black-lotus-relic',
  'mana-crypt-relic',
  'sol-ring',
  'mox-opal',
  'brainstorm',
  'dark-ritual',
  'swords-to-plowshares',
  'counterspell',
  'path-to-exile',
  'lightning-bolt',
  'cranial-plating',
  'chain-lightning',
  'lava-spike',
  'thoughtseize',
  'tarmogoyf',
  'snapcaster-mage',
  'demonic-tutor',
  'rhystic-study',
  'cyclonic-rift',
  'primeval-titan',
  'fury-incarnation',
  'ragavan-nimble-pilferer',
  'birds-of-paradise',
  'wurmcoil-engine',
  'craterhoof-behemoth',
  'grave-titan',
  'sun-titan-warden',
  'urza-lord-high-artificer',
]);

/** Legacy/Vintage-only cards that are not legal in Modern */
const NON_MODERN_LEGACY_IDS = new Set<string>([
  'black-lotus-relic',
  'mana-crypt-relic',
  'sol-ring',
  'brainstorm',
  'dark-ritual',
  'swords-to-plowshares',
  'demonic-tutor',
  'chain-lightning',
  'rhystic-study',
  'cyclonic-rift',
]);

/** Vintage-only cards not legal in Legacy */
const NON_LEGACY_VINTAGE_IDS = new Set<string>([
  'black-lotus-relic',
  'mana-crypt-relic',
  'sol-ring',
]);

/** Official Pauper banlist (cards unavailable in Pauper despite common/legacy status) */
const PAUPER_BANLIST_IDS = new Set<string>([
  'black-lotus-relic',
  'mana-crypt-relic',
  'sol-ring',
  'brainstorm',
  'dark-ritual',
  'swords-to-plowshares',
  'chain-lightning',
  'rhystic-study',
  'cyclonic-rift',
  'demonic-tutor',
]);

export function isCardLegalInFormat(
  cardId: string,
  formatId: MtgFormatId
): boolean {
  if (BASIC_LAND_IDS.has(cardId)) return true;
  if (!isOfficialMtgCard(cardId)) return false;
  if (formatId === 'CASUAL') return true;
  const card = CARDS_BY_ID.get(cardId);
  if (!card) return false;

  const ban = getCardBanInfo(cardId);
  if (formatId === 'PAUPER') {
    return card.tierCap === 'COMMON' && !ban.bannedInLegacy && !PAUPER_BANLIST_IDS.has(cardId);
  }
  if (formatId === 'STANDARD') {
    return !NON_STANDARD_STAPLE_IDS.has(cardId) && !ban.bannedInModern && !ban.bannedInLegacy;
  }
  if (formatId === 'COMMANDER') {
    return !ban.bannedInCommander;
  }
  if (formatId === 'MODERN') {
    return !ban.bannedInModern && !NON_MODERN_LEGACY_IDS.has(cardId);
  }
  if (formatId === 'LEGACY') {
    return !ban.bannedInLegacy && !NON_LEGACY_VINTAGE_IDS.has(cardId);
  }
  return true;
}

export function isLegalCommanderCard(cardId: string): boolean {
  if (!isOfficialMtgCard(cardId)) return false;
  const card = CARDS_BY_ID.get(cardId);
  if (!card) return false;
  if (card.type !== 'CREATURE') return false;
  if (isPlaneswalkerCard(card)) return false;
  if (getCardBanInfo(cardId).bannedInCommander) return false;
  return ALL_LEGENDARY_CARD_IDS.has(cardId);
}

function getCardIdentityColors(card: CardDef): Set<Exclude<ManaColor, 'C'>> {
  const out = new Set<Exclude<ManaColor, 'C'>>();
  for (const c of card.colors) {
    if (c !== 'C') out.add(c);
  }
  for (const raw of card.manaCost.match(/\{([^}]+)\}/g) ?? []) {
    const sym = raw.slice(1, -1).toUpperCase();
    if (sym === 'W' || sym === 'U' || sym === 'B' || sym === 'R' || sym === 'G') {
      out.add(sym);
    }
  }
  if (card.id === 'plains') out.add('W');
  if (card.id === 'island') out.add('U');
  if (card.id === 'swamp') out.add('B');
  if (card.id === 'mountain') out.add('R');
  if (card.id === 'forest') out.add('G');
  if (card.rulesId === 'SHOCK_LAND_BR') {
    out.add('B');
    out.add('R');
  } else if (card.rulesId === 'SHOCK_LAND_BG' || card.rulesId === 'FAST_LAND_BG') {
    out.add('B');
    out.add('G');
  } else if (card.rulesId === 'SHOCK_LAND_RG') {
    out.add('R');
    out.add('G');
  }
  return out;
}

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
    if (!card) continue;
    const isBasic = BASIC_LAND_IDS.has(cardId);

    // 1. Copy limit (singleton for Commander, 4-of otherwise)
    if (!isBasic && qty > format.maxCopies) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt:
          format.maxCopies === 1
            ? `Singleton: apenas 1 cópia permitida no ${format.shortLabel} (encontradas ${qty}).`
            : `Máximo de ${format.maxCopies} cópias permitidas (encontradas ${qty}).`,
      });
    }

    // 2. Pauper commons-only rule
    if (format.commonsOnly && !isBasic && card.tierCap !== 'COMMON') {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: `Pauper aceita somente cartas Comuns (esta é ${card.tierCap}).`,
      });
    }

    // 3. Official banlist & pool legality per format
    const ban = getCardBanInfo(cardId);
    if (formatId === 'COMMANDER' && ban.bannedInCommander) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Banida no Commander.',
      });
    } else if (formatId === 'MODERN' && (ban.bannedInModern || NON_MODERN_LEGACY_IDS.has(cardId))) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Não legal no formato Modern.',
      });
    } else if (formatId === 'LEGACY' && (ban.bannedInLegacy || NON_LEGACY_VINTAGE_IDS.has(cardId))) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Banida no formato Legacy.',
      });
    } else if (formatId === 'STANDARD' && NON_STANDARD_STAPLE_IDS.has(cardId)) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: 'Carta de coleções clássicas fora do formato Padrão (Standard).',
      });
    }
  }

  return {
    format,
    legal: violations.length === 0,
    violations,
  };
}

const NPC_FORMAT_POOL: MtgFormatId[] = [
  'STANDARD',
  'PAUPER',
  'COMMANDER',
  'MODERN',
  'LEGACY',
];

/**
 * Deterministically assigns a varied MTG format to each Overworld NPC so maps
 * feature rich challengers across Standard, Pauper, Commander, Modern and Legacy.
 */
/**
 * Builds a 100% format-legal NPC deck (NEVER falls back to illegal cards!):
 * - PAUPER: Commons + Basic Lands only, max 4 copies.
 * - STANDARD: Standard-legal pool only, max 4 copies.
 * - MODERN: Modern-legal pool & banlist, max 4 copies.
 * - LEGACY: Legacy-legal pool & banlist, max 4 copies.
 * - COMMANDER: Legal Legendary Creature Commander (903.3), Singleton (903.5b),
 *   strict Color Identity (903.5c), and Commander Banlist.
 * Automatically backfills with legal cards in the NPC's colors + basic lands to `targetSize`.
 */
export function buildLegalNpcDeckForFormat(
  rawCardIds: string[],
  formatId: MtgFormatId,
  preferredCommanderId?: string,
  targetSize = 40
): { deckCardIds: string[]; commanderCardId?: string } {
  const format = MTG_FORMATS_BY_ID.get(formatId) ?? MTG_FORMATS[0];
  // Never allow invented/non-official custom cards in NPC decks, even in CASUAL!
  const officialRawIds = rawCardIds.filter((id) => isOfficialMtgCard(id));

  // Infer NPC's primary colors from its original archetype
  const colorScore = new Map<Exclude<ManaColor, 'C'>, number>();
  for (const id of rawCardIds) {
    const c = CARDS_BY_ID.get(id);
    if (!c) continue;
    for (const col of getCardIdentityColors(c)) {
      colorScore.set(col, (colorScore.get(col) ?? 0) + 1);
    }
  }
  const rankedColors = [...colorScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([col]) => col);
  const primaryColors: Array<Exclude<ManaColor, 'C'>> =
    rankedColors.length > 0 ? rankedColors.slice(0, 2) : ['W'];

  // Commander selection (Rule 903.3) & Color Identity (Rule 903.5c)
  let chosenCommanderId: string | undefined;
  let allowedIdentity: Set<Exclude<ManaColor, 'C'>> | null = null;
  if (formatId === 'COMMANDER') {
    if (preferredCommanderId && isLegalCommanderCard(preferredCommanderId)) {
      chosenCommanderId = preferredCommanderId;
    } else {
      const legalCommanders = ALL_CARDS.filter(
        (c) => isLegalCommanderCard(c.id) && isCardGloballySupported(c)
      );
      const bestMatch =
        legalCommanders.find((c) => {
          const cols = getCardIdentityColors(c);
          return primaryColors.some((pc) => cols.has(pc));
        }) ?? legalCommanders[0];
      chosenCommanderId = bestMatch?.id;
    }
    if (chosenCommanderId) {
      const cmdDef = CARDS_BY_ID.get(chosenCommanderId);
      allowedIdentity = cmdDef ? getCardIdentityColors(cmdDef) : new Set(primaryColors);
    }
  }

  const kept: string[] = [];
  const counts = new Map<string, number>();

  for (const id of officialRawIds) {
    const card = CARDS_BY_ID.get(id);
    if (!card) continue;
    if (!isCardLegalInFormat(id, formatId)) continue;
    // Global quarantine: unsupported/quarantined cards are stripped from decks.
    if (!isCardGloballySupported(card)) continue;
    if (allowedIdentity && !isWithinColorIdentity(card, allowedIdentity)) continue;
    if (chosenCommanderId && id === chosenCommanderId) continue;

    const isBasic = BASIC_LAND_IDS.has(id);
    const prev = counts.get(id) ?? 0;
    if (!isBasic && prev >= format.maxCopies) continue;

    counts.set(id, prev + 1);
    kept.push(id);
  }

  // Count non-lands and lands currently kept
  let nonLandCount = kept.filter((id) => CARDS_BY_ID.get(id)?.type !== 'LAND').length;
  let landCount = kept.length - nonLandCount;
  const desiredLands = Math.max(15, Math.round(targetSize * 0.4));
  const desiredNonLands = Math.max(12, targetSize - desiredLands);

  // Backfill legal non-land spells/creatures matching NPC colors (or Commander identity)
  if (nonLandCount < desiredNonLands) {
    const allowedSet = allowedIdentity ?? new Set(primaryColors);
    const legalBackfillPool = ALL_CARDS.filter((c) => {
      if (c.type === 'LAND') return false;
      if (!isCardLegalInFormat(c.id, formatId)) return false;
      if (!isCardGloballySupported(c)) return false;
      if (chosenCommanderId && c.id === chosenCommanderId) return false;
      return isWithinColorIdentity(c, allowedSet);
    }).sort((a, b) => a.cmc - b.cmc);

    // Fallback to colorless legal cards if a narrow Commander identity needs extra singleton slots
    const colorlessFallback = ALL_CARDS.filter(
      (c) =>
        c.type !== 'LAND' &&
        isCardLegalInFormat(c.id, formatId) &&
        isCardGloballySupported(c) &&
        getCardIdentityColors(c).size === 0 &&
        c.id !== chosenCommanderId
    );

    for (const candidate of [...legalBackfillPool, ...colorlessFallback]) {
      if (nonLandCount >= desiredNonLands) break;
      const curQty = counts.get(candidate.id) ?? 0;
      const maxToAdd = Math.min(format.maxCopies - curQty, desiredNonLands - nonLandCount);
      for (let k = 0; k < maxToAdd; k += 1) {
        kept.push(candidate.id);
        counts.set(candidate.id, (counts.get(candidate.id) ?? 0) + 1);
        nonLandCount += 1;
      }
    }
  }

  // Backfill legal basic lands matching NPC's active colors (strictly inside Commander identity!)
  const landColors: Array<Exclude<ManaColor, 'C'>> = allowedIdentity
    ? allowedIdentity.size > 0
      ? Array.from(allowedIdentity)
      : []
    : primaryColors;

  let landIdx = 0;
  while (landCount < desiredLands && landColors.length > 0) {
    const col = landColors[landIdx % landColors.length];
    kept.push(BASIC_LAND_BY_COLOR[col]);
    landCount += 1;
    landIdx += 1;
  }

  return {
    deckCardIds: kept,
    commanderCardId: chosenCommanderId,
  };
}

/**
 * Filters a list of cardIds so decks strictly obey their assigned format rules
 * (Pauper commons-only, Standard pool, Modern/Legacy banlist, Commander singleton & banlist).
 */
export function filterDeckIdsForFormat(
  cardIds: string[],
  formatId: MtgFormatId
): string[] {
  return buildLegalNpcDeckForFormat(cardIds, formatId).deckCardIds;
}

export function getNpcFormatId(npcId: string): MtgFormatId {
  let h = 2166136261;
  for (let i = 0; i < npcId.length; i += 1) {
    h ^= npcId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return NPC_FORMAT_POOL[Math.abs(h) % NPC_FORMAT_POOL.length];
}
