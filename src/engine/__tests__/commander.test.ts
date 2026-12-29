// Regras do Commander na mesa: zona de comando, dano, eliminação e as mecânicas que mais aparecem nesses decks.
import assert from 'node:assert/strict';
import * as duel from '../arenaDuel';
import * as auto from '../arenaAutomation';
import type { ArenaDuelState, ArenaPermanent, ArenaSeatState, ArenaTarget, SeatId } from '../arenaDuel';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { registerDynamicCards } from '../dynamicCards';
import { isLegalCommanderCard } from '../formats';
import { compileScryfallCard } from '../scryfallCard';
import { refreshStatics } from '../statics';
import { LOTS, NO_MANA, perm, scene } from './helpers/duelTrace';

let passed = 0;
let failed = 0;
const check = (name: string, run: () => void) => {
  try {
    run();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log(`✘ ${name}\n  ${(error as Error).message}`);
  }
};

const make = (name: string, type_line: string, mana_cost: string, oracle_text: string, extra: Record<string, unknown> = {}) => {
  const cmc = [...mana_cost.matchAll(/\{(\w+)\}/g)].reduce((n, m) => n + (Number(m[1]) || (/^(?:X|0)$/.test(m[1]) ? 0 : 1)), 0);
  const record = compileScryfallCard({ name, type_line, mana_cost, oracle_text, cmc, colors: [], color_identity: [], keywords: [], rarity: 'rare', set: 'tst', image_uris: { normal: 'x' }, ...extra } as never);
  assert.ok(record, name);
  registerDynamicCards([record], false);
  return record.card.id;
};
const body = (name: string, cost: string, text: string, pt: string, extra: Record<string, unknown> = {}) => {
  const [power, toughness] = pt.split('/');
  return make(name, extra.type as string ?? 'Creature — Human', cost, text, { power, toughness, ...extra });
};
const LEAD = body('Teste Lider', '{2}{R}', 'Vigilance', '4/4', { type: 'Legendary Creature — Human', colors: ['R'] });

const table = (mine: ArenaPermanent[], theirs: ArenaPermanent[] = [], me: Partial<ArenaSeatState> = {}, foe: Partial<ArenaSeatState> = {}) =>
  refreshStatics(scene({ battlefield: mine, ...me }, { battlefield: theirs, ...foe }));
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const get = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);
const size = (s: ArenaDuelState, p?: ArenaPermanent) => {
  assert.ok(p, 'não está no campo');
  const { power, toughness } = duel.arenaGetEffectiveStats(s, p);
  return `${power}/${toughness}`;
};
const lead = (s: ArenaDuelState, owner: SeatId = 'PLAYER') => duel.commanderPermanent(s, owner);
const zone = (id: string, extra: Partial<ArenaSeatState> = {}): Partial<ArenaSeatState> => ({ commanderCardId: id, commanderInZone: true, commanderTax: 0, ...extra });
function resolve(start: ArenaDuelState): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 60; i += 1) {
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    if (choice) s = duel.arenaChooseTriggerTarget(s, choice.itemId, choice.targets[0]);
    else if (s.stack.length === 0) return s;
    else s = duel.arenaResolveTopOfStack(s);
  }
  throw new Error('a pilha não esvaziou');
}
function cast(s: ArenaDuelState, cardId: string, target?: ArenaTarget, seat: SeatId = 'PLAYER', x?: number) {
  const handId = `${cardId}#h${s.log.length}`;
  const ready = { ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], hand: [...s.seats[seat].hand, handId] } } };
  const next = duel.arenaPushSpellToStack(ready, seat, handId, target, undefined, x);
  assert.ok(next.stack.length > ready.stack.length, `${cardId} não foi conjurada: ${next.log.at(-1)}`);
  return next;
}
const hit = (s: ArenaDuelState, ...keys: string[]) => {
  const ready = duel.arenaDeclareAttackers({ ...s, phase: 'COMBAT_DECLARE_ATTACKERS' }, keys, 'AI_1');
  return duel.arenaResolveCombat(resolve(duel.arenaAssignBlockers(resolve(ready), [])));
};

// ── Conjurar da zona de comando
check('A taxa sobe de dois em dois e cai no custo', () => {
  let s = resolve(duel.arenaCastCommander(table([], [], zone(LEAD, { commanderTax: 2 })), 'PLAYER'));
  assert.ok(lead(s));
  assert.equal(s.seats.PLAYER.commanderTax, 4);
  const poor = { ...NO_MANA, R: 4 };
  s = duel.arenaCastCommander(table([], [], zone(LEAD, { commanderTax: 2, manaPool: poor })), 'PLAYER');
  assert.equal(s.stack.length, 0);
});
check('Comandante com X no custo entra do tamanho pago', () => {
  const id = body('Teste Hidra Lider', '{X}{G}{G}', 'Teste Hidra Lider enters with X +1/+1 counters on it.', '0/0', { type: 'Legendary Creature — Hydra', colors: ['G'] });
  const s = resolve(duel.arenaCastCommander(table([], [], zone(id)), 'PLAYER', 4));
  assert.equal(size(s, lead(s)), '4/4');
  const none = resolve(duel.arenaCastCommander(table([], [], zone(id)), 'PLAYER', 0));
  assert.equal(lead(none), undefined);
  assert.equal(none.seats.PLAYER.commanderInZone, true);
});
check('Comandante com lampejo pode ser conjurado no turno do oponente, e os outros não', () => {
  const id = body('Teste Lider Lampejo', '{1}{U}', 'Flash', '2/2', { type: 'Legendary Creature — Faerie', colors: ['U'], keywords: ['Flash'] });
  const turn = (who: string) => ({ ...table([], [], zone(who)), activeSeatId: 'AI_1' as SeatId });
  assert.ok(lead(resolve(duel.arenaCastCommander(turn(id), 'PLAYER'))));
  assert.equal(duel.arenaCastCommander(turn(LEAD), 'PLAYER').stack.length, 0);
});

check('Criatura com verso de aura, ou com conceder, não pede alvo para ser conjurada', () => {
  const id = make('Teste Martir // Teste Aurora', 'Legendary Creature — Spirit // Legendary Enchantment — Aura', '', '', {
    image_uris: undefined, mana_cost: undefined, oracle_text: undefined, layout: 'transform', colors: ['W'],
    card_faces: [
      { name: 'Teste Martir', type_line: 'Legendary Creature — Spirit', mana_cost: '{1}{W}{W}', oracle_text: 'Flying', power: '3', toughness: '3', colors: ['W'], image_uris: { normal: 'x' } },
      { name: 'Teste Aurora', type_line: 'Legendary Enchantment — Aura', oracle_text: 'Enchant creature\nEnchanted creature has flying.', colors: ['W'], image_uris: { normal: 'y' } },
    ],
  });
  assert.ok(lead(resolve(duel.arenaCastCommander(table([], [], zone(id)), 'PLAYER'))));
  const bestow = body('Teste Concedida', '{2}{W}', 'Bestow {4}{W} (If you cast this card for its bestow cost, it\'s an Aura spell with enchant creature. It becomes a creature again if it\'s not attached to a creature.)\nLifelink', '2/2', { type: 'Enchantment Creature — Spirit' });
  assert.equal(resolve(cast(table([]), bestow)).seats.PLAYER.battlefield.length, 1);
});

// ── Sair e voltar
check('Exilar e devolver o comandante mantém ele no campo, sem taxa', () => {
  const blink = make('Teste Piscar', 'Instant', '{W}', 'Exile target creature you control, then return that card to the battlefield under its owner\'s control.');
  const s = resolve(cast(table([perm('me', LEAD, 'PLAYER', { isCommander: true })], [], { commanderCardId: LEAD, commanderInZone: false, commanderTax: 2 }), blink, at('PLAYER', 'me')));
  assert.ok(lead(s)?.isCommander);
  assert.equal(s.seats.PLAYER.commanderTax, 2);
  assert.equal(s.seats.PLAYER.commanderInZone, false);
});
check('Comandante roubado que morre volta para a zona do dono', () => {
  const s = resolve(cast(table([], [perm('me', LEAD, 'AI_1', { isCommander: true, owner: 'PLAYER' })], { commanderCardId: LEAD, commanderInZone: false }), 'murder', at('AI_1', 'me')));
  assert.equal(s.seats.PLAYER.commanderInZone, true);
  assert.ok(!s.seats.AI_1.commanderInZone);
  assert.ok(!s.seats.AI_1.graveyard.some((c) => c.startsWith(LEAD)));
});

// ── Dano de comandante
check('Vinte e um de dano do mesmo comandante elimina; menos que isso não', () => {
  const s0 = table([perm('me', LEAD, 'PLAYER', { isCommander: true })], [], { commanderCardId: LEAD, commanderInZone: false }, { life: 90, commanderDamageTaken: { PLAYER: 16 } });
  const s1 = hit(s0, 'me');
  assert.equal(s1.seats.AI_1.commanderDamageTaken.PLAYER, 20);
  assert.ok(!s1.winnerTeam);
  const s2 = hit({ ...s0, seats: { ...s0.seats, AI_1: { ...s0.seats.AI_1, commanderDamageTaken: { PLAYER: 17 } } } }, 'me');
  assert.ok(s2.winnerTeam);
});
check('Comandante emprestado conta para o dono dele', () => {
  const s = hit(table([perm('me', LEAD, 'PLAYER', { isCommander: true, owner: 'AI_1' })], [], {}, { commanderCardId: LEAD, commanderInZone: false, life: 40 }), 'me');
  assert.equal(s.seats.AI_1.commanderDamageTaken.AI_1, 4);
  assert.equal(s.seats.AI_1.commanderDamageTaken.PLAYER ?? 0, 0);
});

// ── Regra da lenda e corpos
check('A regra da lenda vale também para ficha que é cópia', () => {
  const s = duel.runStateBasedActions(table([perm('me', LEAD, 'PLAYER'), perm('copy', LEAD, 'PLAYER', { isToken: true })]));
  assert.equal(s.seats.PLAYER.battlefield.length, 1);
});
check('Criatura 0/0 sem marcador morre', () => {
  const id = body('Teste Vazio', '{G}', '', '0/0');
  assert.equal(duel.runStateBasedActions(table([perm('z', id, 'PLAYER')])).seats.PLAYER.battlefield.length, 0);
});
check('Modular entra com os marcadores', () => {
  const id = body('Teste Modular', '{2}', 'Modular 3', '0/0', { type: 'Artifact Creature — Construct', keywords: ['Modular'] });
  const s = resolve(cast(table([]), id));
  assert.equal(size(s, s.seats.PLAYER.battlefield[0]), '3/3');
});
check('Veículo lendário usa o tamanho impresso e pode ser comandante', () => {
  const id = body('Teste Nave', '{4}', 'Flying\nCrew 2', '5/6', { type: 'Legendary Artifact — Vehicle', keywords: ['Flying', 'Crew'] });
  assert.equal(CARDS_BY_ID.get(id)!.power, 5);
  assert.equal(CARDS_BY_ID.get(id)!.toughness, 6);
  assert.ok(isLegalCommanderCard(id));
});

// ── Quem perde sai da mesa
check('Com alguém eliminado, o que é dele sai e o que é dos outros volta', () => {
  const four = duel.createArenaDuel({
    format: 'FFA4', difficulty: 2, rulesMode: 'OFFICIAL_MTG', startingLifeMode: 'COMMANDER_40',
    playerDeckCardIds: ['mountain', 'forest', 'shock'], primaryOpponent: SEED_NPCS[0], activeLocation: null, requireCoinFlip: false,
  });
  const seat = (sid: SeatId, extra: Partial<ArenaSeatState>) => ({ ...four.seats[sid], ...extra });
  const s = duel.checkArenaWinner({
    ...four,
    seats: {
      ...four.seats,
      PLAYER: seat('PLAYER', { battlefield: [perm('his', 'elite-vanguard', 'PLAYER', { owner: 'AI_1' })] }),
      AI_1: seat('AI_1', { life: 0, battlefield: [perm('own', 'goblin-guide', 'AI_1'), perm('mine', LEAD, 'AI_1', { owner: 'PLAYER' })] }),
    },
  });
  assert.ok(s.seats.AI_1.eliminated);
  assert.ok(!s.winnerTeam);
  assert.equal(get(s, 'his'), undefined);
  assert.equal(get(s, 'own'), undefined);
  assert.equal(s.seats.PLAYER.battlefield.map((p) => p.cardId).join(), LEAD);
});
check('Não pode perder o jogo segura vida zero e dano de comandante', () => {
  const angel = body('Teste Anjo Eterno', '{7}', 'Flying\nYou can\'t lose the game and your opponents can\'t win the game.', '4/4');
  const s = duel.checkArenaWinner(table([], [perm('a', angel, 'AI_1')], {}, { life: -5, commanderDamageTaken: { PLAYER: 30 } }));
  assert.ok(!s.seats.AI_1.eliminated);
});

// ── Mecânicas
check('Convocar: criaturas desviradas ajudam a pagar', () => {
  const id = body('Teste Convocada', '{3}{G}', 'Convoke', '5/5', { colors: ['G'], keywords: ['Convoke'] });
  const elves = Array.from({ length: 4 }, (_, i) => perm(`g${i}`, i ? 'elite-vanguard' : 'llanowar-elves', 'PLAYER'));
  const start = table(elves, [], { manaPool: NO_MANA, hand: [`${id}#h`] });
  const s = auto.arenaPushSpellToStackSmart(start, 'PLAYER', `${id}#h`);
  assert.equal(s.stack.length, 1, s.log.at(-1));
  assert.equal(s.seats.PLAYER.battlefield.filter((p) => p.tapped).length, 4);
});
check('Rajada (cascade) conjura de graça algo mais barato', () => {
  const id = body('Teste Rajada', '{4}{R}', 'Cascade', '3/3', { colors: ['R'], keywords: ['Cascade'] });
  const s = resolve(cast(table([], [], { deck: ['mountain', 'elite-vanguard', ...Array.from({ length: 10 }, () => 'mountain')] }), id));
  assert.deepEqual(s.seats.PLAYER.battlefield.map((p) => p.cardId).sort(), ['elite-vanguard', id].sort());
});
check('Infectar dá veneno ao jogador e marcador −1/−1 à criatura', () => {
  const id = body('Teste Infecto', '{1}{B}', 'Infect', '3/3', { colors: ['B'], keywords: ['Infect'] });
  const s = hit(table([perm('i', id, 'PLAYER')]), 'i');
  assert.equal(s.seats.AI_1.life, 20);
  assert.equal(s.seats.AI_1.poisonCounters, 3);
});
check('Fração de segundo: ninguém responde', () => {
  const id = make('Teste Fracao', 'Instant', '{1}{R}', 'Split second\nTeste Fracao deals 2 damage to any target.', { keywords: ['Split second'] });
  const s = cast(table([], [], {}, { hand: ['shock#x'] }), id, { seatId: 'AI_1', face: true });
  assert.equal(duel.arenaPushSpellToStack(s, 'AI_1', 'shock#x', { seatId: 'PLAYER', face: true }).stack.length, 1);
  assert.equal(resolve(s).seats.AI_1.life, 18);
});
check('"Se foi conjurada" não vale para quem voltou do exílio', () => {
  const id = body('Teste Conjurada', '{2}{G}', 'When Teste Conjurada enters, if you cast it, draw two cards.', '3/3');
  const s = resolve(cast(table([]), id));
  assert.equal(s.seats.PLAYER.hand.length, 2);
  const blink = make('Teste Piscar', 'Instant', '{W}', 'Exile target creature you control, then return that card to the battlefield under its owner\'s control.');
  const again = resolve(cast(s, blink, at('PLAYER', s.seats.PLAYER.battlefield[0].instanceId)));
  assert.equal(again.seats.PLAYER.hand.length, 2);
});

console.log(`${passed} regras do Commander conferidas na mesa`);
if (failed > 0) {
  console.log(`${failed} FALHARAM`);
  process.exit(1);
}
