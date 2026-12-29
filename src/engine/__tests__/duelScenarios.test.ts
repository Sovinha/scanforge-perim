import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as duel from '../arenaDuel';
import { type ArenaDuelState, type ArenaTarget, type SeatId } from '../arenaDuel';
import { arenaPushSpellToStackSmart, planSmartAutoTap } from '../arenaAutomation';
import { CARDS_BY_ID } from '../catalog';
import { registerDynamicCards } from '../dynamicCards';
import importedCards from './importedCards.json';
import { DuelTrace, LOTS, NO_MANA, perm, scene, withSeed } from './helpers/duelTrace';

/**
 * Isolated, UI-free duels that print what happened turn by turn.
 *
 *   npm run test:scenarios                      all scenarios, one line each
 *   npm run test:scenarios -- --log             with the log of every turn
 *   npm run test:scenarios -- --only=ulamog     only ids containing the text, with the log
 *   npm run test:scenarios -- --out=logs.txt    also writes the full log to a file
 *
 * `known` marks a defect of the engine that is still open: the scenario states the official rule, so
 * it is expected to fail. When it starts passing the run fails, asking for the mark to be removed.
 */
type Records = Parameters<typeof registerDynamicCards>[0];
const imported = importedCards as Records;
const NINJA = 'sf_ninja-of-the-deep-hours';
/** Not a printed card: the wording shared by several enchantments that hold a creature. */
const JAIL = 'sf_test-jail';
registerDynamicCards(
  [
    ...imported,
    {
      ...imported[0],
      card: {
        ...imported[0].card,
        id: NINJA, name: 'Ninja of the Deep Hours', colors: ['U'], manaCost: '{3}{U}', cmc: 4,
        type: 'CREATURE', power: 2, toughness: 2, keywords: ['Ninjutsu'], rulesId: 'VANILLA_KEYWORDS',
      },
      exactName: 'Ninja of the Deep Hours',
      aliases: ['Ninja of the Deep Hours'],
      typeLine: 'Creature — Human Ninja',
      oracleText:
        'Ninjutsu {1}{U}\nWhenever Ninja of the Deep Hours deals combat damage to a player, you may draw a card.',
    },
    {
      ...imported[0],
      card: {
        ...imported[0].card,
        id: JAIL, name: 'Encantamento de teste', colors: ['W'], manaCost: '{1}{W}', cmc: 2,
        type: 'ENCHANTMENT', power: undefined, toughness: undefined, keywords: [], rulesId: 'VANILLA_KEYWORDS',
      },
      exactName: 'Encantamento de teste',
      aliases: ['Encantamento de teste'],
      typeLine: 'Enchantment',
      oracleText:
        'When this enchantment enters, exile target creature an opponent controls until this enchantment leaves the battlefield.',
    },
  ] as Records,
  false
);

const ULAMOG = 'sf_ulamog-the-ceaseless-hunger';
const at = (seatId: SeatId, permanentId: string): ArenaTarget => ({ seatId, permanentId });
const cast = (seat: SeatId, card: string, target?: ArenaTarget) => (s: ArenaDuelState) =>
  duel.arenaPushSpellToStack(s, seat, card, target);
const tap = (id: string, color?: 'W' | 'U' | 'B' | 'R' | 'G' | 'C') => (s: ArenaDuelState) =>
  duel.arenaTapMana(s, 'PLAYER', id, color);
const poolOf = (t: DuelTrace) =>
  Object.entries(t.state.seats.PLAYER.manaPool).flatMap(([c, n]) => Array<string>(n).fill(c)).join('');
const choose = (target: ArenaTarget) => (s: ArenaDuelState) => {
  const choice = duel.getTriggerTargetChoice(s, 'PLAYER');
  assert.ok(choice, 'o jogador deveria poder escolher o alvo');
  assert.ok(
    choice.targets.some((t) => t.seatId === target.seatId && t.permanentId === target.permanentId),
    `alvo ${target.permanentId} deveria ser oferecido`
  );
  return duel.arenaChooseTriggerTarget(s, choice.itemId, target);
};

interface Scenario {
  id: string;
  title: string;
  known?: string;
  run: () => { trace: DuelTrace; check: () => void };
}

const rivalBoard = () => [
  perm('anjo', 'serra-angel', 'AI_1'),
  perm('montanha', 'mountain', 'AI_1'),
  perm('anel', 'sol-ring', 'AI_1'),
];
const summaryOf = (t: DuelTrace) => t.state.highlights;

const SCENARIOS: Scenario[] = [
  // ------------------------------------------------------------ choices: player x automatic
  {
    id: 'ulamog-escolha',
    title: 'Ulamog: o jogador escolhe os dois permanentes, um deles terreno',
    run: () => {
      const trace = new DuelTrace(scene({ hand: [`${ULAMOG}#1`] }, { battlefield: rivalBoard() }))
        .do('Jogador conjura Ulamog', cast('PLAYER', `${ULAMOG}#1`))
        .do('Jogador escolhe o terreno', choose(at('AI_1', 'montanha')))
        .resolve()
        .do('Jogador escolhe o Sol Ring', choose(at('AI_1', 'anel')))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual(trace.field('AI_1'), ['serra-angel']);
          assert.deepEqual(trace.zone('AI_1', 'exile'), ['mountain', 'sol-ring']);
          assert.deepEqual(trace.field('PLAYER'), [ULAMOG]);
          assert.equal(summaryOf(trace).triggersFired, 2);
        },
      };
    },
  },
  {
    id: 'ulamog-ia',
    title: 'Ulamog da IA: escolhe sozinha dois permanentes diferentes, os mais valiosos',
    run: () => {
      const mine = rivalBoard().map((p) => ({ ...p, controller: 'PLAYER' as SeatId }));
      const trace = new DuelTrace(scene({ battlefield: mine }, { hand: [`${ULAMOG}#1`] }, { activeSeatId: 'AI_1' }))
        .do('Rival conjura Ulamog', cast('AI_1', `${ULAMOG}#1`))
        .resolve(true);
      return { trace, check: () => assert.deepEqual(trace.field('PLAYER'), ['mountain']) };
    },
  },
  {
    id: 'ulamog-anulado',
    title: 'Ulamog anulado: os dois exílios acontecem mesmo assim (gatilho de conjurar)',
    run: () => {
      const trace = new DuelTrace(scene({ hand: [`${ULAMOG}#1`] }, { battlefield: rivalBoard(), hand: ['counterspell#1'] }))
        .do('Jogador conjura Ulamog', cast('PLAYER', `${ULAMOG}#1`));
      const spell = trace.state.stack.find((i) => i.kind === 'SPELL')!;
      assert.ok(spell);
      trace
        .do('Jogador escolhe o anjo', choose(at('AI_1', 'anjo')))
        .resolve()
        .do('Jogador escolhe o Sol Ring', choose(at('AI_1', 'anel')))
        .resolve()
        .do('Rival responde com Counterspell', cast('AI_1', 'counterspell#1'))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual([trace.field('PLAYER'), trace.field('AI_1')], [[], ['mountain']]);
          assert.deepEqual(trace.zone('PLAYER', 'graveyard'), [ULAMOG]);
        },
      };
    },
  },
  {
    id: 'brainstorm-escolha',
    title: 'Brainstorm: o jogador escolhe as duas cartas devolvidas e a ordem',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['brainstorm#1', 'opt#1'], deck: ['island', 'shock', 'serra-angel', 'forest', 'forest'] })
      )
        .do('Jogador conjura Brainstorm', cast('PLAYER', 'brainstorm#1'))
        .resolve();
      const put = (card: string) =>
        trace.do(`Jogador devolve ${card}`, (s) =>
          duel.arenaResolveHandReveal(s, s.seats.PLAYER.hand.findIndex((id) => id.split('#')[0] === card))
        );
      put('island');
      put('opt');
      return {
        trace,
        check: () => {
          assert.equal(trace.state.pendingHandReveal ?? null, null);
          assert.deepEqual(trace.zone('PLAYER', 'deck'), ['opt', 'island', 'forest', 'forest']);
          assert.deepEqual([...trace.zone('PLAYER', 'hand')].sort(), ['serra-angel', 'shock']);
        },
      };
    },
  },
  {
    id: 'brainstorm-ia',
    title: 'Brainstorm da IA: devolve duas cartas sem abrir escolha para ninguém',
    run: () => {
      const trace = new DuelTrace(
        scene({}, { hand: ['brainstorm#1', 'opt#1'], deck: ['island', 'shock', 'serra-angel', 'forest'] }, { activeSeatId: 'AI_1' })
      )
        .do('Rival conjura Brainstorm', cast('AI_1', 'brainstorm#1'))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.equal(trace.state.pendingHandReveal ?? null, null);
          assert.deepEqual([trace.zone('AI_1', 'hand').length, trace.zone('AI_1', 'deck').length], [2, 3]);
        },
      };
    },
  },
  {
    id: 'terreno-rival',
    title: 'Vindicate no terreno do rival, com uma criatura melhor ao lado',
    run: () => {
      const trace = new DuelTrace(scene({ hand: ['vindicate-decree#1'] }, { battlefield: rivalBoard() }))
        .do('Jogador conjura Vindicate na montanha', cast('PLAYER', 'vindicate-decree#1', at('AI_1', 'montanha')))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual(trace.field('AI_1'), ['serra-angel', 'sol-ring']);
          assert.deepEqual(trace.zone('AI_1', 'graveyard'), ['mountain']);
        },
      };
    },
  },
  {
    id: 'alvo-sumiu',
    title: 'Alvo que saiu em resposta: a mágica não procura outro alvo sozinha',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['vindicate-decree#1', 'shock#1'] }, { battlefield: [...rivalBoard(), perm('guia', 'goblin-guide', 'AI_1')] })
      )
        .do('Jogador conjura Vindicate no Goblin Guide', cast('PLAYER', 'vindicate-decree#1', at('AI_1', 'guia')))
        .do('Jogador responde com Shock no mesmo Goblin', cast('PLAYER', 'shock#1', at('AI_1', 'guia')))
        .resolve(true);
      return { trace, check: () => assert.deepEqual(trace.field('AI_1'), ['serra-angel', 'mountain', 'sol-ring']) };
    },
  },

  // ------------------------------------------------------------ leaving the battlefield and exile
  {
    id: 'banisher-polymorph',
    title: 'Banisher Priest exila Ulamog; Polymorph destrói a Sacerdotisa e Ulamog volta',
    run: () => {
      const trace = new DuelTrace(
        scene(
          { battlefield: [perm('ulamog', ULAMOG, 'PLAYER')], hand: ['sf_polymorph#1'] },
          { hand: ['banisher-priest#1'], deck: ['island', 'goblin-guide', 'forest'] },
          { activeSeatId: 'AI_1' }
        )
      )
        .do('Rival conjura Banisher Priest', cast('AI_1', 'banisher-priest#1'))
        .resolve(true);
      assert.deepEqual([trace.field('PLAYER'), trace.zone('PLAYER', 'exile')], [[], [ULAMOG]]);
      trace.do('Rival passa o turno', duel.arenaPassTurn);
      const priest = trace.state.seats.AI_1.battlefield[0].instanceId;
      trace.do('Jogador conjura Polymorph na Banisher Priest', (s) =>
        cast('PLAYER', 'sf_polymorph#1', at('AI_1', priest))({
          ...s,
          phase: 'MAIN_1',
          seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS } },
        })
      );
      trace.resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual([trace.field('PLAYER'), trace.zone('PLAYER', 'exile')], [[ULAMOG], []]);
          assert.deepEqual([trace.field('AI_1'), trace.zone('AI_1', 'graveyard')], [['goblin-guide'], ['banisher-priest']]);
          assert.equal(trace.state.stack.length, 0, 'voltar do exílio não é conjurar: nada mais é exilado');
        },
      };
    },
  },
  {
    id: 'banisher-resposta',
    title: 'Banisher Priest destruída com o gatilho na pilha: nada é exilado',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['banisher-priest#1'] }, { battlefield: rivalBoard(), hand: ['murder#1'] })
      )
        .do('Jogador conjura Banisher Priest', cast('PLAYER', 'banisher-priest#1'))
        .resolve();
      const priest = trace.state.seats.PLAYER.battlefield[0].instanceId;
      trace.do('Rival responde com Murder', cast('AI_1', 'murder#1', at('PLAYER', priest))).resolve(true);
      return { trace, check: () => assert.deepEqual([trace.field('AI_1').length, trace.zone('AI_1', 'exile')], [3, []]) };
    },
  },
  {
    id: 'banishing-light-resposta',
    title: 'Banishing Light destruída com o gatilho na pilha: nada é exilado (CR 610.3b)',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['banishing-light#1'] }, { battlefield: [perm('anjo', 'serra-angel', 'AI_1')], hand: ['sf_disenchant#1'] })
      )
        .do('Jogador conjura Banishing Light', cast('PLAYER', 'banishing-light#1'))
        .resolve();
      const light = trace.state.seats.PLAYER.battlefield[0].instanceId;
      trace.do('Rival responde com Disenchant', cast('AI_1', 'sf_disenchant#1', at('PLAYER', light))).resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual(trace.zone('PLAYER', 'graveyard'), ['banishing-light']);
          assert.deepEqual(trace.field('AI_1'), ['serra-angel']);
        },
      };
    },
  },
  {
    id: 'oblivion-ring',
    title: 'Oblivion Ring destruída: a carta exilada volta ao campo do dono',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['oblivion-ring#1'] }, { battlefield: [perm('anjo', 'serra-angel', 'AI_1')], hand: ['sf_disenchant#1'] })
      )
        .do('Jogador conjura Oblivion Ring', cast('PLAYER', 'oblivion-ring#1'))
        .resolve(true);
      assert.deepEqual(trace.zone('AI_1', 'exile'), ['serra-angel']);
      const ring = trace.state.seats.PLAYER.battlefield[0].instanceId;
      trace.do('Rival conjura Disenchant nela', cast('AI_1', 'sf_disenchant#1', at('PLAYER', ring))).resolve(true);
      return { trace, check: () => assert.deepEqual([trace.field('AI_1'), trace.zone('AI_1', 'exile')], [['serra-angel'], []]) };
    },
  },
  {
    id: 'exilar-criatura-ate',
    title: 'Encantamento "exile target creature ... until": devolve ao sair e não exila se já saiu',
    run: () => {
      const play = (inResponse: boolean) => {
        const trace = new DuelTrace(
          scene({ hand: [`${JAIL}#1`] }, { battlefield: [perm('anjo', 'serra-angel', 'AI_1')], hand: ['sf_disenchant#1'] })
        )
          .do('Jogador conjura o encantamento', cast('PLAYER', `${JAIL}#1`))
          .resolve(!inResponse);
        assert.equal(trace.field('AI_1').length, inResponse ? 1 : 0);
        const source = trace.state.seats.PLAYER.battlefield[0].instanceId;
        return trace.do('Rival conjura Disenchant nele', cast('AI_1', 'sf_disenchant#1', at('PLAYER', source))).resolve(true);
      };
      const trace = play(false);
      return {
        trace,
        check: () => {
          for (const t of [trace, play(true)]) assert.deepEqual([t.field('AI_1'), t.zone('AI_1', 'exile')], [['serra-angel'], []]);
        },
      };
    },
  },
  {
    id: 'banisher-ninjutsu',
    title: 'Ninjutsu devolve a Banisher Priest à mão: a carta exilada volta ao campo',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['banisher-priest#1', `${NINJA}#1`] }, { battlefield: [perm('anjo', 'serra-angel', 'AI_1')] })
      )
        .do('Jogador conjura Banisher Priest', cast('PLAYER', 'banisher-priest#1'))
        .resolve(true);
      const priest = trace.state.seats.PLAYER.battlefield[0].instanceId;
      trace
        .do('Jogador passa o turno', duel.arenaPassTurn)
        .do('Rival passa o turno', duel.arenaPassTurn)
        .do('Banisher Priest ataca', (s) => duel.arenaDeclareAttackers({ ...s, phase: 'MAIN_1' }, [priest], 'AI_1'))
        .do('Rival não bloqueia', (s) => duel.arenaAssignBlockers(s, []))
        .do('Jogador usa Ninjutsu', (s) =>
          duel.arenaNinjutsuSwap(
            { ...s, seats: { ...s.seats, PLAYER: { ...s.seats.PLAYER, manaPool: LOTS } } },
            'PLAYER', `${NINJA}#1`, priest
          )
        );
      return {
        trace,
        check: () => {
          assert.ok(trace.field('PLAYER').includes(NINJA), 'o Ninja deveria estar em campo');
          assert.deepEqual([trace.field('AI_1'), trace.zone('AI_1', 'exile')], [['serra-angel'], []]);
        },
      };
    },
  },

  // ------------------------------------------------------------ mana rocks and filter lands
  {
    id: 'signet',
    title: 'Orzhov Signet: gasta {1} e gera {W}{B}; sozinho não paga nada',
    run: () => {
      const start = (perms: string[]) =>
        scene(
          { hand: ['sf_despark#1'], manaPool: NO_MANA, battlefield: perms.map((id, i) => perm(`p${i}`, id, 'PLAYER')) },
          { battlefield: rivalBoard() }
        );
      const alone = planSmartAutoTap(start(['sf_orzhov-signet']), 'PLAYER', CARDS_BY_ID.get('sf_despark')!);
      const trace = new DuelTrace(start(['mountain', 'sf_orzhov-signet']))
        .do('Jogador conjura Despark com pagamento automático', (s) =>
          arenaPushSpellToStackSmart(s, 'PLAYER', 'sf_despark#1', at('AI_1', 'anjo'))
        )
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.equal(alone.canAfford, false);
          assert.equal(poolOf(trace), '');
          assert.deepEqual(trace.zone('AI_1', 'exile'), ['serra-angel']);
        },
      };
    },
  },
  {
    id: 'talisman',
    title: 'Talisman of Dominance: {C} é grátis, mana colorida custa 1 de vida',
    run: () => {
      const trace = new DuelTrace(
        scene({ manaPool: NO_MANA, battlefield: [perm('t1', 'sf_talisman-of-dominance', 'PLAYER'), perm('t2', 'sf_talisman-of-dominance', 'PLAYER')] })
      )
        .do('Jogador gera {C}', tap('t1', 'C'))
        .do('Jogador gera {U}', tap('t2', 'U'));
      return {
        trace,
        check: () => {
          assert.equal(trace.state.seats.PLAYER.life, 19);
          assert.equal(poolOf(trace), 'UC');
          assert.equal(summaryOf(trace).damageDealtByPlayer, 0);
        },
      };
    },
  },
  {
    id: 'fetid-heath',
    title: 'Fetid Heath: {C} sem custo; com {W} ou {B} vira duas manas; {R} não serve',
    run: () => {
      const land = (feeder: string) =>
        scene({ manaPool: NO_MANA, battlefield: [perm('f', feeder, 'PLAYER'), perm('heath', 'sf_fetid-heath', 'PLAYER')] });
      const red = duel.arenaTapMana(land('mountain'), 'PLAYER', 'heath', 'W');
      const trace = new DuelTrace(land('swamp')).do('Jogador pede {W} (Pântano alimenta)', tap('heath', 'W'));
      return {
        trace,
        check: () => {
          assert.equal(poolOf(trace), 'WW');
          assert.deepEqual(red.seats.PLAYER.manaPool, { ...NO_MANA, C: 1 });
        },
      };
    },
  },
  {
    id: 'fetid-heath-bb',
    title: 'Fetid Heath: pelo seletor de cor dá para obter {B}{B}',
    run: () => {
      const trace = new DuelTrace(
        scene({ manaPool: NO_MANA, battlefield: [perm('f', 'plains', 'PLAYER'), perm('heath', 'sf_fetid-heath', 'PLAYER')] })
      ).do('Jogador pede {B} (Planície alimenta)', tap('heath', 'B'));
      return { trace, check: () => assert.equal(poolOf(trace), 'BB') };
    },
  },
  {
    id: 'fetid-heath-pares',
    title: 'Fetid Heath: os três pares podem ser escolhidos; sem {W} ou {B} nenhum é oferecido',
    run: () => {
      const land = (feeder: string) =>
        scene({ manaPool: NO_MANA, battlefield: [perm('f', feeder, 'PLAYER'), perm('heath', 'sf_fetid-heath', 'PLAYER')] });
      const offered = (s: ArenaDuelState) =>
        duel.getFilterOutputs(s, s.seats.PLAYER.battlefield[1]).map((o) => o.join(''));
      const trace = new DuelTrace(land('plains')).do('Jogador escolhe o par {W}{B}', (s) =>
        duel.arenaTapMana(s, 'PLAYER', 'heath', undefined, { out: ['W', 'B'] })
      );
      return {
        trace,
        check: () => {
          assert.deepEqual(offered(land('plains')), ['WW', 'WB', 'BB']);
          assert.deepEqual(offered(land('mountain')), []);
          assert.equal(poolOf(trace), 'WB');
          assert.ok(trace.state.seats.PLAYER.battlefield.every((p) => p.tapped));
        },
      };
    },
  },
  {
    id: 'virar-tudo',
    title: 'Virar toda a mana sem precisar de cor: o Talismã gera {C} e não tira vida',
    run: () => {
      const trace = new DuelTrace(
        scene({ manaPool: NO_MANA, battlefield: [perm('t1', 'sf_talisman-of-dominance', 'PLAYER')] })
      ).do('Jogador usa "virar tudo"', (s) => duel.arenaAutoTapAll(s, 'PLAYER'));
      return { trace, check: () => assert.equal(trace.state.seats.PLAYER.life, 20) };
    },
  },

  {
    id: 'talisman-generico',
    title: 'Pagamento automático de {1} com o Talismã usa {C} e não tira vida',
    run: () => {
      const trace = new DuelTrace(
        scene({ manaPool: NO_MANA, hand: ['sol-ring#1'], battlefield: [perm('t1', 'sf_talisman-of-dominance', 'PLAYER')] })
      )
        .do('Jogador conjura Sol Ring', (s) => arenaPushSpellToStackSmart(s, 'PLAYER', 'sol-ring#1'))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.ok(trace.field('PLAYER').includes('sol-ring'));
          assert.equal(trace.state.seats.PLAYER.life, 20);
        },
      };
    },
  },

  // ------------------------------------------------------------ damage, life loss and triggers
  {
    id: 'anular-gatilhos',
    title: 'Counterspell é uma mágica: anular com ela não conta como gatilho',
    run: () => {
      const trace = new DuelTrace(scene({ hand: ['serra-angel#1'] }, { hand: ['counterspell#1'] }))
        .do('Jogador conjura Serra Angel', cast('PLAYER', 'serra-angel#1'))
        .do('Rival responde com Counterspell', cast('AI_1', 'counterspell#1'))
        .resolve(true);
      return {
        trace,
        check: () => {
          assert.deepEqual(trace.zone('PLAYER', 'graveyard'), ['serra-angel']);
          assert.equal(summaryOf(trace).triggersFired, 0);
        },
      };
    },
  },
  {
    id: 'archon',
    title: 'Archon of Cruelty: perda de vida entra no total e conta um gatilho só',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['sf_archon-of-cruelty#1'] }, { battlefield: rivalBoard(), hand: ['opt#1', 'shock#1'] })
      )
        .do('Jogador conjura Archon of Cruelty', cast('PLAYER', 'sf_archon-of-cruelty#1'))
        .resolve(true);
      return {
        trace,
        check: () => {
          const h = summaryOf(trace);
          assert.deepEqual([trace.state.seats.AI_1.life, trace.state.seats.PLAYER.life], [17, 23]);
          assert.deepEqual([h.damageDealtByPlayer, h.triggersFired], [3, 1]);
        },
      };
    },
  },
  {
    id: 'despark-gatilhos',
    title: 'Despark é uma mágica: exilar com ela não conta como gatilho',
    run: () => {
      const trace = new DuelTrace(scene({ hand: ['sf_despark#1'] }, { battlefield: rivalBoard() }))
        .do('Jogador conjura Despark no anjo', cast('PLAYER', 'sf_despark#1', at('AI_1', 'anjo')))
        .resolve(true);
      return { trace, check: () => assert.equal(summaryOf(trace).triggersFired, 0) };
    },
  },
  {
    id: 'archfiend-total',
    title: 'Archfiend of Despair: a perda no passo final entra no total de vida tirada',
    run: () => {
      const trace = new DuelTrace(scene({ hand: ['shock#1'], battlefield: [perm('a', 'sf_archfiend-of-despair', 'PLAYER')] }))
        .do('Jogador conjura Shock no rival', cast('PLAYER', 'shock#1', { seatId: 'AI_1', face: true }))
        .resolve(true)
        .do('Jogador passa o turno', duel.arenaPassTurn);
      return {
        trace,
        check: () => {
          assert.equal(trace.state.seats.AI_1.life, 16);
          assert.equal(summaryOf(trace).damageDealtByPlayer, 4);
        },
      };
    },
  },
  {
    id: 'archfiend-vitoria',
    title: 'Archfiend of Despair: vencer pela perda no passo final conta a eliminação',
    run: () => {
      const trace = new DuelTrace(
        scene({ hand: ['sf_archon-of-cruelty#1'], battlefield: [perm('a', 'sf_archfiend-of-despair', 'PLAYER')] }, { life: 5 })
      )
        .do('Jogador conjura Archon of Cruelty', cast('PLAYER', 'sf_archon-of-cruelty#1'))
        .resolve(true)
        .do('Jogador passa o turno', duel.arenaPassTurn);
      return {
        trace,
        check: () => {
          assert.equal(trace.state.winnerTeam, 'A');
          assert.equal(summaryOf(trace).eliminations, 1);
        },
      };
    },
  },
  {
    id: 'combate',
    title: 'Combate em dois turnos: dano no jogador conta, dano em bloqueador não',
    run: () => {
      const trace = new DuelTrace(
        scene({ battlefield: [perm('anjo', 'serra-angel', 'PLAYER'), perm('guia', 'goblin-guide', 'PLAYER')] }, { battlefield: [perm('b', 'elvish-visionary', 'AI_1')] })
      )
        .do('Anjo e Goblin Guide atacam', (s) => duel.arenaDeclareAttackers(s, ['anjo', 'guia'], 'AI_1'))
        .resolve(true)
        .do('Rival bloqueia o Goblin Guide', (s) => duel.arenaAssignBlockers(s, [{ attackerId: 'guia', blockerId: 'b' }]))
        .do('Dano de combate', duel.arenaResolveCombat)
        .do('Jogador passa o turno', duel.arenaPassTurn)
        .do('Rival passa o turno', duel.arenaPassTurn)
        .do('Anjo ataca', (s) => duel.arenaDeclareAttackers({ ...s, phase: 'MAIN_1' }, ['anjo'], 'AI_1'))
        .do('Rival não bloqueia', (s) => duel.arenaAssignBlockers(s, []))
        .do('Dano de combate', duel.arenaResolveCombat);
      return {
        trace,
        check: () => {
          assert.equal(trace.state.seats.AI_1.life, 12);
          assert.equal(summaryOf(trace).damageDealtByPlayer, 8);
          assert.ok(trace.state.turn > 1);
        },
      };
    },
  },
];

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const only = option('only');
const showLog = args.includes('--log') || only !== undefined;
const chosen = SCENARIOS.filter((s) => !only || s.id.includes(only));
if (chosen.length === 0) {
  console.log(`Nenhum cenário com "${only}". Disponíveis: ${SCENARIOS.map((s) => s.id).join(', ')}`);
  process.exitCode = 1;
}

const messageOf = (e: unknown) => (e as Error).message.split('\n').filter(Boolean).slice(0, 12).join('\n     ');
const report: string[] = [];
const count = { passed: 0, failed: 0, known: 0 };
for (const s of chosen) {
  let line: string;
  let log = '';
  try {
    const first = withSeed(7, s.run);
    log = first.trace.text();
    assert.equal(withSeed(7, s.run).trace.text(), log, 'duas execuções deram logs diferentes');
    let problem: string | null = null;
    try {
      first.check();
    } catch (e) {
      problem = messageOf(e);
    }
    if (problem && s.known) {
      count.known += 1;
      line = `! ${s.id}: ${s.title}\n     defeito conhecido: ${s.known}`;
    } else if (problem || s.known) {
      count.failed += 1;
      line = `✘ ${s.id}: ${s.title}\n     ${problem ?? 'já passa: retire a marca "known" deste cenário'}`;
    } else {
      count.passed += 1;
      line = `✔ ${s.id}: ${s.title}`;
    }
  } catch (e) {
    count.failed += 1;
    line = `✘ ${s.id}: ${s.title}\n     ${messageOf(e)}`;
  }
  console.log(showLog ? `${line}\n${log}\n` : line);
  report.push(`${line}\n${log}\n`);
}
const summary = `Cenários: ${count.passed} certos, ${count.failed} com falha, ${count.known} com defeito conhecido.`;
console.log(summary);
const out = option('out');
if (out) {
  fs.writeFileSync(path.resolve(out), `${report.join('\n')}\n${summary}\n`, 'utf8');
  console.log(`Log completo em ${path.resolve(out)}`);
}
if (count.failed > 0) process.exitCode = 1;
