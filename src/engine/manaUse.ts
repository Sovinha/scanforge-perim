/** What "Spend this mana only to ..." allows, read from the text (see manaOnly.ts for the paying). */
import { parseCardFilter, parsePermFilter, setManaUseReader, type CardFilter } from './abilityScript';

interface Use {
  /** Undefined: no spell at all; null-filter: any spell. */
  cast?: CardFilter[];
  anySpell?: boolean;
  commander?: boolean;
  abilities?: CardFilter[];
  anyAbility?: boolean;
}

const USES = new Map<string, Use | null>();

/** The clause read once; null when some part of it isn't understood. */
export function readManaUse(only: string): Use | null {
  const known = USES.get(only);
  if (known !== undefined) return known;
  const use = parseUse(only);
  USES.set(only, use);
  return use;
}

function parseUse(only: string): Use | null {
  const use: Use = {};
  const parts = only
    .trim()
    .replace(/\.$/, '')
    .replace(/^to /i, '')
    .replace(/ or spells with /i, ' or cast spells with ')
    .split(/ (?:or|and)(?: to)? (?=(?:cast|activate)\b)|, (?=activate\b)/i);
  for (const part of parts) {
    let m: RegExpMatchArray | null;
    if (/^cast (?:your commander|commander spells|a commander spell)$/i.test(part)) use.commander = true;
    else if (/^cast (?:spells|a spell)$/i.test(part)) use.anySpell = true;
    else if ((m = part.match(/^cast (?:an? )?(.*?) ?spells?( with .+)?$/i))) {
      const filter = parseCardFilter(`${m[1]}${m[2] ?? ''}`.trim());
      if (!filter || filter.chosen) return null;
      (use.cast ??= []).push(filter);
    } else if (/^activate (?:abilities|an ability)$/i.test(part)) use.anyAbility = true;
    else if ((m = part.match(/^activate (?:abilities|an ability) of (?:an? )?(.+?)(?: sources?)?$/i))) {
      const word = m[1].replace(/ (?:cards|permanents)$/i, '');
      const filter = parseCardFilter(word.replace(/^(artifact|creature|enchantment|land|planeswalker)s$/i, '$1')) ?? null;
      const kind = parsePermFilter(m[1]);
      const about = filter ?? (kind ? { types: kind.types, subtypes: kind.subtypes } : null);
      if (!about) return null;
      (use.abilities ??= []).push(about as CardFilter);
    } else return null;
  }
  return use;
}

/** Whether the game follows what this line says about the mana it makes. */
export function plansOnly(line: string): boolean {
  const m = line.match(/Spend this mana only ([^.\n]+?)(?:, and that spell can't be countered)?\.$/i);
  return Boolean(m && readManaUse(m[1].replace(/ of the chosen type/gi, '')));
}

/** Jegantha: only for colored symbols. */
export const NOT_GENERIC_LINE = / This mana can't be spent to pay generic mana costs\./i;

setManaUseReader(readManaUse);
