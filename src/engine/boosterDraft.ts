import type { DuelDifficulty } from './arenaDuel';
import { ALL_CARDS, CARDS_BY_ID } from './catalog';
import { LIMITED_SET_CODE_BY_ID } from './limitedPool';
import {
  DEFAULT_LIMITED_EXPANSION_ID,
  LIMITED_EXPANSIONS_BY_ID,
} from './limitedExpansions';
import { autoBuildDeck, getCardPower, type ColorKey } from './deckRating';
import { isOfficialMtgCard } from './scryfallArt';
import type { AiProfile, CardDef, DeckEntry, ManaColor } from './types';

export type LimitedBotSkill = 'EASY' | 'MEDIUM' | 'HARD';

export interface LimitedBotSkillDef {
  id: LimitedBotSkill;
  label: string;
  subtitle: string;
  duelStarsLabel: string;
}

export const LIMITED_BOT_SKILLS: ReadonlyArray<LimitedBotSkillDef> = [
  {
    id: 'EASY',
    label: 'Fácil',
    subtitle: 'Escolhem sem muito critério e jogam de forma simples.',
    duelStarsLabel: 'IA 1★–2★',
  },
  {
    id: 'MEDIUM',
    label: 'Médio',
    subtitle: 'Fecham duas cores e montam decks coerentes.',
    duelStarsLabel: 'IA 3★–4★',
  },
  {
    id: 'HARD',
    label: 'Difícil',
    subtitle: 'Disputam as melhores cartas com você e jogam no limite.',
    duelStarsLabel: 'IA 5★–6★ Ω',
  },
];

export const DRAFT_POD_SIZE = 8;
export const DRAFT_PACKS_PER_PLAYER = 3;
export const SEALED_PACKS_PER_PLAYER = 6;
export const DRAFT_CARDS_PER_PACK = 14;
export const DRAFT_MIN_DECK_SIZE = 40;
const DRAFT_STORAGE_KEY = 'scanforge-booster-draft-v1';

export type LimitedModeId =
  | 'QUICK_DRAFT'
  | 'PICK_TWO_DRAFT'
  | 'PREMIER_DRAFT'
  | 'TRADITIONAL_DRAFT'
  | 'SEALED';

export interface LimitedModeDef {
  id: LimitedModeId;
  name: string;
  badge: string;
  description: string;
  isSealed: boolean;
  pickTimerSeconds: number | null; // null = sem limite de tempo
  bestOf: 1 | 3;
  fixedRounds: number | null; // 3 for Traditional Draft
  maxWins: number;
  maxLosses: number;
  rewardMultiplier: number;
}

export const LIMITED_MODES: ReadonlyArray<LimitedModeDef> = [
  {
    id: 'QUICK_DRAFT',
    name: 'Draft rápido',
    badge: 'Sem relógio',
    description:
      'Escolha com calma, uma carta por vez, numa mesa de 8. Depois jogue até 7 vitórias ou 3 derrotas.',
    isSealed: false,
    pickTimerSeconds: null,
    bestOf: 1,
    fixedRounds: null,
    maxWins: 7,
    maxLosses: 3,
    rewardMultiplier: 1.0,
  },
  {
    id: 'PICK_TWO_DRAFT',
    name: 'Duas por vez',
    badge: 'Mesa de 4',
    description:
      'Mesa menor em que você leva duas cartas de cada pacote. Termina mais rápido e os decks saem mais fortes.',
    isSealed: false,
    pickTimerSeconds: null,
    bestOf: 1,
    fixedRounds: null,
    maxWins: 7,
    maxLosses: 3,
    rewardMultiplier: 1.15,
  },
  {
    id: 'PREMIER_DRAFT',
    name: 'Draft com relógio',
    badge: '45 segundos por escolha',
    description:
      'O mesmo draft de 8 jogadores com tempo para decidir. Paga 40% a mais.',
    isSealed: false,
    pickTimerSeconds: 45,
    bestOf: 1,
    fixedRounds: null,
    maxWins: 7,
    maxLosses: 3,
    rewardMultiplier: 1.4,
  },
  {
    id: 'TRADITIONAL_DRAFT',
    name: 'Melhor de três',
    badge: '45 segundos por escolha',
    description:
      'Três rodadas, cada uma em melhor de três partidas. Você pode mexer no deck entre elas.',
    isSealed: false,
    pickTimerSeconds: 45,
    bestOf: 3,
    fixedRounds: 3,
    maxWins: 3,
    maxLosses: 3,
    rewardMultiplier: 1.5,
  },
  {
    id: 'SEALED',
    name: 'Selado',
    badge: 'Sem escolhas',
    description:
      'Abra 6 boosters de uma vez e monte o deck com as 84 cartas. Até 7 vitórias ou 3 derrotas.',
    isSealed: true,
    pickTimerSeconds: null,
    bestOf: 1,
    fixedRounds: null,
    maxWins: 7,
    maxLosses: 3,
    rewardMultiplier: 1.25,
  },
];

export const LIMITED_MODES_BY_ID = new Map(LIMITED_MODES.map((m) => [m.id, m]));

export type DraftPhase = 'DRAFTING' | 'DECKBUILD' | 'TOURNAMENT' | 'FINISHED';
export type PassDirection = 'LEFT' | 'RIGHT';

export interface DraftBotSeat {
  seatIndex: number; // 1..7 (0 is human)
  id: string;
  name: string;
  title: string;
  portraitScryfall: string;
  aiProfile: AiProfile;
  preferredColors: ManaColor[];
  pickedCardIds: string[];
  builtDeckCardIds: string[];
}

export interface DraftRoundMatch {
  round: number; // 1..9
  stageLabel: string;
  opponentSeatIndex: number;
  difficulty: DuelDifficulty;
  bestOf: 1 | 3;
  playerGamesWon: number;
  botGamesWon: number;
  result?: 'WIN' | 'LOSS';
}

export interface BoosterDraftState {
  draftId: string;
  modeId: LimitedModeId;
  expansionId?: string;
  botSkill: LimitedBotSkill;
  phase: DraftPhase;
  packNumber: number; // 1..3
  pickNumber: number; // 1..14
  picksLeftInCurrentPass?: number; // 2 -> 1 in Pick-Two Draft before rotating pack
  passDirection: PassDirection;
  packsInSeats: string[][];
  playerPool: string[]; // 42 cards (Draft) or 84 cards (Sealed)
  playerMainNonLands: DeckEntry[];
  playerBasicLands: Record<'plains' | 'island' | 'swamp' | 'mountain' | 'forest', number>;
  bots: DraftBotSeat[];
  rounds: DraftRoundMatch[];
  currentRoundIndex: number;
  wins: number;
  losses: number;
  rewardClaimed: boolean;
}

export interface DraftMetaStats {
  draftsCompleted: number;
  trophies30: number;
  totalMatchWins: number;
}

export interface DraftPersistedPayload {
  draft: BoosterDraftState | null;
  meta: DraftMetaStats;
}

const DEFAULT_META: DraftMetaStats = {
  draftsCompleted: 0,
  trophies30: 0,
  totalMatchWins: 0,
};

const BOT_PROFILES: ReadonlyArray<{
  name: string;
  title: string;
  portrait: string;
  profile: AiProfile;
}> = [
  { name: 'Lyra, Estrategista', title: 'Lugar 2 da mesa', portrait: 'Serra Angel', profile: 'CONTROL' },
  { name: 'Kael, Lâmina Rápida', title: 'Lugar 3 da mesa', portrait: 'Goblin Guide', profile: 'AGGRO' },
  { name: 'Vex, Sábio da Pilha', title: 'Lugar 4 da mesa', portrait: 'Snapcaster Mage', profile: 'CONTROL' },
  { name: 'Talia, Guardiã', title: 'Lugar 5 da mesa', portrait: 'Thalia, Guardian of Thraben', profile: 'AGGRO' },
  { name: 'Orin, Druida Ancestral', title: 'Lugar 6 da mesa', portrait: 'Primeval Titan', profile: 'RAMP' },
  { name: 'Nyx, Sombra Dimir', title: 'Lugar 7 da mesa', portrait: 'Vampire Nighthawk', profile: 'CONTROL' },
  { name: 'Rakan, Forjador', title: 'Lugar 8 da mesa', portrait: 'Steel Overseer', profile: 'COMBO' },
];

const BASIC_LAND_IDS = new Set([
  'plains',
  'island',
  'swamp',
  'mountain',
  'forest',
]);

const COLOR_TO_BASIC: Record<
  Exclude<ManaColor, 'C'>,
  'plains' | 'island' | 'swamp' | 'mountain' | 'forest'
> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

export interface BreadClassification {
  letter: 'B' | 'R' | 'E' | 'A' | 'D';
  label: string;
  badgeClass: string;
}

/**
 * Classifies any card using the official MTG Limited BREAD heuristic.
 */
export function classifyCardBread(card: CardDef): BreadClassification {
  if (
    card.tierCap === 'MYTHIC' ||
    card.tierCap === 'RELIC' ||
    (card.tierCap === 'RARE' && (card.cmc >= 4 || (card.power ?? 0) >= 4))
  ) {
    return {
      letter: 'B',
      label: 'Bomba',
      badgeClass: 'border-orange-400/80 bg-orange-950/90 text-orange-200',
    };
  }
  if (
    card.rulesId.includes('DAMAGE') ||
    card.rulesId.includes('DEAL_') ||
    card.rulesId.includes('BURN') ||
    card.rulesId.includes('TORCH') ||
    card.rulesId.includes('EXILE') ||
    card.rulesId.includes('DESTROY') ||
    card.rulesId.includes('COUNTER') ||
    card.rulesId.includes('KILL') ||
    card.rulesId.includes('REMOVAL')
  ) {
    return {
      letter: 'R',
      label: 'Remoção',
      badgeClass: 'border-rose-400/80 bg-rose-950/90 text-rose-200',
    };
  }
  if (
    card.type === 'CREATURE' &&
    (card.keywords.includes('FLYING') ||
      card.keywords.includes('MENACE') ||
      card.keywords.includes('TRAMPLE') ||
      card.keywords.includes('DEATHTOUCH'))
  ) {
    return {
      letter: 'E',
      label: 'Evasão',
      badgeClass: 'border-sky-400/80 bg-sky-950/90 text-sky-200',
    };
  }
  if (card.type === 'CREATURE' && card.cmc <= 3) {
    return {
      letter: 'A',
      label: 'Curva',
      badgeClass: 'border-emerald-400/80 bg-emerald-950/90 text-emerald-200',
    };
  }
  return {
    letter: 'D',
    label: 'Apoio',
    badgeClass: 'border-slate-400/60 bg-slate-900/90 text-slate-300',
  };
}

function getDraftablePool(): {
  rares: CardDef[];
  uncommons: CardDef[];
  commons: CardDef[];
  nonBasicLands: CardDef[];
  basicLands: CardDef[];
  allPlayable: CardDef[];
} {
  const allPlayable = ALL_CARDS.filter((c) => isOfficialMtgCard(c.id));
  const basicLands = allPlayable.filter((c) => BASIC_LAND_IDS.has(c.id));
  const nonBasicLands = allPlayable.filter(
    (c) => c.type === 'LAND' && !BASIC_LAND_IDS.has(c.id)
  );
  const nonLands = allPlayable.filter((c) => c.type !== 'LAND');
  const rares = nonLands.filter(
    (c) => c.tierCap === 'RARE' || c.tierCap === 'MYTHIC' || c.tierCap === 'RELIC'
  );
  const uncommons = nonLands.filter((c) => c.tierCap === 'UNCOMMON');
  const commons = nonLands.filter((c) => c.tierCap === 'COMMON');
  return { rares, uncommons, commons, nonBasicLands, basicLands, allPlayable };
}

function pickRandomUnique(
  pool: CardDef[],
  count: number,
  exclude: Set<string>,
  usedSets?: Set<string>
): string[] {
  const candidates = pool.filter((c) => !exclude.has(c.id));
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);

  // First pass: prefer cards from sets/collections not yet used in this booster
  const chosen: string[] = [];
  if (usedSets) {
    for (const c of shuffled) {
      if (chosen.length >= count) break;
      const setCode = LIMITED_SET_CODE_BY_ID[c.id] ?? c.regionTag;
      if (setCode && usedSets.has(setCode)) continue;
      exclude.add(c.id);
      if (setCode) usedSets.add(setCode);
      chosen.push(c.id);
    }
  }

  // Fallback pass if pool ran out of distinct set codes
  if (chosen.length < count) {
    for (const c of shuffled) {
      if (chosen.length >= count) break;
      if (exclude.has(c.id)) continue;
      exclude.add(c.id);
      const setCode = LIMITED_SET_CODE_BY_ID[c.id] ?? c.regionTag;
      if (usedSets && setCode) usedSets.add(setCode);
      chosen.push(c.id);
    }
  }
  return chosen;
}

/**
 * Generates an authentic 14-card MTG Play Booster (Booster de Jogo):
 * - Avoids duplicate cards AND avoids repeating the same collection/set inside the pack
 * - Slot 11: 1 Guaranteed Rare/Mythic
 * - Slot 7: Common or 12.5% "The List / Special Guest" Rare/Mythic
 * - Slots 13–14: 2 Wildcards (up to 4 Rares/Mythics per pack)
 * - Slots 8–10: 3 Uncommons
 * - Slot 12: 1 Land Slot (stays in Draft — 50% Non-Basic Dual Land)
 * - Slots 1–6: 6 Commons
 */
export function generateDraftPack(expansionId?: string): string[] {
  const { rares, uncommons, commons, nonBasicLands, basicLands, allPlayable } =
    getDraftablePool();
  const exp = expansionId ? LIMITED_EXPANSIONS_BY_ID.get(expansionId) : undefined;
  const profile = exp?.packProfile;

  const weightPool = (cards: CardDef[]): CardDef[] => {
    if (!profile) return cards;
    const weighted: CardDef[] = [];
    for (const c of cards) {
      weighted.push(c);
      const matchesColor =
        profile.colorBias?.some((col) => c.colors.includes(col)) ?? false;
      const matchesType =
        (profile.preferCreatures && c.type === 'CREATURE') ||
        (profile.preferSpells && (c.type === 'INSTANT' || c.type === 'SORCERY'));
      if (matchesColor || matchesType) {
        weighted.push(c);
      }
    }
    return weighted;
  };

  const wRares = weightPool(rares);
  const wUncommons = weightPool(uncommons);
  const wCommons = weightPool(commons);

  const used = new Set<string>();
  const usedSets = new Set<string>();
  const pack: string[] = [];

  const guaranteedRares = 1 + (profile?.extraRares ?? 0);
  pack.push(...pickRandomUnique(wRares, guaranteedRares, used, usedSets));

  if (Math.random() < 0.125) {
    pack.push(...pickRandomUnique(wRares, 1, used, usedSets));
  } else {
    pack.push(...pickRandomUnique(wCommons, 1, used, usedSets));
  }

  for (let w = 0; w < 2; w += 1) {
    const roll = Math.random();
    if (roll < 0.22) {
      pack.push(...pickRandomUnique(wRares, 1, used, usedSets));
    } else if (roll < 0.6) {
      pack.push(...pickRandomUnique(wUncommons, 1, used, usedSets));
    } else {
      pack.push(...pickRandomUnique(wCommons, 1, used, usedSets));
    }
  }

  pack.push(...pickRandomUnique(wUncommons, 3, used, usedSets));

  if (nonBasicLands.length > 0 && Math.random() < 0.5) {
    pack.push(...pickRandomUnique(nonBasicLands, 1, used, usedSets));
  } else if (basicLands.length > 0) {
    pack.push(...pickRandomUnique(basicLands, 1, used, usedSets));
  }

  const remainingCommons = Math.max(0, DRAFT_CARDS_PER_PACK - pack.length);
  if (remainingCommons > 0) {
    pack.push(...pickRandomUnique(wCommons, remainingCommons, used, usedSets));
  }

  if (pack.length < DRAFT_CARDS_PER_PACK) {
    pack.push(
      ...pickRandomUnique(
        allPlayable,
        DRAFT_CARDS_PER_PACK - pack.length,
        used,
        usedSets
      )
    );
  }
  return pack.slice(0, DRAFT_CARDS_PER_PACK);
}

function scoreCardForBot(
  card: CardDef,
  bot: DraftBotSeat,
  skill: LimitedBotSkill = 'MEDIUM'
): number {
  let score = 0;

  // EASY bots pick loosely with high variance (beginner drafters)
  if (skill === 'EASY') {
    score = card.type === 'CREATURE' ? 4 : 2.5;
    if (card.tierCap === 'RARE' || card.tierCap === 'MYTHIC') score += 3;
    return score + Math.random() * 5.5;
  }

  // MEDIUM & HARD follow BREAD (Bombs, Removal, Evasion, Aggro, Duds)
  if (card.tierCap === 'MYTHIC' || card.tierCap === 'RELIC') score += 9.5;
  else if (card.tierCap === 'RARE') score += 7.5;
  else if (card.tierCap === 'UNCOMMON') score += 4.5;
  else score += 2.5;

  const isRemoval =
    card.rulesId.includes('DAMAGE') ||
    card.rulesId.includes('DEAL_') ||
    card.rulesId.includes('BURN') ||
    card.rulesId.includes('TORCH') ||
    card.rulesId.includes('EXILE') ||
    card.rulesId.includes('DESTROY') ||
    card.rulesId.includes('COUNTER') ||
    card.rulesId.includes('KILL') ||
    card.rulesId.includes('REMOVAL');

  if (isRemoval) {
    score += skill === 'HARD' ? 4.8 : 3.2;
  }

  if (card.type === 'CREATURE') {
    score += card.cmc >= 2 && card.cmc <= 4 ? 2.8 : 1.5;
    if (
      card.keywords.includes('FLYING') ||
      card.keywords.includes('DEATHTOUCH') ||
      card.keywords.includes('LIFELINK')
    ) {
      score += skill === 'HARD' ? 2.4 : 1.5;
    }
  }

  // HARD bots actively optimize their 2-3 CMC curve & penalize too many 5+ drops
  if (skill === 'HARD') {
    let twoDrops = 0;
    let highDrops = 0;
    for (const cid of bot.pickedCardIds) {
      const c = CARDS_BY_ID.get(cid);
      if (!c || c.type === 'LAND') continue;
      if (c.cmc <= 2) twoDrops += 1;
      if (c.cmc >= 5) highDrops += 1;
    }
    if (card.type === 'CREATURE' && card.cmc <= 2 && twoDrops < 6) {
      score += 2.5;
    }
    if (card.cmc >= 5 && highDrops >= 4) {
      score -= 3.2;
    }
  }

  const cardColors = card.colors.filter((c) => c !== 'C');
  if (cardColors.length === 0) {
    score += 2.4;
  } else if (bot.preferredColors.length > 0) {
    const matches = cardColors.filter((c) => bot.preferredColors.includes(c)).length;
    if (matches === cardColors.length) {
      score += skill === 'HARD' ? 6.0 : 4.5;
    } else if (matches > 0) {
      score += 1.2;
    } else if (bot.preferredColors.length >= 2) {
      score -= skill === 'HARD' ? 4.5 : 2.5;
    }
  }

  return score + Math.random() * (skill === 'HARD' ? 0.25 : 0.7);
}

function botPickFromPack(
  bot: DraftBotSeat,
  pack: string[],
  skill: LimitedBotSkill
): {
  pickedId: string;
  remainingPack: string[];
  updatedBot: DraftBotSeat;
} {
  if (pack.length === 0) {
    return { pickedId: '', remainingPack: [], updatedBot: bot };
  }

  let bestIdx = 0;
  let bestScore = -999;
  for (let i = 0; i < pack.length; i += 1) {
    const def = CARDS_BY_ID.get(pack[i]);
    if (!def) continue;
    const sc = scoreCardForBot(def, bot, skill);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = i;
    }
  }

  const pickedId = pack[bestIdx];
  const remainingPack = pack.filter((_, idx) => idx !== bestIdx);
  const pickedDef = CARDS_BY_ID.get(pickedId);

  const nextPicked = [...bot.pickedCardIds, pickedId];
  const colorCounts = new Map<ManaColor, number>();
  for (const cid of nextPicked) {
    const c = CARDS_BY_ID.get(cid);
    if (!c) continue;
    for (const col of c.colors) {
      if (col === 'C') continue;
      colorCounts.set(col, (colorCounts.get(col) ?? 0) + 1);
    }
  }
  const topColors = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([col]) => col);

  const nextPreferred =
    topColors.length > 0
      ? topColors
      : pickedDef?.colors.filter((c) => c !== 'C').slice(0, 2) ?? bot.preferredColors;

  return {
    pickedId,
    remainingPack,
    updatedBot: {
      ...bot,
      preferredColors: nextPreferred,
      pickedCardIds: nextPicked,
    },
  };
}

export function computeAutoBasicLands(
  mainNonLands: DeckEntry[],
  targetTotal = DRAFT_MIN_DECK_SIZE
): Record<'plains' | 'island' | 'swamp' | 'mountain' | 'forest', number> {
  const nonLandCount = mainNonLands.reduce((s, e) => s + e.qty, 0);
  const neededLands = Math.max(12, Math.min(20, targetTotal - nonLandCount));

  const colorWeights: Record<Exclude<ManaColor, 'C'>, number> = {
    W: 0,
    U: 0,
    B: 0,
    R: 0,
    G: 0,
  };

  for (const entry of mainNonLands) {
    const def = CARDS_BY_ID.get(entry.cardId);
    if (!def || def.type === 'LAND') continue;
    for (const col of def.colors) {
      if (col === 'C') continue;
      colorWeights[col] += entry.qty;
    }
  }

  const activeColors = (
    Object.entries(colorWeights) as Array<[Exclude<ManaColor, 'C'>, number]>
  ).filter(([, w]) => w > 0);

  const result = {
    plains: 0,
    island: 0,
    swamp: 0,
    mountain: 0,
    forest: 0,
  };

  if (activeColors.length === 0) {
    result.plains = Math.ceil(neededLands / 2);
    result.island = Math.floor(neededLands / 2);
    return result;
  }

  const totalWeight = activeColors.reduce((s, [, w]) => s + w, 0);
  let assigned = 0;

  for (let i = 0; i < activeColors.length; i += 1) {
    const [col, w] = activeColors[i];
    const landKey = COLOR_TO_BASIC[col];
    const qty =
      i === activeColors.length - 1
        ? neededLands - assigned
        : Math.max(1, Math.round((w / totalWeight) * neededLands));
    result[landKey] = Math.max(0, qty);
    assigned += result[landKey];
  }

  return result;
}

function buildBot40CardDeck(
  bot: DraftBotSeat,
  skill: LimitedBotSkill = 'MEDIUM'
): string[] {
  if (skill !== 'EASY') {
    return buildLimitedDeck(bot.pickedCardIds).flatMap((entry) =>
      Array.from({ length: entry.qty }, () => entry.cardId)
    );
  }
  const scored = bot.pickedCardIds
    .map((id) => ({ id, def: CARDS_BY_ID.get(id) }))
    .filter((x): x is { id: string; def: CardDef } => Boolean(x.def && x.def.type !== 'LAND'))
    .map((x) => ({ ...x, score: scoreCardForBot(x.def, bot, skill) }))
    .sort((a, b) => b.score - a.score);

  const chosenSpells = scored.slice(0, 23).map((x) => x.id);
  const entryMap = new Map<string, number>();
  for (const id of chosenSpells) {
    entryMap.set(id, (entryMap.get(id) ?? 0) + 1);
  }
  const entries: DeckEntry[] = [...entryMap.entries()].map(([cardId, qty]) => ({
    cardId,
    qty,
  }));

  const lands = computeAutoBasicLands(entries, DRAFT_MIN_DECK_SIZE);
  const fullDeck = [...chosenSpells];
  (Object.entries(lands) as Array<[keyof typeof lands, number]>).forEach(
    ([landId, qty]) => {
      for (let i = 0; i < qty; i += 1) fullDeck.push(landId);
    }
  );
  return fullDeck;
}

/** Strongest 40 cards of a drafted pool, in at most two colours, lands included. */
export function buildLimitedDeck(pool: ReadonlyArray<string>): DeckEntry[] {
  const owned: Record<string, number> = {};
  for (const id of pool) owned[id] = (owned[id] ?? 0) + 1;
  return autoBuildDeck({ owned, formatId: 'CASUAL', limited: true });
}

export type DraftBasics = BoosterDraftState['playerBasicLands'];

/** The draft save keeps basic lands apart from the drafted cards. */
export function splitDraftDeck(entries: ReadonlyArray<DeckEntry>): {
  mainNonLands: DeckEntry[];
  basicLands: DraftBasics;
} {
  const basicLands: DraftBasics = { plains: 0, island: 0, swamp: 0, mountain: 0, forest: 0 };
  const mainNonLands: DeckEntry[] = [];
  for (const entry of entries) {
    if (BASIC_LAND_IDS.has(entry.cardId)) basicLands[entry.cardId as keyof DraftBasics] = entry.qty;
    else if (entry.qty > 0) mainNonLands.push(entry);
  }
  return { mainNonLands, basicLands };
}

export function getDraftDeckEntries(draft: BoosterDraftState): DeckEntry[] {
  return [
    ...draft.playerMainNonLands,
    ...Object.entries(draft.playerBasicLands)
      .filter(([, qty]) => qty > 0)
      .map(([cardId, qty]) => ({ cardId, qty })),
  ];
}

const buildInitialPlayerMaindeck = (pool: string[]) => splitDraftDeck(buildLimitedDeck(pool));

/** The two colours the picks point to. Empty until there is something to read. */
export function getDraftColors(pool: ReadonlyArray<string>): ColorKey[] {
  if (pool.length < 3) return [];
  const weight = new Map<ColorKey, number>();
  for (const id of pool) {
    const card = CARDS_BY_ID.get(id);
    if (!card || card.type === 'LAND') continue;
    for (const color of card.colors) {
      if (color !== 'C') weight.set(color, (weight.get(color) ?? 0) + Math.max(1, getCardPower(card) - 40));
    }
  }
  return [...weight].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([color]) => color);
}

export interface DraftSuggestion {
  index: number;
  reason: string;
}

const COLOR_PT: Record<ColorKey, string> = { W: 'branco', U: 'azul', B: 'preto', R: 'vermelho', G: 'verde' };

/** Best pick for this pack: raw strength first, then the player's colours and curve. */
export function suggestDraftPick(
  pack: ReadonlyArray<string>,
  pool: ReadonlyArray<string>
): DraftSuggestion | null {
  const colors = getDraftColors(pool);
  // Early picks stay open to any colour; later ones cost more when they do not fit.
  const commitment = Math.min(1, pool.length / 18);
  const cheap = pool.filter((id) => {
    const card = CARDS_BY_ID.get(id);
    return card && card.type !== 'LAND' && card.cmc <= 2;
  }).length;
  const wantsCheap = pool.length >= 12 && cheap < pool.length * 0.25;

  let best: (DraftSuggestion & { score: number }) | null = null;
  pack.forEach((id, index) => {
    const card = CARDS_BY_ID.get(id);
    if (!card) return;
    const own = card.colors.filter((c): c is ColorKey => c !== 'C');
    const fits = own.every((c) => colors.includes(c));
    let score = card.type === 'LAND' ? (BASIC_LAND_IDS.has(id) ? 0 : 38) : getCardPower(card);
    if (colors.length > 0 && !fits) score -= 34 * commitment;
    else if (colors.length > 0 && own.length > 0) score += 6 * commitment;
    if (own.length > 1 && pool.length < 6) score -= 4;
    if (wantsCheap && card.type === 'CREATURE' && card.cmc <= 2) score += 7;
    if (best && score <= best.score) return;

    const kind = classifyCardBread(card);
    const why =
      kind.letter === 'B'
        ? 'Carta que decide partidas'
        : kind.letter === 'R'
          ? 'Remoção, sempre útil'
          : wantsCheap && card.cmc <= 2 && card.type !== 'LAND'
            ? 'Faltam jogadas baratas no seu deck'
            : kind.letter === 'E'
              ? 'Criatura difícil de bloquear'
              : 'A mais forte deste pacote';
    const colorNote =
      colors.length > 0 && own.length > 0 && fits
        ? `, e combina com o seu ${own.map((c) => COLOR_PT[c]).join(' e ')}`
        : colors.length === 2 && own.length > 0
          ? ', mesmo fora das suas cores'
          : '';
    best = { index, score, reason: `${why}${colorNote}.` };
  });
  return best;
}

function buildRoundMatch(
  roundNumber: number,
  mode: LimitedModeDef,
  opponentSeatIndex: number,
  botSkill: LimitedBotSkill = 'MEDIUM'
): DraftRoundMatch {
  const diff: DuelDifficulty =
    botSkill === 'EASY'
      ? roundNumber <= 2
        ? 1
        : 2
      : botSkill === 'HARD'
        ? roundNumber <= 2
          ? 5
          : 6
        : roundNumber <= 2
          ? 3
          : 4;
  const stageLabel =
    mode.fixedRounds === 3
      ? roundNumber === 1
        ? 'Rodada 1'
        : roundNumber === 2
          ? 'Rodada 2'
          : 'Rodada 3, a decisiva'
      : `Partida ${roundNumber}`;
  return {
    round: roundNumber,
    stageLabel,
    opponentSeatIndex,
    difficulty: diff,
    bestOf: mode.bestOf,
    playerGamesWon: 0,
    botGamesWon: 0,
  };
}

export function loadDraftState(): DraftPersistedPayload {
  if (typeof window === 'undefined') {
    return { draft: null, meta: { ...DEFAULT_META } };
  }
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { draft: null, meta: { ...DEFAULT_META } };
    const parsed = JSON.parse(raw) as Partial<DraftPersistedPayload>;
    const d = parsed.draft ?? null;
    if (d && !d.modeId) {
      d.modeId = 'TRADITIONAL_DRAFT';
    }
    if (d && !d.botSkill) {
      d.botSkill = 'MEDIUM';
    }
    return {
      draft: d,
      meta: {
        draftsCompleted: Number(parsed.meta?.draftsCompleted ?? 0),
        trophies30: Number(parsed.meta?.trophies30 ?? 0),
        totalMatchWins: Number(parsed.meta?.totalMatchWins ?? 0),
      },
    };
  } catch {
    return { draft: null, meta: { ...DEFAULT_META } };
  }
}

export function saveDraftState(payload: DraftPersistedPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function startNewBoosterDraft(
  modeId: LimitedModeId = 'QUICK_DRAFT',
  botSkill: LimitedBotSkill = 'MEDIUM',
  expansionId: string = DEFAULT_LIMITED_EXPANSION_ID
): DraftPersistedPayload {
  const prev = loadDraftState();
  const mode = LIMITED_MODES_BY_ID.get(modeId) ?? LIMITED_MODES[0];
  const exp = LIMITED_EXPANSIONS_BY_ID.get(expansionId);
  const isPickTwo = modeId === 'PICK_TWO_DRAFT';
  const podSize = isPickTwo ? 4 : DRAFT_POD_SIZE;
  const botProfiles = isPickTwo ? BOT_PROFILES.slice(0, 3) : BOT_PROFILES;

  const bots: DraftBotSeat[] = botProfiles.map((bp, i) => ({
    seatIndex: i + 1,
    id: `draft-bot-${i + 1}`,
    name: bp.name,
    title: bp.title,
    portraitScryfall: bp.portrait,
    aiProfile: bp.profile,
    preferredColors: [],
    pickedCardIds: [],
    builtDeckCardIds: [],
  }));

  const shuffledBotIndices = bots
    .map((b) => b.seatIndex)
    .sort(() => Math.random() - 0.5);

  // Build initial rounds (3 fixed for Traditional Draft, or 1st match for 7W/3L modes)
  const initialRounds: DraftRoundMatch[] =
    mode.fixedRounds === 3
      ? [
          buildRoundMatch(1, mode, shuffledBotIndices[0], botSkill),
          buildRoundMatch(2, mode, shuffledBotIndices[1 % shuffledBotIndices.length], botSkill),
          buildRoundMatch(3, mode, shuffledBotIndices[2 % shuffledBotIndices.length], botSkill),
        ]
      : [buildRoundMatch(1, mode, shuffledBotIndices[0], botSkill)];

  // SEALED DECK: Open 6 Play Boosters (84 cards) immediately and jump straight to 40-card Deckbuild!
  if (mode.isSealed) {
    const playerPool: string[] = [];
    for (let p = 0; p < SEALED_PACKS_PER_PLAYER; p += 1) {
      playerPool.push(...generateDraftPack(exp?.id));
    }

    const sealedBots = bots.map((b) => {
      const botPool: string[] = [];
      for (let p = 0; p < SEALED_PACKS_PER_PLAYER; p += 1) {
        botPool.push(...generateDraftPack(exp?.id));
      }
      const colorCounts = new Map<ManaColor, number>();
      for (const cid of botPool) {
        const c = CARDS_BY_ID.get(cid);
        if (!c) continue;
        for (const col of c.colors) {
          if (col !== 'C') colorCounts.set(col, (colorCounts.get(col) ?? 0) + 1);
        }
      }
      const preferredColors = [...colorCounts.entries()]
        .sort((a, b2) => b2[1] - a[1])
        .slice(0, 2)
        .map(([col]) => col);
      const updated = { ...b, preferredColors, pickedCardIds: botPool };
      return {
        ...updated,
        builtDeckCardIds: buildBot40CardDeck(updated, botSkill),
      };
    });

    const initialBuild = buildInitialPlayerMaindeck(playerPool);
    const sealedDraft: BoosterDraftState = {
      draftId: `sealed_${Date.now().toString(36)}`,
      modeId,
      expansionId: exp?.id ?? DEFAULT_LIMITED_EXPANSION_ID,
      botSkill,
      phase: 'DECKBUILD',
      packNumber: SEALED_PACKS_PER_PLAYER,
      pickNumber: DRAFT_CARDS_PER_PACK,
      passDirection: 'LEFT',
      packsInSeats: [],
      playerPool,
      playerMainNonLands: initialBuild.mainNonLands,
      playerBasicLands: initialBuild.basicLands,
      bots: sealedBots,
      rounds: initialRounds,
      currentRoundIndex: 0,
      wins: 0,
      losses: 0,
      rewardClaimed: false,
    };

    const next: DraftPersistedPayload = { draft: sealedDraft, meta: prev.meta };
    saveDraftState(next);
    return next;
  }

  // BOOSTER DRAFT (Quick / Pick-Two 4P / Premier / Traditional): Open Pack 1
  const packsInSeats = Array.from({ length: podSize }, () =>
    generateDraftPack(exp?.id)
  );

  const draft: BoosterDraftState = {
    draftId: `draft_${Date.now().toString(36)}`,
    modeId,
    expansionId: exp?.id ?? DEFAULT_LIMITED_EXPANSION_ID,
    botSkill,
    phase: 'DRAFTING',
    packNumber: 1,
    pickNumber: 1,
    picksLeftInCurrentPass: isPickTwo ? 2 : 1,
    passDirection: 'LEFT',
    packsInSeats,
    playerPool: [],
    playerMainNonLands: [],
    playerBasicLands: {
      plains: 0,
      island: 0,
      swamp: 0,
      mountain: 0,
      forest: 0,
    },
    bots,
    rounds: initialRounds,
    currentRoundIndex: 0,
    wins: 0,
    losses: 0,
    rewardClaimed: false,
  };

  const next: DraftPersistedPayload = { draft, meta: prev.meta };
  saveDraftState(next);
  return next;
}

export function makeDraftPick(packCardIndex: number): DraftPersistedPayload {
  const prev = loadDraftState();
  const draft = prev.draft;
  if (!draft || draft.phase !== 'DRAFTING') return prev;

  const isPickTwo = draft.modeId === 'PICK_TWO_DRAFT';
  const podSize = draft.packsInSeats.length || (isPickTwo ? 4 : DRAFT_POD_SIZE);
  const myPack = draft.packsInSeats[0] ?? [];
  if (packCardIndex < 0 || packCardIndex >= myPack.length) return prev;

  const pickedId = myPack[packCardIndex];
  const remainingPlayerPack = myPack.filter((_, idx) => idx !== packCardIndex);
  const nextPool = [...draft.playerPool, pickedId];

  // In Pick-Two Draft, the player picks 2 cards from the same pack before rotating!
  const picksLeftBefore = draft.picksLeftInCurrentPass ?? (isPickTwo ? 2 : 1);
  if (isPickTwo && picksLeftBefore > 1 && remainingPlayerPack.length > 0) {
    const nextPacks = [...draft.packsInSeats];
    nextPacks[0] = remainingPlayerPack;
    const nextDraft: BoosterDraftState = {
      ...draft,
      pickNumber: draft.pickNumber + 1,
      picksLeftInCurrentPass: picksLeftBefore - 1,
      packsInSeats: nextPacks,
      playerPool: nextPool,
    };
    const next = { ...prev, draft: nextDraft };
    saveDraftState(next);
    return next;
  }

  const remainingBySeat: string[][] = Array.from({ length: podSize }, () => []);
  remainingBySeat[0] = remainingPlayerPack;

  const updatedBots = draft.bots.map((bot) => {
    let botPack = draft.packsInSeats[bot.seatIndex] ?? [];
    let curBot = bot;
    const botPicks = isPickTwo ? Math.min(2, botPack.length) : Math.min(1, botPack.length);
    for (let k = 0; k < botPicks; k += 1) {
      const res = botPickFromPack(curBot, botPack, draft.botSkill ?? 'MEDIUM');
      botPack = res.remainingPack;
      curBot = res.updatedBot;
    }
    remainingBySeat[bot.seatIndex] = botPack;
    return curBot;
  });

  const cardsLeftInPack = remainingBySeat[0].length;

  if (cardsLeftInPack > 0) {
    const rotatedPacks: string[][] = Array.from({ length: podSize }, () => []);
    for (let seat = 0; seat < podSize; seat += 1) {
      const targetSeat =
        draft.passDirection === 'LEFT'
          ? (seat + 1) % podSize
          : (seat - 1 + podSize) % podSize;
      rotatedPacks[targetSeat] = remainingBySeat[seat];
    }

    const nextDraft: BoosterDraftState = {
      ...draft,
      pickNumber: draft.pickNumber + 1,
      picksLeftInCurrentPass: isPickTwo ? Math.min(2, rotatedPacks[0].length) : 1,
      packsInSeats: rotatedPacks,
      playerPool: nextPool,
      bots: updatedBots,
    };
    const next = { ...prev, draft: nextDraft };
    saveDraftState(next);
    return next;
  }

  if (draft.packNumber < DRAFT_PACKS_PER_PLAYER) {
    const nextPackNum = draft.packNumber + 1;
    const nextDir: PassDirection = nextPackNum === 2 ? 'RIGHT' : 'LEFT';
    const freshPacks = Array.from({ length: podSize }, () =>
      generateDraftPack(draft.expansionId)
    );
    const nextDraft: BoosterDraftState = {
      ...draft,
      packNumber: nextPackNum,
      pickNumber: 1,
      picksLeftInCurrentPass: isPickTwo ? 2 : 1,
      passDirection: nextDir,
      packsInSeats: freshPacks,
      playerPool: nextPool,
      bots: updatedBots,
    };
    const next = { ...prev, draft: nextDraft };
    saveDraftState(next);
    return next;
  }

  const botsWithDecks = updatedBots.map((b) => ({
    ...b,
    builtDeckCardIds: buildBot40CardDeck(b, draft.botSkill ?? 'MEDIUM'),
  }));
  const initialBuild = buildInitialPlayerMaindeck(nextPool);

  const nextDraft: BoosterDraftState = {
    ...draft,
    phase: 'DECKBUILD',
    packsInSeats: [],
    playerPool: nextPool,
    playerMainNonLands: initialBuild.mainNonLands,
    playerBasicLands: initialBuild.basicLands,
    bots: botsWithDecks,
  };
  const next = { ...prev, draft: nextDraft };
  saveDraftState(next);
  return next;
}

export function autoPickRemainingDraft(): DraftPersistedPayload {
  let state = loadDraftState();
  let safety = 0;
  while (state.draft && state.draft.phase === 'DRAFTING' && safety < 50) {
    safety += 1;
    const pack = state.draft.packsInSeats[0] ?? [];
    if (pack.length === 0) break;
    state = makeDraftPick(suggestDraftPick(pack, state.draft.playerPool)?.index ?? 0);
  }
  return state;
}

export function updateDraftMainDeck(
  mainNonLands: DeckEntry[],
  basicLands: Record<'plains' | 'island' | 'swamp' | 'mountain' | 'forest', number>
): DraftPersistedPayload {
  const prev = loadDraftState();
  if (!prev.draft) return prev;
  const next: DraftPersistedPayload = {
    ...prev,
    draft: {
      ...prev.draft,
      playerMainNonLands: mainNonLands,
      playerBasicLands: basicLands,
    },
  };
  saveDraftState(next);
  return next;
}

export function lockDraftDeckAndEnterTournament(): DraftPersistedPayload {
  const prev = loadDraftState();
  if (!prev.draft || prev.draft.phase !== 'DECKBUILD') return prev;
  const next: DraftPersistedPayload = {
    ...prev,
    draft: {
      ...prev.draft,
      phase: 'TOURNAMENT',
    },
  };
  saveDraftState(next);
  return next;
}

/** Back to the deck table between matches, without touching the score. */
export function reopenDraftDeck(): DraftPersistedPayload {
  const prev = loadDraftState();
  if (!prev.draft || prev.draft.phase !== 'TOURNAMENT') return prev;
  const next: DraftPersistedPayload = { ...prev, draft: { ...prev.draft, phase: 'DECKBUILD' } };
  saveDraftState(next);
  return next;
}

export const DRAFT_KEEP_LIMIT = 6;

/** The best rares of the pool, which go to the permanent collection when the event ends. */
export function getDraftKeepers(pool: ReadonlyArray<string>): string[] {
  const rank = (id: string) => {
    const card = CARDS_BY_ID.get(id);
    if (!card || !['RARE', 'MYTHIC', 'RELIC'].includes(card.tierCap)) return -1;
    return (card.tierCap === 'RARE' ? 0 : 1000) + getCardPower(card);
  };
  return pool
    .filter((id) => rank(id) >= 0)
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, DRAFT_KEEP_LIMIT);
}

export function getDraftReward(draft: BoosterDraftState): { gold: number; boosters: number } {
  const mode = LIMITED_MODES_BY_ID.get(draft.modeId) ?? LIMITED_MODES[0];
  return {
    gold: Math.round((120 + draft.wins * 95) * mode.rewardMultiplier),
    boosters: draft.wins >= mode.maxWins ? 3 : draft.wins >= 2 ? 2 : 1,
  };
}

export function getPlayerDraftDeckCardIds(draft: BoosterDraftState): string[] {
  const ids: string[] = [];
  for (const e of draft.playerMainNonLands) {
    for (let i = 0; i < e.qty; i += 1) ids.push(e.cardId);
  }
  (
    Object.entries(draft.playerBasicLands) as Array<
      [keyof BoosterDraftState['playerBasicLands'], number]
    >
  ).forEach(([landId, qty]) => {
    for (let i = 0; i < qty; i += 1) ids.push(landId);
  });
  return ids;
}

export function getCurrentDraftRound(draft: BoosterDraftState): {
  round: DraftRoundMatch;
  bot: DraftBotSeat;
} | null {
  if (draft.phase !== 'TOURNAMENT') return null;
  const round = draft.rounds[draft.currentRoundIndex];
  if (!round || round.result) return null;
  const bot = draft.bots.find((b) => b.seatIndex === round.opponentSeatIndex);
  if (!bot) return null;
  return { round, bot };
}

export function recordDraftMatchResult(won: boolean): DraftPersistedPayload {
  const prev = loadDraftState();
  const draft = prev.draft;
  if (!draft || draft.phase !== 'TOURNAMENT') return prev;

  const mode = LIMITED_MODES_BY_ID.get(draft.modeId) ?? LIMITED_MODES[0];
  const curIdx = draft.currentRoundIndex;
  const curRound = draft.rounds[curIdx];
  if (!curRound || curRound.result) return prev;

  const pGames = (curRound.playerGamesWon ?? 0) + (won ? 1 : 0);
  const bGames = (curRound.botGamesWon ?? 0) + (won ? 0 : 1);
  const gamesNeeded = curRound.bestOf === 3 ? 2 : 1;

  // Bo3 mid-match: keep same round active so player can swap Sideboard before Game 2/3!
  if (pGames < gamesNeeded && bGames < gamesNeeded) {
    const updatedRounds = draft.rounds.map((r, i) =>
      i === curIdx ? { ...r, playerGamesWon: pGames, botGamesWon: bGames } : r
    );
    const next: DraftPersistedPayload = {
      ...prev,
      draft: {
        ...draft,
        rounds: updatedRounds,
      },
    };
    saveDraftState(next);
    return next;
  }

  const matchWon = pGames >= gamesNeeded;
  const updatedRounds = draft.rounds.map((r, i) =>
    i === curIdx
      ? {
          ...r,
          playerGamesWon: pGames,
          botGamesWon: bGames,
          result: matchWon ? ('WIN' as const) : ('LOSS' as const),
        }
      : r
  );

  const nextWins = draft.wins + (matchWon ? 1 : 0);
  const nextLosses = draft.losses + (matchWon ? 0 : 1);

  const isEventFinished =
    mode.fixedRounds !== null
      ? curIdx >= mode.fixedRounds - 1
      : nextWins >= mode.maxWins || nextLosses >= mode.maxLosses;

  let finalRounds = updatedRounds;
  if (!isEventFinished && curIdx + 1 >= updatedRounds.length) {
    // Tables of four only have three rivals, so the seat has to come from who is really there.
    const lastSeat = curRound.opponentSeatIndex;
    const nextOppSeat = (lastSeat % draft.bots.length) + 1;
    finalRounds = [
      ...updatedRounds,
      buildRoundMatch(
        updatedRounds.length + 1,
        mode,
        nextOppSeat,
        draft.botSkill ?? 'MEDIUM'
      ),
    ];
  }

  const trophyEarned =
    isEventFinished &&
    (mode.fixedRounds === 3 ? nextWins === 3 : nextWins >= mode.maxWins);

  const nextDraft: BoosterDraftState = {
    ...draft,
    rounds: finalRounds,
    currentRoundIndex: isEventFinished ? curIdx : curIdx + 1,
    wins: nextWins,
    losses: nextLosses,
    phase: isEventFinished ? 'FINISHED' : 'TOURNAMENT',
  };

  const nextMeta: DraftMetaStats = {
    draftsCompleted: prev.meta.draftsCompleted + (isEventFinished ? 1 : 0),
    trophies30: prev.meta.trophies30 + (trophyEarned ? 1 : 0),
    totalMatchWins: prev.meta.totalMatchWins + (matchWon ? 1 : 0),
  };

  const next: DraftPersistedPayload = { draft: nextDraft, meta: nextMeta };
  saveDraftState(next);
  return next;
}

export function markDraftRewardClaimed(): DraftPersistedPayload {
  const prev = loadDraftState();
  if (!prev.draft) return prev;
  const next: DraftPersistedPayload = {
    ...prev,
    draft: { ...prev.draft, rewardClaimed: true },
  };
  saveDraftState(next);
  return next;
}

export function abandonDraft(): DraftPersistedPayload {
  const prev = loadDraftState();
  const next: DraftPersistedPayload = { ...prev, draft: null };
  saveDraftState(next);
  return next;
}
