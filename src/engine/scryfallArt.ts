import type { CardDef } from './types';
import { frontCardId, isFaceDown } from './cardFaces';
import { LIMITED_SCRYFALL_NAME_BY_ID } from './limitedPool';
import cardImageManifest from '@/data/cardImageManifest.json';
import artCropIds from '@/data/artCropIds.json';

export interface ManifestEntry {
  exactName: string;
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

const IMAGE_MANIFEST = cardImageManifest as {
  byCardId: Record<string, ManifestEntry>;
  byExactName: Record<string, ManifestEntry>;
};

export function getCardImageManifestEntry(
  cardId: string
): ManifestEntry | undefined {
  return IMAGE_MANIFEST.byCardId[frontCardId(cardId)];
}

const DYNAMIC_IMAGE_MAP = new Map<
  string,
  { exactName: string; small: string; normal: string; artCrop: string }
>();

export function setDynamicScryfallImage(
  cardId: string,
  exactName: string,
  urls: { small: string; normal: string; artCrop: string }
): void {
  DYNAMIC_IMAGE_MAP.set(cardId, { exactName, ...urls });
  SCRYFALL_EXACT_NAME_BY_ID[cardId] = exactName;
}

/**
 * Maps ScanForge card IDs to their exact official Magic: The Gathering English names
 * on Scryfall's free public image API (the same lightweight image source used by EDHPlay).
 * Custom Rift / Perim-exclusive cards intentionally return null and render with our HD frame.
 */
export const SCRYFALL_EXACT_NAME_BY_ID: Record<string, string> = {
  // Seed 25
  plains: 'Plains',
  island: 'Island',
  swamp: 'Swamp',
  mountain: 'Mountain',
  forest: 'Forest',
  'llanowar-elves': 'Llanowar Elves',
  'lightning-bolt': 'Lightning Bolt',
  counterspell: 'Counterspell',
  'swords-to-plowshares': 'Swords to Plowshares',
  'dark-ritual': 'Dark Ritual',
  cultivate: 'Cultivate',
  brainstorm: 'Brainstorm',
  'fatal-push': 'Fatal Push',
  'goblin-guide': 'Goblin Guide',
  'serra-angel': 'Serra Angel',
  'shivan-dragon': 'Shivan Dragon',
  ornithopter: 'Ornithopter',
  'cranial-plating': 'Cranial Plating',
  'sol-ring': 'Sol Ring',
  'primeval-titan': 'Primeval Titan',
  'snapcaster-mage': 'Snapcaster Mage',
  tarmogoyf: 'Tarmogoyf',
  'ragavan-nimble-pilferer': 'Ragavan, Nimble Pilferer',
  'mox-opal': 'Mox Opal',
  'black-lotus-relic': 'Black Lotus',

  // Expanded Color Staples
  'savannah-lions': 'Savannah Lions',
  'thalia-guardian': 'Thalia, Guardian of Thraben',
  'banishing-light': 'Banishing Light',
  'sun-titan-warden': 'Sun Titan',
  'path-to-exile': 'Path to Exile',
  'delver-of-secrets': 'Delver of Secrets',
  'ponder-scroll': 'Ponder',
  'force-of-will-echo': 'Force of Will',
  'vendilion-clique-scout': 'Vendilion Clique',
  'murktide-regent-perim': 'Murktide Regent',
  'dark-confidant': 'Dark Confidant',
  'thoughtseize-echo': 'Thoughtseize',
  'vampire-nighthawk': 'Vampire Nighthawk',
  'sheoldred-apocalypse': 'Sheoldred, the Apocalypse',
  'gravecrawler-ghoul': 'Gravecrawler',
  'monastery-swiftspear': 'Monastery Swiftspear',
  'lava-spike': 'Lava Spike',
  'eidolon-great-revel': 'Eidolon of the Great Revel',
  'fury-incarnation': 'Fury',
  'chain-lightning': 'Chain Lightning',
  'birds-of-paradise': 'Birds of Paradise',
  'rampant-growth': 'Rampant Growth',
  'questing-beast-perim': 'Questing Beast',
  'craterhoof-behemoth': 'Craterhoof Behemoth',
  'scavenging-ooze': 'Scavenging Ooze',

  // Guild Staples
  'azorius-sky-judge': 'Grand Arbiter Augustin IV',
  'supreme-decree-azorius': "Dovin's Veto",
  'sphinx-revelation-echo': "Sphinx's Revelation",
  'orzhov-pontiff-knight': 'Teysa, Orzhov Scion',
  'vindicate-decree': 'Vindicate',
  'orzhov-vault-angel': 'Deathpact Angel',
  'rakdos-cackler-blade': 'Rakdos Cackler',
  'kolaghan-command-echo': "Kolaghan's Command",
  'kroxa-flame-titan': "Kroxa, Titan of Death's Hunger",
  'simic-growth-spiral': 'Growth Spiral',
  'simic-hydroid-krasis': 'Hydroid Krasis',
  'simic-bio-leviathan': 'Koma, Cosmos Serpent',
  'boros-charm-flare': 'Boros Charm',
  'boros-aurelia-vanguard': 'Aurelia, the Warleader',
  'boros-lightning-helix': 'Lightning Helix',

  // Colorless / Artifacts / Relics
  'steel-overseer-bot': 'Steel Overseer',
  'myr-enforcer-perim': 'Myr Enforcer',
  'wurmcoil-engine-perim': 'Wurmcoil Engine',
  'aether-vial-scanner': 'Aether Vial',
  'mana-crypt-relic': 'Mana Crypt',

  // War of the Spark (A Guerra da Centelha — Ravnica)
  'nicol-bolas-dragon-god': 'Nicol Bolas, Dragon-God',
  'gideon-blackblade': 'Gideon Blackblade',
  'liliana-dreadhorde-general': 'Liliana, Dreadhorde General',
  'chandra-fire-artisan': 'Chandra, Fire Artisan',
  'jace-wielder-of-mysteries': 'Jace, Wielder of Mysteries',
  'tezzeret-master-of-the-bridge': 'Tezzeret, Master of the Bridge',
  'domri-anarch-of-bolas': 'Domri, Anarch of Bolas',
  'dovin-hand-of-control': 'Dovin, Hand of Control',
  'god-eternal-kefnet': 'God-Eternal Kefnet',
  'god-eternal-bontu': 'God-Eternal Bontu',
  'dreadhorde-invasion': 'Dreadhorde Invasion',
  'dreadhorde-butcher': 'Dreadhorde Butcher',
  'spark-double': 'Spark Double',

  // Real Magic Staples (Standard / Pauper / Modern / Commander)
  duress: 'Duress',
  'torch-the-tower': 'Torch the Tower',
  'bitter-triumph': 'Bitter Triumph',
  'deadly-precision': 'Deadly Precision',
  'springleaf-drum': 'Springleaf Drum',
  'blood-crypt': 'Blood Crypt',
  'overgrown-tomb': 'Overgrown Tomb',
  'stomping-ground': 'Stomping Ground',
  'blooming-marsh': 'Blooming Marsh',

  // Curated Official Limited Staples (60 cards across distinct MTG sets)
  ...LIMITED_SCRYFALL_NAME_BY_ID,
};

/**
 * Returns true if the card is an authentic official Magic: The Gathering card
 * (excludes legacy AI-invented parody placeholders).
 */
export function isOfficialMtgCard(cardId: string): boolean {
  return cardId in SCRYFALL_EXACT_NAME_BY_ID || DYNAMIC_IMAGE_MAP.has(cardId);
}

const failedScryfallIds = new Set<string>();

/**
 * Returns the direct `cards.scryfall.io` CDN image URL for an official MTG card
 * (zero `api.scryfall.com` rate-limit 429s!), or null for non-official cards.
 */
export function getScryfallCardImageUrl(
  cardId: string,
  version: 'small' | 'normal' | 'art_crop' = 'normal'
): string | null {
  // Only the back shows: the real picture would tell the other player what it is.
  if (isFaceDown(cardId)) return '/mtg-card-back.webp';
  cardId = frontCardId(cardId);
  if (failedScryfallIds.has(cardId)) return null;
  const dyn = DYNAMIC_IMAGE_MAP.get(cardId);
  if (dyn) {
    if (version === 'small') return dyn.small;
    if (version === 'art_crop') return dyn.artCrop;
    return dyn.normal;
  }
  const manifest = IMAGE_MANIFEST.byCardId[cardId];
  if (manifest) {
    if (version === 'small') return manifest.small;
    if (version === 'art_crop') return manifest.artCrop;
    return manifest.normal;
  }
  const exactName = SCRYFALL_EXACT_NAME_BY_ID[cardId];
  if (!exactName) return null;
  const byName = IMAGE_MANIFEST.byExactName[exactName.toLowerCase()];
  if (byName) {
    if (version === 'small') return byName.small;
    if (version === 'art_crop') return byName.artCrop;
    return byName.normal;
  }
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(exactName)}&format=image&version=${version}`;
}

/** Straight to the image CDN: no API redirect, no rate limit. */
export function getScryfallArtCropById(scryfallId: string): string {
  return `https://cards.scryfall.io/art_crop/front/${scryfallId[0]}/${scryfallId[1]}/${scryfallId}.jpg`;
}

export function getScryfallArtCropByExactName(exactName: string): string {
  const byName = IMAGE_MANIFEST.byExactName[exactName.toLowerCase()];
  if (byName?.artCrop) return byName.artCrop;
  const id = (artCropIds as Record<string, string>)[exactName.toLowerCase()];
  if (id) return getScryfallArtCropById(id);
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(exactName)}&format=image&version=art_crop`;
}

/**
 * Maps NPC IDs, Story Characters, and Seat Names to official Scryfall Planeswalker/Legend art_crop portraits.
 */
const CHARACTER_PORTRAIT_EXACT: Record<string, string> = {
  // Human player default Planeswalker avatar
  PLAYER: 'Jace, the Mind Sculptor',
  // Era I — Antiquities / The Brothers' War (1994)
  'ant-urza': 'Urza, Lord High Artificer',
  'ant-mishra': 'Mishra, Claimed by Gix',
  'ant-ashnod': 'Ashnod the Uncaring',
  'ant-tawnos': "Tawnos, Urza's Apprentice",
  'ant-titania': 'Titania, Protector of Argoth',
  'ant-tocasia': 'Tocasia, Dig Site Mentor',
  // War of the Spark Characters
  'wots-tezzeret': 'Tezzeret, Master of the Bridge',
  'wots-chandra': 'Chandra, Fire Artisan',
  'wots-domri': 'Domri, Anarch of Bolas',
  'wots-dovin': 'Dovin, Hand of Control',
  'wots-liliana': 'Liliana, Dreadhorde General',
  'wots-ral': 'Ral, Storm Conduit',
  'wots-kaya': 'Kaya, Bane of the Dead',
  'wots-vraska': "Vraska, Swarm's Eminence",
  'wots-gideon': 'Gideon Blackblade',
  'wots-neheb': 'Neheb, Dreadhorde Champion',
  'wots-kefnet': 'God-Eternal Kefnet',
  'wots-bolas': 'Nicol Bolas, Dragon-God',
  'wots-jace': 'Jace, Wielder of Mysteries',
  'wots-bontu': 'God-Eternal Bontu',
  // Perim Regional & Seed NPCs
  'npc-rival-kaelen': 'Dack Fayden',
  'npc-ignite-kael': 'Koth of the Hammer',
  'npc-magistra-lyra': 'Teferi, Hero of Dominaria',
  'npc-warden-sylva': 'Nissa, Who Shakes the World',
  'npc-artificer-orion': 'Karn, Scion of Urza',
  'npc-plains-seraph': "Elspeth, Sun's Champion",
  'npc-island-archivist': 'Narset, Parter of Veils',
  'npc-swamp-necromancer': 'Sorin, Vengeful Bloodlord',
  'npc-mountain-pyro': 'Sarkhan the Masterless',
  'npc-forest-druid': 'Vivien, Champion of the Wilds',
  'npc-guild-azorius': 'Grand Arbiter Augustin IV',
  'npc-guild-orzhov': 'Teysa Karlov',
  'npc-guild-rakdos': 'Rakdos, the Showstopper',
  'npc-guild-simic': 'Kiora, Behemoth Beckoner',
  'npc-guild-boros': 'Aurelia, Exemplar of Justice',
  // Career season rivals
  'career-rival-0': 'Sarkhan Vol',
  'career-rival-1': 'Saheeli Rai',
  'career-rival-2': 'Urza, Lord High Artificer',
  'career-rival-3': 'Nissa, Who Shakes the World',
  // People of the career city
  'career-cast-mara': 'Radha, Heart of Keld',
  'career-cast-teodoro': 'Grand Arbiter Augustin IV',
  'career-cast-ivo': 'Nath of the Gilt-Leaf',
  'career-cast-lis': "Yuriko, the Tiger's Shadow",
  'career-cast-pipa': 'Kari Zev, Skyship Raider',
  'career-cast-odete': 'Thalia, Guardian of Thraben',
  'career-cast-zelia': 'Jolrael, Mwonvuli Recluse',
  'career-cast-crispim': 'Old Rutstein',
  'career-cast-quill': 'Kangee, Aerie Keeper',
  'career-cast-vesper': 'Vela the Night-Clad',
  // Planeswalkers of the career season
  'career-pw-jace': 'Jace, Wielder of Mysteries',
  'career-pw-chandra': 'Chandra, Torch of Defiance',
  'career-pw-liliana': 'Liliana, Dreadhorde General',
  'career-pw-nissa': 'Nissa, Who Shakes the World',
  'career-pw-ajani': 'Ajani, the Greathearted',
  'career-pw-teferi': 'Teferi, Hero of Dominaria',
  'career-pw-vraska': "Vraska, Swarm's Eminence",
  'career-pw-garruk': 'Garruk, Cursed Huntsman',
  'career-pw-sorin': 'Sorin, Vengeful Bloodlord',
};

/** Career circuit players: one row per deck style, one face per tier. */
const CAREER_NPC_PORTRAITS: ReadonlyArray<ReadonlyArray<string>> = [
  ['Halana, Kessig Ranger', 'Radha, Heart of Keld', 'Samut, Voice of Dissent', 'Tana, the Bloodsower', 'Alesha, Who Smiles at Death'],
  ["Raff Capashen, Ship's Mage", 'Taigam, Ojutai Master', 'Dovin, Grand Arbiter', 'Brago, King Eternal', 'Grand Arbiter Augustin IV'],
  ['Nath of the Gilt-Leaf', 'Varolz, the Scar-Striped', 'Jarad, Golgari Lich Lord', 'Garruk, Apex Predator', 'Garruk, Cursed Huntsman'],
  ['Sygg, River Cutthroat', 'Lazav, Dimir Mastermind', 'Dack Fayden', 'Ashiok, Nightmare Weaver', 'Tezzeret, Agent of Bolas'],
  ['Kari Zev, Skyship Raider', 'Laelia, the Blade Reforged', 'Jaya Ballard', 'Jaya, Venerated Firemage', 'Chandra, Torch of Defiance'],
  ['Lena, Selfless Champion', 'Thalia, Guardian of Thraben', 'Adeline, Resplendent Cathar', 'Linvala, Keeper of Silence', 'Elspeth, Knight-Errant'],
  ['Azusa, Lost but Seeking', "Yeva, Nature's Herald", 'Selvala, Heart of the Wilds', 'Vivien Reid', 'Nissa, Worldwaker'],
  ['Chainer, Dementia Master', 'Josu Vess, Lich Knight', 'Sorin, Solemn Visitor', 'Ob Nixilis of the Black Oath', 'Sorin Markov'],
  ['Daxos of Meletis', 'Kangee, Aerie Keeper', 'Noyan Dar, Roil Shaper', 'Geist of Saint Traft', 'Teferi, Time Raveler'],
  ['Kess, Dissident Mage', 'Vela the Night-Clad', "Yuriko, the Tiger's Shadow", 'Oona, Queen of the Fae', 'Narset, Parter of Veils'],
];

export function getCharacterPortraitUrl(
  npcIdOrName: string,
  fallbackScryfallName?: string
): string {
  const mapped = CHARACTER_PORTRAIT_EXACT[npcIdOrName];
  if (mapped) return getScryfallArtCropByExactName(mapped);
  const careerNpc = /^career-npc-(\d+)$/.exec(npcIdOrName);
  if (careerNpc) {
    const index = Number(careerNpc[1]);
    const portrait = CAREER_NPC_PORTRAITS[index % 10][Math.floor(index / 10) % 5];
    return getScryfallArtCropByExactName(portrait);
  }
  if (fallbackScryfallName) return getScryfallArtCropByExactName(fallbackScryfallName);

  // Heuristic match by character name for dynamic seats
  const low = npcIdOrName.toLowerCase();
  if (low.includes('urza')) return getScryfallArtCropByExactName('Urza, Lord High Artificer');
  if (low.includes('mishra')) return getScryfallArtCropByExactName('Mishra, Claimed by Gix');
  if (low.includes('ashnod')) return getScryfallArtCropByExactName('Ashnod the Uncaring');
  if (low.includes('tawnos')) return getScryfallArtCropByExactName("Tawnos, Urza's Apprentice");
  if (low.includes('titania')) return getScryfallArtCropByExactName('Titania, Protector of Argoth');
  if (low.includes('tocasia')) return getScryfallArtCropByExactName('Tocasia, Dig Site Mentor');
  if (low.includes('bolas')) return getScryfallArtCropByExactName('Nicol Bolas, Dragon-God');
  if (low.includes('liliana')) return getScryfallArtCropByExactName('Liliana, Dreadhorde General');
  if (low.includes('gideon')) return getScryfallArtCropByExactName('Gideon Blackblade');
  if (low.includes('chandra')) return getScryfallArtCropByExactName('Chandra, Fire Artisan');
  if (low.includes('jace')) return getScryfallArtCropByExactName('Jace, Wielder of Mysteries');
  if (low.includes('tezzeret')) return getScryfallArtCropByExactName('Tezzeret, Master of the Bridge');
  if (low.includes('domri')) return getScryfallArtCropByExactName('Domri, Anarch of Bolas');
  if (low.includes('dovin')) return getScryfallArtCropByExactName('Dovin, Hand of Control');
  if (low.includes('ral')) return getScryfallArtCropByExactName('Ral, Storm Conduit');
  if (low.includes('kaya')) return getScryfallArtCropByExactName('Kaya, Bane of the Dead');
  if (low.includes('vraska')) return getScryfallArtCropByExactName("Vraska, Swarm's Eminence");
  if (low.includes('kefnet')) return getScryfallArtCropByExactName('God-Eternal Kefnet');
  if (low.includes('bontu')) return getScryfallArtCropByExactName('God-Eternal Bontu');
  if (low.includes('neheb')) return getScryfallArtCropByExactName('Neheb, Dreadhorde Champion');
  if (low.includes('rival') || low.includes('kaelen')) return getScryfallArtCropByExactName('Dack Fayden');
  if (low.includes('lyra')) return getScryfallArtCropByExactName('Teferi, Hero of Dominaria');
  if (low.includes('kael')) return getScryfallArtCropByExactName('Koth of the Hammer');
  if (low.includes('sylva')) return getScryfallArtCropByExactName('Nissa, Who Shakes the World');
  if (low.includes('orion')) return getScryfallArtCropByExactName('Karn, Scion of Urza');
  if (low.includes('você') || low.includes('planeswalker')) {
    return getScryfallArtCropByExactName('Jace, the Mind Sculptor');
  }
  return getScryfallArtCropByExactName('Ajani, the Greathearted');
}

export function getPlaymatArtUrl(
  theme: 'DESERT' | 'ICE' | 'FOREST' | 'AURORA' | 'RAVNICA' | 'CITADEL'
): string {
  switch (theme) {
    case 'DESERT':
      return getScryfallArtCropByExactName('Arid Mesa');
    case 'ICE':
      return getScryfallArtCropByExactName('Glacial Fortress');
    case 'FOREST':
      return getScryfallArtCropByExactName('Breeding Pool');
    case 'RAVNICA':
      return getScryfallArtCropByExactName('Command Tower');
    case 'CITADEL':
      return getScryfallArtCropByExactName("Bolas's Citadel");
    case 'AURORA':
    default:
      return getScryfallArtCropByExactName('Snow-Covered Island');
  }
}

/**
 * Maps every one of the 14 Perim Overworld regions to an iconic official
 * Magic: The Gathering landscape painting (Scryfall art_crop) so exploring
 * each map feels like walking directly through real Magic planes.
 */
const REGION_MAP_ART_EXACT: Record<string, string> = {
  'reg-nexus-hub': 'Mana Confluence',
  'reg-color-plains': 'Emeria, the Sky Ruin',
  'reg-color-island': 'Academy Ruins',
  'reg-color-swamp': 'Cabal Coffers',
  'reg-color-mountain': 'Valakut, the Molten Pinnacle',
  'reg-color-forest': "Gaea's Cradle",
  'reg-guild-azorius': 'Hallowed Fountain',
  'reg-guild-orzhov': 'Godless Shrine',
  'reg-guild-rakdos': 'Blood Crypt',
  'reg-guild-simic': 'Breeding Pool',
  'reg-guild-boros': 'Sacred Foundry',
  'reg-rift-heroes': 'Aether Hub',
  'reg-rift-mutants': 'Overgrown Tomb',
  'reg-rift-supersonic': 'Steam Vents',
};

export function getRegionMapArtUrl(regionId: string): string {
  const exact = REGION_MAP_ART_EXACT[regionId] ?? 'Command Tower';
  return getScryfallArtCropByExactName(exact);
}

export function markScryfallImageFailed(cardId: string): void {
  failedScryfallIds.add(cardId);
}

export function hasOfficialMtgArt(card: CardDef): boolean {
  return Boolean(SCRYFALL_EXACT_NAME_BY_ID[card.id]);
}

/**
 * Authentic official Magic: The Gathering card back served locally from /public/mtg-card-back.webp
 * (used for opponent hands and GRIM library piles with zero external network latency).
 */
export const MTG_CARD_BACK_SVG = '/mtg-card-back.webp';

/** Portrait for any rival: their own, a match by name, or a fixed pick from the pool. */
export function getRivalPortraitUrl(id: string, name: string): string {
  if (CHARACTER_PORTRAIT_EXACT[id]) return getCharacterPortraitUrl(id);
  const byName = getCharacterPortraitUrl(name);
  if (byName !== getCharacterPortraitUrl('')) return byName;
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const pool = CAREER_NPC_PORTRAITS.flat();
  return getScryfallArtCropByExactName(pool[hash % pool.length]);
}
