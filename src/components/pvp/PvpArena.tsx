'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { PvpLobby, PvpWaitingRoom } from './PvpLobby';
import { PvpTable } from './PvpTable';
import { usePvpRoom } from './usePvpRoom';
import type { PvpInvite } from '@/engine/pvpPlay';
import { playSfx } from '@/engine/sfx';

const CareerPvpLobby = dynamic(() => import('./CareerPvpLobby').then((m) => m.CareerPvpLobby));

export function PvpArena({ invite, career }: { invite: PvpInvite | null; career: boolean }) {
  const pvp = usePvpRoom();
  const { room, resuming, leave } = pvp;
  /** Leaving a table goes back to the lobby it came from. */
  const [wasCareer, setWasCareer] = useState(false);
  const inCareer = room ? room.career !== null : wasCareer || career || typeof invite?.careerPower === 'number';
  useEffect(() => {
    if (room) setWasCareer(room.career !== null);
  }, [room]);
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
    if (inside && window.location.search) window.history.replaceState(null, '', inCareer ? '/pvp?career=1' : '/pvp');
  }, [inside, inCareer]);

  if (resuming || stale) return <p className="p-8 text-center text-base text-slate-300">Abrindo o PvP</p>;
  if (!room && inCareer) return <CareerPvpLobby invite={invite} busy={pvp.busy} error={pvp.error} onEnter={(payload) => void pvp.send(payload)} />;
  if (!room) return <PvpLobby invite={invite} busy={pvp.busy} error={pvp.error} onEnter={(payload) => void pvp.send(payload)} />;
  if (!room.state) return <PvpWaitingRoom room={room} onLeave={() => void leave()} />;
  return <PvpTable pvp={pvp} room={room} state={room.state} />;
}
