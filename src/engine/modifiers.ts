import { CARDS_BY_ID, GEARS_BY_ID } from './catalog';
import {
  createEmptyManaPool,
  extractCardId,
  type DuelState,
  type PermanentInstance,
  type PlayerKey,
} from './duelTypes';
import type { CardDef, GearDef } from './types';

export function getCardDef(cardId: string): CardDef | undefined {
  return CARDS_BY_ID.get(extractCardId(cardId));
}

export function getGearDef(gearId?: string): GearDef | undefined {
  if (!gearId) return undefined;
  return GEARS_BY_ID.get(gearId);
}

const KEYWORD_ALIASES: Record<string, string[]> = {
  FLYING: ['flying', 'voar'],
  TRAMPLE: ['trample', 'atropelar'],
  FIRST_STRIKE: ['first strike', 'iniciativa'],
  LIFELINK: ['lifelink', 'vínculo com a vida', 'vinculo com a vida'],
  DEATHTOUCH: ['deathtouch', 'toque mortífero', 'toque mortifero'],
  VIGILANCE: ['vigilance', 'vigilância', 'vigilancia'],
  HASTE: ['haste', 'ímpeto', 'impeto'],
  REACH: ['reach', 'alcance'],
};

export type NormalizedKeyword = keyof typeof KEYWORD_ALIASES;

/**
 * Returns all active keywords on a permanent (base card + attached BattleGear).
 */
export function getEffectiveKeywords(
  state: DuelState,
  permanent: PermanentInstance
): string[] {
  const card = getCardDef(permanent.cardId);
  const keywords = new Set<string>(card?.keywords ?? []);

  const attachedGear = getGearDef(permanent.attachedGearId);
  if (attachedGear?.rulesId === 'GEAR_CREATURE_PLUS_2_0_FIRST_STRIKE') {
    keywords.add('First Strike');
  }

  // Location synergy: none grants raw keyword yet, kept extensible here
  void state;

  return Array.from(keywords);
}

export function hasKeyword(
  state: DuelState,
  permanent: PermanentInstance,
  keyword: NormalizedKeyword
): boolean {
  const aliases = KEYWORD_ALIASES[keyword];
  const activeKeywords = getEffectiveKeywords(state, permanent).map((k) =>
    k.toLowerCase()
  );
  return aliases.some((alias) => activeKeywords.includes(alias));
}

/**
 * Counts distinct card types across both graveyards (for Tarmogoyf CDA).
 */
function countGraveyardCardTypes(state: DuelState): number {
  const types = new Set<string>();
  const allGraveyardIds = [
    ...state.players.PLAYER.graveyard,
    ...state.players.AI.graveyard,
  ];
  for (const id of allGraveyardIds) {
    const def = getCardDef(id);
    if (def) types.add(def.type);
  }
  return types.size;
}

/**
 * Counts artifacts controlled by a player (for Cranial Plating & Metalcraft).
 */
export function countControlledArtifacts(
  state: DuelState,
  playerKey: PlayerKey
): number {
  return state.players[playerKey].battlefield.filter((perm) => {
    const def = getCardDef(perm.cardId);
    if (!def) return false;
    return (
      def.type === 'ARTIFACT' ||
      def.keywords.some((kw) => kw.toLowerCase() === 'artifact')
    );
  }).length;
}

export interface EffectiveStats {
  power: number;
  toughness: number;
  breakdown: {
    basePower: number;
    baseToughness: number;
    tempPower: number;
    tempToughness: number;
    locationPower: number;
    locationToughness: number;
    gearPower: number;
    gearToughness: number;
  };
}

/**
 * Pure calculation of effective Power & Toughness:
 * base + tempMods + active LocationDef global rule + equipped BattleGear / equipment.
 */
export function getEffectiveStats(
  state: DuelState,
  permanent: PermanentInstance
): EffectiveStats {
  const card = getCardDef(permanent.cardId);
  let basePower = card?.power ?? 0;
  let baseToughness = card?.toughness ?? 0;

  // Tarmogoyf characteristic-defining ability
  if (card?.rulesId === 'CDA_CARD_TYPES_IN_GRAVEYARDS') {
    const typeCount = countGraveyardCardTypes(state);
    basePower = typeCount;
    baseToughness = typeCount + 1;
  }

  let locationPower = 0;
  let locationToughness = 0;
  const locRule = state.activeLocation?.globalRuleId;

  if (card?.type === 'CREATURE') {
    if (locRule === 'RULE_FOREST_OVERGROWTH' && card.colors.includes('G')) {
      locationToughness += 1;
    }

    if (locRule === 'RULE_SKY_AEGIS' && hasKeyword(state, permanent, 'FLYING')) {
      locationPower += 1;
    }

    if (
      locRule === 'RULE_MAGMA_SURGE' &&
      state.combat.attackers.includes(permanent.instanceId)
    ) {
      locationPower += 1;
    }
  }

  let gearPower = 0;
  let gearToughness = 0;

  const attachedGear = getGearDef(permanent.attachedGearId);
  if (attachedGear?.rulesId === 'GEAR_CREATURE_PLUS_2_0_FIRST_STRIKE') {
    gearPower += 2;
  } else if (attachedGear?.rulesId === 'GEAR_CREATURE_PLUS_0_3_WARD') {
    gearToughness += 3;
  }

  // In-game Equipment artifact Cranial Plating attached via attachedGearId === 'cranial-plating'
  if (permanent.attachedGearId === 'cranial-plating') {
    gearPower += countControlledArtifacts(state, permanent.controller);
  }

  const power = Math.max(
    0,
    basePower + permanent.tempPowerMod + locationPower + gearPower
  );
  const toughness = Math.max(
    0,
    baseToughness + permanent.tempToughnessMod + locationToughness + gearToughness
  );

  return {
    power,
    toughness,
    breakdown: {
      basePower,
      baseToughness,
      tempPower: permanent.tempPowerMod,
      tempToughness: permanent.tempToughnessMod,
      locationPower,
      locationToughness,
      gearPower,
      gearToughness,
    },
  };
}

/**
 * Bonus direct damage granted by active Location (e.g., Magma Peaks +1).
 */
export function getDirectDamageBonus(state: DuelState): number {
  return state.activeLocation?.globalRuleId === 'RULE_MAGMA_SURGE' ? 1 : 0;
}

/**
 * Spell damage reduction granted by BattleGear (e.g., Égide da Cidadela wards 1 spell damage).
 */
export function getSpellDamageReduction(permanent: PermanentInstance): number {
  const gear = getGearDef(permanent.attachedGearId);
  return gear?.rulesId === 'GEAR_CREATURE_PLUS_0_3_WARD' ? 1 : 0;
}

/**
 * Generic mana discount granted by active Location (e.g., Sky Citadel: first Instant costs 1 less).
 */
export function getSpellGenericDiscount(state: DuelState, card: CardDef): number {
  if (
    state.activeLocation?.globalRuleId === 'RULE_SKY_AEGIS' &&
    card.type === 'INSTANT' &&
    !state.turnFlags.firstInstantCast
  ) {
    return 1;
  }
  return 0;
}

/**
 * Applies start-of-turn triggers from the active LocationDef and Avatar BattleGear.
 */
export function applyLocationStartOfTurn(state: DuelState): DuelState {
  const activeKey = state.activePlayer;
  const activePlayer = state.players[activeKey];
  const logs = [...state.log];
  let updatedPlayer = { ...activePlayer };

  // Avatar BattleGear: Núcleo de Éter Volátil grants {C}{C} on Turn 2
  const avatarGear = getGearDef(activePlayer.avatarGearId);
  if (
    avatarGear?.rulesId === 'GEAR_AVATAR_TURN2_MANA_BURST' &&
    state.turn === 2
  ) {
    updatedPlayer = {
      ...updatedPlayer,
      manaPool: {
        ...updatedPlayer.manaPool,
        C: updatedPlayer.manaPool.C + 2,
      },
    };
    logs.push(
      `[BattleGear] ${avatarGear.name} ativado no Turno 2: ${activePlayer.name} recebeu {C}{C}!`
    );
  }

  // Location start-of-turn log/ambient aura
  const loc = state.activeLocation;
  if (loc) {
    if (loc.globalRuleId === 'RULE_FOREST_OVERGROWTH') {
      logs.push(
        `[Local: ${loc.name}] Criaturas verdes mantêm +0/+1 de vigor silvestre.`
      );
    } else if (loc.globalRuleId === 'RULE_SKY_AEGIS') {
      logs.push(
        `[Local: ${loc.name}] Criaturas com Voar recebem +1/+0 e a 1ª Instant custa {1} a menos.`
      );
    } else if (loc.globalRuleId === 'RULE_MAGMA_SURGE') {
      logs.push(
        `[Local: ${loc.name}] Mágicas de dano causam +1 e atacantes recebem +1/+0 no combate.`
      );
    } else if (loc.globalRuleId === 'RULE_SWAMP_MIASMA') {
      logs.push(
        `[Local: ${loc.name}] Mortes de criaturas drenam 1 de vida e geram +1 carga de Mugic.`
      );
    }
  }

  return {
    ...state,
    players: {
      ...state.players,
      [activeKey]: updatedPlayer,
    },
    log: logs,
  };
}

/**
 * Applies end-of-turn cleanup: resets temporary P/T buffs, clears mana pools,
 * resets combat declarations and per-turn flags.
 */
export function applyEndOfTurnCleanup(state: DuelState): DuelState {
  const cleanBattlefield = (list: PermanentInstance[]): PermanentInstance[] =>
    list.map((perm) => ({
      ...perm,
      tempPowerMod: 0,
      tempToughnessMod: 0,
    }));

  return {
    ...state,
    players: {
      PLAYER: {
        ...state.players.PLAYER,
        manaPool: createEmptyManaPool(),
        battlefield: cleanBattlefield(state.players.PLAYER.battlefield),
      },
      AI: {
        ...state.players.AI,
        manaPool: createEmptyManaPool(),
        battlefield: cleanBattlefield(state.players.AI.battlefield),
      },
    },
    combat: {
      attackers: [],
      blockers: [],
    },
    turnFlags: {
      firstInstantCast: false,
      creaturesDiedThisTurn: false,
    },
  };
}
