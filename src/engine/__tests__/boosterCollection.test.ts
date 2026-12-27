import { openVirtualSetBooster } from '../boosterEngine';
import { CARDS_BY_ID } from '../catalog';

async function main() {
  const setCodes = ['war', 'ori', 'zzz-unknown'];
  for (const code of setCodes) {
    const pack = await openVirtualSetBooster(code);
    if (pack.cards.length === 0) {
      throw new Error(`${code}: booster veio vazio`);
    }
    for (const card of pack.cards) {
      if (!card.localCardId || !CARDS_BY_ID.has(card.localCardId)) {
        throw new Error(
          `${code}: carta "${card.name}" não mapeia para uma carta local jogável`
        );
      }
    }
  }
  console.log(
    '✔ Booster → Coleção OK (toda carta aberta entra na coleção como scan jogável)'
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
