/**
 * Ferramentas para ensinar cartas ao motor. Funciona no Windows, no Mac e no Linux.
 *
 *   npx tsx scripts/cartas.ts baixar                       traz as cartas da branch dados-cartas para a pasta temporária
 *   npx tsx scripts/cartas.ts falta "Carta" "Outra"        o texto que o jogo ainda não faz, ou COMPLETA
 *   npx tsx scripts/cartas.ts texto "Carta"                o texto oficial
 *   npx tsx scripts/cartas.ts busca "regex" [todas]        cartas com lacuna cujo texto bate (ou todas) e a contagem
 *   npx tsx scripts/cartas.ts frase "Draw a card."         como o motor lê um efeito (null = não lê)
 *   npx tsx scripts/cartas.ts gatilho "you gain life"      como o motor lê um "sempre que" (sem a palavra Whenever)
 *   npx tsx scripts/cartas.ts traz "Carta"                 põe cartas reais em helpers/duelCards.json, para os testes
 *   npx tsx scripts/cartas.ts foto antes.json              guarda quais cartas têm lacuna agora
 *   npx tsx scripts/cartas.ts compara antes.json           o que ficou completo, o que piorou e o que não tem teste
 *   npx tsx scripts/cartas.ts decks antes.json saida.json  decks só com as cartas novas, para DECKS= do fuzz-duels.ts
 *
 * O arquivo de cartas é CARDS=..., ou cartas.json na pasta temporária do sistema.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import '../src/engine/arenaDuel';
import { parseAbilityScript } from '../src/engine/abilityScript';
import { parseEvent } from '../src/engine/cardScripts';
import { registerDynamicCards } from '../src/engine/dynamicCards';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';
import { getUnplayedText } from '../src/engine/unplayedText';

type Raw = ScryfallCardRaw & { name: string; type_line?: string; mana_cost?: string; oracle_text?: string; card_faces?: Array<{ oracle_text?: string }> };
const FILE = process.env.CARDS ?? join(tmpdir(), 'cartas.json');
const TESTS = join('src', 'engine', '__tests__');
const HELPERS = join(TESTS, 'helpers');
const [command = '', ...args] = process.argv.slice(2);

const cards = (): Raw[] => {
  if (!existsSync(FILE)) throw new Error(`não achei ${FILE}: rode primeiro "npx tsx scripts/cartas.ts baixar"`);
  return JSON.parse(readFileSync(FILE, 'utf8'));
};
const textOf = (raw: Raw) => raw.oracle_text || (raw.card_faces ?? []).map((f) => f.oracle_text ?? '').join('\n//\n');
const is = (raw: Raw, name: string) => raw.name === name || raw.name.startsWith(`${name} // `);
/** What the game doesn't do yet; null when the card can't be read at all. */
const gaps = (raw: Raw): string[] | null => {
  const rec = compileScryfallCard(raw);
  if (!rec) return null;
  registerDynamicCards([rec], false);
  return getUnplayedText(rec.card);
};
const incomplete = (): string[] => cards().filter((raw) => gaps(raw)?.length !== 0).map((raw) => raw.name);
const since = (file: string) => {
  const before = new Set<string>(JSON.parse(readFileSync(file, 'utf8')));
  const now = new Set(incomplete());
  return { done: [...before].filter((n) => !now.has(n)).sort(), worse: [...now].filter((n) => !before.has(n)).sort(), left: now.size };
};

switch (command) {
  case 'baixar': {
    execFileSync('git', ['fetch', 'origin', 'dados-cartas'], { stdio: 'inherit' });
    writeFileSync(FILE, gunzipSync(execFileSync('git', ['show', 'FETCH_HEAD:cartas.json.gz'], { maxBuffer: 1 << 28 })));
    console.log(`${cards().length} cartas em ${FILE}`);
    break;
  }
  case 'falta':
  case 'texto': {
    const all = cards();
    for (const name of args) {
      const raw = all.find((c) => is(c, name));
      if (!raw) console.log(`${name} | não está na lista`);
      else if (command === 'texto') console.log(`# ${raw.name} ${raw.mana_cost ?? ''} ${raw.type_line ?? ''}\n${textOf(raw)}\n`);
      else console.log(`${raw.name} | ${gaps(raw)?.join(' ¶ ') || 'COMPLETA'}`);
    }
    break;
  }
  case 'busca': {
    const wanted = new RegExp(args[0], 'im');
    let [all, whole] = [0, 0];
    for (const raw of cards()) {
      if (!wanted.test(textOf(raw))) continue;
      const left = gaps(raw);
      if (!left) continue;
      all += 1;
      if (left.length === 0) whole += 1;
      if (left.length > 0 || args[1] === 'todas') console.log(`${left.length > 0 ? '✘' : '✔'} ${raw.name} | ${left.join(' ¶ ').slice(0, 300)}`);
    }
    console.log(`${whole} completas de ${all}`);
    break;
  }
  case 'frase':
    for (const t of args) console.log(`${t}\n   ${JSON.stringify(parseAbilityScript(t))}`);
    break;
  case 'gatilho':
    for (const t of args) console.log(`${t}\n   ${JSON.stringify(parseEvent(t))}`);
    break;
  case 'traz': {
    const path = join(HELPERS, 'duelCards.json');
    const read = (f: string) => JSON.parse(readFileSync(join(HELPERS, f), 'utf8')) as Raw[];
    const mine = read('duelCards.json');
    const have = new Set([...mine, ...read('tableCards.json'), ...read('keywordCards.json'), ...read('preconCards.json')].map((c) => c.name));
    const keys = new Set([...mine.flatMap((c) => Object.keys(c)), 'card_faces']);
    const all = cards();
    const fresh: string[] = [];
    for (const name of args) {
      const raw = all.find((c) => is(c, name));
      if (!raw) console.log(`não achei: ${name}`);
      else if (have.has(raw.name)) console.log(`já estava: ${raw.name}`);
      else if (gaps(raw)?.length !== 0) console.log(`ainda incompleta, não entra: ${raw.name}`);
      else {
        have.add(raw.name);
        fresh.push(JSON.stringify(Object.fromEntries(Object.entries(raw).filter(([k]) => keys.has(k)))));
      }
    }
    if (fresh.length > 0) writeFileSync(path, `${readFileSync(path, 'utf8').trimEnd().slice(0, -1).trimEnd()},\n${fresh.join(',\n')}\n]\n`);
    console.log(`${fresh.length} novas em ${path}`);
    break;
  }
  case 'foto': {
    const list = incomplete();
    writeFileSync(args[0], JSON.stringify(list));
    console.log(`${list.length} com lacuna guardadas em ${args[0]}`);
    break;
  }
  case 'compara': {
    const { done, worse, left } = since(args[0]);
    const tests = readdirSync(TESTS).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(TESTS, f), 'utf8').replace(/\\'/g, "'")).join('\n');
    const untested = done.filter((n) => !tests.includes(n.split(' // ')[0]));
    console.log(`${done.length} ficaram completas; ${left} ainda com lacuna`);
    console.log(`PIORARAM (${worse.length}): ${worse.join('; ') || 'nenhuma'}`);
    console.log(`completas sem nenhum teste com o nome delas (${untested.length}), conferir por amostra: ${untested.slice(0, 60).join('; ')}`);
    if (worse.length > 0) process.exitCode = 1;
    break;
  }
  case 'decks': {
    const all = new Map(cards().map((c) => [c.name, c.type_line ?? '']));
    const fresh = since(args[0]).done.filter((n) => !n.includes(' // ') && !/Vanguard|Conspiracy|Plane\b|Scheme|Phenomenon/.test(all.get(n) ?? ''));
    const decks = Array.from({ length: Math.ceil(fresh.length / 16) }, (_, i) => ({
      name: `novas${i}`,
      main: [...fresh.slice(i * 16, i * 16 + 16).map((n) => [n, 2]), ...['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map((n) => [n, 5])],
    }));
    writeFileSync(args[1], JSON.stringify(decks));
    console.log(`${decks.length} decks com ${fresh.length} cartas novas em ${args[1]}`);
    break;
  }
  default:
    console.log('comandos: baixar, falta, texto, busca, frase, gatilho, traz, foto, compara, decks (explicação no começo do arquivo)');
}
