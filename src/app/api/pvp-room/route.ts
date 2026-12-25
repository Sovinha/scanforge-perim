import { NextResponse } from 'next/server';
import { CARDS_BY_ID } from '@/engine/catalog';
import { checkApiRateLimit } from '@/engine/rateLimit';

export interface PvpPermanent {
  uid: string;
  cardId: string;
  name: string;
  type: string;
  power: number;
  toughness: number;
  tapped: boolean;
  guarding?: boolean;
}

export interface PvpPlayerState {
  slot: 1 | 2;
  name: string;
  life: number;
  hand: string[];
  library: string[];
  battlefield: PvpPermanent[];
  landsPlayedThisTurn: number;
}

export interface PvpRoomState {
  code: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  startingLife: 20 | 40;
  version: number;
  turn: number;
  activeSlot: 1 | 2;
  p1: PvpPlayerState;
  p2: PvpPlayerState | null;
  winnerSlot: 1 | 2 | null;
  lastEmote?: { slot: 1 | 2; name: string; text: string; at: number };
  log: string[];
  updatedAt: number;
}

const g = globalThis as unknown as {
  __scanforgePvpRooms?: Map<string, PvpRoomState>;
};
if (!g.__scanforgePvpRooms) {
  g.__scanforgePvpRooms = new Map<string, PvpRoomState>();
}
const ROOMS = g.__scanforgePvpRooms;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `PERIM-${digits}`;
}

function initPlayer(
  slot: 1 | 2,
  name: string,
  deckIds: string[],
  startingLife: 20 | 40 = 20
): PvpPlayerState {
  const validDeck =
    deckIds.length >= 15
      ? deckIds.filter((id) => CARDS_BY_ID.has(id))
      : [
          'mountain', 'mountain', 'mountain', 'mountain', 'mountain',
          'plains', 'plains', 'plains', 'plains', 'plains',
          'goblin-guide', 'goblin-guide', 'lightning-bolt', 'lightning-bolt',
          'swords-to-plowshares', 'serra-angel', 'thalia-guardian', 'sol-ring',
          'healers-hawk', 'shock',
        ];
  const shuffled = shuffle(validDeck);
  return {
    slot,
    name: name.trim() || `Planeswalker ${slot}`,
    life: startingLife,
    hand: shuffled.slice(0, 7),
    library: shuffled.slice(7),
    battlefield: [],
    landsPlayedThisTurn: 0,
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') ?? '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: 'Código da sala ausente.' }, { status: 400 });
  }
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada.' }, { status: 404 });
  }
  return NextResponse.json(room);
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'pvp-room', 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 });
  }

  const action = String(body.action ?? '');

  if (action === 'CREATE') {
    const code = makeRoomCode();
    const name = String(body.playerName ?? 'Jogador 1');
    const startingLife: 20 | 40 = Number(body.startingLife) === 40 ? 40 : 20;
    const deckIds = Array.isArray(body.deckCardIds)
      ? body.deckCardIds.map(String)
      : [];
    const room: PvpRoomState = {
      code,
      status: 'WAITING',
      startingLife,
      version: 1,
      turn: 1,
      activeSlot: 1,
      p1: initPlayer(1, name, deckIds, startingLife),
      p2: null,
      winnerSlot: null,
      log: [
        `⚔️ Sala ${code} (${startingLife} HP) criada por ${name}. Aguardando oponente...`,
      ],
      updatedAt: Date.now(),
    };
    ROOMS.set(code, room);
    return NextResponse.json(room);
  }

  const code = String(body.code ?? '').trim().toUpperCase();
  const room = ROOMS.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Sala não encontrada.' }, { status: 404 });
  }

  if (action === 'JOIN') {
    if (room.p2) {
      return NextResponse.json(room);
    }
    const name = String(body.playerName ?? 'Jogador 2');
    const deckIds = Array.isArray(body.deckCardIds)
      ? body.deckCardIds.map(String)
      : [];
    room.p2 = initPlayer(2, name, deckIds, room.startingLife);
    room.status = 'PLAYING';
    room.version += 1;
    room.updatedAt = Date.now();
    room.log.push(`🔥 ${name} entrou na sala! Turno 1 de ${room.p1.name}.`);
    return NextResponse.json(room);
  }

  if (room.status !== 'PLAYING' || !room.p2) {
    return NextResponse.json(room);
  }

  const slot = Number(body.slot) === 2 ? 2 : 1;
  const me = slot === 1 ? room.p1 : room.p2;
  const opp = slot === 1 ? room.p2 : room.p1;

  if (action === 'PLAY_CARD' && room.activeSlot === slot) {
    const handIdx = Number(body.handIndex ?? -1);
    if (handIdx >= 0 && handIdx < me.hand.length) {
      const cardId = me.hand[handIdx];
      const def = CARDS_BY_ID.get(cardId);
      if (def) {
        if (def.type === 'LAND' && me.landsPlayedThisTurn >= 1) {
          return NextResponse.json(room);
        }
        me.hand.splice(handIdx, 1);
        if (def.type === 'LAND') {
          me.landsPlayedThisTurn += 1;
          me.battlefield.push({
            uid: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            cardId,
            name: def.name,
            type: def.type,
            power: 0,
            toughness: 0,
            tapped: false,
          });
          room.log.push(`🏔️ ${me.name} baixou terreno ${def.name}.`);
        } else if (def.type === 'INSTANT' || def.type === 'SORCERY') {
          const dmg =
            def.rulesId.includes('DEAL_3') || def.rulesId.includes('TORCH')
              ? 3
              : 2;
          opp.life -= dmg;
          room.log.push(`⚡ ${me.name} conjurou ${def.name} (${dmg} de dano em ${opp.name})!`);
          if (opp.life <= 0) {
            room.status = 'FINISHED';
            room.winnerSlot = slot;
            room.log.push(`🏆 ${me.name} venceu o duelo PvP!`);
          }
        } else {
          me.battlefield.push({
            uid: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            cardId,
            name: def.name,
            type: def.type,
            power: def.power ?? 2,
            toughness: def.toughness ?? 2,
            tapped: false,
          });
          room.log.push(`✨ ${me.name} conjurou ${def.name}.`);
        }
        room.version += 1;
        room.updatedAt = Date.now();
      }
    }
    return NextResponse.json(room);
  }

  if (action === 'ATTACK_ALL' && room.activeSlot === slot) {
    const attackers = me.battlefield.filter(
      (p) => p.type === 'CREATURE' && !p.tapped && p.power > 0
    );
    if (attackers.length > 0) {
      let totalDmg = 0;
      for (const a of attackers) {
        a.tapped = true;
        a.guarding = false;
        totalDmg += a.power;
      }
      // Defending creatures in Guard posture absorb damage equal to their toughness
      let absorbed = 0;
      const guards = opp.battlefield.filter(
        (p) => p.type === 'CREATURE' && p.guarding && !p.tapped
      );
      for (const g of guards) {
        absorbed += Math.max(1, g.toughness);
        g.guarding = false;
      }
      const netDmg = Math.max(0, totalDmg - absorbed);
      opp.life -= netDmg;
      room.log.push(
        absorbed > 0
          ? `⚔️ ${me.name} atacou (${totalDmg}) — bloqueadores de ${opp.name} absorveram ${absorbed} → ${netDmg} de dano!`
          : `⚔️ ${me.name} atacou com ${attackers.length} criatura(s) causando ${netDmg} de dano em ${opp.name}!`
      );
      if (opp.life <= 0) {
        room.status = 'FINISHED';
        room.winnerSlot = slot;
        room.log.push(`🏆 ${me.name} venceu o duelo PvP!`);
      }
      room.version += 1;
      room.updatedAt = Date.now();
    }
    return NextResponse.json(room);
  }

  if (action === 'TOGGLE_GUARD') {
    const uid = String(body.uid ?? '');
    const perm = me.battlefield.find(
      (p) => p.uid === uid && p.type === 'CREATURE' && !p.tapped
    );
    if (perm) {
      perm.guarding = !perm.guarding;
      room.log.push(
        perm.guarding
          ? `🛡️ ${me.name} colocou ${perm.name} em postura de Bloqueio.`
          : `🛡️ ${me.name} retirou ${perm.name} da postura de Bloqueio.`
      );
      room.version += 1;
      room.updatedAt = Date.now();
    }
    return NextResponse.json(room);
  }

  if (action === 'EMOTE') {
    const text = String(body.text ?? '').trim().slice(0, 40);
    if (text) {
      room.lastEmote = { slot, name: me.name, text, at: Date.now() };
      room.log.push(`💬 ${me.name}: "${text}"`);
      room.version += 1;
      room.updatedAt = Date.now();
    }
    return NextResponse.json(room);
  }

  if (action === 'PASS_TURN' && room.activeSlot === slot) {
    const nextSlot: 1 | 2 = slot === 1 ? 2 : 1;
    room.activeSlot = nextSlot;
    if (nextSlot === 1) room.turn += 1;
    const nextPlayer = nextSlot === 1 ? room.p1 : room.p2;
    nextPlayer.landsPlayedThisTurn = 0;
    for (const perm of nextPlayer.battlefield) {
      perm.tapped = false;
    }
    const drawn = nextPlayer.library.shift();
    if (drawn) nextPlayer.hand.push(drawn);
    room.log.push(`🔄 Turno ${room.turn}: vez de ${nextPlayer.name}.`);
    room.version += 1;
    room.updatedAt = Date.now();
    return NextResponse.json(room);
  }

  if (action === 'ADJUST_LIFE') {
    const delta = Number(body.delta ?? 0);
    me.life += delta;
    room.log.push(`❤️ ${me.name} ajustou vida para ${me.life}.`);
    room.version += 1;
    room.updatedAt = Date.now();
    return NextResponse.json(room);
  }

  return NextResponse.json(room);
}
