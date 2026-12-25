/**
 * Syncs Magic: The Gathering expansion metadata from Scryfall API into a lightweight
 * local index (`src/data/sets.index.json`). Includes a deterministic offline fallback
 * so builds never fail when network access is unavailable.
 *
 * Run with: npx tsx scripts/sync-scryfall-sets.ts
 */
import fs from 'node:fs';
import path from 'node:path';

export interface SetIndexEntry {
  code: string;
  name: string;
  releasedAt: string;
  year: number;
  setType: string;
  cardCount: number;
  iconUri: string;
  isMainOrUb: boolean;
}

const MAIN_SET_TYPES = new Set([
  'core',
  'expansion',
  'draft_innovation',
  'masters',
  'commander',
  'starter',
]);

const UB_KEYWORDS = [
  'universes beyond',
  'lord of the rings',
  'fallout',
  'doctor who',
  'assassin',
  'warhammer',
  'final fantasy',
  'spider-man',
  'marvel',
  'jurassic',
  'transformers',
  'street fighter',
  'godzilla',
  'avatar',
];

function classifyMainOrUb(setType: string, name: string, code: string): boolean {
  const lower = name.toLowerCase();
  if (UB_KEYWORDS.some((kw) => lower.includes(kw))) return true;
  if (
    ['ltr', 'ltc', 'pip', 'who', 'acr', '40k', 'fin', 'fic', 'spm', 'rex', 'bot'].includes(
      code.toLowerCase()
    )
  ) {
    return true;
  }
  return MAIN_SET_TYPES.has(setType);
}

const FALLBACK_SETS: SetIndexEntry[] = [
  { code: 'lea', name: 'Limited Edition Alpha', releasedAt: '1993-08-05', year: 1993, setType: 'core', cardCount: 295, iconUri: '', isMainOrUb: true },
  { code: 'leb', name: 'Limited Edition Beta', releasedAt: '1993-10-04', year: 1993, setType: 'core', cardCount: 302, iconUri: '', isMainOrUb: true },
  { code: 'arn', name: 'Arabian Nights', releasedAt: '1993-12-17', year: 1993, setType: 'expansion', cardCount: 92, iconUri: '', isMainOrUb: true },
  { code: 'atq', name: 'Antiquities', releasedAt: '1994-03-04', year: 1994, setType: 'expansion', cardCount: 102, iconUri: '', isMainOrUb: true },
  { code: 'leg', name: 'Legends', releasedAt: '1994-06-10', year: 1994, setType: 'expansion', cardCount: 310, iconUri: '', isMainOrUb: true },
  { code: 'drk', name: 'The Dark', releasedAt: '1994-08-08', year: 1994, setType: 'expansion', cardCount: 119, iconUri: '', isMainOrUb: true },
  { code: 'ice', name: 'Ice Age', releasedAt: '1995-06-03', year: 1995, setType: 'expansion', cardCount: 383, iconUri: '', isMainOrUb: true },
  { code: 'mir', name: 'Mirage', releasedAt: '1996-10-08', year: 1996, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'tmp', name: 'Tempest', releasedAt: '1997-10-14', year: 1997, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'usg', name: "Urza's Saga", releasedAt: '1998-10-12', year: 1998, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'mmq', name: 'Mercadian Masques', releasedAt: '1999-10-04', year: 1999, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'inv', name: 'Invasion', releasedAt: '2000-10-02', year: 2000, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'ody', name: 'Odyssey', releasedAt: '2001-10-01', year: 2001, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'ons', name: 'Onslaught', releasedAt: '2002-10-07', year: 2002, setType: 'expansion', cardCount: 350, iconUri: '', isMainOrUb: true },
  { code: 'mrd', name: 'Mirrodin', releasedAt: '2003-10-02', year: 2003, setType: 'expansion', cardCount: 306, iconUri: '', isMainOrUb: true },
  { code: 'chk', name: 'Champions of Kamigawa', releasedAt: '2004-10-01', year: 2004, setType: 'expansion', cardCount: 307, iconUri: '', isMainOrUb: true },
  { code: 'rav', name: 'Ravnica: City of Guilds', releasedAt: '2005-10-07', year: 2005, setType: 'expansion', cardCount: 306, iconUri: '', isMainOrUb: true },
  { code: 'tsp', name: 'Time Spiral', releasedAt: '2006-10-06', year: 2006, setType: 'expansion', cardCount: 301, iconUri: '', isMainOrUb: true },
  { code: 'lrw', name: 'Lorwyn', releasedAt: '2007-10-12', year: 2007, setType: 'expansion', cardCount: 301, iconUri: '', isMainOrUb: true },
  { code: 'ala', name: 'Shards of Alara', releasedAt: '2008-10-03', year: 2008, setType: 'expansion', cardCount: 249, iconUri: '', isMainOrUb: true },
  { code: 'zen', name: 'Zendikar', releasedAt: '2009-10-02', year: 2009, setType: 'expansion', cardCount: 269, iconUri: '', isMainOrUb: true },
  { code: 'som', name: 'Scars of Mirrodin', releasedAt: '2010-10-01', year: 2010, setType: 'expansion', cardCount: 249, iconUri: '', isMainOrUb: true },
  { code: 'isd', name: 'Innistrad', releasedAt: '2011-09-30', year: 2011, setType: 'expansion', cardCount: 264, iconUri: '', isMainOrUb: true },
  { code: 'rtr', name: 'Return to Ravnica', releasedAt: '2012-10-05', year: 2012, setType: 'expansion', cardCount: 274, iconUri: '', isMainOrUb: true },
  { code: 'ths', name: 'Theros', releasedAt: '2013-09-27', year: 2013, setType: 'expansion', cardCount: 249, iconUri: '', isMainOrUb: true },
  { code: 'ktk', name: 'Khans of Tarkir', releasedAt: '2014-09-26', year: 2014, setType: 'expansion', cardCount: 269, iconUri: '', isMainOrUb: true },
  { code: 'bfz', name: 'Battle for Zendikar', releasedAt: '2015-10-02', year: 2015, setType: 'expansion', cardCount: 274, iconUri: '', isMainOrUb: true },
  { code: 'kld', name: 'Kaladesh', releasedAt: '2016-09-30', year: 2016, setType: 'expansion', cardCount: 264, iconUri: '', isMainOrUb: true },
  { code: 'akh', name: 'Amonkhet', releasedAt: '2017-04-28', year: 2017, setType: 'expansion', cardCount: 287, iconUri: '', isMainOrUb: true },
  { code: 'dom', name: 'Dominaria', releasedAt: '2018-04-27', year: 2018, setType: 'expansion', cardCount: 280, iconUri: '', isMainOrUb: true },
  { code: 'war', name: 'War of the Spark', releasedAt: '2019-05-03', year: 2019, setType: 'expansion', cardCount: 311, iconUri: '', isMainOrUb: true },
  { code: 'eld', name: 'Throne of Eldraine', releasedAt: '2019-10-04', year: 2019, setType: 'expansion', cardCount: 397, iconUri: '', isMainOrUb: true },
  { code: 'znr', name: 'Zendikar Rising', releasedAt: '2020-09-25', year: 2020, setType: 'expansion', cardCount: 391, iconUri: '', isMainOrUb: true },
  { code: 'mh2', name: 'Modern Horizons 2', releasedAt: '2021-06-18', year: 2021, setType: 'draft_innovation', cardCount: 493, iconUri: '', isMainOrUb: true },
  { code: 'neo', name: 'Kamigawa: Neon Dynasty', releasedAt: '2022-02-18', year: 2022, setType: 'expansion', cardCount: 512, iconUri: '', isMainOrUb: true },
  { code: '40k', name: 'Warhammer 40,000 Commander', releasedAt: '2022-10-07', year: 2022, setType: 'commander', cardCount: 332, iconUri: '', isMainOrUb: true },
  { code: 'ltr', name: 'The Lord of the Rings: Tales of Middle-earth', releasedAt: '2023-06-23', year: 2023, setType: 'draft_innovation', cardCount: 451, iconUri: '', isMainOrUb: true },
  { code: 'who', name: 'Doctor Who', releasedAt: '2023-10-13', year: 2023, setType: 'commander', cardCount: 620, iconUri: '', isMainOrUb: true },
  { code: 'pip', name: 'Fallout', releasedAt: '2024-03-08', year: 2024, setType: 'commander', cardCount: 340, iconUri: '', isMainOrUb: true },
  { code: 'mh3', name: 'Modern Horizons 3', releasedAt: '2024-06-14', year: 2024, setType: 'draft_innovation', cardCount: 486, iconUri: '', isMainOrUb: true },
  { code: 'acr', name: "Assassin's Creed", releasedAt: '2024-07-05', year: 2024, setType: 'draft_innovation', cardCount: 310, iconUri: '', isMainOrUb: true },
  { code: 'blb', name: 'Bloomburrow', releasedAt: '2024-08-02', year: 2024, setType: 'expansion', cardCount: 381, iconUri: '', isMainOrUb: true },
  { code: 'fdn', name: 'Foundations', releasedAt: '2024-11-15', year: 2024, setType: 'core', cardCount: 730, iconUri: '', isMainOrUb: true },
  { code: 'dft', name: 'Aetherdrift', releasedAt: '2025-02-14', year: 2025, setType: 'expansion', cardCount: 378, iconUri: '', isMainOrUb: true },
  { code: 'tdm', name: 'Tarkir: Dragonstorm', releasedAt: '2025-04-11', year: 2025, setType: 'expansion', cardCount: 385, iconUri: '', isMainOrUb: true },
  { code: 'fin', name: 'Final Fantasy', releasedAt: '2025-06-13', year: 2025, setType: 'expansion', cardCount: 512, iconUri: '', isMainOrUb: true },
  { code: 'eoe', name: 'Edge of Eternities', releasedAt: '2025-08-01', year: 2025, setType: 'expansion', cardCount: 390, iconUri: '', isMainOrUb: true },
  { code: 'spm', name: "Marvel's Spider-Man", releasedAt: '2025-09-26', year: 2025, setType: 'expansion', cardCount: 280, iconUri: '', isMainOrUb: true },
  { code: 'tla', name: 'Avatar: The Last Airbender', releasedAt: '2025-11-21', year: 2025, setType: 'expansion', cardCount: 310, iconUri: '', isMainOrUb: true },
  { code: 'ecl', name: 'Lorwyn Eclipsed', releasedAt: '2026-01-23', year: 2026, setType: 'expansion', cardCount: 300, iconUri: '', isMainOrUb: true },
];

async function main() {
  const outPath = path.resolve(process.cwd(), 'src/data/sets.index.json');
  let entries: SetIndexEntry[] = [];

  try {
    const res = await fetch('https://api.scryfall.com/sets', {
      headers: {
        'User-Agent': 'ScanForgePerim/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      throw new Error(`Scryfall HTTP ${res.status}`);
    }

    const payload = (await res.json()) as {
      data?: Array<{
        code: string;
        name: string;
        released_at?: string;
        set_type: string;
        card_count: number;
        icon_svg_uri?: string;
      }>;
    };

    const raw = payload.data ?? [];
    entries = raw
      .filter((s) => s.released_at && s.card_count > 0)
      .map((s) => {
        const releasedAt = s.released_at ?? '1993-08-05';
        const year = Number.parseInt(releasedAt.slice(0, 4), 10) || 1993;
        return {
          code: s.code.toLowerCase(),
          name: s.name,
          releasedAt,
          year,
          setType: s.set_type,
          cardCount: s.card_count,
          iconUri: s.icon_svg_uri ?? '',
          isMainOrUb: classifyMainOrUb(s.set_type, s.name, s.code),
        };
      })
      .sort((a, b) => a.releasedAt.localeCompare(b.releasedAt));

    console.log(`[sync-scryfall-sets] Synced ${entries.length} sets from Scryfall.`);
  } catch (err) {
    console.warn(
      `[sync-scryfall-sets] Offline fallback activated (${err instanceof Error ? err.message : String(err)}).`
    );
    entries = FALLBACK_SETS;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(entries, null, 2), 'utf8');
  console.log(`[sync-scryfall-sets] Wrote ${entries.length} entries to ${outPath}`);
}

main();
