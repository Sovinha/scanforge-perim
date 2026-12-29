'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { PvpLobby, PvpWaitingRoom } from '@/components/pvp/PvpLobby';
import { PvpTable } from '@/components/pvp/PvpTable';
import { usePvpRoom } from '@/components/pvp/usePvpRoom';
import { playSfx } from '@/engine/sfx';

function PvpArena() {
  const invite = (useSearchParams().get('room') ?? '').trim().toUpperCase();
  const pvp = usePvpRoom();
  const { room } = pvp;
  const started = room !== null && room.status !== 'WAITING';

  useEffect(() => {
    if (started) playSfx('PORTAL');
  }, [started]);

  if (pvp.resuming) return <p className="p-8 text-center text-base text-slate-300">Abrindo o PvP</p>;
  if (!room) return <PvpLobby invite={invite} busy={pvp.busy} error={pvp.error} onEnter={(payload) => void pvp.send(payload)} />;
  if (!room.state) return <PvpWaitingRoom room={room} onLeave={() => void pvp.leave()} />;
  return <PvpTable pvp={pvp} room={room} state={room.state} />;
}

export default function PvpPage() {
  return (
    <Suspense>
      <PvpArena />
    </Suspense>
  );
}
