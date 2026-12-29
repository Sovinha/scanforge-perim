import { readCondition } from './abilityScript';
import { getUnsupportedAbilities } from './activatedAbilities';
import { EXTRA_LANDS, parseEquipmentGrant, parseSpellCostModifiers, readOwnDiscount } from './arenaDuel';
import { getCanonicalCardData } from './cardCanonical';
import { getCardRulesText } from './cardRules';
import { getCardScripts, isKeywordLine, nameSourceAsTilde, stripReminder } from './cardScripts';
import { getDynamicCardRecord } from './dynamicCards';
import { isBackFace } from './cardFaces';
import { getRulesLinesPt } from './rulesTextPt';
import { readStaticLine } from './staticText';
import type { CardDef } from './types';

/**
 * What is printed on a card and the table doesn't do yet, so the player knows before building a deck
 * around it. A line counts as played only when some part of the engine is known to read it.
 */

/** Keywords the reader accepts as such but nothing on the table runs. */
const UNPLAYED_KEYWORD =
  /^(?:(?:morph|megamorph|disguise|foretell|plot|bestow|madness|buyback|overload|entwine|transmute|spectacle|surge|eternalize|encore|disturb|blitz|prototype|replicate|warp|mutate|emerge|awaken|miracle|harmonize|craft with|freerunning|commander ninjutsu|more than meets the eye|level up|fortify|reconfigure|outlast|echo|cumulative upkeep|affinity for (?!artifacts)|hexproof from|splice|offering|champion|vanishing|fading|modular|graft|sunburst|devour|tribute|rampage|dredge|absorb|frenzy|ripple|amplify|bloodthirst|casualty|squad|impending|web-slinging|saddle|umbra armor|start your engines!|max speed|firebending)\b.*|infect|wither|convoke|improvise|undaunted|assist|cascade|rebound|split second|gravestorm|haunt|epic|retrace|aftermath|jump-start|fuse|gift .+|read ahead|ascend|decayed|cipher|soulbond|provoke|flanking|phasing|banding|totem armor|living metal|mentor|training|myriad|evolve|dethrone|riot|unleash|hideaway.*|double agenda)$/i;

/** Fixed lines run straight from the text by arenaDuel.ts and pvp/deck rules. */
const PLAYED_LINE: RegExp[] = [
  /^this spell can't be countered/i,
  /^as ~ enters(?: the battlefield)?, (?:choose a creature type|you may pay \d+ life\. if you don't, it enters(?: the battlefield)? tapped)\.?$/i,
  /^~ enters(?: the battlefield)? tapped\.?$/i,
  /^~ enters(?: the battlefield)? tapped unless (?:you control \w+ or (?:fewer|more) (?:other|basic) lands|you have two or more opponents|you control a basic land)\.?$/i,
  /^you have no maximum hand size\.?$/i,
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
];

/**
 * Lines of the older cards (their effects are written by hand, not read from the text) that the table
 * leaves out.
 */
const OLD_CARD_GAPS: Record<string, RegExp> = {
  'vendilion-clique-scout': /look at target player's hand/i,
  'murktide-regent-perim': /leaves your graveyard/i,
  'gravecrawler-ghoul': /from your graveyard/i,
  'god-eternal-kefnet': /reveal the first card/i,
  'nicol-bolas-dragon-god': /all loyalty abilities/i,
  'goldspan-dragon': /two mana|becomes the target/i,
  'spark-double': /as a copy/i,
  'orzhov-vault-angel': /when this creature dies|when .* dies/i,
  'bonecrusher-giant': /becomes the target/i,
  'earthshaker-khenra': /^eternalize/i,
  'chain-lightning': /may copy this spell/i,
};

const NO_TEXT = /^criatura sem habilidades\.?$/i;
/** Triggers the strict reader leaves to a hand-written rule. */
const OLDER_TRIGGER = /^when ~ dies or is put into exile from the battlefield, you may put (?:it|her|him) into (?:its|her|his) owner's library third from the top\.?$/i;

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
  if (isKeywordLine(line)) return !line.replace(/\.$/, '').split(/, |; /).some((word) => UNPLAYED_KEYWORD.test(word.trim()));
  return (
    PLAYED_LINE.some((rx) => rx.test(line)) ||
    readStaticLine(line) !== null ||
    landEntry(line) ||
    attachedPlayed(card, line) ||
    EXTRA_LANDS.test(`${raw}\n`) ||
    readOwnDiscount(card, raw) !== null ||
    (/^as an additional cost to cast this spell/i.test(line) && Boolean(getCardScripts(card).castCost ?? getCardScripts(card).castCostOptions)) ||
    (/\bspells?\b.* cost \{\d+\} (?:more|less) to cast\.?$/i.test(line) && parseSpellCostModifiers(card).length >= costLines(card))
  );
}

/** How many tax or discount lines are printed: every one has to be read for any to count. */
const costLines = (card: CardDef): number =>
  (getCardRulesText(card) ?? '').split('\n').filter((l) => /\bspells?\b.* cost \{\d+\} (?:more|less) to cast\.?$/i.test(stripReminder(l)) && !/^this spell/i.test(l)).length;

const CACHE = new Map<string, string[]>();

/** The printed lines (in Portuguese when there is a translation) that don't work, or work only in part. */
export function getUnplayedText(card: CardDef): string[] {
  const cached = CACHE.get(card.id);
  if (cached) return cached;
  const out = readUnplayed(card);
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
  const pt = isBackFace(card.id) ? undefined : getRulesLinesPt(card.id)?.filter((l) => !l.startsWith('Aventura: '));
  const shown = (i: number): string => (pt?.length === blocks.length ? pt[i] : stripReminder(blocks[i]));
  const gap = OLD_CARD_GAPS[card.id];
  const activated = getUnsupportedAbilities(card).map((a) => a.text.split('\n')[0].trim());
  if (!record) {
    return blocks.flatMap((raw, i) => {
      const line = stripReminder(raw);
      return gap?.test(line) || activated.some((a) => line.includes(a)) || (isKeywordLine(line) && !OLD_CARD_KEYWORDS[card.id]?.test(line) && !played(card, line, raw)) ? [shown(i)] : [];
    });
  }

  const scripts = getCardScripts(card);
  const unread = scripts.unread.map((l) => l.split('\n')[0].trim());
  const kept = new Set(scripts.rest.split('\n').map((l) => l.trim()));
  return blocks.flatMap((raw, i) => {
    if (raw.startsWith('•')) return [];
    const line = nameSourceAsTilde(card, stripReminder(raw));
    if (!line || NO_TEXT.test(line)) return [];
    if (OLDER_TRIGGER.test(line)) return [];
    if (unread.includes(line) || activated.some((a) => a && (raw.includes(a) || line.includes(a)))) return [shown(i)];
    if (!kept.has(raw.trim())) return [];
    // Triggers, loyalty, chapters and "cost: effect" lines report themselves above.
    if (/^(?:[^."]{2,40} — )?(?:when|whenever|at) /i.test(line) || /^[^."]+: /.test(line) || /^(?:[IV]+)(?:, [IV]+)* — /.test(line) || /^level \d/i.test(line)) return [];
    // The effect of a spell is not a line of its own; what changes how it is cast is.
    if (isSpell && !isKeywordLine(line) && !/^this spell costs/i.test(line)) return [];
    return played(card, line, raw) ? [] : [shown(i)];
  });
}
