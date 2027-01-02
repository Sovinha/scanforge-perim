/**
 * Strict reader for abilities that are simply true while a card is on the battlefield: "Other Goblins
 * you control get +1/+1 and have haste", "As long as you control a Dragon, ~ gets +2/+2", "~'s power
 * and toughness are each equal to the number of lands you control". A line with one unknown word is
 * not read at all.
 */
import {
  COLORS,
  KW_LIST,
  NUMBERS,
  keywordsOf,
  parsePermFilter,
  readAmount,
  readCondition,
  setManaBonusReader,
  singular,
  titleCase,
  withQuotes,
  type PermFilter,
  type ScriptAmount,
  type ScriptCondition,
} from './abilityScript';
import type { ManaColor } from './types';

export interface StaticAbility {
  /** What this Aura or Equipment is attached to, instead of the card itself. */
  attached?: true;
  /** Keywords it takes away. */
  loses?: string[];
  /** Only while what wears it is like this ("as long as equipped creature is legendary"). */
  wearer?: PermFilter;
  /** Absent: the card itself. */
  filter?: PermFilter;
  condition?: ScriptCondition;
  power: ScriptAmount;
  toughness: ScriptAmount;
  /** Works only while the card is in the graveyard (Anger, Wonder). */
  fromYard?: boolean;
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
    let m = text.match(/^gets? ([+-])(\d+|x)\/([+-])(\d+|x)(?: for each (.+?))?(?=$|,? and (?:has|have|can't|attacks?|is|loses?) |, (?:has|have|loses?) )/i);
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
    } else if ((m = text.match(new RegExp(`^(?:has|have) (${KW_LIST})(?=$|,? and (?:can't|attacks?|gets?|loses?) |, )`, 'i')))) out.keywords.push(...keywordsOf(m[1]));
    else if ((m = text.match(/^can't be blocked(?=$| and |, )/i))) out.keywords.push("Can't Be Blocked");
    else if ((m = text.match(/^can't be blocked by (?:creatures with power (\d+) or (less|greater)|(more than one creature))(?=$| and |, )/i))) out.keywords.push(m[3] ? "Can't Be Blocked By More Than One" : `Can't Be Blocked By Power ${m[1]} Or ${/less/i.test(m[2]) ? 'Less' : 'Greater'}`);
    else if ((m = text.match(/^can't be blocked except by creatures with (flying|haste|defender)(?=$| and |, )/i))) out.keywords.push(`Can't Be Blocked Except By ${titleCase(m[1])}`);
    else if ((m = text.match(/^can't be blocked except by (two|three|four) or more creatures(?=$| and |, )/i))) out.keywords.push(`Needs ${NUMBERS[m[1].toLowerCase()]} Blockers`);
    else if ((m = text.match(/^can't be blocked (except )?by (.+?)(?=$| and |, )/i)) && parsePermFilter(m[2])) out.keywords.push(`Can't Be Blocked ${m[1] ? 'But By' : 'By'}: ${m[2]}`);
    else if ((m = text.match(/^(?:doesn't|don't) untap during (?:its|their) controllers?(?:'s|s'|') untap steps?(?=$|,? and )/i))) out.keywords.push(STAYS_TAPPED);
    else if ((m = text.match(/^must be blocked if able(?=$| and |, )/i))) out.keywords.push('Must Be Blocked');
    else if ((m = text.match(/^can't (attack|block|attack or block) alone(?=$| and |, )/i))) out.keywords.push(...(/attack/i.test(m[1]) ? ["Can't Attack Alone"] : []), ...(/block/i.test(m[1]) ? ["Can't Block Alone"] : []));
    else if ((m = text.match(/^its activated abilities can't be activated(?=$| and |, )/i))) out.keywords.push(NO_ABILITIES);
    else if ((m = text.match(/^is goaded(?=$| and |, )/i))) out.keywords.push('Must Attack');
    else if ((m = text.match(new RegExp(`^loses? (${KW_LIST})(?=$|,? and |, )`, 'i')))) out.loses = [...(out.loses ?? []), ...keywordsOf(m[1])];
    else if ((m = text.match(/^(?:is|are) (?:an? )?((?:(?:artifact|enchantment|[A-Z][a-z]+) )+)in addition to (?:its|their) other (?:(?:creature|card) )?types(?=$| and |, )/)))
      out.keywords.push(...m[1].trim().split(' ').map((word) => TYPE_MARK + (/^[A-Z]/.test(word) ? singular(word) : word)));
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
/** The gods of Theros while their controller has too little devotion. */
export const NOT_CREATURE = 'Not A Creature';
/** "Is a Rogue in addition to its other types". */
export const TYPE_MARK = 'Type: ';
export const ALL_COLORS = 'All Colors';
/** "Loses all abilities and is a blue Frog creature": what it stops being, and the only thing it is. */
export const LOSES_ALL = 'Loses All Abilities';
export const ONLY_TYPES = 'Only Types: ';
export const ONLY_COLORS = 'Only Colors: ';
export const STAYS_TAPPED = 'Stays Tapped';
export const NO_ABILITIES = 'No Abilities';

/** "Lands you control have "{T}: Add {G}."" is a rule of the table (see tableRules.ts). */
const TEAM_MANA = /^(?!~).+? (?:has|have) "\{T\}: Add [^"]+"\.?$/i;

export function readStaticLine(raw: string): StaticAbility[] | null {
  // "Other creatures you control have 'Ward—Pay 2 life.'" is a keyword in quotes.
  const line = raw.replace(/"(ward—pay \d+ life)\.?"/i, '$1');
  return TEAM_MANA.test(line) ? null : withQuotes(line, (bare) => readBareStatic(bare) ?? readTwoSubjects(bare));
}

/** "~ gets +2/+2 and creatures you control have vigilance": two abilities in one sentence. */
function readTwoSubjects(line: string): StaticAbility[] | null {
  // "Lieutenant — As long as you control your commander, ~ gets +2/+2 and creatures you control have vigilance."
  const lead = line.replace(ABILITY_WORD, '').match(/^(as long as [^,]+), (.+)$/i);
  if (lead) {
    const both = readTwoSubjects(lead[2]);
    const [first] = (both && readBareStatic(`${lead[1]}, ~ has flying`)) ?? [];
    return both && first?.condition && both.every((s) => !s.condition) ? both.map((s) => ({ ...s, condition: first.condition })) : null;
  }
  if (/\. | as long as | if | unless /i.test(line) || /^(?:as long as|during) /i.test(line)) return null;
  for (const at of line.matchAll(/,? and (?=(?:other |each |all |creatures |[A-Z]|~))/g)) {
    const [first, second] = [readBareStatic(line.slice(0, at.index)), readBareStatic(line.slice((at.index ?? 0) + at[0].length))];
    if (first && second) return [...first, ...second];
  }
  return null;
}

function readBareStatic(raw: string): StaticAbility[] | null {
  const buried = raw.match(/^as long as (?:~|this card) is in your graveyard(?: and ([^,]+))?, (.+)$/i);
  if (buried) {
    const given = readBareStatic(buried[1] ? `As long as ${buried[1]}, ${buried[2]}` : buried[2]);
    return given && given.every((s) => s.filter) ? given.map((s) => ({ ...s, fromYard: true })) : null;
  }
  let text = raw
    .trim()
    .replace(ABILITY_WORD, '')
    .replace(/\.$/, '')
    .replace(/ also (?=gets? )/i, ' ')
    .replace(/protection from (\w+) and from (\w+)/i, 'protection from $1, protection from $2')
    .replace(/^(.+) during your turn$/i, 'During your turn, $1');
  text = text.replace(/^~ doesn't untap during your untap step\b/i, "~ doesn't untap during its controller's untap step");
  if (/^you and creatures you control have protection from the chosen card type$/i.test(text)) {
    return [{ power: 0, toughness: 0, keywords: ['Protection From The Chosen Type'], filter: { types: ['creature'], subtypes: [], controller: 'YOU' } }];
  }
  const sized = text.match(/^(.+? you control) have base power and toughness (\d+)\/(\d+) and are ([A-Z][a-z]+?)s in addition to their other (?:creature )?types$/);
  if (sized) {
    const filter = parsePermFilter(sized[1][0].toLowerCase() + sized[1].slice(1));
    return filter && [{ power: Number(sized[2]), toughness: Number(sized[3]), sets: { power: true, toughness: true }, keywords: [TYPE_MARK + sized[4]], filter }];
  }
  const needs = text.match(/^~ can't attack unless defending player controls an? (.+)$/i);
  if (needs) return parsePermFilter(needs[1]) && [{ power: 0, toughness: 0, keywords: [`Needs Defender With: ${needs[1]}`] }];
  if (/^all creatures able to block ~ do so$/i.test(text)) return [{ power: 0, toughness: 0, keywords: ['Lure'] }];
  if (/^creatures with power less than ~'s power can't block (?:it|~)$/i.test(text)) return [{ power: 0, toughness: 0, keywords: ["Can't Be Blocked By Lesser Power"] }];
  if (/^each creature you control gets \+1\/\+0 for each time it has attacked this turn$/i.test(text)) {
    return [{ power: { of: 'ATTACKS_MADE', times: 1 }, toughness: 0, keywords: [], filter: { types: ['creature'], subtypes: [], controller: 'YOU' } }];
  }
  if (/^each creature gets \+1\/\+1 for each other creature on the battlefield that shares at least one creature type with it$/i.test(text)) {
    return [{ power: { of: 'KIN', times: 1 }, toughness: { of: 'KIN', times: 1 }, keywords: [], filter: { types: ['creature'], subtypes: [] } }];
  }
  const byColor = text.match(new RegExp(`^each creature you control has (.+)$`, 'i'))?.[1].split(/, (?:and )?/).map((part) => part.match(new RegExp(`^(${KW_LIST}) if it's (white|blue|black|red|green)$`, 'i')));
  if (byColor?.every(Boolean)) {
    return byColor.map((part) => ({ power: 0, toughness: 0, keywords: keywordsOf(part![1]), filter: { types: ['creature'], subtypes: [], controller: 'YOU', colors: [COLORS[part![2].toLowerCase()] as 'W'] } }));
  }
  if (/["“”:•]/.test(text) || /\. /.test(text) || /until |this turn|\btarget\b/i.test(text.replace(/^as long as .+?this turn, /i, '').replace(/ (?:as long as|if|unless) .+? this turn$/i, ''))) return null;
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
  if (condition && /^(?:~|it) isn't a creature$/i.test(text)) return [{ power: 0, toughness: 0, keywords: [NOT_CREATURE], condition }];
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
  m = text.match(/^(.+?) ((?:gets?|has|have|can't|attacks? each|doesn't|don't|must|loses?|is goaded|its activated|(?:is|are) (?=[^,.]+ in addition to (?:its|their) other)) ?.*)$/i);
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

const OLD_WORD = '(?:flying|deathtouch|double strike|first strike|trample|lifelink|vigilance|haste|hexproof|shroud|indestructible|reach|menace|protection from (?:white|blue|black|red|green|everything)(?: and from (?:white|blue|black|red|green))?)';
const OLD_PIECE = `(?:gets? [+-]\\d+/[+-]\\d+|(?:has |have )?${OLD_WORD}|can't attack or block|can't attack|can't block)`;
/** What \`parseEquipmentGrant\` already gives the wearer. */
export const OLD_ATTACHED = new RegExp(`^(?:equipped|enchanted) creature ${OLD_PIECE}(?:(?:,? and |, )${OLD_PIECE})*\\.?$`, 'i');

/** "Enchanted creature gets +1/+1 for each Forest you control and doesn't untap ...": about what this is attached to. */
export const readAttachedLine = (raw: string): StaticAbility[] | null => withQuotes(raw, readBareAttached);

const COLOR_WORDS = '(?:white|blue|black|red|green|colorless)(?: and (?:white|blue|black|red|green))?';
/** Frogify, Darksteel Mutation: an Aura that takes the abilities away, piece by piece. */
function readUnmaking(raw: string): StaticAbility[] | null {
  const m = raw.match(/^Enchanted (?:creature|permanent) (.+?)\.?$/);
  if (!m || !/\bloses? all (?:other )?abilities\b/i.test(raw) || /"|named /.test(raw.replace(/ named [A-Z][\w ]+$|(?<=\d) named [A-Z][\w ]+\.$/, ''))) return null;
  let text = m[1].replace(/(\d+\/\d+) named [A-Z][\w ]+$/, '$1');
  const out: StaticAbility = { power: 0, toughness: 0, keywords: [LOSES_ALL], attached: true };
  while (text) {
    let f: RegExpMatchArray | null;
    if ((f = text.match(/^loses all (?:other )?abilities(?:, card types,? and creature types)?/i))) {
      // Nothing more to note: the mark is there already.
    } else if ((f = text.match(new RegExp(`^is an? (?:(${COLOR_WORDS}) )?((?:[A-Z][a-z]+ )+)((?:artifact )?creature )?with base power and toughness (\\d+)/(\\d+)( in addition to its other (?:colors and )?types)?`)))) {
      const types = f[2].trim().split(' ');
      if (f[6]) out.keywords.push(...[...types, ...(/artifact/.test(f[3] ?? '') ? ['artifact'] : [])].map((t) => TYPE_MARK + t));
      else out.keywords.push(`${ONLY_TYPES}${[...(f[3] ? f[3].trim().split(' ') : []), '/', ...types].join(' ')}`);
      if (f[1] && !f[6]) out.keywords.push(`${ONLY_COLORS}${f[1].toLowerCase()}`);
      [out.power, out.toughness, out.sets] = [Number(f[4]), Number(f[5]), { power: true, toughness: true }];
    } else if ((f = text.match(/^has base power and toughness (\d+)\/(\d+)/i))) {
      [out.power, out.toughness, out.sets] = [Number(f[1]), Number(f[2]), { power: true, toughness: true }];
    } else {
      f = text.match(new RegExp(`^(?:gets? [+-]\\d+/[+-]\\d+|has (?:${KW_LIST})|can't attack or block|can't attack|can't block|doesn't untap during its controller's untap step)(?=$|,|\\.| and )`, 'i'));
      const read = f && readBonus(f[0]);
      if (!f || !read) return null;
      if (/^gets/i.test(f[0])) {
        if (out.sets) return null;
        [out.power, out.toughness] = [read.power, read.toughness];
      }
      out.keywords.push(...read.keywords);
      if (read.cantAttack) out.cantAttack = true;
      if (read.cantBlock) out.cantBlock = true;
    }
    const rest = text.slice(f![0].length);
    const link = rest.match(/^(?:, and it |\. It | and it |, and |, | and |$)/);
    if (!link) return null;
    text = rest.slice(link[0].length);
  }
  return [out];
}

function readBareAttached(raw: string): StaticAbility[] | null {
  const unmade = readUnmaking(raw);
  if (unmade) return unmade;
  const like = raw.match(/^as long as (?:equipped|enchanted) creature is (?:an? )?([\w -]+), it (.+)$/i);
  if (like) {
    const wearer = parsePermFilter(`${like[1]} creature`) ?? parsePermFilter(like[1]);
    const read = wearer && readStaticLine(`~ ${like[2]}`);
    return read && !read.some((s) => s.filter || s.sets) ? read.map((s) => ({ ...s, attached: true as const, wearer })) : null;
  }
  const subjects = raw.match(/\b(?:enchanted|equipped) (?:creature|permanent|land|artifact)\b/gi) ?? [];
  if (subjects.length !== 1 || OLD_ATTACHED.test(raw)) return null;
  const line = raw
    .replace(/(protection from the chosen color)\. This effect doesn't remove ~\.?$/i, '$1.')
    .replace(/\b(?:enchanted|equipped) (?:creature|permanent|land|artifact)'s activated abilities can't be activated/i, `${subjects[0]} its activated abilities can't be activated`)
    .replace(/gets an additional /i, 'gets ');
  // "It" and "its" would be taken for the card itself.
  if (/\b(?:it|it's|its(?! controller's untap| activated abilities can't| other (?:creature |card )?types))\b/i.test(line)) return null;
  const set = line.match(new RegExp(`^(?:[Ee]nchanted|[Ee]quipped) creature has base power and toughness (\\d+)/(\\d+)(?:(?:, has|,? and has| and) (${KW_LIST}))?(?:,? and is an? ([A-Z][a-z]+) in addition to its other (?:creature )?types)?\\.?$`));
  if (set) return [{ power: Number(set[1]), toughness: Number(set[2]), sets: { power: true, toughness: true }, keywords: [...(set[3] ? keywordsOf(set[3]) : []), ...(set[4] ? [`${TYPE_MARK}${set[4]}`] : [])], attached: true }];
  const at = line.search(/\b(?:enchanted|equipped) /i);
  const front = line.slice(0, at);
  // Only a condition may come first, and it has to be about something else.
  if (front && !/^(?:during your turn|as long as [^~]+), $/i.test(front) && !/^all creatures able to block $/i.test(front)) return null;
  const read = readStaticLine(front + '~' + line.slice(at + subjects[0].length));
  if (!read || read.some((s) => s.filter || s.sets)) return null;
  return read.map((s) => ({ ...s, attached: true as const }));
}

/** "Whenever enchanted land is tapped for mana, its controller adds an additional {G}." */
export interface ManaBonus {
  /** Which permanent has to be tapped. */
  source: 'ENCHANTED' | PermFilter;
  /** The mana added; `SAME` is one more of what was made, `ANY` is a color of choice. */
  adds: ManaColor[] | 'SAME' | 'ANY' | 'CHOSEN';
  /** Only when this color was made (`CHOSEN`: the one chosen for the source of the bonus). */
  made?: ManaColor | 'CHOSEN';
  /** Whoever taps it, not only the controller of the bonus. */
  anyone?: boolean;
  /** That much of it. */
  times?: ScriptAmount;
  /** Damage it deals to whoever tapped it. */
  hurts?: number;
  /** Only a permanent with the name of the exiled card. */
  sameName?: boolean;
  condition?: ScriptCondition;
}

/** "Whenever a player taps a land for mana, that player adds one mana of any type that land produced." */
function readTableBonus(raw: string): ManaBonus | null {
  let text = raw.trim().replace(/\.$/, '');
  const hurts = text.match(/(?:, and ~|\. then that land) deals (\d+) damage to (?:the|that) player$/i);
  if (hurts) text = text.slice(0, hurts.index);
  const m = text.match(/^whenever (?:(a player taps|you tap) an? (.+?) for mana|an? (.+?) is tapped for mana), (if .+?, )?(?:that player adds|its controller adds|add) (.+)$/i);
  if (!m) return null;
  const lens = /^land with the same name as the exiled card$/i.test(m[3] ?? '');
  const source = lens ? { types: ['land' as const], subtypes: [] } : parsePermFilter(m[2] ?? m[3]);
  const condition = m[4] ? readCondition(m[4].replace(/^if /i, '').replace(/, $/, '')) : undefined;
  if (!source || condition === null) return null;
  const symbols = [...(m[5].match(/^(?:an additional )?((?:\{[WUBRGC]\})+)$/i)?.[1] ?? '').matchAll(/\{(.)\}/g)].map((s) => s[1].toUpperCase() as ManaColor);
  const adds = symbols.length > 0 ? symbols : /^(?:an additional )?one mana of any type that (?:land|permanent|artifact token) produced$/i.test(m[5]) ? ('SAME' as const) : null;
  if (!adds) return null;
  return { source, adds, ...(/^you tap$/i.test(m[1] ?? '') ? {} : { anyone: true }), ...(hurts ? { hurts: Number(hurts[1]) } : {}), ...(lens ? { sameName: true } : {}), ...(condition ? { condition } : {}) };
}

export function readManaBonus(raw: string): ManaBonus | null {
  return readOwnBonus(raw) ?? readTableBonus(raw);
}

function readOwnBonus(raw: string): ManaBonus | null {
  const many = raw.match(/^(whenever enchanted (?:land|forest) is tapped for mana, its controller adds an additional )(?:(two) mana in any combination of colors|((?:\{[WUBRGC]\})+) for each (.+?))\.?$/i);
  if (many) {
    const each = many[4] ? readAmount(`the number of ${many[4]}`) : 2;
    const base = readOwnBonus(`${many[1].replace(/an additional $/i, '')}${many[3] ? `an additional ${many[3]}` : 'one mana of any color'}.`);
    return base && each !== null ? { ...base, times: each } : null;
  }
  const monarch = / while you're the monarch,/i.test(raw);
  const text = raw.trim().replace(/\.$/, '').replace(/ while you're the monarch,/i, ',');
  const m = text.match(/^whenever (enchanted (?:land|forest|island|swamp|mountain|plains) is tapped for mana|you tap an? (.+?) for (mana|\{[WUBRGC]\})), (?:its controller adds|add) (?:an additional )?((?:\{[WUBRGC]\})+|one mana of any color|one mana of the chosen color|one mana of any type that (?:land|permanent) produced)$/i);
  if (/^whenever a land's ability causes you to add one or more mana of the chosen color, add an additional one mana of that color$/i.test(text)) return { source: { types: ['land'], subtypes: [], controller: 'YOU' }, adds: 'CHOSEN', made: 'CHOSEN' };
  if (/^whenever a basic land is tapped for mana of the chosen color, its controller adds an additional one mana of that color$/i.test(text)) return { source: { types: ['land'], subtypes: [], basic: true }, adds: 'CHOSEN', made: 'CHOSEN', anyone: true };
  if (!m) return null;
  const source = m[2] ? parsePermFilter(m[2]) : 'ENCHANTED';
  if (!source) return null;
  const symbols = [...m[4].matchAll(/\{([WUBRGC])\}/gi)].map((s) => s[1].toUpperCase() as ManaColor);
  const made = m[3]?.match(/\{(.)\}/)?.[1].toUpperCase() as ManaColor | undefined;
  return { source, adds: symbols.length > 0 ? symbols : /chosen color/i.test(m[4]) ? 'CHOSEN' : /any color/i.test(m[4]) ? 'ANY' : 'SAME', ...(made ? { made } : {}), ...(monarch ? { condition: { is: 'MONARCH' as const } } : {}) };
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
      } else if (/^(?:artifact|creature|enchantment|planeswalker|instant|land)s$|^sorceries$/.test(word)) out.types.push(word.replace(/ies$/, 'y').replace(/s$/, ''));
    }
  }
  return out;
}

setManaBonusReader(readManaBonus);
