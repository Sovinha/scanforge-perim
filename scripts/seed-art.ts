/**
 * Fills `base/` of the picture copy with everything the site itself uses.
 * Can be stopped and run again: it only fetches what is missing.
 *   npx tsx scripts/seed-art.ts [--dry]
 */
import { artDir, downloadArt, hasArt, writeArt } from '../src/engine/artStore';
import { siteArtPaths } from '../src/engine/siteArt';

async function main() {
  const all = siteArtPaths();
  const todo: string[] = [];
  for (const p of all) if (!(await hasArt(p, ['base']))) todo.push(p);
  console.log(`${all.length} imagens do site, ${todo.length} a copiar para ${artDir()}`);
  if (process.argv.includes('--dry')) return;

  const failed: string[] = [];
  let done = 0, bytes = 0, inRow = 0;
  const worker = async () => {
    for (let p = todo.shift(); p; p = todo.shift()) {
      let res = await downloadArt(p);
      if (!res.ok && !res.gone) {
        await new Promise((r) => setTimeout(r, 2000));
        res = await downloadArt(p);
      }
      if (res.ok) {
        await writeArt('base', p, res.data);
        bytes += res.data.length;
        done += 1;
        inRow = 0;
      } else {
        failed.push(p);
        if (!res.gone && ++inRow >= 12) todo.length = 0; // Scryfall is down: stop and try another time.
      }
      if ((done + failed.length) % 200 === 0) console.log(`${done} copiadas, ${(bytes / 1048576).toFixed(0)} MB`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(`${done} copiadas (${(bytes / 1048576).toFixed(1)} MB), ${failed.length} falharam`);
  for (const p of failed.slice(0, 20)) console.log('  ', p);
  if (failed.length) process.exitCode = 1;
}

void main();
