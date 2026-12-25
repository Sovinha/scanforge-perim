import { NextResponse } from 'next/server';
import { CARDS_BY_ID, SEED_NPCS } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import {
  arenaActivateLoyalty,
  arenaAssignBlockers,
  arenaAutoTapAll,
  arenaCanPayMana,
  arenaCastCommander,
  arenaDeclareAttackers,
  arenaPassTurn,
  arenaPlayLand,
  arenaPushSpellToStack,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  createArenaDuel,
  type ArenaDuelState,
  type SeatId,
} from '@/engine/arenaDuel';
import { checkApiRateLimit } from '@/engine/rateLimit';

interface PvpRoomRecord {
  code: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  startingLife: 20 | 40;
  version: number;
  hostName: string;
  hostDeck: string[];
  guestName: string | null;
  guestDeck: string[];
  lastEmote: { from: string; text: string; at: number } | null;
  state: ArenaDuelState | null;
  updatedAt: number;
}

const g = globalThis as unknown as {
  __scanforgePvpRoomsV2?: Map<string, PvpRoomRecord>;
};
if (!g.__scanforgePvpRoomsV2) {
  g.__scanforgePvpRoomsV2 = new Map<string, PvpRoomRecord>();
}
const ROOMS = g.__scanforgePvpRoomsV2;

const DEFAULT_DECK = [
  'mountain', 'mountain', 'mountain', 'mountain', 'mountain', 'mountain',
  'plains', 'plains', 'plains', 'plains', 'plains', 'plains',
  'island', 'island', 'island', 'island',
  'goblin-guide', 'goblin-guide', 'monastery-swiftspear', 'monastery-swiftspear',
  'lightning-bolt', 'lightning-bolt', 'lightning-bolt', 'shock', 'shock',
  'swords-to-plowshares', 'swords-to-plowshares', 'abrade', 'abrade',
  'counterspell', 'counterspell', 'brainstorm', 'brainstorm',
  'serra-angel', 'serra-angel', 'baneslayer-angel', 'glorybringer',
  'sol-ring', 'shivan-dragon', 'sun-titan-warden',
];

function sanitizeDeck(raw?: string[]): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_DECK];
  const valid = raw
    .map((id) => extractCardId(String(id)))
    .filter((id) => CARDS_BY_ID.has(id));
  return valid.length >= 15 ? valid.slice(0, 100) : [...DEFAULT_DECK];
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function pruneOldRooms(): void {
  const cutoff = Date.now() - 1000 * 60 * 90;
  for (const [k, v] of ROOMS.entries()) {
    if (v.updatedAt < cutoff) ROOMS.delete(k);
  }
}

function slotToSeat(slot: 1 | 2): SeatId {
  return slot === 1 ? 'PLAYER' : 'AI_1';
}

function maskRoomForViewer(room: PvpRoomRecord, viewerSlot: 1 | 2 | null) {
  if (!room.state) {
    return {
      code: room.code,
      status: room.status,
      startingLife: room.startingLife,
      version: room.version,
      hostName: room.hostName,
      guestName: room.guestName,
      lastEmote: room.lastEmote,
      state: null,
    };
  }

  // Fog-of-War: hide opponent's hand & deck contents from client payload!
  const maskedSeats = { ...room.state.seats };
  const mySeat = viewerSlot ? slotToSeat(viewerSlot) : null;
  for (const sid of room.state.seatOrder) {
    const s = maskedSeats[sid];
    if (!s) continue;
    maskedSeats[sid] = {
      ...s,
      hand:
        mySeat && sid === mySeat
          ? s.hand
          : s.hand.map((_, idx) => `HIDDEN#${idx}`),
      deck: s.deck.map((_, idx) => `HIDDEN#${idx}`),
    };
  }

  return {
    code: room.code,
    status: room.status,
    startingLife: room.startingLife,
    version: room.version,
    hostName: room.hostName,
    guestName: room.guestName,
    lastEmote: room.lastEmote,
    state: {
      ...room.state,
      seats: maskedSeats,
    },
  };
}

export async function GET(req: Request) {
  pruneOldRooms();
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') ?? '').trim().toUpperCase();
  const slotParam = Number(searchParams.get('slot') ?? '0');
  const viewerSlot: 1 | 2 | null =
    slotParam === 1 ? 1 : slotParam === 2 ? 2 : null;

  if (!code) {
    return NextResponse.json({ error: 'Código da sala obrigatório.' }, { status: 400 });
  }
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada ou expirada.' }, { status: 404 });
  }
  return NextResponse.json({ room: maskRoomForViewer(room, viewerSlot) });
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'pvp-room', 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas ações seguidas. Aguarde um segundo.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }
  pruneOldRooms();

  let body: {
    action?: string;
    code?: string;
    slot?: 1 | 2;
    playerName?: string;
    startingLife?: 20 | 40;
    deckCardIds?: string[];
    cardInstanceId?: string;
    targetSeatId?: SeatId;
    targetPermId?: string;
    attackerIds?: string[];
    blockers?: Array<{ attackerId: string; blockerId: string }>;
    pwPermId?: string;
    loyaltyMode?: 'PLUS_1' | 'MINUS_2';
    emote?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const action = body.action;

  if (action === 'create') {
    const code = generateRoomCode();
    const startingLife: 20 | 40 = body.startingLife === 40 ? 40 : 20;
    const hostName = (body.playerName ?? 'Planeswalker 1').trim().slice(0, 24) || 'Planeswalker 1';
    const room: PvpRoomRecord = {
      code,
      status: 'WAITING',
      startingLife,
      version: 1,
      hostName,
      hostDeck: sanitizeDeck(body.deckCardIds),
      guestName: null,
      guestDeck: [],
      lastEmote: null,
      state: null,
      updatedAt: Date.now(),
    };
    ROOMS.set(code, room);
    return NextResponse.json({
      room: maskRoomForViewer(room, 1),
      slot: 1,
    });
  }

  const code = (body.code ?? '').trim().toUpperCase();
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada.' }, { status: 404 });
  }

  if (action === 'join') {
    if (room.status !== 'WAITING') {
      return NextResponse.json({ error: 'Esta sala já está cheia.' }, { status: 409 });
    }
    const guestName = (body.playerName ?? 'Planeswalker 2').trim().slice(0, 24) || 'Planeswalker 2';
    room.guestName = guestName;
    room.guestDeck = sanitizeDeck(body.deckCardIds);

    const duel = createArenaDuel({
      format: '1V1',
      startingLifeMode: room.startingLife === 40 ? 'COMMANDER_40' : 'STANDARD',
      difficulty: 2,
      playerDeckCardIds: room.hostDeck,
      primaryOpponent: {
        ...SEED_NPCS[0],
        name: guestName,
      },
      activeLocation: null,
      customOpponents: [
        {
          id: 'pvp-guest',
          name: guestName,
          title: 'Planeswalker PvP',
          scryfallPortraitName: 'Jace, the Mind Sculptor',
          aiProfile: 'CONTROL',
          avatarTint: '#38bdf8',
          commanderCardId: 'sun-titan-warden',
          deckCardIds: room.guestDeck,
        },
      ],
    });

    // Mark BOTH seats as real human players and skip mulligan straight to Turn 1 Main Phase
    duel.seats.PLAYER.name = room.hostName;
    duel.seats.PLAYER.isHuman = true;
    duel.seats.AI_1.name = guestName;
    duel.seats.AI_1.isHuman = true;
    duel.phase = 'MAIN_1';
    duel.activeSeatId = 'PLAYER';
    duel.log = [
      `⚔️ [PvP Online Oficial · ${room.startingLife} HP] ${room.hostName} vs ${guestName}!`,
      `--- Turno 1 · Vez de ${room.hostName} ---`,
    ];

    room.state = duel;
    room.status = 'PLAYING';
    room.version += 1;
    room.updatedAt = Date.now();
    return NextResponse.json({
      room: maskRoomForViewer(room, 2),
      slot: 2,
    });
  }

  const slot: 1 | 2 = body.slot === 2 ? 2 : 1;
  const seatId = slotToSeat(slot);
  const oppSeatId: SeatId = slot === 1 ? 'AI_1' : 'PLAYER';

  if (action === 'emote') {
    room.lastEmote = {
      from: slot === 1 ? room.hostName : room.guestName ?? 'Oponente',
      text: String(body.emote ?? 'Boa jogada!').slice(0, 40),
      at: Date.now(),
    };
    room.version += 1;
    room.updatedAt = Date.now();
    return NextResponse.json({ room: maskRoomForViewer(room, slot) });
  }

  if (!room.state || room.status !== 'PLAYING') {
    return NextResponse.json({ error: 'A partida não está em andamento.' }, { status: 400 });
  }

  let next = room.state;

  if (action === 'concede') {
    const winnerTeam = seatId === 'PLAYER' ? 'B' : 'A';
    next = {
      ...next,
      winnerTeam,
      seats: {
        ...next.seats,
        [seatId]: { ...next.seats[seatId], life: 0, eliminated: true },
      },
      log: [
        ...next.log,
        `🏳️ ${next.seats[seatId].name} concedeu a partida!`,
      ],
    };
  } else if (action === 'play_land' && body.cardInstanceId) {
    next = arenaPlayLand(next, seatId, body.cardInstanceId);
  } else if (action === 'cast_spell' && body.cardInstanceId) {
    const cardDef = CARDS_BY_ID.get(extractCardId(body.cardInstanceId));
    if (cardDef) {
      const tapped =
        arenaCanPayMana(next.seats[seatId].manaPool, cardDef, next) !== null
          ? next
          : arenaAutoTapAll(next, seatId);
      const pushed = arenaPushSpellToStack(tapped, seatId, body.cardInstanceId, {
        seatId: body.targetSeatId ?? oppSeatId,
        permanentId: body.targetPermId,
      });
      if (pushed !== tapped) {
        next = pushed;
      }
    }
  } else if (action === 'resolve_stack') {
    if (next.stack.length > 0) {
      next = arenaResolveTopOfStack(next);
    }
  } else if (action === 'cast_commander') {
    const tapped = arenaAutoTapAll(next, seatId);
    const cast = arenaCastCommander(tapped, seatId);
    if (cast !== tapped) next = cast;
  } else if (action === 'activate_loyalty' && body.pwPermId) {
    next = arenaActivateLoyalty(
      next,
      seatId,
      body.pwPermId,
      body.loyaltyMode === 'MINUS_2' ? 'MINUS_2' : 'PLUS_1'
    );
  } else if (action === 'declare_attackers') {
    if (next.activeSeatId === seatId && (body.attackerIds?.length ?? 0) > 0) {
      next = arenaDeclareAttackers(next, body.attackerIds ?? [], oppSeatId);
    }
  } else if (action === 'assign_blockers') {
    if (next.phase === 'COMBAT_DECLARE_BLOCKERS' && next.combat.defenderSeatId === seatId) {
      next = arenaAssignBlockers(next, body.blockers ?? []);
      next = arenaResolveCombat(next);
    }
  } else if (action === 'end_turn') {
    if (next.activeSeatId === seatId) {
      while (next.stack.length > 0 && !next.winnerTeam) {
        next = arenaResolveTopOfStack(next);
      }
      next = arenaPassTurn(next);
    }
  }

  room.state = next;
  if (next.winnerTeam) {
    room.status = 'FINISHED';
  }
  room.version += 1;
  room.updatedAt = Date.now();

  return NextResponse.json({ room: maskRoomForViewer(room, slot) });
}
