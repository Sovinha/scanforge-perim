/**
 * Syncs official format legality from Scryfall into `src/data/legalities.json`:
 * the letter of every format each local card may be played in, and the full
 * banlists by card name (used for imported cards).
 *
 * Run with: npx tsx scripts/sync-legalities.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { FORMAT_LETTER, legalLettersOf } from '../src/engine/legality';
import { translateKeywordLine } from '../src/engine/rulesTextPt';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';

interface ScryfallCard {
  name: string;
  oracle_id?: string;
  legalities: Record<string, string>;
}

const HEADERS = { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json', 'Content-Type': 'application/json' };
const DATA = path.join(process.cwd(), 'src', 'data');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  await sleep(600);
  let res = await fetch(url, { ...init, headers: HEADERS });
  if (res.status === 429) {
    // Wait as long as the server asks, once.
    await sleep((Number(res.headers.get('retry-after')) || 60) * 1000);
    res = await fetch(url, { ...init, headers: HEADERS });
  }
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

const KEYWORD = '(?:flying|trample|vigilance|reach|lifelink|deathtouch|haste|menace|first strike|double strike|defender|flash|prowess|indestructible|hexproof)';
const COUNT = '(?:a|an|one|two|three|four|\\d+)';
const TOKEN = `create ${COUNT} \\d/\\d (?:white|blue|black|red|green) [A-Z]\\w+(?: [A-Z]\\w+)? creature tokens?(?: with (?:flying|lifelink|vigilance|haste|menace))?`;
const SIMPLE = `(?:draw ${COUNT} cards?|you gain \\d+ life|scry \\d|${TOKEN}|each opponent loses \\d life(?: and you gain \\d life)?|(?:it|this creature) deals \\d damage to (?:any target|each opponent|target creature an opponent controls)|put (?:a|two) \\+1/\\+1 counters? on target creature you control|return target creature an opponent controls to its owner's hand)`;
/** Every line of a card has to be one of these, so nothing printed is left without effect. */
const LINES = [
  new RegExp(`^${KEYWORD}(?:, ${KEYWORD})*$`, 'i'),
  new RegExp(`^When this creature (?:enters|dies), ${SIMPLE}\\.$`),
];
const SPELL_LINES = [
  /^Destroy target (?:creature|artifact or enchantment|creature or planeswalker)\.$/,
  /^Exile target (?:creature|creature or planeswalker)\.$/,
  /^[^.]+ deals \d damage to (?:any target|target creature|target creature or planeswalker)\.$/,
  /^Counter target spell\.$/,
  /^Return target creature to its owner's hand\.$/,
  /^Target creature gets [+-]\d\/[+-]\d until end of turn\.$/,
  new RegExp(`^Target creature gets [+]\\d/[+]\\d and gains ${KEYWORD} until end of turn\\.$`),
  new RegExp(`^${SIMPLE}\\.$`, 'i'),
];
const noReminder = (text: string) => text.replace(/\s*\([^)]*\)/g, '').trim();
const PER_COLOR = 36;

const NUMBER: Record<string, string> = { a: 'um', an: 'um', one: 'um', two: 'dois', three: 'três', four: 'quatro' };
const COLOR: Record<string, string> = { white: 'branca', blue: 'azul', black: 'preta', red: 'vermelha', green: 'verde' };
const plural = (n: string) => n !== 'a' && n !== 'an' && n !== 'one' && n !== '1';
const keywordPt = (list: string) => list.split(/, | and /).map((k) => (translateKeywordLine(k.charAt(0).toUpperCase() + k.slice(1)) ?? k).toLowerCase()).join(', ');
const RULES: Array<[RegExp, (...m: string[]) => string]> = [
  [/draw (\w+) cards?/i, (n) => `compre ${NUMBER[n] ?? n} ${plural(n) ? 'cards' : 'card'}`],
  [/each opponent loses (\d+) life and you gain (\d+) life/i, (a, b) => `cada oponente perde ${a} de vida e você ganha ${b} de vida`],
  [/each opponent loses (\d+) life/i, (a) => `cada oponente perde ${a} de vida`],
  [/you gain (\d+) life/i, (a) => `você ganha ${a} de vida`],
  [/scry (\d)/i, (a) => `use vidência ${a}`],
  [/[Cc]reate (\w+) (\d\/\d) (white|blue|black|red|green) ([A-Z][\w ]+?) creature tokens?(?: with (\w+))?/, (n, pt, c, kind, kw) =>
    `crie ${({ a: 'uma', two: 'duas' } as Record<string, string>)[n] ?? NUMBER[n] ?? n} ${plural(n) ? 'fichas' : 'ficha'} de criatura ${kind} ${COLOR[c]} ${pt}${kw ? ` com ${keywordPt(kw)}` : ''}`],
  [/deals? (\d) damage to any target/i, (n) => `causa ${n} de dano a qualquer alvo`],
  [/deals? (\d) damage to each opponent/i, (n) => `causa ${n} de dano a cada oponente`],
  [/deals? (\d) damage to target creature an opponent controls/i, (n) => `causa ${n} de dano à criatura alvo que um oponente controla`],
  [/deals? (\d) damage to target creature or planeswalker/i, (n) => `causa ${n} de dano à criatura ou planeswalker alvo`],
  [/deals? (\d) damage to target creature/i, (n) => `causa ${n} de dano à criatura alvo`],
  [/put (a|two) \+1\/\+1 counters? on target creature you control/i, (n) => `coloque ${n === 'two' ? 'dois marcadores' : 'um marcador'} +1/+1 na criatura alvo que você controla`],
  [/return target creature an opponent controls to its owner's hand/i, () => 'devolva a criatura alvo que um oponente controla para a mão de seu dono'],
  [/return target creature to its owner's hand/i, () => 'devolva a criatura alvo para a mão de seu dono'],
  [/target creature gets ([+-]\d\/[+-]\d) and gains ([\w ]+) until end of turn/i, (n, kw) => `a criatura alvo recebe ${n} e ganha ${keywordPt(kw)} até o final do turno`],
  [/target creature gets ([+-]\d\/[+-]\d) until end of turn/i, (n) => `a criatura alvo recebe ${n} até o final do turno`],
  [/(destroy|exile) target creature or planeswalker/i, (v) => `${v.toLowerCase() === 'exile' ? 'exile' : 'destrua'} a criatura ou planeswalker alvo`],
  [/(destroy|exile) target creature/i, (v) => `${v.toLowerCase() === 'exile' ? 'exile' : 'destrua'} a criatura alvo`],
  [/destroy target artifact or enchantment/i, () => 'destrua o artefato ou encantamento alvo'],
  [/counter target spell/i, () => 'anule a mágica alvo'],
];

/** Portuguese wording of one of the accepted lines. */
function toPortuguese(line: string): string {
  if (LINES[0].test(line)) return keywordPt(line).replace(/^./, (c) => c.toUpperCase());
  const when = line.match(/^When this creature (enters|dies), /);
  for (const [re, write] of RULES) {
    const m = line.match(re);
    if (!m) continue;
    const text = write(...m.slice(1));
    return when ? `Quando esta criatura ${when[1] === 'enters' ? 'entrar no campo de batalha' : 'morrer'}, ${text}.` : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  }
  throw new Error(`Sem tradução: ${line}`);
}

/** Real Standard cards the engine plays in full, with their official Portuguese name and text. */
async function syncStandardCards(known: Set<string>) {
  type PtCard = ScryfallCardRaw & { id: string; oracle_id: string; layout: string; printed_name?: string; printed_text?: string };
  const found: PtCard[] = [];
  // The Portuguese printings come first; the newest sets only exist in English.
  const creatures = 't:creature (is:vanilla or is:frenchvanilla or fo:/this creature (enters|dies), (draw|you gain|scry|create|each opponent|it deals|put|return target creature an)/)';
  const spells = '(t:instant or t:sorcery) fo:/^(Destroy target|Exile target creature|Counter target spell\\.|Return target creature|Draw|Target creature gets|Create|You gain|[^.]+ deals)/';
  for (const type of [`lang:pt ${creatures}`, `lang:pt ${spells}`, creatures, spells]) {
    let url: string | undefined = `https://api.scryfall.com/cards/search?unique=cards&order=name&q=${encodeURIComponent(`f:standard -t:legendary -is:split ${type}`)}`;
    while (url) {
      const page: { data: PtCard[]; next_page?: string } = await request(url);
      found.push(...page.data);
      url = page.next_page;
    }
  }
  const seen = new Set<string>();
  const usable = found.filter((card) => {
    if (card.printed_name && card.printed_name === card.name) return false;
    if (known.has(card.oracle_id) || seen.has(card.oracle_id) || card.layout !== 'normal') return false;
    seen.add(card.oracle_id);
    if (!card.colors?.length || /[^\dWUBRG{}]/.test(card.mana_cost ?? '') || !card.mana_cost) return false;
    const lines = noReminder(card.oracle_text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    const allowed = card.type_line?.includes('Creature') ? LINES : SPELL_LINES;
    return lines.every((line) => allowed.some((re) => re.test(line)));
  });
  const taken = new Map<string, number>();
  const records = usable
    .sort((x, y) => (x.cmc ?? 0) - (y.cmc ?? 0) || Number(!x.printed_name) - Number(!y.printed_name) || x.name.localeCompare(y.name))
    // Spells first, then creatures spread over the curve.
    .sort((x, y) => Number(x.type_line?.includes('Creature')) - Number(y.type_line?.includes('Creature')))
    .filter((card) => {
      const key = `${card.colors?.join('')}-${card.type_line?.includes('Creature') ? Math.min(6, card.cmc ?? 0) : 'spell'}`;
      const count = taken.get(key) ?? 0;
      if (count >= (key.endsWith('spell') ? 14 : card.colors!.length > 1 ? 2 : Math.ceil((PER_COLOR - 8) / 4))) return false;
      taken.set(key, count + 1);
      return true;
    })
    .flatMap((card) => {
      const record = compileScryfallCard(card);
      if (!record) return [];
      const oracle = noReminder(card.oracle_text ?? '');
      if (card.printed_name) record.card.name = card.printed_name;
      const textPt = card.printed_name ? noReminder(card.printed_text ?? '') : oracle.split('\n').filter(Boolean).map(toPortuguese).join('\n');
      return [{ ...record, textPt: textPt || undefined, aliases: [...new Set([card.name, record.card.name])] }];
    });
  fs.writeFileSync(path.join(DATA, 'cards.standard.json'), `${JSON.stringify(records)}\n`);
  console.log('Padrão em português:', found.length, 'lidas,', usable.length, 'jogáveis,', records.length, 'gravadas');
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(DATA, 'cardImageManifest.json'), 'utf8')) as {
    byCardId: Record<string, { exactName: string; oracleId: string }>;
  };
  const ids = Object.entries(manifest.byCardId);
  const byOracle = new Map<string, ScryfallCard>();
  for (let i = 0; i < ids.length; i += 75) {
    const identifiers = [...new Set(ids.slice(i, i + 75).map(([, c]) => c.oracleId))].map((oracle_id) => ({ oracle_id }));
    const page = await request<{ data: ScryfallCard[] }>('https://api.scryfall.com/cards/collection', {
      method: 'POST',
      body: JSON.stringify({ identifiers }),
    });
    for (const card of page.data) if (card.oracle_id) byOracle.set(card.oracle_id, card);
  }

  const byCardId: Record<string, string> = {};
  const missing: string[] = [];
  for (const [id, { oracleId }] of ids) {
    const card = byOracle.get(oracleId);
    if (!card) missing.push(id);
    else byCardId[id] = legalLettersOf(card.legalities) ?? '';
  }
  if (missing.length > 0) throw new Error(`Sem legalidade: ${missing.join(', ')}`);

  const banned: Record<string, string[]> = {};
  for (const [format, letter] of Object.entries(FORMAT_LETTER)) {
    const names: string[] = [];
    let url: string | undefined = `https://api.scryfall.com/cards/search?unique=cards&order=name&q=${encodeURIComponent(`banned:${format.toLowerCase()}`)}`;
    while (url) {
      const page: { data: ScryfallCard[]; next_page?: string } = await request(url);
      names.push(...page.data.map((c) => c.name));
      url = page.next_page;
    }
    banned[letter] = names;
  }

  // Sets that belong to Standard right now.
  const recent = (await request<{ data: Array<{ code: string; set_type: string; released_at: string }> }>('https://api.scryfall.com/sets')).data.filter(
    (set) => ['core', 'expansion'].includes(set.set_type) && Date.now() - Date.parse(set.released_at) < 5 * 365 * 86_400_000
  );
  const standardSets: string[] = [];
  for (const set of recent) {
    const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`e:${set.code} f:standard -is:reprint -t:basic`)}`;
    const hits = await request<{ total_cards: number }>(url).catch(() => ({ total_cards: 0 }));
    if (hits.total_cards >= 60) standardSets.push(set.code);
  }

  await syncStandardCards(new Set(ids.map(([, c]) => c.oracleId)));

  const out = { updatedAt: new Date().toISOString().slice(0, 10), standardSets, banned, byCardId };
  fs.writeFileSync(path.join(DATA, 'legalities.json'), `${JSON.stringify(out)}\n`);
  console.log(ids.length, 'cartas;', Object.entries(banned).map(([f, n]) => `${f}: ${n.length}`).join(', '));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
