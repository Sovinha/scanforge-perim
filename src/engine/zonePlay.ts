import { parseAbilityCost, parseCardFilter, readCondition, readsGrantedText, type AbilityCost, type CardFilter, type ScriptCondition } from './abilityScript';

/** A line that lets its controller play cards from the graveyard or from the top of the library. */
export interface ZonePermit {
  zone: 'GRAVEYARD' | 'LIBRARY';
  /** Printed on the card it is about ("you may cast this card from your graveyard"). */
  self?: boolean;
  lands?: CardFilter;
  spells?: CardFilter;
  once?: boolean;
  /** One of each permanent type every turn (Muldrotha). */
  perType?: boolean;
  ownTurn?: boolean;
  condition?: ScriptCondition;
  /** Asked for besides the mana. */
  extra?: AbilityCost;
  /** "Pay life equal to its mana value rather than pay its mana cost." */
  lifeForMana?: boolean;
  exileAfter?: boolean;
  /** An ability what is played this way gets. */
  gains?: string;
}

/** "You may look at the top card of your library any time.", "Play with the top card of your library revealed." */
export const TOP_SEEN = /^(?:you may look at the top card of your library any time|play with the top card of your library revealed)\.?$/im;

const PERMIT = /^(?:[^."]{2,30} — )?(once during each of your turns, |during each of your turns, |during your turn, )?(?:as long as (.+?), )?you may (play|cast) (.+?) from (your graveyard|the top of your library)( with mana value \d+ or less)?(?: by (.+?) in addition to paying (?:its|their) other costs?)?\.(?: (.+))?$/i;
const LIFE = /^if you cast a spell this way, (?:you )?pay life equal to its mana value rather than pay(?:ing)? its mana cost\.$/i;
const EXILE = /^if (?:a|that|the) spell (?:cast this way )?would be put into your graveyard, exile it instead\.$/i;
const VERBS: Record<string, string> = { discarding: 'Discard', exiling: 'Exile', sacrificing: 'Sacrifice', paying: 'Pay' };

const spellFilter = (raw: string): CardFilter | null => {
  const m = raw.trim().match(/^(?:an? )?(.*?) ?\bspells?( with .+| of the chosen type)?$/i);
  const filter = m && parseCardFilter(`${m[1]}${m[2] ?? ''}`.trim());
  return filter && { ...filter, nonland: true };
};

const landFilter = (raw: string): CardFilter | null => {
  const text = raw.trim().replace(/^an? /i, '').replace(/s$/, '');
  if (/^(?:additional )?lands?$/i.test(text)) return { types: ['land'], subtypes: [] };
  if (!/^(?:historic land|[A-Z][a-z]+)$/.test(text)) return null;
  const filter = parseCardFilter(text);
  return filter && { ...filter, allTypes: [...(filter.allTypes ?? []), 'land'] };
};

function read(line: string): ZonePermit | null {
  const m = line.trim().replace(/([^.])$/, '$1.').replace(/\b(play a land) from your graveyard or (?=cast .+ from your graveyard)/i, '$1 or ').match(PERMIT);
  if (!m) return null;
  const out: ZonePermit = { zone: /library/i.test(m[5]) ? 'LIBRARY' : 'GRAVEYARD' };
  if (m[1]) out.ownTurn = true;
  if (/^once/i.test(m[1] ?? '')) out.once = true;
  if (m[2]) {
    const condition = readCondition(m[2]);
    if (!condition) return null;
    out.condition = condition;
  }
  const what = m[4] + (m[6] ?? '');
  const types = what.match(/^a land and cast a permanent spell of each permanent type$/i);
  const both = what.match(/^(.+?) (?:or|and) cast (.+)$/i);
  if (/^(?:this card|~)$/i.test(what)) out.self = true;
  else if (types) Object.assign(out, { perType: true, lands: { types: ['land'], subtypes: [] }, spells: { types: [], subtypes: [], permanent: true, nonland: true } });
  else if (/^play$/i.test(m[3]) && /^cards$/i.test(what)) Object.assign(out, { lands: { types: ['land'], subtypes: [] }, spells: { types: [], subtypes: [], nonland: true } });
  else {
    const lands = /^play$/i.test(m[3]) ? landFilter(both ? both[1] : what) : undefined;
    const spells = both ? spellFilter(both[2]) : /^cast$/i.test(m[3]) ? spellFilter(what) : undefined;
    if (lands === null || spells === null || (!lands && !spells)) return null;
    if (lands) out.lands = lands;
    if (spells) out.spells = spells;
  }
  if (m[7]) {
    // "three other cards from your graveyard": the card being cast is no longer there.
    const cost = parseAbilityCost(m[7].replace(/\b(discarding|exiling|sacrificing|paying)\b/gi, (w) => VERBS[w.toLowerCase()]).replace(/ and (?=[A-Z])/, ', ').replace(/\bother (?=cards? from your graveyard)/i, ''));
    if (!cost) return null;
    out.extra = cost;
  }
  const gift = m[8]?.match(/^if you do, it gains ["“]([^"“”]+)["”]\.?$/i);
  if (gift && !readsGrantedText(gift[1])) return null;
  if (gift) out.gains = gift[1];
  for (const rider of (gift ? '' : (m[8] ?? '')).match(/[^.]+\./g) ?? []) {
    if (LIFE.test(rider.trim())) out.lifeForMana = true;
    else if (EXILE.test(rider.trim())) out.exileAfter = true;
    else return null;
  }
  return out;
}

const CACHE = new Map<string, ZonePermit | null>();
export function readZonePermit(line: string): ZonePermit | null {
  let known = CACHE.get(line);
  if (known === undefined) CACHE.set(line, (known = read(line)));
  return known;
}

/** "Flashback—{1}{U}, Pay 3 life": mana and the rest; null when some part isn't known. */
export function readFlashback(text: string): AbilityCost | null {
  const m = text.match(/^flashback—((?!.*\bX\b).+?)\.?(?: \(.*)?$/im);
  const cost = m && parseAbilityCost(m[1]);
  return cost && !cost.tap && !cost.sacrificeSelf ? cost : null;
}
