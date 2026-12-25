'use client';

import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  FastForward,
  ScrollText,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  getCharacterPortraitUrl,
  getScryfallArtCropByExactName,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type {
  StoryChapterDef,
  StoryDialogueLine,
  StoryExpansionDef,
} from '@/engine/storyCampaign';

export interface StoryDialogueModalProps {
  expansion: StoryExpansionDef;
  chapter: StoryChapterDef;
  mode: 'PRE_DUEL' | 'POST_DUEL';
  onClose: () => void;
  onStartDuel: () => void;
}

export function StoryDialogueModal({
  expansion,
  chapter,
  mode,
  onClose,
  onStartDuel,
}: StoryDialogueModalProps) {
  const lines: StoryDialogueLine[] =
    mode === 'POST_DUEL'
      ? chapter.postDuelDialogue ?? []
      : chapter.preDuelDialogue ?? [];

  const [lineIndex, setLineIndex] = useState(0);
  const [showLoreStage, setShowLoreStage] = useState(lines.length === 0);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLineIndex(0);
    setShowLoreStage(lines.length === 0);
  }, [chapter.id, mode, lines.length]);

  const currentLine = !showLoreStage ? lines[lineIndex] : null;
  const isLastLine = lineIndex >= lines.length - 1;

  const advanceDialogue = () => {
    playSfx('CLICK');
    if (isLastLine) {
      setShowLoreStage(true);
    } else {
      setLineIndex((i) => i + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (showLoreStage) {
          if (mode === 'PRE_DUEL') onStartDuel();
          else onClose();
        } else {
          advanceDialogue();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const portraitUrl =
    currentLine && currentLine.side !== 'NARRATOR'
      ? getCharacterPortraitUrl(
          currentLine.speakerName,
          currentLine.portraitScryfallName
        )
      : null;

  const portraitKey = currentLine
    ? `${currentLine.speakerName}-${currentLine.portraitScryfallName ?? ''}`
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070c]/82 p-3 sm:p-5 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#d6a954]/40 bg-[#0d111a] shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
      >
        {/* Subtle Painted Backdrop */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getScryfallArtCropByExactName(expansion.bannerScryfallArt)}
          alt={expansion.name}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0d13] via-[#0d111a]/90 to-[#0a0d13]/85"
        />

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#d6a954]">
              {expansion.eraLabel} · Cap. {chapter.chapterNumber}
            </p>
            <h3 className="truncate font-display text-base sm:text-lg font-bold text-white">
              {chapter.title}
              {mode === 'POST_DUEL' && (
                <span className="ml-2 font-mono text-xs font-semibold text-emerald-400">
                  · Desfecho
                </span>
              )}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar história"
            className="rounded-lg border border-white/10 bg-black/50 p-1.5 text-slate-400 transition hover:border-white/30 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Content: RPG Dialogue Stage OR Lore Summary Panel */}
        <div className="relative z-10 p-4 sm:p-6">
          {!showLoreStage && currentLine ? (
            <div className="space-y-5">
              {/* Visual Novel Character Spotlight */}
              {currentLine.side === 'NARRATOR' ? (
                <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-xl border border-[#d6a954]/30 bg-[#0a0d13]/90 px-5 py-6 text-center shadow-inner">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d6a954]/50 bg-[#d6a954]/10 text-[#f0cb7f]">
                    <ScrollText className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#d6a954]">
                    Crônica de {expansion.plane}
                  </span>
                  <p className="font-readable text-sm sm:text-base italic leading-relaxed text-slate-100">
                    &ldquo;{currentLine.line}&rdquo;
                  </p>
                </div>
              ) : (
                <div
                  className={`flex flex-col items-center gap-4 sm:items-end ${
                    currentLine.side === 'RIGHT'
                      ? 'sm:flex-row-reverse'
                      : 'sm:flex-row'
                  }`}
                >
                  {/* Character Portrait Card */}
                  <div
                    className={`relative h-28 w-28 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-2xl border-2 shadow-2xl ${
                      currentLine.side === 'LEFT'
                        ? 'border-[#d6a954] shadow-[0_0_26px_rgba(214,169,84,0.3)]'
                        : 'border-[#5ec2e6] shadow-[0_0_26px_rgba(94,194,230,0.3)]'
                    }`}
                  >
                    {portraitUrl && !imgFailed[portraitKey] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={portraitUrl}
                        alt={currentLine.speakerName}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setImgFailed((prev) => ({
                            ...prev,
                            [portraitKey]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#141a26] font-display text-3xl font-bold text-[#d6a954]">
                        {currentLine.speakerName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/80 to-transparent"
                    />
                  </div>

                  {/* Dialogue Speech Box */}
                  <div className="w-full flex-1 space-y-2 rounded-2xl border border-white/12 bg-[#0a0d13]/92 p-4 sm:p-5 shadow-xl">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p
                          className={`font-display text-sm sm:text-base font-bold ${
                            currentLine.side === 'LEFT'
                              ? 'text-[#f0cb7f]'
                              : 'text-[#5ec2e6]'
                          }`}
                        >
                          {currentLine.speakerName}
                        </p>
                        {currentLine.speakerTitle && (
                          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                            {currentLine.speakerTitle}
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        {lineIndex + 1} / {lines.length}
                      </span>
                    </div>

                    <p className="font-readable text-sm sm:text-[15px] leading-relaxed text-slate-100">
                      &ldquo;{currentLine.line}&rdquo;
                    </p>
                  </div>
                </div>
              )}

              {/* Progress Dots + Navigation Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="flex items-center gap-1.5">
                  {lines.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === lineIndex
                          ? 'w-6 bg-[#d6a954]'
                          : idx < lineIndex
                            ? 'w-2 bg-[#5ec2e6]/70'
                            : 'w-2 bg-white/15'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setShowLoreStage(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0a0d13] px-3.5 py-2 font-display text-xs font-semibold text-slate-300 transition hover:border-white/35 hover:text-white"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    Pular
                  </button>

                  <button
                    type="button"
                    onClick={advanceDialogue}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#d6a954] px-5 py-2 font-display text-xs font-extrabold uppercase text-[#0a0d13] shadow-lg transition hover:bg-[#e5bd6f]"
                  >
                    <span>
                      {isLastLine
                        ? mode === 'POST_DUEL'
                          ? 'Ver Epílogo'
                          : 'Resumo & Duelo'
                        : 'Próxima fala'}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* FINAL PANEL: "O que aconteceu aqui" (Lore Summary) + Launch Duel */
            <div className="space-y-5">
              <div className="rounded-xl border border-[#d6a954]/35 bg-[#0a0d13]/92 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#f0cb7f]">
                  <BookOpen className="h-4 w-4" />
                  <h4 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider">
                    {mode === 'POST_DUEL'
                      ? 'Desfecho Histórico'
                      : 'O que aconteceu aqui'}
                  </h4>
                </div>
                <p className="font-readable text-sm leading-relaxed text-slate-200">
                  {chapter.loreSummary ?? chapter.synopsis}
                </p>
                {mode === 'POST_DUEL' && (
                  <p className="border-t border-white/[0.08] pt-3 font-readable text-xs italic text-emerald-300">
                    ✓ {chapter.victoryEpilogue}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-[#5ec2e6]" />
                  <span>
                    {chapter.locationName} ·{' '}
                    {chapter.format === 'FFA4'
                      ? '1v1v1v1'
                      : chapter.format === '2V2'
                        ? '2v2 Duplas'
                        : '1v1'}{' '}
                    · {chapter.difficulty}★
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {lines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setLineIndex(0);
                        setShowLoreStage(false);
                      }}
                      className="rounded-xl border border-white/15 bg-[#0a0d13] px-3.5 py-2.5 font-display text-xs font-semibold text-slate-300 hover:border-white/30 hover:text-white"
                    >
                      Rever Diálogo
                    </button>
                  )}

                  {mode === 'PRE_DUEL' ? (
                    <button
                      type="button"
                      onClick={onStartDuel}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#d6a954] px-6 py-2.5 font-display text-xs font-extrabold uppercase text-[#0a0d13] shadow-[0_8px_24px_rgba(214,169,84,0.35)] transition hover:bg-[#e5bd6f]"
                    >
                      <Swords className="h-4 w-4" />
                      Entrar em Duelo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#5ec2e6] px-5 py-2.5 font-display text-xs font-extrabold uppercase text-[#0a0d13]"
                    >
                      Concluir Leitura
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
