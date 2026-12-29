import { careerRandom } from './careerRng';
import {
  pickTableEffects,
  TOWER_MODIFIERS_BY_ID,
  type ModifierPolarity,
  type ModifierRank,
  type TableEffects,
} from '../towerModifiers';
import type { CareerEventDef, CareerSave } from './careerTypes';

// A door of the Aether Tower opens in the city: five floors a week, each with two
// announced effects on the table and a secret one in the middle of the duel.

type EffectSpec = { polarity: ModifierPolarity; rank: ModifierRank };

export const CAREER_RIFT_FLOORS: ReadonlyArray<{
  fee: number;
  gold: number;
  boosters: number;
  difficulty: 2 | 3 | 4;
  player: EffectSpec;
  rival: EffectSpec;
}> = [
  { fee: 25, gold: 60, boosters: 0, difficulty: 2, player: { polarity: 'POSITIVE', rank: 1 }, rival: { polarity: 'POSITIVE', rank: 1 } },
  { fee: 30, gold: 70, boosters: 0, difficulty: 2, player: { polarity: 'NEGATIVE', rank: 1 }, rival: { polarity: 'NEGATIVE', rank: 1 } },
  { fee: 35, gold: 85, boosters: 1, difficulty: 3, player: { polarity: 'NEGATIVE', rank: 1 }, rival: { polarity: 'POSITIVE', rank: 1 } },
  { fee: 40, gold: 100, boosters: 0, difficulty: 3, player: { polarity: 'NEGATIVE', rank: 2 }, rival: { polarity: 'POSITIVE', rank: 1 } },
  { fee: 50, gold: 140, boosters: 2, difficulty: 4, player: { polarity: 'NEGATIVE', rank: 2 }, rival: { polarity: 'POSITIVE', rank: 2 } },
];

/** Career wins needed before the door opens. */
export const CAREER_RIFT_UNLOCK_WINS = 2;

/** Floors already beaten this week. */
export const getCareerRiftFloor = (save: CareerSave): number =>
  save.rift?.weekKey === save.weekKey ? Math.min(CAREER_RIFT_FLOORS.length, save.rift.floor) : 0;

/** The floor waiting for the player, or null once the week's climb is done. */
export function getCareerRiftEvent(save: CareerSave): CareerEventDef | null {
  const index = getCareerRiftFloor(save);
  const floor = CAREER_RIFT_FLOORS[index];
  if (!floor) return null;
  return {
    id: `career-rift-${save.weekKey}-${index}`,
    type: 'RIFT',
    label: `Porta da Torre: andar ${index + 1}`,
    description: 'Cada andar muda as regras da mesa. Perder não derruba você: é só pagar e tentar de novo.',
    arenaFormat: '1V1',
    entryCost: floor.fee,
    rewardGold: floor.gold,
    difficulty: floor.difficulty,
  };
}

/** Same effects until the floor is beaten, so the deck can be prepared for them. */
export function getCareerRiftEffects(save: CareerSave, event: CareerEventDef): TableEffects | undefined {
  const floor = CAREER_RIFT_FLOORS[Number(event.id.slice(event.id.lastIndexOf('-') + 1))];
  if (event.type !== 'RIFT' || !floor) return undefined;
  let seed = save.rngSeed >>> 0;
  for (let i = 0; i < event.id.length; i += 1) seed = Math.imul(seed ^ event.id.charCodeAt(i), 16777619) >>> 0;
  let draw = 0;
  return pickTableEffects(() => careerRandom(seed, draw++), floor.player, floor.rival);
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

/** Moves one floor up. A duel left over from another week does not count for this one. */
export function climbCareerRift(save: CareerSave, eventId: string): { save: CareerSave; boosters: number } {
  if (getCareerRiftEvent(save)?.id !== eventId) return { save, boosters: 0 };
  const index = getCareerRiftFloor(save);
  const { boosters } = CAREER_RIFT_FLOORS[index];
  return {
    save: {
      ...save,
      rift: { weekKey: save.weekKey, floor: index + 1 },
      freeBoosterCredits: (save.freeBoosterCredits ?? 0) + boosters,
    },
    boosters,
  };
}
