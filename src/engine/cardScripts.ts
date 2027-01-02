import type { CardDef } from './types';
import { getCardRulesText } from './cardRules';
import { isGrant } from './cardFaces';
import { faceUpCost } from './activatedAbilities';
import { CARDS_BY_ID } from './catalog';
import { grantedMana } from './grants';
import { getDynamicCardRecord } from './dynamicCards';
import { readStation, STATION_LEVEL } from './stationText';
import { readZonePermit } from './zonePlay';
import {
  KW,
  KW_LIST,
  keywordsOf,
  makeScript,
  NUM,
  NUMBERS,
  parseAbilityCost,
  chapterAbility,
  aimExileCost, parseAbilityScript,
  parseCardFilter,
  parseCastCost,
  parseCopyChanges,
  parseModes,
  parsePermFilter,
  readAmount,
  readCondition,
  readPrintedShields,
  setGrantReader,
  setOwnTextReader,
  splitLimits,
  withQuotes,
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
  COLORS, type Color } from './abilityScript';
import { OLD_ATTACHED, readAttachedLine, readManaBonus, readStaticLine, type ManaBonus, type StaticAbility } from './staticText';

/**
 * What a card does, read line by line from its official text: the effect of a spell, triggered
 * abilities, loyalty abilities and saga chapters. A line that isn't fully understood stays with the
 * older readers, so nothing here ever runs half a sentence.
 */

/** Whose action or permanent a trigger watches. */
type Watch = { self: true; or?: PermFilter } | { attached: true; orSelf?: boolean } | { filter: PermFilter };

/** `cursed`: only when it is about the player this Aura is attached to. */
export type TriggerEvent = { cursed?: boolean } & (
  | {
      on: 'ENTERS' | 'DIES' | 'LEAVES' | 'ATTACKS' | 'BLOCKS' | 'BLOCKED' | 'BLOCKED_BY' | 'UNBLOCKED' | 'DAMAGED' | 'TARGETED' | 'TAPPED' | 'UNTAPPED' | 'COUNTERED' | 'HITS_CREATURE' | 'MONSTROUS' | 'FACE_UP' | 'TAPPED_FOR_MANA' | 'UNATTACHED';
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
      /** TARGETED: only by spells like this one. */
      cards?: CardFilter;
      /** What the creature on the other side of the block has to be. */
      other?: PermFilter;
      /** The source dealt damage to it this turn. */
      hurtBy?: boolean;
    }
  | { on: 'HITS_PLAYER'; what: Watch; /** Only damage to you, or to you as the monarch. */ atYou?: boolean; monarch?: boolean; batch?: boolean; anyDamage?: boolean; /** Planeswalkers too. */ walkers?: boolean }
  | { on: 'YOU_ATTACK'; /** Whoever attacks, not only you. */ anyone?: boolean; /** Only an opponent attacking. */ opponent?: boolean; min: number; /** Only these attackers count. */ filter?: PermFilter }
  | { on: 'CAST'; who: 'YOU' | 'OPPONENT' | 'ANY'; filter?: CardFilter; multi?: 'NONCREATURE'; nth?: number; self?: boolean; kicked?: boolean; turn?: 'YOURS' | 'OTHERS'; /** Mana value equal to the counters on the source. */ mvCounters?: 'charge'; /** Where it was cast from. */ from?: CastFrom; notFrom?: CastFrom }
  | { on: 'UPKEEP' | 'DRAW_STEP' | 'MAIN' | 'COMBAT' | 'END_COMBAT' | 'MAIN_2' | 'END_STEP'; whose: 'YOU' | 'EACH' | 'OPPONENT' | 'ATTACHED' }
  | { on: 'DRAWS' | 'DISCARDS' | 'GAINS_LIFE' | 'LOSES_LIFE'; who: 'YOU' | 'OPPONENT' | 'ANY'; filter?: CardFilter; nth?: number; batch?: boolean; /** Not the card of the draw step. */ extra?: boolean; /** Only the card of the draw step. */ step?: boolean }
  | { on: 'SACRIFICES'; filter: PermFilter; who?: 'OPPONENT' | 'ANY' }
  | { on: 'CYCLED'; self: boolean; who?: 'ANY' }
  /** Targets an opponent, something of theirs or a card in their graveyard (CR 701.65). */
  | { on: 'CRIME' | 'PROLIFERATES' }
  /** Day becomes night or night becomes day. */
  | { on: 'DAY_CHANGED' }
  | { on: 'YARD_LEFT'; filter: CardFilter; /** Once for each card, not for all of them together. */ each?: boolean; yourTurn?: boolean }
  /** A source deals noncombat damage to one of your opponents. */
  | { on: 'BURNS'; by: 'YOU' | 'ANY' }
  /** Damage that would be dealt to you was prevented. */
  | { on: 'PREVENTED' }
  /** A card put into a graveyard; `elsewhere`: from anywhere other than the battlefield. */
  | { on: 'YARD_ENTERED'; who: 'YOU' | 'OPPONENT' | 'ANY'; filter: CardFilter; batch?: boolean; elsewhere?: boolean; /** Straight from the library. */ milled?: boolean }
  | { on: 'PLAYS_LAND'; who?: 'YOU' | 'OPPONENT' | 'ANY'; other?: boolean }
  | { on: 'SEARCHES'; who: 'YOU' | 'OPPONENT' | 'ANY' }
  /** The last named counter of the source is gone, or it never had one. */
  | { on: 'EMPTIED' }
  /** The source has that many of its named counters. */
  | { on: 'FILLED'; min: number }
  /** Cards went to exile from your library or graveyard. */
  | { on: 'EXILED_OFF' }
  /** You activated an ability with {X} in its cost. */
  | { on: 'ACTIVATED_X' }
  /** CR 700.12: you spent mana to cast a spell, bringing total mana spent on spells this turn from < amount to >= amount. */
  | { on: 'EXPEND'; amount: number }
  | { on: 'SCRIES'; kind?: 'SCRY' | 'SURVEIL' }
  | { on: 'LEVELED'; level: number }
  /** "Whenever the Ring tempts you". */
  | { on: 'TEMPTED'; /** Only when there was a creature to choose. */ chosen?: boolean }
  /** A door of this Room, or every door of any Room of yours (`fully`). */
  | { on: 'UNLOCKED'; door?: number; fully?: boolean }
);

export type CastFrom = 'HAND' | 'GRAVEYARD' | 'EXILE' | 'COMMAND' | 'LIBRARY';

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
  /** "As this enters, choose a player" or an opponent. */
  choosesPlayer?: boolean;
  /** "As this enters, choose a basic land type." */
  choosesLandType?: boolean;
  /** "As this enters, choose a color (other than blue)." */
  choosesColor?: { not?: Color };
  choosesKind?: string[];
  /** "As this enters, choose a card name." */
  choosesName?: boolean;
  /** "If this would enter, ... instead. If you do, put it onto the battlefield." */
  entryToll?: Extract<ScriptOp, { op: 'ENTRY_TOLL' }>;
  /** "You may have ~ enter as a copy of any creature on the battlefield". */
  /** Squad: paid any number of times, for as many copies when it enters. */
  squad?: AbilityCost;
  /** Devour: what it may eat as it enters, and the counters for each (`EACH`: as many as it ate). */
  devour?: { filter: PermFilter; times: number | 'EACH' };
  entersAsCopy?: { filter: PermFilter; as: CopyChanges; /** Mana value up to the mana spent on it. */ spent?: boolean };
  /** "This enters tapped." */
  entersTapped?: boolean;
  entersPrepared?: boolean;
  /** Loyalty abilities, by their place on the card; null = not understood. */
  loyalty: Array<AbilityScript | null>;
  /** Saga chapters: `at` is the lore counter. */
  chapters: Array<{ at: number; script: AbilityScript | null }>;
  /** "Enchant land": what an Aura may be attached to; null when that isn't understood. */
  enchant?: PermFilter | null;
  /** "Enchant player": what it is attached to is a player. */
  enchantPlayer?: 'ANY' | 'OPPONENT';
  /** "Enchant creature card in a graveyard" (Animate Dead). */
  enchantYard?: boolean;
  /** "You may cast creature spells as though they had flash." */
  flashFor: CardFilter[];
  /** "As an additional cost to cast this spell, ...": charged with the mana. */
  castCost?: AbilityCost;
  /** The same when it says "discard a card or pay 3 life": one of these, chosen while casting. */
  castCostOptions?: AbilityCost[];
  /** The optional kicker cost. */
  kicker?: AbilityCost;
  /** The kicker is the promise of a gift, which costs nothing. */
  gift?: boolean;
  /** The kicker is a buyback cost: once paid, the spell goes back to its owner's hand. */
  buyback?: boolean;
  /** Lines about the wearer that \`statics\` runs, as printed. */
  attachedLines: string[];
  /** The mana of "Replicate {1}", when the spell itself was understood. */
  replicate?: string;
  /** Text for the older readers: the lines nothing above took care of. */
  rest: string;
  /** Lines that look like abilities and that no reader here understands. */
  unread: string[];
}

/** "Max speed — X": X is only there at speed 4 (CR 702.179). Said the long way, in words every reader knows. */
export const spellOutSpeed = (text: string) =>
  text.replace(/^max speed — (.+)$/gim, (_, rest: string) => {
    if (/^(?:when|whenever|at) /i.test(rest)) return rest.replace(/^([^,]+), /, '$1, if you have max speed, ');
    if (/^[^"“.]+: /.test(rest)) return `${rest.trim().replace(/\.?$/, '.')} Activate only if you have max speed.`;
    return `As long as you have max speed, ${rest.replace(/^(?:This|That|If|You|Your|Other|Each|Creatures|Spells|Lands)\b/, (w) => w.toLowerCase())}`;
  });

export const stripReminder = (text: string) => spellOutSpeed(text.replace(/\([^)]*\)/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ +\n/g, '\n').trim());

/** The card naming itself, by full name, short name or "this creature", becomes "~". */
export function nameSourceAsTilde(card: CardDef, text: string): string {
  const full = [getDynamicCardRecord(card.id)?.exactName, card.name]
    .flatMap((n) => (n ? n.split(' // ').map((x) => x.trim()) : []))
    .flatMap((n) => [n, n.split(',')[0], ...(/^[A-Z]\w+ (?:the|of) /.test(n) ? [n.split(' ')[0]] : []), ...shortNames(card, n, text)])
    .sort((a, b) => b.length - a.length);
  if (/["“]/.test(text)) {
    // Inside quotes "this creature" is whoever gets the ability; the card's own name is still the card.
    return text
      .split(/(["“][^"“”]+["”])/)
      .map((part, i) => (i % 2 === 0 ? nameSourceAsTilde(card, part) : namesAs(full, part, '¬').replace(/\bthis (?:aura|equipment)\b/gi, '¬').replace(THIS, '~')))
      .join('');
  }
  return namesAs(full, text, '~').replace(THIS, '~');
}

/** A legend is called by the start of its name ("Edgar Markov": "Edgar attacks"), when that word can't be anything else. */
function shortNames(card: CardDef, name: string, text: string): string[] {
  if (!/legendary/i.test(getDynamicCardRecord(card.id)?.typeLine ?? '')) return [];
  const first = name.split(/[ ,]/)[0];
  const starts = [name.split(/ (?:of|the) /)[0], first];
  return starts.filter(
    (n) =>
      n.length > 2 &&
      n !== name &&
      /^[A-Z]/.test(n) &&
      !/^(?:The|Lord|Lady|King|Queen|Captain|General|Doctor|Professor|Saint|Sir)$/.test(n) &&
      new RegExp(`\\b${n}(?:'s (?:power|toughness|controller|owner)| (?:is|isn't|enters|attacks|attacked|deals|dealt|dies|died|gets|has|leaves|gains|becomes|blocks|can't|can|or another|and|from|until|to|on|onto|under|unless|if|was|for)\\b|[,.])`).test(text) &&
      !new RegExp(`\\b(?:an?|another|target|each|every|other|nontoken|that|named|or|enchanted|[Nn]on-?\\w+|\\w+ less) ${n}\\b|\\b${n} (?:cards?|creatures?|tokens?|spells?|permanents?)\\b`).test(text)
  );
}

const THIS = /\bthis (?:creature|artifact|enchantment|vehicle|equipment|land|permanent|token|aura|case|spacecraft|planeswalker|saga|class|battle|siege|mount|room)\b/gi;

function namesAs(names: string[], text: string, mark: string): string {
  let out = text;
  for (const name of new Set(names)) {
    // "Ao, the Dawn Sky" is a name; a letter or two in the middle of the text isn't.
    if (name.length <= 2 && !/^[A-Z][a-z]$/.test(name)) continue;
    out = out.replace(new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g'), mark);
  }
  return out;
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
  if (!/\benchanted (?:player|opponent)\b/i.test(raw)) return readEvent(raw);
  // A Curse: the same event as for anyone, but only when it is about the player it is attached to.
  const text = raw.trim().replace(/^(?:when|whenever|at) /i, '').replace(/enchanted opponent/gi, 'enchanted player');
  if (/^(?:enchanted player is attacked|you attack enchanted player|a player attacks enchanted player with one or more creatures)$/i.test(text)) {
    return { events: [{ on: 'YOU_ATTACK', min: 1, cursed: true, ...(/^you/i.test(text) ? {} : { anyone: true }) }], player: 'CHOSEN' };
  }
  const plain = text
    .replace(/^combat on enchanted player's turn$/i, 'each combat')
    .replace(/^the beginning of combat on enchanted player's turn$/i, 'the beginning of each combat')
    .replace(/^the beginning of enchanted player's /i, "the beginning of each player's ")
    .replace(/^enchanted player (casts|draws|discards|gains|loses) /i, 'a player $1 ')
    .replace(/^(.+?) enchanted player controls (enters|dies)$/i, '$1 $2')
    .replace(/^(.+?) attacks enchanted player$/i, '$1 attacks')
    .replace(/ (deals (?:combat )?damage) to enchanted player$/i, ' $1 to a player');
  if (/enchanted player/i.test(plain)) return null;
  const read = readEvent(plain);
  return read && { ...read, events: read.events.map((e) => ({ ...e, cursed: true }) as TriggerEvent), player: 'CHOSEN' };
}

function readEvent(raw: string): ReadEvent | null {
  const text = raw.trim().replace(/^(?:when|whenever|at) /i, '').replace(/ the battlefield\b/gi, '').replace(/ player or battle$| one or more players$/i, (all) => (/one/.test(all) ? ' a player' : ' player')).replace(/^you put one or more ((?:[+-]1\/[+-]1 )?)counters on (.+)$/i, (all, kind: string, on: string) => (kind === '+1/+1 ' ? `one or more +1/+1 counters are put on ${on}` : all)).replace(/ under your control\b/i, ' you control');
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
  const either = text.match(/^(.+?) ((?:attacks|enters|dies|blocks)) or ((?:becomes the target|deals|is dealt|is put into) .+|dies|becomes monstrous|is turned face up)$/i);
  if (either) {
    const [a, b] = [parseEvent(`${either[1]} ${either[2]}`), parseEvent(`${either[1]} ${either[3]}`)];
    return a && b && { events: [...a.events, ...b.events], ...(a.subject ? { subject: a.subject } : {}), ...(a.player && a.player === b.player ? { player: a.player } : {}) };
  }
  if (/^you create or sacrifice a token$/i.test(text)) {
    const token: PermFilter = { types: [], subtypes: [], token: true };
    return { events: [{ on: 'ENTERS', what: { filter: { ...token, controller: 'YOU' } } }, { on: 'SACRIFICES', filter: token }], subject: { ref: 'EVENT' } };
  }
  if ((m = text.match(/^one or more (.*?)cards leave your graveyard$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return filter && { events: [{ on: 'YARD_LEFT', filter }] };
  }
  if ((m = text.match(/^(an?|one or more) (.*?)cards? (?:is|are) put into (your|an opponent's|a) graveyard from (?:anywhere( other than)?|(your|their) library)$/i))) {
    const filter = parseCardFilter(m[2].trim());
    const batch = /^one or more/i.test(m[1]) || undefined;
    return filter && { events: [{ on: 'YARD_ENTERED', who: /^your$/i.test(m[3]) ? 'YOU' : /opponent/i.test(m[3]) ? 'OPPONENT' : 'ANY', filter, batch, ...(m[4] ? { elsewhere: true } : {}), ...(m[5] ? { milled: true } : {}) }], player: 'EVENT' };
  }
  if ((m = text.match(/^another creature dies, or a creature card is put into a graveyard from anywhere other than, or a creature card leaves your graveyard$/i))) {
    const filter: CardFilter = { types: ['creature'], subtypes: [] };
    return { events: [{ on: 'DIES', what: { filter: { ...filter, other: true } as PermFilter } }, { on: 'YARD_ENTERED', who: 'ANY', filter, elsewhere: true }, { on: 'YARD_LEFT', filter }] };
  }
  if ((m = text.match(/^(an opponent|a player) searches their library$/i))) return { events: [{ on: 'SEARCHES', who: /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY' }], player: 'EVENT' };
  if (/^~ has no \w+ counters on it$/i.test(text) && !/[+-]\d/.test(text)) return { events: [{ on: 'EMPTIED' }], subject: { ref: 'SELF' } };
  if ((m = text.match(/^there are (\w+) or more \w+ counters on ~$/i)) && NUMBERS[m[1].toLowerCase()]) return { events: [{ on: 'FILLED', min: NUMBERS[m[1].toLowerCase()] }], subject: { ref: 'SELF' } };
  if (/^one or more cards are put into exile from your library and\/or your graveyard$/i.test(text)) return { events: [{ on: 'EXILED_OFF' }] };
  if (/^you cast an instant or sorcery spell or activate an ability with \{X\} in its cost$/i.test(text)) {
    return { events: [{ on: 'CAST', who: 'YOU', filter: { types: ['instant', 'sorcery'], subtypes: [], withX: true } }, { on: 'ACTIVATED_X' }], player: 'EVENT' };
  }
  if ((m = text.match(/^you discard one or more (.+) cards$/i))) {
    const filter = parseCardFilter(m[1]);
    return filter && { events: [{ on: 'DISCARDS', who: 'YOU', filter, batch: true }], player: 'EVENT' };
  }
  if ((m = text.match(/^(you|an opponent|a player) plays? (a|another) land$/i))) {
    const who = /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY';
    return { events: [{ on: 'PLAYS_LAND', who, ...(m[2].toLowerCase() === 'another' ? { other: true } : {}) }], player: 'EVENT' };
  }
  if (/^end of combat(?: on your turn)?$/i.test(text)) return { events: [{ on: 'END_COMBAT', whose: /your/i.test(text) ? 'YOU' : 'EACH' }], player: 'EVENT' };
  if ((m = text.match(/^(?:a|an) (.*?)card leaves your graveyard( during your turn)?$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return filter && { events: [{ on: 'YARD_LEFT', filter, each: true, ...(m[2] ? { yourTurn: true } : {}) }] };
  }
  if (/^a source you control deals noncombat damage to an opponent$/i.test(text)) return { events: [{ on: 'BURNS', by: 'YOU' }], player: 'EVENT' };
  if (/^an opponent is dealt noncombat damage$/i.test(text)) return { events: [{ on: 'BURNS', by: 'ANY' }], player: 'EVENT' };
  if (/^damage that would be dealt to you is prevented$/i.test(text)) return { events: [{ on: 'PREVENTED' }] };
  if (/^the ring tempts you$/i.test(text)) return { events: [{ on: 'TEMPTED' }] };
  if (/^you choose a creature as your ring-bearer$/i.test(text)) return { events: [{ on: 'TEMPTED', chosen: true }] };
  if ((m = text.match(/^~ becomes level (\d)$/i))) return { events: [{ on: 'LEVELED', level: Number(m[1]) }] };
  if ((m = text.match(/^you expend (\d+)$/i))) return { events: [{ on: 'EXPEND', amount: Number(m[1]) }] };
  if ((m = text.match(/^you (scry|surveil|scry or surveil)$/i))) {
    return { events: [{ on: 'SCRIES', ...(/ or /i.test(m[1]) ? {} : { kind: m[1].toUpperCase() as 'SCRY' | 'SURVEIL' }) }] };
  }
  if ((m = text.match(/^the beginning of (.+)$/i))) {
    const when = m[1].toLowerCase();
    const steps: Array<[RegExp, 'UPKEEP' | 'DRAW_STEP' | 'MAIN' | 'COMBAT' | 'MAIN_2' | 'END_STEP', 'YOU' | 'EACH' | 'OPPONENT' | 'ATTACHED']> = [
      [/^your upkeep$/, 'UPKEEP', 'YOU'],
      [/^(?:each|each player's) upkeep$/, 'UPKEEP', 'EACH'],
      [/^each opponent's upkeep$/, 'UPKEEP', 'OPPONENT'],
      [/^the upkeep of enchanted (?:creature|permanent|land|artifact|enchantment)'s controller$/, 'UPKEEP', 'ATTACHED'],
      [/^your draw step$/, 'DRAW_STEP', 'YOU'],
      [/^each opponent's draw step$/, 'DRAW_STEP', 'OPPONENT'],
      [/^each player's draw step$/, 'DRAW_STEP', 'EACH'],
      [/^your (?:first|precombat) main phase$/, 'MAIN', 'YOU'],
      [/^your (?:second|postcombat) main phase$/, 'MAIN_2', 'YOU'],
      [/^combat on your turn$/, 'COMBAT', 'YOU'],
      [/^each combat$/, 'COMBAT', 'EACH'],
      [/^each of your (?:postcombat|second) main phases$/, 'MAIN_2', 'YOU'],
      [/^each player's (?:first|precombat) main phase$/, 'MAIN', 'EACH'],
      [/^combat on each opponent's turn$/, 'COMBAT', 'OPPONENT'],
      [/^the end step of (?:enchanted|equipped) (?:creature|permanent|land|artifact)'s controller$/, 'END_STEP', 'ATTACHED'],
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
  if ((m = text.match(/^an opponent attacks with (?:(\w+) or more )?creatures$/i))) {
    return { events: [{ on: 'YOU_ATTACK', opponent: true, min: m[1] ? (NUMBERS[m[1].toLowerCase()] ?? 1) : 1 }], player: 'EVENT' };
  }
  if ((m = text.match(/^(you|an opponent|a player) casts? a spell with mana value equal to the number of charge counters on ~$/i))) {
    return { events: [{ on: 'CAST', who: /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY', mvCounters: 'charge' }], player: 'EVENT' };
  }
  if (/^day becomes night or night becomes day$/i.test(text)) return { events: [{ on: 'DAY_CHANGED' }] };
  if ((m = text.match(/^you unlock (this|the second) door$/i))) return { events: [{ on: 'UNLOCKED', door: /this/i.test(m[1]) ? 1 : 2 }], subject: { ref: 'SELF' } };
  if (/^you fully unlock a room$/i.test(text)) return { events: [{ on: 'UNLOCKED', fully: true }] };
  if (/^an enchantment you control enters and whenever you fully unlock a room$/i.test(text)) {
    const what = watch('an enchantment you control');
    return what && { events: [{ on: 'ENTERS', what }, { on: 'UNLOCKED', fully: true }] };
  }
  if (/^you commit a crime$/i.test(text)) return { events: [{ on: 'CRIME' }] };
  if (/^you proliferate$/i.test(text)) return { events: [{ on: 'PROLIFERATES' }] };
  if (/^~ becomes monstrous$/i.test(text)) return { events: [{ on: 'MONSTROUS', what: { self: true } }], subject: { ref: 'SELF' } };
  if (/^you cast a kicked spell$/i.test(text)) return { events: [{ on: 'CAST', who: 'YOU', kicked: true }], player: 'EVENT' };
  if ((m = text.match(/^you cast your first spell during each opponent's turn$/i))) return { events: [{ on: 'CAST', who: 'YOU', nth: 1, turn: 'OTHERS' }], player: 'EVENT' };
  if ((m = text.match(/^you cast an? (instant or sorcery|creature|aura|instant|sorcery) spell that targets (.+)$/i))) {
    const what = watch(m[2]);
    const cards = parseCardFilter(/^aura$/i.test(m[1]) ? 'Aura' : m[1]);
    // One spell with several targets is still one spell cast.
    return what && cards && { events: [{ on: 'TARGETED', what, by: 'YOU', spell: true, cards, batch: true }], ...('self' in what && !what.or ? { subject: { ref: 'SELF' } } : {}) };
  }
  if ((m = text.match(/^(.+?) dealt damage by ~ this turn dies$/i))) {
    const what = watch(m[1]);
    return what && { events: [{ on: 'DIES', what, hurtBy: true }], subject: { ref: 'EVENT' }, player: 'EVENT' };
  }
  if (/^a player cycles a card$/i.test(text)) return { events: [{ on: 'CYCLED', self: false, who: 'ANY' }], player: 'EVENT' };
  if ((m = text.match(/^you attack (?:a player )?with (one|two|three|four) or more (?!creatures$)(.+)$/i))) {
    const filter = parsePermFilter(m[2]);
    return filter && { events: [{ on: 'YOU_ATTACK', min: NUMBERS[m[1].toLowerCase()], filter }], player: 'EVENT' };
  }
  if (/^you attack a player$/i.test(text)) return { events: [{ on: 'YOU_ATTACK', min: 1 }], player: 'EVENT' };
  if (/^you cast (?:~|this spell)$/i.test(text)) return { events: [{ on: 'CAST', who: 'YOU', self: true }] };
  if ((m = text.match(/^you cast (?:a|an) ((?:instant or sorcery |creature |aura )?)spell that targets (.+)$/i)) && !m[1].trim()) {
    const what = watch(m[2]);
    return what && { events: [{ on: 'TARGETED', what, by: 'YOU', spell: true }], subject: about(what) };
  }
  if ((m = text.match(/^(you|an opponent|a player) casts? (?:or copy |or copies )?(?:a|an|another|your|their|one or more) (.*?) ?spells?( with (?:mana value \d+(?: or (?:less|greater))?|\{X\} in its mana cost)| of the chosen (?:type|color))?( each turn| (?:during|from|with|that) .+)?$/i))) {
    const when = m[4]?.match(/^ during (your|an opponent's|each opponent's) turn$/i);
    const turn = when ? (/^your$/i.test(when[1]) ? ('YOURS' as const) : ('OTHERS' as const)) : undefined;
    // From where it was cast.
    const place = m[4]?.match(/^ from (?:(anywhere other than )?(?:your|their) (hand|graveyard|library)|(exile)|(a graveyard))$/i);
    if (place) {
      const from: CastFrom = place[3] ? 'EXILE' : place[4] ? 'GRAVEYARD' : (place[2].toUpperCase() as CastFrom);
      const plain = parseEvent(text.slice(0, -m[4].length));
      return plain && { ...plain, events: plain.events.map((e) => (e.on === 'CAST' ? { ...e, ...(place[1] ? { notFrom: from } : { from }) } : e)) };
    }
    const nthOf = /each turn/i.test(m[4] ?? '') && m[2].match(m[3] ? /^(first|second|third|fourth)( .+)?$/i : /^(first|second|third|fourth)( .+)$/i);
    if (nthOf) {
      const cards = parseCardFilter(((nthOf[2] ?? '') + (m[3] ?? '')).trim());
      return cards && { events: [{ on: 'CAST', who: /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY', nth: NTH[nthOf[1].toLowerCase()], filter: cards }], player: 'EVENT' };
    }
    if (m[4] && !/each turn/i.test(m[4]) && !turn) return null;
    const width = m[3];
    m[3] = turn ? '' : m[4];
    m[2] += width ?? '';
    const who = /^you$/i.test(m[1]) ? 'YOU' : /opponent/i.test(m[1]) ? 'OPPONENT' : 'ANY';
    const nth = NTH[m[2].toLowerCase()];
    if (nth) return m[3] ? { events: [{ on: 'CAST', who, nth }], player: 'EVENT' } : null;
    if (m[3]) return null;
    const filter = /^of the chosen color$/i.test(m[2].trim()) ? { types: [], subtypes: [], chosenColor: true } : /^of the chosen type$/i.test(m[2].trim()) ? { types: [], subtypes: [], chosen: true } : m[2] ? parseCardFilter(m[2]) : undefined;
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
  if (/^you draw your first card during each of your draw steps$/i.test(text)) return { events: [{ on: 'DRAWS', who: 'YOU', step: true }], player: 'EVENT' };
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
  if ((m = text.match(/^(.+?) enters (tapped|untapped)$/i)) && !/^~/.test(m[1])) {
    const what = watch(m[1]);
    const tapped = /^tapped$/i.test(m[2]);
    return what && 'filter' in what && what.filter ? { events: [{ on: 'ENTERS', what: { ...what, filter: { ...what.filter, tapped } } as Watch }], subject: { ref: 'EVENT' }, player: 'EVENT' } : null;
  }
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
  if ((m = text.match(/^(.+?) (blocks|becomes blocked by|blocks or becomes blocked by) (?:a|an) (.+)$/i))) {
    const other = parsePermFilter(m[3].replace(/ without flanking$/i, ''));
    const how = m[2].toLowerCase();
    if (!other || (!other.types.includes('creature') && !other.allTypes?.includes('creature') && other.subtypes.length === 0)) return null;
    if (/ without flanking$/i.test(m[3])) other.withoutKeyword = 'Flanking';
    return facing(m[1], (what) => [...(/^blocks/.test(how) ? [{ on: 'BLOCKS' as const, what, other }] : []), ...(/becomes/.test(how) ? [{ on: 'BLOCKED_BY' as const, what, other }] : [])]);
  }
  if ((m = text.match(/^(.+?) deals damage to a creature$/i))) return facing(m[1], (what) => [{ on: 'HITS_CREATURE', what }]);
  if ((m = text.match(/^(.+?) deals combat damage to a creature$/i))) return facing(m[1], (what) => [{ on: 'HITS_CREATURE', what }]);
  if ((m = text.match(/^(.+?) deals? combat damage to (you|the monarch you are)$/i))) {
    const monarch = /monarch/i.test(m[2]);
    return read(m[1], (what) => [{ on: 'HITS_PLAYER', what, batch, atYou: true, ...(monarch ? { monarch } : {}) }]);
  }
  // Combat, and whatever else the table announces as dealt by a creature.
  if ((m = text.match(/^(.+?) deals combat damage$/i))) return read(m[1], (what) => [{ on: 'HITS_PLAYER', what }, { on: 'HITS_CREATURE', what }]);
  if ((m = text.match(/^(.+?) deals damage$/i))) return read(m[1], (what) => [{ on: 'HITS_PLAYER', what, anyDamage: true }, { on: 'HITS_CREATURE', what }]);
  if ((m = text.match(/^(.+?) attacks and isn't blocked$/i))) return read(m[1], (what) => [{ on: 'UNBLOCKED', what }], 'EVENT');
  if ((m = text.match(/^(.+?) and at least (one|two|three|four) other creatures? attack$/i))) return read(m[1], (what) => [{ on: 'ATTACKS', what, withOthers: NUMBERS[m![2].toLowerCase()] }], 'EVENT');
  if ((m = text.match(/^(a creature|one or more creatures|a creature an opponent controls) attacks? you(?: or a planeswalker you control)?$/i))) {
    const many = /^one or more/i.test(m[1]) || undefined;
    const what = watch(m[1]);
    return what && { events: [{ on: 'ATTACKS', what, atYou: true, batch: many }], subject: many ? undefined : { ref: 'EVENT' } };
  }
  if ((m = text.match(/^(.+?) (?:enters? or )?(?:is|are) turned face up$/i))) {
    return read(m[1], (what) => [...(/ or is /i.test(text) ? [{ on: 'ENTERS' as const, what }] : []), { on: 'FACE_UP', what, batch }]);
  }
  if ((m = text.match(/^(?:(you|an opponent|a player) taps? (~|an? .+?)|(~|an? .+?) is tapped) for mana$/i))) {
    const rawWhat = m[3] ?? (m[2] === '~' ? '~' : `${m[2]}${/^you$/i.test(m[1]) ? ' you control' : /^an/i.test(m[1]) ? ' an opponent controls' : ''}`);
    return read(rawWhat, (what) => [{ on: 'TAPPED_FOR_MANA', what }], 'EVENT');
  }
  if (/^~ becomes unattached from a permanent$/i.test(text)) {
    return { events: [{ on: 'UNATTACHED', what: { self: true } }], subject: { ref: 'OTHER' } };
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
  if ((m = text.match(/^(.+?) (enters?|dies?|leaves?|attacks?(?: a player| an opponent| you)?|blocks?)( you control)?$/i))) {
    if (/ you$/i.test(m[2])) return null;
    const on = { e: 'ENTERS', d: 'DIES', l: 'LEAVES', a: 'ATTACKS', b: 'BLOCKS' }[m[2][0].toLowerCase()] as 'ENTERS' | 'DIES' | 'LEAVES' | 'ATTACKS' | 'BLOCKS';
    return read(`${m[1]}${m[3] ?? ''}`, (what) => [{ on, what, batch }], 'EVENT');
  }
  return null;
}

/** Sneak (CR 702.190): what the text says about its cost, in words the readers know. */
const spellOutSneak = (line: string): string =>
  line
    .replace(/^Create (.+? creature tokens?)\. If this spell's sneak cost was paid, they enter tapped and attacking\.?$/i, "If this spell was kicked, create $1 that are tapped and attacking. Otherwise, create $1.")
    .replace(/return target (creature card) from your graveyard to your hand\. If (?:her|his|its) sneak cost was paid this turn, instead return that card to the battlefield\.?$/i, 'bring back the fallen, to your hand or, once sneaked, to the battlefield.')
    .replace(/\bif (?:his|her|its|~'s|this spell's) sneak cost was paid\b/i, 'if it was kicked')
    .replace(/\bif (?:he|she|it|they) (?:was|were) cast using web-slinging\b/i, 'if it was kicked')
    .replace(/\bif (?:his|her|its|~'s|this spell's) spectacle cost was paid\b/i, 'if it was kicked');

/** "Afterlife 2", "Exalted"... as the ability they stand for. */
const KEYWORD_TEXT: Array<[RegExp, (n: string) => string]> = [
  [/^hideaway (\d+)$/i, (n) => `When ~ enters, hideaway ${n}.`],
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
  [/^myriad$/i, () => 'Whenever ~ attacks, create its myriad tokens.'],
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
  [/^firebending x, where x is (.+)$/i, (what) => `Whenever ~ attacks, add an amount of {R} equal to ${what}.`],
  [/^storm$/i, () => 'When you cast this spell, copy it for each other spell cast this turn.'],
  [/^modular (?:\d+|—sunburst)$/i, () => 'When ~ dies, you may put X +1/+1 counters on target artifact creature, where X is the number of +1/+1 counters on ~.'],
  [/^graft \d+$/i, () => 'Whenever another creature enters, you may remove a +1/+1 counter from ~. If you do, put a +1/+1 counter on that creature.'],
  [/^ravenous$/i, () => 'When ~ enters, if its X is 5 or more, draw a card.'],
  [/^cascade$/i, () => 'When you cast this spell, cascade.'],
  [/^mobilize (\d+)$/i, (n) => `Whenever ~ attacks, create ${n} 1/1 red Warrior creature tokens that are tapped and attacking. Sacrifice them at the beginning of the next end step.`],
  [/^exploit$/i, () => 'When ~ enters, you may sacrifice a creature.'],
  [/^echo(?: |—)(.+)$/i, (cost) => `At the beginning of your upkeep, sacrifice ~ unless you ${toPay(cost)}. This ability triggers only once.`],
  [/^cumulative upkeep(?: |—)(.+)$/i, (cost) => `At the beginning of your upkeep, put an age counter on ~. Sacrifice ~ unless you ${toPay(cost)} for each age counter on ~.`],
  [/^vanishing \d+$/i, () => 'At the beginning of your upkeep, if ~ has one or more time counters on it, remove a time counter from ~.'],
  [/^vanishing \d+$/i, () => 'When ~ has no time counters on it, sacrifice ~.'],
  [/^fading \d+$/i, () => 'At the beginning of your upkeep, if ~ has one or more fade counters on it, remove a fade counter from ~.'],
  [/^fading \d+$/i, () => 'At the beginning of your upkeep, if ~ has no fade counters on it, sacrifice ~.'],
  [/^flanking$/i, () => 'Whenever ~ becomes blocked by a creature without flanking, that creature gets -1/-1 until end of turn.'],
  [/^rampage (\d+)$/i, (n) => `Whenever ~ becomes blocked, it gets +${n}/+${n} until end of turn for each creature blocking it beyond the first.`],
  [/^dethrone$/i, () => 'Whenever ~ attacks, if defending player has the most life or is tied for most life, put a +1/+1 counter on ~.'],
  [/^provoke$/i, () => 'Whenever ~ attacks, you may untap target creature defending player controls. If you do, that creature blocks ~ this turn if able.'],
  [/^unleash$/i, () => 'When ~ enters, you may put a +1/+1 counter on ~.'],
];

/** "Echo {2}{R}" and "Echo—Discard a card": what "unless you" is followed by. */
const toPay = (cost: string): string => (cost.startsWith('{') ? `pay ${cost}` : cost[0].toLowerCase() + cost.slice(1)).replace(/\.$/, '');

/** Whether the table runs this keyword of this card ("Echo {2}{R}", "Buyback {3}"). */
export function keywordRuns(card: CardDef, word: string): boolean {
  const scripts = getCardScripts(card);
  if (/^bloodthirst \d+$/i.test(word)) return true;
  if (/^devour\b/i.test(word)) return scripts.devour !== undefined;
  if (/^dredge \d+$/i.test(word)) return true;
  if (/^buyback\b/i.test(word)) return Boolean(scripts.buyback && scripts.spell);
  if (/^casualty \d+$/i.test(word)) return Boolean(scripts.kicker && scripts.spell);
  if (/^(?:retrace|jump-start)$/i.test(word)) return scripts.spell !== null;
  if (/^miracle\b/i.test(word)) return miracleCost(card) !== undefined && (scripts.spell !== null || !/^(?:INSTANT|SORCERY)$/.test(card.type));
  if (/^(?:morph|megamorph|disguise)\b/i.test(word)) return faceUpCost(card) !== null;
  if (/^gift\b/i.test(word)) return Boolean(giftOf(word)) && (scripts.spell !== null || Boolean(scripts.gift));
  if (/^harmonize\b/i.test(word)) return scripts.spell !== null;
  if (/^foretell\b/i.test(word)) return /^foretell (?:\{[^}]+\})+$/i.test(word);
  const texts = KEYWORD_TEXT.flatMap(([rx, build]) => {
    const m = word.match(rx);
    return m ? [build(m[1] ?? '')] : [];
  });
  return texts.length > 0 && texts.every((text) => parseTriggerLine(text, '') !== null);
}

/** Keywords that are simply true while the card is on the battlefield. */
const KEYWORD_STATIC: Array<[RegExp, string]> = [[/^unleash$/i, "~ can't block as long as ~ has a +1/+1 counter on it"]];

/** "Creatures you control have myriad": the same as having the ability written in quotes. */
export const spellOutGranted = (text: string): string =>
  text.replace(/\b(has|have|gains?) (myriad|melee|dethrone|evolve|battle cry|mentor|training)\b(?= until end of turn|\.|$)/gi, (_, verb: string, word: string) => `${verb} "${word[0].toUpperCase()}${word.slice(1)}"`);

/** Keywords (with or without a number or cost) other parts of the game already deal with, or that change nothing here. */
const OTHER_KEYWORDS =
  /^(?:sneak (?:\{[^}]+\})+.*|(?:cycling|flashback|equip|crew|ward|morph|megamorph|disguise|kicker|multikicker|unearth|escape|evoke|dash|suspend|ninjutsu|station|foretell|plot|bestow|madness|buyback|overload|entwine|transmute|spectacle|surge|embalm|eternalize|encore|disturb|blitz|prototype|reinforce|replicate|warp|mutate|emerge|awaken|miracle|harmonize|craft with .+|freerunning|commander ninjutsu|plainscycling|islandcycling|swampcycling|mountaincycling|forestcycling|landcycling|basic landcycling|more than meets the eye|level up|fortify|reconfigure|scavenge|outlast|echo|cumulative upkeep|affinity for .+|protection from .+|hexproof from .+|enchant .+|partner.*|companion .+|splice .+|offering|champion .+|landwalk|soulshift|vanishing|fading|modular|graft|ravenous|sunburst|devour|tribute|rampage|dredge|absorb|frenzy|ripple|amplify|bloodthirst|poisonous|mobilize|firebending|casualty|squad|impending|offspring|web-slinging|saddle|umbra armor|start your engines!|max speed|teamwork)\b.*|convoke|delve|improvise|devoid|undaunted|assist|cascade|rebound|split second|storm|gravestorm|haunt|epic|retrace|aftermath|jump-start|fuse|bargain|gift .+|read ahead|ascend|daybound|nightbound|decayed|compleated|cipher|soulbond|provoke|flanking|phasing|banding|totem armor|living metal|melee|mentor|training|myriad|evolve|dethrone|ingest|riot|unleash|hideaway.*|double agenda|friends forever|choose a background|doctor's companion|persist|menace)$/i;

const KEYWORD_LINE = new RegExp(`^${KW}(?:(?:, |; )${KW})*$`, 'i');

export const isKeywordLine = (line: string): boolean => {
  const plain = line.replace(/\.$/, '').trim();
  return KEYWORD_LINE.test(plain) || plain.split(/, |; /).every((part) => new RegExp(`^${KW}$`, 'i').test(part) || OTHER_KEYWORDS.test(part) || KEYWORD_TEXT.some(([rx]) => rx.test(part)));
};

/** The choice is made when it becomes blocked: the damage comes right after (CR 510.1c). */
const PAST_BLOCKERS = 'Whenever ~ becomes blocked, ~ may hit past its blockers.';
const HITS_PAST = /^you may have (?:~|this creature) assign (?:its|his|her) combat damage as though (?:it|he|she) weren't blocked\.?$/i;
const TEAM_HITS_PAST = /^(as long as ~ is attacking, )?for each ((?:non-?\w+ )?creature) you control, you may have that creature assign its combat damage as though it weren't blocked\.$/i;
const WEARER_HITS_PAST = /^enchanted creature's controller may have it assign its combat damage as though it weren't blocked\.$/i;
const QUOTED_PAST = '"You may have this creature assign its combat damage as though it weren\'t blocked."';
function hitsPast(line: string): string {
  if (HITS_PAST.test(line)) return PAST_BLOCKERS;
  if (WEARER_HITS_PAST.test(line)) return `Enchanted creature has ${QUOTED_PAST}`;
  const team = line.match(TEAM_HITS_PAST);
  return team ? `${team[1] ? `${team[1]}${team[2]}` : team[2][0].toUpperCase() + team[2].slice(1)}s you control have ${QUOTED_PAST}` : line;
}
const DEVOUR = /^devour (?:(artifact|land|food) )?(\d+|x, where x is the number of creatures devoured this way)$/i;

const RAW_TRIGGER = /^(?:[^."]{2,40} — )?((?:when|whenever|at) .+)$/is;

const BACK_AS_ENCHANTMENT = /if it was a creature, return it to the battlefield under its owner's control\. it's an enchantment\.?$/i;

/** One line "When/Whenever/At ..., [if ...,] effect". */
export function parseTriggerLine(raw: string, id: string, hasX = false): CardTrigger | null {
  const m = (HITS_PAST.test(raw.trim()) ? PAST_BLOCKERS : raw.trim()).match(RAW_TRIGGER);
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
  text = text
    .replace(/ deal combat damage to you while you're the monarch, /i, ' deal combat damage to the monarch you are, ')
    .replace(/^whenever you cast a permanent spell with a mana cost that contains \{X\}, /i, 'Whenever you cast a permanent spell with {X} in its mana cost, ')
    .replace(/^whenever you cast an instant or sorcery spell or activate an ability, if that spell's mana cost or that ability's activation cost contains \{X\}, copy that spell or ability\./i, 'Whenever you cast an instant or sorcery spell or activate an ability with {X} in its cost, copy that spell.');
  const declaring = /^when ~ enters during the declare attackers step, /i.test(text);
  if (declaring) text = text.replace(/ during the declare attackers step, /i, ', ');
  const untapped = /^when ~ enters untapped, /i.test(text);
  if (untapped) text = text.replace(/ untapped, /i, ', ');
  for (const at of text.matchAll(/, /g)) {
    const whole = text.slice(0, at.index);
    const during = whole.match(/^(.+?) while (.+)$/i);
    const mine = during ? null : parseEvent(whole) ? null : whole.match(/^(.+?) during your turn$/i);
    const meanwhile = mine ? readCondition("it's your turn") : during && readCondition(during[2]);
    const read = parseEvent((during ?? mine)?.[1] ?? whole);
    if (!read || (during && !meanwhile)) continue;
    // The X paid for a permanent is still known when it enters (CR 107.3m), and only then.
    const knowsX = (hasX && read.events.every((e) => e.on === 'ENTERS') && /^when ~ enters/i.test(text)) || read.events.every((e) => e.on === 'CYCLED' && e.self);
    const spellX = read.events.every((e) => e.on === 'CAST' && e.filter?.withX);
    const opts = { subject: read.subject, player: read.player, trigger: true, ...(knowsX ? { hasX: true } : {}), ...(spellX ? { spellX } : {}), ...(read.events.some((e) => e.on === 'YARD_ENTERED') ? { seenCards: true } : {}) };
    let effect = text.slice((at.index ?? 0) + 2);
    let condition: ScriptCondition | undefined = untapped ? { is: 'SOURCE_TAPPED', not: true } : declaring ? { is: 'DECLARING' } : (meanwhile ?? undefined);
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
  for (const [, n] of text.matchAll(/^(?:vanishing|fading) (\d+)\b/gim)) out.push({ counter: 'charge', amount: Number(n) });
  for (const [, , n] of text.matchAll(/^(.*, )?bloodthirst (\d+)\b/gim)) out.push({ counter: 'plusOne', amount: Number(n), condition: { is: 'BLOODTHIRST' } });
  if (/^(?:.*, )?ravenous\b/im.test(text)) out.push({ counter: 'plusOne', amount: { of: 'X', times: 1 } });
  return out;
}

function parseEntersWith(raw: string): EntersWith | null {
  const gains = raw.match(new RegExp(` and with (${KW_LIST})\\.?$`, 'i'));
  const line = (gains ? raw.slice(0, gains.index) : raw).replace(/^(~ enters(?: the battlefield)?) tapped with /i, '$1 with ').replace(/^if (?:~|this spell) was kicked, it enters/i, 'if it was kicked, ~ enters');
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

const EMPTY: CardScripts = { attachedLines: [], spell: null, triggers: [], statics: [], manaBonus: [], emblems: [], flashFor: [], entersWith: [], loyalty: [], chapters: [], rest: '', unread: [] };
const CACHE = new Map<string, CardScripts>();
/** Costs, limits and permissions of a spell that other parts of the game read. */
const SPELL_ASIDE =
  /^(?:this spell costs? .+|as an additional cost to cast this spell, .+|this spell can't be countered\.?|cast this spell only .+|you may cast this spell as though it had flash.*|if .+ rather than pay this spell's mana cost\.?|you may .+ rather than pay this spell's mana cost(?: if .+)?\.?|if you control a commander, you may cast this spell without paying its mana cost\.?|.+ is colorless\.?)$/i;

const EXTRA_COST = /^as an additional cost to cast this spell, (.+?)\.?$/i;

/** "Whenever a creature dies this turn, ..." is what the spell does, not an ability of the card. */
const WATCHES_TURN = /^(?:[^."]{2,40} — )?when(?:ever)? (?!~)[^.]+? this turn, (?!if )/i;

/** What the opponent gets for each kind of gift (CR 702.174). */
const GIFTS: Array<[RegExp, string, string]> = [
  [/^a card$/i, 'draws a card', 'uma carta'],
  [/^a tapped fish$/i, 'creates a tapped 1/1 blue Fish creature token', 'um Peixe virado'],
  [/^a food$/i, 'creates a Food token', 'uma Comida'],
  [/^a treasure$/i, 'creates a Treasure token', 'um Tesouro'],
  [/^an octopus$/i, 'creates an 8/8 blue Octopus creature token', 'um Polvo 8/8'],
  [/^an extra turn$/i, 'takes an extra turn after this one', 'um turno extra'],
];
const giftOf = (line: string) => {
  const what = line.match(/^gift (.+?)\.?$/i)?.[1];
  const found = what === undefined ? undefined : GIFTS.find(([rx]) => rx.test(what));
  return found && { gives: `Whoever gets the gift ${found[1]}.`, label: found[2] };
};

/** The text of a spell once it is known whether the gift was promised. */
function withGift(text: string, promised: boolean): string {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=\.)\s+/)) {
    const lead = sentence.match(/^(?:then )?if the gift (was|wasn't) promised( and [^,]+)?, (.+)$/i);
    const tail = lead ? null : sentence.match(/^(.+?) if the gift (was|wasn't) promised\.$/i);
    if (!lead && !tail) {
      out.push(sentence);
      continue;
    }
    if (/^was$/i.test(lead ? lead[1] : tail![2]) !== promised) continue;
    const also = lead?.[2] ? `if ${lead[2].slice(5)}, ` : '';
    let then = lead ? lead[3] : `${tail![1]}.`;
    if (/^instead |\binstead\.$/i.test(then)) {
      out.pop();
      then = then.replace(/^instead /i, '').replace(/ instead\.$/i, '.');
    }
    then = also + then;
    out.push(then[0].toUpperCase() + then.slice(1));
  }
  return out.join(' ');
}

function readSpell(lines: string[], hasX: boolean, exiledAsCost = false): ScriptMode[] | null {
  const gift = lines.map(giftOf).find(Boolean);
  if (gift) {
    const rest = lines.filter((l) => !giftOf(l));
    const read = (promised: boolean) => readSpell(rest.map((l) => withGift(l, promised)).filter(Boolean), hasX);
    const [plain, given] = [read(false), read(true)];
    // The gift comes before everything else the spell does.
    const first = parseAbilityScript(gift.gives, { isSpell: true });
    if (!first || plain?.length !== 1 || given?.length !== 1) return null;
    return [
      { ...plain[0], label: 'Sem presente' },
      { ...given[0], label: `Prometendo ${gift.label} a um oponente`, script: makeScript([...first.ops, ...given[0].script.ops], given[0].script.targets) },
    ];
  }
  const opts = { isSpell: true, hasX, exiledAsCost };
  const body = lines.filter((l) => !isKeywordLine(l) && !SPELL_ASIDE.test(l) && !/^(?:flashback|escape)—/i.test(l) && (!RAW_TRIGGER.test(l) || WATCHES_TURN.test(l)));
  // A cost the table doesn't charge would make the spell too cheap.
  if (lines.some((l) => (/^as an additional cost/i.test(l) && !(/ you may /i.test(l) && parseAbilityCost(l.match(EXTRA_COST)?.[1].replace(/^you may /i, '') ?? '?')) && !parseCastCost(l.match(EXTRA_COST)?.[1] ?? '?')) || /^cast this spell only/i.test(l)) || body.length === 0) return null;
  // A spell or a permanent: on this table those are two ways of casting it.
  const either = body.length === 1 && body[0].match(/^return target spell or (nonland permanent an opponent controls) to its owner's hand\.$/i);
  if (either) return parseModes(`Choose one —\n• Return target ${either[1]} to its owner's hand.\n• Return target spell to its owner's hand.`, opts);
  const put = body.length === 1 && body[0].match(/^put target spell or ((?:nonland )?permanent) into its owner's library second from the top\.$/i);
  if (put) return parseModes(`Choose one —\n• Put target ${put[1]} into its owner's library second from the top.\n• Put target spell into its owner's library second from the top.`, opts);
  const at = body.findIndex((l) => /^choose (?!a creature type\. |a color\. |creature or land\. |two target |target |an? [^•]+ you control\. )/i.test(l));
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

const KEEPS_SHAPE = /^as long as a card exiled with ~ is a creature card, ~ has the power, toughness, and creature types of the last creature card exiled with it\. it's still an? \w+\.$/i;
/** Duplicant: what it became is settled as the creature is exiled. */
function linkShape(lines: string[]): void {
  const shape = lines.findIndex((l) => KEEPS_SHAPE.test(l));
  const out = lines.findIndex((l) => /^(?:imprint — )?when ~ enters, you may exile target [^.]+\.$/i.test(l));
  if (shape < 0 || out < 0) return;
  lines[out] = `${lines[out].replace(/^imprint — /i, '')} Then ~ takes its shape.`;
  lines[shape] = '';
}

/** Backup (CR 702.165): the abilities printed below it go to whoever else gets the counter. */
function spellOutBackup(lines: string[]): void {
  const at = lines.findIndex((l) => /^backup \d+$/i.test(l));
  if (at < 0) return;
  const [words, texts]: [string[], string[]] = [[], []];
  for (const l of lines.slice(at + 1)) (isKeywordLine(l) ? words : texts).push(l.replace(/\.$/, ''));
  const gains = [...words.map((w) => w.toLowerCase()), ...texts.map((t) => `"${t}."`)];
  lines[at] = `When ~ enters, put ${NUMBER_WORD[Number(lines[at].match(/\d+/)![0])] ?? 'a'} on target creature. If it's another creature, it gains ${gains.join(' and ')} until end of turn.`;
}
const NUMBER_WORD: Record<number, string> = { 1: 'a +1/+1 counter', 2: 'two +1/+1 counters', 3: 'three +1/+1 counters' };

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
  const m = text.match(/^([^"“]+\. )?you get an emblem with ["“]([^"“”]+)["”]\.?( [^"“”]+\.)?$/i);
  const first = m?.[1] ? parseAbilityScript(m[1]) : null;
  const last = m?.[3] ? parseAbilityScript(m[3].trim()) : null;
  if (!m || (m[1] && !first) || (m[3] && (!last || last.targets.length > 0))) return null;
  const body = m[2].replace(/\bthis emblem\b/gi, '~');
  const trigger = parseTriggerLine(body, id);
  const statics = trigger ? null : readStaticLine(body);
  const rule = /^you have no maximum hand size\.?$/i.test(body);
  if (!trigger && !rule && !readPrintedShields(body) && !statics?.every((s) => s.filter)) return null;
  out.emblems.push({ text: body, ...(trigger ? { trigger } : {}), ...(statics ? { statics } : {}) });
  return makeScript([...(first?.ops ?? []), { op: 'EMBLEM', text: body }, ...(last?.ops ?? [])], first?.targets ?? []);
}

/** The trigger behind an id, on the card or on an emblem it gave. */
/** Ward and Madness belong to whatever has them, so their abilities are written from the cost alone. */
export const WARD_ID = 'ward:';
export const MADNESS_ID = 'madness:';
export const MIRACLE_ID = 'miracle:';
const COST_ID = /^(?:ward|madness|miracle):/;
const COST_TRIGGERS = new Map<string, CardTrigger | null>();

function costTrigger(id: string): CardTrigger | undefined {
  let found = COST_TRIGGERS.get(id);
  if (found === undefined) {
    const ward = id.startsWith(WARD_ID);
    const cost = parseAbilityCost(id.replace(COST_ID, ''));
    const ops: ScriptOp[] = !cost
      ? []
      : ward
        ? [{ op: 'MAY', who: 'EVENT', cost, then: [], else: [{ op: 'COUNTER_SPELL', filter: '', abilities: true }], text: id }]
        : [{ op: 'MAY', cost, then: [{ op: 'CAST_DISCARDED', ...(id.startsWith(MIRACLE_ID) ? { drawn: true } : {}) }], else: [], text: id }];
    found = cost ? { id, line: '', events: [], script: { ops, targets: [] } } : null;
    COST_TRIGGERS.set(id, found);
  }
  return found ?? undefined;
}

export const madnessCost = (card: CardDef): string | undefined => getDynamicCardRecord(card.id)?.oracleText?.match(/^Madness ((?:\{[^}X]+\})+)/im)?.[1];

export const miracleCost = (card: CardDef): string | undefined => getDynamicCardRecord(card.id)?.oracleText?.match(/^Miracle ((?:\{[^}X]+\})+)/im)?.[1];

export const findTrigger = (card: CardDef, id: string | undefined): CardTrigger | undefined => {
  if (id && COST_ID.test(id)) return costTrigger(id);
  const grant = id && isGrant(id) ? CARDS_BY_ID.get(id.split('_')[0]) : undefined;
  const scripts = getCardScripts(grant ?? card);
  return scripts.triggers.find((t) => t.id === id) ?? scripts.emblems.find((e) => e.trigger?.id === id)?.trigger;
};

export function readCard(card: CardDef, oracle: string, typeLine: string): CardScripts {
  const out: CardScripts = { ...EMPTY, attachedLines: [], triggers: [], statics: [], manaBonus: [], emblems: [], flashFor: [], entersWith: [], loyalty: [], chapters: [], unread: [] };
  const type = typeLine.split('//')[0].toLowerCase();
  // Bullets belong to the line that introduces them.
  // A double-faced card is one face at a time: the other one is a card of its own (see cardFaces.ts).
  const [front, ...others] = oracle.split('\n//\n');
  const printed = front.replace(/\n(?=•)/g, '\u0001').split('\n').map((l) => l.replace(/\u0001/g, '\n')).filter((l) => l.trim());
  const lines = printed.map((l) => spellOutSneak(nameSourceAsTilde(card, stripReminder(l))));
  lines.forEach((l, i) => {
    lines[i] = l = hitsPast(l);
    // The commas inside would make several keywords of it.
    lines[i] = l = l.replace(/^firebending x, where x is (.+?)\.?$/i, 'Whenever ~ attacks, add an amount of {R} equal to $1.');
    // Keywords that are triggers of their own are given as the text they stand for.
    lines[i] = l = spellOutGranted(l);
    // Giving Riot is an ability of its own on this table.
    const riot = l.match(/^(.+? creature)s you control have riot\.$/i);
    if (riot) lines[i] = `Whenever a ${riot[1].toLowerCase()} you control enters, you may put a +1/+1 counter on it. If you don't, it gains haste.`;
  });
  linkExile(lines);
  linkExploit(lines);
  linkShape(lines);
  spellOutBackup(lines);
  const grave = /\baura\b/.test(type) ? lines.findIndex((l) => /^enchant creature card in a graveyard\.?$/i.test(l)) : -1;
  const raises = grave < 0 ? -1 : lines.findIndex((l) => /^when ~ enters, if it's on the battlefield, it loses "enchant creature card in a graveyard" and gains "enchant creature put onto the battlefield with (?:~|this aura|\u00ac)\."/i.test(l) && /return enchanted creature card to the battlefield under your control and attach ~ to it\. when ~ leaves the battlefield, that creature's controller sacrifices it\.?$/i.test(l));
  if (raises >= 0) {
    out.enchantYard = true;
    lines[grave] = 'When ~ leaves the battlefield, the creature it held is sacrificed.';
    lines[raises] = 'When ~ enters, return the enchanted creature card and hold on to it.';
  }
  const wraps = /\baura\b/.test(type) ? lines.find((l) => /^enchant /i.test(l)) : undefined;
  if (wraps) {
    const player = wraps.match(/^enchant (player|opponent)\.?$/i)?.[1];
    if (player) out.enchantPlayer = /player/i.test(player) ? 'ANY' : 'OPPONENT';
    else out.enchant = parsePermFilter(wraps.replace(/^enchant /i, '').replace(/\.$/, ''));
    if (!out.enchant && !player) out.unread.push(wraps);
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
    const back = line.match(/^buyback(?: |—)(.+?)\.?$/i);
    const again = back && parseAbilityCost(back[1]);
    if (again && !out.kicker) {
      out.kicker = again;
      out.buyback = true;
    }
    const casualty = line.match(/^casualty (\d+)$/i);
    if (casualty) out.kicker = parseAbilityCost(`Sacrifice a creature with power ${casualty[1]} or greater`)!;
  }
  const isSpell = /\b(?:instant|sorcery)\b/.test(type);
  const gift = isSpell ? undefined : lines.map(giftOf).find(Boolean);
  if (gift && !out.kicker) {
    // On a permanent the promise is an extra cost of nothing, and the gift comes as it enters.
    out.kicker = parseAbilityCost('{0}')!;
    out.gift = true;
    lines.forEach((line, i) => {
      lines[i] = giftOf(line) ? `When ~ enters, if it was kicked, ${gift.gives[0].toLowerCase()}${gift.gives.slice(1)}` : line.replace(/\bthe gift (was|wasn't) promised\b/gi, 'it $1 kicked');
    });
  }
  /** Adds what the line says is always true; false when it isn't that kind of line or isn't understood. */
  const readStatic = (line: string, extra?: ScriptCondition): boolean => {
    const found = readStaticLine(line);
    if (!found) return false;
    out.statics.push(...found.map((s) => (extra ? { ...s, condition: s.condition ? { is: 'ALL' as const, of: [extra, s.condition] } : extra } : s)));
    return true;
  };
  if (isSpell) out.spell = readSpell(lines.flatMap((l) => l.split('\n')).filter(Boolean), /\{X\}/i.test(card.manaCost) || Boolean(out.castCost?.lifeX), aimExileCost(out.castCost, oracle));

  /** Station: what comes after "N+ |" works only with N charge counters. */
  const stations = readStation(oracle) !== null;
  let stage = 0;
  const readStationLine = (text: string, id: string, at: number): boolean => {
    const reached: ScriptCondition = { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: 'charge', ref: { ref: 'SELF' } }, min: at };
    if (RAW_TRIGGER.test(text)) {
      const trigger = parseTriggerLine(text, id);
      if (trigger) out.triggers.push({ ...trigger, condition: trigger.condition ? { is: 'ALL', of: [reached, trigger.condition] } : reached });
      return trigger !== null;
    }
    // Buttons read the level themselves (see parseCardActivatedAbilities) and say there when they can't run.
    if (/^[^."]+: /.test(text)) return true;
    // Read from the levels reached (see `textInPlay` in arenaDuel.ts).
    if (/^you may play an additional land on each of your turns\.$/i.test(text) || readZonePermit(text)) return true;
    if (!isKeywordLine(text)) return readStatic(text, reached);
    const words = text.replace(/\.$/, '').split(/, |; /).map((w) => w.toLowerCase());
    return words.every((w) => readStatic(`~ has ${w}`, reached));
  };

  /** Class cards: what is printed below "Level N" works only from that level on. */
  let level = 1;
  const isClass = /\bclass\b/.test(type);
  lines.forEach((line, i) => {
    const done = () => undefined;
    if (isClass) level = Number(line.match(/^(?:\{[^}]+\})+: Level (\d)/)?.[1] ?? level);
    if (!line) return /^(?:when|as long as a card exiled with) /i.test(printed[i]) ? done() : keep.push(printed[i]);
    const id = `${card.id}_t${i}`;
    if (stations) stage = Number(printed[i].match(STATION_LEVEL)?.[1] ?? stage);
    if (stage > 0) {
      if (!readStationLine(line.replace(STATION_LEVEL, ''), id, stage)) out.unread.push(line);
      return done();
    }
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
        const casualty = /^casualty \d+$/i.test(part) && Boolean(out.spell);
        if (!again && !casualty && !/^(?:storm|cascade)$/i.test(part)) return;
        const text = casualty ? 'When you cast this spell, if it was kicked, copy it.' : again ? 'When you cast this spell, copy it for each time you paid its replicate cost.' : KEYWORD_TEXT.find(([rx]) => rx.test(part))![1]('');
        const trigger = parseTriggerLine(text, `${id}_${j}`);
        if (trigger) out.triggers.push(trigger);
        if (trigger && again) out.replicate = again;
      });
      return keep.push(printed[i]);
    }
    if (isClass && level > 1 && !/^(?:\{[^}]+\})+: /.test(line)) {
      if (readStatic(line, { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: 'charge', ref: { ref: 'SELF' } }, min: level })) return done();
      // Discounts are read by `parseSpellCostModifiers`, which looks at the level by itself.
      if (/^spells you cast from anywhere other than your hand cost \{\d+\} less to cast\.?$/i.test(line)) return keep.push(printed[i]);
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
    const team = line.match(/^squad(?: |—)(.+?)\.?$/i);
    if (team) {
      const cost = parseAbilityCost(team[1]);
      const copies = parseTriggerLine("When ~ enters, if its squad cost was paid, create a token that's a copy of ~ for each time you paid its squad cost.", id);
      if (cost && copies) {
        out.squad = cost;
        out.triggers.push(copies);
      } else out.unread.push(line);
      return done();
    }
    const eats = line.match(DEVOUR);
    if (eats) {
      const what = parsePermFilter(eats[1] ? (/food/i.test(eats[1]) ? 'Food' : eats[1].toLowerCase()) : 'creature');
      if (what) out.devour = { filter: { ...what, other: true }, times: /^\d/.test(eats[2]) ? Number(eats[2]) : 'EACH' };
      else out.unread.push(line);
      return done();
    }
    const parts = line.replace(/\.$/, '').split(/, |; /);
    if (isKeywordLine(line)) {
      parts.forEach((part, j) => {
        for (const [rx, build] of KEYWORD_TEXT) {
          const m = part.match(rx);
          // One keyword may stand for two abilities.
          const again = out.triggers.filter((t) => t.id.startsWith(`${id}_${j}`)).length;
          const trigger = m && parseTriggerLine(build(m[1] ?? ''), `${id}_${j}${again ? `_${again}` : ''}`);
          if (trigger) out.triggers.push(trigger);
        }
        for (const [rx, text] of KEYWORD_STATIC) if (rx.test(part)) out.statics.push(...(readStaticLine(text) ?? []));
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
      const spent = / with mana value less than or equal to the amount of mana spent to cast ~$/i;
      const filter = parsePermFilter(twin[1].replace(spent, '').replace(/ on the battlefield$/i, ''));
      const as = twin[3] ? withQuotes(twin[3], parseCopyChanges) : {};
      if (filter && as) out.entersAsCopy = { ...(spent.test(twin[1]) ? { spent: true } : {}), filter: { ...filter, other: true }, as: { ...as, ...(twin[2] ? { until: 'TURN' as const } : {}), ...(/enter(?: the battlefield)? tapped as/i.test(line) ? { tapped: true } : {}) } };
      else out.unread.push(line);
      return done();
    }
    const flash = line.match(/^you may cast (.*?)spells as though they had flash\.?$/i);
    const quick = flash && parseCardFilter(flash[1].trim());
    if (quick) {
      out.flashFor.push(quick);
      return keep.push(printed[i]);
    }
    const toll = line.match(/^if ~ would enter, (you may )?((?:sacrifice|discard) .+?) instead\. if you do, put ~ onto the battlefield\. if you don't, put it into its owner's graveyard\.?$/i);
    const tollCost = toll && parseAbilityCost(toll[2]);
    if (tollCost) {
      out.entryToll = { op: 'ENTRY_TOLL', cost: tollCost, ...(toll![1] ? { optional: true } : {}) };
      return done();
    }
    const paint = line.match(/^(~ enters(?: the battlefield)? tapped\. )?as (?:~|it) enters(?: the battlefield)?, choose a color(?: other than (white|blue|black|red|green))?\.?$/i);
    if (paint) {
      out.choosesColor = paint[2] ? { not: COLORS[paint[2].toLowerCase()] } : {};
      if (paint[1]) out.entersTapped = true;
      return done();
    }
    const siege = line.match(/^As ~ enters(?: the battlefield)?, choose ([A-Z]\w+) or ([A-Z]\w+)\.?\n(.+)$/s);
    if (siege) {
      const halves = siege[3].split('\n').map((b) => b.match(/^• (\w+) — (.+)$/));
      const works = halves.every((h, j) => {
        if (!h || (h[1] !== siege[1] && h[1] !== siege[2])) return false;
        const chose: ScriptCondition = { is: 'CHOSE', kind: h[1].toLowerCase() };
        const trigger = RAW_TRIGGER.test(h[2]) ? parseTriggerLine(h[2], `${id}_${j}`) : null;
        if (trigger) out.triggers.push({ ...trigger, condition: trigger.condition ? { is: 'ALL', of: [chose, trigger.condition] } : chose });
        // What changes the rules of the table is read there, with the same condition.
        return Boolean(trigger) || (!RAW_TRIGGER.test(h[2]) && (readStatic(h[2], chose) || readsTableRule(h[2])));
      });
      if (works) out.choosesKind = [siege[1].toLowerCase(), siege[2].toLowerCase()];
      else out.unread.push(line);
      return done();
    }
    if (/^as ~ enters(?: the battlefield)?, choose a card type\.?$/i.test(line)) {
      out.choosesKind = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'land'];
      return done();
    }
    const kinds = line.match(/^as ~ enters(?: the battlefield)?, choose ((?:artifact|creature|enchantment|instant|sorcery|planeswalker|land)(?:(?:, or |, | or )(?:artifact|creature|enchantment|instant|sorcery|planeswalker|land))+)\.?$/i);
    if (kinds) {
      out.choosesKind = kinds[1].toLowerCase().split(/, or |, | or /);
      return done();
    }
    if (/^as ~ enters(?: the battlefield)?, choose a basic land type\./i.test(line)) {
      out.choosesLandType = true;
      return keep.push(printed[i]);
    }
    if (/^as ~ enters(?: the battlefield)?, choose a (?:nonland )?card name\.?$/i.test(line)) {
      out.choosesName = true;
      return keep.push(printed[i]);
    }
    if (/^as ~ enters(?: the battlefield)?, choose (?:a player|an opponent)\.?$/i.test(line)) {
      out.choosesPlayer = true;
      return keep.push(printed[i]);
    }
    const banner = line.match(/^as ~ enters(?: the battlefield)?, choose a creature type\. (~ enters with .+)$/i);
    const bannerCounters = banner && parseEntersWith(banner[1]);
    if (bannerCounters) {
      out.choosesType = true;
      out.entersWith.push(bannerCounters);
      return done();
    }
    if (/^as ~ enters(?: the battlefield)?, choose a creature type\.?$/i.test(line)) {
      out.choosesType = true;
      return keep.push(printed[i]);
    }
    const worn = readAttachedLine(line);
    if (worn) {
      out.statics.push(...worn);
      out.attachedLines.push(printed[i]);
      return done();
    }
    if (line.includes('"') && readStatic(line)) return done();
    if (!readStatic(line) && / gets? [+-]\d+\/[+-]\d+/i.test(line) && !/:|\b(?:enchanted|equipped)\b/i.test(line)) out.unread.push(line);
    if (/^~ enters(?: the battlefield)? prepared\.?$/i.test(line)) {
      out.entersPrepared = true;
      return done();
    }
    if (/^~ enters(?: the battlefield)? tapped\.?$/i.test(line) && !/\bland\b/.test(type)) {
      out.entersTapped = true;
      return done();
    }
    return keep.push(printed[i]);
  });
  out.rest = [keep.join('\n'), ...(getDynamicCardRecord(card.id)?.back ? [] : others)].join('\n//\n');
  return out;
}

/** tableRules.ts says what it reads; asking it from here directly would close a circle. */
let readsTableRule: (line: string) => boolean = () => false;
export const setTableRuleReader = (reader: (line: string) => boolean): void => {
  readsTableRule = reader;
};

setGrantReader((text) => {
  if (text.includes('¬')) return false;
  if (grantedMana(text)) return true;
  if (parseTriggerLine(text, 'grant') || readStaticLine(text)) return true;
  if (isKeywordLine(text) && text.replace(/\.$/, '').split(/, |; /).every((part) => KEYWORD_TEXT.some(([rx, build]) => rx.test(part) && parseTriggerLine(build(part.match(rx)![1] ?? ''), 'grant')))) return true;
  const paid = text.match(/^([^:"]+): (.+)$/s);
  const limits = paid && splitLimits(paid[2]);
  // Tapping for mana is the business of `tableMana`, which only knows one mana at a time.
  if (!paid || !limits || (/\{T\}/.test(paid[1]) && /\badd (?:\{|an? |x |\w+ mana)/i.test(paid[2]))) return false;
  return Boolean(parseAbilityCost(paid[1]) && parseAbilityScript(limits.text, { hasX: /\{X\}/i.test(paid[1]) }));
});

setOwnTextReader((text) => text.split('\n').every(readsTokenLine));

function readsTokenLine(text: string): boolean {
  const line = text.replace(/\bthis (?:token|creature)\b/gi, '~').trim();
  if (isKeywordLine(line) || parseTriggerLine(line, 'token') || readStaticLine(line)) return true;
  if (OLD_ATTACHED.test(line) || readAttachedLine(line)) return true;
  if (/^\{T\}: Add (?:\{[WUBRGC]\}|one mana of any color)\.?$/i.test(line) || /^~ can block only creatures with flying\.?$/i.test(line)) return true;
  const paid = line.match(/^([^:]+): (.+)$/);
  const limits = paid && splitLimits(paid[2]);
  return Boolean(paid && limits && parseAbilityCost(paid[1]) && parseAbilityScript(limits.text, { hasX: /\{X\}/i.test(paid[1]) }));
}

/** True when the strict reader runs this instant or sorcery. */
export const hasSpellScript = (card: CardDef): boolean => getCardScripts(card).spell !== null;

/** What the older readers still have to look at: the printed text without the lines run from here. */
export function getUnscriptedText(card: CardDef, full: string): string {
  if (!getDynamicCardRecord(card.id)) return full;
  // What a level gives never reaches the older readers: they don't count counters.
  if (readStation(full)) return getCardScripts(card).rest;
  const scripts = getCardScripts(card);
  return scripts.triggers.length + scripts.entersWith.length > 0 || scripts.entersTapped || scripts.entersPrepared || scripts.entersAsCopy ? scripts.rest : full;
}
