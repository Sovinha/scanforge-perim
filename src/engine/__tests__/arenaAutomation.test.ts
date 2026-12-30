import assert from 'node:assert/strict';
import {
  DEFAULT_AUTOMATION_PREFS,
  arenaCanAffordWithAutoTap,
  arenaCastCommanderSmart,
  arenaCastSpellSmart,
  arenaExecuteSingleAiStep,
  arenaPushSpellToStackSmart,
  arenaSmartAutoStep,
  getEventDurationMs,
  hasUsefulPlayerAction,
  planSmartAutoTap,
  playerHasInstantResponse,
  playerHasLegalBlocker,
  previewCombatMatchups,
  type AiTurnStage,
} from '../arenaAutomation';
import {
  arenaAssignBlockers,
  arenaCanBlock,
  arenaChooseStartingOrder,
  arenaDeclareAttackers,
  arenaFlipCoin,
  arenaPassTurn,
  arenaPlayerKeepHand,
  arenaPlayerTakeLondonMulligan,
  arenaPushSpellToStack,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  checkArenaWinner,
  createArenaDuel,
  emptyCounters,
  getCardsToBottomForMulligan,
  type ArenaDuelState,
} from '../arenaDuel';
import { CARDS_BY_ID, LOCATIONS_BY_ID, SEED_NPCS } from '../catalog';

function runArenaAutomationTests(): void {
  console.log('=== ScanForge Arena Automation & Combat FX Test Suite ===');

  const baseNpc = SEED_NPCS[0];
  const loc = LOCATIONS_BY_ID.get('loc-ancient-forest') ?? null;

  // ---------------------------------------------------------------------------
  // 1. Smart Auto-Tap with Mixed Colors, Preserving Hand Colors & Never Auto-Sacrificing Lotus
  // ---------------------------------------------------------------------------
  let tapState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerCommanderId: 'gideon-blackblade',
    playerDeckCardIds: ['island', 'mountain', 'forest', 'plains', 'lightning-bolt'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
    rng: () => 0.25,
  });

  // Hand has: 1) {1}{R} Thunder Hammer Strike (needs 1R + 1 generic) AND 2) {U}{U} Counterspell (needs 2 Blue)
  // Battlefield has: 2 Islands, 1 Mountain, 1 Forest, 1 Black Lotus
  tapState = {
    ...tapState,
    seats: {
      ...tapState.seats,
      PLAYER: {
        ...tapState.seats.PLAYER,
        hand: ['thunder-hammer-strike#h1', 'counterspell#h2'],
        battlefield: [
          {
            instanceId: 'land_u1',
            cardId: 'island',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'land_u2',
            cardId: 'island',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'land_r1',
            cardId: 'mountain',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'land_g1',
            cardId: 'forest',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'art_lotus',
            cardId: 'black-lotus-relic',
            controller: 'PLAYER',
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

  const hammerCard = CARDS_BY_ID.get('thunder-hammer-strike')!;
  const plan = planSmartAutoTap(tapState, 'PLAYER', hammerCard, {
    excludeHandInstanceId: 'thunder-hammer-strike#h1',
  });
  assert.equal(plan.canAfford, true, 'Deve conseguir pagar {1}{R} via Smart Auto-Tap');
  assert.equal(plan.tapPermanentIds.length, 2, 'Deve virar exatamente 2 terrenos');
  assert.ok(plan.tapPermanentIds.includes('land_r1'), 'Deve virar a Montanha para {R}');
  assert.ok(
    plan.tapPermanentIds.includes('land_g1'),
    'Deve preferir virar a Floresta (inútil para a mão) preservando as 2 Ilhas para Counterspell!'
  );
  assert.ok(
    !plan.tapPermanentIds.includes('art_lotus'),
    'Smart Auto-Tap NUNCA deve sacrificar Black Lotus automaticamente'
  );

  // Execute 1-click Smart Cast and verify both Islands stay untapped!
  const afterSmartCast = arenaCastSpellSmart(
    tapState,
    'PLAYER',
    'thunder-hammer-strike#h1',
    { seatId: 'AI_1' }
  );
  const untappedIslands = afterSmartCast.seats.PLAYER.battlefield.filter(
    (p) => p.cardId === 'island' && !p.tapped
  );
  assert.equal(untappedIslands.length, 2, 'As 2 Ilhas devem continuar desviradas para Counterspell');
  assert.ok(
    afterSmartCast.eventQueue.some((e) => e.type === 'TAP_LAND'),
    'Fila de eventos deve registrar TAP_LAND'
  );
  assert.ok(
    afterSmartCast.eventQueue.some((e) => e.type === 'LIFE_CHANGE'),
    'Fila de eventos deve registrar LIFE_CHANGE ao causar dano'
  );

  // Smart Commander Cast with Commander Tax (+2 generic -> needs {3}{W}{W} = 5 mana)
  let cmdState: ArenaDuelState = {
    ...tapState,
    seats: {
      ...tapState.seats,
      PLAYER: {
        ...tapState.seats.PLAYER,
        commanderCardId: 'gideon-blackblade',
        commanderInZone: true,
        commanderTax: 2,
        battlefield: [
          ...['w1', 'w2', 'w3'].map((id) => ({
            instanceId: `p_${id}`,
            cardId: 'plains',
            controller: 'PLAYER' as const,
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          })),
          {
            instanceId: 'p_sol',
            cardId: 'sol-ring',
            controller: 'PLAYER' as const,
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
  const gideonDef = CARDS_BY_ID.get('gideon-blackblade')!;
  assert.equal(
    arenaCanAffordWithAutoTap(cmdState, 'PLAYER', gideonDef, { extraGeneric: 2 }),
    true,
    'Smart Auto-Tap deve pagar Comandante +2 taxa usando Sol Ring + Planícies'
  );
  cmdState = arenaCastCommanderSmart(cmdState, 'PLAYER');
  assert.equal(cmdState.seats.PLAYER.commanderInZone, false);
  assert.equal(cmdState.seats.PLAYER.commanderTax, 4);
  assert.ok(
    cmdState.eventQueue.some((e) => e.type === 'SUMMON_COMMANDER'),
    'Evento SUMMON_COMMANDER deve ser emitido'
  );
  console.log('✔ Smart Auto-Tap (cores mistas, preservação de mão, taxa de Comandante & Lotus seguro) OK');

  // ---------------------------------------------------------------------------
  // 2. Combat Event Queue: First Strike -> Normal, Shield Counter Absorb & Commander Damage
  // ---------------------------------------------------------------------------
  // The shield belongs to the old Perim rules, where a planeswalker fights as a creature.
  let combatState = createArenaDuel({
    rulesMode: 'SCANFORGE_HYBRID',
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerCommanderId: 'gideon-blackblade',
    playerDeckCardIds: ['plains', 'gideon-blackblade', 'vanguard-shield-captain'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
    rng: () => 0.3,
  });

  combatState = {
    ...combatState,
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...combatState.seats,
      PLAYER: {
        ...combatState.seats.PLAYER,
        commanderInZone: false,
        battlefield: [
          {
            instanceId: 'atk_fs',
            cardId: 'vanguard-shield-captain', // 3/4 First Strike, Vigilance
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'atk_cmd',
            cardId: 'gideon-blackblade', // 4/4 Commander with Shield counter!
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: { ...emptyCounters(), shield: 1, loyalty: 4 },
            isCommander: true,
          },
        ],
      },
      AI_1: {
        ...combatState.seats.AI_1,
        battlefield: [
          {
            instanceId: 'blk_deathtouch',
            cardId: 'god-eternal-bontu', // 5/6 Deathtouch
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

  // Preview matchup before resolving: Gideon blocked by Bontu should show SHIELD_SAVED!
  const previews = previewCombatMatchups(
    combatState,
    ['atk_fs', 'atk_cmd'],
    'AI_1',
    [{ attackerId: 'atk_cmd', blockerId: 'blk_deathtouch' }]
  );
  const gideonPreview = previews.find((p) => p.attackerId === 'atk_cmd');
  assert.equal(
    gideonPreview?.outcome,
    'SHIELD_SAVED',
    'Preview de combate deve detectar que Escudo salva Gideon contra Bontu'
  );

  // Declare attackers -> AI blocks Gideon with Bontu -> First Strike hits face -> Shield saves Gideon!
  combatState = arenaDeclareAttackers(combatState, ['atk_fs', 'atk_cmd'], 'AI_1');
  combatState = arenaAssignBlockers(combatState, [
    { attackerId: 'atk_cmd', blockerId: 'blk_deathtouch' },
  ]);
  combatState = arenaResolveCombat(combatState);

  const fsEvent = combatState.eventQueue.find(
    (e) => e.type === 'STRIKE_DAMAGE' && e.phaseStep === 'FIRST_STRIKE'
  );
  const shieldEvent = combatState.eventQueue.find(
    (e) => e.type === 'SHIELD_ABSORB'
  );
  assert.ok(fsEvent, 'Evento STRIKE_DAMAGE com phaseStep FIRST_STRIKE deve existir');
  assert.ok(shieldEvent, 'Evento SHIELD_ABSORB deve disparar ao salvar Gideon');
  assert.ok(
    combatState.seats.PLAYER.battlefield.some((p) => p.instanceId === 'atk_cmd'),
    'Gideon deve sobreviver em campo após absorver dano letal com Escudo'
  );

  // Now unblocked Commander attack -> CMD_DAMAGE event + tracking
  combatState = {
    ...combatState,
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...combatState.seats,
      // Gideon não tem vigilância: desvira para atacar de novo.
      PLAYER: { ...combatState.seats.PLAYER, battlefield: combatState.seats.PLAYER.battlefield.map((p) => ({ ...p, tapped: false })) },
      AI_1: { ...combatState.seats.AI_1, battlefield: [] },
    },
  };
  combatState = arenaDeclareAttackers(combatState, ['atk_cmd'], 'AI_1');
  combatState = arenaAssignBlockers(combatState, []);
  combatState = arenaResolveCombat(combatState);

  assert.ok(
    combatState.eventQueue.some((e) => e.type === 'CMD_DAMAGE'),
    'Evento CMD_DAMAGE deve ser emitido quando Comandante causa dano de combate'
  );
  assert.ok(
    (combatState.seats.AI_1.commanderDamageTaken.PLAYER ?? 0) >= 4,
    'Dano de Comandante deve ser contabilizado no defensor'
  );
  assert.ok(
    combatState.highlights.damageDealtByPlayer >= 7,
    'Highlights devem contabilizar dano total causado pelo jogador'
  );
  console.log('✔ Fila de Eventos em Combate (Iniciativa -> Normal, Escudo & Dano de Comandante) OK');

  // ---------------------------------------------------------------------------
  // 3. Auto-Pass / Smart Priority: No Infinite Loops + Hold Priority Respected
  // ---------------------------------------------------------------------------
  let emptyPlayerState = createArenaDuel({
    format: 'FFA4',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerDeckCardIds: ['mountain', 'lightning-bolt'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
    rng: () => 0.4,
  });

  // Empty hand, empty board, Commander uncastable
  emptyPlayerState = {
    ...emptyPlayerState,
    seats: {
      ...emptyPlayerState.seats,
      PLAYER: {
        ...emptyPlayerState.seats.PLAYER,
        hand: [],
        battlefield: [],
        commanderInZone: false,
      },
    },
  };

  assert.equal(
    hasUsefulPlayerAction(emptyPlayerState),
    false,
    'Jogador sem cartas nem permanentes não tem ações úteis'
  );

  // With holdPriority = true, arenaSmartAutoStep MUST NOT advance or pass!
  const held = arenaSmartAutoStep(emptyPlayerState, {
    ...DEFAULT_AUTOMATION_PREFS,
    autoPassTurn: true,
    holdPriority: true,
  });
  assert.equal(held.turn, emptyPlayerState.turn, 'Segurar Prioridade deve impedir Auto-Pass');

  // With autoPassTurn = true and holdPriority = false, advances cleanly by 1 rotation without looping infinitely!
  const t0 = Date.now();
  const autoPassed = arenaSmartAutoStep(emptyPlayerState, {
    ...DEFAULT_AUTOMATION_PREFS,
    autoPassTurn: true,
    holdPriority: false,
  });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 1000, 'Auto-Pass deve terminar instantaneamente sem loop infinito');
  assert.ok(
    autoPassed.turn >= 2 || autoPassed.winnerTeam !== null,
    'Auto-Pass deve avançar 1 rotação completa com segurança'
  );

  // Animation speed scaling check (0.75x > 1x > 1.5x > TURBO)
  const sampleEv = combatState.eventQueue[0];
  assert.ok(
    getEventDurationMs(sampleEv, 'TURBO') < getEventDurationMs(sampleEv, '1.5x') &&
      getEventDurationMs(sampleEv, '1.5x') < getEventDurationMs(sampleEv, '1x') &&
      getEventDurationMs(sampleEv, '1x') < getEventDurationMs(sampleEv, '0.75x'),
    'Velocidade Turbo < 1.5x < 1x < 0.75x deve escalar durações corretamente'
  );

  // Step-by-step Paced AI Turn execution (resolving A Pilha cleanly and returning turn to PLAYER)
  let pacedState = arenaPassTurn(emptyPlayerState);
  let stage: AiTurnStage = 'LAND';
  let casts = 0;
  let steps = 0;
  while (
    !pacedState.winnerTeam &&
    pacedState.activeSeatId !== 'PLAYER' &&
    steps < 80
  ) {
    if (pacedState.stack.length > 0) {
      pacedState = arenaResolveTopOfStack(pacedState);
      steps += 1;
      continue;
    }
    const res = arenaExecuteSingleAiStep(pacedState, stage, casts, '1x');
    pacedState = res.nextState;
    stage = res.nextStage;
    casts = res.castsDone;
    steps += 1;
  }
  assert.ok(steps >= 3, 'IA passo-a-passo deve executar ações separadas');
  assert.ok(
    pacedState.winnerTeam !== null || pacedState.activeSeatId === 'PLAYER',
    'IA passo-a-passo deve encerrar e devolver turno ao jogador'
  );

  console.log('✔ Auto-Pass / Smart Priority, IA Passo-a-Passo & Velocidades (0.75x–Turbo) OK');

  // ---------------------------------------------------------------------------
  // 4. Real MTG LIFO Stack ("A Pilha") + Counterspell + Automatic Life Rules + Mana Icons
  // ---------------------------------------------------------------------------
  let stackState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    playerDeckCardIds: ['island', 'plains', 'counterspell', 'swords-to-plowshares'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
    rng: () => 0.2,
  });

  stackState = {
    ...stackState,
    seats: {
      ...stackState.seats,
      AI_1: {
        ...stackState.seats.AI_1,
        manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
        hand: ['lightning-bolt#ai1'],
      },
      PLAYER: {
        ...stackState.seats.PLAYER,
        manaPool: { W: 1, U: 2, B: 0, R: 0, G: 0, C: 0 },
        hand: ['counterspell#p1', 'swords-to-plowshares#p2'],
      },
    },
  };

  // AI puts Lightning Bolt on A Pilha -> Player responds with Counterspell on top -> LIFO resolves!
  stackState = arenaPushSpellToStack(stackState, 'AI_1', 'lightning-bolt#ai1', {
    seatId: 'PLAYER',
  });
  assert.equal(stackState.stack.length, 1, 'Lightning Bolt deve estar na Pilha');
  stackState = arenaPushSpellToStack(stackState, 'PLAYER', 'counterspell#p1');
  assert.equal(stackState.stack.length, 2, 'Counterspell deve entrar no topo da Pilha (LIFO)');

  // Resolve top (Counterspell) -> counters Lightning Bolt!
  stackState = arenaResolveTopOfStack(stackState);
  assert.equal(stackState.stack.length, 1);
  assert.equal(stackState.stack[0].countered, true, 'Lightning Bolt deve ser marcada como anulada');

  // Resolve countered Lightning Bolt -> Player stays at full 40 HP!
  stackState = arenaResolveTopOfStack(stackState);
  assert.equal(stackState.stack.length, 0);
  assert.equal(stackState.seats.PLAYER.life, 40, 'Mágica anulada não deve causar dano ao jogador');

  // Test automatic Swords to Plowshares life gain equal to creature power
  stackState = {
    ...stackState,
    seats: {
      ...stackState.seats,
      AI_1: {
        ...stackState.seats.AI_1,
        life: 30,
        battlefield: [
          {
            instanceId: 'ai_angel',
            cardId: 'serra-angel', // 4/4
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
  stackState = arenaPushSpellToStack(stackState, 'PLAYER', 'swords-to-plowshares#p2', {
    seatId: 'AI_1',
    permanentId: 'ai_angel',
  });
  stackState = arenaResolveTopOfStack(stackState);
  assert.equal(stackState.seats.AI_1.life, 34, 'Swords to Plowshares deve curar automaticamente +4 HP');
  assert.ok(
    stackState.seats.AI_1.exile.includes('serra-angel'),
    'Criatura exilada deve ir para a zona EXÍLIO'
  );

  // Verify manaColor metadata on TAP_LAND events for authentic MTG mana icon popups
  const manaEv = afterSmartCast.eventQueue.find((e) => e.type === 'TAP_LAND');
  assert.ok(manaEv?.manaColor, 'Eventos TAP_LAND devem carregar manaColor para ícones oficiais de MTG');

  console.log('✔ Pilha LIFO real (Counterspell), Regras Automáticas (Swords +HP) & Ícones de Mana OK');

  // ---------------------------------------------------------------------------
  // 5. True Random Shuffle & Official London Mulligan (Player + All NPCs across 1v1 / 2v2 / 4P)
  // ---------------------------------------------------------------------------
  assert.equal(getCardsToBottomForMulligan(1, false), 1, '1v1 Standard: 1º mulligan envia 1 ao fundo');
  assert.equal(getCardsToBottomForMulligan(2, false), 2, '1v1 Standard: 2º mulligan envia 2 ao fundo');
  assert.equal(getCardsToBottomForMulligan(1, true), 0, 'Commander/Multiplayer: 1º mulligan é grátis');
  assert.equal(getCardsToBottomForMulligan(2, true), 1, 'Commander/Multiplayer: 2º mulligan envia 1 ao fundo');

  // Verify random shuffling produces distinct deck orders across matches (no fixed RNG)
  const deckOrders = new Set<string>();
  for (let i = 0; i < 6; i += 1) {
    const rndMatch = createArenaDuel({
      format: 'FFA4',
      difficulty: 2,
      playerDeckCardIds: [
        'plains', 'island', 'swamp', 'mountain', 'forest',
        'lightning-bolt', 'counterspell', 'goblin-guide', 'serra-angel', 'sol-ring',
      ],
      primaryOpponent: baseNpc,
      activeLocation: loc,
    });
    deckOrders.add(rndMatch.seats.PLAYER.hand.join(','));
  }
  assert.ok(deckOrders.size >= 2, 'Embaralhamento aleatório deve gerar mãos diferentes entre duelos');

  // Full 1v1 Standard London Mulligan flow: Coin Flip -> Player Mulligan -> Choose Bottom -> NPC Mulligan
  let m1v1 = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    requireCoinFlip: true,
    playerDeckCardIds: ['mountain', 'forest', 'lightning-bolt', 'goblin-guide', 'llanowar-elves'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
  });
  assert.equal(m1v1.mulligan.status, 'WAIT_COIN');
  assert.equal(m1v1.mulligan.freeMulliganAvailable, false);
  m1v1 = arenaFlipCoin(m1v1, 'CARA', () => 0.1);
  m1v1 = arenaChooseStartingOrder(m1v1, true);
  assert.equal(m1v1.mulligan.status, 'PLAYER_DECIDE');

  // Force AI_1 to have a 0-land hand so NPC is guaranteed to Mulligan!
  m1v1 = {
    ...m1v1,
    seats: {
      ...m1v1.seats,
      AI_1: {
        ...m1v1.seats.AI_1,
        hand: [
          'lightning-bolt#a1',
          'lightning-bolt#a2',
          'lightning-bolt#a3',
          'lightning-bolt#a4',
          'goblin-guide#a5',
          'goblin-guide#a6',
          'shivan-dragon#a7',
        ],
      },
    },
  };

  // Player takes 1 London Mulligan in 1v1 Standard -> must put 1 card on bottom!
  m1v1 = arenaPlayerTakeLondonMulligan(m1v1);
  assert.equal(m1v1.mulligan.playerMulligans, 1);
  assert.equal(m1v1.mulligan.cardsToBottom, 1);
  assert.equal(m1v1.seats.PLAYER.hand.length, 7);

  // Calling Keep without bottom card transitions to PLAYER_BOTTOM
  m1v1 = arenaPlayerKeepHand(m1v1);
  assert.equal(m1v1.mulligan.status, 'PLAYER_BOTTOM');

  // Choose first card to put on bottom -> finalizes Player (6 cards) + runs NPC Mulligan!
  const chosenBottom = m1v1.seats.PLAYER.hand[0];
  m1v1 = arenaPlayerKeepHand(m1v1, [chosenBottom]);
  assert.equal(m1v1.mulligan.status, 'DONE');
  assert.equal(m1v1.seats.PLAYER.hand.length, 6, 'Jogador deve ficar com 6 cartas após 1º Mulligan em 1v1');
  assert.equal(
    m1v1.seats.PLAYER.deck[m1v1.seats.PLAYER.deck.length - 1],
    chosenBottom,
    'Carta escolhida deve ir exatamente para o fundo do grimório'
  );
  assert.equal(m1v1.mulligan.npcDecisions.length, 1, 'NPC deve registrar decisão de Mulligan');
  assert.ok(
    m1v1.mulligan.npcDecisions[0].mulligansTaken >= 1,
    'NPC com 0 terrenos deve fazer Mulligan automaticamente'
  );
  assert.ok(
    m1v1.mulligan.npcDecisions[0].keptHandSize <= 6,
    'NPC após Mulligan em 1v1 Standard deve enviar cartas ao fundo'
  );

  // Full 4P Multiplayer Commander Mulligan: 3 NPCs all evaluate + Free 1st Mulligan!
  let m4p = createArenaDuel({
    format: 'FFA4',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    requireCoinFlip: true,
    playerDeckCardIds: ['mountain', 'forest', 'lightning-bolt', 'goblin-guide', 'sol-ring'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
  });
  assert.equal(m4p.mulligan.freeMulliganAvailable, true);
  m4p = arenaFlipCoin(m4p, 'CARA', () => 0.1);
  m4p = arenaChooseStartingOrder(m4p, true);
  m4p = arenaPlayerTakeLondonMulligan(m4p);
  assert.equal(m4p.mulligan.cardsToBottom, 0, '1º Mulligan em 4P Commander é gratuito');
  m4p = arenaPlayerKeepHand(m4p);
  assert.equal(m4p.mulligan.status, 'DONE');
  assert.equal(m4p.mulligan.npcDecisions.length, 3, 'Todos os 3 NPCs em 4P devem avaliar Mulligan');
  assert.equal(m4p.seats.PLAYER.hand.length, 8, 'Regra 103.8c: em Multiplayer 4P, quem começa compra no Turno 1 (7+1=8)');

  console.log('✔ Embaralhamento Aleatório & London Mulligan Oficial (Jogador + Todos os NPCs em 1v1/4P) OK');

  // ---------------------------------------------------------------------------
  // 6. Official Tournament Blocking Priority & Instant Responses on Opponent Turn
  // ---------------------------------------------------------------------------
  let blockDuel = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    playerDeckCardIds: ['mountain', 'island', 'lightning-bolt', 'counterspell', 'serra-angel'],
    primaryOpponent: baseNpc,
    activeLocation: loc,
    rng: () => 0.3,
  });

  // Set up AI_1's turn with an attacking ground creature (Goblin Guide 2/2) + flyer (Serra Angel 4/4)
  // and PLAYER with untapped ground blocker (Goblin Guide 2/2), untapped Mountain, and Lightning Bolt in hand!
  blockDuel = {
    ...blockDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...blockDuel.seats,
      AI_1: {
        ...blockDuel.seats.AI_1,
        hand: ['goblin-guide#ai_cast'],
        battlefield: [
          {
            instanceId: 'ai_mtn',
            cardId: 'mountain',
            controller: 'AI_1',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'ai_atk_ground',
            cardId: 'goblin-guide', // 2/2
            controller: 'AI_1',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'ai_atk_flyer',
            cardId: 'serra-angel', // 4/4 Flying
            controller: 'AI_1',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
        ],
      },
      PLAYER: {
        ...blockDuel.seats.PLAYER,
        life: 20,
        hand: ['lightning-bolt#p_bolt', 'counterspell#p_cs'],
        battlefield: [
          {
            instanceId: 'p_mtn',
            cardId: 'mountain',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'p_isl1',
            cardId: 'island',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'p_isl2',
            cardId: 'island',
            controller: 'PLAYER',
            tapped: false,
            summoningSickness: false,
            tempPowerMod: 0,
            tempToughnessMod: 0,
            counters: emptyCounters(),
          },
          {
            instanceId: 'p_ground_blk',
            cardId: 'goblin-guide', // 2/2 ground
            controller: 'PLAYER',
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

  // 6a. AI CAST step pushes spell to A Pilha so Player gets real Counterspell response!
  const aiCastStep = arenaExecuteSingleAiStep(blockDuel, 'CAST', 0, '1x');
  assert.equal(aiCastStep.nextState.stack.length, 1, 'Magia da IA deve entrar na Pilha (LIFO)');
  assert.equal(
    playerHasInstantResponse(aiCastStep.nextState),
    true,
    'Jogador com Counterspell e {U}{U} abertos deve receber janela de resposta na Pilha'
  );
  // While spell is on stack, AI MUST wait and not skip ahead!
  const aiWaitStack = arenaExecuteSingleAiStep(aiCastStep.nextState, 'CAST', 1, '1x');
  assert.equal(aiWaitStack.waitingForPlayer, true, 'IA deve aguardar A Pilha esvaziar antes de agir');

  // Player counters the AI spell cleanly!
  let counteredDuel = arenaPushSpellToStackSmart(
    aiCastStep.nextState,
    'PLAYER',
    'counterspell#p_cs'
  );
  counteredDuel = arenaResolveTopOfStack(counteredDuel);
  counteredDuel = arenaResolveTopOfStack(counteredDuel);
  assert.equal(counteredDuel.stack.length, 0);
  assert.equal(
    counteredDuel.seats.AI_1.graveyard.includes('goblin-guide'),
    true,
    'Criatura anulada da IA deve ir ao cemitério sem entrar em campo'
  );

  // 6b. AI declares attackers -> pauses for Player Blocking priority!
  const atkStep = arenaExecuteSingleAiStep(counteredDuel, 'DECLARE_ATTACK', 1, '1x');
  assert.equal(atkStep.nextState.phase, 'COMBAT_DECLARE_BLOCKERS');
  assert.equal(atkStep.waitingForPlayer, true, 'Ataque da IA contra Jogador com bloqueador deve pausar para prioridade humana');
  assert.equal(playerHasLegalBlocker(atkStep.nextState), true);

  // Verify Flying rule: ground Goblin Guide CANNOT block Serra Angel, CAN block Goblin Guide!
  const pBlk = atkStep.nextState.seats.PLAYER.battlefield.find(
    (p) => p.instanceId === 'p_ground_blk'
  )!;
  const aiFlyer = atkStep.nextState.seats.AI_1.battlefield.find(
    (p) => p.instanceId === 'ai_atk_flyer'
  )!;
  const aiGround = atkStep.nextState.seats.AI_1.battlefield.find(
    (p) => p.instanceId === 'ai_atk_ground'
  )!;
  assert.equal(arenaCanBlock(pBlk, aiFlyer, atkStep.nextState), false, 'Criatura sem Voar/Alcance não pode bloquear atacante com Voar');
  assert.equal(arenaCanBlock(pBlk, aiGround, atkStep.nextState), true, 'Criatura desvirada pode bloquear atacante terrestre');

  // Calling RESOLVE_COMBAT step while player still has legal blockers MUST pause (not auto-resolve!)
  const pauseCheck = arenaExecuteSingleAiStep(atkStep.nextState, 'RESOLVE_COMBAT', 1, '1x');
  assert.equal(pauseCheck.waitingForPlayer, true, 'IA não pode resolver dano antes do jogador confirmar bloqueios');
  assert.equal(pauseCheck.nextState.seats.PLAYER.life, 20, 'Jogador não deve sofrer dano antes de confirmar bloqueios');

  // 6c. Player casts Lightning Bolt during COMBAT_DECLARE_BLOCKERS to kill Goblin Guide, removing it from combat!
  let instantCombat = arenaPushSpellToStackSmart(
    atkStep.nextState,
    'PLAYER',
    'lightning-bolt#p_bolt',
    { seatId: 'AI_1', permanentId: 'ai_atk_ground' }
  );
  instantCombat = arenaResolveTopOfStack(instantCombat);
  assert.equal(
    instantCombat.combat.attackers.includes('ai_atk_ground'),
    false,
    'Atacante morto por Instantânea antes do dano deve sair imediatamente do combate'
  );

  // Now Player confirms no blocks against remaining Serra Angel (4/4) -> takes exactly 4 damage (16 HP)!
  instantCombat = arenaAssignBlockers(instantCombat, []);
  instantCombat = arenaResolveCombat(instantCombat);
  assert.equal(
    instantCombat.seats.PLAYER.life,
    16,
    'Apenas o atacante sobrevivente (Serra Angel 4/4) deve causar dano ao jogador'
  );

  console.log('✔ Regras Oficiais de Torneio: Bloqueio Manual, Voar/Alcance, Instantâneas em Combate & Counterspell na Pilha OK');

  // ---------------------------------------------------------------------------
  // 7. Auto-Habilidades (opt-in), Burst FX Event & Multi-Ability Safety
  // ---------------------------------------------------------------------------
  const mkAutoState = (hand: string[]) => {
    const base = createArenaDuel({
      format: '1V1',
      difficulty: 2,
      playerDeckCardIds: ['mountain', 'lightning-bolt'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.4,
    });
    return {
      ...base,
      activeSeatId: 'PLAYER' as const,
      phase: 'MAIN_2' as const,
      stack: [],
      coinFlip: { ...base.coinFlip, status: 'DONE' as const },
      mulligan: { ...base.mulligan, status: 'DONE' as const },
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand,
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
          battlefield: [
            {
              instanceId: 'p_dragon',
              cardId: 'shivan-dragon',
              controller: 'PLAYER' as const,
              tapped: false,
              summoningSickness: false,
              tempPowerMod: 0,
              tempToughnessMod: 0,
              counters: emptyCounters(),
            },
            {
              instanceId: 'p_mountain',
              cardId: 'mountain',
              controller: 'PLAYER' as const,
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
  };

  // 7a. Disabled by default: Smart Auto Step must NOT fire abilities when toggle is off
  const autoOff = arenaSmartAutoStep(mkAutoState([]), {
    ...DEFAULT_AUTOMATION_PREFS,
    autoAbilities: false,
  });
  assert.equal(
    autoOff.seats.PLAYER.battlefield.find((p) => p.instanceId === 'p_mountain')?.tapped,
    false,
    'Auto-Habilidades desligado não deve gastar mana automaticamente'
  );

  // 7b. Enabled: fires the beneficial non-targeted ability (+1/+0) and emits ABILITY_ACTIVATED FX event
  const autoPushed = arenaSmartAutoStep(mkAutoState([]), {
    ...DEFAULT_AUTOMATION_PREFS,
    autoAbilities: true,
  });
  assert.equal(autoPushed.stack.length, 1, 'A habilidade automática espera na pilha');
  const autoOn = arenaResolveTopOfStack(autoPushed);
  assert.equal(
    autoOn.seats.PLAYER.battlefield.find((p) => p.instanceId === 'p_mountain')?.tapped,
    true,
    'Auto-Habilidades deve gastar o mana disponível na habilidade benéfica'
  );
  assert.equal(
    autoOn.seats.PLAYER.battlefield.find((p) => p.instanceId === 'p_dragon')?.tempPowerMod,
    1,
    'Habilidade de Firebreathing (+1/+0) deve ser aplicada automaticamente'
  );
  assert.equal(
    autoOn.eventQueue[autoOn.eventQueue.length - 1]?.type,
    'ABILITY_ACTIVATED',
    'Ativação de habilidade deve emitir evento ABILITY_ACTIVATED para o FX da arena'
  );

  // 7c. Safety: must NOT spend mana while a spell is still castable from hand
  const autoHoldMana = arenaSmartAutoStep(mkAutoState(['lightning-bolt#h_bolt']), {
    ...DEFAULT_AUTOMATION_PREFS,
    autoAbilities: true,
  });
  assert.equal(
    autoHoldMana.seats.PLAYER.battlefield.find((p) => p.instanceId === 'p_mountain')?.tapped,
    false,
    'Auto-Habilidades não deve gastar o mana se ainda há mágica conjurável na mão'
  );

  // ---------------------------------------------------------------------------
  // 8. AI burn targeting: Shock kills a real threat instead of burning face,
  //    but still goes face when the damage is lethal.
  // ---------------------------------------------------------------------------
  const mkBurnState = (playerBattlefield: ArenaDuelState['seats']['PLAYER']['battlefield'], playerLife: number): ArenaDuelState => {
    const duel = createArenaDuel({
      format: '1V1',
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'shock', 'goblin-guide'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.3,
    });
    return {
      ...duel,
      activeSeatId: 'AI_1',
      phase: 'MAIN_1',
      stack: [],
      coinFlip: { ...duel.coinFlip, status: 'DONE' },
      mulligan: { ...duel.mulligan, status: 'DONE' },
      seats: {
        ...duel.seats,
        PLAYER: {
          ...duel.seats.PLAYER,
          hand: [],
          life: playerLife,
          battlefield: playerBattlefield,
        },
        AI_1: {
          ...duel.seats.AI_1,
          hand: ['shock#ai_shock'],
          manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
          battlefield: [
            {
              instanceId: 'ai_mtn_burn',
              cardId: 'mountain',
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
  };

  const guideOnBoard = [
    {
      instanceId: 'p_burn_guide',
      cardId: 'goblin-guide',
      controller: 'PLAYER' as const,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    },
  ];

  const burnVsThreat = arenaExecuteSingleAiStep(mkBurnState(guideOnBoard, 20), 'CAST', 0, '1x');
  assert.equal(burnVsThreat.nextState.stack.length, 1, 'IA deve conjurar Shock na Pilha');
  assert.deepEqual(
    burnVsThreat.nextState.stack[0].target,
    { seatId: 'PLAYER', permanentId: 'p_burn_guide' },
    'Shock da IA deve mirar a criatura ameaçadora (Goblin Guide 2/2) em vez da cara'
  );

  const burnLethal = arenaExecuteSingleAiStep(mkBurnState(guideOnBoard, 2), 'CAST', 0, '1x');
  assert.deepEqual(
    burnLethal.nextState.stack[0].target,
    { seatId: 'PLAYER' },
    'Com dano letal na cara, Shock da IA deve fechar o jogo na cara do oponente'
  );

  const burnNoCreatures = arenaExecuteSingleAiStep(mkBurnState([], 20), 'CAST', 0, '1x');
  assert.deepEqual(
    burnNoCreatures.nextState.stack[0].target,
    { seatId: 'PLAYER' },
    'Sem criaturas inimigas, Shock da IA deve mirar a cara'
  );

  console.log('✔ IA de burn: Shock mira ameaça em vez da cara (e mantém alcance letal) OK');

  // ---------------------------------------------------------------------------
  // 9. Honest HUD counters & efficient AI mana usage:
  //    - Eliminations only count kills caused by the player's side (FFA kill stealing bug)
  //    - Damage dealt counts life-total damage (including Trample), not damage to creatures
  //    - AI auto-tap only taps the sources it actually needs (no mana-flood log spam)
  // ---------------------------------------------------------------------------
  const mkPerm = (
    instanceId: string,
    cardId: string,
    controller: 'PLAYER' | 'AI_1' | 'AI_2' | 'AI_3'
  ): ArenaDuelState['seats']['PLAYER']['battlefield'][number] => ({
    instanceId,
    cardId,
    controller,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: emptyCounters(),
  });

  const mkCombatState = (
    format: '1V1' | 'FFA4'
  ): ArenaDuelState => {
    const duel = createArenaDuel({
      format,
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'shock'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.3,
    });
    return {
      ...duel,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      stack: [],
      coinFlip: { ...duel.coinFlip, status: 'DONE' },
      mulligan: { ...duel.mulligan, status: 'DONE' },
    };
  };

  // 9a. AI kills another AI in FFA -> must NOT count as a player elimination.
  let ffaOtherKill = mkCombatState('FFA4');
  ffaOtherKill = {
    ...ffaOtherKill,
    activeSeatId: 'AI_2',
    seats: {
      ...ffaOtherKill.seats,
      AI_2: {
        ...ffaOtherKill.seats.AI_2,
        battlefield: [mkPerm('ai2_atk', 'craterhoof-behemoth', 'AI_2')],
      },
      AI_3: { ...ffaOtherKill.seats.AI_3, life: 1, battlefield: [] },
    },
  };
  ffaOtherKill = arenaDeclareAttackers(ffaOtherKill, ['ai2_atk'], 'AI_3');
  ffaOtherKill = arenaAssignBlockers(ffaOtherKill, []);
  ffaOtherKill = arenaResolveCombat(ffaOtherKill);
  assert.equal(ffaOtherKill.seats.AI_3.eliminated, true, 'AI_3 deve ser eliminado pelo ataque de AI_2');
  assert.equal(
    ffaOtherKill.highlights.eliminations,
    0,
    'Eliminação causada por outro oponente não pode ser creditada ao jogador'
  );

  // 9b. Player kills an opponent in FFA -> counts exactly 1 elimination.
  let ffaPlayerKill = mkCombatState('FFA4');
  ffaPlayerKill = {
    ...ffaPlayerKill,
    activeSeatId: 'PLAYER',
    seats: {
      ...ffaPlayerKill.seats,
      PLAYER: {
        ...ffaPlayerKill.seats.PLAYER,
        battlefield: [mkPerm('p_atk', 'craterhoof-behemoth', 'PLAYER')],
      },
      AI_1: { ...ffaPlayerKill.seats.AI_1, life: 1, battlefield: [] },
    },
  };
  ffaPlayerKill = arenaDeclareAttackers(ffaPlayerKill, ['p_atk'], 'AI_1');
  ffaPlayerKill = arenaAssignBlockers(ffaPlayerKill, []);
  ffaPlayerKill = arenaResolveCombat(ffaPlayerKill);
  assert.equal(ffaPlayerKill.seats.AI_1.eliminated, true, 'AI_1 deve ser eliminado pelo ataque do jogador');
  assert.equal(
    ffaPlayerKill.highlights.eliminations,
    1,
    'Eliminação causada pelo próprio jogador deve contar exatamente 1 kill'
  );

  // 9c. Trample damage counts only the life damage (4), not the 2 dealt to the blocker.
  let trampleState = mkCombatState('1V1');
  trampleState = {
    ...trampleState,
    activeSeatId: 'PLAYER',
    seats: {
      ...trampleState.seats,
      PLAYER: {
        ...trampleState.seats.PLAYER,
        battlefield: [mkPerm('p_titan', 'primeval-titan', 'PLAYER')],
      },
      AI_1: {
        ...trampleState.seats.AI_1,
        life: 20,
        battlefield: [mkPerm('ai_blocker', 'goblin-guide', 'AI_1')],
      },
    },
  };
  trampleState = arenaDeclareAttackers(trampleState, ['p_titan'], 'AI_1');
  trampleState = arenaAssignBlockers(trampleState, [
    { attackerId: 'p_titan', blockerId: 'ai_blocker' },
  ]);
  trampleState = arenaResolveCombat(trampleState);
  assert.equal(
    trampleState.seats.AI_1.life,
    16,
    'Primeval Titan 6/6 Atropelar deve causar 4 de dano à vida após matar o bloqueador 2/2'
  );
  assert.equal(
    trampleState.highlights.damageDealtByPlayer,
    4,
    'Dano Causado deve contar só o dano à vida (Atropelar 3), não o dano ao bloqueador'
  );

  // 9d. AI auto-tap: casting a 1-mana Shock with 4 Mountains must tap only 1 Mountain.
  let aiTapState = mkCombatState('1V1');
  aiTapState = {
    ...aiTapState,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...aiTapState.seats,
      AI_1: {
        ...aiTapState.seats.AI_1,
        hand: ['shock#ai_shock_tap'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
        battlefield: [0, 1, 2, 3].map((i) =>
          mkPerm(`ai_mtn_${i}`, 'mountain', 'AI_1')
        ),
      },
    },
  };
  const aiTapRes = arenaExecuteSingleAiStep(aiTapState, 'CAST', 0, '1x');
  const tappedMountains = aiTapRes.nextState.seats.AI_1.battlefield.filter(
    (p) => p.tapped
  ).length;
  assert.equal(aiTapRes.nextState.stack.length, 1, 'IA deve colocar Shock na Pilha');
  assert.equal(
    tappedMountains,
    1,
    'IA deve virar apenas as fontes necessárias (1 terreno) para conjurar Shock, não todas'
  );

  console.log('✔ Contadores honestos (kills no FFA + dano à vida) e Auto-Tap eficiente da IA OK');

  // ---------------------------------------------------------------------------
  // 10. Defensive combat invariant (Rule 509.1f): a blocker reused across two
  //     attackers is illegal and must be deduplicated — damage/kill applied only
  //     once, and the second attacker goes through to the defending player.
  // ---------------------------------------------------------------------------
  {
    const duel = createArenaDuel({
      format: '1V1',
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'goblin-guide'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.5,
    });
    const perm = (
      instanceId: string,
      cardId: string,
      controller: 'PLAYER' | 'AI_1'
    ) => ({
      instanceId,
      cardId,
      controller,
      tapped: false,
      summoningSickness: false,
      tempPowerMod: 0,
      tempToughnessMod: 0,
      counters: emptyCounters(),
    });
    let dup: ArenaDuelState = {
      ...duel,
      activeSeatId: 'PLAYER',
      phase: 'COMBAT_DAMAGE',
      stack: [],
      coinFlip: { ...duel.coinFlip, status: 'DONE' },
      mulligan: { ...duel.mulligan, status: 'DONE' },
      seats: {
        ...duel.seats,
        PLAYER: {
          ...duel.seats.PLAYER,
          life: 20,
          battlefield: [
            perm('p_a', 'goblin-guide', 'PLAYER'),
            perm('p_b', 'goblin-guide', 'PLAYER'),
          ],
        },
        AI_1: {
          ...duel.seats.AI_1,
          life: 20,
          battlefield: [perm('blk', 'ornithopter', 'AI_1')],
        },
      },
      combat: {
        defenderSeatId: 'AI_1',
        attackers: ['p_a', 'p_b'],
        blockers: [
          { attackerId: 'p_a', blockerId: 'blk' },
          { attackerId: 'p_b', blockerId: 'blk' },
        ],
      },
    };
    dup = arenaResolveCombat(dup);
    assert.equal(
      dup.seats.AI_1.life,
      18,
      'Segundo atacante deve passar direto (bloqueio duplicado) e causar 2 à vida'
    );
    assert.equal(
      dup.seats.AI_1.graveyard.filter((id) => id === 'ornithopter').length,
      1,
      'O bloqueador reutilizado deve morrer apenas uma vez'
    );
    assert.ok(
      dup.log.some((l) => l.includes('deduplicado')),
      'Deve registrar o aviso de deduplicação do bloqueio ilegal'
    );
    console.log('✔ Invariante de combate: bloqueador reutilizado é deduplicado (Rule 509.1f) OK');
  }

  // ---------------------------------------------------------------------------
  // 11. 2v2 (individual life): the human Planeswalker's elimination ends the
  //     duel for their team — a dead player is never credited a team victory.
  // ---------------------------------------------------------------------------
  {
    const duel = createArenaDuel({
      format: '2V2',
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      playerDeckCardIds: ['mountain', 'goblin-guide'],
      primaryOpponent: baseNpc,
      activeLocation: loc,
      rng: () => 0.5,
    });
    let state: ArenaDuelState = {
      ...duel,
      seats: {
        ...duel.seats,
        PLAYER: { ...duel.seats.PLAYER, life: 0, lastDamageSourceSeatId: 'AI_1', lastDamageSourceTurn: 1 },
        ALLY: { ...duel.seats.ALLY, life: 20 },
      },
    };
    state = checkArenaWinner(state);
    assert.ok(state.winnerTeam === 'B', 'Queda do Planeswalker deve derrotar o Time A no 2v2');
    assert.ok(
      state.seats.PLAYER.eliminated && state.seats.ALLY.eliminated,
      'Toda a dupla do Planeswalker deve cair junto (derrota compartilhada)'
    );
    assert.ok(
      state.log.some((l) => l.includes('[2v2]')),
      'Deve registrar o wipe de equipe [2v2]'
    );
    console.log('✔ 2v2: eliminação do Planeswalker derruba a dupla (sem vitória póstuma) OK');
  }

  console.log('✔ Auto-Habilidades (opt-in), Evento de FX ABILITY_ACTIVATED & Proteção de Mana OK');
  console.log('=== TODOS OS TESTES DE AUTOMACAO DA ARENA PASSARAM ===');
}

runArenaAutomationTests();
