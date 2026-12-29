/**
 * How much of real Magic the strict ability reader understands.
 *   npx tsx scripts/audit-abilities.ts <cards.json> [category]
 * `cards.json` is a list of Scryfall card objects. With a category it also lists unread lines.
 */
import { readFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../src/engine/dynamicCards';
import { getCardScripts, isKeywordLine, nameSourceAsTilde, stripReminder } from '../src/engine/cardScripts';
import { getUnsupportedAbilities, parseCardActivatedAbilities } from '../src/engine/activatedAbilities';

const [file, focus] = process.argv.slice(2);
const step = Number(process.env.STEP ?? 1);
const records = (JSON.parse(readFileSync(file, 'utf8')) as Parameters<typeof compileScryfallCard>[0][])
  .filter((_, i) => i % step === 0)
  .flatMap((raw): DynamicMtgCardRecord[] => {
    const rec = compileScryfallCard(raw);
    return rec ? [rec] : [];
  });
const kept = console.warn;
console.warn = () => undefined;
registerDynamicCards(records, false);
console.warn = kept;

const tally = new Map<string, { ok: number; all: number; miss: string[] }>();
const add = (what: string, ok: boolean, line: string) => {
  const t = tally.get(what) ?? { ok: 0, all: 0, miss: [] };
  t.all += 1;
  if (ok) t.ok += 1;
  else t.miss.push(line);
  tally.set(what, t);
};

for (const { card, oracleText, typeLine } of records) {
  const scripts = getCardScripts(card);
  const front = typeLine.split('//')[0];
  if (card.type === 'INSTANT' || card.type === 'SORCERY') add('mágica', scripts.spell !== null, `${card.name} | ${nameSourceAsTilde(card, stripReminder(oracleText)).replace(/\n/g, ' / ')}`);
  for (const t of scripts.triggers) add('gatilho', true, t.line);
  for (const line of scripts.unread) {
    const kind = /planeswalker/i.test(front) && /^[+−–-]?(?:\d+|X):/.test(line) ? 'lealdade' : /^[IV, ]+ — /.test(line) ? 'saga' : 'gatilho';
    if (kind === 'gatilho') add(kind, false, `${card.name} | ${line.replace(/\n/g, ' / ')}`);
    else add(kind, false, `${card.name} | ${line}`);
  }
  for (const s of scripts.loyalty) if (s) add('lealdade', true, '');
  for (const s of scripts.chapters) if (s.script) add('saga', true, '');
  for (const ab of parseCardActivatedAbilities(card)) add('ativada', true, ab.effectText);
  for (const ab of getUnsupportedAbilities(card)) add('ativada', false, `${card.name} | ${ab.cost}: ${ab.text}`);
  if (card.type !== 'INSTANT' && card.type !== 'SORCERY') {
    for (const raw of scripts.rest.split('\n')) {
      const line = nameSourceAsTilde(card, stripReminder(raw));
      if (!line || isKeywordLine(line) || /^(?:.* — )?(?:when|whenever|at) /i.test(line) || /^[^"]*:/.test(line) || /^[IV, ]+ — |^•|^(?:LEVEL|\d)/.test(line)) continue;
      add('contínua (outro leitor)', false, `${card.name} | ${line}`);
    }
  }
}
for (const [what, { ok, all }] of tally) console.log(`${what}: ${ok}/${all} (${Math.round((100 * ok) / all)}%)`);
if (focus) {
  const miss = [...tally].find(([k]) => k.startsWith(focus))?.[1].miss ?? [];
  for (let i = 0, n = Number(process.env.SHOW ?? 60); i < n && miss.length > 0; i += 1) console.log('-', miss[Math.floor((i * miss.length) / n)]?.slice(0, 330));
}
