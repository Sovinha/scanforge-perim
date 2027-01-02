import { readEquip } from './equip';
import { grantedCards } from './grants';
import { readStation, STATION_LEVEL } from './stationText';
import { creatureManaRule } from './scryfallCard';
import { CARDS_BY_ID } from './catalog';
import type { CardDef, ManaColor } from './types';
import { getCanonicalCardData } from './cardCanonical';
import { getCardRulesText } from './cardRules';
import { getDynamicCardOracleText, getDynamicCardRecord } from './dynamicCards';
import {
  parseAbilityCost,
  chapterAbility,
  makeScript,
  aimExileCost, parseAbilityScript,
  readAmount,
  readCondition,
  splitLimits,
  type AbilityCost,
  type AbilityScript,
  type ScriptAmount,
  type ScriptCondition,
} from './abilityScript';
import { getCardScripts, nameSourceAsTilde, spellOutSpeed } from './cardScripts';
import { ADVENTURE_SUFFIX, frontCardId, halfKind, hasSpellHalf, isFaceDown, isVariant } from './cardFaces';
import { parseRevealUntil } from './oracleEffects';
import { printedLinePt } from './printedLinePt';

export type ActivatedEffectKind =
  | 'DAMAGE_CREATURES_COUNT'
  | 'DAMAGE_FIXED'
  | 'PUMP_SELF'
  | 'ADD_PLUS_ONE_ALL_ARTIFACTS'
  | 'ADD_PLUS_ONE_SELF'
  | 'DRAW_CARD'
  | 'EXILE_GRAVEYARD_PUMP'
  | 'DESTROY_TARGET_CREATURE'
  | 'CREATE_TOKEN'
  | 'GAIN_LIFE'
  | 'ANIMATE_SELF'
  | 'CONNIVE'
  | 'GAIN_KEYWORD_SELF'
  | 'PUT_CREATURE_FROM_HAND'
  | 'REVEAL_UNTIL'
  /** Everything in `script`, read word by word from the printed text. */
  | 'SCRIPT';

export type ActivatedTargetMode =
  | 'NONE'
  | 'TARGET_CREATURE'
  | 'ANY_TARGET'
  | 'OWN_CREATURE_OR_PLANESWALKER'
  /** Whatever `script.target` says. */
  | 'SCRIPT_TARGET';

export interface ParsedActivatedAbility {
  /** Gained from this chapter of the Saga on. */
  chapter?: number;
  /** Boast: once a turn, or twice with Birgi. */
  boast?: boolean;
  /** Outlast (CR 702.107): "[Cost], {T}: Put a +1/+1 counter on this creature. Activate only as a sorcery." */
  outlast?: boolean;
  id: string;
  costText: string;
  effectText: string;
  /** The effect as the Portuguese card has it. */
  textPt?: string;
  shortLabel: string;
  manaCost: string;
  requiresTap: boolean;
  requiresSacrificeSelf: boolean;
  lifeCost: number;
  effectKind: ActivatedEffectKind;
  targetMode: ActivatedTargetMode;
  amount: number;
  powerMod?: number;
  toughnessMod?: number;
  /** Keyword granted by GAIN_KEYWORD_SELF. */
  keyword?: string;
  /** "Activate only during your turn" restriction */
  ownTurnOnly?: boolean;
  /** "Activate only as a sorcery": own main phase, empty stack. */
  sorceryOnly?: boolean;
  oncePerTurn?: boolean;
  /** Exhaust and "Activate only once". */
  once?: boolean;
  /** The whole printed cost: sacrifices, discards, counters, creatures to tap... */
  cost?: AbilityCost;
  script?: AbilityScript;
  /** "Activate only if ...". */
  condition?: ScriptCondition;
  /** Used from the hand (the card is discarded) or from the graveyard, never from the battlefield. */
  zone?: 'HAND' | 'GRAVEYARD';
  /** Where the card itself goes to pay for it. */
  selfCost?: 'DISCARD' | 'EXILE';
  /** Turns the face-down permanent up: a special action, no stack (CR 702.37e). */
  turnsUp?: 'MORPH' | 'MEGAMORPH' | 'MANIFEST';
  /** Casts a copy of this card, printed on the permanent, instead of being an ability (Prepared). */
  castsCopy?: string;
}

const ABILITY_CACHE = new Map<string, ParsedActivatedAbility[]>();
const ZONE_CACHE = new Map<string, ParsedActivatedAbility[]>();
/** Printed abilities the table can't run yet: shown to the player as such, never half-done. */
const UNSUPPORTED_CACHE = new Map<string, Array<{ cost: string; text: string }>>();

function isPureManaAbility(effectText: string): boolean {
  const low = effectText.toLowerCase().trim();
  return /^add\s+(\{[wubrgc0-9]+\}|one mana|two mana|three mana|mana of any)/i.test(low);
}

function isPlaneswalkerLoyaltyLine(line: string): boolean {
  return /^[+−-]\d+\s*:|^0\s*:/.test(line.trim());
}

/** Reconfigure is two abilities: attaching is done like Equip, coming off is written out here. */
const withUnattach = (text: string): string =>
  text.replace(/^Reconfigure(?: |—Pay )((?:\{[^}]+\})+)(.*)$/im, 'Reconfigure $1$2\n$1: Unattach ~. Activate only as a sorcery and only if ~ is attached to a creature.');

/** CR 702.107a: Outlast [cost] means "[Cost], {T}: Put a +1/+1 counter on this creature. Activate only as a sorcery." */
const withOutlast = (text: string): string =>
  text.replace(
    /^Outlast ((?:\{[^}]+\})+)[ \t]*$/gim,
    'Outlast — $1, {T}: Put a +1/+1 counter on ~. Activate only as a sorcery.'
  );

function isEquipLine(line: string): boolean {
  return /^reconfigure\b/i.test(line.trim()) || readEquip(line.trim()) !== null || /^equip\b/i.test(line.trim());
}

function stripReminderText(text: string): string {
  return spellOutSpeed(text.replace(/\([^)]*\)/g, ' ').replace(/[^\S\n]+/g, ' ').trim());
}

const N = '(?:\\d+)';
/** The older effect kinds are used only when they say exactly what the card says. */
const EXACT: Partial<Record<ActivatedEffectKind, RegExp>> = {
  REVEAL_UNTIL: /./,
  PUT_CREATURE_FROM_HAND: /./,
  GAIN_KEYWORD_SELF: /^(?:~|it) gains [a-z ]+ until end of turn\.?$/i,
  DAMAGE_CREATURES_COUNT: /^(?:~|it) deals damage equal to the number of creatures you control to (?:target creature|any target)\.?$/i,
  DAMAGE_FIXED: new RegExp(`^(?:~|it) deals ${N} damage to (?:target creature|any target|each opponent)\\.?$`, 'i'),
  ADD_PLUS_ONE_ALL_ARTIFACTS: /^put a \+1\/\+1 counter on each artifact creature you control\.?$/i,
  EXILE_GRAVEYARD_PUMP: /^exile target card from a graveyard\. if it was a creature card, put a \+1\/\+1 counter on ~ and you gain 1 life\.?$/i,
  ADD_PLUS_ONE_SELF: /^put (?:a|two) \+1\/\+1 counters? on ~\.?$/i,
  PUMP_SELF: new RegExp(`^(?:~|it) gets \\+${N}/\\+${N} until end of turn\\.?$`, 'i'),
  DESTROY_TARGET_CREATURE: /^destroy target creature\.?$/i,
  DRAW_CARD: /^draw (?:a card|two cards)\.?$/i,
  GAIN_LIFE: new RegExp(`^you gain ${N} life\\.?$`, 'i'),
  CONNIVE: /^~ connives\.?$/i,
};

function classifyEffect(effectRaw: string): {
  effectKind: ActivatedEffectKind;
  targetMode: ActivatedTargetMode;
  amount: number;
  powerMod?: number;
  toughnessMod?: number;
  keyword?: string;
  shortLabel: string;
} | null {
  const low = effectRaw.toLowerCase();

  if (parseRevealUntil(effectRaw)) {
    const targetMode = /target creature or planeswalker you control/.test(low)
      ? 'OWN_CREATURE_OR_PLANESWALKER'
      : /target creature/.test(low)
        ? 'TARGET_CREATURE'
        : 'NONE';
    return { effectKind: 'REVEAL_UNTIL', targetMode, amount: 1, shortLabel: 'Trocar pela próxima criatura' };
  }

  // 0. Aether Vial
  if (/put a creature card with mana value equal to the number of charge counters/.test(low)) {
    return { effectKind: 'PUT_CREATURE_FROM_HAND', targetMode: 'NONE', amount: 1, shortLabel: 'Pôr Criatura' };
  }
  // 0b. "This creature gains <keyword> until end of turn" (Adanto Vanguard)
  const gains = low.match(
    /^(?:this creature|it) gains (indestructible|flying|trample|lifelink|first strike|double strike|hexproof|haste|vigilance|deathtouch|menace) until end of turn/
  );
  if (gains) {
    const keyword = gains[1].replace(/\b\w/g, (c) => c.toUpperCase());
    return { effectKind: 'GAIN_KEYWORD_SELF', targetMode: 'NONE', amount: 1, keyword, shortLabel: keyword };
  }

  // 1. Damage equal to number of creatures you control (e.g. Stadium Headliner!)
  if (
    low.includes('deals damage equal to the number of creatures you control') ||
    low.includes('damage equal to the number of creatures you control')
  ) {
    const anyTarget = low.includes('any target') || low.includes('target opponent');
    return {
      effectKind: 'DAMAGE_CREATURES_COUNT',
      targetMode: anyTarget ? 'ANY_TARGET' : 'TARGET_CREATURE',
      amount: 1,
      shortLabel: 'Dano = Criaturas',
    };
  }

  // 2. Fixed damage ("deals N damage to target creature / any target / each opponent")
  const dmgMatch = low.match(/deals\s+(\d+)\s+damage/);
  if (dmgMatch) {
    const amount = Number.parseInt(dmgMatch[1], 10) || 1;
    const isEachOpp = low.includes('each opponent') && !low.includes('target');
    const isAny = low.includes('any target') || low.includes('target player') || low.includes('target opponent');
    return {
      effectKind: 'DAMAGE_FIXED',
      targetMode: isEachOpp ? 'NONE' : isAny ? 'ANY_TARGET' : 'TARGET_CREATURE',
      amount,
      shortLabel: `${amount} Dano`,
    };
  }

  // 3. Put a +1/+1 counter on each artifact creature you control (Steel Overseer)
  if (low.includes('+1/+1 counter on each artifact creature')) {
    return {
      effectKind: 'ADD_PLUS_ONE_ALL_ARTIFACTS',
      targetMode: 'NONE',
      amount: 1,
      shortLabel: '+1/+1 Artefatos',
    };
  }

  // 4. Exile from graveyard + +1/+1 counter / gain life (Scavenging Ooze / Ghost Vacuum)
  if (low.includes('exile target card from a graveyard')) {
    return {
      effectKind: 'EXILE_GRAVEYARD_PUMP',
      targetMode: 'NONE',
      amount: 1,
      shortLabel: 'Exilar Cemitério',
    };
  }

  // 5. Put a +1/+1 counter on this creature
  if (low.includes('put a +1/+1 counter on') || low.includes('put two +1/+1 counters on')) {
    const amount = low.includes('two') ? 2 : 1;
    return {
      effectKind: 'ADD_PLUS_ONE_SELF',
      targetMode: 'NONE',
      amount,
      shortLabel: `+${amount}/+${amount} Marcador`,
    };
  }

  // 6. Pump self (+X/+Y until end of turn, e.g. Shivan Dragon, Firebreathing)
  const pumpMatch = low.match(/gets\s+\+(\d+)\/\+(\d+)/);
  if (pumpMatch) {
    const p = Number.parseInt(pumpMatch[1], 10) || 1;
    const t = Number.parseInt(pumpMatch[2], 10) || 0;
    return {
      effectKind: 'PUMP_SELF',
      targetMode: 'NONE',
      amount: p,
      powerMod: p,
      toughnessMod: t,
      shortLabel: `+${p}/+${t}`,
    };
  }

  // 7. Destroy target creature
  if (low.includes('destroy target creature')) {
    return {
      effectKind: 'DESTROY_TARGET_CREATURE',
      targetMode: 'TARGET_CREATURE',
      amount: 1,
      shortLabel: 'Destruir',
    };
  }

  // 8. Draw cards (Spectral Sailor, Clue, etc.)
  if (low.includes('draw a card') || low.includes('draw two cards')) {
    const amount = low.includes('two') ? 2 : 1;
    return {
      effectKind: 'DRAW_CARD',
      targetMode: 'NONE',
      amount,
      shortLabel: `Comprar ${amount}`,
    };
  }

  // 9. Create a creature token
  if (low.includes('create a') && low.includes('token')) {
    return {
      effectKind: 'CREATE_TOKEN',
      targetMode: 'NONE',
      amount: 1,
      shortLabel: 'Criar Ficha',
    };
  }

  // 10. Gain life
  const healMatch = low.match(/gain\s+(\d+)\s+life/);
  if (healMatch) {
    const amount = Number.parseInt(healMatch[1], 10) || 1;
    return {
      effectKind: 'GAIN_LIFE',
      targetMode: 'NONE',
      amount,
      shortLabel: `+${amount} Vida`,
    };
  }

  // 10b. Connive ("connives." — draw 1, discard 1, +1/+1 if nonland discarded)
  if (/\bconnives?\b|trama/i.test(low)) {
    return {
      effectKind: 'CONNIVE',
      targetMode: 'NONE',
      amount: 1,
      shortLabel: 'Connive',
    };
  }

  // 11. Creature-land animation ("becomes a 3/3 ... creature")
  const animMatch = low.match(/becomes a (\d+)\/(\d+)/);
  if (animMatch) {
    const p = Number.parseInt(animMatch[1], 10) || 3;
    const t = Number.parseInt(animMatch[2], 10) || 3;
    return {
      effectKind: 'ANIMATE_SELF',
      targetMode: 'NONE',
      amount: p,
      powerMod: p,
      toughnessMod: t,
      shortLabel: `Animar ${p}/${t}`,
    };
  }

  return null;
}

/**
 * Extracts all executable non-mana, non-loyalty activated abilities from ANY MTG card
 * (both built-in catalog cards and dynamically imported Scryfall cards like Stadium Headliner).
 */
/** Only makes mana and aims at nothing: it never waits on the stack (CR 605.3b). */
export const isManaScript = (ability: ParsedActivatedAbility): boolean =>
  Boolean(ability.script && ability.script.targets.length === 0 && ability.script.ops.length > 0 && ability.script.ops.every((op) => op.op === 'ADD_MANA'));

/** What Morph, Megamorph or Disguise asks for to turn the card up; null when it isn't understood. */
export function faceUpCost(card: CardDef): { kind: 'Morph' | 'Megamorph' | 'Disguise'; text: string; cost: AbilityCost } | null {
  const m = (getDynamicCardOracleText(card.id) ?? '').split('\n//\n')[0].match(/^(morph|megamorph|disguise)(?: |—)([^\n(]+)/im);
  const cost = m && !/\{X\}/i.test(m[2]) ? parseAbilityCost(m[2].trim().replace(/\.$/, '')) : null;
  if (!m || !cost || cost.tap || cost.sacrificeSelf || cost.exileSelf || cost.bounceSelf) return null;
  return { kind: (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as 'Morph', text: m[2].trim(), cost };
}

/** The ways of turning a face-down card up, all of them known only to whoever controls it. */
function turnUpAbilities(cardId: string): ParsedActivatedAbility[] {
  const real = CARDS_BY_ID.get(frontCardId(cardId));
  const cost = real && faceUpCost(real);
  const mana = real?.type === 'CREATURE' ? real.manaCost.split('//')[0].replace(/\{X\}/gi, '').trim() : '';
  const ways: Array<{ cost: AbilityCost; text: string; how: 'MORPH' | 'MEGAMORPH' | 'MANIFEST' }> = [];
  if (cost) ways.push({ cost: cost.cost, text: cost.text, how: cost.kind === 'Megamorph' ? 'MEGAMORPH' : 'MORPH' });
  const plain = mana ? parseAbilityCost(mana) : null;
  if (plain) ways.push({ cost: plain, text: mana, how: 'MANIFEST' });
  return ways.map((way, i) => ({
    id: `${cardId}_act_${i}`,
    costText: way.text,
    effectText: 'Turn this creature face up.',
    shortLabel: `Desvirar ${real!.name}${way.cost.mana ? ` ${way.cost.mana}` : ''}`,
    manaCost: way.cost.mana,
    requiresTap: false,
    requiresSacrificeSelf: false,
    lifeCost: way.cost.life,
    effectKind: 'SCRIPT',
    targetMode: 'NONE',
    amount: 1,
    cost: way.cost,
    script: makeScript([{ op: 'TURN_UP', on: { ref: 'SELF' } }], []),
    turnsUp: way.how,
  }));
}

export function parseCardActivatedAbilities(card: CardDef): ParsedActivatedAbility[] {
  const cached = ABILITY_CACHE.get(card.id);
  if (cached) return cached;

  if (isFaceDown(card.id)) {
    const found = turnUpAbilities(card.id);
    ABILITY_CACHE.set(card.id, found);
    return found;
  }
  const out: ParsedActivatedAbility[] = [];
  const unsupported: Array<{ cost: string; text: string }> = [];

  // Built-in engine rulesId shortcuts first
  if (card.rulesId === 'PAY_R_PLUS_1_0') {
    out.push({
      id: `${card.id}_firebreathe`,
      costText: '{R}',
      effectText: `${card.name} recebe +1/+0 até o fim do turno.`,
      shortLabel: '{R}: +1/+0',
      manaCost: '{R}',
      requiresTap: false,
      requiresSacrificeSelf: false,
      lifeCost: 0,
      effectKind: 'PUMP_SELF',
      targetMode: 'NONE',
      amount: 1,
      powerMod: 1,
      toughnessMod: 0,
    });
  } else if (card.rulesId === 'TAP_PLUS_1_ALL_ARTIFACTS') {
    out.push({
      id: `${card.id}_overseer`,
      costText: '{T}',
      effectText: 'Coloque um marcador +1/+1 em cada criatura artefato que você controla.',
      shortLabel: '{T}: +1/+1 Artefatos',
      manaCost: '',
      requiresTap: true,
      requiresSacrificeSelf: false,
      lifeCost: 0,
      effectKind: 'ADD_PLUS_ONE_ALL_ARTIFACTS',
      targetMode: 'NONE',
      amount: 1,
    });
  } else if (card.rulesId === 'EXILE_GY_GAIN_1_COUNTER') {
    out.push({
      id: `${card.id}_ooze`,
      costText: '{G}',
      effectText: 'Exila uma carta de um cemitério: coloca +1/+1 em Lodo Necrófago e ganha 1 vida.',
      shortLabel: '{G}: +1/+1 & +1 Vida',
      manaCost: '{G}',
      requiresTap: false,
      requiresSacrificeSelf: false,
      lifeCost: 0,
      effectKind: 'EXILE_GRAVEYARD_PUMP',
      targetMode: 'NONE',
      amount: 1,
    });
  }

  // Parse Oracle text lines for ANY Scryfall-imported card (e.g. Stadium Headliner, Ghost Vacuum, Soulstone Sanctuary, etc.)
  // Only the face that is up; the other one is a card of its own. Bullets belong to the line above them.
  const oracle = (getDynamicCardOracleText(card.id)?.split('\n//\n')[0] ?? getCardRulesText(card) ?? '').replace(/\n(?=•)/g, '\u0001');
  // The catalog's own wording is not always official text, so the older reader still covers it.
  const catalogText = !getDynamicCardOracleText(card.id) && !getCanonicalCardData(card.id)?.oracleText;
  if (out.length === 0 && (oracle.includes(':') || /^(?:reconfigure|outlast)\b/im.test(oracle))) {
    // Split on newlines OR sentence boundaries before an activated cost like "{1}{R}, Sacrifice..."
    const normalized = withOutlast(withUnattach(stripReminderText(oracle))).replace(
      /\.\s+(\{[0-9WUBRGCT]+\})/gi,
      '\n$1'
    );
    const lines = normalized
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let idx = 0;
    const stations = readStation(oracle) !== null;
    let stage = 0;
    for (const whole of lines) {
      if (stations) stage = Number(whole.match(STATION_LEVEL)?.[1] ?? stage);
      const printed = stage > 0 ? whole.replace(STATION_LEVEL, '') : whole;
      const gained = chapterAbility(printed);
      const line = gained?.line ?? printed;
      if (isPlaneswalkerLoyaltyLine(line) || isEquipLine(line)) continue;
      // Ignore triggered abilities ("When...", "Whenever...", "At the beginning...")
      if (/^(when|whenever|at the beginning|if )/i.test(line)) continue;

      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0 || colonIdx > 160) continue;

      const costPart = line.slice(0, colonIdx).trim();
      const effectPart = line.slice(colonIdx + 1).replace(/\u0001/g, '\n').trim();
      // Mana from tapping is dealt with by the lands and mana rocks; "Sacrifice a creature: Add {C}{C}" is an ability like any other.
      const freeMana = isPureManaAbility(effectPart) && getDynamicCardRecord(card.id) && (stage > 0 || !/\{T\}/.test(costPart) || /, sacrifice this (?:land|artifact|creature|enchantment)$/i.test(costPart));
      // "{T}: Add {G} for each Elf you control" and mana with strings attached: nobody runs them on a creature yet.
      if (card.type === 'CREATURE' && costPart === '{T}' && isPureManaAbility(effectPart) && getDynamicCardRecord(card.id) && !creatureManaRule(`{T}: ${effectPart.replace(/\.?$/, '.')}`)) {
        unsupported.push({ cost: costPart, text: effectPart });
      }
      if (!effectPart || (isPureManaAbility(effectPart) && !freeMana)) continue;
      // "Enchanted creature has "{T}: ..."" and "Equipped creature has ..." belong to another permanent.
      if (/["“”]/.test(costPart)) continue;

      const exhaust = /^exhaust — /i.test(costPart);
      const outlast = /^outlast — /i.test(costPart);
      const plainCost = nameSourceAsTilde(card, costPart.replace(/^[A-Z][\w' ]+ — (?=\{|[a-z])/i, ''));
      // Used from the hand or the graveyard, never from the battlefield.
      if (OFF_BOARD_COST.test(plainCost) || RETURNS_FROM_GRAVEYARD.test(effectPart)) {
        if (!getZoneAbilities(card).some((a) => a.effectText === effectPart)) unsupported.push({ cost: costPart, text: effectPart });
        continue;
      }
      const { text: effect, discount } = splitDiscount(nameSourceAsTilde(card, effectPart));
      // Its own button on the table (see getTransformActivationCost).
      if (/^transform ~|\btransformed\b/i.test(effect) && (!getDynamicCardRecord(card.id)?.back || /^vorinclex/i.test(card.name))) continue;

      const looksLikeCost = /^(?:\{|sacrifice |pay |discard |tap |remove |exile |put |return )/i.test(plainCost);
      const cost = parseAbilityCost(plainCost);
      // "Activate only if you control three creatures": that number isn't what the ability does.
      const legacy = classifyEffect(effectPart.replace(/\s*Activate (?:this ability )?only [^.]+\.?/gi, ''));
      const level = effect.match(/^Level (\d)$/)?.[1];
      const limits = splitLimits(effect);
      // "Activate only if this creature attacked this turn and only once each turn."
      const boast = /^boast\b/i.test(costPart);
      const boastsOrWaterbends = /^(?:waterbend|power-up|cohort|forecast)\b/i.test(costPart);
      const exact = legacy && limits && EXACT[legacy.effectKind]?.test(limits.text) ? legacy : null;
      const script = level
        ? makeScript([{ op: 'LEVEL', level: Number(level) }], [])
        : !exact && limits ? parseAbilityScript(limits.text, { hasX: /\{X\}/i.test(plainCost), exiledAsCost: aimExileCost(cost, limits.text) }) : null;
      const loose = !exact && !script && legacy && catalogText ? legacy : null;
      const classified = exact ?? (script ? null : loose);

      if (!cost || boastsOrWaterbends || (!script && !classified)) {
        if (looksLikeCost && catalogText === false) unsupported.push({ cost: costPart, text: effectPart });
        continue;
      }

      const costBadge = [
        cost.mana,
        cost.tap ? '{T}' : '',
        cost.sacrificeSelf || cost.sacrifice ? 'Sac' : '',
        cost.life > 0 ? `-${cost.life}HP` : '',
      ]
        .filter(Boolean)
        .join(', ');

      if (discount) DISCOUNTS.set(`${card.id}_act_${idx}`, discount);
      out.push({
        id: `${card.id}_act_${idx++}`,
        costText: costPart,
        effectText: effectPart,
        shortLabel: outlast
          ? `Outlast ${cost.mana}: +1/+1`
          : `${costBadge}: ${classified?.shortLabel ?? (/becomes? (?:an? )?\d+\/\d+[^.]* creature/i.test(effect) ? 'Virar criatura' : 'Habilidade')}`,
        manaCost: cost.mana,
        requiresTap: cost.tap,
        requiresSacrificeSelf: cost.sacrificeSelf || cost.exileSelf,
        lifeCost: cost.life,
        ...(gained ? { chapter: gained.at } : stage > 0 ? { chapter: stage } : {}),
        effectKind: classified?.effectKind ?? 'SCRIPT',
        targetMode: classified?.targetMode ?? (script?.target ? 'SCRIPT_TARGET' : 'NONE'),
        amount: classified?.amount ?? 1,
        powerMod: classified?.powerMod,
        toughnessMod: classified?.toughnessMod,
        keyword: classified?.keyword,
        sorceryOnly: level ? true : limits?.sorcery ?? (/activate only as a sorcery/i.test(effectPart) || undefined),
        ownTurnOnly:
          limits?.ownTurn ??
          (/activate only during your turn|ative apenas durante o seu turno/i.test(effectPart) || undefined),
        oncePerTurn: boast || limits?.oncePerTurn,
        ...(boast ? { boast } : {}),
        ...(outlast ? { outlast } : {}),
        once: exhaust || limits?.once || undefined,
        cost,
        script: script ?? undefined,
        condition: level ? undefined : boast
            ? { is: 'ATTACKED_THIS_TURN' }
            : limits?.condition,
      });
    }
  }

  const prepared = preparedSpell(card);
  if (prepared) out.push(prepared);

  UNSUPPORTED_CACHE.set(card.id, unsupported);
  for (const ab of out) {
    const whole = printedLinePt(card, (en) => en.includes(`${ab.costText}: ${ab.effectText.split('\n')[0]}`));
    const colon = whole?.indexOf(': ') ?? -1;
    if (whole && colon > 0) ab.textPt = whole.slice(colon + 2);
  }
  ABILITY_CACHE.set(card.id, out);
  return out;
}

/** The spell printed on a card with "prepared", as the button that casts a copy of it. */
function preparedSpell(card: CardDef): ParsedActivatedAbility | undefined {
  const record = getDynamicCardRecord(card.id);
  if (isVariant(card.id) || !record || record.back || !hasSpellHalf(record.typeLine) || halfKind(record.typeLine, record.oracleText) !== 'PREPARE') return undefined;
  const half = CARDS_BY_ID.get(card.id + ADVENTURE_SUFFIX);
  const modes = half && getCardScripts(half).spell;
  if (!half || !modes) return undefined;
  const text = getDynamicCardOracleText(half.id) ?? '';
  const script = modes.length === 1 ? modes[0].script : parseAbilityScript(text, { hasX: /\{X\}/i.test(half.manaCost), isSpell: true });
  if (!script) return undefined;
  return {
    id: `${card.id}_prepared`,
    costText: half.manaCost,
    effectText: text,
    textPt: getDynamicCardRecord(half.id)?.textPt,
    shortLabel: `Conjurar ${half.name}`,
    manaCost: half.manaCost,
    requiresTap: false,
    requiresSacrificeSelf: false,
    lifeCost: 0,
    effectKind: 'SCRIPT',
    targetMode: script.target ? 'SCRIPT_TARGET' : 'NONE',
    amount: 1,
    sorceryOnly: half.type === 'SORCERY' || undefined,
    script,
    condition: { is: 'PREPARED' },
    castsCopy: half.id,
  };
}

/** Mark on a cost: {1} less for each legendary creature its player controls. */
/** "This ability costs {1} less to activate for each ...", by the id of the ability. */
export interface AbilityDiscount {
  each: number;
  amount?: ScriptAmount;
  condition?: ScriptCondition;
}
const DISCOUNTS = new Map<string, AbilityDiscount>();
export const abilityDiscount = (abilityId: string): AbilityDiscount | undefined => DISCOUNTS.get(abilityId);

const DISCOUNT_LINE = / ?This ability costs \{(\d+|X)\} less to activate(?: (for each|if|as long as|during) ([^."]+?)|, where X is ([^."]+?))\.(?= |$)/i;

/** Takes the discount out of an effect; the sentence stays, and so nothing reads the ability, when it isn't understood. */
function splitDiscount(effect: string): { text: string; discount?: AbilityDiscount } {
  const m = effect.match(DISCOUNT_LINE);
  if (!m) return { text: effect };
  const x = /x/i.test(m[1]);
  const amount = m[4] ? (x ? readAmount(m[4]) : null) : /each/i.test(m[2]) && !x ? readAmount(`the number of ${m[3]}`) : undefined;
  const condition = m[4] || /each/i.test(m[2]) ? undefined : x ? null : readCondition(/during/i.test(m[2]) ? m[3].replace(/^your turn$/i, "it's your turn") : m[3]);
  // The payment doesn't know which permanent is asking, so nothing about the source itself can count.
  if (amount === null || condition === null || /"SELF"|SOURCE|"TARGET"/.test(JSON.stringify([amount, condition]))) return { text: effect };
  return { text: effect.replace(DISCOUNT_LINE, '').trim(), discount: { each: x ? 1 : Number(m[1]), ...(amount === undefined ? {} : { amount }), ...(condition ? { condition } : {}) } };
}

const OFF_BOARD_COST = /discard (?:this card|~)$|exile (?:this card|~) from your graveyard|return (?:this card|~) from your graveyard/i;
const RETURNS_FROM_GRAVEYARD = /^return (?:this card|~) from your graveyard to /i;

/** Keywords that are abilities of the card while it is in the hand or the graveyard, in plain words. */
const ZONE_KEYWORDS: Array<[RegExp, (m: RegExpMatchArray, card: CardDef) => { cost: string; text: string; label: string }]> = [
  [
    /^transmute ((?:\{[^}]+\})+)/i,
    (m, card) => ({ cost: `${m[1]}, Discard this card`, text: `Search your library for a card with mana value ${card.cmc ?? 0}, reveal it, put it into your hand, then shuffle. Activate only as a sorcery.`, label: 'Transmutar' }),
  ],
  [
    /^reinforce (\d+)—((?:\{[^}]+\})+)/i,
    (m) => ({ cost: `${m[2]}, Discard this card`, text: `Put ${m[1] === '1' ? 'a +1/+1 counter' : `${m[1]} +1/+1 counters`} on target creature.`, label: 'Reforçar criatura' }),
  ],
  [
    /^(basic land|plains|island|swamp|mountain|forest|land|artifact land|[a-z]+)cycling ((?:\{[^}]+\})+)/i,
    (m) => ({ cost: `${m[2]}, Discard this card`, text: `Search your library for a ${m[1]} card, reveal it, put it into your hand, then shuffle.`, label: 'Reciclar por busca' }),
  ],
  [
    /^scavenge ((?:\{[^}]+\})+)/i,
    (m) => ({ cost: `${m[1]}, Exile this card from your graveyard`, text: "Put a number of +1/+1 counters on target creature equal to ~'s power. Activate only as a sorcery.", label: 'Necrofagia' }),
  ],
  [
    /^embalm ((?:\{[^}]+\})+)/i,
    (m) => ({ cost: `${m[1]}, Exile this card from your graveyard`, text: "Create a token that's a copy of ~, except it's a white Zombie in addition to its other types. Activate only as a sorcery.", label: 'Embalsamar' }),
  ],
  [
    /^encore ((?:\{[^}]+\})+)/i,
    (m) => ({ cost: `${m[1]}, Exile this card from your graveyard`, text: "For each opponent, create a token that's a copy of ~, except it has haste. Those tokens attack this turn if able. Sacrifice those tokens at the beginning of the next end step. Activate only as a sorcery.", label: 'Bis' }),
  ],
  [
    /^eternalize(?: |—)(.+?)\.?$/i,
    (m) => ({ cost: `${m[1]}, Exile this card from your graveyard`, text: "Create a token that's a copy of ~, except it's a 4/4 black Zombie in addition to its other types. Activate only as a sorcery.", label: 'Eternizar' }),
  ],
];

/** Abilities used while the card is in the hand (Channel, Bloodrush, Reinforce) or in the graveyard. */
export function getZoneAbilities(card: CardDef): ParsedActivatedAbility[] {
  const cached = ZONE_CACHE.get(card.id);
  if (cached) return cached;
  const out: ParsedActivatedAbility[] = [];
  const oracle = getDynamicCardOracleText(card.id)?.split('\n//\n')[0];
  for (const line of oracle ? stripReminderText(oracle).split('\n').map((l) => l.trim()) : []) {
    const known = ZONE_KEYWORDS.map(([rx, build]) => ({ m: line.match(rx), build })).find(({ m }) => m);
    const at = line.indexOf(':');
    if (!known && (at <= 0 || at > 160 || /^(?:when|whenever|at the beginning|if )/i.test(line) || /["“”]/.test(line.slice(0, at)))) continue;
    const { cost: costText, text, label } = known
      ? known.build(known.m!, card)
      : { cost: line.slice(0, at).trim(), text: line.slice(at + 1).trim(), label: '' };
    const plain = nameSourceAsTilde(card, costText.replace(/^[A-Z][\w' ]+ — ?(?=\{|[A-Za-z])/, '')).replace(/this card/gi, '~');
    const { text: effect, discount } = splitDiscount(nameSourceAsTilde(card, text));
    const returns = RETURNS_FROM_GRAVEYARD.test(effect);
    if (!OFF_BOARD_COST.test(plain) && !returns) continue;
    const fromHand = /discard ~$/i.test(plain);
    const selfCost = fromHand ? 'DISCARD' : /exile ~ from your graveyard/i.test(plain) ? 'EXILE' : undefined;
    const rest = plain
      .split(/, (?:and )?/)
      .filter((part) => !/^(?:discard ~|exile ~ from your graveyard)$/i.test(part.trim()))
      .join(', ');
    const cost = parseAbilityCost(rest || '{0}');
    const limits = splitLimits(effect);
    const script = limits && parseAbilityScript(limits.text, { hasX: /\{X\}/i.test(rest) });
    // Tapping or sacrificing itself makes no sense away from the battlefield: some other wording.
    if (!cost || !script || cost.tap || cost.untap || cost.sacrificeSelf || cost.exileSelf || cost.bounceSelf || cost.removeCounters || cost.addCounters) continue;
    if (limits.oncePerTurn || limits.once || (!selfCost && !returns)) continue;
    if (discount) DISCOUNTS.set(`${card.id}_zone_${out.length}`, discount);
    out.push({
      id: `${card.id}_zone_${out.length}`,
      costText,
      effectText: text,
      shortLabel: label || (fromHand ? 'Da mão' : 'Do cemitério'),
      manaCost: cost.mana,
      requiresTap: false,
      requiresSacrificeSelf: false,
      lifeCost: cost.life,
      effectKind: 'SCRIPT',
      targetMode: script.target ? 'SCRIPT_TARGET' : 'NONE',
      amount: 1,
      sorceryOnly: limits.sorcery,
      ownTurnOnly: limits.ownTurn,
      cost,
      script,
      condition: limits.condition,
      zone: fromHand ? 'HAND' : 'GRAVEYARD',
      selfCost,
    });
  }
  ZONE_CACHE.set(card.id, out);
  return out;
}

/** An ability a copy kept from the card it was before ("except it has this ability"). */
const keptAbility = (id: string | undefined): ParsedActivatedAbility | undefined => {
  const card = CARDS_BY_ID.get(id?.replace(/_act_\d+$/, '') ?? '');
  return card && parseCardActivatedAbilities(card).find((a) => a.id === id);
};

/** The abilities a permanent can use now, with the one it kept when it became a copy. */
export function permanentAbilities(card: CardDef, perm: { copying?: { keeps?: string }; counters?: { charge: number }; silenced?: unknown; isToken?: boolean; manifested?: boolean } & Parameters<typeof grantedCards>[0]): ParsedActivatedAbility[] {
  if (perm.silenced) return [];
  // A copy of a face-down permanent is a plain 2/2; only what was manifested turns up for its mana cost.
  const all = parseCardActivatedAbilities(card).filter((a) => !a.turnsUp || (!perm.isToken && (a.turnsUp !== 'MANIFEST' || perm.manifested)));
  const given = grantedCards(perm).flatMap(parseCardActivatedAbilities);
  const printed = all.some((a) => a.chapter) ? all.filter((a) => (a.chapter ?? 0) <= (perm.counters?.charge ?? 0)) : all;
  const own = given.length > 0 ? [...printed, ...given] : printed;
  const kept = keptAbility(perm.copying?.keeps);
  return kept && !own.some((a) => a.id === kept.id) ? [...own, kept] : own;
}

/** The ability behind an item on the stack, wherever its card was. */
export const findActivatedAbility = (card: CardDef, id: string | undefined): ParsedActivatedAbility | undefined =>
  parseCardActivatedAbilities(card).find((a) => a.id === id) ?? getZoneAbilities(card).find((a) => a.id === id) ?? keptAbility(id);

/** Printed abilities of this card the table can't run yet. */
export function getUnsupportedAbilities(card: CardDef): Array<{ cost: string; text: string }> {
  parseCardActivatedAbilities(card);
  return UNSUPPORTED_CACHE.get(card.id) ?? [];
}

/**
 * Builds a synthetic CardDef with the ability's manaCost so `planSmartAutoTap`
 * can verify affordability and auto-tap lands cleanly!
 */
export function makeAbilityCostCard(ability: ParsedActivatedAbility, x = 0): CardDef {
  const spell = ability.castsCopy ? CARDS_BY_ID.get(ability.castsCopy) : undefined;
  if (spell) return { ...spell, manaCost: spell.manaCost.replace(/\{X\}/gi, x > 0 ? `{${x}}` : '') };
  const colors: ManaColor[] = [];
  for (const raw of ability.manaCost.match(/\{([WUBRG])(?:[/P][WUBRG]?)?\}/gi) ?? []) {
    const c = raw.slice(1, 2).toUpperCase() as ManaColor;
    if (!colors.includes(c)) colors.push(c);
  }
  return {
    // A special action isn't an ability: what taxes abilities leaves it alone.
    id: ability.turnsUp ? `special_${ability.id}` : ability.id,
    name: ability.shortLabel,
    colors: colors.length > 0 ? colors : ['C'],
    manaCost: ability.manaCost.replace(/\{X\}/gi, x > 0 ? `{${x}}` : ''),
    cmc: 0,
    type: 'INSTANT',
    keywords: [],
    rulesId: 'VANILLA_KEYWORDS',
    realBrlRef: 0,
    goldPrice: 0,
    tierCap: 'COMMON',
    regionTag: 'COST',
  };
}

/**
 * Checks if a card has Mobilize N in its Oracle text (e.g. Stadium Headliner: Mobilize 1).
 */
export function getMobilizeCount(card: CardDef): number {
  const oracle = getDynamicCardOracleText(card.id) ?? getCardRulesText(card) ?? '';
  const m = oracle.match(/\bmobilize\s+(\d+)/i);
  if (m) return Number.parseInt(m[1], 10) || 1;
  return 0;
}
