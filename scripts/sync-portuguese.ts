/**
 * Writes `src/data/cardsPt.json.gz`: the Portuguese name and text of every real card.
 * Printed cards keep the official wording; the others are written from the same official pieces
 * (see portugueseMemory.ts) and carry a mark, so the site can say so.
 *
 *   npx tsx scripts/sync-portuguese.ts <folder for the downloads>
 *
 * The folder keeps `oracle.json` (Scryfall "oracle_cards" bulk file) and `pt.jsonl` for the next run.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { NEW_TYPES } from './portugueseGlossary';
import { polishPortuguese } from './portuguesePolish';
import { PortugueseMemory, noReminder, type Pair } from './portugueseMemory';

interface Face {
  name: string;
  printed_name?: string;
  printed_text?: string;
  printed_type_line?: string;
  oracle_text?: string;
  type_line?: string;
  oracle_id?: string;
}
interface Card extends Face {
  layout: string;
  released_at: string;
  legalities: Record<string, string>;
  card_faces?: Face[];
}
/** Name, text (faces split by "\n//\n") and 1 when the text is not an official printing. */
export type PortugueseEntry = [string, string, 1?];

const SHARDS = 4;
const dir = process.argv[2];
const HEADERS = { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json' };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string): Promise<Response> {
  for (let i = 0; i < 5; i += 1) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) return res;
    if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${url}`);
    await sleep(30_000);
  }
  throw new Error(`sem resposta: ${url}`);
}

async function download() {
  if (!fs.existsSync(path.join(dir, 'oracle.json'))) {
    const info = (await (await get('https://api.scryfall.com/bulk-data/oracle-cards')).json()) as { download_uri: string };
    fs.writeFileSync(path.join(dir, 'oracle.json'), Buffer.from(await (await get(info.download_uri)).arrayBuffer()));
  }
  if (fs.existsSync(path.join(dir, 'pt.jsonl'))) return;
  const rows: string[] = [];
  let url: string | undefined = `https://api.scryfall.com/cards/search?q=${encodeURIComponent('lang:pt prefer:newest')}&unique=cards&order=name`;
  while (url) {
    const page = (await (await get(url)).json()) as { data: Card[]; next_page?: string };
    const slim = (x: Face) => ({ n: x.name, pn: x.printed_name, pt: x.printed_text, ptl: x.printed_type_line });
    for (const c of page.data) {
      rows.push(JSON.stringify({ id: c.oracle_id ?? c.card_faces?.[0]?.oracle_id, at: c.released_at, ...slim(c), faces: c.card_faces?.map(slim) }));
    }
    url = page.next_page;
    await sleep(550);
  }
  fs.writeFileSync(path.join(dir, 'pt.jsonl'), rows.join('\n'));
}

const linesOf = (text: string) => noReminder(text).split('\n').map((l) => l.trim()).filter(Boolean);

function translate(shard: number): Record<string, PortugueseEntry> {
  const cards = (JSON.parse(fs.readFileSync(path.join(dir, 'oracle.json'), 'utf8')) as Card[]).filter(
    (c) => !/token|emblem|art_series|scheme|planar|vanguard/.test(c.layout) && Object.values(c.legalities).some((v) => v !== 'not_legal')
  );
  const byId = new Map(cards.map((c) => [c.oracle_id ?? c.card_faces?.[0]?.oracle_id, c]));
  type Printed = { pn?: string; pt?: string; ptl?: string };
  const printed = new Map<string, { year: number; faces: Printed[] }>();
  const pairs: Pair[] = [];
  for (const row of fs.readFileSync(path.join(dir, 'pt.jsonl'), 'utf8').split('\n').filter(Boolean)) {
    const p = JSON.parse(row) as Printed & { id: string; at: string; faces?: Printed[] };
    const card = byId.get(p.id);
    if (!card) continue;
    const faces = p.faces ?? [p];
    const year = Number(p.at.slice(0, 4));
    printed.set(p.id, { year, faces });
    (card.card_faces ?? [card]).forEach((f, i) => {
      const x = faces[i];
      if (x?.pt && x.pn && f.oracle_text) pairs.push({ en: f.oracle_text, pt: x.pt, nameEn: f.name, namePt: x.pn, typeEn: f.type_line ?? '', typePt: x.ptl ?? '', year });
    });
  }
  const memory = new PortugueseMemory(pairs);
  if (shard === 0) fs.writeFileSync(path.join('src', 'data', 'creatureTypesPt.json'), `${JSON.stringify(Object.fromEntries([...memory.types].map(([en, pt]) => [en.toLowerCase(), pt]).sort()))}\n`);
  const out: Record<string, PortugueseEntry> = {};
  let n = 0;
  for (const [id, card] of byId) {
    n += 1;
    if (n % SHARDS !== shard) continue;
    const official = printed.get(id!);
    let auto = false;
    const names: string[] = [];
    const texts = (card.card_faces ?? [card]).map((f, i) => {
      const x = official?.faces[i];
      const name = x?.pn ?? f.name;
      names.push(name);
      const lines = linesOf(f.oracle_text ?? '');
      if (lines.length === 0) return '';
      // Texts older than the present rules wording are written again.
      const own = official && official.year >= 2009 && x?.pt ? linesOf(x.pt) : [];
      if (own.length === lines.length) return own.join('\n');
      auto = true;
      return memory.text(f.oracle_text!, f.name, name).map((l, k) => l ?? lines[k]).join('\n');
    });
    out[card.name] = auto ? [names.join(' // '), polishPortuguese(card.name, texts.join('\n//\n')), 1] : [names.join(' // '), texts.join('\n//\n')];
  }
  return out;
}

async function main() {
  if (!dir) throw new Error('Diga a pasta dos arquivos baixados.');
  if (process.argv[3] !== undefined) {
    fs.writeFileSync(path.join(dir, `part${process.argv[3]}.json`), JSON.stringify(translate(Number(process.argv[3]))));
    return;
  }
  await download();
  await Promise.all(
    Array.from({ length: SHARDS }, (_, i) =>
      new Promise<void>((done, fail) => execFile(process.execPath, [...process.execArgv, process.argv[1], dir, String(i)], (error) => (error ? fail(error) : done())))
    )
  );
  const all: Record<string, PortugueseEntry> = {};
  for (let i = 0; i < SHARDS; i += 1) Object.assign(all, JSON.parse(fs.readFileSync(path.join(dir, `part${i}.json`), 'utf8')));
  const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(path.join('src', 'data', 'cardsPt.json.gz'), zlib.gzipSync(JSON.stringify(sorted), { level: 9 }));
  const entries = Object.values(all);
  console.log(entries.length, 'cartas;', entries.filter((e) => !e[2]).length, 'com texto oficial;', Object.entries(all).filter(([en, e]) => en !== e[0]).length, 'com nome em português;', Object.keys(NEW_TYPES).length, 'tipos novos');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
