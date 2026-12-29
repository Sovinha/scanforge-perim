/**
 * How many of the most played cards are read in full, and every line that isn't.
 *   npx tsx scripts/audit-coverage.ts <cards.json> [from] [to]
 * Cards are ordered by EDHREC rank. S = spell, T = trigger or static line, A = activated ability.
 */
import { readFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { registerDynamicCards } from '../src/engine/dynamicCards';
import { getCardScripts, nameSourceAsTilde, stripReminder } from '../src/engine/cardScripts';
import { getUnsupportedAbilities, parseCardActivatedAbilities } from '../src/engine/activatedAbilities';
const [file, from = '0', to = '1500'] = process.argv.slice(2);
console.warn = () => undefined;
const recs = JSON.parse(readFileSync(file, 'utf8')).filter((r: any) => r.edhrec_rank).sort((a: any, b: any) => a.edhrec_rank - b.edhrec_rank).slice(+from, +to)
  .map((r: any) => compileScryfallCard({ ...r, image_uris: r.image_uris ?? (r.card_faces?.[0]?.image_uris ? undefined : { normal: 'x' }) })).filter(Boolean);
registerDynamicCards(recs, false);
let bad = 0; const lines: string[] = [];
for (const { card, oracleText } of recs) {
  const s = getCardScripts(card);
  const out: string[] = [];
  if ((card.type === 'INSTANT' || card.type === 'SORCERY') && !s.spell) out.push('S ' + nameSourceAsTilde(card, stripReminder(oracleText)).replace(/\n/g, ' / '));
  s.unread.forEach((u) => out.push('T ' + u));
  getUnsupportedAbilities(card).forEach((u) => out.push(`A ${u.cost}: ${nameSourceAsTilde(card, u.text)}`));
  if (out.length) { bad++; out.forEach((l) => lines.push(`${card.name.slice(0, 28)} | ${l.slice(0, 330)}`)); }
}
console.log(`${recs.length - bad}/${recs.length} sem nada por ler`);
console.log(lines.join('\n'));
