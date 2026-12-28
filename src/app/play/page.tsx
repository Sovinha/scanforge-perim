'use client';

import { useState } from 'react';
import { Compass, Footprints, Map as MapIcon, Swords } from 'lucide-react';
import dynamic from 'next/dynamic';
import { TibiaPerimMap } from '@/components/overworld/TibiaPerimMap';

// Only the map being used is downloaded.
const AtlasOfPerim = dynamic(() => import('@/components/overworld/AtlasOfPerim').then((m) => m.AtlasOfPerim), { ssr: false });
const OverworldCanvas = dynamic(() => import('@/components/overworld/OverworldCanvas').then((m) => m.OverworldCanvas), { ssr: false });
const MmoPerimWorld = dynamic(() => import('@/components/overworld/MmoPerimWorld'), { ssr: false });

export default function PlayPage() {
  const [view, setView] = useState<'TIBIA' | 'ATLAS' | 'CANVAS' | 'MMO'>('TIBIA');

  return (
    <div className="space-y-3">
      {/* Compact Mode Toggle between Tibia Map, Atlas do Perim, Classic Map & MMO 3D */}
      <div className="flex items-center justify-end gap-1.5">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#d6a954]/35 bg-[#080c15]/90 p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setView('TIBIA')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition ${
              view === 'TIBIA'
                ? 'border border-emerald-400/80 bg-gradient-to-b from-emerald-600/35 to-emerald-950/60 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            Mapa RPG
          </button>
          <button
            type="button"
            onClick={() => setView('ATLAS')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition ${
              view === 'ATLAS'
                ? 'border border-[#e8be6c]/70 bg-gradient-to-b from-[#332712] to-[#1b150b] text-[#f6dc9c]'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Atlas de Regiões
          </button>
          <button
            type="button"
            onClick={() => setView('CANVAS')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition ${
              view === 'CANVAS'
                ? 'border border-sky-400/70 bg-sky-950/60 text-sky-200'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Mapa Clássico
          </button>
          <button
            type="button"
            onClick={() => setView('MMO')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition ${
              view === 'MMO'
                ? 'border border-amber-300/80 bg-gradient-to-b from-amber-500/30 to-amber-900/40 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            MMO Perim (3D)
          </button>
        </div>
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
