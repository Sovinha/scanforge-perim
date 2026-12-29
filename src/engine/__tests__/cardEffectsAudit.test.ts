import assert from 'node:assert/strict';
import { refreshStatics } from '../statics';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { arenaResolveHandReveal } from '../arenaDuel';
import { getCardScripts } from '../cardScripts';
import { registerDynamicCards } from '../dynamicCards';
import {
  parseEndStepLoseDraw,
  parseMultikickerChargeArtifact,
  parseStaticStatModifiers,
  getCardEffectProfile,
  getUncoveredEffectClauses,
  cardPreventsZeroLifeLoss,
} from '../cardEffects';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import {
  getArenaPermanentCardDef,
  getArenaSpellTargetKind,
  getProducibleManaColors,
} from '../arenaDuel';
import { getTokenArtUrl } from '../tokenArt';
import { getCardRulesText } from '../cardRules';
import {
  arenaAssignBlockers,
  arenaGetEffectiveStats as readStats,
  arenaHasKeyword,
  arenaPushSpellToStack,
  canCastSpellAtTarget,
  createArenaDuel,
  getAttackTaxPerCreature,
  getEquipmentEquipCost,
  getPlaneswalkerAbilities,
  parsePlaneswalkerLoyaltyAbilities,
  parseEquipmentGrant,
  type ArenaDuelState,
  type ArenaPermanent,
} from '../arenaDuel';
import { getFullOracleText, parseOracleActionsFromText } from '../oracleEffects';
import {
  arenaActivateCardAbility,
  arenaActivateLoyalty,
  arenaEquipArtifact,
  arenaAiAutoEquip,
  arenaResolveTopOfStack,
  arenaDeclareAttackers,
  arenaResolveCombat,
  arenaPassTurn,
} from './helpers/settled';

/** Tables here are set up by hand: real play works the continuous bonuses out again after every action. */
const arenaGetEffectiveStats: typeof readStats = (state, perm) => {
  const next = refreshStatics(state);
  const same = next.seatOrder.flatMap((sid) => next.seats[sid].battlefield).find((p) => p.instanceId === perm.instanceId);
  return readStats(next, same ?? perm);
};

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
          id: 'sf_test-saga',
          name: 'Test Saga',
          colors: ['W'],
          manaCost: '{2}{W}',
          cmc: 3,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 3,
          goldPrice: 3,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Saga',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '1',
        oracleText:
          'I — Create a 1/1 white Soldier creature token.\nII, III — Creatures you control get +1/+1 until end of turn.',
        typeLine: 'Enchantment — Saga',
      },
      {
        card: {
          id: 'sf_test-equipment',
          name: 'Test Equipment',
          colors: ['C'],
          manaCost: '{2}',
          cmc: 2,
          type: 'ARTIFACT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'UNCOMMON',
          regionTag: 'TST',
        },
        exactName: 'Test Equipment',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '2',
        oracleText: 'Equipped creature gets +2/+2.\nEquip {2}',
        typeLine: 'Artifact — Equipment',
      },
      {
        card: {
          id: 'sf_test-planeswalker',
          name: 'Test Walker',
          colors: ['U'],
          manaCost: '{2}{U}{U}',
          cmc: 4,
          type: 'CREATURE',
          power: 0,
          toughness: 4,
          keywords: ['Planeswalker'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'MYTHIC',
          regionTag: 'TST',
        },
        exactName: 'Test Walker',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '3',
        oracleText: '+1: Draw a card.\n−2: Return target creature to its owner\'s hand.',
        typeLine: 'Legendary Planeswalker — Test',
        startingLoyalty: 4,
      },
      {
        card: {
          id: 'sf_test-anthem',
          name: 'Test Anthem',
          colors: ['W'],
          manaCost: '{1}{W}{W}',
          cmc: 3,
          type: 'CREATURE',
          power: 2,
          toughness: 1,
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Anthem',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '4',
        oracleText: 'Other creatures you control get +1/+1.',
        typeLine: 'Creature — Soldier',
      },
      {
        card: {
          id: 'sf_test-shrink',
          name: 'Test Shrink',
          colors: ['B'],
          manaCost: '{2}{B}',
          cmc: 3,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Shrink',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '5',
        oracleText: 'Nonartifact creatures your opponents control get -1/-1.',
        typeLine: 'Enchantment',
      },
      {
        card: {
          id: 'sf_test-unsummon',
          name: 'Test Unsummon',
          colors: ['U'],
          manaCost: '{U}',
          cmc: 1,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 1,
          goldPrice: 1,
          tierCap: 'COMMON',
          regionTag: 'TST',
        },
        exactName: 'Test Unsummon',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '6',
        oracleText: "Return target creature to its owner's hand.",
        typeLine: 'Instant',
      },
      {
        card: {
          id: 'sf_test-farewell',
          name: 'Test Farewell',
          colors: ['W'],
          manaCost: '{W}{W}',
          cmc: 2,
          type: 'SORCERY',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Farewell',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '7',
        oracleText: 'Exile all creatures.',
        typeLine: 'Sorcery',
      },
      {
        card: {
          id: 'sf_test-owl',
          name: 'Test Owl',
          colors: ['W'],
          manaCost: '{1}{W}',
          cmc: 2,
          type: 'CREATURE',
          power: 1,
          toughness: 1,
          keywords: ['Flying'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'COMMON',
          regionTag: 'TST',
        },
        exactName: 'Test Owl',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '8',
        oracleText: 'Flying\nWhen this creature enters, draw a card.',
        typeLine: 'Creature — Bird',
      },
      {
        card: {
          id: 'sf_test-blink',
          name: 'Test Blink',
          colors: ['W'],
          manaCost: '{W}',
          cmc: 1,
          type: 'INSTANT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 1,
          goldPrice: 1,
          tierCap: 'COMMON',
          regionTag: 'TST',
        },
        exactName: 'Test Blink',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '9',
        oracleText:
          "Exile target creature you control, then return it to the battlefield under its owner's control.",
        typeLine: 'Instant',
      },
      {
        card: {
          id: 'sf_test-resto',
          name: 'Test Resto Angel',
          colors: ['W'],
          manaCost: '{3}{W}',
          cmc: 4,
          type: 'CREATURE',
          power: 3,
          toughness: 4,
          keywords: ['Flash', 'Flying'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Resto Angel',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '10',
        oracleText:
          'Flash\nFlying\nWhen this creature enters, you may exile target non-Angel creature you control, then return that card to the battlefield under your control.',
        typeLine: 'Creature — Angel',
      },
      {
        card: {
          id: 'sf_test-virtue',
          name: 'Test Virtue',
          colors: ['W'],
          manaCost: '{1}{W}',
          cmc: 2,
          type: 'ENCHANTMENT',
          keywords: [],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 2,
          goldPrice: 2,
          tierCap: 'UNCOMMON',
          regionTag: 'TST',
        },
        exactName: 'Test Virtue',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '13',
        oracleText: 'Creature tokens you control get +1/+1 and have vigilance.',
        typeLine: 'Enchantment',
      },
      {
        card: {
          id: 'sf_test-queen',
          name: 'Test Swarm Queen',
          colors: ['G'],
          manaCost: '{4}{G}{G}',
          cmc: 6,
          type: 'CREATURE',
          power: 2,
          toughness: 2,
          keywords: ['Flying', 'Deathtouch'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 6,
          goldPrice: 6,
          tierCap: 'RARE',
          regionTag: 'TST',
        },
        exactName: 'Test Swarm Queen',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '12',
        oracleText:
          'Flying, deathtouch\nWhen this creature enters, create four 1/1 green Insect creature tokens with flying and deathtouch.',
        typeLine: 'Creature — Insect',
      },
      {
        card: {
          id: 'sf_test-pw',
          name: 'Test Walker',
          colors: ['W'],
          manaCost: '{2}{W}{W}',
          cmc: 4,
          type: 'CREATURE',
          power: 0,
          toughness: 4,
          keywords: ['Planeswalker'],
          rulesId: 'VANILLA_KEYWORDS',
          realBrlRef: 4,
          goldPrice: 4,
          tierCap: 'MYTHIC',
          regionTag: 'TST',
        },
        exactName: 'Test Walker',
        imageSmall: img,
        imageNormal: img,
        imageArtCrop: img,
        setCode: 'TST',
        collectorNumber: '11',
        oracleText:
          '+1: Create a 1/1 white Soldier creature token.\n-2: Draw a card. Test Walker deals 2 damage to any target.',
        typeLine: 'Legendary Planeswalker — Test',
        startingLoyalty: 4,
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

function registerEquipmentAndTokenCards(): void {
  const img = 'https://cards.scryfall.io/normal/front/x.jpg';
  const rec = (
    id: string,
    name: string,
    type: 'CREATURE' | 'ENCHANTMENT' | 'SORCERY' | 'ARTIFACT' | 'INSTANT',
    manaCost: string,
    oracleText: string,
    typeLine: string,
    extra: Partial<{
      colors: Array<'W' | 'U' | 'B' | 'R' | 'G' | 'C'>;
      cmc: number;
      power: number;
      toughness: number;
      keywords: string[];
    }> = {}
  ) => ({
    card: {
      id,
      name,
      colors: extra.colors ?? ['W'],
      manaCost,
      cmc: extra.cmc ?? 1,
      type,
      power: extra.power,
      toughness: extra.toughness,
      keywords: extra.keywords ?? [],
      rulesId: 'VANILLA_KEYWORDS' as const,
      realBrlRef: 10,
      goldPrice: 10,
      tierCap: 'RARE' as const,
      regionTag: 'TST',
    },
    exactName: name,
    imageSmall: img,
    imageNormal: img,
    imageArtCrop: img,
    setCode: 'TST',
    collectorNumber: '1',
    oracleText,
    typeLine,
  });

  registerDynamicCards(
    [
      rec('sf_adeline', 'Adeline, Resplendent Cathar', 'CREATURE', '{1}{W}{W}',
        "Vigilance\nWhenever you attack, for each opponent, create a 1/1 white Human Soldier creature token that's tapped and attacking that player or a planeswalker they control.\nAdeline, Resplendent Cathar's power is equal to the number of creatures you control.",
        'Legendary Creature — Human Knight', { power: 1, toughness: 4, cmc: 3 }),
      rec('sf_parallel-lives', 'Parallel Lives', 'ENCHANTMENT', '{3}{G}',
        'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.',
        'Enchantment', { colors: ['G'], cmc: 4 }),
      rec('sf_march-multitudes', 'March of the Multitudes', 'SORCERY', '{X}{G}{W}{W}',
        "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nCreate X 1/1 white Soldier creature tokens with lifelink.",
        'Instant', { colors: ['G', 'W'], cmc: 3 }),
      rec('sf_hornet-queen-2', 'Hornet Queen', 'CREATURE', '{4}{G}{G}{G}',
        'Flying, deathtouch\nWhen Hornet Queen enters, create four 1/1 green Insect creature tokens with flying and deathtouch.',
        'Creature — Insect', { colors: ['G'], power: 2, toughness: 2, cmc: 7 }),
      rec('sf_colossus-hammer', 'Colossus Hammer', 'ARTIFACT', '{1}',
        'Equipped creature gets +10/+10 and loses flying.\nEquip {8}',
        'Artifact — Equipment', { colors: ['C'], keywords: ['Equipment'] }),
      rec('sf_sword-fire-ice', 'Sword of Fire and Ice', 'ARTIFACT', '{3}',
        'Equipped creature gets +2/+2 and has protection from blue and from red.\nWhenever equipped creature deals combat damage to a player, Sword of Fire and Ice deals 2 damage to any target and you draw a card.\nEquip {2}',
        'Artifact — Equipment', { colors: ['C'], cmc: 3, keywords: ['Equipment'] }),
      rec('sf_puresteel-paladin', 'Puresteel Paladin', 'CREATURE', '{W}{W}',
        'Whenever an Equipment you control enters, you may draw a card.\nMetalcraft — As long as you control three or more artifacts, equip abilities you activate cost {0} to activate.',
        'Creature — Human Knight', { colors: ['W'], power: 2, toughness: 2, cmc: 2 }),
      rec('sf_fervent-champion', 'Fervent Champion', 'CREATURE', '{R}',
        'First strike, haste\nWhenever Fervent Champion attacks, you may attach target Equipment you control to it.\nEquip abilities you activate that target a creature you control cost {1} less to activate.',
        'Creature — Human Knight', { colors: ['R'], power: 1, toughness: 1, cmc: 1 }),
      rec('sf_test-blue-kill', 'Test Blue Kill', 'INSTANT', '{1}{U}',
        'Destroy target creature.', 'Instant', { colors: ['U'], cmc: 2 }),
      rec('sf_sram', 'Sram, Senior Edificer', 'CREATURE', '{1}{W}',
        'Whenever you cast an Aura, Equipment, or Vehicle spell, draw a card.',
        'Legendary Creature — Human Pilot', { colors: ['W'], power: 2, toughness: 2, cmc: 2 }),
      rec('sf_rancor', 'Rancor', 'ENCHANTMENT', '{G}',
        "Enchant creature\nEnchanted creature gets +2/+0 and has trample.\nWhen Rancor is put into a graveyard from the battlefield, return Rancor to its owner's hand.",
        'Enchantment — Aura', { colors: ['G'] }),
      rec('sf_ghostly-prison', 'Ghostly Prison', 'ENCHANTMENT', '{2}{W}',
        "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.",
        'Enchantment', { colors: ['W'] }),
      rec('sf_oblivion-ring', 'Oblivion Ring', 'ENCHANTMENT', '{2}{W}',
        "When Oblivion Ring enters, exile another target nonland permanent.\nWhen Oblivion Ring leaves the battlefield, return the exiled card to the battlefield under its owner's control.",
        'Enchantment', { colors: ['W'] }),
      rec('sf_march-light', 'March of Otherworldly Light', 'INSTANT', '{X}{W}',
        'As an additional cost to cast this spell, you may exile any number of white cards from your hand. This spell costs {1} less to cast for each card exiled this way.\nExile target artifact or creature with mana value X or less.',
        'Instant', { colors: ['W'], cmc: 1 }),
      rec('sf_test-disenchant', 'Test Disenchant', 'INSTANT', '{1}{G}',
        'Destroy target enchantment.', 'Instant', { colors: ['G'], cmc: 2 }),
      rec('sf_sheoldred', 'Sheoldred, the Apocalypse', 'CREATURE', '{2}{B}{B}',
        'Deathtouch\nWhenever you draw a card, you gain 2 life.\nWhenever an opponent draws a card, they lose 2 life.',
        'Legendary Creature — Praetor', { colors: ['B'], power: 4, toughness: 5, cmc: 4 }),
      rec('sf_jace-ms', 'Jace, the Mind Sculptor', 'CREATURE', '{2}{U}{U}',
        "+2: Look at the top card of target player's library. You may put that card on the bottom of that player's library.\n0: Draw three cards, then put two cards from your hand on top of your library in any order.\n-1: Return target creature to its owner's hand.\n-12: Exile all cards from target player's library, then that player shuffles their hand into their library.",
        'Legendary Planeswalker — Jace', { colors: ['U'], cmc: 4, keywords: ['Planeswalker'] }),
      rec('sf_elspeth-sc', "Elspeth, Sun's Champion", 'CREATURE', '{4}{W}{W}',
        "+1: Create three 1/1 white Soldier creature tokens.\n-3: Destroy all creatures with power 4 or greater.\n-7: You get an emblem with creatures you control get +2/+2.",
        'Legendary Planeswalker — Elspeth', { colors: ['W'], cmc: 6, keywords: ['Planeswalker'] }),
      rec('sf_wandering-emp', 'The Wandering Emperor', 'CREATURE', '{2}{W}{W}',
        "+2: Exile target tapped creature.\n-2: Put a +1/+1 counter on target creature you control. It gains first strike until end of turn. You gain 2 life.\n0: Create a 2/2 white Samurai creature token with vigilance.",
        'Legendary Planeswalker — Emperor', { colors: ['W'], cmc: 4, keywords: ['Planeswalker'] }),
      rec('sf_gideon-aoz', 'Gideon, Ally of Zendikar', 'CREATURE', '{2}{W}{W}',
        '+1: Create a 2/2 white Knight Ally creature token.\n-4: You get an emblem with creatures you control get +1/+1.\n0: Until end of turn, Gideon, Ally of Zendikar becomes a 5/5 Human Soldier Ally creature with indestructible that is still a planeswalker.',
        'Legendary Planeswalker — Gideon', { colors: ['W'], cmc: 4, keywords: ['Planeswalker'] }),
      rec('sf_sigarda-aid', "Sigarda's Aid", 'ENCHANTMENT', '{1}{W}',
        "Flash\nYou may cast Equipment spells as though they had flash.\nWhenever an Equipment you control enters, you may attach it to target creature you control.",
        'Enchantment', { colors: ['W'], cmc: 2 }),
    ],
    false
  );
}

function runCardEffectsAudit(): void {
  console.log('=== ScanForge Card Effects Registry Audit ===');
  registerReportedCards();
  registerEquipmentAndTokenCards();

  // 1. Every catalog card has a resolvable effect profile and no unknown Oracle text
  // is silently dropped when it clearly describes an effect.
  const unresolved: string[] = [];
  for (const card of ALL_CARDS) {
    if (card.id.startsWith('sf_')) continue; // runtime dynamic cards audited below by pattern
    const profile = getCardEffectProfile(card);
    // Ignore parenthetical reminder text (not an executable effect clause).
    const text = profile.oracleText.replace(/\([^)]*\)/g, ' ').toLowerCase();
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
  const georgiouScript = getCardScripts(georgiouDef);
  assert.deepEqual(
    [parseEndStepLoseDraw(georgiouDef), georgiouScript.triggers.map((t) => t.events.map((e) => e.on)), georgiouScript.unread],
    [null, [['END_STEP']], []],
    'Gatilho de etapa final de Georgiou deve ser lido uma única vez, pelo leitor novo'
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

  // 7. Regression: M.O.D.O.K. -1/-1 reduces Monastery Swiftspear (1/2 → 0/1) before combat
  let swiftspearDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        battlefield: [makePerm('modok-1', 'sf_modok', 'PLAYER')],
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        battlefield: [makePerm('swiftspear-1', 'monastery-swiftspear', 'AI_1')],
      },
    },
  };
  const swStats = arenaGetEffectiveStats(
    swiftspearDuel,
    swiftspearDuel.seats.AI_1.battlefield[0]
  );
  assert.deepEqual(
    swStats,
    { power: 0, toughness: 1 },
    'Lança Veloz (1/2) deve virar 0/1 sob a aura -1/-1 de M.O.D.O.K. antes do combate'
  );
  console.log('✔ 7. Regressão M.O.D.O.K. × Lança Veloz do Monastério (0/1) OK');

  // 8. Regression: Georgiou life <= 0 must not loop or eliminate across several turns
  let longGeorgiou: ArenaDuelState = {
    ...makeDuel(),
    activeSeatId: 'PLAYER',
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        life: 5,
        hand: [],
        deck: Array(30).fill('plains'),
        battlefield: [makePerm('georgiou-1', 'sf_georgiou', 'PLAYER')],
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        deck: Array(30).fill('plains'),
      },
    },
  };
  const startStamp = Date.now();
  for (let i = 0; i < 8; i += 1) {
    longGeorgiou = arenaPassTurn(longGeorgiou);
  }
  assert.ok(
    Date.now() - startStamp < 2000,
    'Etapa final de Georgiou não pode entrar em loop infinito'
  );
  assert.equal(
    longGeorgiou.seats.PLAYER.eliminated,
    false,
    'Georgiou deve impedir eliminação por vida <= 0 em turnos consecutivos'
  );
  assert.ok(
    longGeorgiou.seats.PLAYER.life < 0,
    'Vida do jogador deve ficar negativa com Georgiou em campo'
  );
  assert.ok(
    longGeorgiou.seats.PLAYER.battlefield.filter((p) => p.isToken).length <= 80,
    'Fichas de Georgiou devem ser finitas e determinísticas por etapa final'
  );
  console.log('✔ 8. Regressão Georgiou (vida <= 0 por vários turnos sem loop/derrota) OK');

  // 9. Dynamic imported batch: Saga / Equipment / Planeswalker are recognized with
  //    a clear failure message instead of a silent fallback.
  const sagaCard = CARDS_BY_ID.get('sf_test-saga')!;
  const equipCard = CARDS_BY_ID.get('sf_test-equipment')!;
  const pwCard = CARDS_BY_ID.get('sf_test-planeswalker')!;
  const sagaProfile = getCardEffectProfile(sagaCard);
  const equipProfile = getCardEffectProfile(equipCard);
  const pwProfile = getCardEffectProfile(pwCard);

  const batchChecks: Array<{ ok: boolean; id: string; oracle: string; expected: string }> = [
    {
      ok: sagaProfile.sagaChapters >= 2,
      id: sagaCard.id,
      oracle: sagaProfile.oracleText,
      expected: 'Saga com capítulos reconhecidos',
    },
    {
      ok: equipProfile.equipment,
      id: equipCard.id,
      oracle: equipProfile.oracleText,
      expected: 'Equipment com custo de equipar reconhecido',
    },
    {
      ok: pwProfile.loyaltyAbilities >= 2,
      id: pwCard.id,
      oracle: pwProfile.oracleText,
      expected: 'Planeswalker com habilidades de lealdade reconhecidas',
    },
  ];
  for (const check of batchChecks) {
    assert.ok(
      check.ok,
      `Efeito não mapeado (${check.expected}) em ${check.id}: "${check.oracle.replace(/\n/g, ' / ')}"`
    );
  }
  assert.deepEqual(
    getUncoveredEffectClauses(sagaCard),
    [],
    'Saga não deve ter cláusulas de efeito não cobertas'
  );
  console.log('✔ 9. Lote dinâmico (Saga, Equipment, Planeswalker) reconhecido com falha explícita OK');

  // 10. Scope precision: "other creatures you control" excludes the source;
  //     "nonartifact creatures your opponents control" skips artifact creatures.
  let scopeDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        battlefield: [
          makePerm('anthem-1', 'sf_test-anthem', 'PLAYER'),
          makePerm('ally-goblin', 'goblin-guide', 'PLAYER'),
          makePerm('shrink-1', 'sf_test-shrink', 'PLAYER'),
        ],
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        battlefield: [
          makePerm('enemy-goblin', 'goblin-guide', 'AI_1'),
          makePerm('enemy-orni', 'ornithopter', 'AI_1'),
        ],
      },
    },
  };
  const statsOf = (id: string, seat: 'PLAYER' | 'AI_1') =>
    arenaGetEffectiveStats(
      scopeDuel,
      scopeDuel.seats[seat].battlefield.find((p) => p.instanceId === id)!
    );
  assert.deepEqual(statsOf('anthem-1', 'PLAYER'), { power: 2, toughness: 1 }, '"Other creatures" não deve buffar a própria fonte');
  assert.deepEqual(statsOf('ally-goblin', 'PLAYER'), { power: 3, toughness: 3 }, '"Other creatures you control" deve buffar aliados');
  assert.deepEqual(statsOf('enemy-goblin', 'AI_1'), { power: 1, toughness: 1 }, '"Nonartifact" deve encolher Goblin Guide inimigo 2/2 → 1/1');
  assert.deepEqual(statsOf('enemy-orni', 'AI_1'), { power: 0, toughness: 2 }, 'Criatura artefato inimiga não recebe "nonartifact -1/-1"');
  console.log('✔ 10. Escopo de auras estáticas (other / nonartifact) OK');

  // 11. Banisher Priest: temporary exile returns the creature when it leaves the battlefield
  let banisherDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        hand: ['banisher-priest#bp1'],
        manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 2 },
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        battlefield: [
          makePerm('enemy-guide', 'goblin-guide', 'AI_1'),
        ],
      },
    },
  };
  banisherDuel = arenaPushSpellToStack(banisherDuel, 'PLAYER', 'banisher-priest#bp1');
  banisherDuel = arenaResolveTopOfStack(banisherDuel);
  assert.equal(
    banisherDuel.seats.AI_1.battlefield.length,
    0,
    'Banisher Priest deve exilar uma criatura inimiga ao entrar'
  );
  // The attacker arrives after the exile: the Priest always takes the best creature available.
  banisherDuel = {
    ...banisherDuel,
    seats: {
      ...banisherDuel.seats,
      AI_1: {
        ...banisherDuel.seats.AI_1,
        battlefield: [makePerm('enemy-angel', 'serra-angel', 'AI_1')],
      },
    },
  };
  const banisherPerm = banisherDuel.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'banisher-priest'
  )!;
  assert.ok(banisherPerm.exiledReturnCardId, 'Banisher Priest deve lembrar a carta exilada');

  // Serra Angel (4/4) kills Banisher Priest (2/2) in combat → the exiled creature returns
  let banisherCombat: ArenaDuelState = {
    ...banisherDuel,
    activeSeatId: 'AI_1',
    phase: 'COMBAT_DAMAGE',
    combat: {
      defenderSeatId: 'PLAYER',
      attackers: ['enemy-angel'],
      blockers: [{ attackerId: 'enemy-angel', blockerId: banisherPerm.instanceId }],
    },
  };
  banisherCombat = arenaResolveCombat(banisherCombat);
  assert.equal(
    banisherCombat.seats.PLAYER.battlefield.some((p) => p.cardId === 'banisher-priest'),
    false,
    'Banisher Priest deve morrer no combate contra Serra Angel 4/4'
  );
  assert.equal(
    banisherCombat.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
    true,
    'Carta exilada pelo Banisher Priest deve retornar ao campo ao sair de campo'
  );
  console.log('✔ 11. Banisher Priest (exílio temporário com retorno ao sair de campo) OK');

  // 12. Banisher Priest exiled (Swords to Plowshares) also returns its exiled card
  let banisherSwords: ArenaDuelState = {
    ...banisherDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...banisherDuel.seats,
      AI_1: {
        ...banisherDuel.seats.AI_1,
        hand: ['swords-to-plowshares#ai-sw'],
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 },
        life: 20,
      },
    },
  };
  const banisherId = banisherPerm.instanceId;
  banisherSwords = arenaPushSpellToStack(banisherSwords, 'AI_1', 'swords-to-plowshares#ai-sw', {
    seatId: 'PLAYER',
    permanentId: banisherId,
  });
  banisherSwords = arenaResolveTopOfStack(banisherSwords);
  assert.equal(
    banisherSwords.seats.PLAYER.battlefield.some((p) => p.cardId === 'banisher-priest'),
    false,
    'Banisher Priest deve sair de campo ao ser exilado por Swords to Plowshares'
  );
  assert.equal(
    banisherSwords.seats.PLAYER.exile.includes('banisher-priest'),
    true,
    'Banisher Priest exilado deve ir para o exílio'
  );
  assert.equal(
    banisherSwords.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
    true,
    'Carta exilada pelo Banisher Priest deve retornar mesmo quando o Priest é exilado'
  );
  console.log('✔ 12. Banisher Priest exilado (Swords to Plowshares) devolve a carta exilada OK');

  // 13. Banisher Priest bounced to hand also returns its exiled card
  let banisherBounce: ArenaDuelState = {
    ...banisherDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...banisherDuel.seats,
      AI_1: {
        ...banisherDuel.seats.AI_1,
        hand: ['sf_test-unsummon#ai-unsum'],
        manaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  banisherBounce = arenaPushSpellToStack(banisherBounce, 'AI_1', 'sf_test-unsummon#ai-unsum', {
    seatId: 'PLAYER',
    permanentId: banisherId,
  });
  banisherBounce = arenaResolveTopOfStack(banisherBounce);
  assert.equal(
    banisherBounce.seats.PLAYER.hand.some((h) => h.includes('banisher-priest')),
    true,
    'Banisher Priest deve voltar para a mão do dono ao ser devolvido (bounce)'
  );
  assert.equal(
    banisherBounce.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
    true,
    'Carta exilada pelo Banisher Priest deve retornar quando o Priest é devolvido à mão'
  );
  console.log('✔ 13. Banisher Priest devolvido à mão (bounce) devolve a carta exilada OK');

  // 14. Skyclave Apparition exiled (Swords) still creates the X/X Illusion token for the exiled card's owner
  let skyclaveDuel: ArenaDuelState = {
    ...makeDuel(),
    seats: {
      ...makeDuel().seats,
      PLAYER: {
        ...makeDuel().seats.PLAYER,
        hand: ['skyclave-apparition#sk1'],
        manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 },
      },
      AI_1: {
        ...makeDuel().seats.AI_1,
        battlefield: [makePerm('enemy-guide', 'goblin-guide', 'AI_1')],
      },
    },
  };
  skyclaveDuel = arenaPushSpellToStack(skyclaveDuel, 'PLAYER', 'skyclave-apparition#sk1');
  skyclaveDuel = arenaResolveTopOfStack(skyclaveDuel);
  const skyclavePerm = skyclaveDuel.seats.PLAYER.battlefield.find(
    (p) => p.cardId === 'skyclave-apparition'
  )!;
  const skyclaveId = skyclavePerm.instanceId;
  skyclaveDuel = {
    ...skyclaveDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...skyclaveDuel.seats,
      AI_1: {
        ...skyclaveDuel.seats.AI_1,
        hand: ['swords-to-plowshares#ai-sw2'],
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  skyclaveDuel = arenaPushSpellToStack(skyclaveDuel, 'AI_1', 'swords-to-plowshares#ai-sw2', {
    seatId: 'PLAYER',
    permanentId: skyclaveId,
  });
  skyclaveDuel = arenaResolveTopOfStack(skyclaveDuel);
  const illusion = skyclaveDuel.seats.AI_1.battlefield.find(
    (p) => p.isToken && p.cardId === 'token-illusion'
  );
  assert.ok(illusion, 'Skyclave Apparition exilado deve gerar a ficha Ilusão para o dono da carta exilada');
  assert.equal(illusion!.tokenPower, 1, 'Ilusão deve ser X/X com X = valor de mana da carta exilada (Goblin Guide MV 1)');
  console.log('✔ 14. Skyclave Apparition exilado (Swords) cria Ficha Ilusão X/X OK');

  // 15. Mass exile board wipe (Farewell) also returns Banisher Priest's exiled card
  let banisherWipe: ArenaDuelState = {
    ...banisherDuel,
    activeSeatId: 'AI_1',
    phase: 'MAIN_1',
    seats: {
      ...banisherDuel.seats,
      AI_1: {
        ...banisherDuel.seats.AI_1,
        hand: ['sf_test-farewell#ai-fw'],
        manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  banisherWipe = arenaPushSpellToStack(banisherWipe, 'AI_1', 'sf_test-farewell#ai-fw');
  banisherWipe = arenaResolveTopOfStack(banisherWipe);
  assert.equal(
    banisherWipe.seats.PLAYER.battlefield.some((p) => p.cardId === 'banisher-priest'),
    false,
    'Banisher Priest deve ser exilado pelo board wipe de exílio'
  );
  assert.equal(
    banisherWipe.seats.PLAYER.exile.includes('banisher-priest'),
    true,
    'Banisher Priest exilado em massa deve ir para o exílio'
  );
  assert.equal(
    banisherWipe.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
    true,
    'Carta exilada pelo Banisher Priest deve retornar após exílio em massa'
  );
  console.log('✔ 15. Banisher Priest exilado em massa (Exile all creatures) devolve a carta exilada OK');

  // 16. Blink (Ephemerate-style): own creature leaves and returns, re-firing ETB
  const owlCard = CARDS_BY_ID.get('sf_test-owl')!;
  const blinkCard = CARDS_BY_ID.get('sf_test-blink')!;
  assert.equal(
    getArenaSpellTargetKind(blinkCard),
    'SCRIPT',
    'Blink deve exigir alvo, lido do próprio texto'
  );
  const baseForBlink = makeDuel();
  let blinkDuel: ArenaDuelState = {
    ...baseForBlink,
    seats: {
      ...baseForBlink.seats,
      PLAYER: {
        ...baseForBlink.seats.PLAYER,
        hand: ['sf_test-blink#bl1'],
        deck: Array(10).fill('plains'),
        manaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 },
        battlefield: [makePerm('owl-1', 'sf_test-owl', 'PLAYER')],
      },
    },
  };
  const owlIdBefore = blinkDuel.seats.PLAYER.battlefield[0].instanceId;
  const handBeforeBlink = blinkDuel.seats.PLAYER.hand.length;
  blinkDuel = arenaPushSpellToStack(blinkDuel, 'PLAYER', 'sf_test-blink#bl1', {
    seatId: 'PLAYER',
    permanentId: owlIdBefore,
  });
  blinkDuel = arenaResolveTopOfStack(blinkDuel);
  const owlAfter = blinkDuel.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_test-owl');
  assert.ok(owlAfter, 'Criatura alvo do blink deve permanecer no campo');
  assert.notEqual(
    owlAfter!.instanceId,
    owlIdBefore,
    'Blink deve criar uma nova instância do permanente (novo objeto)'
  );
  assert.equal(
    blinkDuel.seats.PLAYER.hand.length,
    handBeforeBlink,
    'Blink deve refazer o ETB (Test Owl compra 1 carta ao voltar)'
  );
  assert.ok(
    blinkDuel.log.some((l) => l.includes('exilou e devolveu')),
    'Log deve registrar o blink'
  );
  console.log('✔ 16. Blink (Ephemerate): exila e devolve criatura própria, refazendo o ETB OK');

  // 17. Restoration Angel-style ETB blink picks a friendly non-Angel creature automatically
  const restoBase = makeDuel();
  let restoDuel: ArenaDuelState = {
    ...restoBase,
    seats: {
      ...restoBase.seats,
      PLAYER: {
        ...restoBase.seats.PLAYER,
        hand: ['sf_test-resto#r1'],
        deck: Array(10).fill('plains'),
        manaPool: { W: 4, U: 0, B: 0, R: 0, G: 0, C: 0 },
        battlefield: [makePerm('owl-2', 'sf_test-owl', 'PLAYER')],
      },
    },
  };
  const handBeforeResto = restoDuel.seats.PLAYER.hand.length;
  restoDuel = arenaPushSpellToStack(restoDuel, 'PLAYER', 'sf_test-resto#r1');
  restoDuel = arenaResolveTopOfStack(restoDuel);
  assert.equal(restoDuel.pendingHandReveal?.action, 'OWN_OPTION', '"you may": o jogador responde');
  restoDuel = arenaResolveTopOfStack(arenaResolveHandReveal(restoDuel, 0));
  assert.ok(
    restoDuel.seats.PLAYER.battlefield.some((p) => p.cardId === 'sf_test-resto'),
    'Restoration Angel deve entrar em campo'
  );
  const blinkedOwl = restoDuel.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_test-owl');
  assert.ok(blinkedOwl, 'Criatura própria (não-Anjo) deve continuar em campo após o blink do ETB');
  assert.notEqual(
    blinkedOwl!.instanceId,
    'owl-2',
    'ETB da Restoration Angel deve piscar a criatura própria (nova instância)'
  );
  assert.equal(
    restoDuel.seats.PLAYER.hand.length,
    handBeforeResto,
    'ETB da criatura piscada deve comprar 1 carta (Test Owl)'
  );
  console.log('✔ 17. ETB de blink (Restoration Angel) escolhe criatura própria e refaz o ETB OK');

  // 18. Dynamic Planeswalker (Scryfall) enters with its printed starting loyalty
  const pwBase = makeDuel();
  let pwDuel: ArenaDuelState = {
    ...pwBase,
    seats: {
      ...pwBase.seats,
      PLAYER: {
        ...pwBase.seats.PLAYER,
        hand: ['sf_test-pw#p1'],
        manaPool: { W: 4, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
    },
  };
  pwDuel = arenaPushSpellToStack(pwDuel, 'PLAYER', 'sf_test-pw#p1');
  pwDuel = arenaResolveTopOfStack(pwDuel);
  const walker = pwDuel.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_test-pw');
  assert.ok(walker, 'Planeswalker dinâmico deve entrar em campo');
  assert.equal(
    walker!.counters.loyalty,
    4,
    'Planeswalker importado do Scryfall deve entrar com a lealdade inicial impressa (4)'
  );
  console.log('✔ 18. Planeswalker dinâmico entra com lealdade inicial do Scryfall OK');

  // 19. Oracle token creation: subtype, full keyword list, real token art and honest rules text
  const queenBase = makeDuel();
  let queenDuel: ArenaDuelState = {
    ...queenBase,
    seats: {
      ...queenBase.seats,
      PLAYER: {
        ...queenBase.seats.PLAYER,
        hand: ['sf_test-queen#q1'],
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 6, C: 0 },
      },
    },
  };
  queenDuel = arenaPushSpellToStack(queenDuel, 'PLAYER', 'sf_test-queen#q1');
  queenDuel = arenaResolveTopOfStack(queenDuel);
  const insects = queenDuel.seats.PLAYER.battlefield.filter(
    (p) => p.isToken && p.tokenSubtype === 'Insect'
  );
  assert.equal(insects.length, 4, 'ETB deve criar 4 fichas de Inseto');
  const insect = insects[0];
  assert.equal(insect.tokenName, 'Ficha Inseto 1/1', 'Ficha deve ser nomeada com o subtipo correto');
  assert.ok(arenaHasKeyword(insect, 'FLYING'), 'Fichas de Inseto devem ter Voar');
  assert.ok(arenaHasKeyword(insect, 'DEATHTOUCH'), 'Fichas de Inseto devem ter Toque Mortífero');
  const insectCard = getArenaPermanentCardDef(insect)!;
  assert.ok(
    getTokenArtUrl(insectCard),
    'Ficha de Inseto deve usar a arte oficial de ficha do jogo (Scryfall)'
  );
  const insectRules = getCardRulesText(insectCard);
  assert.ok(
    insectRules.includes('Voar') && insectRules.includes('Toque Mortífero'),
    `Texto da ficha deve citar Voar e Toque Mortífero (recebido: "${insectRules}")`
  );
  assert.ok(
    !insectRules.includes('Vigilância'),
    'Ficha não deve herdar o texto genérico de VANILLA_KEYWORDS (Vigilância)'
  );
  console.log('✔ 19. Ficha de oráculo (subtipo, keywords, arte oficial e texto correto) OK');

  // 20. Token-scoped static anthem (Intangible Virtue): buffs only creature tokens, stacks per copy
  const virtueBase = makeDuel();
  const insectTokenPerm = makePerm('insp-1', 'token-insect', 'PLAYER', {
    isToken: true,
    tokenName: 'Ficha Inseto 1/1',
    tokenSubtype: 'Insect',
    tokenPower: 1,
    tokenToughness: 1,
    tokenKeywords: ['Flying', 'Deathtouch'],
  });
  let virtueDuel: ArenaDuelState = {
    ...virtueBase,
    seats: {
      ...virtueBase.seats,
      PLAYER: {
        ...virtueBase.seats.PLAYER,
        battlefield: [
          insectTokenPerm,
          makePerm('virtue-1', 'sf_test-virtue', 'PLAYER'),
          makePerm('virtue-2', 'sf_test-virtue', 'PLAYER'),
          makePerm('ally-goblin', 'goblin-guide', 'PLAYER'),
        ],
      },
    },
  };
  const tokenStats = arenaGetEffectiveStats(virtueDuel, insectTokenPerm);
  assert.deepEqual(
    tokenStats,
    { power: 3, toughness: 3 },
    'Intangible Virtue x2 deve dar +2/+2 a fichas de criatura (1/1 → 3/3)'
  );
  const nonTokenStats = arenaGetEffectiveStats(
    virtueDuel,
    virtueDuel.seats.PLAYER.battlefield.find((p) => p.instanceId === 'ally-goblin')!
  );
  assert.deepEqual(
    nonTokenStats,
    { power: 2, toughness: 2 },
    '"Creature tokens you control" não deve buffar criaturas não-ficha (Goblin Guide 2/2)'
  );
  console.log('✔ 20. Anthem de fichas (Intangible Virtue) aplica só a tokens e acumula OK');

  // 21. Graves/Oracle token subtype parsing: "fichas de criatura preta 2/2 do tipo Zumbi"
  const graveTitan = CARDS_BY_ID.get('grave-titan')!;
  const graveToken = parseOracleActionsFromText(getFullOracleText(graveTitan)).find(
    (a) => a.kind === 'CREATE_CREATURE_TOKEN'
  )!;
  assert.equal(graveToken.tokenSubtype, 'Zombie', 'Subtipo canônico (Scryfall EN) deve ser Zombie (não a cor "Preta")');
  assert.equal(graveToken.tokenName, 'Ficha Zumbi 2/2');
  assert.ok(
    getTokenArtUrl({
      id: 'token-zumbi',
      name: graveToken.tokenName!,
      tokenSubtype: graveToken.tokenSubtype,
      colors: [],
      manaCost: '',
      cmc: 0,
      type: 'CREATURE',
      keywords: [],
      rulesId: 'VANILLA_KEYWORDS',
      realBrlRef: 0,
      goldPrice: 0,
      tierCap: 'COMMON',
      regionTag: 'TOKEN',
    }),
    'Ficha Zumbi deve ter arte oficial (tradução PT do subtipo)'
  );
  console.log('✔ 21. Ficha do oráculo em PT (Grave Titan → Zumbi + arte oficial) OK');

  // 22. Parallel Lives doubles tokens created from multi-token ETB triggers (Hornet Queen 4 → 8)
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [makePerm('pl-1', 'sf_parallel-lives', 'PLAYER')],
          hand: ['sf_hornet-queen-2#h1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 7, C: 0 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_hornet-queen-2#h1');
    d = arenaResolveTopOfStack(d);
    const insects = d.seats.PLAYER.battlefield.filter(
      (p) => p.isToken && p.tokenSubtype === 'Insect'
    );
    assert.equal(insects.length, 8, 'Parallel Lives deve dobrar 4 Insetos para 8');
  }
  console.log('✔ 22. Parallel Lives dobra fichas de ETB com múltiplas fichas (4 → 8) OK');

  // 23. March of the Multitudes: X pago com a mana disponível cria X soldados com Vínculo com a Vida
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['sf_march-multitudes#m1'],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 5, C: 0 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_march-multitudes#m1');
    assert.equal(d.stack[0]?.xValue, 4, 'Com 7 mana e custo {X}{G}{W}{W}, X deve ser 4');
    d = arenaResolveTopOfStack(d);
    const soldiers = d.seats.PLAYER.battlefield.filter((p) => p.isToken);
    assert.equal(soldiers.length, 4, 'March deve criar X=4 fichas Soldado');
    assert.ok(
      arenaHasKeyword(soldiers[0], 'lifelink'),
      'Fichas de March devem ter Vínculo com a Vida'
    );
    assert.ok(getTokenArtUrl(getArenaPermanentCardDef(soldiers[0])!), 'Ficha Soldado deve ter arte oficial');
  }
  console.log('✔ 23. March of the Multitudes (X = mana disponível, fichas com Vínculo) OK');

  // 24. Adeline: poder = número de criaturas + ficha atacante ao atacar
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('ad-1', 'sf_adeline', 'PLAYER'),
            makePerm('gd-1', 'goblin-guide', 'PLAYER'),
          ],
        },
      },
    };
    const adeline = d.seats.PLAYER.battlefield[0];
    assert.equal(arenaGetEffectiveStats(d, adeline).power, 2, 'Adeline deve ter poder = 2 criaturas');
    d = arenaDeclareAttackers(d, ['ad-1'], 'AI_1');
    const adToken = d.seats.PLAYER.battlefield.find((p) => p.isToken);
    assert.ok(adToken && d.combat.attackers.includes(adToken.instanceId), 'Token de Adeline ataca no mesmo combate');
    assert.equal(arenaGetEffectiveStats(d, adeline).power, 3, 'Poder da Adeline sobe para 3 com a ficha');
  }
  console.log('✔ 24. Adeline (poder dinâmico * e ficha atacante) OK');

  // 25. Equipment: custo real de Equip, bônus reais, proteção e Puresteel/Fervent
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('ham', 'sf_colossus-hammer', 'PLAYER'),
            makePerm('sram', 'sf_sram', 'PLAYER'),
            makePerm('sword', 'sf_sword-fire-ice', 'PLAYER'),
          ],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
      },
    };
    const hammer = CARDS_BY_ID.get('sf_colossus-hammer')!;
    assert.equal(parseEquipmentGrant(hammer).equipCost, 8, 'Colossus Hammer deve custar Equipar {8}');
    const failed = arenaEquipArtifact(d, 'PLAYER', 'ham', 'sram');
    assert.equal(failed.seats.PLAYER.manaPool.C, 1, 'Equipar sem mana suficiente não deve consumir mana');
    assert.equal(
      failed.seats.PLAYER.battlefield.find((p) => p.instanceId === 'ham')?.equippedToPermId,
      undefined,
      'Equipar sem mana não deve anexar o equipamento'
    );

    d = {
      ...d,
      seats: {
        ...d.seats,
        PLAYER: { ...d.seats.PLAYER, manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 8 } },
      },
    };
    d = arenaEquipArtifact(d, 'PLAYER', 'ham', 'sram');
    const equippedSram = d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sram')!;
    assert.deepEqual(
      arenaGetEffectiveStats(d, equippedSram),
      { power: 12, toughness: 12 },
      'Colossus Hammer deve dar +10/+10 a Sram 2/2'
    );
    assert.equal(d.seats.PLAYER.manaPool.C, 0, 'Equipar {8} deve consumir 8 de mana');

    // Sword of Fire and Ice: +2/+2 e proteção contra azul/vermelho bloqueia remoção azul
    d = {
      ...d,
      seats: { ...d.seats, PLAYER: { ...d.seats.PLAYER, manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } } },
    };
    d = arenaEquipArtifact(d, 'PLAYER', 'sword', 'sram');
    const sramSword = d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sram')!;
    assert.equal(arenaGetEffectiveStats(d, sramSword).power, 14, 'Sword of Fire and Ice adiciona +2/+2');
    const blueKill = CARDS_BY_ID.get('sf_test-blue-kill')!;
    assert.equal(
      canCastSpellAtTarget(d, 'AI_1', blueKill, { seatId: 'PLAYER', permanentId: 'sram' }),
      false,
      'Criatura com proteção contra azul não pode ser alvo de remoção azul'
    );
  }

  // Puresteel Paladin: metalcraft zera Equipar e não compra carta ao entrar, mas compra quando Equipamento entra
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['sf_puresteel-paladin#p1'],
          deck: Array(10).fill('plains'),
          battlefield: [
            makePerm('a1', 'sf_colossus-hammer', 'PLAYER'),
            makePerm('a2', 'sf_sword-fire-ice', 'PLAYER'),
            makePerm('a3', 'sf_colossus-hammer', 'PLAYER'),
          ],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_puresteel-paladin#p1');
    d = arenaResolveTopOfStack(d);
    assert.equal(d.seats.PLAYER.hand.length, 0, 'Puresteel Paladin NÃO deve comprar ao entrar');
    assert.equal(
      getEquipmentEquipCost(d, 'PLAYER', CARDS_BY_ID.get('sf_colossus-hammer')!),
      0,
      'Metalcraft com 3+ artefatos deve zerar o custo de Equipar'
    );
    // Equipamento entrando dispara o "Whenever an Equipment you control enters, draw a card"
    d = {
      ...d,
      seats: {
        ...d.seats,
        PLAYER: {
          ...d.seats.PLAYER,
          hand: ['sf_sword-fire-ice#s1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 3 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_sword-fire-ice#s1');
    d = arenaResolveTopOfStack(d);
    assert.equal(d.seats.PLAYER.hand.length, 1, 'Puresteel deve comprar 1 carta quando um Equipamento entra');
  }

  // Fervent Champion: reduz {1} do custo de Equipar
  {
    const base = makeDuel();
    const d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('sword', 'sf_sword-fire-ice', 'PLAYER'),
            makePerm('ferv', 'sf_fervent-champion', 'PLAYER'),
          ],
        },
      },
    };
    assert.equal(
      getEquipmentEquipCost(d, 'PLAYER', CARDS_BY_ID.get('sf_sword-fire-ice')!),
      1,
      'Fervent Champion deve reduzir Equipar {2} para {1}'
    );
  }
  console.log('✔ 25. Equipamentos (custo real, +10/+10, proteção, Puresteel metalcraft e Fervent -1) OK');

  // 26. Aura (Rancor) anexa, concede +2/+0 e Trample, e volta à mão quando criatura vai ao cemitério
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [makePerm('sram', 'sf_sram', 'PLAYER')],
          hand: ['sf_rancor#r1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 },
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [makePerm('titan', 'primeval-titan', 'AI_1')],
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_rancor#r1', {
      seatId: 'PLAYER',
      permanentId: 'sram',
    });
    // Sram's own cast trigger sits above the Aura.
    while (d.stack.length > 0) d = arenaResolveTopOfStack(d);
    const aura = d.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_rancor')!;
    assert.equal(aura.attachedToPermId, 'sram', 'Rancor deve anexar à criatura alvo');
    const sram = d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sram')!;
    assert.deepEqual(
      arenaGetEffectiveStats(d, sram),
      { power: 4, toughness: 2 },
      'Rancor concede +2/+0'
    );
    assert.ok(arenaHasKeyword(sram, 'trample'), 'Rancor concede Atropelar');

    // Sram bloqueia Shivan Dragon 5/5 e morre → Rancor volta à mão
    d = {
      ...d,
      activeSeatId: 'AI_1',
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...d.seats,
        AI_1: {
          ...d.seats.AI_1,
          battlefield: [makePerm('titan', 'primeval-titan', 'AI_1')],
        },
      },
    };
    d = arenaDeclareAttackers(d, ['titan'], 'PLAYER');
    d = arenaAssignBlockers(d, [{ attackerId: 'titan', blockerId: 'sram' }]);
    d = arenaResolveCombat(d);
    assert.ok(!d.seats.PLAYER.battlefield.some((p) => p.instanceId === 'sram'));
    assert.ok(d.seats.PLAYER.hand.includes('sf_rancor'), 'Rancor deve voltar à mão');
    assert.ok(!d.seats.PLAYER.battlefield.some((p) => p.cardId === 'sf_rancor'));
  }
  console.log('✔ 26. Aura Rancor (anexar, +2/+0/Trample e retorno à mão) OK');

  // 27. Ghostly Prison: taxa {2} por atacante; sem mana suficiente, ataca menos
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('a1', 'sf_sram', 'PLAYER'),
            makePerm('a2', 'sf_sram', 'PLAYER'),
            makePerm('a3', 'sf_sram', 'PLAYER'),
            makePerm('l1', 'plains', 'PLAYER'),
            makePerm('l2', 'plains', 'PLAYER'),
            makePerm('l3', 'plains', 'PLAYER'),
          ],
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [makePerm('gp', 'sf_ghostly-prison', 'AI_1')],
        },
      },
    };
    assert.equal(getAttackTaxPerCreature(d, 'AI_1'), 2);
    d = arenaDeclareAttackers(d, ['a1', 'a2', 'a3'], 'AI_1');
    assert.equal(d.combat.attackers.length, 1, '3 terrenos só pagam 1 atacante ({2})');
    assert.equal(
      d.seats.PLAYER.battlefield.filter((p) => p.cardId === 'plains' && p.tapped).length,
      2,
      'Deve ser virado 2 terrenos para pagar a taxa'
    );
    assert.ok(d.log.some((l) => l.includes('Ghostly Prison')), 'Log deve registrar a taxa');
  }
  console.log('✔ 27. Ghostly Prison (taxa {2}/atacante e limite por mana) OK');

  // 28. Oblivion Ring: ETB exila permanente não de terreno e devolve ao sair
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['sf_oblivion-ring#o1'],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [makePerm('sheo', 'sf_sheoldred', 'AI_1')],
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_oblivion-ring#o1');
    d = arenaResolveTopOfStack(d);
    assert.ok(!d.seats.AI_1.battlefield.some((p) => p.instanceId === 'sheo'));
    assert.ok(d.seats.AI_1.exile.includes('sf_sheoldred'));
    const orPerm = d.seats.PLAYER.battlefield.find((p) => p.cardId === 'sf_oblivion-ring')!;
    assert.equal(orPerm.holding?.[0]?.cardId, 'sf_sheoldred');

    d = {
      ...d,
      activeSeatId: 'AI_1',
      phase: 'MAIN_1',
      seats: {
        ...d.seats,
        AI_1: {
          ...d.seats.AI_1,
          hand: ['sf_test-disenchant#n1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'AI_1', 'sf_test-disenchant#n1', {
      seatId: 'PLAYER',
      permanentId: orPerm.instanceId,
    });
    d = arenaResolveTopOfStack(d);
    assert.ok(!d.seats.PLAYER.battlefield.some((p) => p.cardId === 'sf_oblivion-ring'));
    assert.ok(
      d.seats.AI_1.battlefield.some((p) => p.cardId === 'sf_sheoldred'),
      'Sheoldred deve retornar ao sair Oblivion Ring'
    );
  }
  console.log('✔ 28. Oblivion Ring (exílio no ETB e retorno ao sair) OK');

  // 29. March of Otherworldly Light: exila artefato/criatura com MV <= X
  {
    const acts = parseOracleActionsFromText(
      'Exile target artifact or creature with mana value X or less.'
    );
    assert.ok(
      acts.some((a) => a.kind === 'EXILE_CREATURE_OR_ARTIFACT' && a.maxManaValueX),
      'Parser deve reconhecer o exílio com MV <= X'
    );
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['sf_march-light#m1'],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 },
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [
            makePerm('orn', 'ornithopter', 'AI_1'),
            makePerm('sheo', 'sf_sheoldred', 'AI_1'),
          ],
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_march-light#m1', {
      seatId: 'AI_1',
      permanentId: 'orn',
    });
    d = arenaResolveTopOfStack(d);
    assert.ok(!d.seats.AI_1.battlefield.some((p) => p.instanceId === 'orn'));
    assert.ok(d.seats.AI_1.exile.includes('ornithopter'), 'Ornithopter (MV 0 <= X 1) deve ser exilado');

    // Com X=1 não pode exilar Sheoldred (MV 4)
    let d2: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['sf_march-light#m2'],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 },
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [makePerm('sheo2', 'sf_sheoldred', 'AI_1')],
        },
      },
    };
    d2 = arenaPushSpellToStack(d2, 'PLAYER', 'sf_march-light#m2', {
      seatId: 'AI_1',
      permanentId: 'sheo2',
    });
    d2 = arenaResolveTopOfStack(d2);
    assert.ok(
      d2.seats.AI_1.battlefield.some((p) => p.instanceId === 'sheo2'),
      'MV 4 > X 1: Sheoldred não pode ser exilado'
    );
  }
  console.log('✔ 29. March of Otherworldly Light (exílio com valor de mana ≤ X) OK');

  // 30. IA equipa artefatos antes do combate
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        AI_1: {
          ...base.seats.AI_1,
          manaPool: { W: 0, U: 0, B: 1, R: 0, G: 0, C: 0 },
          battlefield: [
            makePerm('cp', 'cranial-plating', 'AI_1'),
            makePerm('sh', 'sf_sheoldred', 'AI_1'),
          ],
        },
      },
    };
    d = arenaAiAutoEquip(d, 'AI_1');
    assert.equal(
      d.seats.AI_1.battlefield.find((p) => p.instanceId === 'cp')?.equippedToPermId,
      'sh',
      'IA deve equipar Cranial Plating na melhor criatura'
    );
    assert.equal(
      arenaGetEffectiveStats(d, d.seats.AI_1.battlefield.find((p) => p.instanceId === 'sh')!).power,
      5,
      'Cranial Plating deve dar +1/+0 por artefato (4/5 → 5/5)'
    );
  }
  console.log('✔ 30. IA auto-equipa artefatos (Cranial Plating) OK');

  // 31. Dynamic planeswalkers: real Oracle loyalty abilities, 1×/turn, different walkers each work
  {
    const jaceCard = CARDS_BY_ID.get('sf_jace-ms')!;
    const jaceAbilities = parsePlaneswalkerLoyaltyAbilities(jaceCard);
    assert.deepEqual(
      jaceAbilities.map((a) => a.costLabel),
      ['+2', '0', '-1', '-12'],
      'Jace, the Mind Sculptor deve expor suas habilidades reais (+2/0/-1/-12)'
    );
    assert.equal(
      getPlaneswalkerAbilities(jaceCard, 'OFFICIAL_MTG')[0]?.mode,
      'ABILITY:0'
    );

    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          deck: Array(20).fill('plains'),
          hand: [],
          battlefield: [
            makePerm('jace', 'sf_jace-ms', 'PLAYER', {
              counters: { ...makePerm('x', 'x', 'PLAYER').counters, loyalty: 3 },
            }),
            makePerm('elp', 'sf_elspeth-sc', 'PLAYER', {
              counters: { ...makePerm('x', 'x', 'PLAYER').counters, loyalty: 6 },
            }),
            makePerm('wan', 'sf_wandering-emp', 'PLAYER', {
              counters: { ...makePerm('x', 'x', 'PLAYER').counters, loyalty: 4 },
            }),
          ],
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [
            makePerm('sheo', 'sheoldred-apocalypse', 'AI_1'),
            makePerm('orn', 'ornithopter', 'AI_1', { tapped: true }),
          ],
        },
      },
    };
    d = arenaActivateLoyalty(d, 'PLAYER', 'jace', 'ABILITY:0');
    const jaceAfter = d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'jace')!;
    assert.equal(jaceAfter.counters.loyalty, 5, '+2 leva Jace de 3 para 5');
    assert.equal(jaceAfter.loyaltyActivatedTurn, d.turn, 'Marca ativação no turno');
    const blocked = arenaActivateLoyalty(d, 'PLAYER', 'jace', 'ABILITY:0');
    assert.equal(blocked, d, 'Mesmo Planeswalker não pode ativar 2× no mesmo turno (CR 606.3)');

    // Outro Planeswalker diferente ainda pode ativar no mesmo turno
    d = arenaActivateLoyalty(d, 'PLAYER', 'elp', 'ABILITY:0');
    assert.equal(
      d.seats.PLAYER.battlefield.filter((p) => p.isToken).length,
      3,
      'Elspeth +1 cria 3 fichas Soldado'
    );
    d = arenaActivateLoyalty(d, 'PLAYER', 'wan', 'ABILITY:0');
    assert.ok(
      d.seats.AI_1.exile.includes('ornithopter'),
      'The Wandering Emperor +2 exila a criatura virada (Ornithopter)'
    );
    assert.ok(
      d.seats.AI_1.battlefield.some((p) => p.instanceId === 'sheo'),
      'Criatura não virada (Sheoldred) não é exilada por "target tapped creature"'
    );

    // Elspeth -3 destrói criaturas com poder 4 ou maior (Sheoldred 4/5)
    d = {
      ...d,
      turn: d.turn + 1,
      seats: {
        ...d.seats,
        PLAYER: {
          ...d.seats.PLAYER,
          battlefield: d.seats.PLAYER.battlefield.map((p) =>
            p.instanceId === 'elp'
              ? { ...p, loyaltyActivatedTurn: undefined, counters: { ...p.counters, loyalty: 6 } }
              : p
          ),
        },
      },
    };
    d = arenaActivateLoyalty(d, 'PLAYER', 'elp', 'ABILITY:1');
    assert.ok(
      !d.seats.AI_1.battlefield.some((p) => p.instanceId === 'sheo'),
      'Elspeth -3 deve destruir Sheoldred (poder 4+)'
    );
  }
  console.log('✔ 31. Planeswalkers dinâmicos (habilidades reais do Oracle e 1×/turno) OK');

  // 32. Counterspell cannot be cast on an empty stack (no card-draw fallback)
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['counterspell#c1'],
          manaPool: { W: 0, U: 2, B: 0, R: 0, G: 0, C: 0 },
        },
      },
    };
    const before = d.seats.PLAYER.hand.length;
    d = arenaPushSpellToStack(d, 'PLAYER', 'counterspell#c1');
    assert.equal(d.seats.PLAYER.hand.length, before, 'Counterspell não deve ser conjurada com pilha vazia');
    assert.equal(d.stack.length, 0, 'Nada deve entrar na pilha');
    assert.ok(d.log.some((l) => l.includes('Counterspell')));
  }
  console.log('✔ 32. Counterspell exige mágica inimiga na Pilha (sem fallback de compra) OK');

  // 33. Edge cases: Sol Ring pays Ghostly Prison, Gideon 0 becomes creature, equip transfer reverts stats
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('a1', 'sf_sram', 'PLAYER'),
            makePerm('a2', 'sf_sram', 'PLAYER'),
            makePerm('sol', 'sol-ring', 'PLAYER'),
          ],
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [makePerm('gp', 'sf_ghostly-prison', 'AI_1')],
        },
      },
    };
    d = arenaDeclareAttackers(d, ['a1', 'a2'], 'AI_1');
    assert.equal(d.combat.attackers.length, 1, 'Sol Ring ({C}{C}) deve pagar 1 atacante sob Ghostly Prison');
    assert.equal(
      d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sol')?.tapped,
      true,
      'Sol Ring deve ser virado para pagar a taxa'
    );

    // Gideon, Ally of Zendikar 0 → criatura 5/5 Indestrutível até o fim do turno
    let g: ArenaDuelState = {
      ...base,
      phase: 'MAIN_1',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('gid', 'sf_gideon-aoz', 'PLAYER', {
              counters: { ...makePerm('x', 'x', 'PLAYER').counters, loyalty: 4 },
            }),
          ],
        },
      },
    };
    g = arenaActivateLoyalty(g, 'PLAYER', 'gid', 'ABILITY:2');
    const gideonPerm = g.seats.PLAYER.battlefield.find((p) => p.instanceId === 'gid')!;
    assert.equal(gideonPerm.isCreatureUntilEndOfTurn, true);
    assert.deepEqual(arenaGetEffectiveStats(g, gideonPerm), { power: 5, toughness: 5 });
    assert.ok(arenaHasKeyword(gideonPerm, 'indestructible'), 'Gideon deve ficar Indestrutível');
    g = { ...g, phase: 'COMBAT_DECLARE_ATTACKERS' };
    g = arenaDeclareAttackers(g, ['gid'], 'AI_1');
    assert.deepEqual(g.combat.attackers, ['gid'], 'Gideon-criatura pode atacar');

    // Equip transfer: old target loses the bonuses, new target gains them
    let e: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('s1', 'sf_sram', 'PLAYER'),
            // Copy that is not legendary, or the legend rule would remove one of them.
            { ...makePerm('s2', 'sf_sram', 'PLAYER'), notLegendary: true },
            makePerm('ham', 'sf_colossus-hammer', 'PLAYER'),
          ],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 24 },
        },
      },
    };
    e = arenaEquipArtifact(e, 'PLAYER', 'ham', 's1');
    e = arenaEquipArtifact(e, 'PLAYER', 'ham', 's1');
    assert.equal(
      arenaGetEffectiveStats(e, e.seats.PLAYER.battlefield.find((p) => p.instanceId === 's1')!).power,
      12,
      'Re-equipar no mesmo alvo não pode empilhar +10/+10 duas vezes'
    );
    e = arenaEquipArtifact(e, 'PLAYER', 'ham', 's2');
    assert.equal(
      arenaGetEffectiveStats(e, e.seats.PLAYER.battlefield.find((p) => p.instanceId === 's1')!).power,
      2,
      'Alvo antigo deve perder os bônus ao transferir o equipamento'
    );
    assert.equal(
      arenaGetEffectiveStats(e, e.seats.PLAYER.battlefield.find((p) => p.instanceId === 's2')!).power,
      12,
      'Novo alvo recebe +10/+10'
    );
  }
  console.log('✔ 33. Casos de borda (Sol Ring × Ghostly Prison, Gideon criatura, transferência de equipamento) OK');

  // 34. Sigarda's Aid: flash para Equipamentos, anexo gratuito no ETB, e resto a Hexproof/Shroud
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('sram', 'sf_sram', 'PLAYER'),
            makePerm('aid', 'sf_sigarda-aid', 'PLAYER'),
          ],
          hand: ['sf_colossus-hammer#h1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'sf_colossus-hammer#h1');
    assert.equal(d.stack.length, 2, 'Colossus Hammer e o gatilho de compra do Sram');
    while (d.stack.length > 0) d = arenaResolveTopOfStack(d);
    const hammer = d.seats.PLAYER.battlefield.find(
      (p) => p.cardId === 'sf_colossus-hammer'
    )!;
    assert.equal(
      hammer.equippedToPermId,
      'sram',
      "Sigarda's Aid deve anexar o Equipamento ao entrar"
    );
    assert.equal(
      arenaGetEffectiveStats(d, d.seats.PLAYER.battlefield.find((p) => p.instanceId === 'sram')!).power,
      12,
      "Hammer anexado pelo Sigarda's Aid sem pagar {8} de Equipar"
    );
    assert.equal(d.seats.PLAYER.manaPool.C, 0, 'Apenas o custo {1} de conjuração é pago');

    // Flash: pode conjurar Equipment na fase de combate
    let flash: ArenaDuelState = {
      ...base,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [
            makePerm('sram', 'sf_sram', 'PLAYER'),
            makePerm('aid', 'sf_sigarda-aid', 'PLAYER'),
          ],
          hand: ['sf_colossus-hammer#h2'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
      },
    };
    flash = arenaPushSpellToStack(flash, 'PLAYER', 'sf_colossus-hammer#h2');
    assert.ok(flash.stack.some((i) => i.cardId.startsWith('sf_colossus-hammer')), "Sigarda's Aid dá Flash aos Equipamentos");

    // Sem Sigarda's Aid, conjurar Equipamento fora do Main deve falhar
    let noFlash: ArenaDuelState = {
      ...base,
      phase: 'COMBAT_DECLARE_ATTACKERS',
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          battlefield: [makePerm('sram', 'sf_sram', 'PLAYER')],
          hand: ['sf_colossus-hammer#h3'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
      },
    };
    const before = noFlash;
    noFlash = arenaPushSpellToStack(noFlash, 'PLAYER', 'sf_colossus-hammer#h3');
    assert.equal(noFlash, before, 'Sem flash, Equipamento não pode ser conjurado fora do Main');

    // Hexproof/Shroud: não deve anexar automaticamente
    for (const kw of ['Hexproof', 'Shroud']) {
      let h: ArenaDuelState = {
        ...base,
        seats: {
          ...base.seats,
          PLAYER: {
            ...base.seats.PLAYER,
            battlefield: [
              makePerm('sram', 'sf_sram', 'PLAYER', { tempKeywords: [kw] }),
              makePerm('aid', 'sf_sigarda-aid', 'PLAYER'),
            ],
            hand: ['sf_colossus-hammer#h4'],
            manaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 },
          },
        },
      };
      h = arenaPushSpellToStack(h, 'PLAYER', 'sf_colossus-hammer#h4');
      while (h.stack.length > 0) h = arenaResolveTopOfStack(h);
      const hm = h.seats.PLAYER.battlefield.find(
        (p) => p.cardId === 'sf_colossus-hammer'
      )!;
      assert.equal(
        hm.equippedToPermId,
        undefined,
        `Sigarda's Aid não deve anexar em criatura com ${kw}`
      );
    }
  }
  console.log("✔ 34. Sigarda's Aid (flash, anexo grátis no ETB e respeito a Hexproof/Shroud) OK");

  // 35. Banishing Light (Luz Banidora): encantamento exila não-terreno no ETB e devolve ao sair
  {
    const base = makeDuel();
    let d: ArenaDuelState = {
      ...base,
      seats: {
        ...base.seats,
        PLAYER: {
          ...base.seats.PLAYER,
          hand: ['banishing-light#b1'],
          manaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 },
        },
        AI_1: {
          ...base.seats.AI_1,
          battlefield: [
            makePerm('enemy-guide', 'goblin-guide', 'AI_1'),
            makePerm('enemy-orni', 'ornithopter', 'AI_1'),
          ],
        },
      },
    };
    d = arenaPushSpellToStack(d, 'PLAYER', 'banishing-light#b1');
    d = arenaResolveTopOfStack(d);
    const blPerm = d.seats.PLAYER.battlefield.find(
      (p) => p.cardId === 'banishing-light'
    );
    assert.ok(blPerm, 'Banishing Light deve entrar como encantamento');
    assert.equal(
      d.seats.AI_1.battlefield.length,
      1,
      'Banishing Light deve exilar uma permanente não-terreno do oponente ao entrar'
    );
    assert.ok(
      blPerm.exiledReturnCardId,
      'Banishing Light deve lembrar a permanente exilada'
    );
    assert.ok(
      !d.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
      'Goblin Guide deve sair do campo ao ser exilada'
    );

    // Destruir o encantamento com Disenchant → a carta exilada retorna
    d = {
      ...d,
      activeSeatId: 'AI_1',
      phase: 'MAIN_1',
      seats: {
        ...d.seats,
        AI_1: {
          ...d.seats.AI_1,
          hand: ['sf_test-disenchant#n1'],
          manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
        },
      },
    };
    d = arenaPushSpellToStack(d, 'AI_1', 'sf_test-disenchant#n1', {
      seatId: 'PLAYER',
      permanentId: blPerm.instanceId,
    });
    d = arenaResolveTopOfStack(d);
    assert.ok(
      !d.seats.PLAYER.battlefield.some((p) => p.cardId === 'banishing-light'),
      'Banishing Light deve ser destruída pelo Disenchant'
    );
    assert.ok(
      d.seats.AI_1.battlefield.some((p) => p.cardId === 'goblin-guide'),
      'A permanente exilada deve retornar ao sair de Banishing Light'
    );
  }
  console.log('✔ 35. Banishing Light (exílio de não-terreno no ETB e retorno ao sair) OK');

  console.log('=== TODOS OS TESTES DE EFEITOS DE CARTA PASSARAM ===');
}

runCardEffectsAudit();
