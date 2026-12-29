/**
 * Shows what the engine understood of each named card.
 *   npx tsx scripts/read-card.ts <cards.json> "Krenko, Mob Boss" "Swan Song"
 */
import { readFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { registerDynamicCards } from '../src/engine/dynamicCards';
import { getCardScripts } from '../src/engine/cardScripts';
import { parseCardActivatedAbilities, getZoneAbilities, getUnsupportedAbilities } from '../src/engine/activatedAbilities';
const raws = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const n of process.argv.slice(3)) {
  const raw = raws.find((x: any) => x.name === n || x.name.startsWith(`${n} // `));
  if (!raw) {
    console.log('==', n, 'não está na lista');
    continue;
  }
  const r = compileScryfallCard({ ...raw, image_uris: raw.image_uris ?? (raw.card_faces?.[0]?.image_uris ? undefined : { normal: 'x' }) } as any)!;
  registerDynamicCards([r], false);
  const s = getCardScripts(r.card);
  console.log('==', n, JSON.stringify({ spell: s.spell, trig: s.triggers.map((t) => ({ e: t.events, o: t.script?.ops, c: t.condition })), statics: s.statics, ew: s.entersWith, k: s.kicker, cc: s.castCost, unread: s.unread, rest: s.rest }).slice(0, 1200));
  console.log('  act', JSON.stringify(parseCardActivatedAbilities(r.card).map((a) => [a.costText, a.effectKind, a.script?.ops])).slice(0, 500), 'zone', JSON.stringify(getZoneAbilities(r.card).map((a) => [a.costText, a.script?.ops])).slice(0, 400), 'no', JSON.stringify(getUnsupportedAbilities(r.card)));
}
