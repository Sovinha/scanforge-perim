/**
 * The five official Commander precons a Commander career may start with: their lists, every card the site
 * doesn't ship with, and the cards that stand in for the ones the engine doesn't play whole yet.
 * Run it again when a list is added. What is complete is decided by the game itself, at the table.
 *
 * Run with: npx tsx scripts/sync-precons.ts <oracle-cards.json>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { getExactCardName } from '../src/engine/banlist';
import { portugueseOf } from '../src/engine/cardsPt';
import { ALL_CARDS, CARDS_BY_ID } from '../src/engine/catalog';
import { getRivalOnlyCards, registerDynamicCards } from '../src/engine/dynamicCards';
import { isCardComplete } from '../src/engine/cardIntake';
import { fitsCommander, isLegalCommanderCard } from '../src/engine/formats';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';

/** What takes the place of an unfinished card, in the spirit of the deck, the first choices first. */
const DECKS: Record<string, { file: string; spare: string[] }> = {
  THOPTERS: {
    file: 'KeenEngineering_FDC',
    spare: ['Solemn Simulacrum', 'Trinket Mage', 'Treasure Mage', 'Burnished Hart', 'Wurmcoil Engine', 'Thran Dynamo', 'Worn Powerstone', "Pilgrim's Eye", 'Filigree Familiar', 'Etched Champion', 'Sculpting Steel', 'Cloud Key', 'Junk Diver', 'Steel Wall', 'Vedalken Engineer'],
  },
  QUANDRIX: {
    file: 'QuandrixUnlimited_SOC',
    spare: ['Growth Spiral', 'Simic Signet', 'Cultivate', "Kodama's Reach", 'Genesis Hydra', 'Hydra Broodmaster', 'Vastwood Hydra', 'Mistcutter Hydra', 'Hooded Hydra', 'Walking Ballista', 'Eternal Witness', 'Coiling Oracle', 'Mulldrifter', "Blue Sun's Zenith", 'Mind Spring', 'Talisman of Curiosity', 'Farseek', 'Rampant Growth', 'Counterspell', 'Solemn Simulacrum', 'Krosan Grip', 'Heroic Intervention', 'Genesis Wave', 'Wood Elves'],
  },
  LOREHOLD: {
    file: 'LoreholdSpirit_SOC',
    spare: ['Lightning Helix', 'Boros Charm', 'Boros Signet', 'Talisman of Conviction', 'Lorehold Command', 'Reconstruct History', 'Restoration Angel', 'Reveillark', 'Wrath of God', 'Generous Gift', 'Blade Splicer', 'Wall of Omens', 'Spirited Companion', 'Inspiring Overseer', 'Spectral Procession', 'Solemn Simulacrum', 'Burnished Hart', 'Angel of Invention', 'Serra Angel', 'Day of Judgment', 'Lightning Greaves', 'Swiftfoot Boots', 'Cathartic Reunion', 'Thrill of Possibility', 'Big Score', 'Unexpected Windfall', 'Captain of the Watch', 'Charming Prince', 'Chaos Warp', 'Lightning Bolt', 'Sacred Foundry'],
  },
  ELEMENTALS: {
    file: 'DanceOfTheElements_ECC',
    spare: ['Cloudthresher', 'Aethersnipe', 'Cloudkin Seer', 'Coiling Oracle', 'Eternal Witness', 'Wood Elves', 'Farhaven Elf', 'Solemn Simulacrum', 'Spitebellows', 'Walker of the Grove', 'Farseek', 'Rampant Growth', 'Beast Within', 'Thragtusk', 'Glarewielder', 'Acidic Slime', 'Flametongue Kavu', 'Beast Whisperer', 'Growth Spiral', 'Wispmare'],
  },
  MULTIVERSE: {
    file: 'MultiverseReforged_FRC',
    spare: ['Talisman of Hierarchy', 'Talisman of Conviction', 'Orzhov Signet', 'Boros Signet', 'Grave Titan', 'Sun Titan', 'Inferno Titan', 'Massacre Wurm', 'Baneslayer Angel', 'Angel of Despair', 'Bogardan Hellkite', 'Frost Titan', 'Sheoldred, Whispering One', 'Spectral Procession', 'Young Pyromancer', 'Talrand, Sky Summoner', 'Counterspell', 'Preordain', 'Ponder', 'Mortify', 'Utter End', 'Anguished Unmaking', 'Vindicate', 'Wurmcoil Engine', 'Angel of Invention', 'Solemn Simulacrum', 'Lightning Helix', 'Serra Angel', 'Consider', 'Terminate', 'Mulldrifter', 'Raise the Alarm'],
  },
};
type Listed = { name: string; count: number };
interface Precon { commander: Listed[]; mainBoard: Listed[] }

async function main() {
  const raws = (JSON.parse(readFileSync(process.argv[2], 'utf8')) as Array<ScryfallCardRaw & { layout?: string }>).filter((r) => !['art_series', 'token', 'double_faced_token', 'emblem', 'front_card'].includes(r.layout ?? ''));
  const front = (n: string) => n.split(' // ')[0];
  const byName = new Map(raws.map((r) => [front(r.name), r]));
  // Whatever already ships with the site isn't stored twice.
  const ours = new Map(ALL_CARDS.map((c) => [front(getExactCardName(c.id)), c.id]));
  const rivals = new Map(getRivalOnlyCards().map((r) => [front(r.exactName), r]));
  const records = new Map<string, unknown>();
  const idOf = (name: string): string => {
    const key = front(name);
    const known = ours.get(key);
    if (known) return known;
    const raw = byName.get(key);
    const record = raw && compileScryfallCard({ ...raw, pt: portugueseOf(raw.name) });
    if (!record) throw new Error(`Não encontrada: ${name}`);
    registerDynamicCards([record], false);
    records.set(record.card.id, rivals.get(key) ?? record);
    return record.card.id;
  };
  const decks: Record<string, unknown> = {};
  for (const [id, { file, spare }] of Object.entries(DECKS)) {
    const res = await fetch(`https://mtgjson.com/api/v5/decks/${file}.json`, { headers: { 'User-Agent': 'card-sync/1.0' } });
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    const { data } = (await res.json()) as { data: Precon };
    const commander = idOf(data.commander[0].name);
    const cards = new Map<string, number>();
    for (const c of data.mainBoard) cards.set(idOf(c.name), (cards.get(idOf(c.name)) ?? 0) + c.count);
    const total = [...cards.values()].reduce((a, b) => a + b, 0);
    if (total !== 99 || !isLegalCommanderCard(commander)) throw new Error(`${id}: ${total} cartas, comandante ${commander}`);
    const missing = [...cards.keys()].filter((c) => !isCardComplete(CARDS_BY_ID.get(c)!));
    const spares = spare.map(idOf).filter((c) => {
      const ok = !cards.has(c) && fitsCommander(c, commander) && isCardComplete(CARDS_BY_ID.get(c)!);
      if (!ok) { console.log(`  ${id}: ${c} não serve de reserva`); records.delete(cards.has(c) ? '' : c); }
      return ok;
    });
    console.log(`${id}: ${missing.length} cartas por completar, ${spares.length} reservas${isCardComplete(CARDS_BY_ID.get(commander)!) ? '' : ' — COMANDANTE INCOMPLETO'}`);
    console.log(`   ${missing.map((c) => getExactCardName(c)).join('; ')}`);
    decks[id] = { commander, cards: [...cards], spares };
  }
  const used = new Set(Object.values(decks).flatMap((d) => { const x = d as { commander: string; cards: Array<[string, number]>; spares: string[] }; return [x.commander, ...x.cards.map(([c]) => c), ...x.spares]; }));
  const kept = [...records].filter(([id]) => used.has(id)).map(([, r]) => r);
  writeFileSync(new URL('../src/data/careerPrecons.json', import.meta.url), `${JSON.stringify({ decks, records: kept })}\n`);
  console.log(`${kept.length} cartas gravadas`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
