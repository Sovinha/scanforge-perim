/**
 * Translation memory made from the official Portuguese printings: each English line, sentence and
 * clause points to the wording Wizards used for it. Cards never printed in Portuguese are written
 * with those same pieces.
 */
import { NEW_TYPES } from './portugueseGlossary';
import { PortuguesePhrases } from './portuguesePhrases';

export interface Pair {
  en: string;
  pt: string;
  nameEn: string;
  namePt: string;
  typeEn: string;
  typePt: string;
  year: number;
}

const TOKEN = /\{[^}]+\}|[+−-]?(?:\d+|X)\/[+−-]?(?:\d+|X)|[+−-]?\d+|\bX\b/g;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const noReminder = (text: string) => text.replace(/ *\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/ +$/gm, '').trim();
const straight = (s: string) => s.replace(/[“”„]/g, '"').replace(/[’‘´`]/g, "'").replace(/\u00a0/g, ' ').replace(/ - /g, ' — ').replace(/−/g, '-');
const lower = (s: string) => (/^[A-ZÀ-Ý][a-zà-ÿ' ]/.test(s) || /^[AEO] /.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const upper = (s: string) => s.replace(/^(["']?)([a-zà-ÿ])/, (_, q, c) => q + c.toUpperCase());

/** The card's own name becomes "~". */
function own(text: string, name: string): string {
  const names = [name, name.split(',')[0], ...(name.includes(',') ? [] : [name.split(/ (?:of|the|de|do|da|dos|das|o|a) /)[0]])]
    .filter((n, i) => n.length > 2 && (i < 2 || n.split(' ').length > 1));
  let out = text;
  for (const n of [...new Set(names)].sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(`(?<![\\p{L}])${escape(n)}(?![\\p{L}])`, 'gu'), '~');
  return out;
}

const pluralEn = (w: string) => (/(?:s|x|ch|sh)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(?:el|dwar|wol)f$/i.test(w) ? `${w.slice(0, -1)}ves` : `${w}s`);
const pluralPt = (w: string) =>
  w.split(/(?= de | do | da |-)/)[0].replace(/(?:ão|m|al|el|ol|il|r|z|s|[^\s])$/, (e) => ({ 'ão': 'ões', m: 'ns', al: 'ais', el: 'éis', ol: 'óis', il: 'is', r: 'res', z: 'zes', s: 's' } as Record<string, string>)[e] ?? `${e}s`) +
  w.slice(w.split(/(?= de | do | da |-)/)[0].length);

export class PortugueseMemory {
  private lines = new Map<string, Map<string, number>>();
  private parts = new Map<string, Map<string, number>>();
  readonly types = new Map<string, string>();
  private typeRe = /$^/g;
  private enForms = new Map<string, { key: string; pt: string }>();

  private corpus = new Map<string, { en: string; pt: string; n: number }>();
  private phrases: PortuguesePhrases;
  /** Worst average cost among the sentences put together since the last `text` call. */
  doubt = 0;

  constructor(pairs: Pair[]) {
    this.learnTypes(pairs);
    const usable = pairs.filter((p) => p.year >= 2009);
    for (const p of usable) this.learnText(p);
    this.phrases = new PortuguesePhrases([...this.corpus.values()]);
    this.corpus.clear();
  }

  private learnTypes(pairs: Pair[]) {
    const votes = new Map<string, Map<string, number>>();
    const add = (a: string, b: string, w: number) => {
      if (!a || !b) return;
      const m = votes.get(a) ?? new Map<string, number>();
      m.set(b, (m.get(b) ?? 0) + w);
      votes.set(a, m);
    };
    for (const p of pairs) {
      const en = p.typeEn.split(' — ')[1]?.split(' ') ?? [];
      const pt = straight(p.typePt).split(' — ')[1]?.trim().split(' ') ?? [];
      if (en.length === 1 && pt.length > 0) add(en[0], pt.join(' '), p.year >= 2020 ? 8 : 1);
      else if (en.length === pt.length) en.forEach((w, i) => pt.forEach((q, j) => add(w, q, (p.year >= 2020 ? 8 : 1) * (i === j ? 2 : 1))));
    }
    for (const [en, m] of votes) {
      const [best, n] = [...m].sort((a, b) => b[1] - a[1])[0];
      const total = [...m.values()].reduce((a, b) => a + b, 0);
      if (/^[A-Z][A-Za-z'-]+$/.test(en) && n / total > 0.15 && !/^(?:Saga|Aura|Class|Room|Equipment|Vehicle|Adventure|Lesson|Curse|Shrine|Cave|Gate|Desert|Lair|Locus|Sphere|Omen|Arcane|Trap|Case|Attraction|Background|Tower|Mine)$/.test(en)) this.types.set(en, best);
    }
    for (const [en, pt] of Object.entries(NEW_TYPES)) this.types.set(en, pt);
    for (const [en, pt] of this.types) {
      const g = /(?:a|agem|ã)$/.test(pt.split(' ')[0]) ? 'F' : 'M';
      this.enForms.set(en, { key: `<${g}S>`, pt });
      if (pluralEn(en) !== en) this.enForms.set(pluralEn(en), { key: `<${g}P>`, pt: pluralPt(pt) });
    }
    const one = `(?:${[...this.enForms.keys()].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}'-])`;
    // "Human Wizard" is one kind of creature: both words keep their order.
    this.typeRe = new RegExp(`(?<![\\p{L}'-])${one}(?: ${one})*`, 'gu');
  }

  /** Numbers, mana symbols and creature types leave the sentence and come back in the translation. */
  private shape(en: string): { key: string; slots: string[] } {
    const slots: string[] = [];
    const key = en
      .replace(new RegExp(`${TOKEN.source}|${this.typeRe.source}`, 'gu'), (t) => {
        const kinds = t.split(' ').map((w) => this.enForms.get(w));
        const type = kinds[0] && { key: kinds[0].key, pt: kinds.map((k) => k!.pt).join(' ') };
        if (!type && t === '1') return t;
        slots.push(type ? type.pt : t);
        return type ? type.key : /^\{/.test(t) ? '<c>' : /\//.test(t) ? '<z>' : '<n>';
      });
    return { key, slots };
  }

  private template(en: string, pt: string): { key: string; value: string } | null {
    const { key, slots } = this.shape(en);
    let value = pt;
    const left = slots.map((s, i) => ({ s, i })).sort((a, b) => b.s.length - a.s.length);
    for (const { s, i } of left) {
      const re = new RegExp(`(?<![\\p{L}\\d{/+-])${escape(s)}(?![\\p{L}\\d}/])`, 'u');
      const at = value.search(re);
      if (at < 0) return null;
      value = value.replace(re, `§${i}§`);
    }
    if ((value.replace(/§\d+§/g, '').match(TOKEN) ?? []).some((t) => t !== '1')) return null;
    if ((key.match(/~/g) ?? []).length === 0 && value.includes('~') && !/\bthis\b|\bit\b/i.test(key)) return null;
    return { key, value };
  }

  private vote(map: Map<string, Map<string, number>>, en: string, pt: string, weight: number) {
    const t = this.template(en, pt);
    if (!t || !t.key || !t.value) return;
    const m = map.get(t.key) ?? new Map<string, number>();
    m.set(t.value, (m.get(t.value) ?? 0) + weight);
    map.set(t.key, m);
  }

  private learnText(p: Pair) {
    const en = own(straight(noReminder(p.en)), p.nameEn).split('\n').map((l) => l.trim()).filter(Boolean);
    const pt = own(straight(noReminder(p.pt)), p.namePt).split('\n').map((l) => l.trim()).filter(Boolean);
    // Some records of Portuguese printings still carry English lines.
    if (en.length !== pt.length || pt.some((l) => (l.match(/\b(?:the|you|your|its|target|when|under|onto|battlefield|library|creature|spells)\b/gi) ?? []).length > 1)) return;
    const weight = 1 + (p.year - 2009) / 10;
    en.forEach((line, i) => this.learnLine(line, pt[i], weight));
  }

  private learnLine(en: string, pt: string, w: number): void {
    if (en.startsWith('•') !== pt.startsWith('•')) return;
    if (en.startsWith('•')) return this.learnLine(en.slice(1).trim(), pt.slice(1).trim(), w);
    this.vote(this.lines, en, pt, w);
    const label = [/^([^.":]{1,40}) — (.+)$/.exec(en), /^([^.":]{1,60}) — (.+)$/.exec(pt)];
    if (label[0] && label[1]) {
      this.vote(this.parts, `label:${label[0][1]}`, label[1][1], w);
      return this.learnLine(label[0][2], label[1][2], w);
    }
    const cost = [splitCost(en), splitCost(pt)];
    if (cost[0] && cost[1]) {
      const [a, b] = [cost[0][0].split(', '), cost[1][0].split(', ')];
      if (a.length === b.length) a.forEach((x, i) => this.vote(this.parts, `cost:${lower(x)}`, lower(b[i]), w));
      return this.learnLine(cost[0][1], cost[1][1], w);
    }
    const [a, b] = [sentences(en), sentences(pt)];
    if (a.length === b.length) a.forEach((s, i) => this.learnSentence(s, b[i], w));
  }

  private learnSentence(en: string, pt: string, w: number) {
    const [a, b] = [bare(en), bare(pt)];
    this.vote(this.parts, a, b, w * 2);
    const t = this.template(a, b);
    if (t) {
      const id = `${t.key}|${t.value}`;
      const row = this.corpus.get(id) ?? { en: t.key, pt: t.value, n: 0 };
      row.n = Math.min(6, row.n + w / 2);
      this.corpus.set(id, row);
    }
    this.learnClauses(a, b, w);
  }

  private learnClauses(a: string, b: string, w: number) {
    if (a.includes('"') || b.includes('"')) return;
    const [ca, cb] = [a.split(', '), b.split(', ')];
    // "Toda vez que Fulano, o Bravo, entrar": the comma belongs to the name, not to the sentence.
    if (OPENER.test(a) && cb[0].endsWith('~') && !ca[0].endsWith('~')) return;
    if (ca.length === cb.length && ca.length > 1 && ca.every((c, i) => c.split(' ').length < 4 || alike(c, cb[i]) )) {
      // Every cut at a comma gives two halves that also match.
      for (let i = 1; i < ca.length; i += 1) {
        this.vote(this.parts, lower(ca.slice(0, i).join(', ')), lower(cb.slice(0, i).join(', ')), w);
        this.vote(this.parts, lower(ca.slice(i).join(', ')), lower(cb.slice(i).join(', ')), w);
      }
    } else if (ca.length > 1 && cb.length > 1 && OPENER.test(a) && alike(ca[0], cb[0])) {
      this.vote(this.parts, lower(ca[0]), lower(cb[0]), w);
      this.vote(this.parts, lower(ca.slice(1).join(', ')), lower(cb.slice(1).join(', ')), w);
    }
    for (const [x, y] of JOINTS) {
      const [ja, jb] = [a.split(x), b.split(y)];
      if (ja.length === 2 && jb.length === 2) ja.forEach((part, i) => this.vote(this.parts, lower(part), lower(jb[i]), w / 2));
    }
  }

  private look(map: Map<string, Map<string, number>>, en: string): string | null {
    const { key, slots } = this.shape(en);
    const m = map.get(key);
    if (!m) return null;
    let best = '';
    let top = 0;
    for (const [value, n] of m) if (n > top) [best, top] = [value, n];
    return best.replace(/§(\d+)§/g, (_, i) => slots[Number(i)]);
  }

  /** Portuguese of one line whose own name is already "~", or null when a piece was never printed. */
  line(en: string): string | null {
    if (en.startsWith('•')) {
      const rest = this.line(en.slice(1).trim());
      return rest && `• ${rest}`;
    }
    const step = /^(\d+\+ \| )(.+)$/.exec(en);
    if (step) return step[1] + (this.line(step[2]) ?? step[2]);
    const whole = this.look(this.lines, en);
    if (whole) return whole;
    const words = en.replace(/;/g, ',').split(', ');
    if (words.length > 1) {
      const all = words.map((w) => this.look(this.lines, upper(w)));
      if (all.every(Boolean) && words.every((w) => w.length < 40 && !w.includes('.'))) return all.map((w, i) => (i ? lower(w!) : w)).join(', ');
    }
    const label = /^([^.":]{1,40}) — (.+)$/.exec(en);
    if (label) {
      const rest = this.line(label[2]);
      if (!rest) return null;
      return `${this.look(this.parts, `label:${label[1]}`) ?? label[1]} — ${rest}`;
    }
    const cost = splitCost(en);
    if (cost) {
      const parts = cost[0].split(', ').map((c) => (/^(?:<|\{)/.test(c) ? c : this.look(this.parts, `cost:${lower(c)}`) ?? this.clause(lower(c)) ?? this.guess(lower(c))));
      const rest = this.line(cost[1]);
      if (!rest || parts.some((p) => !p)) return null;
      return `${upper(parts.join(', '))}: ${rest}`;
    }
    const done = sentences(en).map((s) => this.sentence(s));
    return done.every(Boolean) ? done.join(' ') : null;
  }

  private sentence(s: string): string | null {
    const end = /[.!?]?["']?$/.exec(s)![0];
    const known = this.clause(bare(s));
    if (known) return upper(known) + end;
    // What is between quotes is a text of its own.
    const quoted: string[] = [];
    const outer = s.replace(/"([^"]+)"/g, (_, inner) => {
      quoted.push(this.line(inner.replace(/,$/, '')) ?? inner);
      return `Quoted${'ABCDEF'[quoted.length - 1]}`;
    });
    if (quoted.length > 0) return upper(this.clause(bare(outer)) ?? this.guess(bare(outer)) ?? bare(outer)).replace(/Quoted([A-F])/g, (_, k) => `"${quoted['ABCDEF'.indexOf(k)]}"`) + (/[.!?]$/.test(outer) ? '.' : '');
    const text = this.guess(bare(s));
    return text && upper(text) + end;
  }

  /** Never printed as such: written from smaller pieces, clause by clause when it opens with a condition. */
  private guesses = new Map<string, { text: string; cost: number } | null>();
  private guess(s: string): string | null {
    let made = this.guesses.get(s);
    if (made === undefined) {
      const { key, slots } = this.shape(s);
      made = this.phrases.translate(key, slots);
      this.guesses.set(s, made);
    }
    if (!made) return null;
    this.doubt = Math.max(this.doubt, made.cost);
    return made.text;
  }

  /** Words with no wording learned, for the glossary. */
  unknown(s: string): string[] {
    return this.phrases.unknown(this.shape(s).key);
  }

  private memo = new Map<string, string | null>();
  clause(s: string, depth = 0): string | null {
    const known = this.memo.get(s);
    if (known !== undefined) return known;
    const out = this.build(s, depth);
    this.memo.set(s, out);
    return out;
  }

  private build(s: string, depth: number): string | null {
    const hit = this.look(this.parts, s) ?? this.look(this.parts, lower(s));
    if (hit) return hit;
    if (depth > 4) return null;
    const cuts = [...s.matchAll(/, /g)].map((m) => m.index!);
    for (const at of cuts) {
      if (!balanced(s.slice(0, at))) continue;
      const left = this.clause(lower(s.slice(0, at)), depth + 1);
      if (!left) continue;
      const right = this.clause(lower(s.slice(at + 2)), depth + 1);
      if (right) return `${left}, ${right}`;
    }
    for (const [x, y] of JOINTS) {
      for (const m of s.matchAll(x)) {
        if (!balanced(s.slice(0, m.index))) continue;
        const left = this.clause(lower(s.slice(0, m.index)), depth + 1);
        const right = left && this.clause(lower(s.slice(m.index! + m[0].length)), depth + 1);
        if (right) return `${left}${y.source.replace(/\\/g, '')}${right}`;
      }
    }
    return null;
  }

  /** Lines of a whole text; `null` in the place of each line that couldn't be put together. */
  text(en: string, nameEn: string, namePt: string): Array<string | null> {
    return own(straight(noReminder(en)), nameEn)
      .replace(/\bthis (?:Spacecraft|Planet)\b/g, 'this artifact')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => this.line(l)?.replace(/((?:Quando|Toda vez que) ~), (?=\p{Ll}+(?:r|m|a|e)\b)/u, '$1 ').replace(/~/g, namePt.split(',')[0]) ?? null);
  }
}

const OPENER = /^(?:when|whenever|at|if|as|during|until|for each|after|while|then|the next time)\b/i;
const JOINTS: Array<[RegExp, RegExp]> = [
  [/, then /g, /, depois /g],
  [/ and /g, / e /g],
  [/ or /g, / ou /g],
];
const alike = (a: string, b: string) => {
  const [x, y] = [a.split(' ').length, b.split(' ').length];
  return x > 2 && y > 2 && x < y * 1.8 && y < x * 1.8;
};
/** A cut inside a quoted ability would leave half of it on each side. */
const balanced = (s: string) => (s.match(/"/g) ?? []).length % 2 === 0;
const bare = (s: string) => lower(s.replace(/[.!?]?$/, ''));
function splitCost(line: string): [string, string] | null {
  const at = line.indexOf(': ');
  if (at < 1 || at > 160) return null;
  const cost = line.slice(0, at);
  return /[".]/.test(cost) ? null : [cost, line.slice(at + 2)];
}
/** Quoted abilities stay whole. */
function sentences(line: string): string[] {
  const out: string[] = [];
  let quoted = false;
  let from = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === '"') quoted = !quoted;
    if (line[i] === ' ' && !quoted && /[.!?]["']?$/.test(line.slice(from, i)) && /^[A-ZÀ-Ý~"{+\d-]/.test(line.slice(i + 1))) {
      out.push(line.slice(from, i));
      from = i + 1;
    }
  }
  out.push(line.slice(from));
  return out;
}
