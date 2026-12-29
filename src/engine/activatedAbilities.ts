import type { CardDef, ManaColor } from './types';
import { getCardRulesText } from './cardRules';
import { getDynamicCardOracleText } from './dynamicCards';
import { parseRevealUntil } from './oracleEffects';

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
  | 'REVEAL_UNTIL';

export type ActivatedTargetMode =
  | 'NONE'
  | 'TARGET_CREATURE'
  | 'ANY_TARGET'
  | 'OWN_CREATURE_OR_PLANESWALKER';

export interface ParsedActivatedAbility {
  id: string;
  costText: string;
  effectText: string;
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
  /** "Sacrifice another creature" as part of the cost. */
  sacrificesCreature?: boolean;
  /** "Remove a story counter from this artifact" as part of the cost (kept as charge counters). */
  removesCounter?: boolean;
}

const ABILITY_CACHE = new Map<string, ParsedActivatedAbility[]>();

function isPureManaAbility(effectText: string): boolean {
  const low = effectText.toLowerCase().trim();
  return /^add\s+(\{[wubrgc0-9]+\}|one mana|two mana|three mana|mana of any)/i.test(low);
}

function isPlaneswalkerLoyaltyLine(line: string): boolean {
  return /^[+−-]\d+\s*:|^0\s*:/.test(line.trim());
}

function isEquipLine(line: string): boolean {
  return /^equip\b/i.test(line.trim());
}

function stripReminderText(text: string): string {
  return text.replace(/\([^)]*\)/g, ' ').replace(/[^\S\n]+/g, ' ').trim();
}

function extractManaCostFromCost(costStr: string): string {
  const tokens = costStr.match(/\{([0-9]+|[WUBRGC2](?:\/[WUBRGP])*)\}/gi) ?? [];
  return tokens.map((t) => t.toUpperCase()).join('');
}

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
export function parseCardActivatedAbilities(card: CardDef): ParsedActivatedAbility[] {
  const cached = ABILITY_CACHE.get(card.id);
  if (cached) return cached;

  const out: ParsedActivatedAbility[] = [];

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
  const oracle = getDynamicCardOracleText(card.id) ?? getCardRulesText(card) ?? '';
  if (out.length === 0 && oracle.includes(':')) {
    // Split on newlines OR sentence boundaries before an activated cost like "{1}{R}, Sacrifice..."
    const normalized = stripReminderText(oracle).replace(
      /\.\s+(\{[0-9WUBRGCT]+\})/gi,
      '\n$1'
    );
    const lines = normalized
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let idx = 0;
    for (const line of lines) {
      if (isPlaneswalkerLoyaltyLine(line) || isEquipLine(line)) continue;
      // Ignore triggered abilities ("When...", "Whenever...", "At the beginning...")
      if (/^(when|whenever|at the beginning|if )/i.test(line)) continue;

      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0 || colonIdx > 90) continue;

      const costPart = line.slice(0, colonIdx).trim();
      const effectPart = line.slice(colonIdx + 1).trim();
      if (!effectPart || isPureManaAbility(effectPart)) continue;

      const manaCost = extractManaCostFromCost(costPart);
      const requiresTap = /\{T\}/i.test(costPart);
      const requiresSacrificeSelf = /sacrifice\s+(this|~)/i.test(costPart) ||
        costPart.toLowerCase().includes(`sacrifice ${card.name.toLowerCase()}`);
      const lifeMatch = costPart.match(/pay\s+(\d+)\s+life/i);
      const lifeCost = lifeMatch ? Number.parseInt(lifeMatch[1], 10) || 0 : 0;

      // Sacrificing something else is a cost this parser does not model: never offer it for free.
      const sacrificesCreature = /sacrifice another creature/i.test(costPart);
      if (/sacrifice/i.test(costPart) && !requiresSacrificeSelf && !sacrificesCreature) continue;

      // Must have at least one recognized MTG cost component
      if (!manaCost && !requiresTap && !requiresSacrificeSelf && lifeCost === 0) {
        continue;
      }

      const classified = classifyEffect(effectPart);
      if (!classified) continue;

      const costBadge = [
        manaCost,
        requiresTap ? '{T}' : '',
        requiresSacrificeSelf || sacrificesCreature ? 'Sac' : '',
        lifeCost > 0 ? `-${lifeCost}HP` : '',
      ]
        .filter(Boolean)
        .join(', ');

      out.push({
        id: `${card.id}_act_${idx++}`,
        costText: costPart,
        effectText: effectPart,
        shortLabel: `${costBadge}: ${classified.shortLabel}`,
        manaCost,
        requiresTap,
        requiresSacrificeSelf,
        lifeCost,
        effectKind: classified.effectKind,
        targetMode: classified.targetMode,
        amount: classified.amount,
        powerMod: classified.powerMod,
        toughnessMod: classified.toughnessMod,
        keyword: classified.keyword,
        sorceryOnly: /activate only as a sorcery/i.test(effectPart) || undefined,
        sacrificesCreature: sacrificesCreature || undefined,
        removesCounter: /remove an? \w+ counter from (?:this|~)/i.test(costPart) || undefined,
        ownTurnOnly:
          /activate only during your turn|ative apenas durante o seu turno/i.test(
            effectPart
          ) || undefined,
      });
    }
  }

  ABILITY_CACHE.set(card.id, out);
  return out;
}

/**
 * Builds a synthetic CardDef with the ability's manaCost so `planSmartAutoTap`
 * can verify affordability and auto-tap lands cleanly!
 */
export function makeAbilityCostCard(ability: ParsedActivatedAbility): CardDef {
  const colors: ManaColor[] = [];
  for (const raw of ability.manaCost.match(/\{([WUBRG])(?:[/P][WUBRG]?)?\}/gi) ?? []) {
    const c = raw.slice(1, 2).toUpperCase() as ManaColor;
    if (!colors.includes(c)) colors.push(c);
  }
  return {
    id: ability.id,
    name: ability.shortLabel,
    colors: colors.length > 0 ? colors : ['C'],
    manaCost: ability.manaCost,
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
