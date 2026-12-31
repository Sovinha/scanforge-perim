/**
 * Plays whole matches between random decks made of real cards, looking for crashes, endless loops,
 * questions left open, cards that vanish or multiply, and tables the rules do not allow.
 *   npx tsx scripts/fuzz-duels.ts <cards.json> [games] [first seed] [STANDARD | COMMANDER | COMMANDER_4]
 * A turn longer than TURN seconds (20) stops the match and is reported.
 * With DECKS=<decks.json> it plays those lists instead: [{ name, commander?, main: [[card, copies]] }].
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { withPortuguese } from '../src/engine/cardsPt';
import { compileScryfallCard } from '../src/engine/scryfallCard';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../src/engine/dynamicCards';
import * as duel from '../src/engine/arenaDuel';
import * as auto from '../src/engine/arenaAutomation';
import type { ArenaDuelState, ArenaTarget, SeatId } from '../src/engine/arenaDuel';
import { CARDS_BY_ID, SEED_NPCS } from '../src/engine/catalog';
import { getCardColorIdentity, isLegalCommanderCard, isLegendaryCardId } from '../src/engine/officialMtgRules';
import { getFullOracleText } from '../src/engine/oracleEffects';
import { frontFaceId } from '../src/engine/cardFaces';
import { getCardScripts } from '../src/engine/cardScripts';
import { parseCardActivatedAbilities } from '../src/engine/activatedAbilities';
import { withSeed } from '../src/engine/__tests__/helpers/duelTrace';

const [file, games = '40', firstSeed = '1', mode = 'STANDARD'] = process.argv.slice(2);
const COMMANDER = mode !== 'STANDARD';
const BUDGET_MS = Number(process.env.BUDGET ?? 50) * 1000;
/** No turn may take longer than this, in seconds: a table that slow is a problem even when the rules are right. */
const TURN_MS = Number(process.env.TURN ?? 20) * 1000;
let turnStarted = 0;
type Raw = Parameters<typeof compileScryfallCard>[0] & { edhrec_rank?: number; layout?: string };
const raws = (JSON.parse(readFileSync(file, 'utf8')) as Raw[]).filter((r) => !COMMANDER || (r.edhrec_rank ?? 1e9) <= 9000);
interface FixedDeck { name: string; commander?: string; main: Array<[string, number]> }
const fixed: FixedDeck[] = process.env.DECKS ? JSON.parse(readFileSync(process.env.DECKS, 'utf8')) : [];
const idOf = new Map<string, string>();
const won = new Map<string, [number, number]>();
function learnFixed(): void {
  const wanted = new Set(fixed.flatMap((d) => [...d.main.map(([n]) => n), ...(d.commander ? [d.commander] : [])]).map(plain));
  for (const raw of JSON.parse(readFileSync(file, 'utf8')) as Raw[]) {
    if (raw.layout === 'art_series') continue;
    const name = [plain(raw.name), plain(raw.name.split(' // ')[0])].find((n) => wanted.has(n));
    const rec = name && !idOf.has(name) ? compileScryfallCard(withPortuguese(raw)) : null;
    if (!rec) continue;
    registerDynamicCards([rec], false);
    getCardScripts(rec.card);
    const land = Object.values(LAND).find((l) => l === name);
    idOf.set(name!, land ?? rec.card.id);
  }
  const lost = [...wanted].filter((n) => !idOf.has(n));
  if (lost.length > 0) console.log(`cartas não encontradas: ${lost.join(', ')}`);
}
const plain = (n: string) => n.split(/ ?\/+ ?/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const built = (d: FixedDeck) => ({
  name: d.name,
  commander: d.commander ? idOf.get(plain(d.commander)) : undefined,
  deck: d.main.flatMap(([n, qty]) => Array.from({ length: qty }, () => idOf.get(plain(n)) ?? 'wastes')),
});
const leaders = raws.filter((r) => /Legendary.*Creature/.test(r.type_line ?? ''));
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

/** A commander and 99 different cards of its colours. */
function commanderDeck(pool: DynamicMtgCardRecord[]): { commander: string; deck: string[] } {
  const commander = pick(pool.filter(({ card }) => isLegalCommanderCard(card.id).legal)).card;
  const identity = getCardColorIdentity(commander);
  const fits = pool.filter(({ card }) => card.type !== 'LAND' && card.id !== commander.id && [...getCardColorIdentity(card)].every((c) => identity.has(c)));
  const deck = [...new Set(fits.map(({ card }) => card.id))].sort(() => Math.random() - 0.5).slice(0, 62);
  const colors = [...identity];
  while (deck.length < 99) deck.push(colors.length > 0 ? LAND[colors[deck.length % colors.length]] : CARDS_BY_ID.has('sf_wastes') ? 'sf_wastes' : 'plains');
  return { commander: commander.id, deck };
}

const real = (p: duel.ArenaPermanent) => frontFaceId(duel.leavingCardId(p).split('#')[0]);

/** What the rules never leave on a quiet table. */
let shown: ArenaDuelState | undefined;
function broken(s: ArenaDuelState): string | undefined {
  if (s.winnerTeam || s.stack.length > 0 || s.pendingHandReveal || s.pendingScry) return undefined;
  for (const sid of s.seatOrder) {
    const seat = s.seats[sid];
    if (seat.eliminated) {
      if (seat.battlefield.length > 0) return `${sid} saiu do jogo e deixou permanentes`;
      continue;
    }
    const text = (p: duel.ArenaPermanent) => duel.getArenaPermanentCardDef(p)?.name ?? p.cardId;
    if (seat.life <= 0 && !/can't lose the game|don't lose the game for having 0/i.test(JSON.stringify(seat.battlefield.map((p) => getFull(p))))) return `${sid} com ${seat.life} de vida continua no jogo`;
    const names = new Map<string, number>();
    for (const p of seat.battlefield) {
      if (p.owner && s.seats[p.owner].eliminated) return `${text(p)} é de quem já saiu do jogo`;
      if (!duel.isPermanentCurrentlyCreature(s, p)) continue;
      const marked = p.damageMarked ?? 0;
      // What is shown already has the damage taken off.
      const toughness = duel.arenaGetEffectiveStats(s, p).toughness + marked;
      if (toughness <= 0) return `${text(p)} com resistência ${toughness} em campo`;
      if (marked >= toughness && !duel.arenaHasKeyword(p, 'indestructible')) return `${text(p)} com dano letal em campo (${marked} de ${toughness})`;
    }
    for (const p of seat.battlefield) {
      if (p.notLegendary || !isLegendaryCardId(p.cardId)) continue;
      names.set(p.cardId, (names.get(p.cardId) ?? 0) + 1);
      if (names.get(p.cardId)! > 1) return `duas lendas iguais: ${text(p)}`;
    }
    const lead = seat.commanderCardId;
    if (!lead) continue;
    const isLead = (id: string) => id.split('#')[0].split('::')[0] === lead;
    const table = s.seatOrder.flatMap((o) => [...s.seats[o].battlefield, ...(s.seats[o].phasedOut ?? [])].filter((p) => !p.isToken && (p.owner ?? o) === sid && real(p) === lead));
    const spots = [
      ...(seat.commanderInZone ? ['zona'] : []),
      ...table.map(() => 'campo'),
      ...(['hand', 'deck', 'graveyard', 'exile'] as const).flatMap((z) => seat[z].filter(isLead).map(() => z)),
    ];
    if (spots.length !== 1) return `comandante ${def(lead)?.name} de ${sid} em ${spots.join(' e ') || 'lugar nenhum'}`;
    if (spots[0] === 'graveyard' || spots[0] === 'exile') return `comandante ${def(lead)?.name} parado em ${spots[0]}`;
    if (table.some((p) => !p.isCommander)) return `${def(lead)?.name} perdeu a marca de comandante`;
    const over = Object.entries(seat.commanderDamageTaken).find(([, n]) => (n ?? 0) >= 21);
    // "You can't lose the game" (Darksteel Angel, Platinum Angel).
    if (over && !seat.battlefield.some((p) => /^you can't lose the game/im.test(getFull(p)))) return `${sid} com ${over[1]} de dano de comandante continua no jogo`;
    if (seat.commanderTax % 2 !== 0) return `taxa ${seat.commanderTax}`;
  }
  const marked = s.seatOrder.flatMap((o) => s.seats[o].battlefield.filter((p) => p.isCommander).map((p) => ({ owner: p.owner ?? o, p })));
  const wrong = marked.find(({ owner, p }) => p.isToken || real(p) !== s.seats[owner].commanderCardId);
  return wrong ? `${wrong.p.cardId} marcada como comandante sem ser` : undefined;
}
const getFull = (p: duel.ArenaPermanent) => getFullOracleText(duel.getArenaPermanentCardDef(p) ?? CARDS_BY_ID.get('plains')!);

/** Every real card, wherever it is. */
function census(s: ArenaDuelState): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string) => {
    const key = id.split('#')[0].split('::')[0];
    out.set(key, (out.get(key) ?? 0) + 1);
  };
  for (const sid of s.seatOrder) {
    const seat = s.seats[sid];
    [...seat.deck, ...seat.hand, ...seat.graveyard, ...seat.exile, ...[...seat.battlefield, ...(seat.phasedOut ?? [])].flatMap((p) => (p.hidden ?? []).map((h) => h.cardId))].forEach(add);
    if (seat.commanderInZone && seat.commanderCardId) add(seat.commanderCardId);
    [...seat.battlefield, ...(seat.phasedOut ?? [])].filter((p) => !p.isToken).forEach((p) => add(real(p)));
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
  if (process.env.SHOW) console.log(`${Date.now() - started} ${what}`);
};
const legal = (s: ArenaDuelState): ArenaDuelState => {
  const why = broken(s);
  shown = s;
  if (why) throw new Error(`regra: ${why}`);
  return s;
};

/** Answers questions at random and resolves the stack until the table is quiet. */
function settle(start: ArenaDuelState): ArenaDuelState {
  let s = start;
  for (let i = 0; i < 1500; i += 1) {
    if (s.winnerTeam) return s;
    if (Date.now() - turnStarted > TURN_MS) throw new Error(`turno acima de ${TURN_MS / 1000} s: ${s.stack.at(-1)?.description.slice(0, 80) ?? s.phase} (pilha ${s.stack.length})`);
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
      return legal(s);
    }
  }
  shown = s;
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
      if (Math.random() < 0.7 && auto.canCastCommanderSmart(s, 'PLAYER')) {
        const next = auto.arenaCastCommanderSmart(s, 'PLAYER');
        if (next.stack.length <= s.stack.length) throw new Error(`comandante pago e não conjurado: ${def(s.seats.PLAYER.commanderCardId!)?.name}: ${next.log.at(-1)}`);
        note(`comandante ${def(s.seats.PLAYER.commanderCardId!)?.name}`);
        s = settle(next);
        continue;
      }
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
  const foe = pick(s.seatOrder.filter((sid) => sid !== 'PLAYER' && !s.seats[sid].eliminated));
  s = settle(duel.arenaDeclareAttackers(s, attackers, foe));
  if (!s.winnerTeam && s.combat.attackers.length > 0) {
    s = settle(duel.arenaAssignBlockers(s, duel.arenaChooseSmartBlockers(s, foe)));
    if (!s.winnerTeam) s = settle(duel.arenaResolveCombat(s));
  }
  if (s.winnerTeam) return s;
  main();
  return s.winnerTeam ? s : settle(duel.arenaPassTurn(s));
}

function rivalTurn(start: ArenaDuelState): ArenaDuelState {
  const me = start.activeSeatId;
  let s = settle(start);
  let stage: auto.AiTurnStage = 'LAND';
  let casts = 0;
  const turn = `${s.turn}:${s.activeSeatId}`;
  for (let i = 0; i < 200; i += 1) {
    if (s.winnerTeam || s.activeSeatId !== me || (i > 0 && stage === 'LAND' && `${s.turn}:${s.activeSeatId}` !== turn)) return s;
    const step: ReturnType<typeof auto.arenaExecuteSingleAiStep> = auto.arenaExecuteSingleAiStep(s, stage, casts);
    note(`rival ${stage} ${step.actionLabel ?? ''}`);
    s = step.nextState;
    if (step.waitingForPlayer) {
      s = settle(s);
      if (!s.winnerTeam && s.combat.attackers.length > 0) {
        const pairs = s.seats.PLAYER.battlefield.flatMap((b) => {
          const a = pick(s.combat.attackers);
          const atk = s.seats[me].battlefield.find((p) => p.instanceId === a);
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

if (fixed.length > 0) learnFixed();
const started = Date.now();
let played = 0;
let finished = 0;
let turns = 0;
let slowest = 0;
let slowSeed = 0;
const open: string[] = [];
const failures = new Map<string, { n: number; seed: number; at: string; trail: string[] }>();
for (let g = 0; g < Number(games) && Date.now() - started < BUDGET_MS; g += 1) {
  const seed = Number(firstSeed) + g;
  withSeed(seed, () => {
    const table = fixed.length > 0 ? [...fixed].sort(() => Math.random() - 0.5).map(built) : [];
    const drawn = table.length > 0 ? [] : COMMANDER ? [...Array.from({ length: 2600 }, () => pick(raws)), ...Array.from({ length: 12 }, () => pick(leaders))] : Array.from({ length: 500 }, () => pick(raws));
    const pool = drawn.flatMap((raw): DynamicMtgCardRecord[] => {
      const rec = compileScryfallCard(withPortuguese(raw));
      return rec ? [rec] : [];
    });
    registerDynamicCards(pool, false);
    const known = pool.filter(({ card }) => CARDS_BY_ID.has(card.id));
    known.forEach(({ card }) => getCardScripts(card));
    trail = [];
    const names: Record<string, string> = { PLAYER: table[0]?.name };
    const mine = table[0] ?? (COMMANDER ? commanderDeck(known) : { commander: undefined, deck: deckOf(known) });
    let s = duel.createArenaDuel({
      format: mode === 'COMMANDER_4' ? 'FFA4' : '1V1', difficulty: (2 + (seed % 3)) as 2 | 3 | 4, rulesMode: 'OFFICIAL_MTG', startingLifeMode: COMMANDER ? 'COMMANDER_40' : 'STANDARD',
      playerDeckCardIds: mine.deck, playerCommanderId: mine.commander, primaryOpponent: SEED_NPCS[0], activeLocation: null, requireCoinFlip: false,
    });
    s = { ...s, activeSeatId: 'PLAYER', phase: 'MAIN_1', mulligan: { ...s.mulligan, status: 'DONE' } };
    for (const sid of s.seatOrder.filter((x) => x !== 'PLAYER')) {
      const own = table[s.seatOrder.indexOf(sid)];
      names[sid] = own?.name;
      const { commander = null, deck } = own ? own : COMMANDER ? commanderDeck(known) : { deck: deckOf(known) };
      const rival = deck.map((id, i) => `${id}#${sid}${i}`).sort(() => Math.random() - 0.5);
      s = { ...s, seats: { ...s.seats, [sid]: { ...s.seats[sid], hand: rival.slice(0, 7), deck: rival.slice(7), battlefield: [], commanderCardId: commander, commanderInZone: Boolean(commander), commanderTax: 0 } } };
    }
    let cards = census(s);
    let total = [...cards.values()].reduce((a, b) => a + b, 0);
    let seated = s.seatOrder.length;
    played += 1;
    let last = '';
    try {
      for (let t = 0; t < (COMMANDER ? 110 : 60) && !s.winnerTeam; t += 1) {
        const t0 = Date.now();
        turnStarted = t0;
        s = s.activeSeatId === 'PLAYER' ? playerTurn(s) : rivalTurn(s);
        turns += 1;
        if (Date.now() - t0 > slowest) [slowest, slowSeed] = [Date.now() - t0, seed];
        last = `turno ${s.turn}`;
        JSON.stringify(s.stack);
        if (s.winnerTeam) break;
        const now = census(s);
        const left = s.seatOrder.filter((sid) => !s.seats[sid].eliminated).length;
        if (left !== seated) {
          // Whoever leaves takes their cards along.
          seated = left;
          cards = now;
          total = [...now.values()].reduce((a, b) => a + b, 0);
        }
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
      if (table.length > 0) {
        for (const sid of s.seatOrder) {
          const [w, n] = won.get(names[sid]) ?? [0, 0];
          won.set(names[sid], [w + (s.winnerTeam === s.seats[sid].teamId ? 1 : 0), n + 1]);
        }
        note(`fim ${names.PLAYER}`);
      }
      if (process.env.LOG) appendFileSync(process.env.LOG, `\n### semente ${seed}: ${s.seatOrder.map((x) => `${x} ${names[x] ?? ''}`).join(' x ')} -> ${s.winnerTeam ?? 'aberto'} turno ${s.turn}\n${s.log.join('\n')}\n`);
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
      failures.set(key, was ? { ...was, n: was.n + 1 } : { n: 1, seed, at: `${last} · ${text} · ${where}`, trail: trail.slice(-Number(process.env.LAST ?? 6)) });
    }
  });
}
console.warn = say;
if (won.size > 0) console.log([...won].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([n, [w, t]]) => `${n} ${w}/${t}`).join(' | '));
console.log([...used].map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`${played} partidas, ${turns} turnos, ${finished} com vencedor, turno mais lento ${slowest} ms (semente ${slowSeed}), ${Math.round((Date.now() - started) / 1000)} s`);
for (const { n, seed, at, trail: t } of [...failures.values()].sort((a, b) => b.n - a.n).slice(0, 25)) console.log(`✘ ${n}x (semente ${seed}) ${at}\n    ${t.join('\n    ')}`);
if (process.env.SHOW && shown) { console.log(shown.log.slice(-60).join("\n")); console.log(JSON.stringify(shown.stack), shown.phase, shown.seatOrder.map((x) => shown!.seats[x].battlefield.map((p) => duel.getArenaPermanentCardDef(p)?.name ?? p.cardId).join("; ")).join("\n")); };
for (const line of open) console.log(`… sem vencedor: ${line}`);
process.exitCode = failures.size > 0 ? 1 : 0;
