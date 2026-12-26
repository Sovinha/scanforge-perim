import assert from 'node:assert/strict';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { registerDynamicCards } from '../dynamicCards';
import {
  parseEndStepLoseDraw,
  parseMultikickerChargeArtifact,
  parseStaticStatModifiers,
  getCardEffectProfile,
  cardPreventsZeroLifeLoss,
} from '../cardEffects';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { getProducibleManaColors } from '../arenaDuel';
import {
  arenaActivateCardAbility,
  arenaGetEffectiveStats,
  arenaHasKeyword,
  arenaPassTurn,
  arenaPushSpellToStack,
  arenaResolveTopOfStack,
  createArenaDuel,
  type ArenaDuelState,
  type ArenaPermanent,
} from '../arenaDuel';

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

function makeDuel(): ArenaDuelState {
  const base = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('plains'),
    primaryOpponent: SEED_NPCS[0],
    activeLocation: null,
    requireCoinFlip: false,
  });
  return {
    ...base,
    activeSeatId: 'PLAYER',
    phase: 'MAIN_1',
    stack: [],
    coinFlip: { ...base.coinFlip, status: 'DONE' },
    mulligan: { ...base.mulligan, status: 'DONE' },
    seats: {
      ...base.seats,
      PLAYER: {
        ...base.seats.PLAYER,
        hand: [],
        battlefield: [],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...base.seats.AI_1,
        hand: [],
        battlefield: [],
        graveyard: [],
      },
    },
  };
}

const MODOK_ORACLE =
  'Flying, lifelink\nMental Organism — Pay 3 life: M.O.D.O.K. connives. Activate only during your turn. (Draw a card, then discard a card. If you discarded a nonland card, put a +1/+1 counter on this creature.)\nDesigned Only for Killing — Creatures your opponents control get -1/-1.';
const GEORGIOU_ORACLE =
  "You don't lose the game for having 0 or less life.\nAt the beginning of your end step, you lose 3 life and draw a card. Then if your life total is 0 or less, create ten 1/1 red Officer creature tokens.";
const BETRAYAL_ORACLE =
  'Target opponent exiles a creature they control and their graveyard.';
const CHALICE_ORACLE =
  'Multikicker {2} (You may pay an additional {2} any number of times as you cast this spell.)\nThis artifact enters with a charge counter on it for each time it was kicked.\n{T}: Add {C} for each charge counter on this artifact.';

function registerReportedCards(): void {
  const img = 'https://cards.scryfall.io/normal/front/x.jpg';
  registerDynamicCards(
    [
      {
        card: {
          id: 'sf_modok',
          name: 'M.O.D.O.K.',
          colors: ['B'],
          manaCost: '{3}{B}{B}',
          cmc: 5,
          type: 'CREATURE',
          power: 2,
          toughness: 2,
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 10,
          tierCap: 'RARE',
          regionTag: 'MSH',
        },
        exactName: 'M.O.D.O.K.',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'MSH',
        collectorNumber: '106',
        oracleText: MODOK_ORACLE,
        typeLine: 'Legendary Artifact Creature — Villain',
      },
      {
        card: {
          id: 'sf_georgiou',
          name: 'Georgiou, Terran Emperor',
          colors: ['B'],
          manaCost: '{4}{B}{B}',
          cmc: 6,
          type: 'CREATURE',
          power: 4,
          toughness: 6,
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 10,
          goldPrice: 10,
          tierCap: 'RARE',
          regionTag: 'TRK',
        },
        exactName: 'Georgiou, Terran Emperor',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TRK',
        collectorNumber: '110',
        oracleText: GEORGIOU_ORACLE,
        typeLine: 'Legendary Creature — Human Rogue Noble',
      },
      {
        card: {
          id: 'sf_strategic-betrayal',
          name: 'Strategic Betrayal',
          colors: ['B'],
          manaCost: '{1}{B}',
          cmc: 2,
          type: 'SORCERY',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 3,
          goldPrice: 3,
          tierCap: 'UNCOMMON',
          regionTag: 'TDM',
        },
        exactName: 'Strategic Betrayal',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TDM',
        collectorNumber: '94',
        oracleText: BETRAYAL_ORACLE,
        typeLine: 'Sorcery',
      },
      {
        card: {
          id: 'sf_everflowing-chalice',
          name: 'Everflowing Chalice',
          colors: ['C'],
          manaCost: '{0}',
          cmc: 0,
          type: 'ARTIFACT',
          keywords: ['Multikicker'],
          rulesId: 'TAP_ADD_ANY_COLOR',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'UNCOMMON',
          regionTag: 'EOC',
        },
        exactName: 'Everflowing Chalice',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'EOC',
        collectorNumber: '137',
        oracleText: CHALICE_ORACLE,
        typeLine: 'Artifact',
      },
    ],
    false
  );
}

function runCardEffectsAudit(): void {
  console.log('=== ScanForge Card Effects Registry Audit ===');
  registerReportedCards();

  // 1. Every catalog card has a resolvable effect profile and no unknown Oracle text
  // is silently dropped when it clearly describes an effect.
  const unresolved: string[] = [];
  for (const card of ALL_CARDS) {
    if (card.id.startsWith('sf_')) continue; // runtime dynamic cards audited below by pattern
    const profile = getCardEffectProfile(card);
    const text = profile.oracleText.toLowerCase();
    const looksLikeEffect =
      /destroy|exile|destroy all|exile all|counter target|deals? \d+ damage|draw (a|two|three|\d+) card|create (a|an|two|three|ten|\d+)|gain \d+ life|\+1\/\+1 counter|connive|search your library|gets? [+-]\d+\/[+-]\d+|at the beginning of|whenever|ganhe|compre|destr[oó]i|exile|exilar/i.test(
        text
      );
    const handledByRulesId = card.rulesId !== 'VANILLA_KEYWORDS';
    if (looksLikeEffect && !profile.hasAnyEffect && !handledByRulesId) {
      unresolved.push(`${card.id} :: ${profile.oracleText.slice(0, 80)}`);
    }
  }
  assert.equal(
    unresolved.length,
    0,
    `Cartas com texto de efeito sem registro no motor:\n${unresolved.join('\n')}`
  );
  console.log(`✔ 1. Registro de efeitos cobre todas as ${ALL_CARDS.length} cartas do catálogo OK`);

  // 2. Static / triggered / activated / multikicker / keyword Oracle parsers
  const modokDef = CARDS_BY_ID.get('sf_modok')!;
  const modokStatic = parseStaticStatModifiers(modokDef);
  assert.deepEqual(
    modokStatic,
    [{ scope: 'OPPONENT_CREATURES', power: -1, toughness: -1 }],
    'M.O.D.O.K. deve registrar aura estática -1/-1 nos oponentes'
  );
  const modokProfile = getCardEffectProfile(modokDef);
  assert.ok(
    modokProfile.keywords.includes('Flying') && modokProfile.keywords.includes('Lifelink'),
    'Palavras-chave devem ser inferidas do texto Oracle quando ausentes no registro'
  );
  const modokAbilities = parseCardActivatedAbilities(modokDef);
  const conniveAbility = modokAbilities.find((a) => a.effectKind === 'CONNIVE');
  assert.ok(conniveAbility, 'Habilidade Connive (pague 3 de vida) deve ser registrada');
  assert.equal(conniveAbility!.lifeCost, 3, 'Custo da habilidade Connive deve ser 3 de vida');
  assert.equal(conniveAbility!.ownTurnOnly, true, 'Ativar apenas durante seu turno');

  const georgiouDef = CARDS_BY_ID.get('sf_georgiou')!;
  const endStep = parseEndStepLoseDraw(georgiouDef);
  assert.deepEqual(
    endStep,
    { lifeLoss: 3, draw: 1, createTokensIfZeroLife: 10 },
    'Gatilho de etapa final de Georgiou deve ser registrado'
  );
  assert.equal(cardPreventsZeroLifeLoss(georgiouDef), true);

  const chaliceDef = CARDS_BY_ID.get('sf_everflowing-chalice')!;
  assert.deepEqual(
    parseMultikickerChargeArtifact(chaliceDef),
    { kickCost: 2 },
    'Multikicker {2} da Everflowing Chalice deve ser registrado'
  );
  console.log('✔ 2. Parsers de efeitos estáticos, gatilhos, habilidades ativas e multikicker OK');

  // 3. Runtime: M.O.D.O.K. static -1/-1 only on opponents' creatures
  let duel = makeDuel();
  duel = {
    ...duel,
    seats: {
      ...duel.seats,
      PLAYER: {
        ...duel.seats.PLAYER,
        battlefield: [
          makePerm('modok-1', 'sf_modok', 'PLAYER'),
          makePerm('my-goblin', 'goblin-guide', 'PLAYER'),
        ],
      },
      AI_1: {
        ...duel.seats.AI_1,
        battlefield: [makePerm('enemy-orni', 'ornithopter', 'AI_1')],
      },
    },
  };
  assert.equal(
    arenaGetEffectiveStats(duel, duel.seats.AI_1.battlefield[0]).toughness,
    1,
    'M.O.D.O.K. deve aplicar -1/-1 às criaturas dos oponentes (Ornithopter 0/2 → 0/1)'
  );
  assert.equal(
    arenaGetEffectiveStats(duel, duel.seats.PLAYER.battlefield[1]).power,
    2,
    'Criaturas do próprio controlador não recebem a aura -1/-1'
  );
  assert.equal(
    arenaHasKeyword(duel.seats.PLAYER.battlefield[0], 'flying'),
    true,
    'M.O.D.O.K. deve ter Voar mesmo com keywords vazio no registro'
  );
  assert.equal(
    arenaHasKeyword(duel.seats.PLAYER.battlefield[0], 'lifelink'),
    true,
    'M.O.D.O.K. deve ter Vínculo com a Vida via texto Oracle'
  );

  // Connive activation: pay 3 life, draw 1, discard nonland → +1/+1 counter
  let conniveDuel: ArenaDuelState = {
    ...duel,
    seats: {
      ...duel.seats,
      PLAYER: {
        ...duel.seats.PLAYER,
        life: 20,
        hand: ['island'],
        deck: ['lightning-bolt', ...Array(30).fill('plains')],
        battlefield: [makePerm('modok-1', 'sf_modok', 'PLAYER')],
      },
    },
  };
  conniveDuel = arenaActivateCardAbility(
    conniveDuel,
    'PLAYER',
    'modok-1',
    conniveAbility!.id
  );
  assert.equal(conniveDuel.seats.PLAYER.life, 17, 'Connive de M.O.D.O.K. deve custar 3 de vida');
  assert.equal(
    conniveDuel.seats.PLAYER.battlefield[0].counters.plusOne,
    1,
    'Connive deve colocar +1/+1 ao descartar carta não-terreno'
  );
  // Off-turn activation is blocked
  const offTurn = arenaActivateCardAbility(
    { ...conniveDuel, activeSeatId: 'AI_1' },
    'PLAYER',
    'modok-1',
    conniveAbility!.id
  );
  assert.equal(offTurn.seats.PLAYER.life, 17, 'Habilidade ownTurnOnly não pode ativar no turno do oponente');
  console.log('✔ 3. M.O.D.O.K. (aura -1/-1, Voar/Vínculo e Connive) OK');

  // 4. Strategic Betrayal: opponent exiles a creature + their whole graveyard
  let betrayalDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        hand: ['sf_strategic-betrayal#sb1'],
        manaPool: { W: 0, U: 0, B: 2, R: 0, G: 0, C: 0 },
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        battlefield: [makePerm('enemy-guide', 'goblin-guide', 'AI_1')],
        graveyard: ['ornithopter', 'lightning-bolt'],
      },
    },
  };
  betrayalDuel = arenaPushSpellToStack(betrayalDuel, 'PLAYER', 'sf_strategic-betrayal#sb1', {
    seatId: 'AI_1',
  });
  betrayalDuel = arenaResolveTopOfStack(betrayalDuel);
  assert.equal(
    betrayalDuel.seats.AI_1.battlefield.length,
    0,
    'Strategic Betrayal deve exilar a criatura do oponente'
  );
  assert.equal(betrayalDuel.seats.AI_1.graveyard.length, 0, 'O cemitério inteiro do oponente deve ser exilado');
  assert.equal(
    betrayalDuel.seats.AI_1.exile.length,
    3,
    'Criatura + 2 cartas do cemitério devem ir para o exílio'
  );
  console.log('✔ 4. Strategic Betrayal (exila criatura + cemitério inteiro) OK');

  // 5. Georgiou: end-step lose 3 life + draw 1; doesn't lose at 0 or less life
  let georgiouDuel: ArenaDuelState = {
    ...makeDuel(),
    activeSeatId: 'PLAYER',
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        life: 20,
        hand: [],
        deck: Array(20).fill('plains'),
        battlefield: [makePerm('georgiou-1', 'sf_georgiou', 'PLAYER')],
      },
    },
  };
  georgiouDuel = arenaPassTurn(georgiouDuel);
  assert.equal(georgiouDuel.seats.PLAYER.life, 17, 'Georgiou: fim do turno perde 3 de vida');
  assert.equal(georgiouDuel.seats.PLAYER.hand.length, 1, 'Georgiou: fim do turno compra 1 carta');

  let georgiouZero: ArenaDuelState = {
    ...georgiouDuel,
    activeSeatId: 'PLAYER',
    seats: {
      ...georgiouDuel.seats,
      PLAYER: {
        ...georgiouDuel.seats.PLAYER,
        life: 2,
        hand: [],
        eliminated: false,
        battlefield: [makePerm('georgiou-1', 'sf_georgiou', 'PLAYER')],
      },
    },
  };
  georgiouZero = arenaPassTurn(georgiouZero);
  assert.equal(
    georgiouZero.seats.PLAYER.eliminated,
    false,
    'Georgiou impede a derrota por vida 0 ou menos'
  );
  assert.ok(
    georgiouZero.seats.PLAYER.battlefield.filter((p) => p.isToken).length >= 10,
    'Com vida <= 0, Georgiou cria dez fichas 1/1'
  );
  console.log('✔ 5. Georgiou (etapa final -3 vida/+1 carta, não perde com vida <= 0) OK');

  // 6. Everflowing Chalice: multikicker auto-invests leftover mana into charge counters
  let chaliceDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        hand: ['sf_everflowing-chalice#ec1'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 6 },
      },
    },
  };
  chaliceDuel = arenaPushSpellToStack(chaliceDuel, 'PLAYER', 'sf_everflowing-chalice#ec1');
  chaliceDuel = arenaResolveTopOfStack(chaliceDuel);
  const chalicePerm = chaliceDuel.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'sf_everflowing-chalice'
  )!;
  assert.equal(
    chalicePerm.counters.charge,
    3,
    'Everflowing Chalice com 6 de mana restante deve entrar com 3 marcadores de carga'
  );
  assert.equal(chaliceDuel.seats.PLAYER.manaPool.C, 0, 'Mana excedente deve ser consumido no multikicker');
  assert.deepEqual(
    getProducibleManaColors(chaliceDef, chalicePerm),
    ['C'],
    'Everflowing Chalice com marcadores passa a gerar {C}'
  );
  console.log('✔ 6. Everflowing Chalice (Multikicker → marcadores de carga e mana) OK');

  console.log('=== TODOS OS TESTES DE EFEITOS DE CARTA PASSARAM ===');
}

runCardEffectsAudit();
