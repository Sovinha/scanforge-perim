import crypto from 'crypto';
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
  arenaGetEffectiveStats,
  getArenaSpellTargetKind,
  isPermanentCurrentlyCreature,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  arenaSettleNewTriggers,
  createArenaDuel,
  type ArenaDuelState,
  type ArenaTarget,
  type SeatId,
} from '@/engine/arenaDuel';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import {
  getWinsNeeded,
  MAX_SIDEBOARD_CARDS,
  type MatchSeriesFormat,
} from '@/engine/matchSeries';

interface PvpRoomRecord {
  code: string;
  /** Secrets handed to each player: whoever holds one sits in that seat. */
  tokens: { 1: string; 2: string };
  status: 'WAITING' | 'PLAYING' | 'SIDEBOARDING' | 'FINISHED';
  startingLife: 20 | 40;
  seriesFormat: MatchSeriesFormat;
  winsNeeded: number;
  currentGame: number;
  hostWins: number;
  guestWins: number;
  version: number;
  hostName: string;
  hostDeck: string[];
  hostSideboard: string[];
  hostSideboardReady: boolean;
  guestName: string | null;
  guestDeck: string[];
  guestSideboard: string[];
  guestSideboardReady: boolean;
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

const MAX_ROOMS = 300;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code: string;
  do {
    code = Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join('');
  } while (ROOMS.has(code));
  return code;
}

const createSeatToken = (): string => crypto.randomBytes(24).toString('base64url');

/** The seat comes from the secret, never from the number the client claims. */
function seatOf(room: PvpRoomRecord, token: unknown): 1 | 2 | null {
  if (typeof token !== 'string' || token.length !== room.tokens[1].length) return null;
  const given = Buffer.from(token);
  for (const slot of [1, 2] as const) {
    const expected = Buffer.from(room.tokens[slot]);
    if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) return slot;
  }
  return null;
}

const cleanName = (raw: unknown, fallback: string): string =>
  String(raw ?? '').replace(/[<>\p{C}]/gu, '').trim().slice(0, 24) || fallback;

function pruneOldRooms(): void {
  const cutoff = Date.now() - 1000 * 60 * 90;
  for (const [k, v] of ROOMS.entries()) {
    if (v.updatedAt < cutoff) ROOMS.delete(k);
  }
}

/** The seat always comes from the chosen permanent itself, never from what the client claims. */
function resolveTarget(
  state: ArenaDuelState,
  permanentId: string | undefined,
  fallbackSeatId: SeatId
): ArenaTarget {
  const owner = permanentId
    ? state.seatOrder.find((sid) =>
        state.seats[sid].battlefield.some((perm) => perm.instanceId === permanentId)
      )
    : undefined;
  return owner ? { seatId: owner, permanentId } : { seatId: fallbackSeatId, face: true };
}

function slotToSeat(slot: 1 | 2): SeatId {
  return slot === 1 ? 'PLAYER' : 'AI_1';
}

function sanitizeSideboard(raw?: string[]): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((id) => extractCardId(String(id)))
    .filter((id) => CARDS_BY_ID.has(id))
    .slice(0, MAX_SIDEBOARD_CARDS);
}

function startPvpGameState(room: PvpRoomRecord): ArenaDuelState {
  const guestName = room.guestName ?? 'Planeswalker 2';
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

  duel.seats.PLAYER.name = room.hostName;
  duel.seats.PLAYER.isHuman = true;
  duel.seats.AI_1.name = guestName;
  duel.seats.AI_1.isHuman = true;
  duel.phase = 'MAIN_1';
  duel.activeSeatId = 'PLAYER';
  duel.log = [
    `⚔️ [PvP Online ${room.seriesFormat} · Jogo ${room.currentGame} · ${room.startingLife} HP] ${room.hostName} (${room.hostWins}) vs ${guestName} (${room.guestWins})!`,
    `--- Turno 1 · Vez de ${room.hostName} ---`,
  ];
  return duel;
}

function maskRoomForViewer(room: PvpRoomRecord, viewerSlot: 1 | 2 | null) {
  const baseMeta = {
    code: room.code,
    status: room.status,
    startingLife: room.startingLife,
    seriesFormat: room.seriesFormat,
    winsNeeded: room.winsNeeded,
    currentGame: room.currentGame,
    hostWins: room.hostWins,
    guestWins: room.guestWins,
    hostSideboardReady: room.hostSideboardReady,
    guestSideboardReady: room.guestSideboardReady,
    myMainDeck:
      viewerSlot === 1 ? room.hostDeck : viewerSlot === 2 ? room.guestDeck : [],
    mySideboard:
      viewerSlot === 1
        ? room.hostSideboard
        : viewerSlot === 2
          ? room.guestSideboard
          : [],
    version: room.version,
    hostName: room.hostName,
    guestName: room.guestName,
    lastEmote: room.lastEmote,
  };

  if (!room.state) {
    return { ...baseMeta, state: null };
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
    ...baseMeta,
    state: {
      ...room.state,
      seats: maskedSeats,
    },
  };
}

export async function GET(req: Request) {
  const rl = checkApiRateLimit(req, 'pvp-poll', 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Muitas consultas seguidas.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }
  pruneOldRooms();
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') ?? '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: 'Código da sala obrigatório.' }, { status: 400 });
  }
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada ou expirada.' }, { status: 404 });
  }
  const viewerSlot = seatOf(room, req.headers.get('x-seat-token'));
  if (!viewerSlot) {
    return NextResponse.json({ error: 'Esta sala não é sua.' }, { status: 403 });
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

  const read = await readJsonBody<{
    action?: string;
    code?: string;
    token?: string;
    playerName?: string;
    startingLife?: 20 | 40;
    seriesFormat?: MatchSeriesFormat;
    deckCardIds?: string[];
    sideboardCardIds?: string[];
    nextMainIds?: string[];
    nextSideboardIds?: string[];
    cardInstanceId?: string;
    targetSeatId?: SeatId;
    targetPermId?: string;
    attackerIds?: string[];
    blockers?: Array<{ attackerId: string; blockerId: string }>;
    pwPermId?: string;
    loyaltyMode?: string;
    emote?: string;
  }>(req, 64_000);
  if (!read.ok) return read.response;
  const body = read.body;

  const action = body.action;

  if (action === 'create') {
    if (ROOMS.size >= MAX_ROOMS || !checkApiRateLimit(req, 'pvp-create', 10, 10 * 60_000).allowed) {
      return NextResponse.json({ error: 'Muitas salas abertas agora. Tente daqui a pouco.' }, { status: 429 });
    }
    const code = generateRoomCode();
    const startingLife: 20 | 40 = body.startingLife === 40 ? 40 : 20;
    const seriesFormat: MatchSeriesFormat =
      body.seriesFormat === 'BO5'
        ? 'BO5'
        : body.seriesFormat === 'BO3'
          ? 'BO3'
          : 'BO1';
    const hostName = cleanName(body.playerName, 'Planeswalker 1');
    const room: PvpRoomRecord = {
      code,
      tokens: { 1: createSeatToken(), 2: createSeatToken() },
      status: 'WAITING',
      startingLife,
      seriesFormat,
      winsNeeded: getWinsNeeded(seriesFormat),
      currentGame: 1,
      hostWins: 0,
      guestWins: 0,
      version: 1,
      hostName,
      hostDeck: sanitizeDeck(body.deckCardIds),
      hostSideboard: sanitizeSideboard(body.sideboardCardIds),
      hostSideboardReady: false,
      guestName: null,
      guestDeck: [],
      guestSideboard: [],
      guestSideboardReady: false,
      lastEmote: null,
      state: null,
      updatedAt: Date.now(),
    };
    ROOMS.set(code, room);
    return NextResponse.json({
      room: maskRoomForViewer(room, 1),
      slot: 1,
      token: room.tokens[1],
    });
  }

  const code = String(body.code ?? '').trim().toUpperCase();
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada.' }, { status: 404 });
  }

  if (action === 'join') {
    if (room.status !== 'WAITING') {
      return NextResponse.json({ error: 'Esta sala já está cheia.' }, { status: 409 });
    }
    const guestName = cleanName(body.playerName, 'Planeswalker 2');
    room.guestName = guestName;
    room.guestDeck = sanitizeDeck(body.deckCardIds);
    room.guestSideboard = sanitizeSideboard(body.sideboardCardIds);
    room.state = startPvpGameState(room);
    room.status = 'PLAYING';
    room.version += 1;
    room.updatedAt = Date.now();
    return NextResponse.json({
      room: maskRoomForViewer(room, 2),
      slot: 2,
      token: room.tokens[2],
    });
  }

  const slot = seatOf(room, body.token);
  if (!slot) {
    return NextResponse.json({ error: 'Esta sala não é sua.' }, { status: 403 });
  }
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

  if (action === 'submit_sideboard') {
    if (room.status !== 'SIDEBOARDING') {
      return NextResponse.json({ room: maskRoomForViewer(room, slot) });
    }
    if (slot === 1) {
      room.hostDeck = sanitizeDeck(body.nextMainIds ?? room.hostDeck);
      room.hostSideboard = sanitizeSideboard(body.nextSideboardIds ?? room.hostSideboard);
      room.hostSideboardReady = true;
    } else {
      room.guestDeck = sanitizeDeck(body.nextMainIds ?? room.guestDeck);
      room.guestSideboard = sanitizeSideboard(body.nextSideboardIds ?? room.guestSideboard);
      room.guestSideboardReady = true;
    }
    if (room.hostSideboardReady && room.guestSideboardReady) {
      room.currentGame += 1;
      room.hostSideboardReady = false;
      room.guestSideboardReady = false;
      room.state = startPvpGameState(room);
      room.status = 'PLAYING';
    }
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
        arenaCanPayMana(next.seats[seatId].manaPool, cardDef, next, 0, seatId) !== null
          ? next
          : arenaAutoTapAll(next, seatId);
      let target = resolveTarget(next, body.targetPermId, oppSeatId);
      if (
        getArenaSpellTargetKind(cardDef, { rulesMode: next.rulesMode }) === 'FRIENDLY_CREATURE' &&
        target.seatId !== seatId
      ) {
        const board = next;
        const best = board.seats[seatId].battlefield
          .filter((perm) => isPermanentCurrentlyCreature(board, perm))
          .sort(
            (a, b) =>
              arenaGetEffectiveStats(board, b).power - arenaGetEffectiveStats(board, a).power
          )[0];
        if (best) target = { seatId, permanentId: best.instanceId };
      }
      const pushed = arenaPushSpellToStack(tapped, seatId, body.cardInstanceId, target);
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
      typeof body.loyaltyMode === 'string' ? body.loyaltyMode : 'PLUS_1',
      body.targetPermId ? resolveTarget(next, body.targetPermId, oppSeatId) : undefined
    );
  } else if (action === 'declare_attackers') {
    if (next.activeSeatId === seatId && Array.isArray(body.attackerIds) && body.attackerIds.length > 0) {
      next = arenaDeclareAttackers(next, body.attackerIds, oppSeatId);
    }
  } else if (action === 'assign_blockers') {
    if (next.phase === 'COMBAT_DECLARE_BLOCKERS' && next.combat.defenderSeatId === seatId) {
      next = arenaAssignBlockers(next, Array.isArray(body.blockers) ? body.blockers : []);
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

  // Online rooms have no response window for triggers: they resolve with the action that caused them.
  next = arenaSettleNewTriggers(room.state, next);
  room.state = next;
  if (next.winnerTeam) {
    if (next.winnerTeam === 'A') room.hostWins += 1;
    else room.guestWins += 1;

    if (room.hostWins >= room.winsNeeded || room.guestWins >= room.winsNeeded) {
      room.status = 'FINISHED';
    } else {
      room.status = 'SIDEBOARDING';
      room.hostSideboardReady = false;
      room.guestSideboardReady = false;
    }
  }
  room.version += 1;
  room.updatedAt = Date.now();

  return NextResponse.json({ room: maskRoomForViewer(room, slot) });
}
