/**
 * Strict reader for the effect and the cost of activated abilities ("{T}: Create X 1/1 red
 * Goblin creature tokens, where X is ..."). Every word has to be understood: a sentence that is
 * only partly known gives `null`, so an ability never does something its text doesn't say.
 */

export interface PermFilter {
  /** Any of these card types; empty = any permanent. */
  types: string[];
  /** Any of these subtypes. */
  subtypes: string[];
  controller?: 'YOU' | 'OPPONENT';
  other?: boolean;
  tapped?: boolean;
  attacking?: boolean;
  blocking?: boolean;
  nonland?: boolean;
  noncreature?: boolean;
  nontoken?: boolean;
  token?: boolean;
  legendary?: boolean;
  /** All of these types at once ("artifact creature"). */
  allTypes?: string[];
  maxPower?: number;
  minPower?: number;
  maxMv?: number;
  withKeyword?: string;
  withoutKeyword?: string;
}

export interface CardFilter {
  types: string[];
  subtypes: string[];
  basic?: boolean;
  maxMv?: number;
  permanent?: boolean;
}

export type ScriptAmount =
  | number
  | { of: 'COUNT'; filter: PermFilter; times: number }
  | { of: 'HAND' | 'GRAVEYARD' | 'SOURCE_POWER'; times: number };

export type ScriptRef = { ref: 'SELF' } | { ref: 'TARGET' } | { ref: 'EACH'; filter: PermFilter };
export type ScriptPlayers = 'YOU' | 'EACH_OPPONENT' | 'EACH_PLAYER' | 'TARGET';

export interface ScriptToken {
  power: number;
  toughness: number;
  subtype: string;
  keywords: string[];
  artifact?: boolean;
}

export type ScriptOp =
  | { op: 'TOKEN'; amount: ScriptAmount; token: ScriptToken; tapped?: boolean }
  | { op: 'ARTIFACT_TOKEN'; amount: ScriptAmount; kind: string; tapped?: boolean }
  | { op: 'COUNTERS'; amount: ScriptAmount; counter: 'plusOne' | 'minusOne' | 'charge' | 'stun'; on: ScriptRef }
  | { op: 'KEYWORD_COUNTER'; keyword: string; on: ScriptRef }
  | { op: 'PUMP'; power: ScriptAmount; toughness: ScriptAmount; keywords: string[]; on: ScriptRef }
  | { op: 'RESTRICT'; what: "Can't Be Blocked" | "Can't Block"; on: ScriptRef }
  | { op: 'DRAW' | 'DISCARD' | 'MILL' | 'GAIN_LIFE' | 'LOSE_LIFE'; amount: ScriptAmount; who: ScriptPlayers }
  | { op: 'DAMAGE'; amount: ScriptAmount; to: ScriptPlayers | ScriptRef }
  | { op: 'DESTROY' | 'EXILE' | 'BOUNCE' | 'TAP' | 'UNTAP' | 'SACRIFICE'; on: ScriptRef }
  | { op: 'FIGHT'; on: ScriptRef }
  | { op: 'SCRY' | 'SURVEIL'; amount: number }
  | { op: 'IMPULSE'; amount: number }
  | { op: 'LOOK'; amount: number; rest: 'BOTTOM' | 'GRAVEYARD' }
  | {
      op: 'MOVE_CARD';
      from: 'LIBRARY' | 'GRAVEYARD' | 'HAND' | 'ANY_GRAVEYARD';
      to: 'HAND' | 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED' | 'EXILE' | 'LIBRARY_BOTTOM';
      filter: CardFilter;
      amount: number;
      optional?: boolean;
    }
  | { op: 'EXILE_GRAVEYARD'; who: ScriptPlayers }
  | { op: 'ANIMATE'; power?: number; toughness?: number; keywords: string[] }
  | { op: 'ADAPT'; amount: number }
  | { op: 'PROLIFERATE' };

export interface ScriptTarget {
  /** Permanent that may be chosen; absent when only players can. */
  filter?: PermFilter;
  players?: 'ANY' | 'OPPONENT';
  optional?: boolean;
}

export interface AbilityScript {
  ops: ScriptOp[];
  target?: ScriptTarget;
}

export interface AbilityCost {
  mana: string;
  tap: boolean;
  sacrificeSelf: boolean;
  exileSelf: boolean;
  life: number;
  sacrifice?: { filter: PermFilter; count: number };
  discard: number;
  discardFilter?: CardFilter;
  removeCounters?: { counter: 'plusOne' | 'charge'; count: number };
  tapOthers?: { filter: PermFilter; count: number };
}

export interface AbilityLimits {
  text: string;
  ownTurn?: boolean;
  sorcery?: boolean;
  oncePerTurn?: boolean;
  once?: boolean;
}

const NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, another: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const NUM = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|x|\\d+)';

const KEYWORDS = [
  'flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'hexproof', 'indestructible',
  'lifelink', 'menace', 'reach', 'trample', 'vigilance', 'defender', 'prowess', 'shroud',
];
const KW = `(?:${KEYWORDS.join('|')})`;
const KW_LIST = `${KW}(?:(?:, and |, | and )${KW})*`;
const titleCase = (text: string) => text.replace(/\b\w/g, (c) => c.toUpperCase());
const keywordsOf = (list: string) => [...list.toLowerCase().matchAll(new RegExp(KW, 'g'))].map((m) => titleCase(m[0]));

const TYPES = ['creature', 'artifact', 'enchantment', 'land', 'planeswalker', 'battle'];
const ARTIFACT_TOKENS = ['Treasure', 'Food', 'Clue', 'Blood', 'Map', 'Junk', 'Powerstone', 'Gold', 'Lander'];

function singular(word: string): string {
  if (/^elves$/i.test(word)) return 'Elf';
  if (/^(?:dwar|wol|wer?ewol)ves$/i.test(word)) return word.replace(/ves$/, 'f');
  if (/^(?:mice|oxen|fish|sheep|merfolk|kithkin|eldrazi|samurai|plains)$/i.test(word)) {
    return /^mice$/i.test(word) ? 'Mouse' : /^oxen$/i.test(word) ? 'Ox' : word;
  }
  if (/(?:allies|faeries|harpies|mercenaries|pegasi)$/i.test(word)) {
    return /^faeries$/i.test(word) ? 'Faerie' : word.replace(/ies$/i, 'y');
  }
  if (/(?:ss|us)$/i.test(word)) return word;
  return word.replace(/s$/, '');
}

/** "other Goblins you control", "tapped creature an opponent controls", "artifact or enchantment"... */
export function parsePermFilter(raw: string): PermFilter | null {
  const filter: PermFilter = { types: [], subtypes: [] };
  let text = raw.trim();
  const cut = (rx: RegExp, apply: (m: RegExpMatchArray) => void): boolean => {
    const m = text.match(rx);
    if (!m) return false;
    text = text.replace(rx, '').trim();
    apply(m);
    return true;
  };
  for (let again = true; again; ) {
    again =
      cut(/ you control$/i, () => (filter.controller = 'YOU')) ||
      cut(/ (?:an opponent controls|your opponents control|you don't control|that player controls)$/i, () => (filter.controller = 'OPPONENT')) ||
      cut(/ with power (\d+) or less$/i, (m) => (filter.maxPower = Number(m[1]))) ||
      cut(/ with power (\d+) or greater$/i, (m) => (filter.minPower = Number(m[1]))) ||
      cut(/ with mana value (\d+) or less$/i, (m) => (filter.maxMv = Number(m[1]))) ||
      cut(new RegExp(` with (${KW})$`, 'i'), (m) => (filter.withKeyword = titleCase(m[1].toLowerCase()))) ||
      cut(new RegExp(` without (${KW})$`, 'i'), (m) => (filter.withoutKeyword = titleCase(m[1].toLowerCase())));
  }
  for (let again = true; again; ) {
    again =
      cut(/^(?:other|another) /i, () => (filter.other = true)) ||
      cut(/^tapped /i, () => (filter.tapped = true)) ||
      cut(/^untapped /i, () => (filter.tapped = false)) ||
      cut(/^attacking or blocking /i, () => {
        filter.attacking = true;
        filter.blocking = true;
      }) ||
      cut(/^attacking /i, () => (filter.attacking = true)) ||
      cut(/^blocking /i, () => (filter.blocking = true)) ||
      cut(/^nonland /i, () => (filter.nonland = true)) ||
      cut(/^noncreature /i, () => (filter.noncreature = true)) ||
      cut(/^nontoken /i, () => (filter.nontoken = true)) ||
      cut(/^legendary /i, () => (filter.legendary = true));
  }
  if (/^permanents?$/i.test(text)) return filter;
  if (/^tokens?$/i.test(text)) return { ...filter, token: true };
  if (/^artifact creatures?$/i.test(text)) return { ...filter, allTypes: ['artifact', 'creature'] };
  if (/^enchantment creatures?$/i.test(text)) return { ...filter, allTypes: ['enchantment', 'creature'] };
  const words = text.split(/, or |, and |, | and\/or | or | and /).filter(Boolean);
  if (words.length === 0) return null;
  for (const word of words) {
    const type = TYPES.find((t) => word.toLowerCase() === t || word.toLowerCase() === `${t}s`);
    if (type) filter.types.push(type);
    else {
      const sub = word.match(/^([A-Z][a-z]+)(?: creatures?)?$/);
      if (!sub) return null;
      filter.subtypes.push(singular(sub[1]));
    }
  }
  return filter;
}

/** "basic land", "creature", "Forest or Plains", "instant or sorcery"; '' = any card. */
export function parseCardFilter(raw: string): CardFilter | null {
  const filter: CardFilter = { types: [], subtypes: [] };
  let text = raw.trim();
  const mv = text.match(/ with mana value (\d+) or less$/i);
  if (mv) {
    filter.maxMv = Number(mv[1]);
    text = text.slice(0, -mv[0].length);
  }
  text = text.replace(/ ?\bcards?$/i, '').trim();
  if (/^basic /i.test(text)) {
    filter.basic = true;
    text = text.replace(/^basic /i, '');
  }
  if (!text) return filter;
  if (/^permanent$/i.test(text)) return { ...filter, permanent: true };
  for (const word of text.split(/, or |, | or /)) {
    const low = word.toLowerCase();
    if ([...TYPES, 'instant', 'sorcery'].includes(low)) filter.types.push(low);
    else if (/^[A-Z][a-z]+$/.test(word)) filter.subtypes.push(singular(word));
    else return null;
  }
  return filter;
}

interface Context {
  target?: ScriptTarget;
  x?: ScriptAmount;
}

function parseCount(raw: string): ScriptAmount | null {
  const text = raw.trim();
  if (/^cards in your hand$/i.test(text)) return { of: 'HAND', times: 1 };
  if (/^cards in your graveyard$/i.test(text)) return { of: 'GRAVEYARD', times: 1 };
  const filter = parsePermFilter(text);
  return filter ? { of: 'COUNT', filter, times: 1 } : null;
}

/** "the number of Goblins you control", "~'s power". */
function parseQuantity(raw: string): ScriptAmount | null {
  const text = raw.trim();
  if (/^(?:~'s|its) power$/i.test(text)) return { of: 'SOURCE_POWER', times: 1 };
  const m = text.match(/^the number of (.+)$/i);
  return m ? parseCount(m[1]) : null;
}

function amountOf(word: string, ctx: Context): ScriptAmount | null {
  const low = word.toLowerCase();
  if (low === 'x') return ctx.x ?? null;
  const n = NUMBERS[low] ?? Number.parseInt(low, 10);
  return Number.isFinite(n) ? n : null;
}

const fixed = (word: string, ctx: Context): number | null => {
  const n = amountOf(word, ctx);
  return typeof n === 'number' ? n : null;
};

function setTarget(ctx: Context, target: ScriptTarget): boolean {
  if (ctx.target) return false;
  ctx.target = target;
  return true;
}

/** Who a sentence is about. Registers the ability's (single) target when it names one. */
function parseRef(raw: string, ctx: Context): ScriptRef | null {
  const text = raw.trim();
  if (text === '~') return { ref: 'SELF' };
  if (/^(?:it|that (?:creature|permanent|artifact|land))$/i.test(text)) return { ref: ctx.target ? 'TARGET' : 'SELF' };
  const t = text.match(/^(up to one )?(other |another )?target (.+)$/i);
  if (t) {
    const filter = parsePermFilter(`${t[2] ? 'other ' : ''}${t[3]}`);
    return filter && setTarget(ctx, { filter, optional: Boolean(t[1]) || undefined }) ? { ref: 'TARGET' } : null;
  }
  const each = text.match(/^(?:each|all) (.+)$/i);
  if (each) {
    const filter = parsePermFilter(each[1]);
    return filter && { ref: 'EACH', filter };
  }
  // "Creatures you control", "Other Dragons you control": plural without an article.
  if (/ (?:you control|your opponents control)$/i.test(text) && !/^(?:a|an|the|target) /i.test(text)) {
    const filter = parsePermFilter(text);
    return filter && { ref: 'EACH', filter };
  }
  return null;
}

function parsePlayers(raw: string, ctx: Context): ScriptPlayers | null {
  const text = raw.trim().toLowerCase();
  if (text === '' || text === 'you') return 'YOU';
  if (text === 'each opponent') return 'EACH_OPPONENT';
  if (text === 'each player') return 'EACH_PLAYER';
  if (text === 'that player') return ctx.target?.players ? 'TARGET' : null;
  if (text === 'target player') return setTarget(ctx, { players: 'ANY' }) ? 'TARGET' : null;
  if (text === 'target opponent') return setTarget(ctx, { players: 'OPPONENT' }) ? 'TARGET' : null;
  return null;
}

function parseTokens(text: string, ctx: Context): ScriptOp | null {
  const m = text.match(new RegExp(`^create (${NUM}) (tapped )?(.+)$`, 'i'));
  if (!m) return null;
  const amount = amountOf(m[1], ctx);
  if (amount === null) return null;
  const tapped = m[2] ? true : undefined;
  const plain = m[3].match(/^(\w+) tokens?$/);
  if (plain) return ARTIFACT_TOKENS.includes(plain[1]) ? { op: 'ARTIFACT_TOKEN', amount, kind: plain[1].toUpperCase(), tapped } : null;
  const colors = '(?:white|blue|black|red|green|colorless)';
  const c = m[3].match(
    new RegExp(
      `^(\\d+)/(\\d+) ${colors}(?:(?:, and |, | and )${colors})* ([A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z'-]*)*) (artifact |enchantment )?creature tokens?(?: with (${KW_LIST}))?$`
    )
  );
  if (!c) return null;
  return {
    op: 'TOKEN',
    amount,
    tapped,
    token: {
      power: Number(c[1]),
      toughness: Number(c[2]),
      subtype: c[3],
      artifact: c[4]?.startsWith('artifact') || undefined,
      keywords: c[5] ? keywordsOf(c[5]) : [],
    },
  };
}

function parseSimple(raw: string, ctx: Context): ScriptOp[] | null {
  let text = raw.trim().replace(/^then /i, '').replace(/^until end of turn, (.+)$/i, '$1 until end of turn');
  if (!text) return [];
  if (/^it's still an? [a-z]+$/i.test(text)) return [];
  const saved = { ...ctx };
  const undo = (): null => {
    ctx.target = saved.target;
    ctx.x = saved.x;
    return null;
  };

  const where = text.match(/^(.+?),? where x is (.+)$/i);
  if (where) {
    const x = parseQuantity(where[2]);
    if (!x) return null;
    ctx.x = x;
    text = where[1];
  }
  const forEach = text.match(/^(.+) for each (.+)$/i);
  if (forEach) {
    const count = parseCount(forEach[2]);
    if (!count || typeof count === 'number') return undo();
    const base = parseSimple(forEach[1], ctx);
    if (!base || base.length !== 1 || !('amount' in base[0]) || typeof base[0].amount !== 'number') return undo();
    if (!['TOKEN', 'ARTIFACT_TOKEN', 'COUNTERS', 'DRAW', 'GAIN_LIFE', 'LOSE_LIFE', 'DAMAGE'].includes(base[0].op)) return undo();
    return [{ ...base[0], amount: { ...count, times: base[0].amount } } as ScriptOp];
  }

  const one = (op: ScriptOp | null): ScriptOp[] | null => (op ? [op] : undo());
  let m: RegExpMatchArray | null;

  if (/^create /i.test(text)) return one(parseTokens(text, ctx));

  if ((m = text.match(new RegExp(`^put (${NUM}) (\\+1/\\+1|-1/-1|charge|stun) counters? on (.+)$`, 'i')))) {
    const amount = amountOf(m[1], ctx);
    const on = parseRef(m[3], ctx);
    const counter = ({ '+1/+1': 'plusOne', '-1/-1': 'minusOne', charge: 'charge', stun: 'stun' } as const)[
      m[2].toLowerCase() as '+1/+1' | '-1/-1' | 'charge' | 'stun'
    ];
    return one(amount !== null && on ? { op: 'COUNTERS', amount, counter, on } : null);
  }
  if ((m = text.match(new RegExp(`^put an? (${KW}) counter on (.+)$`, 'i')))) {
    const on = parseRef(m[2], ctx);
    return one(on && { op: 'KEYWORD_COUNTER', keyword: titleCase(m[1].toLowerCase()), on });
  }
  if ((m = text.match(new RegExp(`^(.+?) gets? ([+-])(\\d+|x)/([+-])(\\d+|x)(?: and gains? (${KW_LIST}))? until end of turn$`, 'i')))) {
    const on = parseRef(m[1], ctx);
    const part = (sign: string, word: string): ScriptAmount | null => {
      const n = amountOf(word, ctx);
      if (n === null || sign === '+') return n;
      return typeof n === 'number' ? -n : { ...n, times: -n.times };
    };
    const power = part(m[2], m[3]);
    const toughness = part(m[4], m[5]);
    return one(on && power !== null && toughness !== null ? { op: 'PUMP', power, toughness, keywords: m[6] ? keywordsOf(m[6]) : [], on } : null);
  }
  if ((m = text.match(new RegExp(`^(.+?) gains? (${KW_LIST}) until end of turn$`, 'i')))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'PUMP', power: 0, toughness: 0, keywords: keywordsOf(m[2]), on });
  }
  if ((m = text.match(/^(.+?) can't (be blocked|block) this turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'RESTRICT', what: /^be/i.test(m[2]) ? "Can't Be Blocked" : "Can't Block", on });
  }
  if ((m = text.match(new RegExp(`^(.*?) ?\\b(draw|discard|mill)s? (${NUM}) cards?$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[3], ctx);
    return one(who && amount !== null ? { op: m[2].toUpperCase() as 'DRAW' | 'DISCARD' | 'MILL', amount, who } : null);
  }
  if ((m = text.match(new RegExp(`^(.*?) ?\\b(gain|lose)s? (${NUM}) life$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[3], ctx);
    return one(who && amount !== null ? { op: /^gain/i.test(m[2]) ? 'GAIN_LIFE' : 'LOSE_LIFE', amount, who } : null);
  }
  if ((m = text.match(/^(you )?(gain|lose) life equal to (.+)$/i))) {
    const amount = parseQuantity(m[3]);
    return one(amount !== null ? { op: /^gain/i.test(m[2]) ? 'GAIN_LIFE' : 'LOSE_LIFE', amount, who: 'YOU' } : null);
  }
  m = text.match(new RegExp(`^(?:~|it) deals (${NUM}) damage to (.+)$`, 'i'));
  const equal = m ? null : text.match(/^(?:~|it) deals damage equal to (.+?) to (any target|target .+|each .+)$/i);
  // After a target, "it" may be that target dealing the damage.
  if ((m || equal) && ctx.target && /^it/i.test(text)) return undo();
  if (m || equal) {
    const amount = m ? amountOf(m[1], ctx) : parseQuantity(equal![1]);
    const to = (m ? m[2] : equal![2]).trim();
    if (amount === null) return undo();
    if (/^any target$/i.test(to)) {
      return one(
        setTarget(ctx, { filter: { types: ['creature', 'planeswalker'], subtypes: [] }, players: 'ANY' })
          ? { op: 'DAMAGE', amount, to: 'TARGET' }
          : null
      );
    }
    const both = to.match(/^(each (?:other )?creature)(?: without flying)? and each (player|opponent)$/i);
    if (both) {
      const ref = parseRef(to.replace(/ and each (?:player|opponent)$/i, ''), ctx);
      if (!ref) return undo();
      return [
        { op: 'DAMAGE', amount, to: ref },
        { op: 'DAMAGE', amount, to: /player/i.test(both[2]) ? 'EACH_PLAYER' : 'EACH_OPPONENT' },
      ];
    }
    const planeswalkerToo = to.match(/^target (player|opponent) or planeswalker$/i);
    if (planeswalkerToo) {
      const players = /player/i.test(planeswalkerToo[1]) ? 'ANY' : 'OPPONENT';
      return one(setTarget(ctx, { filter: { types: ['planeswalker'], subtypes: [] }, players }) ? { op: 'DAMAGE', amount, to: 'TARGET' } : null);
    }
    const who = parsePlayers(to, ctx) ?? parseRef(to, ctx);
    return one(who && { op: 'DAMAGE', amount, to: who });
  }

  if ((m = text.match(/^exile target (.*?)cards? from (a|your) graveyard$/i))) {
    const filter = parseCardFilter(m[1]);
    return one(filter && { op: 'MOVE_CARD', from: /your/i.test(m[2]) ? 'GRAVEYARD' : 'ANY_GRAVEYARD', to: 'EXILE', filter, amount: 1 });
  }
  if ((m = text.match(/^exile (target player|target opponent|each player|each opponent)'s graveyard$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'EXILE_GRAVEYARD', who });
  }
  if ((m = text.match(new RegExp(`^exile the top (?:(${NUM}) )?cards? of your library$`, 'i')))) {
    const amount = fixed(m[1] ?? 'one', ctx);
    return one(amount !== null ? { op: 'IMPULSE', amount } : null);
  }
  if ((m = text.match(/^(?:return|put) (up to one )?(?:other )?target (.*?cards?(?: with mana value \d+ or less)?) from your graveyard (?:to|onto|into|on) (your hand|the battlefield|the battlefield tapped|the bottom of your library)$/i))) {
    const filter = parseCardFilter(m[2]);
    const to = /hand/i.test(m[3]) ? 'HAND' : /tapped/i.test(m[3]) ? 'BATTLEFIELD_TAPPED' : /bottom/i.test(m[3]) ? 'LIBRARY_BOTTOM' : 'BATTLEFIELD';
    return one(filter && { op: 'MOVE_CARD', from: 'GRAVEYARD', to, filter, amount: 1, optional: Boolean(m[1]) || undefined });
  }
  if ((m = text.match(/^you may put an? (.*?)card from your hand onto the battlefield( tapped)?$/i))) {
    const filter = parseCardFilter(m[1]);
    return one(filter && { op: 'MOVE_CARD', from: 'HAND', to: m[2] ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD', filter, amount: 1, optional: true });
  }

  if ((m = text.match(/^(destroy|exile|tap|untap|sacrifice) (.+)$/i))) {
    const on = parseRef(m[2], ctx);
    const op = m[1].toUpperCase() as 'DESTROY' | 'EXILE' | 'TAP' | 'UNTAP' | 'SACRIFICE';
    return one(on && !(op === 'SACRIFICE' && on.ref !== 'SELF') ? { op, on } : null);
  }
  if ((m = text.match(/^return (.+?) to (?:its|their) owner(?:'s|s') hands?$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'BOUNCE', on });
  }
  if ((m = text.match(/^~ fights (.+)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on?.ref === 'TARGET' ? { op: 'FIGHT', on } : null);
  }
  if ((m = text.match(/^(scry|surveil) (\d+)$/i))) {
    return [{ op: m[1].toUpperCase() as 'SCRY' | 'SURVEIL', amount: Number(m[2]) }];
  }
  if ((m = text.match(/^adapt (\d+)$/i))) return [{ op: 'ADAPT', amount: Number(m[1]) }];
  if (/^proliferate$/i.test(text)) return [{ op: 'PROLIFERATE' }];
  if (/^(?:~|it) becomes an artifact creature until end of turn$/i.test(text)) return [{ op: 'ANIMATE', keywords: [] }];
  if (
    (m = text.match(
      new RegExp(
        `^(?:~|it) becomes an? (\\d+)/(\\d+) (?:(?:white|blue|black|red|green|colorless|legendary|and) |, )*(?:[A-Z][A-Za-z'-]+ )*(?:artifact |enchantment )?creature(?: with (${KW_LIST}|all creature types))?(?: in addition to its other types)? until end of turn$`
      )
    ))
  ) {
    return [
      { op: 'ANIMATE', power: Number(m[1]), toughness: Number(m[2]), keywords: m[3] === 'all creature types' ? ['Changeling'] : m[3] ? keywordsOf(m[3]) : [] },
    ];
  }
  return undo();
}

/** A sentence, or several joined by "and" / "then". */
function parseSentence(text: string, ctx: Context): ScriptOp[] | null {
  const whole = parseSimple(text, ctx);
  if (whole) return whole;
  for (const joint of [/, then /gi, /, and /gi, / and /gi, /, /g]) {
    for (const at of text.matchAll(joint)) {
      const saved = { ...ctx };
      const left = parseSimple(text.slice(0, at.index), ctx);
      const right = left && parseSentence(text.slice((at.index ?? 0) + at[0].length), ctx);
      if (left && right) return [...left, ...right];
      ctx.target = saved.target;
      ctx.x = saved.x;
    }
  }
  return null;
}

/** Takes "Activate only ..." out of the effect; null when a restriction isn't known. */
export function splitLimits(effect: string): AbilityLimits | null {
  const out: AbilityLimits = { text: effect };
  out.text = effect
    .replace(/(?:^|\s*)activate only ([^.]+)\.?/gi, (_, raw: string) => {
      const what = raw.toLowerCase().trim();
      for (const part of what.split(/ and only | and /)) {
        if (/^as a sorcery$/.test(part)) out.sorcery = true;
        else if (/^during your turn$/.test(part)) out.ownTurn = true;
        else if (/^once each turn$/.test(part)) out.oncePerTurn = true;
        else if (/^once$/.test(part)) out.once = true;
        else out.text = '\0';
      }
      return out.text === '\0' ? '\0' : '';
    })
    .trim();
  return out.text.includes('\0') ? null : out;
}

/** `text` must already name its source as "~" and have no reminder text. */
export function parseAbilityScript(text: string): AbilityScript | null {
  const clean = text.trim().replace(/\.$/, '');
  const ctx: Context = {};

  const look = clean.match(
    /^look at the top (\w+) cards of your library\. put one of (?:them|those cards) into your hand and the (?:rest|other) (on the bottom of your library(?: in (?:a random|any) order)?|into your graveyard)$/i
  );
  if (look) {
    const amount = fixed(look[1], ctx);
    return amount === null ? null : { ops: [{ op: 'LOOK', amount, rest: /graveyard/i.test(look[2]) ? 'GRAVEYARD' : 'BOTTOM' }] };
  }
  const search = clean.match(
    /^search your library for (a|an|up to (?:one|two|three)) (.*?)cards?, (?:reveal (?:it|that card|them|those cards), )?put (?:it|that card|them|those cards) (into your hand|onto the battlefield|onto the battlefield tapped), then shuffle$/i
  );
  if (search) {
    const filter = parseCardFilter(search[2]);
    const amount = fixed(search[1].replace(/^up to /i, ''), ctx);
    if (!filter || amount === null) return null;
    const to = /hand/i.test(search[3]) ? 'HAND' : /tapped/i.test(search[3]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    return { ops: [{ op: 'MOVE_CARD', from: 'LIBRARY', to, filter, amount, optional: true }] };
  }

  const ops: ScriptOp[] = [];
  const sentences = clean.split(/\.\s+/);
  for (let i = 0; i < sentences.length; i += 1) {
    const parsed = parseSentence(sentences[i], ctx);
    if (!parsed) return null;
    for (const op of parsed) {
      if (op.op !== 'IMPULSE') continue;
      // Exiling the top card only makes sense here with the permission to play it.
      if (!/^you may (?:play|cast) (?:it|that card|those cards|them) this turn$/i.test(sentences[i + 1] ?? '')) return null;
      i += 1;
    }
    ops.push(...parsed);
  }
  return ops.length > 0 ? { ops, target: ctx.target } : null;
}

/** Null when any part of the cost isn't known: an ability is never offered for less than it costs. */
export function parseAbilityCost(raw: string): AbilityCost | null {
  const cost: AbilityCost = { mana: '', tap: false, sacrificeSelf: false, exileSelf: false, life: 0, discard: 0 };
  for (const part of raw.split(/, /).map((p) => p.trim())) {
    let m: RegExpMatchArray | null;
    if (/^(?:\{[^}]+\})+$/.test(part)) {
      for (const [, sym] of part.matchAll(/\{([^}]+)\}/g)) {
        if (sym.toUpperCase() === 'T') cost.tap = true;
        else if (/^(?:\d+|[WUBRGC2](?:\/[WUBRGP])*)$/i.test(sym)) cost.mana += `{${sym.toUpperCase()}}`;
        else return null;
      }
    } else if (/^sacrifice ~$/i.test(part)) cost.sacrificeSelf = true;
    else if (/^exile ~$/i.test(part)) cost.exileSelf = true;
    else if ((m = part.match(/^pay (\d+) life$/i))) cost.life = Number(m[1]);
    else if ((m = part.match(new RegExp(`^sacrifice (${NUM}|another) (other )?(.+)$`, 'i')))) {
      const filter = parsePermFilter(m[3]);
      const count = NUMBERS[m[1].toLowerCase()] ?? Number.parseInt(m[1], 10);
      if (!filter || !count || cost.sacrifice) return null;
      cost.sacrifice = { filter: { ...filter, other: Boolean(m[2]) || /another/i.test(m[1]) || undefined }, count };
    } else if ((m = part.match(new RegExp(`^discard (${NUM}) (.*?)cards?$`, 'i')))) {
      const filter = parseCardFilter(m[2]);
      const count = NUMBERS[m[1].toLowerCase()] ?? Number.parseInt(m[1], 10);
      if (!filter || !count) return null;
      cost.discard = count;
      if (m[2].trim()) cost.discardFilter = filter;
    } else if ((m = part.match(new RegExp(`^remove (${NUM}) (\\+1/\\+1 |[a-z]+ )counters? from ~$`, 'i')))) {
      const kind = m[2].trim().toLowerCase();
      const count = NUMBERS[m[1].toLowerCase()] ?? Number.parseInt(m[1], 10);
      if (!count || kind === 'loyalty') return null;
      cost.removeCounters = { counter: kind === '+1/+1' ? 'plusOne' : 'charge', count };
    } else if ((m = part.match(new RegExp(`^tap (${NUM}|another) (other )?untapped (.+)$`, 'i')))) {
      const filter = parsePermFilter(m[3]);
      const count = NUMBERS[m[1].toLowerCase()] ?? Number.parseInt(m[1], 10);
      if (!filter || !count) return null;
      cost.tapOthers = { filter: { ...filter, tapped: false, other: Boolean(m[2]) || /another/i.test(m[1]) || undefined }, count };
    } else return null;
  }
  return cost;
}
