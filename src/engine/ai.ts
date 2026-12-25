import {
  getOpponentKey,
  type BlockerAssignment,
  type DuelState,
  type PermanentInstance,
  type PlayerKey,
} from './duelTypes';
import {
  getCardDef,
  getDirectDamageBonus,
  getEffectiveStats,
  hasKeyword,
} from './modifiers';
import {
  advancePhase,
  assignBlockers,
  canCreatureAttack,
  canCreatureBlockAttacker,
  canPayManaCost,
  canTapForMana,
  castSpell,
  declareAttackers,
  passTurn,
  playLand,
  resolveCombat,
  spendMugic,
  tapLandForMana,
} from './rules';
import type { AiProfile, CardDef } from './types';

function scoreSpellForProfile(card: CardDef, profile: AiProfile): number {
  const r = card.rulesId;

  if (profile === 'AGGRO') {
    if (r === 'DEAL_3_ANY_TARGET') return 100;
    if (card.type === 'CREATURE' && card.cmc <= 2) return 90;
    if (card.type === 'CREATURE') return 75;
    return 40;
  }

  if (profile === 'CONTROL') {
    if (
      r === 'EXILE_CREATURE_GAIN_POWER_LIFE' ||
      r === 'DESTROY_CREATURE_CMC_2_OR_4'
    ) {
      return 100;
    }
    if (r === 'DRAW_3_PUT_2_TOP' || r === 'COUNTER_TARGET_SPELL') return 85;
    if (card.type === 'CREATURE') return 70;
    return 50;
  }

  if (profile === 'RAMP') {
    if (r === 'TAP_ADD_G' || r === 'TAP_ADD_CC' || r === 'SEARCH_TWO_BASIC_LANDS') {
      return 100;
    }
    if (card.type === 'CREATURE' && card.cmc >= 4) return 90;
    if (card.type === 'CREATURE') return 75;
    return 45;
  }

  // COMBO (Affinity / Artifacts)
  if (card.type === 'ARTIFACT' && card.cmc <= 1) return 100;
  if (card.id === 'ornithopter' || r === 'ADD_BBB') return 95;
  if (r === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') return 90;
  if (r === 'DRAW_3_PUT_2_TOP') return 80;
  return 60;
}

function chooseSpellTarget(
  state: DuelState,
  card: CardDef,
  profile: AiProfile
): string | undefined {
  const playerCreatures = state.players.PLAYER.battlefield.filter(
    (p) => getCardDef(p.cardId)?.type === 'CREATURE'
  );

  // Sort opponent creatures by threat (highest effective power, then toughness)
  const rankedThreats = [...playerCreatures].sort((a, b) => {
    const sa = getEffectiveStats(state, a);
    const sb = getEffectiveStats(state, b);
    return sb.power - sa.power || sb.toughness - sa.toughness;
  });

  if (card.rulesId === 'DEAL_3_ANY_TARGET') {
    const boltDmg = 3 + getDirectDamageBonus(state);
    // Lethal to player face always wins
    if (state.players.PLAYER.life <= boltDmg) return undefined;

    // Aggro prefers going face unless there's a big killable blocker
    const killableThreat = rankedThreats.find((perm) => {
      const st = getEffectiveStats(state, perm);
      return st.toughness <= boltDmg && (profile !== 'AGGRO' || st.power >= 3);
    });
    return killableThreat?.instanceId;
  }

  if (card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE') {
    return rankedThreats[0]?.instanceId;
  }

  if (card.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4') {
    const maxCmc = state.turnFlags.creaturesDiedThisTurn ? 4 : 2;
    const valid = rankedThreats.find(
      (p) => (getCardDef(p.cardId)?.cmc ?? 99) <= maxCmc
    );
    return valid?.instanceId;
  }

  if (card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') {
    const aiCreatures = state.players.AI.battlefield.filter(
      (p) => getCardDef(p.cardId)?.type === 'CREATURE'
    );
    // Prefer a flying creature for Cranial Plating burst
    const flyer = aiCreatures.find((p) => hasKeyword(state, p, 'FLYING'));
    return (flyer ?? aiCreatures[0])?.instanceId;
  }

  return undefined;
}

function tapAvailableManaSources(state: DuelState, playerKey: PlayerKey): DuelState {
  let next = state;
  const sources = next.players[playerKey].battlefield.filter((p) =>
    canTapForMana(next, p)
  );
  // Tap lands and mana rocks first; avoid tapping Llanowar Elves if we don't need extra mana?
  // For streamlined AI turns, tap lands/rocks first, then mana dorks only if a spell in hand can use G.
  const landsAndRocks = sources.filter(
    (p) => getCardDef(p.cardId)?.type !== 'CREATURE'
  );
  for (const source of landsAndRocks) {
    next = tapLandForMana(next, playerKey, source.instanceId);
  }
  return next;
}

function castAffordableSpells(
  state: DuelState,
  profile: AiProfile
): DuelState {
  let next = state;
  let guard = 0;

  while (!next.winner && guard < 12) {
    guard += 1;
    const ai = next.players.AI;
    const candidates = ai.hand
      .map((handId) => ({ handId, card: getCardDef(handId) }))
      .filter((item): item is { handId: string; card: CardDef } => {
        if (!item.card || item.card.type === 'LAND') return false;
        // Don't waste targeted creature removal if player has no valid creature target
        if (item.card.rulesId === 'EXILE_CREATURE_GAIN_POWER_LIFE') {
          return next.players.PLAYER.battlefield.some(
            (p) => getCardDef(p.cardId)?.type === 'CREATURE'
          );
        }
        if (item.card.rulesId === 'DESTROY_CREATURE_CMC_2_OR_4') {
          const maxCmc = next.turnFlags.creaturesDiedThisTurn ? 4 : 2;
          return next.players.PLAYER.battlefield.some((p) => {
            const d = getCardDef(p.cardId);
            return d?.type === 'CREATURE' && d.cmc <= maxCmc;
          });
        }
        return true;
      })
      .sort(
        (a, b) =>
          scoreSpellForProfile(b.card, profile) -
          scoreSpellForProfile(a.card, profile)
      );

    // Check if tapping a mana dork (Llanowar Elves) unlocks a castable spell
    let castCandidate = candidates.find((c) =>
      canPayManaCost(next.players.AI.manaPool, c.card, next)
    );

    if (!castCandidate) {
      const manaDork = next.players.AI.battlefield.find(
        (p) =>
          getCardDef(p.cardId)?.type === 'CREATURE' && canTapForMana(next, p)
      );
      if (manaDork) {
        const probe = tapLandForMana(next, 'AI', manaDork.instanceId);
        const unlocked = candidates.find((c) =>
          canPayManaCost(probe.players.AI.manaPool, c.card, probe)
        );
        if (unlocked) {
          next = probe;
          castCandidate = unlocked;
        }
      }
    }

    if (!castCandidate) break;

    const targetId = chooseSpellTarget(next, castCandidate.card, profile);
    const updated = castSpell(next, 'AI', castCandidate.handId, targetId);
    if (updated === next) break;
    next = updated;

    // If a ramp spell or artifact added an untapped mana source, tap it
    next = tapAvailableManaSources(next, 'AI');
  }

  return next;
}

function maybeUseAiMugic(state: DuelState, profile: AiProfile): DuelState {
  if (state.winner || state.players.AI.mugicCharges < 1) return state;

  const ai = state.players.AI;
  const player = state.players.PLAYER;

  // 1. Always secure lethal with PING
  if (player.life <= 2) {
    return spendMugic(state, 'AI', 'PING');
  }

  // 2. Emergency heal for Control or low HP
  if (ai.life <= 9 || (profile === 'CONTROL' && ai.life <= 13)) {
    return spendMugic(state, 'AI', 'HEAL');
  }

  // 3. Kill a 2-toughness high-value player creature with PING
  const killableTarget = player.battlefield.find((p) => {
    const def = getCardDef(p.cardId);
    if (!def || def.type !== 'CREATURE') return false;
    const stats = getEffectiveStats(state, p);
    return stats.toughness <= 2 && stats.power >= 2;
  });

  if (killableTarget && (profile === 'CONTROL' || profile === 'AGGRO')) {
    return spendMugic(state, 'AI', 'PING', killableTarget.instanceId);
  }

  // 4. Pump strongest ready attacker for Ramp/Combo/Aggro
  const readyAttackers = ai.battlefield.filter((p) =>
    canCreatureAttack(state, p)
  );
  if (
    readyAttackers.length > 0 &&
    (profile === 'RAMP' || profile === 'COMBO' || profile === 'AGGRO')
  ) {
    const bestAttacker = [...readyAttackers].sort((a, b) => {
      const sa = getEffectiveStats(state, a);
      const sb = getEffectiveStats(state, b);
      const evA = hasKeyword(state, a, 'FLYING') || hasKeyword(state, a, 'TRAMPLE') ? 2 : 0;
      const evB = hasKeyword(state, b, 'FLYING') || hasKeyword(state, b, 'TRAMPLE') ? 2 : 0;
      return sb.power + evB - (sa.power + evA);
    })[0];

    if (bestAttacker && ai.mugicCharges >= 2) {
      return spendMugic(state, 'AI', 'PUMP', bestAttacker.instanceId);
    }
  }

  // 5. Aggro direct face burn with extra Mugic
  if (profile === 'AGGRO' && ai.mugicCharges >= 2) {
    return spendMugic(state, 'AI', 'PING');
  }

  return state;
}

function chooseAiAttackers(state: DuelState, profile: AiProfile): string[] {
  const ai = state.players.AI;
  const eligible = ai.battlefield.filter((p) => canCreatureAttack(state, p));
  if (eligible.length === 0) return [];

  const playerBlockers = state.players.PLAYER.battlefield.filter(
    (p) => !p.tapped && getCardDef(p.cardId)?.type === 'CREATURE'
  );

  const strongestBlockerPower = playerBlockers.reduce(
    (max, p) => Math.max(max, getEffectiveStats(state, p).power),
    0
  );

  return eligible
    .filter((attacker) => {
      const stats = getEffectiveStats(state, attacker);
      if (stats.power <= 0) return false;

      const isFlying = hasKeyword(state, attacker, 'FLYING');
      const canBeBlocked = playerBlockers.some((b) =>
        canCreatureBlockAttacker(state, b, attacker)
      );

      if (!canBeBlocked) return true;

      if (profile === 'AGGRO' || profile === 'COMBO') {
        // Attack aggressively if power >= 2 or evasive or player has few blockers
        return stats.power >= 2 || isFlying || playerBlockers.length === 0;
      }

      if (profile === 'RAMP') {
        return (
          hasKeyword(state, attacker, 'TRAMPLE') ||
          stats.toughness > strongestBlockerPower ||
          stats.power >= 3
        );
      }

      // CONTROL: attack conservatively when creature survives combat or has Flying/Vigilance
      return (
        hasKeyword(state, attacker, 'VIGILANCE') ||
        stats.toughness > strongestBlockerPower
      );
    })
    .map((p) => p.instanceId);
}

/**
 * Chooses coherent blockers for the defending player (used by AI when Player attacks,
 * and as fallback in full-turn AI simulation).
 */
export function chooseDefendingBlockers(
  state: DuelState,
  profile: AiProfile = state.opponentNpc.aiProfile
): BlockerAssignment[] {
  const activeKey = state.activePlayer;
  const defenderKey = getOpponentKey(activeKey);
  const defender = state.players[defenderKey];

  const attackers = state.combat.attackers
    .map((id) =>
      state.players[activeKey].battlefield.find((p) => p.instanceId === id)
    )
    .filter((p): p is PermanentInstance => Boolean(p))
    .sort(
      (a, b) =>
        getEffectiveStats(state, b).power - getEffectiveStats(state, a).power
    );

  const availableBlockers = defender.battlefield.filter(
    (p) => !p.tapped && getCardDef(p.cardId)?.type === 'CREATURE'
  );

  const used = new Set<string>();
  const pairs: BlockerAssignment[] = [];

  const totalIncoming = attackers.reduce(
    (sum, a) => sum + getEffectiveStats(state, a).power,
    0
  );
  const emergencyMode = totalIncoming >= defender.life || defender.life <= 8;

  for (const attacker of attackers) {
    const aStats = getEffectiveStats(state, attacker);
    const legalBlockers = availableBlockers.filter(
      (b) => !used.has(b.instanceId) && canCreatureBlockAttacker(state, b, attacker)
    );
    if (legalBlockers.length === 0) continue;

    // 1. Best: blocker kills attacker and survives
    const freeKill = legalBlockers.find((b) => {
      const bStats = getEffectiveStats(state, b);
      return bStats.power >= aStats.toughness && bStats.toughness > aStats.power;
    });
    if (freeKill) {
      used.add(freeKill.instanceId);
      pairs.push({ attackerId: attacker.instanceId, blockerId: freeKill.instanceId });
      continue;
    }

    // 2. Trade against strong threat (or if Control/Ramp protecting life)
    const goodTrade = legalBlockers.find((b) => {
      const bStats = getEffectiveStats(state, b);
      return (
        bStats.power >= aStats.toughness &&
        (aStats.power >= bStats.power || profile === 'CONTROL' || emergencyMode)
      );
    });
    if (goodTrade && (profile !== 'AGGRO' || emergencyMode || aStats.power >= 4)) {
      used.add(goodTrade.instanceId);
      pairs.push({ attackerId: attacker.instanceId, blockerId: goodTrade.instanceId });
      continue;
    }

    // 3. Emergency chump block to stay alive
    if (emergencyMode && aStats.power >= 2) {
      const smallest = [...legalBlockers].sort(
        (a, b) =>
          getEffectiveStats(state, a).power - getEffectiveStats(state, b).power
      )[0];
      if (smallest) {
        used.add(smallest.instanceId);
        pairs.push({
          attackerId: attacker.instanceId,
          blockerId: smallest.instanceId,
        });
      }
    }
  }

  return pairs;
}

/**
 * Checks whether a defending player has at least one legal untapped blocker
 * against the currently declared attackers.
 */
export function hasLegalBlockers(
  state: DuelState,
  defenderKey: PlayerKey
): boolean {
  const activeKey = getOpponentKey(defenderKey);
  const attackers = state.combat.attackers
    .map((id) =>
      state.players[activeKey].battlefield.find((p) => p.instanceId === id)
    )
    .filter((p): p is PermanentInstance => Boolean(p));

  const blockers = state.players[defenderKey].battlefield.filter(
    (p) => !p.tapped && getCardDef(p.cardId)?.type === 'CREATURE'
  );

  return attackers.some((a) =>
    blockers.some((b) => canCreatureBlockAttacker(state, b, a))
  );
}

/**
 * Executes AI's Main Phase 1 (play land, tap lands, cast spells, Mugic)
 * and declares attackers. May pause at COMBAT_DECLARE_BLOCKERS so the UI
 * can let the human player manually assign blockers.
 */
export function runAiMainAndAttack(state: DuelState): DuelState {
  if (state.winner || state.activePlayer !== 'AI') return state;

  const profile = state.opponentNpc.aiProfile;
  let next = state;

  // Ensure we are in MAIN_1
  while (
    !next.winner &&
    next.activePlayer === 'AI' &&
    (next.phase === 'UNTAP' || next.phase === 'UPKEEP' || next.phase === 'DRAW')
  ) {
    next = advancePhase(next);
  }

  // 1. Play 1 land if available
  const landInHand = next.players.AI.hand.find(
    (id) => getCardDef(id)?.type === 'LAND'
  );
  if (landInHand && next.players.AI.landsPlayedThisTurn < 1) {
    next = playLand(next, 'AI', landInHand);
  }

  // 2. Tap available mana sources
  next = tapAvailableManaSources(next, 'AI');

  // 3. Cast affordable spells respecting aiProfile
  next = castAffordableSpells(next, profile);
  if (next.winner) return next;

  // 4. Use Mugic tactically
  next = maybeUseAiMugic(next, profile);
  if (next.winner) return next;

  // 5. Move to Declare Attackers & pick attackers
  next = advancePhase(next); // MAIN_1 -> COMBAT_DECLARE_ATTACKERS
  const attackers = chooseAiAttackers(next, profile);
  next = declareAttackers(next, attackers);

  return next;
}

/**
 * Finishes AI's post-combat Main Phase 2 and passes the turn back to PLAYER.
 */
export function finishAiTurn(state: DuelState): DuelState {
  if (state.winner || state.activePlayer !== 'AI') return state;

  let next = state;
  const profile = next.opponentNpc.aiProfile;

  if (next.phase === 'COMBAT_DAMAGE') {
    next = resolveCombat(next);
  }
  if (next.winner) return next;

  // Main Phase 2 follow-up plays (e.g., post-combat Ragavan treasure or Titan lands)
  if (next.phase === 'MAIN_2') {
    next = tapAvailableManaSources(next, 'AI');
    next = castAffordableSpells(next, profile);
  }
  if (next.winner) return next;

  return passTurn(next);
}

/**
 * Runs the complete AI turn end-to-end according to the NPC's aiProfile:
 * plays land, taps mana, casts affordable spells, uses Mugic, attacks/resolves combat,
 * and passes turn back to PLAYER.
 */
export function decideAiTurn(state: DuelState): DuelState {
  if (state.winner || state.activePlayer !== 'AI') return state;

  let next = runAiMainAndAttack(state);
  if (next.winner) return next;

  if (next.phase === 'COMBAT_DECLARE_BLOCKERS') {
    const blockers = chooseDefendingBlockers(next, 'CONTROL');
    next = assignBlockers(next, blockers);
    next = resolveCombat(next);
  }
  if (next.winner) return next;

  return finishAiTurn(next);
}
