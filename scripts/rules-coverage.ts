/**
 * How much of Magic the table plays: reads every card of a Scryfall "Oracle Cards" file and lists the
 * printed lines the game doesn't do yet, the most common wording first.
 *   npx tsx scripts/rules-coverage.ts <cards.json> [out.json] [part/parts]
 * Memory and time grow with the file: "1/3", "2/3" and "3/3" may run side by side.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { readSpree, registerDynamicCards } from '../src/engine/dynamicCards';
import { getCardScripts } from '../src/engine/cardScripts';
import { getUnplayedText } from '../src/engine/unplayedText';

type Raw = Parameters<typeof compileScryfallCard>[0] & { layout?: string; oracle_text?: string; set_type?: string; legalities?: Record<string, string>; card_faces?: Array<{ oracle_text?: string }> };

const [file, out, part = '1/1'] = process.argv.slice(2);
const [at, parts] = part.split('/').map(Number);
const SKIP = ['art_series', 'token', 'double_faced_token', 'emblem', 'front_card', 'planar', 'scheme', 'vanguard'];
const gaps: Array<{ name: string; lines: string[] }> = [];
const broken: string[] = [];
let total = 0;
readFileSync(file, 'utf8').split('\n').forEach((row, i) => {
  if (i % parts !== at - 1) return;
  const raw = JSON.parse(row.replace(/^\[/, '').replace(/[,\]]\s*$/, '')) as Raw;
  // Only cards that some official format allows (or bans): no joke sets, no test cards.
  if (SKIP.includes(raw.layout ?? '') || !Object.values(raw.legalities ?? {}).some((l) => l !== 'not_legal')) return;
  try {
    const rec = compileScryfallCard(raw);
    if (!rec) return void broken.push(raw.name);
    total += 1;
    registerDynamicCards([rec], false);
    const scripts = getCardScripts(rec.card);
    const whole = (rec.card.type === 'INSTANT' || rec.card.type === 'SORCERY') && !scripts.spell && !readSpree(rec.oracleText ?? ''); // Spree: each mode is read apart
    const lines = [...new Set([...(whole ? [raw.oracle_text ?? raw.card_faces?.[0]?.oracle_text ?? ''] : []), ...scripts.unread, ...getUnplayedText(rec.card)])].filter(Boolean);
    if (lines.length > 0) gaps.push({ name: raw.name, lines });
  } catch (error) {
    broken.push(`${raw.name}: ${String(error)}`);
  }
});
console.log(`${part}: ${total} cartas, ${gaps.length} com lacuna (${((100 * (total - gaps.length)) / total).toFixed(1)}% completas), ${broken.length} não lidas`);
if (out) writeFileSync(out, JSON.stringify({ total, gaps, broken }));
