/**
 * Lists every official card with a printed line the table doesn't play yet, for the page "Pendentes".
 * Same reader as the warning shown on the card. Writes src/data/pendingCards.json.gz.
 *   npx tsx scripts/sync-pending.ts <cards.json>
 * Run it again whenever the engine learns something; pendingCards.test.ts says when it is out of date.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ALL_CARDS } from '../src/engine/catalog';
import { withPortuguese } from '../src/engine/cardsPt';
import { getDynamicCardRecord, registerDynamicCards } from '../src/engine/dynamicCards';
import { classifyMissing, type PendingCard, type PendingFile } from '../src/engine/pendingCards';
import { printedLines } from '../src/engine/printedLinePt';
import { SCRYFALL_EXACT_NAME_BY_ID } from '../src/engine/scryfallArt';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { getUnplayedText } from '../src/engine/unplayedText';

type Raw = Parameters<typeof compileScryfallCard>[0] & { layout?: string; keywords?: string[]; rarity?: string; legalities?: Record<string, string>; card_faces?: Array<{ keywords?: string[]; image_uris?: { normal?: string } }> };
interface Deck { format: string; commander?: string; main: Array<[string, number]> }

const SKIP = ['art_series', 'token', 'double_faced_token', 'emblem', 'front_card', 'planar', 'scheme', 'vanguard'];
const plain = (n: string) => n.split(/ ?\/+ ?/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const decks = ['torneios-2026', 'commander-2026'].flatMap((f) => JSON.parse(readFileSync(new URL(`./decks/${f}.json`, import.meta.url), 'utf8')) as Deck[]);
const uses = new Map<string, number>();
for (const d of decks) for (const key of new Set([...d.main.map(([n]) => plain(n)), ...(d.commander ? [plain(d.commander)] : [])])) uses.set(key, (uses.get(key) ?? 0) + 1);

const own = new Map(ALL_CARDS.flatMap((c) => {
  const name = SCRYFALL_EXACT_NAME_BY_ID[c.id] ?? getDynamicCardRecord(c.id)?.exactName;
  return name ? [[name, c] as const] : [];
}));
const cards: PendingCard[] = [];
let total = 0;
for (const raw of JSON.parse(readFileSync(process.argv[2], 'utf8')) as Raw[]) {
  if (SKIP.includes(raw.layout ?? '') || !Object.values(raw.legalities ?? {}).some((l) => l !== 'not_legal')) continue;
  const rec = compileScryfallCard(withPortuguese(raw));
  if (!rec) continue;
  total += 1;
  registerDynamicCards([rec], false);
  // A card that comes with the site is the one the game uses under that name.
  const card = own.get(raw.name) ?? rec.card;
  const missing = getUnplayedText(card);
  if (missing.length === 0) continue;
  const english = new Map(printedLines(card).map((l) => [l.pt, l.en]));
  const image = JSON.stringify([raw.image_uris, raw.card_faces?.[0]?.image_uris]).match(/\/front\/\w\/\w\/([0-9a-f-]{36})/)?.[1];
  const inDecks = uses.get(plain(raw.name)) ?? 0;
  cards.push({
    name: raw.name,
    ...(rec.textPt && rec.card.name !== rec.exactName.split(' // ')[0] ? { pt: rec.card.name } : {}),
    type: raw.type_line ?? '',
    rarity: raw.rarity ?? 'common',
    ...(image ? { image } : {}),
    ...(inDecks > 0 ? { decks: inDecks } : {}),
    missing,
    why: [...new Set(missing.map((line) => classifyMissing(english.get(line) ?? line, raw.type_line ?? '')))],
  });
}
cards.sort((a, b) => (b.decks ?? 0) - (a.decks ?? 0) || a.name.localeCompare(b.name));
const file: PendingFile = { date: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), total, cards };
const packed = gzipSync(JSON.stringify(file), { level: 9 });
writeFileSync(new URL('../src/data/pendingCards.json.gz', import.meta.url), packed);
console.log(`${cards.length} de ${total} cartas pendentes, ${cards.filter((c) => c.decks).length} em decks; ${(packed.length / 1024).toFixed(0)} KB`);
