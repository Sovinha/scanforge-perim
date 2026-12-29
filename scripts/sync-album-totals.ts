/**
 * Counts, for every booster edition, how many different cards a player can really pull:
 * the ones the engine plays and the format allows. Writes `src/data/albumTotals.json`.
 * Downloads go to a temporary folder and are reused for a week, so it can be stopped and resumed.
 *
 * Run with: npx tsx scripts/sync-album-totals.ts
 * Run it again after a new edition, a banlist change or when the engine learns new cards.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isStandardSet } from '../src/engine/banlist';
import { isCareerCardPlayable } from '../src/engine/career/careerRemoteBooster';
import { getCareerEdition, isCareerBoosterEdition } from '../src/engine/career/careerEditions';
import { registerDynamicCards, resolveDynamicAliasCard } from '../src/engine/dynamicCards';
import { MTG_FORMATS } from '../src/engine/formats';
import { SETS_INDEX } from '../src/engine/fullCatalog';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';

const CACHE = path.join(os.tmpdir(), 'scanforge-album');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Raw = ScryfallCardRaw & { rarity: string; type_line?: string };

async function page(url: string): Promise<{ data: Raw[]; next_page?: string }> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await sleep(550);
    const res = await fetch(url, { headers: { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json' } }).catch(() => null);
    if (res?.ok) return res.json();
    if (res?.status === 404) return { data: [] };
    await sleep((Number(res?.headers.get('retry-after')) || 5) * 1000);
  }
  throw new Error(`Scryfall não respondeu: ${url}`);
}

async function cardsOf(code: string): Promise<Raw[]> {
  const file = path.join(CACHE, `${code}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 7 * 86_400_000) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const cards: Raw[] = [];
  let next: string | undefined = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`e:${code}`)}&order=set&unique=cards`;
  while (next) {
    const res = await page(next);
    cards.push(...res.data);
    next = res.next_page;
  }
  fs.writeFileSync(file, JSON.stringify(cards));
  return cards;
}

async function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  const editions = SETS_INDEX.filter((s) => isCareerBoosterEdition(s));
  const totals: Record<string, Record<string, number>> = {};
  for (const [i, { code }] of editions.entries()) {
    const cards = await cardsOf(code);
    const seen = new Set<string>();
    const ids: Array<{ id: string; common: boolean }> = [];
    for (const raw of cards) {
      const name = raw.name.toLowerCase();
      if (seen.has(name) || /^basic (snow )?land/i.test(raw.type_line ?? '')) continue;
      seen.add(name);
      let id = resolveDynamicAliasCard(raw.name)?.id;
      if (!id) {
        const record = compileScryfallCard(raw);
        if (!record) continue;
        registerDynamicCards([record], false);
        id = record.card.id;
      }
      ids.push({ id, common: raw.rarity === 'common' });
    }
    const count = (format: (typeof MTG_FORMATS)[number]['id'] | null, commons = false) =>
      new Set(ids.filter((c) => (!commons || c.common) && isCareerCardPlayable(c.id, format)).map((c) => c.id)).size;
    totals[code] = { ANY: count(null) };
    for (const { id, commonsOnly } of MTG_FORMATS) {
      // Outside Standard the packs open with any card the engine plays.
      if (id === 'CASUAL' || (id === 'STANDARD' && !isStandardSet(code))) continue;
      totals[code][id] = count(id, Boolean(commonsOnly));
    }
    if (i % 20 === 0) console.log(`${i + 1}/${editions.length} ${getCareerEdition(code)?.name}: ${JSON.stringify(totals[code])}`);
  }
  const lines = Object.entries(totals).sort(([a], [b]) => a.localeCompare(b)).map(([code, t]) => `${JSON.stringify(code)}: ${JSON.stringify(t)}`);
  fs.writeFileSync(path.join(process.cwd(), 'src', 'data', 'albumTotals.json'), `{\n${lines.join(',\n')}\n}\n`);
  console.log(`${lines.length} edições`);
}

void main();
