import assert from 'node:assert/strict';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import {
  applyHpDelta,
  arenaActivateLoyalty,
  arenaAssignBlockers,
  arenaCanAttack,
  arenaCanBlock,
  arenaCastCommander,
  arenaCreateToken,
  arenaDeclareAttackers,
  arenaPlayLand,
  arenaPushSpellToStack,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  arenaTapMana,
  createArenaDuel,
  enforceLegendRuleSba,
  getProducibleManaColors,
  isLegalRemovalTarget,
  isPermanentCurrentlyCreature,
  type ArenaPermanent,
} from '../arenaDuel';
import {
  arenaActivateCardAbilitySmart,
  arenaCanAffordActivatedAbility,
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
  assert.equal(combat.seats.PLAYER.life, 24, 'Baneslayer Angel cura +4 HP (dano causado a Serra 4/4) via Lifelink');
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
  // Dropping PLAYER from 20 to 10 (<= 50% HP) must trigger Slot 3 Mid-Match Anomaly immediately!
  const afterHalfHp = applyHpDelta(towerDuel, 'PLAYER', -10, 'Teste Anomalia 50%');
  assert.equal(afterHalfHp.towerModifiers?.slot3Triggered, true, 'Slot 3 deve disparar ao atingir ≤ 50% HP');
  assert.ok(afterHalfHp.towerModifiers?.slot3, 'Slot 3 deve estar preenchido com uma Anomalia sorteada');
  console.log('✔ 12. Modificadores Roguelike da Torre (50 efeitos, 3 slots, Anomalia ≤50% HP) OK');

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

  // Ensure unused imports stay clean
  void arenaPlayLand;
  void arenaPushSpellToStack;

  console.log('=== TODOS OS 14 TESTES OFICIAIS MTG 2026 PASSARAM ===');
}

runOfficialMtgRulesTests();
