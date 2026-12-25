import { ARCHETYPES_BY_ID } from './catalog';
import {
  createEmptyManaPool,
  extractCardId,
  getOpponentKey,
  type BlockerAssignment,
  type CreateDuelOptions,
  type DuelPlayerState,
  type DuelState,
  type MugicAbility,
  type PermanentInstance,
  type PlayerKey,
} from './duelTypes';
import {
  applyEndOfTurnCleanup,
  applyLocationStartOfTurn,
  countControlledArtifacts,
  getCardDef,
  getDirectDamageBonus,
  getEffectiveStats,
  getGearDef,
  getSpellDamageReduction,
  getSpellGenericDiscount,
  hasKeyword,
} from './modifiers';
import type { CardDef, ManaColor } from './types';

const ALL_MANA_COLORS: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildTaggedDeck(
  cardIds: string[],
  ownerTag: string,
  minSize = 24
): string[] {
  const validIds = cardIds.filter((id) => Boolean(getCardDef(id)));
  const source =
    validIds.length > 0
      ? validIds
      : ['mountain', 'forest', 'lightning-bolt', 'llanowar-elves', 'goblin-guide'];

  const expanded: string[] = [];
  while (expanded.length < minSize) {
    expanded.push(...source);
    if (source.length >= minSize) break;
  }

  return expanded.map((id, idx) => `${extractCardId(id)}#${ownerTag}${idx + 1}`);
}

export function getTotalMana(pool: Record<ManaColor, number>): number {
  return ALL_MANA_COLORS.reduce((sum, color) => sum + (pool[color] ?? 0), 0);
}

export interface ParsedManaCost {
  colored: Partial<Record<ManaColor, number>>;
  generic: number;
}

export function parseManaCost(
  manaCost: string,
  genericDiscount = 0
): ParsedManaCost {
  const colored: Partial<Record<ManaColor, number>> = {};
  let generic = 0;

  const matches = manaCost.match(/\{([^}]+)\}/g) ?? [];
  for (const raw of matches) {
    const symbol = raw.slice(1, -1).toUpperCase();
    if (/^\d+$/.test(symbol)) {
      generic += Number.parseInt(symbol, 10);
    } else if (ALL_MANA_COLORS.includes(symbol as ManaColor)) {
      const c = symbol as ManaColor;
      colored[c] = (colored[c] ?? 0) + 1;
    }
  }

  return {
    colored,
    generic: Math.max(0, generic - genericDiscount),
  };
}

export function payManaCost(
  pool: Record<ManaColor, number>,
  card: CardDef,
  state: DuelState
): Record<ManaColor, number> | null {
  const discount = getSpellGenericDiscount(state, card);
  const parsed = parseManaCost(card.manaCost, discount);
  const nextPool: Record<ManaColor, number> = { ...pool };

  // 1. Pay specific colored pips first
  for (const color of ALL_MANA_COLORS) {
    const needed = parsed.colored[color] ?? 0;
    if (needed > 0) {
      if ((nextPool[color] ?? 0) < needed) return null;
      nextPool[color] -= needed;
    }
  }

  // 2. Pay generic cost (spending C first, then remaining colors)
  let remainingGeneric = parsed.generic;
  const spendOrder: ManaColor[] = ['C', 'W', 'U', 'B', 'R', 'G'];
  for (const color of spendOrder) {
    if (remainingGeneric <= 0) break;
    const available = nextPool[color] ?? 0;
    if (available > 0) {
      const spend = Math.min(available, remainingGeneric);
      nextPool[color] -= spend;
      remainingGeneric -= spend;
    }
  }

  if (remainingGeneric > 0) return null;
  return nextPool;
}

export function canPayManaCost(
  pool: Record<ManaColor, number>,
  card: CardDef,
  state: DuelState
): boolean {
  return payManaCost(pool, card, state) !== null;
}

export function canTapForMana(
  state: DuelState,
  permanent: PermanentInstance
): boolean {
  if (permanent.tapped) return false;
  const card = getCardDef(permanent.cardId);
  if (!card) return false;

  if (card.type === 'LAND') return true;
  if (card.rulesId === 'TAP_ADD_CC') return true; // Sol Ring
  if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return true; // Black Lotus
  if (card.rulesId === 'TAP_ADD_G') return !permanent.summoningSickness; // Llanowar Elves
  if (card.rulesId === 'METALCRAFT_TAP_ADD_ANY_COLOR') {
    return countControlledArtifacts(state, permanent.controller) >= 3;
  }
  return false;
}

export function canCreatureAttack(
  state: DuelState,
  permanent: PermanentInstance
): boolean {
  const card = getCardDef(permanent.cardId);
  if (!card || card.type !== 'CREATURE') return false;
  if (permanent.tapped) return false;
  if (permanent.summoningSickness && !hasKeyword(state, permanent, 'HASTE')) {
    return false;
  }
  return true;
}

export function canCreatureBlockAttacker(
  state: DuelState,
  blocker: PermanentInstance,
  attacker: PermanentInstance
): boolean {
  const blockerCard = getCardDef(blocker.cardId);
  const attackerCard = getCardDef(attacker.cardId);
  if (!blockerCard || blockerCard.type !== 'CREATURE') return false;
  if (!attackerCard || attackerCard.type !== 'CREATURE') return false;
  if (blocker.tapped) return false;

  if (
    hasKeyword(state, attacker, 'FLYING') &&
    !hasKeyword(state, blocker, 'FLYING') &&
    !hasKeyword(state, blocker, 'REACH')
  ) {
    return false;
  }

  return true;
}

export type SpellTargetRequirement =
  | 'NONE'
  | 'ANY_CREATURE_OR_OPPONENT'
  | 'ANY_CREATURE';

export function getSpellTargetRequirement(card: CardDef): SpellTargetRequirement {
  switch (card.rulesId) {
    case 'DEAL_3_ANY_TARGET':
      return 'ANY_CREATURE_OR_OPPONENT';
    case 'EXILE_CREATURE_GAIN_POWER_LIFE':
    case 'DESTROY_CREATURE_CMC_2_OR_4':
      return 'ANY_CREATURE';
    default:
      return 'NONE';
  }
}

function checkWinner(state: DuelState): DuelState {
  if (state.winner) return state;
  const playerDead = state.players.PLAYER.life <= 0;
  const aiDead = state.players.AI.life <= 0;

  if (aiDead && !playerDead) {
    return {
      ...state,
      winner: 'PLAYER',
      log: [
        ...state.log,
        `🏆 VITÓRIA! ${state.players.AI.name} caiu para ${state.players.AI.life} de vida!`,
      ],
    };
  }
  if (playerDead) {
    return {
      ...state,
      winner: 'AI',
      log: [
        ...state.log,
        `💀 DERROTA! Você caiu para ${state.players.PLAYER.life} de vida.`,
      ],
    };
  }
  return state;
}

function drawCards(
  player: DuelPlayerState,
  count: number
): { player: DuelPlayerState; drawn: string[] } {
  const deck = [...player.deck];
  const hand = [...player.hand];
  const drawn: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const next = deck.shift();
    if (!next) break;
    hand.push(next);
    drawn.push(next);
  }

  return {
    player: { ...player, deck, hand },
    drawn,
  };
}

/**
 * Removes a creature from the battlefield into its controller's graveyard
 * and triggers Location death rules (e.g., Swamp Miasma).
 */
function killCreature(
  state: DuelState,
  controller: PlayerKey,
  instanceId: string,
  reason: string
): DuelState {
  const ownerState = state.players[controller];
  const perm = ownerState.battlefield.find((p) => p.instanceId === instanceId);
  if (!perm) return state;

  const card = getCardDef(perm.cardId);
  const nextBattlefield = ownerState.battlefield.filter(
    (p) => p.instanceId !== instanceId
  );
  const nextGraveyard = [...ownerState.graveyard, perm.cardId];
  let nextLife = ownerState.life;
  let nextMugic = ownerState.mugicCharges;
  const logs = [
    ...state.log,
    `☠️ ${card?.name ?? perm.cardId} (${ownerState.name}) foi ao cemitério (${reason}).`,
  ];

  // Location rule: Pântano Sombrio (Swamp Miasma)
  if (state.activeLocation?.globalRuleId === 'RULE_SWAMP_MIASMA') {
    const avatarGear = getGearDef(ownerState.avatarGearId);
    const extraLocationPenalty =
      avatarGear?.rulesId === 'GEAR_AVATAR_TURN2_MANA_BURST' ? 1 : 0;
    const lifeLoss = 1 + extraLocationPenalty;
    nextLife -= lifeLoss;
    nextMugic = Math.min(ownerState.maxMugicCharges, nextMugic + 1);
    logs.push(
      `[Pântano Sombrio] ${ownerState.name} perdeu ${lifeLoss} de vida e acumulou +1 carga de Mugic (${nextMugic}/${ownerState.maxMugicCharges}).`
    );
  }

  const nextState: DuelState = {
    ...state,
    players: {
      ...state.players,
      [controller]: {
        ...ownerState,
        battlefield: nextBattlefield,
        graveyard: nextGraveyard,
        life: nextLife,
        mugicCharges: nextMugic,
      },
    },
    turnFlags: {
      ...state.turnFlags,
      creaturesDiedThisTurn: true,
    },
    log: logs,
  };

  return checkWinner(nextState);
}

function findHandIndex(hand: string[], cardInstanceId: string): number {
  const exact = hand.indexOf(cardInstanceId);
  if (exact >= 0) return exact;
  const baseId = extractCardId(cardInstanceId);
  return hand.findIndex((id) => extractCardId(id) === baseId);
}

function pickPreferredManaColor(hand: string[]): ManaColor {
  const counts: Record<ManaColor, number> = createEmptyManaPool();
  for (const id of hand) {
    const card = getCardDef(id);
    if (!card) continue;
    for (const c of card.colors) {
      if (c !== 'C') counts[c] += 1;
    }
  }
  let best: ManaColor = 'R';
  let max = -1;
  for (const c of ['R', 'G', 'U', 'B', 'W'] as ManaColor[]) {
    if (counts[c] > max) {
      max = counts[c];
      best = c;
    }
  }
  return best;
}

/**
 * Builds the initial DuelState: shuffles both decks, draws 7 cards each,
 * grants 2 initial Mugic charges (3 if Condutor de Mugic is equipped),
 * and logs opening arena conditions.
 */
export function createInitialDuelState({
  playerDeckCardIds,
  opponentNpc,
  activeLocation,
  playerGearId,
  rng = Math.random,
}: CreateDuelOptions): DuelState {
  const npcArchetype = ARCHETYPES_BY_ID.get(opponentNpc.deckId);
  const npcCardIds: string[] = [];
  if (npcArchetype) {
    for (const entry of npcArchetype.entries) {
      for (let i = 0; i < entry.qty; i += 1) {
        npcCardIds.push(entry.cardId);
      }
    }
  }

  const playerDeck = shuffleArray(buildTaggedDeck(playerDeckCardIds, 'p', 24), rng);
  const aiDeck = shuffleArray(buildTaggedDeck(npcCardIds, 'a', 24), rng);

  const playerGear = getGearDef(playerGearId);
  const npcBountyGear = getGearDef(opponentNpc.bountyGearId);

  const playerStartsExtraMugic =
    playerGear?.rulesId === 'GEAR_START_EXTRA_MUGIC';
  const aiStartsExtraMugic =
    npcBountyGear?.rulesId === 'GEAR_START_EXTRA_MUGIC';

  const basePlayer: DuelPlayerState = {
    id: 'player',
    name: 'Planeswalker',
    life: 20,
    mugicCharges: playerStartsExtraMugic ? 3 : 2,
    maxMugicCharges: playerStartsExtraMugic ? 5 : 4,
    manaPool: createEmptyManaPool(),
    landsPlayedThisTurn: 0,
    deck: playerDeck,
    hand: [],
    battlefield: [],
    graveyard: [],
    activeLocationId: activeLocation?.id,
    avatarGearId: playerGear?.slot === 'AVATAR' ? playerGear.id : undefined,
  };

  const baseAi: DuelPlayerState = {
    id: opponentNpc.id,
    name: opponentNpc.name,
    life: 20,
    mugicCharges: aiStartsExtraMugic ? 3 : 2,
    maxMugicCharges: aiStartsExtraMugic ? 5 : 4,
    manaPool: createEmptyManaPool(),
    landsPlayedThisTurn: 0,
    deck: aiDeck,
    hand: [],
    battlefield: [],
    graveyard: [],
    activeLocationId: activeLocation?.id,
    avatarGearId: npcBountyGear?.slot === 'AVATAR' ? npcBountyGear.id : undefined,
  };

  const drawnPlayer = drawCards(basePlayer, 7).player;
  const drawnAi = drawCards(baseAi, 7).player;

  const initialLog: string[] = [
    `⚔️ Duelo iniciado contra ${opponentNpc.name} (${opponentNpc.title} · IA ${opponentNpc.aiProfile})!`,
    activeLocation
      ? `🗺️ Arena ativa: ${activeLocation.name} — ${activeLocation.description}`
      : '🗺️ Arena neutra selecionada.',
    `🃏 Ambos compraram 7 cartas. Cargas de Mugic iniciais: Você (${drawnPlayer.mugicCharges}) vs ${opponentNpc.name} (${drawnAi.mugicCharges}).`,
  ];

  if (playerGear) {
    initialLog.push(
      `🛡️ BattleGear equipado: ${playerGear.name} (${playerGear.slot}).`
    );
  }

  const state: DuelState = {
    turn: 1,
    activePlayer: 'PLAYER',
    phase: 'MAIN_1',
    activeLocation,
    players: {
      PLAYER: drawnPlayer,
      AI: drawnAi,
    },
    combat: {
      attackers: [],
      blockers: [],
    },
    turnFlags: {
      firstInstantCast: false,
      creaturesDiedThisTurn: false,
    },
    opponentNpc,
    playerGearId,
    nextInstanceSeq: 1,
    log: initialLog,
    winner: null,
    bountyClaimed: false,
  };

  return applyLocationStartOfTurn(state);
}

/**
 * Plays a Land card from hand onto the battlefield (1 per turn during Main Phase).
 */
export function playLand(
  state: DuelState,
  playerKey: PlayerKey,
  cardInstanceId: string
): DuelState {
  if (state.winner || state.activePlayer !== playerKey) return state;
  if (state.phase !== 'MAIN_1' && state.phase !== 'MAIN_2') return state;

  const player = state.players[playerKey];
  if (player.landsPlayedThisTurn >= 1) return state;

  const handIdx = findHandIndex(player.hand, cardInstanceId);
  if (handIdx < 0) return state;

  const exactId = player.hand[handIdx];
  const card = getCardDef(exactId);
  if (!card || card.type !== 'LAND') return state;

  const nextHand = player.hand.filter((_, i) => i !== handIdx);
  const newPerm: PermanentInstance = {
    instanceId: `perm_${playerKey.toLowerCase()}_${state.nextInstanceSeq}`,
    cardId: card.id,
    controller: playerKey,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
  };

  return {
    ...state,
    nextInstanceSeq: state.nextInstanceSeq + 1,
    players: {
      ...state.players,
      [playerKey]: {
        ...player,
        hand: nextHand,
        landsPlayedThisTurn: player.landsPlayedThisTurn + 1,
        battlefield: [...player.battlefield, newPerm],
      },
    },
    log: [...state.log, `🌿 ${player.name} baixou o terreno ${card.name}.`],
  };
}

/**
 * Taps a land, mana dork, or mana artifact to add mana to the controller's mana pool.
 */
export function tapLandForMana(
  state: DuelState,
  playerKey: PlayerKey,
  permanentInstanceId: string
): DuelState {
  if (state.winner) return state;
  const player = state.players[playerKey];
  const perm = player.battlefield.find(
    (p) => p.instanceId === permanentInstanceId
  );
  if (!perm || !canTapForMana(state, perm)) return state;

  const card = getCardDef(perm.cardId);
  if (!card) return state;

  const nextPool = { ...player.manaPool };
  let addedDesc = '';
  let sacrificed = false;

  switch (card.rulesId) {
    case 'LAND_ADD_W':
      nextPool.W += 1;
      addedDesc = '{W}';
      break;
    case 'LAND_ADD_U':
      nextPool.U += 1;
      addedDesc = '{U}';
      break;
    case 'LAND_ADD_B':
      nextPool.B += 1;
      addedDesc = '{B}';
      break;
    case 'LAND_ADD_R':
      nextPool.R += 1;
      addedDesc = '{R}';
      break;
    case 'LAND_ADD_G':
    case 'TAP_ADD_G':
      nextPool.G += 1;
      addedDesc = '{G}';
      break;
    case 'TAP_ADD_CC':
      nextPool.C += 2;
      addedDesc = '{C}{C}';
      break;
    case 'METALCRAFT_TAP_ADD_ANY_COLOR': {
      const color = pickPreferredManaColor(player.hand);
      nextPool[color] += 1;
      addedDesc = `{${color}}`;
      break;
    }
    case 'SACRIFICE_ADD_THREE_ANY_COLOR': {
      const color = pickPreferredManaColor(player.hand);
      nextPool[color] += 3;
      addedDesc = `{${color}}{${color}}{${color}}`;
      sacrificed = true;
      break;
    }
    default:
      return state;
  }

  const nextBattlefield = sacrificed
    ? player.battlefield.filter((p) => p.instanceId !== permanentInstanceId)
    : player.battlefield.map((p) =>
        p.instanceId === permanentInstanceId ? { ...p, tapped: true } : p
      );

  const nextGraveyard = sacrificed
    ? [...player.graveyard, card.id]
    : player.graveyard;

  return {
    ...state,
    players: {
      ...state.players,
      [playerKey]: {
        ...player,
        manaPool: nextPool,
        battlefield: nextBattlefield,
        graveyard: nextGraveyard,
      },
    },
    log: [
      ...state.log,
      sacrificed
        ? `💎 ${player.name} sacrificou ${card.name} para gerar ${addedDesc}!`
        : `✨ ${player.name} virou ${card.name} e gerou ${addedDesc}.`,
    ],
  };
}

/**
 * Casts a non-land spell (Creature, Artifact, Instant, Sorcery) from hand.
 */
export function castSpell(
  state: DuelState,
  playerKey: PlayerKey,
  cardInstanceId: string,
  targetInstanceId?: string
): DuelState {
  if (state.winner) return state;

  const player = state.players[playerKey];
  const opponentKey = getOpponentKey(playerKey);
  const opponent = state.players[opponentKey];

  const handIdx = findHandIndex(player.hand, cardInstanceId);
  if (handIdx < 0) return state;

  const exactId = player.hand[handIdx];
  const card = getCardDef(exactId);
  if (!card || card.type === 'LAND') return state;

  // Timing check: non-instants only during own Main Phase
  const isMain = state.phase === 'MAIN_1' || state.phase === 'MAIN_2';
  if (card.type !== 'INSTANT' && (state.activePlayer !== playerKey || !isMain)) {
    return state;
  }

  const paidPool = payManaCost(player.manaPool, card, state);
  if (!paidPool) return state;

  const nextHand = player.hand.filter((_, i) => i !== handIdx);
  let nextState: DuelState = {
    ...state,
    players: {
      ...state.players,
      [playerKey]: {
        ...player,
        hand: nextHand,
        manaPool: paidPool,
      },
    },
    turnFlags: {
      ...state.turnFlags,
      firstInstantCast:
        state.turnFlags.firstInstantCast || card.type === 'INSTANT',
    },
  };

  // 1. CREATURE
  if (card.type === 'CREATURE') {
    const seq = nextState.nextInstanceSeq;
    const hasHaste = card.keywords.some(
      (k) => k.toLowerCase() === 'haste' || k.toLowerCase() === 'ímpeto'
    );

    // Check if pre-duel CREATURE BattleGear should auto-attach to first creature
    const preGear =
      playerKey === 'PLAYER' ? getGearDef(nextState.playerGearId) : undefined;
    const alreadyEquipped = nextState.players[playerKey].battlefield.some(
      (p) => p.attachedGearId === preGear?.id
    );
    const attachedGearId =
      preGear?.slot === 'CREATURE' && !alreadyEquipped ? preGear.id : undefined;

    const newCreature: PermanentInstance = {
      instanceId: `perm_${playerKey.toLowerCase()}_${seq}`,
      cardId: card.id,
      controller: playerKey,
      tapped: false,
      summoningSickness: !hasHaste,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      attachedGearId,
    };

    const logs = [
      ...nextState.log,
      `🐉 ${player.name} conjurou ${card.name} (${card.power ?? 0}/${card.toughness ?? 0}).`,
    ];

    if (attachedGearId && preGear) {
      logs.push(
        `⚔️ BattleGear ${preGear.name} acoplado automaticamente em ${card.name}!`
      );
    }

    nextState = {
      ...nextState,
      nextInstanceSeq: seq + 1,
      players: {
        ...nextState.players,
        [playerKey]: {
          ...nextState.players[playerKey],
          battlefield: [...nextState.players[playerKey].battlefield, newCreature],
        },
      },
      log: logs,
    };

    // ETB Triggers
    if (card.rulesId === 'ETB_OR_ATTACK_TUTOR_2_LANDS') {
      nextState = tutorBasicLandsToField(nextState, playerKey, 2, true);
    } else if (card.rulesId === 'ETB_GRANT_FLASHBACK_GRAVEYARD') {
      const pState = nextState.players[playerKey];
      const spellIdx = pState.graveyard.findIndex((gid) => {
        const def = getCardDef(gid);
        return def && (def.type === 'INSTANT' || def.type === 'SORCERY');
      });
      if (spellIdx >= 0) {
        const reclaimedId = pState.graveyard[spellIdx];
        const reclaimedDef = getCardDef(reclaimedId);
        const nextGy = pState.graveyard.filter((_, i) => i !== spellIdx);
        const nextSeq = nextState.nextInstanceSeq;
        nextState = {
          ...nextState,
          nextInstanceSeq: nextSeq + 1,
          players: {
            ...nextState.players,
            [playerKey]: {
              ...pState,
              graveyard: nextGy,
              hand: [...pState.hand, `${reclaimedId}#fb${nextSeq}`],
            },
          },
          log: [
            ...nextState.log,
            `⚡ Snapcaster Mage recuperou ${reclaimedDef?.name ?? reclaimedId} do cemitério!`,
          ],
        };
      }
    }

    return nextState;
  }

  // 2. ARTIFACT
  if (card.type === 'ARTIFACT') {
    const seq = nextState.nextInstanceSeq;
    const newArtifact: PermanentInstance = {
      instanceId: `perm_${playerKey.toLowerCase()}_${seq}`,
      cardId: card.id,
      controller: playerKey,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
    };

    let battlefield = [...nextState.players[playerKey].battlefield, newArtifact];
    const logs = [...nextState.log, `⚙️ ${player.name} conjurou ${card.name}.`];

    // Cranial Plating auto-equips a friendly creature
    if (card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT') {
      const targetCreature =
        battlefield.find(
          (p) =>
            p.instanceId === targetInstanceId &&
            getCardDef(p.cardId)?.type === 'CREATURE'
        ) ??
        battlefield.find((p) => getCardDef(p.cardId)?.type === 'CREATURE');

      if (targetCreature) {
        battlefield = battlefield.map((p) =>
          p.instanceId === targetCreature.instanceId
            ? { ...p, attachedGearId: 'cranial-plating' }
            : p
        );
        logs.push(
          `🔩 Cranial Plating equipado em ${getCardDef(targetCreature.cardId)?.name ?? 'criatura'}!`
        );
      }
    }

    return {
      ...nextState,
      nextInstanceSeq: seq + 1,
      players: {
        ...nextState.players,
        [playerKey]: {
          ...nextState.players[playerKey],
          battlefield,
        },
      },
      log: logs,
    };
  }

  // 3. INSTANT / SORCERY -> goes to graveyard & resolves effect
  nextState = {
    ...nextState,
    players: {
      ...nextState.players,
      [playerKey]: {
        ...nextState.players[playerKey],
        graveyard: [...nextState.players[playerKey].graveyard, card.id],
      },
    },
  };

  switch (card.rulesId) {
    case 'DEAL_3_ANY_TARGET': {
      const totalDmg = 3 + getDirectDamageBonus(nextState);
      // Try target creature on opponent (or player) battlefield
      const enemyTarget = opponent.battlefield.find(
        (p) =>
          p.instanceId === targetInstanceId &&
          getCardDef(p.cardId)?.type === 'CREATURE'
      );

      if (enemyTarget) {
        const reduced = Math.max(
          0,
          totalDmg - getSpellDamageReduction(enemyTarget)
        );
        const stats = getEffectiveStats(nextState, enemyTarget);
        const enemyCard = getCardDef(enemyTarget.cardId);
        nextState = {
          ...nextState,
          log: [
            ...nextState.log,
            `🔥 ${player.name} lançou ${card.name} em ${enemyCard?.name ?? 'criatura'} causando ${reduced} de dano!`,
          ],
        };
        if (reduced >= stats.toughness) {
          return killCreature(
            nextState,
            opponentKey,
            enemyTarget.instanceId,
            card.name
          );
        }
        return {
          ...nextState,
          players: {
            ...nextState.players,
            [opponentKey]: {
              ...nextState.players[opponentKey],
              battlefield: nextState.players[opponentKey].battlefield.map((p) =>
                p.instanceId === enemyTarget.instanceId
                  ? { ...p, tempToughnessMod: p.tempToughnessMod - reduced }
                  : p
              ),
            },
          },
        };
      }

      // Direct to opponent player
      const nextOppLife = nextState.players[opponentKey].life - totalDmg;
      nextState = {
        ...nextState,
        players: {
          ...nextState.players,
          [opponentKey]: {
            ...nextState.players[opponentKey],
            life: nextOppLife,
          },
        },
        log: [
          ...nextState.log,
          `🔥 ${player.name} lançou ${card.name} direto em ${opponent.name} causando ${totalDmg} de dano!`,
        ],
      };
      return checkWinner(nextState);
    }

    case 'EXILE_CREATURE_GAIN_POWER_LIFE': {
      const target =
        opponent.battlefield.find(
          (p) =>
            p.instanceId === targetInstanceId &&
            getCardDef(p.cardId)?.type === 'CREATURE'
        ) ??
        opponent.battlefield.find(
          (p) => getCardDef(p.cardId)?.type === 'CREATURE'
        );

      if (!target) {
        return {
          ...nextState,
          log: [
            ...nextState.log,
            `✨ ${player.name} lançou ${card.name}, mas não havia criatura alvo.`,
          ],
        };
      }

      const stats = getEffectiveStats(nextState, target);
      const targetCard = getCardDef(target.cardId);
      return {
        ...nextState,
        players: {
          ...nextState.players,
          [opponentKey]: {
            ...nextState.players[opponentKey],
            battlefield: nextState.players[opponentKey].battlefield.filter(
              (p) => p.instanceId !== target.instanceId
            ),
            life: nextState.players[opponentKey].life + stats.power,
          },
        },
        log: [
          ...nextState.log,
          `⚔️ ${player.name} exilou ${targetCard?.name ?? 'criatura'} com ${card.name}! ${opponent.name} ganhou ${stats.power} de vida.`,
        ],
      };
    }

    case 'DESTROY_CREATURE_CMC_2_OR_4': {
      const maxCmc = nextState.turnFlags.creaturesDiedThisTurn ? 4 : 2;
      const target =
        opponent.battlefield.find((p) => {
          const def = getCardDef(p.cardId);
          return (
            p.instanceId === targetInstanceId &&
            def?.type === 'CREATURE' &&
            def.cmc <= maxCmc
          );
        }) ??
        opponent.battlefield.find((p) => {
          const def = getCardDef(p.cardId);
          return def?.type === 'CREATURE' && def.cmc <= maxCmc;
        });

      if (!target) {
        return {
          ...nextState,
          log: [
            ...nextState.log,
            `💀 ${player.name} lançou ${card.name}, mas nenhum alvo tinha CMC ≤ ${maxCmc}.`,
          ],
        };
      }

      return killCreature(nextState, opponentKey, target.instanceId, card.name);
    }

    case 'ADD_BBB': {
      const cur = nextState.players[playerKey];
      return {
        ...nextState,
        players: {
          ...nextState.players,
          [playerKey]: {
            ...cur,
            manaPool: {
              ...cur.manaPool,
              B: cur.manaPool.B + 3,
            },
          },
        },
        log: [
          ...nextState.log,
          `🌑 ${player.name} conjurou ${card.name} e adicionou {B}{B}{B}!`,
        ],
      };
    }

    case 'SEARCH_TWO_BASIC_LANDS': {
      const afterField = tutorBasicLandsToField(nextState, playerKey, 1, true);
      const pState = afterField.players[playerKey];
      const landIdx = pState.deck.findIndex(
        (id) => getCardDef(id)?.type === 'LAND'
      );
      if (landIdx < 0) return afterField;
      const picked = pState.deck[landIdx];
      return {
        ...afterField,
        players: {
          ...afterField.players,
          [playerKey]: {
            ...pState,
            deck: pState.deck.filter((_, i) => i !== landIdx),
            hand: [...pState.hand, picked],
          },
        },
        log: [
          ...afterField.log,
          `🌱 Cultivate adicionou ${getCardDef(picked)?.name ?? 'terreno'} à mão de ${player.name}.`,
        ],
      };
    }

    case 'DRAW_3_PUT_2_TOP': {
      const { player: updatedP, drawn } = drawCards(
        nextState.players[playerKey],
        2
      );
      return {
        ...nextState,
        players: {
          ...nextState.players,
          [playerKey]: updatedP,
        },
        log: [
          ...nextState.log,
          `🧠 ${player.name} conjurou ${card.name} e comprou ${drawn.length} cartas.`,
        ],
      };
    }

    case 'COUNTER_TARGET_SPELL': {
      const oppState = nextState.players[opponentKey];
      const drained = oppState.mugicCharges > 0 ? 1 : 0;
      const tappedTarget = oppState.battlefield.find(
        (p) => !p.tapped && getCardDef(p.cardId)?.type === 'CREATURE'
      );
      const nextOppBattlefield = tappedTarget
        ? oppState.battlefield.map((p) =>
            p.instanceId === tappedTarget.instanceId ? { ...p, tapped: true } : p
          )
        : oppState.battlefield;

      const { player: drawnSelf } = drawCards(nextState.players[playerKey], 1);

      return {
        ...nextState,
        players: {
          ...nextState.players,
          [playerKey]: drawnSelf,
          [opponentKey]: {
            ...oppState,
            mugicCharges: oppState.mugicCharges - drained,
            battlefield: nextOppBattlefield,
          },
        },
        log: [
          ...nextState.log,
          `🌀 ${player.name} conjurou ${card.name}: drenou ${drained} Mugic${
            tappedTarget
              ? `, travou ${getCardDef(tappedTarget.cardId)?.name ?? 'criatura'}`
              : ''
          } e comprou 1 carta!`,
        ],
      };
    }

    default:
      return {
        ...nextState,
        log: [...nextState.log, `✨ ${player.name} conjurou ${card.name}.`],
      };
  }
}

function tutorBasicLandsToField(
  state: DuelState,
  playerKey: PlayerKey,
  count: number,
  tapped: boolean
): DuelState {
  const player = state.players[playerKey];
  const deck = [...player.deck];
  const newPerms: PermanentInstance[] = [];
  let seq = state.nextInstanceSeq;
  const names: string[] = [];

  for (let n = 0; n < count; n += 1) {
    const idx = deck.findIndex((id) => getCardDef(id)?.type === 'LAND');
    if (idx < 0) break;
    const picked = deck.splice(idx, 1)[0];
    const def = getCardDef(picked);
    if (!def) continue;
    names.push(def.name);
    newPerms.push({
      instanceId: `perm_${playerKey.toLowerCase()}_${seq}`,
      cardId: def.id,
      controller: playerKey,
      tapped,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
    });
    seq += 1;
  }

  if (newPerms.length === 0) return state;

  return {
    ...state,
    nextInstanceSeq: seq,
    players: {
      ...state.players,
      [playerKey]: {
        ...player,
        deck,
        battlefield: [...player.battlefield, ...newPerms],
      },
    },
    log: [
      ...state.log,
      `🌲 ${player.name} buscou ${names.join(', ')} direto para o campo (${tapped ? 'virado' : 'desvirado'}).`,
    ],
  };
}

/**
 * Spends 1 Mugic charge for a Chaotic-inspired battlefield intervention:
 * - PUMP: +2/+2 until end of turn on target friendly creature
 * - HEAL: +3 life to controller
 * - PING: 2 damage to target enemy creature or enemy Planeswalker
 */
export function spendMugic(
  state: DuelState,
  playerKey: PlayerKey,
  ability: MugicAbility,
  targetInstanceId?: string
): DuelState {
  if (state.winner) return state;

  const player = state.players[playerKey];
  if (player.mugicCharges < 1) return state;

  const opponentKey = getOpponentKey(playerKey);
  const opponent = state.players[opponentKey];

  const baseState: DuelState = {
    ...state,
    players: {
      ...state.players,
      [playerKey]: {
        ...player,
        mugicCharges: player.mugicCharges - 1,
      },
    },
  };

  if (ability === 'HEAL') {
    return {
      ...baseState,
      players: {
        ...baseState.players,
        [playerKey]: {
          ...baseState.players[playerKey],
          life: baseState.players[playerKey].life + 3,
        },
      },
      log: [
        ...baseState.log,
        `🎵 [Mugic: HEAL] ${player.name} gastou 1 Mugic e recuperou +3 de vida!`,
      ],
    };
  }

  if (ability === 'PUMP') {
    const friendly =
      baseState.players[playerKey].battlefield.find(
        (p) =>
          p.instanceId === targetInstanceId &&
          getCardDef(p.cardId)?.type === 'CREATURE'
      ) ??
      baseState.players[playerKey].battlefield.find(
        (p) => getCardDef(p.cardId)?.type === 'CREATURE'
      );

    if (!friendly) {
      // Refund if no creature to pump
      return state;
    }

    const card = getCardDef(friendly.cardId);
    return {
      ...baseState,
      players: {
        ...baseState.players,
        [playerKey]: {
          ...baseState.players[playerKey],
          battlefield: baseState.players[playerKey].battlefield.map((p) =>
            p.instanceId === friendly.instanceId
              ? {
                  ...p,
                  tempPowerMod: p.tempPowerMod + 2,
                  tempToughnessMod: p.tempToughnessMod + 2,
                }
              : p
          ),
        },
      },
      log: [
        ...baseState.log,
        `🎵 [Mugic: PUMP] ${player.name} fortaleceu ${card?.name ?? 'criatura'} com +2/+2 até o fim do turno!`,
      ],
    };
  }

  // PING: 2 damage to enemy creature or enemy player
  const enemyTarget = opponent.battlefield.find(
    (p) =>
      p.instanceId === targetInstanceId &&
      getCardDef(p.cardId)?.type === 'CREATURE'
  );

  if (enemyTarget) {
    const dmg = Math.max(0, 2 - getSpellDamageReduction(enemyTarget));
    const stats = getEffectiveStats(baseState, enemyTarget);
    const enemyCard = getCardDef(enemyTarget.cardId);
    const loggedState: DuelState = {
      ...baseState,
      log: [
        ...baseState.log,
        `🎵 [Mugic: PING] ${player.name} disparou ${dmg} de dano em ${enemyCard?.name ?? 'criatura'}!`,
      ],
    };

    if (dmg >= stats.toughness) {
      return killCreature(
        loggedState,
        opponentKey,
        enemyTarget.instanceId,
        'Mugic PING'
      );
    }

    return {
      ...loggedState,
      players: {
        ...loggedState.players,
        [opponentKey]: {
          ...loggedState.players[opponentKey],
          battlefield: loggedState.players[opponentKey].battlefield.map((p) =>
            p.instanceId === enemyTarget.instanceId
              ? { ...p, tempToughnessMod: p.tempToughnessMod - dmg }
              : p
          ),
        },
      },
    };
  }

  // Direct Ping to opponent player
  const nextState: DuelState = {
    ...baseState,
    players: {
      ...baseState.players,
      [opponentKey]: {
        ...opponent,
        life: opponent.life - 2,
      },
    },
    log: [
      ...baseState.log,
      `🎵 [Mugic: PING] ${player.name} causou 2 de dano direto em ${opponent.name}!`,
    ],
  };

  return checkWinner(nextState);
}

/**
 * Declares attackers during COMBAT_DECLARE_ATTACKERS.
 */
export function declareAttackers(
  state: DuelState,
  attackerIds: string[]
): DuelState {
  if (state.winner || state.phase !== 'COMBAT_DECLARE_ATTACKERS') return state;

  const activeKey = state.activePlayer;
  const activePlayer = state.players[activeKey];

  const validAttackers = attackerIds.filter((id) => {
    const perm = activePlayer.battlefield.find((p) => p.instanceId === id);
    return perm ? canCreatureAttack(state, perm) : false;
  });

  if (validAttackers.length === 0) {
    return {
      ...state,
      phase: 'MAIN_2',
      combat: { attackers: [], blockers: [] },
      log: [
        ...state.log,
        `🛡️ ${activePlayer.name} não declarou atacantes. Avançando para Main 2.`,
      ],
    };
  }

  const attackerNames: string[] = [];
  const nextBattlefield = activePlayer.battlefield.map((perm) => {
    if (!validAttackers.includes(perm.instanceId)) return perm;
    const def = getCardDef(perm.cardId);
    attackerNames.push(def?.name ?? perm.cardId);
    const hasVigilance = hasKeyword(state, perm, 'VIGILANCE');
    return hasVigilance ? perm : { ...perm, tapped: true };
  });

  let nextState: DuelState = {
    ...state,
    phase: 'COMBAT_DECLARE_BLOCKERS',
    players: {
      ...state.players,
      [activeKey]: {
        ...activePlayer,
        battlefield: nextBattlefield,
      },
    },
    combat: {
      attackers: validAttackers,
      blockers: [],
    },
    log: [
      ...state.log,
      `⚔️ ${activePlayer.name} atacou com: ${attackerNames.join(', ')}.`,
    ],
  };

  // Attack triggers (Primeval Titan fetches 2 tapped lands on attack)
  for (const attackerId of validAttackers) {
    const perm = nextState.players[activeKey].battlefield.find(
      (p) => p.instanceId === attackerId
    );
    const def = perm ? getCardDef(perm.cardId) : undefined;
    if (def?.rulesId === 'ETB_OR_ATTACK_TUTOR_2_LANDS') {
      nextState = tutorBasicLandsToField(nextState, activeKey, 2, true);
    }
  }

  return nextState;
}

/**
 * Assigns blockers during COMBAT_DECLARE_BLOCKERS.
 */
export function assignBlockers(
  state: DuelState,
  pairs: BlockerAssignment[]
): DuelState {
  if (state.winner || state.phase !== 'COMBAT_DECLARE_BLOCKERS') return state;

  const activeKey = state.activePlayer;
  const defenderKey = getOpponentKey(activeKey);
  const attackerBoard = state.players[activeKey].battlefield;
  const defenderBoard = state.players[defenderKey].battlefield;

  const usedBlockers = new Set<string>();
  const validPairs: BlockerAssignment[] = [];
  const logLines: string[] = [];

  for (const pair of pairs) {
    if (!state.combat.attackers.includes(pair.attackerId)) continue;
    if (usedBlockers.has(pair.blockerId)) continue;

    const attacker = attackerBoard.find((p) => p.instanceId === pair.attackerId);
    const blocker = defenderBoard.find((p) => p.instanceId === pair.blockerId);
    if (!attacker || !blocker) continue;
    if (!canCreatureBlockAttacker(state, blocker, attacker)) continue;

    usedBlockers.add(pair.blockerId);
    validPairs.push(pair);

    const aName = getCardDef(attacker.cardId)?.name ?? attacker.cardId;
    const bName = getCardDef(blocker.cardId)?.name ?? blocker.cardId;
    logLines.push(`🛡️ ${bName} bloqueou ${aName}.`);
  }

  return {
    ...state,
    phase: 'COMBAT_DAMAGE',
    combat: {
      ...state.combat,
      blockers: validPairs,
    },
    log: [
      ...state.log,
      ...(logLines.length > 0
        ? logLines
        : [`⚡ ${state.players[defenderKey].name} não declarou bloqueadores.`]),
    ],
  };
}

/**
 * Resolves combat damage including Flying (validated at block), First Strike,
 * Trample, Lifelink, and Deathtouch, removes dead creatures, and checks life <= 0.
 */
export function resolveCombat(state: DuelState): DuelState {
  if (state.winner) return state;
  if (
    state.phase !== 'COMBAT_DAMAGE' &&
    state.phase !== 'COMBAT_DECLARE_BLOCKERS'
  ) {
    return state;
  }

  const activeKey = state.activePlayer;
  const defenderKey = getOpponentKey(activeKey);
  let nextState = state;
  const deaths: Array<{ controller: PlayerKey; instanceId: string; reason: string }> =
    [];

  for (const attackerId of state.combat.attackers) {
    const attacker = nextState.players[activeKey].battlefield.find(
      (p) => p.instanceId === attackerId
    );
    if (!attacker) continue;

    const attackerCard = getCardDef(attacker.cardId);
    const attackerStats = getEffectiveStats(nextState, attacker);
    const attackerName = attackerCard?.name ?? attacker.cardId;
    const attackerFirstStrike = hasKeyword(nextState, attacker, 'FIRST_STRIKE');
    const attackerTrample = hasKeyword(nextState, attacker, 'TRAMPLE');
    const attackerLifelink = hasKeyword(nextState, attacker, 'LIFELINK');
    const attackerDeathtouch = hasKeyword(nextState, attacker, 'DEATHTOUCH');

    const blockerIds = state.combat.blockers
      .filter((b) => b.attackerId === attackerId)
      .map((b) => b.blockerId);

    // Unblocked attacker
    if (blockerIds.length === 0) {
      const dmg = attackerStats.power;
      if (dmg > 0) {
        nextState = {
          ...nextState,
          players: {
            ...nextState.players,
            [defenderKey]: {
              ...nextState.players[defenderKey],
              life: nextState.players[defenderKey].life - dmg,
            },
            [activeKey]: attackerLifelink
              ? {
                  ...nextState.players[activeKey],
                  life: nextState.players[activeKey].life + dmg,
                }
              : nextState.players[activeKey],
          },
          log: [
            ...nextState.log,
            `💥 ${attackerName} causou ${dmg} de dano de combate em ${nextState.players[defenderKey].name}!${
              attackerLifelink ? ` (+${dmg} vida via Vínculo)` : ''
            }`,
          ],
        };

        // Ragavan Treasure + impulse draw flavor
        if (attackerCard?.rulesId === 'COMBAT_DAMAGE_TREASURE_AND_EXILE_PLAY') {
          const curA = nextState.players[activeKey];
          const { player: afterDraw } = drawCards(curA, 1);
          nextState = {
            ...nextState,
            players: {
              ...nextState.players,
              [activeKey]: {
                ...afterDraw,
                manaPool: {
                  ...afterDraw.manaPool,
                  R: afterDraw.manaPool.R + 1,
                },
              },
            },
            log: [
              ...nextState.log,
              `🪙 Ragavan criou 1 Tesouro ({R}) e pilhou +1 carta!`,
            ],
          };
        }
      }
      continue;
    }

    // Blocked combat (supports multi-blocking cleanly)
    let remainingAttackerDmg = attackerStats.power;
    let totalDamageToAttacker = 0;
    let attackerHitByDeathtouch = false;

    for (const blockerId of blockerIds) {
      const blocker = nextState.players[defenderKey].battlefield.find(
        (p) => p.instanceId === blockerId
      );
      if (!blocker) continue;

      const blockerCard = getCardDef(blocker.cardId);
      const blockerStats = getEffectiveStats(nextState, blocker);
      const blockerName = blockerCard?.name ?? blocker.cardId;
      const blockerFirstStrike = hasKeyword(nextState, blocker, 'FIRST_STRIKE');
      const blockerLifelink = hasKeyword(nextState, blocker, 'LIFELINK');
      const blockerDeathtouch = hasKeyword(nextState, blocker, 'DEATHTOUCH');

      // Calculate damage dealt to this blocker
      const neededToKill = attackerDeathtouch ? 1 : blockerStats.toughness;
      const dealtToBlocker = Math.min(remainingAttackerDmg, neededToKill);
      remainingAttackerDmg -= dealtToBlocker;

      const blockerDies =
        dealtToBlocker > 0 &&
        (attackerDeathtouch || dealtToBlocker >= blockerStats.toughness);

      if (attackerLifelink && dealtToBlocker > 0) {
        nextState = {
          ...nextState,
          players: {
            ...nextState.players,
            [activeKey]: {
              ...nextState.players[activeKey],
              life: nextState.players[activeKey].life + dealtToBlocker,
            },
          },
        };
      }

      // First strike check: if attacker has First Strike and kills blocker without First Strike, blocker doesn't hit back!
      const blockerStrikesBack =
        !(attackerFirstStrike && !blockerFirstStrike && blockerDies);

      let dealtToAttacker = 0;
      if (blockerStrikesBack) {
        dealtToAttacker = blockerStats.power;
        totalDamageToAttacker += dealtToAttacker;
        if (blockerDeathtouch && dealtToAttacker > 0) {
          attackerHitByDeathtouch = true;
        }
        if (blockerLifelink && dealtToAttacker > 0) {
          nextState = {
            ...nextState,
            players: {
              ...nextState.players,
              [defenderKey]: {
                ...nextState.players[defenderKey],
                life: nextState.players[defenderKey].life + dealtToAttacker,
              },
            },
          };
        }
      }

      nextState = {
        ...nextState,
        log: [
          ...nextState.log,
          `⚔️ Combate: ${attackerName} (${dealtToBlocker} dano) vs ${blockerName} (${
            blockerStrikesBack
              ? `${dealtToAttacker} dano`
              : 'neutralizado por Iniciativa'
          }).`,
        ],
      };

      if (blockerDies) {
        deaths.push({
          controller: defenderKey,
          instanceId: blocker.instanceId,
          reason: `combate vs ${attackerName}`,
        });
      }
    }

    // Trample excess damage to defending player
    if (attackerTrample && remainingAttackerDmg > 0) {
      nextState = {
        ...nextState,
        players: {
          ...nextState.players,
          [defenderKey]: {
            ...nextState.players[defenderKey],
            life: nextState.players[defenderKey].life - remainingAttackerDmg,
          },
          [activeKey]: attackerLifelink
            ? {
                ...nextState.players[activeKey],
                life: nextState.players[activeKey].life + remainingAttackerDmg,
              }
            : nextState.players[activeKey],
        },
        log: [
          ...nextState.log,
          `🦏 Atropelar! ${attackerName} atravessou ${remainingAttackerDmg} de dano excedente em ${nextState.players[defenderKey].name}!`,
        ],
      };
    }

    // Check if attacker died
    const attackerDies =
      totalDamageToAttacker > 0 &&
      (attackerHitByDeathtouch ||
        totalDamageToAttacker >= attackerStats.toughness);

    if (attackerDies) {
      deaths.push({
        controller: activeKey,
        instanceId: attacker.instanceId,
        reason: 'dano de combate',
      });
    }
  }

  // Apply all combat deaths
  for (const death of deaths) {
    nextState = killCreature(
      nextState,
      death.controller,
      death.instanceId,
      death.reason
    );
  }

  nextState = checkWinner({
    ...nextState,
    phase: 'MAIN_2',
    combat: { attackers: [], blockers: [] },
  });

  return nextState;
}

/**
 * Ends the current player's turn, cleans up buffs/mana, switches activePlayer,
 * runs UNTAP -> UPKEEP (location/gear) -> DRAW -> MAIN_1 for the next player.
 */
export function passTurn(state: DuelState): DuelState {
  if (state.winner) return state;

  const cleaned = applyEndOfTurnCleanup(state);
  const nextActive: PlayerKey = getOpponentKey(cleaned.activePlayer);
  const nextTurn = nextActive === 'PLAYER' ? cleaned.turn + 1 : cleaned.turn;

  const nextActiveState = cleaned.players[nextActive];
  const untappedBoard = nextActiveState.battlefield.map((perm) => ({
    ...perm,
    tapped: false,
    summoningSickness: false,
  }));

  const { player: afterDraw, drawn } = drawCards(
    {
      ...nextActiveState,
      landsPlayedThisTurn: 0,
      battlefield: untappedBoard,
    },
    1
  );

  const drawnName = drawn[0] ? getCardDef(drawn[0])?.name ?? drawn[0] : null;

  let nextState: DuelState = {
    ...cleaned,
    turn: nextTurn,
    activePlayer: nextActive,
    phase: 'MAIN_1',
    players: {
      ...cleaned.players,
      [nextActive]: afterDraw,
    },
    log: [
      ...cleaned.log,
      `--- Turno ${nextTurn} · Vez de ${afterDraw.name} ---`,
      drawnName
        ? `🃏 ${afterDraw.name} desvirou permanentes e comprou ${nextActive === 'PLAYER' ? drawnName : '1 carta'}.`
        : `🃏 ${afterDraw.name} desvirou permanentes (grimório vazio).`,
    ],
  };

  nextState = applyLocationStartOfTurn(nextState);
  return checkWinner(nextState);
}

/**
 * Advances sequentially through the 9 DuelPhases.
 */
export function advancePhase(state: DuelState): DuelState {
  if (state.winner) return state;

  switch (state.phase) {
    case 'UNTAP': {
      const p = state.players[state.activePlayer];
      return {
        ...state,
        phase: 'UPKEEP',
        players: {
          ...state.players,
          [state.activePlayer]: {
            ...p,
            battlefield: p.battlefield.map((perm) => ({
              ...perm,
              tapped: false,
              summoningSickness: false,
            })),
          },
        },
      };
    }
    case 'UPKEEP': {
      const afterLoc = applyLocationStartOfTurn(state);
      return { ...afterLoc, phase: 'DRAW' };
    }
    case 'DRAW': {
      const p = state.players[state.activePlayer];
      const { player: afterDraw } = drawCards(p, 1);
      return {
        ...state,
        phase: 'MAIN_1',
        players: {
          ...state.players,
          [state.activePlayer]: {
            ...afterDraw,
            landsPlayedThisTurn: 0,
          },
        },
      };
    }
    case 'MAIN_1':
      return {
        ...state,
        phase: 'COMBAT_DECLARE_ATTACKERS',
        log: [
          ...state.log,
          `⚔️ Fase de Combate: declare seus atacantes.`,
        ],
      };
    case 'COMBAT_DECLARE_ATTACKERS':
      return declareAttackers(state, []);
    case 'COMBAT_DECLARE_BLOCKERS':
      return resolveCombat(assignBlockers(state, []));
    case 'COMBAT_DAMAGE':
      return resolveCombat(state);
    case 'MAIN_2':
      return {
        ...state,
        phase: 'END',
      };
    case 'END':
      return passTurn(state);
  }
}

/**
 * Taps all untapped non-sacrificial, non-creature mana sources (basic lands, Sol Ring, Metalcraft Mox)
 * for streamlined 1-click mana generation without risking Black Lotus sacrifice or combat blockers.
 */
export function tapAllManaSources(
  state: DuelState,
  playerKey: PlayerKey
): DuelState {
  if (state.winner) return state;
  let next = state;
  const candidates = next.players[playerKey].battlefield.filter((perm) => {
    const def = getCardDef(perm.cardId);
    if (!def) return false;
    if (def.type === 'CREATURE') return false;
    if (def.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return false;
    return canTapForMana(next, perm);
  });

  for (const perm of candidates) {
    next = tapLandForMana(next, playerKey, perm.instanceId);
  }
  return next;
}

/**
 * Allows a Turn-1 opening mulligan before any land/spell is played:
 * shuffles current hand back into library and draws 7 fresh cards.
 */
export function performOpeningMulligan(
  state: DuelState,
  rng: () => number = Math.random
): DuelState {
  if (
    state.winner ||
    state.turn !== 1 ||
    state.activePlayer !== 'PLAYER' ||
    state.phase !== 'MAIN_1'
  ) {
    return state;
  }

  const p = state.players.PLAYER;
  if (
    p.landsPlayedThisTurn > 0 ||
    p.battlefield.length > 0 ||
    p.graveyard.length > 0
  ) {
    return state;
  }

  const combined = shuffleArray([...p.deck, ...p.hand], rng);
  const { player: refreshed } = drawCards(
    { ...p, deck: combined, hand: [] },
    7
  );

  return {
    ...state,
    players: {
      ...state.players,
      PLAYER: refreshed,
    },
    log: [
      ...state.log,
      '🔄 Mulligan de abertura executado: mão embaralhada e 7 novas cartas compradas!',
    ],
  };
}

/**
 * Checks whether a battlefield permanent has an activatable mana/combat ability
 * (e.g., Shivan Dragon Firebreathing {R}: +1/+0).
 */
export function canActivatePermanentAbility(
  state: DuelState,
  playerKey: PlayerKey,
  permanent: PermanentInstance
): { canActivate: boolean; label?: string } {
  if (state.winner || permanent.controller !== playerKey) {
    return { canActivate: false };
  }
  const card = getCardDef(permanent.cardId);
  if (!card) return { canActivate: false };

  if (card.rulesId === 'PAY_R_PLUS_1_0') {
    const hasRed = state.players[playerKey].manaPool.R >= 1;
    return { canActivate: hasRed, label: '{R}: +1/+0' };
  }

  return { canActivate: false };
}

/**
 * Activates a permanent's special ability on the battlefield (pure state transition).
 */
export function activatePermanentAbility(
  state: DuelState,
  playerKey: PlayerKey,
  permanentInstanceId: string
): DuelState {
  if (state.winner) return state;
  const player = state.players[playerKey];
  const perm = player.battlefield.find(
    (p) => p.instanceId === permanentInstanceId
  );
  if (!perm) return state;

  const card = getCardDef(perm.cardId);
  if (!card) return state;

  if (card.rulesId === 'PAY_R_PLUS_1_0') {
    if (player.manaPool.R < 1) return state;
    return {
      ...state,
      players: {
        ...state.players,
        [playerKey]: {
          ...player,
          manaPool: {
            ...player.manaPool,
            R: player.manaPool.R - 1,
          },
          battlefield: player.battlefield.map((p) =>
            p.instanceId === permanentInstanceId
              ? { ...p, tempPowerMod: p.tempPowerMod + 1 }
              : p
          ),
        },
      },
      log: [
        ...state.log,
        `🔥 ${player.name} pagou {R}: ${card.name} recebeu +1/+0 até o fim do turno!`,
      ],
    };
  }

  return state;
}

