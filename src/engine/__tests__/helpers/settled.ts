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
    const next = duel.arenaSettleNewTriggers(state, activate(state, ...args));
    return next.stack.length > state.stack.length ? arenaResolveTopOfStack(next) : next;
  };
}

/** Runs the action and then every trigger it caused, but nothing else that was on the stack. */
function withTriggers<A extends unknown[]>(
  act: (state: ArenaDuelState, ...args: A) => ArenaDuelState
): (state: ArenaDuelState, ...args: A) => ArenaDuelState {
  return (state, ...args) => duel.arenaSettleNewTriggers(state, act(state, ...args));
}

export const arenaResolveTopOfStack = withTriggers(duel.arenaResolveTopOfStack);
export const arenaDeclareAttackers = withTriggers(duel.arenaDeclareAttackers);
export const arenaResolveCombat = withTriggers(duel.arenaResolveCombat);
export const arenaPlayLand = withTriggers(duel.arenaPlayLand);
export const arenaPassTurn = withTriggers(duel.arenaPassTurn);
export const arenaCastCommander = withTriggers(duel.arenaCastCommander);
export const arenaCastFromGraveyard = withTriggers(duel.arenaCastFromGraveyard);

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
