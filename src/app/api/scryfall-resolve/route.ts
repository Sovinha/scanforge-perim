import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { convertBrlToGold } from '@/engine/economy';
import type { DynamicMtgCardRecord } from '@/engine/dynamicCards';
import type { CardDef, CardType, ManaColor } from '@/engine/types';

interface ScryfallCardRaw {
  name: string;
  flavor_name?: string;
  mana_cost?: string;
  cmc?: number;
  type_line?: string;
  oracle_text?: string;
  colors?: string[];
  color_identity?: string[];
  produced_mana?: string[];
  power?: string;
  toughness?: string;
  loyalty?: string;
  keywords?: string[];
  rarity?: string;
  set?: string;
  collector_number?: string;
  prices?: { usd?: string | null };
  image_uris?: {
    small?: string;
    normal?: string;
    art_crop?: string;
  };
  card_faces?: Array<{
    name?: string;
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
    power?: string;
    toughness?: string;
    loyalty?: string;
    image_uris?: {
      small?: string;
      normal?: string;
      art_crop?: string;
    };
  }>;
}

const g = globalThis as unknown as {
  __scryfallResolveCache?: Map<string, DynamicMtgCardRecord>;
};
if (!g.__scryfallResolveCache) {
  g.__scryfallResolveCache = new Map<string, DynamicMtgCardRecord>();
}
const CACHE = g.__scryfallResolveCache;

function slugifyCardId(name: string): string {
  return (
    'sf_' +
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
  );
}

function parseStat(val?: string): number | undefined {
  if (!val) return undefined;
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) ? n : 1;
}

function mapRarity(r?: string): CardDef['tierCap'] {
  const low = (r ?? '').toLowerCase();
  if (low === 'mythic') return 'MYTHIC';
  if (low === 'rare') return 'RARE';
  if (low === 'uncommon') return 'UNCOMMON';
  return 'COMMON';
}

function mapCardType(typeLine: string): CardType {
  const t = typeLine.toLowerCase();
  if (t.includes('land')) return 'LAND';
  if (t.includes('creature')) return 'CREATURE';
  if (t.includes('planeswalker')) return 'CREATURE'; // Planeswalker runtime handled via keyword 'Planeswalker'
  if (t.includes('instant')) return 'INSTANT';
  if (t.includes('sorcery')) return 'SORCERY';
  if (t.includes('artifact')) return 'ARTIFACT';
  return 'ENCHANTMENT';
}

function inferRulesIdFromOracle(
  type: CardType,
  typeLine: string,
  oracleText: string,
  producedMana: string[],
  colors: ManaColor[]
): string {
  const o = oracleText.toLowerCase();
  const tl = typeLine.toLowerCase();

  if (type === 'LAND') {
    if (producedMana.length >= 2 || o.includes('mana of any color') || o.includes('any one color')) {
      return 'TAP_ADD_ANY_COLOR';
    }
    if (producedMana.includes('W') || tl.includes('plains')) return 'LAND_ADD_W';
    if (producedMana.includes('U') || tl.includes('island')) return 'LAND_ADD_U';
    if (producedMana.includes('B') || tl.includes('swamp')) return 'LAND_ADD_B';
    if (producedMana.includes('R') || tl.includes('mountain')) return 'LAND_ADD_R';
    if (producedMana.includes('G') || tl.includes('forest')) return 'LAND_ADD_G';
    return 'TAP_ADD_ANY_COLOR';
  }

  if (type === 'INSTANT' || type === 'SORCERY') {
    if (o.includes('counter target')) return 'COUNTER_TARGET_SPELL';
    if (o.includes('destroy all creatures') || o.includes('exile all creatures')) {
      return 'VANILLA_KEYWORDS';
    }
    // "Target opponent exiles a creature they control and their graveyard" (Strategic Betrayal)
    if (/exiles? a creature they control|and their graveyard/i.test(o)) {
      return 'VANILLA_KEYWORDS';
    }
    if (o.includes('destroy target artifact') && /deals?\s+3\s+damage/i.test(o)) {
      return 'DAMAGE_3_CREATURE_OR_ARTIFACT';
    }
    // Single-target exile removal only; blink ("exile target creature you control, then return")
    // falls through to the universal Oracle engine (BLINK_CREATURE).
    if (
      o.includes('exile target creature') &&
      !o.includes('you control') &&
      !o.includes('then return') &&
      !o.includes('from a graveyard')
    ) {
      return 'EXILE_CREATURE_GAIN_POWER_LIFE';
    }
    if (o.includes('destroy target creature')) {
      return 'DESTROY_TARGET_CREATURE';
    }
    // Only use the fixed 3-damage legacy handler for exact 3-damage spells;
    // other amounts are resolved with their exact Oracle damage by the universal engine.
    if (
      /deals?\s+3\s+damage/i.test(o) &&
      /any target|target creature|target player|target opponent/i.test(o)
    ) {
      return 'DEAL_3_ANY_TARGET';
    }
    if (o.includes('search your library for') && o.includes('land')) {
      return 'SEARCH_TWO_BASIC_LANDS';
    }
    if (o.includes('reveals their hand') || o.includes('discards')) {
      return 'DURESS_DISCARD_NONCREATURE';
    }
    if (/draw\s+(?:three|3)\s+cards?[\s\S]*?put\s+(?:two|2)/i.test(o)) {
      return 'DRAW_3_PUT_2_TOP';
    }
    return 'VANILLA_KEYWORDS';
  }

  if (type === 'ARTIFACT') {
    if (o.includes('add {c}{c}')) return 'TAP_ADD_CC';
    if (o.includes('add one mana of any color') || o.includes('{t}: add')) {
      return 'TAP_ADD_ANY_COLOR';
    }
    return 'VANILLA_KEYWORDS';
  }

  if (type === 'CREATURE') {
    if (o.includes('when') && o.includes('enters') && o.includes('destroy target creature')) {
      return 'DESTROY_TARGET_CREATURE';
    }
    // ETB removal only (never blink "exile target creature you control, then return...")
    if (
      o.includes('when') &&
      o.includes('enters') &&
      o.includes('exile target') &&
      !o.includes('you control') &&
      !o.includes('then return')
    ) {
      return 'EXILE_CREATURE_GAIN_POWER_LIFE';
    }
    // Snapcaster-style ETB flashback only when the oracle actually mentions flashback
    if (o.includes('when') && o.includes('enters') && o.includes('flashback')) {
      return 'ETB_GRANT_FLASHBACK_GRAVEYARD';
    }
    // Other ETB triggers (e.g. "When this creature enters, draw a card.") are resolved
    // by the universal Oracle engine (parseOracleEtbEffects) without a legacy rulesId.
    return 'VANILLA_KEYWORDS';
  }

  return 'VANILLA_KEYWORDS';
}

function compileScryfallCard(raw: ScryfallCardRaw): DynamicMtgCardRecord | null {
  const face = raw.card_faces?.[0];
  const uris = raw.image_uris ?? face?.image_uris;
  if (!uris?.normal) return null;

  const typeLine = raw.type_line ?? face?.type_line ?? '';
  // Use the FRONT face type_line for DFCs (e.g. Treasure Map // Treasure Cove is Artifact // Land, front is Artifact)
  const frontTypeLine = face?.type_line ?? raw.type_line ?? '';
  const oracleText =
    raw.oracle_text ??
    raw.card_faces?.map((f) => f.oracle_text ?? '').join('\n//\n') ??
    '';
  const manaCost = raw.mana_cost ?? face?.mana_cost ?? '';
  const type = mapCardType(frontTypeLine);
  // In Scryfall, lands ALWAYS have raw.colors = [] (truthy empty array!), so use produced_mana / color_identity
  const rawColors =
    type === 'LAND'
      ? (raw.produced_mana && raw.produced_mana.length > 0
          ? raw.produced_mana
          : raw.color_identity ?? [])
      : (raw.colors && raw.colors.length > 0
          ? raw.colors
          : raw.color_identity ?? []);
  const colors: ManaColor[] = Array.from(
    new Set(
      rawColors.filter(
        (c): c is ManaColor => c === 'W' || c === 'U' || c === 'B' || c === 'R' || c === 'G'
      )
    )
  );
  if (colors.length === 0) colors.push('C');

  const keywords = new Set<string>(raw.keywords ?? []);
  if (typeLine.toLowerCase().includes('planeswalker')) {
    keywords.add('Planeswalker');
  }
  if (typeLine.toLowerCase().includes('artifact')) {
    keywords.add('Artifact');
  }

  const usd = Number.parseFloat(raw.prices?.usd ?? '0');
  const realBrlRef = Number.isFinite(usd) && usd > 0 ? Math.max(1, Math.round(usd * 5.6)) : 4;
  const goldPrice = convertBrlToGold(realBrlRef);
  const power =
    type === 'CREATURE'
      ? parseStat(raw.power ?? face?.power) ?? (typeLine.toLowerCase().includes('planeswalker') ? 0 : 2)
      : undefined;
  const toughness =
    type === 'CREATURE'
      ? parseStat(raw.toughness ?? face?.toughness) ?? (typeLine.toLowerCase().includes('planeswalker') ? 4 : 2)
      : undefined;

  const card: CardDef = {
    id: slugifyCardId(raw.name),
    name: raw.name,
    colors,
    manaCost,
    cmc: Math.max(0, Math.round(raw.cmc ?? 0)),
    type,
    power,
    toughness,
    keywords: Array.from(keywords),
    rulesId: inferRulesIdFromOracle(
      type,
      typeLine,
      oracleText,
      raw.produced_mana ?? [],
      colors
    ),
    realBrlRef,
    goldPrice,
    tierCap: mapRarity(raw.rarity),
    regionTag: (raw.set ?? 'MTG').toUpperCase(),
  };

  return {
    card,
    exactName: raw.name,
    imageSmall: uris.small ?? uris.normal,
    imageNormal: uris.normal,
    imageArtCrop: uris.art_crop ?? uris.normal,
    setCode: (raw.set ?? 'MTG').toUpperCase(),
    collectorNumber: raw.collector_number ?? '',
    oracleText,
    typeLine,
    startingLoyalty: parseStat(raw.loyalty ?? face?.loyalty),
    aliases: Array.from(
      new Set(
        [
          raw.name,
          raw.flavor_name,
          raw.name.includes(' // ') ? raw.name.split(' // ')[0].trim() : undefined,
        ].filter((s): s is string => Boolean(s))
      )
    ),
  };
}

async function resolveFallbackSingleCard(
  requestedName: string
): Promise<DynamicMtgCardRecord | null> {
  const headers = {
    'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
  };

  // Tier 2: Scryfall fuzzy named lookup (handles typos, DFC front faces, punctuation)
  try {
    const res = await fetch(
      `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(requestedName)}`,
      { headers }
    );
    if (res.ok) {
      const raw = (await res.json()) as ScryfallCardRaw;
      const compiled = compileScryfallCard(raw);
      if (compiled) {
        compiled.aliases = Array.from(new Set([...(compiled.aliases ?? []), requestedName]));
        return compiled;
      }
    }
  } catch {
    // continue to Tier 3
  }

  // Tier 3: Scryfall search including extras & flavor_name (UB / Through the Omenpaths / Arena)
  try {
    const q = `("${requestedName.replace(/"/g, '')}" OR flavor:"${requestedName.replace(/"/g, '')}") include:extras`;
    const res = await fetch(
      `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}`,
      { headers }
    );
    if (res.ok) {
      const json = (await res.json()) as { data?: ScryfallCardRaw[] };
      const first = json.data?.[0];
      if (first) {
        const compiled = compileScryfallCard(first);
        if (compiled) {
          compiled.aliases = Array.from(new Set([...(compiled.aliases ?? []), requestedName]));
          return compiled;
        }
      }
    }
  } catch {
    // give up gracefully
  }

  return null;
}

/**
 * Resolves ANY list of real MTG card names via Scryfall `/cards/collection`
 * into playable ScanForge `CardDef` records + direct `cards.scryfall.io` CDN images!
 */
export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'scryfall-resolve', 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas resoluções seguidas. Aguarde um momento.' },
      { status: 429 }
    );
  }

  let body: { names?: string[] };
  try {
    body = (await req.json()) as { names?: string[] };
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const rawNames = Array.isArray(body.names) ? body.names : [];
  const uniqueNames = Array.from(
    new Set(
      rawNames
        .map((n) => String(n ?? '').trim())
        .filter((n) => n.length >= 2 && n.length <= 120)
    )
  ).slice(0, 100);

  if (uniqueNames.length === 0) {
    return NextResponse.json({ resolved: [], notFound: [] });
  }

  const resolved: DynamicMtgCardRecord[] = [];
  const toFetch: string[] = [];

  for (const name of uniqueNames) {
    const cached = CACHE.get(name.toLowerCase());
    if (cached) {
      resolved.push(cached);
    } else {
      toFetch.push(name);
    }
  }

  const notFound: string[] = [];

  for (let i = 0; i < toFetch.length; i += 70) {
    const batch = toFetch.slice(i, i + 70);
    try {
      const res = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ScanForgePerim/1.0 (https://143-95-215-217.sslip.io)',
        },
        body: JSON.stringify({
          identifiers: batch.map((name) => ({ name })),
        }),
      });
      if (!res.ok) continue;

      const json = (await res.json()) as {
        data?: ScryfallCardRaw[];
        not_found?: Array<{ name?: string }>;
      };

      for (const raw of json.data ?? []) {
        const compiled = compileScryfallCard(raw);
        if (!compiled) continue;
        CACHE.set(raw.name.toLowerCase(), compiled);
        if (raw.name.includes(' // ')) {
          CACHE.set(raw.name.split(' // ')[0].trim().toLowerCase(), compiled);
        }
        resolved.push(compiled);
      }

      const batchNotFound: string[] = [];
      for (const nf of json.not_found ?? []) {
        if (nf.name) batchNotFound.push(nf.name);
      }

      // Tier 2 & 3 fallback for cards not found by exact /cards/collection (DFCs, flavor_name, UB, typos)
      for (const missingName of batchNotFound) {
        const fallback = await resolveFallbackSingleCard(missingName);
        if (fallback) {
          CACHE.set(missingName.toLowerCase(), fallback);
          CACHE.set(fallback.exactName.toLowerCase(), fallback);
          resolved.push(fallback);
        } else {
          notFound.push(missingName);
        }
      }
    } catch {
      notFound.push(...batch);
    }
  }

  return NextResponse.json({
    ok: true,
    resolved,
    notFound,
  });
}
