import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import {
  arenaActivateLoyalty,
  arenaAssignBlockers,
  arenaAutoTapAll,
  arenaCanPayMana,
  arenaCastCommander,
  arenaDeclareAttackers,
  arenaEquipArtifact,
  arenaPassTurn,
  arenaPlayLand,
  arenaPushSpellToStack,
  arenaGetEffectiveStats,
  getArenaPermanentCardDef,
  getArenaSpellTargetKind,
  getSpellTargets,
  isPermanentCurrentlyCreature,
  arenaResolveCombat,
  arenaResolveTopOfStack,
  arenaSettleNewTriggers,
  createArenaDuel,
  type ArenaDuelState,
  type ArenaTarget,
  type SeatId,
} from '@/engine/arenaDuel';
import { permanentAbilities } from '@/engine/activatedAbilities';
import { arenaActivateCardAbilitySmart, arenaPushSpellToStackSmart, canActivateAbilityNow } from '@/engine/arenaAutomation';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import { getDeckFormatIssue, MTG_FORMATS, type MtgFormatDef } from '@/engine/formats';
import { SEED_NPCS } from '@/engine/catalog';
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
  format: MtgFormatDef;
  seriesFormat: MatchSeriesFormat;
  winsNeeded: number;
  currentGame: number;
  hostWins: number;
  guestWins: number;
  version: number;
  hostName: string;
  hostDeck: string[];
  hostSideboard: string[];
  hostCommander: string | null;
  hostSideboardReady: boolean;
  guestName: string | null;
  guestDeck: string[];
  guestSideboard: string[];
  guestCommander: string | null;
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

const MAX_DECK_CARDS = 250;

interface CheckedDeck {
  main: string[];
  sideboard: string[];
  commander: string | null;
}

const countCards = (ids: string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};
const toEntries = (ids: string[]) => [...countCards(ids)].map(([cardId, qty]) => ({ cardId, qty }));

/** Same rules as the deck editor: official card list, copies and deck size. */
function checkDeck(
  raw: { deckCardIds?: string[]; sideboardCardIds?: string[]; commanderCardId?: string },
  format: MtgFormatDef
): CheckedDeck | { error: string } {
  const read = (list: unknown, max: number) =>
    (Array.isArray(list) ? list : []).slice(0, max).map((id) => extractCardId(String(id)));
  const main = read(raw.deckCardIds, MAX_DECK_CARDS);
  const sideboard = format.id === 'COMMANDER' ? [] : read(raw.sideboardCardIds, MAX_SIDEBOARD_CARDS);
  const commander = format.id === 'COMMANDER' && raw.commanderCardId ? extractCardId(String(raw.commanderCardId)) : null;
  const unknown = main.filter((id) => !CARDS_BY_ID.has(id)).length;
  if (unknown > 0) {
    return {
      error: `${unknown === 1 ? 'Uma carta importada do seu deck ainda não funciona' : `${unknown} cartas importadas do seu deck ainda não funcionam`} no PvP online. Troque por cartas do catálogo do site.`,
    };
  }
  const issue = getDeckFormatIssue(toEntries(main), format.id, commander);
  if (issue) return { error: `Seu deck não vale em ${format.shortLabel}. ${issue}` };
  const side = sideboard.filter((id) => CARDS_BY_ID.has(id));
  // The copy limit counts main deck and sideboard together.
  const together = getDeckFormatIssue(toEntries([...main, ...side]), format.id, commander);
  if (side.length > 0 && together) return { error: `Seu sideboard não vale em ${format.shortLabel}. ${together}` };
  return { main, sideboard: side, commander };
}

/** Between games cards only move between the two piles, and the main deck keeps its minimum. */
function swapSideboard(main: string[], sideboard: string[], nextMain: unknown): { main: string[]; sideboard: string[] } | null {
  if (!Array.isArray(nextMain)) return { main, sideboard };
  const left = countCards([...main, ...sideboard]);
  const ids = nextMain.slice(0, MAX_DECK_CARDS).map((id) => extractCardId(String(id)));
  for (const id of ids) {
    const have = left.get(id) ?? 0;
    if (have === 0) return null;
    left.set(id, have - 1);
  }
  if (ids.length < Math.min(60, main.length)) return null;
  return { main: ids, sideboard: [...left].flatMap(([id, qty]) => Array.from({ length: qty }, () => id)) };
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

function startPvpGameState(room: PvpRoomRecord): ArenaDuelState {
  const guestName = room.guestName ?? 'Planeswalker 2';
  const duel = createArenaDuel({
    format: '1V1',
    startingLifeMode: room.format.hasCommanderZone ? 'COMMANDER_40' : 'STANDARD',
    mtgFormat: room.format.id,
    exactRivalDeck: true,
    playerCommanderId: room.hostCommander ?? undefined,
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
        commanderCardId: room.guestCommander ?? '',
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
    `⚔️ [PvP Online ${room.seriesFormat} · Jogo ${room.currentGame} · ${room.format.shortLabel}] ${room.hostName} (${room.hostWins}) vs ${guestName} (${room.guestWins})!`,
    `--- Turno 1 · Vez de ${room.hostName} ---`,
  ];
  return duel;
}

function maskRoomForViewer(room: PvpRoomRecord, viewerSlot: 1 | 2 | null) {
  const baseMeta = {
    code: room.code,
    status: room.status,
    formatId: room.format.id,
    formatLabel: room.format.shortLabel,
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
    formatId?: string;
    commanderCardId?: string;
    seriesFormat?: MatchSeriesFormat;
    deckCardIds?: string[];
    sideboardCardIds?: string[];
    nextMainIds?: string[];
    cardInstanceId?: string;
    targetSeatId?: SeatId;
    targetPermId?: string;
    attackerIds?: string[];
    blockers?: Array<{ attackerId: string; blockerId: string }>;
    pwPermId?: string;
    permId?: string;
    abilityId?: string;
    /** The player an ability is aimed at, when it isn't a permanent. */
    targetFace?: 'ME' | 'OPPONENT';
    xValue?: number;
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
    const format = MTG_FORMATS.find((f) => f.id === body.formatId) ?? MTG_FORMATS[0];
    const deck = checkDeck(body, format);
    if ('error' in deck) return NextResponse.json({ error: deck.error }, { status: 400 });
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
      format,
      seriesFormat,
      winsNeeded: getWinsNeeded(seriesFormat),
      currentGame: 1,
      hostWins: 0,
      guestWins: 0,
      version: 1,
      hostName,
      hostDeck: deck.main,
      hostSideboard: deck.sideboard,
      hostCommander: deck.commander,
      hostSideboardReady: false,
      guestName: null,
      guestDeck: [],
      guestSideboard: [],
      guestCommander: null,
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
    const deck = checkDeck(body, room.format);
    if ('error' in deck) return NextResponse.json({ error: deck.error }, { status: 400 });
    room.guestName = guestName;
    room.guestDeck = deck.main;
    room.guestSideboard = deck.sideboard;
    room.guestCommander = deck.commander;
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
    const swapped =
      slot === 1
        ? swapSideboard(room.hostDeck, room.hostSideboard, body.nextMainIds)
        : swapSideboard(room.guestDeck, room.guestSideboard, body.nextMainIds);
    if (!swapped) {
      return NextResponse.json({ error: 'Troque só entre o deck e o sideboard, com pelo menos 60 cartas no deck.' }, { status: 400 });
    }
    if (slot === 1) {
      room.hostDeck = swapped.main;
      room.hostSideboard = swapped.sideboard;
      room.hostSideboardReady = true;
    } else {
      room.guestDeck = swapped.main;
      room.guestSideboard = swapped.sideboard;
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

  // Online rooms have no screen for a question asked in the middle of an effect: those are answered by themselves.
  let next: ArenaDuelState = { ...room.state, unattended: true };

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
      const kind = getArenaSpellTargetKind(cardDef, { rulesMode: next.rulesMode });
      let target: ArenaTarget | undefined = resolveTarget(next, body.targetPermId, oppSeatId);
      if (kind === 'SCRIPT' && !target.permanentId) {
        // Nothing chosen: the opponent only when the text allows it.
        target = getSpellTargets(next, seatId, cardDef).find((t) => t.face && t.seatId === oppSeatId);
      } else if (
        kind === 'FRIENDLY_CREATURE' &&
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
      // Taps only what the spell costs; the rest stays up for abilities and answers.
      const exact = arenaPushSpellToStackSmart(next, seatId, body.cardInstanceId, target);
      const pushed = exact.stack.length > next.stack.length ? exact : arenaPushSpellToStack(tapped, seatId, body.cardInstanceId, target);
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
  } else if (action === 'activate_ability' && body.permId) {
    const perm = next.seats[seatId].battlefield.find((p) => p.instanceId === body.permId);
    const card = perm && getArenaPermanentCardDef(perm);
    const ability = perm && card ? permanentAbilities(card, perm).find((a) => a.id === body.abilityId) : undefined;
    if (!ability || !canActivateAbilityNow(next, seatId, body.permId, ability)) {
      return NextResponse.json({ error: 'Esta habilidade não pode ser usada agora.' }, { status: 409 });
    }
    const target: ArenaTarget | undefined = body.targetPermId
      ? resolveTarget(next, body.targetPermId, oppSeatId)
      : body.targetFace
        ? { seatId: body.targetFace === 'ME' ? seatId : oppSeatId, face: true }
        : undefined;
    // A permanent that has just left the table can't turn into a hit on the player.
    if (body.targetPermId && !target?.permanentId) {
      return NextResponse.json({ error: 'O alvo não está mais na mesa.' }, { status: 409 });
    }
    const x = Number.isInteger(body.xValue) ? Math.min(40, Math.max(0, body.xValue!)) : undefined;
    const used = arenaActivateCardAbilitySmart(next, seatId, body.permId, ability, target, x);
    if (used === next) return NextResponse.json({ error: 'Esta habilidade não pode ser usada assim.' }, { status: 409 });
    next = used;
  } else if (action === 'equip' && body.permId && body.targetPermId) {
    const worn = next.seats[seatId].battlefield.find((p) => p.instanceId === body.permId)?.equippedToPermId;
    const main = next.activeSeatId === seatId && (next.phase === 'MAIN_1' || next.phase === 'MAIN_2') && next.stack.length === 0;
    const equipped = main ? arenaEquipArtifact(next, seatId, body.permId, body.targetPermId) : next;
    // It waits on the stack like any ability; without the mana nothing goes there.
    if (equipped.stack.length === 0 || worn === body.targetPermId) {
      return NextResponse.json({ error: 'Não dá para equipar agora.' }, { status: 409 });
    }
    next = equipped;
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
  next = { ...arenaSettleNewTriggers(room.state, next), unattended: room.state.unattended };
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
