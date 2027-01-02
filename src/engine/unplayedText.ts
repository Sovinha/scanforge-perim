import { plansOnly } from './manaUse';
import { parseAlternativeCost, readCondition } from './abilityScript';
import { faceUpCost, getUnsupportedAbilities, getZoneAbilities, parseCardActivatedAbilities } from './activatedAbilities';
import { parseEscapeCost } from './mtgAdvancedMechanics';
import { CANT_LOSE, FACE_UP_COUNTERS, PLAYER_HEXPROOF, GIVES_ESCAPE, GIVES_EVOKE, AIM_TOLL, EXTRA_LANDS, LUCKY_START, HAND_MANA, BLOCK_TOLL, SELF_EXILE, SELF_SHUFFLE, YARD_CAST, parseEquipmentGrant, parseFreerunningCost, parsePrototype, parseSpectacleCost, parseSpellCostModifiers, parseWebSlingingCost, readOwnDiscount } from './arenaDuel';
import { getCanonicalCardData } from './cardCanonical';
import { getCardRulesText } from './cardRules';
import { getCardScripts, isKeywordLine, keywordRuns, nameSourceAsTilde, stripReminder } from './cardScripts';
import { getDynamicCardRecord, readSpree } from './dynamicCards';
import { BACK_SUFFIX, frontCardId, isBackFace, isVariant, openDoors, roomId, spreeId } from './cardFaces';
import { CARDS_BY_ID } from './catalog';
import { printedLines } from './printedLinePt';
import { readAttachedLine, readStaticLine } from './staticText';
import { getAdventureHalf, getAwakened, getBestowed, getEntwined, getFused, getOverloaded, splicePlayed } from './adventure';
import { readFlashback, readZonePermit, TOP_SEEN } from './zonePlay';
import { readTableRule } from './tableRules';
import { readEquip } from './equip';
import type { CardDef } from './types';

/**
 * What is printed on a card and the table doesn't do yet, so the player knows before building a deck
 * around it. A line counts as played only when some part of the engine is known to read it.
 */

/** Keywords the reader accepts as such but nothing on the table runs. */
const UNPLAYED_KEYWORD =
  /^(?:(?:morph|megamorph|disguise|foretell|bestow|buyback|entwine|spectacle|surge|eternalize|encore|disturb|blitz|prototype|replicate|warp|mutate|emerge|awaken|miracle|harmonize|craft with|freerunning|commander ninjutsu|more than meets the eye|level up|fortify|reconfigure|outlast|echo|cumulative upkeep|hexproof from|splice|offering|champion|vanishing|fading|devour|tribute|rampage|dredge|absorb|frenzy|ripple|amplify|bloodthirst|casualty|squad|web-slinging|saddle|firebending x)\b.*|assist|gravestorm|haunt|epic|retrace|aftermath|jump-start|fuse|gift .+|read ahead|decayed|cipher|soulbond|provoke|flanking|phasing|banding|totem armor|living metal|dethrone|unleash|double agenda)$/i;

/**
 * Fixed lines run straight from the text by arenaDuel.ts and pvp/deck rules. Read on first use:
 * arenaDuel.ts itself reaches this file (through cardIntake.ts) before its own patterns exist.
 */
let playedLines: RegExp[] | undefined;
const getPlayedLines = (): RegExp[] => (playedLines ??= [
  /^this spell can't be countered/i,
  /^as ~ enters(?: the battlefield)?, (?:choose a creature type|choose a player|choose an opponent|you may pay \d+ life\. if you don't, it enters(?: the battlefield)? tapped)\.?$/i,
  /^as ~ enters(?: the battlefield)?, choose a basic land type\. then you may pay \d+ life\. if you don't, it enters tapped\.?$/i,
  /^~ is the chosen type(?: in addition to its other types)?\.?$/i,
  /^a deck can have (?:any number of|up to \w+) cards named /i,
  /^as ~ enters(?: the battlefield)?, choose a (?:nonland )?card name\.?$/i,
  /^if it's neither day nor night, it becomes day as ~ enters\.?$/i,
  /^if you would proliferate, proliferate twice instead\.?$/i,
  FACE_UP_COUNTERS,
  CANT_LOSE,
  AIM_TOLL,
  SELF_EXILE,
  SELF_SHUFFLE,
  YARD_CAST,
  GIVES_ESCAPE,
  GIVES_EVOKE,
  PLAYER_HEXPROOF,
  TOP_SEEN,
  /^~ enters(?: the battlefield)? tapped\.?$/i,
  /^~ enters(?: the battlefield)? tapped unless (?:you control \w+ or (?:fewer|more) (?:other|basic) lands|you have two or more opponents|you control a basic land)\.?$/i,
  /^(?:you|players) have no maximum hand size\.?$/i,
  /^~ enters with a charge counter on it for each time it was kicked\.?$/i,
  /^as long as you have one or fewer cards in hand, if you would draw one or more cards, you draw that many cards plus one instead\.?$/i,
  /^when ~ is put into a graveyard from anywhere, (?:its owner shuffles (?:their graveyard|it) into their library|shuffle it into its owner's library)\.?$/i,
  /^your opponents can't gain life\.?$/i,
  /^if you control a commander, you may cast this spell without paying its mana cost\.?$/i,
  /^(?:~ )?can't be blocked by creatures with power 2 or less\.?$/i,
  /^~ can't be blocked by creatures with power 2 or less\.?$/i,
  /^~ can block only creatures with flying\.?$/i,
  /^~ can't (?:block|be blocked)\.?$/i,
  /^~ can't attack unless you control a 1\/1 creature\.?$/i,
  /^you don't lose the game for having 0 or less life\.?$/i,
  /^~ can be your commander\.?$/i,
  /^~ costs? \{1\} less to cast for each artifact you control|^this spell costs \{1\} less to cast for each artifact you control/i,
  /^(?:partner|companion|choose a background|friends forever|doctor's companion)\b/i,
  /^you may cast .*spells as though they had flash\.?$/i,
  /^equip abilities you activate[^.]*cost \{\d+\}(?: less)?/i,
]);

/**
 * Lines of the older cards (their effects are written by hand, not read from the text) that the table
 * leaves out.
 */
const OLD_CARD_GAPS: Record<string, RegExp> = {
  'vendilion-clique-scout': /look at target player's hand/i,
  'murktide-regent-perim': /leaves your graveyard/i,
  'god-eternal-kefnet': /reveal the first card/i,
  'nicol-bolas-dragon-god': /all loyalty abilities/i,
  'goldspan-dragon': /becomes the target/i,
  'spark-double': /as a copy/i,
  'orzhov-vault-angel': /when this creature dies|when .* dies/i,
  'bonecrusher-giant': /becomes the target/i,
  'earthshaker-khenra': /^eternalize/i,
  'chain-lightning': /may copy this spell/i,
};

/** Lines about the whole table, run by tableRules.ts, and fixed ones with a hand of their own. */
const tableLine = (line: string): boolean =>
  readTableRule(line) !== null ||
  /^if this card is in your opening hand, you may begin the game with it on the battlefield\.?$/i.test(line) ||
  /^as ~ enters(?: the battlefield)?, you may reveal an? .+? card from your hand\. if you don't, (?:~|it) enters(?: the battlefield)? tapped\.?$/i.test(line) ||
  BLOCK_TOLL.test(line) ||
  /^(?:as long as this creature is untapped, |as long as ~ is untapped, )?creatures can't attack you(?: or (?:a )?planeswalkers? you control)? unless their controller pays \{\d+\} for each (?:creature they control that's attacking you|of those creatures)\.?$/i.test(line) ||
  LUCKY_START.test(line) ||
  /^auras attached to permanents you control have umbra armor\.?$/i.test(line) ||
  /^~ enters tapped unless your opponents control eight or more lands\.?$/i.test(line);

const NO_TEXT = /^criatura sem habilidades\.?$/i;
/** Triggers the strict reader leaves to a hand-written rule. */
const OLDER_TRIGGER =
  /^(?:when ~ dies or is put into exile from the battlefield, you may put (?:it|her|him) into (?:its|her|his) owner's library third from the top|whenever you create one or more creature tokens, put an? \w+ counter on ~|at the beginning of combat on each opponent's turn, they may pay \{\d+\}\. if they don't, creatures they control can't attack \w+ you control this turn)\.?$/i;

/** Keyword lines of older cards that arenaDuel.ts runs by hand. */
const OLD_CARD_KEYWORDS: Record<string, RegExp> = {
  'rakdos-cackler-blade': /^unleash/i,
  'keldon-marauders': /^vanishing/i,
};

const ATTACHED_LINE = /^(?:equipped|enchanted) creature (.+?)\.?$/i;
/** Keywords of the wearer the grant reader knows how to pass on. */
const attachedPlayed = (card: CardDef, line: string): boolean => {
  const rest = line.match(ATTACHED_LINE)?.[1];
  if (!rest || /["“]|for each|where x|equal to|goaded|loses all|base power/i.test(rest)) return false;
  const words = rest
    .replace(/gets? [+-]\d+\/[+-]\d+/i, '')
    .replace(/can't attack or block|can't attack|can't block/gi, '')
    .replace(/protection from (?:white|blue|black|red|green|everything)(?: and from (?:white|blue|black|red|green))?/gi, '')
    .split(/,| and |\bhas\b|\bhave\b/i)
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  const given = parseEquipmentGrant(card).keywords.map((k) => k.toLowerCase());
  return words.every((w) => given.includes(w));
};

const landEntry = (line: string): boolean => {
  const when = line.match(/^~ enters(?: the battlefield)? tapped unless (.+?)\.?$/i)?.[1] ?? line.match(/^if (.+?), ~ enters(?: the battlefield)? tapped\.?$/i)?.[1];
  return Boolean(when && (/^you control an? (?:plains|island|swamp|mountain|forest)(?: or an? (?:plains|island|swamp|mountain|forest))?$/i.test(when) || readCondition(when)));
};

function played(card: CardDef, line: string, raw: string): boolean {
  if (/^[^:]*\{T\}[^:]*: Add [^\n]+ Spend this mana only /i.test(line) && !plansOnly(line)) return false;
  if (/^start your engines!$/i.test(line)) return true;
  if (/^overload /i.test(line)) return getOverloaded(card) !== undefined;
  if (/^(?:disturb \{|aftermath$)/i.test(line)) return true;
  if (/^bestow /i.test(line)) return getBestowed(card) !== undefined;
  if (/^(?:morph|megamorph|disguise)\b/i.test(line)) return faceUpCost(card) !== null;
  if (/^eternalize\b/i.test(line)) return getZoneAbilities(card).length > 0;
  if (/^awaken\b/i.test(line)) return getAwakened(CARDS_BY_ID.get(frontCardId(card.id)) ?? card) !== undefined;
  if (/^blitz \{/i.test(line) && card.type === 'CREATURE') return true;
  if (/^encore\b/i.test(line)) return getZoneAbilities(card).some((a) => a.shortLabel === 'Bis');
  if (/^entwine\b/i.test(line)) return getEntwined(CARDS_BY_ID.get(frontCardId(card.id)) ?? card) !== undefined;
  if (/^fuse$/i.test(line)) return getFused(CARDS_BY_ID.get(frontCardId(card.id)) ?? card) !== undefined;
  if (/^(?:[A-Z][^"{}.:—]{1,40} — )?equip(?:—| )/i.test(line) && !/^equip abilities/i.test(line)) return readEquip(line) !== null;
  if (/^reconfigure\b/i.test(line)) return readEquip(line) !== null;
  if (/^outlast (?:\{[^}]+\})+$/i.test(line)) return parseCardActivatedAbilities(card).some((a) => a.outlast);
  if (/^web-slinging (?:\{[^}]+\})+$/i.test(line)) return parseWebSlingingCost(card) !== null;
  if (/^spectacle (?:\{[^}]+\})+$/i.test(line)) return parseSpectacleCost(card) !== null;
  if (/^freerunning (?:\{[^}]+\})+$/i.test(line)) return parseFreerunningCost(card) !== null;
  if (/^prototype (?:\{[^}]+\})+ — \d+\/\d+$/i.test(line)) return parsePrototype(card) !== null;
  if (/^splice onto /i.test(line)) return splicePlayed(card);
  if (/^replicate /i.test(line)) return getCardScripts(card).replicate !== undefined;
  if (/^warp /i.test(line) && card.type === 'CREATURE') return true;
  if (isKeywordLine(line)) return !line.replace(/\.$/, '').split(/, |; /).some((word) => UNPLAYED_KEYWORD.test(word.trim()) && !keywordRuns(card, word.trim()));
  return (
    getPlayedLines().some((rx) => rx.test(line)) ||
    readZonePermit(line) !== null ||
    (/^escape—/i.test(line) && parseEscapeCost(card) !== null) ||
    (/^flashback—/i.test(line) && getCardScripts(card).spell !== null && readFlashback(line) !== null) ||
    tableLine(line) ||
    readStaticLine(line) !== null ||
    readAttachedLine(line) !== null ||
    landEntry(line) ||
    attachedPlayed(card, line) ||
    EXTRA_LANDS.test(`${raw}\n`) ||
    readOwnDiscount(card, raw) !== null ||
    (/^as an additional cost to cast this spell/i.test(line) && Boolean(getCardScripts(card).kicker ?? getCardScripts(card).castCost ?? getCardScripts(card).castCostOptions)) ||
    (/^(?:[A-Z][\w ]+ — )?the (?:second|third) spell you cast each turn costs /i.test(line) && parseSpellCostModifiers(card).some((mod) => mod.nth)) ||
    (/^the first .* costs \{\d+\} less to cast(?: for each \+1\/\+1 counter on ~)?\.?$/i.test(line) && parseSpellCostModifiers(card).some((mod) => mod.first)) ||
    (/ rather than pay (?:this spell's|its) mana cost\.?$/i.test(line) && parseAlternativeCost(line) !== null) ||
    (/\bspells?\b.* costs? \{(?:\d+|X)\} (?:more|less) to cast(?:, where x is your speed)?\.?$/i.test(line) && parseSpellCostModifiers(card).length >= costLines(card))
  );
}

/** How many tax or discount lines are printed: every one has to be read for any to count. */
const costLines = (card: CardDef): number =>
  (getCardRulesText(card) ?? '').split('\n').filter((l) => /\bspells?\b.* costs? \{(?:\d+|X)\} (?:more|less) to cast(?:, where x is your speed)?\.?$/i.test(stripReminder(l)) && !/^this spell/i.test(l)).length;

const CACHE = new Map<string, string[]>();

/** The printed lines (in Portuguese when there is a translation) that don't work, or work only in part. */
export function getUnplayedText(card: CardDef): string[] {
  const cached = CACHE.get(card.id);
  if (cached) return cached;
  // Both doors of a Room are part of the card.
  const rooms = openDoors(card.id) === undefined && /\bRoom\b/.test(getDynamicCardRecord(card.id)?.typeLine ?? '') ? CARDS_BY_ID.get(roomId(card.id, 3)) : undefined;
  const out = rooms ? readUnplayed(rooms).map((l) => l.replace(/\bunlock the second door\b/g, 'unlock this door')) : readUnplayed(card);
  // The other half or side is part of the card: what it can't do is missing from this one.
  if (!isVariant(card.id) && !isBackFace(card.id) && getDynamicCardRecord(card.id)) {
    const other = getAdventureHalf(card) ?? CARDS_BY_ID.get(card.id + BACK_SUFFIX);
    if (other) {
      const scripts = getCardScripts(other);
      const lost = (other.type === 'INSTANT' || other.type === 'SORCERY') && !scripts.spell;
      out.push(...(lost ? [getCardRulesText(other) ?? ''] : getUnplayedText(other)).filter((l) => l && !out.includes(l)));
    }
  }
  CACHE.set(card.id, out);
  return out;
}

function readUnplayed(card: CardDef): string[] {
  const record = getDynamicCardRecord(card.id);
  if (!record && !getCanonicalCardData(card.id)) return [];
  const oracle = getCardRulesText(card) ?? '';
  // Bullets belong to the line that introduces them.
  const blocks = oracle.split('\n//\n')[0].split('\n').filter((l) => l.trim());
  const type = (record?.typeLine ?? getCanonicalCardData(card.id)?.typeLine ?? '').split(' // ')[0];
  const isSpell = /\b(?:instant|sorcery)\b/i.test(type);
  const translated = printedLines(card);
  const shown = (i: number): string => {
    const line = stripReminder(blocks[i]);
    return translated.find((l) => l.en === line)?.pt ?? line;
  };
  const gap = OLD_CARD_GAPS[card.id];
  const activated = getUnsupportedAbilities(card)
    .filter((a) => !HAND_MANA.test(`${a.cost}: ${a.text}`))
    .map((a) => a.text.split('\n')[0].trim());
  if (!record) {
    return blocks.flatMap((raw, i) => {
      const line = stripReminder(raw);
      return gap?.test(line) || activated.some((a) => line.includes(a)) || (isKeywordLine(line) && !OLD_CARD_KEYWORDS[card.id]?.test(line) && !played(card, line, raw)) ? [shown(i)] : [];
    });
  }

  const scripts = getCardScripts(card);
  const spree = isSpell && !isVariant(card.id) ? readSpree(oracle) : undefined;
  if (spree) return spree.flatMap((mode, i) => (getCardScripts(CARDS_BY_ID.get(spreeId(card.id, [i])) ?? card).spell ? [] : [`+ ${mode.cost} — ${mode.text}`]));
  // A spell nobody here reads whole does only what the older reader guesses from it.
  if (isSpell && !scripts.spell && !isVariant(card.id)) return blocks.map((_, i) => shown(i)).filter((l) => l && !isKeywordLine(l));
  const unread = scripts.unread.map((l) => l.split('\n')[0].trim());
  // Two printed lines are sometimes read as one; when that one fails, the triggers left over are its parts.
  const printed = blocks.map((raw) => nameSourceAsTilde(card, stripReminder(raw)));
  const joined = unread.some((l) => !printed.includes(l) && !tableLine(l));
  const kept = new Set(scripts.rest.split('\n').map((l) => l.trim()));
  return blocks.flatMap((raw, i) => {
    if (raw.startsWith('•')) return [];
    const line = nameSourceAsTilde(card, stripReminder(raw));
    if (!line || NO_TEXT.test(line)) return [];
    if (OLDER_TRIGGER.test(line)) return [];
    if ((unread.includes(line) && !tableLine(line)) || activated.some((a) => a && (raw.includes(a) || line.includes(a)))) return [shown(i)];
    if (!kept.has(raw.trim())) return [];
    if (joined && /^(?:when|whenever|at) /i.test(line)) return [shown(i)];
    // Triggers, loyalty, chapters and "cost: effect" lines report themselves above.
    if (/^(?:[^."]{2,40} — )?(?:when|whenever|at) /i.test(line) || /^[^."]+: /.test(line) || /^(?:[IV]+)(?:, [IV]+)* — /.test(line) || /^level \d/i.test(line)) return [];
    // The effect of a spell is not a line of its own; what changes how it is cast is.
    if (isSpell && !isKeywordLine(line) && !/^this spell costs/i.test(line)) return [];
    return played(card, line, raw) ? [] : [shown(i)];
  });
}
