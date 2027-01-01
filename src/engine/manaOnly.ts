/**
 * "Spend this mana only to cast a creature spell": mana in the pool that remembers what it is for.
 * The label travels inside the pool itself, so whoever copies the pool copies it too.
 */
import { matchesCardFilter, type ArenaDuelState, type SeatId } from './arenaDuel';
import { CARDS_BY_ID } from './catalog';
import { readManaUse } from './manaUse';
import type { CardDef, ManaColor } from './types';

export type ManaPool = Record<ManaColor, number>;
interface ManaTag {
  color: ManaColor;
  /** What the card says after "Spend this mana only to". */
  only: string;
  /** "... and that spell can't be countered." */
  safe?: boolean;
  /** Eldrazi Temple: this much of it could have been made by another line, for anything. */
  free?: number;
}
type TaggedPool = ManaPool & { only?: ManaTag[] };
/** While something is being paid: how much of each color can't go to the generic part. */
type StiffPool = ManaPool & { stiff?: ManaPool };

/** Jegantha: "This mana can't be spent to pay generic mana costs." */
export const NOT_GENERIC = 'NOT GENERIC';
/** What is left of that mana in a pool given by `usableMana`, once `colored` was paid. */
export const stiffMana = (pool: ManaPool, color: ManaColor, colored = 0): number => Math.max(0, ((pool as StiffPool).stiff?.[color] ?? 0) - colored);

const COLORS: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

const ABILITY = /^(?:special_)?(.+?)_(?:act_\d+|firebreathe|overseer|ooze|prepared|zone_\d+)$/;

/** Whether what is being paid for is what this mana is for. */
function fits(state: ArenaDuelState, only: string, payee: CardDef, seatId?: SeatId): boolean {
  if (only === NOT_GENERIC) return true;
  const use = readManaUse(only);
  if (!use) return false;
  if (payee.regionTag === 'COST' || !CARDS_BY_ID.has(payee.id)) {
    const source = payee.id.match(ABILITY)?.[1];
    if (use.anyAbility) return Boolean(source) || /^cyc_|equip/i.test(payee.id);
    return Boolean(source && use.abilities?.some((f) => matchesCardFilter(source, f)));
  }
  if (use.anySpell || use.cast?.some((f) => matchesCardFilter(payee.id, f))) return true;
  return Boolean(use.commander && seatId && state.seats[seatId]?.commanderCardId === payee.id);
}

/** Labels still backed by mana: whoever took mana by hand may have left more of them than there is mana. */
function tagsOf(pool: ManaPool): ManaTag[] {
  const left = { ...pool };
  return ((pool as TaggedPool).only ?? []).filter((t) => (left[t.color] -= 1) >= 0);
}

export interface Usable {
  /** The pool as if the mana that can't pay for this weren't there. */
  pool: ManaPool;
  /** Puts back what couldn't be used and forgets the labels of what was spent. */
  settle: (paid: ManaPool) => ManaPool;
}

/** What of this pool may pay for `payee`. */
export function usableMana(state: ArenaDuelState, pool: ManaPool, payee: CardDef, seatId?: SeatId): Usable {
  const tags = tagsOf(pool);
  if (tags.length === 0) return { pool, settle: (paid) => paid };
  const held = tags.filter((t) => !fits(state, t.only, payee, seatId));
  const open = tags.filter((t) => !held.includes(t));
  const free: StiffPool = Object.fromEntries(COLORS.map((c) => [c, pool[c] - held.filter((t) => t.color === c).length])) as ManaPool;
  const stiff = Object.fromEntries(COLORS.map((c) => [c, open.filter((t) => t.only === NOT_GENERIC && t.color === c).length])) as ManaPool;
  if (COLORS.some((c) => stiff[c] > 0)) free.stiff = stiff;
  return {
    pool: free,
    settle: (paid) => {
      const spent = Object.fromEntries(COLORS.map((c) => [c, free[c] - paid[c]])) as ManaPool;
      const over = Object.fromEntries(COLORS.map((c) => [c, stiffMana(paid, c)])) as ManaPool;
      for (const c of COLORS) spent[c] -= stiff[c] - over[c];
      // The labelled mana goes first: it is worth less later.
      const kept = open.filter((t) => (t.only === NOT_GENERIC ? (over[t.color] -= 1) >= 0 : (spent[t.color] -= 1) < 0));
      const out: TaggedPool = Object.fromEntries(COLORS.map((c) => [c, paid[c] + held.filter((t) => t.color === c).length])) as ManaPool;
      const only = [...held, ...kept];
      return only.length > 0 ? { ...out, only } : out;
    },
  };
}

/** Labels the mana that `after` has and `before` didn't. */
export function labelMana(before: ManaPool, after: ManaPool, label: Omit<ManaTag, 'color'>): ManaPool {
  const { free = 0, ...tag } = label;
  const made = COLORS.flatMap((color) => Array.from({ length: Math.max(0, after[color] - before[color]) }, () => ({ color, ...tag }))).slice(free);
  return made.length > 0 ? ({ ...after, only: [...((after as TaggedPool).only ?? []), ...made] } as TaggedPool) : after;
}

/** Whether some of the mana spent between the two makes the spell impossible to counter. */
export const spentSafely = (before: ManaPool, after: ManaPool): boolean => {
  const safe = (pool: ManaPool) => tagsOf(pool).filter((t) => t.safe).length;
  return safe(before) > safe(after);
};

/** Whether mana with this label could pay for `payee`. */
export const manaFits = (state: ArenaDuelState, only: string, payee: CardDef, seatId?: SeatId): boolean => fits(state, only, payee, seatId);

const CLAUSE = /\{T\}: Add ([^.\n]+)\. Spend this mana only ([^.\n]+?)(, and that spell can't be countered)?\.(?=$|\n| )/;
export const ONLY_LINE = /^\{T\}: Add [^.\n]+\. Spend this mana only [^.\n]+\.$/i;

/** The label of the mana this text makes in this color; undefined when another line makes it freely. */
export function onlyFor(text: string, color: ManaColor, chosen: { type?: string; color?: ManaColor }): Omit<ManaTag, 'color'> | undefined {
  let found: Omit<ManaTag, 'color'> | undefined;
  let most = 0;
  let free = 0;
  for (const line of text.split('\n')) {
    const add = line.match(/^\{T\}: Add ([^.\n]+)\./);
    if (!add) continue;
    const makes = /any (?:one )?color|any combination of colors/i.test(add[1]) ? color !== 'C' : /chosen color/i.test(add[1]) ? color === chosen.color : add[1].includes(`{${color}}`);
    if (!makes) continue;
    const m = line.match(CLAUSE);
    const amount = { two: 2, three: 3, four: 4, five: 5 }[add[1].match(/^(two|three|four|five) mana/i)?.[1].toLowerCase() ?? ''] ?? (add[1].match(/^(?:\{.\})+$/) ? add[1].length / 3 : 1);
    if (!m) {
      free = Math.max(free, amount);
      continue;
    }
    if (amount <= most) continue;
    most = amount;
    found = { only: m[2].replace(/(\w+ )?spells? of the chosen type/i, (_, kind: string | undefined) => `${chosen.type ?? 'Nothing'} ${kind ?? ''}spell`), ...(m[3] ? { safe: true } : {}) };
  }
  return found && most > free ? { ...found, ...(free > 0 ? { free } : {}) } : undefined;
}
