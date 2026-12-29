import assert from 'node:assert/strict';
import { decideAiTurn } from '../ai';
import {
  DEFAULT_AUTOMATION_PREFS,
  arenaCastCommanderSmart,
  arenaSmartAutoStep,
  isIncomingAttackLethal,
  planSmartAutoTap,
  previewCombatOutcome,
} from '../arenaAutomation';
import {
  DIFFICULTY_CONFIGS,
  arenaAdvanceUntilPlayerTurn,
  arenaAssignBlockers,
  arenaAutoTapAll,
  arenaCanCastCommander,
  arenaCastCommander,
  arenaCastSpell,
  arenaChooseStartingOrder,
  arenaDeclareAttackers,
  arenaFlipCoin,
  arenaPassTurn,
  arenaPlayLand,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  createArenaDuel,
  createStoryArenaDuel,
  emptyCounters,
  type ArenaDuelState,
} from '../arenaDuel';
import {
  ANTIQUITIES_CHAPTERS,
  STORY_CHAPTERS_BY_ID,
  STORY_EXPANSIONS,
  STORY_TIMELINE_INDEX,
  WAR_OF_THE_SPARK_CHAPTERS,
} from '../storyCampaign';
import {
  ALL_CARDS,
  ALL_GEARS,
  ALL_LOCATIONS,
  ALL_REGIONS,
  ARCHETYPES_BY_ID,
  CARDS_BY_ID,
  GEARS_BY_ID,
  LOCATIONS_BY_ID,
  REGIONS_BY_ID,
  TOP200_ARCHETYPES,
  expandDeckEntries,
  resolveAdaptiveRivalNpc,
} from '../catalog';
import {
  MARKET_FEE_RATE,
  MYTHIC_RELIC_GOLD_SOFT_CAP,
  convertBrlToGold,
  getSellPrice,
} from '../economy';
import {
  activatePermanentAbility,
  advancePhase,
  canActivatePermanentAbility,
  createInitialDuelState,
  passTurn,
  performOpeningMulligan,
  playLand,
  spendMugic,
  tapAllManaSources,
  tapLandForMana,
} from '../rules';
import { PERIM_QUESTS, isQuestDone } from '../quests';
import { FIRST_TITLE, getBestTitle } from '../mastery';
import { calculateScanRisk, rollScan } from '../scanner';
import { PERIM_CUPS, validateCupsIntegrity } from '../tournament';

function runSmokeTests() {
  console.log('=== ScanForge: Planeswalker\'s Perim — Smoke Test Suite ===');

  // 1. Economy tests
  assert.equal(convertBrlToGold(10), 10, 'R$ 10 deve valer exatamente 10 Gold');
  assert.equal(convertBrlToGold(15), 15, 'R$ 15 deve valer 15 Gold');
  assert.equal(
    convertBrlToGold(100),
    Math.round(15 + 0.35 * (100 - 15)),
    'Faixa R$ 15-150 incorreta'
  );
  const brl1500 = convertBrlToGold(1500);
  assert.ok(
    brl1500 >= 220 && brl1500 <= 450,
    `R$ 1500 deve ficar entre 220 e 450 Gold (obtido: ${brl1500})`
  );
  const brl100000 = convertBrlToGold(100000);
  assert.ok(
    brl100000 <= MYTHIC_RELIC_GOLD_SOFT_CAP,
    `Relíquia deve respeitar teto de 1200 Gold (obtido: ${brl100000})`
  );
  assert.equal(getSellPrice(100), 45, 'Venda deve ser 45%');
  assert.equal(MARKET_FEE_RATE, 0.05, 'Taxa de mercado deve ser 5%');

  // Verify every card's goldPrice matches convertBrlToGold(realBrlRef)
  assert.ok(ALL_CARDS.length >= 85, `Catálogo esperado >= 85 cartas (obtido: ${ALL_CARDS.length})`);
  for (const card of ALL_CARDS) {
    assert.equal(
      card.goldPrice,
      convertBrlToGold(card.realBrlRef),
      `goldPrice dessincronizado na carta ${card.id}`
    );
  }
  console.log(`✔ Economia OK (${ALL_CARDS.length} cartas sincronizadas, R$ 10 -> 10G, teto <= 1200G)`);

  // 2. Top 200 Archetypes & Regions referential integrity
  assert.equal(TOP200_ARCHETYPES.length, 200, 'Devem existir exatamente 200 arquétipos');
  const seenArch = new Set<string>();
  for (const arch of TOP200_ARCHETYPES) {
    assert.ok(!seenArch.has(arch.id), `ID de arquétipo duplicado: ${arch.id}`);
    seenArch.add(arch.id);
    const total = arch.entries.reduce((sum, e) => sum + e.qty, 0);
    assert.ok(total === 40 || total === 60, `Arquétipo ${arch.id} com tamanho inválido: ${total}`);
    for (const entry of arch.entries) {
      assert.ok(CARDS_BY_ID.has(entry.cardId), `Carta inexistente ${entry.cardId} em ${arch.id}`);
    }
    if (arch.regionId) {
      assert.ok(REGIONS_BY_ID.has(arch.regionId), `Região inexistente ${arch.regionId}`);
    }
    if (arch.locationId) {
      assert.ok(LOCATIONS_BY_ID.has(arch.locationId), `Local inexistente ${arch.locationId}`);
    }
    if (arch.gearId) {
      assert.ok(GEARS_BY_ID.has(arch.gearId), `Gear inexistente ${arch.gearId}`);
    }
  }

  assert.equal(ALL_REGIONS.length, 14, 'Devem existir 14 regiões (Hub + 5 Cores + 5 Guildas + 3 Fendas)');
  for (const reg of ALL_REGIONS) {
    assert.ok(LOCATIONS_BY_ID.has(reg.defaultLocationId), `Local inválido na região ${reg.id}`);
    for (const portal of reg.portals) {
      assert.ok(REGIONS_BY_ID.has(portal.targetRegionId), `Portal quebrado: ${portal.id}`);
    }
    for (const npc of reg.npcs) {
      assert.ok(ARCHETYPES_BY_ID.has(npc.archetypeId), `Arquétipo inválido no NPC ${npc.id}`);
      if (npc.bountyGearId) {
        assert.ok(GEARS_BY_ID.has(npc.bountyGearId), `Bounty Gear inválido no NPC ${npc.id}`);
      }
    }
  }
  console.log(
    `✔ Integridade OK (200 arquétipos, ${ALL_REGIONS.length} regiões, ${ALL_LOCATIONS.length} locais, ${ALL_GEARS.length} gears)`
  );

  // 3. Scanner & Risk test
  const sampleScan = rollScan(ALL_CARDS[5], 'FOREST', () => 0.05);
  assert.equal(sampleScan.quality, 'PRISMATIC');
  assert.ok(sampleScan.biomeBonus, 'Scan Prismatic na Floresta deve ter biomeBonus');
  const riskAlert = calculateScanRisk('EXTREME', () => 0.99);
  assert.equal(riskAlert.outcome, 'ALERT');
  console.log('✔ Scanner & Risco OK');

  // 4. Duel Creation, Player Actions, Mugic, Adaptive Rival & Full AI Turn
  const hub = REGIONS_BY_ID.get('reg-nexus-hub');
  assert.ok(hub, 'Hub Nexus deve existir');
  const rivalDef = hub.npcs.find((n) => n.isRival);
  assert.ok(rivalDef, 'Rival Adaptativo deve existir no Nexus');
  const rivalLv3 = resolveAdaptiveRivalNpc(rivalDef, 4);
  assert.ok(rivalLv3.name.includes('Nv.3'), `Rival deveria escalar para Nv.3 (obtido: ${rivalLv3.name})`);

  const playerArch = TOP200_ARCHETYPES[6]; // Burn/Red deck
  const playerCardIds = expandDeckEntries(playerArch.entries);
  const location = LOCATIONS_BY_ID.get('loc-magma-peaks') ?? null;

  let duel = createInitialDuelState({
    playerDeckCardIds: playerCardIds,
    opponentNpc: rivalLv3,
    activeLocation: location,
    playerGearId: 'gear-mugic-conduit',
    rng: () => 0.42,
  });

  assert.equal(duel.players.PLAYER.hand.length, 7);
  assert.equal(duel.players.AI.hand.length, 7);
  assert.equal(duel.players.PLAYER.mugicCharges, 3, 'Condutor de Mugic deve dar 3 cargas iniciais');

  // Test Turn-1 Mulligan
  const afterMulligan = performOpeningMulligan(duel, () => 0.17);
  assert.equal(afterMulligan.players.PLAYER.hand.length, 7, 'Mulligan deve manter 7 cartas');
  duel = afterMulligan;

  // Play a land if present & test Auto-Tap mana
  const landInHand = duel.players.PLAYER.hand.find(
    (id) => CARDS_BY_ID.get(id.split('#')[0])?.type === 'LAND'
  );
  if (landInHand) {
    duel = playLand(duel, 'PLAYER', landInHand);
    assert.equal(duel.players.PLAYER.landsPlayedThisTurn, 1);
    duel = tapAllManaSources(duel, 'PLAYER');
    assert.equal(duel.players.PLAYER.battlefield[0].tapped, true);
  }
  void tapLandForMana;

  // Feats and titles
  assert.equal(PERIM_QUESTS.length, 8, 'Devem existir 8 missões de Perim');
  const none = { totalScans: 0, prismaticScans: 0, totalDuelWins: 0, rivalWins: 0, unlockedRegionsCount: 0, decksCount: 0, ownedGearCount: 0 };
  const firstWin = PERIM_QUESTS.find((q) => q.id === 'quest-first-win')!;
  assert.equal(isQuestDone(firstWin, none, []), false);
  assert.equal(isQuestDone(firstWin, { ...none, totalDuelWins: 1 }, []), true, 'O feito conta sozinho ao vencer');
  assert.equal(isQuestDone(firstWin, none, ['quest-first-win']), true, 'O que já foi resgatado continua feito');
  assert.equal(getBestTitle(0, 0), FIRST_TITLE);
  assert.equal(getBestTitle(10, 0), 'Mestre do Combate');
  assert.equal(getBestTitle(0, 2500), 'Campeão Mítico', 'Título ganho com XP em saves antigos é mantido');
  console.log(`✔ Feitos e títulos OK (${PERIM_QUESTS.length} feitos)`);

  // Test Mugic PING on AI face
  duel = spendMugic(duel, 'PLAYER', 'PING');
  assert.equal(duel.players.AI.life, 18, 'Mugic PING deve causar 2 de dano');
  assert.equal(duel.players.PLAYER.mugicCharges, 2);

  // Advance phase & pass turn to AI, then run decideAiTurn
  duel = advancePhase(duel);
  duel = passTurn(duel);
  assert.equal(duel.activePlayer, 'AI');

  const afterAiTurn = decideAiTurn(duel);
  assert.equal(afterAiTurn.activePlayer, 'PLAYER', 'Após decideAiTurn, o turno deve voltar ao PLAYER');
  assert.equal(afterAiTurn.turn, 2, 'Turno deve ter avançado para 2');
  assert.ok(afterAiTurn.log.length > duel.log.length, 'IA deve registrar ações no log');

  console.log(
    `✔ Duelo & IA OK (Turno ${afterAiTurn.turn}, HP Você=${afterAiTurn.players.PLAYER.life} vs ${rivalLv3.name}=${afterAiTurn.players.AI.life}, eventos no log=${afterAiTurn.log.length})`
  );

  // 5. Multi-turn stress test across all 4 AI profiles & 4 Location global rules
  const stressProfiles: Array<{
    profile: 'AGGRO' | 'CONTROL' | 'RAMP' | 'COMBO';
    locId: string;
    archIdx: number;
  }> = [
    { profile: 'AGGRO', locId: 'loc-magma-peaks', archIdx: 6 },
    { profile: 'CONTROL', locId: 'loc-sky-citadel', archIdx: 10 },
    { profile: 'RAMP', locId: 'loc-ancient-forest', archIdx: 8 },
    { profile: 'COMBO', locId: 'loc-shadow-swamp', archIdx: 15 },
  ];

  for (const cfg of stressProfiles) {
    const arch = TOP200_ARCHETYPES[cfg.archIdx];
    const loc = LOCATIONS_BY_ID.get(cfg.locId) ?? null;
    let sim = createInitialDuelState({
      playerDeckCardIds: expandDeckEntries(TOP200_ARCHETYPES[0].entries),
      opponentNpc: {
        id: `sim-${cfg.profile.toLowerCase()}`,
        name: `Sim ${cfg.profile}`,
        title: 'Stress Tester',
        deckId: arch.id,
        aiProfile: cfg.profile,
        rewardGold: 50,
      },
      activeLocation: loc,
      playerGearId: 'gear-perim-blade',
      rng: () => 0.37,
    });

    for (let turnStep = 0; turnStep < 5 && !sim.winner; turnStep += 1) {
      // Player plays a land if available and passes to AI
      const pLand = sim.players.PLAYER.hand.find(
        (id) => CARDS_BY_ID.get(id.split('#')[0])?.type === 'LAND'
      );
      if (pLand) sim = playLand(sim, 'PLAYER', pLand);
      sim = tapAllManaSources(sim, 'PLAYER');
      sim = passTurn(sim);
      if (!sim.winner) {
        sim = decideAiTurn(sim);
      }
      // Check mana pool invariants never go negative
      for (const color of ['W', 'U', 'B', 'R', 'G', 'C'] as const) {
        assert.ok(sim.players.PLAYER.manaPool[color] >= 0);
        assert.ok(sim.players.AI.manaPool[color] >= 0);
      }
    }
    assert.ok(sim.turn >= 2, `Simulação ${cfg.profile} deve avançar turnos`);
  }
  console.log('✔ Stress Test Multi-Turno OK (4 perfis de IA × 4 Locais × 5 turnos)');

  // 6. Tournament Cups & Activated Permanent Abilities
  const cupErrors = validateCupsIntegrity();
  assert.deepEqual(cupErrors, [], `Erros na Copa de Perim: ${cupErrors.join('; ')}`);
  assert.equal(PERIM_CUPS.length, 3, 'Devem existir 3 Copas de Perim');

  let abilityDuel = createInitialDuelState({
    playerDeckCardIds: ['mountain', 'shivan-dragon'],
    opponentNpc: rivalLv3,
    activeLocation: location,
    rng: () => 0.25,
  });
  // Place Shivan Dragon + 1 Red mana to test Firebreathing {R}: +1/+0
  abilityDuel = {
    ...abilityDuel,
    players: {
      ...abilityDuel.players,
      PLAYER: {
        ...abilityDuel.players.PLAYER,
        manaPool: { ...abilityDuel.players.PLAYER.manaPool, R: 1 },
        battlefield: [
          {
            instanceId: 'test_shivan_1',
            cardId: 'shivan-dragon',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
          },
        ],
      },
    },
  };
  const checkAct = canActivatePermanentAbility(
    abilityDuel,
    'PLAYER',
    abilityDuel.players.PLAYER.battlefield[0]
  );
  assert.equal(checkAct.canActivate, true, 'Shivan Dragon com {R} deve poder ativar habilidade');
  abilityDuel = activatePermanentAbility(abilityDuel, 'PLAYER', 'test_shivan_1');
  assert.equal(abilityDuel.players.PLAYER.manaPool.R, 0);
  assert.equal(abilityDuel.players.PLAYER.battlefield[0].tempPowerMod, 1);
  console.log('✔ Copas de Perim (3 torneios × 3 rodadas) & Habilidades Ativas OK');

  // 7. Multiplayer Arena Engine: 1v1, 2v2, 1v1v1v1 + Difficulty 1★–5★ & Secret 6★ Eclipse Omega
  for (const fmt of ['1V1', '2V2', 'FFA4'] as const) {
    const diff = fmt === 'FFA4' ? 6 : fmt === '2V2' ? 5 : 3;
    let mState = createArenaDuel({
      format: fmt,
      difficulty: diff,
      playerDeckCardIds: expandDeckEntries(TOP200_ARCHETYPES[6].entries),
      primaryOpponent: rivalLv3,
      activeLocation: location,
      playerGearId: 'gear-mugic-conduit',
      rng: () => 0.31,
    });

    const expectedSeats = fmt === '1V1' ? 2 : 4;
    assert.equal(mState.seatOrder.length, expectedSeats, `${fmt} deve ter ${expectedSeats} jogadores`);

    if (diff === 6) {
      // Official rules: the hardest rival plays better, but sits down with nothing extra.
      const omega = mState.seats.AI_1;
      assert.equal(omega.life, mState.seats.PLAYER.life, '6★ começa com a mesma vida do jogador');
      assert.equal(omega.creatureAuraBonus, 0, '6★ não ganha bônus nas criaturas');
      assert.equal(omega.extraDrawPerTurn, 0, '6★ não compra cartas a mais');
      assert.equal(omega.battlefield.length, 0, '6★ começa sem nada em campo');
    }

    // Play 1 land, auto-tap, pass to AI seats (Ally + Enemies) and cycle back to PLAYER
    const land = mState.seats.PLAYER.hand.find(
      (id) => CARDS_BY_ID.get(id.split('#')[0])?.type === 'LAND'
    );
    if (land) mState = arenaPlayLand(mState, 'PLAYER', land);
    mState = arenaAutoTapAll(mState, 'PLAYER');
    mState = arenaPassTurn(mState);
    mState = arenaAdvanceUntilPlayerTurn(mState);
    assert.ok(
      mState.winnerTeam !== null || mState.activeSeatId === 'PLAYER',
      `${fmt} deve completar rotação dos turnos de IA e retornar ao PLAYER`
    );
  }

  // Test Commander Zone (COM) casting, Commander Tax (+2), Exile & 40 HP EDH mode
  let edh = createArenaDuel({
    format: 'FFA4',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerCommanderId: 'goblin-guide',
    playerDeckCardIds: ['mountain', 'goblin-guide', 'lightning-bolt'],
    primaryOpponent: rivalLv3,
    activeLocation: location,
    rng: () => 0.2,
  });
  assert.equal(edh.seats.PLAYER.life, 40, 'Modo Commander deve iniciar com 40 HP');
  assert.equal(edh.seats.PLAYER.commanderCardId, 'goblin-guide');
  assert.equal(edh.seats.PLAYER.commanderInZone, true);
  assert.ok(Array.isArray(edh.seats.PLAYER.exile), 'Zona de Exílio deve existir');

  // Give {R} and cast Goblin Guide directly from Command Zone (COM)
  edh = {
    ...edh,
    seats: {
      ...edh.seats,
      PLAYER: {
        ...edh.seats.PLAYER,
        manaPool: { ...edh.seats.PLAYER.manaPool, R: 1 },
      },
    },
  };
  assert.equal(arenaCanCastCommander(edh, 'PLAYER'), true);
  edh = arenaCastCommander(edh, 'PLAYER');
  assert.equal(edh.seats.PLAYER.commanderInZone, false);
  assert.equal(edh.seats.PLAYER.commanderTax, 2, 'Taxa de Comandante deve subir para +2');

  assert.equal(Object.keys(DIFFICULTY_CONFIGS).length, 6, 'Devem existir 6 níveis de dificuldade (1★-6★)');
  console.log('✔ Arena Multiplayer (1v1, 2v2, 1v1v1v1), 40 HP EDH, Zona COM & Exílio OK');

  // 8. War of the Spark Story Campaign, Coin Flip, Counters & Automatic Triggers
  assert.equal(WAR_OF_THE_SPARK_CHAPTERS.length, 7, 'Guerra da Centelha deve ter 7 capítulos');
  for (const ch of WAR_OF_THE_SPARK_CHAPTERS) {
    assert.ok(CARDS_BY_ID.has(ch.rewardCardId), `Carta recompensa ausente: ${ch.rewardCardId}`);
    const chars = ch.ally ? [ch.ally, ...ch.opponents] : ch.opponents;
    for (const char of chars) {
      assert.ok(CARDS_BY_ID.has(char.commanderCardId), `Comandante ausente: ${char.commanderCardId}`);
      for (const cid of char.deckCardIds) {
        assert.ok(CARDS_BY_ID.has(cid), `Carta de deck de história ausente: ${cid}`);
      }
    }
  }

  let storyMatch = createStoryArenaDuel({
    chapter: WAR_OF_THE_SPARK_CHAPTERS[4], // Cap 5: 2v2 with Gideon Ally!
    playerDeckCardIds: ['plains', 'plains', 'plains', 'gideon-blackblade', 'lightning-bolt'],
    playerCommanderId: 'gideon-blackblade',
    requireCoinFlip: true,
    rng: () => 0.1, // Forces CARA
  });
  assert.equal(storyMatch.coinFlip.status, 'PENDING', 'Duelo deve iniciar aguardando Cara ou Coroa');
  storyMatch = arenaFlipCoin(storyMatch, 'CARA', () => 0.1);
  assert.equal(storyMatch.coinFlip.status, 'CHOOSE_ORDER', 'Vencedor do Cara ou Coroa escolhe ordem');
  storyMatch = arenaChooseStartingOrder(storyMatch, true);
  assert.equal(storyMatch.coinFlip.status, 'DONE');
  assert.equal(storyMatch.activeSeatId, 'PLAYER');

  // Cast Gideon Blackblade from the hand: official rules bring 4 loyalty and no command zone
  storyMatch = {
    ...storyMatch,
    seats: {
      ...storyMatch.seats,
      PLAYER: {
        ...storyMatch.seats.PLAYER,
        hand: ['gideon-blackblade#story'],
        manaPool: { ...storyMatch.seats.PLAYER.manaPool, W: 3 },
      },
    },
  };
  assert.equal(storyMatch.seats.PLAYER.commanderInZone, false, 'História não usa zona de comando');
  storyMatch = arenaCastSpell(storyMatch, 'PLAYER', 'gideon-blackblade#story');
  const gideonPerm = storyMatch.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'gideon-blackblade'
  );
  assert.ok(gideonPerm, 'Gideon deve entrar no campo de batalha');
  assert.equal(gideonPerm.counters.shield, 0, 'Gideon oficial entra sem marcador de Escudo');
  assert.equal(gideonPerm.counters.loyalty, 4, 'Gideon deve entrar com 4 marcadores de Lealdade');
  assert.ok(storyMatch.recentTriggers.length >= 1, 'Trigger ETB automático deve ser registrado');

  // A shield counter (a real Magic counter) replaces one destruction; Gideon himself is indestructible on his turn.
  storyMatch.seats.PLAYER.battlefield.push({
    ...gideonPerm,
    instanceId: 'lions_shield',
    cardId: 'savannah-lions',
    counters: { ...gideonPerm.counters, shield: 1, loyalty: 0 },
  });
  storyMatch = {
    ...storyMatch,
    seats: {
      ...storyMatch.seats,
      AI_1: {
        ...storyMatch.seats.AI_1,
        manaPool: { ...storyMatch.seats.AI_1.manaPool, B: 1 },
        hand: ['fatal-push#test1'],
      },
    },
  };
  storyMatch = arenaCastSpell(storyMatch, 'AI_1', 'fatal-push#test1', {
    seatId: 'PLAYER',
    permanentId: 'lions_shield',
  });
  const shielded = storyMatch.seats.PLAYER.battlefield.find(
    (p) => p.instanceId === 'lions_shield'
  );
  assert.ok(shielded, 'Marcador de Escudo deve salvar a criatura da destruição');
  assert.equal(shielded.counters.shield, 0, 'Marcador de Escudo deve ser consumido');

  console.log('✔ Campanha Guerra da Centelha (7 Capítulos), Cara ou Coroa, Marcadores & Triggers Automáticos OK');

  // 9. Era I: Antiquities (1994) Campaign Integrity, Chronological Ordering, Dialogues & Lore
  assert.equal(ANTIQUITIES_CHAPTERS.length, 6, 'Antiquities (1994) deve ter exatamente 6 capítulos');
  assert.equal(STORY_EXPANSIONS[0].id, 'exp-antiquities-1994', 'Antiquities (eraOrder 1) deve vir antes de War of the Spark');
  assert.ok(
    STORY_EXPANSIONS[0].eraOrder < STORY_EXPANSIONS[1].eraOrder,
    'Expansões de história devem estar ordenadas cronologicamente por eraOrder'
  );
  assert.ok(STORY_TIMELINE_INDEX.length >= 6, 'STORY_TIMELINE_INDEX deve cobrir as eras cronológicas 1993–2026');

  const allCampaignChapters = [...ANTIQUITIES_CHAPTERS, ...WAR_OF_THE_SPARK_CHAPTERS];
  assert.equal(allCampaignChapters.length, 13, 'Devem existir 13 capítulos totais (6 Antiquities + 7 War of the Spark)');

  for (const ch of allCampaignChapters) {
    assert.ok(STORY_CHAPTERS_BY_ID.has(ch.id), `Capítulo ausente em STORY_CHAPTERS_BY_ID: ${ch.id}`);
    assert.ok(LOCATIONS_BY_ID.has(ch.locationId), `Local inválido no capítulo ${ch.id}: ${ch.locationId}`);
    assert.ok(CARDS_BY_ID.has(ch.rewardCardId), `Carta recompensa ausente em ${ch.id}: ${ch.rewardCardId}`);
    assert.ok(
      typeof ch.loreSummary === 'string' && ch.loreSummary.trim().length > 20,
      `Capítulo ${ch.id} deve conter loreSummary explicativo`
    );
    assert.ok(
      Array.isArray(ch.preDuelDialogue) && ch.preDuelDialogue.length >= 2,
      `Capítulo ${ch.id} deve conter preDuelDialogue`
    );
    assert.ok(
      Array.isArray(ch.postDuelDialogue) && ch.postDuelDialogue.length >= 1,
      `Capítulo ${ch.id} deve conter postDuelDialogue`
    );

    const chars = ch.ally ? [ch.ally, ...ch.opponents] : ch.opponents;
    for (const char of chars) {
      assert.ok(CARDS_BY_ID.has(char.commanderCardId), `Comandante ausente em ${ch.id}: ${char.commanderCardId}`);
      for (const cid of char.deckCardIds) {
        assert.ok(CARDS_BY_ID.has(cid), `Carta quebrada em ${ch.id} (${char.id}): ${cid}`);
      }
    }
  }

  // Verify Antiquities Cap 3 (2v2 with Urza Ally vs Mishra & Ashnod) launches cleanly
  const antCh3 = createStoryArenaDuel({
    chapter: ANTIQUITIES_CHAPTERS[2],
    playerDeckCardIds: ['island', 'plains', 'sol-ring', 'counterspell', 'serra-angel'],
    requireCoinFlip: false,
    rng: () => 0.25,
  });
  assert.equal(antCh3.format, '2V2');
  assert.equal(antCh3.seatOrder.length, 4);
  console.log('✔ Era I Antiquities (6 Capítulos, 1994) + War of the Spark (7 Capítulos, 2019), Diálogos & Lore OK');

  // 10. Arena Automation: Smart Auto-Tap (Mixed Colors + Commander Tax), CombatEvent Queue (Shield + CMD) & Auto-Pass Loop Safety
  let autoMatch = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerCommanderId: 'gideon-blackblade',
    playerDeckCardIds: ['plains', 'mountain', 'island', 'lightning-bolt', 'counterspell'],
    primaryOpponent: rivalLv3,
    activeLocation: location,
    rng: () => 0.25,
  });
  autoMatch = {
    ...autoMatch,
    seats: {
      ...autoMatch.seats,
      PLAYER: {
        ...autoMatch.seats.PLAYER,
        commanderInZone: true,
        commanderTax: 2, // {1}{W}{W} + {2} tax = 3 generic + 2 white
        hand: ['counterspell#h1'], // Needs {U}{U} -> Islands should be preserved!
        battlefield: [
          { instanceId: 'sm_p1', cardId: 'plains', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
          { instanceId: 'sm_p2', cardId: 'plains', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
          { instanceId: 'sm_sr', cardId: 'sol-ring', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
          { instanceId: 'sm_m1', cardId: 'mountain', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
          { instanceId: 'sm_i1', cardId: 'island', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
          { instanceId: 'sm_i2', cardId: 'island', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0, counters: emptyCounters() },
        ],
      },
    },
  };

  const cmdCard = CARDS_BY_ID.get('gideon-blackblade')!;
  const cmdPlan = planSmartAutoTap(autoMatch, 'PLAYER', cmdCard, { extraGeneric: 2 });
  assert.equal(cmdPlan.canAfford, true, 'Smart Auto-Tap deve pagar Comandante com Taxa +2');
  assert.ok(
    !cmdPlan.tapPermanentIds.includes('sm_i1') && !cmdPlan.tapPermanentIds.includes('sm_i2'),
    'Smart Auto-Tap deve preservar Ilhas para Counterspell na mão ao pagar Taxa de Comandante'
  );
  autoMatch = arenaCastCommanderSmart(autoMatch, 'PLAYER');
  assert.equal(autoMatch.seats.PLAYER.commanderInZone, false);
  assert.equal(autoMatch.seats.PLAYER.commanderTax, 4);
  // The commander is a spell: it waits on the stack before it enters.
  autoMatch = arenaResolveTopOfStack(autoMatch);

  // CombatEvent queue with Shield absorbing lethal damage + Commander Damage + previewCombatOutcome
  let fxDuel: ArenaDuelState = {
    ...autoMatch,
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...autoMatch.seats,
      PLAYER: {
        ...autoMatch.seats.PLAYER,
        battlefield: autoMatch.seats.PLAYER.battlefield.map((p) =>
          p.cardId === 'gideon-blackblade'
            ? { ...p, summoningSickness: false }
            : p
        ),
      },
      AI_1: {
        ...autoMatch.seats.AI_1,
        battlefield: [
          {
            instanceId: 'ai_bontu_blk',
            cardId: 'god-eternal-bontu',
            controller: 'AI_1',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
        ],
      },
    },
  };
  const gideonOnBoard = fxDuel.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'gideon-blackblade'
  )!;
  const outcomeMap = previewCombatOutcome(
    fxDuel,
    [gideonOnBoard.instanceId],
    'AI_1',
    [{ attackerId: gideonOnBoard.instanceId, blockerId: 'ai_bontu_blk' }]
  );
  assert.equal(
    outcomeMap[gideonOnBoard.instanceId]?.outcome,
    'SURVIVES',
    'previewCombatOutcome deve indicar SURVIVES para Gideon indestrutível'
  );

  fxDuel = arenaDeclareAttackers(fxDuel, [gideonOnBoard.instanceId], 'AI_1');
  fxDuel = arenaAssignBlockers(fxDuel, [
    { attackerId: gideonOnBoard.instanceId, blockerId: 'ai_bontu_blk' },
  ]);
  fxDuel = arenaResolveCombat(fxDuel);
  assert.ok(
    fxDuel.seats.PLAYER.battlefield.some((p) => p.instanceId === gideonOnBoard.instanceId),
    'Gideon é indestrutível no próprio turno e sobrevive ao combate'
  );

  // Unblocked Commander attack -> CMD_DAMAGE event
  fxDuel = {
    ...fxDuel,
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...fxDuel.seats,
      PLAYER: {
        ...fxDuel.seats.PLAYER,
        battlefield: fxDuel.seats.PLAYER.battlefield.map((p) => ({
          ...p,
          tapped: false,
        })),
      },
      AI_1: { ...fxDuel.seats.AI_1, battlefield: [] },
    },
  };
  fxDuel = arenaDeclareAttackers(fxDuel, [gideonOnBoard.instanceId], 'AI_1');
  fxDuel = arenaAssignBlockers(fxDuel, []);
  fxDuel = arenaResolveCombat(fxDuel);
  assert.ok(
    fxDuel.eventQueue.some((e) => e.type === 'CMD_DAMAGE'),
    'Fila CombatEvent deve emitir CMD_DAMAGE em dano de Comandante'
  );

  // Auto-Pass loop safety + lethal attack interruption
  const emptyAuto = {
    ...autoMatch,
    seats: {
      ...autoMatch.seats,
      PLAYER: {
        ...autoMatch.seats.PLAYER,
        hand: [],
        battlefield: [],
        commanderInZone: false,
      },
    },
  };
  const startAutoMs = Date.now();
  const afterAutoPass = arenaSmartAutoStep(emptyAuto, {
    ...DEFAULT_AUTOMATION_PREFS,
    autoPassTurn: true,
    holdPriority: false,
  });
  assert.ok(Date.now() - startAutoMs < 1000, 'Auto-Pass nunca deve entrar em loop infinito');
  assert.ok(afterAutoPass.turn >= 2 || afterAutoPass.winnerTeam !== null);

  // Lethal incoming attack detection interrupts Auto-Pass
  const lethalCheckState = {
    ...autoMatch,
    activeSeatId: 'AI_1' as const,
    phase: 'COMBAT_DECLARE_BLOCKERS' as const,
    combat: {
      defenderSeatId: 'PLAYER' as const,
      attackers: ['lethal_dragon'],
      blockers: [],
    },
    seats: {
      ...autoMatch.seats,
      PLAYER: { ...autoMatch.seats.PLAYER, life: 5 },
      AI_1: {
        ...autoMatch.seats.AI_1,
        battlefield: [
          {
            instanceId: 'lethal_dragon',
            cardId: 'shivan-dragon', // 5/5 -> lethal vs 5 HP!
            controller: 'AI_1' as const,
            tapped: true,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
        ],
      },
    },
  };
  assert.equal(
    isIncomingAttackLethal(lethalCheckState),
    true,
    'Ataque letal do oponente deve ser detectado para interromper Auto-Pass'
  );
  console.log('✔ Automação MTG Arena (Smart Auto-Tap + Taxa COM, CombatEvent Escudo/CMD & Auto-Pass Seguro) OK');
  console.log('=== TODOS OS SMOKE TESTS PASSARAM ===');
}

runSmokeTests();
