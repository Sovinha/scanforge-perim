'use client';

import { useState } from 'react';
import { MTG_FORMATS, type MtgFormatId } from '@/engine/formats';
import { CAREER_PRECONS, CAREER_STARTING_GOLD, type CareerBasicDeckId, type CareerHardness, type CareerPreconId } from '@/engine/career';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { HardnessPicker } from './HardnessPicker';
import { SectionTitle } from './careerUi';

interface CareerSetupProps {
  onStart: (formatId: MtgFormatId, basicDeckId: CareerBasicDeckId, hardness: CareerHardness, precon?: CareerPreconId) => void | Promise<void>;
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
  const [precon, setPrecon] = useState<CareerPreconId>('THOPTERS');
  const [starting, setStarting] = useState(false);
  const commander = formatId === 'COMMANDER';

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
                  active ? 'bg-[#2a2112] outline outline-2 outline-[#f2cf84]' : 'bg-panel ring-1 ring-white/10 hover:ring-white/30'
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
        <SectionTitle aside={commander ? 'Decks oficiais de Commander' : undefined}>Escolha seu primeiro deck</SectionTitle>
        <div className={`grid gap-4 ${commander ? 'sm:grid-cols-2 lg:grid-cols-6' : 'sm:grid-cols-3'}`}>
          {commander
            ? CAREER_PRECONS.map((deck, i) => (
                <DeckTile key={deck.id} art={deck.commander} active={deck.id === precon} className={i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'} onPick={() => setPrecon(deck.id)}>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-display text-xl font-bold text-[#fbeecb]">{deck.name}</span>
                    <span className="flex gap-1">
                      {deck.colors.map((c) => (
                        <MtgManaIcon key={c} color={c} size="sm" />
                      ))}
                    </span>
                  </span>
                  <span className="mt-0.5 text-[13px] font-semibold text-[#f2cf84]">{deck.ease}</span>
                  <span className="mt-1 text-sm leading-snug text-slate-100">{deck.description}</span>
                  <span className="mt-1.5 text-[13px] text-slate-300">{`${deck.commander}, ${deck.edition}`}</span>
                </DeckTile>
              ))
            : ARCHETYPES.map((a) => (
                <DeckTile key={a.id} art={a.art} active={a.id === archetype} onPick={() => setArchetype(a.id)}>
                  <span className="font-display text-xl font-bold text-[#fbeecb]">{a.label}</span>
                  <span className="mt-1 text-sm leading-snug text-slate-200">{a.description}</span>
                </DeckTile>
              ))}
        </div>
        {commander && (
          <p className="mt-3 text-[13px] leading-snug text-slate-300">
            As cartas da lista oficial que o jogo ainda não executa por inteiro começam trocadas por outras do mesmo estilo.
          </p>
        )}
      </section>
      <section>
        <SectionTitle aside="Dá para mudar depois, nas opções">Escolha a dificuldade</SectionTitle>
        <HardnessPicker value={hardness} onChange={setHardness} />
      </section>
      <div className="flex justify-center pb-6">
        <GameButton
          variant="primary"
          size="lg"
          disabled={starting}
          className="arena-cta-shimmer min-w-72 !py-4 !text-lg"
          onClick={async () => {
            playSfx('QUEST_CLAIM');
            setStarting(true);
            await onStart(formatId, archetype, hardness, commander ? precon : undefined);
            setStarting(false);
          }}
        >
          {starting ? 'Preparando o deck…' : 'Começar carreira'}
        </GameButton>
      </div>
    </div>
  );
}

function DeckTile({ art, active, className = '', onPick, children }: { art: string; active: boolean; className?: string; onPick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        playSfx('CLICK');
        onPick();
      }}
      className={`art-tile flex min-h-[230px] flex-col justify-end p-5 text-left sm:min-h-[300px] ${className} ${active ? 'outline outline-2 outline-[#f2cf84]' : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(art)} alt="" decoding="async" className="art-tile-img" />
      {children}
    </button>
  );
}
