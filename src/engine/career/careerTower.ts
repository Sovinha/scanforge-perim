import type { DuelDifficulty } from '../arenaDuel';
import type { ColorKey } from '../deckRating';
import {
  pickTableEffects,
  TOWER_MODIFIERS_BY_ID,
  type ModifierPolarity,
  type ModifierRank,
  type TableEffects,
} from '../towerModifiers';
import { getCareerHardness } from './careerCalendar';
import { rateCareerOpponent, type CareerOpponentDef } from './careerOpponents';
import type { MtgFormatId } from '../formats';
import { careerRandom } from './careerRng';
import type { CareerBoon, CareerBoonKind, CareerEventDef, CareerSave } from './careerTypes';

// The Aether Tower is the long challenge of the career: fifty guardians, each one stronger than the
// last, played with the career deck and with table effects. Every floor leaves a bonus that is only
// spent by the next win outside the tower. Its event type is still 'RIFT', the name old saves carry.

export const CAREER_TOWER_FLOORS = 50;

export const CAREER_TOWER_STRATA = [
  { name: 'Portões do Éter', art: 'Command Tower' },
  { name: 'Hedros de Zendikar', art: 'Valakut, the Molten Pinnacle' },
  { name: 'Fosso de Phyrexia', art: "Urza's Factory" },
  { name: 'Salões da Traição', art: "Bolas's Citadel" },
  { name: 'Trono das Eternidades', art: 'Reliquary Tower' },
] as const;

/** Portrait card, title, deck style and colours (two at most: these decks run on basic lands). Each block of ten has every style once; the tenth is a boss. */
type Guardian = readonly [name: string, portrait: string, title: string, style: string, colors: string];

const GUARDIANS: ReadonlyArray<Guardian> = [
  ['Kari Zev', 'Kari Zev, Skyship Raider', 'Pirata dos céus', 'Aggro', 'R'],
  ['Adeline', 'Adeline, Resplendent Cathar', 'Cátara resplandecente', 'Tokens', 'W'],
  ['Azusa', 'Azusa, Lost but Seeking', 'Peregrina sem mapa', 'Ramp', 'G'],
  ['Kangee', 'Kangee, Sky Warden', 'Guardião dos ventos', 'Voadores', 'WU'],
  ['Jaya Ballard', 'Jaya Ballard, Task Mage', 'Piromante de aluguel', 'Burn', 'R'],
  ['Mirko Vosk', 'Mirko Vosk, Mind Drinker', 'Bebedor de mentes', 'Mill', 'UB'],
  ['Vraska', 'Vraska, Golgari Queen', 'Rainha Golgari', 'Midrange', 'BG'],
  ['Gisa', 'Ghoulcaller Gisa', 'Invocadora de carniçais', 'Reanimar', 'B'],
  ['Ral Zarek', 'Ral Zarek', 'Mago das tempestades', 'Combo', 'UR'],
  ['Tezzeret', 'Tezzeret, Agent of Bolas', 'Guardião dos portões', 'Controle', 'UB'],

  ['Zurgo', 'Zurgo Bellstriker', 'Batedor de sinos', 'Aggro', 'R'],
  ['Rhys', 'Rhys the Redeemed', 'Elfo redimido', 'Tokens', 'GW'],
  ['Phenax', 'Phenax, God of Deception', 'Deus do engano', 'Mill', 'UB'],
  ['Garruk', 'Garruk, Cursed Huntsman', 'Caçador amaldiçoado', 'Midrange', 'BG'],
  ['Kaalia', 'Kaalia of the Vast', 'Senhora dos anjos e demônios', 'Voadores', 'WB'],
  ['Chandra', 'Chandra, Torch of Defiance', 'Tocha da rebeldia', 'Burn', 'RW'],
  ['Meren', 'Meren of Clan Nel Toth', 'Guardiã dos ossos', 'Reanimar', 'BG'],
  ['Teferi', 'Teferi, Hero of Dominaria', 'Senhor do tempo', 'Controle', 'WU'],
  ['Kess', 'Kess, Dissident Mage', 'Maga dissidente', 'Combo', 'UR'],
  ['Omnath', 'Omnath, Locus of Rage', 'Fúria dos hedros', 'Ramp', 'RG'],

  ['Krenko', 'Krenko, Mob Boss', 'Chefe da corja', 'Tokens', 'R'],
  ['Drana', 'Drana, Liberator of Malakir', 'Libertadora de Malakir', 'Voadores', 'B'],
  ['Lazav', 'Lazav, Dimir Mastermind', 'Mente mestra Dimir', 'Mill', 'UB'],
  ['Rakdos', 'Rakdos, Lord of Riots', 'Senhor dos tumultos', 'Aggro', 'BR'],
  ['Vorinclex', 'Vorinclex, Voice of Hunger', 'Voz da fome', 'Ramp', 'G'],
  ['Memnarch', 'Memnarch', 'Vigia de Mirrodin', 'Combo', 'U'],
  ['Urabrask', 'Urabrask the Hidden', 'O oculto', 'Burn', 'R'],
  ['Glissa', 'Glissa, the Traitor', 'A traidora', 'Midrange', 'BG'],
  ['Jin-Gitaxias', 'Jin-Gitaxias, Core Augur', 'Áugure do núcleo', 'Controle', 'U'],
  ['Sheoldred', 'Sheoldred, the Apocalypse', 'O apocalipse de Phyrexia', 'Reanimar', 'B'],

  ['Aurelia', 'Aurelia, the Warleader', 'Líder da guerra', 'Aggro', 'RW'],
  ['Purphoros', 'Purphoros, God of the Forge', 'Deus da forja', 'Burn', 'R'],
  ['Ashiok', 'Ashiok, Nightmare Weaver', 'Tecelão de pesadelos', 'Mill', 'UB'],
  ['Jhoira', 'Jhoira, Weatherlight Captain', 'Capitã do Bons Ventos', 'Combo', 'UR'],
  ['Edgar Markov', 'Edgar Markov', 'Patriarca dos vampiros', 'Tokens', 'WB'],
  ['Niv-Mizzet', 'Niv-Mizzet, Parun', 'Mente de fogo', 'Voadores', 'UR'],
  ['Korvold', 'Korvold, Fae-Cursed King', 'Rei amaldiçoado', 'Midrange', 'BR'],
  ['Gishath', "Gishath, Sun's Avatar", 'Avatar do sol', 'Ramp', 'RG'],
  ['Muldrotha', 'Muldrotha, the Gravetide', 'Maré dos túmulos', 'Reanimar', 'BG'],
  ['Nicol Bolas', 'Nicol Bolas, Dragon-God', 'O deus dragão', 'Controle', 'UB'],

  ['Torbran', 'Torbran, Thane of Red Fell', 'Senhor da queda rubra', 'Burn', 'BR'],
  ['Elspeth', "Elspeth, Sun's Champion", 'Campeã do sol', 'Tokens', 'WG'],
  ['Winota', 'Winota, Joiner of Forces', 'Elo dos exércitos', 'Aggro', 'RW'],
  ['Szadek', 'Szadek, Lord of Secrets', 'Senhor dos segredos', 'Mill', 'UB'],
  ['Yawgmoth', 'Yawgmoth, Thran Physician', 'Pai das máquinas', 'Reanimar', 'BG'],
  ['Elesh Norn', 'Elesh Norn, Grand Cenobite', 'Grã-cenobita', 'Midrange', 'WB'],
  ['Oko', 'Oko, Thief of Crowns', 'Ladrão de coroas', 'Controle', 'GU'],
  ['Avacyn', 'Avacyn, Angel of Hope', 'Anjo da esperança', 'Voadores', 'WB'],
  ['Urza', 'Urza, Lord High Artificer', 'Artífice supremo', 'Combo', 'UB'],
  ['Emrakul', 'Emrakul, the Aeons Torn', 'O fim de todas as coisas', 'Ramp', 'BG'],
];

/** Guardians whose own card is in the game always bring it, when the format allows. */
const SIGNATURE: Record<number, string[]> = { 30: ['sheoldred-apocalypse'], 40: ['nicol-bolas-dragon-god'] };

type EffectSpec = { polarity: ModifierPolarity; rank: ModifierRank };
const good = (rank: ModifierRank): EffectSpec => ({ polarity: 'POSITIVE', rank });
const bad = (rank: ModifierRank): EffectSpec => ({ polarity: 'NEGATIVE', rank });

/** Kinds of table of each block, taken in turns: what falls on the player and on the guardian. */
const TABLES: ReadonlyArray<ReadonlyArray<readonly [EffectSpec, EffectSpec]>> = [
  [[good(1), good(1)], [bad(1), bad(1)]],
  [[bad(1), good(1)], [good(2), good(2)], [bad(1), bad(1)]],
  [[bad(2), good(1)], [good(2), good(3)], [bad(1), good(2)]],
  [[bad(2), good(2)], [good(1), good(3)], [bad(2), good(3)]],
  [[bad(2), good(3)], [bad(3), good(2)], [bad(3), good(3)]],
];

export interface CareerTowerFloor {
  floor: number;
  stratum: (typeof CAREER_TOWER_STRATA)[number];
  boss: boolean;
  guardian: CareerOpponentDef;
  difficulty: DuelDifficulty;
  /** Life the guardian has over the player. */
  extraLife: number;
  fee: number;
  gold: number;
  effects: readonly [EffectSpec, EffectSpec];
  boon: CareerBoon;
}

const boon = (floor: number, kind: CareerBoonKind, amount: number): CareerBoon => ({ floor, kind, amount });

/** What each floor leaves for the next win outside the tower. */
function boonOf(floor: number): CareerBoon {
  const block = Math.floor((floor - 1) / 10);
  switch (floor % 10) {
    case 1: return boon(floor, 'GOLD', 10 + block * 15);
    case 2: return boon(floor, 'XP', 25 + block * 25);
    case 3: return boon(floor, 'BOOSTERS', block >= 3 ? 2 : 1);
    case 4: return boon(floor, 'GOLD', 25 + block * 15);
    case 5: return boon(floor, 'FANS', 5 + block * 2);
    case 6: return boon(floor, 'BOOSTERS', 1 + Math.floor(block / 2));
    case 7: return boon(floor, 'GOLD', 40 + block * 15);
    case 8: return boon(floor, 'XP', 50 + block * 25);
    case 9: return boon(floor, 'MYTHIC', 1);
    default: return boon(floor, 'BOOSTERS', 10);
  }
}

export function getCareerTowerFloor(floor: number): CareerTowerFloor {
  const n = Math.max(1, Math.min(CAREER_TOWER_FLOORS, Math.round(floor)));
  const block = Math.floor((n - 1) / 10);
  const [name, portrait, title, style, colors] = GUARDIANS[n - 1];
  const boss = n % 10 === 0;
  return {
    floor: n,
    stratum: CAREER_TOWER_STRATA[block],
    boss,
    guardian: {
      id: `career-tower-guardian-${n}`,
      name,
      title,
      style,
      difficulty: block + 1,
      seed: 9100 + n * 613,
      colors: [...colors] as ColorKey[],
      signature: SIGNATURE[n],
      taste: 14,
      portrait,
    },
    difficulty: Math.min(6, 1 + Math.floor((n - 1) / 9)) as DuelDifficulty,
    extraLife: Math.round(n / 4) + (boss ? 4 : 0),
    fee: 15 + n,
    gold: 45 + n * 3 + (boss ? 40 : 0),
    effects: boss ? [bad(Math.min(3, 1 + Math.floor(block / 2)) as ModifierRank), good(Math.min(3, 1 + block) as ModifierRank)] : TABLES[block][(n - 1) % TABLES[block].length],
    boon: boonOf(n),
  };
}

/** Weakest and strongest decks the card pool of each format allows, on the scale shown to the player. */
const DECK_RANGE: Partial<Record<MtgFormatId, readonly [number, number]>> = {
  STANDARD: [57, 68],
  PAUPER: [57, 63],
  COMMANDER: [60, 72],
};

/** Deck strength of a floor: it rises from the bottom to the top of what the format has. */
export function getTowerDeckTarget(floor: number, formatId: MtgFormatId): number {
  const [low, high] = DECK_RANGE[formatId] ?? [57, 76];
  return low + ((high - low) * (floor - 1)) / (CAREER_TOWER_FLOORS - 1);
}

const TUNED = new Map<string, number>();

/** Finds the card strength that makes this style and these colours reach the strength of the floor. */
function tuneGuardian(guardian: CareerOpponentDef, formatId: MtgFormatId, target: number): CareerOpponentDef {
  const key = `${formatId}:${guardian.id}:${target}`;
  let power = TUNED.get(key);
  if (power === undefined) {
    let gap = Infinity;
    for (let tried = 40; tried <= 100; tried += 3) {
      const now = Math.abs(rateCareerOpponent({ ...guardian, power: tried }, formatId).overall - target);
      if (now < gap) {
        gap = now;
        power = tried;
      }
    }
    TUNED.set(key, power!);
  }
  return { ...guardian, power };
}

/** Floors beaten in the current climb. */
export const getCareerTowerProgress = (save: CareerSave): number => Math.min(CAREER_TOWER_FLOORS, save.tower?.floor ?? 0);

const PREFIX = 'career-tower-';
/** Tables opened by the five floor weekly door that came before the tower. */
const OLD_PREFIX = 'career-rift-';

/** The guardian waiting for the player, or null at the top. */
export function getCareerTowerEvent(save: CareerSave): CareerEventDef | null {
  const beaten = getCareerTowerProgress(save);
  if (beaten >= CAREER_TOWER_FLOORS) return null;
  const { floor, boss, fee, gold, difficulty, guardian } = getCareerTowerFloor(beaten + 1);
  return {
    id: `${PREFIX}${save.tower?.clears ?? 0}-${floor}`,
    type: 'RIFT',
    label: `Torre, andar ${floor}: ${guardian.name}`,
    description: boss ? 'Chefe do bloco. Vale um pacote de 10 boosters.' : 'Perder não derruba você: é só pagar e tentar de novo.',
    arenaFormat: '1V1',
    entryCost: fee,
    rewardGold: gold,
    difficulty,
  };
}

const floorOfEvent = (eventId: string) => Number(eventId.slice(eventId.lastIndexOf('-') + 1));

/** The guardian at the table. The chosen difficulty of the career and past climbs move their strength. */
export function getCareerTowerOpponent(save: CareerSave, event: CareerEventDef): CareerOpponentDef {
  const { floor, guardian } = getCareerTowerFloor(floorOfEvent(event.id));
  const extra = getCareerHardness(save).shift * 3 + Math.min(5, save.tower?.clears ?? 0);
  return tuneGuardian(guardian, save.formatId, getTowerDeckTarget(floor, save.formatId) + extra);
}

export const getCareerTowerExtraLife = (save: CareerSave, event: CareerEventDef): number | undefined =>
  event.type === 'RIFT' ? (getCareerTowerFloor(floorOfEvent(event.id)).extraLife + Math.min(5, save.tower?.clears ?? 0) * 4) || undefined : undefined;

/** Same effects until the floor is beaten, so the deck can be prepared for them. */
export function getCareerTowerEffects(save: CareerSave, event: CareerEventDef): TableEffects | undefined {
  if (event.type !== 'RIFT') return undefined;
  const [mine, theirs] = getCareerTowerFloor(floorOfEvent(event.id)).effects;
  let seed = save.rngSeed >>> 0;
  for (let i = 0; i < event.id.length; i += 1) seed = Math.imul(seed ^ event.id.charCodeAt(i), 16777619) >>> 0;
  let draw = 0;
  return pickTableEffects(() => careerRandom(seed, draw++), mine, theirs);
}

export interface CareerTableEffect {
  mine: boolean;
  name: string;
  text: string;
  good: boolean;
  rank: ModifierRank;
}

export function describeTableEffects(effects: TableEffects): CareerTableEffect[] {
  return ([['player', true], ['rival', false]] as const).flatMap(([side, mine]) => {
    const { id, rank } = effects[side];
    const def = TOWER_MODIFIERS_BY_ID.get(id);
    return def ? [{ mine, name: def.name, text: def.tiers[rank], good: def.polarity === 'POSITIVE', rank }] : [];
  });
}

/** Moves one floor up and keeps its bonus. A duel left over from another climb does not count. */
export function climbCareerTower(save: CareerSave, eventId: string): { save: CareerSave; floor: number; boon: CareerBoon } | null {
  const current = getCareerTowerEvent(save);
  if (!current || (current.id !== eventId && !eventId.startsWith(OLD_PREFIX))) return null;
  const floor = getCareerTowerProgress(save) + 1;
  const earned = boonOf(floor);
  return {
    floor,
    boon: earned,
    save: {
      ...save,
      tower: { floor, best: Math.max(floor, save.tower?.best ?? 0), clears: save.tower?.clears ?? 0 },
      boons: [...(save.boons ?? []), earned],
    },
  };
}

/** From the top back to the first floor: guardians come back stronger and the bonuses can be won again. */
export function restartCareerTower(save: CareerSave): CareerSave {
  if (getCareerTowerProgress(save) < CAREER_TOWER_FLOORS) return save;
  return { ...save, tower: { floor: 0, best: CAREER_TOWER_FLOORS, clears: (save.tower?.clears ?? 0) + 1 } };
}

// ---------------------------------------------------------------------------
// Bonuses waiting for a win outside the tower
// ---------------------------------------------------------------------------

export const CAREER_BOON_KINDS: ReadonlyArray<CareerBoonKind> = ['GOLD', 'BOOSTERS', 'XP', 'FANS', 'MYTHIC'];

/** The next win outside the tower spends one bonus of each kind, oldest first; the others wait. */
export function getNextCareerBoons(save: Pick<CareerSave, 'boons'>): CareerBoon[] {
  return CAREER_BOON_KINDS.flatMap((kind) => save.boons?.find((b) => b.kind === kind) ?? []);
}

export function describeCareerBoon({ kind, amount }: CareerBoon): string {
  switch (kind) {
    case 'GOLD': return `+${amount}% de Gold`;
    case 'XP': return `+${amount}% de XP`;
    case 'FANS': return `+${amount} de torcida`;
    case 'MYTHIC': return 'mítica garantida no próximo booster';
    default: return amount === 1 ? '1 booster' : `pacote de ${amount} boosters`;
  }
}
