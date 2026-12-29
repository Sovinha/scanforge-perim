'use client';

import { useEffect } from 'react';
import { PvpLobby, PvpWaitingRoom } from './PvpLobby';
import { PvpTable } from './PvpTable';
import { usePvpRoom } from './usePvpRoom';
import type { PvpInvite } from '@/engine/pvpPlay';
import { playSfx } from '@/engine/sfx';

export function PvpArena({ invite }: { invite: PvpInvite | null }) {
  const pvp = usePvpRoom();
  const { room, resuming, leave } = pvp;
  const started = room !== null && room.status !== 'WAITING';
  /** An invite wins over a finished match, or a room of ours that nobody joined. */
  const stale = Boolean(invite?.open && room && room.code !== invite.code && (room.status === 'FINISHED' || room.status === 'WAITING'));

  useEffect(() => {
    if (started) playSfx('PORTAL');
  }, [started]);
  useEffect(() => {
    if (stale) void leave();
  }, [stale, leave]);
  // Once inside, the address goes back to normal: a reload must not ask again.
  const inside = room !== null && !stale;
  useEffect(() => {
    if (inside && window.location.search) window.history.replaceState(null, '', '/pvp');
  }, [inside]);

  if (resuming || stale) return <p className="p-8 text-center text-base text-slate-300">Abrindo o PvP</p>;
  if (!room) return <PvpLobby invite={invite} busy={pvp.busy} error={pvp.error} onEnter={(payload) => void pvp.send(payload)} />;
  if (!room.state) return <PvpWaitingRoom room={room} onLeave={() => void leave()} />;
  return <PvpTable pvp={pvp} room={room} state={room.state} />;
}
