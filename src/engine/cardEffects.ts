import type { CardDef } from './types';
import {
  getFullOracleText,
  parseOracleEtbEffects,
  parseOracleSpellModes,
  type OracleEffectAction,
  type OracleSpellMode,
} from './oracleEffects';
import {
  parseCardActivatedAbilities,
  type ParsedActivatedAbility,
} from './activatedAbilities';
import {
  getPermanentSubtype,
  parseSagaChapters,
} from './permanentTypes';

export type StaticStatScope =
  | 'FRIENDLY_CREATURES'
  | 'OPPONENT_CREATURES'
  | 'ALL_CREATURES';

export interface StaticStatModifier {
  scope: StaticStatScope;
  power: number;
  toughness: number;
  /** "other creatures ..." — does not apply to the source permanent itself */
  excludeSelf?: boolean;
  /** "artifact creatures ..." — only artifact creatures */
  requireArtifact?: boolean;
  /** "nonartifact creatures ..." — only nonartifact creatures */
  requireNonArtifact?: boolean;
  /** "creature tokens ..." — only creature tokens */
  requireToken?: boolean;
}

const STATIC_MOD_CACHE = new Map<string, StaticStatModifier[]>();
const ORACLE_KEYWORD_CACHE = new Map<string, string[]>();

const KEYWORD_PATTERNS: Array<[RegExp, string]> = [
  [/^flying$|^voar$/i, 'Flying'],
  [/^lifelink$|^vínculo com a vida$/i, 'Lifelink'],
  [/^deathtouch$|^toque mortífero$/i, 'Deathtouch'],
  [/^trample$|^atropelar$/i, 'Trample'],
  [/^vigilance$|^vigilância$/i, 'Vigilance'],
  [/^haste$|^ímpeto$/i, 'Haste'],
  [/^first strike$|^iniciativa$/i, 'First Strike'],
  [/^double strike$|^golpe duplo$/i, 'Double Strike'],
  [/^reach$|^alcance$/i, 'Reach'],
  [/^menace$|^ameaça$/i, 'Menace'],
  [/^hexproof$|^resistência a magia$/i, 'Hexproof'],
  [/^indestructible$|^indestrutível$/i, 'Indestructible'],
  [/^defender$|^defensor$/i, 'Defender'],
  [/^flash$|^lampejo$/i, 'Flash'],
  [/^ward\b/i, 'Ward'],
  [/^prowess$|^destreza$/i, 'Prowess'],
];

function parseSignedStat(raw: string): number {
  const n = Number.parseInt(raw.replace('+', ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Extracts continuous (static) P/T modifiers from a card's Oracle text, such as
 * "Creatures your opponents control get -1/-1" (M.O.D.O.K.) or
 * "Creatures you control get +1/+1" (anthems). Cached per card id.
 */
export function parseStaticStatModifiers(card: CardDef): StaticStatModifier[] {
  const cached = STATIC_MOD_CACHE.get(card.id);
  if (cached) return cached;
  const oracle = getFullOracleText(card);
  const out: StaticStatModifier[] = [];
  if (oracle) {
    for (const rawLine of oracle.split('\n')) {
      const low = rawLine.toLowerCase();
      // Skip one-shot/activated/aura effects — only continuous "creatures ... get" lines
      if (
        low.includes('until end of turn') ||
        low.includes('até o fim do turno') ||
        low.includes('target') ||
        low.includes('alvo') ||
        low.includes('this creature') ||
        low.includes('esta criatura') ||
        low.includes(':')
      ) {
        continue;
      }
      const m = low.match(/(?:gets?|recebe[m]?|get)\s*([+-]\d+)\s*\/\s*([+-]\d+)/);
      if (!m) continue;
      const power = parseSignedStat(m[1]);
      const toughness = parseSignedStat(m[2]);
      if (power === 0 && toughness === 0) continue;
      const excludeSelf = /other creatures|outras criaturas/.test(low);
      const requireNonArtifact = /nonartifact|não-artefato|nao-artefato/.test(low);
      const requireArtifact = !requireNonArtifact && /artifact creatures|criaturas artefato/.test(low);
      const requireToken =
        !requireArtifact &&
        !requireNonArtifact &&
        /creature tokens?|fichas de criatura|tokens? you control|fichas que você controla/.test(low);
      const qualifiers = {
        ...(excludeSelf ? { excludeSelf: true } : {}),
        ...(requireArtifact ? { requireArtifact: true } : {}),
        ...(requireNonArtifact ? { requireNonArtifact: true } : {}),
        ...(requireToken ? { requireToken: true } : {}),
      };
      if (/opponents control|oponentes? controlam/.test(low)) {
        out.push({ scope: 'OPPONENT_CREATURES', power, toughness, ...qualifiers });
      } else if (
        /creatures you control|other creatures you control|criaturas que você controla|outras criaturas que você controla|creature tokens? you control|tokens? you control|fichas.*controla/.test(
          low
        )
      ) {
        out.push({ scope: 'FRIENDLY_CREATURES', power, toughness, ...qualifiers });
      } else if (/all creatures|todas as criaturas/.test(low)) {
        out.push({ scope: 'ALL_CREATURES', power, toughness, ...qualifiers });
      }
    }
  }
  STATIC_MOD_CACHE.set(card.id, out);
  return out;
}

/**
 * Infers printed keyword abilities from the keyword lines of an Oracle text when the
 * card registry's `keywords` array is incomplete (common for dynamic Scryfall cards).
 * Only pure keyword lines (e.g. "Flying, lifelink") are inspected; reminder text is ignored.
 */
export function inferKeywordsFromOracle(oracleText: string): string[] {
  const text = oracleText ?? '';
  const cached = ORACLE_KEYWORD_CACHE.get(text);
  if (cached) return cached;
  const out: string[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\([^)]*\)/g, '').trim();
    if (!line || /[.:•]/.test(line)) continue;
    for (const rawToken of line.split(/[,;]/)) {
      const token = rawToken.trim();
      if (!token || token.length > 24) continue;
      for (const [rx, name] of KEYWORD_PATTERNS) {
        if (rx.test(token)) {
          out.push(name);
          break;
        }
      }
    }
  }
  ORACLE_KEYWORD_CACHE.set(text, out);
  return out;
}

export interface EndStepLoseDrawTrigger {
  lifeLoss: number;
  draw: number;
  createTokensIfZeroLife: number;
}

/**
 * Detects "At the beginning of your end step, you lose N life and draw a card"
 * style triggers (e.g. Georgiou, Terran Emperor).
 */
export function parseEndStepLoseDraw(
  card: CardDef
): EndStepLoseDrawTrigger | null {
  const oracle = getFullOracleText(card);
  if (!oracle) return null;
  const flat = oracle.replace(/\n/g, ' ');
  const m = flat.match(
    /(?:at the beginning of your end step|no início da sua etapa final)[^.]*?lose (\d+) life[^.]*?draw (a|one|\d+) cards?/i
  );
  if (!m) return null;
  const lifeLoss = Number.parseInt(m[1], 10) || 0;
  const drawTok = (m[2] ?? '1').toLowerCase();
  const draw = drawTok === 'a' || drawTok === 'one' ? 1 : Math.max(1, Number.parseInt(drawTok, 10) || 1);
  let createTokensIfZeroLife = 0;
  if (/if your life total is 0 or less|se sua reserva de vida for 0 ou menos/i.test(flat)) {
    const tm = flat.match(/create (ten|two|three|four|\d+) 1\/1/i);
    if (tm) {
      const tok = (tm[1] ?? '').toLowerCase();
      createTokensIfZeroLife =
        tok === 'ten' ? 10 : Math.max(1, Number.parseInt(tok, 10) || 2);
    }
  }
  return { lifeLoss, draw, createTokensIfZeroLife };
}

/** "You don't lose the game for having 0 or less life" (e.g. Georgiou). */
export function cardPreventsZeroLifeLoss(card: CardDef): boolean {
  const oracle = getFullOracleText(card);
  if (!oracle) return false;
  return /don't lose the game for having 0 or less life|não perde o jogo por ter 0 ou menos de vida/i.test(
    oracle
  );
}

export interface MultikickerInfo {
  kickCost: number;
}

/** Detects multikicker artifacts that enter with charge counters (e.g. Everflowing Chalice). */
export function parseMultikickerChargeArtifact(
  card: CardDef
): MultikickerInfo | null {
  const oracle = getFullOracleText(card);
  if (!oracle) return null;
  if (
    !/multikicker|multicriar/i.test(oracle) ||
    !/charge counter|marcador(?:es)? de carga/i.test(oracle)
  ) {
    return null;
  }
  const m = oracle.match(/multikicker\s*\{(\d+)\}/i);
  return { kickCost: m ? Math.max(1, Number.parseInt(m[1], 10) || 2) : 2 };
}

export interface CardEffectProfile {
  cardId: string;
  oracleText: string;
  keywords: string[];
  staticModifiers: StaticStatModifier[];
  etbActions: OracleEffectAction[];
  spellModes: OracleSpellMode[];
  activatedAbilities: ParsedActivatedAbility[];
  triggers: string[];
  manaAbility: boolean;
  endStep: EndStepLoseDrawTrigger | null;
  multikicker: MultikickerInfo | null;
  preventsZeroLifeLoss: boolean;
  sagaChapters: number;
  loyaltyAbilities: number;
  equipment: boolean;
  hasAnyEffect: boolean;
}

/**
 * Unified effect profile for any card (catalog or dynamically imported from Scryfall).
 * Used by the runtime (static/triggered/activated hooks) and by the coverage audit test.
 */
export function getCardEffectProfile(card: CardDef): CardEffectProfile {
  const oracleText = getFullOracleText(card);
  const low = oracleText.toLowerCase();
  const staticModifiers = parseStaticStatModifiers(card);
  const etbActions = parseOracleEtbEffects(card);
  const spellModes = parseOracleSpellModes(card);
  const activatedAbilities = parseCardActivatedAbilities(card);
  const keywords = Array.from(
    new Set([...card.keywords, ...inferKeywordsFromOracle(oracleText)])
  );
  const triggers: string[] = [];
  if (/at the beginning of your upkeep|no início da sua manutenção|during your upkeep/i.test(low)) {
    triggers.push('UPKEEP');
  }
  if (/at the beginning of your end step|no início da sua etapa final/i.test(low)) {
    triggers.push('END_STEP');
  }
  if (/whenever (?:a player|you) casts?|quando .*?conjurar/i.test(low)) {
    triggers.push('CAST');
  }
  if (/whenever .*?attacks?\b|quando .*?ataca/i.test(low)) {
    triggers.push('ATTACK');
  }
  if (/deals? combat damage|dano de combate/i.test(low)) {
    triggers.push('COMBAT_DAMAGE');
  }
  if (/whenever .*?(?:dies|is put into a graveyard)|quando .*?morre/i.test(low)) {
    triggers.push('DEATH');
  }
  if (/\bconnive[s]?\b|trama/i.test(low)) {
    triggers.push('CONNIVE');
  }
  const manaAbility = /\{t\}[^.\n]*:\s*(?:add|adicione)/i.test(oracleText);
  const endStep = parseEndStepLoseDraw(card);
  const multikicker = parseMultikickerChargeArtifact(card);
  const preventsZeroLifeLoss = cardPreventsZeroLifeLoss(card);
  const sagaChapters =
    getPermanentSubtype(card) === 'SAGA' || /\b(?:enchantment\s*[—-]\s*saga|saga)\b/i.test(oracleText)
      ? parseSagaChapters(card).length
      : 0;
  const loyaltyAbilities = (
    oracleText.match(/(?:^|\n)\s*[+−\-–]?\d+\s*:/g) ?? []
  ).length;
  const equipment =
    getPermanentSubtype(card) === 'EQUIPMENT' ||
    /\bequip\s*(?:\{|—|\d)/i.test(oracleText);
  const hasAnyEffect =
    staticModifiers.length > 0 ||
    etbActions.length > 0 ||
    spellModes.length > 0 ||
    activatedAbilities.length > 0 ||
    triggers.length > 0 ||
    manaAbility ||
    Boolean(endStep) ||
    Boolean(multikicker) ||
    preventsZeroLifeLoss ||
    sagaChapters > 0 ||
    loyaltyAbilities > 0 ||
    equipment;

  return {
    cardId: card.id,
    oracleText,
    keywords,
    staticModifiers,
    etbActions,
    spellModes,
    activatedAbilities,
    triggers,
    manaAbility,
    endStep,
    multikicker,
    preventsZeroLifeLoss,
    sagaChapters,
    loyaltyAbilities,
    equipment,
    hasAnyEffect,
  };
}

const EFFECT_TEXT_RE =
  /destroy|exile|destroy all|exile all|counter target|deals? \d+ damage|draw (?:a|two|three|\d+) cards?|create (?:a|an|two|three|ten|\d+)|gain \d+ life|\+1\/\+1 counter|connive|search your library|gets? [+-]\d+\/[+-]\d+|at the beginning of|whenever|equip\b|^[+−\-–]?\d+\s*:|ganhe|compre|destr[oó]i|exilar/i;

/**
 * Returns effect-describing Oracle clauses that the registry did not classify.
 * Used by the audit test to fail loudly instead of silently falling back on
 * an unsupported imported card.
 */
export function getUncoveredEffectClauses(card: CardDef): string[] {
  const profile = getCardEffectProfile(card);
  if (profile.hasAnyEffect) return [];
  // Reminder text in parentheses is not an executable clause (e.g. Deathtouch's
  // "(... enough to destroy it.)") and must not be flagged as an unknown effect.
  const stripped = profile.oracleText.replace(/\([^)]*\)/g, ' ');
  const clauses = stripped
    .split(/[\n.]/)
    .map((c) => c.trim())
    .filter(Boolean);
  return clauses.filter((c) => EFFECT_TEXT_RE.test(c));
}
