/**
 * Type check and every engine test, side by side. Slow ones start first, so none is left alone at the end.
 *   node scripts/test-all.mjs            everything
 *   node scripts/test-all.mjs table pvp  only the files whose name has "table" or "pvp"
 * The engine is compiled once and shared: each test alone would spend more time compiling than testing.
 * JOBS=2 limits how many run together; without it the free memory decides.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { freemem } from 'node:os';
import { buildSync } from 'esbuild';

const DIR = 'src/engine/__tests__';
const SLOW = ['careerMode', 'pvpRoom', 'arenaAutomation', 'tsc', 'engineValidation', 'lesson', 'officialMtgRules', 'logAudit', 'smoke'];
const only = process.argv.slice(2);
const node = process.execPath;
const files = readdirSync(DIR).filter((f) => /\.ts$/.test(f) && (only.length === 0 || only.some((w) => f.includes(w))));
const began = Date.now();
// Inside node_modules, so the packages the tests use are found from there.
const OUT = `node_modules/.cache/test-all-${process.pid}`;
mkdirSync(OUT, { recursive: true });
process.on('exit', () => rmSync(OUT, { recursive: true, force: true }));
buildSync({
  entryPoints: files.map((f) => `${DIR}/${f}`),
  outdir: OUT,
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  packages: 'external',
  alias: { 'next/server': 'next/server.js' },
  outExtension: { '.js': '.mjs' },
  logLevel: 'error',
});
const work = files.map((f) => ({ name: f.replace(/(?:\.test)?\.ts$/, ''), args: [`${OUT}/${f.replace(/\.ts$/, '.mjs')}`] }));
if (only.length === 0) work.push({ name: 'tsc', args: ['node_modules/typescript/bin/tsc', '--noEmit', '--incremental', '--tsBuildInfoFile', 'node_modules/.cache/test-all.tsbuildinfo'] });
const rank = (w) => (SLOW.indexOf(w.name) + SLOW.length + 1) % (SLOW.length + 1);
work.sort((a, b) => rank(a) - rank(b));

const jobs = Number(process.env.JOBS) || Math.max(2, Math.min(6, Math.floor(freemem() / 350e6)));
let failed = 0;
const times = [];
const next = async () => {
  for (let job = work.shift(); job; job = work.shift()) {
    const from = Date.now();
    const { code, text } = await new Promise((done) => {
      let text = '';
      const child = spawn(node, job.args);
      child.stdout.on('data', (d) => (text += d));
      child.stderr.on('data', (d) => (text += d));
      child.on('close', (code) => done({ code, text }));
    });
    times.push([Math.round((Date.now() - from) / 1000), job.name]);
    if (code === 0) continue;
    failed += 1;
    const bad = text.split('\n').filter((l) => /✘|error|Error|expected|actual|^\s+\S/i.test(l));
    console.log(`FALHOU ${job.name} (${Math.round((Date.now() - from) / 1000)} s)\n${(bad.length > 0 ? bad : text.split('\n')).slice(0, 30).join('\n')}`);
  }
};
const all = work.length;
await Promise.all(Array.from({ length: jobs }, next));
console.log(`${failed === 0 ? '✔' : '✘'} ${all - failed} de ${all} passaram em ${Math.round((Date.now() - began) / 1000)} s (${jobs} juntos)`);
if (process.env.TIMES) console.log(times.sort((a, b) => b[0] - a[0]).slice(0, 8).map(([t, n]) => `${n} ${t} s`).join(', '));
process.exit(failed === 0 ? 0 : 1);
