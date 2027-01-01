/** As cartas originais dos cinco decks oficiais: cada uma é jogada na mesa e tem de fazer o que o texto diz. */
import assert from 'node:assert/strict';
import preconCards from './helpers/preconCards.json';
import * as duel from '../arenaDuel';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { permanentAbilities } from '../activatedAbilities';
import { CARDS_BY_ID } from '../catalog';
import { getUnplayedText } from '../unplayedText';
import { at, cast, count, face, get, hand, id, IDS, isToken, LION, on, settle, table } from './helpers/realCards';
import { NO_MANA } from './helpers/duelTrace';

let done = 0;
const test = (name: string, run: () => void) => {
  run();
  done += 1;
  console.log(`  ✓ ${name}`);
};
const lib = (...names: string[]) => ({ deck: [...names.map(id), ...Array.from({ length: 40 }, () => 'plains')] });
const turnOf = (s: ArenaDuelState, sid: SeatId): ArenaDuelState => ({ ...s, activeSeatId: sid });
const big = (key: string, name: string, plusOne: number, seat: SeatId = 'PLAYER') => {
  const p = on(key, name, seat);
  return { ...p, counters: { ...p.counters, plusOne } };
};
const castMode = (s: ArenaDuelState, name: string, mode?: number, target?: duel.ArenaTarget, x?: number) => {
  const h = hand(s, name);
  const next = duel.arenaPushSpellToStack(h, 'PLAYER', h.seats.PLAYER.hand[0], target, mode, x);
  assert.ok(next.stack.length > 0, `${name}: ${next.log.at(-1)}`);
  return next;
};
/** Resolve mirando o primeiro gatilho com alvo em `target`. */
const aimed = (start: ArenaDuelState, target: duel.ArenaTarget, ...picks: number[]) => {
  let s = start;
  for (let i = 0; i < 20 && s.stack.length > 0; i += 1) {
    const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
    if (choice) return settle(duel.arenaChooseTriggerTarget(s, choice.itemId, target), ...picks);
    s = duel.arenaResolveTopOfStack(s);
  }
  return s;
};
const stats = (s: ArenaDuelState, key: string) => {
  const { power, toughness } = duel.arenaGetEffectiveStats(s, get(s, key)!);
  return `${power}/${toughness}`;
};

test('o motor lê o texto inteiro de todas elas', () => {
  for (const { name } of preconCards as Array<{ name: string }>) {
    const card = CARDS_BY_ID.get(IDS.get(name)!)!;
    assert.deepEqual(getUnplayedText(card), [], name);
  }
});

test('Duplicant exila e fica com o tamanho da criatura, também com o rival', () => {
  const s = aimed(cast(table([], [on('b', 'serra-angel', 'AI_1')], lib()), 'Duplicant'), at('AI_1', 'b'), 0);
  assert.equal(get(s, 'b'), undefined);
  assert.equal(stats(s, s.seats.PLAYER.battlefield[0].instanceId), '4/4');
  const r = settle(cast(turnOf(table([on('b', 'serra-angel')], [], lib()), 'AI_1'), 'Duplicant', undefined, 'AI_1'));
  assert.equal(get(r, 'b'), undefined);
});

test('Altered Ego entra como cópia com os X marcadores', () => {
  const s = settle(castMode(table([], [on('b', 'serra-angel', 'AI_1')]), 'Altered Ego', undefined, undefined, 2), 0);
  assert.equal(stats(s, s.seats.PLAYER.battlefield[0].instanceId), '6/6');
});

test('Graaz deixa as outras criaturas 5/3', () => {
  const s = settle(cast(table([on('l', LION)]), 'Graaz, Unstoppable Juggernaut'));
  assert.equal(stats(s, 'l'), '5/3');
});

test("Zimone's Hypothesis devolve só o poder escolhido", () => {
  const board = () => table([on('a', LION)], [on('d', 'shivan-dragon', 'AI_1')]);
  const even = settle(cast(board(), "Zimone's Hypothesis"), 1, 1);
  assert.ok(!get(even, 'a') && get(even, 'd'));
  const odd = settle(cast(board(), "Zimone's Hypothesis"), 1, 0);
  assert.ok(get(odd, 'a') && !get(odd, 'd'));
});

test('Quandrix Command faz os dois efeitos escolhidos', () => {
  const s = settle(castMode(table([on('a', LION)], [on('b', 'serra-angel', 'AI_1')]), 'Quandrix Command', 1, at('AI_1', 'b')));
  assert.equal(get(s, 'b'), undefined);
  assert.equal(stats(s, 'a'), '4/3');
});

test('Fatehold Charm: devolver ou +1/+2', () => {
  const board = () => table([on('a', LION)], [on('b', 'serra-angel', 'AI_1')]);
  assert.equal(get(settle(castMode(board(), 'Fatehold Charm', 1, at('AI_1', 'b'))), 'b'), undefined);
  assert.equal(stats(settle(castMode(board(), 'Fatehold Charm', 3)), 'a'), '3/3');
});

test('Yavimaya Bloomsage prepara a mágica Channel e a usa uma vez', () => {
  const begun = duel.arenaBeginEndStep(table([on('b', 'Yavimaya Bloomsage // Channel'), big('l', LION, 4)], [], lib()));
  let s = aimed(begun, at('PLAYER', 'l'));
  assert.ok(get(s, 'b')?.prepared);
  s = settle(duel.arenaActivateCardAbility({ ...s, phase: 'MAIN_1' }, 'PLAYER', 'b', `${id('Yavimaya Bloomsage // Channel')}_prepared`), 3);
  assert.ok(!get(s, 'b')?.prepared);
  assert.equal(s.seats.PLAYER.life, 17);
  // Ao encerrar o turno direto, a escolha automática mira quem chega a 7 de poder.
  assert.ok(get(duel.arenaEndTurn(table([on('b', 'Yavimaya Bloomsage // Channel'), big('l', LION, 4)], [], lib())), 'b')?.prepared);
});

test('Sunfall limpa a mesa e a Incubadora vira criatura', () => {
  const s = settle(cast(table([on('a', LION)], [on('b', LION, 'AI_1')]), 'Sunfall'));
  const [inc] = s.seats.PLAYER.battlefield;
  assert.equal(inc.counters.plusOne, 2);
  assert.ok(!duel.isPermanentCurrentlyCreature(s, inc));
  const [ability] = permanentAbilities(CARDS_BY_ID.get(inc.cardId)!, inc);
  const live = settle(duel.arenaActivateCardAbility(s, 'PLAYER', inc.instanceId, ability.id));
  assert.ok(duel.isPermanentCurrentlyCreature(live, get(live, inc.instanceId)!));
  assert.equal(stats(live, inc.instanceId), '2/2');
});

test("Serra's Emissary protege jogador e criaturas do tipo escolhido", () => {
  const s = settle(cast(table([on('l', LION)]), "Serra's Emissary"), 3); // mágica instantânea
  const bolt = CARDS_BY_ID.get('lightning-bolt')!;
  assert.ok(!duel.canCastSpellAtTarget(s, 'AI_1', bolt, face('PLAYER')));
  assert.ok(!duel.canCastSpellAtTarget(s, 'AI_1', bolt, at('PLAYER', 'l')));
  const r = settle(cast(turnOf(table([on('a', LION)]), 'AI_1'), "Serra's Emissary", undefined, 'AI_1'));
  assert.ok(r.log.some((l) => l.includes('escolheu Criatura')), 'o rival escolhe criatura');
});

test('Darksteel Angel: não se perde o jogo com 0 de vida', () => {
  const s = settle(cast(table([on('d', 'Darksteel Angel')], [], { life: 1 }), 'shock', face('PLAYER'), 'AI_1'));
  assert.equal(s.seats.PLAYER.life, -1);
  assert.ok(!s.winnerTeam);
});

test('Venser cria duas cópias com ímpeto e elas somem no fim do turno', () => {
  const s = settle(cast(table([], [on('b', 'serra-angel', 'AI_1')], lib()), 'Venser, Fervent Forger'), 1);
  assert.equal(count(s, 'PLAYER', isToken), 2);
  assert.equal(count(duel.arenaEndTurn(s), 'PLAYER', isToken), 0);
});

test('Impulsivity conjura do cemitério até as mágicas antigas do site, menos as de anular', () => {
  const s = settle(cast(table([], [on('b', 'serra-angel', 'AI_1'), on('c', LION, 'AI_1')], { graveyard: ['counterspell', 'swords-to-plowshares'] }), 'Impulsivity'), 0);
  assert.ok(!get(s, 'b') && get(s, 'c'));
  assert.deepEqual(s.seats.PLAYER.graveyard, ['counterspell']);
  assert.ok(s.seats.PLAYER.exile.includes('swords-to-plowshares'));
});

test('Fateful Tempest e Fact or Fiction funcionam dos dois lados', () => {
  const s = settle(cast(turnOf(table([on('a', LION)], [], lib(), lib('shock', 'serra-angel')), 'AI_1'), 'Fateful Tempest', undefined, 'AI_1'), 0);
  assert.ok(!s.pendingHandReveal && s.log.some((l) => l.includes('votou em')));
  for (const sid of ['PLAYER', 'AI_1'] as SeatId[]) {
    const deck = lib('shock', LION, 'serra-angel', 'sol-ring', 'forest');
    const f = settle(cast(turnOf(table([], [], deck, deck), sid), 'Fact or Fiction', undefined, sid), 0);
    assert.equal(f.seats[sid].hand.length + f.seats[sid].graveyard.length, 6, sid);
  }
});

test('Plan for All Outcomes, Fall from Favor e Tragic Arrogance mexem na mesa', () => {
  const fallen = settle(cast(table([], [on('b', 'serra-angel', 'AI_1')]), 'Fall from Favor', at('AI_1', 'b')));
  assert.ok(get(fallen, 'b')?.tapped);
  assert.equal(fallen.monarchSeatId, 'PLAYER');
  const arr = settle(cast(table([on('a', LION), on('a2', LION)], [on('b', 'serra-angel', 'AI_1'), on('c', LION, 'AI_1')]), 'Tragic Arrogance'));
  assert.ok(count(arr, 'PLAYER') === 1 && count(arr, 'AI_1') === 1);
});

test('Hofri devolve a criatura como ficha e o cemitério a recebe de volta', () => {
  const s = settle(cast(table([on('h', 'Hofri Ghostforge'), on('l', 'serra-angel')]), 'murder', at('PLAYER', 'l')));
  const ghost = s.seats.PLAYER.battlefield.find(isToken)!;
  assert.ok(ghost && s.seats.PLAYER.exile.includes('serra-angel'));
  const back = settle(cast(s, 'murder', at('PLAYER', ghost.instanceId)));
  assert.ok(back.seats.PLAYER.graveyard.includes('serra-angel'));
});

test('a mana da Jegantha não paga custo genérico', () => {
  const s = table([on('j', 'Jegantha, the Wellspring')], [], { manaPool: NO_MANA });
  const made = duel.arenaTapMana(s, 'PLAYER', 'j');
  assert.ok(get(made, 'j')?.tapped);
  const h = hand(made, 'Mazemind Tome');
  assert.equal(duel.arenaPushSpellToStack(h, 'PLAYER', h.seats.PLAYER.hand[0]).stack.length, 0);
});

test('todas podem ser conjuradas pelo jogador e pelo rival sem travar a mesa', () => {
  for (const { name } of preconCards as Array<{ name: string }>) {
    const card = CARDS_BY_ID.get(id(name))!;
    if (card.type === 'LAND') continue;
    for (const sid of ['PLAYER', 'AI_1'] as SeatId[]) {
      const side = (k: string, owner: SeatId) => [on(`${k}1`, LION, owner), on(`${k}2`, 'serra-angel', owner), on(`${k}3`, 'sol-ring', owner)];
      const yard = { ...lib('shock', 'serra-angel'), graveyard: [LION, 'shock', 'forest'].map(id) };
      const h = turnOf(table(side('a', 'PLAYER'), side('b', 'AI_1'), yard, yard), sid);
      const key = `${card.id}#z9`;
      const ready = { ...h, seats: { ...h.seats, [sid]: { ...h.seats[sid], hand: [key] } } };
      const target = duel.getSpellTargets(ready, sid, card)[0];
      const s = settle(duel.arenaPushSpellToStack(ready, sid, key, target, undefined, /\{X\}/.test(card.manaCost) ? 2 : undefined));
      assert.ok(s.stack.length === 0 && !s.pendingHandReveal && !s.pendingScript, `${name} (${sid}) deixou a mesa esperando`);
    }
  }
});

console.log(`\n${done} testes das cartas originais passaram.`);
