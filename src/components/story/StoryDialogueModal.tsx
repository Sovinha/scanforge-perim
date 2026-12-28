'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Swords, X } from 'lucide-react';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { StoryChapterDef, StoryExpansionDef } from '@/engine/storyCampaign';
import { Stars } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';
import { FORMAT_LABEL, Portrait } from './storyUi';

export interface StoryDialogueModalProps {
  expansion: StoryExpansionDef;
  chapter: StoryChapterDef;
  mode: 'PRE_DUEL' | 'POST_DUEL';
  onClose: () => void;
  onStartDuel: () => void;
}

/** Scene by scene reading: dialogue first, then what it meant, then the duel. */
export function StoryDialogueModal({ expansion, chapter, mode, onClose, onStartDuel }: StoryDialogueModalProps) {
  const before = mode === 'PRE_DUEL';
  const lines = (before ? chapter.preDuelDialogue : chapter.postDuelDialogue) ?? [];
  // The step after the last line is the summary.
  const [step, setStep] = useState(0);
  const line = lines[step];
  const nextRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const go = (to: number) => {
    playSfx('CLICK');
    setStep(Math.max(0, Math.min(lines.length, to)));
  };

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, []);

  // Enter and Space advance because the main button always holds the focus.
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), [step]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') go(step + 1);
      else if (event.key === 'ArrowLeft') go(step - 1);
      else if (event.key === 'Tab' && boxRef.current) {
        const items = [...boxRef.current.querySelectorAll<HTMLElement>('button')];
        const edge = event.shiftKey ? items[0] : items[items.length - 1];
        if (document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? items[items.length - 1] : items[0]).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      ref={boxRef}
      role="dialog"
      aria-modal="true"
      aria-label={chapter.title}
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-[#07090e]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={getScryfallArtCropByExactName(expansion.bannerScryfallArt)}
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-45"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/70 to-[#07090e]/40" />

      <header className="relative flex items-start justify-between gap-4 p-4 sm:p-6">
        <div>
          <p className="text-[13px] text-slate-300">
            {expansion.name}, capítulo {chapter.chapterNumber}
          </p>
          <h2 className="font-display text-xl font-extrabold text-[#f6e4ba] sm:text-2xl">
            {before ? chapter.title : `${chapter.title}: desfecho`}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar história"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-black/50 text-slate-200 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="relative mx-auto mt-auto w-full max-w-4xl px-4 pb-6 sm:px-6 sm:pb-12">
        {line ? (
          <div
            key={step}
            className={`modal-pop flex flex-col items-center gap-4 sm:items-end sm:gap-6 ${line.side === 'RIGHT' ? 'sm:flex-row-reverse' : 'sm:flex-row'}`}
          >
            {line.side !== 'NARRATOR' && (
              <Portrait
                key={line.speakerName}
                id={line.speakerName}
                name={line.speakerName}
                art={line.portraitScryfallName}
                className={`h-44 w-44 shrink-0 rounded-xl shadow-2xl ring-2 sm:h-64 sm:w-56 ${line.side === 'LEFT' ? 'ring-[#f2cf84]' : 'ring-sky-400'}`}
              />
            )}
            <div className="min-h-40 w-full flex-1 rounded-xl bg-[#0c1018]/92 p-5 ring-1 ring-white/10 sm:p-6" aria-live="polite">
              {line.side === 'NARRATOR' ? null : (
                <p className={`mb-2 font-display text-lg font-bold ${line.side === 'LEFT' ? 'text-[#f2cf84]' : 'text-sky-300'}`}>
                  {line.speakerName}
                  {line.speakerTitle && (
                    <span className="ml-2 font-readable text-[13px] font-normal text-slate-400">{line.speakerTitle}</span>
                  )}
                </p>
              )}
              <p className="text-[17px] leading-relaxed text-white">{line.line}</p>
            </div>
          </div>
        ) : (
          <div className="modal-pop rounded-xl bg-[#0c1018]/94 p-5 ring-1 ring-white/10 sm:p-7">
            <h3 className="font-display text-lg font-bold text-[#f2cf84]">
              {before ? 'O que está acontecendo' : 'O que aconteceu depois'}
            </h3>
            <p className="mt-2 max-w-[70ch] text-base leading-relaxed text-white">
              {before ? (chapter.loreSummary ?? chapter.synopsis) : chapter.victoryEpilogue}
            </p>
            {before && (
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
                <Stars value={chapter.difficulty} />
                {FORMAT_LABEL[chapter.format]}, {chapter.locationName}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] tabular-nums text-slate-300">
            {line ? `Fala ${step + 1} de ${lines.length}` : ''}
          </p>
          <div className="flex flex-wrap gap-2.5">
            {step > 0 && (
              <GameButton variant="ghost" size="lg" onClick={() => go(step - 1)}>
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </GameButton>
            )}
            {line && step < lines.length - 1 && (
              <GameButton variant="ghost" size="lg" onClick={() => go(lines.length)}>
                Pular
              </GameButton>
            )}
            <GameButton
              ref={nextRef}
              variant="primary"
              size="lg"
              onClick={line ? () => go(step + 1) : before ? onStartDuel : onClose}
            >
              {line ? (
                <>
                  Continuar <ChevronRight className="h-4 w-4" />
                </>
              ) : before ? (
                <>
                  <Swords className="h-4 w-4" /> Entrar no duelo
                </>
              ) : (
                'Fechar'
              )}
            </GameButton>
          </div>
        </div>
      </div>
    </div>
  );
}
