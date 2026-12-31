/**
 * The order of work for the effects that are missing, by how much their cards are played: tournament and
 * Commander decks of the project, and the EDHREC rank that comes with the Scryfall file.
 * Used by rules-gaps.ts (CARDS=<cards.json> OUT=PRIORIDADES.md).
 */
import { readFileSync } from 'node:fs';

interface Raw { name: string; edhrec_rank?: number; legalities?: Record<string, string> }
interface Deck { main: Array<[string, number]>; commander?: string }
interface Job { points: number; free: string[]; part: string[] }

const FORMATS = ['standard', 'pauper', 'commander', 'modern', 'legacy'];
const plain = (n: string) => n.split(/ ?\/+ ?/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const LABEL: Record<string, string> = { 'mecânica': 'Mecânica', evento: 'Gatilho', 'condição': 'Condição', custo: 'Custo', frase: 'Frase' };
const cell = (text: string) => text.replace(/\n/g, ' / ').replace(/\|/g, '\\|');

export function priorities(pieces: Map<string, { keys: string[]; lines: string[] }>, cardsFile: string): string {
  const decks = new Map<string, number>();
  for (const f of ['torneios-2026', 'commander-2026']) {
    for (const d of JSON.parse(readFileSync(new URL(`./decks/${f}.json`, import.meta.url), 'utf8')) as Deck[]) {
      for (const n of new Set([...d.main.map(([name]) => name), ...(d.commander ? [d.commander] : [])].map(plain))) decks.set(n, (decks.get(n) ?? 0) + 1);
    }
  }
  const points = new Map<string, number>();
  for (const raw of JSON.parse(readFileSync(cardsFile, 'utf8')) as Raw[]) {
    if (!pieces.has(raw.name) || !FORMATS.some((f) => raw.legalities?.[f] === 'legal')) continue;
    const rank = raw.edhrec_rank ?? Infinity;
    points.set(raw.name, 5 * (decks.get(plain(raw.name)) ?? 0) + (rank <= 1000 ? 10 : rank <= 3000 ? 5 : rank <= 10000 ? 2 : 0.2));
  }
  const jobs = new Map<string, Job>();
  for (const [name, { keys }] of pieces) {
    const worth = points.get(name);
    if (worth === undefined) continue;
    for (const key of keys) {
      const job = jobs.get(key) ?? { points: 0, free: [], part: [] };
      // A loose sentence frees nothing by itself; a mechanic is worth doing even when the card needs more.
      job.points += keys.length === 1 ? worth : key.startsWith('mecânica') ? worth / 3 : 0;
      (keys.length === 1 ? job.free : job.part).push(name);
      jobs.set(key, job);
    }
  }
  const byUse = (a: string, b: string) => points.get(b)! - points.get(a)! || a.localeCompare(b);
  const shared = [...jobs].filter(([key, j]) => (j.free.length > 0 || key.startsWith('mecânica')) && j.free.length + j.part.length > 1).sort((a, b) => b[1].points - a[1].points || a[0].localeCompare(b[0]));
  const inShared = new Set(shared.slice(0, 40).flatMap(([, j]) => j.free));
  const single = [...points.keys()].filter((n) => !inShared.has(n)).sort(byUse);
  const popular = [...points.values()].filter((p) => p >= 5).length;
  const row = ([key, j]: [string, Job], i: number) => {
    const [kind, text] = key.split('\t');
    return `| ${i + 1} | ${LABEL[kind]}: ${cell(text)} | ${Math.round(j.points)} | ${j.free.length} | ${j.part.length} | ${[...j.free.sort(byUse), ...j.part.sort(byUse)].slice(0, 4).map(cell).join('; ')} |`;
  };
  return `# Prioridades: efeitos que faltam, por uso

Gerado por \`scripts/rules-gaps.ts\` (comando no fim). Não editar à mão.

${pieces.size} cartas têm efeito faltando. ${points.size} delas valem em algum formato do site (Standard, Pauper, Commander, Modern ou Legacy), e só essas contam aqui. ${popular} são muito usadas (5 pontos ou mais).

**Pontos de cada carta**: 5 por deck do projeto que a usa, mais a posição no EDHREC (10 entre as 1.000 mais usadas, 5 até 3.000, 2 até 10.000, 0,2 depois). O efeito soma os pontos das cartas que ele libera. Nas mecânicas com nome, a carta que ainda precisa de outra coisa soma um terço.

## 1. Efeitos que servem a várias cartas
"Libera" são as cartas que passam a funcionar por inteiro só com ele. Em # entra qualquer número, COR é uma cor, {M} é mana colorido e ~ é a própria carta. "…" quer dizer que só essa frase falta no efeito; [JUNTO] quer dizer que cada frase é entendida, mas não a combinação.

| Nº | Efeito | Pontos | Libera | Ajuda | Cartas mais usadas |
|---|---|---|---|---|---|
${shared.slice(0, 40).map(row).join('\n')}

## 2. Cartas mais usadas que precisam de trabalho próprio
Não ficam completas só com um efeito da lista acima.

| Nº | Carta | Pontos | O que falta |
|---|---|---|---|
${single.slice(0, 60).map((n, i) => `| ${i + 1} | ${cell(n)} | ${Math.round(points.get(n)!)} | ${[...new Set(pieces.get(n)!.lines)].map(cell).join(' // ')} |`).join('\n')}

## Refazer a lista
\`\`\`
npx tsx scripts/rules-coverage.ts /tmp/cartas.json /tmp/lacunas.json
CARDS=/tmp/cartas.json OUT=PRIORIDADES.md npx tsx scripts/rules-gaps.ts /tmp/lacunas.json
\`\`\`
`;
}
