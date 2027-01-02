/**
 * Rules a permanent writes for the whole table while it is there: who may cast, what enters tapped,
 * what is exiled instead of going to a graveyard, damage and counters that grow, lands that make other
 * mana, abilities that trigger again. Lines are read whole or not at all; the engine asks the
 * questions exported here.
 */
import { grantedMana, grantedTexts } from './grants';
import { LOSES_ALL, NO_ABILITIES } from './staticText';
import { COLORS, NUMBERS, parseAbilityScript, parseCardFilter, parsePermFilter, readAmount, readCondition, readPrintedShields, type CardFilter, type PermFilter, type ScriptAmount, type ScriptCondition, type ScriptOp } from './abilityScript';
import { CARDS_BY_ID } from './catalog';
import type { Shield } from './preventionText';
import { getCardRulesText } from './cardRules';
import { getCardScripts, nameSourceAsTilde, setTableRuleReader, stripReminder } from './cardScripts';
import { extractCardId } from './duelTypes';
import { getArenaPermanentCardDef, matchesCardFilter, matchesPermFilter, type ArenaDuelState, type ArenaPermanent, type SeatId } from './arenaDuel';
import { amountOf, holds, looseRun, ofChosenType } from './scriptRunner';
import type { CardDef, ManaColor } from './types';

type Who = 'YOU' | 'OPPONENTS' | 'ALL';
export type AgainCause = 'ATTACK' | 'ENTERS' | 'DIES' | 'SPELL';

export type TableRule =
  | { rule: 'NO_CAST'; who: Who; filter?: CardFilter; yourTurn?: boolean; perTurn?: number; sorcery?: boolean; /** Only the player it is attached to. */ cursed?: boolean }
  | { rule: 'SAFE_SPELLS'; filter: CardFilter }
  | { rule: 'NO_ACTIVATE'; filter: PermFilter; yourTurn?: boolean; mana: boolean }
  | { rule: 'NO_ENTER_TRIGGERS'; filter: PermFilter; who: Who }
  | { rule: 'ENTERS'; tapped: boolean; filter: PermFilter }
  | { rule: 'YARD_TO_EXILE'; who: Who; dying?: PermFilter; /** Only what this, or what it is attached to, damaged this turn. */ hurtBy?: 'SELF' | 'ATTACHED'; cards?: CardFilter }
  | { rule: 'NO_LIFE_GAIN' }
  /** Damage prevention, or damage that can't be prevented: see prevention.ts. */
  | { rule: 'SHIELD'; shield: Shield }
  | { rule: 'LIFE_GAIN'; times: number; plus: number }
  | { rule: 'LIFE_LOSS'; times: number }
  | { rule: 'DAMAGE'; by: 'YOU' | 'ANY'; to: 'OPPONENTS' | 'ANY' | 'YOU'; times: number; plus: ScriptAmount; source?: CardFilter; noncombat?: boolean; /** Only what is dealt to the player this Aura is attached to. */ cursed?: boolean }
  | { rule: 'COUNTERS'; times: number; plus: number; only?: 'plusOne' | 'minusOne'; filter: PermFilter; level?: number }
  | { rule: 'MANA'; filter: PermFilter; adds: ManaColor[]; condition?: ScriptCondition; types?: boolean; /** They are lands because of it (Ashaya). */ lands?: boolean }
  /** Creatures whose {T} abilities, or attacks at some player, don't wait a turn (Thousand-Year Elixir). */
  /** "Nonland permanent cards in your graveyard have retrace." */
  | { rule: 'RETRACE'; filter: CardFilter; yourTurn?: boolean }
  /** "If you would create a Clue, Food, or Treasure token, instead create one of each." */
  | { rule: 'ONE_OF_EACH' }
  /** "You don't lose unspent red mana as steps and phases end", or it turns into another color. */
  | { rule: 'KEEP_MANA'; colors: ManaColor[]; everyone?: boolean; into?: ManaColor }
  /** "Creatures with power less than this creature's power can't block creatures you control." */
  | { rule: 'WEAK_BLOCK'; filter?: PermFilter; than: ScriptAmount }
  /** "If you tap a permanent for mana, it produces twice as much of that mana instead." */
  | { rule: 'MANA_TIMES'; filter: PermFilter; times: number }
  /** "Treasures you control have '{T}, Sacrifice this artifact: Add two mana of any one color.'" */
  | { rule: 'TREASURE_MANA'; amount: number; level?: number }
  /** "If a land is tapped for mana, it produces {B} instead of any other type and amount." */
  | { rule: 'MANA_INSTEAD'; filter: PermFilter; adds: ManaColor[]; one?: boolean }
  | { rule: 'AS_IF_HASTE'; filter: PermFilter; to: 'ABILITIES' | 'ATTACK' }
  /** Another price for equipping: "Equipment you control have equip {1}", "you may pay {0} ... the first ... each turn". */
  | { rule: 'EQUIP'; mana: string; filter?: PermFilter; first?: 'TURN' | 'YOUR_TURN' }
  | { rule: 'EQUIP_ANYTIME'; yourTurn?: boolean }
  /** "Vehicles you control have crew 1." */
  | { rule: 'CREW'; power: number }
  /** Birgi: boast works twice a turn. */
  | { rule: 'BOAST_TWICE' }
  | { rule: 'ONLY_MANA'; filter: PermFilter; adds: ManaColor[] }
  /** The card named as this entered: its abilities are locked, or casting it costs more. */
  | { rule: 'NAMED'; lock?: 'ALL' | 'NOT_MANA'; tax?: number }
  /** "Creatures lose all abilities." */
  | { rule: 'MUTE'; filter: PermFilter }
  | { rule: 'YARD_LANDS' }
  /**
   * What happens to tokens as they are made: more of them, others in their place, or something extra
   * (`each`: one extra for every token). `only` is the kind of token it cares about.
   */
  | { rule: 'TOKENS'; who: Who; only?: 'creature' | 'artifact' | 'treasure'; times?: number; swap?: ScriptOp; plus?: ScriptOp; each?: boolean }
  /** Paradox Haze: the player it is attached to has one more upkeep step. */
  | { rule: 'MORE_UPKEEP' }
  /** What a draw becomes; `all` counts the one of the draw step too. */
  | { rule: 'DRAWS'; who: Who; to: 'TWO' | 'MINE' | 'TREASURE'; all?: boolean }
  /** "If you would draw a card while your library has no cards in it, ... instead." */
  | { rule: 'EMPTY_DRAW'; mode: 'WIN' | 'SKIP' | 'COUNTERS'; counters?: number }
  /** "If an opponent would mill one or more cards, they mill twice that many / plus N instead." */
  | { rule: 'MILL'; who: Who; times: number; plus: number }
  /** "Each creature [you control] assigns combat damage equal to its toughness rather than its power." */
  | { rule: 'TOUGHNESS_DAMAGE'; who: Who; biggerOnly?: boolean; selfOnly?: boolean; yourTurn?: boolean }
  /** "Each other Vampire you control enters with an additional +1/+1 counter on it". */
  | { rule: 'ENTERS_MORE'; filter: PermFilter; amount: ScriptAmount; condition?: ScriptCondition }
  /** "Untap ... during each other player's untap step": without a filter, only itself. */
  | { rule: 'UNTAP_TOO'; filter?: PermFilter }
  | { rule: 'AGAIN'; filter?: PermFilter; attached?: boolean; cause?: AgainCause; entering?: PermFilter };

const WUBRG: ManaColor[] = ['W', 'U', 'B', 'R', 'G'];
const BASIC: Record<string, ManaColor> = { plains: 'W', island: 'U', swamp: 'B', mountain: 'R', forest: 'G' };
export const LAND_NAME: Record<string, string> = { W: 'plains', U: 'island', B: 'swamp', R: 'mountain', G: 'forest' };

/** "Artifacts, creatures, and lands your opponents control": only creature types keep their capital. */
function permFilter(raw: string): PermFilter | null {
  const text = raw.trim().replace(/^(?:all|each) /i, '');
  return parsePermFilter(
    text.replace(/^(?:Other|Nontoken|Nonbasic|Basic|Legendary|Creatures?|Artifacts?|Enchantments?|Lands?|Permanents?|Planeswalkers?|Tokens?)\b/, (w) => w.toLowerCase())
  );
}

const DAMAGE_LINE =
  /^if an? (?:(\w+) )?source( you control)? would deal (noncombat )?damage to (an opponent or a permanent an opponent controls|a permanent or player|a player or permanent|an opponent), (?:it|that source) deals (double that damage|triple that damage|that much damage plus (.+?))(?: to that (?:permanent or player|player or permanent))? instead$/i;

/** What one printed line changes for the table; null when it is some other kind of line. */
export function readTableRule(raw: string): TableRule[] | null {
  // "Equipment you control have equip {0} as long as you control three or more artifacts."
  const last = raw.replace(/^[A-Z][\w']* — /, '').match(/^((?:equipment you control have equip) .+?) as long as (.+?)\.?$/i);
  const lead = last ? [raw, last[2], last[1]] : (raw.match(/^as long as (you have max speed), (.+)$/i) ?? raw.match(/^as long as ([^,]+), (you may pay \{0\} rather than pay the equip cost .+)$/i));
  const condition = lead && readCondition(lead[1]);
  const found = condition ? readRule(lead[2]) : null;
  if (!condition || !found) return readRule(raw);
  for (const rule of found) WHEN.set(rule, condition);
  return found;
}

function readRule(raw: string): TableRule[] | null {
  const text = raw.trim().replace(/\.$/, '').replace(/^[A-Z][\w']*(?: [\w']+){0,3} — (?=[A-Z~])/, '');
  let m: RegExpMatchArray | null;

  if ((m = text.match(/^(?:during your turn, )?your opponents can't cast (.*?)spells( during your turn)?( or activate abilities of (.+?))?$/i))) {
    const yourTurn = Boolean(m[2]) || /^during your turn/i.test(text);
    const filter = parseCardFilter(m[1]);
    const locked = m[4] ? permFilter(m[4]) : undefined;
    if (!filter || !yourTurn || locked === null) return null;
    return [
      { rule: 'NO_CAST', who: 'OPPONENTS', filter, yourTurn },
      ...(locked ? [{ rule: 'NO_ACTIVATE' as const, filter: { ...locked, controller: 'OPPONENT' as const }, yourTurn, mana: true }] : []),
    ];
  }
  if ((m = text.match(/^each (player|opponent) can't cast more than (one|two) (.*?)spells? each turn$/i))) {
    const filter = parseCardFilter(m[3]);
    if (!filter || (m[3].trim() && !/^noncreature$/i.test(m[3].trim()))) return null;
    return [{ rule: 'NO_CAST', who: /player/i.test(m[1]) ? 'ALL' : 'OPPONENTS', filter, perTurn: NUMBERS[m[2].toLowerCase()] }];
  }
  if (/^(?:each opponent|your opponents) can cast spells only any time they could cast a sorcery$/i.test(text)) return [{ rule: 'NO_CAST', who: 'OPPONENTS', sorcery: true }];
  if ((m = text.match(/^you can't cast (.+?) spells$/i))) {
    const filter = parseCardFilter(m[1]);
    return filter && [{ rule: 'NO_CAST', who: 'YOU', filter }];
  }
  if ((m = text.match(/^(.+?) ?spells( with .+?)? can't be cast$/i))) {
    const filter = parseCardFilter(`${m[1]}${m[2] ?? ''}`);
    return filter && [{ rule: 'NO_CAST', who: 'ALL', filter }];
  }
  if ((m = text.match(/^(.*?)spells you control can't be countered$/i))) {
    const filter = parseCardFilter(m[1]);
    return filter && [{ rule: 'SAFE_SPELLS', filter }];
  }
  if ((m = text.match(/^activated abilities of sources with the chosen name can't be activated( unless they're mana abilities)?$/i))) return [{ rule: 'NAMED', lock: m[1] ? 'NOT_MANA' : 'ALL' }];
  if ((m = text.match(/^spells with the chosen name cost \{(\d+)\} more to cast$/i))) return [{ rule: 'NAMED', tax: Number(m[1]) }];
  if (/^spells with the chosen name /i.test(text)) return null;
  if ((m = text.match(/^((?:all )?creatures(?: your opponents control)?) lose all abilities$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'MUTE', filter }];
  }
  if ((m = text.match(/^activated abilities of (.+?) can't be activated( unless they're mana abilities)?$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'NO_ACTIVATE', filter, mana: !m[2] }];
  }
  if ((m = text.match(/^(.+?) entering(?: the battlefield)? don't cause abilities (of permanents your opponents control )?to trigger$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'NO_ENTER_TRIGGERS', filter, who: m[2] ? 'OPPONENTS' : 'ALL' }];
  }
  if ((m = text.match(/^((?!~|it\b|this\b).+?) enter(?: the battlefield)? (tapped|untapped)$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'ENTERS', tapped: /^tapped$/i.test(m[2]), filter }];
  }
  if ((m = text.match(/^if a card(?: or token)? would be put into (a|an opponent's) graveyard from anywhere, exile (?:it|that card) instead$/i))) {
    return [{ rule: 'YARD_TO_EXILE', who: /^a$/i.test(m[1]) ? 'ALL' : 'OPPONENTS' }];
  }
  if ((m = text.match(/^if an? (.+?) card would be put into (a|an opponent's) graveyard from anywhere, exile it instead$/i))) {
    const cards = parseCardFilter(m[1]);
    return cards && [{ rule: 'YARD_TO_EXILE', who: /^a$/i.test(m[2]) ? 'ALL' : 'OPPONENTS', cards }];
  }
  if ((m = text.match(/^if a creature dealt damage by (~|enchanted creature|equipped creature) this turn would die, exile it instead$/i))) {
    return [{ rule: 'YARD_TO_EXILE', who: 'ALL', dying: { types: ['creature'], subtypes: [] }, hurtBy: m[1] === '~' ? 'SELF' : 'ATTACHED' }];
  }
  if ((m = text.match(/^if (?:a|an|another) ((?:nontoken )?creature(?: an opponent controls)?|[A-Z][a-z]+ you control) would die, exile it instead$/i))) {
    const dying = permFilter(m[1]);
    return dying && [{ rule: 'YARD_TO_EXILE', who: 'ALL', dying }];
  }
  const shields = readPrintedShields(text);
  if (shields) return shields.map((shield) => ({ rule: 'SHIELD' as const, shield }));
  if ((m = text.match(/^(?:as long as (.+?), )?(each .+? you control) enters with an additional \+1\/\+1 counter on it(?: for each (.+?) you already control)?$/i))) {
    const filter = permFilter(m[2]);
    const condition = m[1] ? readCondition(m[1]) : undefined;
    // The one entering is already on the table when this is counted.
    const amount = m[3] ? readAmount(`the number of other ${m[3]}s you control`) : 1;
    return filter && condition !== null && amount !== null ? [{ rule: 'ENTERS_MORE', filter, amount, ...(condition ? { condition } : {}) }] : null;
  }
  if (!/^solved\b/i.test(raw.trim()) && (m = text.match(/^if one or more (?:(creature|artifact) )?tokens would be created( under your control)?, (?:(twice|three times) that many of those tokens are created instead|that many (.+?) tokens(.*?) are created instead|those tokens plus (that many |an additional |an? )(.+?) tokens? ?(with [a-z ,]+)?(?: )?are created instead)$/i))) {
    const base = { rule: 'TOKENS' as const, who: m[2] ? ('YOU' as const) : ('ALL' as const), ...(m[1] ? { only: m[1].toLowerCase() as 'creature' | 'artifact' } : {}) };
    if (m[3]) return [{ ...base, times: /twice/i.test(m[3]) ? 2 : 3 }];
    const op = parseAbilityScript(m[4] ? `Create a ${m[4]} token${m[5]}.` : `Create a ${m[7]} token${m[8] ? ` ${m[8].trim()}` : ''}.`)?.ops[0];
    if (op?.op !== 'TOKEN' && op?.op !== 'ARTIFACT_TOKEN') return null;
    return [m[4] ? { ...base, swap: op } : { ...base, plus: op, ...(/that many/i.test(m[6]) ? { each: true } : {}) }];
  }
  if (/^if (?:an effect|you) would create one or more tokens(?: under your control)?, (?:it creates|instead create) twice that many(?: of those)? tokens instead$/i.test(text)) return [{ rule: 'TOKENS', who: 'YOU', times: 2 }];
  if (/^if you would create one or more treasure tokens, instead create those tokens plus an additional treasure token$/i.test(text)) {
    const plus = parseAbilityScript('Create a Treasure token.')?.ops[0];
    if (plus) return [{ rule: 'TOKENS', who: 'YOU', only: 'treasure', plus }];
  }
  if ((m = text.match(/^if you would draw a card( except the first one you draw in each of your draw steps)?, draw two cards instead$/i))) return [{ rule: 'DRAWS', who: 'YOU', to: 'TWO', ...(m[1] ? {} : { all: true }) }];
  if ((m = text.match(/^if an opponent would draw a card except the first one they draw in each of their draw steps, instead (you create a treasure token|that player skips that draw and you draw a card)$/i))) return [{ rule: 'DRAWS', who: 'OPPONENTS', to: /treasure/i.test(m[1]) ? 'TREASURE' : 'MINE' }];
  if (/^if you would draw a card while your library has no cards in it, you win the game instead$/i.test(text)) return [{ rule: 'EMPTY_DRAW', mode: 'WIN' }];
  if (/^if you would draw a card while your library has no cards in it, skip that draw instead$/i.test(text)) return [{ rule: 'EMPTY_DRAW', mode: 'SKIP' }];
  if ((m = text.match(/^if you would draw a card while your library has no cards in it, instead put (\w+) \+1\/\+1 counters? on ~$/i)) && NUMBERS[m[1].toLowerCase()]) {
    return [{ rule: 'EMPTY_DRAW', mode: 'COUNTERS', counters: NUMBERS[m[1].toLowerCase()] }];
  }
  if ((m = text.match(/^if an opponent would mill one or more cards, they mill (?:(twice) that many cards|that many cards plus (\w+)) instead$/i))) {
    const plus = m[2] ? (NUMBERS[m[2].toLowerCase()] ?? Number(m[2])) : 0;
    if (m[2] && !(plus > 0)) return null;
    return [{ rule: 'MILL', who: 'OPPONENTS', times: m[1] ? 2 : 1, plus }];
  }
  if (/^each creature you control assigns combat damage equal to its toughness rather than its power$/i.test(text)) {
    return [{ rule: 'TOUGHNESS_DAMAGE', who: 'YOU' }];
  }
  if (/^(during your turn, )?each creature assigns combat damage equal to its toughness rather than its power$/i.test(text)) {
    return [{ rule: 'TOUGHNESS_DAMAGE', who: 'ALL', ...(/^during your turn/i.test(text) ? { yourTurn: true } : {}) }];
  }
  if (/^each creature you control with toughness greater than its power assigns combat damage equal to its toughness rather than its power$/i.test(text)) {
    return [{ rule: 'TOUGHNESS_DAMAGE', who: 'YOU', biggerOnly: true }];
  }
  if (/^~ assigns combat damage equal to its toughness rather than its power$/i.test(text)) {
    return [{ rule: 'TOUGHNESS_DAMAGE', who: 'YOU', selfOnly: true }];
  }
  if ((m = text.match(/^untap (~|(?:all|each) .+? you control) during each other player's untap step$/i))) {
    if (m[1] === '~') return [{ rule: 'UNTAP_TOO' }];
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'UNTAP_TOO', filter }];
  }
  if (/^players can't gain life$/i.test(text)) return [{ rule: 'NO_LIFE_GAIN' }];
  if ((m = text.match(/^if you would gain life, you gain (twice that much life|that much life plus (\d+)) instead$/i))) return [{ rule: 'LIFE_GAIN', times: m[2] ? 1 : 2, plus: Number(m[2] ?? 0) }];
  if (/^if an opponent would lose life during your turn, they lose twice that much life instead$/i.test(text)) return [{ rule: 'LIFE_LOSS', times: 2 }];
  if ((m = text.match(DAMAGE_LINE))) {
    const source = m[1] ? parseCardFilter(m[1]) : undefined;
    const plus = m[6] ? readAmount(m[6].replace(/^an amount of damage equal to /i, '')) : 0;
    if (source === null || plus === null) return null;
    return [{
      rule: 'DAMAGE',
      by: m[2] ? 'YOU' : 'ANY',
      to: /opponent/i.test(m[4]) ? 'OPPONENTS' : 'ANY',
      times: /^double/i.test(m[5]) ? 2 : /^triple/i.test(m[5]) ? 3 : 1,
      plus,
      ...(source ? { source } : {}),
      ...(m[3] ? { noncombat: true } : {}),
    }];
  }
  if (/^if a source would deal damage to enchanted player, it deals double that damage to that player instead$/i.test(text)) return [{ rule: 'DAMAGE', by: 'ANY', to: 'ANY', times: 2, plus: 0, cursed: true }];
  if (/^at the beginning of enchanted player's first upkeep each turn, that player gets an additional upkeep step after this step$/i.test(text)) return [{ rule: 'MORE_UPKEEP' }];
  if (/^if a source would deal damage to you or a permanent you control, prevent half that damage, rounded up$/i.test(text)) return [{ rule: 'DAMAGE', by: 'ANY', to: 'YOU', times: 0.5, plus: 0 }];
  if (/^if a source would deal damage to a permanent or player, it deals half that damage, rounded down, to that permanent or player instead$/i.test(text)) return [{ rule: 'DAMAGE', by: 'ANY', to: 'ANY', times: 0.5, plus: 0 }];
  if ((m = text.match(/^if one or more \+1\/\+1 counters would be put on (?:an?|(another)) (.+?), (?:(that many plus one)|twice that many)(?: \+1\/\+1 counters)? are put on (?:it|that \w+) instead$/i))) {
    const [other] = m.splice(1, 1);
    const plain = permFilter(m[1]);
    const filter = plain && (other ? { ...plain, other: true } : plain);
    return filter && [{ rule: 'COUNTERS', times: m[2] ? 1 : 2, plus: m[2] ? 1 : 0, only: 'plusOne', filter }];
  }
  if ((m = text.match(/^(.+?) can't have -1\/-1 counters put on them$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'COUNTERS', times: 0, plus: 0, only: 'minusOne', filter }];
  }
  if (/^if (?:an effect|you) would put one or more counters on (?:a permanent you control|a permanent or player), (?:it puts|put) twice that many(?: of (?:those|each of those kinds of) counters)? on that permanent(?: or player)? instead$/i.test(text)) {
    return [{ rule: 'COUNTERS', times: 2, plus: 0, filter: { types: [], subtypes: [], controller: 'YOU' } }];
  }
  if ((m = text.match(/^(?:as long as (.+?), )?(.+?) (?:has|have) "\{T\}: Add (one mana of any color|\{[WUBRGC]\}(?:(?:,? or |, )\{[WUBRGC]\})*)\.?"$/i))) {
    const filter = permFilter(m[2]);
    const condition = m[1] ? readCondition(m[1]) : undefined;
    if (!filter || condition === null || /\b(?:enchanted|equipped|target)\b|^(?:~|it)$/i.test(m[2])) return null;
    const adds = /any color/i.test(m[3]) ? WUBRG : [...m[3].matchAll(/\{(.)\}/g)].map((x) => x[1].toUpperCase() as ManaColor);
    return [{ rule: 'MANA', filter, adds, ...(condition ? { condition } : {}) }];
  }
  if ((m = text.match(/^(during your turn, )?(.+?) cards in your graveyard have retrace$/i))) {
    const filter = parseCardFilter(m[2]);
    return filter && [{ rule: 'RETRACE', filter, ...(m[1] ? { yourTurn: true } : {}) }];
  }
  if (/^if you would create a clue, food, or treasure token, instead create one of each$/i.test(text)) return [{ rule: 'ONE_OF_EACH' }];
  if ((m = text.match(/^(you|players) don't lose unspent (?:(white|blue|black|red|green) )?mana as steps and phases end$/i))) {
    return [{ rule: 'KEEP_MANA', colors: m[2] ? [COLORS[m[2].toLowerCase()]] : [...WUBRG, 'C'], ...(/players/i.test(m[1]) ? { everyone: true } : {}) }];
  }
  if ((m = text.match(/^if you would lose unspent mana, that mana becomes (white|blue|black|red|green|colorless) instead$/i))) return [{ rule: 'KEEP_MANA', colors: [...WUBRG, 'C'], into: COLORS[m[1].toLowerCase()] ?? 'C' }];
  if ((m = text.match(/^creatures with power less than (~'s power|the number of .+?) can't block (~|creatures you control)$/i))) {
    const than = readAmount(m[1]);
    const filter = m[2] === '~' ? undefined : permFilter(m[2]);
    return than === null || filter === null ? null : [{ rule: 'WEAK_BLOCK', than, ...(filter ? { filter } : {}) }];
  }
  if ((m = text.match(/^if you tap an? (.+?) for mana, it produces (twice|three times) as much of that mana instead$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'MANA_TIMES', filter, times: /twice/i.test(m[2]) ? 2 : 3 }];
  }
  if (/^treasures you control have "\{T\}, sacrifice (?:~|this artifact|this token): add two mana of any one color\."$/i.test(text)) {
    return [{ rule: 'TREASURE_MANA', amount: 2 }];
  }
  if ((m = text.match(/^if an? (.+?) (?:you control )?is tapped for mana, it produces (\{[WUBRG]\}|colorless mana|mana of a color of your choice) instead of any other type( and amount)?$/i))) {
    const filter = permFilter(`${m[1]}${/ you control is tapped/i.test(text) ? ' you control' : ''}`);
    return filter && [{ rule: 'MANA_INSTEAD', filter, adds: /your choice/i.test(m[2]) ? WUBRG : [/colorless/i.test(m[2]) ? 'C' : (m[2][1].toUpperCase() as ManaColor)], ...(m[3] ? { one: true } : {}) }];
  }
  if ((m = text.match(/^nonbasic lands are (Plains|Islands|Swamps|Mountains|Forests)$/i))) {
    return [{ rule: 'ONLY_MANA', filter: { types: ['land'], subtypes: [], nonbasic: true }, adds: [BASIC[m[1].toLowerCase().replace(/(?<!plain)s$/, '')]] }];
  }
  if ((m = text.match(/^each land( you control)? is an? (Plains|Island|Swamp|Mountain|Forest) in addition to its other(?: land)? types$/i))) {
    return [{ rule: 'MANA', types: true, filter: { types: ['land'], subtypes: [], ...(m[1] ? { controller: 'YOU' as const } : {}) }, adds: [BASIC[m[2].toLowerCase()]] }];
  }
  if ((m = text.match(/^(nontoken creatures you control) are (Plains|Island|Swamp|Mountain|Forest) lands in addition to their other types$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'MANA', types: true, lands: true, filter, adds: [BASIC[m[2].toLowerCase()]] }];
  }
  if ((m = text.match(/^you may activate abilities of ((?:other )?creatures you control) as though those creatures had haste$/i))) {
    const filter = permFilter(m[1]);
    return filter && [{ rule: 'AS_IF_HASTE', filter, to: 'ABILITIES' }];
  }
  if (/^all creatures can attack your opponents and planeswalkers your opponents control as though those creatures had haste$/i.test(text)) return [{ rule: 'AS_IF_HASTE', filter: { types: ['creature'], subtypes: [] }, to: 'ATTACK' }];
  if ((m = text.match(/^equipment you control have equip (?:([A-Z]\w+) )?((?:\{[^}]+\})+)$/i))) {
    const filter = m[1] ? permFilter(m[1]) : undefined;
    return filter === null ? null : [{ rule: 'EQUIP', mana: m[2], ...(filter ? { filter } : {}) }];
  }
  if ((m = text.match(/^you may pay \{0\} rather than pay the equip cost of the first equip ability you activate (each turn|during each of your turns)$/i))) return [{ rule: 'EQUIP', mana: '', first: /each turn/i.test(m[1]) ? 'TURN' : 'YOUR_TURN' }];
  if ((m = text.match(/^(during your turn, )?you may activate equip abilities any time you could cast an instant$/i))) return [{ rule: 'EQUIP_ANYTIME', ...(m[1] ? { yourTurn: true } : {}) }];
  if ((m = text.match(/^vehicles you control have crew (\d+)$/i))) return [{ rule: 'CREW', power: Number(m[1]) }];
  if (/^creatures you control can boast twice during each of your turns rather than once$/i.test(text)) return [{ rule: 'BOAST_TWICE' }];
  if (/^your opponents can't cast spells of the chosen color$/i.test(text)) return [{ rule: 'NO_CAST', who: 'OPPONENTS', filter: { types: [], subtypes: [], chosenColor: true } }];
  if (/^enchanted player can't cast more than one spell each turn$/i.test(text)) return [{ rule: 'NO_CAST', who: 'ALL', perTurn: 1, cursed: true }];
  if (/^lands you control are every basic land type in addition to their other(?: land)? types$/i.test(text)) {
    return [{ rule: 'MANA', types: true, filter: { types: ['land'], subtypes: [], controller: 'YOU' }, adds: WUBRG }];
  }
  if (/^you may play lands from your graveyard$/i.test(text)) return [{ rule: 'YARD_LANDS' }];
  if ((m = text.match(/^if a triggered ability of (.+?) triggers, (?:that ability|it) triggers an additional time$/i))) {
    if (/^equipped creature$/i.test(m[1])) return [{ rule: 'AGAIN', attached: true }];
    const filter = permFilter(m[1].replace(/^(?:an?) /i, '').replace(/ or (?:an?|another) /i, ' or ').replace(/ you control (of the chosen type|with .+)$/i, ' $1 you control'));
    return filter && [{ rule: 'AGAIN', filter: { ...filter, controller: 'YOU' } }];
  }
  if ((m = text.match(/^if (?:an?) (.+?) (entering(?: the battlefield)?|attacking|dying) causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time$/i))) {
    const entering = permFilter(m[1]);
    if (!entering) return null;
    const cause: AgainCause = /^enter/i.test(m[2]) ? 'ENTERS' : /^attack/i.test(m[2]) ? 'ATTACK' : 'DIES';
    return [{ rule: 'AGAIN', cause, entering }];
  }
  if (/^if you casting or copying an instant or sorcery spell causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time$/i.test(text)) return [{ rule: 'AGAIN', cause: 'SPELL' }];
  return null;
}

const RULES = new Map<string, TableRule[]>();
/** Conditions of the rules that have one of their own. */
const WHEN = new WeakMap<TableRule, ScriptCondition>();

const NONE: TableRule[] = [];

/** Every rule printed on a card, read once. */
export function getTableRules(card: CardDef): TableRule[] {
  const known = RULES.get(card.id);
  if (known) return known;
  let level = 1;
  const out: TableRule[] = [];
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') {
    for (const line of (getCardRulesText(card) ?? '').split('\n//\n')[0].split('\n')) {
      level = Number(line.match(/^(?:\{[^}]+\})+: Level (\d)/)?.[1] ?? level);
      // "• Mardu — ...": one side of a Siege, only while that side is the one chosen.
      const side = line.match(/^• ([A-Z]\w+) — (.+)$/);
      const found = readTableRule(nameSourceAsTilde(card, stripReminder(side ? side[2] : line)));
      if (side) for (const rule of found ?? []) WHEN.set(rule, { is: 'CHOSE', kind: side[1].toLowerCase() });
      // A Class shows what it does only from that level on.
      if (found) out.push(...(level > 1 ? found.flatMap((r) => (r.rule === 'COUNTERS' || r.rule === 'TREASURE_MANA' ? [{ ...r, level }] : [])) : found));
    }
  }
  RULES.set(card.id, out.length > 0 ? out : NONE);
  return RULES.get(card.id)!;
}

interface Live<R extends TableRule = TableRule> {
  seatId: SeatId;
  perm: ArenaPermanent;
  rule: R;
  /** "As long as you have max speed": the rule only works while this is true. */
  when?: ScriptCondition;
}

const HELD = new WeakMap<ReadonlyArray<ArenaPermanent>, Live[]>();

function heldBy(seatId: SeatId, battlefield: ArenaPermanent[]): Live[] {
  const known = HELD.get(battlefield);
  if (known) return known;
  const out: Live[] = [];
  for (const perm of battlefield) {
    const card = getArenaPermanentCardDef(perm);
    if (!card || perm.silenced) continue;
    for (const rule of getTableRules(card)) out.push({ seatId, perm, rule, ...(WHEN.has(rule) ? { when: WHEN.get(rule) } : {}) });
  }
  HELD.set(battlefield, out);
  return out;
}

function live<K extends TableRule['rule']>(state: ArenaDuelState, kind: K): Array<Live<Extract<TableRule, { rule: K }>>> {
  if (state.rulesMode !== 'OFFICIAL_MTG') return [];
  const out: Live[] = [];
  for (const sid of state.seatOrder) {
    if (state.seats[sid].eliminated) continue;
    for (const one of heldBy(sid, state.seats[sid].battlefield)) if (one.rule.rule === kind && (!one.when || holds(state, looseRun(sid, extractCardId(one.perm.cardId), one.perm.instanceId), one.when))) out.push(one);
  }
  return out as Array<Live<Extract<TableRule, { rule: K }>>>;
}

const enemies = (state: ArenaDuelState, a: SeatId, b: SeatId) => state.seats[a].teamId !== state.seats[b].teamId;
const reaches = (state: ArenaDuelState, who: Who, holder: SeatId, other: SeatId) => who === 'ALL' || (who === 'YOU' ? holder === other : enemies(state, holder, other));
const nameOf = (perm: ArenaPermanent) => perm.tokenName ?? getArenaPermanentCardDef(perm)?.name ?? 'Uma carta';

/** Why this seat can't cast the card now, in the words shown to the player; null when it can. */
export function tableCastBlock(state: ArenaDuelState, seatId: SeatId, card: CardDef): string | null {
  if (state.turnFlags.lastSpellOf?.includes(seatId)) return 'Você não pode conjurar mais mágicas neste turno.';
  if (getCardScripts(card).enchantYard && !state.seatOrder.some((sid) => state.seats[sid].graveyard.some((id) => matchesCardFilter(id, { types: ['creature'], subtypes: [] })))) return `${card.name}: não há card de criatura em nenhum cemitério.`;
  for (const { seatId: holder, perm, rule } of live(state, 'NO_CAST')) {
    if (!reaches(state, rule.who, holder, seatId) || (rule.cursed && perm.chosenSeat !== seatId)) continue;
    if (rule.yourTurn && state.activeSeatId !== holder) continue;
    if (rule.filter && !matchesCardFilter(card.id, ofChosenType(rule.filter, perm))) continue;
    if (rule.sorcery) {
      const main = state.activeSeatId === seatId && state.stack.length === 0 && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
      if (!main) return `${nameOf(perm)}: você só conjura no seu turno, fora do combate e com a pilha vazia.`;
      continue;
    }
    if (rule.perTurn) {
      const all = state.turnFlags.spellsCastBySeat?.[seatId] ?? 0;
      const cast = rule.filter?.noncreature ? all - (state.turnFlags.creatureSpellsBySeat?.[seatId] ?? 0) : all;
      if (cast >= rule.perTurn) return `${nameOf(perm)}: ${rule.perTurn === 1 ? 'só uma mágica' : `só ${rule.perTurn} mágicas`}${rule.filter?.noncreature ? ' que não seja criatura' : ''} por turno.`;
      continue;
    }
    return rule.yourTurn ? `${nameOf(perm)}: você não pode conjurar no turno deste oponente.` : `${nameOf(perm)}: esta mágica não pode ser conjurada.`;
  }
  return null;
}

/** "Creature spells you control can't be countered." */
export const isSpellSafe = (state: ArenaDuelState, controller: SeatId, cardId: string): boolean =>
  live(state, 'SAFE_SPELLS').some(({ seatId, perm, rule }) => seatId === controller && matchesCardFilter(cardId, ofChosenType(rule.filter, perm)));

/** Why an activated ability of this permanent can't be used; mana abilities follow their own part of the rule. */
export function tableAbilityBlock(state: ArenaDuelState, perm: ArenaPermanent, mana = false): string | null {
  for (const { seatId, perm: holder, rule } of live(state, 'NO_ACTIVATE')) {
    if (mana && !rule.mana) continue;
    if (rule.yourTurn && state.activeSeatId !== seatId) continue;
    if (matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId)) return `${nameOf(holder)}: esta habilidade não pode ser ativada.`;
  }
  if (Object.values(perm.attachedGrants ?? {}).some((g) => g.keywords.includes(NO_ABILITIES))) return 'As habilidades desta carta não podem ser ativadas.';
  const own = extractCardId(perm.cardId);
  for (const { perm: holder, rule } of live(state, 'NAMED')) {
    if (rule.lock && holder.chosenName === own && !(mana && rule.lock === 'NOT_MANA')) return `${nameOf(holder)}: as habilidades de ${nameOf(perm)} não podem ser ativadas.`;
  }
  // A land that is only a Mountain has nothing else to use.
  const only = mana ? undefined : onlyType(state, perm);
  return only ? `${nameOf(only.perm)}: este terreno só faz mana.` : null;
}

/** Extra mana for a card named by Disruptor Flute and the like. */
export const namedTax = (state: ArenaDuelState, cardId: string): number =>
  live(state, 'NAMED').reduce((sum, { perm, rule }) => sum + (rule.tax && perm.chosenName === cardId ? rule.tax : 0), 0);

/** What takes away the abilities of this permanent. */
export const mutedBy = (state: ArenaDuelState, perm: ArenaPermanent): string[] =>
  [
    ...live(state, 'MUTE').filter(({ seatId, perm: holder, rule }) => matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId)).map(({ perm: holder }) => holder.instanceId),
    // An Aura that takes them away: its mark is among what the permanent has been given.
    ...state.seatOrder.flatMap((sid) => state.seats[sid].battlefield).filter((aura) => aura.attachedToPermId === perm.instanceId && !aura.silenced && Object.entries(perm.attachedGrants ?? {}).some(([key, g]) => key.includes(aura.instanceId) && g.keywords.includes(LOSES_ALL))).map((aura) => aura.instanceId),
  ];

/** Whether `entered` makes the abilities of `holder` trigger. */
export const entersSilently = (state: ArenaDuelState, holder: SeatId, entered: ArenaPermanent): boolean =>
  live(state, 'NO_ENTER_TRIGGERS').some(({ seatId, perm, rule }) => reaches(state, rule.who, seatId, holder) && matchesPermFilter(state, seatId, entered, rule.filter, perm.instanceId));

/** Tapped or untapped by a rule of the table as it enters; undefined when none is about it. */
export function entersAs(state: ArenaDuelState, entering: ArenaPermanent): 'TAPPED' | 'UNTAPPED' | undefined {
  const found = live(state, 'ENTERS').filter(({ seatId, perm, rule }) => perm.instanceId !== entering.instanceId && matchesPermFilter(state, seatId, entering, { ...rule.filter, tapped: undefined }, perm.instanceId));
  return found.length === 0 ? undefined : found.some(({ rule }) => rule.tapped) ? 'TAPPED' : 'UNTAPPED';
}

/** +1/+1 counters a permanent enters with because of others. */
export const entersWithMore = (state: ArenaDuelState, entering: ArenaPermanent): number =>
  live(state, 'ENTERS_MORE').reduce((sum, { seatId, perm, rule }) => {
    if (perm.instanceId === entering.instanceId || !matchesPermFilter(state, seatId, entering, rule.filter, perm.instanceId)) return sum;
    const run = looseRun(seatId, extractCardId(perm.cardId), perm.instanceId);
    return rule.condition && !holds(state, run, rule.condition) ? sum : sum + Math.max(0, typeof rule.amount === 'number' ? rule.amount : amountOf(state, { ...run, permId: entering.instanceId }, rule.amount));
  }, 0);

/** Upkeep steps this player has beyond the first. */
export const moreUpkeeps = (state: ArenaDuelState, seatId: SeatId): number => live(state, 'MORE_UPKEEP').filter(({ perm }) => perm.chosenSeat === seatId).length;

/** Rules about the tokens a player creates. */
export const tokenRules = (state: ArenaDuelState, seatId: SeatId) =>
  live(state, 'TOKENS')
    .filter(({ seatId: holder, rule }) => reaches(state, rule.who, holder, seatId))
    .map(({ rule }) => rule);

/** Who else has a say when this player draws; `firstOfStep` is the draw of the draw step. */
export const drawRules = (state: ArenaDuelState, seatId: SeatId, firstOfStep: boolean) =>
  live(state, 'DRAWS').filter(({ seatId: holder, rule }) => reaches(state, rule.who, holder, seatId) && (!firstOfStep || rule.all));

/** Replacement effect when `seatId` would draw from an empty library (CR 616.1: player picks best, WIN > COUNTERS > SKIP). */
export const emptyDrawRule = (state: ArenaDuelState, seatId: SeatId) => {
  const rank = { WIN: 3, COUNTERS: 2, SKIP: 1 } as const;
  return live(state, 'EMPTY_DRAW')
    .filter((l) => l.seatId === seatId)
    .sort((a, b) => rank[b.rule.mode] - rank[a.rule.mode])[0];
};

/** How many cards `seatId` actually mills (CR 616.1: affected player picks order, so multiply before adding to mill less). */
export function millAmount(state: ArenaDuelState, seatId: SeatId, base: number): number {
  if (base <= 0) return 0;
  const rules = live(state, 'MILL').filter(({ seatId: holder, rule }) => reaches(state, rule.who, holder, seatId));
  const mult = rules.reduce((n, { rule }) => n * rule.times, 1);
  const add = rules.reduce((n, { rule }) => n + rule.plus, 0);
  return base * mult + add;
}

/** Whether `perm` assigns combat damage equal to its toughness rather than its power (Doran, Huatli, Assault Formation). */
export const usesToughnessForCombat = (state: ArenaDuelState, perm: ArenaPermanent, power: number, toughness: number): boolean =>
  live(state, 'TOUGHNESS_DAMAGE').some(
    ({ seatId: holder, perm: source, rule }) =>
      (!rule.yourTurn || state.activeSeatId === holder) &&
      (rule.selfOnly ? source.instanceId === perm.instanceId : reaches(state, rule.who, holder, perm.controller)) &&
      (!rule.biggerOnly || toughness > power)
  );

/** Whether it untaps in the untap step of the player whose turn just began, who isn't its controller (Seedborn Muse). */
export const untapsNow = (state: ArenaDuelState, sid: SeatId, perm: ArenaPermanent): boolean =>
  sid !== state.activeSeatId &&
  live(state, 'UNTAP_TOO').some(({ seatId, perm: holder, rule }) => seatId === sid && (rule.filter ? matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId) : holder.instanceId === perm.instanceId));

/** The permanent that exiles what would go to this player's graveyard. */
export const yardKeeper = (state: ArenaDuelState, owner: SeatId, cardId: string): ArenaPermanent | undefined =>
  live(state, 'YARD_TO_EXILE').find(({ seatId, rule }) => !rule.dying && reaches(state, rule.who, seatId, owner) && (!rule.cards || matchesCardFilter(cardId, rule.cards)))?.perm;

/** The same for a permanent about to die. */
export const deathKeeper = (state: ArenaDuelState, dying: ArenaPermanent): ArenaPermanent | undefined =>
  yardKeeper(state, dying.owner ?? dying.controller, extractCardId(dying.cardId)) ??
  live(state, 'YARD_TO_EXILE').find(({ seatId, perm, rule }) => {
    if (!rule.dying || !matchesPermFilter(state, seatId, dying, rule.dying, perm.instanceId)) return false;
    const by = rule.hurtBy === 'ATTACHED' ? (perm.attachedToPermId ?? perm.equippedToPermId) : perm.instanceId;
    return !rule.hurtBy || Boolean(state.turnFlags.hurt?.includes(`${by}|${dying.instanceId}`));
  })?.perm;

/** Cards that reached a graveyard kept by such a rule since `before` are exiled. */
export function sweepYards(before: ArenaDuelState, after: ArenaDuelState): ArenaDuelState {
  if (after.probingTrigger || live(after, 'YARD_TO_EXILE').length === 0) return after;
  let next = after;
  for (const sid of after.seatOrder) {
    const was = before.seats[sid].graveyard;
    const now = after.seats[sid].graveyard;
    if (was === now) continue;
    const old = [...was];
    const kept: string[] = [];
    const gone: string[] = [];
    for (const id of now) {
      const at = old.indexOf(id);
      if (at < 0 && yardKeeper(after, sid, extractCardId(id))) gone.push(extractCardId(id));
      else {
        if (at >= 0) old.splice(at, 1);
        kept.push(id);
      }
    }
    if (gone.length === 0) continue;
    const seat = next.seats[sid];
    next = {
      ...next,
      seats: { ...next.seats, [sid]: { ...seat, graveyard: kept, exile: [...seat.exile, ...gone] } },
      log: [...next.log, `🌫️ ${nameOf(yardKeeper(after, sid, gone[0])!)}: ${gone.map((id) => CARDS_BY_ID.get(id)?.name ?? 'uma carta').join(', ')} de ${seat.name} vai para o exílio em vez do cemitério.`],
    };
  }
  return next;
}

/** A gain or loss of life once the table has had its say. */
export function tableLife(state: ArenaDuelState, seatId: SeatId, delta: number): number {
  if (delta > 0) {
    if (live(state, 'NO_LIFE_GAIN').length > 0) return 0;
    const own = live(state, 'LIFE_GAIN').filter((l) => l.seatId === seatId);
    const more = own.reduce((n, { rule }) => n + rule.plus, delta);
    return own.reduce((n, { rule }) => n * rule.times, more);
  }
  return live(state, 'LIFE_LOSS').reduce((n, { seatId: holder, rule }) => (state.activeSeatId === holder && enemies(state, holder, seatId) ? n * rule.times : n), delta);
}

/** Damage a source of `from` deals to `to` (or something of theirs), after what the table adds. */
export function tableDamage(state: ArenaDuelState, from: SeatId, to: SeatId, amount: number, source?: string, combat = false, onPermanent = false): number {
  if (amount <= 0) return amount;
  const found = live(state, 'DAMAGE').filter(
    ({ seatId, perm, rule }) =>
      (!rule.cursed || (!onPermanent && perm.chosenSeat === to)) &&
      (rule.by === 'ANY' || seatId === from) &&
      (rule.to === 'ANY' || (rule.to === 'YOU' ? seatId === to : enemies(state, seatId, to))) &&
      !(rule.noncombat && combat) &&
      (!rule.source || (source !== undefined && matchesCardFilter(source, rule.source)))
  );
  if (found.length === 0) return amount;
  // Whoever takes the damage picks the order; adding last hurts them least.
  let n = amount;
  for (const { rule } of found) if (rule.times > 1) n *= rule.times;
  for (const { seatId, perm, rule } of found) n += amountOf(state, looseRun(seatId, extractCardId(perm.cardId), perm.instanceId), rule.plus);
  for (const { rule } of found) if (rule.times < 1) n = Math.floor(n * rule.times);
  return n;
}

/** The prevention printed on what is on the table. */
export const shieldRules = (state: ArenaDuelState): Array<{ seatId: SeatId; perm: ArenaPermanent; shield: Shield }> =>
  live(state, 'SHIELD').map(({ seatId, perm, rule }) => ({ seatId, perm, shield: rule.shield }));

/** Counters about to be put on a permanent, after what the table adds. */
export function tableCounters(state: ArenaDuelState, target: ArenaPermanent, counter: string, amount: number): number {
  if (amount <= 0) return amount;
  const found = live(state, 'COUNTERS').filter(
    ({ seatId, perm, rule }) =>
      (!rule.only || rule.only === counter) &&
      (!rule.level || (perm.counters.charge ?? 0) >= rule.level) &&
      matchesPermFilter(state, seatId, target, rule.filter, perm.instanceId)
  );
  // Here the controller of the permanent picks: adding first is worth more.
  const more = found.reduce((n, { rule }) => n + rule.plus, amount);
  return found.reduce((n, { rule }) => n * rule.times, more);
}

const onlyType = (state: ArenaDuelState, perm: ArenaPermanent) => {
  const found = live(state, 'ONLY_MANA');
  return found.length === 0 ? undefined : found.find(({ seatId, perm: holder, rule }) => matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId));
};

/** Colors a permanent can make now, given the ones printed on it. */
export function tableMana(state: ArenaDuelState, perm: ArenaPermanent, own: ManaColor[]): ManaColor[] {
  const only = onlyType(state, perm);
  if (only) return only.rule.adds;
  let out = own;
  for (const text of grantedTexts(perm)) out = [...out, ...(grantedMana(text) ?? []).filter((c) => !out.includes(c))];
  for (const { seatId, perm: holder, rule } of live(state, 'MANA')) {
    if (rule.adds.every((c) => out.includes(c))) continue;
    if (!matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId)) continue;
    if (rule.condition && !holds(state, looseRun(seatId, extractCardId(holder.cardId), holder.instanceId), rule.condition)) continue;
    out = [...out, ...rule.adds.filter((c) => !out.includes(c))];
  }
  return out;
}

/** Whether this card in the graveyard may be cast by discarding a land. */
export const givesRetrace = (state: ArenaDuelState, seatId: SeatId, cardId: string): boolean => live(state, 'RETRACE').some((l) => l.seatId === seatId && (!l.rule.yourTurn || state.activeSeatId === seatId) && matchesCardFilter(cardId, l.rule.filter));

/** How many times each Clue, Food or Treasure becomes one of each. */
export const oneOfEach = (state: ArenaDuelState, seatId: SeatId): number => live(state, 'ONE_OF_EACH').filter((l) => l.seatId === seatId).length;

/** Mana left in the pool once the turn ends. */
export function keptMana(state: ArenaDuelState, seatId: SeatId): Record<ManaColor, number> {
  const pool = state.seats[seatId].manaPool;
  const out: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const rules = live(state, 'KEEP_MANA').filter((l) => l.seatId === seatId || l.rule.everyone);
  if (rules.length === 0) return out;
  for (const c of Object.keys(out) as ManaColor[]) {
    const found = rules.find(({ rule }) => rule.colors.includes(c) && !rule.into) ?? rules.find(({ rule }) => rule.colors.includes(c));
    if (found) out[found.rule.into ?? c] += pool[c];
  }
  return out;
}

/** The least power a creature needs to block this attacker. */
export const weakBlockers = (state: ArenaDuelState, attacker: ArenaPermanent): number =>
  live(state, 'WEAK_BLOCK').reduce((n, { seatId, perm, rule }) => {
    const about = rule.filter ? matchesPermFilter(state, seatId, attacker, rule.filter, perm.instanceId) : perm.instanceId === attacker.instanceId;
    return about ? Math.max(n, amountOf(state, looseRun(seatId, extractCardId(perm.cardId), perm.instanceId), rule.than)) : n;
  }, -99);

/** How many times over this permanent makes its mana, and what it has to make instead of its own. */
export const manaTimes = (state: ArenaDuelState, perm: ArenaPermanent): number =>
  live(state, 'MANA_TIMES').reduce((n, { seatId, perm: holder, rule }) => (seatId === perm.controller && matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId) ? n * rule.times : n), 1);

/** How much mana of any one color a Treasure token produces when sacrificed (1 normally, 2 with Goldspan Dragon / Alchemist's Talent Lv2). */
export const treasureManaAmount = (state: ArenaDuelState, seatId: SeatId): number =>
  live(state, 'TREASURE_MANA').reduce(
    (best, { seatId: holder, perm, rule }) =>
      holder === seatId && (!rule.level || (perm.counters.charge ?? 0) >= rule.level) ? Math.max(best, rule.amount) : best,
    1
  );

export const manaInstead = (state: ArenaDuelState, perm: ArenaPermanent): { adds: ManaColor[]; one?: boolean } | undefined =>
  live(state, 'MANA_INSTEAD').filter(({ seatId, perm: holder, rule }) => matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId)).at(-1)?.rule;

/** Whether it acts as though it had haste: for its {T} abilities, or to attack `target` (nobody in particular: someone it may attack). */
export const asIfHaste = (state: ArenaDuelState, perm: ArenaPermanent, to: 'ABILITIES' | 'ATTACK', target?: SeatId): boolean =>
  live(state, 'AS_IF_HASTE').some(
    ({ seatId, perm: holder, rule }) =>
      rule.to === to &&
      (to === 'ABILITIES' || state.seatOrder.some((sid) => (target ?? sid) === sid && sid !== perm.controller && !state.seats[sid].eliminated && enemies(state, seatId, sid))) &&
      matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId)
  );

/** Whether something on the table turns other permanents into lands. */
export const makesLands = (state: ArenaDuelState): boolean => live(state, 'MANA').some(({ rule }) => rule.lands);

/** Prices for equipping that come from the table. */
export const equipRules = (state: ArenaDuelState, seatId: SeatId): Array<{ mana: string; filter?: PermFilter }> =>
  live(state, 'EQUIP').flatMap(({ seatId: holder, rule }) => {
    const used = state.turnFlags.equipsBySeat?.[seatId] ?? 0;
    if (holder !== seatId || (rule.first && used > 0) || (rule.first === 'YOUR_TURN' && state.activeSeatId !== seatId)) return [];
    return [{ mana: rule.mana, ...(rule.filter ? { filter: rule.filter } : {}) }];
  });

/** The least power that crews a Vehicle of this player, whatever is printed on it. */
export const crewRule = (state: ArenaDuelState, seatId: SeatId): number => Math.min(99, ...live(state, 'CREW').filter((l) => l.seatId === seatId).map((l) => l.rule.power));

export const equipsAnytime = (state: ArenaDuelState, seatId: SeatId): boolean =>
  live(state, 'EQUIP_ANYTIME').some(({ seatId: holder, rule }) => holder === seatId && (!rule.yourTurn || state.activeSeatId === seatId));

/** How many times a turn a creature of this player can boast. */
export const boastsPerTurn = (state: ArenaDuelState, seatId: SeatId): number => (live(state, 'BOAST_TWICE').some((l) => l.seatId === seatId) ? 2 : 1);

let asking = false;
/** Basic land types the table gives this land ("each land is a Forest ..."). */
export function tableLandTypes(state: ArenaDuelState, perm: ArenaPermanent): string {
  // Reading the rules asks what kind of permanent this is, which comes back here.
  if (asking) return '';
  asking = true;
  try {
    const only = onlyType(state, perm);
    if (only) return only.rule.adds.map((c) => LAND_NAME[c]).join(' ');
    return live(state, 'MANA')
      .filter(({ seatId, perm: holder, rule }) => rule.types && matchesPermFilter(state, seatId, perm, rule.filter, holder.instanceId))
      .flatMap(({ rule }) => [...(rule.lands ? ['Land'] : []), ...rule.adds.map((c) => LAND_NAME[c])])
      .join(' ');
  } finally {
    asking = false;
  }
}

/** Lands in the graveyard this player may play from there, one of each. */
export function yardLands(state: ArenaDuelState, seatId: SeatId): string[] {
  if (!live(state, 'YARD_LANDS').some((l) => l.seatId === seatId)) return [];
  return [...new Set(state.seats[seatId].graveyard.map((id) => extractCardId(id)))].filter((id) => CARDS_BY_ID.get(id)?.type === 'LAND');
}

setTableRuleReader((line) => readTableRule(line) !== null);

/** How many times more an ability of `holder` triggers because of what is on the table. */
export function extraTriggers(state: ArenaDuelState, controller: SeatId, holder: ArenaPermanent, cause?: { kind: AgainCause; perm?: ArenaPermanent }): number {
  return live(state, 'AGAIN').filter(({ seatId, perm, rule }) => {
    if (seatId !== controller) return false;
    if (rule.attached) return (perm.equippedToPermId ?? perm.attachedToPermId) === holder.instanceId;
    if (rule.filter) return matchesPermFilter(state, seatId, holder, rule.filter, perm.instanceId);
    if (!cause || cause.kind !== rule.cause) return false;
    return !rule.entering || !cause.perm || matchesPermFilter(state, seatId, cause.perm, rule.entering, perm.instanceId);
  }).length;
}
