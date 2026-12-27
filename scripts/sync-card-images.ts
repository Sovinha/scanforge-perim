/**
 * Fetches direct `cards.scryfall.io` CDN URLs + official set/version/oracle metadata
 * for all 152 official cards and character portraits via Scryfall's bulk `/cards/collection`
 * endpoint (only 3 requests total, zero rate-limit issues).
 */
import fs from 'fs';
import path from 'path';
import { SCRYFALL_EXACT_NAME_BY_ID } from '../src/engine/scryfallArt';

const PORTRAIT_NAMES = [
  'Jace, the Mind Sculptor',
  'Chandra, Torch of Defiance',
  'Liliana, Dreadhorde General',
  'Gideon Blackblade',
  'Nissa, Who Shakes the World',
  'Elspeth Resplendent',
  'Nicol Bolas, Dragon-God',
  'Urza, Lord High Artificer',
  'Mishra, Claimed by Gix',
  'Teferi, Hero of Dominaria',
  'Ugin, the Spirit Dragon',
  'Ajani, the Greathearted',
  'Sorin, Imperious Bloodlord',
  'Kaya, Orzhov Usurper',
  'Karn, the Great Creator',
  'Vraska, Golgari Queen',
  'Garruk, Cursed Huntsman',
  'Tamiyo, Collector of Tales',
  'Dovin, Hand of Control',
  'Domri, Anarch of Bolas',
  'Tezzeret, Master of the Bridge',
  'Elesh Norn, Mother of Machines',
  'Sheoldred, the Apocalypse',
  'Atraxa, Grand Unifier',
  'Emrakul, the Aeons Torn',
  'Yawgmoth, Thran Physician',
  'Gerrard, Weatherlight Hero',
  'Squee, the Immortal',
  'Fblthp, the Lost',
  'Kiora, Behemoth Beckoner',
  'Niv-Mizzet, Parun',
  'Aurelia, Exemplar of Justice',
  'Teysa Karlov',
  'Rakdos, the Showstopper',
  'Ral, Izzet Viceroy',
  'Bolas\'s Citadel',
];

export interface CardImageManifestEntry {
  exactName: string;
  /** Canonical Scryfall identifiers (single source of truth for card data). */
  oracleId?: string;
  scryfallId?: string;
  manaCost?: string;
  cmc?: number;
  colors?: string[];
  colorIdentity?: string[];
  rarity?: string;
  power?: string;
  toughness?: string;
  small: string;
  normal: string;
  artCrop: string;
  set: string;
  setName: string;
  collectorNumber: string;
  typeLine: string;
  oracleText: string;
}

interface ScryfallCardObj {
  id?: string;
  oracle_id?: string;
  name: string;
  set?: string;
  set_name?: string;
  collector_number?: string;
  type_line?: string;
  oracle_text?: string;
  mana_cost?: string;
  cmc?: number;
  colors?: string[];
  color_identity?: string[];
  rarity?: string;
  power?: string;
  toughness?: string;
  image_uris?: {
    small?: string;
    normal?: string;
    art_crop?: string;
  };
  card_faces?: Array<{
    mana_cost?: string;
    oracle_text?: string;
    power?: string;
    toughness?: string;
    image_uris?: {
      small?: string;
      normal?: string;
      art_crop?: string;
    };
  }>;
}

async function fetchBatch(names: string[]): Promise<ScryfallCardObj[]> {
  const res = await fetch('https://api.scryfall.com/cards/collection', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'ScanForgePerim/1.0',
    },
    body: JSON.stringify({
      identifiers: names.map((name) => ({ name })),
    }),
  });
  if (!res.ok) {
    throw new Error(`Scryfall /cards/collection failed: ${res.status}`);
  }
  const json = (await res.json()) as { data?: ScryfallCardObj[] };
  return json.data ?? [];
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const uniqueNames = Array.from(
    new Set([...Object.values(SCRYFALL_EXACT_NAME_BY_ID), ...PORTRAIT_NAMES])
  );
  console.log(`Fetching direct cards.scryfall.io URLs for ${uniqueNames.length} unique cards...`);

  const byExactName: Record<string, CardImageManifestEntry> = {};

  for (let i = 0; i < uniqueNames.length; i += 70) {
    const slice = uniqueNames.slice(i, i + 70);
    const cards = await fetchBatch(slice);
    for (const c of cards) {
      const uris = c.image_uris ?? c.card_faces?.[0]?.image_uris;
      if (!uris?.normal) continue;
      const entry: CardImageManifestEntry = {
        exactName: c.name,
        oracleId: c.oracle_id,
        scryfallId: c.id,
        manaCost: c.mana_cost ?? c.card_faces?.[0]?.mana_cost ?? '',
        cmc: typeof c.cmc === 'number' ? c.cmc : 0,
        colors: c.colors ?? [],
        colorIdentity: c.color_identity ?? [],
        rarity: c.rarity ?? 'common',
        power: c.power ?? c.card_faces?.[0]?.power,
        toughness: c.toughness ?? c.card_faces?.[0]?.toughness,
        small: uris.small ?? uris.normal,
        normal: uris.normal,
        artCrop: uris.art_crop ?? uris.normal,
        set: (c.set ?? '').toUpperCase(),
        setName: c.set_name ?? '',
        collectorNumber: c.collector_number ?? '',
        typeLine: c.type_line ?? '',
        oracleText:
          c.oracle_text ??
          c.card_faces?.map((f) => f.oracle_text ?? '').join('\n//\n') ??
          '',
      };
      byExactName[c.name.toLowerCase()] = entry;
      // Also index front face name for DFC / Adventure cards (e.g. "Murderous Rider // Swift End")
      if (c.name.includes(' // ')) {
        const front = c.name.split(' // ')[0].trim().toLowerCase();
        byExactName[front] = entry;
      }
    }
    await sleep(150);
  }

  const byCardId: Record<string, CardImageManifestEntry> = {};
  let missing = 0;
  for (const [cardId, exactName] of Object.entries(SCRYFALL_EXACT_NAME_BY_ID)) {
    const found = byExactName[exactName.toLowerCase()];
    if (found) {
      byCardId[cardId] = found;
    } else {
      missing += 1;
      console.warn(`Missing manifest for ${cardId} (${exactName})`);
    }
  }

  const outPath = path.join(process.cwd(), 'src', 'data', 'cardImageManifest.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify({ byCardId, byExactName }, null, 2),
    'utf8'
  );
  console.log(
    `✔ Manifest saved: ${Object.keys(byCardId).length} cardIds, ${Object.keys(byExactName).length} exactNames (missing=${missing})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
