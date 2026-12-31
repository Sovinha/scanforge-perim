import assert from 'node:assert/strict';
import { buildCareerTableDeck } from '../career/careerTableDeck';
import { readDeckBracket } from '../commanderBrackets';
import { validateDeckForFormat, type MtgFormatId } from '../formats';
import {
  CAREER_TOUR_CUT,
  CAREER_TOUR_STAGES,
  claimCareerEmailReward,
  createCareerSave,
  createCareerTour,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerTour,
  getCareerTourEvent,
  getCareerTourPrize,
  getCareerTourStandings,
  getCareerTourView,
  normalizeCareerSave,
  quitCareerTour,
  rateCareerOpponent,
  resolveCareerMatch,
  startCareerEvent,
  type CareerSave,
  type CareerTour,
} from '../career';

const now = new Date('2027-01-04T15:00:00Z');
const base: CareerSave = { ...createCareerSave({ formatId: 'STANDARD', basicDeckId: 'AGGRO', seed: 77, now }), gold: 9000 };
const play = (save: CareerSave, won: boolean) => {
  const started = startCareerEvent(save, getCareerTourEvent(save).id, now);
  assert.ok(started.ok, started.error);
  return { pending: started.save!.pendingMatch!, started: started.save!, ...resolveCareerMatch(started.save!, { won, turns: 9, life: 10 }, now) };
};
const at = (tour: Partial<CareerTour>, save = base): CareerSave => ({ ...save, tour: { ...createCareerTour(), ...tour } });
const ok = (name: string) => console.log(`  ✔ ${name}`);

{
  assert.deepEqual(CAREER_TOUR_STAGES.map((s) => s.short), ['Bairro', 'Cidade', 'Regional', 'Nacional', 'Mundial']);
  for (const [i, s] of CAREER_TOUR_STAGES.entries()) {
    assert.equal(s.field.length % 2, 1, 'com o jogador, o número de participantes é par');
    for (const turn of [0, 1]) assert.equal(new Set(s.field.map((r) => r[1][turn])).size, s.field.length, `${s.short}: deck repetido`);
    const before = CAREER_TOUR_STAGES[i - 1];
    if (!before) continue;
    assert.ok(s.fee > before.fee && s.win > before.win && s.levels[0] >= before.levels[1] && s.floors[0] >= before.floors[0] && s.bonus > before.bonus && s.life > before.life && s.mythics >= before.mythics);
    s.prizes.forEach((p, k) => assert.ok(p.gold > before.prizes[k].gold && p.boosters > before.prizes[k].boosters));
    assert.ok(s.prizes[0].gold > s.prizes[1].gold && s.prizes[1].gold > s.prizes[2].gold);
  }
  const ids = CAREER_TOUR_STAGES.flatMap((s) => s.field.map((r) => r[0]));
  assert.equal(new Set(ids).size, ids.length);
  ok('cinco campeonatos, sem rival nem deck repetido, e tudo sobe a cada degrau');
}

{
  for (let stage = 0; stage < 5; stage += 1) {
    const { field } = CAREER_TOUR_STAGES[stage];
    for (let rounds = 0; rounds <= field.length; rounds += 1) {
      const table = getCareerTourStandings(at({ stage, results: Array(rounds).fill(false) }));
      assert.ok(table.every((s) => s.wins + s.losses === rounds && s.points === s.wins * 3));
      assert.equal(table.reduce((n, s) => n + s.wins, 0), (rounds * (field.length + 1)) / 2, 'cada rodada tem um vencedor por mesa');
      assert.deepEqual(table.map((s) => s.place), table.map((_, i) => i + 1));
    }
  }
  ok('todos jogam contra todos uma vez, com a tabela sempre fechando');
}

{
  const first = play(base, true);
  assert.equal(first.pending.entryCost, CAREER_TOUR_STAGES[0].fee);
  assert.equal(first.pending.rivalLife, undefined);
  const life = (tour: Partial<CareerTour>, save = base) => startCareerEvent(at(tour, save), getCareerTourEvent(at(tour, save)).id, now).save!.pendingMatch!.rivalLife;
  const nine = Array(9).fill(true);
  assert.deepEqual([life({ stage: 4 }), life({ stage: 4, results: nine }), life({ stage: 4, results: nine, semi: [true, true] })], [14, 16, 18], 'a vida extra sobe na semifinal e na final');
  assert.equal(life({ stage: 4 }, { ...createCareerSave({ formatId: 'COMMANDER', basicDeckId: 'AGGRO', seed: 77, now }), gold: 9000 }), 28);
  assert.equal(first.pending.type, 'TOUR');
  assert.equal(first.trophy, undefined, 'vencer uma rodada não é título');
  assert.deepEqual(getCareerTour(first.save).results, [true]);
  assert.equal(first.tour?.finished, undefined);
  assert.equal(play(first.save, true).pending.entryCost, 0, 'a inscrição é paga uma vez');
  const other = startCareerEvent(first.save, 'career-tour-0-3-0-R0', now);
  assert.equal(other.ok, false, 'não dá para pular degrau');
  assert.equal(startCareerEvent({ ...base, gold: 5 }, getCareerTourEvent(base).id, now).ok, false);
  ok('inscrição uma vez só, uma rodada por duelo, sem pular degrau');
}

const champions: number[] = [];
{
  let save = base;
  let duels = 0;
  for (let stage = 0; stage < 5; stage += 1) {
    const { field } = CAREER_TOUR_STAGES[stage];
    let last;
    for (let i = 0; i < field.length + 4; i += 1) {
      assert.equal(getCareerTour(save).stage, stage);
      last = play(save, true);
      save = last.save;
      duels += 1;
    }
    assert.equal(last!.tour!.finished!.place, 1);
    assert.equal(last!.trophy?.label, `Campeão do ${CAREER_TOUR_STAGES[stage].name}`);
    const mail = save.inbox!.find((m) => m.subject.startsWith(CAREER_TOUR_STAGES[stage].name))!;
    const paid = claimCareerEmailReward(save, mail.id);
    assert.equal(paid.gold - save.gold, CAREER_TOUR_STAGES[stage].prizes[0].gold);
    assert.equal((paid.freeBoosterCredits ?? 0) - (save.freeBoosterCredits ?? 0), CAREER_TOUR_STAGES[stage].prizes[0].boosters);
    assert.equal(claimCareerEmailReward(paid, mail.id), paid, 'o prêmio sai uma vez');
    save = { ...paid, gold: 9000 };
    champions.push(duels);
  }
  const tour = getCareerTour(save);
  assert.deepEqual([tour.cycle, tour.stage, tour.attempt, tour.best], [1, 0, 0, 4]);
  assert.deepEqual(tour.titles, [1, 1, 1, 1, 1]);
  assert.ok(save.boons!.filter((b) => b.kind === 'MYTHIC').length >= CAREER_TOUR_STAGES[4].mythics, 'as míticas do Mundial ficam guardadas');
  const power = (s: CareerSave) => rateCareerOpponent(getCareerEventOpponent(s, getCareerTourEvent(s)), 'STANDARD').overall;
  assert.ok(power(at({ cycle: 5 })) > power(base), 'o circuito novo tem rivais mais fortes');
  ok(`campeão de tudo em ${duels} duelos: prêmio, troféu e circuito novo mais forte`);
}

{
  let save = base;
  for (let i = 0; i < 5; i += 1) save = play(save, false).save;
  const tour = getCareerTour(save);
  assert.deepEqual([tour.stage, tour.attempt, tour.results.length], [0, 1, 0]);
  assert.ok(tour.last!.place > CAREER_TOUR_CUT && tour.last!.champion !== 'Você');
  assert.equal(save.inbox!.find((m) => m.subject.startsWith('Torneio do Bairro'))!.rewardGold, undefined);
  assert.equal(save.boons?.length ?? 0, 0);
  assert.equal(getCareerTourEvent(save).entryCost, CAREER_TOUR_STAGES[0].fee);
  assert.notEqual(getCareerTourView(save).rival.deck!.id, getCareerTourView(base).rival.deck!.id, 'na nova tentativa os rivais trocam de deck');
  ok('fora dos quatro primeiros: sem prêmio, mesmo degrau e nova inscrição');
}

{
  // Everything in the table, then out in the semifinal and in the final.
  const rounds = CAREER_TOUR_STAGES[1].field.length;
  const cut = at({ stage: 1, results: Array(rounds).fill(true) });
  assert.equal(getCareerTourView(cut).phase, 'SEMI');
  assert.equal(getCareerTourView(cut).rival.place, 4, 'o primeiro pega o quarto');
  const semi = play(play(cut, false).save, false);
  assert.equal(semi.tour!.finished!.place, 3);
  assert.equal(getCareerTour(semi.save).stage, 2, 'semifinalista passa de degrau');
  let final = play(play(play(cut, true).save, false).save, true);
  assert.equal(getCareerTourView(final.save).phase, 'FINAL', 'melhor de três');
  assert.ok([2, 3].includes(getCareerTourView(final.save).rival.place));
  final = play(play(final.save, false).save, false);
  assert.equal(final.tour!.finished!.place, 2);
  assert.equal(final.trophy, undefined);
  assert.equal(getCareerTour(final.save).stage, 2);
  assert.deepEqual(final.save.boons, [{ floor: 0, kind: 'GOLD', amount: CAREER_TOUR_STAGES[1].bonus }]);
  const world = at({ stage: 4, results: Array(9).fill(true) });
  const lost = play(play(world, false).save, false).save;
  assert.deepEqual([getCareerTour(lost).stage, getCareerTour(lost).attempt, getCareerTour(lost).cycle], [4, 1, 0], 'só o título fecha o Mundial');
  ok('semifinal e final em melhor de três; os quatro passam, e o Mundial só acaba com o título');
}

{
  const half = at({ stage: 2, attempt: 3, results: [true, false, true], titles: [1, 0, 0, 0, 0], best: 2, last: { stage: 1, place: 2, champion: 'Lis' } });
  assert.deepEqual(normalizeCareerSave(JSON.parse(JSON.stringify(half)))!.tour, half.tour);
  assert.equal(normalizeCareerSave({ ...base, tour: undefined })!.tour, undefined);
  for (const bad of [{ stage: 99, results: 'x' }, { stage: -2, semi: [true] }, { results: Array(50).fill(true) }, { results: Array(5).fill(true), semi: [false, false] }, 7]) {
    const fixed = normalizeCareerSave({ ...base, tour: bad as unknown as CareerTour })!;
    assert.equal(startCareerEvent(fixed, getCareerTourEvent(fixed).id, now).ok, true);
  }
  assert.deepEqual([getCareerTour(quitCareerTour(half)).attempt, getCareerTour(quitCareerTour(half)).results.length], [4, 0]);
  assert.equal(quitCareerTour(base), base);
  const open = startCareerEvent(half, getCareerTourEvent(half).id, now).save!;
  assert.equal(quitCareerTour(open), open, 'com duelo aberto, não sai');
  const giveUp = resolveCareerMatch(open, { won: false, turns: 0 }, now);
  assert.deepEqual(getCareerTour(giveUp.save).results, [true, false, true, false], 'desistir conta como derrota');
  ok('salvar, dados estragados, abandonar e desistir');
}

{
  const pass = (stage: number, wins: number) => {
    const n = CAREER_TOUR_STAGES[stage].field.length;
    let through = 0;
    const runs = 250;
    for (let i = 0; i < runs; i += 1) {
      // Wins against the weakest, as usually happens.
      const results = Array.from({ length: n }, (_, r) => r < wins);
      if (getCareerTourStandings(at({ stage, results }, { ...base, rngSeed: 1000 + i * 37 })).find((s) => s.seat === -1)!.place <= CAREER_TOUR_CUT) through += 1;
    }
    return Math.round((100 * through) / runs);
  };
  for (let stage = 0; stage < 5; stage += 1) {
    const n = CAREER_TOUR_STAGES[stage].field.length;
    const rates = Array.from({ length: n + 1 }, (_, w) => pass(stage, w));
    console.log(`    ${CAREER_TOUR_STAGES[stage].short.padEnd(8)} passa com 0 a ${n} vitórias: ${rates.map((r) => `${r}%`).join(' ')}`);
    assert.equal(rates[n], 100);
    assert.equal(rates[1] < 15, true);
    assert.ok(rates[Math.ceil(n / 2)] >= 30, 'mais da metade das vitórias dá chance');
    assert.ok(rates.every((r, i) => i === 0 || r >= rates[i - 1]));
  }
  ok('a vaga depende das vitórias');
}

for (const formatId of ['STANDARD', 'PAUPER', 'MODERN', 'COMMANDER'] as MtgFormatId[]) {
  const start = createCareerSave({ formatId, basicDeckId: 'MIDRANGE', seed: 5, now });
  const lines: string[] = [];
  const averages: number[] = [];
  const levels: number[] = [];
  for (let stage = 0; stage < 5; stage += 1) {
    const all: number[] = [];
    const lists = new Set<string>();
    const n = CAREER_TOUR_STAGES[stage].field.length;
    for (let round = 0; round < n; round += 1) {
      const save = at({ stage, results: Array(round).fill(true) }, start);
      const event = getCareerTourEvent(save);
      const foe = getCareerEventOpponent(save, event);
      const { deckCardIds, commanderCardId } = buildCareerTableDeck(foe, formatId);
      const qty = new Map<string, number>();
      for (const id of deckCardIds) qty.set(id, (qty.get(id) ?? 0) + 1);
      assert.ok(validateDeckForFormat([...qty].map(([cardId, q]) => ({ cardId, qty: q })), formatId).legal, `${formatId} ${foe.name}`);
      if (formatId === 'COMMANDER') {
        assert.equal(commanderCardId, foe.commander, foe.name);
        assert.ok(readDeckBracket([...deckCardIds, commanderCardId!]).minimum <= foe.difficulty, `${foe.name}: bracket acima do anunciado`);
      }
      lists.add([...deckCardIds].sort().join());
      all.push(rateCareerOpponent(foe, formatId).overall);
      levels.push(getCareerEventTerms(save, event).difficulty);
    }
    assert.equal(lists.size, n, 'decks repetidos');
    averages.push(all.reduce((a, b) => a + b, 0) / n);
    lines.push(`${Math.min(...all)}-${Math.max(...all)}`);
  }
  console.log(`    ${formatId.padEnd(9)} força dos rivais por campeonato: ${lines.join(' | ')}`);
  // Near the ceiling of a format (Pauper) two fields may tie: there the extra life makes the difference.
  assert.ok(averages.every((a, i) => i === 0 || a > averages[i - 1] - 0.5) && averages[4] > averages[0] + 1, averages.join(' '));
  assert.ok(levels.every((l, i) => i === 0 || l >= levels[i - 1]), levels.join(' '));
  ok(`${formatId}: decks legais, diferentes e cada vez mais fortes`);
}

assert.deepEqual(getCareerTourPrize({ hardness: 'LEGEND' }, 4, 1), { gold: 16_800, boosters: 120 });
assert.equal(getCareerTourPrize({}, 4, 5), null);
console.log('\n=== TODOS OS TESTES DOS TORNEIOS PASSARAM ===');
