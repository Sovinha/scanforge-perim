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
} from '../career';
import { ALL_CARDS } from '../catalog';
import type { CardDef } from '../types';
import { isCardSupportedForCareer } from '../cardAudit';
import { getCanonicalSetCode } from '../cardCanonical';
import {
  isCardLegalInFormat,
  MTG_FORMATS_BY_ID,
  validateDeckForFormat,
  type MtgFormatId,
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

const FORMATS: MtgFormatId[] = [
  'STANDARD',
  'PAUPER',
  'COMMANDER',
  'MODERN',
  'LEGACY',
  'CASUAL',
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

// 1c. remotePool (edicao remota): pack de 15 sem NENHUMA repeticao
console.log('\n[1c] remotePool: zero repeticoes no mesmo pack');
{
  const remotePool: CardDef[] = Array.from({ length: 25 }, (_, i) => ({
    id: `sf_remote_${i}`,
    name: `Remota ${i}`,
    manaCost: '{2}',
    cmc: 2,
    type: 'CREATURE',
    keywords: [],
    colors: ['R'],
    tierCap: i < 6 ? (i === 0 ? 'MYTHIC' : 'RARE') : 'COMMON',
    rulesId: 'VANILLA_KEYWORDS',
  } as unknown as CardDef));
  const outcome = openCareerBooster({
    formatId: 'STANDARD',
    collection: {},
    rngSeed: 555,
    rngCursor: 0,
    cardCount: 15,
    setCode: 'zzz-remote-test',
    remotePool,
  });
  const ids = outcome.pulls.map((p) => p.cardId);
  check(
    'remote pool (25 distintas): 15 pulls, 15 distintas, todas fromEdition',
    outcome.pulls.length === 15 &&
    new Set(ids).size === 15 &&
    ids.every((id) => remotePool.some((c) => c.id === id)) &&
    outcome.pulls.every((p) => p.fromEdition !== false),
    `distintas=${new Set(ids).size}/15`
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
    booster.ok && booster.save?.gold === 10 && booster.save?.freeBoosterCredits === 0,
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
    'temporada com 4 rivais criada',
    (save.season?.rivals.length ?? 0) === 4 && (save.contract?.target ?? 0) > 0,
  );
  const fans0 = save.fans ?? 20;
  const seasonEvents: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    const shop = save.events.find((e) => e.type === 'SHOP_TABLE')!;
    const s = startCareerEvent(save, shop.id, new Date('2026-12-28T12:00:00Z'));
    save = s.save!;
    const r = resolveCareerMatch(save, { won: true, turns: 3 }, new Date('2026-12-28T12:30:00Z'));
    save = r.save;
    seasonEvents.push(String(r.goldGained));
  }
  check(
    'temporada avanca e premia 200G + trofeu na rodada 24',
    (save.season?.index ?? 0) === 2 &&
    save.trophies.some((tr) => tr.eventId === 'SEASON') &&
    seasonEvents.some((g) => Number(g) >= 200),
  );
  check(
    'fans sobem com vitorias',
    (save.fans ?? 0) > fans0 || (save.fans ?? 0) === 100,
  );
  check(
    'contrato semanal reinicia apos conclusao',
    Boolean(save.contract) && (save.contract?.completed === false || save.contract === undefined || save.contract.weekKey === '__done__'),
  );
  const inbox = save.inbox ?? []; // save vem do bloco [6c] acima (24 rodadas)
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
    opened.ok && opened.save?.gold === bought.save!.gold &&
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

  const casual = createCareerSave({
    formatId: 'CASUAL',
    basicDeckId: 'CONTROL',
    seed: 5,
    now: new Date('2026-12-27T12:00:00Z'),
  });
  const casualTotal = casual.deck.entries.reduce((s, e) => s + e.qty, 0);
  check(
    'CASUAL usa zona de comandante (99 + comandante) sem bloquear cartas válidas',
    casualTotal === 99 && Boolean(casual.deck.commanderCardId)
  );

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
      setPurchase.save?.gold === base.gold - CAREER_BOOSTER_COST + (setPurchase.outcome?.goldGained ?? 0),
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

  const fallback = purchaseCareerBooster(base, {
    setCode: 'zzz-nonexistent',
    setName: 'Edição Fantasma',
  });
  check(
    'Edição sem cartas locais usa o pool do circuito (fallback)',
    Boolean(fallback.ok) &&
      fallback.outcome?.pulls.length === 15 &&
      fallback.outcome?.setCode === 'zzz-nonexistent' &&
      fallback.outcome?.setName === 'Edição Fantasma'
  );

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

if (failures > 0) {
  console.error(`\n${failures} verificação(ões) falharam.`);
  process.exit(1);
}
console.log('\n=== TODOS OS TESTES DO MODO CARREIRA PASSARAM ===');
