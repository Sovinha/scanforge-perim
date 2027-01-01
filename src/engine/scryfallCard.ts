import { readAmount } from './abilityScript';
import type { CardBack, DynamicMtgCardRecord } from './dynamicCards';
import { convertBrlToGold } from './economy';
import { plansOnly } from './manaUse';
import { NOT_GENERIC_LINE } from './manaUse';
import { legalLettersOf } from './legality';
import type { CardDef, CardType, ManaColor } from './types';

/** Faces split like the English ones: " // " in the name, a line with "//" in the text. */
export interface CardPt {
  name: string;
  text: string;
  /** The text is not an official printing. */
  auto?: boolean;
}

export interface ScryfallCardRaw {
  name: string;
  layout?: string;
  /** Added by our server: Portuguese name and text (see cardsPt.ts). */
  pt?: CardPt;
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
  legalities?: Record<string, string>;
  prices?: { usd?: string | null };
  image_uris?: {
    small?: string;
    normal?: string;
    art_crop?: string;
  };
  card_faces?: Array<{
    colors?: string[];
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

/** "{T}: Add one mana of any type that a land you control could produce", with or without Incubation Druid's three. */
export const LANDS_COULD = /^\{T\}: Add one mana of any (type|color) that a (land you control|land an opponent controls) could produce\.(?: If (?:this creature|~|[A-Z][\w' ]+) has a \+1\/\+1 counter on it, add (three) mana of that type instead\.)?$/im;

/** The colors of a creature's own "{T}: Add {G}" / "{G} or {W}" / "one mana of any color"; null when it has none. */
export function tapManaOfCreature(oracleText: string): ManaColor[] | null {
  if (LANDS_COULD.test(oracleText)) return ['W', 'U', 'B', 'R', 'G', 'C'];
  const lines = oracleText
    .replace(/ *\([^)]*\)/g, '')
    .replace(/^Max speed — (?=\{T\}: Add)/gm, '')
    .replace(/ Activate only if you have max speed\.$/gm, '')
    .replace(NOT_GENERIC_LINE, '')
    .replace(/^.+ Spend this mana only [^.\n]+\.$/gm, (line) => (plansOnly(line) ? line.replace(/ Spend this mana only .+$/, '') : line))
    .match(/^\{T\}: Add (?:\{[WUBRGC]\}(?:(?:,? or |, )\{[WUBRGC]\})*|(?:\{[WUBRGC]\})+(?: for each [^.\n]+)?|one mana of any color|(?:two|three) mana (?:of any one color|in any combination of colors)|one mana of the chosen color)\.(?: This creature deals 1 damage to you\.)?$/gim)
    ?.filter((l) => {
      const each = l.match(/ for each ([^.]+)\./)?.[1];
      return !each || readAmount(`the number of ${each}`) !== null;
    });
  if (!lines?.length) return null;
  const made = lines.join().toUpperCase();
  if (lines.some((l) => /(?:any|any one|the chosen) color|any combination of colors/i.test(l))) return ['W', 'U', 'B', 'R', 'G', ...(made.includes('{C}') ? ['C' as const] : [])];
  return (['W', 'U', 'B', 'R', 'G', 'C'] as const).filter((c) => made.includes(`{${c}}`));
}

export function creatureManaRule(oracleText: string): string | null {
  if (/^\{T\}: Add \{C\}\{C\}\.$/m.test(oracleText)) return 'TAP_ADD_CC';
  return tapManaOfCreature(oracleText) ? 'TAP_ADD_ANY_COLOR' : null;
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
    // "Sacrifice a creature: Add {C}{C}" is paid for, not tapped for.
    if (!/\{t\}[^:\n]*: [^\n]*\badd\b/.test(o)) return 'VANILLA_KEYWORDS';
    if (o.includes('add {c}{c}')) return 'TAP_ADD_CC';
    if (o.includes('add one mana of any color') || o.includes('{t}: add')) {
      return 'TAP_ADD_ANY_COLOR';
    }
    return 'VANILLA_KEYWORDS';
  }

  if (type === 'CREATURE') {
    // Llanowar Elves, Birds of Paradise, Radha: the creature itself taps for mana.
    const mana = creatureManaRule(oracleText);
    if (mana) return mana;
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

/** Colors of mana printed on a land that is the other side of a card. */
export function landColors(text: string): ManaColor[] {
  if (/^\{T\}: Add (?:one|two|three) mana of any (?:one )?color/im.test(text)) return ['W', 'U', 'B', 'R', 'G'];
  const made = [...text.matchAll(/^\{T\}: Add ([^.]+)/gim)].flatMap((m) => m[1].match(/[WUBRG](?=\})/g) ?? []);
  return [...new Set(made)] as ManaColor[];
}

/** Turns a Scryfall card into a playable record. Shared by the API route and the sync scripts. */
export function compileScryfallCard(raw: ScryfallCardRaw): DynamicMtgCardRecord | null {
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
      : // Colorless is a color of its own: an artifact with {R} in its text is not red.
        (raw.colors ?? face?.colors ?? raw.color_identity ?? []);
  const colors: ManaColor[] = Array.from(
    new Set(
      rawColors.filter(
        (c): c is ManaColor => c === 'W' || c === 'U' || c === 'B' || c === 'R' || c === 'G'
      )
    )
  );
  if (colors.length === 0) colors.push('C');

  // Each side with a picture of its own: a real double-faced card, not a split or Adventure one.
  const other = raw.card_faces?.[1];
  const twoSided = !raw.image_uris && Boolean(other?.image_uris?.normal);
  const printedOn = (text: string | undefined) => (raw.keywords ?? []).filter((k) => new RegExp(`\\b${k}\\b`, 'i').test(text ?? ''));
  const keywords = new Set<string>(twoSided ? printedOn(face?.oracle_text) : (raw.keywords ?? []));
  if (frontTypeLine.toLowerCase().includes('planeswalker')) {
    keywords.add('Planeswalker');
  }
  if (typeLine.toLowerCase().includes('artifact')) {
    keywords.add('Artifact');
  }

  const usd = Number.parseFloat(raw.prices?.usd ?? '0');
  const realBrlRef = Number.isFinite(usd) && usd > 0 ? Math.max(1, Math.round(usd * 5.6)) : 4;
  const goldPrice = convertBrlToGold(realBrlRef);
  // Vehicles and Spacecraft print their size too, though they are not creatures yet.
  const sized = /\b(?:Vehicle|Spacecraft)\b/.test(frontTypeLine);
  const power =
    sized
      ? parseStat(raw.power ?? face?.power)
      : type === 'CREATURE'
      ? parseStat(raw.power ?? face?.power) ?? (frontTypeLine.toLowerCase().includes('planeswalker') ? 0 : 2)
      : undefined;
  const toughness =
    sized
      ? parseStat(raw.toughness ?? face?.toughness)
      : type === 'CREATURE'
      ? parseStat(raw.toughness ?? face?.toughness) ?? (frontTypeLine.toLowerCase().includes('planeswalker') ? 4 : 2)
      : undefined;

  const card: CardDef = {
    id: slugifyCardId(raw.name),
    name: raw.pt?.name ?? raw.name,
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

  const backType = mapCardType(other?.type_line ?? '');
  const back: CardBack | undefined =
    twoSided && other?.name && other.type_line
      ? {
          name: raw.pt?.name.split(' // ')[1] ?? other.name,
          typeLine: other.type_line,
          oracleText: other.oracle_text ?? '',
          type: backType,
          colors: ((other.colors?.length ? other.colors : ['C']) as ManaColor[]),
          keywords: [
            ...printedOn(other.oracle_text),
            ...['Planeswalker', 'Artifact'].filter((k) => other.type_line!.includes(k)),
          ],
          power: backType === 'CREATURE' ? (parseStat(other.power) ?? 0) : parseStat(other.power),
          toughness: backType === 'CREATURE' ? (parseStat(other.toughness) ?? 1) : parseStat(other.toughness),
          loyalty: parseStat(other.loyalty),
          ...(raw.layout === 'modal_dfc' ? { castCost: other.mana_cost ?? '' } : {}),
          imageSmall: other.image_uris?.small ?? other.image_uris!.normal!,
          imageNormal: other.image_uris!.normal!,
          imageArtCrop: other.image_uris?.art_crop ?? other.image_uris!.normal!,
        }
      : undefined;

  return {
    ...(back ? { back } : {}),
    ...(raw.pt?.text ? { textPt: raw.pt.text } : {}),
    ...(raw.pt?.text && raw.pt.auto ? { textAuto: true } : {}),
    card,
    exactName: raw.name,
    imageSmall: uris.small ?? uris.normal,
    imageNormal: uris.normal,
    imageArtCrop: uris.art_crop ?? uris.normal,
    setCode: (raw.set ?? 'MTG').toUpperCase(),
    collectorNumber: raw.collector_number ?? '',
    oracleText,
    typeLine,
    legal: legalLettersOf(raw.legalities),
    startingLoyalty: parseStat(raw.loyalty ?? face?.loyalty),
    aliases: Array.from(
      new Set(
        [
          raw.name,
          raw.flavor_name,
          raw.pt?.name,
          raw.pt?.name.split(' // ')[0],
          raw.name.includes(' // ') ? raw.name.split(' // ')[0].trim() : undefined,
        ].filter((s): s is string => Boolean(s))
      )
    ),
  };
}
