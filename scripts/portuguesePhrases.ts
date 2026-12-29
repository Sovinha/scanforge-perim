/**
 * Small phrase-based translator trained on the official Portuguese texts, for the sentences the
 * translation memory never saw whole. Both sides come as templates: numbers, symbols and creature
 * types are slots (`<n>` in English, `§0§` in Portuguese).
 */
import { GLOSSARY, KEEP } from './portugueseGlossary';

interface Option {
  out: string[];
  score: number;
}
interface Hypothesis {
  score: number;
  w1: string;
  w2: string;
  out: string[];
  phrases: number;
}

const MAX = 9;
export const isSlot = (t: string) => /^<(?:[cnz]|[FM][SP])>$/.test(t);
export const tokens = (s: string) => s.match(/<\w+>|§\d+§|[\p{L}\d~]+(?:['’-][\p{L}\d]+)*|[^\s]/gu) ?? [];
export const joinTokens = (t: string[]) => {
  let quoted = false;
  let out = '';
  let glue = true;
  for (const w of t) {
    const closes = /^[.,:;!?)\/]$/.test(w) || (/^\{/.test(w) && /\}$/.test(out)) || (w === '"' && quoted);
    out += (glue || closes ? '' : ' ') + w;
    glue = (w === '"' && !quoted) || w === '(' || w === '/' || w === '+';
    if (w === '"') quoted = !quoted;
  }
  return out;
};

export class PortuguesePhrases {
  private table = new Map<string, Option[]>();
  private bi = new Map<string, number>();
  private tri = new Map<string, number>();
  private uni = new Map<string, number>();
  private words = 0;

  constructor(corpus: Array<{ en: string; pt: string; n: number }>) {
    const rows = corpus
      .map(({ en, pt, n }) => ({ e: tokens(en), f: tokens(pt), n }))
      .filter(({ e, f }) => e.length > 0 && f.length > 0 && e.length <= 45 && f.length <= 55 && f.length < e.length * 2.5 + 4 && e.length < f.length * 2.5 + 4);
    const forward = this.model(rows.map(({ e, f, n }) => ({ a: e, b: f, n })));
    const backward = this.model(rows.map(({ e, f, n }) => ({ a: f, b: e, n })));
    const counts = new Map<string, Map<string, number>>();
    for (const row of rows) {
      this.countWords(row.f, row.n);
      this.extract(row, forward, backward, counts);
    }
    const targets = new Map<string, number>();
    for (const m of counts.values()) for (const [f, n] of m) targets.set(f, (targets.get(f) ?? 0) + n);
    for (const [e, m] of counts) {
      const total = [...m.values()].reduce((a, b) => a + b, 0);
      const best = [...m].sort((a, b) => b[1] - a[1]).slice(0, 9);
      this.table.set(e, best.map(([f, n]) => ({ out: f.split(' '), score: Math.log(n / total) + 0.4 * Math.log(n / targets.get(f)!) - (n < 1.5 ? 0.7 : 0) })));
    }
  }

  /** IBM model 1: how likely each word of `b` is to come from each word of `a`. */
  private model(rows: Array<{ a: string[]; b: string[]; n: number }>): (x: string, y: string) => number {
    let t = new Map<string, Map<string, number>>();
    for (let pass = 0; pass < 5; pass += 1) {
      const next = new Map<string, Map<string, number>>();
      const sums = new Map<string, number>();
      for (const { a, b, n } of rows) {
        const from = ['', ...a.filter((w) => !isSlot(w) && !w.startsWith('§'))];
        for (const y of b) {
          if (isSlot(y) || y.startsWith('§')) continue;
          const ps = from.map((x) => t.get(x)?.get(y) ?? (pass ? 1e-9 : 1));
          const sum = ps.reduce((p, q) => p + q, 0);
          from.forEach((x, i) => {
            const c = (n * ps[i]) / sum;
            if (c < 1e-4) return;
            const row = next.get(x) ?? new Map<string, number>();
            row.set(y, (row.get(y) ?? 0) + c);
            next.set(x, row);
            sums.set(x, (sums.get(x) ?? 0) + c);
          });
        }
      }
      for (const [x, row] of next) for (const [y, c] of row) row.set(y, c / sums.get(x)!);
      t = next;
    }
    return (x, y) => t.get(x)?.get(y) ?? 0;
  }

  private align({ e, f }: { e: string[]; f: string[] }, fw: (x: string, y: string) => number, bw: (x: string, y: string) => number): boolean[][] {
    const links = e.map(() => f.map(() => false));
    let slot = 0;
    const slots = new Map<number, number>();
    e.forEach((w, i) => isSlot(w) && slots.set(slot++, i));
    const A = f.map((y) => {
      if (y.startsWith('§')) return slots.get(Number(y.slice(1, -1))) ?? -1;
      return pick(e.map((x) => (isSlot(x) ? 0 : fw(x, y))), fw('', y));
    });
    const B = e.map((x, i) => (isSlot(x) ? A.indexOf(i) : pick(f.map((y) => (y.startsWith('§') ? 0 : bw(y, x))), bw('', x))));
    // Where both agree, plus neighbours that only one of them sees.
    A.forEach((i, j) => i >= 0 && (B[i] === j || isSlot(e[i])) && (links[i][j] = true));
    for (let grown = true; grown; ) {
      grown = false;
      const near = (i: number, j: number) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => links[i + a]?.[j + b]));
      A.forEach((i, j) => {
        if (i >= 0 && !links[i][j] && near(i, j)) links[i][j] = grown = true;
      });
      B.forEach((j, i) => {
        if (j >= 0 && !links[i][j] && !isSlot(e[i]) && near(i, j)) links[i][j] = grown = true;
      });
    }
    return links;
  }

  private extract(row: { e: string[]; f: string[]; n: number }, fw: (x: string, y: string) => number, bw: (x: string, y: string) => number, counts: Map<string, Map<string, number>>) {
    const { e, f, n } = row;
    const links = this.align(row, fw, bw);
    const slotAt = e.map((_, i) => e.slice(0, i).filter(isSlot).length);
    for (let i = 0; i < e.length; i += 1) {
      for (let k = i; k < Math.min(e.length, i + MAX); k += 1) {
        let lo = Infinity;
        let hi = -1;
        for (let x = i; x <= k; x += 1) links[x].forEach((on, j) => on && ((lo = Math.min(lo, j)), (hi = Math.max(hi, j))));
        if (hi < 0 || hi - lo > MAX + 4) continue;
        let clean = true;
        for (let j = lo; j <= hi && clean; j += 1) for (let x = 0; x < e.length; x += 1) if (links[x][j] && (x < i || x > k)) clean = false;
        if (!clean) continue;
        const free = (j: number) => j >= 0 && j < f.length && !links.some((l) => l[j]);
        // Portuguese articles have no English word of their own: they may go with either side.
        for (let from = lo; from === lo || (free(from) && lo - from <= 2); from -= 1) {
          for (let to = hi; to === hi || (free(to) && to - hi <= 1); to += 1) {
            const out = f.slice(from, to + 1).map((w) => (w.startsWith('§') ? `§${Number(w.slice(1, -1)) - slotAt[i]}§` : w)).join(' ');
            const key = e.slice(i, k + 1).join(' ');
            const m = counts.get(key) ?? new Map<string, number>();
            m.set(out, (m.get(out) ?? 0) + n);
            counts.set(key, m);
          }
        }
      }
    }
  }

  unknown(en: string): string[] {
    return tokens(en).filter((w) => !isSlot(w) && /^\p{L}/u.test(w) && !this.table.has(w));
  }

  private countWords(f: string[], n: number) {
    let [a, b] = ['', ''];
    for (const raw of [...f, '</s>']) {
      const w = raw.startsWith('§') ? '§' : raw;
      this.uni.set(w, (this.uni.get(w) ?? 0) + n);
      this.words += n;
      this.bi.set(`${b} ${w}`, (this.bi.get(`${b} ${w}`) ?? 0) + n);
      this.tri.set(`${a} ${b} ${w}`, (this.tri.get(`${a} ${b} ${w}`) ?? 0) + n);
      [a, b] = [b, w];
    }
    this.uni.set('', (this.uni.get('') ?? 0) + n);
    this.bi.set(' ', (this.bi.get(' ') ?? 0) + n);
  }

  private fluent(a: string, b: string, w: string): number {
    const one = ((this.uni.get(w) ?? 0) + 0.1) / (this.words + 1);
    const nb = this.uni.get(b) ?? 0;
    const two = nb ? (this.bi.get(`${b} ${w}`) ?? 0) / nb : 0;
    const nab = this.bi.get(`${a} ${b}`) ?? 0;
    const three = nab ? (this.tri.get(`${a} ${b} ${w}`) ?? 0) / nab : 0;
    return Math.log(0.65 * Math.min(1, three) + 0.3 * Math.min(1, two) + 0.05 * one + 1e-7);
  }

  /** The best wording found and how sure it is: the average cost of each word (0 is certain). */
  translate(en: string, slots: string[]): { text: string; cost: number } | null {
    const e = tokens(en);
    if (e.length === 0) return null;
    const slotAt = e.map((_, i) => e.slice(0, i).filter(isSlot).length);
    const beams: Array<Map<string, Hypothesis>> = Array.from({ length: e.length + 1 }, () => new Map());
    beams[0].set('', { score: 0, w1: '', w2: '', out: [], phrases: 0 });
    for (let i = 0; i < e.length; i += 1) {
      const beam = [...beams[i].values()].sort((a, b) => b.score - a.score).slice(0, 24);
      for (let k = i; k < Math.min(e.length, i + MAX); k += 1) {
        const words = e.slice(i, k + 1).join(' ');
        const given = GLOSSARY[words.toLowerCase()];
        const options = [...(this.table.get(words) ?? []), ...(given ? [{ out: given.split(' '), score: this.table.has(words) ? -2 : -0.5 }] : [])];
        if (k === i && options.length === 0) {
          if (isSlot(e[i])) options.push({ out: [`§0§`], score: -3 });
          else if (KEEP.has(e[i].toLowerCase())) options.push({ out: [e[i]], score: -0.5 });
          // A proper name is kept; so is any other word nobody taught, which makes the sentence doubtful.
          else options.push({ out: [e[i]], score: /^[^\p{L}]|^\p{Lu}/u.test(e[i]) ? -4 : -14 });
        }
        for (const opt of options) {
          for (const h of beam) {
            let [a, b, score] = [h.w1, h.w2, h.score + opt.score - 0.9];
            for (const raw of opt.out) {
              const w = raw.startsWith('§') ? '§' : raw;
              score += 0.55 * this.fluent(a, b, w);
              [a, b] = [b, w];
            }
            if (k === e.length - 1) score += 0.55 * this.fluent(a, b, '</s>');
            const key = `${a} ${b}`;
            const had = beams[k + 1].get(key);
            if (had && had.score >= score) continue;
            beams[k + 1].set(key, { score, w1: a, w2: b, phrases: h.phrases + 1, out: [...h.out, ...opt.out.map((w) => (w.startsWith('§') ? slots[Number(w.slice(1, -1)) + slotAt[i]] ?? '' : w))] });
          }
        }
      }
    }
    const best = [...beams[e.length].values()].sort((a, b) => b.score - a.score)[0];
    return best ? { text: joinTokens(best.out), cost: -best.score / e.length } : null;
  }
}

function pick(ps: number[], none: number): number {
  let best = -1;
  let top = Math.max(none, 1e-6);
  ps.forEach((p, i) => p > top && ((top = p), (best = i)));
  return best;
}
