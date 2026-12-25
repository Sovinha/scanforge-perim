import { getCardBanInfo } from './banlist';
import { CARDS_BY_ID } from './catalog';
import type { DeckEntry } from './types';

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

    // 3. Official banlist per format
    const ban = getCardBanInfo(cardId);
    if (formatId === 'COMMANDER' && ban.bannedInCommander) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Banida no Commander.',
      });
    } else if (formatId === 'MODERN' && ban.bannedInModern) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Banida no Modern.',
      });
    } else if (formatId === 'LEGACY' && ban.bannedInLegacy) {
      violations.push({
        cardId,
        cardName: card.name,
        reasonPt: ban.reasonPt ?? 'Banida no Legacy.',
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
 * Filters a list of cardIds so NPCs obey their assigned format rules
 * (e.g. Pauper commons-only, Commander singleton & banlist).
 */
export function filterDeckIdsForFormat(
  cardIds: string[],
  formatId: MtgFormatId
): string[] {
  const format = MTG_FORMATS_BY_ID.get(formatId) ?? MTG_FORMATS[0];
  if (formatId === 'CASUAL') return cardIds;

  const kept: string[] = [];
  const counts = new Map<string, number>();

  for (const id of cardIds) {
    const card = CARDS_BY_ID.get(id);
    if (!card) continue;
    const isBasic = BASIC_LAND_IDS.has(id);

    if (format.commonsOnly && !isBasic && card.tierCap !== 'COMMON') {
      continue;
    }

    const ban = getCardBanInfo(id);
    if (formatId === 'COMMANDER' && ban.bannedInCommander) continue;
    if (formatId === 'MODERN' && ban.bannedInModern) continue;
    if (formatId === 'LEGACY' && ban.bannedInLegacy) continue;

    const prev = counts.get(id) ?? 0;
    if (!isBasic && prev >= format.maxCopies) continue;

    counts.set(id, prev + 1);
    kept.push(id);
  }

  // Always preserve at least a playable base if strict filtering shrunk deck too far
  return kept.length >= 12 ? kept : cardIds;
}

export function getNpcFormatId(npcId: string): MtgFormatId {
  let h = 2166136261;
  for (let i = 0; i < npcId.length; i += 1) {
    h ^= npcId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return NPC_FORMAT_POOL[Math.abs(h) % NPC_FORMAT_POOL.length];
}
