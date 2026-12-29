import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { getCanonicalCardData } from './cardCanonical';
import { getCardEffectProfile, getUncoveredEffectClauses } from './cardEffects';
import { getFullOracleText } from './oracleEffects';
import { isBuiltInCard } from './dynamicCards';
import { isOfficialMtgCard } from './scryfallArt';
import type { CardDef } from './types';

export type CardSupportStatus = 'SUPPORTED' | 'PARTIAL' | 'UNSUPPORTED';

export interface CardDataDivergence {
  cardId: string;
  field: 'rarity' | 'cmc' | 'manaCost' | 'colors' | 'canonical';
  catalogValue: string;
  canonicalValue: string;
}

export interface CardSupportAssessment {
  status: CardSupportStatus;
  reasons: string[];
  effectClauseCount: number;
  engineHookCount: number;
}

/**
 * Effect-like clauses used by the audit to estimate whether the engine has
 * executable coverage for a card's Oracle text (English or PT-BR).
 */
const EFFECT_CLAUSE_RE =
  /destroy|exile|counter target|counter spell|deals? .*?damage|draw (?:a|an|two|three|four|five|\d+|x) cards?|discard|create (?:a|an|two|three|four|five|ten|\d+|x)|gain \d+ life|lose \d+ life|\+1\/\+1 counter|-1\/-1 counter|connive|search your library|gets? [+-]\d+\/[+-]\d+|receive?[ms]? [+-]\d+\/[+-]\d+|at the beginning of|whenever|\bwhen\b .*?,|\bequip\b|^[+−\-–]?\d+\s*:|sacrifice|return .*? to (?:its|their|your) owner'?s? (?:hand|library)|put .*? on top|tap target|untap|scry|surveil|mill|add \{[wubrgc]\}|prevent .*? damage|double .*? power|each opponent|each player|draws? a card|suas? reserva de mana|ganhe|compre|destr[oó]i|exilar|descarte|sacrifique|devolva/i;

const SUPPORTED_KEYWORD_SET = new Set([
  'flying',
  'lifelink',
  'deathtouch',
  'trample',
  'vigilance',
  'haste',
  'first strike',
  'double strike',
  'reach',
  'menace',
  'hexproof',
  'indestructible',
  'defender',
  'flash',
  'ward',
  'prowess',
  'shroud',
  'flash',
  'voar',
  'vínculo com a vida',
  'toque mortífero',
  'atropelar',
  'vigilância',
  'ímpeto',
  'iniciativa',
  'golpe duplo',
  'alcance',
  'ameaça',
  'resistência a magia',
  'indestrutível',
  'defensor',
  'lampejo',
  'destreza',
]);

function stripReminderText(text: string): string {
  return text.replace(/\([^)]*\)/g, ' ');
}

function getOracleClauses(oracleText: string): string[] {
  return stripReminderText(oracleText)
    .split(/[\n.]+/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function looksLikeEffectClause(clause: string): boolean {
  return EFFECT_CLAUSE_RE.test(clause);
}

function isKeywordOnlyClause(clause: string): boolean {
  const parts = clause
    .split(/[,;]/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  return parts.length > 0 && parts.every((p) => SUPPORTED_KEYWORD_SET.has(p));
}

const SUPPORT_ASSESSMENT_CACHE = new Map<string, CardSupportAssessment>();

/**
 * Conservatively classifies how much of a card's printed effect the engine can
 * actually execute. Used by the audit report and by the global/career quarantine
 * so unsupported cards never show up in boosters or NPC decks.
 */
export function classifyCardSupport(card: CardDef): CardSupportAssessment {
  const cached = SUPPORT_ASSESSMENT_CACHE.get(card.id);
  if (cached) return cached;
  const assessment = computeCardSupportAssessment(card);
  SUPPORT_ASSESSMENT_CACHE.set(card.id, assessment);
  return assessment;
}

function computeCardSupportAssessment(card: CardDef): CardSupportAssessment {
  const oracleText = getFullOracleText(card);
  const profile = getCardEffectProfile(card);
  const reasons: string[] = [];

  const effectClauses = getOracleClauses(oracleText).filter(
    (clause) => looksLikeEffectClause(clause) && !isKeywordOnlyClause(clause)
  );

  let engineHooks = 0;
  engineHooks += profile.spellModes.reduce((sum, mode) => sum + mode.actions.length, 0);
  engineHooks += profile.etbActions.length;
  engineHooks += profile.activatedAbilities.length;
  engineHooks += profile.staticModifiers.length;
  engineHooks += profile.triggers.length;
  if (profile.loyaltyAbilities > 0) engineHooks += 1;
  if (profile.sagaChapters > 0) engineHooks += 1;
  if (profile.endStep) engineHooks += 1;
  if (profile.multikicker) engineHooks += 1;
  if (profile.equipment) engineHooks += 1;
  if (profile.manaAbility) engineHooks += 1;
  if (profile.preventsZeroLifeLoss) engineHooks += 1;
  if (card.rulesId && card.rulesId !== 'VANILLA_KEYWORDS') engineHooks += 1;

  if (effectClauses.length === 0) {
    // Pure vanilla / keyword-only cards are fully supported.
    return {
      status: 'SUPPORTED',
      reasons: [],
      effectClauseCount: 0,
      engineHookCount: engineHooks,
    };
  }

  if (engineHooks === 0) {
    const uncovered = getUncoveredEffectClauses(card);
    reasons.push(
      uncovered.length > 0
        ? 'Cláusula de efeito não reconhecida pelo parser Oracle.'
        : `Efeito presente no texto (${effectClauses.length} cláusula(s)) sem nenhum hook no motor.`
    );
    return {
      status: 'UNSUPPORTED',
      reasons,
      effectClauseCount: effectClauses.length,
      engineHookCount: engineHooks,
    };
  }

  if (engineHooks < effectClauses.length) {
    reasons.push(
      `Cobertura parcial: ${engineHooks} hook(s) para ${effectClauses.length} cláusula(s) de efeito.`
    );
    return {
      status: 'PARTIAL',
      reasons,
      effectClauseCount: effectClauses.length,
      engineHookCount: engineHooks,
    };
  }

  return {
    status: 'SUPPORTED',
    reasons: [],
    effectClauseCount: effectClauses.length,
    engineHookCount: engineHooks,
  };
}

function normalizeColors(colors: readonly string[]): string {
  return Array.from(new Set(colors.map((c) => c.toUpperCase()).filter(Boolean)))
    .sort()
    .join('');
}

/**
 * Compares the effective card (already canonicalized at catalog build) against
 * the canonical Scryfall payload. Returns an empty list for custom cards that
 * have no canonical counterpart.
 */
export function auditCardData(card: CardDef): CardDataDivergence[] {
  // The Standard cards that ship with the site come straight from Scryfall.
  if (isBuiltInCard(card.id)) return [];
  const canonical = getCanonicalCardData(card.id);
  if (!canonical) {
    if (isOfficialMtgCard(card.id)) {
      return [
        {
          cardId: card.id,
          field: 'canonical',
          catalogValue: card.name,
          canonicalValue: '(ausente no manifesto Scryfall)',
        },
      ];
    }
    return [];
  }

  const out: CardDataDivergence[] = [];

  if (canonical.tierCap && canonical.tierCap !== card.tierCap) {
    out.push({
      cardId: card.id,
      field: 'rarity',
      catalogValue: card.tierCap,
      canonicalValue: canonical.tierCap,
    });
  }
  if (canonical.cmc !== card.cmc) {
    out.push({
      cardId: card.id,
      field: 'cmc',
      catalogValue: String(card.cmc),
      canonicalValue: String(canonical.cmc),
    });
  }
  if ((canonical.manaCost ?? '') !== (card.manaCost ?? '')) {
    out.push({
      cardId: card.id,
      field: 'manaCost',
      catalogValue: card.manaCost,
      canonicalValue: canonical.manaCost,
    });
  }
  const expectedColors =
    canonical.colors.length > 0
      ? canonical.colors
      : card.colors.length > 0 && card.colors.every((c) => c === 'C')
        ? ['C']
        : [];
  if (normalizeColors(expectedColors) !== normalizeColors(card.colors)) {
    out.push({
      cardId: card.id,
      field: 'colors',
      catalogValue: normalizeColors(card.colors),
      canonicalValue: normalizeColors(expectedColors),
    });
  }

  return out;
}

/**
 * Quarantine rule applied globally (NPC decks, global boosters and Career Mode):
 * cards that fail canonical data validation or whose effect is UNSUPPORTED are
 * hidden until implemented/reviewed.
 */
const GLOBAL_SUPPORT_CACHE = new Map<string, boolean>();

export function isCardGloballySupported(card: CardDef): boolean {
  const cached = GLOBAL_SUPPORT_CACHE.get(card.id);
  if (cached !== undefined) return cached;
  const ok =
    auditCardData(card).length === 0 &&
    classifyCardSupport(card).status !== 'UNSUPPORTED';
  GLOBAL_SUPPORT_CACHE.set(card.id, ok);
  return ok;
}

export function isCardSupportedForCareer(card: CardDef): boolean {
  return isCardGloballySupported(card);
}

export function isCardIdQuarantined(cardId: string): boolean {
  const card = CARDS_BY_ID.get(cardId);
  if (!card) return true;
  return !isCardGloballySupported(card);
}

export interface CardAuditEntry {
  cardId: string;
  name: string;
  canonical: boolean;
  support: CardSupportStatus;
  supportReasons: string[];
  dataDivergences: CardDataDivergence[];
  careerEligible: boolean;
}

export function runCardAudit(): {
  entries: CardAuditEntry[];
  summary: Record<CardSupportStatus, number>;
  quarantine: string[];
} {
  const entries: CardAuditEntry[] = ALL_CARDS.map((card) => {
    const support = classifyCardSupport(card);
    const dataDivergences = auditCardData(card);
    return {
      cardId: card.id,
      name: card.name,
      canonical: Boolean(getCanonicalCardData(card.id)),
      support: support.status,
      supportReasons: support.reasons,
      dataDivergences,
      careerEligible:
        dataDivergences.length === 0 && support.status !== 'UNSUPPORTED',
    };
  });

  const summary: Record<CardSupportStatus, number> = {
    SUPPORTED: 0,
    PARTIAL: 0,
    UNSUPPORTED: 0,
  };
  for (const entry of entries) summary[entry.support] += 1;

  return {
    entries,
    summary,
    quarantine: entries.filter((e) => !e.careerEligible).map((e) => e.cardId),
  };
}
