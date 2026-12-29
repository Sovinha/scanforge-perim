// Sala online, passando pela própria rota: encontrar partida, mãos iniciais, respostas, quedas e jogos inteiros.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import raws from './helpers/realCards.json';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { MTG_FORMATS, getDeckFormatIssue } from '../formats';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { compileScryfallCard } from '../scryfallCard';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import { canActivateAbilityNow } from '../arenaAutomation';
import { extractCardId } from '../duelTypes';
import { arenaCanAttack, arenaCanBlock, isCardEligibleForHandReveal, type ArenaDuelState, type SeatId } from '../arenaDuel';
import { handCastBlock, type PvpLobbyRoom, type PvpPresence, type PvpRoomView } from '../pvpPlay';
import type { PvpRoom } from '../pvpRooms';
import { LOTS, NO_MANA, perm } from './helpers/duelTrace';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scanforge-pvp-'));
process.env.SCANFORGE_DATA_DIR = dir;
process.env.SESSION_SECRET ??= 'segredo-so-do-teste-com-mais-de-32-letras';
const route = import('@/app/api/pvp-room/route');
const auth = import('@/app/api/auth/route');

const names = ['Mutavault', "Thespian's Stage", 'Walking Ballista', 'Mirror Entity', 'Drudge Skeletons', 'Blazing Rootwalla', "Seer's Lantern", 'Izzet Charm', 'Liliana of the Veil', 'Wizard Class', 'Ash Barrens', 'Smothering Tithe', 'Clone', 'Opt', 'Demonic Tutor'];
const extra = (raws as Array<{ name: string }>).filter((r) => names.includes(r.name));
const records = extra.map((r) => compileScryfallCard({ ...r, image_uris: { normal: 'x' } } as never)) as DynamicMtgCardRecord[];
const id = (name: string) => records.find((r) => r.exactName === name)!.card.id;
const ability = (cardId: string, n = 0) => parseCardActivatedAbilities(CARDS_BY_ID.get(cardId)!)[n].id;

interface Reply {
  status: number;
  error?: string;
  token?: string;
  room?: PvpRoomView;
  presence?: PvpPresence;
  rooms?: PvpLobbyRoom[];
  cards?: DynamicMtgCardRecord[];
}
let turn = 0;
/** Every call comes from another address, so the limits per visitor stay out of the way. */
const headers = (extra: Record<string, string> = {}) => ({ 'Content-Type': 'application/json', 'x-real-ip': `10.${(turn >> 16) & 255}.${(turn >> 8) & 255}.${turn++ & 255}`, ...extra });
const call = async (body: Record<string, unknown>, cookie = ''): Promise<Reply> => {
  const res = await (await route).POST(new Request('http://localhost/api/pvp-room', { method: 'POST', headers: headers({ cookie }), body: JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) };
};
const get = async (query: string, token = ''): Promise<Reply> => {
  const res = await (await route).GET(new Request(`http://localhost/api/pvp-room?${query}`, { headers: headers({ 'x-seat-token': token }) }));
  return { status: res.status, ...(await res.json()) };
};
const account = async (username: string): Promise<string> => {
  const res = await (await auth).POST(new Request('http://localhost/api/auth', { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'register', username, password: 'uma-senha-boa' }) }));
  return res.headers.get('set-cookie')!.split(';')[0];
};
const rooms = () => (globalThis as unknown as { __scanforgePvpRoomsV3: Map<string, PvpRoom> }).__scanforgePvpRoomsV3;

/** A legal deck out of the site's own cards. */
function legalDeck(): { formatId: string; deckCardIds: string[] } {
  for (const format of MTG_FORMATS.filter((f) => !f.hasCommanderZone)) {
    const basics = Array.from({ length: 24 }, () => 'mountain');
    const deck = [...basics];
    for (const card of ALL_CARDS) {
      if (deck.length >= 60) break;
      if (card.type === 'LAND' || deck.includes(card.id)) continue;
      const next = [...deck, ...Array.from({ length: Math.min(4, 60 - deck.length) }, () => card.id)];
      const entries = [...new Set(next)].map((cardId) => ({ cardId, qty: next.filter((c) => c === cardId).length }));
      const issue = getDeckFormatIssue(entries, format.id);
      if (!issue || (next.length < 60 && /60/.test(issue))) deck.push(...next.slice(deck.length));
    }
    const entries = [...new Set(deck)].map((cardId) => ({ cardId, qty: deck.filter((c) => c === cardId).length }));
    if (!getDeckFormatIssue(entries, format.id)) return { formatId: format.id, deckCardIds: deck };
  }
  throw new Error('nenhum deck legal com as cartas do site');
}

async function openRoom({ skipHands = true, seriesFormat = 'BO1' } = {}) {
  const deck = legalDeck();
  const host = await call({ action: 'create', playerName: 'Ana', seriesFormat, ...deck });
  assert.equal(host.status, 200, host.error);
  const code = host.room!.code;
  const guest = await call({ action: 'join', code, playerName: 'Bia', ...deck });
  assert.equal(guest.status, 200, guest.error);
  const room = rooms().get(code)!;
  if (skipHands) room.opening = null;
  type Seat = ArenaDuelState['seats']['PLAYER'];
  /** Hands start empty, so nobody is asked for an answer that isn't part of the test. */
  const table = (mine: Partial<Seat>, theirs: Partial<Seat>) => {
    const { seats } = room.state!;
    room.waiting = null;
    room.ending = false;
    room.state = {
      ...room.state!,
      stack: [],
      turn: 5,
      phase: 'MAIN_1',
      activeSeatId: 'PLAYER',
      startingSeatId: 'PLAYER',
      combat: { defenderSeatId: null, attackers: [], blockers: [] },
      seats: {
        ...seats,
        PLAYER: { ...seats.PLAYER, manaPool: NO_MANA, battlefield: [], hand: [], ...mine },
        AI_1: { ...seats.AI_1, manaPool: NO_MANA, battlefield: [], hand: [], ...theirs },
      },
    };
  };
  const as = (token: string) => (body: Record<string, unknown>) => call({ code, token, ...body });
  return { code, room, table, ana: as(host.token!), bia: as(guest.token!), tokens: [host.token!, guest.token!], state: () => room.state! };
}
const on = (key: string, cardId: string, seat: SeatId = 'PLAYER') => perm(key, cardId, seat);
const find = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);

/** Answers whatever was asked, sometimes with nothing. */
function pickAnswer(s: ArenaDuelState): Record<string, unknown> {
  const rev = s.pendingHandReveal;
  if (!rev) return { action: 'answer', away: s.pendingScry!.cardIds.map((_, i) => i % 2 === 0) };
  if (rev.options) return { action: 'answer', answer: 0 };
  const ids = rev.cards ?? s.seats[rev.targetSeatId].hand;
  const at = ids.findIndex((h) => isCardEligibleForHandReveal(CARDS_BY_ID.get(extractCardId(h))!, rev.action));
  return { action: 'answer', answer: at < 0 ? null : at };
}

/** Plays whatever the screen would offer, in a simple order. */
function pickMove(view: PvpRoomView): Record<string, unknown> | null {
  if (view.status === 'SIDEBOARDING') return view.iAmReady ? null : { action: 'sideboard' };
  const s = view.state!;
  const me = s.seats.PLAYER;
  if (view.opening) return s.mulligan.status === 'DONE' ? null : { action: 'keep' };
  if (view.waiting && !view.waiting.mine) return null;
  if (!view.waiting && s.activeSeatId !== 'PLAYER') return null;
  if (view.waiting?.kind === 'CHOICE') return pickAnswer(s);
  if (view.waiting?.kind === 'BLOCK') {
    const blockers = me.battlefield.flatMap((b) => {
      const a = s.seats.AI_1.battlefield.find((p) => s.combat.attackers.includes(p.instanceId) && arenaCanBlock(b, p, s));
      return a ? [{ attackerId: a.instanceId, blockerId: b.instanceId }] : [];
    });
    return { action: 'block', blockers: blockers.slice(0, 2) };
  }
  const card = me.hand.find((h) => !handCastBlock(s, 'PLAYER', h));
  if (card) return { action: 'play_card', cardInstanceId: card };
  if (view.waiting) return { action: 'pass' };
  const attackerIds = me.battlefield.filter((p) => arenaCanAttack(p, s)).map((p) => p.instanceId);
  if (s.phase === 'MAIN_1' && attackerIds.length > 0) return { action: 'attack', attackerIds };
  return { action: 'end_turn' };
}

async function main() {
  await Promise.all([route, auth]);
  const room = await openRoom();
  registerDynamicCards(records, false);
  const tests: Array<[string, () => Promise<void>]> = [
    ['Shivan Dragon: paga com o terreno, vai para a pilha e resolve', async () => {
      room.table({ battlefield: [on('dra', 'shivan-dragon'), on('m1', 'mountain'), on('m2', 'mountain')] }, {});
      const r = await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') });
      assert.equal(r.status, 200, r.error);
      assert.equal(room.state().stack.length, 0, 'ninguém tinha resposta');
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1, 'só um terreno virou');
      assert.equal(find(room.state(), 'dra')?.tempPowerMod, 1);
    }],
    ['Ninguém usa a permanente do outro', async () => {
      room.table({ battlefield: [on('dra', 'shivan-dragon')], manaPool: LOTS }, { manaPool: LOTS });
      const r = await room.bia({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') });
      assert.equal(r.status, 409);
      assert.equal(room.state().stack.length, 0);
    }],
    ['O convidado usa habilidade no turno do dono da sala', async () => {
      room.table({}, { battlefield: [on('dra', 'shivan-dragon', 'AI_1')], manaPool: LOTS });
      assert.equal((await room.bia({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') })).status, 200);
    }],
    ['Sem mana, a resposta diz que não dá, e nada vira', async () => {
      room.table({ battlefield: [on('dra', 'shivan-dragon'), on('f1', 'forest')] }, {});
      const r = await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') });
      assert.equal(r.status, 409);
      assert.ok(r.error);
      assert.equal(find(room.state(), 'f1')?.tapped, false);
    }],
    ['Habilidade com alvo atinge o jogador ou a criatura escolhida', async () => {
      const ball = id('Walking Ballista');
      const ping = parseCardActivatedAbilities(CARDS_BY_ID.get(ball)!).find((a) => a.targetMode !== 'NONE')!.id;
      const counters = { ...perm('x', ball, 'PLAYER').counters, plusOne: 3 };
      room.table({ battlefield: [{ ...on('bal', ball), counters }] }, { battlefield: [on('dra', 'shivan-dragon', 'AI_1')] });
      const life = room.state().seats.AI_1.life;
      const r = await room.ana({ action: 'activate_ability', permId: 'bal', abilityId: ping, targetFace: 'OPPONENT' });
      assert.equal(r.status, 200, r.error);
      assert.equal(room.state().seats.AI_1.life, life - 1);
      await room.ana({ action: 'activate_ability', permId: 'bal', abilityId: ping, targetPermId: 'dra' });
      assert.equal(find(room.state(), 'dra')?.damageMarked, 1);
      const gone = await room.ana({ action: 'activate_ability', permId: 'bal', abilityId: ping, targetPermId: 'sumiu' });
      assert.equal(gone.status, 409, 'alvo que saiu não vira dano no jogador');
      assert.equal(room.state().seats.AI_1.life, life - 1);
    }],
    ['X escolhido por quem usa', async () => {
      const entity = id('Mirror Entity');
      room.table({ battlefield: [on('ent', entity)], manaPool: { ...NO_MANA, W: 5 } }, {});
      const r = await room.ana({ action: 'activate_ability', permId: 'ent', abilityId: ability(entity), xValue: 3 });
      assert.equal(r.status, 200, r.error);
      assert.equal(room.state().seats.PLAYER.manaPool.W, 2);
      room.table({ battlefield: [on('ent', entity)], manaPool: { ...NO_MANA, W: 5 } }, {});
      assert.equal((await room.ana({ action: 'activate_ability', permId: 'ent', abilityId: ability(entity), xValue: 9 })).status, 409, 'X maior que a mana');
    }],
    ['Terreno: Thespian\'s Stage vira cópia do terreno escolhido', async () => {
      const stage = id("Thespian's Stage");
      room.table({ battlefield: [on('st', stage), on('f1', 'forest')], manaPool: { ...NO_MANA, C: 2 } }, {});
      assert.equal((await room.ana({ action: 'activate_ability', permId: 'st', abilityId: ability(stage), targetPermId: 'f1' })).status, 200);
      assert.equal(find(room.state(), 'st')?.cardId, 'forest');
    }],
    ['Conjurar vira só os terrenos do custo, e sobra para a habilidade', async () => {
      room.table({ hand: ['shock#1'], battlefield: [on('dra', 'shivan-dragon'), on('m1', 'mountain'), on('m2', 'mountain')] }, {});
      const life = room.state().seats.AI_1.life;
      const cast = await room.ana({ action: 'play_card', cardInstanceId: 'shock#1', targetFace: 'OPPONENT' });
      assert.equal(cast.status, 200, cast.error);
      assert.equal(room.state().seats.AI_1.life, life - 2);
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1);
      assert.equal((await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') })).status, 200);
    }],
    ['Equipar cobra o custo, só na sua fase principal e em criatura sua', async () => {
      const board = { battlefield: [on('pla', 'cranial-plating'), on('orn', 'ornithopter'), on('s1', 'swamp'), on('s2', 'swamp')] };
      room.table(board, { battlefield: [on('dra', 'shivan-dragon', 'AI_1')] });
      assert.equal((await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'dra' })).status, 409);
      const r = await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'orn' });
      assert.equal(r.status, 200, r.error);
      assert.equal(find(room.state(), 'pla')?.equippedToPermId, 'orn');
      assert.equal((await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'orn' })).status, 409, 'já está nela');
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1);
      room.table({}, { battlefield: [on('pl2', 'cranial-plating', 'AI_1'), on('or2', 'ornithopter', 'AI_1')], manaPool: LOTS });
      assert.equal((await room.bia({ action: 'equip', permId: 'pl2', targetPermId: 'or2' })).status, 409, 'fora do turno dela');
    }],
    ['O rival com resposta na mão é perguntado, e a dele resolve primeiro', async () => {
      room.table({ hand: ['shivan-dragon#1'], manaPool: LOTS }, { hand: ['shock#9'], battlefield: [on('m9', 'mountain', 'AI_1')] });
      const cast = await room.ana({ action: 'play_card', cardInstanceId: 'shivan-dragon#1' });
      assert.deepEqual(cast.room!.waiting, { kind: 'STACK', mine: false });
      assert.equal((await room.ana({ action: 'pass' })).status, 409, 'quem conjurou não resolve sozinho');
      assert.equal((await room.ana({ action: 'end_turn' })).status, 409);
      const life = room.state().seats.PLAYER.life;
      const reply = await room.bia({ action: 'play_card', cardInstanceId: 'shock#9', targetFace: 'OPPONENT' });
      assert.equal(reply.status, 200, reply.error);
      assert.equal(room.state().seats.PLAYER.life, life - 2);
      assert.ok(room.state().seats.PLAYER.battlefield.some((p) => p.cardId === 'shivan-dragon'), 'sem mais respostas, o dragão entra');
    }],
    ['Passar deixa resolver; depois de 45 s sem resposta a mesa anda', async () => {
      room.table({ hand: ['shivan-dragon#1'], manaPool: LOTS }, { hand: ['shock#9'], manaPool: LOTS });
      await room.ana({ action: 'play_card', cardInstanceId: 'shivan-dragon#1' });
      room.room.updatedAt -= 46_000;
      assert.equal((await room.ana({ action: 'pass' })).status, 200);
      assert.equal(room.state().stack.length, 0);
    }],
    ['Combate: bloqueio, truque depois do bloqueio e dano', async () => {
      room.table({ battlefield: [on('dra', 'shivan-dragon'), on('m1', 'mountain')] }, { battlefield: [on('dr2', 'shivan-dragon', 'AI_1')] });
      const atk = await room.ana({ action: 'attack', attackerIds: ['dra'] });
      assert.deepEqual(atk.room!.waiting, { kind: 'BLOCK', mine: false }, atk.error);
      const block = await room.bia({ action: 'block', blockers: [{ attackerId: 'dra', blockerId: 'dr2' }] });
      assert.deepEqual(block.room!.waiting, { kind: 'TRICK', mine: false }, 'Ana pode dar +1/+0');
      assert.equal((await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') })).status, 200);
      assert.equal(room.state().phase, 'MAIN_2');
      assert.equal(find(room.state(), 'dr2'), undefined);
    }],
    ['Fim do turno: o rival com mágica instantânea pode agir antes', async () => {
      room.table({}, { hand: ['shock#9'], manaPool: LOTS });
      const end = await room.ana({ action: 'end_turn' });
      assert.deepEqual(end.room!.waiting, { kind: 'END', mine: false });
      assert.equal(room.state().activeSeatId, 'PLAYER');
      await room.bia({ action: 'pass' });
      assert.equal(room.state().activeSeatId, 'AI_1');
    }],
    ['Cada um vê a mesa do seu lado e nunca a mão do outro', async () => {
      room.table({ hand: ['shivan-dragon#1'] }, { hand: ['shock#9'] });
      const [a, b] = await Promise.all(room.tokens.map((token) => get(`code=${room.code}`, token)));
      assert.deepEqual(a.room!.state!.seats.PLAYER.hand, ['shivan-dragon#1']);
      assert.deepEqual(b.room!.state!.seats.PLAYER.hand, ['shock#9']);
      assert.equal(b.room!.state!.seats.PLAYER.name, 'Bia');
      assert.equal(b.room!.state!.activeSeatId, 'AI_1');
      assert.equal(JSON.stringify(a.room!.state).includes('shock#9'), false);
      assert.equal(JSON.stringify(b.room!.state).includes('shivan-dragon#1'), false);
      assert.equal((await get(`code=${room.code}`, 'x'.repeat(32))).status, 403);
      const same = await get(`code=${room.code}&since=${a.room!.version}`, room.tokens[0]);
      assert.equal(same.room, undefined, 'nada mudou');
      assert.ok(same.presence);
    }],
    ['Uma vez por turno vale também na tela do convidado', async () => {
      const wall = id('Blazing Rootwalla');
      room.table({}, { battlefield: [on('wal', wall, 'AI_1')], manaPool: LOTS });
      const used = await room.bia({ action: 'activate_ability', permId: 'wal', abilityId: ability(wall) });
      assert.equal(used.status, 200, used.error);
      const { state } = (await get(`code=${room.code}`, room.tokens[1])).room!;
      assert.equal(canActivateAbilityNow(state!, 'PLAYER', 'wal', parseCardActivatedAbilities(CARDS_BY_ID.get(wall)!)[0]), false);
    }],
    ['Cartas importadas: só chegam as que o jogador já pode ver', async () => {
      const ball = id('Walking Ballista');
      room.table({}, { battlefield: [on('bal', ball, 'AI_1')], hand: [`${id('Mirror Entity')}#1`] });
      const got = await get(`code=${room.code}&cards=${ball},${id('Mirror Entity')}`, room.tokens[0]);
      assert.deepEqual(got.cards!.map((c) => c.exactName), ['Walking Ballista']);
    }],
    ['Mãos iniciais: trocar, escolher o fundo e só então jogar', async () => {
      const o = await openRoom({ skipHands: false });
      const first = o.state().activeSeatId === 'PLAYER' ? o.ana : o.bia;
      assert.equal((await first({ action: 'end_turn' })).status, 409);
      const again = await o.ana({ action: 'mulligan' });
      assert.equal(again.room!.state!.mulligan.cardsToBottom, 1);
      assert.equal(again.room!.state!.seats.PLAYER.hand.length, 7);
      assert.equal((await o.ana({ action: 'keep' })).status, 409, 'falta escolher uma para o fundo');
      const drop = o.state().seats.PLAYER.hand[2];
      assert.equal((await o.ana({ action: 'keep', bottomIds: [drop] })).status, 200);
      assert.equal(o.state().seats.PLAYER.hand.length, 6);
      assert.equal(o.state().seats.PLAYER.deck.at(-1), drop);
      const go = await o.bia({ action: 'keep' });
      assert.equal(go.room!.opening, false);
      assert.equal((await first({ action: 'end_turn' })).status, 200);
    }],
    ['Lobby: jogar agora junta dois jogadores do mesmo formato', async () => {
      const deck = legalDeck();
      const cookie = await account('carla');
      const wait = await call({ action: 'quick', playerName: 'ignorado', ...deck }, cookie);
      assert.equal(wait.room!.status, 'WAITING');
      const seen = (await get('lobby=1')).rooms!.find((r) => r.code === wait.room!.code)!;
      assert.equal(seen.hostName, 'carla');
      assert.deepEqual(seen.hostRecord, { wins: 0, losses: 0 });
      assert.equal((await call({ action: 'quick', ...deck }, cookie)).room!.status, 'WAITING', 'não joga contra si mesma');
      const hidden = await call({ action: 'create', playerName: 'Privada', ...deck });
      assert.equal((await get('lobby=1')).rooms!.some((r) => r.code === hidden.room!.code), false);
      const pair = await call({ action: 'quick', playerName: 'Davi', ...deck }, await account('davi'));
      assert.equal(pair.room!.code, wait.room!.code);
      assert.equal(pair.room!.counted, true);
      const end = await call({ code: pair.room!.code, token: pair.token, action: 'concede' });
      assert.equal(end.room!.status, 'FINISHED');
      const { readCloudDb } = await import('../cloudStore');
      const { users } = readCloudDb();
      assert.deepEqual([users.carla.pvp, users.davi.pvp], [{ wins: 1, losses: 0 }, { wins: 0, losses: 1 }]);
    }],
    ['Vidência no meio do efeito: só quem usou vê e escolhe', async () => {
      const o = await openRoom();
      const lantern = id("Seer's Lantern");
      for (const [who, send, rival] of [['PLAYER', o.ana, o.bia], ['AI_1', o.bia, o.ana]] as const) {
        const side = { battlefield: [on('lan', lantern, who)], manaPool: LOTS, deck: ['shivan-dragon#top', 'mountain#b', 'mountain#c'] };
        o.table(who === 'PLAYER' ? side : {}, who === 'PLAYER' ? {} : side);
        const asked = await send({ action: 'activate_ability', permId: 'lan', abilityId: ability(lantern) });
        assert.equal(asked.status, 200, asked.error);
        assert.deepEqual(asked.room!.waiting, { kind: 'CHOICE', mine: true });
        assert.deepEqual(asked.room!.state!.pendingScry!.cardIds, ['shivan-dragon#top']);
        assert.equal(asked.room!.state!.pendingScry!.seatId, 'PLAYER', 'quem olha é sempre PLAYER');
        const other = await rival({ action: 'emote', emote: 'Oi!' });
        assert.deepEqual(other.room!.waiting, { kind: 'CHOICE', mine: false });
        assert.equal(other.room!.state!.pendingScry, null);
        assert.ok(!JSON.stringify(other.room).includes('shivan-dragon#top'), 'o rival não vê a carta');
        assert.equal((await rival({ action: 'answer', away: [true] })).status, 409);
        assert.equal((await rival({ action: 'pass' })).status, 409, 'ainda há tempo para escolher');
        assert.equal((await send({ action: 'end_turn' })).status, 409, 'primeiro a escolha');
        const done = await send({ action: 'answer', away: [true] });
        assert.equal(done.status, 200, done.error);
        assert.equal(done.room!.waiting, null);
        assert.deepEqual(o.state().seats[who].deck, ['mountain#b', 'mountain#c', 'shivan-dragon#top']);
      }
    }],
    ['Vidência: a ordem do topo vem de quem escolheu, e lixo no pedido não muda o grimório', async () => {
      const deck = ['shivan-dragon#a', 'mountain#b', 'mountain#c', 'mountain#d'];
      for (const [order, expected] of [
        [[2, 0], ['mountain#c', 'shivan-dragon#a', 'mountain#d', 'mountain#b']],
        [undefined, ['shivan-dragon#a', 'mountain#c', 'mountain#d', 'mountain#b']],
        [[2, 2, 99, -1, 'x', null], ['mountain#c', 'shivan-dragon#a', 'mountain#d', 'mountain#b']],
        ['2,0', ['shivan-dragon#a', 'mountain#c', 'mountain#d', 'mountain#b']],
      ] as const) {
        const o = await openRoom();
        o.table({}, { deck: [...deck] });
        o.room.state = { ...o.state(), pendingScry: { id: 'v', seatId: 'AI_1', sourceCardName: 'Teste', kind: 'SCRY', cardIds: deck.slice(0, 3) } };
        o.room.waiting = { kind: 'CHOICE', slot: 2, since: Date.now() } as never;
        const done = await o.bia({ action: 'answer', away: [false, true, false], order });
        assert.equal(done.status, 200, done.error);
        assert.deepEqual(o.state().seats.AI_1.deck, expected, JSON.stringify(order));
      }
    }],
    ['Convite: quem abre o link vê quem chamou, e só enquanto a sala espera', async () => {
      const { readInvite } = await import('../pvpRooms');
      const { getLoanDeck, LOAN_DECKS } = await import('../loanDecks');
      const { expandMainDeckIds } = await import('../matchSeries');
      const mine = legalDeck();
      const host = await call({ action: 'create', playerName: 'Ana', seriesFormat: 'BO3', ...mine });
      const code = host.room!.code;
      const invite = readInvite(` ${code.toLowerCase()} `)!;
      assert.deepEqual([invite.code, invite.open, invite.hostName, invite.formatId, invite.seriesFormat], [code, true, 'Ana', mine.formatId, 'BO3']);
      assert.ok(!JSON.stringify(invite).includes(host.token!), 'o convite não leva o acesso à cadeira');
      const loan = getLoanDeck(LOAN_DECKS[0].id, mine.formatId as never)!;
      const guest = await call({ action: 'join', code, playerName: 'Bia', deckCardIds: expandMainDeckIds(loan), sideboardCardIds: [], commanderCardId: loan.commanderCardId });
      assert.equal(guest.status, 200, guest.error);
      assert.equal(readInvite(code)!.open, false);
      for (const bad of [undefined, '', 'NADA00', ['a', 'b'], { a: 1 }]) assert.equal(readInvite(bad), null);
    }],
    ['Cada jogador descarta: um depois do outro, cada um escolhe a sua', async () => {
      const o = await openRoom();
      const lili = id('Liliana of the Veil');
      const walker = { ...on('lili', lili), counters: { ...perm('x', lili, 'PLAYER').counters, loyalty: 3 } };
      o.table({ battlefield: [walker], hand: ['mountain#1', 'shivan-dragon#1'] }, { hand: ['shivan-dragon#2', 'mountain#2', 'mountain#3'] });
      const { getPlaneswalkerAbilities } = await import('../arenaDuel');
      const plus = getPlaneswalkerAbilities(CARDS_BY_ID.get(lili)!)[0];
      const asked = await o.ana({ action: 'activate_loyalty', permId: 'lili', loyaltyMode: (plus as { mode?: string; id?: string }).mode ?? (plus as { id?: string }).id });
      assert.equal(asked.status, 200, asked.error);
      assert.equal(asked.room!.waiting?.mine, true, JSON.stringify(asked.room!.waiting));
      const second = await o.ana({ action: 'answer', answer: 1 });
      assert.deepEqual(o.state().seats.PLAYER.hand, ['mountain#1']);
      assert.deepEqual(second.room!.waiting, { kind: 'CHOICE', mine: false });
      assert.equal((await o.bia({ action: 'answer', answer: 7 })).status, 409, 'posição que não existe');
      assert.equal((await o.bia({ action: 'answer', answer: null })).status, 409, 'não dá para recusar');
      const end = await o.bia({ action: 'answer', answer: 0 });
      assert.equal(end.status, 200, end.error);
      assert.deepEqual(o.state().seats.AI_1.hand, ['mountain#2', 'mountain#3']);
      assert.equal(end.room!.waiting, null);
    }],
    ['Mão revelada: só quem usou vê, e escolhe entre as que valem', async () => {
      const o = await openRoom();
      o.table({}, { hand: ['duress#1'], manaPool: LOTS });
      o.room.state = { ...o.state(), activeSeatId: 'AI_1', seats: { ...o.state().seats, PLAYER: { ...o.state().seats.PLAYER, hand: ['shivan-dragon#1', 'cranial-plating#1', 'mountain#1'] } } };
      const r = await o.bia({ action: 'play_card', cardInstanceId: 'duress#1', targetFace: 'OPPONENT' });
      assert.equal(r.status, 200, r.error);
      assert.deepEqual(r.room!.waiting, { kind: 'CHOICE', mine: true });
      const rev = r.room!.state!.pendingHandReveal!;
      assert.ok(JSON.stringify(rev.options ?? r.room!.state!.seats.AI_1.hand).includes('cranial-plating'));
      if (!rev.options) {
        assert.equal((await o.bia({ action: 'answer', answer: 0 })).status, 409, 'criatura não vale');
        assert.equal((await o.bia({ action: 'answer', answer: null })).status, 409, 'há carta que vale');
      }
      const end = await o.bia({ action: 'answer', answer: rev.options ? 0 : 1 });
      assert.equal(end.status, 200, end.error);
      assert.deepEqual(o.state().seats.PLAYER.hand, ['shivan-dragon#1', 'mountain#1']);
      assert.ok(!JSON.stringify(end.room!.state).includes('shivan-dragon#1'), 'depois a mão volta a ser secreta');
    }],
    ['Efeitos da mesa: chegam sem nome de carta e só os tipos mostrados', async () => {
      const o = await openRoom();
      o.table({ hand: ['mountain#1'], manaPool: LOTS }, {});
      const secret = { label: 'Comprou Shivan Dragon', cardId: 'shivan-dragon', popupText: 'Shivan Dragon', seatId: 'PLAYER' };
      const queue = [
        { id: 'fx-9001', type: 'STRIKE_DAMAGE', value: -3, ...secret },
        { id: 'fx-9002', type: 'SEGREDO', ...secret },
      ];
      o.room.state = { ...o.state(), eventQueue: queue as never };
      const r = await o.ana({ action: 'play_card', cardInstanceId: 'mountain#1' });
      assert.equal(r.status, 200, r.error);
      const events = r.room!.state!.eventQueue;
      assert.ok(events.some((e) => e.id === 'fx-9001') && events.every((e) => e.label === '' && !('cardId' in e) && (e.type as string) !== 'SEGREDO'));
      assert.ok(!/shivan/i.test(JSON.stringify(events)), JSON.stringify(events));
    }],
    ['Busca sem revelar: o rival não fica sabendo a carta', async () => {
      const o = await openRoom();
      const tutor = `${id('Demonic Tutor')}#1`;
      o.table({ hand: [tutor], manaPool: LOTS, deck: ['mountain#a', 'shivan-dragon#a', 'forest#a'] }, {});
      const r = await o.ana({ action: 'play_card', cardInstanceId: tutor });
      assert.equal(r.status, 200, r.error);
      const { cards } = r.room!.state!.pendingHandReveal!;
      await o.ana({ action: 'answer', answer: cards!.findIndex((c) => c.startsWith('shivan')) });
      assert.ok(o.state().seats.PLAYER.hand[0].startsWith('shivan-dragon'));
      assert.ok(!o.state().log.some((l) => /Shivan/.test(l)), o.state().log.slice(-3).join(' / '));
    }],
    ['Busca no grimório e cópia escolhida', async () => {
      const o = await openRoom();
      o.table({}, { hand: [`${id('Clone')}#1`], manaPool: LOTS, battlefield: [on('b1', 'typhoid-rats', 'AI_1')], landsPlayedThisTurn: 0 });
      o.room.state = { ...o.state(), activeSeatId: 'AI_1', seats: { ...o.state().seats, PLAYER: { ...o.state().seats.PLAYER, battlefield: [on('dra', 'shivan-dragon')] } } };
      const clone = await o.bia({ action: 'play_card', cardInstanceId: `${id('Clone')}#1` });
      assert.equal(clone.status, 200, clone.error);
      const { options } = clone.room!.state!.pendingHandReveal!;
      const at = options!.findIndex((x) => x.cardId === 'typhoid-rats');
      assert.ok(at >= 0 && options!.some((x) => x.cardId === 'shivan-dragon'));
      await o.bia({ action: 'answer', answer: at });
      assert.equal(o.state().seats.AI_1.battlefield.filter((p) => p.cardId.startsWith('typhoid-rats')).length, 2, 'virou a que foi escolhida, não a mais forte');

      o.table({ hand: [`${id('Ash Barrens')}#1`], manaPool: LOTS, deck: ['mountain#a', 'shivan-dragon#a', 'forest#a', 'island#a'] }, {});
      const { getHandPlays } = await import('../arenaDuel');
      const plays = getHandPlays(o.state(), 'PLAYER', `${id('Ash Barrens')}#1`);
      const i = plays.findIndex((p) => p.kind === 'ABILITY');
      const search = await o.ana({ action: 'play_card', cardInstanceId: `${id('Ash Barrens')}#1`, playIndex: i, playLabel: plays[i].label });
      assert.equal(search.status, 200, search.error);
      if (search.room!.waiting) {
        const cards = search.room!.state!.pendingHandReveal!.cards!;
        assert.ok(!cards.some((c) => c.startsWith('shivan')), 'só terrenos básicos');
        await o.ana({ action: 'answer', answer: cards.findIndex((c) => c.startsWith('forest')) });
        assert.ok(o.state().seats.PLAYER.hand.some((c) => c.startsWith('forest')));
      } else assert.fail('a busca não perguntou');
    }],
    ['"Pode pagar" é perguntado a quem paga, mesmo fora da vez', async () => {
      const o = await openRoom();
      o.table({ battlefield: [on('tithe', id('Smothering Tithe'))] }, { battlefield: [on('f1', 'forest', 'AI_1'), on('f2', 'forest', 'AI_1')], deck: ['mountain#x', 'mountain#y'] });
      const r = await o.ana({ action: 'end_turn' });
      assert.equal(r.status, 200, r.error);
      assert.deepEqual(r.room!.waiting, { kind: 'CHOICE', mine: false }, 'a compra da Bia pergunta à Bia');
      await o.bia({ action: 'answer', answer: 1 });
      assert.equal(o.state().seats.PLAYER.battlefield.filter((p) => p.isToken).length, 1, 'não pagou: Tesouro');
      assert.equal(o.room.waiting, null);
    }],
    ['Fim do turno com mais de 7 cartas: a pessoa escolhe o descarte', async () => {
      const o = await openRoom();
      const hand = Array.from({ length: 9 }, (_, i) => `shivan-dragon#${i}`);
      o.table({ hand }, {});
      const r = await o.ana({ action: 'end_turn' });
      assert.deepEqual(r.room!.waiting, { kind: 'CHOICE', mine: true });
      assert.equal(o.state().activeSeatId, 'PLAYER');
      await o.ana({ action: 'answer', answer: 0 });
      await o.ana({ action: 'answer', answer: 0 });
      assert.deepEqual(o.state().seats.PLAYER.hand, hand.slice(2));
      assert.equal(o.state().activeSeatId, 'AI_1', 'e o turno passa');
      o.table({ hand, battlefield: [on('wiz', id('Wizard Class'))] }, {});
      await o.ana({ action: 'end_turn' });
      assert.equal(o.state().seats.PLAYER.hand.length, 9, 'sem limite de mão, ninguém descarta');
      assert.equal(o.state().activeSeatId, 'AI_1');
    }],
    ['Quem some no meio de uma escolha não trava a mesa', async () => {
      const o = await openRoom();
      o.table({ hand: Array.from({ length: 9 }, (_, i) => `shivan-dragon#${i}`) }, {});
      await o.ana({ action: 'end_turn' });
      assert.equal((await o.bia({ action: 'pass' })).status, 409);
      o.room.updatedAt -= 121_000;
      const r = await o.bia({ action: 'pass' });
      assert.equal(r.status, 200, r.error);
      assert.equal(o.state().seats.PLAYER.hand.length, 7);
      assert.equal(o.state().activeSeatId, 'AI_1');
      assert.equal(o.state().absentSeatId, undefined, 'na próxima ela volta a escolher');
    }],
    ['Rival que some: a vitória só pode ser pedida depois de 2 minutos', async () => {
      const o = await openRoom();
      o.table({}, {});
      await o.ana({ action: 'end_turn' });
      assert.equal((await o.ana({ action: 'claim_win' })).status, 409);
      o.room.players[2]!.lastSeen -= 121_000;
      const won = await o.ana({ action: 'claim_win' });
      assert.equal(won.room!.status, 'FINISHED');
      assert.equal(won.room!.myWins, 1);
      await o.ana({ action: 'rematch' });
      const again = await o.bia({ action: 'rematch' });
      assert.equal(again.room!.status, 'PLAYING');
      assert.equal(again.room!.opening, true);
      assert.equal(o.state().activeSeatId, 'AI_1', 'quem perdeu começa');
    }],
    ['Sala de carreira só junta carreiras do mesmo formato', async () => {
      const deck = { ...legalDeck(), career: true };
      const other = MTG_FORMATS.find((f) => f.id !== deck.formatId && !f.hasCommanderZone)!.id;
      const host = await call({ action: 'quick', playerName: 'Ana', seriesFormat: 'BO3', ...deck });
      assert.equal(host.room!.seriesFormat, 'BO1', 'sempre uma partida');
      assert.equal(host.room!.career!.theirPower, 0);
      const code = host.room!.code;
      const listed = (await get('lobby=1')).rooms!.find((r) => r.code === code)!;
      assert.ok(listed.careerPower! > 0);
      const plain = await call({ action: 'join', code, playerName: 'Bia', ...deck, career: undefined });
      assert.match(plain.error!, /carreira/);
      assert.match((await call({ action: 'join', code, playerName: 'Bia', ...deck, formatId: other })).error!, /carreiras em/);
      const normal = await call({ action: 'quick', playerName: 'Caio', ...deck, career: undefined });
      assert.notEqual(normal.room!.code, code, 'a fila normal não entra na de carreira');
      assert.equal(normal.room!.career, null);
      const open = await call({ action: 'create', playerName: 'Davi', ...deck, career: undefined });
      assert.match((await call({ action: 'join', code: open.room!.code, playerName: 'Bia', ...deck })).error!, /não é de carreira/);
      const guest = await call({ action: 'quick', playerName: 'Bia', ...deck });
      assert.equal(guest.room!.code, code);
      const { matchId, myPower, theirPower } = guest.room!.career!;
      assert.ok(myPower > 0 && myPower === theirPower);
      const ana = (body: Record<string, unknown>) => call({ code, token: host.token, ...body });
      const bia = (body: Record<string, unknown>) => call({ code, token: guest.token, ...body });
      assert.equal((await bia({ action: 'concede' })).room!.career!.matchId, matchId);
      await ana({ action: 'rematch' });
      const again = await bia({ action: 'rematch' });
      assert.equal(again.room!.status, 'PLAYING');
      assert.notEqual(again.room!.career!.matchId, matchId, 'a revanche é outro duelo');
      await call({ code: open.room!.code, token: open.token, action: 'leave' });
    }],
    ['Reiniciar o site não acaba com a partida', async () => {
      const { saveRoomsNow } = await import('../pvpRooms');
      saveRoomsNow();
      const saved = JSON.parse(fs.readFileSync(path.join(dir, 'pvp-rooms.json'), 'utf8')) as { rooms: PvpRoom[] };
      const back = saved.rooms.find((r) => r.code === room.code)!;
      assert.equal(back.players[1].token, room.tokens[0]);
      rooms().set(room.code, back);
      assert.equal((await get(`code=${room.code}`, room.tokens[0])).status, 200);
      rooms().set(room.code, room.room);
    }],
    ['Partidas inteiras entre dois jogadores terminam sem travar', async () => {
      const reasons: Record<string, number> = {};
      for (let n = 0; n < 12; n += 1) {
        const o = await openRoom({ skipHands: false, seriesFormat: n % 3 === 0 ? 'BO3' : 'BO1' });
        const seats = [o.ana, o.bia];
        let steps = 0;
        for (; o.room.status !== 'FINISHED'; steps += 1) {
          assert.ok(steps < 6000, `travou no turno ${o.state().turn}, fase ${o.state().phase}, espera ${JSON.stringify(o.room.waiting)}`);
          let moved = false;
          for (const [i, send] of seats.entries()) {
            const view = (await get(`code=${o.code}`, o.tokens[i])).room!;
            const move = pickMove(view);
            if (!move) continue;
            const r = await send(move);
            if (r.status === 200) moved = true;
            else {
              const key = `${move.action}: ${r.error}`;
              reasons[key] = (reasons[key] ?? 0) + 1;
              // What the screen offers must be accepted; when it isn't, the turn still goes on.
              const back = await send({ action: view.waiting ? 'pass' : 'end_turn' });
              if (back.status === 200) moved = true;
            }
            break;
          }
          assert.ok(moved, `ninguém pode agir: ${JSON.stringify(o.room.waiting)} ${o.state().phase}`);
        }
      }
      assert.deepEqual(reasons, {});
    }],
  ];
  let failed = 0;
  for (const [name, run] of tests) {
    try {
      await run();
      console.log(`✔ ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`✘ ${name}\n   ${(error as Error).message.split('\n').slice(0, 8).join('\n   ')}`);
    }
  }
  console.log(failed === 0 ? `\n✔ ${tests.length} testes da sala online` : `\n✘ ${failed} de ${tests.length} falharam`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(failed > 0 ? 1 : 0);
}
void main();
