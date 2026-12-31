/**
 * Downloads what the Commander rivals of the career need to play at each official bracket: the
 * Game Changers and the most played staples, with the mana that casts them. Only cards the engine reads in full are kept, so run it
 * again when the engine learns new effects or Wizards changes the list (src/data/commanderBrackets.json).
 *
 * Run with: npx tsx scripts/sync-game-changers.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import brackets from '../src/data/commanderBrackets.json';
import { portugueseOf } from '../src/engine/cardsPt';
import { getExactCardName } from '../src/engine/banlist';
import { ALL_CARDS } from '../src/engine/catalog';
import { registerDynamicCards } from '../src/engine/dynamicCards';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';
import { getUnplayedText } from '../src/engine/unplayedText';

async function main() {
  // Whatever already ships with the site isn't stored twice.
  const ours = new Set(ALL_CARDS.map((c) => getExactCardName(c.id)));
  const names = [...brackets.gameChangers, ...brackets.stones, ...brackets.staples, ...brackets.signets, ...brackets.lands].filter((n) => !ours.has(n));
  const records = [];
  const left: string[] = [];
  const found: ScryfallCardRaw[] = [];
  for (let i = 0; i < names.length; i += 75) {
    const res = await fetch('https://api.scryfall.com/cards/collection', {
      method: 'POST',
      headers: { 'User-Agent': 'card-sync/1.0', Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: names.slice(i, i + 75).map((name) => ({ name })) }),
    });
    if (!res.ok) throw new Error(`Scryfall ${res.status}`);
    found.push(...((await res.json()) as { data: ScryfallCardRaw[] }).data);
  }
  for (const name of names) {
    const raw = found.find((c) => c.name.split(' // ')[0] === name);
    const pt = portugueseOf(raw?.name ?? name);
    const record = raw && compileScryfallCard({ ...raw, pt });
    if (!record) throw new Error(`Não encontrada: ${name}`);
    registerDynamicCards([record], false);
    if (!record.legal?.includes('C') || getUnplayedText(record.card).length > 0) left.push(name);
    else records.push(record);
  }
  fs.writeFileSync(path.join(process.cwd(), 'src', 'data', 'cards.brackets.json'), `${JSON.stringify(records)}\n`);
  console.log(`${records.length} cartas gravadas. De fora até o motor aprender: ${left.join('; ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
