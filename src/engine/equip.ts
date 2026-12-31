/**
 * What "Equip" and "Reconfigure" cost, as printed: a price in mana, some other price, a price for some
 * creatures only, a price that changes with the creature or with the table.
 */
import { parseAbilityCost, parsePermFilter, readAmount, readCondition, type AbilityCost, type PermFilter, type ScriptAmount, type ScriptCondition } from './abilityScript';

export interface EquipOffer {
  /** Mana to pay, or "" for none. */
  mana: string;
  /** What is paid besides the mana. */
  cost?: AbilityCost;
  /** Only onto creatures like these. */
  filter?: PermFilter;
  /** Once each turn. */
  once?: boolean;
  /** "This ability costs {1} less to activate ...": so much for each one of these. */
  less?: { each: number; by?: 'POWER' | 'COLORS' | 'PLUS_COUNTERS'; amount?: ScriptAmount; condition?: ScriptCondition };
  reconfigure?: boolean;
}

const MANA = /^(?:\{[^}]+\})+$/;
/** The name some Equipment gives to this ability is only flavor ("Murasame — Equip {5}"). */
const EQUIP = /^(?:[A-Z][^"{}.:—]{1,40} — )?equip(?:—| )(.+)$/i;

function readLess(text: string): EquipOffer['less'] | null {
  const m = text.match(/^this ability costs \{(\d+|X)\} less to activate(?: for each (.+)| if (.+)|, where x is (.+))$/i);
  if (!m) return null;
  const each = /x/i.test(m[1]) ? 1 : Number(m[1]);
  if (m[3]) {
    const condition = readCondition(m[3]);
    return condition && { each, condition };
  }
  const what = m[2] ?? m[4];
  if (/^the power of the creature it targets$/i.test(what)) return { each, by: 'POWER' };
  if (/^color of the creature it targets$/i.test(what)) return { each, by: 'COLORS' };
  if (/^\+1\/\+1 counter on the creature it targets$/i.test(what)) return { each, by: 'PLUS_COUNTERS' };
  const amount = readAmount(m[2] ? `the number of ${what}` : what) ?? readAmount(`the number of ${what.replace(/^(other )?(\w+) /, '$1$2s ')}`);
  return amount === null ? null : { each, amount };
}

function readPrice(raw: string): EquipOffer | null {
  const text = raw.trim().replace(/^pay (?=\{(?!E\}))/i, '');
  if (MANA.test(text) && !/\{E\}/i.test(text)) return { mana: text };
  const cost = parseAbilityCost(text);
  return cost && { mana: cost.mana, cost: { ...cost, mana: '' } };
}

/** Every way of paying for it that one printed line gives; null when it is another kind of line, or isn't understood. */
export function readEquip(line: string): EquipOffer[] | null {
  const change = line.match(/^reconfigure(?:—| )(.+?)\.?$/i);
  const body = change?.[1] ?? line.match(EQUIP)?.[1];
  if (!body) return null;
  const [price, ...riders] = body.replace(/\.$/, '').split(/\. /);
  const extra: Partial<EquipOffer> = change ? { reconfigure: true } : {};
  for (const rider of riders) {
    if (/^activate only once each turn$/i.test(rider)) extra.once = true;
    else {
      const less = readLess(rider);
      if (!less) return null;
      extra.less = less;
    }
  }
  const onto = price.match(/^([^{—]*[a-z]) ((?:\{[^}]+\})+)$/i);
  if (onto && !/\b(?:pay|sacrifice|discard|remove|or)$/i.test(onto[1])) {
    const filter = parsePermFilter(onto[1].replace(/ token$/, ' token').trim());
    // A planeswalker isn't something this table can put an Equipment on.
    return filter && !filter.types.includes('planeswalker') ? [{ mana: onto[2], filter, ...extra }] : null;
  }
  const offers = price.split(/ or /).map(readPrice);
  return offers.every((o): o is EquipOffer => o !== null) ? offers.map((o) => ({ ...o, ...extra })) : null;
}
