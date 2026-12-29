import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ART_ORIGIN, artPathOf, cleanArtPath } from './artPath';

/**
 * Copy of the card pictures on the server's disk.
 * - `base/`: pictures the site itself uses, written by `scripts/seed-art.ts`; never erased.
 * - `extra/`: cards players imported or opened; the oldest leave when the limit is reached.
 * It lives outside the accounts folder, which is backed up every day.
 */
export const artDir = (): string => process.env.SCANFORGE_ART_DIR || path.join(process.cwd(), '.art');
const maxExtraBytes = (): number => Number(process.env.SCANFORGE_ART_MAX_MB || 3000) * 1024 * 1024;

const MAX_FILE = 3 * 1024 * 1024;
const TIMEOUT_MS = 8000;
/** After Scryfall fails to answer, wait before asking again. */
const REST_MS = 60_000;
const MISSING_MS = 10 * 60_000;
const MAX_DOWNLOADS = 4;
const MAX_QUEUE = 1500;

type Download = { ok: true; data: Buffer } | { ok: false; gone: boolean };

interface State {
  missing: Map<string, number>;
  restUntil: number;
  running: Map<string, Promise<Buffer | null>>;
  queue: Set<string>;
  workers: number;
  /** Bytes in `extra/`; unknown until first needed. */
  size: Promise<number> | null;
  cleaning: Promise<void> | null;
}
const g = globalThis as unknown as { __artStore?: State };
const state: State = (g.__artStore ??= {
  missing: new Map(), restUntil: 0, running: new Map(), queue: new Set(), workers: 0, size: null, cleaning: null,
});

/** One picture from Scryfall. `gone` means it answered that the picture does not exist. */
export async function downloadArt(artPath: string): Promise<Download> {
  try {
    const res = await fetch(ART_ORIGIN + artPath, {
      headers: { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'image/jpeg' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, gone: res.status === 404 };
    if (Number(res.headers.get('content-length') ?? 0) > MAX_FILE) return { ok: false, gone: true };
    const data = Buffer.from(await res.arrayBuffer());
    // An error page served as 200 must not enter the copy.
    if (data.length > MAX_FILE || data[0] !== 0xff || data[1] !== 0xd8) return { ok: false, gone: false };
    return { ok: true, data };
  } catch {
    return { ok: false, gone: false };
  }
}

/** Writes beside and renames, so nobody reads half a picture. */
export async function writeArt(area: 'base' | 'extra', artPath: string, data: Buffer): Promise<void> {
  const file = path.join(artDir(), area, artPath);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    await fs.writeFile(tmp, data);
    await fs.rename(tmp, file);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
}

export async function hasArt(artPath: string, areas: readonly string[] = ['base', 'extra']): Promise<boolean> {
  for (const area of areas) {
    if (await fs.stat(path.join(artDir(), area, artPath)).then((s) => s.size > 0, () => false)) return true;
  }
  return false;
}

async function readLocal(artPath: string): Promise<Buffer | null> {
  for (const area of ['base', 'extra']) {
    const data = await fs.readFile(path.join(artDir(), area, artPath)).catch(() => null);
    if (data?.length) return data;
  }
  return null;
}

async function listExtra(): Promise<{ file: string; size: number; time: number }[]> {
  const root = path.join(artDir(), 'extra');
  const names = await fs.readdir(root, { recursive: true }).catch(() => [] as string[]);
  const out: { file: string; size: number; time: number }[] = [];
  for (const name of names) {
    if (!/\.(jpg|tmp)$/.test(name)) continue;
    const file = path.join(root, name);
    const s = await fs.stat(file).catch(() => null);
    if (s?.isFile()) out.push({ file, size: s.size, time: s.mtimeMs });
  }
  return out;
}

const extraSize = (): Promise<number> =>
  (state.size ??= listExtra().then((all) => all.reduce((n, f) => n + f.size, 0)));

/** Erases the oldest imported pictures until the copy is 10% below the limit. */
async function clean(): Promise<void> {
  const all = (await listExtra()).sort((a, b) => a.time - b.time);
  let size = all.reduce((n, f) => n + f.size, 0);
  const goal = maxExtraBytes() * 0.9;
  for (const f of all) {
    if (size <= goal) break;
    await fs.rm(f.file, { force: true }).then(() => { size -= f.size; }, () => {});
  }
  state.size = Promise.resolve(size);
}

async function keep(artPath: string, data: Buffer): Promise<void> {
  const before = await extraSize();
  await writeArt('extra', artPath, data);
  // `before` may be stale after another write, so add to the current figure.
  const now = (state.size ?? Promise.resolve(before)).then((n) => n + data.length);
  state.size = now;
  if ((await now) > maxExtraBytes()) {
    state.cleaning ??= clean().finally(() => { state.cleaning = null; });
    await state.cleaning;
  }
}

function fetchAndKeep(artPath: string): Promise<Buffer | null> {
  const running = state.running.get(artPath);
  if (running) return running;
  const job = (async () => {
    const res = await downloadArt(artPath);
    if (!res.ok) {
      if (res.gone) {
        if (state.missing.size > 5000) state.missing.clear();
        state.missing.set(artPath, Date.now() + MISSING_MS);
      } else state.restUntil = Date.now() + REST_MS;
      return null;
    }
    // A full disk must not stop the picture from being shown.
    await keep(artPath, res.data).catch(() => {});
    return res.data;
  })().finally(() => state.running.delete(artPath));
  state.running.set(artPath, job);
  return job;
}

/** The picture from the copy, or from Scryfall when the copy lacks it. */
export async function readArt(rawPath: string): Promise<Buffer | null> {
  const artPath = cleanArtPath(rawPath);
  if (!artPath) return null;
  const local = await readLocal(artPath);
  if (local) return local;
  const running = state.running.get(artPath);
  if (running) return running;
  if (Date.now() < state.restUntil || (state.missing.get(artPath) ?? 0) > Date.now()) return null;
  if (state.running.size >= MAX_DOWNLOADS) return null;
  return fetchAndKeep(artPath);
}

async function work(): Promise<void> {
  while (state.queue.size) {
    if (Date.now() < state.restUntil) {
      state.queue.clear();
      return;
    }
    const next = state.queue.values().next().value as string;
    state.queue.delete(next);
    if ((state.missing.get(next) ?? 0) > Date.now() || (await hasArt(next))) continue;
    await fetchAndKeep(next);
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** Copies pictures in the background, one at a time, without holding the request. */
export function queueArt(urls: Iterable<string | undefined | null>): void {
  // Tests and scripts resolve cards too; only the site keeps copies.
  if (process.env.NODE_ENV !== 'production') return;
  for (const url of urls) {
    if (state.queue.size >= MAX_QUEUE) break;
    const p = artPathOf(url);
    if (p) state.queue.add(p);
  }
  if (state.workers > 0 || !state.queue.size) return;
  state.workers += 1;
  void work().catch(() => {}).finally(() => { state.workers -= 1; });
}
