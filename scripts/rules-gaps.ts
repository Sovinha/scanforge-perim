/**
 * Why the lines listed by rules-coverage.ts aren't read: the sentences, trigger events and conditions
 * the reader refuses, the most common first.
 *   npx tsx scripts/rules-gaps.ts <out1.json> [out2.json ...]
 * With CARDS=<cards.json> OUT=PRIORIDADES.md it writes instead the order of work, by how much each card is played.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseAbilityCost, parseAbilityScript, readCondition } from '../src/engine/abilityScript';
import { parseEvent } from '../src/engine/cardScripts';
import { classifyMissing, MISSING_KINDS } from '../src/engine/pendingCards';
import { priorities } from './priorities';

const KINDS = ['mecânica', 'evento', 'condição', 'custo', 'frase'] as const;
/** What each piece holds back: cards where it is the only thing missing, and all of them. */
const found = new Map<string, { alone: number; all: number; card: string }>();
let ofCard = new Set<string>();
const pieces = new Map<string, { keys: string[]; lines: string[] }>();
const note = (kind: (typeof KINDS)[number], text: string, _card: string) => {
  ofCard.add(`${kind}\t${text.replace(/\{\d+\}/g, '{#}').replace(/\b\d+\b/g, '#').replace(/\b(?:white|blue|black|red|green)\b/g, 'COR').replace(/\{[WUBRG]\}/g, '{M}').trim()}`);
};
const opts = { subject: { ref: 'EVENT' as const }, player: 'EVENT' as const, trigger: true, hasX: true };

function effect(raw: string, card: string): void {
  let text = raw.trim();
  if (/^if /i.test(text)) {
    const cut = [...text.matchAll(/, /g)].find((c) => readCondition(text.slice(3, c.index), opts));
    if (!cut) return note('condição', text.slice(3, text.indexOf(', ')), card);
    text = text.slice(cut.index + 2);
  }
  if (parseAbilityScript(text, opts)) return;
  const parts = text.split(/(?<=\.)\s+|\n?•\s*/).filter((p) => p && !/^choose [^.]+—\s*$/i.test(p));
  // The one sentence without which the others are understood.
  const only = parts.length > 1 ? parts.filter((_, i) => parseAbilityScript(parts.filter((_p, j) => j !== i).join(' '), opts)) : [];
  if (only.length > 0) return note('frase', `… ${only[0]}`, card);
  const bad = parts.filter((p) => !parseAbilityScript(p, opts));
  // Every sentence alone is fine: it is the way they go together that isn't known.
  if (bad.length === 0) return note('frase', `[JUNTO] ${text}`, card);
  for (const p of new Set(bad)) note('frase', p, card);
}

for (const file of process.argv.slice(2)) {
  for (const { name, lines } of (JSON.parse(readFileSync(file, 'utf8')) as { gaps: Array<{ name: string; lines: string[] }> }).gaps) {
    for (const raw of new Set(lines.map((l) => l.replace(/\([^)]*\)/g, '').replace(/\bthis (?:creature|artifact|enchantment|vehicle|equipment|land|aura|saga|planeswalker)\b/gi, '~').trim()))) {
      const line = raw.replace(/^[A-Z][\w']*(?: [\w']+){0,3} — (?=[A-Z~{])/, '');
      if (/^(?:when|whenever|at) /i.test(line)) {
        const cut = [...line.matchAll(/, /g)].find((c) => parseEvent(line.slice(0, c.index)));
        if (!cut) note('evento', line.slice(0, line.indexOf(', ')), name);
        else effect(line.slice(cut.index + 2), name);
        continue;
      }
      // A mechanic with a name is one job, whatever its cost on each card.
      const mechanic = /^enchant player$/i.test(line) ? 'Enchant player' : classifyMissing(line, '');
      if (!(mechanic in MISSING_KINDS)) {
        note('mecânica', mechanic, name);
        continue;
      }
      const paid = line.match(/^([^."]+): (.+)$/s);
      if (paid && !/^[+−–-]?(?:\d+|X)$/.test(paid[1])) {
        if (!parseAbilityCost(paid[1])) note('custo', paid[1], name);
        else effect(paid[2].replace(/ ?Activate [^.]+\./i, ''), name);
        continue;
      }
      effect(paid ? paid[2] : line, name);
    }
    for (const key of ofCard) {
      const was = found.get(key) ?? { alone: 0, all: 0, card: name };
      found.set(key, { alone: was.alone + (ofCard.size === 1 ? 1 : 0), all: was.all + 1, card: ofCard.size === 1 && was.alone === 0 ? name : was.card });
    }
    pieces.set(name, { keys: [...ofCard], lines });
    ofCard = new Set();
  }
}
if (process.env.CARDS) writeFileSync(process.env.OUT ?? 'PRIORIDADES.md', priorities(pieces, process.env.CARDS));
const top = Number(process.env.TOP ?? 120);
for (const kind of process.env.CARDS ? [] : KINDS) {
  const list = [...found].filter(([key]) => key.startsWith(`${kind}\t`)).sort((a, b) => b[1].alone - a[1].alone || b[1].all - a[1].all);
  console.log(`\n== ${kind}: ${list.length} diferentes (cartas que só esperam por ela / todas)`);
  for (const [key, { alone, all, card }] of list.slice(0, top)) console.log(`${alone}/${all}`, key.slice(kind.length + 1, 200), '|', card);
}
