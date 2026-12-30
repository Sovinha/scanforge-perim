import { isStandardSet } from '../banlist';
import {
  applyCareerBooster,
  applyCareerPullToCollection,
  buildCareerStarterDeck,
  CAREER_BOOSTER_COST,
  createCareerSave,
  CAREER_DAILY_WIN_BONUS,
  getCareerBoosterPool,
  getCareerDayKey,
  getCareerEditionAvailability,
  buyCareerBoosterOffer,
  getCareerBoosterOffers,
  buyCareerMarketOffer,
  getCareerMarketOffers,
  refreshCareerMarket,
  CAREER_MARKET_REFRESH_COST,
  isCareerCardLegal,
  normalizeCareerSave,
  openCareerBooster,
  purchaseCareerBooster,
  resolveCareerMatch,
  claimCareerEmailReward,
  resolvePreMatchStake,
  startCareerEvent,
  updateCareerDeckRules,
  ALBUM_MILESTONES,
  CAREER_ACHIEVEMENTS,
  CAREER_MYTHIC_PITY,
  CAREER_SEASON_DAYS,
  CAREER_SKIP_MAX,
  canSignCareerSponsor,
  getCareerBoosterPayment,
  CAREER_SEASON_DUELS,
  CAREER_SEASON_NPCS,
  CAREER_SEASON_ROUNDS,
  CAREER_PROMOTED,
  getCareerDuelOdds,
  getCareerEditions,
  getCareerRoundEventId,
  getCareerSeason,
  getCareerSeasonDeck,
  getCareerSeasonEnd,
  getCareerSeasonPrize,
  isCareerEditionAllowed,
  careerRandom,
  claimCareerAchievement,
  claimCareerAlbum,
  claimCareerDailyBonus,
  claimCareerLevels,
  claimCareerMission,
  getCareerAlbum,
  getCareerBoosterPrice,
  getCareerEdition,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerLevel,
  getCareerSeasonView,
  getEditionBoosterProfile,
  getUnclaimedCareerLevels,
  planEditionPack,
  refreshCareerWeek,
  buildCareerOpponentDeck,
  CAREER_CUP_STAGES,
  CAREER_SCOUT_COST,
  CAREER_SCOUT_DUELS,
  getCareerCupEvent,
  getCareerDeckPower,
  getCareerOpponent,
  getCareerScoutPicks,
  getCareerSpareCopies,
  getEditionBoosterProfile as boosterProfile,
  getRecycleGoldForCard,
  sellCareerCard,
  sendCareerScout,
  signCareerScoutPick,
  signCareerSponsor,
  careerOpponentById,
  pickCareerOpponent,
  claimStoryBoosters,
  getCareerTableMates,
  getStoryBoosterClaims,
  getStoryChapterEdition,
  isCareerBoosterEdition,
  addCareerBond,
  CAREER_CAST,
  CAREER_FESTIVALS,
  CAREER_PLACES,
  canTalkToCareerCast,
  claimCareerWeeklyGoal,
  getCareerBossOpponent,
  getCareerCastOpponent,
  getCareerClock,
  getCareerEventLock,
  getCareerFestival,
  CAREER_OCCASIONS,
  claimCareerOccasionGoal,
  claimCareerOccasionPrize,
  getCareerOccasions,
  getCareerWeekend,
  getCareerWeekendEvent,
  getCareerWeekendPrize,
  getCareerWeeklyBoosters,
  getCareerWeekKey,
  swapCareerWeeklyGoal,
  getCareerFriendlyEventId,
  getCareerGiftOptions,
  getCareerHearts,
  getCareerNemesis,
  getCareerPartner,
  getCareerPeopleAt,
  getCareerStoryBosses,
  getCareerTradePayment,
  getCareerTrades,
  getCareerVisitingBoss,
  getMaxCopiesForCard,
  giftCareerCast,
  makeCareerTrade,
  rateCareerOpponent,
  setCareerHardness,
  setCareerPartner,
  talkToCareerCast,
  type CareerPackCard,
  type CareerSave,
} from '../career';
import { arenaAdvanceUntilPlayerTurn, arenaAssignBlockers, arenaDeclareAttackers, arenaPassTurn, arenaPlayLand, arenaResolveCombat, createArenaDuel, type ArenaPermanent } from '../arenaDuel';
import type { ModifierRank, TableEffects } from '../towerModifiers';
import {
  CAREER_TOWER_FLOORS,
  getCareerMatchXp,
  getCareerTowerEffects,
  getCareerTowerEvent,
  getCareerTowerExtraLife,
  getCareerTowerFloor,
  getCareerTowerOpponent,
  getCareerTowerProgress,
  getNextCareerBoons,
  getTowerDeckTarget,
  restartCareerTower,
} from '../career';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { extractCardId } from '../duelTypes';
import { STORY_ERAS } from '../story/storyProgress';
import { RULES_PT_IDS, translateKeywordLine } from '../rulesTextPt';
import {
  getCareerUpgradeFinder,
  getCareerCardPool,
  getCareerCardPrice,
  CAREER_DAILY_DISCOUNT,
  getCareerDailyDeal,
  toggleCareerWish,
  getCareerWishes,
  sellCareerDuplicates,
  getCareerDuplicateSale,
  toggleCareerKeep,
  getCareerSavingsBonus,
  getCareerAdvice,
  collectCareerPrizes,
  addCareerDays,
  CAREER_PVP_DAILY,
  CAREER_PVP_LOSS_GOLD,
  getCareerPvp,
  getCareerPvpEntry,
  getCareerPvpGold,
  settleCareerPvp,
  getAlbumMilestones,
  getAlbumTotal,
  getCareerDayEvents,
  getCareerSkipLosses,
  getCareerToday,
  skipCareerTo,
  AUCTION_PLAYER,
  bidAuction,
  getAuctionLot,
  getAuctionNextBid,
  getAuctionShopPrice,
  leaveAuctionLot,
  openAuctionLot,
} from '../career';
import { applyDeckSwap, autoBuildDeck, getCardPower, getDeckShape, rateCardList, rateDeck, suggestDeckSwaps } from '../deckRating';
import { SETS_INDEX, type CatalogCardView } from '../fullCatalog';
import { isCardSupportedForCareer } from '../cardAudit';
import { getCanonicalSetCode } from '../cardCanonical';
import {
  isCardLegalInFormat,
  MTG_FORMATS_BY_ID,
  buildLegalNpcDeckForFormat,
  validateDeckForFormat,
  type MtgFormatId,
  MTG_FORMATS,
} from '../formats';

let failures = 0;

function check(name: string, condition: boolean, detail = ''): void {
  if (condition) {
    console.log(`  ✔ ${name}`);
  } else {
    failures += 1;
    console.error(`  ✘ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** Moves the calendar on, in jumps the player could also make. */
function passDays(save: CareerSave, days: number): CareerSave {
  let next = save;
  for (let left = days; left > 0; left -= CAREER_SKIP_MAX) {
    const res = skipCareerTo(next, addCareerDays(getCareerToday(next), Math.min(left, CAREER_SKIP_MAX)));
    if (!res.ok) throw new Error(res.error);
    next = res.save;
  }
  return next;
}

/** Goes to day 48 of the season, when every round is open, and plays all the duels of the player. */
function playSeason(save: CareerSave, wins: (i: number) => boolean): CareerSave {
  let next = passDays(save, 48 - getCareerSeasonView(save).day);
  getCareerSeasonView(next).waiting.forEach(({ npcId }, i) => {
    const started = startCareerEvent(next, getCareerRoundEventId(next, npcId));
    if (!started.ok) throw new Error(started.error);
    next = resolveCareerMatch(started.save!, { won: wins(i), turns: 9, life: 10 }).save;
  });
  return next;
}

const FORMATS: MtgFormatId[] = [
  'STANDARD',
  'PAUPER',
  'COMMANDER',
  'MODERN',
  'LEGACY',
];

console.log('=== Modo Carreira Pro Player — Testes do Núcleo ===');

// 1. Banlist / legalidade aplicada nos boosters
console.log('\n[1] Boosters respeitam banlist e legalidade do formato');
for (const formatId of FORMATS) {
  let cursor = 0;
  let collection: Record<string, number> = {};
  let totalPulls = 0;
  let illegal = 0;
  const seed = 424242;
  for (let pack = 0; pack < 80; pack += 1) {
    const outcome = openCareerBooster({
      formatId,
      collection,
      rngSeed: seed,
      rngCursor: cursor,
      cardCount: 5,
    });
    cursor = outcome.rngCursor;
    collection = outcome.collection;
    totalPulls += outcome.pulls.length;
    for (const pull of outcome.pulls) {
      if (
        !isCareerCardLegal(pull.cardId, formatId) ||
        !isCardLegalInFormat(pull.cardId, formatId)
      ) {
        illegal += 1;
      }
    }
  }
  check(
    `${formatId}: ${totalPulls} cartas sorteadas, 0 ilegais/banidas`,
    totalPulls > 0 && illegal === 0,
    `ilegais=${illegal}`
  );
}

// Banidas específicas nunca aparecem
for (const [formatId, bannedId] of [
  ['MODERN', 'black-lotus-relic'],
  ['COMMANDER', 'primeval-titan'],
  ['LEGACY', 'ragavan-nimble-pilferer'],
] as Array<[MtgFormatId, string]>) {
  let cursor = 0;
  let collection: Record<string, number> = {};
  let found = false;
  for (let pack = 0; pack < 120; pack += 1) {
    const outcome = openCareerBooster({
      formatId,
      collection,
      rngSeed: 777,
      rngCursor: cursor,
      cardCount: 6,
    });
    cursor = outcome.rngCursor;
    collection = outcome.collection;
    if (outcome.pulls.some((p) => p.cardId === bannedId)) found = true;
  }
  check(`${formatId}: carta banida "${bannedId}" nunca aparece`, !found);
}

// 1b. Booster prioriza a edição escolhida (setCode); sets pequenos completam
// o pacote com cartas do circuito e nunca excedem 4 cópias por carta.
console.log('\n[1b] Booster prioriza a edição escolhida (setCode) sem packs repetidos');
{
  const formatId: MtgFormatId = 'STANDARD';
  const availability = getCareerEditionAvailability(formatId);
  const small = [...availability.entries()]
    .filter(([, n]) => n > 0 && n < 15)
    .sort((a, b) => a[1] - b[1])[0];
  check('existe uma edição pequena (1–14 cartas) no formato STANDARD', Boolean(small));
  if (small) {
    const [setCode, expectedCount] = small;
    let cursor = 0;
    let collection: Record<string, number> = {};
    let totalPulls = 0;
    let fromSet = 0;
    let excessCopies = 0;
    let distinctPerPackOk = true;
    let originFlagsOk = true;
    for (let pack = 0; pack < 40; pack += 1) {
      const outcome = openCareerBooster({
        formatId,
        collection,
        rngSeed: 9182,
        rngCursor: cursor,
        cardCount: 15,
        setCode,
      });
      cursor = outcome.rngCursor;
      collection = outcome.collection;
      totalPulls += outcome.pulls.length;
      const perPack = new Map<string, number>();
      let fromEditionFlagOk = true;
      for (const pull of outcome.pulls) {
        const isSetCard =
          getCanonicalSetCode(pull.cardId)?.toLowerCase() === setCode;
        if (isSetCard) {
          fromSet += 1;
          if (pull.fromEdition === false) fromEditionFlagOk = false;
        } else if (pull.fromEdition !== false) {
          fromEditionFlagOk = false;
        }
        perPack.set(pull.cardId, (perPack.get(pull.cardId) ?? 0) + 1);
      }
      for (const n of perPack.values()) {
        if (n > 4) excessCopies += 1;
      }
      if (perPack.size < Math.min(5, expectedCount)) distinctPerPackOk = false;
      if (!fromEditionFlagOk) originFlagsOk = false;
    }
    check(
      `edição "${setCode}" (${expectedCount} cartas): ${totalPulls} pulls, ${fromSet} da edição, <= 4 cópias por carta, flags de origem corretas`,
      totalPulls > 0 &&
        fromSet > 0 &&
        excessCopies === 0 &&
        distinctPerPackOk &&
        originFlagsOk,
      `excessoCópias=${excessCopies} packRepetido=${!distinctPerPackOk} flagsOk=${originFlagsOk}`
    );
  }
}

// 1c. Pacote montado a partir da edição completa
console.log('\n[1c] Pacote de edição: carta, raridade, foil e arte preservados');
{
  const pack: CareerPackCard[] = Array.from({ length: 15 }, (_, i) => ({
    cardId: `sf_remote_${i}`,
    name: `Remota ${i}`,
    rarity: i === 0 ? 'MYTHIC' : i < 4 ? 'UNCOMMON' : 'COMMON',
    foil: i === 14,
    imageUrl: `https://cards.scryfall.io/normal/${i}.jpg`,
  }));
  const outcome = openCareerBooster({
    formatId: 'STANDARD',
    collection: { sf_remote_1: 1 },
    rngSeed: 555,
    rngCursor: 0,
    setCode: 'fdn',
    pack,
  });
  check(
    'pulls iguais ao pacote preparado, com "nova" só para cartas inéditas',
    outcome.pulls.length === 15 &&
      outcome.pulls.every(
        (p, i) =>
          p.cardId === pack[i].cardId &&
          p.rarity === pack[i].rarity &&
          p.foil === pack[i].foil &&
          p.imageUrl === pack[i].imageUrl &&
          p.fromEdition !== false &&
          p.isNew === (i !== 1)
      )
  );
}

// 1d. Receita por edição
console.log('\n[1d] Receita e preço por edição');
{
  const profileOf = (code: string) => getEditionBoosterProfile(getCareerEdition(code)!);
  check(
    'cada era tem o seu produto (Alpha, Mirage, WAR, FDN, Modern Horizons 2)',
    profileOf('lea').kind === 'VINTAGE' &&
      profileOf('mir').kind === 'CLASSIC' &&
      profileOf('war').kind === 'DRAFT' &&
      profileOf('fdn').kind === 'PLAY',
    ['lea', 'mir', 'war', 'fdn'].map((c) => profileOf(c).kind).join(', ')
  );
  check('sem mítica antes de 2008', profileOf('lea').mythicChance === 0 && profileOf('war').mythicChance > 0);
  check('preço da edição é o cobrado', getCareerBoosterPrice('lea') === profileOf('lea').price && getCareerBoosterPrice() === CAREER_BOOSTER_COST);
  const cards = Array.from({ length: 100 }, (_, i) => ({
    name: `C${i}`,
    typeLine: 'Creature',
    rarity: i < 60 ? 'common' : i < 85 ? 'uncommon' : i < 96 ? 'rare' : 'mythic',
  })) as unknown as CatalogCardView[];
  let mythics = 0;
  let badRecipe = 0;
  for (let seed = 1; seed <= 2000; seed += 1) {
    let c = 0;
    const plan = planEditionPack(cards, profileOf('war'), () => careerRandom(seed, c++));
    const fixed = plan.slots.filter((x) => !x.foil);
    if (
      plan.slots.length !== 15 ||
      fixed.filter((x) => x.rarity === 'COMMON').length !== 10 ||
      fixed.filter((x) => x.rarity === 'UNCOMMON').length !== 3
    ) {
      badRecipe += 1;
    }
    if (fixed.some((x) => x.rarity === 'MYTHIC')) mythics += 1;
  }
  check('Draft Booster: sempre 10 comuns, 3 incomuns, 1 rara ou mítica e 1 foil', badRecipe === 0);
  check('mítica em cerca de 1 a cada 7,4 pacotes', mythics > 210 && mythics < 330, `${mythics}/2000`);
  let k = 0;
  check(
    'garantia força uma mítica',
    planEditionPack(cards, profileOf('war'), () => careerRandom(9, k++), { guaranteeMythic: true }).slots.some((x) => x.rarity === 'MYTHIC')
  );
}
// 2. Reciclagem de duplicatas
console.log('\n[2] Reciclagem de duplicatas acima do limite de cópias');
{
  const pool = getCareerBoosterPool('STANDARD');
  const cardId = pool[0].id;

  let collection: Record<string, number> = {};
  let added = 0;
  let recycled = 0;
  let goldGained = 0;
  for (let i = 0; i < 5; i += 1) {
    const res = applyCareerPullToCollection(collection, cardId, 'STANDARD');
    collection = res.collection;
    if (res.added) added += 1;
    if (res.recycled) {
      recycled += 1;
      goldGained += res.recycledGold;
    }
  }
  check(
    'STANDARD (4 cópias): 4 adicionadas, 5ª reciclada com Gold',
    added === 4 && recycled === 1 && goldGained > 0,
    `added=${added} recycled=${recycled} gold=${goldGained}`
  );

  let cmdCollection: Record<string, number> = {};
  const first = applyCareerPullToCollection(cmdCollection, cardId, 'COMMANDER');
  cmdCollection = first.collection;
  const second = applyCareerPullToCollection(cmdCollection, cardId, 'COMMANDER');
  check(
    'COMMANDER (singleton): 1ª adicionada, 2ª reciclada',
    first.added && !first.recycled && second.recycled && second.recycledGold > 0
  );
}

// 3. Economia: derrota = zero prêmio; vitória = prêmio
console.log('\n[3] Economia Só Ganha Se Vencer');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'MIDRANGE',
    seed: 12345,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const event1v1 = base.events.find((e) => e.type === 'DUEL_1V1');
  check('Evento 1v1 disponível no circuito semanal', Boolean(event1v1));

  if (event1v1) {
    const now = new Date('2026-12-27T12:00:00Z');
    const start = startCareerEvent(base, event1v1.id, now);
    check(
      'Taxa de entrada é cobrada antes da partida',
      start.ok && start.save?.gold === base.gold - event1v1.entryCost,
      `gold=${start.save?.gold}`
    );

    const loss = resolveCareerMatch(start.save!, { won: false, turns: 7 }, now);
    check(
      'Derrota não concede prêmio (Gold permanece o pós-taxa)',
      loss.goldGained === 0 &&
        loss.save.gold === base.gold - event1v1.entryCost &&
        loss.save.losses === 1 &&
        loss.save.streak === 0 &&
        loss.save.pendingMatch === null,
      `goldGained=${loss.goldGained} gold=${loss.save.gold}`
    );
    check(
      'Evento pós-derrota não gera Gold',
      (loss.postMatchEvent?.goldDelta ?? 0) === 0,
      `goldDelta=${loss.postMatchEvent?.goldDelta}`
    );

    const start2 = startCareerEvent(loss.save, event1v1.id, now);
    const win = resolveCareerMatch(start2.save!, { won: true, turns: 6 }, now);
    check(
      'Vitória concede prêmio + evento pós-jogo e cria troféu',
      win.goldGained >= event1v1.rewardGold &&
        win.save.gold === loss.save.gold - event1v1.entryCost + win.goldGained &&
        win.save.wins === 1 &&
        win.save.streak === 1 &&
        Boolean(win.trophy),
      `goldGained=${win.goldGained} gold=${win.save.gold}`
    );
  }

  // Mesa de Loja grátis funciona mesmo com 0 Gold (anti-softlock)
  const broke = { ...base, gold: 0 };
  const shopTable = broke.events.find((e) => e.type === 'SHOP_TABLE');
  const freeStart = shopTable
    ? startCareerEvent(broke, shopTable.id, new Date('2026-12-27T12:00:00Z'))
    : null;
  check(
    'Mesa de Loja (0 Gold) desbloqueia com banca zerada',
    Boolean(freeStart?.ok) && freeStart?.save?.gold === 0
  );
}

// 4. Deck inicial é legal e tem tamanho correto em todos os formatos/arquétipos
console.log('\n[4] Deck inicial legal e completo');
{
  const archetypes = ['AGGRO', 'MIDRANGE', 'CONTROL'] as const;
  let allLegal = true;
  let allSized = true;
  const details: string[] = [];
  for (const formatId of FORMATS) {
    for (const archetype of archetypes) {
      const { deck } = buildCareerStarterDeck(formatId, archetype);
      const validation = validateDeckForFormat(deck.entries, formatId);
      const total = deck.entries.reduce((sum, e) => sum + e.qty, 0);
      const hasCommanderZone = Boolean(
        MTG_FORMATS_BY_ID.get(formatId)?.hasCommanderZone
      );
      const expected = hasCommanderZone ? 99 : 60;
      if (!validation.legal) {
        allLegal = false;
        details.push(
          `${formatId}/${archetype}: ${validation.violations
            .map((v) => v.reasonPt)
            .join('; ')}`
        );
      }
      if (total !== expected) {
        allSized = false;
        details.push(`${formatId}/${archetype}: total=${total}`);
      }
      if (hasCommanderZone && !deck.commanderCardId) {
        allLegal = false;
        details.push(`${formatId}/${archetype}: sem comandante`);
      }
    }
  }
  check('Todos os decks iniciais são legais no formato', allLegal, details[0] ?? '');
  check('Todos os decks têm tamanho correto (60 / 99+comandante)', allSized, details[1] ?? '');
}

// 5. Persistência isolada normaliza/valida corretamente
console.log('\n[5] Persistência isolada (careerSave)');
{
  const save = createCareerSave({
    formatId: 'MODERN',
    basicDeckId: 'AGGRO',
    seed: 99,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const roundtrip = normalizeCareerSave(JSON.parse(JSON.stringify(save)));
  check(
    'Save de carreira sobrevive a round-trip JSON',
    Boolean(roundtrip) &&
      roundtrip?.formatId === 'MODERN' &&
      roundtrip?.gold === save.gold &&
      roundtrip?.deck.entries.length === save.deck.entries.length
  );
  check(
    'Payload inválido é rejeitado com segurança',
    normalizeCareerSave({ formatId: 'NOPE' }) === null &&
      normalizeCareerSave(null) === null
  );

  // applyCareerBooster integra reciclagem ao Gold da carreira
  const booster = applyCareerBooster(save, { cardCount: 5 });
  check(
    'applyCareerBooster atualiza coleção e cursor de RNG',
    booster.outcome.pulls.length === 5 &&
      Object.keys(booster.save.collection).length >=
        Object.keys(save.collection).length &&
      booster.save.rngCursor > save.rngCursor
  );

  // Compra de booster na carreira (custo isolado)
  const purchase = purchaseCareerBooster(save);
  check(
    'purchaseCareerBooster cobra 60G e devolve 15 cartas',
    purchase.ok &&
      purchase.outcome?.pulls.length === 15 &&
      purchase.save?.gold ===
        save.gold - CAREER_BOOSTER_COST + (purchase.outcome?.goldGained ?? 0),
    `gold=${purchase.save?.gold}`
  );
  const noGold = purchaseCareerBooster({ ...save, gold: CAREER_BOOSTER_COST - 1 });
  check(
    'purchaseCareerBooster bloqueia com Gold insuficiente',
    !noGold.ok && typeof noGold.error === 'string'
  );
}

// 6. QA de campo: fluxo completo booster + 1v1/2v2/FFA4 + derrotas
console.log('\n[6] QA de campo — fluxo de carreira e telemetria');
{
  const seedSave = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 2026,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const now = new Date('2026-12-27T12:00:00Z');

  const goldBeforeBooster = seedSave.gold;
  const booster = purchaseCareerBooster(seedSave);
  check(
    'Booster debita 60G da banca isolada e reciclagem soma no mesmo save',
    booster.ok &&
      booster.save?.gold ===
        goldBeforeBooster - CAREER_BOOSTER_COST + (booster.outcome?.goldGained ?? 0)
  );
  let save = booster.save!;

  // 1v1 — vitória
  const ev1v1 = save.events.find((e) => e.type === 'DUEL_1V1')!;
  const started1 = startCareerEvent(save, ev1v1.id, now);
  check(
    'Autostart safety: partida pendente bloqueia novo evento',
    Boolean(started1.save) &&
      startCareerEvent(started1.save!, save.events[0].id, now).ok === false
  );
  const win1 = resolveCareerMatch(started1.save!, { won: true, turns: 5 }, now);
  check(
    '1v1 vitória: prêmio, troféu, formato e evento pós-partida no histórico',
    win1.goldGained >= ev1v1.rewardGold &&
      win1.save.history[0].arenaFormat === '1V1' &&
      Boolean(win1.save.history[0].postMatchEvent) &&
      win1.save.pendingMatch === null
  );
  save = win1.save;

  // 2v2 — derrota
  const ev2v2 = save.events.find((e) => e.type === 'DUEL_2V2')!;
  const started2 = startCareerEvent(save, ev2v2.id, now);
  const goldAfterFee2 = started2.save!.gold;
  const loss2 = resolveCareerMatch(started2.save!, { won: false, turns: 8 }, now);
  check(
    '2v2 derrota: zero prêmio, taxa não volta, pending limpo e formato logado',
    loss2.goldGained === 0 &&
      loss2.save.gold === goldAfterFee2 &&
      loss2.save.pendingMatch === null &&
      loss2.save.history[0].arenaFormat === '2V2' &&
      (loss2.save.history[0].postMatchEvent?.goldDelta ?? 0) === 0
  );
  save = loss2.save;

  // FFA4 — derrota
  const evFfa = save.events.find((e) => e.type === 'DUEL_FFA4')!;
  const startedFfa = startCareerEvent(save, evFfa.id, now);
  const goldAfterFeeFfa = startedFfa.save!.gold;
  const lossFfa = resolveCareerMatch(startedFfa.save!, { won: false, turns: 9 }, now);
  check(
    'FFA4 derrota: zero prêmio e pending limpo',
    lossFfa.goldGained === 0 &&
      lossFfa.save.gold === goldAfterFeeFfa &&
      lossFfa.save.pendingMatch === null &&
      lossFfa.save.history[0].arenaFormat === 'FFA4'
  );

  // RNG pós-partida variado ao longo de várias vitórias
  let rngSave = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'MIDRANGE',
    seed: 4242,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const postLabels = new Set<string>();
  for (let i = 0; i < 12; i += 1) {
    const ev = rngSave.events.find((e) => e.type === 'SHOP_TABLE')!;
    const st = startCareerEvent(rngSave, ev.id, now);
    const rr = resolveCareerMatch(st.save!, { won: true, turns: 3 }, now);
    if (rr.postMatchEvent) postLabels.add(rr.postMatchEvent.label);
    rngSave = rr.save;
  }
  check(
    'Eventos pós-partida variam por RNG (sem payload fixo)',
    postLabels.size >= 2,
    `labels=${[...postLabels].join(', ')}`
  );
}

// 7. Reciclagem em massa + quarentena de catálogo + comandante
// 6b. Eventos aleatorios pre/partida + aposta + booster gratis
console.log('\n[6b] Eventos aleatorios de carreira');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 20261228,
    now: new Date('2026-12-28T12:00:00Z'),
  });
  const ev = base.events.find((e) => e.arenaFormat === '1V1')!;
  const started = startCareerEvent(base, ev.id, new Date('2026-12-28T12:00:00Z'));
  check(
    'startCareerEvent registra preEvent aleatorio',
    started.ok && Boolean(started.save?.pendingMatch?.preEvent),
  );
  const pre = started.save?.pendingMatch?.preEvent!;
  const gift = pre.kind === 'GOLD_GIFT' ? pre.goldDelta ?? 0 : 0;
  check(
    'gift pre-partida vira bonus na proxima vitoria',
    (started.save!.bonusNextWinGold ?? 0) === gift,
  );
  const pending = started.save!.pendingMatch!;
  const crafted = {
    ...started.save!,
    pendingMatch: {
      ...pending,
      preEvent: {
        id: 'x',
        kind: 'STAKE_CHOICE' as const,
        label: 'Aposta',
        description: 'd',
        stakeAmount: 25,
      },
    },
  };
  const accepted = resolvePreMatchStake(crafted, true);
  check(
    'stake aceito debita 25G e ativa dobro',
    accepted.gold === crafted.gold - 25 &&
    accepted.pendingMatch?.stake === 25 &&
    accepted.pendingMatch?.stakeSettled === true,
  );
  const declined = resolvePreMatchStake(crafted, false);
  check(
    'stake recusado nao debita gold',
    declined.gold === crafted.gold &&
    declined.pendingMatch?.stakeSettled === true &&
    !declined.pendingMatch?.stake,
  );
  const wonRes = resolveCareerMatch(accepted, { won: true, turns: 5 }, new Date('2026-12-28T13:00:00Z'));
  check(
    'vitoria com stake paga stake*2',
    wonRes.goldGained >= 50,
  );
  const withCredit = { ...wonRes.save, freeBoosterCredits: 1, gold: 10 };
  const booster = purchaseCareerBooster(withCredit);
  check(
    'credito de booster gratis nao debita gold e consome credito',
    // Repeated cards of the pack still turn into Gold.
    booster.ok && booster.save?.gold === 10 + (booster.outcome?.goldGained ?? 0) && booster.save?.freeBoosterCredits === 0,
  );
}

// 6c. Temporada, contrato semanal e reputacao de fas
console.log('\n[6c] Temporada / contrato / fas');
{
  let save = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 777001,
    now: new Date('2026-12-28T12:00:00Z'),
  });
  check(
    'temporada com 20 adversários criada',
    getCareerSeasonView(save).standings.length === 21 && save.weekly?.goals.length === 4,
  );
  const fans0 = save.fans ?? 20;
  
  save = passDays(playSeason(save, () => true), 3);
  const seasonMail = save.inbox?.find((m) => m.subject.startsWith('Temporada 1'));
  check(
    'temporada de 20 duelos: campeão invicto recebe troféu, prêmio por e-mail e sobe de liga',
    save.season?.index === 2 &&
      getCareerSeasonView(save).wins === 0 &&
      save.trophies.some((tr) => tr.eventId === 'SEASON') &&
      seasonMail?.rewardGold === getCareerSeasonPrize(1).gold &&
      seasonMail?.rewardBoosters === getCareerSeasonPrize(1).boosters &&
      save.league === 1
  );
  check(
    'fans sobem com vitorias',
    (save.fans ?? 0) > fans0 || (save.fans ?? 0) === 100,
  );
  check(
    'quadro da semana troca na semana seguinte e o prêmio esquecido vai por e-mail',
    (() => {
      const owed = save.weekly!.goals[0].reward;
      const done = { ...save, weekly: { ...save.weekly!, goals: save.weekly!.goals.map((g, i) => (i === 0 ? { ...g, progress: g.target } : g)) } };
      const later = refreshCareerWeek(done, new Date(`${addCareerDays(getCareerToday(done), 7)}T12:00:00Z`));
      return owed > 0 && later.weekly!.goals.every((g) => g.progress === 0) && later.inbox!.some((m) => m.from === 'Quadro da Praça' && m.rewardGold === owed);
    })()
  );
  const inbox = save.inbox ?? []; // save vem do bloco [6c] acima (temporada inteira)
  check(
    'inbox recebe e-mails de contrato/temporada',
    inbox.length > 0,
  );
  const claimable = inbox.find((m) => m.rewardGold && !m.claimed);
  if (claimable) {
    const before = save.gold;
    const claimed = claimCareerEmailReward(save, claimable.id);
    check(
      'claim de e-mail credita gold e marca como coletado',
      claimed.gold === before + (claimable.rewardGold ?? 0) &&
      claimed.inbox?.find((m) => m.id === claimable.id)?.claimed === true,
    );
  } else {
    check('inbox sem recompensa pendente (ok)', true);
  }
}


// 6f. Balcao de Boosters (5 ofertas com desconto, credito por edicao)
console.log('\n[6f] Balcao de Boosters');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 4242,
    now: new Date('2026-12-28T12:00:00Z'),
  });
  const offers = getCareerBoosterOffers(base);
  check(
    'balcao gera 5 ofertas com desconto de 10-30%',
    offers.length === 5 &&
    offers.every((o) => o.discountPct >= 10 && o.discountPct <= 30 && o.price < o.basePrice),
  );
  const offer = offers[0];
  const bought = buyCareerBoosterOffer({ ...base, gold: 500 }, offer.offerId);
  check(
    'compra credita abertura gratis da edicao',
    bought.ok &&
    bought.save?.gold === 500 - offer.price &&
    (bought.save?.editionBoosterCredits?.[offer.setCode] ?? 0) === 1,
  );
  const opened = purchaseCareerBooster(bought.save!, { setCode: offer.setCode });
  check(
    'abertura com credito nao debita gold e consome credito',
    opened.ok && opened.save?.gold === bought.save!.gold + opened.outcome!.goldGained &&
    (opened.save?.editionBoosterCredits?.[offer.setCode] ?? 0) === 0,
  );
}

console.log('\n[7] QA — reciclagem em massa, quarentena e comandante');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'MIDRANGE',
    seed: 77,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const pool = getCareerBoosterPool('STANDARD');
  const fullCollection: Record<string, number> = {};
  for (const card of pool) fullCollection[card.id] = 4;
  const fullSave = { ...base, collection: fullCollection };
  const beforeGold = fullSave.gold;
  const recycleRun = purchaseCareerBooster(fullSave);
  check(
    'Booster com coleção cheia recicla as 15 cópias em Gold no save isolado',
    recycleRun.ok &&
      recycleRun.outcome?.recycledCount === 15 &&
      recycleRun.save?.gold ===
        beforeGold - CAREER_BOOSTER_COST + (recycleRun.outcome?.goldGained ?? 0) &&
      recycleRun.save?.recycledGold === (recycleRun.outcome?.goldGained ?? 0),
    `recycled=${recycleRun.outcome?.recycledCount} gold=${recycleRun.save?.gold}`
  );

  const quarantined = ALL_CARDS.filter((c) => !isCardSupportedForCareer(c)).map(
    (c) => c.id
  );
  const poolIds = new Set(pool.map((c) => c.id));
  const leaked = quarantined.filter((id) => poolIds.has(id));
  check(
    'Cartas em quarentena ficam fora do pool/boosters de carreira',
    quarantined.length > 0 && leaked.length === 0,
    `quarantine=${quarantined.join(', ')}`
  );

  // Saves from before the official rules
  const start = new Date('2026-12-27T12:00:00Z');
  const legacy = createCareerSave({ formatId: 'LEGACY', basicDeckId: 'CONTROL', seed: 5, now: start });
  const oldFree = normalizeCareerSave(JSON.parse(JSON.stringify({ ...legacy, formatId: 'CASUAL', deckRules: undefined })))!;
  check(
    'carreira no formato livre passa para Legacy sem perder o deck',
    oldFree.formatId === 'LEGACY' && JSON.stringify(updateCareerDeckRules(oldFree, start).deck.entries) === JSON.stringify(legacy.deck.entries)
  );
  const illegal = {
    ...legacy,
    deckRules: undefined,
    collection: { ...legacy.collection, 'sol-ring': 2 },
    deck: { ...legacy.deck, entries: [...legacy.deck.entries, { cardId: 'sol-ring', qty: 2 }] },
  };
  const repaired = updateCareerDeckRules(illegal, start);
  check(
    'deck com carta banida é trocado uma vez, a coleção fica e chega um aviso',
    validateDeckForFormat(repaired.deck.entries, 'LEGACY').legal &&
      repaired.collection['sol-ring'] === 2 &&
      (repaired.inbox?.length ?? 0) === (illegal.inbox?.length ?? 0) + 1 &&
      updateCareerDeckRules(repaired, start) === repaired
  );
  const event = legacy.events[0];
  check('deck com carta banida não senta na mesa', !startCareerEvent({ ...illegal, deckRules: 2 }, event.id, start).ok);
  check('a temporada começa com 1000 de Gold', legacy.gold === 1000);

  const cmd = createCareerSave({
    formatId: 'COMMANDER',
    basicDeckId: 'AGGRO',
    seed: 6,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const cmdLegal = validateDeckForFormat(cmd.deck.entries, 'COMMANDER');
  const cmdTotal = cmd.deck.entries.reduce((s, e) => s + e.qty, 0);
  check(
    'COMMANDER: deck inicial legal no formato com comandante definido',
    cmdLegal.legal && cmdTotal === 99 && Boolean(cmd.deck.commanderCardId)
  );
}

// 8. Mercado de Carreira: ofertas legais, compra, limite, renovação
console.log('\n[8] Mercado de Carreira');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'MIDRANGE',
    seed: 88,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const offers = getCareerMarketOffers(base);
  check(
    'Mercado oferece 6 cartas únicas, legais e jogáveis',
    offers.length === 6 &&
      new Set(offers.map((o) => o.cardId)).size === 6 &&
      offers.every(
        (o) =>
          isCareerCardLegal(o.cardId, 'STANDARD') &&
          isCardSupportedForCareer(ALL_CARDS.find((c) => c.id === o.cardId)!) &&
          o.price > 0
      ),
    `offers=${offers.map((o) => o.cardId).join(', ')}`
  );

  const first = offers[0];
  const buy = buyCareerMarketOffer(base, first.offerId);
  check(
    'Comprar carta debita Gold e adiciona à coleção da carreira',
    buy.ok &&
      buy.save?.gold === base.gold - first.price &&
      buy.save?.collection[first.cardId] ===
        (base.collection[first.cardId] ?? 0) + 1
  );

  const noGold = buyCareerMarketOffer({ ...base, gold: 0 }, first.offerId);
  check('Compra bloqueada com Gold insuficiente', !noGold.ok);

  const maxed = buyCareerMarketOffer(
    {
      ...base,
      collection: { ...base.collection, [first.cardId]: 4 },
    },
    first.offerId
  );
  check('Compra bloqueada no limite de cópias do formato', !maxed.ok);

  const cmdBase = createCareerSave({
    formatId: 'COMMANDER',
    basicDeckId: 'AGGRO',
    seed: 11,
  });
  const cmdOffer = getCareerMarketOffers(cmdBase)[0];
  const cmdMaxed = buyCareerMarketOffer(
    { ...cmdBase, collection: { ...cmdBase.collection, [cmdOffer.cardId]: 1 } },
    cmdOffer.offerId
  );
  check('Mercado respeita singleton no Commander', !cmdMaxed.ok);

  const refresh = refreshCareerMarket(base);
  check(
    'Renovar ofertas cobra taxa e muda a rotação',
    refresh.ok &&
      refresh.save?.gold === base.gold - CAREER_MARKET_REFRESH_COST &&
      (refresh.save?.marketRotation ?? 0) === 1 &&
      getCareerMarketOffers(refresh.save!)[0].offerId !== first.offerId
  );
}

// 9. Boosters por edição (sets oficiais) na Carreira
console.log('\n[9] Boosters por Edição');
{
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 99,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const availability = getCareerEditionAvailability('STANDARD');
  check(
    'Disponibilidade de edições conta apenas cartas legais e suportadas',
    availability.size > 0 &&
      [...availability.keys()].every(
        (code) => code === code.toLowerCase()
      )
  );

  const [setCode, cardCount] =
    [...availability.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  const setPurchase = purchaseCareerBooster(base, {
    setCode,
    setName: 'Edição Teste',
  });
  const pullsAllFromSet =
    setPurchase.ok &&
    setPurchase.outcome!.pulls.length === 15 &&
    setPurchase.outcome!.pulls.every(
      (p) => getCanonicalSetCode(p.cardId)?.toLowerCase() === setCode
    );
  check(
    'Booster de edição sorteia cartas da edição escolhida',
    Boolean(setPurchase.ok) &&
      pullsAllFromSet &&
      setPurchase.outcome?.setCode === setCode &&
      setPurchase.outcome?.setName === 'Edição Teste' &&
      setPurchase.save?.gold === base.gold - getCareerBoosterPrice(setCode) + (setPurchase.outcome?.goldGained ?? 0),
    `set=${setCode} cards=${cardCount} pulls=${setPurchase.outcome?.pulls
      .map((p) => p.cardId)
      .join(', ')}`
  );

  const setPullsSafe = (setPurchase.outcome?.pulls ?? []).every((p) => {
    const card = ALL_CARDS.find((c) => c.id === p.cardId);
    return Boolean(
      card &&
        isCardLegalInFormat(card.id, 'STANDARD') &&
        isCardSupportedForCareer(card)
    );
  });
  check(
    'Booster de edição respeita banlist, formato e quarentena',
    setPullsSafe
  );

  const ghost = purchaseCareerBooster(base, { setCode: 'zzz-nonexistent', setName: 'Edição Fantasma' });
  const older = purchaseCareerBooster(base, { setCode: 'lea' });
  check('Edição desconhecida ou fora do formato não vende booster', !ghost.ok && !older.ok && Boolean(older.error));

  const noEdition = purchaseCareerBooster(base);
  check(
    'Booster padrão (sem edição) continua funcionando',
    Boolean(noEdition.ok) &&
      noEdition.outcome?.pulls.length === 15 &&
      noEdition.outcome?.setCode === undefined
  );

  const tinyEdition = [...availability.entries()].sort((a, b) => a[1] - b[1])[0];
  if (tinyEdition && tinyEdition[1] < 15) {
    const tiny = purchaseCareerBooster(base, { setCode: tinyEdition[0] });
    const perPack = new Map<string, number>();
    let tinyFromSet = 0;
    for (const p of tiny.outcome?.pulls ?? []) {
      perPack.set(p.cardId, (perPack.get(p.cardId) ?? 0) + 1);
      if (getCanonicalSetCode(p.cardId)?.toLowerCase() === tinyEdition[0]) {
        tinyFromSet += 1;
      }
    }
    const cappedOk = [...perPack.values()].every((n) => n <= 4);
    check(
      'Edição pequena puxa da edição (<= 4 cópias por carta) e completa com o circuito',
      Boolean(tiny.ok) &&
        tiny.outcome?.pulls.length === 15 &&
        tinyFromSet > 0 &&
        cappedOk &&
        perPack.size >= 5,
      `set=${tinyEdition[0]}/${tinyEdition[1]} daEdicao=${tinyFromSet} distintas=${perPack.size} pulls=${tiny.outcome?.pulls
        .map((p) => p.cardId)
        .join(', ')}`
    );
  }

  let allUnique = true;
  for (let seed = 1000; seed < 1030; seed += 1) {
    const s = createCareerSave({
      formatId: 'STANDARD',
      basicDeckId: 'AGGRO',
      seed,
      now: new Date('2026-12-27T12:00:00Z'),
    });
    const r = purchaseCareerBooster(s);
    if (!r.ok || new Set(r.outcome!.pulls.map((p) => p.cardId)).size !== 15) {
      allUnique = false;
      break;
    }
  }
  check(
    'Nenhum booster repete a mesma carta dentro do mesmo pacote',
    allUnique
  );
}

// 10. Bônus de primeira vitória do dia (anti-softlock)
console.log('\n[10] Bônus Diário (Primeira Vitória do Dia)');
{
  // Monday/Tuesday of the same ISO week to avoid week-rollover side effects.
  const day1 = new Date('2026-12-28T12:00:00Z');
  const day2 = new Date('2026-12-29T12:00:00Z');
  const base = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 500,
    now: day1,
  });
  const shop = base.events.find((e) => e.type === 'SHOP_TABLE')!;
  const started = startCareerEvent(base, shop.id, day1);
  const goldAfterFee = started.save!.gold;
  const win1 = resolveCareerMatch(started.save!, { won: true, turns: 4 }, day1);
  check(
    'Primeira vitória do dia concede bônus diário',
    win1.dailyBonus === CAREER_DAILY_WIN_BONUS &&
      win1.goldGained ===
        shop.rewardGold + CAREER_DAILY_WIN_BONUS + (win1.postMatchEvent?.goldDelta ?? 0) + (started.save!.bonusNextWinGold ?? 0) &&
      win1.save.gold === goldAfterFee + win1.goldGained &&
      win1.save.lastDailyBonusDate === getCareerDayKey(day1) &&
      win1.save.history[0].dailyBonus === CAREER_DAILY_WIN_BONUS
  );

  const started2 = startCareerEvent(win1.save, shop.id, day1);
  const win2 = resolveCareerMatch(started2.save!, { won: true, turns: 4 }, day1);
  check(
    'Segunda vitória no mesmo dia não repete o bônus',
    win2.dailyBonus === 0 &&
      win2.save.lastDailyBonusDate === getCareerDayKey(day1)
  );

  const started3 = startCareerEvent(win2.save, shop.id, day2);
  const win3 = resolveCareerMatch(started3.save!, { won: true, turns: 4 }, day2);
  check(
    'Vitória no dia seguinte concede bônus novamente',
    win3.dailyBonus === CAREER_DAILY_WIN_BONUS &&
      win3.save.lastDailyBonusDate === getCareerDayKey(day2)
  );

  const lossSave = createCareerSave({
    formatId: 'STANDARD',
    basicDeckId: 'AGGRO',
    seed: 501,
    now: day1,
  });
  const startedLoss = startCareerEvent(lossSave, shop.id, day1);
  const loss = resolveCareerMatch(startedLoss.save!, { won: false, turns: 4 }, day1);
  check(
    'Derrota não concede bônus diário e não marca o dia',
    loss.dailyBonus === 0 &&
      loss.goldGained === 0 &&
      loss.save.lastDailyBonusDate === undefined
  );
}

// 11. Progressão: níveis, missões, conquistas, álbum, rival e garantia
console.log('\n[11] Progressão da carreira');
{
  const now = new Date('2026-12-28T12:00:00Z');
  const fresh = (seed = 321): CareerSave =>
    createCareerSave({ formatId: 'STANDARD', basicDeckId: 'MIDRANGE', seed, now });
  const base = fresh();

  // Níveis
  check('níveis: 120 XP leva ao nível 2', getCareerLevel(119).level === 1 && getCareerLevel(120).level === 2);
  const leveled = { ...base, xp: 400 };
  const pendingLevels = getUnclaimedCareerLevels(leveled);
  const paid = claimCareerLevels(leveled);
  check(
    'recompensas de nível são pagas uma única vez',
    pendingLevels.length > 0 &&
      (paid.gold > leveled.gold || (paid.freeBoosterCredits ?? 0) > 0) &&
      claimCareerLevels(paid) === paid
  );

  // Missões
  const daily = base.daily!;
  check('três missões por dia, iguais ao recarregar no mesmo dia', daily.missions.length === 3 && refreshCareerWeek(base, now).daily === daily);
  let done: CareerSave = {
    ...base,
    daily: { ...daily, missions: daily.missions.map((m) => ({ ...m, progress: m.target })) },
  };
  check('missão incompleta não paga', claimCareerMission(base, 0) === base && claimCareerDailyBonus(done) === done);
  for (let i = 0; i < 3; i += 1) done = claimCareerMission(done, i);
  const bonus = claimCareerDailyBonus(done);
  check(
    'missões pagam Gold e XP, e as três juntas dão um booster',
    done.gold === base.gold + daily.missions.reduce((n, m) => n + m.reward, 0) &&
      (bonus.freeBoosterCredits ?? 0) === (base.freeBoosterCredits ?? 0) + 1 &&
      claimCareerDailyBonus(bonus) === bonus &&
      claimCareerMission(bonus, 0) === bonus
  );
  check('dia novo traz missões novas', refreshCareerWeek(bonus, new Date('2026-12-29T12:00:00Z')).daily?.bonusClaimed === false);

  // Conquistas
  const achievement = CAREER_ACHIEVEMENTS.find((a) => a.id === 'win-1')!;
  const winner = { ...base, wins: 1 };
  const claimedOnce = claimCareerAchievement(winner, achievement.id);
  check(
    'conquista paga uma vez, só quando cumprida',
    claimCareerAchievement(base, achievement.id) === base &&
      claimedOnce.gold === base.gold + (achievement.reward.gold ?? 0) &&
      claimCareerAchievement(claimedOnce, achievement.id) === claimedOnce
  );

  // Álbum
  const code = [...getCareerEditionAvailability('STANDARD')].sort((a, b) => b[1] - a[1])[0][0];
  const first = purchaseCareerBooster({ ...base, gold: 1999 }, { setCode: code }).save!;
  const opened = purchaseCareerBooster(first, { setCode: code }).save!;
  const owned = getCareerAlbum(opened).get(code)?.length ?? 0;
  const albumPaid = claimCareerAlbum(opened, code);
  check(
    'abrir booster preenche o álbum da edição e o marco paga uma vez',
    owned >= ALBUM_MILESTONES[0].cards &&
      albumPaid.gold >= opened.gold + (ALBUM_MILESTONES[0].reward.gold ?? 0) &&
      claimCareerAlbum(albumPaid, code) === albumPaid,
    `${code}: ${owned}`
  );
  check('booster conta para estatística, XP e garantia', opened.stats?.boostersOpened === 2 && (opened.xp ?? 0) > 0 && typeof opened.mythicPity === 'number' && CAREER_MYTHIC_PITY > 0);

  // Rival da temporada
  const boss = base.events.find((e) => e.type === 'RIVAL_BOSS')!;
  check('Desafio do Rival trancado sem 3 vitórias', !startCareerEvent(base, boss.id, now).ok);
  const ready = { ...base, wins: 3, played: 3 };
  const bossStart = startCareerEvent(ready, boss.id, now);
  check(
    'o rival exibido antes é o que aparece na mesa',
    bossStart.ok && bossStart.pendingMatch?.opponent?.name === getCareerEventOpponent(ready, boss).name
  );
  const bossWin = resolveCareerMatch(bossStart.save!, { won: true, turns: 6 }, now);
  check(
    'vencer o rival dá um booster, fecha o desafio da semana e não mexe na tabela',
    getCareerSeasonView(bossWin.save).wins === 0 &&
      (bossWin.save.freeBoosterCredits ?? 0) >= 1 &&
      !startCareerEvent(bossWin.save, boss.id, now).ok
  );

  // Adversário e aposta
  const duel = base.events.find((e) => e.type === 'DUEL_1V1')!;
  const names = new Set(
    Array.from({ length: 8 }, (_, i) => getCareerEventOpponent({ ...base, played: i }, duel).name)
  );
  check('o adversário muda de um duelo para o outro', names.size >= 4, [...names].join(', '));
  let stakeSeen = false;
  for (let seed = 1; seed < 60 && !stakeSeen; seed += 1) {
    const st = startCareerEvent(fresh(seed), duel.id, now);
    const pre = st.pendingMatch?.preEvent;
    if (pre?.kind !== 'STAKE_CHOICE') continue;
    stakeSeen = true;
    const accepted = resolvePreMatchStake(st.save!, true);
    check(
      'aposta sorteada de verdade traz valor e é debitada',
      (pre.stakeAmount ?? 0) > 0 && accepted.gold === st.save!.gold - pre.stakeAmount!
    );
    const poor = { ...st.save!, gold: 0 };
    check('aposta recusada sem Gold para cobrir', resolvePreMatchStake(poor, true) === poor);
  }
  check('aposta aparece no sorteio', stakeSeen);

  // Desistência e ligas
  const quit = resolveCareerMatch(startCareerEvent(base, duel.id, now).save!, { won: false, turns: 0 }, now);
  check('desistir não dá XP nem missão', quit.xpGained === 0 && quit.save.daily!.missions.every((m) => m.progress === 0));
  check(
    'ligas altas pagam mais e cobram mais',
    getCareerEventTerms({ ...base, league: 3 }, duel).rewardGold > duel.rewardGold &&
      getCareerEventTerms({ ...base, league: 3 }, duel).difficulty > duel.difficulty
  );
  const losing = passDays({ ...base, league: 2 }, CAREER_SEASON_DAYS);
  check('quem não joga a temporada fica em último e cai de liga', losing.recaps![0].place === 21 && losing.recaps![0].losses === CAREER_SEASON_DUELS && losing.league === 1 && !losing.trophies.some((t) => t.eventId === 'SEASON'));

  // Saves antigos
  const legacy = JSON.parse(JSON.stringify(base)) as Partial<CareerSave>;
  for (const key of ['xp', 'league', 'daily', 'stats', 'album', 'claimedLevel', 'claimedAchievements', 'mythicPity'] as const) {
    delete legacy[key];
  }
  legacy.wins = 4;
  legacy.losses = 2;
  legacy.played = 6;
  legacy.events = base.events.filter((e) => e.type !== 'RIVAL_BOSS');
  legacy.season = { index: 7, round: 6, rivals: [{ name: 'Mara' }], rivalWins: 0 } as never;
  const migrated = refreshCareerWeek(normalizeCareerSave(legacy)!, now);
  check(
    'save antigo ganha XP pelo histórico, missões, rival e tabela coerente',
    migrated.xp === 480 &&
      migrated.daily?.missions.length === 3 &&
      migrated.events.some((e) => e.type === 'RIVAL_BOSS') &&
      migrated.season?.index === 1 &&
      migrated.inbox?.some((m) => m.subject === 'As temporadas mudaram' && m.rewardBoosters === 2) === true &&
      getCareerSeasonView(migrated).standings.length === 21
  );
  const reloaded = normalizeCareerSave(JSON.parse(JSON.stringify(albumPaid)))!;
  check(
    'progresso sobrevive a salvar e carregar',
    reloaded.xp === albumPaid.xp &&
      JSON.stringify(reloaded.album) === JSON.stringify(albumPaid.album) &&
      JSON.stringify(reloaded.claimedAlbum) === JSON.stringify(albumPaid.claimedAlbum) &&
      JSON.stringify(reloaded.stats) === JSON.stringify(albumPaid.stats)
  );
}

// 12. Temporada: metas, copa, patrocínio, desafios, olheiro, vendas e contas
console.log('\n[12] Temporada do clube');
{
  const now = new Date('2026-12-28T12:00:00Z');
  const base = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 4711, now });
  const play = (save: CareerSave, eventId: string, won: boolean, extra: { turns?: number; life?: number } = {}) => {
    const st = startCareerEvent(save, eventId, now);
    if (!st.ok) throw new Error(st.error);
    return resolveCareerMatch(st.save!, { won, turns: extra.turns ?? 10, life: extra.life }, now);
  };

  // Rivais
  let castable = true;
  const mean = [1, 2, 3, 4, 5].map((level) => {
    let sum = 0;
    for (let i = 0; i < 10; i += 1) {
      const deck = buildCareerOpponentDeck(getCareerOpponent((level - 1) * 10 + i), 'STANDARD');
      const lands = new Set(deck.filter((id) => CARDS_BY_ID.get(id)?.type === 'LAND'));
      const made: Record<string, string> = { W: 'plains', U: 'island', B: 'swamp', R: 'mountain', G: 'forest' };
      const copies = Math.max(...[...new Set(deck)].filter((id) => !lands.has(id)).map((id) => deck.filter((x) => x === id).length));
      if (deck.length !== 60 || copies > 4 || deck.some((id) => CARDS_BY_ID.get(id)?.colors.some((c) => c !== 'C' && CARDS_BY_ID.get(id)?.type !== 'LAND' && !lands.has(made[c])))) castable = false;
      sum += rateCardList(deck).overall;
    }
    return sum / 10;
  });
  check('decks dos rivais: 60 cartas, sem carta impossível de conjurar', castable);
  check('cada nível de rival é mais forte que o anterior', mean.every((v, i) => i === 0 || v > mean[i - 1]), mean.join(' '));

  // Patrocínio e contas
  const safe = signCareerSponsor(base, 'SAFE');
  check(
    'patrocínio fixo paga na hora, uma vez, e entra nas contas',
    safe.gold > base.gold && signCareerSponsor(safe, 'WINS') === safe && safe.club?.ledger.income.SPONSOR === safe.gold - base.gold
  );
  const duel = base.events.find((e) => e.type === 'DUEL_1V1')!;
  const perWin = play(signCareerSponsor(base, 'WINS'), duel.id, true);
  check('patrocínio por vitória só paga na tabela', perWin.save.gold === base.gold - duel.entryCost + perWin.goldGained);
  const book = perWin.save.club!.ledger;
  check('contas batem com o Gold', Object.values(book.income).reduce((a, b) => a + b, 0) - Object.values(book.spend).reduce((a, b) => a + b, 0) === perWin.save.gold - base.gold);

  // Desafio de mesa
  const st = startCareerEvent(base, duel.id, now).save!;
  const withLife = { ...st, pendingMatch: { ...st.pendingMatch!, challenge: { kind: 'LIFE' as const, label: 'x', target: 12, gold: 11 } } };
  const hit = resolveCareerMatch(withLife, { won: true, turns: 10, life: 12 }, now);
  const miss = resolveCareerMatch(withLife, { won: true, turns: 10, life: 11 }, now);
  check('desafio de vida paga só quando cumprido', hit.challengeGold === 11 && miss.challengeGold === 0 && hit.goldGained - miss.goldGained === 11);
  check('desafio não vale em derrota', resolveCareerMatch(withLife, { won: false, turns: 10, life: 20 }, now).challengeGold === 0);

  // Copa
  check('copa fechada no começo da temporada', getCareerCupEvent(base) === null);
  let run = base;
  const boostersBefore = () => run.freeBoosterCredits ?? 0;
  for (const stage of CAREER_CUP_STAGES) {
    while (getCareerSeasonView(run).day < stage.opensAt) run = passDays(run, 1);
    const credits = boostersBefore();
    const res = play(run, getCareerCupEvent(run)!.id, true);
    run = res.save;
    if (stage.boosters) check('final da copa paga os boosters', boostersBefore() >= credits + stage.boosters);
  }
  check('três vitórias dão o título da copa', run.club?.cup.status === 'CHAMPION' && getCareerCupEvent(run) === null && run.trophies.some((tr) => tr.label.includes('Final')));
  let out = base;
  while (!getCareerCupEvent(out)) out = passDays(out, 1);
  out = play(out, getCareerCupEvent(out)!.id, false).save;
  check('derrota elimina da copa até a próxima temporada', out.club?.cup.status === 'OUT' && getCareerCupEvent(out) === null);

  // Fim de temporada
  let end: CareerSave = signCareerSponsor(base, 'BOLD');
  end = passDays(playSeason(end, () => true), 3);
  const recap = end.recaps?.[0];
  check(
    'fim de temporada guarda o resumo e abre uma nova ficha',
    recap?.index === 1 && recap.wins === CAREER_SEASON_DUELS && recap.podium?.[0].name === 'Você' && recap.place === 1 && end.club?.seasonIndex === 2 && !end.club.sponsor && end.club.cup.status === 'ALIVE'
  );
  const mails = end.inbox ?? [];
  check('meta de colocação e bônus do patrocinador chegam por mensagem', mails.some((m) => m.subject.startsWith('Meta')) && mails.some((m) => m.subject === 'Aposta paga'));
  check('cada mensagem tem identidade própria', new Set(mails.map((m) => m.id)).size === mails.length);

  // Deck
  const short = { ...base, deck: { ...base.deck, entries: base.deck.entries.slice(1) } };
  check('deck incompleto não entra em duelo', !startCareerEvent(short, duel.id, now).ok);
  const rich = { ...base, collection: Object.fromEntries(ALL_CARDS.filter((c) => c.type !== 'LAND').map((c) => [c.id, 4])) };
  const pool = { owned: rich.collection, formatId: rich.formatId };
  const built = autoBuildDeck(pool);
  check('montagem automática: legal, 60 cartas, só o que você tem e mais forte', validateDeckForFormat(built, 'STANDARD').legal && built.reduce((n, e) => n + e.qty, 0) === 60 && rateDeck(built).overall > getCareerDeckPower(base));
  const swaps = suggestDeckSwaps(base.deck.entries, pool);
  check('troca sugerida melhora o deck e mantém o tamanho', swaps.length > 0 && rateDeck(applyDeckSwap(base.deck.entries, swaps[0])).cards >= rateDeck(base.deck.entries).cards && applyDeckSwap(base.deck.entries, swaps[0]).reduce((n, e) => n + e.qty, 0) === 60);

  // Texto em português
  check('toda tradução aponta para uma carta do catálogo', RULES_PT_IDS.every((id) => id.startsWith('sf_') || CARDS_BY_ID.has(id)), RULES_PT_IDS.filter((id) => !CARDS_BY_ID.has(id)).join(', '));
  check('linha só de palavras-chave é traduzida', translateKeywordLine('Flying, haste (texto)') === 'Voar, ímpeto' && translateKeywordLine('Draw a card.') === null);

  // Venda
  const inDeck = base.deck.entries.find((e) => CARDS_BY_ID.get(e.cardId)?.type !== 'LAND')!;
  const extra = { ...base, collection: { ...base.collection, [inDeck.cardId]: inDeck.qty + 2 } };
  const sold = sellCareerCard(extra, inDeck.cardId, 99);
  check(
    'venda só leva as cópias fora do deck',
    getCareerSpareCopies(extra, inDeck.cardId) === 2 && sold.collection[inDeck.cardId] === inDeck.qty && sold.gold === base.gold + 2 * getRecycleGoldForCard(inDeck.cardId) && sellCareerCard(sold, inDeck.cardId) === sold
  );
  const value = (tier: string) => getRecycleGoldForCard(ALL_CARDS.find((c) => c.tierCap === tier)!.id);
  const cheapest = boosterProfile(getCareerEdition('neo')!);
  const resale = cheapest.slots.reduce((sum, { slot, count }) => sum + count * (slot === 'COMMON' ? value('COMMON') : slot === 'UNCOMMON' ? value('UNCOMMON') : value('RARE') * 0.86 + value('MYTHIC') * 0.14), 0);
  check('comprar booster para revender não dá lucro nem com o maior desconto', resale < cheapest.price * 0.7, `${resale} x ${cheapest.price}`);

  // Olheiro
  const sent = sendCareerScout(base);
  let trip = sent.ok ? sent.save : base;
  check('olheiro cobra e não repete viagem', trip.gold === base.gold - CAREER_SCOUT_COST && !sendCareerScout(trip).ok && getCareerScoutPicks(trip).length === 0);
  for (let i = 0; i < CAREER_SCOUT_DUELS; i += 1) trip = play(trip, trip.events.find((e) => e.type === 'SHOP_TABLE')!.id, false).save;
  const picks = getCareerScoutPicks(trip);
  const signed = signCareerScoutPick(trip, picks[0]?.id ?? '');
  check(
    'olheiro volta com três cartas diferentes e só uma entra na coleção',
    new Set(picks.map((c) => c.id)).size === 3 && signed.ok && signed.save.collection[picks[0].id] === (trip.collection[picks[0].id] ?? 0) + 1 && !signCareerScoutPick(signed.ok ? signed.save : trip, picks[1].id).ok
  );

  // Persistência
  const saved = normalizeCareerSave(JSON.parse(JSON.stringify({ ...trip, recaps: end.recaps })))!;
  check('metas, copa, contas, resumos e olheiro sobrevivem a salvar', JSON.stringify(saved.club) === JSON.stringify(trip.club) && saved.recaps?.length === 1 && saved.scout?.returnsAt === trip.scout?.returnsAt);
  const old = JSON.parse(JSON.stringify(base)) as Partial<CareerSave>;
  delete old.club;
  delete old.recaps;
  check('save antigo ganha a ficha da temporada', refreshCareerWeek(normalizeCareerSave(old)!, now).club?.goals.length === 3);
}

// 13. Decks jogáveis, rival com o próprio deck e fusão com a história
console.log('\n[13] Decks, rivais e história');
{
  const shapes = (['AGGRO', 'MIDRANGE', 'CONTROL'] as const).map((id) => {
    const { deck } = buildCareerStarterDeck('STANDARD', id);
    return { id, entries: deck.entries, shape: getDeckShape(deck.entries) };
  });
  check(
    'deck inicial tem curva, criaturas e repetições em vez de uma cópia de cada',
    shapes.every(({ entries, shape }) => {
      const spells = entries.filter((e) => CARDS_BY_ID.get(e.cardId)?.type !== 'LAND');
      return shape.lands >= 22 && shape.lands <= 24 && shape.curve[1] + shape.curve[2] >= 12 && shape.curve[5] + shape.curve[6] <= 6 && shape.creatures >= 22 && spells.length <= 18;
    }),
    shapes.map((x) => `${x.id}:${x.shape.curve}`).join(' ')
  );

  const rival = getCareerOpponent(24);
  const list = buildCareerOpponentDeck(rival, 'STANDARD');
  const table = createArenaDuel({
    format: '1V1',
    difficulty: 3,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    mtgFormat: 'STANDARD',
    activeLocation: null,
    playerDeckCardIds: shapes[0].entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId)),
    primaryOpponent: { ...SEED_NPCS[0], deckCardIds: list },
  });
  const seat = table.seats.AI_1!;
  const brought = [...seat.deck, ...seat.hand].map(extractCardId).sort().join();
  check('rival joga com o deck mostrado antes do duelo', brought === [...list].sort().join());
  check(
    'mesa fácil nunca sorteia rival acima do nível 2',
    Array.from({ length: 400 }, (_, i) => pickCareerOpponent(`mesa:${i}:${i * 7919}`, 1)).every((o) => o.difficulty <= 2)
  );
  const mates = getCareerTableMates(rival, 'STANDARD');
  check(
    'mesas com mais jogadores têm rivais diferentes do mesmo nível',
    new Set([rival.id, mates.ally.id, ...mates.rivals.map((r) => r.id)]).size === 4 &&
      [mates.ally, ...mates.rivals].every((m) => careerOpponentById(m.id)?.difficulty === rival.difficulty && m.deckCardIds.length === 60)
  );

  const fresh = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 99 });
  const chapters = STORY_ERAS.flatMap((era) => era.chapters.map((c) => c.id));
  check(
    'todo capítulo vale um booster de uma edição que abre na carreira',
    chapters.every((id) => {
      const entry = getCareerEdition(getStoryChapterEdition(id) ?? '');
      return entry !== undefined && isCareerBoosterEdition(entry);
    })
  );
  const one = claimStoryBoosters({ ...fresh, formatId: 'LEGACY' }, chapters.slice(0, 1));
  const free = claimStoryBoosters(fresh, chapters.slice(0, 1));
  check('edição da história que o formato não aceita vira booster à escolha', free.freeBoosterCredits === (fresh.freeBoosterCredits ?? 0) + 1 && !free.editionBoosterCredits?.atq);
  check('uma vitória vira um booster da época, sem mexer no resto', one.editionBoosterCredits?.atq === 1 && one.gold === fresh.gold && one.season === fresh.season);
  check('a mesma vitória não troca duas vezes', claimStoryBoosters(one, chapters.slice(0, 1)) === one);
  const era = STORY_ERAS[0].chapters.map((c) => c.id);
  check('terminar a era vale mais um', getStoryBoosterClaims(one, era).length === era.length);
  const back = normalizeCareerSave(JSON.parse(JSON.stringify(one)))!;
  check('troca sobrevive a salvar e carregar', getStoryBoosterClaims(back, chapters.slice(0, 1)).length === 0 && back.editionBoosterCredits?.atq === 1);
}

// 14. Cidade: rival fixo, moradores, trocas, chefes e dificuldade
console.log('\n[14] Cidade, rival, trocas e chefes');
{
  const now = new Date('2026-12-28T12:00:00Z');
  const base = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'MIDRANGE', seed: 4321, now });
  const finish = (save: CareerSave, eventId: string, won: boolean) => {
    const started = startCareerEvent(save, eventId, now);
    if (!started.ok) throw new Error(started.error);
    return resolveCareerMatch(started.save!, { won, turns: 9, life: 10 }, now);
  };

  // Rival
  const weak = getCareerNemesis(base).opponent;
  // Legacy has the depth to show the growth; Standard starts with a smaller pool.
  const allCards = Object.fromEntries(ALL_CARDS.filter((c) => c.type !== 'LAND' && isCareerCardLegal(c.id, 'LEGACY')).map((c) => [c.id, 4]));
  const strongDeck = { ...base, formatId: 'LEGACY' as const, deck: { ...base.deck, entries: autoBuildDeck({ owned: allCards, formatId: 'LEGACY' }) }, league: 4, nemesis: { wins: 6, losses: 1 } };
  const grown = getCareerNemesis(strongDeck).opponent;
  check(
    'o rival é o mesmo a carreira toda e o deck dele cresce com o do jogador',
    weak.id === grown.id && weak.style === grown.style && rateCareerOpponent(grown, 'LEGACY').overall > rateCareerOpponent(weak, 'LEGACY').overall + 5,
    `${rateCareerOpponent(weak, 'LEGACY').overall} -> ${rateCareerOpponent(grown, 'LEGACY').overall}`
  );
  const rivalEvent = base.events.find((e) => e.type === 'RIVAL_BOSS')!;
  check('o rival aceita um duelo por semana', getCareerEventLock({ ...base, wins: 5 }, rivalEvent) === null && getCareerEventLock({ ...base, wins: 5, bossClearedWeek: base.weekKey }, rivalEvent) !== null);
  const final = { ...base, season: { ...base.season!, startedOn: addCareerDays(base.season!.startedOn, -40) }, club: { ...base.club!, cup: { stage: 2, status: 'ALIVE' as const } } };
  check('a final da copa é contra o rival', getCareerEventOpponent(final, getCareerCupEvent(final)!).id === weak.id);
  const afterFinal = finish(final, getCareerCupEvent(final)!.id, true);
  check('vencer o rival conta no confronto direto', afterFinal.save.nemesis?.wins === 1 && afterFinal.farewell?.id === weak.id);

  // Moradores
  check(
    'todo morador está em um lugar só a cada hora do dia',
    [0, 1, 2].every((played) => CAREER_PLACES.reduce((n, p) => n + getCareerPeopleAt({ ...base, played }, p.id).length, 0) === CAREER_CAST.length)
  );
  check('o tempo anda com os duelos', getCareerClock({ played: 9, dayStart: 9 }).period === 'MORNING' && getCareerClock({ played: 10, dayStart: 9 }).period === 'AFTERNOON' && getCareerClock({ played: 20, dayStart: 9 }).period === 'NIGHT');
  const mara = CAREER_CAST[0];
  const talked = talkToCareerCast(base, mara.id, now);
  check('conversa aproxima uma vez por período', talked.bonds?.[mara.id]?.points! >= 5 && talkToCareerCast(talked, mara.id, now) === talked && canTalkToCareerCast({ ...talked, played: 1 }, mara.id));
  check('sem amizade não há dupla', setCareerPartner(base, mara.id) === base);
  const close = addCareerBond(base, mara.id, 100, now);
  const paid = close.inbox!.filter((m) => m.from === mara.name);
  check(
    'cinco corações: prêmios chegam uma vez e a carta entra na coleção',
    getCareerHearts(close, mara.id) === 5 && paid.length === 5 && addCareerBond(close, mara.id, 50, now).inbox!.length === close.inbox!.length &&
      Object.values(close.collection).reduce((a, b) => a + b, 0) === Object.values(base.collection).reduce((a, b) => a + b, 0) + 1
  );
  const duo = setCareerPartner(close, mara.id);
  const mate = getCareerPartner(duo)!;
  check('a dupla escolhida senta ao lado na mesa 2v2', getCareerTableMates(getCareerOpponent(12), 'STANDARD', mate).ally.id === mara.id && getCareerCastOpponent(duo, mara.id)!.difficulty > getCareerCastOpponent(base, mara.id)!.difficulty);
  const friendly = finish(base, getCareerFriendlyEventId(mara.id), false);
  check('amistoso é grátis e aproxima mesmo na derrota', friendly.goldSpent === 0 && (friendly.save.bonds?.[mara.id]?.points ?? 0) > 0 && friendly.save.trophies.length === 0);

  const spareId = getCareerTradePayment({ ...base, collection: allCards }, getCareerTrades(base)[0])[0].card.id;
  const rich: CareerSave = { ...base, collection: { ...base.collection, [spareId]: 4 } };
  const gift = getCareerGiftOptions(rich, mara)[0];
  const given = giftCareerCast(rich, mara.id, gift.id, now);
  check(
    'presente tira uma cópia do banco, nunca do deck, e só um por período',
    given.collection[gift.id] === rich.collection[gift.id] - 1 && (given.bonds?.[mara.id]?.points ?? 0) > 0 && giftCareerCast(given, mara.id, gift.id, now) === given && giftCareerCast(base, mara.id, base.deck.entries[0].cardId, now) === base
  );

  // Trocas
  const hoard: CareerSave = { ...base, collection: Object.fromEntries(Object.entries(allCards).map(([id]) => [id, 3])), deck: { ...base.deck, entries: [] } };
  const trades = getCareerTrades(hoard);
  check('feira com um destaque e três trocas diferentes', trades.length === 4 && trades[0].featured && new Set(trades.map((t) => t.card.id)).size === 4);
  const trade = trades[1];
  const pay = getCareerTradePayment(hoard, trade).flatMap((r) => Array.from({ length: r.spare }, () => r.card.id)).slice(0, trade.count);
  const swapped = makeCareerTrade(hoard, trade.id, pay, now);
  check(
    'troca entrega as cartas escolhidas, dá a nova e não repete',
    swapped.ok && swapped.save.collection[trade.card.id] === 4 && swapped.save.gold === hoard.gold &&
      Object.values(swapped.save.collection).reduce((a, b) => a + b, 0) === Object.values(hoard.collection).reduce((a, b) => a + b, 0) - trade.count + 1 &&
      !makeCareerTrade(swapped.save, trade.id, pay, now).ok
  );
  check(
    'troca recusa pagamento errado',
    !makeCareerTrade(hoard, trade.id, pay.slice(1), now).ok && !makeCareerTrade(hoard, trade.id, pay.map(() => 'plains'), now).ok && !makeCareerTrade(hoard, trade.id, Array.from({ length: trade.count }, () => pay[0]).concat(pay[0]), now).ok
  );
  const fairWeek = Array.from({ length: 5 }, (_, i) => `2027-W0${i + 1}`).find((w) => getCareerFestival(w).id !== 'TRADES')!;
  const everyFormat = FORMATS.flatMap((formatId) =>
    Array.from({ length: 30 }, (_, i) => getCareerTrades({ ...base, formatId, weekKey: fairWeek, rngSeed: i * 7717 + 1, bonds: {} })).flat()
  );
  check(
    'sem desconto, nenhuma troca vira lucro na venda, em nenhum formato',
    everyFormat.length > 0 && everyFormat.every((t) => {
      const cheapest = ALL_CARDS.find((c) => c.tierCap === t.tier)!;
      return t.count * getRecycleGoldForCard(cheapest.id) >= getRecycleGoldForCard(t.card.id) && getMaxCopiesForCard(t.card.id, 'STANDARD') > 0;
    })
  );

  // Chefes
  const everyChapter = STORY_ERAS.flatMap((e) => e.chapters.map((c) => c.id));
  check('sem história, só o visitante da semana aceita duelo', getCareerStoryBosses(base, []).length === 1);
  const badBoss: string[] = [];
  for (const formatId of FORMATS) {
    for (const boss of getCareerStoryBosses({ ...base, formatId }, everyChapter)) {
      const list = buildCareerOpponentDeck(getCareerBossOpponent({ ...base, formatId }, boss), formatId);
      if (list.length !== 60 || list.some((id) => !CARDS_BY_ID.has(id) || !isCardLegalInFormat(id, formatId))) badBoss.push(`${formatId}:${boss.chapter.id}`);
    }
  }
  check('todo chefe traz 60 cartas legais em todos os formatos', badBoss.length === 0, badBoss.slice(0, 4).join(', '));
  const credits = (s: CareerSave) => (s.freeBoosterCredits ?? 0) + Object.values(s.editionBoosterCredits ?? {}).reduce((a, b) => a + b, 0);
  const boss = getCareerVisitingBoss(base);
  const wallet = { ...base, gold: 500 };
  const beaten = finish(wallet, boss.event.id, true);
  const again = finish({ ...beaten.save, gold: 500 }, boss.event.id, true);
  check(
    'chefe: vida extra, booster só na primeira vitória',
    (startCareerEvent(wallet, boss.event.id, now).pendingMatch?.rivalLife ?? 0) > 0 && beaten.bossEdition === boss.setCode && credits(beaten.save) > credits(wallet) &&
      again.bossEdition === undefined && credits(again.save) === credits(beaten.save)
  );

  // Dificuldade, festival e objetivos
  const paidDuel = base.events.find((e) => e.type === 'DUEL_1V1')!;
  const [easy, hard] = (['EASY', 'LEGEND'] as const).map((h) => getCareerEventTerms(setCareerHardness(base, h), paidDuel));
  check('dificuldade muda rival e prêmio, não a taxa', easy.difficulty < hard.difficulty && easy.rewardGold < hard.rewardGold && easy.entryCost === hard.entryCost);
  check('os cinco festivais aparecem em cinco semanas', new Set(Array.from({ length: 5 }, (_, i) => getCareerFestival(`2027-W0${i + 1}`).id)).size === CAREER_FESTIVALS.length);
  const ready: CareerSave = { ...base, weekly: { ...base.weekly!, goals: base.weekly!.goals.map((g) => ({ ...g, progress: g.target })) } };
  const claimed = claimCareerWeeklyGoal(ready, 0);
  check('objetivo da semana paga uma vez', claimed.gold === base.gold + ready.weekly!.goals[0].reward && claimCareerWeeklyGoal(claimed, 0) === claimed && claimCareerWeeklyGoal(base, 0) === base);
  const kept = normalizeCareerSave(JSON.parse(JSON.stringify({ ...duo, nemesis: { wins: 2, losses: 3 }, bossesBeaten: ['ant-1'], hardness: 'HARD' })))!;
  check('amizades, dupla, rival, chefes e dificuldade sobrevivem a salvar', kept.partner === mara.id && getCareerHearts(kept, mara.id) === 5 && kept.nemesis?.losses === 3 && kept.bossesBeaten?.[0] === 'ant-1' && kept.hardness === 'HARD' && kept.weekly?.goals.length === 4);
  const oldSave = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  for (const key of ['weekly', 'bonds', 'nemesis', 'hardness', 'tradesDone', 'bossesBeaten']) delete oldSave[key];
  const upgraded = refreshCareerWeek(normalizeCareerSave(oldSave)!, now);
  check('carreira antiga entra na cidade sem perder nada', upgraded.weekly?.goals.length === 4 && upgraded.gold === base.gold && getCareerTrades(upgraded).length === 4);
}

// 15. Torre de 50 andares, os bônus que ela deixa e os efeitos de mesa
console.log('\n[15] Torre da carreira');
{
  const now = new Date('2026-12-28T12:00:00Z');
  const base = refreshCareerWeek(createCareerSave({ formatId: 'STANDARD', basicDeckId: 'MIDRANGE', seed: 77, now }), now);
  const play = (current: CareerSave, won: boolean, eventId = getCareerTowerEvent(current)!.id) => {
    const started = startCareerEvent({ ...current, gold: 5000 }, eventId, now);
    if (!started.ok) throw new Error(started.error);
    return { pending: started.save!.pendingMatch!, result: resolveCareerMatch(started.save!, { won, turns: 8, life: 9 }, now) };
  };
  const lost = play(base, false);
  const retry = play(lost.result.save, true);
  check(
    'a torre usa o deck da carreira',
    lost.pending.deckCardIds.length === 60 && base.deck.entries.every((e) => lost.pending.deckCardIds.filter((id) => id === e.cardId).length === e.qty)
  );
  check(
    'perder não derruba: mesmo andar e mesmo guardião, mas a mesa sorteia outras regras',
    getCareerTowerProgress(lost.result.save) === 0 && retry.pending.opponent?.id === lost.pending.opponent?.id && retry.pending.opponent?.power === lost.pending.opponent?.power &&
      JSON.stringify(retry.pending.tableEffects) !== JSON.stringify(lost.pending.tableEffects) && lost.result.tower === undefined
  );
  check('o primeiro andar guarda +10% de Gold', retry.result.tower?.floor === 1 && JSON.stringify(retry.result.save.boons) === JSON.stringify([{ floor: 1, kind: 'GOLD', amount: 10 }]));

  let save = retry.result.save;
  while (getCareerTowerEvent(save)) save = play(save, true).result.save;
  check(
    'cinquenta vitórias chegam ao topo e nenhuma delas gasta bônus',
    getCareerTowerProgress(save) === CAREER_TOWER_FLOORS && save.boons?.length === CAREER_TOWER_FLOORS && save.trophies.filter((t) => t.eventId.startsWith('career-tower-')).length === 5
  );
  const again = restartCareerTower(save);
  check(
    'nova subida: do primeiro andar, com guardiões mais fortes e sem perder bônus nem recorde',
    getCareerTowerProgress(again) === 0 && again.tower?.best === 50 && again.tower.clears === 1 && again.boons?.length === 50 && restartCareerTower(base) === base &&
      getCareerTowerExtraLife(again, getCareerTowerEvent(again)!)! > (getCareerTowerExtraLife(base, getCareerTowerEvent(base)!) ?? 0)
  );
  const back = normalizeCareerSave(JSON.parse(JSON.stringify(save)))!;
  check('torre e bônus sobrevivem a salvar', JSON.stringify([back.tower, back.boons]) === JSON.stringify([save.tower, save.boons]));
  const { tower: _tower, boons: _boons, ...before } = base;
  const upgraded = normalizeCareerSave({ ...before, rift: { weekKey: 'x', floor: 3 } })!;
  check('a porta antiga vira os primeiros andares', getCareerTowerProgress(upgraded) === 3 && upgraded.boons?.length === 0);
  const broken = normalizeCareerSave({ ...before, tower: { floor: 900, best: -4, clears: 'x' }, boons: [null, { kind: 'NADA', amount: 3 }, { kind: 'GOLD', amount: 1e9, floor: 2 }] })!;
  check('dados estragados não quebram a torre', broken.tower?.floor === 50 && broken.tower.best === 50 && broken.tower.clears === 0 && broken.boons?.length === 1 && broken.boons[0].amount === 500);

  // Bônus na vitória fora da torre
  const duel = base.events.find((e) => e.type === 'DUEL_1V1')!;
  const boons: CareerSave['boons'] = [
    { floor: 1, kind: 'GOLD', amount: 10 }, { floor: 4, kind: 'GOLD', amount: 50 }, { floor: 2, kind: 'XP', amount: 100 },
    { floor: 10, kind: 'BOOSTERS', amount: 10 }, { floor: 5, kind: 'FANS', amount: 9 }, { floor: 9, kind: 'MYTHIC', amount: 1 },
  ];
  const plain = play(base, true, duel.id);
  const rich = play({ ...base, boons }, true, duel.id);
  const added = Math.round(plain.result.goldGained * 0.1);
  check('Gold: soma a porcentagem sobre tudo o que a vitória pagou', added > 0 && rich.result.goldGained - plain.result.goldGained === added && rich.result.boonGold === added);
  check('XP em dobro', rich.result.xpGained === 2 * getCareerMatchXp(true, rich.pending.difficulty, 1, 8));
  check('pacote de 10 boosters', (rich.result.save.freeBoosterCredits ?? 0) - (plain.result.save.freeBoosterCredits ?? 0) === 10);
  check('torcida e mítica garantida', rich.result.save.fans! - plain.result.save.fans! === 9 && rich.result.save.mythicPity === CAREER_MYTHIC_PITY);
  check('gasta um de cada tipo, o mais antigo, e guarda o resto', JSON.stringify(rich.result.save.boons) === JSON.stringify([boons![1]]) && getNextCareerBoons(rich.result.save).length === 1);
  const missed = play({ ...base, boons }, false, duel.id);
  check('derrota não gasta bônus', missed.result.save.boons?.length === 6 && missed.result.boonsUsed === undefined);
  const inside = play({ ...base, boons }, true);
  check('vitória na torre não gasta bônus', inside.result.save.boons?.length === 7 && inside.result.boonsUsed === undefined);

  // Os 50 guardiões
  const floors = Array.from({ length: CAREER_TOWER_FLOORS }, (_, i) => getCareerTowerFloor(i + 1));
  check(
    '50 guardiões com nome e rosto próprios, e os dez estilos em cada bloco',
    new Set(floors.map((f) => f.guardian.name)).size === 50 && new Set(floors.map((f) => f.guardian.portrait)).size === 50 &&
      [0, 1, 2, 3, 4].every((b) => new Set(floors.slice(b * 10, b * 10 + 10).map((f) => f.guardian.style)).size === 10)
  );
  check('taxa, prêmio e dificuldade nunca diminuem', floors.every((f, i) => i === 0 || (f.fee > floors[i - 1].fee && f.difficulty >= floors[i - 1].difficulty && (floors[i - 1].boss || f.extraLife >= floors[i - 1].extraLife))));
  check('cada bloco fecha com 10 boosters', floors.filter((f) => f.boss).every((f) => f.boon.kind === 'BOOSTERS' && f.boon.amount === 10));
  check('os efeitos variam de andar para andar', new Set(floors.map((f) => JSON.stringify(getCareerTowerEffects({ ...base, tower: { floor: f.floor - 1, best: 0, clears: 0 } }, getCareerTowerEvent({ ...base, tower: { floor: f.floor - 1, best: 0, clears: 0 } })!)))).size > 40);
  for (const formatId of ['STANDARD', 'MODERN', 'PAUPER', 'LEGACY', 'COMMANDER'] as const) {
    const decks = floors.map(({ floor }) => {
      const at: CareerSave = { ...base, formatId, tower: { floor: floor - 1, best: 0, clears: 0 } };
      const guardian = getCareerTowerOpponent(at, getCareerTowerEvent(at)!);
      return { floor, cards: buildCareerOpponentDeck(guardian, formatId), overall: rateCareerOpponent(guardian, formatId).overall };
    });
    const averages = [0, 1, 2, 3, 4].map((b) => decks.slice(b * 10, b * 10 + 10).reduce((n, d) => n + d.overall, 0) / 10);
    check(
      `${formatId}: 50 decks diferentes e legais, cada bloco mais forte que o anterior`,
      new Set(decks.map((d) => [...d.cards].sort().join())).size === 50 && decks.every((d) => d.cards.length === 60 && d.cards.every((id) => isCardLegalInFormat(id, formatId))) &&
        averages.every((a, i) => i === 0 || a > averages[i - 1]) && decks.every((d) => Math.abs(d.overall - getTowerDeckTarget(d.floor, formatId)) <= 5),
      averages.join(' ')
    );
  }

  const table = (mine: string, theirs: string, rank: ModifierRank = 2) => {
    const tableEffects: TableEffects = { player: { id: mine, rank }, rival: { id: theirs, rank } };
    const state = createArenaDuel({
      format: '1V1', difficulty: 3, startingLifeMode: 'STANDARD', rulesMode: 'OFFICIAL_MTG', activeLocation: null,
      playerDeckCardIds: Array(60).fill('plains'), primaryOpponent: SEED_NPCS[0], tableEffects,
    });
    state.towerModifiers!.slot3Triggered = true;
    return state;
  };
  const angel = (id: string): ArenaPermanent => ({
    instanceId: id, cardId: 'serra-angel', controller: 'PLAYER', tapped: false, summoningSickness: false, tempPowerMod: 0, tempToughnessMod: 0,
    counters: { plusOne: 0, minusOne: 0, shield: 0, loyalty: 0, charge: 0 }, damageMarked: 0,
  }) as unknown as ArenaPermanent;
  const attack = (effect: string) => {
    const state = table(effect, 'N10');
    state.phase = 'MAIN_1';
    state.seats.PLAYER.life = 10;
    state.seats.PLAYER.battlefield = ['a1', 'a2', 'a3'].map(angel);
    state.seats.AI_1!.battlefield = [];
    const declared = arenaDeclareAttackers(state, ['a1', 'a2', 'a3'], 'AI_1');
    const after = arenaResolveCombat(arenaAssignBlockers(declared, []));
    return { attackers: declared.combat.attackers.length, dealt: 20 - after.seats.AI_1!.life, life: after.seats.PLAYER.life };
  };
  const results = Object.fromEntries(['P06', 'N03', 'N11', 'N17', 'P14', 'N13'].map((id) => [id, attack(id)]));
  check(
    'efeitos de combate fazem o que dizem',
    results.N13.dealt === 12 && results.P06.dealt === 14 && results.N03.attackers === 2 && results.N11.dealt === 10 && results.N17.life === 8 && results.P14.life === 18,
    JSON.stringify(results)
  );

  const lands = (id: string) => {
    let state = table(id, 'N10');
    state.phase = 'MAIN_1';
    for (let i = 0; i < 4; i += 1) {
      const land = state.seats.PLAYER.hand[0];
      if (land) state = arenaPlayLand(state, 'PLAYER', land);
    }
    return state.seats.PLAYER.battlefield.length;
  };
  check('terrenos extras: um por turno sem o efeito, três com ele', lands('N13') === 1 && lands('P01') === 3, `${lands('N13')} ${lands('P01')}`);

  const tokens = (id: string) => {
    let state = table(id, 'N10');
    state.seats.PLAYER.life = 200;
    while (state.turn < 3 || state.activeSeatId !== 'PLAYER') state = arenaAdvanceUntilPlayerTurn(state.activeSeatId === 'PLAYER' ? arenaPassTurn(state) : state);
    return state.seats.PLAYER.battlefield.filter((p) => p.isToken).length;
  };
  check('fichas do turno 3 caem uma vez só', tokens('P18') === 2 && tokens('P15') === 2, `${tokens('P18')} ${tokens('P15')}`);
}

console.log('\n[16] Torneio de fim de semana, eventos do calendário e quadro da semana');
{
  const at = (iso: string) => new Date(iso);
  // 2027-01-09 é sábado. Meia-noite em Brasília = 03:00 UTC.
  const weekend = (iso: string) => getCareerWeekend(at(iso));
  check(
    'torneio é no sábado, no horário de Brasília',
    !weekend('2027-01-09T02:59:00Z').open && weekend('2027-01-09T03:00:00Z').open && weekend('2027-01-10T02:59:00Z').open && !weekend('2027-01-10T03:00:00Z').open,
  );
  check(
    'a contagem até o próximo sábado está certa',
    weekend('2027-01-09T15:00:00Z').key === '2027-01-09' && weekend('2027-01-08T15:00:00Z').daysLeft === 1 && weekend('2027-01-10T15:00:00Z').daysLeft === 6 && weekend('2027-01-10T15:00:00Z').key === '2027-01-16'
  );
  check('oito fins de semana, oito torneios diferentes', new Set(Array.from({ length: 8 }, (_, i) => weekend(new Date(Date.parse('2027-01-09T15:00:00Z') + i * 7 * 86_400_000).toISOString()).theme.name)).size === 8);
  check('a semana também vira à meia-noite de Brasília', getCareerWeekKey(at('2027-01-11T02:59:00Z')) === '2027-W01' && getCareerWeekKey(at('2027-01-11T03:00:00Z')) === '2027-W02');

  const friday = at('2027-01-09T15:00:00Z');
  const fresh = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 4711, now: friday });
  const play = (save: CareerSave, won: boolean, now = friday) => {
    const event = getCareerWeekendEvent(save)!;
    const started = startCareerEvent(save, event.id, now);
    if (!started.ok) throw new Error(started.error);
    return { started: started.save!, ...resolveCareerMatch(started.save!, { won, turns: 9 }, now) };
  };
  const campaign = (results: boolean[]) => results.reduce((run, won) => play(run.save, won), { save: fresh } as { save: CareerSave; weekend?: ReturnType<typeof play>['weekend'] });
  const mails = (save: CareerSave) => (save.inbox ?? []).filter((m) => m.from === 'Torneio de sábado');

  const first = play(fresh, true);
  check('a taxa é cobrada só na primeira rodada', fresh.gold - first.started.gold === 60 && getCareerWeekendEvent(first.save)!.entryCost === 0 && first.save.weekend?.wins === 1);
  const colors = getCareerWeekend(friday).theme.colors;
  check('o rival joga com as cores do torneio', JSON.stringify(first.started.pendingMatch?.opponent?.colors) === JSON.stringify(colors));
  const rurik = getCareerOpponent(3);
  const usual = rateCareerOpponent(rurik, 'MODERN').shape.colors.join();
  const themed = rateCareerOpponent({ ...rurik, colors: ['U', 'B'] }, 'MODERN').shape.colors;
  check('a mesma pessoa com outras cores não mostra o deck antigo', [...themed].sort().join() === 'B,U' && rateCareerOpponent(rurik, 'MODERN').shape.colors.join() === usual);
  const wrong = MTG_FORMATS.flatMap((f) =>
    Array.from({ length: 8 }, (_, i) => weekend(new Date(Date.parse('2027-01-09T15:00:00Z') + i * 7 * 86_400_000).toISOString()).theme).flatMap((theme) => {
      const found = rateCareerOpponent({ ...getCareerOpponent(12), colors: theme.colors }, f.id).shape.colors;
      // Uma cor só pode levar a parceira quando o formato tem poucas cartas dela.
      return theme.colors.every((c) => found.includes(c)) && found.length <= 2 ? [] : [`${f.id} ${theme.name} ${found}`];
    })
  );
  check('em todo formato, o deck do rival tem as cores do tema', wrong.length === 0, wrong.join('; '));
  const champion = campaign([true, false, true, true, true, true]);
  const top = getCareerWeekendPrize(champion.save, 5);
  check(
    'cinco vitórias: troféu, prêmio máximo uma vez só, e a mesa fecha',
    mails(champion.save).length === 1 && mails(champion.save)[0].rewardGold === top.gold && mails(champion.save)[0].rewardBoosters === 3 && champion.weekend?.prize?.gold === top.gold &&
      champion.save.trophies.filter((t) => t.eventId === 'WEEKEND').length === 1 && champion.save.trophies.length === 1 && getCareerWeekendEvent(champion.save) === null
  );
  const monday = at('2027-01-11T12:00:00Z');
  check('na segunda não paga de novo', mails(refreshCareerWeek(champion.save, monday)).length === 1 && refreshCareerWeek(champion.save, monday).weekend === undefined);
  const out = campaign([true, false, false]);
  check('duas derrotas encerram e pagam pelas vitórias', mails(out.save)[0]?.rewardGold === getCareerWeekendPrize(out.save, 1).gold && getCareerWeekendEvent(out.save) === null);
  check('sem vitória não há e-mail vazio', mails(campaign([false, false]).save).length === 0);
  const half = campaign([true, true]);
  const closed = refreshCareerWeek(half.save, monday);
  check('campanha pela metade é paga quando o fim de semana acaba', mails(closed)[0]?.rewardGold === getCareerWeekendPrize(half.save, 2).gold && mails(refreshCareerWeek(closed, monday)).length === 1);
  check('quem não entrou não recebe nada', mails(refreshCareerWeek(fresh, monday)).length === 0);

  const late = startCareerEvent(half.save, getCareerWeekendEvent(half.save)!.id, at('2027-01-10T02:50:00Z')).save!;
  const reloaded = refreshCareerWeek(normalizeCareerSave(JSON.parse(JSON.stringify(late)))!, monday);
  const finished = refreshCareerWeek(resolveCareerMatch(reloaded, { won: true, turns: 9 }, monday).save, monday);
  check('partida começada no sábado conta mesmo terminando na segunda', reloaded.weekend?.wins === 2 && mails(finished)[0]?.rewardGold === getCareerWeekendPrize(half.save, 3).gold);
  check('entrar depois do fim avisa que acabou', /já terminou/.test(startCareerEvent(half.save, getCareerWeekendEvent(half.save)!.id, monday).error ?? ''));
  const poor = { ...fresh, gold: 10 };
  check('sem Gold não entra', !startCareerEvent(poor, getCareerWeekendEvent(poor)!.id, friday).ok);

  // Eventos do calendário
  const days = Array.from({ length: 366 }, (_, i) => new Date(Date.parse('2028-01-01T15:00:00Z') + i * 86_400_000));
  const active = days.filter((d) => getCareerOccasions(d).current).length;
  check('nenhum dia do ano tem dois eventos, e sempre há um próximo', days.every((d) => {
    const key = d.toISOString().slice(5, 10);
    const on = CAREER_OCCASIONS.filter((o) => (o.to < o.from ? key >= o.from || key <= o.to : key >= o.from && key <= o.to)).length;
    const { current, next } = getCareerOccasions(d);
    return on <= 1 && Boolean(current) === (on === 1) && next.days > 0 && next.days < 60;
  }), `${active} dias com evento`);
  const december = getCareerOccasions(at('2026-12-29T15:00:00Z')).current!;
  const january = getCareerOccasions(at('2027-01-06T15:00:00Z')).current!;
  check('a Virada do Ano é um evento só, de dezembro a janeiro', december.key === 'new-year-2026' && january.key === december.key && january.days === 0 && december.days === 8 && !getCareerOccasions(at('2027-01-07T15:00:00Z')).current);

  const party = createCareerSave({ formatId: 'PAUPER', basicDeckId: 'MIDRANGE', seed: 99, now: at('2026-12-29T15:00:00Z') });
  const shop = party.events.find((e) => e.type === 'SHOP_TABLE')!;
  const one = resolveCareerMatch(startCareerEvent(party, shop.id, at('2026-12-29T15:00:00Z')).save!, { won: true, turns: 9 }, at('2026-12-29T15:00:00Z')).save;
  check('duelo comum anda os objetivos do evento', one.occasion?.goals[0].progress === 1 && one.occasion.goals[1].progress === 1 && one.occasion.goals[2].progress === 0);
  const ready: CareerSave = { ...one, occasion: { ...one.occasion!, goals: one.occasion!.goals.map((g) => ({ ...g, progress: g.target })) } };
  check('o prêmio grande espera os três objetivos', claimCareerOccasionPrize(ready) === ready);
  const claimed = [0, 1, 2].reduce((s, i) => claimCareerOccasionGoal(s, i), ready);
  const paid = claimCareerOccasionPrize(claimed);
  const { goals, prize } = CAREER_OCCASIONS[0];
  const total = goals.reduce((n, g) => n + g.reward, 0) + prize.gold;
  check(
    'cada prêmio do evento paga uma vez, e o troféu leva o ano',
    paid.gold === ready.gold + total && claimCareerOccasionPrize(paid) === paid && claimCareerOccasionGoal(paid, 0) === paid && paid.trophies.some((t) => t.label === 'Virada do Ano 2026')
  );
  const kept = normalizeCareerSave(JSON.parse(JSON.stringify(paid)))!;
  check('recarregar não apaga nem devolve prêmio', kept.occasion?.prizeClaimed === true && refreshCareerWeek(kept, at('2027-01-02T15:00:00Z')).occasion?.key === 'new-year-2026' && claimCareerOccasionPrize(kept) === kept);
  const after = at('2027-01-08T15:00:00Z');
  const missed = refreshCareerWeek(ready, after);
  const box = (s: CareerSave) => (s.inbox ?? []).filter((m) => m.subject.startsWith('Virada do Ano'));
  check('quem não buscou recebe tudo por e-mail, com o troféu', box(missed)[0]?.rewardGold === total && box(missed)[0]?.rewardBoosters === prize.boosters && missed.trophies.some((t) => t.eventId === 'OCCASION') && box(refreshCareerWeek(missed, after)).length === 1);
  check('quem já buscou não recebe de novo', box(refreshCareerWeek(paid, after)).length === 0);
  const old = JSON.parse(JSON.stringify(one));
  delete old.occasion;
  delete old.weekend;
  const upgraded = refreshCareerWeek(normalizeCareerSave(old)!, at('2027-01-02T15:00:00Z'));
  check('carreira antiga entra no evento e no torneio', upgraded.occasion?.goals.length === 3 && upgraded.weekend?.key === '2027-01-02' && upgraded.gold === one.gold);

  // Quadro da semana
  const board = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 5, now: at('2027-03-02T15:00:00Z') });
  const full = (s: CareerSave): CareerSave => ({ ...s, weekly: { ...s.weekly!, goals: s.weekly!.goals.map((g) => ({ ...g, progress: g.target })) } });
  const boosters: number[] = [];
  let week = board;
  for (let i = 0; i < 5; i += 1) {
    boosters.push(getCareerWeeklyBoosters(week.weekly!));
    week = refreshCareerWeek(full(week), at(new Date(Date.parse('2027-03-09T15:00:00Z') + i * 7 * 86_400_000).toISOString()));
  }
  check('semanas completas seguidas aumentam o prêmio até 4 boosters', boosters.join() === '2,3,4,4,4', boosters.join());
  check('pular uma semana zera a sequência', getCareerWeeklyBoosters(refreshCareerWeek(full(week), at('2027-05-01T15:00:00Z')).weekly!) === 2 && getCareerWeeklyBoosters(refreshCareerWeek(week, at('2027-04-13T15:00:00Z')).weekly!) === 2);
  const swapped = swapCareerWeeklyGoal(board, 3);
  check(
    'um objetivo por semana pode ser trocado; os outros ficam',
    swapped.weekly!.goals[3].kind !== board.weekly!.goals[3].kind && swapped.weekly!.goals.slice(0, 3).every((g, i) => g === board.weekly!.goals[i]) &&
      swapCareerWeeklyGoal(swapped, 0) === swapped && swapCareerWeeklyGoal(full(board), 0).weekly!.swapped === undefined
  );
}

console.log('\n[17] Vitrine, desejos, poupança e conselhos');
{
  const at = (iso: string) => new Date(iso);
  const cardOf = (id: string) => ALL_CARDS.find((c) => c.id === id)!;
  const noon = at('2027-03-02T15:00:00Z');
  const formats = ['STANDARD', 'PAUPER', 'COMMANDER', 'MODERN', 'LEGACY'] as const;
  const careers = formats.flatMap((formatId) =>
    (['AGGRO', 'MIDRANGE', 'CONTROL'] as const).flatMap((basicDeckId) => [1, 2, 3, 4].map((seed) => createCareerSave({ formatId, basicDeckId, seed: seed * 991, now: noon })))
  );
  const missing = careers.filter((s) => {
    const upgrade = getCareerUpgradeFinder(s);
    const exists = getCareerCardPool(s.formatId).some((c) => upgrade(c));
    return exists && !getCareerMarketOffers(s).some((o) => upgrade(cardOf(o.cardId)));
  });
  check('toda semana tem uma carta que melhora o deck, quando existe alguma', missing.length === 0, missing.map((s) => s.formatId).join());
  check(
    'preço sobe com a força, na mesma raridade, e nunca fica abaixo da venda',
    getCareerCardPool('LEGACY').every((c) => getCareerCardPrice(c) * (1 - CAREER_DAILY_DISCOUNT) > getRecycleGoldForCard(c.id)) &&
      (['COMMON', 'UNCOMMON', 'RARE', 'MYTHIC'] as const).every((tier) => {
        const same = getCareerCardPool('LEGACY').filter((c) => c.tierCap === tier).sort((a, b) => getCardPower(a) - getCardPower(b));
        return same.every((c, i) => i === 0 || getCareerCardPrice(c) >= getCareerCardPrice(same[i - 1])) && getCareerCardPrice(same[0]) < getCareerCardPrice(same[same.length - 1]);
      })
  );

  const base = { ...careers[0], gold: 5000 };
  const shelf = getCareerMarketOffers(base);
  const reload = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;
  const ids = (s: CareerSave) => getCareerMarketOffers(s).map((o) => `${o.offerId}:${o.price}:${o.stock}`).join();
  check('mudar o deck ou recarregar não troca a vitrine', ids(refreshCareerWeek(reload({ ...base, deck: { ...base.deck, entries: base.deck.entries.slice(0, 5) } }), noon)) === ids(base));
  const rare = shelf.find((o) => o.stock === 1) ?? shelf[0];
  let bought = base;
  for (let i = 0; i < rare.stock; i += 1) bought = buyCareerMarketOffer(bought, rare.offerId).save!;
  const soldOut = buyCareerMarketOffer(reload(bought), rare.offerId);
  check('o estoque acaba e continua zerado depois de recarregar', !soldOut.ok && /vendida/.test(soldOut.error ?? '') && bought.collection[rare.cardId] === (base.collection[rare.cardId] ?? 0) + rare.stock);

  const deal = getCareerDailyDeal(base)!;
  const dealt = buyCareerMarketOffer(base, deal.offerId).save!;
  check(
    'oferta do dia: 30% mais barata, uma cópia, fora da vitrine',
    deal.price === Math.round(deal.fullPrice! * 0.7) && dealt.gold === base.gold - deal.price && !buyCareerMarketOffer(dealt, deal.offerId).ok && !shelf.some((o) => o.cardId === deal.cardId)
  );
  // Um morador pode levar no máximo uma cópia por dia; cartas e preços ficam.
  const names = (s: CareerSave) => getCareerMarketOffers(s).map((o) => `${o.offerId}:${o.price}`).join();
  const stockLost = (s: CareerSave) => (names(s) !== names(base) ? 99 : getCareerMarketOffers(base).reduce((n, o) => n + o.stock, 0) - getCareerMarketOffers(s).reduce((n, o) => n + o.stock, 0));
  const market = Array.from({ length: 60 }, (_, i) => createCareerSave({ formatId: 'LEGACY', basicDeckId: 'AGGRO', seed: i * 7919 + 3, now: noon }));
  const shopped = market.map((s) => refreshCareerWeek(s, at('2027-03-03T15:00:00Z')));
  const buyers = shopped.filter((s) => getCareerMarketOffers(s).some((o) => o.takenBy)).length;
  check('moradores compram no mercado em cerca de metade dos dias, uma vez por dia', buyers > market.length * 0.3 && buyers < market.length * 0.7 && shopped.every((s) => refreshCareerWeek(s, at('2027-03-03T18:00:00Z')).market === s.market));
  const lateNight = refreshCareerWeek(dealt, at('2027-03-03T02:59:00Z'));
  const nextDay = refreshCareerWeek(dealt, at('2027-03-03T03:01:00Z'));
  check(
    'a oferta do dia vira à meia-noite de Brasília, sem mexer na vitrine nem ser trocada por Gold',
    getCareerDailyDeal(lateNight)?.stock === 0 && getCareerDailyDeal(nextDay)?.offerId !== deal.offerId && getCareerDailyDeal(nextDay)?.stock === 1 && stockLost(nextDay) <= 1 &&
      getCareerDailyDeal(refreshCareerMarket(dealt).save!)?.stock === 0
  );
  const old = JSON.parse(JSON.stringify(base));
  for (const key of ['market', 'wishlist', 'keep']) delete old[key];
  const upgraded = refreshCareerWeek(normalizeCareerSave(old)!, noon);
  check('carreira antiga ganha vitrine e oferta do dia', getCareerMarketOffers(upgraded).length === 6 && Boolean(getCareerDailyDeal(upgraded)) && upgraded.gold === base.gold);
  const broken = refreshCareerWeek(normalizeCareerSave({ ...old, market: { key: 7, offers: 'x' } })!, noon);
  check('vitrine estragada no save é refeita', getCareerMarketOffers(broken).length === 6);

  // Desejos
  const targets = getCareerCardPool('STANDARD').filter((c) => c.type !== 'LAND' && !base.collection[c.id]).slice(0, 4).map((c) => c.id);
  const wishing = targets.reduce(toggleCareerWish, base);
  const land = ALL_CARDS.find((c) => c.type === 'LAND')!;
  check(
    'lista de desejos aceita três cartas, sem terreno, e sobrevive à recarga',
    wishing.wishlist?.length === 3 && toggleCareerWish(base, land.id) === base && reload(wishing).wishlist?.join() === wishing.wishlist.join() && toggleCareerWish(wishing, targets[0]).wishlist?.length === 2
  );
  const rate = (save: CareerSave) => {
    let hits = 0;
    let s: CareerSave = { ...save, gold: 1e6 };
    for (let i = 0; i < 200; i += 1) {
      s = refreshCareerMarket(s).save!;
      if (getCareerMarketOffers(s).some((o) => wishing.wishlist!.includes(o.cardId))) hits += 1;
    }
    return hits / 200;
  };
  const [withWish, without] = [rate(wishing), rate(base)];
  check('carta desejada aparece bem mais na vitrine', withWish > without + 0.2 && withWish < 0.75, `${withWish} contra ${without}`);
  const trips = Array.from({ length: 200 }, (_, i) => {
    const sent = sendCareerScout({ ...wishing, played: i });
    return sent.ok ? getCareerScoutPicks(reload({ ...sent.save, played: i + 3 })) : [];
  });
  const found = trips.filter((p) => p.some((c) => wishing.wishlist!.includes(c.id))).length / 200;
  check('olheiro procura as desejadas e traz sempre três cartas diferentes', found > 0.3 && found < 0.75 && trips.every((p) => new Set(p).size === 3), `${found}`);
  const sale = { ...base, wishlist: [shelf[2].cardId] };
  check('a lista avisa quando a carta está à venda', getCareerWishes(sale)[0].offer?.offerId === shelf[2].offerId);

  // Venda em lote e proteção
  const spare = getCareerCardPool('STANDARD').filter((c) => c.tierCap === 'COMMON' && c.type !== 'LAND' && !base.collection[c.id]);
  const rareSpare = getCareerCardPool('STANDARD').find((c) => c.tierCap === 'RARE' && c.type !== 'LAND' && !base.collection[c.id])!;
  const played = base.deck.entries.find((e) => cardOf(e.cardId).tierCap === 'COMMON' && cardOf(e.cardId).type !== 'LAND')!;
  const rich: CareerSave = {
    ...base,
    keep: [spare[1].id],
    wishlist: [spare[2].id],
    collection: { ...base.collection, [spare[0].id]: 4, [spare[1].id]: 4, [spare[2].id]: 4, [rareSpare.id]: 3, [played.cardId]: played.qty },
  };
  const cleared = sellCareerDuplicates(rich);
  const plan = getCareerDuplicateSale(rich);
  check(
    'vender repetidas deixa uma de cada e poupa raras, protegidas, desejadas e o deck',
    cleared.collection[spare[0].id] === 1 && cleared.collection[spare[1].id] === 4 && cleared.collection[spare[2].id] === 4 && cleared.collection[rareSpare.id] === 3 &&
      cleared.collection[played.cardId] === played.qty && cleared.gold === rich.gold + plan.gold && plan.gold > 0 && getCareerDuplicateSale(cleared).cards === 0
  );
  const guarded = reload(rich);
  check(
    'carta protegida não é vendida, trocada nem dada de presente',
    sellCareerCard(guarded, spare[1].id) === guarded && getCareerTrades(guarded).every((t) => !getCareerTradePayment(guarded, t).some((r) => r.card.id === spare[1].id)) &&
      sellCareerCard(toggleCareerKeep(guarded, spare[1].id), spare[1].id).gold > guarded.gold
  );

  // Poupança
  const finish = (gold: number) => {
    const played = Object.fromEntries(CAREER_SEASON_NPCS.slice(0, 10).map((n) => [n.id, false]));
    const last: CareerSave = { ...base, gold, season: { ...base.season!, results: played, startedOn: addCareerDays(getCareerToday(base), 1 - CAREER_SEASON_DAYS) } };
    return passDays(last, 1);
  };
  const bank = (s: CareerSave) => (s.inbox ?? []).filter((m) => m.from === 'Banco de Perim');
  const [saver, spender, whale] = [finish(1000), finish(0), finish(9000)];
  check(
    'poupança paga 20% no fim da temporada, com teto, e o piso de 1000 continua',
    bank(saver).length === 1 && bank(saver)[0].rewardGold === getCareerSavingsBonus(saver.gold) && bank(spender).length === 0 && spender.gold === 1000 && bank(whale)[0].rewardGold === 300,
    `${bank(saver)[0]?.rewardGold}`
  );

  // Conselhos
  const fresh = getCareerAdvice(careers[0]);
  check('carreira nova recebe três conselhos e um deles é jogar', fresh.length === 3 && new Set(fresh.map((a) => a.id)).size === 3 && fresh.some((a) => a.action.kind === 'EVENT'), fresh.map((a) => a.id).join());
  check('todo duelo sugerido abre de verdade', careers.every((s) => getCareerAdvice(s).every((a) => a.action.kind !== 'EVENT' || startCareerEvent(s, a.action.eventId, noon).ok)));
  const seated = startCareerEvent(base, base.events[0].id, noon).save!;
  check('partida aberta vem primeiro e não sugere outra', getCareerAdvice(seated)[0].action.kind === 'RESUME' && getCareerAdvice(seated).every((a) => a.action.kind !== 'EVENT'));
  const thin = getCareerAdvice({ ...base, deck: { ...base.deck, entries: base.deck.entries.slice(0, 3) } });
  check('deck incompleto vem antes de qualquer duelo', thin[0].id === 'deck' && thin.every((a) => a.action.kind !== 'EVENT'));
  const poor = getCareerAdvice({ ...base, gold: 0 });
  check('sem Gold, o quadro só sugere o que dá para pagar', poor.some((a) => a.action.kind === 'EVENT') && poor.every((a) => a.id !== 'buy' && a.id !== 'scout'));
  const due: CareerSave = {
    ...base,
    daily: { ...base.daily!, missions: base.daily!.missions.map((m) => ({ ...m, progress: m.target })) },
    weekly: { ...base.weekly!, goals: base.weekly!.goals.map((g) => ({ ...g, progress: g.target })) },
  };
  const all = collectCareerPrizes(due, noon);
  const owed = [...due.daily!.missions, ...due.weekly!.goals].reduce((n, g) => n + g.reward, 0);
  check(
    'coletar tudo paga tudo uma vez, com os bônus de quadro cheio',
    getCareerAdvice(due)[0].id === 'collect' && all.gold >= due.gold + owed && (all.freeBoosterCredits ?? 0) >= 3 && all.daily!.bonusClaimed === true && all.weekly!.bonusClaimed === true && collectCareerPrizes(all, noon) === all &&
      getCareerAdvice(all).every((a) => a.id !== 'collect')
  );
}

console.log('\n[18] Leilão de fim de semana');
{
  const friday = new Date('2027-01-10T15:00:00Z');
  const formats = ['STANDARD', 'PAUPER', 'COMMANDER', 'MODERN', 'LEGACY'] as const;
  const rich = (seed: number, formatId: (typeof formats)[number] = 'LEGACY', gold = 99_999): CareerSave => ({ ...createCareerSave({ formatId, basicDeckId: 'AGGRO', seed: seed * 7919, now: friday }), gold });
  const reload = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;
  const careers = formats.flatMap((f) => [1, 2, 3, 4, 5, 6].map((n) => rich(n, f)));

  check('abre no domingo com seis lotes, três deles de 10 a 50 boosters', careers.every((s) => {
    const packs = s.auction!.lots.filter((l) => l.setCode);
    return s.auction!.lots.length === 6 && packs.length === 3 && packs[0].qty === 10 && packs.every((l) => l.qty >= 10 && l.qty <= 50) && new Set(packs.map((l) => l.setCode)).size === 3;
  }));
  check('no Padrão, só edições do Padrão quando não há álbum em andamento', careers.filter((s) => s.formatId === 'STANDARD').every((s) => s.auction!.lots.every((l) => !l.setCode || isStandardSet(l.setCode))));
  const started = rich(3, 'MODERN');
  const page = refreshCareerWeek({ ...started, auction: undefined, album: { mh2: Array.from({ length: 60 }, (_, i) => `x${i}`) } }, friday);
  check('um dos lotes completa a página do álbum que está mais adiantada', page.auction!.lots.some((l) => l.setCode === 'mh2'));
  check('fecha na segunda e some nos outros dias', refreshCareerWeek(careers[0], new Date('2027-01-11T15:00:00Z')).auction === undefined && createCareerSave({ formatId: 'LEGACY', basicDeckId: 'AGGRO', seed: 5, now: new Date('2027-01-06T15:00:00Z') }).auction === undefined);

  // Os rivais não olham para o jogador
  const limits = (s: CareerSave) => JSON.stringify(getAuctionLot(openAuctionLot(s))!.bidders);
  check('limite dos rivais não depende do Gold nem da coleção do jogador', careers.every((s) => limits(s) === limits({ ...s, gold: 0, collection: {}, wins: 90, league: 5 })));

  /** Plays the whole weekend paying up to a share of the shop price. */
  const play = (start: CareerSave, share: number) => {
    let s = start;
    let fair = true;
    const won: Array<{ kind: string; qty: number; ratio: number }> = [];
    const lost: number[] = [];
    while (getAuctionLot(s)) {
      const { id } = getAuctionLot(s)!;
      s = reload(openAuctionLot(s));
      for (let guard = 0; guard < 300; guard += 1) {
        const lot = s.auction!.lots.find((l) => l.id === id)!;
        if (lot.status === 'DONE') break;
        const next = getAuctionNextBid(lot);
        const goldBefore = s.gold;
        const res = next <= getAuctionShopPrice(lot) * share ? bidAuction(s, next) : null;
        s = res?.ok ? res.save : leaveAuctionLot(s);
        const after = s.auction!.lots.find((l) => l.id === id)!;
        if (after.status !== 'DONE') fair &&= s.gold === goldBefore;
        else if (after.leader === AUCTION_PLAYER) fair &&= s.gold === goldBefore - after.price;
        else fair &&= s.gold === goldBefore;
      }
      const lot = s.auction!.lots.find((l) => l.id === id)!;
      const limitOf = new Map(lot.bidders.map((b) => [b.id, b.limit]));
      fair &&= lot.status === 'DONE' && lot.log.every((b, i) => (b.who === AUCTION_PLAYER || b.amount <= limitOf.get(b.who)!) && (i === 0 || b.amount > lot.log[i - 1].amount));
      fair &&= lot.bidders.every((b) => b.limit <= b.purse);
      // Whoever wins had to beat every other limit.
      fair &&= !lot.leader || lot.bidders.every((b) => b.id === lot.leader || b.limit < getAuctionNextBid(lot));
      const ratio = lot.price / getAuctionShopPrice(lot);
      if (lot.leader === AUCTION_PLAYER) won.push({ kind: lot.setCode ? 'pack' : 'card', qty: lot.qty, ratio });
      else if (lot.setCode) lost.push(ratio);
    }
    return { save: s, won, lost, fair };
  };
  const eager = careers.map((s) => play(s, 2));
  const modest = careers.map((s) => play(s, 0.5));
  check('ninguém passa do próprio limite, e só quem vence paga, uma vez', [...eager, ...modest].every((r) => r.fair));
  check('quem cobre tudo leva todos os lotes', eager.every((r) => r.won.length === 6 && r.won.length === r.save.auction!.lots.length));
  const packs = eager.flatMap((r) => r.won.filter((w) => w.kind === 'pack').map((w) => w.ratio));
  const avg = packs.reduce((n, r) => n + r, 0) / packs.length;
  const half = modest.flatMap((r) => r.won.filter((w) => w.kind === 'pack')).length / (careers.length * 3);
  console.log(`    boosters saem por ${Math.round(avg * 100)}% da loja (de ${Math.round(Math.min(...packs) * 100)} a ${Math.round(Math.max(...packs) * 100)}%); parando na metade do preço, ganha ${Math.round(half * 100)}% dos lotes`);
  check('comprar no lote sai mais barato que na loja, e a disputa existe', packs.every((r) => r < 0.72) && avg > 0.42 && half > 0.2 && half < 0.8);
  check('os boosters e as cartas ganhos entram na conta', eager.every((r) => {
    const lots = r.save.auction!.lots;
    return lots.every((l) => (l.setCode ? r.save.editionBoosterCredits![l.setCode] === l.qty : r.save.collection[l.cardId!] >= 1)) && r.save.gold === 99_999 - lots.reduce((n, l) => n + l.price, 0);
  }));
  check('rival que compra fica com menos Gold para os próximos lotes', modest.every((r, i) => {
    const spent = r.save.auction!.lots.filter((l) => l.leader && l.leader !== AUCTION_PLAYER).reduce((n, l) => n + l.price, 0);
    const sum = (a: CareerSave) => Object.values(a.auction!.purses).reduce((n, g) => n + g, 0);
    return sum(careers[i]) - sum(r.save) === spent;
  }));

  // Vender o que sai do lote nunca paga o lote
  const resale = { COMMON: 1, UNCOMMON: 3, RARE: 12, MYTHIC: 30 };
  const losing = careers.every((s) => s.auction!.lots.filter((l) => l.setCode).every((l) => {
    const profile = getEditionBoosterProfile(getCareerEdition(l.setCode!)!);
    const rare = resale.RARE + (resale.MYTHIC - resale.RARE) * profile.mythicChance;
    const any = 0.58 * resale.COMMON + 0.28 * resale.UNCOMMON + 0.14 * rare;
    const worth = profile.slots.reduce((n, { slot, count }) => n + count * (slot === 'COMMON' ? 1 : slot === 'UNCOMMON' ? 3 : slot === 'RARE' ? rare : any), 0);
    return worth * l.qty < l.start;
  }));
  check('vender as cartas nunca paga o lance mínimo', losing);

  const poor = openAuctionLot(rich(2, 'LEGACY', 0));
  check('sem Gold não dá para dar lance, e o save fica igual', !bidAuction(poor, getAuctionNextBid(getAuctionLot(poor)!)).ok && bidAuction(poor, 1).save === poor && openAuctionLot(poor) === poor);
  const live = openAuctionLot(careers[4]);
  check('recarregar no meio do lote não muda nada', JSON.stringify(reload(refreshCareerWeek(reload(live), friday)).auction) === JSON.stringify(live.auction));
  const cardLot = getAuctionLot(live)!;
  check('carta com todas as cópias não aceita lance', Boolean(cardLot.cardId) && !bidAuction({ ...live, collection: { ...live.collection, [cardLot.cardId!]: 4 } }, getAuctionNextBid(cardLot)).ok);
  check('save estragado perde só o leilão', normalizeCareerSave({ ...live, auction: { key: 'x', purses: {}, lots: [{ id: 1 }] } })?.auction === undefined);
}

console.log('\n[19] Calendário da carreira e total do álbum');
{
  const start = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 31, now: new Date('2027-01-07T15:00:00Z') });
  const reload = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;
  const go = (s: CareerSave, day: string) => {
    const res = skipCareerTo(s, day);
    if (!res.ok) throw new Error(res.error);
    return res.save;
  };
  check('o relógio de verdade não mexe na data da carreira', getCareerToday(refreshCareerWeek(reload(start))) === '2027-01-07');
  const saturday = go(start, '2027-01-09');
  check('pular para o sábado abre o torneio, com missões e oferta novas', Boolean(saturday.weekend) && !saturday.auction && saturday.daily!.dayKey === '2027-01-09' && saturday.market!.daily?.key === '2027-01-09');
  const sunday = go(saturday, '2027-01-10');
  check('ir ao leilão de domingo fecha o torneio de sábado', !sunday.weekend && sunday.auction?.lots.length === 6 && getCareerSkipLosses(saturday, '2027-01-10').some((l) => /torneio de hoje/.test(l)));
  check('não dá para voltar nem ficar no mesmo dia', !skipCareerTo(sunday, '2027-01-09').ok && !skipCareerTo(sunday, '2027-01-10').ok && skipCareerTo(sunday, '2027-01-09').save === sunday && getCareerToday(refreshCareerWeek(sunday, new Date('2027-01-05T15:00:00Z'))) === '2027-01-10');
  check('limite de 31 dias por vez', !skipCareerTo(start, addCareerDays('2027-01-07', 32)).ok && skipCareerTo(start, addCareerDays('2027-01-07', 31)).ok);
  const seated = startCareerEvent(saturday, saturday.events.find((e) => e.type === 'SHOP_TABLE')!.id).save!;
  check('com duelo aberto o dia não passa', !skipCareerTo(seated, '2027-01-10').ok);
  const won = resolveCareerMatch(seated, { won: true, turns: 9 }).save;
  check('duelo muda o período, e o novo dia começa de manhã', getCareerClock(won).period === 'AFTERNOON' && getCareerClock(go(won, '2027-01-10')).period === 'MORNING');
  const done: CareerSave = { ...won, daily: { ...won.daily!, missions: won.daily!.missions.map((m) => ({ ...m, progress: m.target, claimed: false })) } };
  const paid = go(done, '2027-01-10');
  check('prêmio ganho e não coletado entra antes de virar o dia', paid.gold >= done.gold + done.daily!.missions.reduce((n, m) => n + m.reward, 0) && !getCareerSkipLosses(done, '2027-01-10').some((l) => /miss/.test(l)));
  const half: CareerSave = { ...saturday, weekend: { ...saturday.weekend!, entered: true, wins: 3 } };
  check('torneio pela metade paga pelas vitórias ao pular', go(half, '2027-01-10').inbox!.some((m) => m.from === 'Torneio de sábado' && (m.rewardGold ?? 0) > 0));
  const far = getCareerSkipLosses(start, '2027-01-19');
  check('a lista do que se perde conta torneios e leilões no caminho', far.includes('O torneio de sábado') === false && far.includes('2 torneios de sábado') && far.includes('2 leilões de domingo') && far.some((l) => /da semana/.test(l)), far.join('; '));
  check('pular dias sem jogar não rende Gold nem booster', (() => {
    let s = go(start, '2027-01-08');
    for (let i = 0; i < 60; i += 1) s = go(s, addCareerDays(getCareerToday(s), 1));
    const prizes = (s.inbox ?? []).filter((m) => m.rewardGold || m.rewardBoosters);
    return s.gold === start.gold && (s.freeBoosterCredits ?? 0) === (start.freeBoosterCredits ?? 0) && prizes.length === 0;
  })());
  check('conversar não se repete só por pular o dia', (() => {
    const talked = talkToCareerCast(start, CAREER_CAST[0].id);
    const later = go(talked, '2027-01-08');
    return talkToCareerCast(later, CAREER_CAST[0].id) === later;
  })());
  const friday = go(start, '2027-01-08');
  const xpOf = (s: CareerSave) => resolveCareerMatch(startCareerEvent(s, s.events.find((e) => e.type === 'SHOP_TABLE')!.id).save!, { won: true, turns: 9 }).xpGained!;
  check('sexta de treino dá o dobro de XP', xpOf(friday) === 2 * xpOf(start));
  const fair = getCareerDailyDeal(go(start, '2027-01-13'))!;
  check('quarta de feira: oferta do dia pela metade', fair.price === Math.round(fair.fullPrice! * 0.5) && fair.price > getRecycleGoldForCard(fair.cardId));
  check('todo sábado e domingo têm evento, e a semana começa na segunda', ['2027-01-09', '2027-01-10', '2027-01-11'].map((d) => getCareerDayEvents(d)[0].kind).join() === 'TOURNAMENT,AUCTION,WEEK');
  const old = JSON.parse(JSON.stringify(start));
  delete old.today;
  check('carreira antiga começa na data de hoje', getCareerToday(refreshCareerWeek(normalizeCareerSave(old)!)) === getCareerDayKey(new Date()) && normalizeCareerSave({ ...old, today: '2027-02-31' })!.today === undefined);

  // Álbum
  const editions = SETS_INDEX.filter((e) => isCareerBoosterEdition(e));
  const strange = editions.filter((e) => MTG_FORMATS.some((f) => !(getAlbumTotal(e.code, f.id) > 0 && getAlbumTotal(e.code, f.id) <= e.cardCount)));
  check('toda edição tem total no álbum, nunca maior que a impressa', strange.length === 0, strange.map((e) => e.code).join());
  // With fewer cards than a pack holds, the booster repeats what the edition has (cardIntake.test.ts).
  const small = editions.filter((e) => MTG_FORMATS.some((f) => getAlbumTotal(e.code, f.id) < 15)).map((e) => e.code);
  check('só duas edições pequenas têm menos cartas completas que um booster', small.every((c) => ['big', 'mat'].includes(c)), small.join());
  const total = getAlbumTotal('woe', 'STANDARD');
  check('Eldraine conta só o que sai no booster', total > 150 && total < 276, String(total));
  const complete: CareerSave = { ...start, album: { woe: Array.from({ length: total }, (_, i) => `c${i}`) } };
  const prize = getAlbumMilestones('woe', 'STANDARD').at(-1)!;
  const once = claimCareerAlbum(complete, 'woe');
  check('completar a edição paga o prêmio grande uma vez', prize.full === true && prize.cards === total && once.gold - complete.gold >= total && claimCareerAlbum(reload(once), 'woe').gold === once.gold);
  check('os degraus do álbum cabem em cada edição', editions.every((e) => MTG_FORMATS.every((f) => getAlbumMilestones(e.code, f.id).every((m, i, all) => m.cards <= getAlbumTotal(e.code, f.id) && (i === 0 || m.cards > all[i - 1].cards)))));
}

console.log('\n[20] Duelos contra outros jogadores');
{
  const start = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 41, now: new Date('2027-01-07T15:00:00Z') });
  const real = new Date('2026-12-29T15:00:00Z');
  const game = (n: number, won = true, over = {}) => ({ matchId: `m${n}`, won, turns: 9, rivalName: 'Bia', myPower: 60, theirPower: 60, ...over });
  const reload = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;
  const first = settleCareerPvp(start, game(1), real)!;
  check('vitória paga Gold, XP e o booster do dia, fora da tabela', first.save.gold >= start.gold + getCareerPvpGold(start) && first.save.xp! > (start.xp ?? 0) && getCareerSeasonView(first.save).wins === 0 && first.booster && first.left === CAREER_PVP_DAILY - 1);
  check('o mesmo duelo não paga duas vezes, nem depois de recarregar', settleCareerPvp(reload(first.save), game(1), real) === null);
  const second = settleCareerPvp(reload(first.save), game(2, false), real)!;
  check('derrota paga pouco e conta como jogada', second.save.gold === first.save.gold + CAREER_PVP_LOSS_GOLD && second.save.losses === 1 && !second.booster);
  check('desistir no começo não paga', settleCareerPvp(first.save, game(3, false, { turns: 1 }), real)!.save.gold === first.save.gold);
  const third = settleCareerPvp(second.save, game(4), real)!;
  check('segunda vitória do dia não dá outro booster', !third.booster && third.left === 0);
  const friendly = settleCareerPvp(third.save, game(5), real)!;
  const { pvp: a, ...before } = third.save;
  const { pvp: b, ...after } = friendly.save;
  check('acabado o limite, só o placar muda', !friendly.paid && JSON.stringify(before) === JSON.stringify(after) && b!.wins === a!.wins + 1);
  const skipped = skipCareerTo(third.save, addCareerDays(getCareerToday(third.save), 5)).save;
  check('pular dias da carreira não devolve os duelos valendo', getCareerPvp(skipped, real).left === 0 && getCareerPvp(skipped, new Date('2026-12-28T15:00:00Z')).left === 0);
  check('no outro dia real eles voltam', getCareerPvp(skipped, new Date('2026-12-30T15:00:00Z')).left === CAREER_PVP_DAILY && getCareerPvp(skipped, new Date('2026-12-30T15:00:00Z')).booster);
  check('ganhar de deck mais forte paga mais, com teto', getCareerPvpGold(start, 60, 70) > getCareerPvpGold(start, 60, 60) && getCareerPvpGold(start, 60, 40) === getCareerPvpGold(start) && getCareerPvpGold(start, 0, 100) === Math.round(getCareerPvpGold(start) * 1.5));
  const seated = startCareerEvent(start, start.events.find((e) => e.type === 'SHOP_TABLE')!.id).save!;
  check('duelo pendente contra o computador continua esperando', settleCareerPvp(seated, game(6), real)!.save.pendingMatch?.eventId === seated.pendingMatch!.eventId);
  check('duelo contra jogador não dá troféu nem mexe no rival', first.save.trophies.length === 0 && (first.save.nemesis?.wins ?? 0) === 0);
  check('save estragado perde só o placar', normalizeCareerSave({ ...first.save, pvp: { day: 'ontem' } as never })!.pvp === undefined);
  const entry = getCareerPvpEntry(start) as { deckCardIds: string[]; formatId: string };
  check('o deck enviado é o da carreira inteiro', entry.formatId === 'STANDARD' && entry.deckCardIds.length === start.deck.entries.reduce((n, e) => n + e.qty, 0));
}

console.log('\n[21] Tabela da temporada, decks e edições por formato');
{
  const start = createCareerSave({ formatId: 'STANDARD', basicDeckId: 'MIDRANGE', seed: 2027, now: new Date('2027-01-04T15:00:00Z') });
  const reload = (s: CareerSave) => normalizeCareerSave(JSON.parse(JSON.stringify(s)))!;
  const seasons = [1, 2, 3];
  const deckOf = (id: string, n: number) => getCareerSeasonDeck(id, n)!;
  check('20 adversários com 20 decks diferentes em cada temporada', CAREER_SEASON_NPCS.length === 20 && seasons.every((n) => new Set(CAREER_SEASON_NPCS.map((p) => deckOf(p.id, n).id)).size === 20));
  check('ninguém repete deck nem estilo entre as três temporadas', CAREER_SEASON_NPCS.every((p) => new Set(seasons.map((n) => deckOf(p.id, n).style)).size === 3), CAREER_SEASON_NPCS.filter((p) => new Set(seasons.map((n) => deckOf(p.id, n).style)).size < 3).map((p) => p.name).join(', '));
  check('moradores têm o mesmo nome na cidade e na tabela', CAREER_CAST.every((c) => CAREER_SEASON_NPCS.some((p) => p.id === c.id && p.name === c.name)), CAREER_CAST.filter((c) => !CAREER_SEASON_NPCS.some((p) => p.id === c.id && p.name === c.name)).map((c) => c.name).join());

  const rounds = getCareerSeasonView(start).duels;
  check('o jogador enfrenta cada um uma vez, uma rodada por vez', new Set(rounds.map((d) => d.npcId)).size === CAREER_SEASON_DUELS && new Set(rounds.map((d) => d.round)).size === CAREER_SEASON_DUELS && rounds.every((d) => d.round < CAREER_SEASON_ROUNDS));
  const lastDay = addCareerDays(getCareerSeasonEnd(getCareerSeason(start)), -1);
  check('todo duelo abre dentro dos 50 dias', rounds.every((d) => d.date >= getCareerToday(start) && d.date <= lastDay));
  const mid = passDays(start, 20);
  const half = getCareerSeasonView(mid);
  const pairs = new Set(half.results.map((r) => [r.winner, r.loser].sort().join()));
  const perRound = new Map<number, string[]>();
  for (const r of half.results) perRound.set(r.round, [...(perRound.get(r.round) ?? []), r.winner, r.loser]);
  check('os adversários duelam entre si sem o jogador, e ninguém joga duas vezes na rodada', half.results.length > 50 && pairs.size === half.results.length && [...perRound.values()].every((ids) => new Set(ids).size === ids.length));
  check('vitórias e derrotas da tabela fecham', half.standings.reduce((n, s) => n + s.wins, 0) === half.results.length && half.standings.reduce((n, s) => n + s.losses, 0) === half.results.length);
  const again = getCareerSeasonView(reload(mid)).results;
  check('resultados não mudam ao recarregar', JSON.stringify(again) === JSON.stringify(half.results));
  const later = getCareerSeasonView(passDays(mid, 10)).results;
  check('resultado antigo continua igual com o passar dos dias', later.length > half.results.length && half.results.every((r) => later.some((l) => JSON.stringify(l) === JSON.stringify(r))));

  // The player's duel
  const first = rounds[0];
  const ahead = rounds[rounds.length - 1];
  const open = passDays(start, 1 + Math.round((Date.parse(first.date) - Date.parse(getCareerToday(start))) / 86_400_000));
  check('duelo futuro não abre antes da data', !startCareerEvent(open, getCareerRoundEventId(open, ahead.npcId)).ok);
  const seated = startCareerEvent(open, getCareerRoundEventId(open, first.npcId));
  check('na mesa senta quem a tabela diz, com o deck da temporada, sem taxa', seated.ok && seated.pendingMatch?.opponent?.id === first.npcId && seated.save!.gold === open.gold, seated.error);
  const won = resolveCareerMatch(reload(seated.save!), { won: true, turns: 8, life: 9 });
  const table = getCareerSeasonView(won.save);
  check('vencer vale 3 pontos e a derrota aparece no adversário', table.standings.find((s) => s.isPlayer)!.points === 3 && table.results.some((r) => r.loser === first.npcId && r.winner === 'YOU') && won.round !== undefined && won.round.after === table.place);
  check('o mesmo duelo não pode ser jogado de novo', !startCareerEvent(won.save, getCareerRoundEventId(won.save, first.npcId)).ok);
  check('o calendário mostra a rodada e avisa o que se perde', getCareerDayEvents(first.date, start)[0]?.kind === 'ROUND' && getCareerSkipLosses({ ...start, today: lastDay }, addCareerDays(lastDay, 1)).some((l) => l.includes('20 duelos da temporada')));

  // Three seasons in a row
  let run = start;
  const faced: string[][] = [];
  for (const n of seasons) {
    faced.push(getCareerSeasonView(run).duels.map((d) => d.deck.id));
    run = playSeason(run, (i) => i % 2 === 0);
    run = passDays(run, 3);
    check(`temporada ${n} fecha com 10 vitórias e 10 derrotas`, run.recaps?.[0].index === n && run.recaps[0].wins === 10 && run.recaps[0].losses === 10 && run.season!.index === n + 1);
  }
  check('o mesmo adversário traz outro deck na temporada seguinte', CAREER_SEASON_NPCS.every((p) => deckOf(p.id, 1).id !== deckOf(p.id, 2).id && deckOf(p.id, 2).id !== deckOf(p.id, 3).id && deckOf(p.id, 4).id === deckOf(p.id, 1).id));
  check('a primeira liga não rebaixa e quem fica em 4º sobe', CAREER_PROMOTED === 4 && (run.league ?? 0) >= 0);
  const odds = CAREER_SEASON_NPCS.flatMap((a) => CAREER_SEASON_NPCS.filter((b) => a !== b).map((b) => getCareerDuelOdds(a.id, b.id, 1, 9)));
  const idle = passDays({ ...start, gold: 5000 }, CAREER_SEASON_DAYS);
  const broke = passDays({ ...start, gold: 3 }, CAREER_SEASON_DAYS);
  check('quem pula a temporada não recebe prêmio, rendimento, Gold inicial nem patrocínio', idle.gold === 5000 && broke.gold === 3 && !(idle.inbox ?? []).some((m) => m.rewardGold || m.rewardBoosters) && idle.recaps?.[0].absent === true && !canSignCareerSponsor(idle));
  check('ninguém ganha nem perde sempre', Math.min(...odds) > 0.05 && Math.max(...odds) < 0.95, `${Math.min(...odds).toFixed(2)} a ${Math.max(...odds).toFixed(2)}`);
  const winners = new Set(Array.from({ length: 40 }, (_, seed) => getCareerSeasonView({ ...start, rngSeed: seed * 7919 + 1 }, true).standings[0].name));
  check('o campeão muda de carreira para carreira', winners.size >= 5, [...winners].join(', '));

  // Editions
  const formats = MTG_FORMATS.map((f) => f.id);
  const sizes = formats.map((f) => `${f} ${getCareerEditions(f).length}`).join(', ');
  check('o Padrão vende só as edições do Padrão', getCareerEditions('STANDARD').length >= 10 && getCareerEditions('STANDARD').every((s) => isStandardSet(s.code)), sizes);
  check('cada formato tem edições, e Alpha não entra no Moderno', formats.every((f) => getCareerEditions(f).length >= 10) && !isCareerEditionAllowed('lea', 'MODERN') && isCareerEditionAllowed('lea', 'LEGACY'), sizes);
  check(
    'ofertas da semana só trazem edições do formato',
    formats.every((formatId) => [3, 77, 901].every((seed) => getCareerBoosterOffers(createCareerSave({ formatId, basicDeckId: 'AGGRO', seed })).every((o) => isCareerEditionAllowed(o.setCode, formatId))))
  );
  check('booster de edição proibida não é vendido, nem com Gold sobrando', getCareerBoosterPayment({ ...start, gold: 99_999 }, 'lea') === null && getCareerBoosterPayment({ ...start, gold: 99_999 }, getCareerEditions('STANDARD')[0].code) !== null);
  const kept = refreshCareerWeek({ ...start, editionBoosterCredits: { atq: 3 } });
  check('boosters guardados de edição proibida viram boosters à escolha', (kept.freeBoosterCredits ?? 0) === (start.freeBoosterCredits ?? 0) + 3 && !kept.editionBoosterCredits?.atq);
}

// 22. Decks: iniciais e dos 20 adversários
console.log('\n[22] Decks iniciais e dos adversários');
{
  const BASIC: Record<string, 'W' | 'U' | 'B' | 'R' | 'G'> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
  const bad: string[] = [];
  for (const formatId of FORMATS) {
    for (const basicDeckId of ['AGGRO', 'MIDRANGE', 'CONTROL'] as const) {
      const { deck } = createCareerSave({ formatId, basicDeckId, seed: 5 });
      const ids = deck.entries.flatMap((e) => Array<string>(e.qty).fill(e.cardId));
      if (!validateDeckForFormat(deck.entries, formatId).legal) bad.push(`${formatId} ${basicDeckId}: fora das regras`);
      const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
      const lands = { ...pips };
      for (const cardId of ids) {
        const card = CARDS_BY_ID.get(cardId)!;
        if (BASIC[card.name]) lands[BASIC[card.name]] += 1;
        else for (const c of (card.manaCost ?? '').match(/[WUBRG]/g) ?? []) pips[c as keyof typeof pips] += 1;
      }
      const total = Object.values(pips).reduce((a, b) => a + b, 0);
      const land = Object.values(lands).reduce((a, b) => a + b, 0);
      if (land / ids.length > 0.42) bad.push(`${formatId} ${basicDeckId}: ${land} terrenos em ${ids.length}`);
      for (const c of Object.keys(pips) as Array<keyof typeof pips>) {
        if (pips[c] / total >= 0.15 && lands[c] / land < 0.2) bad.push(`${formatId} ${basicDeckId}: ${lands[c]} terrenos ${c} para ${pips[c]} símbolos`);
      }
    }
  }
  check('os 15 decks iniciais são legais e têm terrenos para cada cor', bad.length === 0, bad.join('; '));

  const wrong: string[] = [];
  const power: number[] = [];
  for (const formatId of FORMATS) {
    const start = createCareerSave({ formatId, basicDeckId: 'MIDRANGE', seed: 5, now: new Date('2027-01-04T15:00:00Z') });
    const last = { ...start, today: addCareerDays(start.season!.startedOn, 48) };
    for (const index of [1, 2, 3]) {
      const save = { ...last, season: { ...last.season!, index } };
      const lists = new Set<string>();
      const leaders = new Set<string>();
      for (const { npcId, deck } of getCareerSeasonView(save).duels) {
        const foe = startCareerEvent(save, getCareerRoundEventId(save, npcId)).pendingMatch!.opponent!;
        const { deckCardIds, commanderCardId } = buildLegalNpcDeckForFormat(buildCareerOpponentDeck(foe, formatId), formatId, foe.commander);
        if (formatId === 'COMMANDER') {
          if (!foe.commander || commanderCardId !== foe.commander) wrong.push(`${index} ${deck.name}: comandante ${commanderCardId} no lugar de ${foe.commander}`);
          else if ([...CARDS_BY_ID.get(foe.commander)!.colors].sort().join() !== [...deck.colors].sort().join()) wrong.push(`${index} ${deck.name}: comandante de outra cor`);
          leaders.add(commanderCardId ?? '');
        }
        const qty = new Map<string, number>();
        for (const id of deckCardIds) qty.set(id, (qty.get(id) ?? 0) + 1);
        const entries = [...qty].map(([cardId, n]) => ({ cardId, qty: n }));
        if (!validateDeckForFormat(entries, formatId).legal) wrong.push(`${formatId} ${index} ${deck.name}: ${deckCardIds.length}`);
        const colors = deckCardIds.flatMap((id) => (CARDS_BY_ID.get(id)!.type === 'LAND' ? [] : CARDS_BY_ID.get(id)!.colors)).filter((c) => c !== 'C');
        if (colors.some((c) => !(deck.colors as string[]).includes(c))) wrong.push(`${formatId} ${index} ${deck.name}: cor estranha`);
        lists.add([...deckCardIds].sort().join());
        power.push(rateCareerOpponent(foe, formatId).overall);
      }
      if (formatId === 'COMMANDER' && leaders.size < 20) wrong.push(`temporada ${index}: ${leaders.size} comandantes`);
      if (lists.size < 20) wrong.push(`${formatId} ${index}: ${lists.size} listas`);
    }
  }
  check('os 300 decks de adversários são legais, nas cores certas e diferentes entre si, com 20 comandantes por temporada', wrong.length === 0, wrong.slice(0, 6).join('; '));
  console.log(`    força dos adversários: ${Math.min(...power)} a ${Math.max(...power)}`);
}

if (failures > 0) {
  console.error(`\n${failures} verificação(ões) falharam.`);
  process.exit(1);
}
console.log('\n=== TODOS OS TESTES DO MODO CARREIRA PASSARAM ===');
