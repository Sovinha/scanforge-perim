import assert from 'node:assert/strict';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import {
  applyHpDelta,
  arenaAssignBlockers,
  arenaCanAttack,
  arenaCanBlock,
  arenaCreateToken,
  arenaGetEffectiveStats,
  arenaHasKeyword,
  arenaPushSpellToStack,
  arenaResolveHandReveal,
  arenaResolveScry,
  arenaTapMana,
  arenaUnlockRoom,
  canCastSpellAtTarget,
  createArenaDuel,
  enforceLegendRuleSba,
  getArenaPermanentCardDef,
  getArenaSpellTargetKind,
  getProducibleManaColors,
  isLegalRemovalTarget,
  isPermanentCurrentlyCreature,
  type ArenaDuelState,
  type ArenaPermanent,
} from '../arenaDuel';
import {
  arenaCanAffordActivatedAbility,
  arenaCanCrewVehicle,
  arenaGetNextClassLevel,
  planSmartAutoTap,
} from '../arenaAutomation';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { registerDynamicCards } from '../dynamicCards';
import {
  ALL_TOWER_MODIFIERS,
  NEGATIVE_TOWER_MODIFIERS,
  POSITIVE_TOWER_MODIFIERS,
  rollInitialTowerModifiers,
} from '../towerModifiers';
import {
  buildLegalNpcDeckForFormat,
  validateDeckForFormat,
  type MtgFormatId,
} from '../formats';
import { isOfficialMtgCard } from '../scryfallArt';
import {
  isPlaneswalkerCard,
  validateCommanderDeckOfficial,
} from '../officialMtgRules';
import {
  arenaActivateLoyalty,
  arenaActivateToken,
  arenaCrewVehicle,
  arenaCycleCard,
  arenaStationPermanent,
  arenaTransformPermanent,
  arenaActivateCardAbilitySmart,
  arenaLevelUpClassSmart,
  arenaResolveTopOfStack,
  arenaDeclareAttackers,
  arenaResolveCombat,
  arenaPlayLand,
  arenaPassTurn,
  arenaCastCommander,
  arenaCastFromGraveyard,
} from './helpers/settled';

function makePerm(
  id: string,
  cardId: string,
  controller: 'PLAYER' | 'AI_1',
  extra: Partial<ArenaPermanent> = {}
): ArenaPermanent {
  return {
    instanceId: id,
    cardId,
    controller,
    tapped: false,
    summoningSickness: false,
    tempPowerMod: 0,
    tempToughnessMod: 0,
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 0, charge: 0 },
    ...extra,
  };
}

function runOfficialMtgRulesTests() {
  console.log('=== ScanForge Official MTG 2026 Rules Test Suite ===');

  // 1. Target whitelists (Abrade, Torch the Tower, Swords, Fatal Push Revolt)
  const abrade = CARDS_BY_ID.get('abrade')!;
  const torch = CARDS_BY_ID.get('torch-the-tower')!;
  const swords = CARDS_BY_ID.get('swords-to-plowshares')!;
  const fatalPush = CARDS_BY_ID.get('fatal-push')!;
  const gideon = CARDS_BY_ID.get('gideon-blackblade')!;
  const jace = CARDS_BY_ID.get('jace-wielder-of-mysteries')!;
  const murderous = CARDS_BY_ID.get('murderous-rider')!; // CMC 3
  const rats = CARDS_BY_ID.get('typhoid-rats')!; // CMC 1

  assert.equal(
    isLegalRemovalTarget(abrade, gideon, {
      targetIsCurrentlyCreature: false,
      targetIsPlaneswalker: true,
    }),
    false,
    'Abrade não pode dar alvo em Gideon no turno do oponente (não-criatura)'
  );
  assert.equal(
    isLegalRemovalTarget(abrade, gideon, {
      targetIsCurrentlyCreature: true,
      targetIsPlaneswalker: true,
    }),
    true,
    'Abrade pode dar alvo em Gideon durante o turno do controlador (é criatura)'
  );
  assert.equal(
    isLegalRemovalTarget(swords, jace, {
      targetIsCurrentlyCreature: false,
      targetIsPlaneswalker: true,
    }),
    false,
    'Swords to Plowshares não pode dar alvo em Planeswalker não-criatura'
  );
  assert.equal(
    isLegalRemovalTarget(torch, jace, {
      targetIsCurrentlyCreature: false,
      targetIsPlaneswalker: true,
    }),
    true,
    'Torch the Tower pode dar alvo em Planeswalker'
  );
  assert.equal(
    isLegalRemovalTarget(fatalPush, murderous, {
      revoltActive: false,
      targetIsCurrentlyCreature: true,
    }),
    false,
    'Fatal Push não pode acertar CMC 3 sem Revolta'
  );
  assert.equal(
    isLegalRemovalTarget(fatalPush, murderous, {
      revoltActive: true,
      targetIsCurrentlyCreature: true,
    }),
    true,
    'Fatal Push pode acertar CMC 3 COM Revolta'
  );
  assert.equal(
    isLegalRemovalTarget(fatalPush, rats, {
      revoltActive: false,
      targetIsCurrentlyCreature: true,
    }),
    true,
    'Fatal Push acerta CMC 1 sem Revolta'
  );
  console.log('✔ 1. Whitelist estrita de alvos (Abrade, Torch, Swords, Fatal Push + Revolta) OK');

  // 2. Legend Rule 704.5j for ALL Legendaries (Sheoldred, Jace, Questing Beast)
  let state = createArenaDuel({
    format: '1V1',
    difficulty: 5,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
  });

  // Invariant 4: Zero phantom lands, zero hidden buffs, uniform 20 HP, zero Mugic
  assert.equal(state.seats.PLAYER.battlefield.length, 0, 'PLAYER começa com 0 terrenos');
  assert.equal(state.seats.AI_1.battlefield.length, 0, 'AI_1 começa com 0 terrenos (sem terrenos fantasma)');
  assert.equal(state.seats.PLAYER.life, 20, 'HP inicial 20');
  assert.equal(state.seats.AI_1.life, 20, 'AI HP inicial 20 (sem bônus oculto)');
  assert.equal(state.seats.AI_1.creatureGearId, undefined, 'Sem gear +2/+0 oculto em OFFICIAL_MTG');
  assert.equal(state.seats.PLAYER.mugicCharges, 0, 'Mugic desligado em OFFICIAL_MTG');
  console.log('✔ 2. Isolamento OFFICIAL_MTG (0 terrenos fantasma, 0 buffs ocultos, 0 Mugic) OK');

  state.seats.PLAYER.battlefield.push(
    makePerm('sh1', 'sheoldred-apocalypse', 'PLAYER'),
    makePerm('sh2', 'sheoldred-apocalypse', 'PLAYER'),
    makePerm('qb1', 'questing-beast-perim', 'PLAYER'),
    makePerm('qb2', 'questing-beast-perim', 'PLAYER')
  );
  state = enforceLegendRuleSba(state, 'PLAYER');
  assert.equal(
    state.seats.PLAYER.battlefield.filter((p) => p.cardId === 'sheoldred-apocalypse').length,
    1,
    'Regra das Lendas 704.5j deve manter apenas 1 Sheoldred'
  );
  assert.equal(
    state.seats.PLAYER.battlefield.filter((p) => p.cardId === 'questing-beast-perim').length,
    1,
    'Regra das Lendas 704.5j deve manter apenas 1 Questing Beast'
  );
  console.log('✔ 3. Regra das Lendas 704.5j (Sheoldred + Questing Beast) OK');

  // 3. Stats & Keywords (Sheoldred & Sun Titan have NO Lifelink; Steel Overseer is 1/1; Baneslayer has First Strike)
  assert.equal(
    CARDS_BY_ID.get('sheoldred-apocalypse')!.keywords.some((k) => k.toLowerCase() === 'lifelink'),
    false,
    'Sheoldred não tem Lifelink'
  );
  assert.equal(
    CARDS_BY_ID.get('sun-titan-warden')!.keywords.some((k) => k.toLowerCase() === 'lifelink'),
    false,
    'Titã de Sol não tem Lifelink'
  );
  assert.equal(CARDS_BY_ID.get('steel-overseer-bot')!.power, 1, 'Supervisor de Aço é 1/1');
  assert.equal(CARDS_BY_ID.get('steel-overseer-bot')!.toughness, 1, 'Supervisor de Aço é 1/1');
  assert.equal(CARDS_BY_ID.get('sun-titan-warden')!.name, 'Titã de Sol', 'Nome oficial PT-BR Titã de Sol');
  assert.equal(CARDS_BY_ID.get('scavenging-ooze')!.name, 'Lodo Necrófago', 'Nome oficial PT-BR Lodo Necrófago');
  console.log('✔ 4. Stats, Keywords e Localização PT-BR oficial OK');

  // 4. Planeswalker separation: Jace cannot attack; Gideon attacks ONLY on own turn & prevents combat damage
  const jacePerm = makePerm('j1', 'jace-wielder-of-mysteries', 'PLAYER', {
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 4, charge: 0 },
  });
  const gideonPerm = makePerm('g1', 'gideon-blackblade', 'PLAYER', {
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 4, charge: 0 },
  });
  assert.equal(isPlaneswalkerCard(jace), true);
  assert.equal(isPermanentCurrentlyCreature(state, jacePerm), false, 'Jace não é criatura');
  assert.equal(arenaCanAttack(jacePerm, state), false, 'Jace não pode atacar');
  state.activeSeatId = 'PLAYER';
  assert.equal(isPermanentCurrentlyCreature(state, gideonPerm), true, 'Gideon é criatura no turno do controlador');
  state.activeSeatId = 'AI_1';
  assert.equal(isPermanentCurrentlyCreature(state, gideonPerm), false, 'Gideon NÃO é criatura no turno do oponente');
  state.activeSeatId = 'PLAYER';
  console.log('✔ 5. Separação Planeswalker vs Criatura (Gideon & Jace) OK');

  // 5. First Strike (510.4) & Questing Beast evasion (power <= 2 cannot block) & Gideon damage prevention
  let combat = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
  });
  const bsPerm = makePerm('bs1', 'baneslayer-angel', 'PLAYER'); // 5/5 Flying, First Strike, Lifelink
  const opp55 = makePerm('sh_opp', 'sheoldred-apocalypse', 'AI_1'); // 4/5 Deathtouch (no Flying, let's test Serra vs Baneslayer)
  const oppSerra = makePerm('serra_opp', 'serra-angel', 'AI_1'); // 4/4 Flying (no First Strike)
  const qbPerm = makePerm('qb_atk', 'questing-beast-perim', 'PLAYER');
  const shredder = makePerm('ls_blk', 'ledger-shredder', 'AI_1'); // 1/3 -> power <= 2 cannot block Questing Beast!
  assert.equal(
    arenaCanBlock(shredder, qbPerm, combat),
    false,
    'Ledger Shredder (1/3) não pode bloquear Questing Beast (poder <= 2)'
  );
  combat.seats.PLAYER.battlefield = [bsPerm];
  combat.seats.AI_1.battlefield = [oppSerra, opp55];
  combat = arenaDeclareAttackers(combat, ['bs1'], 'AI_1');
  combat = arenaAssignBlockers(combat, [{ attackerId: 'bs1', blockerId: 'serra_opp' }]);
  combat = arenaResolveCombat(combat);
  assert.equal(
    combat.seats.PLAYER.battlefield.some((p) => p.instanceId === 'bs1'),
    true,
    'Baneslayer Angel (Iniciativa 5/5) sobrevive contra Serra Angel 4/4'
  );
  assert.equal(
    combat.seats.AI_1.battlefield.some((p) => p.instanceId === 'serra_opp'),
    false,
    'Serra Angel morre no passo de Iniciativa (510.4)'
  );
  assert.equal(combat.seats.PLAYER.life, 25, 'Baneslayer Angel (5/5) cura +5 HP (todo seu poder causado a Serra 4/4) via Lifelink oficial');
  console.log('✔ 6. First Strike (510.4), Questing Beast e Lifelink com HP exato OK');

  // 6. Token displayName isolation (NEVER Savannah Lions / Rastejador)
  let tokState = arenaCreateToken(combat, 'PLAYER', 'SOLDIER');
  tokState = arenaCreateToken(tokState, 'PLAYER', 'ZOMBIE');
  const soldierTok = tokState.seats.PLAYER.battlefield.find((p) => p.tokenName === 'Ficha Soldado 1/1');
  const zombieTok = tokState.seats.PLAYER.battlefield.find((p) => p.tokenName === 'Ficha Zumbi 2/2');
  assert.ok(soldierTok && soldierTok.cardId === 'token-soldier', 'Ficha Soldado usa token-soldier (nunca savannah-lions)');
  assert.ok(zombieTok && zombieTok.cardId === 'token-zombie', 'Ficha Zumbi usa token-zombie (nunca gravecrawler)');
  console.log('✔ 7. Isolamento de Tokens (0 colisão com catálogo real) OK');

  // 7. Commander cast onto Stack (903.8) + Commander Validation (903.3 / 903.5b / 903.5c / Banlist)
  let cmdState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    rulesMode: 'OFFICIAL_MTG',
    playerCommanderId: 'thalia-guardian',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
  });
  cmdState.seats.PLAYER.manaPool.W = 2;
  cmdState = arenaCastCommander(cmdState, 'PLAYER');
  assert.equal(cmdState.stack.length, 1, 'Conjuração de Comandante em OFFICIAL_MTG deve entrar na Pilha!');
  assert.equal(cmdState.stack[0].kind, 'COMMANDER');
  cmdState = arenaResolveTopOfStack(cmdState);
  assert.equal(cmdState.stack.length, 0);
  assert.equal(
    cmdState.seats.PLAYER.battlefield.some((p) => p.cardId === 'thalia-guardian' && p.isCommander),
    true,
    'Comandante resolve da Pilha com isCommander: true'
  );

  assert.equal(
    validateCommanderDeckOfficial([{ cardId: 'plains', qty: 39 }], 'sun-titan-warden').valid,
    false,
    'Sun Titan (não-lendário) deve ser rejeitado como Comandante (903.3)'
  );
  assert.equal(
    validateCommanderDeckOfficial([{ cardId: 'plains', qty: 39 }], 'gideon-blackblade').valid,
    false,
    'Gideon (Planeswalker) deve ser rejeitado como Comandante (903.3)'
  );
  assert.equal(
    validateCommanderDeckOfficial(
      [
        { cardId: 'plains', qty: 37 },
        { cardId: 'swords-to-plowshares', qty: 2 },
      ],
      'thalia-guardian'
    ).valid,
    false,
    'Singleton (903.5b) deve rejeitar 2 cópias de Swords to Plowshares'
  );
  assert.equal(
    validateCommanderDeckOfficial(
      [
        { cardId: 'plains', qty: 38 },
        { cardId: 'lightning-bolt', qty: 1 },
      ],
      'thalia-guardian'
    ).valid,
    false,
    'Identidade de Cor (903.5c) deve rejeitar Lightning Bolt em deck mono-W'
  );
  assert.equal(
    validateCommanderDeckOfficial(
      [
        { cardId: 'forest', qty: 38 },
        { cardId: 'primeval-titan', qty: 1 },
      ],
      'questing-beast-perim'
    ).valid,
    false,
    'Banlist Commander (Dez/2026) deve rejeitar Primeval Titan'
  );
  console.log('✔ 8. Commander na Pilha + Validação 903.3 / 903.5b / 903.5c / Banlist OK');

  // 8. Two-Headed Giant (810.4 shared 30 HP & 810.8a shared defeat)
  const thg = createArenaDuel({
    format: '2V2',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    twoHeadedGiant: true,
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
  });
  assert.equal(thg.seats.PLAYER.life, 30, '2HG inicia com 30 HP compartilhado');
  assert.equal(thg.seats.ALLY.life, 30, '2HG aliado compartilha 30 HP');
  console.log('✔ 9. Two-Headed Giant (810.4 / 810.8a) OK');

  // 9. Liliana +1 creates Zombie 2/2 (NO Amass) & Chandra/Jace/Bolas loyalty check
  let pwState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
  });
  pwState.seats.PLAYER.battlefield.push(
    makePerm('lil1', 'liliana-dreadhorde-general', 'PLAYER', {
      counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 6, charge: 0 },
    })
  );
  pwState = arenaActivateLoyalty(pwState, 'PLAYER', 'lil1', 'PLUS_1');
  assert.equal(
    pwState.seats.PLAYER.battlefield.some((p) => p.cardId === 'token-zombie'),
    true,
    'Liliana +1 cria Ficha Zumbi 2/2 oficial'
  );
  assert.equal(
    pwState.seats.PLAYER.battlefield.some((p) => p.isArmy),
    false,
    'Liliana NÃO usa Amass/Arregimentar em OFFICIAL_MTG'
  );
  // Cannot activate twice in same turn
  const beforeSecond = pwState.seats.PLAYER.battlefield.length;
  pwState = arenaActivateLoyalty(pwState, 'PLAYER', 'lil1', 'PLUS_1');
  assert.equal(pwState.seats.PLAYER.battlefield.length, beforeSecond, 'Lealdade 1× por turno');

  // 10. HP Delta Reconciliation check
  const hpSum = combat.hpHistory
    .filter((h) => h.targetSeatId === 'PLAYER')
    .reduce((acc, h) => acc + h.delta, 0);
  assert.equal(
    combat.seats.PLAYER.life,
    Math.max(0, (combat.startingHpBySeat?.PLAYER ?? 20) + hpSum),
    'Reconciliação exata de HP (tolerância zero)'
  );
  console.log('✔ 10. Liliana Oracle + Lealdade 1×/turno + Reconciliação exata de HP OK');

  // 11. Multi-color / Dual Lands (e.g. Undercity Sewers: {U} or {B}) + Smart Auto-Tap
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_undercity-sewers',
          name: 'Undercity Sewers',
          colors: ['C'], // simulate previously cached dynamic card with colors=['C']
          manaCost: '',
          cmc: 0,
          type: 'LAND',
          keywords: [],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 40,
          goldPrice: 120,
          tierCap: 'RARE',
          regionTag: 'MKM',
        },
        exactName: 'Undercity Sewers',
        imageSmall: 'https://cards.scryfall.io/small/front/2/b/2b5801fb-2026-4f25-98bc-ebb2f95db84b.jpg',
        imageNormal: 'https://cards.scryfall.io/normal/front/2/b/2b5801fb-2026-4f25-98bc-ebb2f95db84b.jpg',
        imageArtCrop: 'https://cards.scryfall.io/art_crop/front/2/b/2b5801fb-2026-4f25-98bc-ebb2f95db84b.jpg',
        setCode: 'MKM',
        collectorNumber: '270',
        oracleText: '({T}: Add {U} or {B}.)\nThis land enters tapped.\nWhen this land enters, surveil 1.',
        typeLine: 'Land — Island Swamp',
      },
    ],
    false
  );
  const sewersDef = CARDS_BY_ID.get('sf_undercity-sewers')!;
  assert.deepEqual(
    getProducibleManaColors(sewersDef),
    ['U', 'B'],
    'Undercity Sewers deve produzir exatamente {U} e {B}'
  );

  let dualState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  dualState = {
    ...dualState,
    seats: {
      ...dualState.seats,
      PLAYER: {
        ...dualState.seats.PLAYER,
        battlefield: [
          makePerm('sewers-1', 'sf_undercity-sewers', 'PLAYER'),
          makePerm('sewers-2', 'sf_undercity-sewers', 'PLAYER'),
        ],
      },
    },
  };
  const tappedBlack = arenaTapMana(dualState, 'PLAYER', 'sewers-1', 'B');
  assert.equal(tappedBlack.seats.PLAYER.manaPool.B, 1, 'Escolha manual {B} deve gerar 1 mana preto');
  assert.equal(tappedBlack.seats.PLAYER.manaPool.U, 0, 'Escolha manual {B} não deve gerar mana azul');

  const tappedBlue = arenaTapMana(tappedBlack, 'PLAYER', 'sewers-2', 'U');
  assert.equal(tappedBlue.seats.PLAYER.manaPool.U, 1, 'Escolha manual {U} deve gerar 1 mana azul');

  const blackTwoDrop = CARDS_BY_ID.get('gifted-aetherborn')!; // {B}{B}
  const autoPlan = planSmartAutoTap(dualState, 'PLAYER', blackTwoDrop);
  assert.equal(autoPlan.canAfford, true, 'Smart Auto-Tap deve pagar {B}{B} usando 2× Undercity Sewers');
  assert.deepEqual(
    autoPlan.tapChoices.map((c) => c.color),
    ['B', 'B'],
    'Smart Auto-Tap deve virar ambas Undercity Sewers especificamente para {B}'
  );
  console.log('✔ 11. Terras Duplas / Multicoloridas (Undercity Sewers {U}/{B}) + Smart Auto-Tap OK');

  // 12. Roguelike Tower 3-Slot Random Modifiers (50 Modifiers: P01-P25 & N01-N25, Slot 3 Mid-Match Anomaly)
  assert.equal(POSITIVE_TOWER_MODIFIERS.length, 25, 'Devem existir 25 modificadores positivos (P01–P25)');
  assert.equal(NEGATIVE_TOWER_MODIFIERS.length, 25, 'Devem existir 25 modificadores negativos (N01–N25)');
  assert.equal(ALL_TOWER_MODIFIERS.length, 50, 'Total de 50 modificadores da Torre');
  for (let i = 0; i < 40; i += 1) {
    const rolled = rollInitialTowerModifiers('PLAYER', 'AI_1');
    assert.notEqual(rolled.slot1.modifierId, rolled.slot2.modifierId, 'Slots 1 e 2 nunca repetem o mesmo modificador');
    assert.ok(
      !(rolled.slot1.rank === 3 && rolled.slot2.rank === 3 && rolled.slot1.polarity !== rolled.slot2.polarity),
      'Guarda de equilíbrio: nunca 3★ Negativo contra 3★ Positivo no setup inicial'
    );
  }
  const towerDuel = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    enableTowerModifiers: true,
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  assert.ok(towerDuel.towerModifiers?.enabled, 'Modificadores da Torre devem estar ativos');
  assert.equal(towerDuel.towerModifiers?.slot3Triggered, false, 'Slot 3 deve começar selado');
  assert.ok(
    (towerDuel.towerModifiers?.slot3TriggerTurn ?? 0) >= 2 &&
      (towerDuel.towerModifiers?.slot3TriggerTurn ?? 0) <= 7,
    'Turno secreto da Anomalia (Slot 3) deve estar entre 2 e 7'
  );
  assert.ok(
    (towerDuel.towerModifiers?.slot3TriggerHpRatio ?? 0) >= 0.35 &&
      (towerDuel.towerModifiers?.slot3TriggerHpRatio ?? 0) <= 0.75,
    'Limiar secreto de HP da Anomalia (Slot 3) deve estar entre 35% e 75%'
  );
  // Dropping PLAYER from 20 to 6 (30% HP, guaranteed <= any random ratio 35%..75%) must trigger Slot 3!
  const afterDropHp = applyHpDelta(towerDuel, 'PLAYER', -14, 'Teste Anomalia Imprevisível');
  assert.equal(afterDropHp.towerModifiers?.slot3Triggered, true, 'Slot 3 deve disparar ao cruzar o limiar secreto de HP');
  assert.ok(afterDropHp.towerModifiers?.slot3, 'Slot 3 deve estar preenchido com uma Anomalia sorteada');
  console.log('✔ 12. Modificadores Roguelike da Torre (50 efeitos, 3 slots, Anomalia imprevisível) OK');

  // 13. Strict Format Enforcement for NPC Decks across PAUPER, STANDARD, MODERN, LEGACY, COMMANDER
  const dirtyNpcCards = [
    'sol-ring',
    'black-lotus-relic',
    'primeval-titan',
    'sheoldred-apocalypse',
    'sheoldred-apocalypse',
    'lightning-bolt',
    'brainstorm',
    'swords-to-plowshares',
    'swamp',
    'island',
  ];
  for (const fmt of ['PAUPER', 'STANDARD', 'MODERN', 'LEGACY', 'COMMANDER', 'CASUAL'] as MtgFormatId[]) {
    const built = buildLegalNpcDeckForFormat(
      [...dirtyNpcCards, 'sensei-das-sombras-do-esgoto'],
      fmt
    );
    for (const cid of built.deckCardIds) {
      assert.equal(
        isOfficialMtgCard(cid),
        true,
        `NPC em ${fmt} nunca deve usar carta inventada (${cid})`
      );
    }
    const counts = new Map<string, number>();
    for (const cid of built.deckCardIds) counts.set(cid, (counts.get(cid) ?? 0) + 1);
    const entries = Array.from(counts.entries()).map(([cardId, qty]) => ({ cardId, qty }));
    const res = validateDeckForFormat(entries, fmt);
    assert.equal(
      res.legal,
      true,
      `Deck de NPC no formato ${fmt} deve ter 0 violações (erros: ${res.violations.map((v) => v.reasonPt).join('; ')})`
    );
    if (fmt === 'COMMANDER') {
      assert.ok(built.commanderCardId, 'NPC em Commander deve ter um Comandante lendário válido');
      const cmdCheck = validateCommanderDeckOfficial(entries, built.commanderCardId!);
      assert.equal(
        cmdCheck.valid,
        true,
        `Deck de NPC em Commander deve passar na auditoria 903 oficial (erros: ${cmdCheck.violations.join('; ')})`
      );
    }
  }
  console.log('✔ 13. Decks de NPC 100% válidos em PAUPER, STANDARD, MODERN, LEGACY e COMMANDER OK');

  // 14. Universal Oracle Activated Abilities (Stadium Headliner: {1}{R}, Sacrifice: damage = creatures)
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_stadium-headliner',
          name: 'Stadium Headliner',
          colors: ['R'],
          manaCost: '{R}',
          cmc: 1,
          type: 'CREATURE',
          power: 1,
          toughness: 1,
          keywords: ['Mobilize'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 15,
          goldPrice: 45,
          tierCap: 'RARE',
          regionTag: 'TDM',
        },
        exactName: 'Stadium Headliner',
        imageSmall: 'https://cards.scryfall.io/small/front/3/7/37d4ab2a-a06a-4768-b5e1-e1def957d7f4.jpg',
        imageNormal: 'https://cards.scryfall.io/normal/front/3/7/37d4ab2a-a06a-4768-b5e1-e1def957d7f4.jpg',
        imageArtCrop: 'https://cards.scryfall.io/art_crop/front/3/7/37d4ab2a-a06a-4768-b5e1-e1def957d7f4.jpg',
        setCode: 'TDM',
        collectorNumber: '122',
        oracleText:
          'Mobilize 1 (Whenever this creature attacks, create a tapped and attacking 1/1 red Warrior creature token. Sacrifice it at the beginning of the next end step.)\n{1}{R}, Sacrifice this creature: It deals damage equal to the number of creatures you control to target creature.',
        typeLine: 'Creature — Goblin Warrior',
      },
    ],
    false
  );
  const headlinerDef = CARDS_BY_ID.get('sf_stadium-headliner')!;
  const headlinerAbilities = parseCardActivatedAbilities(headlinerDef);
  assert.equal(headlinerAbilities.length, 1, 'Stadium Headliner deve ter 1 habilidade ativada parseada');
  assert.equal(headlinerAbilities[0].manaCost, '{1}{R}');
  assert.equal(headlinerAbilities[0].requiresSacrificeSelf, true);
  assert.equal(headlinerAbilities[0].effectKind, 'DAMAGE_CREATURES_COUNT');

  let actState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('mountain'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  actState = {
    ...actState,
    seats: {
      ...actState.seats,
      PLAYER: {
        ...actState.seats.PLAYER,
        battlefield: [
          makePerm('m-1', 'mountain', 'PLAYER'),
          makePerm('m-2', 'mountain', 'PLAYER'),
          makePerm('sh-1', 'sf_stadium-headliner', 'PLAYER'),
          makePerm('gg-1', 'goblin-guide', 'PLAYER'),
          makePerm('gg-2', 'goblin-guide', 'PLAYER'),
          makePerm('gg-3', 'goblin-guide', 'PLAYER'),
        ],
      },
      AI_1: {
        ...actState.seats.AI_1,
        battlefield: [makePerm('opp-1', 'vampire-nighthawk', 'AI_1')], // 2/3
      },
    },
  };
  const shPerm = actState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sh-1')!;
  assert.equal(
    arenaCanAffordActivatedAbility(actState, 'PLAYER', shPerm, headlinerAbilities[0]),
    true,
    'Deve conseguir pagar {1}{R} via Smart Auto-Tap'
  );
  const afterAct = arenaActivateCardAbilitySmart(
    actState,
    'PLAYER',
    'sh-1',
    headlinerAbilities[0],
    { seatId: 'AI_1', permanentId: 'opp-1' }
  );
  assert.equal(
    afterAct.seats.PLAYER.battlefield.some((p) => p.instanceId === 'sh-1'),
    false,
    'Stadium Headliner deve ser sacrificado ao ativar a habilidade'
  );
  assert.equal(
    afterAct.seats.AI_1.battlefield.some((p) => p.instanceId === 'opp-1'),
    false,
    'Criatura inimiga 2/3 deve morrer ao sofrer dano igual às criaturas controladas'
  );
  console.log('✔ 14. Habilidades Ativadas Universais via Oracle (Stadium Headliner + Auto-Tap) OK');

  // 15. Sagas (Rule 714), Vehicles (Crew N — Rule 702.122), and Classes (Level Up)
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_fable-mirror-breaker',
          name: 'Fable of the Mirror-Breaker',
          colors: ['R'],
          manaCost: '{2}{R}',
          cmc: 3,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 80,
          goldPrice: 200,
          tierCap: 'RARE',
          regionTag: 'NEO',
        },
        exactName: 'Fable of the Mirror-Breaker',
        imageSmall: 'https://cards.scryfall.io/small/front/2/4/24c0d87b-0049-4beb-b9cb-6f813b7aa7dc.jpg',
        imageNormal: 'https://cards.scryfall.io/normal/front/2/4/24c0d87b-0049-4beb-b9cb-6f813b7aa7dc.jpg',
        imageArtCrop: 'https://cards.scryfall.io/art_crop/front/2/4/24c0d87b-0049-4beb-b9cb-6f813b7aa7dc.jpg',
        setCode: 'NEO',
        collectorNumber: '141',
        oracleText:
          'I — Create a 2/2 red Goblin Shaman creature token.\nII — Draw two cards.\nIII — Put a +1/+1 counter on target creature you control.',
        typeLine: 'Enchantment — Saga',
      },
      {
        card: {
          id: 'sf_smugglers-copter',
          name: "Smuggler's Copter",
          colors: ['C'],
          manaCost: '{2}',
          cmc: 2,
          type: 'ARTIFACT',
          power: 3,
          toughness: 3,
          keywords: ['Flying'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 30,
          goldPrice: 90,
          tierCap: 'RARE',
          regionTag: 'KLD',
        },
        exactName: "Smuggler's Copter",
        imageSmall: 'https://cards.scryfall.io/small/front/2/6/2680ed41-da35-475a-9d80-ae2f4686feed.jpg',
        imageNormal: 'https://cards.scryfall.io/normal/front/2/6/2680ed41-da35-475a-9d80-ae2f4686feed.jpg',
        imageArtCrop: 'https://cards.scryfall.io/art_crop/front/2/6/2680ed41-da35-475a-9d80-ae2f4686feed.jpg',
        setCode: 'KLD',
        collectorNumber: '235',
        oracleText: 'Flying\nCrew 1 (Tap any number of creatures you control with total power 1 or more: This Vehicle becomes an artifact creature until end of turn.)',
        typeLine: 'Artifact — Vehicle',
      },
      {
        card: {
          id: 'sf_ranger-class',
          name: 'Ranger Class',
          colors: ['G'],
          manaCost: '{1}{G}',
          cmc: 2,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 25,
          goldPrice: 80,
          tierCap: 'RARE',
          regionTag: 'AFR',
        },
        exactName: 'Ranger Class',
        imageSmall: 'https://cards.scryfall.io/small/front/7/c/7ca392ca-3219-4694-9a74-aa079c76b91e.jpg',
        imageNormal: 'https://cards.scryfall.io/normal/front/7/c/7ca392ca-3219-4694-9a74-aa079c76b91e.jpg',
        imageArtCrop: 'https://cards.scryfall.io/art_crop/front/7/c/7ca392ca-3219-4694-9a74-aa079c76b91e.jpg',
        setCode: 'AFR',
        collectorNumber: '202',
        oracleText:
          'When this Class enters, create a 2/2 green Wolf creature token.\n{1}{G}: Level 2\nPut a +1/+1 counter on target creature you control.\n{3}{G}: Level 3\nDraw a card.',
        typeLine: 'Enchantment — Class',
      },
    ],
    false
  );

  // 15A: Saga enters battlefield (not graveyard!), triggers Cap I, advances Cap II & III, sacrifices after III
  let sagaState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('mountain'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  sagaState = {
    ...sagaState,
    seats: {
      ...sagaState.seats,
      PLAYER: {
        ...sagaState.seats.PLAYER,
        hand: ['sf_fable-mirror-breaker'],
        manaPool: { W: 0, U: 0, B: 0, R: 3, G: 0, C: 0 },
      },
    },
  };
  sagaState = arenaPushSpellToStack(sagaState, 'PLAYER', 'sf_fable-mirror-breaker');
  sagaState = arenaResolveTopOfStack(sagaState);
  const sagaPerm = sagaState.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'sf_fable-mirror-breaker'
  );
  assert.ok(sagaPerm, 'Saga deve permanecer no campo de batalha (nunca ir direto pro cemitério)');
  assert.equal(sagaPerm.counters.charge, 1, 'Saga deve entrar com 1 marcador de Conhecimento (Cap. I)');
  assert.ok(
    sagaState.seats.PLAYER.battlefield.some((p) => p.isToken),
    'Capítulo I da Saga deve criar a ficha imediatamente ao entrar'
  );
  // Advance to AI_1 turn, then back to PLAYER turn -> Cap II (Lore = 2)
  sagaState = arenaPassTurn(sagaState);
  sagaState = arenaPassTurn(sagaState);
  const sagaCh2 = sagaState.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'sf_fable-mirror-breaker'
  );
  assert.equal(sagaCh2?.counters.charge, 2, 'Saga deve avançar para Capítulo II na volta do turno');
  // Advance to AI_1 turn, then back to PLAYER turn -> Cap III -> auto-sacrifice!
  sagaState = arenaPassTurn(sagaState);
  sagaState = arenaPassTurn(sagaState);
  assert.equal(
    sagaState.seats.PLAYER.battlefield.some((p) => p.cardId === 'sf_fable-mirror-breaker'),
    false,
    'Saga deve ser sacrificada automaticamente após o capítulo final (Regra 704.5s)'
  );
  assert.ok(
    sagaState.seats.PLAYER.graveyard.includes('sf_fable-mirror-breaker'),
    'Saga sacrificada deve ir para o cemitério'
  );

  // 15A-2: The Naked Time (Cap I -> Mountain tapped on battlefield, Cap II -> ETB +1/+1 & Haste, Cap III -> Sacrifice land)
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_the-naked-time',
          name: 'The Naked Time',
          colors: ['R'],
          manaCost: '{1}{R}',
          cmc: 2,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 30,
          tierCap: 'UNCOMMON',
          regionTag: 'STR',
        },
        exactName: 'The Naked Time',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '99',
        oracleText:
          '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Search your library for a basic Mountain card, put it onto the battlefield tapped, then shuffle.\nII — Whenever a creature you control enters this turn, put a +1/+1 counter on it and it gains haste until end of turn.\nIII — Sacrifice a land.',
        typeLine: 'Enchantment — Saga',
      },
    ],
    false
  );
  let ntState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('mountain'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  ntState = {
    ...ntState,
    seats: {
      ...ntState.seats,
      PLAYER: {
        ...ntState.seats.PLAYER,
        hand: ['sf_the-naked-time', 'savannah-lions'],
        manaPool: { W: 1, U: 0, B: 0, R: 2, G: 0, C: 0 },
      },
    },
  };
  ntState = arenaResolveTopOfStack(arenaPushSpellToStack(ntState, 'PLAYER', 'sf_the-naked-time'));
  const rampedMtn = ntState.seats.PLAYER.battlefield.find((p) => p.cardId === 'mountain');
  assert.ok(rampedMtn, 'The Naked Time Cap. I deve buscar uma Mountain do grimório e colocar no campo');
  assert.equal(rampedMtn.tapped, true, 'Mountain buscada por The Naked Time Cap. I entra virada');
  // Next player turn -> Cap II (creatures entering this turn get +1/+1 counter & Haste!)
  ntState = arenaPassTurn(ntState);
  ntState = arenaPassTurn(ntState);
  ntState = {
    ...ntState,
    seats: {
      ...ntState.seats,
      PLAYER: {
        ...ntState.seats.PLAYER,
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  ntState = arenaResolveTopOfStack(arenaPushSpellToStack(ntState, 'PLAYER', 'savannah-lions'));
  const lion = ntState.seats.PLAYER.battlefield.find((p) => p.cardId === 'savannah-lions')!;
  assert.equal(lion.counters.plusOne, 1, 'The Naked Time Cap. II deve dar marcador +1/+1 à criatura que entra');
  assert.equal(lion.summoningSickness, false, 'The Naked Time Cap. II deve conceder Ímpeto à criatura que entra');
  // Next player turn -> Cap III (Sacrifice a land + Saga sacrifices itself)
  ntState = arenaPassTurn(ntState);
  ntState = arenaPassTurn(ntState);
  assert.equal(
    ntState.seats.PLAYER.battlefield.some((p) => p.cardId === 'mountain'),
    false,
    'The Naked Time Cap. III deve sacrificar 1 terreno'
  );
  assert.equal(
    ntState.seats.PLAYER.battlefield.some((p) => p.cardId === 'sf_the-naked-time'),
    false,
    'The Naked Time deve se sacrificar após Cap. III'
  );

  // 15B: Vehicle Crew 1 -> becomes creature -> reverts on passTurn
  let vehState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  vehState = {
    ...vehState,
    seats: {
      ...vehState.seats,
      PLAYER: {
        ...vehState.seats.PLAYER,
        battlefield: [
          makePerm('veh-1', 'sf_smugglers-copter', 'PLAYER'),
          makePerm('pilot-1', 'llanowar-elves', 'PLAYER'),
        ],
      },
    },
  };
  const vehBefore = vehState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'veh-1')!;
  assert.equal(
    isPermanentCurrentlyCreature(vehState, vehBefore),
    false,
    'Veículo não tripulado NÃO é criatura'
  );
  assert.equal(arenaCanCrewVehicle(vehState, 'PLAYER', vehBefore), true, 'Deve poder tripular com Elfo 1/1');
  vehState = arenaCrewVehicle(vehState, 'PLAYER', 'veh-1');
  const vehAfter = vehState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'veh-1')!;
  assert.equal(
    isPermanentCurrentlyCreature(vehState, vehAfter),
    true,
    'Veículo tripulado passa a ser criatura até o fim do turno'
  );
  assert.equal(
    vehState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'pilot-1')?.tapped,
    true,
    'Criatura piloto deve virar ao tripular o Veículo'
  );
  vehState = arenaPassTurn(vehState);
  const vehNextTurn = vehState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'veh-1')!;
  assert.equal(
    isPermanentCurrentlyCreature(vehState, vehNextTurn),
    false,
    'Veículo volta a ser artefato não-criatura no fim do turno'
  );

  // 15C: Class enters at Level 1 and levels up to Level 2 via Smart Auto-Tap
  let clsState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  clsState = {
    ...clsState,
    seats: {
      ...clsState.seats,
      PLAYER: {
        ...clsState.seats.PLAYER,
        hand: ['sf_ranger-class'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
        battlefield: [
          makePerm('f-1', 'forest', 'PLAYER'),
          makePerm('f-2', 'forest', 'PLAYER'),
        ],
      },
    },
  };
  clsState = arenaPushSpellToStack(clsState, 'PLAYER', 'sf_ranger-class');
  clsState = arenaResolveTopOfStack(clsState);
  const clsPerm = clsState.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_ranger-class')!;
  assert.ok(clsPerm, 'Classe deve permanecer no campo de batalha');
  assert.equal(clsPerm.counters.charge, 1, 'Classe entra no Nível 1');
  const nextLvl = arenaGetNextClassLevel(clsState, 'PLAYER', clsPerm);
  assert.equal(nextLvl?.level, 2);
  assert.equal(nextLvl?.canAfford, true, 'Deve conseguir pagar Nível 2 via Smart Auto-Tap');
  clsState = arenaLevelUpClassSmart(clsState, 'PLAYER', clsPerm.instanceId);
  const clsLvl2 = clsState.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_ranger-class')!;
  assert.equal(clsLvl2.counters.charge, 2, 'Classe deve evoluir para Nível 2');
  console.log('✔ 15. Sagas (Cap. I–III + Sacrifício), Veículos (Tripular N) e Classes (Nível 1→2) OK');

  // 16. Universal Oracle Engine: Flash (Lampejo), ETB Tap, ETB Hexproof, ETB Hand Exile,
  // Modal Instants, Stun Counters (Rule 122.1d), Kicker/Reforçar (-2/-2 -> -6/-6), and Token-Creating Instants
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_saru-destemido',
          name: 'Saru, Destemido',
          colors: ['G'],
          manaCost: '{2}{G}',
          cmc: 3,
          type: 'CREATURE',
          power: 3,
          toughness: 2,
          keywords: ['Flash'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 20,
          goldPrice: 60,
          tierCap: 'RARE',
          regionTag: 'STR',
        },
        exactName: 'Saru, Destemido',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '1',
        oracleText: 'Lampejo\nQuando Saru entra, outra criatura alvo que você controla ganha resistência a magia até o final do turno.',
        typeLine: 'Legendary Creature — Kelpien Officer',
      },
      {
        card: {
          id: 'sf_zangao-irritante',
          name: 'Zangão Irritante',
          colors: ['W'],
          manaCost: '{1}{W}',
          cmc: 2,
          type: 'CREATURE',
          power: 2,
          toughness: 2,
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 5,
          goldPrice: 15,
          tierCap: 'COMMON',
          regionTag: 'STR',
        },
        exactName: 'Zangão Irritante',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '2',
        oracleText: 'Quando esta criatura entrar, vire a criatura alvo que um oponente controla.',
        typeLine: 'Artifact Creature — Borg',
      },
      {
        card: {
          id: 'sf_zero-sensitivo',
          name: 'Zero, Sensitivo Incorpóreo',
          colors: ['W', 'B'],
          manaCost: '{1}{W}{B}',
          cmc: 3,
          type: 'CREATURE',
          power: 2,
          toughness: 2,
          keywords: ['Lifelink'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 25,
          goldPrice: 70,
          tierCap: 'RARE',
          regionTag: 'STR',
        },
        exactName: 'Zero, Sensitivo Incorpóreo',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '3',
        oracleText: 'Vínculo com a vida\nQuando Zero entrar, olhe a mão do oponente alvo. Você pode exilar um card não de terreno da mão dele.',
        typeLine: 'Legendary Artifact Creature — Medusan Scientist',
      },
      {
        card: {
          id: 'sf_primeira-diretriz',
          name: 'Considere a Primeira Diretriz',
          colors: ['U'],
          manaCost: '{2}{U}',
          cmc: 3,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 15,
          goldPrice: 45,
          tierCap: 'RARE',
          regionTag: 'STR',
        },
        exactName: 'Considere a Primeira Diretriz',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '4',
        oracleText:
          'Escolha um —\n• Interferir — Anule a mágica alvo, a menos que seu controlador pague {3}.\n• Observar — Vire até uma criatura alvo e coloque um marcador de atordoamento nela. Compre um card.',
        typeLine: 'Instant',
      },
      {
        card: {
          id: 'sf_ejetar-reator',
          name: 'Ejetar o Reator de Dobra',
          colors: ['B'],
          manaCost: '{1}{B}',
          cmc: 2,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 8,
          goldPrice: 25,
          tierCap: 'UNCOMMON',
          regionTag: 'STR',
        },
        exactName: 'Ejetar o Reator de Dobra',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '5',
        oracleText:
          'Reforçar — Sacrifique um artefato ou uma criatura.\nA criatura alvo recebe -2/-2 até o final do turno. Se esta mágica foi reforçada, em vez disso, aquela criatura recebe -6/-6 até o final do turno.',
        typeLine: 'Instant',
      },
      {
        card: {
          id: 'sf_efeito-genesis',
          name: 'Efeito Gênesis',
          colors: ['R'],
          manaCost: '{4}{R}',
          cmc: 5,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 20,
          goldPrice: 60,
          tierCap: 'RARE',
          regionTag: 'STR',
        },
        exactName: 'Efeito Gênesis',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'STR',
        collectorNumber: '6',
        oracleText:
          'Efeito Gênesis causa 6 pontos de dano à criatura alvo. Destrua o terreno alvo que você controla. Crie uma ficha de terreno Planeta virada com o nome Novo Planeta, com "{T}: Adicione um mana de qualquer cor".',
        typeLine: 'Instant',
      },
    ],
    false
  );

  // 16A: Saru (Flash on opponent's turn + Hexproof ETB)
  let oraState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  oraState = {
    ...oraState,
    activeSeatId: 'AI_1', // opponent's turn!
    phase: 'COMBAT_DECLARE_BLOCKERS',
    seats: {
      ...oraState.seats,
      PLAYER: {
        ...oraState.seats.PLAYER,
        hand: ['sf_saru-destemido'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 3, C: 0 },
        battlefield: [makePerm('ally-1', 'llanowar-elves', 'PLAYER')],
      },
    },
  };
  oraState = arenaPushSpellToStack(oraState, 'PLAYER', 'sf_saru-destemido');
  assert.equal(oraState.stack.length, 1, 'Criatura com Lampejo (Saru) deve entrar na pilha no turno do oponente');
  oraState = arenaResolveTopOfStack(oraState);
  const allyAfterSaru = oraState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'ally-1')!;
  assert.equal(
    arenaHasKeyword(allyAfterSaru, 'hexproof'),
    true,
    'ETB de Saru deve conceder Resistência a Magia (Hexproof) a outra criatura controlada'
  );

  // 16B: Zangão Irritante (ETB taps enemy creature) + Zero (ETB exiles nonland from enemy hand)
  oraState = {
    ...oraState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...oraState.seats,
      PLAYER: {
        ...oraState.seats.PLAYER,
        hand: ['sf_zangao-irritante', 'sf_zero-sensitivo'],
        manaPool: { W: 3, U: 0, B: 2, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...oraState.seats.AI_1,
        hand: ['lightning-bolt'],
        battlefield: [makePerm('enemy-cr-1', 'serra-angel', 'AI_1')],
      },
    },
  };
  oraState = arenaResolveTopOfStack(arenaPushSpellToStack(oraState, 'PLAYER', 'sf_zangao-irritante'));
  assert.equal(
    oraState.seats.AI_1.battlefield.find((p) => p.instanceId === 'enemy-cr-1')?.tapped,
    true,
    'ETB de Zangão Irritante deve virar criatura inimiga'
  );
  oraState = arenaResolveTopOfStack(arenaPushSpellToStack(oraState, 'PLAYER', 'sf_zero-sensitivo'));
  assert.ok(
    oraState.pendingHandReveal,
    'ETB de Zero deve abrir o modal interativo de Mão Revelada do oponente para PLAYER'
  );
  assert.equal(oraState.pendingHandReveal.action, 'EXILE_NONLAND');
  oraState = arenaResolveHandReveal(oraState, 0);
  assert.equal(oraState.pendingHandReveal, null, 'Modal de Mão Revelada fecha após a escolha');
  assert.ok(
    oraState.seats.AI_1.exile.includes('lightning-bolt'),
    'Carta escolhida na Mão Revelada de Zero deve ir para o exílio do oponente'
  );

  // 16C: Considere a Primeira Diretriz (Modal: Observar -> Tap + Stun Counter + Draw; Stun blocks untap!)
  const handBeforeObs = oraState.seats.PLAYER.hand.length;
  oraState = {
    ...oraState,
    seats: {
      ...oraState.seats,
      PLAYER: {
        ...oraState.seats.PLAYER,
        hand: [...oraState.seats.PLAYER.hand, 'sf_primeira-diretriz'],
        manaPool: { W: 0, U: 3, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  oraState = arenaResolveTopOfStack(arenaPushSpellToStack(oraState, 'PLAYER', 'sf_primeira-diretriz'));
  const stunnedEnemy = oraState.seats.AI_1.battlefield.find((p) => p.instanceId === 'enemy-cr-1')!;
  assert.equal(stunnedEnemy.counters.stun, 1, 'Considere a Primeira Diretriz (Observar) deve colocar 1 marcador de atordoamento');
  assert.equal(oraState.seats.PLAYER.hand.length, handBeforeObs + 1, 'Observar deve comprar 1 carta');
  oraState = arenaPassTurn(oraState); // AI_1 untap step -> stun counter removed, creature STAYS tapped!
  const afterUntapEnemy = oraState.seats.AI_1.battlefield.find((p) => p.instanceId === 'enemy-cr-1')!;
  assert.equal(afterUntapEnemy.tapped, true, 'Criatura com marcador de atordoamento permanece virada na etapa de desvirar (Regra 122.1d)');
  assert.equal(afterUntapEnemy.counters.stun ?? 0, 0, 'Marcador de atordoamento é removido ao impedir o desvirar');

  // 16D: Ejetar o Reator de Dobra (Reforçar sacrificando criatura 1/1 -> -6/-6 mata criatura 4/4!)
  oraState = {
    ...oraState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...oraState.seats,
      PLAYER: {
        ...oraState.seats.PLAYER,
        hand: ['sf_ejetar-reator'],
        manaPool: { W: 0, U: 0, B: 2, R: 0, G: 0, C: 0 },
        battlefield: [makePerm('sac-elf', 'llanowar-elves', 'PLAYER')],
      },
      AI_1: {
        ...oraState.seats.AI_1,
        battlefield: [makePerm('big-4-4', 'serra-angel', 'AI_1')],
      },
    },
  };
  oraState = arenaResolveTopOfStack(arenaPushSpellToStack(oraState, 'PLAYER', 'sf_ejetar-reator'));
  assert.equal(
    oraState.seats.AI_1.battlefield.some((p) => p.instanceId === 'big-4-4'),
    false,
    'Ejetar o Reator de Dobra reforçado (-6/-6) deve eliminar criatura 4/4'
  );

  // 16E: Efeito Gênesis (6 dano + destrói terreno próprio + cria ficha de terreno virada Novo Planeta que gera qualquer cor)
  oraState = {
    ...oraState,
    seats: {
      ...oraState.seats,
      PLAYER: {
        ...oraState.seats.PLAYER,
        hand: ['sf_efeito-genesis'],
        manaPool: { W: 0, U: 0, B: 0, R: 5, G: 0, C: 0 },
        battlefield: [makePerm('my-mtn', 'mountain', 'PLAYER')],
      },
      AI_1: {
        ...oraState.seats.AI_1,
        battlefield: [makePerm('big-6-6', 'baneslayer-angel', 'AI_1')],
      },
    },
  };
  oraState = arenaResolveTopOfStack(arenaPushSpellToStack(oraState, 'PLAYER', 'sf_efeito-genesis'));
  assert.equal(
    oraState.seats.AI_1.battlefield.some((p) => p.instanceId === 'big-6-6'),
    false,
    'Efeito Gênesis (6 dano) deve matar criatura 5/5'
  );
  const planetToken = oraState.seats.PLAYER.battlefield.find(
    (p) => p.isToken && p.cardId === 'token-land-any'
  );
  assert.ok(planetToken, 'Efeito Gênesis deve criar a ficha de terreno Novo Planeta');
  assert.equal(planetToken.tapped, true, 'Ficha Novo Planeta entra virada');
  console.log('✔ 16. Motor Oracle Universal (Lampejo, ETB Virar/Hexproof/Exílio, Modais, Atordoamento, Reforçar e Ficha Terreno) OK');

  // 17. Official Match Automation: Interactive Scry/Surveil (Opt), Modal Mode Choice,
  // Cleanup Hand Size 7 (Rule 514.1), Empty-Library Loss (Rule 704.5b) & Jace Win
  let offState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  offState = {
    ...offState,
    seats: {
      ...offState.seats,
      PLAYER: {
        ...offState.seats.PLAYER,
        hand: ['opt'],
        deck: ['island', 'lightning-bolt', 'mountain'],
        manaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  offState = arenaResolveTopOfStack(arenaPushSpellToStack(offState, 'PLAYER', 'opt'));
  assert.ok(offState.pendingScry, 'Opt deve abrir Vidência 1 interativa para PLAYER');
  assert.equal(offState.pendingScry.cardIds[0], 'island');
  offState = arenaResolveScry(offState, { 0: 'BOTTOM' });
  assert.equal(offState.pendingScry, null, 'Modal de Vidência fecha após confirmação');
  assert.ok(
    offState.seats.PLAYER.hand.includes('lightning-bolt'),
    'Após colocar a 1ª carta no fundo, Opt deve comprar a 2ª carta (lightning-bolt)'
  );

  // Rule 514.1: Cleanup trims 9-card hand to 7
  offState = {
    ...offState,
    seats: {
      ...offState.seats,
      PLAYER: {
        ...offState.seats.PLAYER,
        hand: Array(9).fill('island'),
      },
    },
  };
  offState = arenaPassTurn(offState);
  assert.equal(
    offState.seats.PLAYER.hand.length,
    7,
    'Limpeza oficial (Regra 514.1) deve reduzir mão de 9 para 7 cartas no fim do turno'
  );

  // Rule 704.5b: Empty library deck-out vs Jace, Wielder of Mysteries win
  let jaceWinState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  jaceWinState = {
    ...jaceWinState,
    activeSeatId: 'AI_1',
    seats: {
      ...jaceWinState.seats,
      PLAYER: {
        ...jaceWinState.seats.PLAYER,
        deck: [],
        battlefield: [makePerm('jace-win', 'jace-wielder-of-mysteries', 'PLAYER')],
      },
    },
  };
  jaceWinState = arenaPassTurn(jaceWinState);
  assert.equal(
    jaceWinState.winnerTeam,
    'A',
    'Jace, Manipulador de Mistérios deve vencer o jogo ao comprar de grimório vazio'
  );
  console.log('✔ 17. Automação Oficial Completa (Vidência Interativa, Limpeza 7 cartas 514.1 e Grimório Vazio/Jace 704.5b) OK');

  // 18. All 3 Packages + Vorinclex // The Grand Evolution (Vorinclex // A Grande Evolução)
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_vorinclex-tdfc',
          name: 'Vorinclex',
          colors: ['G'],
          manaCost: '{3}{G}{G}',
          cmc: 5,
          type: 'CREATURE',
          power: 6,
          toughness: 6,
          keywords: ['Reach', 'Trample'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 120,
          goldPrice: 300,
          tierCap: 'MYTHIC',
          regionTag: 'MOM',
        },
        exactName: 'Vorinclex',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'MOM',
        collectorNumber: '213',
        oracleText:
          'Reach, trample\nWhen Vorinclex enters, search your library for up to two Forest cards, reveal them, put them into your hand, then shuffle.\n{6}{G}{G}: Exile Vorinclex, then return it to the battlefield transformed under its owner\'s control. Activate only as a sorcery.',
        typeLine: 'Legendary Creature — Phyrexian Praetor',
      },
      {
        card: {
          id: 'sf_test-cycler',
          name: 'Shark Typhoon Test',
          colors: ['U'],
          manaCost: '{5}{U}',
          cmc: 6,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 30,
          tierCap: 'RARE',
          regionTag: 'IKO',
        },
        exactName: 'Shark Typhoon Test',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'IKO',
        collectorNumber: '67',
        oracleText: 'Cycling {2}',
        typeLine: 'Enchantment',
      },
      {
        card: {
          id: 'sf_test-station',
          name: 'Dawnhome Vessel',
          colors: ['C'],
          manaCost: '{3}',
          cmc: 3,
          type: 'ARTIFACT',
          power: 5,
          toughness: 5,
          keywords: ['Flying'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 30,
          tierCap: 'RARE',
          regionTag: 'EOE',
        },
        exactName: 'Dawnhome Vessel',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'EOE',
        collectorNumber: '10',
        oracleText: 'Station\n3+ | Flying',
        typeLine: 'Artifact — Spacecraft',
      },
    ],
    false
  );

  // 18A: Predefined Tokens (Food +3 HP, Clue Draw 1, Lander fetch tapped land)
  let advTokState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  advTokState = arenaCreateToken(advTokState, 'PLAYER', 'FOOD');
  advTokState = arenaCreateToken(advTokState, 'PLAYER', 'CLUE');
  advTokState = arenaCreateToken(advTokState, 'PLAYER', 'LANDER');
  advTokState = {
    ...advTokState,
    seats: {
      ...advTokState.seats,
      PLAYER: {
        ...advTokState.seats.PLAYER,
        life: 15,
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 6, C: 0 },
      },
    },
  };
  const foodPerm = advTokState.seats.PLAYER.battlefield.find((p) => p.cardId === 'token-food')!;
  const cluePerm = advTokState.seats.PLAYER.battlefield.find((p) => p.cardId === 'token-clue')!;
  const landerPerm = advTokState.seats.PLAYER.battlefield.find((p) => p.cardId === 'token-lander')!;
  const handBeforeClue = advTokState.seats.PLAYER.hand.length;
  advTokState = arenaActivateToken(advTokState, 'PLAYER', foodPerm.instanceId);
  assert.equal(advTokState.seats.PLAYER.life, 18, 'Food deve curar +3 HP');
  advTokState = arenaActivateToken(advTokState, 'PLAYER', cluePerm.instanceId);
  assert.equal(advTokState.seats.PLAYER.hand.length, handBeforeClue + 1, 'Clue deve comprar 1 carta');
  advTokState = arenaActivateToken(advTokState, 'PLAYER', landerPerm.instanceId);
  assert.ok(
    advTokState.seats.PLAYER.battlefield.some((p) => p.cardId === 'forest' && p.tapped),
    'Lander deve buscar terreno básico virado'
  );

  // 18B: Cycling from hand
  advTokState = {
    ...advTokState,
    seats: {
      ...advTokState.seats,
      PLAYER: {
        ...advTokState.seats.PLAYER,
        hand: ['sf_test-cycler'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
      },
    },
  };
  advTokState = arenaCycleCard(advTokState, 'PLAYER', 'sf_test-cycler');
  assert.ok(advTokState.seats.PLAYER.graveyard.includes('sf_test-cycler'), 'Cycling deve descartar a carta');
  assert.equal(advTokState.seats.PLAYER.hand.length, 1, 'Cycling deve comprar 1 carta');

  // 18C: Station (Spacecraft) charges & becomes creature at threshold
  advTokState = {
    ...advTokState,
    seats: {
      ...advTokState.seats,
      PLAYER: {
        ...advTokState.seats.PLAYER,
        battlefield: [
          makePerm('ship-1', 'sf_test-station', 'PLAYER'),
          makePerm('pilot-big', 'serra-angel', 'PLAYER'), // 4 power
        ],
      },
    },
  };
  advTokState = arenaStationPermanent(advTokState, 'PLAYER', 'ship-1');
  const chargedShip = advTokState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'ship-1')!;
  assert.equal(chargedShip.counters.charge, 4, 'Station deve adicionar cargas iguais ao poder da criatura virada');
  assert.equal(
    isPermanentCurrentlyCreature(advTokState, chargedShip),
    true,
    'Spacecraft com 4/3+ cargas passa a ser criatura'
  );

  // 18D: Vorinclex // A Grande Evolução (ETB 2 Forests -> Transform -> Cap I mill 10 + 2 creatures -> Cap II +7 counters -> Cap III back to Vorinclex!)
  let vorState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  vorState = {
    ...vorState,
    seats: {
      ...vorState.seats,
      PLAYER: {
        ...vorState.seats.PLAYER,
        hand: ['sf_vorinclex-tdfc'],
        deck: [
          'llanowar-elves',
          'savannah-lions',
          ...Array(15).fill('forest'),
        ],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 13, C: 0 }, // 5 cast + 8 transform
      },
    },
  };
  const handPreVor = vorState.seats.PLAYER.hand.length;
  vorState = arenaResolveTopOfStack(arenaPushSpellToStack(vorState, 'PLAYER', 'sf_vorinclex-tdfc'));
  const vorPerm = vorState.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_vorinclex-tdfc')!;
  assert.ok(vorPerm, 'Vorinclex deve entrar no campo');
  assert.equal(vorState.seats.PLAYER.hand.length, handPreVor - 1 + 2, 'Vorinclex ETB deve buscar 2 Florestas para a mão');

  vorState = arenaTransformPermanent(vorState, 'PLAYER', vorPerm.instanceId);
  const sagaVor = vorState.seats.PLAYER.battlefield.find((p) => p.instanceId === vorPerm.instanceId)!;
  assert.equal(sagaVor.isTransformed, true, 'Vorinclex deve transformar em A Grande Evolução');
  assert.equal(sagaVor.counters.charge, 1, 'A Grande Evolução entra no Cap. I');
  assert.ok(
    vorState.seats.PLAYER.battlefield.some((p) => p.cardId === 'llanowar-elves') &&
      vorState.seats.PLAYER.battlefield.some((p) => p.cardId === 'savannah-lions'),
    'A Grande Evolução Cap. I deve triturar 10 e colocar até 2 criaturas em campo'
  );

  // Advance to next PLAYER turn -> Cap. II (+7 counters distributed!)
  vorState = arenaPassTurn(vorState);
  vorState = arenaPassTurn(vorState);
  const totalPlusOne = vorState.seats.PLAYER.battlefield.reduce(
    (acc, p) => acc + (p.counters?.plusOne ?? 0),
    0
  );
  assert.equal(totalPlusOne, 7, 'A Grande Evolução Cap. II deve distribuir exatos 7 marcadores +1/+1');

  // Advance to next PLAYER turn -> Cap. III (exiles and returns as Vorinclex 6/6!)
  vorState = arenaPassTurn(vorState);
  vorState = arenaPassTurn(vorState);
  const backVor = vorState.seats.PLAYER.battlefield.find((p) => p.instanceId === vorPerm.instanceId)!;
  assert.equal(backVor.isTransformed, false, 'A Grande Evolução Cap. III deve retornar como Vorinclex');
  assert.equal(backVor.counters.charge, 0, 'Marcadores de conhecimento são zerados ao retornar');
  console.log('✔ 18. Pacotes 1–3 (Tokens 111.10, Cycling, Station) + Vorinclex // A Grande Evolução OK');

  // 19. Audit Round 2 Fixes: First Strike vs Trample, Full Lifelink on Deathtouch,
  // Damage removing Planeswalker loyalty, and Legend Rule preserving isCommander
  // 19A: First Strike blocker (Baneslayer 5/5) kills 5/4 Trample attacker -> 0 Trample damage!
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_trample-5-4-test',
          name: 'Cinder Titan Test',
          colors: ['B', 'R'],
          manaCost: '{3}{B}{R}',
          cmc: 5,
          type: 'CREATURE',
          power: 5,
          toughness: 4,
          keywords: ['Trample'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 30,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Cinder Titan Test',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'TST',
        collectorNumber: '1',
        oracleText: 'Trample',
        typeLine: 'Creature — Giant',
      },
    ],
    false
  );
  let r2State = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  r2State = {
    ...r2State,
    activeSeatId: 'AI_1',
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...r2State.seats,
      PLAYER: {
        ...r2State.seats.PLAYER,
        life: 20,
        battlefield: [makePerm('bs-blk', 'baneslayer-angel', 'PLAYER')], // 5/5 First Strike Lifelink
      },
      AI_1: {
        ...r2State.seats.AI_1,
        life: 20,
        battlefield: [
          {
            ...makePerm('trk-atk', 'sf_trample-5-4-test', 'AI_1'), // 5/4 Trample
            summoningSickness: false,
          },
        ],
      },
    },
  };
  r2State = arenaDeclareAttackers(r2State, ['trk-atk'], 'PLAYER');
  r2State = arenaAssignBlockers(r2State, [
    { attackerId: 'trk-atk', blockerId: 'bs-blk' },
  ]);
  r2State = arenaResolveCombat(r2State);
  assert.equal(
    r2State.seats.PLAYER.life,
    25,
    'Baneslayer Angel (First Strike + Lifelink) deve matar o atacante 5/4 ANTES do Atropelar e curar +5 (20 → 25, 0 dano sofrido!)'
  );
  assert.equal(
    r2State.seats.PLAYER.battlefield.some((p) => p.instanceId === 'bs-blk'),
    true,
    'Baneslayer Angel deve sobreviver em campo após matar o 5/4 na Iniciativa'
  );
  assert.equal(
    r2State.seats.PLAYER.commanderDamageTaken?.AI_1 ?? 0,
    0,
    'Atacante morto na Iniciativa não pode causar dano de Comandante'
  );

  // 19B: Wurmcoil Engine (6/6 Deathtouch + Lifelink) single-blocked heals FULL +6 HP (NOT +1!)
  let llState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  llState = {
    ...llState,
    activeSeatId: 'PLAYER',
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...llState.seats,
      PLAYER: {
        ...llState.seats.PLAYER,
        life: 20,
        battlefield: [
          {
            ...makePerm('wc-atk', 'wurmcoil-engine-perim', 'PLAYER'),
            summoningSickness: false,
          },
        ],
      },
      AI_1: {
        ...llState.seats.AI_1,
        battlefield: [makePerm('chump', 'llanowar-elves', 'AI_1')], // 1/1
      },
    },
  };
  llState = arenaDeclareAttackers(llState, ['wc-atk'], 'AI_1');
  llState = arenaAssignBlockers(llState, [{ attackerId: 'wc-atk', blockerId: 'chump' }]);
  llState = arenaResolveCombat(llState);
  assert.equal(
    llState.seats.PLAYER.life,
    26,
    'Wurmcoil Engine (6/6 Deathtouch + Lifelink) bloqueado por 1/1 deve curar +6 HP (não +1!)'
  );
  assert.equal(
    llState.seats.AI_1.battlefield.some((p) => p.instanceId === 'chump'),
    false,
    'Bloqueador chump 1/1 deve morrer ao bloquear Wurmcoil Engine 6/6'
  );

  // 19C: Torch the Tower removes loyalty from Planeswalker (Rule 120.3c)
  let pwDmgState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('mountain'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  pwDmgState = {
    ...pwDmgState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...pwDmgState.seats,
      PLAYER: {
        ...pwDmgState.seats.PLAYER,
        hand: ['torch-the-tower'],
        manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
      },
      AI_1: {
        ...pwDmgState.seats.AI_1,
        battlefield: [
          {
            ...makePerm('jace-pw', 'jace-wielder-of-mysteries', 'AI_1'),
            counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 6, charge: 0 },
          },
        ],
      },
    },
  };
  pwDmgState = arenaResolveTopOfStack(
    arenaPushSpellToStack(pwDmgState, 'PLAYER', 'torch-the-tower', {
      seatId: 'AI_1',
      permanentId: 'jace-pw',
    })
  );
  assert.equal(
    pwDmgState.seats.AI_1.battlefield.find((p) => p.instanceId === 'jace-pw')?.counters.loyalty,
    4,
    'Torch the Tower (2 dano) deve remover 2 de lealdade de Jace (6 → 4)'
  );

  // 19D: Legend Rule 704.5j preserves isCommander === true instance
  let cmdLegState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('forest'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  cmdLegState = {
    ...cmdLegState,
    seats: {
      ...cmdLegState.seats,
      PLAYER: {
        ...cmdLegState.seats.PLAYER,
        battlefield: [
          { ...makePerm('sh-clone', 'sheoldred-apocalypse', 'PLAYER'), isCommander: false },
          { ...makePerm('sh-cmd', 'sheoldred-apocalypse', 'PLAYER'), isCommander: true },
        ],
      },
    },
  };
  cmdLegState = enforceLegendRuleSba(cmdLegState, 'PLAYER');
  assert.equal(cmdLegState.seats.PLAYER.battlefield.length, 1);
  assert.equal(
    cmdLegState.seats.PLAYER.battlefield[0].instanceId,
    'sh-cmd',
    'Regra das Lendas 704.5j deve SEMPRE preservar a instância isCommander === true'
  );
  console.log('✔ 19. Auditoria Rodada 2 (First Strike vs Trample, Lifelink +6, Dano em PW e Lendas/Comandante) OK');

  // 20. Auditoria Scryfall Commander 1v1 (Mind Stone, Everflowing Chalice, Treasure Map, Menace, Starfall Invocation, Boros Charm, Airbender's Reversal)
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_mind-stone',
          name: 'Mind Stone',
          colors: ['C'],
          manaCost: '{2}',
          cmc: 2,
          type: 'ARTIFACT',
          keywords: ['Artifact'],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 3,
          goldPrice: 3,
          tierCap: 'UNCOMMON',
          regionTag: 'CMM',
        },
        exactName: 'Mind Stone',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'CMM',
        collectorNumber: '398',
        oracleText: '{T}: Add {C}.\n{1}, {T}, Sacrifice Mind Stone: Draw a card.',
        typeLine: 'Artifact',
      },
      {
        card: {
          id: 'sf_everflowing-chalice',
          name: 'Everflowing Chalice',
          colors: ['C'],
          manaCost: '{0}',
          cmc: 0,
          type: 'ARTIFACT',
          keywords: ['Multikicker', 'Artifact'],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 3,
          goldPrice: 3,
          tierCap: 'UNCOMMON',
          regionTag: 'CMM',
        },
        exactName: 'Everflowing Chalice',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'CMM',
        collectorNumber: '382',
        oracleText: 'Multikicker {2}\nEverflowing Chalice enters with a charge counter on it for each time it was kicked.\n{T}: Add {C} for each charge counter on Everflowing Chalice.',
        typeLine: 'Artifact',
      },
      {
        card: {
          id: 'sf_treasure-map-treasure-cove',
          name: 'Treasure Map // Treasure Cove',
          colors: ['C'],
          manaCost: '{2}',
          cmc: 2,
          type: 'ARTIFACT',
          keywords: ['Artifact'],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 10,
          goldPrice: 8,
          tierCap: 'RARE',
          regionTag: 'LCI',
        },
        exactName: 'Treasure Map // Treasure Cove',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'LCI',
        collectorNumber: '267',
        oracleText: '{1}, {T}: Scry 1. Put a landmark counter on Treasure Map.\n//\n{T}: Add {C}.',
        typeLine: 'Artifact // Land',
      },
      {
        card: {
          id: 'sf_starfall-invocation',
          name: 'Starfall Invocation',
          colors: ['W'],
          manaCost: '{3}{W}{W}',
          cmc: 5,
          type: 'SORCERY',
          keywords: [],
          rulesId: 'DESTROY_TARGET_CREATURE',
          realBrlRef: 12,
          goldPrice: 10,
          tierCap: 'RARE',
          regionTag: 'BLB',
        },
        exactName: 'Starfall Invocation',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'BLB',
        collectorNumber: '34',
        oracleText: 'Gift a card\nDestroy all creatures. If the gift was promised, return a creature card put into your graveyard this way to the battlefield under your control.',
        typeLine: 'Sorcery',
      },
      {
        card: {
          id: 'sf_airbenders-reversal',
          name: "Airbender's Reversal",
          colors: ['W'],
          manaCost: '{1}{W}',
          cmc: 2,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'DRAW_3_PUT_2_TOP',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'UNCOMMON',
          regionTag: 'TLA',
        },
        exactName: "Airbender's Reversal",
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'TLA',
        collectorNumber: '12',
        oracleText: 'Destroy target attacking creature.',
        typeLine: 'Instant',
      },
      {
        card: {
          id: 'sf_menace-test-creature',
          name: 'Menace Test Titan',
          colors: ['W'],
          manaCost: '{3}{W}',
          cmc: 4,
          type: 'CREATURE',
          power: 4,
          toughness: 4,
          keywords: ['Menace'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 1,
          goldPrice: 1,
          tierCap: 'COMMON',
          regionTag: 'TST',
        },
        exactName: 'Menace Test Titan',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'TST',
        collectorNumber: '1',
        oracleText: 'Menace',
        typeLine: 'Creature — Giant',
      },
    ],
    false
  );

  // 20A: Mind Stone produces ONLY ['C'] (never ['W'])
  const mindStoneDef = CARDS_BY_ID.get('sf_mind-stone')!;
  assert.deepEqual(
    getProducibleManaColors(mindStoneDef),
    ['C'],
    'Mind Stone deve produzir apenas {C}'
  );

  // 20B: Everflowing Chalice produces [] at 0 charge counters and {C}{C} at 2 charge counters
  const chaliceDef = CARDS_BY_ID.get('sf_everflowing-chalice')!;
  const chaliceZero = makePerm('ch-0', 'sf_everflowing-chalice', 'PLAYER');
  assert.deepEqual(
    getProducibleManaColors(chaliceDef, chaliceZero),
    [],
    'Everflowing Chalice sem marcadores de carga deve gerar 0 mana'
  );
  const chaliceTwo: ArenaPermanent = {
    ...makePerm('ch-2', 'sf_everflowing-chalice', 'PLAYER'),
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 0, charge: 2 },
  };
  let chState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  chState = {
    ...chState,
    seats: {
      ...chState.seats,
      PLAYER: { ...chState.seats.PLAYER, battlefield: [chaliceTwo] },
    },
  };
  chState = arenaTapMana(chState, 'PLAYER', 'ch-2');
  assert.equal(chState.seats.PLAYER.manaPool.C, 2, 'Everflowing Chalice (2 cargas) deve gerar {C}{C}');
  assert.equal(chState.seats.PLAYER.manaPool.W, 0, 'Everflowing Chalice nunca deve gerar {W}');

  // 20C: Treasure Map // Treasure Cove (front face Artifact) produces NO mana
  const tmapDef = CARDS_BY_ID.get('sf_treasure-map-treasure-cove')!;
  assert.deepEqual(
    getProducibleManaColors(tmapDef),
    [],
    'Treasure Map (face frontal Artifact) não deve gerar mana'
  );

  // 20D: Menace rejects 1 blocker, accepts 2 blockers
  let menaceState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  menaceState = {
    ...menaceState,
    phase: 'COMBAT_DECLARE_BLOCKERS',
    activeSeatId: 'PLAYER',
    combat: {
      attackers: ['menace-atk'],
      blockers: [],
      defenderSeatId: 'AI_1',
    },
    seats: {
      ...menaceState.seats,
      PLAYER: {
        ...menaceState.seats.PLAYER,
        battlefield: [makePerm('menace-atk', 'sf_menace-test-creature', 'PLAYER')],
      },
      AI_1: {
        ...menaceState.seats.AI_1,
        battlefield: [
          makePerm('blk-1', 'savannah-lions', 'AI_1'),
          makePerm('blk-2', 'savannah-lions', 'AI_1'),
        ],
      },
    },
  };
  const singleBlkRes = arenaAssignBlockers(menaceState, [
    { attackerId: 'menace-atk', blockerId: 'blk-1' },
  ]);
  assert.equal(
    singleBlkRes.combat.blockers.length,
    0,
    'Menace deve rejeitar bloqueio por apenas 1 criatura'
  );
  const doubleBlkRes = arenaAssignBlockers(menaceState, [
    { attackerId: 'menace-atk', blockerId: 'blk-1' },
    { attackerId: 'menace-atk', blockerId: 'blk-2' },
  ]);
  assert.equal(
    doubleBlkRes.combat.blockers.length,
    2,
    'Menace deve aceitar bloqueio por 2 criaturas'
  );

  // 20E: Starfall Invocation destroys ALL creatures without target
  let wipeState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'COMMANDER_40',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  wipeState = {
    ...wipeState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...wipeState.seats,
      PLAYER: {
        ...wipeState.seats.PLAYER,
        hand: ['sf_starfall-invocation'],
        manaPool: { W: 5, U: 0, B: 0, R: 0, G: 0, C: 0 },
        battlefield: [makePerm('p-lion', 'savannah-lions', 'PLAYER')],
      },
      AI_1: {
        ...wipeState.seats.AI_1,
        battlefield: [
          makePerm('a-lion', 'savannah-lions', 'AI_1'),
          makePerm('a-gob', 'goblin-guide', 'AI_1'),
        ],
      },
    },
  };
  wipeState = arenaResolveTopOfStack(
    arenaPushSpellToStack(wipeState, 'PLAYER', 'sf_starfall-invocation')
  );
  assert.equal(wipeState.seats.PLAYER.battlefield.length, 0, 'Starfall Invocation deve destruir criaturas próprias');
  assert.equal(wipeState.seats.AI_1.battlefield.length, 0, 'Starfall Invocation deve destruir criaturas oponentes');

  // 20F: Boros Charm deals 4 damage & unrecognized dynamic instant doesn't draw 2 in OFFICIAL_MTG
  let charmState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('mountain'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  charmState = {
    ...charmState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...charmState.seats,
      PLAYER: {
        ...charmState.seats.PLAYER,
        hand: ['boros-charm-flare', 'sf_airbenders-reversal'],
        manaPool: { W: 3, U: 0, B: 0, R: 1, G: 0, C: 0 },
      },
    },
  };
  charmState = arenaResolveTopOfStack(
    arenaPushSpellToStack(charmState, 'PLAYER', 'boros-charm-flare', { seatId: 'AI_1' })
  );
  assert.equal(charmState.seats.AI_1.life, 16, 'Boros Charm deve causar 4 de dano (20 → 16)');
  const handBeforeReversal = charmState.seats.PLAYER.hand.length;
  charmState = arenaResolveTopOfStack(
    arenaPushSpellToStack(charmState, 'PLAYER', 'sf_airbenders-reversal')
  );
  assert.equal(
    charmState.seats.PLAYER.hand.length,
    handBeforeReversal - 1,
    "Airbender's Reversal não deve comprar 2 cartas no fallback em OFFICIAL_MTG"
  );
  console.log('✔ 20. Auditoria Scryfall Commander 1v1 (Mana incolor, Chalice 0, Treasure Map, Menace, Starfall Wipe, Boros Charm 4 dano) OK');

  // 21. Whitelist negativa (Fatal Push vs PW) + First Strike vs Deathtouch real (510.4)
  const fatalPushDef = CARDS_BY_ID.get('fatal-push')!;
  const jaceDef = CARDS_BY_ID.get('jace-wielder-of-mysteries')!;
  assert.equal(
    isLegalRemovalTarget(fatalPushDef, jaceDef, {
      revoltActive: true,
      targetIsCurrentlyCreature: false,
      targetIsPlaneswalker: true,
    }),
    false,
    'Fatal Push não pode dar alvo em Planeswalker mesmo com Revolta'
  );

  let fsDt = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  fsDt = {
    ...fsDt,
    activeSeatId: 'AI_1',
    phase: 'COMBAT_DECLARE_ATTACKERS',
    seats: {
      ...fsDt.seats,
      PLAYER: {
        ...fsDt.seats.PLAYER,
        life: 20,
        battlefield: [{ ...makePerm('bs-fs', 'baneslayer-angel', 'PLAYER'), summoningSickness: false }],
      },
      AI_1: {
        ...fsDt.seats.AI_1,
        life: 20,
        battlefield: [{ ...makePerm('sh-dt', 'sheoldred-apocalypse', 'AI_1'), summoningSickness: false }],
      },
    },
  };
  fsDt = arenaResolveCombat(
    arenaAssignBlockers(arenaDeclareAttackers(fsDt, ['sh-dt'], 'PLAYER'), [
      { attackerId: 'sh-dt', blockerId: 'bs-fs' },
    ])
  );
  assert.equal(
    fsDt.seats.PLAYER.battlefield.some((p) => p.instanceId === 'bs-fs'),
    true,
    'Baneslayer vence Sheoldred por Iniciativa (510.4)'
  );
  assert.equal(
    fsDt.seats.AI_1.battlefield.some((p) => p.instanceId === 'sh-dt'),
    false,
    'Sheoldred morre antes de causar dano de Toque Mortífero'
  );
  assert.equal(fsDt.seats.PLAYER.life, 25, 'Baneslayer cura +5 HP');
  console.log('✔ 21. Whitelist negativa (Fatal Push vs PW) + First Strike vs Deathtouch real (510.4) OK');

  // 22. Dovin (-1) previne dano real da permanente alvo até o próximo turno
  let dovState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  dovState = {
    ...dovState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...dovState.seats,
      PLAYER: {
        ...dovState.seats.PLAYER,
        life: 20,
        battlefield: [
          {
            ...makePerm('dov-1', 'dovin-hand-of-control', 'PLAYER'),
            counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 5, charge: 0 },
          },
        ],
      },
      AI_1: {
        ...dovState.seats.AI_1,
        battlefield: [{ ...makePerm('serra-ai', 'serra-angel', 'AI_1'), summoningSickness: false }],
      },
    },
  };
  dovState = arenaActivateLoyalty(dovState, 'PLAYER', 'dov-1', 'MINUS_2', {
    seatId: 'AI_1',
    permanentId: 'serra-ai',
  });
  dovState = arenaPassTurn(dovState);
  dovState = arenaResolveCombat(arenaDeclareAttackers(dovState, ['serra-ai'], 'PLAYER'));
  assert.equal(
    dovState.seats.PLAYER.life,
    20,
    'Dovin (-1) deve prevenir todo dano da permanente alvo até o próximo turno'
  );
  console.log('✔ 22. Dovin (-1) prevenção real de dano em combate OK');

  // 23. Sheoldred dispara em compras fora da draw step (ex.: Brainstorm)
  let shDraw = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  shDraw = {
    ...shDraw,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...shDraw.seats,
      PLAYER: {
        ...shDraw.seats.PLAYER,
        life: 20,
        hand: ['brainstorm'],
        manaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...shDraw.seats.AI_1,
        battlefield: [makePerm('sh-opp-1', 'sheoldred-apocalypse', 'AI_1')],
      },
    },
  };
  shDraw = arenaResolveTopOfStack(arenaPushSpellToStack(shDraw, 'PLAYER', 'brainstorm'));
  assert.equal(
    shDraw.seats.PLAYER.life,
    14,
    'Brainstorm (3 compras) com Sheoldred inimiga deve causar -6 HP (20 → 14)'
  );
  console.log('✔ 23. Sheoldred dispara em compras fora da draw step (Brainstorm -6 HP) OK');

  // 24. Shockland cobra -2 HP se entrar desvirada (ou entra virada) + limite de 1 terreno/turno
  let shockState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  shockState = {
    ...shockState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...shockState.seats,
      PLAYER: {
        ...shockState.seats.PLAYER,
        life: 20,
        hand: ['overgrown-tomb', 'swamp'],
      },
    },
  };
  shockState = arenaPlayLand(shockState, 'PLAYER', 'overgrown-tomb');
  const tomb = shockState.seats.PLAYER.battlefield.find((p) => p.cardId === 'overgrown-tomb')!;
  assert.ok(tomb, 'Overgrown Tomb deve entrar em campo');
  assert.ok(
    tomb.tapped || shockState.seats.PLAYER.life === 18,
    'Shockland deve entrar virada OU descontar 2 HP para entrar desvirada'
  );
  const countAfter1 = shockState.seats.PLAYER.battlefield.length;
  shockState = arenaPlayLand(shockState, 'PLAYER', 'swamp');
  assert.equal(
    shockState.seats.PLAYER.battlefield.length,
    countAfter1,
    'Limite oficial de 1 terreno por turno'
  );
  console.log('✔ 24. Shockland (-2 HP ou virada) + limite oficial de 1 terreno/turno OK');

  // 25. Treasure Map (face frontal Artifact) não entra via arenaPlayLand
  let tmState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  tmState = {
    ...tmState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...tmState.seats,
      PLAYER: {
        ...tmState.seats.PLAYER,
        hand: ['sf_treasure-map-treasure-cove'],
      },
    },
  };
  tmState = arenaPlayLand(tmState, 'PLAYER', 'sf_treasure-map-treasure-cove');
  assert.equal(
    tmState.seats.PLAYER.battlefield.length,
    0,
    'Treasure Map (face frontal Artifact) não pode ser baixada via arenaPlayLand'
  );
  console.log('✔ 25. Treasure Map (face frontal Artifact) bloqueada em arenaPlayLand OK');

  // 26. Commander não-lendário rejeitado (903.3) + 2HG derrota compartilhada (810.4 / 810.8a)
  assert.equal(
    validateCommanderDeckOfficial([{ cardId: 'plains', qty: 39 }], 'wurmcoil-engine-perim').valid,
    false,
    'Wurmcoil Engine (não-lendário) deve ser rejeitado como Comandante (903.3)'
  );
  let thgLoss = createArenaDuel({
    format: '2V2',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    twoHeadedGiant: true,
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  thgLoss = applyHpDelta(thgLoss, 'PLAYER', -30, 'Dano letal 2HG');
  assert.equal(thgLoss.seats.PLAYER.life, 0);
  assert.equal(
    thgLoss.seats.ALLY.life,
    0,
    '2HG 810.4/810.8a: vida e derrota são compartilhadas'
  );
  console.log('✔ 26. Commander não-lendário (903.3) + 2HG vida/derrota compartilhada (810.8a) OK');

  // 27. Auditoria Rakan (Jace -8, Morningtide's Light, Mulldrifter ETB, Investigador de Segredos 1/1, Practiced Offense)
  // 27A: Jace -8 draws 7 cards and wins even at exactly 8 loyalty (goes to GY)
  let jaceUltState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  jaceUltState = {
    ...jaceUltState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...jaceUltState.seats,
      PLAYER: {
        ...jaceUltState.seats.PLAYER,
        deck: ['island', 'island', 'island', 'island', 'island'], // 5 cards (< 7) -> empties & wins!
        hand: [],
        battlefield: [
          {
            ...makePerm('jace-8', 'jace-wielder-of-mysteries', 'PLAYER'),
            counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 8, charge: 0 },
          },
        ],
      },
    },
  };
  jaceUltState = arenaActivateLoyalty(jaceUltState, 'PLAYER', 'jace-8', 'MINUS_2');
  assert.equal(
    jaceUltState.winnerTeam,
    'A',
    'Jace (-8) com 8 de lealdade deve comprar até 7 cartas e vencer se o grimório esvaziar (mesmo indo ao cemitério)'
  );
  assert.equal(jaceUltState.seats.PLAYER.hand.length, 5, 'Jace (-8) deve comprar todas as 5 cartas restantes');

  // 27B: Morningtide's Light prevents all combat damage until your next turn
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_morningtides-light',
          name: "Morningtide's Light",
          colors: ['W'],
          manaCost: '{3}{W}',
          cmc: 4,
          type: 'SORCERY',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 6,
          goldPrice: 6,
          tierCap: 'RARE',
          regionTag: 'ECL',
        },
        exactName: "Morningtide's Light",
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'ECL',
        collectorNumber: '27',
        oracleText:
          "Exile any number of target creatures. Return those cards to the battlefield tapped at the beginning of the next end step. Until your next turn, prevent all damage that would be dealt to you. Exile Morningtide's Light.",
        typeLine: 'Sorcery',
      },
      {
        card: {
          id: 'sf_practiced-offense',
          name: 'Practiced Offense',
          colors: ['W'],
          manaCost: '{1}{W}',
          cmc: 2,
          type: 'INSTANT',
          keywords: ['Flashback'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'UNCOMMON',
          regionTag: 'SOS',
        },
        exactName: 'Practiced Offense',
        imageSmall: '',
        imageNormal: '',
        imageArtCrop: '',
        setCode: 'SOS',
        collectorNumber: '25',
        oracleText:
          'Put a +1/+1 counter on target creature. It gains double strike until end of turn.\nFlashback {3}{W}',
        typeLine: 'Instant',
      },
    ],
    false
  );
  let mlState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  mlState = {
    ...mlState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...mlState.seats,
      PLAYER: {
        ...mlState.seats.PLAYER,
        life: 8,
        hand: ['sf_morningtides-light'],
        manaPool: { W: 4, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...mlState.seats.AI_1,
        battlefield: [{ ...makePerm('big-atk', 'serra-angel', 'AI_1'), summoningSickness: false }],
      },
    },
  };
  mlState = arenaResolveTopOfStack(
    arenaPushSpellToStack(mlState, 'PLAYER', 'sf_morningtides-light')
  );
  mlState = arenaPassTurn(mlState);
  mlState = arenaResolveCombat(arenaDeclareAttackers(mlState, ['big-atk'], 'PLAYER'));
  assert.equal(
    mlState.seats.PLAYER.life,
    8,
    "Morningtide's Light deve prevenir todo o dano de combate até o próximo turno (8 → 8)"
  );

  // 27C: Mulldrifter ETB draws 2 cards
  let mdState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  mdState = {
    ...mdState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...mdState.seats,
      PLAYER: {
        ...mdState.seats.PLAYER,
        hand: ['mulldrifter'],
        manaPool: { W: 0, U: 5, B: 0, R: 0, G: 0, C: 0 },
        deck: ['island', 'island', 'island'],
      },
    },
  };
  mdState = arenaResolveTopOfStack(arenaPushSpellToStack(mdState, 'PLAYER', 'mulldrifter'));
  assert.equal(mdState.seats.PLAYER.hand.length, 2, 'Mulldrifter deve comprar 2 cartas no ETB');

  // 27D: Investigador de Segredos (Delver) starts as 1/1 without Flying
  const delverDef = CARDS_BY_ID.get('delver-of-secrets')!;
  assert.equal(delverDef.name, 'Investigador de Segredos');
  assert.equal(delverDef.power, 1, 'Face frontal de Investigador de Segredos é 1/1');
  assert.equal(delverDef.toughness, 1, 'Face frontal de Investigador de Segredos é 1/1');
  assert.equal(delverDef.keywords.includes('Flying'), false, 'Face frontal não tem Voar');

  // 27E: Practiced Offense grants Double Strike via Oracle parser
  let poState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  poState = {
    ...poState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...poState.seats,
      PLAYER: {
        ...poState.seats.PLAYER,
        hand: ['sf_practiced-offense'],
        manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 },
        battlefield: [makePerm('po-cr', 'savannah-lions', 'PLAYER')],
      },
    },
  };
  poState = arenaResolveTopOfStack(
    arenaPushSpellToStack(poState, 'PLAYER', 'sf_practiced-offense', {
      seatId: 'PLAYER',
      permanentId: 'po-cr',
    })
  );
  const poCr = poState.seats.PLAYER.battlefield.find((p) => p.instanceId === 'po-cr')!;
  assert.equal(
    arenaHasKeyword(poCr, 'double strike'),
    true,
    'Practiced Offense deve conceder Golpe Duplo até o fim do turno'
  );
  assert.equal(poCr.counters.plusOne, 1, 'Practiced Offense deve colocar marcador +1/+1');
  console.log("✔ 27. Auditoria Rakan (Jace -8, Morningtide's Light, Mulldrifter ETB, Delver 1/1, Practiced Offense) OK");

  // 28. Auditoria Kael (Thalia +{1} tax em ambos os lados, ETB Dark Confidant/Vendilion/Snapcaster, Skyclave LTB)
  // 28A: Thalia taxes noncreature spells for BOTH controller and opponent
  let thaliaState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  thaliaState = {
    ...thaliaState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...thaliaState.seats,
      PLAYER: {
        ...thaliaState.seats.PLAYER,
        hand: ['swords-to-plowshares'],
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 }, // only {W} — blocked by own Thalia!
        battlefield: [makePerm('th-1', 'thalia-guardian', 'PLAYER')],
      },
      AI_1: {
        ...thaliaState.seats.AI_1,
        battlefield: [makePerm('ai-gob', 'goblin-guide', 'AI_1')],
      },
    },
  };
  const blockedByThalia = arenaPushSpellToStack(
    thaliaState,
    'PLAYER',
    'swords-to-plowshares',
    { seatId: 'AI_1', permanentId: 'ai-gob' }
  );
  assert.equal(
    blockedByThalia.stack.length,
    0,
    'Thalia deve taxar +{1} até nas próprias mágicas não-criatura (Swords por {W} é bloqueado!)'
  );
  thaliaState = {
    ...thaliaState,
    seats: {
      ...thaliaState.seats,
      PLAYER: {
        ...thaliaState.seats.PLAYER,
        manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 }, // {1}{W} succeeds
      },
    },
  };
  const paidWithThalia = arenaPushSpellToStack(
    thaliaState,
    'PLAYER',
    'swords-to-plowshares',
    { seatId: 'AI_1', permanentId: 'ai-gob' }
  );
  assert.equal(paidWithThalia.stack.length, 1, 'Swords com {1}{W} sob Thalia deve entrar na pilha');
  assert.equal(paidWithThalia.seats.PLAYER.manaPool.W, 0, 'Deve descontar os 2 manas (1 custo + 1 taxa Thalia)');

  // 28B: Dark Confidant & Vendilion Clique no longer collide with Snapcaster ETB
  assert.notEqual(
    CARDS_BY_ID.get('dark-confidant')?.rulesId,
    'ETB_GRANT_FLASHBACK_GRAVEYARD',
    'Confidente Sombrio não deve ter ETB de Snapcaster Mage'
  );
  assert.notEqual(
    CARDS_BY_ID.get('vendilion-clique-scout')?.rulesId,
    'ETB_GRANT_FLASHBACK_GRAVEYARD',
    'Bando Vendilion não deve ter ETB de Snapcaster Mage'
  );

  // 28C: Snapcaster Mage does NOT claim Flashback when graveyard has no instant/sorcery
  let snapState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  snapState = {
    ...snapState,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...snapState.seats,
      PLAYER: {
        ...snapState.seats.PLAYER,
        hand: ['snapcaster-mage'],
        graveyard: ['savannah-lions'], // no instant or sorcery
        manaPool: { W: 0, U: 2, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  snapState = arenaResolveTopOfStack(arenaPushSpellToStack(snapState, 'PLAYER', 'snapcaster-mage'));
  assert.equal(
    snapState.log.some((l) => l.includes('Concedeu Recapitular')),
    false,
    'Snapcaster Mage não deve disparar Recapitular sem instantânea/feitiço no cemitério'
  );

  // 28D: Skyclave Apparition LTB creates Illusion X/X token (X = exiled card MV)
  const skyclaveId = Array.from(CARDS_BY_ID.keys()).find((k) => k.includes('skyclave'));
  if (skyclaveId) {
    let skyState = createArenaDuel({
      format: '1V1',
      difficulty: 2,
      startingLifeMode: 'STANDARD',
      rulesMode: 'OFFICIAL_MTG',
      playerDeckCardIds: Array(40).fill('plains'),
      primaryOpponent: SEED_NPCS[0],
      activeLocation: null,
      requireCoinFlip: false,
    });
    skyState = {
      ...skyState,
      activeSeatId: 'PLAYER',
      phase: 'MAIN_1',
      seats: {
        ...skyState.seats,
        PLAYER: {
          ...skyState.seats.PLAYER,
          hand: [skyclaveId],
          manaPool: { W: 3, U: 0, B: 0, R: 0, G: 0, C: 0 },
        },
        AI_1: {
          ...skyState.seats.AI_1,
          battlefield: [makePerm('ai-dc', 'dark-confidant', 'AI_1')], // MV 2
        },
      },
    };
    skyState = arenaResolveTopOfStack(arenaPushSpellToStack(skyState, 'PLAYER', skyclaveId));
    const skyPerm = skyState.seats.PLAYER.battlefield.find((p) => p.cardId === skyclaveId);
    assert.equal(skyPerm?.exiledMv, 2, 'Skyclave deve gravar MV 2 do Confidente Sombrio exilado');
    // Kill Skyclave via combat vs 3/3 -> AI_1 must get Illusion 2/2 token!
    if (skyPerm) {
      skyState = {
        ...skyState,
        activeSeatId: 'PLAYER',
        phase: 'COMBAT_DECLARE_ATTACKERS',
        seats: {
          ...skyState.seats,
          PLAYER: {
            ...skyState.seats.PLAYER,
            battlefield: [{ ...skyPerm, summoningSickness: false }],
          },
          AI_1: {
            ...skyState.seats.AI_1,
            battlefield: [makePerm('ai-33', 'serra-angel', 'AI_1')],
          },
        },
      };
      skyState = arenaResolveCombat(
        arenaAssignBlockers(arenaDeclareAttackers(skyState, [skyPerm.instanceId], 'AI_1'), [
          { attackerId: skyPerm.instanceId, blockerId: 'ai-33' },
        ])
      );
      const illTok = skyState.seats.AI_1.battlefield.find(
        (p) => p.isToken && p.tokenName === 'Ficha Ilusão 2/2'
      );
      assert.ok(illTok, 'Ao Skyclave deixar o campo, dono do card exilado deve receber Ficha Ilusão 2/2');
    }
  }
  console.log('✔ 28. Auditoria Kael (Thalia +{1} tax, ETB Confidente/Vendilion/Snapcaster, Skyclave LTB) OK');

  // 29. Auditoria Kaelen Upkeep Triggers (Confidente Sombrio, Delver Transform, Cripta de Mana)
  // 29A: Dark Confidant reveals top card (Serra Angel MV 5), puts into hand, loses 5 life
  let bobState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  bobState = {
    ...bobState,
    activeSeatId: 'PLAYER',
    seats: {
      ...bobState.seats,
      AI_1: {
        ...bobState.seats.AI_1,
        life: 20,
        deck: ['swamp', 'serra-angel', 'swamp'],
        hand: [],
        battlefield: [makePerm('bob-1', 'dark-confidant', 'AI_1')],
      },
    },
  };
  bobState = arenaPassTurn(bobState);
  assert.equal(bobState.seats.AI_1.life, 15, 'Confidente Sombrio deve causar perda de vida igual ao MV (20 - 5 = 15)');
  assert.ok(
    bobState.seats.AI_1.hand.includes('serra-angel'),
    'Confidente Sombrio deve colocar a carta revelada na mão'
  );

  // 29B: Delver of Secrets reveals Instant (lightning-bolt) on upkeep and transforms into 3/2 Flying
  let delverState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  delverState = {
    ...delverState,
    activeSeatId: 'PLAYER',
    seats: {
      ...delverState.seats,
      AI_1: {
        ...delverState.seats.AI_1,
        deck: ['island', 'lightning-bolt', 'island'],
        battlefield: [makePerm('delv-1', 'delver-of-secrets', 'AI_1')],
      },
    },
  };
  delverState = arenaPassTurn(delverState);
  const transformedDelver = delverState.seats.AI_1.battlefield.find((p) => p.instanceId === 'delv-1')!;
  assert.equal(transformedDelver.isTransformed, true, 'Delver deve transformar ao revelar Instant na manutenção');
  assert.equal(arenaHasKeyword(transformedDelver, 'flying'), true, 'Aberração Insetídea transformada deve ter Voar');

  // 29C: Mana Crypt flips coin on upkeep (either 0 dmg won or -3 dmg lost)
  let cryptState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  cryptState = {
    ...cryptState,
    activeSeatId: 'PLAYER',
    seats: {
      ...cryptState.seats,
      AI_1: {
        ...cryptState.seats.AI_1,
        life: 20,
        battlefield: [makePerm('mc-1', 'mana-crypt-relic', 'AI_1')],
      },
    },
  };
  cryptState = arenaPassTurn(cryptState);
  assert.ok(
    cryptState.log.some((l) => l.includes('Cripta de Mana') && l.includes('cara ou coroa')),
    'Cripta de Mana deve disparar jogada de moeda na manutenção'
  );
  assert.ok(
    cryptState.seats.AI_1.life === 20 || cryptState.seats.AI_1.life === 17,
    'Cripta de Mana deve causar 0 dano (ganhou) ou 3 de dano (perdeu)'
  );
  console.log('✔ 29. Auditoria Kaelen Upkeep (Confidente Sombrio, Delver Transform 3/2 Voar, Cripta de Mana) OK');

  // Ensure unused imports stay clean
  void arenaCastFromGraveyard;
  void arenaUnlockRoom;

  // ---------------------------------------------------------------------------
  // 30. Token rendering defs, Zombie Army IDs, Planeswalker combat, Shriekmaw,
  //     cast-target legality, Thoughtseize, Nighthawk CDA & Eidolon triggers
  // ---------------------------------------------------------------------------
  // 30A. Token permanents resolve to a synthetic CardDef so they render on the board
  const zombieDef = getArenaPermanentCardDef(
    makePerm('z1', 'token-zombie', 'PLAYER', {
      isToken: true,
      tokenName: 'Ficha Zumbi 2/2',
      tokenPower: 2,
      tokenToughness: 2,
      tokenKeywords: [],
    })
  );
  assert.ok(
    zombieDef && zombieDef.type === 'CREATURE' && zombieDef.name.includes('Zumbi'),
    'Ficha Zumbi 2/2 deve resolver CardDef sintético para aparecer no campo'
  );

  // 30B. Planeswalker (Liliana) can never attack/block as a creature (even stateless helper)
  const lilianaPerm = makePerm('lil-1', 'liliana-dreadhorde-general', 'PLAYER', {
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 6, charge: 0 },
  });
  assert.equal(
    arenaCanAttack(lilianaPerm),
    false,
    'Liliana (Planeswalker) não pode atacar mesmo sem o estado completo'
  );

  // 30C. Dreadhorde Invasion upkeep logs [HP] and Amass creates a dedicated Zombie Army
  let invDuel = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('swamp'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  invDuel = {
    ...invDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...invDuel.seats,
      PLAYER: {
        ...invDuel.seats.PLAYER,
        life: 20,
        battlefield: [makePerm('inv-1', 'dreadhorde-invasion', 'PLAYER')],
      },
    },
  };
  invDuel = arenaPassTurn(invDuel);
  const armyPerm = invDuel.seats.PLAYER.battlefield.find((p) => p.isArmy);
  assert.ok(
    armyPerm && armyPerm.cardId === 'token-zombie-army',
    'Arregimentar deve criar Exército Zumbi dedicado (sem colidir com Açougueiro da Horda Medonha)'
  );
  assert.equal(
    arenaGetEffectiveStats(invDuel, armyPerm!).power,
    1,
    'Exército Zumbi deve ser 1/1 após Arregimentar 1'
  );
  assert.ok(
    invDuel.log.some((l) => l.includes('[HP]') && l.includes('Horda Medonha')),
    'Perda de vida da Invasão da Horda Medonha deve registrar [HP] no log'
  );
  assert.equal(invDuel.seats.PLAYER.life, 19, 'Jogador deve perder 1 de vida na manutenção');

  // 30D. Shriekmaw: nonartifact & nonblack only
  const shriekmaw = CARDS_BY_ID.get('shriekmaw')!;
  const ornithopter = CARDS_BY_ID.get('ornithopter')!;
  const goblinGuide = CARDS_BY_ID.get('goblin-guide')!;
  const blackCreature = CARDS_BY_ID.get('vampire-nighthawk')!;
  assert.equal(
    isLegalRemovalTarget(shriekmaw, ornithopter),
    false,
    'Shriekmaw não pode destruir criatura artefato'
  );
  assert.equal(
    isLegalRemovalTarget(shriekmaw, blackCreature),
    false,
    'Shriekmaw não pode destruir criatura preta'
  );
  assert.equal(
    isLegalRemovalTarget(shriekmaw, goblinGuide),
    true,
    'Shriekmaw pode destruir criatura não-artefato não-preta'
  );

  // 30E. Spell without a legal target cannot be put on the stack
  let noTargetDuel: ArenaDuelState = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  noTargetDuel = {
    ...noTargetDuel,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    seats: {
      ...noTargetDuel.seats,
      PLAYER: {
        ...noTargetDuel.seats.PLAYER,
        hand: ['swords-to-plowshares#sw1'],
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
      AI_1: { ...noTargetDuel.seats.AI_1, battlefield: [] },
    },
  };
  assert.equal(
    getArenaSpellTargetKind(CARDS_BY_ID.get('swords-to-plowshares')!, {
      rulesMode: 'OFFICIAL_MTG',
    }),
    'ENEMY_CREATURE',
    'Swords to Plowshares deve exigir alvo de criatura'
  );
  assert.equal(
    canCastSpellAtTarget(
      noTargetDuel,
      'PLAYER',
      CARDS_BY_ID.get('swords-to-plowshares')!
    ),
    false,
    'Sem criatura inimiga, não há alvo legal para Swords to Plowshares'
  );
  const rejectedCast = arenaPushSpellToStack(noTargetDuel, 'PLAYER', 'swords-to-plowshares#sw1');
  assert.equal(rejectedCast.stack.length, 0, 'Remoção sem alvo legal não pode entrar na Pilha');
  assert.equal(rejectedCast.seats.PLAYER.hand.length, 1, 'Carta deve permanecer na mão');

  // 30F. Thoughtseize reveals hand and discards a nonland (no longer a counterspell/draw)
  let tsDuel: ArenaDuelState = {
    ...noTargetDuel,
    seats: {
      ...noTargetDuel.seats,
      PLAYER: {
        ...noTargetDuel.seats.PLAYER,
        hand: ['thoughtseize-echo#ts1'],
        manaPool: { W: 0, U: 0, B: 1, R: 0, G: 0, C: 0 },
        life: 20,
      },
      AI_1: {
        ...noTargetDuel.seats.AI_1,
        hand: ['lightning-bolt#ai-bolt'],
        graveyard: [],
      },
    },
  };
  tsDuel = arenaPushSpellToStack(tsDuel, 'PLAYER', 'thoughtseize-echo#ts1', {
    seatId: 'AI_1',
  });
  assert.equal(tsDuel.stack.length, 1, 'Thoughtseize deve ir para a Pilha');
  tsDuel = arenaResolveTopOfStack(tsDuel);
  assert.ok(tsDuel.pendingHandReveal, 'Thoughtseize deve revelar a mão do oponente');
  tsDuel = arenaResolveHandReveal(tsDuel, 0);
  assert.equal(tsDuel.seats.AI_1.hand.length, 0, 'Thoughtseize deve descartar a carta escolhida');
  assert.equal(tsDuel.seats.PLAYER.life, 18, 'Thoughtseize deve custar 2 de vida');

  // 30G. Nighthawk Scavenger CDA: 1 + card types in opponents' graveyards
  const nhDuel: ArenaDuelState = {
    ...noTargetDuel,
    seats: {
      ...noTargetDuel.seats,
      PLAYER: {
        ...noTargetDuel.seats.PLAYER,
        battlefield: [makePerm('nh-1', 'nighthawk-scavenger', 'PLAYER')],
      },
      AI_1: {
        ...noTargetDuel.seats.AI_1,
        graveyard: ['goblin-guide'],
      },
    },
  };
  const nhStats = arenaGetEffectiveStats(
    nhDuel,
    nhDuel.seats.PLAYER.battlefield[0]
  );
  assert.equal(nhStats.power, 2, 'Nighthawk Scavenger com 1 tipo no cemitério oponente é 2/3');
  assert.equal(nhStats.toughness, 3);

  // 30H. Eidolon of the Great Revel: 2 damage to caster of a spell with MV <= 3
  let eidDuel: ArenaDuelState = {
    ...noTargetDuel,
    seats: {
      ...noTargetDuel.seats,
      PLAYER: {
        ...noTargetDuel.seats.PLAYER,
        hand: ['lightning-bolt#lb1'],
        manaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
        life: 20,
        battlefield: [makePerm('eid-1', 'eidolon-great-revel', 'PLAYER')],
      },
      AI_1: {
        ...noTargetDuel.seats.AI_1,
        life: 20,
      },
    },
  };
  eidDuel = arenaPushSpellToStack(eidDuel, 'PLAYER', 'lightning-bolt#lb1', {
    seatId: 'AI_1',
    face: true,
  });
  assert.equal(
    eidDuel.seats.PLAYER.life,
    18,
    'Eidolon da Grande Festa deve causar 2 de dano ao conjurar mágica com MV <= 3'
  );

  console.log('✔ 30. Tokens no campo, Exército Zumbi, Liliana sem atacar, Shriekmaw, Alvo obrigatório, Thoughtseize, Nighthawk & Eidolon OK');

  console.log('=== TODOS OS 30 TESTES OFICIAIS MTG 2026 PASSARAM ===');
}

runOfficialMtgRulesTests();
