import creatureTypesPt from '../data/creatureTypesPt.json';
import type { CardDef } from './types';

/**
 * Official MTG token card faces (Scryfall CDN) keyed by English token subtype.
 * Keeps battlefield/inspect tokens looking like real game tokens instead of
 * generic placeholders.
 */
const TOKEN_IMAGE_BY_SUBTYPE: Record<string, string> = {
  soldier:
    'https://cards.scryfall.io/normal/front/5/e/5ef2f34e-0ff2-4157-9d4a-73ecf4cd449b.jpg?1783902804',
  zombie:
    'https://cards.scryfall.io/normal/front/5/e/5e16386a-d478-475b-8e9b-edef62cae02b.jpg?1791637181',
  beast:
    'https://cards.scryfall.io/normal/front/2/1/215c8aec-f26f-4777-aa90-252e537f5df9.jpg?1793363331',
  wurm:
    'https://cards.scryfall.io/normal/front/6/4/6476a5e8-938d-4ca8-bb45-725ab1bd4a38.jpg?1796042258',
  treasure:
    'https://cards.scryfall.io/normal/front/c/8/c860c832-ab9d-4618-9d7b-6e9e2807c885.jpg?1796042083',
  food:
    'https://cards.scryfall.io/normal/front/d/d/dd703147-f546-45af-8511-2d108afd0ad2.jpg?1793364343',
  clue:
    'https://cards.scryfall.io/normal/front/2/4/24c80ef6-747d-47b7-8e1f-148f5dfacc32.jpg?1793364960',
  blood:
    'https://cards.scryfall.io/normal/front/6/b/6b563165-b97f-42c6-82a8-65d8ee69e381.jpg?1783905165',
  map:
    'https://cards.scryfall.io/normal/front/0/3/03516d49-0613-46f7-8d88-3bf26d2c8659.jpg?1783911684',
  junk:
    'https://cards.scryfall.io/normal/front/6/2/62c4a6f6-6425-4c0c-b35a-880fcab42aad.jpg?1783912041',
  powerstone:
    'https://cards.scryfall.io/normal/front/d/4/d45fe4b6-aeaf-4f84-b660-c7b482ed8512.jpg?1783919908',
  gold:
    'https://cards.scryfall.io/normal/front/2/c/2c315a76-9561-426e-b726-288424a5069b.jpg?1783931451',
  lander:
    'https://cards.scryfall.io/normal/front/8/5/85ef1950-219f-401b-8ff5-914f9aaec122.jpg?1783905784',
  illusion:
    'https://cards.scryfall.io/normal/front/d/7/d760eee8-e49a-4662-8bfc-fcf8ed2ad2d8.jpg?1793364353',
  'zombie army':
    'https://cards.scryfall.io/normal/front/5/0/505a3bc6-deab-410e-a58e-e3b5f0f21e3d.jpg?1783911112',
  insect:
    'https://cards.scryfall.io/normal/front/6/2/627d71a5-cacb-4dbb-a804-83a24be1dd9f.jpg?1793363355',
  knight:
    'https://cards.scryfall.io/normal/front/a/7/a7758a0b-9e85-4b4a-bf1c-ffcc6761dbad.jpg?1783906135',
  officer:
    'https://cards.scryfall.io/normal/front/0/1/012b04de-d9a5-4b12-afc8-cdf54bc42fc9.jpg?1793364763',
  spirit:
    'https://cards.scryfall.io/normal/front/d/0/d0f3bd3d-08cf-4783-ae31-03770c8be69c.jpg?1783903562',
  saproling:
    'https://cards.scryfall.io/normal/front/0/b/0bf3d41e-cd0a-46bd-8b89-8855906ea6b5.jpg?1783913153',
  bird:
    'https://cards.scryfall.io/normal/front/9/5/95181e08-33c2-4df9-97bd-34fb5f78b820.jpg?1783902816',
  cat:
    'https://cards.scryfall.io/normal/front/9/0/902fba98-92b7-461b-ac6e-29cb2c4e307f.jpg?1783907681',
  goblin:
    'https://cards.scryfall.io/normal/front/0/9/09faad62-42ff-4e37-b8a5-d8e8a0f6d096.jpg?1783903425',
  elf:
    'https://cards.scryfall.io/normal/front/7/6/761c7c31-c6c5-44e2-a845-f590542b6eda.jpg?1785497812',
  angel:
    'https://cards.scryfall.io/normal/front/4/8/481ff636-8343-4eb2-93cf-48b94c9ecfdb.jpg?1791637012',
  dragon:
    'https://cards.scryfall.io/normal/front/9/9/991a5840-adc7-45b5-8d5f-b24dae384bab.jpg?1789734473',
  elemental:
    'https://cards.scryfall.io/normal/front/4/0/40116092-622d-4dbb-9f32-6ccebbd9559b.jpg?1796042407',
  citizen:
    'https://cards.scryfall.io/normal/front/b/b/bb355701-39e2-428e-a62b-feac0bdada72.jpg?1793363381',
  cleric:
    'https://cards.scryfall.io/normal/front/7/4/74791ac4-7297-4731-aff8-20130da8b4b7.jpg?1783934933',
  warrior:
    'https://cards.scryfall.io/normal/front/7/e/7edc0515-a130-45a7-aa09-0e23bba41587.jpg?1783906783',
  thopter:
    'https://cards.scryfall.io/normal/front/b/f/bfd6132f-c96b-4ce0-ac4d-c46356afc767.jpg?1789735223',
  human:
    'https://cards.scryfall.io/normal/front/5/8/5806617d-a621-434a-a2aa-756144efb67b.jpg?1783907968',
  dog:
    'https://cards.scryfall.io/normal/front/5/d/5d8da5b2-7e02-494b-8686-c5845286d0b9.jpg?1783908584',
  rabbit:
    'https://cards.scryfall.io/normal/front/6/3/63ae4f9c-ad6e-4d6a-89f1-653916bf5373.jpg?1783908592',
  ally:
    'https://cards.scryfall.io/normal/front/f/8/f842c52a-04b6-4625-ba58-45b043ada340.jpg?1783904747',
  villain:
    'https://cards.scryfall.io/normal/front/4/a/4a51b6a0-9a54-4f01-b959-0a28c15d103f.jpg?1783902804',
  servo:
    'https://cards.scryfall.io/normal/front/1/0/10de413b-3307-4bc7-bb21-f177543d7e21.jpg?1783907678',
};

export const TOKEN_IMAGE_URLS: readonly string[] = Object.values(TOKEN_IMAGE_BY_SUBTYPE);

const TOKEN_ID_SUBTYPE: Record<string, string> = {
  'token-soldier': 'Soldier',
  'token-zombie': 'Zombie',
  'token-beast': 'Beast',
  'token-wurm-deathtouch': 'Wurm',
  'token-wurm-lifelink': 'Wurm',
  'token-treasure': 'Treasure',
  'token-food': 'Food',
  'token-clue': 'Clue',
  'token-blood': 'Blood',
  'token-map': 'Map',
  'token-junk': 'Junk',
  'token-powerstone': 'Powerstone',
  'token-gold': 'Gold',
  'token-lander': 'Lander',
  'token-illusion': 'Illusion',
  'token-zombie-army': 'Zombie Army',
  'token-orc-army': 'Orc Army',
};

const PT_SUBTYPE_TO_EN: Record<string, string> = {
  soldado: 'Soldier',
  zumbi: 'Zombie',
  besta: 'Beast',
  vorme: 'Wurm',
  inseto: 'Insect',
  cavaleiro: 'Knight',
  oficial: 'Officer',
  espirito: 'Spirit',
  saprofito: 'Saproling',
  passaro: 'Bird',
  gato: 'Cat',
  goblin: 'Goblin',
  elfo: 'Elf',
  anjo: 'Angel',
  dragao: 'Dragon',
  elemental: 'Elemental',
  cidadao: 'Citizen',
  clerigo: 'Cleric',
  guerreiro: 'Warrior',
  toptero: 'Thopter',
  servo: 'Servo',
  ilusao: 'Illusion',
  humano: 'Human',
  cao: 'Dog',
  coelho: 'Rabbit',
  aliado: 'Ally',
  vilao: 'Villain',
  'soldado humano': 'Human Soldier',
  'humano soldado': 'Human Soldier',
  'exercito zumbi': 'Zombie Army',
  'zumbi exercito': 'Zombie Army',
  tesouro: 'Treasure',
  comida: 'Food',
  pista: 'Clue',
  sangue: 'Blood',
  mapa: 'Map',
  sucata: 'Junk',
  'pedra de energia': 'Powerstone',
  ouro: 'Gold',
};

/** Official names, from scripts/sync-portuguese.ts. */
const TYPES_PT = creatureTypesPt as Record<string, string>;

export const TOKEN_SUBTYPE_PT: Record<string, string> = {
  vehicle: 'Veículo',
  soldier: 'Soldado',
  zombie: 'Zumbi',
  beast: 'Besta',
  wurm: 'Vorme',
  insect: 'Inseto',
  knight: 'Cavaleiro',
  officer: 'Oficial',
  spirit: 'Espírito',
  saproling: 'Saprófito',
  bird: 'Pássaro',
  cat: 'Gato',
  goblin: 'Goblin',
  elf: 'Elfo',
  angel: 'Anjo',
  dragon: 'Dragão',
  elemental: 'Elemental',
  citizen: 'Cidadão',
  cleric: 'Clérigo',
  warrior: 'Guerreiro',
  thopter: 'Tóptero',
  servo: 'Servo',
  human: 'Humano',
  dog: 'Cão',
  rabbit: 'Coelho',
  ally: 'Aliado',
  villain: 'Vilão',
  illusion: 'Ilusão',
  'zombie army': 'Exército Zumbi',
  treasure: 'Tesouro',
  food: 'Comida',
  clue: 'Pista',
  blood: 'Sangue',
  map: 'Mapa',
  junk: 'Sucata',
  powerstone: 'Pedra de Energia',
  gold: 'Ouro',
  lander: 'Módulo de Pouso',
  incubator: 'Incubadora',
};

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Translates a token subtype to the localized display label (falls back to the input). */
export function localizeTokenSubtype(subtype: string | undefined): string {
  if (!subtype) return '';
  const key = normalizeText(subtype);
  return TOKEN_SUBTYPE_PT[key] ?? TYPES_PT[key] ?? subtype;
}

/**
 * Resolves the English token subtype of a token CardDef (e.g. "Soldier", "Insect",
 * "Zombie Army") from explicit metadata, the token card id, or the localized name.
 */
export function resolveTokenSubtype(card: CardDef): string | undefined {
  if (card.tokenSubtype) {
    const key = normalizeText(card.tokenSubtype);
    return PT_SUBTYPE_TO_EN[key] ?? card.tokenSubtype;
  }
  const id = card.id.startsWith('sf_') ? card.id.slice(3) : card.id;
  if (TOKEN_ID_SUBTYPE[id]) return TOKEN_ID_SUBTYPE[id];
  if (id.startsWith('token-')) {
    const raw = id.slice('token-'.length).replace(/-/g, ' ').trim();
    if (raw && !raw.startsWith('land')) {
      return raw.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }
  const name = card.name
    .replace(/^ficha\s+/i, '')
    .replace(/\s+\d+\/\d+.*$/, '')
    .trim();
  if (!name) return undefined;
  const key = normalizeText(name);
  return PT_SUBTYPE_TO_EN[key] ?? key.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** Official Scryfall token card face for a token CardDef, or null when unknown. */
export function getTokenArtUrl(card: CardDef): string | null {
  const subtype = resolveTokenSubtype(card);
  if (!subtype) return null;
  return TOKEN_IMAGE_BY_SUBTYPE[normalizeText(subtype)] ?? null;
}

/** Localized token subtype label (e.g. "Inseto") for UI badges and rules text. */
export function getTokenSubtypeLabel(card: CardDef): string {
  return localizeTokenSubtype(resolveTokenSubtype(card));
}
