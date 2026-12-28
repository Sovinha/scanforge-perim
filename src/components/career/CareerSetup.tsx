'use client';

import { useState } from 'react';
import { MTG_FORMATS, type MtgFormatId } from '@/engine/formats';
import { CAREER_STARTING_GOLD, type CareerBasicDeckId, type CareerHardness } from '@/engine/career';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { HardnessPicker } from './HardnessPicker';
import { SectionTitle } from './careerUi';

interface CareerSetupProps {
  onStart: (formatId: MtgFormatId, basicDeckId: CareerBasicDeckId, hardness: CareerHardness) => void;
}

const ARCHETYPES: Array<{ id: CareerBasicDeckId; label: string; art: string; description: string }> = [
  { id: 'AGGRO', label: 'Agressivo', art: 'Chandra, Torch of Defiance', description: 'Criaturas baratas e ataque desde o primeiro turno. O mais fácil para começar.' },
  { id: 'MIDRANGE', label: 'Equilibrado', art: 'Vivien Reid', description: 'Boas criaturas e respostas para tudo. Cresce a cada booster.' },
  { id: 'CONTROL', label: 'Controle', art: 'Jace, the Mind Sculptor', description: 'Remova as ameaças, aguente firme e vença no fim com cartas grandes.' },
];

export function CareerSetup({ onStart }: CareerSetupProps) {
  const [formatId, setFormatId] = useState<MtgFormatId>('STANDARD');
  const [hardness, setHardness] = useState<CareerHardness>('NORMAL');
  const [archetype, setArchetype] = useState<CareerBasicDeckId>('MIDRANGE');

  return (
    <div className="space-y-8">
      <PageHero
        art="Arena of Glory"
        title="Sua carreira começa na Liga Bronze"
        artPosition="50% 55%"
        className="!min-h-[300px]"
        description={`Você recebe um deck pronto para jogar e ${CAREER_STARTING_GOLD} Gold. Vença duelos, abra boosters, melhore o deck e suba até a Liga Mítica.`}
      />
      <section>
        <SectionTitle>Escolha seu primeiro deck</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-3">
          {ARCHETYPES.map((a) => {
            const active = a.id === archetype;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playSfx('CLICK');
                  setArchetype(a.id);
                }}
                className={`art-tile flex min-h-[230px] flex-col justify-end p-5 text-left sm:min-h-[300px] ${active ? 'outline outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getScryfallArtCropByExactName(a.art)} alt="" decoding="async" className="art-tile-img" />
                <span className="font-display text-xl font-bold text-[#fbeecb]">{a.label}</span>
                <span className="mt-1 text-sm leading-snug text-slate-200">{a.description}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <SectionTitle aside="Define quais cartas você pode usar">Escolha o formato</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MTG_FORMATS.map((format) => {
            const active = format.id === formatId;
            return (
              <button
                key={format.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playSfx('CLICK');
                  setFormatId(format.id);
                }}
                className={`rounded-xl p-4 text-left transition ${
                  active ? 'bg-[#2a2112] outline outline-2 outline-[#f2cf84]' : 'bg-[#10141d] ring-1 ring-white/10 hover:ring-white/30'
                }`}
              >
                <span className="font-display text-base font-bold text-white">{format.label}</span>
                <span className="mt-1 block text-[13px] leading-snug text-slate-300">{format.rulesSummary}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <SectionTitle aside="Dá para mudar depois, nas opções">Escolha a dificuldade</SectionTitle>
        <HardnessPicker value={hardness} onChange={setHardness} />
      </section>
      <div className="flex justify-center pb-6">
        <GameButton
          variant="primary"
          size="lg"
          className="arena-cta-shimmer min-w-72 !py-4 !text-lg"
          onClick={() => {
            playSfx('QUEST_CLAIM');
            onStart(formatId, archetype, hardness);
          }}
        >
          Começar carreira
        </GameButton>
      </div>
    </div>
  );
}
