import * as duel from '../../arenaDuel';
import * as automation from '../../arenaAutomation';
import type { ArenaDuelState } from '../../arenaDuel';

/**
 * Non-mana abilities use the stack. These wrappers activate AND resolve, for scenarios that are
 * about the effect itself; the stack behaviour has its own tests in engineValidation.test.ts.
 */
function settled<A extends unknown[]>(
  activate: (state: ArenaDuelState, ...args: A) => ArenaDuelState
): (state: ArenaDuelState, ...args: A) => ArenaDuelState {
  return (state, ...args) => {
    const next = activate(state, ...args);
    return next.stack.length > state.stack.length ? duel.arenaResolveTopOfStack(next) : next;
  };
}

export const arenaActivateCardAbility = settled(duel.arenaActivateCardAbility);
export const arenaActivateLoyalty = settled(duel.arenaActivateLoyalty);
export const arenaActivateToken = settled(duel.arenaActivateToken);
export const arenaEquipArtifact = settled(duel.arenaEquipArtifact);
export const arenaAiAutoEquip = settled(duel.arenaAiAutoEquip);
export const arenaCrewVehicle = settled(duel.arenaCrewVehicle);
export const arenaCycleCard = settled(duel.arenaCycleCard);
export const arenaLevelUpClass = settled(duel.arenaLevelUpClass);
export const arenaStationPermanent = settled(duel.arenaStationPermanent);
export const arenaTransformPermanent = settled(duel.arenaTransformPermanent);
export const arenaActivateCardAbilitySmart = settled(automation.arenaActivateCardAbilitySmart);
export const arenaLevelUpClassSmart = settled(automation.arenaLevelUpClassSmart);
