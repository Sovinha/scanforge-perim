// Sala online: habilidades ativadas pedidas pelos dois jogadores, passando pela própria rota.
import assert from 'node:assert/strict';
import { POST } from '@/app/api/pvp-room/route';
import raws from './helpers/realCards.json';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { MTG_FORMATS, getDeckFormatIssue } from '../formats';
import { registerDynamicCards, type DynamicMtgCardRecord } from '../dynamicCards';
import { compileScryfallCard } from '../scryfallCard';
import { parseCardActivatedAbilities } from '../activatedAbilities';
import type { ArenaDuelState, SeatId } from '../arenaDuel';
import { LOTS, NO_MANA, perm } from './helpers/duelTrace';

const names = ['Mutavault', "Thespian's Stage", 'Walking Ballista', 'Mirror Entity', 'Drudge Skeletons'];
const extra = (raws as Array<{ name: string }>).filter((r) => names.includes(r.name));
const records = extra.map((r) => compileScryfallCard({ ...r, image_uris: { normal: 'x' } } as never)) as DynamicMtgCardRecord[];
const id = (name: string) => records.find((r) => r.exactName === name)!.card.id;
const ability = (cardId: string, n = 0) => parseCardActivatedAbilities(CARDS_BY_ID.get(cardId)!)[n].id;

interface Reply {
  status: number;
  error?: string;
  token?: string;
  room?: { code: string; state: ArenaDuelState | null };
}
const call = async (body: Record<string, unknown>): Promise<Reply> => {
  const res = await POST(new Request('http://localhost/api/pvp-room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) };
};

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

async function openRoom() {
  const deck = legalDeck();
  const host = await call({ action: 'create', playerName: 'Ana', seriesFormat: 'BO1', ...deck });
  assert.equal(host.status, 200, host.error);
  const code = host.room!.code;
  const guest = await call({ action: 'join', code, playerName: 'Bia', ...deck });
  assert.equal(guest.status, 200, guest.error);
  const rooms = (globalThis as unknown as { __scanforgePvpRoomsV2: Map<string, { state: ArenaDuelState }> }).__scanforgePvpRoomsV2;
  const table = (mine: Partial<ArenaDuelState['seats']['PLAYER']>, theirs: Partial<ArenaDuelState['seats']['PLAYER']>) => {
    const room = rooms.get(code)!;
    const { seats } = room.state;
    room.state = {
      ...room.state,
      stack: [],
      turn: 5,
      phase: 'MAIN_1',
      activeSeatId: 'PLAYER',
      seats: { ...seats, PLAYER: { ...seats.PLAYER, manaPool: NO_MANA, battlefield: [], ...mine }, AI_1: { ...seats.AI_1, manaPool: NO_MANA, battlefield: [], ...theirs } },
    };
  };
  const as = (token: string) => (body: Record<string, unknown>) => call({ code, token, ...body });
  return { table, ana: as(host.token!), bia: as(guest.token!), state: () => rooms.get(code)!.state };
}
const on = (key: string, cardId: string, seat: SeatId = 'PLAYER') => perm(key, cardId, seat);
const find = (s: ArenaDuelState, key: string) => s.seatOrder.flatMap((sid) => s.seats[sid].battlefield).find((p) => p.instanceId === key);

async function main() {
  const room = await openRoom();
  registerDynamicCards(records, false);
  const tests: Array<[string, () => Promise<void>]> = [
    ['Shivan Dragon: paga com o terreno, vai para a pilha e resolve', async () => {
      room.table({ battlefield: [on('dra', 'shivan-dragon'), on('m1', 'mountain'), on('m2', 'mountain')] }, {});
      const r = await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') });
      assert.equal(r.status, 200, r.error);
      assert.equal(room.state().stack.length, 1);
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1, 'só um terreno virou');
      await room.bia({ action: 'resolve_stack' });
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
      await room.ana({ action: 'resolve_stack' });
      assert.equal(room.state().seats.AI_1.life, life - 1);
      await room.ana({ action: 'activate_ability', permId: 'bal', abilityId: ping, targetPermId: 'dra' });
      await room.ana({ action: 'resolve_stack' });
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
      await room.ana({ action: 'resolve_stack' });
      assert.equal(find(room.state(), 'st')?.cardId, 'forest');
    }],
    ['Conjurar vira só os terrenos do custo, e sobra para a habilidade', async () => {
      room.table({ hand: ['shock#1'], battlefield: [on('dra', 'shivan-dragon'), on('m1', 'mountain'), on('m2', 'mountain')] }, {});
      const cast = await room.ana({ action: 'cast_spell', cardInstanceId: 'shock#1' });
      assert.equal(cast.status, 200, cast.error);
      assert.equal(room.state().stack.length, 1);
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1);
      assert.equal((await room.ana({ action: 'activate_ability', permId: 'dra', abilityId: ability('shivan-dragon') })).status, 200);
    }],
    ['Equipar cobra o custo, só na sua fase principal e em criatura sua', async () => {
      const board = { battlefield: [on('pla', 'cranial-plating'), on('orn', 'ornithopter'), on('s1', 'swamp'), on('s2', 'swamp')] };
      room.table(board, { battlefield: [on('dra', 'shivan-dragon', 'AI_1')] });
      assert.equal((await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'dra' })).status, 409);
      const r = await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'orn' });
      assert.equal(r.status, 200, r.error);
      await room.bia({ action: 'resolve_stack' });
      assert.equal(find(room.state(), 'pla')?.equippedToPermId, 'orn');
      assert.equal((await room.ana({ action: 'equip', permId: 'pla', targetPermId: 'orn' })).status, 409, 'já está nela');
      assert.equal(room.state().seats.PLAYER.battlefield.filter((p) => p.tapped).length, 1);
      room.table({}, { battlefield: [on('pl2', 'cranial-plating', 'AI_1'), on('or2', 'ornithopter', 'AI_1')], manaPool: LOTS });
      assert.equal((await room.bia({ action: 'equip', permId: 'pl2', targetPermId: 'or2' })).status, 409, 'fora do turno dela');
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
  if (failed > 0) process.exit(1);
}
void main();
