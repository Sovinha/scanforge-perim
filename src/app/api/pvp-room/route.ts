import { NextResponse } from 'next/server';
import { getCloudUser, getSessionUser, readCloudDb } from '@/engine/cloudStore';
import { act, createRoom, getRoom, joinRoom, listOpenRooms, presenceOf, pruneRooms, quickMatch, seatOf, viewRoom, visibleCards, type PvpAction, type PvpIdentity, type PvpResult } from '@/engine/pvpRooms';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const rl = checkApiRateLimit(req, 'pvp-poll', 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Muitas consultas seguidas.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }
  pruneRooms();
  const { searchParams } = new URL(req.url);
  if (searchParams.has('lobby')) {
    const db = readCloudDb();
    return NextResponse.json(listOpenRooms((name) => getCloudUser(db, name)?.pvp ?? { wins: 0, losses: 0 }));
  }

  const room = getRoom((searchParams.get('code') ?? '').trim().toUpperCase());
  if (!room) return refuse('Sala não encontrada ou expirada.', 404);
  const slot = seatOf(room, req.headers.get('x-seat-token'));
  if (!slot) return refuse('Esta sala não é sua.', 403);
  room.players[slot]!.lastSeen = Date.now();

  const cards = searchParams.get('cards');
  if (cards) return NextResponse.json({ cards: visibleCards(room, slot, cards.split(',')) });
  const presence = presenceOf(room, slot);
  if (Number(searchParams.get('since')) === room.version) return NextResponse.json({ presence });
  return NextResponse.json({ room: viewRoom(room, slot), presence });
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'pvp-room', 150, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Muitas ações seguidas. Aguarde um segundo.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }
  pruneRooms();
  const read = await readJsonBody<PvpAction & { code?: unknown; token?: unknown; playerName?: unknown; formatId?: unknown; seriesFormat?: unknown; isPublic?: unknown; career?: unknown }>(req, 64_000);
  if (!read.ok) return read.response;
  const { body } = read;
  const code = String(body.code ?? '').trim().toUpperCase();

  let result: PvpResult;
  if (body.action === 'create' || body.action === 'quick' || body.action === 'join') {
    if (!checkApiRateLimit(req, 'pvp-create', 20, 10 * 60_000).allowed) return refuse('Muitas salas seguidas. Tente daqui a pouco.', 429);
    const user = getSessionUser(req)?.user;
    const who: PvpIdentity = { name: body.playerName, account: user ? { username: user.username, displayName: user.displayName } : null };
    result = await (body.action === 'join' ? joinRoom(code, who, body) : body.action === 'quick' ? quickMatch(who, body) : createRoom(who, body));
  } else {
    const room = getRoom(code);
    if (!room) return refuse('Sala não encontrada ou expirada.', 404);
    const slot = seatOf(room, body.token);
    if (!slot) return refuse('Esta sala não é sua.', 403);
    room.players[slot]!.lastSeen = Date.now();
    result = act(room, slot, body);
  }
  if ('error' in result) return refuse(result.error, result.status);
  const { room, slot, seated } = result;
  return NextResponse.json({ room: viewRoom(room, slot), presence: presenceOf(room, slot), ...(seated ? { token: room.players[slot]!.token } : {}) });
}
