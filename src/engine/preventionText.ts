/**
 * Reads damage prevention: "Prevent all combat damage that would be dealt to ~", "The next time a
 * red source of your choice would deal damage to you this turn, prevent that damage", "Damage can't
 * be prevented". One reader, whether it is printed on a permanent or is what a spell does.
 */
import { parseCardFilter, parsePermFilter, type AbilityScript, type CardFilter, type PermFilter, type ScriptAmount, type ScriptCondition, type ScriptRef } from './abilityScript';

/** Who or what would be dealt the damage; any of these is enough. Nothing at all = anybody. */
export interface ShieldTo {
  player?: 'YOU' | 'ANY' | 'OPPONENT';
  perms?: PermFilter[];
  refs?: ScriptRef[];
  /** Any target, by its place in the script. */
  slots?: number[];
}

/** Where the damage comes from. */
export interface ShieldBy {
  perms?: PermFilter;
  /** Spells, by the card. */
  cards?: CardFilter;
  controller?: 'YOU' | 'OPPONENT';
  refs?: ScriptRef[];
  except?: ScriptRef;
  /** "A source of your choice". */
  choice?: boolean;
  /** On the other side of a block with the permanent that is protected. */
  facing?: boolean;
}

export interface Shield {
  /** Only combat damage, or only the other kind. */
  combat?: boolean;
  to?: ShieldTo;
  by?: ShieldBy;
  /** How much of each hit: all of it, a number, everything above a number, or half. */
  stops: 'ALL' | { some: ScriptAmount } | { allBut: number } | { half: 'UP' | 'DOWN' };
  /** The protected permanent has to look like this too ("while it has a +1/+1 counter on it"). */
  while?: PermFilter;
  /** Only hits this big at most. */
  atMost?: number;
  /** In all: "prevent the next 3 damage". */
  next?: ScriptAmount;
  /** Each one that is protected has its own "next". */
  each?: boolean;
  /** Only one hit: "the next time". */
  once?: boolean;
  /** Not a shield: this damage can't be prevented. */
  sure?: boolean;
  condition?: ScriptCondition;
  /** What happens when damage was prevented; "that much" is how much. */
  then?: AbilityScript;
}

// ── Reading ─────────────────────────────────────────────────────────────────────────────────

/** What the reader of effects lends to this one: how it reads "target creature", numbers and what follows. */
export interface ShieldReader {
  ref: (text: string) => ScriptRef | null;
  anyTarget: (/** Player or planeswalker. */ face: boolean) => number[];
  amount: (word: string) => ScriptAmount | null;
  quantity: (text: string) => ScriptAmount | null;
  condition: (text: string) => ScriptCondition | null;
  effect: (text: string, about: 'SELF' | 'HURT') => AbilityScript | null;
  /** Printed on a permanent: it can't have targets nor last "this turn". */
  printed: boolean;
}

const ANY: PermFilter = { types: [], subtypes: [] };
const POINTED = /^(?:it|him|her|them|that (?:creature|permanent|planeswalker)|those (?:creatures|permanents)|(?:(?:up to )?(?:one|two|three|x|any number of) (?:other )?)?(?:another |other )?target .+|one or two target .+)$/i;

function readTo(raw: string, read: ShieldReader): ShieldTo | null {
  const to: ShieldTo = {};
  const one = (part: string): boolean => {
    if (/^you$/i.test(part)) to.player = 'YOU';
    else if (/^(?:a |each |any )?players?$/i.test(part)) to.player = 'ANY';
    else if (/^(?:an opponent|(?:your )?opponents|each opponent)$/i.test(part)) to.player = 'OPPONENT';
    else if (/^(?:any target|target player or planeswalker)$/i.test(part) && !read.printed) to.slots = read.anyTarget(/player/i.test(part));
    else if (/^~$/.test(part) || /^(?:enchanted|equipped|fortified) (?:creature|permanent|land|artifact|planeswalker)$/i.test(part) || POINTED.test(part)) {
      if (read.printed && /\btarget\b/i.test(part)) return false;
      const ref = read.ref(part);
      if (!ref) return false;
      to.refs = [...(to.refs ?? []), ref];
    } else {
      const filter = parsePermFilter(part.replace(/^(?:an?|each|all|any) /i, '').replace(/^another /i, 'other '));
      if (!filter) return false;
      to.perms = [...(to.perms ?? []), filter];
    }
    return true;
  };
  if (/^(?:you|(?:a |each )?players?|~|(?:a|each) (?:permanent|creature))\b.*(?: and\/or | and | or )/i.test(raw)) {
    return raw.split(/, and\/or |,? and |,? or | and\/or |, /i).every(one) ? to : null;
  }
  return one(raw) ? to : null;
}

function readBy(raw: string, read: ShieldReader): ShieldBy | null {
  let text = raw.trim();
  const by: ShieldBy = {};
  const except = text.match(/^creatures other than (.+)$/i);
  if (except) {
    const ref = read.ref(except[1]);
    return ref && { perms: { ...ANY, types: ['creature'] }, except: ref };
  }
  if (/^(?:~|(?:enchanted|equipped) (?:creature|permanent|land|artifact))$/i.test(text) || POINTED.test(text)) {
    if (/\bspells?$/i.test(text) || (read.printed && /\btarget\b/i.test(text))) return null;
    const ref = read.ref(text);
    return ref && { refs: [ref] };
  }
  text = text.replace(/^(?:an?|any|all|each) /i, '').replace(/^(\w+) (creatures) and (\w+) creatures$/i, '$1 or $3 $2');
  if (/^creatures? (?:blocking (?:it|~)|(?:it's|~ is) blocking|blocked by (?:it|~))$/i.test(text)) return { perms: { ...ANY, types: ['creature'] }, facing: true };
  const chosen = text.match(/^(.+?) of your choice$/i);
  if (chosen) {
    by.choice = true;
    text = chosen[1];
  }
  const owned = text.match(/^(.+?) (you control|you don't control|an opponent controls|your opponents control)$/i);
  if (owned) {
    by.controller = /^you control$/i.test(owned[2]) ? 'YOU' : 'OPPONENT';
    text = owned[1];
  }
  if (/^(?:instant and sorcery )?spells?$/i.test(text)) return { ...by, cards: { ...ANY, types: /^instant/i.test(text) ? ['instant', 'sorcery'] : [] } };
  const source = text.match(/^(?:(.+?) )?sources?$/i);
  if (source) {
    if (!source[1]) return { ...by, perms: ANY, cards: ANY };
    const words = source[1].replace(/ sources?(?= and | or |,)/gi, '').replace(/ and\/or | and /gi, ' or ');
    const perms = parsePermFilter(`${words} permanent`) ?? parsePermFilter(words);
    const cards = parseCardFilter(`${words} card`);
    return perms && { ...by, perms, ...(cards ? { cards } : {}) };
  }
  const perms = parsePermFilter(text);
  // "Creatures" alone also covers creature spells, but those never deal damage from the stack.
  return perms && { ...by, perms };
}

const SPAN = / (this turn|this combat)(?=$| (?:to|by) )/i;

/** The first sentence; `rest` is what it says after "prevent that damage". */
function readHead(sentence: string, read: ShieldReader): { shields: Shield[]; rest: string; passing: boolean } | null {
  const passing = SPAN.test(sentence) || / this turn, prevent /i.test(sentence);
  const text = sentence.replace(SPAN, '').replace(/ this turn(?=, prevent )/i, '');
  const kind = (word: string | undefined): Pick<Shield, 'combat'> => (word ? { combat: !/^non/i.test(word) } : {});
  const sides = (to: string | undefined, by: string | undefined): Pick<Shield, 'to' | 'by'> | null => {
    // Targets are numbered in the order they are written.
    const byFirst = by !== undefined && to !== undefined && sentence.indexOf(by) < sentence.indexOf(to);
    const early = byFirst ? readBy(by!, read) : undefined;
    const at = to === undefined ? undefined : readTo(to, read);
    const from = by === undefined ? undefined : (early ?? readBy(by, read));
    return at === null || from === null || early === null ? null : { ...(at ? { to: at } : {}), ...(from ? { by: from } : {}) };
  };
  const make = (shield: Omit<Shield, 'to' | 'by'>, to: string | undefined, by: string | undefined, rest = '') => {
    const both = sides(to, by);
    return both && { shields: [{ ...shield, ...both }], rest, passing };
  };
  let m: RegExpMatchArray | null;

  if ((m = text.match(/^(combat |noncombat )?damage(?: that would be dealt by (.+?))? can't be prevented$/i))) return make({ sure: true, stops: 'ALL', ...kind(m[1]) }, undefined, m[2]);

  if ((m = text.match(/^prevent all (combat |noncombat )?damage (?:that would be )?dealt to and dealt by (.+)$/i))) {
    const to = readTo(m[2], read);
    if (!to || to.player || to.slots) return null;
    const base: Shield = { stops: 'ALL', ...kind(m[1]) };
    const by: ShieldBy | null = to.refs ? { refs: to.refs } : to.perms?.length === 1 ? { perms: to.perms[0] } : null;
    return by && { shields: [{ ...base, to }, { ...base, by }], rest: '', passing };
  }
  if ((m = text.match(/^prevent all (combat |noncombat )?damage (?:that would be dealt)(?: to (.+?))?(?: by (.+))?$/i))) return make({ stops: 'ALL', ...kind(m[1]) }, m[2], m[3]);
  if ((m = text.match(/^prevent all (combat |noncombat )?damage (?:that )?(.+?) would deal(?: to (.+))?$/i))) return make({ stops: 'ALL', ...kind(m[1]) }, m[3], m[2]);

  if ((m = text.match(/^prevent the next (\w+) (combat |noncombat )?damage that would be dealt(?: to (.+?))?(?: by (.+?))?(?:, where x is (.+))?$/i))) {
    const next = m[5] && /^x$/i.test(m[1]) ? read.quantity(m[5]) : read.amount(m[1]);
    if (next === null) return null;
    // "You and/or permanents you control" share it; "each creature and each player" don't.
    return make({ stops: 'ALL', next, ...(m[3] && !/ and\/or /i.test(m[3]) ? { each: true } : {}), ...kind(m[2]) }, m[3], m[4]);
  }

  const HOW = '(that damage|half that damage, rounded (?:up|down)|all but \\d+ of that damage|\\w+ of that damage)';
  const size = (words: string, rest: string): { stops: Shield['stops']; rest: string } | null => {
    if (/^that damage$/i.test(words)) return { stops: 'ALL', rest };
    const half = words.match(/rounded (up|down)$/i);
    if (half) return { stops: { half: half[1].toUpperCase() as 'UP' | 'DOWN' }, rest };
    const but = words.match(/^all but (\d+)/i);
    if (but) return { stops: { allBut: Number(but[1]) }, rest };
    const word = words.split(' ')[0];
    const where = rest.match(/^, where x is ([^.]+)/i);
    const some = where && /^x$/i.test(word) ? read.quantity(where[1]) : read.amount(word);
    return some === null ? null : { stops: { some }, rest: where ? rest.slice(where[0].length) : rest };
  };
  if ((m = text.match(new RegExp(`^the next time (.+?) would deal (combat |noncombat )?damage(?: to (.+?))?, prevent ${HOW}(.*)$`, 'i')))) {
    const how = size(m[4], m[5]);
    return how && make({ stops: how.stops, once: true, ...kind(m[2]) }, m[3], m[1], how.rest);
  }
  if ((m = text.match(new RegExp(`^if (.+?) would deal (?:(\\d+) or less )?(combat |noncombat )?damage to (.+?), prevent ${HOW}(.*)$`, 'i')))) {
    const how = size(m[5], m[6]);
    return how && make({ stops: how.stops, ...(m[2] ? { atMost: Number(m[2]) } : {}), ...kind(m[3]) }, m[4], m[1], how.rest);
  }
  if ((m = text.match(new RegExp(`^if (?:(combat |noncombat )?damage would be dealt to (.+?)( while it has (?:a|one or more) .+? counters? on it)?|(.+?) would be dealt (combat |noncombat )?damage), prevent ${HOW}(.*)$`, 'i')))) {
    const how = size(m[6], m[7]);
    const seen = m[3] ? parsePermFilter(`permanent${m[3].replace(/^ while it has/i, ' with')}`) : undefined;
    return how && seen !== null ? make({ stops: how.stops, ...(seen ? { while: seen } : {}), ...kind(m[1] ?? m[5]) }, m[2] ?? m[4], undefined, how.rest) : null;
  }
  return null;
}

/** "Prevented this way" in the words the reader of effects knows for "what the event was worth". */
const plainThen = (text: string): string =>
  text
    .trim()
    .replace(/^(?:,? ?then |,? ?and |, ?|\. ?)/i, '')
    .replace(/\bexile cards from the top of your library equal to the damage prevented this way\b/gi, 'exile that many cards from the top of your library')
    .replace(/\b(?:if|when) (?:any )?damage is prevented this way, /gi, '')
    .replace(/(^|\. )for each 1 damage prevented this way, (put|create|remove) an? ([^.]+)/gi, (_, head: string, verb: string, what: string) => `${head}${verb} that many ${many(what)}`)
    .replace(/\b(put|create|remove) an? ([^.]+?) for each 1 damage prevented this way/gi, (_, verb: string, what: string) => `${verb} that many ${many(what)}`)
    .replace(/\blife equal to the damage prevented this way\b/gi, 'that much life')
    .replace(/\b(draws?|mills?|exiles?|discards?) cards equal to the damage prevented this way\b/gi, '$1 that many cards')
    .replace(/\b(?:that|the) source's controller\b/gi, 'that player');

const many = (what: string) => what.replace(/\b(counter|token)\b/i, '$1s');

const FOLLOWS = /^\s*(?:[^.]*\bprevented this way\b[^.]*|the source's controller [^.]+|put (?:a|that many) [-+]1\/[-+]1 counters? on (?:it|~|that creature)[^.]*|remove (?:a|that many) [-+]1\/[-+]1 counters? from (?:it|~)[^.]*)(?:\.|$)/i;

/** Reads a prevention sentence at the start of `left`, with the ones after it that say "prevented this way". */
export function readShields(left: string, read: ShieldReader): { shields: Shield[]; used: number; passing: boolean; until: 'TURN' | 'NEXT_TURN' } | null {
  const lead = left.match(/^(until your next turn|until end of turn), /i)?.[0] ?? '';
  const sort = /^(?:as long as .+?, |during your turn, )?(?:prevent |the next time |if .+? would .+?, prevent |(?:combat |noncombat )?damage [^.]*can't be prevented)/i;
  if (!sort.test(left.slice(lead.length))) return null;
  const stop = left.search(/\.(?:\s|$)/);
  let used = stop < 0 ? left.length : stop + 1;
  let first = left.slice(lead.length, stop < 0 ? left.length : stop).trim();
  let condition: ScriptCondition | undefined;
  const when = first.match(/^(?:as long as (.+?), |(during your turn), )(?=prevent |if )/i);
  if (when) {
    const cond = read.condition(when[1] ?? "it's your turn");
    if (!cond || !read.printed) return null;
    condition = cond;
    first = first.slice(when[0].length);
  }
  const head = readHead(first, read);
  if (!head) return null;
  const passing = head.passing || Boolean(lead);
  if (passing === read.printed) return null;
  let rest = head.rest;
  for (let more = left.slice(used).match(FOLLOWS); more; more = left.slice(used).match(FOLLOWS)) {
    rest += `${rest && !/\.\s*$/.test(rest) ? '. ' : ' '}${more[0].trim()}`;
    used += more[0].length;
  }
  rest = plainThen(rest).trim();
  let then: AbilityScript | undefined;
  if (rest) {
    const refs = head.shields[0].to?.refs;
    const self = refs?.length === 1 && refs[0].ref === 'SELF';
    const script = read.effect(`${rest[0].toUpperCase()}${rest.slice(1).replace(/\.?$/, '.')}`, self ? 'SELF' : 'HURT');
    if (!script || head.shields.length > 1) return null;
    then = script;
  }
  const shields = head.shields.map((s) => ({ ...s, ...(condition ? { condition } : {}), ...(then ? { then } : {}) }));
  return { shields, used, passing, until: /next turn/i.test(lead) ? 'NEXT_TURN' : 'TURN' };
}
