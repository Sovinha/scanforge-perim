/**
 * Writes the official token catalog: `src/data/tokenCatalog.json` (every token and its arts) and
 * `src/data/tokenMakers.json` (which tokens each card makes).
 *
 *   npx tsx scripts/sync-tokens.ts <folder with oracle.json>
 *
 * `oracle.json` is the same Scryfall "oracle_cards" file sync-portuguese.ts downloads.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { TokenCatalog, TokenKind } from '../src/engine/tokenCatalog';

interface Face {
  name: string;
  oracle_id?: string;
  type_line?: string;
  colors?: string[];
  power?: string;
  toughness?: string;
  oracle_text?: string;
  illustration_id?: string;
  image_uris?: { normal?: string };
}
interface Card extends Face {
  id: string;
  set: string;
  set_name: string;
  released_at: string;
  border_color: string;
  highres_image: boolean;
  keywords?: string[];
  legalities: Record<string, string>;
  card_faces?: Face[];
  all_parts?: Array<{ id: string; component: string; name: string }>;
}

const dir = process.argv[2];
async function search(q: string): Promise<Card[]> {
  const out: Card[] = [];
  let url: string | undefined = `https://api.scryfall.com/cards/search?unique=prints&order=released&dir=desc&include_extras=true&q=${encodeURIComponent(q)}`;
  while (url) {
    const res = await fetch(url, { headers: { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json' } });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 30_000));
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const page = (await res.json()) as { data: Card[]; next_page?: string };
    out.push(...page.data);
    url = page.next_page;
    await new Promise((r) => setTimeout(r, 550));
  }
  return out;
}

async function main() {
  if (!dir) throw new Error('Diga a pasta do oracle.json.');
  const [prints, beyond] = [await search('(is:token or t:token) game:paper lang:en'), await search('(is:token or t:token) is:universesbeyond lang:en')];
  // Worlds from outside Magic are offered too, but never picked by default.
  const outside = new Set(beyond.map((c) => c.id));
  const kinds = new Map<string, TokenKind & { seen: Set<string> }>();
  const kindsOfPrint = new Map<string, string[]>();
  const sets: Record<string, string> = {};
  const best = (c: Card) => (outside.has(c.id) ? 4 : 0) + (c.highres_image ? 0 : 2) + (c.border_color === 'black' ? 0 : 1);
  for (const card of [...prints].sort((a, b) => best(a) - best(b) || b.released_at.localeCompare(a.released_at))) {
    const faces = card.card_faces ?? [card];
    faces.forEach((face, i) => {
      const oracle = face.oracle_id ?? card.oracle_id;
      // Both sides of a flip token share one picture.
      const picture = face.image_uris ?? (i === 0 ? card.image_uris : undefined);
      if (!oracle || !picture?.normal || !/\bToken\b/.test(face.type_line ?? '')) return;
      const id = oracle.slice(0, 8);
      kindsOfPrint.set(card.id, [...(kindsOfPrint.get(card.id) ?? []), id]);
      const text = (face.oracle_text ?? '').replace(/\([^)]*\)/g, '').trim();
      const kind = kinds.get(id) ?? {
        id,
        name: face.name,
        type: face.type_line!.replace(/\bToken /, ''),
        colors: (face.colors ?? card.colors ?? []).join(''),
        size: face.power !== undefined ? `${face.power}/${face.toughness}` : '',
        ...(text ? { text } : {}),
        arts: [],
        seen: new Set<string>(),
      };
      kinds.set(id, kind);
      const drawing = face.illustration_id ?? card.id;
      if (kind.seen.has(drawing)) return;
      kind.seen.add(drawing);
      sets[card.set] = card.set_name.replace(/ Tokens$/, '');
      kind.arts.push([card.id + (picture.normal.includes('/back/') ? 'b' : ''), card.set, Number(card.released_at.slice(0, 4))]);
    });
  }
  const list = [...kinds.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const catalog: TokenCatalog = { sets, kinds: list.map(({ seen: _seen, ...kind }) => kind) };
  const makers: Record<string, string[]> = {};
  for (const card of JSON.parse(fs.readFileSync(path.join(dir, 'oracle.json'), 'utf8')) as Card[]) {
    if (!Object.values(card.legalities).some((v) => v !== 'not_legal')) continue;
    const parts = (card.all_parts ?? []).filter((p) => p.component === 'token');
    const made = parts.flatMap((p) => {
      const ids = kindsOfPrint.get(p.id);
      if (ids) return ids.filter((id) => ids.length === 1 || kinds.get(id)!.name === p.name || p.name.includes(' // '));
      const named = list.filter((k) => k.name === p.name);
      return named.length === 1 ? [named[0].id] : [];
    });
    if (made.length > 0) makers[card.name] = [...new Set(made)];
  }
  fs.writeFileSync(path.join('src', 'data', 'tokenCatalog.json'), `${JSON.stringify(catalog)}\n`);
  fs.writeFileSync(path.join('src', 'data', 'tokenMakers.json'), `${JSON.stringify(makers)}\n`);
  console.log(list.length, 'fichas,', list.reduce((n, k) => n + k.arts.length, 0), 'artes,', Object.keys(makers).length, 'cartas que criam fichas');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
