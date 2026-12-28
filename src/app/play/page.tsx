'use client';

import { useState } from 'react';
import { Compass, Footprints, Map as MapIcon, Swords } from 'lucide-react';
import dynamic from 'next/dynamic';
import { TibiaPerimMap } from '@/components/overworld/TibiaPerimMap';

// Only the map being used is downloaded.
const AtlasOfPerim = dynamic(() => import('@/components/overworld/AtlasOfPerim').then((m) => m.AtlasOfPerim), { ssr: false });
const OverworldCanvas = dynamic(() => import('@/components/overworld/OverworldCanvas').then((m) => m.OverworldCanvas), { ssr: false });
const MmoPerimWorld = dynamic(() => import('@/components/overworld/MmoPerimWorld'), { ssr: false });

type MapView = 'TIBIA' | 'ATLAS' | 'CANVAS' | 'MMO';

const VIEWS = [
  { id: 'TIBIA', label: 'Mapa RPG', Icon: Footprints },
  { id: 'ATLAS', label: 'Atlas de regiões', Icon: Compass },
  { id: 'CANVAS', label: 'Mapa clássico', Icon: MapIcon },
  { id: 'MMO', label: 'Jornada 3D', Icon: Swords },
] as const satisfies ReadonlyArray<{ id: MapView; label: string; Icon: typeof Compass }>;

export default function PlayPage() {
  const [view, setView] = useState<MapView>('TIBIA');

  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {VIEWS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 font-display text-base font-bold transition-colors ${
              view === id ? 'bg-[#f2cf84] text-[#1a1206]' : 'text-slate-200 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {view === 'TIBIA' ? (
        <TibiaPerimMap />
      ) : view === 'ATLAS' ? (
        <AtlasOfPerim />
      ) : view === 'CANVAS' ? (
        <OverworldCanvas />
      ) : (
        <MmoPerimWorld />
      )}
    </div>
  );
}
