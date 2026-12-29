/**
 * Plays whole matches between random decks made of real cards, looking for crashes, endless loops,
 * questions left open and cards that vanish or multiply.
 *   npx tsx scripts/fuzz-duels.ts <cards.json> [games] [first seed]
 */
import { readFileSync } from 'node:fs';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../src/engine/dynamicCards';
import * as duel from '../src/engine/arenaDuel';
import * as auto from '../src/engine/arenaAutomation';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../src/engine/arenaDuel';
import { CARDS_BY_ID, SEED_NPCS } from '../src/engine/catalog';
import { getCardScripts } from '../src/engine/cardScripts';
import { parseCardActivatedAbilities } from '../src/engine/activatedAbilities';
import { withSeed } from '../src/engine/__tests__/helpers/duelTrace';

const [file, games = '40', firstSeed = '1'] = process.argv.slice(2);
const BUDGET_MS = Number(process.env.BUDGET ?? 50) * 1000;
const raws = JSON.parse(readFileSync(file, 'utf8')) as Parameters<typeof compileScryfallCard>[0][];
const say = console.warn;
console.warn = () => undefined;

const LAND: Record<string, string> = { W: 'plains', U: 'island', B: 'swamp', R: 'mountain', G: 'forest' };
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const def = (id: string) => CARDS_BY_ID.get(id.split('#')[0]);

function deckOf(pool: DynamicMtgCardRecord[]): string[] {
  const colors = [...'WUBRG'].sort(() => Math.random() - 0.5).slice(0, 2);
  const fits = pool.filter(({ card }) => card.type !== 'LAND' && card.cmc <= 7 && card.colors.every((c) => c === 'C' || colors.includes(c)));
  const deck: string[] = [];
  for (let i = 0; i < 38; i += 1) deck.push(pick(fits).card.id);
  while (deck.length < 60) deck.push(LAND[colors[deck.length % 2]]);
  return deck;
}

/** Every real card, wherever it is. */
function census(s: ArenaDuelState): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string) => {
    const key = id.split('#')[0].split('::')[0];
    out.set(key, (out.get(key) ?? 0) + 1);
  };
  for (const sid of s.seatOrder) {
    const seat = s.seats[sid];
    [...seat.deck, ...seat.hand, ...seat.graveyard, ...seat.exile].forEach(add);
    [...seat.battlefield, ...(seat.phasedOut ?? [])].filter((p) => !p.isToken).forEach((p) => add(p.cardId));
  }
  s.stack.filter((i) => i.kind !== 'ABILITY' && !i.isCopy).forEach((i) => add(i.cardId));
  const { pendingHandReveal: rev } = s;
  if (rev?.zone === 'LOOKED' || (rev?.cards && !rev.zone)) [...(rev.cards ?? []), ...(rev.leftovers ?? [])].forEach(add);
  return out;
}

let trail: string[] = [];
const used = new Map<string, number>();
const note = (what: string) => {
  const kind = what.split(' ')[0];
  used.set(kind, (used.get(kind) ?? 0) + 1);
  trail.push(what);
  if (trail.length > 40) trail.shift();
};

/** Answers questions at random and resolves the stack until the table is quiet. */
function settle(start: ArenaDuelState): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 1500; i += 1) {
    if (s.winnerTeam) return s;
    const rev = s.pendingHandReveal;
    if (rev) {
      const n = rev.options?.length ?? (rev.cards ?? s.seats[rev.targetSeatId].hand).length;
      const order = Array.from({ length: n }, (_, k) => k).sort(() => Math.random() - 0.5);
      const tries: Array<number | null> = rev.optional && Math.random() < 0.3 ? [null, ...order] : [...order, null];
      let next = s;
      for (const t of tries) if ((next = duel.arenaResolveHandReveal(s, t)) !== s) break;
      if (next === s) throw new Error(`pergunta sem resposta possível: ${rev.action} de ${rev.sourceCardName}`);
      note(`resposta ${rev.action} ${rev.sourceCardName}`);
      s = next;
    } else if (s.pendingScry) {
      const down = s.pendingScry.kind === 'SURVEIL' ? 'GRAVEYARD' : 'BOTTOM';
      s = duel.arenaResolveScry(s, Object.fromEntries(s.pendingScry.cardIds.map((_, k) => [k, Math.random() < 0.5 ? 'TOP' : down])));
    } else if (s.stack.length > 0) {
      const ask = duel.getTriggerTargetChoice(s, 'PLAYER');
      if (ask) {
        const next = duel.arenaChooseTriggerTarget(s, ask.itemId, ask.optional && Math.random() < 0.2 ? undefined : pick(ask.targets));
        if (next === s) throw new Error(`alvo recusado: ${ask.card.name}`);
        s = next;
      } else {
        note(`resolve ${s.stack.at(-1)!.description.slice(0, 120)}`);
        s = auto.arenaStepStack(s);
      }
    } else {
      if (s.pendingScript) throw new Error(`efeito parado: ${s.pendingScript.run.cardId}`);
      return s;
    }
  }
  throw new Error(`pilha não termina: ${s.stack.at(-1)?.description} (${s.stack.length})`);
}

const anyTarget = (s: ArenaDuelState): ArenaTarget[] =>
  s.seatOrder.flatMap((sid): ArenaTarget[] => [{ seatId: sid, face: true }, ...s.seats[sid].battlefield.map((p) => ({ seatId: sid, permanentId: p.instanceId }))]);

function playerTurn(start: ArenaDuelState): ArenaDuelState {
  let s = settle(start);
  const main = () => {
    const land = s.seats.PLAYER.hand.find((h) => def(h)?.type === 'LAND');
    if (land) s = settle(duel.arenaPlayLand(s, 'PLAYER', land));
    for (let k = 0; k < 6 && !s.winnerTeam && s.activeSeatId === 'PLAYER'; k += 1) {
      const before = s;
      for (const h of [...s.seats.PLAYER.hand].sort(() => Math.random() - 0.5)) {
        const card = def(h)!;
        if (card.type === 'LAND') continue;
        const modes = duel.getSpellModeChoices(card);
        const mode = modes.length > 1 ? Math.floor(Math.random() * modes.length) : undefined;
        if (!duel.canCastSpellAtTarget(s, 'PLAYER', card, undefined, mode)) continue;
        const kind = duel.getArenaSpellTargetKind(card, { modeIndex: mode, rulesMode: s.rulesMode });
        const targets = kind === 'NONE' ? [undefined] : anyTarget(s).filter((t) => duel.canCastSpellAtTarget(s, 'PLAYER', card, t, mode));
        if (targets.length === 0) continue;
        const next = auto.arenaPushSpellToStackSmart(s, 'PLAYER', h, pick(targets), mode);
        if (next.stack.length > s.stack.length) {
          note(`joga ${card.name}`);
          s = settle(next);
          break;
        }
      }
      for (const p of s.seats.PLAYER.battlefield) {
        const card = duel.getArenaPermanentCardDef(p);
        if (!card || p.isToken || s.winnerTeam || Math.random() < 0.5) continue;
        if (p.counters.loyalty > 0 && duel.canUseLoyaltyNow(s, p)) {
          const ab = pick(duel.getPlaneswalkerAbilities(card));
          if (ab) {
            const t = duel.getLoyaltyAbilityTargets(s, 'PLAYER', p.instanceId, ab.description);
            note(`lealdade ${card.name} ${ab.costLabel}`);
            s = settle(duel.arenaActivateLoyalty(s, 'PLAYER', p.instanceId, ab.mode, pick(t)));
          }
          break;
        }
        const ab = pick(parseCardActivatedAbilities(card));
        if (!ab) continue;
        const t = ab.targetMode === 'NONE' ? [undefined] : duel.getAbilityTargets(s, 'PLAYER', card, ab, p.instanceId);
        const next = t.length === 0 ? s : auto.arenaActivateCardAbilitySmart(s, 'PLAYER', p.instanceId, ab, pick(t));
        if (next === s) continue;
        note(`ativa ${card.name}: ${ab.costText}`);
        s = settle(next);
        break;
      }
      if (s === before) break;
    }
  };
  main();
  if (s.winnerTeam || s.activeSeatId !== 'PLAYER') return s;
  s = settle(duel.arenaBeginCombat(s));
  if (s.winnerTeam) return s;
  const attackers = s.seats.PLAYER.battlefield.filter((p) => duel.arenaCanAttack(p, s) && Math.random() < 0.7).map((p) => p.instanceId);
  note(`ataca com ${attackers.length}`);
  s = settle(duel.arenaDeclareAttackers(s, attackers, 'AI_1'));
  if (!s.winnerTeam && s.combat.attackers.length > 0) {
    s = settle(duel.arenaAssignBlockers(s, duel.arenaChooseSmartBlockers(s, 'AI_1')));
    if (!s.winnerTeam) s = settle(duel.arenaResolveCombat(s));
  }
  if (s.winnerTeam) return s;
  main();
  return s.winnerTeam ? s : settle(duel.arenaPassTurn(s));
}

function rivalTurn(start: ArenaDuelState): ArenaDuelState {
  let s = settle(start);
  let stage: auto.AiTurnStage = 'LAND';
  let casts = 0;
  const turn = `${s.turn}:${s.activeSeatId}`;
  for (let i = 0; i < 200; i += 1) {
    if (s.winnerTeam || s.activeSeatId !== 'AI_1' || (i > 0 && stage === 'LAND' && `${s.turn}:${s.activeSeatId}` !== turn)) return s;
    const step: ReturnType<typeof auto.arenaExecuteSingleAiStep> = auto.arenaExecuteSingleAiStep(s, stage, casts);
    note(`rival ${stage} ${step.actionLabel ?? ''}`);
    s = step.nextState;
    if (step.waitingForPlayer) {
      s = settle(s);
      if (!s.winnerTeam && s.combat.attackers.length > 0) {
        const pairs = s.seats.PLAYER.battlefield.flatMap((b) => {
          const a = pick(s.combat.attackers);
          const atk = s.seats.AI_1.battlefield.find((p) => p.instanceId === a);
          return atk && Math.random() < 0.5 && duel.arenaCanBlock(b, atk, s) ? [{ attackerId: a, blockerId: b.instanceId }] : [];
        });
        s = settle(duel.arenaAssignBlockers(s, pairs));
        if (!s.winnerTeam) s = settle(duel.arenaResolveCombat(s));
      }
      stage = 'END_TURN';
      continue;
    }
    s = settle(s);
    stage = step.nextStage;
    casts = step.castsDone;
  }
  throw new Error(`turno do rival não termina (${stage})`);
}

const started = Date.now();
let played = 0;
let finished = 0;
let turns = 0;
let slowest = 0;
const open: string[] = [];
const failures = new Map<string, { n: number; seed: number; at: string; trail: string[] }>();
for (let g = 0; g < Number(games) && Date.now() - started < BUDGET_MS; g += 1) {
  const seed = Number(firstSeed) + g;
  withSeed(seed, () => {
    const pool = Array.from({ length: 500 }, () => pick(raws)).flatMap((raw): DynamicMtgCardRecord[] => {
      const rec = compileScryfallCard(raw);
      return rec ? [rec] : [];
    });
    registerDynamicCards(pool, false);
    const known = pool.filter(({ card }) => CARDS_BY_ID.has(card.id));
    known.forEach(({ card }) => getCardScripts(card));
    trail = [];
    let s = duel.createArenaDuel({
      format: '1V1', difficulty: (2 + (seed % 3)) as 2 | 3 | 4, rulesMode: 'OFFICIAL_MTG', startingLifeMode: 'STANDARD',
      playerDeckCardIds: deckOf(known), primaryOpponent: SEED_NPCS[0], activeLocation: null, requireCoinFlip: false,
    });
    const rival = deckOf(known).map((id, i) => `${id}#r${i}`).sort(() => Math.random() - 0.5);
    s = { ...s, activeSeatId: 'PLAYER', phase: 'MAIN_1', mulligan: { ...s.mulligan, status: 'DONE' }, seats: { ...s.seats, AI_1: { ...s.seats.AI_1, hand: rival.slice(0, 7), deck: rival.slice(7), battlefield: [], commanderCardId: null } } };
    const cards = census(s);
    const total = [...cards.values()].reduce((a, b) => a + b, 0);
    played += 1;
    let last = '';
    try {
      for (let t = 0; t < 60 && !s.winnerTeam; t += 1) {
        const t0 = Date.now();
        s = s.activeSeatId === 'PLAYER' ? playerTurn(s) : rivalTurn(s);
        turns += 1;
        slowest = Math.max(slowest, Date.now() - t0);
        last = `turno ${s.turn}`;
        JSON.stringify(s.stack);
        if (s.winnerTeam) break;
        const now = census(s);
        const sum = [...now.values()].reduce((a, b) => a + b, 0);
        if (sum !== total) {
          const odd = [...new Set([...cards.keys(), ...now.keys()])].filter((k) => cards.get(k) !== now.get(k));
          throw new Error(`cartas ${total} -> ${sum}: ${odd.map((k) => `${def(k)?.name ?? k} ${cards.get(k) ?? 0}->${now.get(k) ?? 0}`).join(', ')}`);
        }
        const bad = s.seatOrder.find((sid: SeatId) => !Number.isFinite(s.seats[sid].life));
        if (bad) throw new Error(`vida inválida de ${bad}`);
        const nan = s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => !Number.isFinite(duel.arenaGetEffectiveStats(s, p).power) || Object.values(p.counters).some((c) => c !== undefined && !Number.isFinite(c)));
        if (nan) throw new Error(`números inválidos em ${nan.cardId}`);
      }
      if (s.winnerTeam) finished += 1;
      else {
        // Sixty turns without a winner: say what the table looked like, to tell a slow game from a stuck one.
        const seats = s.seatOrder.map((sid) => `${sid} vida ${s.seats[sid].life} mão ${s.seats[sid].hand.length} deck ${s.seats[sid].deck.length} campo ${s.seats[sid].battlefield.length}`);
        open.push(`semente ${seed}, turno ${s.turn}, fase ${s.phase}, pilha ${s.stack.length}: ${seats.join(' | ')}`);
      }
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      const where = e instanceof Error ? (e.stack?.split('\n').slice(1, 4).map((l) => l.trim().replace(/\(.*[\\/]/, '(')).join(' < ') ?? '') : '';
      const key = text.replace(/\d+/g, 'N').slice(0, 160);
      const was = failures.get(key);
      failures.set(key, was ? { ...was, n: was.n + 1 } : { n: 1, seed, at: `${last} · ${text} · ${where}`, trail: trail.slice(-6) });
    }
  });
}
console.warn = say;
console.log([...used].map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`${played} partidas, ${turns} turnos, ${finished} com vencedor, turno mais lento ${slowest} ms, ${Math.round((Date.now() - started) / 1000)} s`);
for (const { n, seed, at, trail: t } of [...failures.values()].sort((a, b) => b.n - a.n).slice(0, 25)) console.log(`✘ ${n}x (semente ${seed}) ${at}\n    ${t.join('\n    ')}`);
for (const line of open) console.log(`… sem vencedor: ${line}`);
process.exitCode = failures.size > 0 ? 1 : 0;
