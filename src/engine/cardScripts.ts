import type { CardDef } from './types';
import { getCardRulesText } from './cardRules';
import { getDynamicCardRecord } from './dynamicCards';
import {
  KW,
  KW_LIST,
  keywordsOf,
  makeScript,
  NUM,
  NUMBERS,
  parseAbilityCost,
  chapterAbility,
  parseAbilityScript,
  parseCardFilter,
  parseCastCost,
  parseCopyChanges,
  parseModes,
  parsePermFilter,
  readAmount,
  readCondition,
  setOwnTextReader,
  type AbilityCost,
  type AbilityScript,
  type CardFilter,
  type CopyChanges,
  type PermFilter,
  type ScriptAmount,
  type ScriptOp,
  type ScriptCondition,
  type ScriptCounter,
  type ScriptMode,
  type ScriptPlayers,
  type ScriptRef,
} from './abilityScript';
import { readManaBonus, readStaticLine, type ManaBonus, type StaticAbility } from './staticText';

/**
 * What a card does, read line by line from its official text: the effect of a spell, triggered
 * abilities, loyalty abilities and saga chapters. A line that isn't fully understood stays with the
 * older readers, so nothing here ever runs half a sentence.
 */

/** Whose action or permanent a trigger watches. */
type Watch = { self: true; or?: PermFilter } | { attached: true; orSelf?: boolean } | { filter: PermFilter };

export type TriggerEvent =
  | {
      on: 'ENTERS' | 'DIES' | 'LEAVES' | 'ATTACKS' | 'BLOCKS' | 'BLOCKED' | 'BLOCKED_BY' | 'UNBLOCKED' | 'DAMAGED' | 'TARGETED' | 'TAPPED' | 'UNTAPPED' | 'COUNTERED' | 'HITS_CREATURE';
      what: Watch;
      batch?: boolean;
      alone?: boolean;
      /** At least this many other creatures attack too. */
      withOthers?: number;
      /** Attacks the holder's controller or their planeswalkers. */
      atYou?: boolean;
      /** TARGETED: whose spell or ability, and whether only spells count. */
      by?: 'YOU' | 'OPPONENT';
      spell?: boolean;
    }
  | { on: 'HITS_PLAYER'; what: Watch; batch?: boolean; anyDamage?: boolean; /** Planeswalkers too. */ walkers?: boolean }
  | { on: 'YOU_ATTACK'; min: number }
  | { on: 'CAST'; who: 'YOU' | 'OPPONENT' | 'ANY'; filter?: CardFilter; multi?: 'NONCREATURE'; nth?: number; self?: boolean; turn?: 'YOURS' | 'OTHERS'; /** Mana value equal to the counters on the source. */ mvCounters?: 'charge' }
  | { on: 'UPKEEP' | 'DRAW_STEP' | 'MAIN' | 'COMBAT' | 'END_COMBAT' | 'MAIN_2' | 'END_STEP'; whose: 'YOU' | 'EACH' | 'OPPONENT' | 'ATTACHED' }
  | { on: 'DRAWS' | 'DISCARDS' | 'GAINS_LIFE' | 'LOSES_LIFE'; who: 'YOU' | 'OPPONENT' | 'ANY'; nth?: number; batch?: boolean; /** Not the card of the draw step. */ extra?: boolean }
  | { on: 'SACRIFICES'; filter: PermFilter; who?: 'OPPONENT' | 'ANY' }
  | { on: 'CYCLED'; self: boolean }
  | { on: 'YARD_LEFT'; filter: CardFilter }
  /** A card put into a graveyard; `elsewhere`: from anywhere other than the battlefield. */
  | { on: 'YARD_ENTERED'; who: 'YOU' | 'OPPONENT' | 'ANY'; filter: CardFilter; batch?: boolean; elsewhere?: boolean }
  | { on: 'PLAYS_LAND' }
  | { on: 'SEARCHES'; who: 'YOU' | 'OPPONENT' | 'ANY' }
  /** The last named counter of the source is gone, or it never had one. */
  | { on: 'EMPTIED' }
  | { on: 'SCRIES'; kind?: 'SCRY' | 'SURVEIL' }
  | { on: 'LEVELED'; level: number }
  /** "Whenever the Ring tempts you". */
  | { on: 'TEMPTED' };

export interface CardTrigger {
  id: string;
  /** Printed line, without reminder text. */
  line: string;
  events: TriggerEvent[];
  condition?: ScriptCondition;
  script: AbilityScript;
  limit?: 'TURN' | 'ONCE';
}

export interface EntersWith {
  counter: ScriptCounter;
  amount: ScriptAmount;
  condition?: ScriptCondition;
  keywords?: string[];
}

export interface CardEmblem {
  text: string;
  trigger?: CardTrigger;
  statics?: StaticAbility[];
}

export interface CardScripts {
  /** One entry per way of casting it; a spell without modes has a single one. */
  spell: ScriptMode[] | null;
  triggers: CardTrigger[];
  entersWith: EntersWith[];
  /** What is simply true while it is on the battlefield. */
  statics: StaticAbility[];
  manaBonus: ManaBonus[];
  /** Emblems its abilities can give. */
  emblems: CardEmblem[];
  /** "As this enters, choose a creature type." */
  choosesType?: boolean;
  /** "As this enters, choose a basic land type." */
  choosesLandType?: boolean;
  /** "As this enters, choose a card name." */
  choosesName?: boolean;
  /** "You may have ~ enter as a copy of any creature on the battlefield". */
  entersAsCopy?: { filter: PermFilter; as: CopyChanges };
  /** "This enters tapped." */
  entersTapped?: boolean;
  /** Loyalty abilities, by their place on the card; null = not understood. */
  loyalty: Array<AbilityScript | null>;
  /** Saga chapters: `at` is the lore counter. */
  chapters: Array<{ at: number; script: AbilityScript | null }>;
  /** "Enchant land": what an Aura may be attached to; null when that isn't understood. */
  enchant?: PermFilter | null;
  /** "You may cast creature spells as though they had flash." */
  flashFor: CardFilter[];
  /** "As an additional cost to cast this spell, ...": charged with the mana. */
  castCost?: AbilityCost;
  /** The same when it says "discard a card or pay 3 life": one of these, chosen while casting. */
  castCostOptions?: AbilityCost[];
  /** The optional kicker cost. */
  kicker?: AbilityCost;
  /** The mana of "Replicate {1}", when the spell itself was understood. */
  replicate?: string;
  /** Text for the older readers: the lines nothing above took care of. */
  rest: string;
  /** Lines that look like abilities and that no reader here understands. */
  unread: string[];
}

export const stripReminder = (text: string) => text.replace(/\([^)]*\)/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ +\n/g, '\n').trim();

/** The card naming itself, by full name, short name or "this creature", becomes "~". */
export function nameSourceAsTilde(card: CardDef, text: string): string {
  const full = [getDynamicCardRecord(card.id)?.exactName, card.name]
    .flatMap((n) => (n ? n.split(' // ').map((x) => x.trim()) : []))
    .flatMap((n) => [n, n.split(',')[0], ...(/^[A-Z]\w+ (?:the|of) /.test(n) ? [n.split(' ')[0]] : [])])
    .sort((a, b) => b.length - a.length);
  let out = text;
  for (const name of new Set(full)) {
    if (name.length <= 2) continue;
    out = out.replace(new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g'), '~');
  }
  return out.replace(/\bthis (?:creature|artifact|enchantment|vehicle|equipment|land|permanent|token|aura|case|spacecraft|planeswalker|saga|class|battle|siege|mount)\b/gi, '~');
}

const NTH: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4 };

interface ReadEvent {
  events: TriggerEvent[];
  /** What "it" and "that player" are in the effect. */
  subject?: ScriptRef;
  player?: ScriptPlayers;
}

function watch(raw: string): Watch | null {
  const text = raw.trim();
  if (text === '~') return { self: true };
  if (/^your ring-bearer$/i.test(text)) return { filter: parsePermFilter(text)! };
  if (/^(?:enchanted|equipped) (?:creature|permanent|land|artifact)$/i.test(text)) return { attached: true };
  if (/^~ or (?:enchanted|equipped) creature$/i.test(text)) return { attached: true, orSelf: true };
  const both = text.match(/^~ or another (.+)$/i);
  if (both) {
    const or = parsePermFilter(both[1]);
    return or && { self: true, or: { ...or, other: true } };
  }
  const m = text.match(/^(a|an|another|one or more(?: other)?) (.+)$/i);
  if (!m) return null;
  const filter = parsePermFilter(m[2]);
  return filter && { filter: { ...filter, ...(/other/i.test(m[1]) ? { other: true } : {}) } };
}

const about = (what: Watch): ScriptRef => ('attached' in what && what.orSelf ? { ref: 'EVENT' } : 'self' in what && !what.or ? { ref: 'SELF' } : 'attached' in what ? { ref: 'ATTACHED' } : { ref: 'EVENT' });

/** "when ~ enters", "whenever a creature you control dies", "at the beginning of your upkeep"... */
export function parseEvent(raw: string): ReadEvent | null {
  const text = raw.trim().replace(/^(?:when|whenever|at) /i, '').replace(/ the battlefield\b/gi, '').replace(/ under your control\b/i, ' you control');
  let m: RegExpMatchArray | null;

  // "enters and at the beginning of your upkeep", "dies and whenever ...".
  const pair = text.match(/^(.+?) and ((?:at the beginning of|whenever|when) .+)$/i);
  if (pair) {
    const [a, b] = [parseEvent(pair[1]), parseEvent(pair[2])];
    if (!a || !b) return null;
    const same = JSON.stringify(a.subject) === JSON.stringify(b.subject);
    return { events: [...a.events, ...b.events], ...(same && a.subject ? { subject: a.subject } : {}), ...(a.player === b.player && a.player ? { player: a.player } : {}) };
  }
  // "~ attacks or becomes the target of a spell".
  const either = text.match(/^(.+?) ((?:attacks|enters|dies|blocks)) or ((?:becomes the target|deals|is dealt|is put into) .+)$/i);
  if (either) {
    const [a, b] = [parseEvent(`${either[1]} ${either[2]}`), parseEvent(`${either[1]} ${either[3]}`)];
    return a && b && { events: [...a.events, ...b.events], ...(a.subject ? { subject: a.subject } : {}) };
  }
  if (/^you create or sacrifice a token$/i.test(text)) {
    const token: PermFilter = { types: [], subtypes: [], token: true };
    return { events: [{ on: 'ENTERS', what: { filter: { ...token, controller: 'YOU' } } }, { on: 'SACRIFICES', filter: token }], subject: { ref: 'EVENT' } };
  }
  if ((m = text.match(/^one or more (.*?)cards leave your graveyard$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return filter && { events: [{ on: 'YARD_LEFT', filter }] };
  }
  if ((m = text.match(/^(an?|one or more) (.*?)cards? (?:is|are) put into (your|an opponent's|a) graveyard from anywhere( other than)?$/i))) {
    const filter = parseCardFilter(m[2].trim());
    const batch = /^one or more/i.test(m[1]) || undefined;
    return filter && { events: [{ on: 'YARD_ENTERED', who: /^your$/i.test(m[3]) ? 'YOU' : /opponent/i.test(m[3]) ? 'OPPONENT' : 'ANY', filter, batch, ...(m[4] ? { elsewhere: true } : {}) }], player: 'EVENT' };
  }
  if ((m = text.match(/^another creature dies, or a creature card is put into a graveyard from anywhere other than, or a creature card leaves your graveyard$/i))) {
    const filter: CardFilter = { types: ['creature'], subtypes: [] };
    return { events: [{ on: 'DIES', what: { filter: { ...filter, other: true } as PermFilter } }, { on: 'YARD_ENTERED', who: 'ANY', filter, elsewhere: true }, { on: 'YARD_LEFT', filter }] };
  }
  if ((m = text.match(/^(an opponent|a player) searches their library$/i))) return { events: [{ on: 'SEARCHES', who: /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY' }], player: 'EVENT' };
  if (/^~ has no \w+ counters on it$/i.test(text) && !/[+-]\d/.test(text)) return { events: [{ on: 'EMPTIED' }], subject: { ref: 'SELF' } };
  if (/^you play another land$/i.test(text)) return { events: [{ on: 'PLAYS_LAND' }] };
  if (/^end of combat(?: on your turn)?$/i.test(text)) return { events: [{ on: 'END_COMBAT', whose: /your/i.test(text) ? 'YOU' : 'EACH' }], player: 'EVENT' };
  if (/^the ring tempts you$/i.test(text)) return { events: [{ on: 'TEMPTED' }] };
  if ((m = text.match(/^~ becomes level (\d)$/i))) return { events: [{ on: 'LEVELED', level: Number(m[1]) }] };
  if ((m = text.match(/^you (scry|surveil|scry or surveil)$/i))) {
    return { events: [{ on: 'SCRIES', ...(/ or /i.test(m[1]) ? {} : { kind: m[1].toUpperCase() as 'SCRY' | 'SURVEIL' }) }] };
  }
  if ((m = text.match(/^the beginning of (.+)$/i))) {
    const when = m[1].toLowerCase();
    const steps: Array<[RegExp, 'UPKEEP' | 'DRAW_STEP' | 'MAIN' | 'COMBAT' | 'MAIN_2' | 'END_STEP', 'YOU' | 'EACH' | 'OPPONENT' | 'ATTACHED']> = [
      [/^your upkeep$/, 'UPKEEP', 'YOU'],
      [/^(?:each|each player's) upkeep$/, 'UPKEEP', 'EACH'],
      [/^each opponent's upkeep$/, 'UPKEEP', 'OPPONENT'],
      [/^the upkeep of enchanted creature's controller$/, 'UPKEEP', 'ATTACHED'],
      [/^your draw step$/, 'DRAW_STEP', 'YOU'],
      [/^each player's draw step$/, 'DRAW_STEP', 'EACH'],
      [/^your (?:first|precombat) main phase$/, 'MAIN', 'YOU'],
      [/^your (?:second|postcombat) main phase$/, 'MAIN_2', 'YOU'],
      [/^combat on your turn$/, 'COMBAT', 'YOU'],
      [/^each combat$/, 'COMBAT', 'EACH'],
      [/^your end step$/, 'END_STEP', 'YOU'],
      [/^(?:each|the) end step$/, 'END_STEP', 'EACH'],
      [/^each player's end step$/, 'END_STEP', 'EACH'],
      [/^each opponent's end step$/, 'END_STEP', 'OPPONENT'],
    ];
    const step = steps.find(([rx]) => rx.test(when));
    return step ? { events: [{ on: step[1], whose: step[2] }], player: 'EVENT' } : null;
  }

  // The player acting.
  if ((m = text.match(/^you attack(?: with (\w+) or more creatures)?$/i))) {
    return { events: [{ on: 'YOU_ATTACK', min: m[1] ? (NUMBERS[m[1].toLowerCase()] ?? 1) : 1 }], player: 'EVENT' };
  }
  if ((m = text.match(/^(you|an opponent|a player) casts? a spell with mana value equal to the number of charge counters on ~$/i))) {
    return { events: [{ on: 'CAST', who: /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY', mvCounters: 'charge' }], player: 'EVENT' };
  }
  if (/^you cast (?:~|this spell)$/i.test(text)) return { events: [{ on: 'CAST', who: 'YOU', self: true }] };
  if ((m = text.match(/^you cast (?:a|an) ((?:instant or sorcery |creature |aura )?)spell that targets (.+)$/i)) && !m[1].trim()) {
    const what = watch(m[2]);
    return what && { events: [{ on: 'TARGETED', what, by: 'YOU', spell: true }], subject: about(what) };
  }
  if ((m = text.match(/^(you|an opponent|a player) casts? (?:or copy |or copies )?(?:a|an|another|your|their) (.*?) ?spells?( with (?:mana value \d+(?: or (?:less|greater))?|\{X\} in its mana cost)| of the chosen type)?( each turn| (?:during|from|with|that) .+)?$/i))) {
    const when = m[4]?.match(/^ during (your|an opponent's|each opponent's) turn$/i);
    const turn = when ? (/^your$/i.test(when[1]) ? ('YOURS' as const) : ('OTHERS' as const)) : undefined;
    if (m[4] && !/each turn/i.test(m[4]) && !turn) return null;
    const width = m[3];
    m[3] = turn ? '' : m[4];
    m[2] += width ?? '';
    const who = /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY';
    const nth = NTH[m[2].toLowerCase()];
    if (nth) return m[3] ? { events: [{ on: 'CAST', who, nth }], player: 'EVENT' } : null;
    if (m[3]) return null;
    const filter = m[2] ? parseCardFilter(m[2]) : undefined;
    if (filter === null) return null;
    return { events: [{ on: 'CAST', who, ...(filter ? { filter } : {}), ...(turn ? { turn } : {}) }], player: 'EVENT' };
  }
  if ((m = text.match(/^(you|an opponent|a player) (draws?|discards?) (a card|one or more cards|(?:your|their) (\w+) card (?:each|in a) turn)( except the first one they draw in each of their draw steps)?$/i))) {
    const who = /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY';
    if (m[4] && (!NTH[m[4].toLowerCase()] || /discard/i.test(m[2]))) return null;
    return {
      events: [{ on: /draw/i.test(m[2]) ? 'DRAWS' : 'DISCARDS', who, ...(m[4] ? { nth: NTH[m[4].toLowerCase()] } : {}), ...(/one or more/i.test(m[3]) ? { batch: true } : {}), ...(m[5] ? { extra: true } : {}) }],
      player: 'EVENT',
    };
  }
  if ((m = text.match(/^(you|an opponent|a player) (gains?|loses?) life$/i))) {
    const who = /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY';
    return { events: [{ on: /gain/i.test(m[2]) ? 'GAINS_LIFE' : 'LOSES_LIFE', who }], player: 'EVENT' };
  }
  if ((m = text.match(/^(?:you sacrifice|(an opponent|a player) sacrifices) (a|an|another) (.+)$/i))) {
    const filter = parsePermFilter(m[3]);
    const who = !m[1] ? {} : { who: /opponent/i.test(m[1]) ? ('OPPONENT' as const) : ('ANY' as const) };
    return filter && { events: [{ on: 'SACRIFICES', filter: { ...filter, ...(/another/i.test(m[2]) ? { other: true } : {}) }, ...who }], subject: { ref: 'EVENT' }, player: 'EVENT' };
  }
  if (/^you cycle (?:~|this card)$/i.test(text)) return { events: [{ on: 'CYCLED', self: true }] };
  if (/^you cycle (?:a|another) card$/i.test(text)) return { events: [{ on: 'CYCLED', self: false }] };
  if (/^you cycle or discard a card$/i.test(text)) return { events: [{ on: 'DISCARDS', who: 'YOU' }] };

  // Permanents.
  const batch = /^one or more /i.test(text) || undefined;
  const read = (who: string, build: (what: Watch) => TriggerEvent[], player?: ScriptPlayers): ReadEvent | null => {
    const what = watch(who);
    return what && { events: build(what), subject: batch ? undefined : about(what), ...(player ? { player } : {}) };
  };
  if ((m = text.match(/^(.+?) (?:is|are) put into (?:a|your) graveyard from$/i))) return read(m[1], (what) => [{ on: 'DIES', what, batch }]);
  if ((m = text.match(/^(.+?) enters? or (attacks|dies|leaves)$/i))) {
    const second = m[2].toUpperCase() as 'ATTACKS' | 'DIES' | 'LEAVES';
    return read(m[1], (what) => [{ on: 'ENTERS', what, batch }, { on: second, what, batch }], 'EVENT');
  }
  if ((m = text.match(/^(.+?) attacks or blocks$/i))) return read(m[1], (what) => [{ on: 'ATTACKS', what }, { on: 'BLOCKS', what }]);
  // The creature on the other side is what "that creature" means.
  const facing = (who: string, build: (what: Watch) => TriggerEvent[]): ReadEvent | null => {
    const what = watch(who);
    return what && { events: build(what), subject: { ref: 'OTHER' } };
  };
  if ((m = text.match(/^(.+?) blocks or becomes blocked by a creature$/i))) return facing(m[1], (what) => [{ on: 'BLOCKS', what }, { on: 'BLOCKED_BY', what }]);
  if ((m = text.match(/^(.+?) becomes blocked by a creature$/i))) return facing(m[1], (what) => [{ on: 'BLOCKED_BY', what }]);
  if ((m = text.match(/^(.+?) blocks a creature$/i))) return facing(m[1], (what) => [{ on: 'BLOCKS', what }]);
  if ((m = text.match(/^(.+?) deals combat damage to a creature$/i))) return facing(m[1], (what) => [{ on: 'HITS_CREATURE', what }]);
  // Combat, and whatever else the table announces as dealt by a creature.
  if ((m = text.match(/^(.+?) deals damage$/i))) return read(m[1], (what) => [{ on: 'HITS_PLAYER', what, anyDamage: true }, { on: 'HITS_CREATURE', what }]);
  if ((m = text.match(/^(.+?) attacks and isn't blocked$/i))) return read(m[1], (what) => [{ on: 'UNBLOCKED', what }], 'EVENT');
  if ((m = text.match(/^(.+?) and at least (one|two|three|four) other creatures? attack$/i))) return read(m[1], (what) => [{ on: 'ATTACKS', what, withOthers: NUMBERS[m![2].toLowerCase()] }], 'EVENT');
  if ((m = text.match(/^(a creature|one or more creatures|a creature an opponent controls) attacks? you(?: or a planeswalker you control)?$/i))) {
    const many = /^one or more/i.test(m[1]) || undefined;
    const what = watch(m[1]);
    return what && { events: [{ on: 'ATTACKS', what, atYou: true, batch: many }], subject: many ? undefined : { ref: 'EVENT' } };
  }
  if ((m = text.match(/^(.+?) becomes? (tapped|untapped)$/i))) return read(m[1], (what) => [{ on: m![2].toUpperCase() as 'TAPPED' | 'UNTAPPED', what, batch }]);
  if ((m = text.match(/^one or more \+1\/\+1 counters are put on (.+)$/i))) {
    const what = watch(m[1]);
    return what && { events: [{ on: 'COUNTERED', what }], subject: about(what) };
  }
  if ((m = text.match(/^(.+?) becomes the target of a spell(?: or ability)?(?: (you control|an opponent controls))?$/i)) && (m[2] || !/ability$/i.test(text))) {
    const by = !m[2] ? {} : { by: /^you/i.test(m[2]) ? ('YOU' as const) : ('OPPONENT' as const) };
    const spell = /ability/i.test(text) ? {} : { spell: true };
    return read(m[1], (what) => [{ on: 'TARGETED', what, ...by, ...spell }], 'EVENT');
  }
  if ((m = text.match(/^(.+?) blocks or becomes blocked$/i))) return read(m[1], (what) => [{ on: 'BLOCKS', what }, { on: 'BLOCKED', what }]);
  if ((m = text.match(/^(.+?) attacks? alone$/i))) return read(m[1], (what) => [{ on: 'ATTACKS', what, alone: true }], 'EVENT');
  if ((m = text.match(/^(.+?) becomes blocked$/i))) return read(m[1], (what) => [{ on: 'BLOCKED', what }], 'EVENT');
  if ((m = text.match(/^(.+?) becomes the target of a spell or ability$/i))) return read(m[1], (what) => [{ on: 'TARGETED', what }], 'EVENT');
  if ((m = text.match(/^(.+?) (?:is|are) dealt damage$/i))) return read(m[1], (what) => [{ on: 'DAMAGED', what, batch }]);
  if ((m = text.match(/^(.+?) deals? (combat )?damage to (?:a player|an opponent|one of your opponents|a player or planeswalker)$/i))) {
    const walkers = /planeswalker$/i.test(text);
    if (walkers && !m[2]) return null;
    return read(m[1], (what) => [{ on: 'HITS_PLAYER', what, batch, ...(m![2] ? {} : { anyDamage: true }), ...(walkers ? { walkers } : {}) }], 'EVENT');
  }
  if ((m = text.match(/^(.+?) (enters?|dies?|leaves?|attacks?(?: a player| you)?|blocks?)( you control)?$/i))) {
    if (/ you$/i.test(m[2])) return null;
    const on = { e: 'ENTERS', d: 'DIES', l: 'LEAVES', a: 'ATTACKS', b: 'BLOCKS' }[m[2][0].toLowerCase()] as 'ENTERS' | 'DIES' | 'LEAVES' | 'ATTACKS' | 'BLOCKS';
    return read(`${m[1]}${m[3] ?? ''}`, (what) => [{ on, what, batch }], 'EVENT');
  }
  return null;
}

/** "Afterlife 2", "Exalted"... as the ability they stand for. */
const KEYWORD_TEXT: Array<[RegExp, (n: string) => string]> = [
  [/^mentor$/i, () => 'Whenever ~ attacks, put a +1/+1 counter on target attacking creature with lesser power.'],
  [/^training$/i, () => 'Whenever ~ attacks, if you control another attacking creature with greater power, put a +1/+1 counter on ~.'],
  [/^evolve$/i, () => 'Whenever another creature you control enters, if it outgrows ~, put a +1/+1 counter on ~.'],
  [/^riot$/i, () => "When ~ enters, you may put a +1/+1 counter on ~. If you don't, ~ gains haste."],
  [/^firebending (\d+)$/i, (n) => `Whenever ~ attacks, add ${'{R}'.repeat(Number(n))}.`],
  [/^offspring (?:\{[^}]+\})+$/i, () => "When ~ enters, if it was kicked, create a token that's a copy of ~, except it's 1/1."],
  [/^exalted$/i, () => 'Whenever a creature you control attacks alone, that creature gets +1/+1 until end of turn.'],
  [/^afterlife (\d+)$/i, (n) => `When ~ dies, create ${n} 1/1 white and black Spirit creature tokens with flying.`],
  [/^annihilator (\d+)$/i, (n) => `Whenever ~ attacks, defending player sacrifices ${n} permanents.`],
  [/^battle cry$/i, () => 'Whenever ~ attacks, each other attacking creature gets +1/+0 until end of turn.'],
  [/^bushido (\d+)$/i, (n) => `Whenever ~ blocks or becomes blocked, it gets +${n}/+${n} until end of turn.`],
  [/^undying$/i, () => 'When ~ dies, if ~ has no +1/+1 counters on it, return ~ to the battlefield with a +1/+1 counter on it.'],
  [/^persist$/i, () => 'When ~ dies, if ~ has no -1/-1 counters on it, return ~ to the battlefield with a -1/-1 counter on it.'],
  [/^melee$/i, () => 'Whenever ~ attacks, it gets +1/+1 until end of turn.'],
  [/^ingest$/i, () => 'Whenever ~ deals combat damage to a player, that player exiles the top card of their library.'],
  [/^poisonous (\d+)$/i, (n) => `Whenever ~ deals combat damage to a player, that player gets ${n} poison counters.`],
  [/^soulshift (\d+)$/i, (n) => `When ~ dies, you may return target Spirit card with mana value ${n} or less from your graveyard to your hand.`],
  [/^extort$/i, () => 'Whenever you cast a spell, you may pay {1}. If you do, each opponent loses 1 life and you gain 1 life.'],
  [/^fabricate (\d+)$/i, (n) => `When ~ enters, you may put ${n} +1/+1 counters on ~. If you don't, create ${n} 1/1 colorless Servo artifact creature tokens.`],
  [/^afflict (\d+)$/i, (n) => `Whenever ~ becomes blocked, defending player loses ${n} life.`],
  [/^toxic (\d+)$/i, (n) => `Whenever ~ deals combat damage to a player, that player gets ${n} poison counters.`],
  [/^renown (\d+)$/i, (n) => `Whenever ~ deals combat damage to a player, put ${n} +1/+1 counters on ~. This ability triggers only once.`],
  [/^living weapon$/i, () => 'When ~ enters, create a 0/0 black Phyrexian Germ creature token, then attach ~ to it.'],
  [/^for mirrodin!$/i, () => 'When ~ enters, create a 2/2 red Rebel creature token, then attach ~ to it.'],
  [/^job select$/i, () => 'When ~ enters, create a 1/1 colorless Hero creature token, then attach ~ to it.'],
  [/^storm$/i, () => 'When you cast this spell, copy it for each other spell cast this turn.'],
  [/^modular (?:\d+|—sunburst)$/i, () => 'When ~ dies, you may put X +1/+1 counters on target artifact creature, where X is the number of +1/+1 counters on ~.'],
  [/^graft \d+$/i, () => 'Whenever another creature enters, you may remove a +1/+1 counter from ~. If you do, put a +1/+1 counter on that creature.'],
  [/^ravenous$/i, () => 'When ~ enters, if its X is 5 or more, draw a card.'],
  [/^cascade$/i, () => 'When you cast this spell, cascade.'],
  [/^mobilize (\d+)$/i, (n) => `Whenever ~ attacks, create ${n} 1/1 red Warrior creature tokens that are tapped and attacking. Sacrifice them at the beginning of the next end step.`],
  [/^exploit$/i, () => 'When ~ enters, you may sacrifice a creature.'],
];

/** Keywords (with or without a number or cost) other parts of the game already deal with, or that change nothing here. */
const OTHER_KEYWORDS =
  /^(?:(?:cycling|flashback|equip|crew|ward|morph|megamorph|disguise|kicker|multikicker|unearth|escape|evoke|dash|suspend|ninjutsu|station|foretell|plot|bestow|madness|buyback|overload|entwine|transmute|spectacle|surge|embalm|eternalize|encore|disturb|blitz|prototype|reinforce|replicate|warp|mutate|emerge|awaken|miracle|harmonize|craft with .+|freerunning|commander ninjutsu|plainscycling|islandcycling|swampcycling|mountaincycling|forestcycling|landcycling|basic landcycling|more than meets the eye|level up|fortify|reconfigure|scavenge|outlast|echo|cumulative upkeep|affinity for .+|protection from .+|hexproof from .+|enchant .+|partner.*|companion .+|splice .+|offering|champion .+|landwalk|soulshift|vanishing|fading|modular|graft|ravenous|sunburst|devour|tribute|rampage|dredge|absorb|frenzy|ripple|amplify|bloodthirst|poisonous|mobilize|firebending|casualty|squad|impending|offspring|web-slinging|saddle|umbra armor|start your engines!|max speed|teamwork)\b.*|convoke|delve|improvise|devoid|undaunted|assist|cascade|rebound|split second|storm|gravestorm|haunt|epic|retrace|aftermath|jump-start|fuse|bargain|gift .+|read ahead|ascend|daybound|nightbound|decayed|compleated|cipher|soulbond|provoke|flanking|phasing|banding|totem armor|living metal|melee|mentor|training|myriad|evolve|dethrone|ingest|riot|unleash|hideaway.*|double agenda|friends forever|choose a background|doctor's companion|persist|menace)$/i;

const KEYWORD_LINE = new RegExp(`^${KW}(?:(?:, |; )${KW})*$`, 'i');

export const isKeywordLine = (line: string): boolean => {
  const plain = line.replace(/\.$/, '').trim();
  return KEYWORD_LINE.test(plain) || plain.split(/, |; /).every((part) => new RegExp(`^${KW}$`, 'i').test(part) || OTHER_KEYWORDS.test(part) || KEYWORD_TEXT.some(([rx]) => rx.test(part)));
};

const RAW_TRIGGER = /^(?:[^."]{2,40} — )?((?:when|whenever|at) .+)$/is;

const BACK_AS_ENCHANTMENT = /if it was a creature, return it to the battlefield under its owner's control\. it's an enchantment\.?$/i;

/** One line "When/Whenever/At ..., [if ...,] effect". */
export function parseTriggerLine(raw: string, id: string, hasX = false): CardTrigger | null {
  const m = raw.trim().match(RAW_TRIGGER);
  if (!m) return null;
  // Two sentences that only make sense together; the return itself checks what it was.
  let text = m[1].replace(BACK_AS_ENCHANTMENT, 'return ~ as an enchantment');
  let limit: CardTrigger['limit'];
  text = text
    .replace(/ ?(?:this ability triggers only once each turn|do this only once each turn)\.?/i, () => {
      limit = 'TURN';
      return '';
    })
    .replace(/ ?this ability triggers only once\.?/i, () => {
      limit = 'ONCE';
      return '';
    });
  if (/ for the first time each turn, /i.test(text)) {
    limit = 'TURN';
    text = text.replace(/ for the first time each turn, /i, ', ');
  }
  const untapped = /^when ~ enters untapped, /i.test(text);
  if (untapped) text = text.replace(/ untapped, /i, ', ');
  for (const at of text.matchAll(/, /g)) {
    const whole = text.slice(0, at.index);
    const during = whole.match(/^(.+?) while (~ is .+)$/i);
    const meanwhile = during && readCondition(during[2]);
    const read = parseEvent(during ? during[1] : whole);
    if (!read || (during && !meanwhile)) continue;
    // The X paid for a permanent is still known when it enters (CR 107.3m), and only then.
    const knowsX = hasX && read.events.every((e) => e.on === 'ENTERS') && /^when ~ enters/i.test(text);
    const opts = { subject: read.subject, player: read.player, trigger: true, ...(knowsX ? { hasX } : {}) };
    let effect = text.slice((at.index ?? 0) + 2);
    let condition: ScriptCondition | undefined = untapped ? { is: 'SOURCE_TAPPED', not: true } : (meanwhile ?? undefined);
    if (/^if /i.test(effect)) {
      // Intervening "if" (CR 603.4): also checked when the event happens.
      for (const cut of effect.matchAll(/, /g)) {
        const found = readCondition(effect.slice(3, cut.index), opts);
        if (!found) continue;
        condition = condition ? { is: 'ALL', of: [condition, found] } : found;
        effect = effect.slice((cut.index ?? 0) + 2);
        break;
      }
      if (!condition) return null;
    }
    const script = parseAbilityScript(effect, opts);
    if (script) return { id, line: raw, events: read.events, script, ...(condition ? { condition } : {}), ...(limit ? { limit } : {}) };
  }
  return null;
}

/** A chapter that gives the Saga an ability the table can run. */
function gainsAbility(card: CardDef, line: string): boolean {
  const [, effect] = chapterAbility(line)?.line.match(/^(?:\{[^}]+\}(?:, )?)+: (.+)$/) ?? [];
  if (!effect) return false;
  return /^add \{[WUBRGC]\}\.$/i.test(effect) ? card.type === 'LAND' : parseAbilityScript(effect) !== null;
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };

/** Modular, Graft, Ravenous and Sunburst: counters the permanent enters with (CR 702.43, 702.44, 702.57, 702.156). */
export function keywordCounters(card: CardDef): EntersWith[] {
  const text = stripReminder((getDynamicCardRecord(card.id)?.oracleText ?? getCardRulesText(card) ?? '').split('\n//\n')[0]);
  const out: EntersWith[] = [];
  for (const [, , n] of text.matchAll(/^(.*, )?(?:modular|graft) (\d+)\b/gim)) out.push({ counter: 'plusOne', amount: Number(n) });
  if (/^(?:.*, )?(?:modular—)?sunburst\b/im.test(text)) out.push({ counter: card.type === 'CREATURE' ? 'plusOne' : 'charge', amount: { of: 'COLORS_SPENT', times: 1 } });
  if (/^(?:.*, )?ravenous\b/im.test(text)) out.push({ counter: 'plusOne', amount: { of: 'X', times: 1 } });
  return out;
}

function parseEntersWith(raw: string): EntersWith | null {
  const gains = raw.match(new RegExp(` and with (${KW_LIST})\\.?$`, 'i'));
  const line = (gains ? raw.slice(0, gains.index) : raw).replace(/^if (?:~|this spell) was kicked, it enters/i, 'if it was kicked, ~ enters');
  const m = line.match(
    new RegExp(`^(?:if (.+?), )?~ enters(?: the battlefield)? with (${NUM}|twice x|a number of) (?:additional )?(\\S+) counters? on it(?: (?:for each|equal to|if) (.+?))?(?:, where x is (.+?))?\\.?$`, 'i')
  );
  if (!m) return null;
  const word = m[3].toLowerCase();
  const counter: ScriptCounter = word === '+1/+1' ? 'plusOne' : word === '-1/-1' ? 'minusOne' : word === 'shield' ? 'shield' : word === 'stun' ? 'stun' : 'charge';
  if (counter === 'charge' && !/^[a-z]+$/.test(word)) return null;
  const opts = { hasX: true };
  let condition: ScriptCondition | null | undefined;
  let amount: ScriptAmount | null;
  if (m[1]) condition = readCondition(m[1], opts);
  if (condition === null) return null;
  const n = /x$/i.test(m[2]) ? ({ of: 'X', times: /^twice/i.test(m[2]) ? 2 : 1 } as ScriptAmount) : (NUMBERS[m[2].toLowerCase()] ?? Number(m[2]));
  if (m[4] && / equal to /i.test(line)) amount = readAmount(m[4], opts);
  else if (m[4] && / for each /i.test(line)) {
    const each = readAmount(`the number of ${m[4].replace(/^(.+)$/, '$1')}`, opts);
    amount = each && typeof each !== 'number' && typeof n === 'number' ? { ...each, times: n } : null;
  } else if (m[4]) {
    condition = readCondition(m[4], opts);
    if (!condition) return null;
    amount = n;
  } else if (m[5]) amount = readAmount(m[5], opts);
  else amount = Number.isNaN(n) ? null : n;
  return amount === null || Number.isNaN(amount as number) ? null : { counter, amount, ...(condition ? { condition } : {}), ...(gains ? { keywords: keywordsOf(gains[1]) } : {}) };
}

const EMPTY: CardScripts = { spell: null, triggers: [], statics: [], manaBonus: [], emblems: [], flashFor: [], entersWith: [], loyalty: [], chapters: [], rest: '', unread: [] };
const CACHE = new Map<string, CardScripts>();
/** Costs, limits and permissions of a spell that other parts of the game read. */
const SPELL_ASIDE =
  /^(?:this spell costs? .+|as an additional cost to cast this spell, .+|this spell can't be countered\.?|cast this spell only .+|you may cast this spell as though it had flash.*|if .+ rather than pay this spell's mana cost\.?|you may .+ rather than pay this spell's mana cost(?: if .+)?\.?|if you control a commander, you may cast this spell without paying its mana cost\.?|.+ is colorless\.?)$/i;

const EXTRA_COST = /^as an additional cost to cast this spell, (.+?)\.?$/i;

function readSpell(lines: string[], hasX: boolean): ScriptMode[] | null {
  const opts = { isSpell: true, hasX };
  const body = lines.filter((l) => !isKeywordLine(l) && !SPELL_ASIDE.test(l) && !RAW_TRIGGER.test(l));
  // A cost the table doesn't charge would make the spell too cheap.
  if (lines.some((l) => (/^as an additional cost/i.test(l) && !(/ you may /i.test(l) && parseAbilityCost(l.match(EXTRA_COST)?.[1].replace(/^you may /i, '') ?? '?')) && !parseCastCost(l.match(EXTRA_COST)?.[1] ?? '?')) || /^cast this spell only/i.test(l)) || body.length === 0) return null;
  // A spell or a permanent: on this table those are two ways of casting it.
  const either = body.length === 1 && body[0].match(/^return target spell or (nonland permanent an opponent controls) to its owner's hand\.$/i);
  if (either) return parseModes(`Choose one —\n• Return target ${either[1]} to its owner's hand.\n• Return target spell to its owner's hand.`, opts);
  const at = body.findIndex((l) => /^choose (?!a creature type\. |creature or land\. |two target |target )/i.test(l));
  if (at < 0) {
    const text = body.join(' ');
    const script = parseAbilityScript(text, opts);
    return script && [{ label: '', text, script }];
  }
  if (at > 0 || body.slice(1).some((l) => !l.startsWith('•'))) return null;
  return parseModes(body.join('\n'), opts);
}

/** Everything the strict reader knows about a card. Cards written into the game by hand keep their own rules. */
export function getCardScripts(card: CardDef): CardScripts {
  const cached = CACHE.get(card.id);
  if (cached) return cached;
  const record = getDynamicCardRecord(card.id);
  const out = record ? readCard(card, getCardRulesText(card) ?? '', record.typeLine) : EMPTY;
  CACHE.set(card.id, out);
  return out;
}

/** Older cards say in two abilities what newer ones say in one: "exile X until ~ leaves the battlefield". */
function linkExile(lines: string[]): void {
  const back = lines.findIndex((l) => /^when ~ leaves the battlefield, return the exiled cards? to the battlefield under (?:its|their) owner(?:'s|s') control\.$/i.test(l));
  const out = lines.findIndex((l) => /^when ~ enters(?: the battlefield)?, (?:you may )?exile [^.]+\.$/i.test(l) && !/ until /i.test(l));
  if (back < 0 || out < 0) return;
  lines[out] = lines[out].replace(/\.$/, ' until ~ leaves the battlefield.');
  lines[back] = '';
}

/** Exploit and "When ~ exploits a creature, ..." are one question on the table. */
function linkExploit(lines: string[]): void {
  const then = lines.findIndex((l) => /^when ~ exploits a creature, /i.test(l));
  const word = lines.findIndex((l) => /^exploit$/i.test(l));
  if (then < 0 || word < 0) return;
  lines[then] = lines[then].replace(/^when ~ exploits a creature, /i, 'When ~ enters, you may sacrifice a creature. When you do, ');
  lines[word] = '';
}

/** "You get an emblem with "Creatures you control get +2/+2."" */
function readEmblem(out: CardScripts, text: string, id: string): AbilityScript | null {
  const m = text.match(/^you get an emblem with ["“](.+)["”]\.?$/i);
  if (!m || /["“”]/.test(m[1])) return null;
  const body = m[1].replace(/\bthis emblem\b/gi, '~');
  const trigger = parseTriggerLine(body, id);
  const statics = trigger ? null : readStaticLine(body);
  if (!trigger && !statics?.every((s) => s.filter)) return null;
  out.emblems.push({ text: body, ...(trigger ? { trigger } : {}), ...(statics ? { statics } : {}) });
  return makeScript([{ op: 'EMBLEM', text: body }], []);
}

/** The trigger behind an id, on the card or on an emblem it gave. */
/** Ward and Madness belong to whatever has them, so their abilities are written from the cost alone. */
export const WARD_ID = 'ward:';
export const MADNESS_ID = 'madness:';
const COST_TRIGGERS = new Map<string, CardTrigger | null>();

function costTrigger(id: string): CardTrigger | undefined {
  let found = COST_TRIGGERS.get(id);
  if (found === undefined) {
    const ward = id.startsWith(WARD_ID);
    const cost = parseAbilityCost(id.slice(ward ? WARD_ID.length : MADNESS_ID.length));
    const ops: ScriptOp[] = !cost
      ? []
      : ward
        ? [{ op: 'MAY', who: 'EVENT', cost, then: [], else: [{ op: 'COUNTER_SPELL', filter: '', abilities: true }], text: id }]
        : [{ op: 'MAY', cost, then: [{ op: 'CAST_DISCARDED' }], else: [], text: id }];
    found = cost ? { id, line: '', events: [], script: { ops, targets: [] } } : null;
    COST_TRIGGERS.set(id, found);
  }
  return found ?? undefined;
}

export const madnessCost = (card: CardDef): string | undefined => getDynamicCardRecord(card.id)?.oracleText?.match(/^Madness ((?:\{[^}X]+\})+)/im)?.[1];

export const findTrigger = (card: CardDef, id: string | undefined): CardTrigger | undefined => {
  if (id?.startsWith(WARD_ID) || id?.startsWith(MADNESS_ID)) return costTrigger(id);
  const scripts = getCardScripts(card);
  return scripts.triggers.find((t) => t.id === id) ?? scripts.emblems.find((e) => e.trigger?.id === id)?.trigger;
};

export function readCard(card: CardDef, oracle: string, typeLine: string): CardScripts {
  const out: CardScripts = { ...EMPTY, triggers: [], statics: [], manaBonus: [], emblems: [], flashFor: [], entersWith: [], loyalty: [], chapters: [], unread: [] };
  const type = typeLine.split('//')[0].toLowerCase();
  // Bullets belong to the line that introduces them.
  // A double-faced card is one face at a time: the other one is a card of its own (see cardFaces.ts).
  const [front, ...others] = oracle.split('\n//\n');
  const printed = front.replace(/\n(?=•)/g, '\u0001').split('\n').map((l) => l.replace(/\u0001/g, '\n')).filter((l) => l.trim());
  const lines = printed.map((l) => nameSourceAsTilde(card, stripReminder(l)));
  lines.forEach((l, i) => {
    // Giving Riot is an ability of its own on this table.
    const riot = l.match(/^(.+? creature)s you control have riot\.$/i);
    if (riot) lines[i] = `Whenever a ${riot[1].toLowerCase()} you control enters, you may put a +1/+1 counter on it. If you don't, it gains haste.`;
  });
  linkExile(lines);
  linkExploit(lines);
  const wraps = /\baura\b/.test(type) ? lines.find((l) => /^enchant /i.test(l)) : undefined;
  if (wraps) {
    out.enchant = parsePermFilter(wraps.replace(/^enchant /i, '').replace(/\.$/, ''));
    if (!out.enchant) out.unread.push(wraps);
    // Control lasts as long as the Aura does.
    lines.forEach((l, i) => {
      if (/^you control enchanted (?:creature|permanent|land|artifact|planeswalker)\.$/i.test(l)) lines[i] = `When ~ enters, gain control of ${l.slice(12, -1)} for as long as ~ remains on the battlefield.`;
    });
  }
  const keep: string[] = [];
  for (const line of lines) {
    const extra = line.match(EXTRA_COST);
    const costs = extra && parseCastCost(extra[1]);
    if (costs && costs.length > 1) out.castCostOptions = costs;
    else if (costs) out.castCost = costs[0];
    const kick = line.match(/^(?:kicker|offspring)(?: |—)(.+?)\.?$/i);
    // An extra cost you may leave out is a kicker with another name.
    const optional = line.match(/^as an additional cost to cast this spell, you may (.+?)\.?$/i);
    const team = line.match(/^teamwork (\d+)$/i);
    const kicker = kick ? parseAbilityCost(kick[1]) : optional ? parseAbilityCost(optional[1]) : team ? { ...parseAbilityCost('pay 1 life')!, life: 0, tapPower: Number(team[1]) } : null;
    if (kicker) out.kicker = kicker;
  }
  const isSpell = /\b(?:instant|sorcery)\b/.test(type);
  /** Adds what the line says is always true; false when it isn't that kind of line or isn't understood. */
  const readStatic = (line: string, extra?: ScriptCondition): boolean => {
    const found = readStaticLine(line);
    if (!found) return false;
    out.statics.push(...found.map((s) => (extra ? { ...s, condition: s.condition ? { is: 'ALL' as const, of: [extra, s.condition] } : extra } : s)));
    return true;
  };
  if (isSpell) out.spell = readSpell(lines.flatMap((l) => l.split('\n')).filter(Boolean), /\{X\}/i.test(card.manaCost) || Boolean(out.castCost?.lifeX));

  /** Class cards: what is printed below "Level N" works only from that level on. */
  let level = 1;
  const isClass = /\bclass\b/.test(type);
  lines.forEach((line, i) => {
    const done = () => undefined;
    if (isClass) level = Number(line.match(/^(?:\{[^}]+\})+: Level (\d)/)?.[1] ?? level);
    if (!line) return /^when /i.test(printed[i]) ? done() : keep.push(printed[i]);
    const id = `${card.id}_t${i}`;
    const bonus = isSpell ? null : readManaBonus(line);
    if (bonus) {
      out.manaBonus.push(bonus);
      return done();
    }
    if (RAW_TRIGGER.test(line)) {
      const trigger = parseTriggerLine(line, id, /\{X\}/i.test(card.manaCost));
      if (trigger && (!isSpell || trigger.events.every((e) => e.on === 'CAST' && e.self))) {
        if (level > 1 && !trigger.events.some((e) => e.on === 'LEVELED')) {
          const reached: ScriptCondition = { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: 'charge', ref: { ref: 'SELF' } }, min: level };
          trigger.condition = trigger.condition ? { is: 'ALL', of: [reached, trigger.condition] } : reached;
        }
        out.triggers.push(trigger);
        return done();
      }
      // Going back to the library is a rule of the table itself (see `noteChanges`).
      const goesBack = /^when ~ is put into a graveyard from anywhere, (?:its owner shuffles|shuffle it)/i.test(line);
      if (!isSpell && !goesBack) out.unread.push(line);
      return keep.push(printed[i]);
    }
    if (isSpell) {
      line.replace(/\.$/, '').split(/, |; /).forEach((part, j) => {
        const again = out.spell ? part.match(/^replicate ((?:\{[^}]+\})+)$/i)?.[1] : undefined;
        if (!again && !/^(?:storm|cascade)$/i.test(part)) return;
        const text = again ? 'When you cast this spell, copy it for each time you paid its replicate cost.' : KEYWORD_TEXT.find(([rx]) => rx.test(part))![1]('');
        const trigger = parseTriggerLine(text, `${id}_${j}`);
        if (trigger) out.triggers.push(trigger);
        if (trigger && again) out.replicate = again;
      });
      return keep.push(printed[i]);
    }
    if (isClass && level > 1 && !/^(?:\{[^}]+\})+: /.test(line)) {
      if (readStatic(line, { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: 'charge', ref: { ref: 'SELF' } }, min: level })) return done();
      out.unread.push(line);
      return done();
    }
    const loyal = line.match(/^([+−–-]?(?:\d+|X)): (.+)$/s);
    if (loyal && /planeswalker/.test(type)) {
      const script = readEmblem(out, loyal[2], `${id}_e`) ?? parseAbilityScript(loyal[2], { hasX: /X/.test(loyal[1]) });
      out.loyalty.push(script);
      if (!script) out.unread.push(line);
      return keep.push(printed[i]);
    }
    const chapter = /\bsaga\b/.test(type) ? line.match(/^((?:[IV]+)(?:, [IV]+)*) — (.+)$/s) : null;
    if (chapter) {
      // What the Saga gains is in its abilities (see permanentAbilities); the chapter itself has nothing else to do.
      const script = gainsAbility(card, line) ? makeScript([], []) : parseAbilityScript(chapter[2]);
      for (const roman of chapter[1].split(', ')) out.chapters.push({ at: ROMAN[roman] ?? 0, script });
      if (!script) out.unread.push(line);
      return keep.push(printed[i]);
    }
    const parts = line.replace(/\.$/, '').split(/, |; /);
    if (isKeywordLine(line)) {
      parts.forEach((part, j) => {
        for (const [rx, build] of KEYWORD_TEXT) {
          const m = part.match(rx);
          const trigger = m && parseTriggerLine(build(m[1] ?? ''), `${id}_${j}`);
          if (trigger) out.triggers.push(trigger);
        }
      });
      return keep.push(printed[i]);
    }
    // "... with a counter on it for each A and a +1/+1 counter on it for each B" is two of them.
    const both = line.replace(/ and (an? \S+ counter on it for each )/i, '\n~ enters with $1').split('\n').map(parseEntersWith);
    if (both.every((e) => e !== null)) {
      out.entersWith.push(...both);
      return done();
    }
    const twin =
      line.match(/^you may have ~ enter(?: the battlefield)?(?: tapped)? as a copy of (?:any|an?) (.+?)( until end of turn)?(?:, except (.+?))?\.?$/i) ??
      line.match(/^as ~ enters(?: the battlefield)?, you may have it become a copy of (?:any|an?) (.+?)( until end of turn)?(?:, except (.+?))?\.?$/i);
    if (twin) {
      const filter = parsePermFilter(twin[1].replace(/ on the battlefield$/i, ''));
      const as = parseCopyChanges(twin[3]);
      if (filter && as) out.entersAsCopy = { filter: { ...filter, other: true }, as: { ...as, ...(twin[2] ? { until: 'TURN' as const } : {}), ...(/enter(?: the battlefield)? tapped as/i.test(line) ? { tapped: true } : {}) } };
      else out.unread.push(line);
      return done();
    }
    const flash = line.match(/^you may cast (.*?)spells as though they had flash\.?$/i);
    const quick = flash && parseCardFilter(flash[1].trim());
    if (quick) {
      out.flashFor.push(quick);
      return keep.push(printed[i]);
    }
    if (/^as ~ enters(?: the battlefield)?, choose a basic land type\./i.test(line)) {
      out.choosesLandType = true;
      return keep.push(printed[i]);
    }
    if (/^as ~ enters(?: the battlefield)?, choose a (?:nonland )?card name\.?$/i.test(line)) {
      out.choosesName = true;
      return keep.push(printed[i]);
    }
    if (/^as ~ enters(?: the battlefield)?, choose a creature type\.?$/i.test(line)) {
      out.choosesType = true;
      return keep.push(printed[i]);
    }
    if (!readStatic(line) && / gets? [+-]\d+\/[+-]\d+/i.test(line) && !/:|\b(?:enchanted|equipped)\b/i.test(line)) out.unread.push(line);
    if (/^~ enters(?: the battlefield)? tapped\.?$/i.test(line) && !/\bland\b/.test(type)) {
      out.entersTapped = true;
      return done();
    }
    return keep.push(printed[i]);
  });
  out.rest = [keep.join('\n'), ...(getDynamicCardRecord(card.id)?.back ? [] : others)].join('\n//\n');
  return out;
}

setOwnTextReader((text) => {
  const line = text.replace(/\bthis (?:token|creature)\b/gi, '~').trim();
  if (isKeywordLine(line) || parseTriggerLine(line, 'token') || readStaticLine(line)) return true;
  if (/^\{T\}: Add (?:\{[WUBRGC]\}|one mana of any color)\.?$/i.test(line)) return true;
  const paid = line.match(/^([^:]+): (.+)$/);
  return Boolean(paid && parseAbilityCost(paid[1]) && parseAbilityScript(paid[2], { hasX: /\{X\}/i.test(paid[1]) }));
});

/** True when the strict reader runs this instant or sorcery. */
export const hasSpellScript = (card: CardDef): boolean => getCardScripts(card).spell !== null;

/** What the older readers still have to look at: the printed text without the lines run from here. */
export function getUnscriptedText(card: CardDef, full: string): string {
  if (!getDynamicCardRecord(card.id)) return full;
  const scripts = getCardScripts(card);
  return scripts.triggers.length + scripts.entersWith.length > 0 || scripts.entersTapped || scripts.entersAsCopy ? scripts.rest : full;
}
