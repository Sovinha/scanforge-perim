/**
 * Strict reader for abilities that are simply true while a card is on the battlefield: "Other Goblins
 * you control get +1/+1 and have haste", "As long as you control a Dragon, ~ gets +2/+2", "~'s power
 * and toughness are each equal to the number of lands you control". A line with one unknown word is
 * not read at all.
 */
import {
  COLORS,
  KW_LIST,
  keywordsOf,
  parsePermFilter,
  readAmount,
  readCondition,
  titleCase,
  type PermFilter,
  type ScriptAmount,
  type ScriptCondition,
} from './abilityScript';
import type { ManaColor } from './types';

export interface StaticAbility {
  /** Absent: the card itself. */
  filter?: PermFilter;
  condition?: ScriptCondition;
  power: ScriptAmount;
  toughness: ScriptAmount;
  /** What is printed as "*": that number is the whole size, not a bonus. */
  sets?: { power?: boolean; toughness?: boolean };
  /** Restrictions travel as keywords too: "Can't Be Blocked", "Must Attack". */
  keywords: string[];
  cantAttack?: boolean;
  cantBlock?: boolean;
}

const scaled = (amount: ScriptAmount, times: number): ScriptAmount =>
  times === 0 ? 0 : typeof amount === 'number' ? amount * times : { ...amount, times: amount.times * times, ...(amount.plus ? { plus: amount.plus * times } : {}) };

/** "gets +1/+1 for each artifact you control and has flying", piece by piece. */
function readBonus(raw: string): Omit<StaticAbility, 'filter' | 'condition'> | null {
  const out: Omit<StaticAbility, 'filter' | 'condition'> = { power: 0, toughness: 0, keywords: [] };
  let text = raw.trim();
  let x: ScriptAmount | null = null;
  const where = text.match(/^(.+?), where x is (.+)$/i);
  if (where) {
    x = readAmount(where[2]);
    if (x === null) return null;
    text = where[1];
  }
  while (text) {
    let m = text.match(/^gets? ([+-])(\d+|x)\/([+-])(\d+|x)(?: for each (.+?))?(?=$|,? and (?:has|have|can't|attacks?|is) |, (?:has|have) )/i);
    if (m) {
      const each = m[5] ? readAmount(`the number of ${m[5]}`) : 1;
      if (each === null) return null;
      const part = (sign: string, word: string): ScriptAmount | null => {
        const by = sign === '-' ? -1 : 1;
        if (/^x$/i.test(word)) return x === null ? null : scaled(x, by);
        return scaled(each, by * Number(word));
      };
      const [power, toughness] = [part(m[1], m[2]), part(m[3], m[4])];
      if (power === null || toughness === null) return null;
      out.power = power;
      out.toughness = toughness;
    } else if ((m = text.match(new RegExp(`^(?:has|have) (${KW_LIST})(?=$|,? and (?:can't|attacks?|gets?) |, )`, 'i')))) out.keywords.push(...keywordsOf(m[1]));
    else if ((m = text.match(/^can't be blocked(?=$| and |, )/i))) out.keywords.push("Can't Be Blocked");
    else if ((m = text.match(/^can't be blocked by (?:creatures with power (\d+) or (less|greater)|(more than one creature))(?=$| and |, )/i))) out.keywords.push(m[3] ? "Can't Be Blocked By More Than One" : `Can't Be Blocked By Power ${m[1]} Or ${/less/i.test(m[2]) ? 'Less' : 'Greater'}`);
    else if ((m = text.match(/^can't be blocked except by creatures with (flying|haste|defender)(?=$| and |, )/i))) out.keywords.push(`Can't Be Blocked Except By ${titleCase(m[1])}`);
    else if ((m = text.match(/^can't attack or block(?=$| and |, )/i))) out.cantAttack = out.cantBlock = true;
    else if ((m = text.match(/^can't attack(?=$| and |, )/i))) out.cantAttack = true;
    else if ((m = text.match(/^can't block(?=$| and |, )/i))) out.cantBlock = true;
    else if ((m = text.match(/^attacks? each (?:combat|turn) if able(?=$| and |, )/i))) out.keywords.push('Must Attack');
    else return null;
    text = text.slice(m[0].length).replace(/^(?:, and |,? and |, )/i, '');
  }
  return out;
}

/** Words that open a sentence with a capital letter and are not a creature type. */
const PLAIN_WORD = 'Other|Attacking|Blocking|Tapped|Untapped|Legendary|White|Blue|Black|Red|Green|Artifact|Enchantment|Colorless|Multicolored|Equipped|Enchanted|Modified|Snow|Basic|Commander|Token|Non[a-z]+';

const ABILITY_WORD = /^[A-Z][\w']*(?: [\w']+){0,3} — (?=[A-Z~])/;

/** Marks a static ability leaves on a permanent, next to its keywords. */
export const IS_CREATURE = 'Is A Creature';
export const ALL_COLORS = 'All Colors';

export function readStaticLine(raw: string): StaticAbility[] | null {
  let text = raw
    .trim()
    .replace(ABILITY_WORD, '')
    .replace(/\.$/, '')
    .replace(/ also (?=gets? )/i, ' ')
    .replace(/protection from (\w+) and from (\w+)/i, 'protection from $1, protection from $2')
    .replace(/^(.+) during your turn$/i, 'During your turn, $1');
  // "Other creatures you control have 'Ward—Pay 2 life.'" is a keyword in quotes.
  text = text.replace(/"(ward—pay \d+ life)\.?"/i, '$1');
  if (/^creatures with power less than ~'s power can't block (?:it|~)$/i.test(text)) return [{ power: 0, toughness: 0, keywords: ["Can't Be Blocked By Lesser Power"] }];
  const byColor = text.match(new RegExp(`^each creature you control has (.+)$`, 'i'))?.[1].split(/, (?:and )?/).map((part) => part.match(new RegExp(`^(${KW_LIST}) if it's (white|blue|black|red|green)$`, 'i')));
  if (byColor?.every(Boolean)) {
    return byColor.map((part) => ({ power: 0, toughness: 0, keywords: keywordsOf(part![1]), filter: { types: ['creature'], subtypes: [], controller: 'YOU', colors: [COLORS[part![2].toLowerCase()] as 'W'] } }));
  }
  if (/["“”:•]/.test(text) || /\. /.test(text) || /until |this turn|\btarget\b/i.test(text)) return null;
  let condition: ScriptCondition | undefined;
  let m: RegExpMatchArray | null;

  // A planeswalker that fights on your turn.
  if ((m = text.match(new RegExp(`^during your turn, as long as ~ has one or more loyalty counters on (?:him|her|it), (?:he|she|it)'s an? (\\d+)/(\\d+) (?:[A-Z][a-z]+ )*creature(?: and has (${KW_LIST}))?$`, 'i')))) {
    const loyal: ScriptCondition = { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: 'loyalty', ref: { ref: 'SELF' } }, min: 1 };
    return [{ power: Number(m[1]), toughness: Number(m[2]), sets: { power: true, toughness: true }, keywords: [IS_CREATURE, ...(m[3] ? keywordsOf(m[3]) : [])], condition: { is: 'ALL', of: [{ is: 'YOUR_TURN' }, loyal] } }];
  }
  if ((m = text.match(/^(?:each (.+? you control)|all (.+?)) (?:is|are) all colors$/i))) {
    const filter = parsePermFilter(m[1] ?? m[2]);
    return filter && [{ power: 0, toughness: 0, keywords: [ALL_COLORS], filter }];
  }

  if ((m = text.match(/^during your turn, (.+)$/i))) {
    condition = { is: 'YOUR_TURN' };
    text = m[1];
  } else if ((m = text.match(/^as long as (.+)$/i))) {
    // The condition itself may have commas: try each one.
    for (const at of m[1].matchAll(/, /g)) {
      const found = readCondition(m[1].slice(0, at.index).replace(/^it's /i, '~ is ')) ?? undefined;
      if (!found) continue;
      condition = found;
      text = m[1].slice((at.index ?? 0) + 2);
      break;
    }
    if (!condition) return null;
  } else if ((m = text.match(/^(.+?) (as long as|if(?! able)|unless) (.+)$/i))) {
    const found = readCondition(m[3].replace(/^it's /i, '~ is ').replace(/^it has /i, '~ has '));
    if (!found) return null;
    condition = /unless/i.test(m[2]) ? { is: 'NOT', of: found } : found;
    text = m[1];
  }

  const own = /^(?:~|it)(?='s| )/i.test(text);
  if (own && (m = text.match(/^(?:~|it)'s power and toughness are each equal to (.+)$/i))) {
    const size = readAmount(m[1]);
    return size === null || condition ? null : [{ power: size, toughness: size, sets: { power: true, toughness: true }, keywords: [] }];
  }
  if (own && (m = text.match(/^(?:~|it)'s (power|toughness) is equal to (.+?)(?: and its toughness is equal to that number plus (\d+))?$/i))) {
    const size = readAmount(m[2]);
    if (size === null || condition) return null;
    if (/toughness/i.test(m[1])) return m[3] ? null : [{ power: 0, toughness: size, sets: { toughness: true }, keywords: [] }];
    const more = Number(m[3]);
    const toughness: ScriptAmount = !m[3] ? 0 : typeof size === 'number' ? size + more : { ...size, plus: (size.plus ?? 0) + more };
    return [{ power: size, toughness, sets: { power: true, toughness: Boolean(m[3]) }, keywords: [] }];
  }
  m = text.match(/^(.+?) ((?:gets?|has|have|can't|attacks? each) .+)$/i);
  if (!m) return null;
  const bonus = readBonus(m[2]);
  if (!bonus) return null;
  if (own) return /^(?:~|it)$/i.test(m[1]) ? [{ ...bonus, ...(condition ? { condition } : {}) }] : null;
  if (/\b(?:enchanted|equipped|fortified) (?:creature|permanent|land|artifact)\b/i.test(m[1]) || /^(?:a|an|the|you|your|players?|opponents?|they|those|that) /i.test(`${m[1]} `)) return null;
  const subject = m[1]
    .replace(/^(?:all|each) /i, '')
    .replace(/^(.+?) of the chosen type( you control)?$/i, '$1$2 of the chosen type')
    .replace(/^sliver creatures/i, 'Slivers')
    .replace(/^((?:other )?)([A-Z][a-z]+) creatures\b/, (whole, other: string, tribe: string) => (new RegExp(`^(?:${PLAIN_WORD})$`).test(tribe) ? whole : `${other}${tribe}s`));
  const filter = parsePermFilter(subject[0].toLowerCase() === subject[0] || /^[A-Z][a-z]+s?\b/.test(subject) ? subject.replace(new RegExp(`^(${PLAIN_WORD}|Creatures?|Artifacts|Enchantments|Lands?|Permanents?|Planeswalkers?|Tokens)\\b`), (w) => w.toLowerCase()) : subject);
  if (!filter) return null;
  return [{ ...bonus, filter, ...(condition ? { condition } : {}) }];
}

/** "Whenever enchanted land is tapped for mana, its controller adds an additional {G}." */
export interface ManaBonus {
  /** Which permanent has to be tapped. */
  source: 'ENCHANTED' | PermFilter;
  /** The mana added; `SAME` is one more of what was made, `ANY` is a color of choice. */
  adds: ManaColor[] | 'SAME' | 'ANY';
  /** Only when this color was made. */
  made?: ManaColor;
}

export function readManaBonus(raw: string): ManaBonus | null {
  const text = raw.trim().replace(/\.$/, '');
  const m = text.match(/^whenever (enchanted (?:land|forest|island|swamp|mountain|plains) is tapped for mana|you tap an? (.+?) for (mana|\{[WUBRGC]\})), (?:its controller adds|add) (?:an additional )?((?:\{[WUBRGC]\})+|one mana of any color|one mana of any type that (?:land|permanent) produced)$/i);
  if (!m) return null;
  const source = m[2] ? parsePermFilter(m[2]) : 'ENCHANTED';
  if (!source) return null;
  const symbols = [...m[4].matchAll(/\{([WUBRGC])\}/gi)].map((s) => s[1].toUpperCase() as ManaColor);
  const made = m[3]?.match(/\{(.)\}/)?.[1].toUpperCase() as ManaColor | undefined;
  return { source, adds: symbols.length > 0 ? symbols : /any color/i.test(m[4]) ? 'ANY' : 'SAME', ...(made ? { made } : {}) };
}

/** Colors named by "Protection From Red"-like keywords; everything means all of them. */
export function protectionOf(keywords: string[]): { colors: ManaColor[]; everything: boolean; types: string[] } {
  const out: { colors: ManaColor[]; everything: boolean; types: string[] } = { colors: [], everything: false, types: [] };
  for (const keyword of keywords) {
    if (!/^protection from /i.test(keyword)) continue;
    for (const word of keyword.toLowerCase().replace(/^protection from /, '').split(/,? and from |, from |,? and |, /)) {
      if (COLORS[word]) out.colors.push(COLORS[word]);
      else if (/^(?:everything|each color|all colors)$/.test(word)) {
        out.colors.push('W', 'U', 'B', 'R', 'G');
        if (word === 'everything') out.everything = true;
      } else if (/^(?:artifact|creature|enchantment|planeswalker|instant|land)s$/.test(word)) out.types.push(word.replace(/s$/, ''));
    }
  }
  return out;
}
