import { cleanTokenChoices, type TokenChoices } from './tokenCatalog';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { permanentAbilities } from './activatedAbilities';
import {
  arenaActivateCardAbilitySmart,
  arenaActivateZoneAbilitySmart,
  arenaCanAffordActivatedAbility,
  arenaCastAdventurerSmart,
  arenaCastCommanderSmart,
  arenaCastFromGraveyardSmart,
  arenaLevelUpClassSmart,
  arenaPushSpellToStackSmart,
  arenaUseHandPlaySmart,
  canActivateAbilityNow,
  getHandPlayBlock,
  playerHasCastableInstant,
  playerHasInstantResponse,
  playerNeedsCombatResponse,
  type CombatEvent,
  type CombatEventType,
} from './arenaAutomation';
import {
  arenaActivateLoyalty,
  arenaActivateToken,
  arenaAnswerForAbsent,
  arenaAskCleanup,
  arenaAssignBlockers,
  arenaBeginEndStep,
  arenaCrewVehicle,
  arenaDeclareAttackers,
  arenaEquipArtifact,
  canEquipNow,
  arenaPassTurn,
  arenaPlayLand,
  arenaResolveCombat,
  arenaResolveHandReveal,
  arenaResolveScry,
  arenaResolveTopOfStack,
  arenaStationPermanent,
  arenaTransformPermanent,
  arenaUnlockRoom,
  canUseLoyaltyNow,
  createArenaDuel,
  getArenaPermanentCardDef,
  getCardsToBottomForMulligan,
  getHandPlays,
  getYardCard,
  isCardEligibleForHandReveal,
  zoneAbilityBlock,
  type ArenaDuelState,
  type ArenaTarget,
  type PendingHandReveal,
  type SeatId,
} from './arenaDuel';
import { getZoneAbilities } from './activatedAbilities';
import { arenaPlayYardLand, beginWithLeylines, getTopPlay, LIBRARY_TOP } from './arenaDuel';
import { ALL_CARDS, CARDS_BY_ID, SEED_NPCS } from './catalog';
import { DATA_DIR, recordPvpResult } from './cloudStore';
import { isFaceDown } from './cardFaces';
import { extractCardId } from './duelTypes';
import { getAllDynamicCards, getDynamicCardRecord, isBuiltInCard, registerDynamicCards, unregisterDynamicCards, type DynamicMtgCardRecord } from './dynamicCards';
import { getDeckTargetSize, rateCardList } from './deckRating';
import { getDeckFormatIssue, MTG_FORMATS, type MtgFormatDef, type MtgFormatId } from './formats';
import { getWinsNeeded, MAX_SIDEBOARD_CARDS, type MatchSeriesFormat } from './matchSeries';
import { handCastBlock, type PvpInvite, type PvpLobbyRoom, type PvpPresence, type PvpRoomView, type PvpWaitKind } from './pvpPlay';
import { resolveCardNames } from './scryfallResolve';

export type Slot = 1 | 2;

interface PvpPlayer {
  /** Secret handed to the player: whoever holds it sits in this seat. */
  token: string;
  name: string;
  /** Account name, when signed in. */
  account: string | null;
  deck: string[];
  sideboard: string[];
  commander: string | null;
  tokenArts?: TokenChoices;
  /** Strength of the deck, only measured in career rooms. */
  power?: number;
  wins: number;
  /** Done with the sideboard, or wants a rematch. */
  ready: boolean;
  lastSeen: number;
}

export interface PvpRoom {
  code: string;
  isPublic: boolean;
  /** Only career decks sit here, and the result pays in the career of each one. */
  career?: boolean;
  /** Rematches already played in this room. */
  rematches?: number;
  status: PvpRoomView['status'];
  formatId: MtgFormatId;
  seriesFormat: MatchSeriesFormat;
  currentGame: number;
  version: number;
  players: { 1: PvpPlayer; 2: PvpPlayer | null };
  /** Opening hands still being chosen; null once the game started. */
  opening: Record<Slot, { mulligans: number; kept: boolean }> | null;
  waiting: { kind: PvpWaitKind; slot: Slot } | null;
  /** Who already let this moment pass. */
  passed: Slot[];
  /** The active player asked to end the turn. */
  ending: boolean;
  /** This turn's end step already began. */
  endStep?: boolean;
  lastLoser: Slot | null;
  lastEmote: PvpRoomView['lastEmote'];
  state: ArenaDuelState | null;
  createdAt: number;
  /** Last play, which is what the patience of the other player is measured from. */
  updatedAt: number;
}

export type PvpResult = { room: PvpRoom; slot: Slot; seated?: boolean } | { error: string; status: number };
const fail = (error: string, status = 409) => ({ error, status });

const MAX_ROOMS = 300;
const MAX_DECK_CARDS = 250;
const ROOM_LIFE_MS = 90 * 60_000;
/** Browsers let a hidden tab call only once a minute. */
const HOST_GONE_MS = 75_000;
const AWAY_MS = 120_000;
const IDLE_MS = 5 * 60_000;
/** How long an answer may take before the table can go on; blocks need more thought. */
const FORCE_MS: Record<PvpWaitKind, number> = { STACK: 45_000, TRICK: 45_000, END: 45_000, BLOCK: 120_000, CHOICE: 120_000 };
/** Cards other players brought, kept in this server's memory. */
const MAX_GUEST_CARDS = 6000;
const MAX_NEW_CARDS = 120;

// ===== Storage: a restart of the site must not end the matches being played =====

const FILE = path.join(DATA_DIR, 'pvp-rooms.json');
const g = globalThis as unknown as { __scanforgePvpRoomsV3?: Map<string, PvpRoom>; __scanforgePvpSave?: ReturnType<typeof setTimeout> };

function loadRooms(): Map<string, PvpRoom> {
  const rooms = new Map<string, PvpRoom>();
  try {
    const saved = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { rooms: PvpRoom[]; cards: DynamicMtgCardRecord[] };
    registerDynamicCards(saved.cards, false);
    const now = Date.now();
    for (const room of saved.rooms) {
      // Nobody could call while the site was down.
      for (const p of [room.players[1], room.players[2]]) if (p) p.lastSeen = now;
      rooms.set(room.code, room);
    }
  } catch {
    // First run, or a file from an older version: starts empty.
  }
  return rooms;
}
const ROOMS = (g.__scanforgePvpRoomsV3 ??= loadRooms());

const deckIds = (room: PvpRoom) =>
  [room.players[1], room.players[2]].flatMap((p) => (p ? [...p.deck, ...p.sideboard, ...(p.commander ? [p.commander] : [])] : []));
const guestCardIds = (): Set<string> => new Set([...ROOMS.values()].flatMap(deckIds).filter((id) => id.startsWith('sf_') && !isBuiltInCard(id)));

export function saveRoomsNow(): void {
  clearTimeout(g.__scanforgePvpSave);
  g.__scanforgePvpSave = undefined;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const cards = [...guestCardIds()].flatMap((id) => getDynamicCardRecord(id) ?? []);
    fs.writeFileSync(`${FILE}.tmp`, JSON.stringify({ rooms: [...ROOMS.values()], cards }), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(`${FILE}.tmp`, FILE);
  } catch (error) {
    console.error('[pvp] as salas não foram gravadas', error);
  }
}
function saveSoon(): void {
  if (g.__scanforgePvpSave) return;
  g.__scanforgePvpSave = setTimeout(saveRoomsNow, 3000);
  g.__scanforgePvpSave.unref?.();
}

const touch = (room: PvpRoom): void => {
  room.version += 1;
  room.updatedAt = Date.now();
  saveSoon();
};

export function pruneRooms(): void {
  const now = Date.now();
  for (const [code, room] of ROOMS) {
    const idle = now - room.updatedAt > (room.status === 'FINISHED' ? 0 : ROOM_LIFE_MS);
    // A match lives while somebody is at the table; a room nobody joined, while its owner waits.
    const seen = Math.max(room.players[1].lastSeen, room.players[2]?.lastSeen ?? 0);
    if ((room.status === 'WAITING' || idle) && now - seen > 10 * 60_000) ROOMS.delete(code);
  }
}

export const getRoom = (code: string): PvpRoom | undefined => ROOMS.get(code);

// ===== Seats =====

const other = (slot: Slot): Slot => (slot === 1 ? 2 : 1);
const seatId = (slot: Slot): SeatId => (slot === 1 ? 'PLAYER' : 'AI_1');
const slotOf = (seat: SeatId): Slot => (seat === 'PLAYER' ? 1 : 2);
const formatOf = (room: { formatId: MtgFormatId }): MtgFormatDef => MTG_FORMATS.find((f) => f.id === room.formatId)!;

/** The seat comes from the secret, never from the number the client claims. */
export function seatOf(room: PvpRoom, token: unknown): Slot | null {
  if (typeof token !== 'string') return null;
  const given = Buffer.from(token);
  for (const slot of [1, 2] as const) {
    const expected = Buffer.from(room.players[slot]?.token ?? '');
    if (expected.length > 0 && given.length === expected.length && crypto.timingSafeEqual(given, expected)) return slot;
  }
  return null;
}

/**
 * The same table seen from the other chair: the engine's helpers and the screen always look from PLAYER.
 * "5:AI_1" is how the engine writes whose turn something happened in.
 */
const seenBy = (state: ArenaDuelState, slot: Slot): ArenaDuelState =>
  slot === 1 ? state : JSON.parse(JSON.stringify(state).replace(/"((?:\d+:)?)(PLAYER|AI_1)"/g, (_, turn, seat) => `"${turn}${seat === 'PLAYER' ? 'AI_1' : 'PLAYER'}"`));

/** What lies face down is known only to whoever controls it: for the other player every one of them is the same card. */
export function hideFaceDown(state: ArenaDuelState, viewer: SeatId): ArenaDuelState {
  const own = new Set<string>();
  let hidden = false;
  const see = (cardId: string, controller: string) => {
    if (!isFaceDown(cardId)) return;
    if (controller === viewer) own.add(cardId.split('#')[0]);
    else hidden = true;
  };
  for (const sid of state.seatOrder) for (const p of state.seats[sid].battlefield) see(p.cardId, sid);
  for (const item of state.stack) see(item.cardId, item.controller);
  // Hideaway: what the other one keeps in exile is only a back.
  const veil = (p: ArenaDuelState['seats'][SeatId]['battlefield'][number]) => (p.hidden ? { ...p, hidden: p.hidden.map((h) => ({ ...h, cardId: 'HIDDEN' })) } : p);
  if (state.seatOrder.some((sid) => sid !== viewer && [...state.seats[sid].battlefield, ...(state.seats[sid].phasedOut ?? [])].some((p) => p.hidden))) {
    const veiled = Object.fromEntries(
      Object.entries(state.seats).map(([sid, seat]) => [sid, sid === viewer ? seat : { ...seat, battlefield: seat.battlefield.map(veil), phasedOut: seat.phasedOut?.map(veil) }])
    ) as ArenaDuelState['seats'];
    state = { ...state, seats: veiled };
  }
  if (!hidden) return state;
  return JSON.parse(JSON.stringify(state).replace(/([\w'.,-]+)~(fd|cl)(?=[#_"\\])/g, (whole, id, how) => (own.has(`${id}~${how}`) ? whole : `plains~${how}`)));
}

// ===== Decks =====

interface CheckedDeck {
  deck: string[];
  sideboard: string[];
  commander: string | null;
  tokenArts?: TokenChoices;
}
export interface RawDeck {
  deckCardIds?: unknown;
  sideboardCardIds?: unknown;
  commanderCardId?: unknown;
  tokenArts?: unknown;
  /** Names of the imported cards, so this server can look them up by itself. */
  cardNames?: unknown;
}

const countCards = (ids: string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};
const toEntries = (ids: string[]) => [...countCards(ids)].map(([cardId, qty]) => ({ cardId, qty }));

/** Imported cards are read again from the official source: what the browser says about them is not trusted. */
async function learnCards(ids: string[], rawNames: unknown): Promise<string | null> {
  const missing = [...new Set(ids)].filter((id) => !CARDS_BY_ID.has(id));
  if (missing.length === 0) return null;
  const names = rawNames && typeof rawNames === 'object' ? (rawNames as Record<string, unknown>) : {};
  const wanted = missing.flatMap((id) => (typeof names[id] === 'string' ? [String(names[id]).slice(0, 120)] : []));
  if (missing.length > MAX_NEW_CARDS) return 'Seu deck tem cartas importadas demais para uma partida online.';
  if (wanted.length > 0) {
    if (getAllDynamicCards().length + wanted.length > MAX_GUEST_CARDS) {
      const used = guestCardIds();
      unregisterDynamicCards(ALL_CARDS.map((c) => c.id).filter((id) => id.startsWith('sf_') && !isBuiltInCard(id) && !used.has(id)));
    }
    registerDynamicCards((await resolveCardNames([...new Set(wanted)])).resolved, false);
  }
  const left = missing.filter((id) => !CARDS_BY_ID.has(id));
  if (left.length === 0) return null;
  const label = left.slice(0, 3).map((id) => (typeof names[id] === 'string' ? names[id] : id)).join(', ');
  return `Não consegui confirmar ${left.length === 1 ? 'esta carta importada' : 'estas cartas importadas'}: ${label}${left.length > 3 ? ` e mais ${left.length - 3}` : ''}.`;
}

/** Same rules as the deck editor: official card list, copies and deck size. */
async function checkDeck(raw: RawDeck, format: MtgFormatDef): Promise<CheckedDeck | { error: string }> {
  const read = (list: unknown, max: number) => (Array.isArray(list) ? list : []).slice(0, max).map((id) => extractCardId(String(id)));
  const deck = read(raw.deckCardIds, MAX_DECK_CARDS);
  const isCommander = format.id === 'COMMANDER';
  const sideboard = isCommander ? [] : read(raw.sideboardCardIds, MAX_SIDEBOARD_CARDS);
  const commander = isCommander && raw.commanderCardId ? extractCardId(String(raw.commanderCardId)) : null;
  const unknown = await learnCards([...deck, ...sideboard, ...(commander ? [commander] : [])], raw.cardNames);
  if (unknown) return { error: unknown };
  const issue = getDeckFormatIssue(toEntries(deck), format.id, commander);
  if (issue) return { error: `Seu deck não vale em ${format.shortLabel}. ${issue}` };
  // The copy limit counts main deck and sideboard together.
  const together = sideboard.length > 0 ? getDeckFormatIssue(toEntries([...deck, ...sideboard]), format.id, commander) : null;
  if (together) return { error: `Seu sideboard não vale em ${format.shortLabel}. ${together}` };
  return { deck, sideboard, commander, tokenArts: cleanTokenChoices(raw.tokenArts) };
}

/** Between games cards only move between the two piles, and the main deck keeps its minimum. */
function swapSideboard(player: PvpPlayer, nextMain: unknown): boolean {
  if (!Array.isArray(nextMain)) return true;
  const left = countCards([...player.deck, ...player.sideboard]);
  const ids = nextMain.slice(0, MAX_DECK_CARDS).map((id) => extractCardId(String(id)));
  for (const id of ids) {
    const have = left.get(id) ?? 0;
    if (have === 0) return false;
    left.set(id, have - 1);
  }
  if (ids.length < Math.min(60, player.deck.length)) return false;
  player.deck = ids;
  player.sideboard = [...left].flatMap(([id, qty]) => Array.from({ length: qty }, () => id));
  return true;
}

// ===== Finding a match =====

export interface PvpIdentity {
  name: unknown;
  account: { username: string; displayName: string } | null;
}

const makePlayer = (who: PvpIdentity, deck: CheckedDeck): PvpPlayer => ({
  token: crypto.randomBytes(24).toString('base64url'),
  name: who.account?.displayName ?? (String(who.name ?? '').replace(/[<>\p{C}]/gu, '').trim().slice(0, 24) || 'Visitante'),
  account: who.account?.username ?? null,
  ...deck,
  wins: 0,
  ready: false,
  lastSeen: Date.now(),
});

const careerPlayer = (who: PvpIdentity, deck: CheckedDeck, format: MtgFormatDef): PvpPlayer => ({
  ...makePlayer(who, deck),
  power: rateCardList(deck.deck, getDeckTargetSize(format.id)).overall,
});
const careerPower = (room: PvpRoom): number | null => (room.career ? (room.players[1].power ?? 0) : null);

const isOpen = (room: PvpRoom): boolean => room.status === 'WAITING' && Date.now() - room.players[1].lastSeen < HOST_GONE_MS;

export function listOpenRooms(recordOf: (username: string) => PvpLobbyRoom['hostRecord']): { rooms: PvpLobbyRoom[]; playing: number } {
  const rooms = [...ROOMS.values()]
    .filter((r) => r.isPublic && isOpen(r))
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, 40)
    .map((r) => ({
      code: r.code,
      hostName: r.players[1].name,
      hostAccount: r.players[1].account !== null,
      hostRecord: r.players[1].account ? recordOf(r.players[1].account) : null,
      formatId: r.formatId,
      formatLabel: formatOf(r).shortLabel,
      seriesFormat: r.seriesFormat,
      waitingSec: Math.round((Date.now() - r.createdAt) / 1000),
      careerPower: careerPower(r),
    }));
  return { rooms, playing: [...ROOMS.values()].filter((r) => r.status === 'PLAYING' || r.status === 'SIDEBOARDING').length };
}

/** The room of an invite link; null when the link brings none, or the room is gone. */
export function readInvite(raw: unknown): PvpInvite | null {
  const room = typeof raw === 'string' ? ROOMS.get(raw.trim().toUpperCase()) : undefined;
  if (!room) return null;
  const { code, formatId, seriesFormat, players } = room;
  // The host's browser may be asleep while they send the link: only leaving closes the room.
  return { code, open: room.status === 'WAITING', hostName: players[1].name, formatId, formatLabel: formatOf(room).shortLabel, seriesFormat, careerPower: careerPower(room) };
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(): string {
  let code: string;
  do code = Array.from({ length: 6 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');
  while (ROOMS.has(code));
  return code;
}

interface RoomRequest extends RawDeck {
  formatId?: unknown;
  seriesFormat?: unknown;
  isPublic?: unknown;
  /** The deck is the one of the player's career. */
  career?: unknown;
}

function openRoom(who: PvpIdentity, deck: CheckedDeck, format: MtgFormatDef, body: RoomRequest, isPublic: boolean): PvpResult {
  if (ROOMS.size >= MAX_ROOMS) return fail('Muitas salas abertas agora. Tente daqui a pouco.', 429);
  const now = Date.now();
  const career = body.career === true;
  const room: PvpRoom = {
    code: newCode(),
    isPublic,
    career,
    status: 'WAITING',
    formatId: format.id,
    seriesFormat: career ? 'BO1' : body.seriesFormat === 'BO5' || body.seriesFormat === 'BO3' ? body.seriesFormat : 'BO1',
    currentGame: 1,
    version: 1,
    players: { 1: career ? careerPlayer(who, deck, format) : makePlayer(who, deck), 2: null },
    opening: null,
    waiting: null,
    passed: [],
    ending: false,
    lastLoser: null,
    lastEmote: null,
    state: null,
    createdAt: now,
    updatedAt: now,
  };
  ROOMS.set(room.code, room);
  saveSoon();
  return { room, slot: 1, seated: true };
}

function sit(room: PvpRoom, who: PvpIdentity, deck: CheckedDeck): PvpResult {
  room.players[2] = room.career ? careerPlayer(who, deck, formatOf(room)) : makePlayer(who, deck);
  room.players[1].lastSeen = Math.max(room.players[1].lastSeen, Date.now() - AWAY_MS / 2);
  startGame(room);
  touch(room);
  return { room, slot: 2, seated: true };
}

export async function createRoom(who: PvpIdentity, body: RoomRequest): Promise<PvpResult> {
  const format = MTG_FORMATS.find((f) => f.id === body.formatId) ?? MTG_FORMATS[0];
  const deck = await checkDeck(body, format);
  return 'error' in deck ? fail(deck.error, 400) : openRoom(who, deck, format, body, body.isPublic === true);
}

export async function joinRoom(code: string, who: PvpIdentity, body: RoomRequest): Promise<PvpResult> {
  const room = ROOMS.get(code);
  if (!room) return fail('Sala não encontrada.', 404);
  if (room.status !== 'WAITING') return fail('Esta sala já está cheia.');
  if (Boolean(room.career) !== (body.career === true)) {
    return fail(room.career ? 'Esta sala é de carreira. Entre pela aba Temporada da sua carreira.' : 'Esta sala não é de carreira. Entre por PvP, no menu do site.');
  }
  if (room.career && body.formatId !== room.formatId) return fail(`Esta sala é de carreiras em ${formatOf(room).shortLabel}.`);
  const deck = await checkDeck(body, formatOf(room));
  if ('error' in deck) return fail(deck.error, 400);
  // Checking the deck may have taken a while.
  if (ROOMS.get(code) !== room || room.status !== 'WAITING') return fail('Outra pessoa entrou nesta sala antes.');
  return sit(room, who, deck);
}

/** Sits with whoever has waited longest in this format, or waits for the next one. */
export async function quickMatch(who: PvpIdentity, body: RoomRequest): Promise<PvpResult> {
  const format = MTG_FORMATS.find((f) => f.id === body.formatId) ?? MTG_FORMATS[0];
  const deck = await checkDeck(body, format);
  if ('error' in deck) return fail(deck.error, 400);
  const career = body.career === true;
  const room = [...ROOMS.values()]
    .filter((r) => r.isPublic && isOpen(r) && Boolean(r.career) === career && r.formatId === format.id && !(who.account && r.players[1].account === who.account.username))
    .sort((a, b) => a.createdAt - b.createdAt)[0];
  return room ? sit(room, who, deck) : openRoom(who, deck, format, body, true);
}

// ===== A game =====

function startGame(room: PvpRoom): void {
  const host = room.players[1];
  const guest = room.players[2]!;
  const format = formatOf(room);
  const duel = createArenaDuel({
    format: '1V1',
    startingLifeMode: format.hasCommanderZone ? 'COMMANDER_40' : 'STANDARD',
    mtgFormat: format.id,
    exactRivalDeck: true,
    playerCommanderId: host.commander ?? undefined,
    difficulty: 2,
    playerDeckCardIds: host.deck,
    primaryOpponent: { ...SEED_NPCS[0], name: guest.name },
    activeLocation: null,
    customOpponents: [
      {
        id: 'pvp-guest',
        name: guest.name,
        title: 'Planeswalker PvP',
        scryfallPortraitName: 'Jace, the Mind Sculptor',
        aiProfile: 'CONTROL',
        avatarTint: '#38bdf8',
        commanderCardId: guest.commander ?? '',
        deckCardIds: guest.deck,
      },
    ],
  });
  // Drawn for the first game; afterwards whoever lost starts.
  const starts: Slot = room.lastLoser ?? (crypto.randomInt(2) === 0 ? 1 : 2);
  const first = seatId(starts);
  room.state = {
    ...duel,
    online: true,
    phase: 'MAIN_1',
    startingSeatId: first,
    activeSeatId: first,
    seats: {
      ...duel.seats,
      PLAYER: { ...duel.seats.PLAYER, name: host.name, isHuman: true, tokenArts: host.tokenArts },
      AI_1: { ...duel.seats.AI_1, name: guest.name, isHuman: true, tokenArts: guest.tokenArts },
    },
    log: [`Jogo ${room.currentGame} em ${format.shortLabel}: ${host.name} contra ${guest.name}.`, `${room.players[starts]!.name} ${room.lastLoser ? 'perdeu o jogo anterior e começa' : 'começa, por sorteio'}.`],
  };
  room.opening = { 1: { mulligans: 0, kept: false }, 2: { mulligans: 0, kept: false } };
  room.status = 'PLAYING';
  room.waiting = null;
  room.passed = [];
  room.ending = false;
  room.endStep = false;
  host.ready = guest.ready = false;
}

const shuffle = <T,>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** London mulligan: seven new cards every time, and the difference goes to the bottom when keeping. */
function chooseHand(room: PvpRoom, slot: Slot, action: 'keep' | 'mulligan', bottomIds: unknown): string | null {
  const state = room.state!;
  const mine = room.opening![slot];
  const sid = seatId(slot);
  const seat = state.seats[sid];
  if (mine.kept) return 'Você já manteve sua mão.';
  const log = (line: string) => [...state.log, `${seat.name} ${line}`];
  if (action === 'mulligan') {
    if (mine.mulligans >= 6) return 'Não dá mais para trocar a mão.';
    mine.mulligans += 1;
    const cards = shuffle([...seat.deck, ...seat.hand]);
    room.state = { ...state, seats: { ...state.seats, [sid]: { ...seat, hand: cards.slice(0, 7), deck: cards.slice(7) } }, log: log('trocou a mão inicial.') };
    return null;
  }
  const toBottom = getCardsToBottomForMulligan(mine.mulligans, state.mulligan.freeMulliganAvailable);
  const bottom = Array.isArray(bottomIds) ? [...new Set(bottomIds.map(String))].filter((id) => seat.hand.includes(id)) : [];
  if (bottom.length !== toBottom) return `Escolha ${toBottom} ${toBottom === 1 ? 'carta' : 'cartas'} para o fundo do grimório.`;
  mine.kept = true;
  const hand = seat.hand.filter((id) => !bottom.includes(id));
  room.state = { ...state, seats: { ...state.seats, [sid]: { ...seat, hand, deck: [...seat.deck, ...bottom] } }, log: log(`manteve ${hand.length} cartas.`) };
  if (room.opening![1].kept && room.opening![2].kept) {
    room.opening = null;
    for (const sid of room.state.seatOrder) room.state = beginWithLeylines(room.state, sid);
    room.state.log.push(`--- Turno 1 · Vez de ${room.state.seats[room.state.activeSeatId].name} ---`);
  }
  return null;
}

/** An ability that could change this combat: pumping, regenerating, pinging. */
const hasCombatAbility = (state: ArenaDuelState, slot: Slot): boolean =>
  state.seats[seatId(slot)].battlefield.some((perm) => {
    const card = getArenaPermanentCardDef(perm);
    if (!card || card.type === 'LAND') return false;
    return permanentAbilities(card, perm).some(
      (a) => canActivateAbilityNow(state, seatId(slot), perm.instanceId, a) && arenaCanAffordActivatedAbility(state, seatId(slot), perm, a)
    );
  });

/**
 * Moves the table on until somebody has a decision to make. A player is only asked when they have
 * something to answer with.
 */
function settle(room: PvpRoom): void {
  room.waiting = null;
  for (let guard = 0; guard < 600; guard += 1) {
    const s = room.state!;
    if (s.winnerTeam) return;
    const asked = s.pendingHandReveal?.viewerSeatId ?? s.pendingScry?.seatId;
    if (asked) {
      room.waiting = { kind: 'CHOICE', slot: slotOf(asked) };
      return;
    }
    const active = slotOf(s.activeSeatId);
    const top = s.stack[s.stack.length - 1];
    if (top) {
      const answers = other(slotOf(top.controller));
      if (playerHasInstantResponse(seenBy(s, answers))) {
        room.waiting = { kind: 'STACK', slot: answers };
        return;
      }
      const resolved = arenaResolveTopOfStack(s);
      if (resolved === s) return;
      room.state = resolved;
    } else if (s.phase === 'COMBAT_DECLARE_BLOCKERS') {
      const defends = other(active);
      if (playerNeedsCombatResponse(seenBy(s, defends)) || hasCombatAbility(s, defends)) {
        room.waiting = { kind: 'BLOCK', slot: defends };
        return;
      }
      room.state = arenaAssignBlockers(s, []);
    } else if (s.phase === 'COMBAT_DAMAGE') {
      const acts = [active, other(active)].find((x) => !room.passed.includes(x) && (playerHasCastableInstant(seenBy(s, x)) || hasCombatAbility(s, x)));
      if (acts) {
        room.waiting = { kind: 'TRICK', slot: acts };
        return;
      }
      room.passed = [];
      room.state = arenaResolveCombat(s);
      if (room.state.phase === 'COMBAT_DAMAGE') return;
    } else if (room.ending) {
      const answers = other(active);
      if (!room.passed.includes(answers) && playerHasCastableInstant(seenBy(s, answers))) {
        room.waiting = { kind: 'END', slot: answers };
        return;
      }
      if (!room.endStep) {
        room.endStep = true;
        room.state = arenaBeginEndStep(s);
        continue;
      }
      const asked = arenaAskCleanup(s);
      if (asked !== s) {
        room.state = asked;
        continue;
      }
      room.ending = room.endStep = false;
      room.passed = [];
      room.state = arenaPassTurn(s, true);
    } else return;
  }
}

/** Counts a finished game; the series goes on or ends. */
function closeGame(room: PvpRoom): void {
  const winner: Slot = room.state!.winnerTeam === room.state!.seats.PLAYER.teamId ? 1 : 2;
  room.players[winner]!.wins += 1;
  room.lastLoser = other(winner);
  room.waiting = null;
  room.opening = null;
  if (room.players[winner]!.wins >= getWinsNeeded(room.seriesFormat)) finishMatch(room, winner);
  else room.status = 'SIDEBOARDING';
}

const isCounted = (room: PvpRoom): boolean => {
  const [a, b] = [room.players[1].account, room.players[2]?.account];
  return Boolean(a && b && a !== b);
};

function finishMatch(room: PvpRoom, winner: Slot): void {
  room.status = 'FINISHED';
  room.lastLoser = other(winner);
  if (!isCounted(room)) return;
  for (const slot of [1, 2] as const) recordPvpResult(room.players[slot]!.account!, slot === winner);
}

/** Who has to do something for the match to go on. */
function owes(room: PvpRoom, slot: Slot): boolean {
  if (room.status === 'SIDEBOARDING') return !room.players[slot]!.ready;
  if (room.status !== 'PLAYING') return false;
  if (room.opening) return !room.opening[slot].kept;
  return room.waiting ? room.waiting.slot === slot : slotOf(room.state!.activeSeatId) === slot;
}

export function presenceOf(room: PvpRoom, slot: Slot): PvpPresence {
  const them = room.players[other(slot)];
  if (!them) return { theirAwaySec: null, canClaim: false, canForce: false };
  const now = Date.now();
  const away = now - them.lastSeen;
  const idle = now - room.updatedAt;
  const theirs = owes(room, other(slot));
  return {
    theirAwaySec: Math.round(away / 1000),
    canClaim: theirs && !owes(room, slot) && (away > AWAY_MS || idle > IDLE_MS),
    canForce: room.waiting?.slot === other(slot) && idle > FORCE_MS[room.waiting.kind],
  };
}

// ===== Plays =====

export interface PvpAction extends RawDeck {
  action?: string;
  cardInstanceId?: unknown;
  targetPermId?: unknown;
  /** The player something is aimed at, when it isn't a permanent. */
  targetFace?: unknown;
  attackerIds?: unknown;
  planeswalkerId?: unknown;
  blockers?: unknown;
  permId?: unknown;
  abilityId?: unknown;
  loyaltyMode?: unknown;
  modeIndex?: unknown;
  xValue?: unknown;
  /** Position and name of another way of using a card (Adventure, Evoke, Cycling...). */
  /** Which door of a Room to unlock. */
  door?: unknown;
  playIndex?: unknown;
  playLabel?: unknown;
  /** Which way a card in the graveyard is cast. */
  yardKind?: unknown;
  /** Plays the card on top of the library. */
  fromTop?: unknown;
  graveyardIndex?: unknown;
  cardId?: unknown;
  bottomIds?: unknown;
  /** Answer to a question: position of what was chosen, or null for nothing. */
  answer?: unknown;
  /** Answer to scry and surveil: for each card, whether it leaves the top. */
  away?: unknown;
  /** Scry: which looked at card ends up above the others. */
  order?: unknown;
  nextMainIds?: unknown;
  emote?: unknown;
}

const int = (raw: unknown, max: number): number | undefined => (Number.isInteger(raw) ? Math.min(max, Math.max(0, raw as number)) : undefined);
const refusal = (before: ArenaDuelState, after: ArenaDuelState, fallback: string): string =>
  after.log.length > before.log.length ? after.log[after.log.length - 1].replace(/^[^\p{L}\p{N}]+/u, '') : fallback;

/** The table after one play, or why it is refused. */
function play(room: PvpRoom, slot: Slot, body: PvpAction): ArenaDuelState | string {
  const s = room.state!;
  const me = seatId(slot);
  const them = seatId(other(slot));
  const seat = s.seats[me];
  const quiet = s.stack.length === 0;
  const main = s.activeSeatId === me && (s.phase === 'MAIN_1' || s.phase === 'MAIN_2') && quiet;
  const permId = typeof body.permId === 'string' ? body.permId : '';
  const perm = seat.battlefield.find((p) => p.instanceId === permId);
  const permCard = perm && getArenaPermanentCardDef(perm);
  const x = int(body.xValue, 40);
  const modeIndex = int(body.modeIndex, 20);

  let target: ArenaTarget | undefined;
  if (typeof body.targetPermId === 'string') {
    // The owner comes from the permanent itself; one that just left can't turn into a hit on the player.
    const owner = s.seatOrder.find((sid) => s.seats[sid].battlefield.some((p) => p.instanceId === body.targetPermId));
    if (!owner) return 'O alvo não está mais na mesa.';
    target = { seatId: owner, permanentId: body.targetPermId };
  } else if (body.targetFace === 'ME' || body.targetFace === 'OPPONENT') target = { seatId: body.targetFace === 'ME' ? me : them, face: true };

  const did = (next: ArenaDuelState, fallback: string): ArenaDuelState | string =>
    next.stack !== s.stack || next.seats !== s.seats ? next : refusal(s, next, fallback);

  switch (body.action) {
    case 'play_card': {
      const handId = String(body.cardInstanceId ?? '');
      if (!seat.hand.includes(handId)) return 'Esta carta não está mais na sua mão.';
      if (body.playIndex !== undefined) {
        const option = getHandPlays(s, me, handId)[int(body.playIndex, 50) ?? -1];
        if (!option || option.label !== body.playLabel) return 'Esta opção mudou. Escolha de novo.';
        const blocked = getHandPlayBlock(s, me, handId, option);
        return blocked ?? did(arenaUseHandPlaySmart(s, me, handId, option, target, modeIndex, x), 'Não dá para usar esta carta agora.');
      }
      const blocked = handCastBlock(s, me, handId);
      if (blocked) return blocked;
      return did(
        CARDS_BY_ID.get(extractCardId(handId))!.type === 'LAND' ? arenaPlayLand(s, me, handId) : arenaPushSpellToStackSmart(s, me, handId, target, modeIndex, x),
        'Não dá para jogar esta carta agora.'
      );
    }
    case 'cast_commander':
      return did(arenaCastCommanderSmart(s, me, x), 'Não dá para conjurar o comandante agora.');
    case 'cast_adventurer':
      return did(arenaCastAdventurerSmart(s, me, String(body.cardId ?? '')), 'Não dá para conjurar esta criatura agora.');
    case 'play_yard_land':
      return did(arenaPlayYardLand(s, me, String(body.cardId ?? '')), 'Não dá para jogar este terreno do cemitério agora.');
    case 'play_graveyard': {
      const index = int(body.graveyardIndex, 1000) ?? -1;
      const top = body.fromTop === true;
      const id = top ? seat.deck[0] : seat.graveyard[index];
      const card = id === undefined ? undefined : CARDS_BY_ID.get(extractCardId(id));
      if (!card || card.id !== body.cardId) return top ? 'O topo do grimório mudou.' : 'O cemitério mudou. Escolha de novo.';
      if (top) return main || card.type === 'INSTANT' ? did(arenaCastFromGraveyardSmart(s, me, LIBRARY_TOP, 'ESCAPE', target, modeIndex, x), 'Falta mana ou alvo.') : 'Só no seu turno, fora do combate.';
      if (typeof body.abilityId === 'string') {
        const ability = getZoneAbilities(card).find((a) => a.id === body.abilityId);
        if (!ability) return 'Esta habilidade não existe.';
        return zoneAbilityBlock(s, me, id, ability) ?? did(arenaActivateZoneAbilitySmart(s, me, index, ability, target, x), 'Falta mana ou alvo.');
      }
      if (getYardCard(card).type !== 'INSTANT' && !main) return 'Só no seu turno, fora do combate.';
      return did(arenaCastFromGraveyardSmart(s, me, index, body.yardKind === 'ESCAPE' ? 'ESCAPE' : 'FLASHBACK', target, modeIndex, x), 'Falta mana ou alvo.');
    }
    case 'activate_loyalty':
      if (!perm || !main || !canUseLoyaltyNow(s, perm)) return 'Só uma vez por turno, no seu turno e fora do combate.';
      return did(arenaActivateLoyalty(s, me, permId, String(body.loyaltyMode ?? ''), target, x), 'Esta habilidade não pode ser usada agora.');
    case 'activate_ability': {
      const ability = perm && permCard ? permanentAbilities(permCard, perm).find((a) => a.id === body.abilityId) : undefined;
      if (!ability || !canActivateAbilityNow(s, me, permId, ability)) return 'Esta habilidade não pode ser usada agora.';
      const used = arenaActivateCardAbilitySmart(s, me, permId, ability, target, x);
      return used === s ? 'Esta habilidade não pode ser usada assim.' : used;
    }
    case 'equip': {
      if (!canEquipNow(s, me) || !target?.permanentId || perm?.equippedToPermId === target.permanentId) return 'Não dá para equipar agora.';
      const next = arenaEquipArtifact(s, me, permId, target.permanentId);
      // It waits on the stack like any ability; without the mana nothing goes there.
      return next.stack.length > s.stack.length ? next : 'Não dá para equipar agora.';
    }
    case 'crew':
      return did(arenaCrewVehicle(s, me, permId), 'Falta poder para tripular.');
    case 'level_up':
      return main ? did(arenaLevelUpClassSmart(s, me, permId), 'Falta mana para subir de nível.') : 'Só no seu turno, fora do combate.';
    case 'use_token':
      return did(arenaActivateToken(s, me, permId), 'Esta ficha não pode ser usada agora.');
    case 'unlock':
      return main ? did(arenaUnlockRoom(s, me, permId, int(body.door, 2)), 'Falta mana para destrancar esta porta.') : 'Só no seu turno, fora do combate.';
    case 'transform':
    case 'station': {
      if (!main) return 'Só no seu turno, fora do combate.';
      const run = body.action === 'transform' ? arenaTransformPermanent : arenaStationPermanent;
      return did(run(s, me, permId), 'Não dá para fazer isso agora.');
    }
    case 'attack': {
      if (s.activeSeatId !== me || !quiet || (s.phase !== 'MAIN_1' && s.phase !== 'COMBAT_DECLARE_ATTACKERS')) return 'Não é hora de atacar.';
      const ids = Array.isArray(body.attackerIds) ? body.attackerIds.map(String) : [];
      const walker = typeof body.planeswalkerId === 'string' && s.seats[them].battlefield.some((p) => p.instanceId === body.planeswalkerId) ? body.planeswalkerId : null;
      if (ids.length === 0) return 'Escolha quem ataca.';
      const next = arenaDeclareAttackers(s, ids, them, walker ? Object.fromEntries(ids.map((id) => [id, walker])) : undefined);
      // An effect may use up the combat instead ("skips that combat phase").
      return next.combat.attackers.length > 0 || next.phase !== s.phase ? next : refusal(s, next, 'Estas criaturas não podem atacar.');
    }
    case 'skip_attack':
      return s.activeSeatId === me && quiet && s.phase === 'COMBAT_DECLARE_ATTACKERS' ? { ...s, phase: 'MAIN_2' } : 'Não é hora de atacar.';
    default:
      return 'Ação inválida.';
  }
}

const readBlockers = (raw: unknown): Array<{ attackerId: string; blockerId: string }> =>
  (Array.isArray(raw) ? raw : []).slice(0, 100).flatMap((b) => (b && typeof b.attackerId === 'string' && typeof b.blockerId === 'string' ? [{ attackerId: b.attackerId, blockerId: b.blockerId }] : []));

/** What the player chose in the middle of an effect; the same state when the choice isn't one of those offered. */
function answer(state: ArenaDuelState, body: PvpAction): ArenaDuelState {
  const rev = state.pendingHandReveal;
  if (rev) {
    if (body.answer !== null) return Number.isInteger(body.answer) ? arenaResolveHandReveal(state, body.answer as number) : state;
    const mayRefuse = rev.optional || rev.action === 'REVEAL_ONLY' || (!rev.action.startsWith('OWN_') && !hasPick(state, rev));
    return mayRefuse ? arenaResolveHandReveal(state, null) : state;
  }
  if (!state.pendingScry || !Array.isArray(body.away)) return state;
  const gone = state.pendingScry.kind === 'SURVEIL' ? 'GRAVEYARD' : 'BOTTOM';
  const order = Array.isArray(body.order) ? body.order.slice(0, 50).filter((i): i is number => Number.isInteger(i)) : [];
  return arenaResolveScry(state, Object.fromEntries(body.away.slice(0, 50).map((away, i) => [i, away === true ? gone : 'TOP'])), order);
}
const hasPick = (state: ArenaDuelState, rev: PendingHandReveal): boolean =>
  state.seats[rev.targetSeatId].hand.some((id) => {
    const card = CARDS_BY_ID.get(extractCardId(id));
    return card && isCardEligibleForHandReveal(card, rev.action);
  });

export function act(room: PvpRoom, slot: Slot, body: PvpAction): PvpResult {
  const me = room.players[slot]!;
  const them = room.players[other(slot)];
  const done = (): PvpResult => {
    touch(room);
    return { room, slot };
  };

  switch (body.action) {
    case 'emote':
      room.lastEmote = { from: me.name, text: String(body.emote ?? '').replace(/[<>\p{C}]/gu, '').slice(0, 40), at: Date.now() };
      room.version += 1;
      return { room, slot };
    case 'leave':
      if (room.status === 'WAITING') ROOMS.delete(room.code);
      // Whoever still waits for a rematch sees that nobody is there.
      else if (room.status === 'FINISHED') me.lastSeen = 0;
      else return fail('A partida ainda não terminou.');
      saveSoon();
      return { room, slot };
    case 'claim_win': {
      if (!presenceOf(room, slot).canClaim) return fail('O outro jogador ainda está na partida.');
      const state = room.state!;
      if (!state.winnerTeam) room.state = { ...state, winnerTeam: state.seats[seatId(slot)].teamId, log: [...state.log, `${them!.name} saiu da partida. ${me.name} venceu.`] };
      me.wins = getWinsNeeded(room.seriesFormat);
      room.waiting = room.opening = null;
      finishMatch(room, slot);
      return done();
    }
    case 'sideboard':
    case 'rematch': {
      if (room.status !== (body.action === 'sideboard' ? 'SIDEBOARDING' : 'FINISHED') || !them) return fail('Agora não.');
      if (me.ready) return { room, slot };
      if (body.action === 'sideboard' && !swapSideboard(me, body.nextMainIds)) {
        return fail('Troque só entre o deck e o sideboard, com pelo menos 60 cartas no deck.', 400);
      }
      me.ready = true;
      if (them.ready) {
        if (body.action === 'rematch') {
          me.wins = them.wins = 0;
          room.currentGame = 1;
          room.rematches = (room.rematches ?? 0) + 1;
        } else room.currentGame += 1;
        startGame(room);
      }
      return done();
    }
  }

  if (room.status !== 'PLAYING' || !room.state) return fail('A partida não está em andamento.');
  const state = room.state;

  if (body.action === 'concede') {
    room.state = { ...state, winnerTeam: state.seats[seatId(other(slot))].teamId, log: [...state.log, `${me.name} desistiu do jogo.`] };
    closeGame(room);
    return done();
  }
  if (room.opening) {
    if (body.action !== 'keep' && body.action !== 'mulligan') return fail('Escolham as mãos iniciais primeiro.');
    const refused = chooseHand(room, slot, body.action, body.bottomIds);
    return refused ? fail(refused) : done();
  }

  const { waiting } = room;
  if (waiting?.kind === 'CHOICE') {
    let next: ArenaDuelState;
    if (waiting.slot === slot && body.action === 'answer') next = answer(state, body);
    else if (waiting.slot !== slot && body.action === 'pass' && presenceOf(room, slot).canForce) next = arenaAnswerForAbsent(state);
    else return fail(waiting.slot === slot ? 'Responda à escolha primeiro.' : 'Espere a escolha do outro jogador.');
    if (next === state) return fail('Esta escolha não vale. Escolha de novo.');
    room.state = next;
  } else if (body.action === 'pass') {
    if (!waiting) return fail('Não há nada para passar.');
    if (waiting.slot !== slot && !presenceOf(room, slot).canForce) return fail('Espere a resposta do outro jogador.');
    if (waiting.kind === 'STACK') room.state = arenaResolveTopOfStack(state);
    else if (waiting.kind === 'BLOCK') room.state = arenaAssignBlockers(state, []);
    else room.passed.push(waiting.slot);
  } else if (body.action === 'block') {
    if (waiting?.kind !== 'BLOCK' || waiting.slot !== slot) return fail('Não é hora de bloquear.');
    room.state = arenaAssignBlockers(state, readBlockers(body.blockers));
  } else if (body.action === 'end_turn') {
    if (state.activeSeatId !== seatId(slot)) return fail('Não é a sua vez.');
    if (waiting) return fail('Espere a resposta do outro jogador.');
    room.ending = true;
  } else {
    if (room.ending && waiting?.slot !== slot) return fail('Você já passou o turno.');
    const next = play(room, slot, body);
    if (typeof next === 'string') return fail(next);
    room.state = next;
    room.passed = [];
  }
  settle(room);
  if (room.state!.log.length > 400) room.state = { ...room.state!, log: room.state!.log.slice(-300) };
  if (room.state!.winnerTeam) closeGame(room);
  return done();
}

// ===== What each player sees =====

/** What both players see happen on the table, without the texts: only enough to animate it. */
const SHOWN_EVENTS = new Set<CombatEventType>(['STRIKE_DAMAGE', 'CAST_SPELL', 'SUMMON_COMMANDER', 'LIFE_CHANGE', 'SHIELD_ABSORB', 'CMD_DAMAGE', 'ABILITY_ACTIVATED', 'COUNTER_CHANGED']);
const publicEvents = (queue: CombatEvent[]): CombatEvent[] =>
  queue
    .filter((e) => SHOWN_EVENTS.has(e.type))
    .slice(-16)
    .map(({ id, type, seatId, targetSeatId, sourcePermId, targetPermId, value, heavy }) => ({
      id,
      type,
      label: '',
      seatId,
      targetSeatId,
      sourcePermId,
      targetPermId,
      value,
      heavy,
      // Life and damage are public numbers; the rest is told by the cards themselves.
      popupText: value ? `${value > 0 ? '+' : ''}${value}` : undefined,
    }));

/** Only the top card, and only for whoever has a card that shows it. */
function seenDeckOf(s: ArenaDuelState, sid: SeatId, slot: Slot, hide: (ids: string[]) => string[]): string[] {
  const { deck } = s.seats[sid];
  const hidden = hide(deck);
  return sid === seatId(slot) && getTopPlay(s, sid) ? [deck[0], ...hidden.slice(1)] : hidden;
}

export function viewRoom(room: PvpRoom, slot: Slot): PvpRoomView {
  const me = room.players[slot]!;
  const them = room.players[other(slot)];
  let state: ArenaDuelState | null = null;
  if (room.state) {
    const s = room.state;
    // The other hand and both libraries never leave the server.
    const hide = (ids: string[]) => ids.map(() => 'HIDDEN');
    const choosing = room.waiting?.kind === 'CHOICE' && room.waiting.slot === slot;
    // An effect that shows this player the other hand.
    const shown = choosing && s.pendingHandReveal && !s.pendingHandReveal.action.startsWith('OWN_') ? s.pendingHandReveal.targetSeatId : null;
    const seats = Object.fromEntries(
      Object.entries(s.seats).map(([sid, seat]) => [sid, { ...seat, hand: sid === seatId(slot) || sid === shown ? seat.hand : hide(seat.hand), ...(seat.foretold && sid !== seatId(slot) ? { foretold: hide(seat.foretold) } : {}), deck: seenDeckOf(s, sid as SeatId, slot, hide), seenDeck: undefined, seenOff: undefined }])
    ) as ArenaDuelState['seats'];
    const mine = room.opening?.[slot];
    state = seenBy(
      hideFaceDown({
        ...s,
        seats,
        log: s.log.slice(-80),
        eventQueue: publicEvents(s.eventQueue),
        // What is being chosen is only for who chooses; the rest of the effect stays here.
        pendingHandReveal: choosing ? s.pendingHandReveal : null,
        pendingScry: choosing && !s.pendingHandReveal ? s.pendingScry : null,
        pendingScript: null,
        pickQueue: undefined,
        scryQueue: undefined,
        ...(mine
          ? {
              mulligan: {
                ...s.mulligan,
                status: mine.kept ? 'DONE' : 'PLAYER_DECIDE',
                playerMulligans: mine.mulligans,
                cardsToBottom: getCardsToBottomForMulligan(mine.mulligans, s.mulligan.freeMulliganAvailable),
              },
            }
          : {}),
      }, seatId(slot)),
      slot
    );
  }
  return {
    code: room.code,
    status: room.status,
    isPublic: room.isPublic,
    formatId: room.formatId,
    formatLabel: formatOf(room).shortLabel,
    seriesFormat: room.seriesFormat,
    currentGame: room.currentGame,
    myWins: me.wins,
    theirWins: them?.wins ?? 0,
    myName: me.name,
    theirName: them?.name ?? null,
    theirAccount: Boolean(them?.account),
    counted: isCounted(room),
    career: room.career ? { matchId: `${room.code}-${room.createdAt}-${room.rematches ?? 0}`, myPower: me.power ?? 0, theirPower: them?.power ?? 0 } : null,
    iAmReady: me.ready,
    theyAreReady: them?.ready ?? false,
    opening: room.opening !== null,
    waiting: room.waiting && { kind: room.waiting.kind, mine: room.waiting.slot === slot },
    myMainDeck: me.deck,
    mySideboard: me.sideboard,
    version: room.version,
    lastEmote: room.lastEmote,
    state,
  };
}

/** Texts and pictures of imported cards, only for the ones this player can already see. */
export function visibleCards(room: PvpRoom, slot: Slot, ids: string[]): DynamicMtgCardRecord[] {
  const seen = JSON.stringify(viewRoom(room, slot));
  return [...new Set(ids)].slice(0, 200).flatMap((id) => (id.startsWith('sf_') && seen.includes(`"${id}`) ? (getDynamicCardRecord(id) ?? []) : []));
}
