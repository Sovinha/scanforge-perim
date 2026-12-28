/**
 * Oracle coverage audit for a remote Scryfall edition (e.g. pip = Fallout).
 * Usage: npm run audit:remote -- pip
 * Classifies each card as RESOLVED / PARTIAL / SIMPLIFIED / NO_EFFECT based on
 * the same parsers the engine uses (parseOracleActionsFromText / EtbEffects).
 */
import { writeFileSync } from 'node:fs';
import { parseOracleActionsFromText, parseOracleEtbEffects } from '../src/engine/oracleEffects';
import type { CardDef } from '../src/engine/types';

const code = (process.argv[2] ?? '').trim().toLowerCase();
if (!code) {
  console.error('Uso: npm run audit:remote -- <setCode>');
  process.exit(1);
}

const EXOTIC_PATTERNS: Array<[RegExp, string]> = [
  [/\brad counter/i, 'rad counters'],
  [/\benergy counter/i, 'energy'],
  [/\bjunk\b/i, 'junk tokens'],
  [/\bscritch\b/i, 'scritch'],
  [/\binitiate a duel|despute|choose a challenger/i, 'duel minigame'],
  [/\bcraft with/i, 'craft'],
  [/\bprototype/i, 'prototype'],
  [/\bteammate|two-headed/i, 'team mechanics'],
];

interface ScryfallRaw {
  name: string;
  type_line: string;
  oracle_text?: string;
  rarity: string;
  layout: string;
}

function makeCard(name: string, oracle: string, typeLine: string): CardDef {
  return {
    id: `audit_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    name,
    manaCost: '{0}',
    cmc: 0,
    type: typeLine.toLowerCase().includes('creature') ? 'CREATURE' : 'INSTANT',
    keywords: [],
    colors: [],
    tierCap: 'COMMON',
    rulesId: '',
  } as unknown as CardDef;
}

async function main(): Promise<void> {
  const collected: ScryfallRaw[] = [];
  let page = 1;
  let hasMore = true;
  while (hasMore && page <= 6) {
    const res = await fetch(
      `https://api.scryfall.com/cards/search?q=e%3A${code}&unique=cards&page=${page}`, { 'headers': { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json' } }
    );
    if (!res.ok) {
      console.error(`Scryfall retornou ${res.status} para e:${code}`);
      process.exit(1);
    }
    const json = (await res.json()) as { data?: ScryfallRaw[]; has_more?: boolean };
    collected.push(...(json.data ?? []));
    hasMore = Boolean(json.has_more);
    page += 1;
  }

  const report: Array<{
    name: string;
    rarity: string;
    coverage: 'RESOLVED' | 'PARTIAL' | 'SIMPLIFIED' | 'NO_EFFECT';
    exotic: string[];
    lines: number;
  }> = [];

  for (const raw of collected) {
    if (!raw.oracle_text || raw.layout.includes('token')) continue;
    const oracleText: string = raw.oracle_text;
    const card = makeCard(raw.name, oracleText, raw.type_line);
    const actions = parseOracleActionsFromText(oracleText);
    const etb = parseOracleEtbEffects(card);
    const covered = actions.length + etb.length;
    const exotic = EXOTIC_PATTERNS.filter(([re]) => re.test(oracleText)).map(([, label]) => label);
    const oracleLines = raw.oracle_text.split('\n').length;
    let coverage: 'RESOLVED' | 'PARTIAL' | 'SIMPLIFIED' | 'NO_EFFECT';
    if (covered === 0) coverage = 'NO_EFFECT';
    else if (exotic.length > 0 || oracleLines > 4) coverage = 'SIMPLIFIED';
    else if (covered < oracleLines) coverage = 'PARTIAL';
    else coverage = 'RESOLVED';
    report.push({ name: raw.name, rarity: raw.rarity, coverage, exotic, lines: oracleLines });
  }

  const counts = report.reduce<Record<string, number>>((acc, r) => {
    acc[r.coverage] = (acc[r.coverage] ?? 0) + 1;
    return acc;
  }, {});

  const out = { set: code.toUpperCase(), total: report.length, counts, cards: report };
  writeFileSync(`artifacts/remote-set-${code}-audit.json`, JSON.stringify(out, null, 2));
  console.log(`=== Auditoria Oracle ${code.toUpperCase()} ===`);
  console.log(`Total: ${report.length} cartas`);
  for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);
  const risky = report.filter((r) => r.coverage === 'SIMPLIFIED' || r.coverage === 'NO_EFFECT');
  console.log(`\nCartas que podem simplificar (${risky.length}):`);
  for (const r of risky.slice(0, 40)) {
    console.log(`  - [${r.rarity}] ${r.name}${r.exotic.length ? ' :: ' + r.exotic.join(', ') : ''}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
