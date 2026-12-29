import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { artCopyUrl, artPathOf, cleanArtPath } from '../artPath';
import { hasArt, queueArt, readArt, writeArt } from '../artStore';
import { siteArtPaths } from '../siteArt';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-art-'));
process.env.SCANFORGE_ART_DIR = dir;
process.env.SCANFORGE_ART_MAX_MB = '1';

const id = (n: number) => `ab${String(n).padStart(6, '0')}-0000-4000-8000-000000000000`;
const at = (n: number, v = 'normal') => `${v}/front/a/b/${id(n)}.jpg`;
const jpeg = (size: number) => Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(size - 2)]);

const calls: string[] = [];
let answer: () => Response | Promise<Response> = () => new Response(new Uint8Array(jpeg(1000)));
globalThis.fetch = (async (url: string) => {
  calls.push(String(url));
  return answer();
}) as typeof fetch;

async function main() {
  // Only card pictures, never another file or another server.
  assert.equal(cleanArtPath(at(1)), at(1));
  for (const bad of ['', '../.env.local', `normal/front/a/b/../../../../x/${id(1)}.jpg`, `normal/front/c/b/${id(1)}.jpg`, `${at(1)}?x`, `${at(1)}/`, at(1).replace('.jpg', '.png'), `png/front/a/b/${id(1)}.jpg`, `/${at(1)}`, `${at(1)}\n`, at(1).toUpperCase()]) {
    assert.equal(cleanArtPath(bad), null, `aceitou ${JSON.stringify(bad)}`);
    assert.equal(await readArt(bad), null);
  }
  assert.deepEqual(calls, [], 'endereço ruim não sai do servidor');
  assert.equal(artCopyUrl(`https://cards.scryfall.io/${at(1)}?1783902804`), `/art/${at(1)}`);
  for (const bad of [undefined, null, '', '/icon.svg', `https://cards.scryfall.io.evil.com/${at(1)}`, `http://cards.scryfall.io/${at(1)}`]) assert.equal(artPathOf(bad), null);
  console.log('✔ só endereços de imagem de carta');

  const both = await Promise.all([readArt(at(1)), readArt(at(1))]);
  assert.ok(both.every((b) => b?.length === 1000) && calls.length === 1, 'dois pedidos, uma busca');
  await readArt(at(1));
  assert.equal(calls.length, 1, 'a segunda vez sai do disco');
  assert.ok(await hasArt(at(1), ['extra']));

  answer = () => new Response('no', { status: 404 });
  assert.equal(await readArt(at(2)), null);
  await readArt(at(2));
  assert.equal(calls.length, 2, 'imagem que não existe não é pedida de novo');
  console.log('✔ guarda uma vez e lembra das que não existem');

  answer = () => new Response('<html>erro</html>');
  assert.equal(await readArt(at(3)), null, 'página de erro não vira imagem');
  assert.equal(await hasArt(at(3)), false);
  answer = () => new Response(new Uint8Array(jpeg(1000)));
  await readArt(at(4));
  assert.equal(calls.length, 3, 'depois de uma falha, espera antes de insistir');
  assert.equal((await readArt(at(1)))?.length, 1000, 'com o Scryfall fora, a cópia continua servindo');
  console.log('✔ Scryfall fora do ar não derruba a cópia');

  const realNow = Date.now;
  Date.now = () => realNow() + 120_000;
  await writeArt('base', at(500), jpeg(400_000));
  answer = () => new Response(new Uint8Array(jpeg(200_000)));
  for (let n = 10; n < 18; n += 1) {
    assert.ok(await readArt(at(n)));
    const when = new Date(realNow() - (100 - n) * 1000);
    fs.utimesSync(path.join(dir, 'extra', at(n)), when, when);
  }
  const files = fs.readdirSync(path.join(dir, 'extra'), { recursive: true }).map(String).filter((f) => f.endsWith('.jpg'));
  const total = files.reduce((s, f) => s + fs.statSync(path.join(dir, 'extra', f)).size, 0);
  assert.ok(total <= 1024 * 1024, `passou do limite: ${total}`);
  assert.ok(await hasArt(at(17)), 'a mais nova fica');
  assert.equal(await hasArt(at(10)), false, 'a mais antiga sai');
  assert.ok(await hasArt(at(500), ['base']), 'as do site nunca saem');
  Date.now = realNow;
  console.log('✔ limite apaga as importadas mais antigas');

  const before = calls.length;
  queueArt([`https://cards.scryfall.io/${at(30)}`]);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls.length, before, 'fora do site publicado, nada é baixado');

  const site = siteArtPaths();
  assert.ok(site.length > 1300 && site.every((p) => cleanArtPath(p)), `${site.length} imagens`);
  for (const v of ['small', 'normal', 'art_crop']) assert.ok(site.some((p) => p.startsWith(v)));
  console.log(`✔ ${site.length} imagens do próprio site na lista`);
}

main().finally(() => fs.rmSync(dir, { recursive: true, force: true })).catch((e) => { console.error(e); process.exit(1); });
