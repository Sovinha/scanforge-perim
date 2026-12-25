import type {
  LocationDef,
  ManaColor,
  NpcDef,
} from './types';

export type DuelPhase =
  | 'UNTAP'
  | 'UPKEEP'
  | 'DRAW'
  | 'MAIN_1'
  | 'COMBAT_DECLARE_ATTACKERS'
  | 'COMBAT_DECLARE_BLOCKERS'
  | 'COMBAT_DAMAGE'
  | 'MAIN_2'
  | 'END';

export type PlayerKey = 'PLAYER' | 'AI';

export type MugicAbility = 'PUMP' | 'HEAL' | 'PING';

export interface PermanentInstance {
  instanceId: string;
  cardId: string;
  controller: PlayerKey;
  tapped: boolean;
  summoningSickness: boolean;
  tempPowerMod: number;
  tempToughnessMod: number;
  attachedGearId?: string;
}

export interface DuelPlayerState {
  id: string;
  name: string;
  life: number;
  mugicCharges: number;
  maxMugicCharges: number;
  manaPool: Record<ManaColor, number>;
  landsPlayedThisTurn: number;
  deck: string[];
  hand: string[];
  battlefield: PermanentInstance[];
  graveyard: string[];
  activeLocationId?: string;
  avatarGearId?: string;
}

export interface BlockerAssignment {
  attackerId: string;
  blockerId: string;
}

export interface CombatState {
  attackers: string[];
  blockers: BlockerAssignment[];
}

export interface TurnFlags {
  firstInstantCast: boolean;
  creaturesDiedThisTurn: boolean;
}

export interface DuelState {
  turn: number;
  activePlayer: PlayerKey;
  phase: DuelPhase;
  activeLocation: LocationDef | null;
  players: {
    PLAYER: DuelPlayerState;
    AI: DuelPlayerState;
  };
  combat: CombatState;
  turnFlags: TurnFlags;
  opponentNpc: NpcDef;
  playerGearId?: string;
  nextInstanceSeq: number;
  log: string[];
  winner: PlayerKey | null;
  bountyClaimed: boolean;
}

export interface CreateDuelOptions {
  playerDeckCardIds: string[];
  opponentNpc: NpcDef;
  activeLocation: LocationDef | null;
  playerGearId?: string;
  rng?: () => number;
}

export const DUEL_PHASE_ORDER: DuelPhase[] = [
  'UNTAP',
  'UPKEEP',
  'DRAW',
  'MAIN_1',
  'COMBAT_DECLARE_ATTACKERS',
  'COMBAT_DECLARE_BLOCKERS',
  'COMBAT_DAMAGE',
  'MAIN_2',
  'END',
];

export function createEmptyManaPool(): Record<ManaColor, number> {
  return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
}

/**
 * Extracts the base CardDef.id from a unique hand/deck cardInstanceId ("cardId#seq")
 * or returns raw cardId unchanged.
 */
export function extractCardId(cardInstanceId: string): string {
  const hashIdx = cardInstanceId.indexOf('#');
  return hashIdx >= 0 ? cardInstanceId.slice(0, hashIdx) : cardInstanceId;
}

export function getOpponentKey(playerKey: PlayerKey): PlayerKey {
  return playerKey === 'PLAYER' ? 'AI' : 'PLAYER';
}
