'use client';

import { useState } from 'react';
import { Coins, Flag, Layers, Shield, Swords, Trophy, Zap } from 'lucide-react';
import { MTG_FORMATS, type MtgFormatId } from '@/engine/formats';
import type { CareerBasicDeckId } from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CareerSetupProps {
  onStart: (formatId: MtgFormatId, basicDeckId: CareerBasicDeckId) => void;
}

const ARCHETYPES: Array<{
  id: CareerBasicDeckId;
  label: string;
  icon: typeof Swords;
  description: string;
}> = [
  {
    id: 'AGGRO',
    label: 'Aggro',
    icon: Zap,
    description: 'Criaturas baratas e ritmo rápido para fechar cedo.',
  },
  {
    id: 'MIDRANGE',
    label: 'Midrange',
    icon: Shield,
    description: 'Curva equilibrada com ameaças e respostas.',
  },
  {
    id: 'CONTROL',
    label: 'Control / Tempo',
    icon: Layers,
    description: 'Remoções, mágicas e cartas de fim de jogo.',
  },
];

export function CareerSetup({ onStart }: CareerSetupProps) {
  const [formatId, setFormatId] = useState<MtgFormatId>('STANDARD');
  const [archetype, setArchetype] = useState<CareerBasicDeckId>('MIDRANGE');

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <GamePanel
        tone="gold"
        className="flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex items-center gap-3">
          <div className="game-chamfer-sm flex h-11 w-11 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold tracking-wide text-[#f6e4ba] sm:text-xl">
              Modo Carreira Pro Player
            </h1>
            <p className="text-xs text-slate-300">
              Comece zerado: apenas o deck inicial e cartas abertas em boosters.
              Vencer paga; perder não paga prêmio.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded border border-[#c99a45]/50 bg-[#2a2112]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-[#f2cf84]">
          <Coins className="h-3.5 w-3.5" /> Banca inicial: 300 Gold
        </span>
      </GamePanel>

      <GamePanel tone="obsidian" className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Flag className="h-4 w-4 text-[#f2cf84]" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
            1. Escolha o formato do circuito
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {MTG_FORMATS.map((format) => {
            const active = format.id === formatId;
            return (
              <button
                key={format.id}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setFormatId(format.id);
                }}
                className={`flex flex-col gap-1.5 rounded-[7px] border p-3 text-left transition ${
                  active
                    ? 'border-[#e8be6c] bg-[#2e2310]/85 shadow-[0_0_16px_rgba(242,207,132,0.25)]'
                    : 'border-[#6f5322]/45 bg-black/45 hover:border-[#c99a45]/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#f6e4ba]">
                    {format.label}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${format.badgeClass}`}
                  >
                    {format.shortLabel}
                  </span>
                </div>
                <p className="font-mono text-[10.5px] leading-snug text-slate-400">
                  {format.rulesSummary}
                </p>
              </button>
            );
          })}
        </div>
      </GamePanel>

      <GamePanel tone="obsidian" className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#f2cf84]" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
            2. Escolha o deck inicial
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {ARCHETYPES.map(({ id, label, icon: Icon, description }) => {
            const active = id === archetype;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setArchetype(id);
                }}
                className={`flex flex-col gap-1.5 rounded-[7px] border p-3 text-left transition ${
                  active
                    ? 'border-[#e8be6c] bg-[#2e2310]/85 shadow-[0_0_16px_rgba(242,207,132,0.25)]'
                    : 'border-[#6f5322]/45 bg-black/45 hover:border-[#c99a45]/75'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#f2cf84]" />
                  <span className="font-display text-sm font-bold text-[#f6e4ba]">
                    {label}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  {description}
                </p>
              </button>
            );
          })}
        </div>
      </GamePanel>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[10.5px] text-slate-400">
          Banlist do formato aplicada automaticamente em decks e boosters.
        </p>
        <GameButton
          variant="primary"
          size="lg"
          onClick={() => {
            playSfx('QUEST_CLAIM');
            onStart(formatId, archetype);
          }}
        >
          <Trophy className="h-4 w-4" />
          Iniciar Carreira
        </GameButton>
      </div>
    </div>
  );
}
