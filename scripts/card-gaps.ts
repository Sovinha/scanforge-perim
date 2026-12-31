/**
 * Lists the cards of the tournament and Commander decks that still have a line the game does not play,
 * the most used first.
 *   npx tsx scripts/card-gaps.ts <cards.json> [CARTAS-FALTANDO.md]
 * With SAVE=<file.json> it also keeps only the cards of those decks, a small file for the simulations.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { readSpree, registerDynamicCards } from '../src/engine/dynamicCards';
import { getCardScripts } from '../src/engine/cardScripts';
import { getUnplayedText } from '../src/engine/unplayedText';

type Raw = Parameters<typeof compileScryfallCard>[0] & { layout?: string; oracle_text?: string; card_faces?: Array<{ oracle_text?: string }> };
interface Deck { format: string; name: string; commander?: string; main: Array<[string, number]> }

const [cardsFile, out] = process.argv.slice(2);
const decks = ['torneios-2026', 'commander-2026'].flatMap((f) => JSON.parse(readFileSync(new URL(`./decks/${f}.json`, import.meta.url), 'utf8')) as Deck[]);
const plain = (n: string) => n.split(/ ?\/+ ?/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const uses = new Map<string, { decks: number; copies: number; formats: Set<string> }>();
for (const d of decks) {
  const cards: Array<[string, number]> = d.commander ? [...d.main, [d.commander, 1]] : d.main;
  const seen = new Set<string>();
  for (const [name, copies] of cards) {
    const key = plain(name);
    const use = uses.get(key) ?? { decks: 0, copies: 0, formats: new Set<string>() };
    if (!seen.has(key)) use.decks += 1;
    seen.add(key);
    use.copies += copies;
    use.formats.add(d.format);
    uses.set(key, use);
  }
}

const found = new Set<string>();
const kept: Raw[] = [];
const gaps: Array<{ name: string; text: string; decks: number; copies: number; formats: string }> = [];
for (const raw of JSON.parse(readFileSync(cardsFile, 'utf8')) as Raw[]) {
  if (['art_series', 'token', 'double_faced_token', 'emblem', 'front_card'].includes(raw.layout ?? '')) continue;
  const key = [plain(raw.name)].find((k) => uses.has(k) && !found.has(k));
  const rec = key ? compileScryfallCard(raw) : null;
  if (!key || !rec) continue;
  found.add(key);
  kept.push(raw);
  registerDynamicCards([rec], false);
  const scripts = getCardScripts(rec.card);
  const wholeSpell = (rec.card.type === 'INSTANT' || rec.card.type === 'SORCERY') && !scripts.spell && !readSpree(rec.oracleText ?? ''); // Spree: each mode is read apart
  const lines = [...new Set([...(wholeSpell ? [raw.oracle_text ?? raw.card_faces?.[0]?.oracle_text ?? ''] : []), ...scripts.unread, ...getUnplayedText(rec.card)])];
  if (lines.length === 0) continue;
  const use = uses.get(key)!;
  gaps.push({ name: raw.name, text: lines.join(' || ').replace(/\s*\n\s*/g, ' / '), decks: use.decks, copies: use.copies, formats: [...use.formats].map((f) => f[0] + f.slice(1).toLowerCase()).join(', ') });
}
gaps.sort((a, b) => b.decks - a.decks || b.copies - a.copies || a.name.localeCompare(b.name));
if (process.env.SAVE) writeFileSync(process.env.SAVE, JSON.stringify(kept));

const summary = `${gaps.length} de ${found.size} cartas com alguma linha que o jogo ainda não faz`;
console.log(summary);
const lost = [...uses.keys()].filter((k) => !found.has(k));
if (lost.length > 0) console.log(`fora do arquivo de cartas: ${lost.join(', ')}`);
if (out) {
  const list = gaps.map((g) => `- [ ] **${g.name}** (${g.decks} ${g.decks === 1 ? 'deck' : 'decks'}, ${g.copies} ${g.copies === 1 ? 'cópia' : 'cópias'}; ${g.formats}): ${g.text}`);
  writeFileSync(out, `# Cartas que ainda faltam\n\n${summary}. As mais usadas vêm primeiro.\n\nLista gerada por \`npx tsx scripts/card-gaps.ts <cartas.json> CARTAS-FALTANDO.md\`: não edite à mão, rode de novo. O texto é só o trecho que ainda não funciona; \`||\` separa trechos.\n\n${list.join('\n')}\n`);
} else for (const g of gaps) console.log(`${g.decks}x${g.copies} ${g.name} :: ${g.text}`);
