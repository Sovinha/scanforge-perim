'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { registerDynamicCards, type DynamicMtgCardRecord } from '@/engine/dynamicCards';
import type { PvpPresence, PvpRoomView } from '@/engine/pvpPlay';

const SEAT_KEY = 'scanforge-pvp-seat-v1';
const POLL_MS = 1500;

interface Seat {
  code: string;
  /** Proves which seat is ours; without it the server refuses every action. */
  token: string;
}
interface Reply {
  room?: PvpRoomView;
  presence?: PvpPresence;
  token?: string;
  error?: string;
  cards?: DynamicMtgCardRecord[];
}

/** This tab's own match first, so two tabs can hold two seats; then the last one of this browser. */
function readSeat(): Seat | null {
  for (const store of [sessionStorage, localStorage]) {
    try {
      const seat = JSON.parse(store.getItem(SEAT_KEY) ?? 'null') as Seat | null;
      if (seat?.code && seat.token) return seat;
    } catch {
      // Unreadable: as if there were none.
    }
  }
  return null;
}
function keepSeat(seat: Seat | null): void {
  for (const store of [sessionStorage, localStorage]) {
    if (seat) store.setItem(SEAT_KEY, JSON.stringify(seat));
    else store.removeItem(SEAT_KEY);
  }
}

/** Cards the other player imported are unknown here until the server shows them. */
async function learnCards(room: PvpRoomView, seat: Seat): Promise<void> {
  const ids = new Set((JSON.stringify(room.state) ?? '').match(/(?<=")sf_[a-z0-9_-]+/g) ?? []);
  const missing = [...ids].filter((id) => !CARDS_BY_ID.has(id));
  if (missing.length === 0) return;
  const res = await fetch(`/api/pvp-room?code=${seat.code}&cards=${encodeURIComponent(missing.join(','))}`, { cache: 'no-store', headers: { 'x-seat-token': seat.token } });
  if (res.ok) registerDynamicCards(((await res.json()) as Reply).cards ?? [], false);
}

export function usePvpRoom() {
  const [room, setRoom] = useState<PvpRoomView | null>(null);
  const [presence, setPresence] = useState<PvpPresence | null>(null);
  const [resuming, setResuming] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const seat = useRef<Seat | null>(null);
  const version = useRef(0);

  const show = useCallback(async (reply: Reply) => {
    if (reply.presence) setPresence(reply.presence);
    const { room: next } = reply;
    if (!next || !seat.current) return;
    await learnCards(next, seat.current).catch(() => undefined);
    // An older answer may arrive after a newer one.
    if (!seat.current || next.version < version.current) return;
    version.current = next.version;
    setRoom(next);
  }, []);

  const drop = useCallback((message: string | null) => {
    seat.current = null;
    version.current = 0;
    keepSeat(null);
    setRoom(null);
    setPresence(null);
    setError(message);
  }, []);

  const poll = useCallback(async () => {
    const at = seat.current;
    if (!at) return;
    try {
      const res = await fetch(`/api/pvp-room?code=${at.code}&since=${version.current}`, { cache: 'no-store', headers: { 'x-seat-token': at.token } });
      if (seat.current !== at) return;
      if (res.status === 404 || res.status === 403) {
        drop(version.current > 0 ? 'Esta sala foi encerrada.' : null);
        return;
      }
      setOffline(!res.ok && res.status !== 429);
      if (res.ok) await show((await res.json()) as Reply);
    } catch {
      setOffline(true);
    }
  }, [drop, show]);

  // A reload, or a phone that slept, comes back to the same match.
  useEffect(() => {
    seat.current = readSeat();
    void poll().finally(() => setResuming(false));
    const timer = window.setInterval(() => void poll(), POLL_MS);
    const onShow = () => document.visibilityState === 'visible' && void poll();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [poll]);

  const send = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/pvp-room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...(seat.current ? { code: seat.current.code, token: seat.current.token } : {}), ...payload }),
        });
        const reply = (await res.json()) as Reply;
        if (!res.ok || !reply.room) {
          setError(reply.error ?? 'Ação não permitida agora.');
          return false;
        }
        if (reply.token) {
          seat.current = { code: reply.room.code, token: reply.token };
          version.current = 0;
          keepSeat(seat.current);
        }
        await show(reply);
        return true;
      } catch {
        setError('Sem conexão com o site. Tente de novo.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [show]
  );

  /** Leaves the table; only before it starts or after it ends. */
  const leave = useCallback(async () => {
    await send({ action: 'leave' });
    drop(null);
  }, [drop, send]);

  return { room, presence, resuming, busy, error, setError, offline, send, leave };
}
